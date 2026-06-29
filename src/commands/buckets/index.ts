import type { Command } from "commander";
import { contextFromCommand, confirmDestructive } from "../util.js";
import { renderTable } from "../../ui/table.js";
import { formatBytes, formatCount, truncate } from "../../ui/format.js";

interface Bucket {
  id: string;
  name: string;
  minioBucket?: string;
  objectCount?: number;
  totalSize?: number | string;
  createdAt?: string;
}

export function registerBuckets(program: Command): void {
  const buckets = program.command("buckets").description("Manage storage buckets");

  buckets
    .command("list")
    .alias("ls")
    .description("List buckets in your organization")
    .action(async () => {
      const ctx = contextFromCommand();
      const res = await ctx.client().get<{ buckets: Bucket[] }>("/buckets");
      const items = res.buckets ?? [];
      ctx.out.data(items, () => {
        if (!items.length) return ctx.out.note("No buckets yet. Create one with `medialocker buckets create <name>`.");
        ctx.out.line(
          renderTable(
            ["Name", "Objects", "Size", "ID"],
            items.map((b) => [
              b.name,
              formatCount(b.objectCount ?? 0),
              formatBytes(b.totalSize),
              truncate(b.id, 36),
            ]),
          ),
        );
      });
    });

  buckets
    .command("create <name>")
    .description("Create a bucket (names are globally unique, 3–63 chars)")
    .action(async (name: string) => {
      const ctx = contextFromCommand();
      const b = await ctx.client().post<Bucket>("/buckets", { body: { name } });
      ctx.out.data(b, () => ctx.out.success(`Created bucket "${b.name}" (${b.id}).`));
    });

  buckets
    .command("info <id>")
    .description("Show bucket detail and usage")
    .action(async (id: string) => {
      const ctx = contextFromCommand();
      const b = await ctx.client().get<Bucket>(`/buckets/${id}`);
      ctx.out.data(b, () => {
        ctx.out.line(
          renderTable(
            ["Field", "Value"],
            [
              ["Name", b.name],
              ["ID", b.id],
              ["Objects", formatCount(b.objectCount ?? 0)],
              ["Size", formatBytes(b.totalSize)],
              ["Created", b.createdAt ?? "—"],
            ],
          ),
        );
      });
    });

  buckets
    .command("rm <id>")
    .alias("delete")
    .description("Delete an empty bucket")
    .option("-y, --yes", "skip confirmation")
    .action(async (id: string, opts: { yes?: boolean }) => {
      const ctx = contextFromCommand();
      await confirmDestructive(ctx, `Delete bucket ${id}?`, opts.yes);
      const res = await ctx.client().del<{ status: string }>(`/buckets/${id}`);
      ctx.out.data(res, () => ctx.out.success(`Bucket ${id} deleted.`));
    });
}
