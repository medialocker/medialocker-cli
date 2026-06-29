import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { uploadFile, buildCompleteXml, matchTag, guessContentType } from "../core/transfer.js";
import type { MlClient } from "../core/client.js";

test("guessContentType maps by extension", () => {
  assert.equal(guessContentType("a/b/photo.PNG"), "image/png");
  assert.equal(guessContentType("clip.mp4"), "video/mp4");
  assert.equal(guessContentType("mystery.bin"), "application/octet-stream");
});

test("matchTag extracts a single XML tag", () => {
  assert.equal(matchTag("<UploadId>abc-123</UploadId>", "UploadId"), "abc-123");
  assert.equal(matchTag("<x>1</x>", "UploadId"), undefined);
});

test("buildCompleteXml renders parts in order", () => {
  const xml = buildCompleteXml([
    { partNumber: 1, etag: '"aaa"' },
    { partNumber: 2, etag: '"bbb"' },
  ]);
  assert.match(xml, /<CompleteMultipartUpload>/);
  assert.match(xml, /<PartNumber>1<\/PartNumber><ETag>"aaa"<\/ETag>/);
  assert.match(xml, /<PartNumber>2<\/PartNumber><ETag>"bbb"<\/ETag>/);
});

test("uploadFile runs presign → PUT → confirm for a small file", async () => {
  const dir = mkdtempSync(join(tmpdir(), "ml-cli-up-"));
  const file = join(dir, "hello.txt");
  writeFileSync(file, "hello world");

  const posted: string[] = [];
  const fakeClient = {
    baseUrl: "https://api.test",
    async post(path: string) {
      posted.push(path);
      if (path === "/presign/upload") {
        return { url: "https://storage.test/put", method: "PUT", key: "hello.txt", bucket: "b", headers: { "content-type": "text/plain" } };
      }
      if (path === "/presign/confirm") {
        return { objectId: "obj-1", key: "hello.txt", size: "11", bucketId: "bucket-1", status: "confirmed" };
      }
      throw new Error(`unexpected ${path}`);
    },
  } as unknown as MlClient;

  let putUrl: string | undefined;
  const original = globalThis.fetch;
  globalThis.fetch = (async (url: any) => {
    putUrl = String(url);
    return new Response("", { status: 200 });
  }) as typeof fetch;

  try {
    const result = await uploadFile(fakeClient, { bucketId: "bucket-1", filePath: file });
    assert.equal(result.objectId, "obj-1");
    assert.equal(putUrl, "https://storage.test/put");
    assert.deepEqual(posted, ["/presign/upload", "/presign/confirm"]);
  } finally {
    globalThis.fetch = original;
  }
});
