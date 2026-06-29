import type { Command } from "commander";
import { contextFromCommand, confirmDestructive, splitList } from "../util.js";
import { renderTable } from "../../ui/table.js";
import { formatCount, truncate } from "../../ui/format.js";
import { UsageError } from "../../core/errors.js";

interface Tag {
  id: string;
  name: string;
  slug?: string;
  objectCount?: number;
}

export function registerTags(program: Command): void {
  const tags = program.command("tags").description("Manage tags and tag objects");

  tags
    .command("list")
    .alias("ls")
    .description("List tags in your organization")
    .action(async () => {
      const ctx = contextFromCommand();
      const res = await ctx.client().get<{ tags: Tag[] } | Tag[]>("/tags");
      const items = Array.isArray(res) ? res : (res.tags ?? []);
      ctx.out.data(items, () => {
        if (!items.length) return ctx.out.note("No tags yet.");
        ctx.out.line(
          renderTable(
            ["Name", "Objects", "ID"],
            items.map((t) => [t.name, formatCount(t.objectCount ?? 0), truncate(t.id, 36)]),
          ),
        );
      });
    });

  tags
    .command("create <name>")
    .description("Create a tag")
    .action(async (name: string) => {
      const ctx = contextFromCommand();
      const t = await ctx.client().post<Tag>("/tags", { body: { name } });
      ctx.out.data(t, () => ctx.out.success(`Created tag "${t.name}" (${t.id}).`));
    });

  tags
    .command("rm <id>")
    .alias("delete")
    .description("Delete a tag")
    .option("-y, --yes", "skip confirmation")
    .action(async (id: string, opts: { yes?: boolean }) => {
      const ctx = contextFromCommand();
      await confirmDestructive(ctx, `Delete tag ${id}?`, opts.yes);
      const res = await ctx.client().del(`/tags/${id}`);
      ctx.out.data(res, () => ctx.out.success(`Tag ${id} deleted.`));
    });

  tags
    .command("set <objectId>")
    .description("Replace the tags on an object (by tag id)")
    .requiredOption("--tags <ids>", "comma-separated tag IDs")
    .action(async (objectId: string, opts: { tags: string }) => {
      const ctx = contextFromCommand();
      const tagIds = splitList(opts.tags);
      if (!tagIds) throw new UsageError("Provide at least one tag id via --tags.");
      const res = await ctx.client().put(`/objects/${objectId}/tags`, { body: { tagIds } });
      ctx.out.data(res, () => ctx.out.success(`Set ${tagIds.length} tag(s) on ${objectId}.`));
    });
}
