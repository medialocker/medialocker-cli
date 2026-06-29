/**
 * Presigned upload/download orchestration — the core media flow.
 *
 * Upload (single-shot):   POST /presign/upload → PUT bytes to storage → POST /presign/confirm
 * Upload (multipart):     create-multipart → upload-part×N → complete-upload → confirm
 * Download:               POST /presign/download → GET bytes from storage → write file
 *
 * The API never touches object bytes; they move directly between the CLI and
 * object storage over the signed URLs.
 */
import { basename, extname } from "node:path";
import { createWriteStream } from "node:fs";
import { open, readFile, stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { CliError } from "./errors.js";
import type { MlClient } from "./client.js";
import type { SpinnerLike } from "../ui/spinner.js";
import { formatBytes } from "../ui/format.js";

/** Files at or above this size use multipart upload. */
const MULTIPART_THRESHOLD = 100 * 1024 * 1024;
const PART_SIZE = 16 * 1024 * 1024;

interface PresignResponse {
  url: string;
  method: string;
  key: string;
  bucket: string;
  headers?: Record<string, string>;
}
interface ConfirmResponse {
  objectId: string;
  key: string;
  size: string;
  bucketId: string;
  status: string;
}

export interface UploadParams {
  bucketId: string;
  filePath: string;
  key?: string;
  contentType?: string;
  tags?: string[];
}

export async function uploadFile(
  client: MlClient,
  params: UploadParams,
  spin?: SpinnerLike,
): Promise<ConfirmResponse> {
  const info = await stat(params.filePath).catch(() => {
    throw new CliError(`File not found: ${params.filePath}`);
  });
  if (!info.isFile()) throw new CliError(`Not a regular file: ${params.filePath}`);

  const key = params.key ?? basename(params.filePath);
  const contentType = params.contentType ?? guessContentType(params.filePath);
  const size = info.size;

  if (size >= MULTIPART_THRESHOLD) {
    await multipartUpload(client, params, key, contentType, size, spin);
  } else {
    await singleUpload(client, params, key, contentType, size, spin);
  }

  spin?.update("Confirming…");
  return client.post<ConfirmResponse>("/presign/confirm", {
    body: { bucketId: params.bucketId, key },
  });
}

async function singleUpload(
  client: MlClient,
  params: UploadParams,
  key: string,
  contentType: string,
  size: number,
  spin?: SpinnerLike,
): Promise<void> {
  spin?.update(`Requesting upload URL (${formatBytes(size)})…`);
  const pre = await client.post<PresignResponse>("/presign/upload", {
    body: {
      bucketId: params.bucketId,
      key,
      contentType,
      size,
      ...(params.tags?.length ? { tags: params.tags } : {}),
    },
  });

  spin?.update(`Uploading ${formatBytes(size)}…`);
  // Read the whole file into memory and PUT it as a Buffer. A streamed body uses
  // chunked transfer-encoding with no Content-Length, which S3/MinIO rejects
  // (HTTP 411). Files at/above MULTIPART_THRESHOLD take the multipart path, so
  // this buffer is bounded by that threshold.
  const body = await readFile(params.filePath);
  const res = await fetch(pre.url, {
    method: "PUT",
    headers: pre.headers ?? { "content-type": contentType },
    body,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new CliError(`Storage upload failed (HTTP ${res.status}).`, {
      hint: text.slice(0, 300) || undefined,
    });
  }
}

async function multipartUpload(
  client: MlClient,
  params: UploadParams,
  key: string,
  contentType: string,
  size: number,
  spin?: SpinnerLike,
): Promise<void> {
  spin?.update("Initiating multipart upload…");
  const create = await client.post<PresignResponse>("/presign/create-multipart", {
    body: { bucketId: params.bucketId, key, contentType, size },
  });
  const initRes = await fetch(create.url, {
    method: "POST",
    headers: create.headers ?? { "content-type": contentType },
  });
  const initXml = await initRes.text();
  if (!initRes.ok) {
    throw new CliError(`Could not start multipart upload (HTTP ${initRes.status}).`, {
      hint: initXml.slice(0, 300) || undefined,
    });
  }
  const uploadId = matchTag(initXml, "UploadId");
  if (!uploadId) throw new CliError("Storage did not return an UploadId.");

  const partCount = Math.ceil(size / PART_SIZE);
  const parts: Array<{ partNumber: number; etag: string }> = [];
  const fh = await open(params.filePath, "r");
  try {
    for (let partNumber = 1; partNumber <= partCount; partNumber++) {
      const offset = (partNumber - 1) * PART_SIZE;
      const length = Math.min(PART_SIZE, size - offset);
      const buf = Buffer.allocUnsafe(length);
      await fh.read(buf, 0, length, offset);

      spin?.update(`Uploading part ${partNumber}/${partCount} (${formatBytes(size)})…`);
      const partPre = await client.post<PresignResponse>("/presign/upload-part", {
        body: { bucketId: params.bucketId, key, uploadId, partNumber, contentType },
      });
      const partRes = await fetch(partPre.url, { method: "PUT", body: buf });
      if (!partRes.ok) {
        const text = await partRes.text().catch(() => "");
        throw new CliError(`Part ${partNumber} upload failed (HTTP ${partRes.status}).`, {
          hint: text.slice(0, 200) || undefined,
        });
      }
      const etag = partRes.headers.get("etag");
      if (!etag) throw new CliError(`Storage did not return an ETag for part ${partNumber}.`);
      parts.push({ partNumber, etag });
    }
  } finally {
    await fh.close();
  }

  spin?.update("Completing multipart upload…");
  const complete = await client.post<PresignResponse>("/presign/complete-upload", {
    body: {
      bucketId: params.bucketId,
      key,
      uploadId,
      ...(params.tags?.length ? { tags: params.tags } : {}),
    },
  });
  const xml = buildCompleteXml(parts);
  const completeRes = await fetch(complete.url, {
    method: "POST",
    headers: complete.headers ?? { "content-type": "application/xml" },
    body: xml,
  });
  if (!completeRes.ok) {
    const text = await completeRes.text().catch(() => "");
    throw new CliError(`Could not complete multipart upload (HTTP ${completeRes.status}).`, {
      hint: text.slice(0, 300) || undefined,
    });
  }
}

export interface DownloadParams {
  objectId: string;
  expiresIn?: number;
  outPath?: string;
}

export async function downloadObject(
  client: MlClient,
  params: DownloadParams,
  spin?: SpinnerLike,
): Promise<{ path: string; key: string }> {
  spin?.update("Requesting download URL…");
  const pre = await client.post<PresignResponse & { objectId: string }>("/presign/download", {
    body: {
      objectId: params.objectId,
      ...(params.expiresIn ? { expiresIn: params.expiresIn } : {}),
    },
  });
  const outPath = params.outPath ?? basename(pre.key);

  spin?.update(`Downloading ${pre.key}…`);
  const res = await fetch(pre.url);
  if (!res.ok || !res.body) {
    throw new CliError(`Storage download failed (HTTP ${res.status}).`);
  }
  await pipeline(Readable.fromWeb(res.body as any), createWriteStream(outPath));
  return { path: outPath, key: pre.key };
}

export { buildCompleteXml, matchTag, guessContentType };

function buildCompleteXml(parts: Array<{ partNumber: number; etag: string }>): string {
  const items = parts
    .map((p) => `  <Part><PartNumber>${p.partNumber}</PartNumber><ETag>${p.etag}</ETag></Part>`)
    .join("\n");
  return `<CompleteMultipartUpload>\n${items}\n</CompleteMultipartUpload>`;
}

function matchTag(xml: string, tag: string): string | undefined {
  const m = new RegExp(`<${tag}>([^<]+)</${tag}>`).exec(xml);
  return m?.[1];
}

const MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
  ".webm": "video/webm",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".flac": "audio/flac",
  ".pdf": "application/pdf",
  ".json": "application/json",
  ".txt": "text/plain",
  ".zip": "application/zip",
  ".glb": "model/gltf-binary",
};

function guessContentType(filePath: string): string {
  return MIME[extname(filePath).toLowerCase()] ?? "application/octet-stream";
}
