/**
 * Shared helpers for command handlers: building a RunContext from the pre-parsed
 * global flags, confirming destructive actions, and parsing common option shapes.
 */
import type { Command } from "commander";
import * as clack from "@clack/prompts";
import { RunContext } from "../core/context.js";
import { UsageError } from "../core/errors.js";
import { getGlobalFlags } from "../core/globals.js";

/**
 * Build a RunContext from the pre-parsed global flags. The `_cmd` argument is
 * accepted for call-site symmetry but globals come from the singleton, not from
 * commander (see core/globals.ts).
 */
export function contextFromCommand(_cmd?: Command): RunContext {
  const g = getGlobalFlags();
  return new RunContext({
    url: g.url,
    apiKey: g.apiKey,
    profile: g.profile,
    json: g.json,
    color: g.color,
    verbose: g.verbose,
  });
}

/**
 * Confirm a destructive action. Skipped when `--yes` is passed. In non-TTY or
 * JSON mode without `--yes`, refuses rather than hanging on a prompt.
 */
export async function confirmDestructive(
  ctx: RunContext,
  message: string,
  yes: boolean | undefined,
): Promise<void> {
  if (yes) return;
  if (ctx.out.json || !process.stdout.isTTY) {
    throw new UsageError(
      "Refusing to perform a destructive action without confirmation.",
      "Pass --yes to proceed non-interactively.",
    );
  }
  const ok = await clack.confirm({ message });
  if (clack.isCancel(ok) || !ok) {
    throw new UsageError("Aborted.");
  }
}

/** Split a comma-separated option value (e.g. --tags hero,final) into a list. */
export function splitList(value: string | undefined): string[] | undefined {
  if (!value) return undefined;
  const items = value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return items.length ? items : undefined;
}

/** Parse repeated `--set key=value` options into a record. */
export function parseKeyValues(pairs: string[] | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const pair of pairs ?? []) {
    const eq = pair.indexOf("=");
    if (eq === -1) throw new UsageError(`Invalid key=value pair: "${pair}"`);
    out[pair.slice(0, eq).trim()] = pair.slice(eq + 1);
  }
  return out;
}

/** Collector for repeatable options. */
export function collect(value: string, prev: string[]): string[] {
  return prev.concat([value]);
}
