import type { Command } from "commander";
import { contextFromCommand, confirmDestructive } from "../util.js";
import { renderTable } from "../../ui/table.js";
import { truncate, formatCount } from "../../ui/format.js";

interface MediaSet {
  id: string;
  name: string;
  baseObjectId?: string | null;
  itemCount?: number;
  items?: unknown[];
  createdAt?: string;
}

export function registerSets(program: Command): void {
  const sets = program.command("sets").description("Manage media sets (resize/aspect variants)");

  sets
    .command("list")
    .alias("ls")
    .description("List sets")
    .action(async () => {
      const ctx = contextFromCommand();
      const res = await ctx.client().get<{ sets: MediaSet[] } | MediaSet[]>("/sets");
      const items = Array.isArray(res) ? res : (res.sets ?? []);
      ctx.out.data(items, () => {
        if (!items.length) return ctx.out.note("No sets yet.");
        ctx.out.line(
          renderTable(
            ["Name", "Items", "ID"],
            items.map((s) => [s.name, formatCount(s.itemCount ?? s.items?.length ?? 0), truncate(s.id, 36)]),
          ),
        );
      });
    });

  sets
    .command("create <name>")
    .description("Create a set")
    .option("--base <objectId>", "base object id the set derives from")
    .action(async (name: string, opts: { base?: string }) => {
      const ctx = contextFromCommand();
      const s = await ctx.client().post<MediaSet>("/sets", {
        body: { name, ...(opts.base ? { baseObjectId: opts.base } : {}) },
      });
      ctx.out.data(s, () => ctx.out.success(`Created set "${s.name}" (${s.id}).`));
    });

  sets
    .command("info <id>")
    .description("Show a set and its items")
    .action(async (id: string) => {
      const ctx = contextFromCommand();
      const s = await ctx.client().get<MediaSet>(`/sets/${id}`);
      ctx.out.data(s, () => {
        ctx.out.line(renderTable(["Field", "Value"], [
          ["Name", s.name],
          ["ID", s.id],
          ["Base object", s.baseObjectId ?? "—"],
          ["Items", formatCount(s.itemCount ?? s.items?.length ?? 0)],
          ["Created", s.createdAt ?? "—"],
        ]));
      });
    });

  sets
    .command("add-item <id>")
    .description("Add an object to a set")
    .requiredOption("--object <objectId>", "object id to add")
    .option("--aspect <ratio>", "aspect ratio label (e.g. 16:9)")
    .option("--width <n>", "target width", (v) => parseInt(v, 10))
    .option("--height <n>", "target height", (v) => parseInt(v, 10))
    .option("--role <role>", "role label")
    .action(async (id: string, opts) => {
      const ctx = contextFromCommand();
      const res = await ctx.client().post(`/sets/${id}/items`, {
        body: {
          objectId: opts.object,
          ...(opts.aspect ? { aspectRatio: opts.aspect } : {}),
          ...(opts.width ? { width: opts.width } : {}),
          ...(opts.height ? { height: opts.height } : {}),
          ...(opts.role ? { role: opts.role } : {}),
        },
      });
      ctx.out.data(res, () => ctx.out.success(`Added object to set ${id}.`));
    });

  sets
    .command("rm-item <id> <itemId>")
    .description("Remove an item from a set")
    .action(async (id: string, itemId: string) => {
      const ctx = contextFromCommand();
      const res = await ctx.client().del(`/sets/${id}/items/${itemId}`);
      ctx.out.data(res, () => ctx.out.success(`Removed item ${itemId} from set ${id}.`));
    });

  sets
    .command("generate <id>")
    .description("Generate derivative variants for a set")
    .action(async (id: string) => {
      const ctx = contextFromCommand();
      const res = await ctx.client().post(`/sets/${id}/generate`, { body: {} });
      ctx.out.data(res, () => ctx.out.success(`Generation enqueued for set ${id}.`));
    });

  sets
    .command("rm <id>")
    .alias("delete")
    .description("Delete a set")
    .option("-y, --yes", "skip confirmation")
    .action(async (id: string, opts: { yes?: boolean }) => {
      const ctx = contextFromCommand();
      await confirmDestructive(ctx, `Delete set ${id}?`, opts.yes);
      const res = await ctx.client().del(`/sets/${id}`);
      ctx.out.data(res, () => ctx.out.success(`Set ${id} deleted.`));
    });
}
