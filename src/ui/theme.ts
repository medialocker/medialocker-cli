/**
 * Brand palette in one place. Colors auto-disable when not wanted (NO_COLOR,
 * --no-color, non-TTY, or --json). Everything else imports from here.
 */
import chalk, { type ChalkInstance } from "chalk";

export const BRAND = {
  violet: "#5B4EE0",
  cyan: "#22D3EE",
  bg: "#0b0a1f",
} as const;

let enabled = true;

export function setColorEnabled(value: boolean): void {
  enabled = value;
}

export function colorEnabled(): boolean {
  return enabled;
}

/** Decide whether color should be on, given flags/env/TTY. */
export function shouldUseColor(opts: { color?: boolean; json?: boolean }): boolean {
  if (opts.json) return false;
  if (opts.color === false) return false;
  if (process.env.NO_COLOR !== undefined && process.env.NO_COLOR !== "") return false;
  if (!process.stdout.isTTY) return false;
  return true;
}

function wrap(fn: (s: string) => string): (s: string) => string {
  return (s: string) => (enabled ? fn(s) : s);
}

const violet: ChalkInstance = chalk.hex(BRAND.violet);
const cyan: ChalkInstance = chalk.hex(BRAND.cyan);

export const theme = {
  brand: wrap((s) => violet.bold(s)),
  accent: wrap((s) => cyan(s)),
  heading: wrap((s) => violet.bold(s)),
  success: wrap((s) => chalk.green(s)),
  danger: wrap((s) => chalk.red(s)),
  warn: wrap((s) => chalk.yellow(s)),
  dim: wrap((s) => chalk.dim(s)),
  bold: wrap((s) => chalk.bold(s)),
  url: wrap((s) => cyan.underline(s)),
  code: wrap((s) => chalk.bgHex(BRAND.bg).hex(BRAND.cyan)(` ${s} `)),
};
