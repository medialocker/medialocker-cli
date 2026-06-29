import type { Command } from "commander";
import { contextFromCommand, confirmDestructive, splitList } from "../util.js";
import { renderTable } from "../../ui/table.js";
import { truncate, formatCount } from "../../ui/format.js";
import { UsageError } from "../../core/errors.js";

interface Storyboard {
  id: string;
  name: string;
  clipCount?: number;
  clips?: unknown[];
  createdAt?: string;
}

export function registerStoryboards(program: Command): void {
  const sb = program.command("storyboards").description("Manage storyboards (ordered clip sequences)");

  sb
    .command("list")
    .alias("ls")
    .description("List storyboards")
    .action(async () => {
      const ctx = contextFromCommand();
      const res = await ctx.client().get<{ storyboards: Storyboard[] } | Storyboard[]>("/storyboards");
      const items = Array.isArray(res) ? res : (res.storyboards ?? []);
      ctx.out.data(items, () => {
        if (!items.length) return ctx.out.note("No storyboards yet.");
        ctx.out.line(
          renderTable(
            ["Name", "Clips", "ID"],
            items.map((s) => [s.name, formatCount(s.clipCount ?? s.clips?.length ?? 0), truncate(s.id, 36)]),
          ),
        );
      });
    });

  sb
    .command("create <name>")
    .description("Create a storyboard")
    .action(async (name: string) => {
      const ctx = contextFromCommand();
      const s = await ctx.client().post<Storyboard>("/storyboards", { body: { name } });
      ctx.out.data(s, () => ctx.out.success(`Created storyboard "${s.name}" (${s.id}).`));
    });

  sb
    .command("info <id>")
    .description("Show a storyboard and its clips")
    .action(async (id: string) => {
      const ctx = contextFromCommand();
      const s = await ctx.client().get<Storyboard & Record<string, any>>(`/storyboards/${id}`);
      ctx.out.data(s, () => {
        ctx.out.line(renderTable(["Field", "Value"], [
          ["Name", s.name],
          ["ID", s.id],
          ["Clips", formatCount(s.clipCount ?? s.clips?.length ?? 0)],
          ["Created", s.createdAt ?? "—"],
        ]));
      });
    });

  sb
    .command("add-clip <id>")
    .description("Append a clip (object) to a storyboard")
    .requiredOption("--object <objectId>", "object id to add as a clip")
    .option("--position <n>", "insert position", (v) => parseInt(v, 10))
    .option("--note <text>", "clip note")
    .action(async (id: string, opts) => {
      const ctx = contextFromCommand();
      const res = await ctx.client().post(`/storyboards/${id}/clips`, {
        body: {
          objectId: opts.object,
          ...(opts.position !== undefined ? { position: opts.position } : {}),
          ...(opts.note ? { note: opts.note } : {}),
        },
      });
      ctx.out.data(res, () => ctx.out.success(`Added clip to storyboard ${id}.`));
    });

  sb
    .command("reorder <id>")
    .description("Reorder clips by id")
    .requiredOption("--clips <ids>", "comma-separated clip IDs in the new order")
    .action(async (id: string, opts: { clips: string }) => {
      const ctx = contextFromCommand();
      const clipIds = splitList(opts.clips);
      if (!clipIds) throw new UsageError("Provide clip ids via --clips.");
      const res = await ctx.client().put(`/storyboards/${id}/clips/reorder`, { body: { clipIds } });
      ctx.out.data(res, () => ctx.out.success(`Reordered ${clipIds.length} clip(s).`));
    });

  sb
    .command("update-clip <id> <clipId>")
    .description("Update a clip's position or note")
    .option("--position <n>", "new position", (v) => parseInt(v, 10))
    .option("--note <text>", "new note")
    .action(async (id: string, clipId: string, opts) => {
      const ctx = contextFromCommand();
      const res = await ctx.client().put(`/storyboards/${id}/clips/${clipId}`, {
        body: {
          ...(opts.position !== undefined ? { position: opts.position } : {}),
          ...(opts.note !== undefined ? { note: opts.note } : {}),
        },
      });
      ctx.out.data(res, () => ctx.out.success(`Updated clip ${clipId}.`));
    });

  sb
    .command("rm-clip <id> <clipId>")
    .description("Remove a clip from a storyboard")
    .action(async (id: string, clipId: string) => {
      const ctx = contextFromCommand();
      const res = await ctx.client().del(`/storyboards/${id}/clips/${clipId}`);
      ctx.out.data(res, () => ctx.out.success(`Removed clip ${clipId}.`));
    });

  sb
    .command("rm <id>")
    .alias("delete")
    .description("Delete a storyboard")
    .option("-y, --yes", "skip confirmation")
    .action(async (id: string, opts: { yes?: boolean }) => {
      const ctx = contextFromCommand();
      await confirmDestructive(ctx, `Delete storyboard ${id}?`, opts.yes);
      const res = await ctx.client().del(`/storyboards/${id}`);
      ctx.out.data(res, () => ctx.out.success(`Storyboard ${id} deleted.`));
    });
}
