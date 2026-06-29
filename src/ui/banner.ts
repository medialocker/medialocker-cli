/**
 * The branded wordmark shown on bare invocation. Always written to stderr so it
 * never pollutes piped stdout.
 */
import { theme } from "./theme.js";
import { VERSION } from "../version.js";

const TAGLINE = "Cloud object storage for media creators, from your terminal.";

export function renderBanner(): string {
  const mark = `${theme.brand("📦 medialocker")} ${theme.dim(`v${VERSION}`)}`;
  const line = theme.accent("─".repeat(58));
  return `\n${mark}\n${theme.dim(TAGLINE)}\n${line}\n`;
}

export function printBanner(): void {
  process.stderr.write(renderBanner() + "\n");
}
