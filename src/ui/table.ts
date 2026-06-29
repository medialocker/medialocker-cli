/**
 * cli-table3 preset, themed to the brand. Returns a printable string.
 */
import Table from "cli-table3";
import { colorEnabled, theme } from "./theme.js";

export function renderTable(headers: string[], rows: string[][]): string {
  const table = new Table({
    head: headers.map((h) => (colorEnabled() ? theme.heading(h) : h)),
    style: { head: [], border: [] },
    chars: {
      top: "─",
      "top-mid": "┬",
      "top-left": "┌",
      "top-right": "┐",
      bottom: "─",
      "bottom-mid": "┴",
      "bottom-left": "└",
      "bottom-right": "┘",
      left: "│",
      "left-mid": "├",
      mid: "─",
      "mid-mid": "┼",
      right: "│",
      "right-mid": "┤",
      middle: "│",
    },
  });
  for (const row of rows) table.push(row);
  return table.toString();
}
