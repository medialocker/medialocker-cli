import type { Command } from "commander";
import { contextFromCommand } from "../util.js";
import { renderTable } from "../../ui/table.js";

export function registerBilling(program: Command): void {
  const billing = program.command("billing").description("View subscription, plans, and billing portal");

  billing
    .command("subscription")
    .alias("sub")
    .description("Show the current subscription (GET /billing/subscription)")
    .action(async () => {
      const ctx = contextFromCommand();
      const res = await ctx.client().get<Record<string, any>>("/billing/subscription");
      ctx.out.data(res, () => {
        const rows = Object.entries(res).map(([k, v]) => [k, typeof v === "object" ? JSON.stringify(v) : String(v)]);
        ctx.out.line(renderTable(["Field", "Value"], rows));
      });
    });

  billing
    .command("portal")
    .description("Get a Stripe billing-portal URL")
    .action(async () => {
      const ctx = contextFromCommand();
      const res = await ctx.client().get<{ url: string }>("/billing/portal");
      ctx.out.data(res, () => ctx.out.line(res.url));
    });

  billing
    .command("invoices")
    .description("List recent invoices")
    .action(async () => {
      const ctx = contextFromCommand();
      const res = await ctx.client().get("/billing/invoices");
      ctx.out.data(res, () => ctx.out.line(JSON.stringify(res, null, 2)));
    });

  billing
    .command("plans")
    .description("List available plans (public)")
    .action(async () => {
      const ctx = contextFromCommand();
      const res = await ctx.client({ auth: false }).get<{ plans?: any[] } | any[]>("/plans");
      const items = Array.isArray(res) ? res : (res.plans ?? []);
      ctx.out.data(items, () => {
        if (!items.length) return ctx.out.note("No plans returned.");
        ctx.out.line(
          renderTable(
            ["Plan", "Price", "Storage"],
            items.map((p: any) => [
              p.name ?? p.id ?? "—",
              p.priceLabel ?? (p.priceCents != null ? `$${(p.priceCents / 100).toFixed(2)}` : "—"),
              p.storageLabel ?? (p.storageGb != null ? `${p.storageGb} GB` : "—"),
            ]),
          ),
        );
      });
    });
}
