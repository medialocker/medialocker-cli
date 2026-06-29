import type { Command } from "commander";
import { contextFromCommand } from "../util.js";
import { renderTable } from "../../ui/table.js";
import { formatBytes, formatCount } from "../../ui/format.js";

interface Usage {
  used: string;
  allocated: string;
  free: string;
  egress?: number | string;
  requests?: number | string;
  objectCount?: number;
  autoCapacity?: { enabled: boolean; incrementGb: number; thresholdPct: number };
}

export function registerUsage(program: Command): void {
  const usage = program.command("usage").description("Storage and request usage for your organization");

  usage
    .command("show", { isDefault: true })
    .description("Show the current usage snapshot")
    .action(async () => {
      const ctx = contextFromCommand();
      const u = await ctx.client().get<Usage>("/usage");
      ctx.out.data(u, () => {
        const pct = Number(u.allocated) > 0 ? ((Number(u.used) / Number(u.allocated)) * 100).toFixed(1) : "0";
        ctx.out.line(
          renderTable(
            ["Field", "Value"],
            [
              ["Used", `${formatBytes(u.used)} (${pct}%)`],
              ["Allocated", formatBytes(u.allocated)],
              ["Free", formatBytes(u.free)],
              ["Objects", formatCount(u.objectCount ?? 0)],
              ["Egress", formatBytes(u.egress)],
              ["Requests", formatCount(Number(u.requests ?? 0))],
              ["Auto-capacity", u.autoCapacity?.enabled ? `on (+${u.autoCapacity.incrementGb}GB @ ${u.autoCapacity.thresholdPct}%)` : "off"],
            ],
          ),
        );
      });
    });

  usage
    .command("history")
    .description("Show usage history")
    .option("--days <n>", "number of days", (v) => parseInt(v, 10))
    .action(async (opts: { days?: number }) => {
      const ctx = contextFromCommand();
      const res = await ctx.client().get("/usage/history", { query: { days: opts.days } });
      ctx.out.data(res, () => ctx.out.line(JSON.stringify(res, null, 2)));
    });

  usage
    .command("events")
    .description("Show recent usage events")
    .option("--limit <n>", "max events", (v) => parseInt(v, 10))
    .action(async (opts: { limit?: number }) => {
      const ctx = contextFromCommand();
      const res = await ctx.client().get("/usage/events", { query: { limit: opts.limit } });
      ctx.out.data(res, () => ctx.out.line(JSON.stringify(res, null, 2)));
    });
}
