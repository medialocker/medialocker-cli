import type { Command } from "commander";
import { contextFromCommand, confirmDestructive, splitList, collect, parseKeyValues } from "../util.js";
import { renderTable } from "../../ui/table.js";
import { formatBytes, formatCount, truncate, nullDash } from "../../ui/format.js";
import { spinner } from "../../ui/spinner.js";
import { uploadFile, downloadObject } from "../../core/transfer.js";
import { UsageError } from "../../core/errors.js";
import type { MlClient } from "../../core/client.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface MediaItem {
  id: string;
  key: string;
  size?: number | string;
  content_type?: string;
  kind?: string;
  bucket_name?: string;
  width?: number | null;
  height?: number | null;
  duration_ms?: number | null;
  created_at?: string;
}
interface MediaList {
  items: MediaItem[];
  total: number;
  limit: number;
  offset: number;
}

/** Resolve a --bucket value (uuid or name) to a bucket id. */
async function resolveBucketId(client: MlClient, value: string): Promise<string> {
  if (UUID.test(value)) return value;
  const res = await client.get<{ buckets: Array<{ id: string; name: string }> }>("/buckets");
  const match = (res.buckets ?? []).find((b) => b.name === value);
  if (!match) throw new UsageError(`No bucket named "${value}".`, "Use `medialocker buckets list` to see names/ids.");
  return match.id;
}

function mediaRows(items: MediaItem[]): string[][] {
  return items.map((m) => [
    truncate(m.key, 40),
    m.kind ?? "—",
    formatBytes(m.size),
    nullDash(m.bucket_name),
    truncate(m.id, 36),
  ]);
}

export function registerMedia(program: Command): void {
  const media = program.command("media").description("List, upload, download, and manage media objects");

  media
    .command("list")
    .alias("ls")
    .description("List media objects (paginated, filterable)")
    .option("-b, --bucket <id|name>", "filter by bucket")
    .option("-k, --kind <kind>", "image | video | audio | pdf | 3d | other")
    .option("--search <text>", "filter by text")
    .option("--tag <tags>", "comma-separated tag names")
    .option("--category <categories>", "comma-separated category names")
    .option("--sort <field>", "sort field (e.g. created_at, size)")
    .option("--order <dir>", "asc | desc")
    .option("--limit <n>", "page size", (v) => parseInt(v, 10))
    .option("--offset <n>", "page offset", (v) => parseInt(v, 10))
    .action(async (opts) => {
      const ctx = contextFromCommand();
      const client = ctx.client();
      const bucketId = opts.bucket ? await resolveBucketId(client, opts.bucket) : undefined;
      const res = await client.get<MediaList>("/media", {
        query: {
          bucketId,
          kind: opts.kind,
          search: opts.search,
          tags: splitList(opts.tag)?.join(","),
          categories: splitList(opts.category)?.join(","),
          sort: opts.sort,
          order: opts.order,
          limit: opts.limit,
          offset: opts.offset,
        },
      });
      ctx.out.data(res, () => {
        if (!res.items?.length) return ctx.out.note("No media found.");
        ctx.out.line(renderTable(["Key", "Kind", "Size", "Bucket", "ID"], mediaRows(res.items)));
        ctx.out.note(`${res.items.length} of ${formatCount(res.total)} (offset ${res.offset})`);
      });
    });

  media
    .command("upload <file...>")
    .description("Upload one or more files to a bucket (presigned, direct to storage)")
    .requiredOption("-b, --bucket <id|name>", "destination bucket")
    .option("--key <key>", "object key (single file only; defaults to filename)")
    .option("--content-type <type>", "override the content type")
    .option("--tag <tag>", "tag to apply (repeatable)", collect, [] as string[])
    .action(async (files: string[], opts) => {
      const ctx = contextFromCommand();
      const client = ctx.client();
      const bucketId = await resolveBucketId(client, opts.bucket);
      if (opts.key && files.length > 1) {
        throw new UsageError("--key can only be used with a single file.");
      }
      const results = [];
      for (const file of files) {
        const spin = spinner(`Uploading ${file}…`, { json: ctx.out.json });
        try {
          const r = await uploadFile(
            client,
            { bucketId, filePath: file, key: opts.key, contentType: opts.contentType, tags: opts.tag },
            spin,
          );
          spin.succeed(`Uploaded ${r.key} → ${r.objectId} (${formatBytes(r.size)})`);
          results.push(r);
        } catch (err) {
          spin.fail(`Failed: ${file}`);
          throw err;
        }
      }
      ctx.out.data(results.length === 1 ? results[0] : results, () => {});
    });

  media
    .command("download <id>")
    .alias("get")
    .description("Download an object to a file (presigned)")
    .option("-o, --out <path>", "output path (defaults to the object key basename)")
    .option("--expires <seconds>", "URL lifetime (60–604800)", (v) => parseInt(v, 10))
    .action(async (id: string, opts) => {
      const ctx = contextFromCommand();
      const spin = spinner("Downloading…", { json: ctx.out.json });
      try {
        const r = await downloadObject(ctx.client(), { objectId: id, outPath: opts.out, expiresIn: opts.expires }, spin);
        spin.succeed(`Saved ${r.key} → ${r.path}`);
        ctx.out.data(r, () => {});
      } catch (err) {
        spin.fail("Download failed");
        throw err;
      }
    });

  media
    .command("info <id>")
    .description("Show full metadata for an object")
    .action(async (id: string) => {
      const ctx = contextFromCommand();
      const m = await ctx.client().get<MediaItem & Record<string, any>>(`/media/${id}`);
      ctx.out.data(m, () => {
        ctx.out.line(
          renderTable(
            ["Field", "Value"],
            [
              ["Key", m.key],
              ["ID", m.id],
              ["Kind", m.kind ?? "—"],
              ["Type", m.content_type ?? "—"],
              ["Size", formatBytes(m.size)],
              ["Dimensions", m.width && m.height ? `${m.width}×${m.height}` : "—"],
              ["Duration", m.duration_ms ? `${(Number(m.duration_ms) / 1000).toFixed(1)}s` : "—"],
              ["Bucket", nullDash(m.bucket_name)],
              ["Created", m.created_at ?? "—"],
            ],
          ),
        );
      });
    });

  media
    .command("rm <id>")
    .alias("delete")
    .description("Delete an object")
    .option("-y, --yes", "skip confirmation")
    .action(async (id: string, opts: { yes?: boolean }) => {
      const ctx = contextFromCommand();
      await confirmDestructive(ctx, `Delete object ${id}?`, opts.yes);
      const res = await ctx.client().del<{ status: string }>(`/media/${id}`);
      ctx.out.data(res, () => ctx.out.success(`Object ${id} deleted.`));
    });

  media
    .command("metadata <id>")
    .description("Set object metadata key/values")
    .option("--set <key=value>", "metadata pair (repeatable)", collect, [] as string[])
    .action(async (id: string, opts) => {
      const ctx = contextFromCommand();
      const metadata = parseKeyValues(opts.set);
      const res = await ctx.client().put(`/media/${id}/metadata`, { body: { metadata } });
      ctx.out.data(res, () => ctx.out.success(`Updated metadata on ${id}.`));
    });

  media
    .command("url <id>")
    .description("Print a presigned download URL for an object")
    .option("--expires <seconds>", "URL lifetime (60–604800)", (v) => parseInt(v, 10))
    .action(async (id: string, opts) => {
      const ctx = contextFromCommand();
      const res = await ctx.client().post<{ url: string; key: string }>("/presign/download", {
        body: { objectId: id, ...(opts.expires ? { expiresIn: opts.expires } : {}) },
      });
      ctx.out.data(res, () => ctx.out.line(res.url));
    });

  media
    .command("thumbnail <id>")
    .description("Print a presigned thumbnail/poster URL")
    .action(async (id: string) => {
      const ctx = contextFromCommand();
      const res = await ctx.client().get<{ url: string }>(`/media/${id}/thumbnail`);
      ctx.out.data(res, () => ctx.out.line(res.url));
    });
}
