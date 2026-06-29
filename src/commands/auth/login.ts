import type { Command } from "commander";
import * as clack from "@clack/prompts";
import { contextFromCommand } from "../util.js";
import { createClient } from "../../core/client.js";
import { setProfileFields, DEFAULT_URL } from "../../core/config.js";
import { UsageError } from "../../core/errors.js";
import { VERSION } from "../../version.js";

export function registerLogin(program: Command): void {
  program
    .command("login")
    .description("Authenticate by storing a MediaLocker API key in your config")
    .option("--api-key <key>", "API key secret (skip the interactive prompt)")
    .option("--url <url>", "API base URL")
    .action(async (opts) => {
      const ctx = contextFromCommand();
      const profileName = ctx.creds.profileName;

      let url: string = opts.url ?? ctx.creds.baseUrl ?? DEFAULT_URL;
      let apiKey: string | undefined = opts.apiKey;

      const interactive = process.stdout.isTTY && !ctx.out.json;
      if (!apiKey && interactive) {
        const urlAns = await clack.text({
          message: "API base URL",
          initialValue: url,
        });
        if (clack.isCancel(urlAns)) throw new UsageError("Aborted.");
        url = String(urlAns).trim() || url;
        const keyAns = await clack.password({
          message: "API key secret (from the dashboard → API Keys)",
        });
        if (clack.isCancel(keyAns)) throw new UsageError("Aborted.");
        apiKey = String(keyAns).trim();
      }

      if (!apiKey) {
        throw new UsageError(
          "No API key provided.",
          "Pass --api-key, or run in an interactive terminal. Mint a key in the dashboard or with `medialocker apikeys create`.",
        );
      }

      // Verify the key against /me before saving.
      const client = createClient({
        baseUrl: url.replace(/\/+$/, ""),
        authHeader: { name: "Authorization", value: `Bearer ${apiKey}` },
        version: VERSION,
      });
      const me = await client.get<Record<string, any>>("/me");
      const org = extractOrg(me);

      const next = setProfileFields(ctx.config, profileName, {
        url: url.replace(/\/+$/, ""),
        apiKey,
        ...(org ? { org } : {}),
      });
      ctx.saveConfig(next);

      ctx.out.data({ status: "logged_in", profile: profileName, url, org }, () => {
        ctx.out.success(`Logged in to ${url} (profile: ${profileName}).`);
        if (org) ctx.out.note(`Organization: ${org}`);
      });
    });
}

function extractOrg(me: Record<string, any>): string | undefined {
  return me?.currentOrg?.id ?? me?.organizations?.[0]?.id;
}
