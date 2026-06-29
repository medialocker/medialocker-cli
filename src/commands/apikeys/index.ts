import type { Command } from "commander";
import { contextFromCommand, confirmDestructive, splitList } from "../util.js";
import { renderTable } from "../../ui/table.js";
import { truncate, formatDate } from "../../ui/format.js";

interface ApiKey {
  id: string;
  name: string;
  accessKeyId?: string;
  scopes?: string[];
  bucketScope?: string | null;
  expiresAt?: string;
  createdAt?: string;
  lastUsedAt?: string | null;
}

export function registerApiKeys(program: Command): void {
  const keys = program.command("apikeys").description("Manage API keys");

  keys
    .command("list")
    .alias("ls")
    .description("List API keys (secrets are never shown)")
    .action(async () => {
      const ctx = contextFromCommand();
      const res = await ctx.client().get<{ apiKeys: ApiKey[] } | ApiKey[]>("/api-keys");
      const items = Array.isArray(res) ? res : (res.apiKeys ?? []);
      ctx.out.data(items, () => {
        if (!items.length) return ctx.out.note("No API keys yet.");
        ctx.out.line(
          renderTable(
            ["Name", "Access key", "Scopes", "Expires", "ID"],
            items.map((k) => [
              k.name,
              k.accessKeyId ?? "—",
              (k.scopes ?? []).join(",") || "—",
              formatDate(k.expiresAt),
              truncate(k.id, 36),
            ]),
          ),
        );
      });
    });

  keys
    .command("create <name>")
    .description("Create an API key — the secret is shown ONCE")
    .option("--scopes <list>", "comma-separated: read,write,delete,admin (default read)")
    .option("--bucket <id>", "restrict the key to a single bucket id")
    .option("--expires-in <days>", "days until expiry (1–365, default 90)", (v) => parseInt(v, 10))
    .action(async (name: string, opts) => {
      const ctx = contextFromCommand();
      const scopes = splitList(opts.scopes);
      const res = await ctx.client().post<ApiKey & { secret?: string }>("/api-keys", {
        body: {
          name,
          ...(scopes ? { scopes } : {}),
          ...(opts.bucket ? { bucketId: opts.bucket } : {}),
          ...(opts.expiresIn ? { expiresInDays: opts.expiresIn } : {}),
        },
      });
      ctx.out.data(res, () => {
        ctx.out.success(`Created API key "${res.name}" (${res.id}).`);
        if (res.accessKeyId) ctx.out.line(`Access key id: ${res.accessKeyId}`);
        if (res.secret) {
          ctx.out.line("");
          ctx.out.line(`Secret (shown once — store it now):`);
          ctx.out.line(res.secret);
        }
      });
    });

  keys
    .command("revoke <id>")
    .alias("rm")
    .description("Revoke (delete) an API key")
    .option("-y, --yes", "skip confirmation")
    .action(async (id: string, opts: { yes?: boolean }) => {
      const ctx = contextFromCommand();
      await confirmDestructive(ctx, `Revoke API key ${id}?`, opts.yes);
      const res = await ctx.client().del(`/api-keys/${id}`);
      ctx.out.data(res, () => ctx.out.success(`API key ${id} revoked.`));
    });

  keys
    .command("rotate <id>")
    .description("Rotate an API key's secret — the new secret is shown ONCE")
    .action(async (id: string) => {
      const ctx = contextFromCommand();
      const res = await ctx.client().put<ApiKey & { secret?: string }>(`/api-keys/${id}/rotate`);
      ctx.out.data(res, () => {
        ctx.out.success(`Rotated API key ${id}.`);
        if (res.secret) {
          ctx.out.line("");
          ctx.out.line("New secret (shown once — store it now):");
          ctx.out.line(res.secret);
        }
      });
    });
}
