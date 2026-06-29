import { homedir } from "node:os";
import { join } from "node:path";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { Command } from "commander";
import { contextFromCommand } from "../util.js";
import { UsageError } from "../../core/errors.js";
import { theme } from "../../ui/theme.js";

/** Claude Desktop config location (best-effort, macOS/Linux). */
function claudeDesktopConfigPath(): string {
  if (process.platform === "darwin") {
    return join(homedir(), "Library", "Application Support", "Claude", "claude_desktop_config.json");
  }
  const base = process.env.XDG_CONFIG_HOME || join(homedir(), ".config");
  return join(base, "Claude", "claude_desktop_config.json");
}

export function registerMcpInstall(mcp: Command): void {
  mcp
    .command("install")
    .description("Print (or write) an MCP client config block for this CLI")
    .option("--client <client>", "target client: claude | cursor", "claude")
    .option("--write", "merge into Claude Desktop's config file")
    .action(async (opts, cmd: Command) => {
      const ctx = contextFromCommand(cmd);
      if (opts.client !== "claude" && opts.client !== "cursor") {
        throw new UsageError(`Unsupported client "${opts.client}".`, "Supported: claude, cursor.");
      }

      // Carry the resolved server URL; include the API key only if one is set.
      const env: Record<string, string> = { MEDIALOCKER_API_URL: ctx.creds.baseUrl };
      if (ctx.creds.authHeader) {
        env.MEDIALOCKER_API_KEY = ctx.creds.authHeader.value.replace(/^Bearer\s+/i, "");
      }

      const serverEntry = { command: "medialocker", args: ["mcp", "serve"], env };

      if (opts.write && opts.client === "claude") {
        const path = claudeDesktopConfigPath();
        const merged = mergeConfig(path, serverEntry);
        const dir = join(path, "..");
        if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
        writeFileSync(path, JSON.stringify(merged, null, 2) + "\n");
        ctx.out.data({ written: path, server: serverEntry }, () => {
          ctx.out.success(`Added "medialocker" MCP server to ${path}`);
          ctx.out.note("Restart Claude Desktop to pick it up.");
        });
        return;
      }

      const snippet = { mcpServers: { medialocker: serverEntry } };
      ctx.out.data(snippet, (s) => {
        const target =
          opts.client === "claude"
            ? `Claude Desktop config (${claudeDesktopConfigPath()})`
            : "your Cursor MCP settings (~/.cursor/mcp.json)";
        ctx.out.line(theme.heading(`Add this to ${target}:`));
        ctx.out.line("");
        ctx.out.line(JSON.stringify(s, null, 2));
        ctx.out.line("");
        if (opts.client === "claude") ctx.out.note("Or run with --write to merge it automatically.");
      });
    });
}

function mergeConfig(path: string, serverEntry: Record<string, unknown>): Record<string, any> {
  let existing: Record<string, any> = {};
  if (existsSync(path)) {
    try {
      existing = JSON.parse(readFileSync(path, "utf8"));
    } catch {
      throw new UsageError(`Existing config at ${path} is not valid JSON.`);
    }
  }
  existing.mcpServers = existing.mcpServers ?? {};
  existing.mcpServers.medialocker = serverEntry;
  return existing;
}
