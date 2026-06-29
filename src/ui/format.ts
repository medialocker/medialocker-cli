/**
 * Small presentation helpers — pure functions, easy to unit test.
 */
import { theme } from "./theme.js";

/** Truncate long strings for table cells, keeping full value available in JSON. */
export function truncate(value: string, max = 48): string {
  if (value.length <= max) return value;
  return value.slice(0, max - 1) + "…";
}

/** Format an ISO date (or epoch-ms string) as a short local date-time. */
export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const ms = /^\d+$/.test(value) ? Number(value) : Date.parse(value);
  if (Number.isNaN(ms)) return value;
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

export function formatBool(value: boolean): string {
  return value ? theme.success("yes") : theme.dim("no");
}

export function formatCount(n: number): string {
  return n.toLocaleString("en-US");
}

export function nullDash(value: string | null | undefined): string {
  return value && value.length ? value : "—";
}

/** Human-readable byte size from a number or a bigint-as-string. */
export function formatBytes(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  let n = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(n)) return String(value);
  if (n < 1) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB", "PB"];
  let i = 0;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  const fixed = i === 0 ? String(n) : n.toFixed(n >= 100 ? 0 : 1);
  return `${fixed} ${units[i]}`;
}
