import { test } from "node:test";
import assert from "node:assert/strict";
import { setColorEnabled } from "../ui/theme.js";
import { truncate, formatBytes, formatCount, nullDash, formatDate } from "../ui/format.js";

setColorEnabled(false);

test("truncate keeps short strings and ellipsizes long ones", () => {
  assert.equal(truncate("hello", 10), "hello");
  assert.equal(truncate("abcdefghij", 5), "abcd…");
});

test("formatBytes scales units", () => {
  assert.equal(formatBytes(0), "0 B");
  assert.equal(formatBytes(512), "512 B");
  assert.equal(formatBytes(1024), "1.0 KB");
  assert.equal(formatBytes(1024 * 1024), "1.0 MB");
  assert.equal(formatBytes("1073741824"), "1.0 GB");
  assert.equal(formatBytes(null), "—");
});

test("formatCount uses locale grouping", () => {
  assert.equal(formatCount(1234567), "1,234,567");
});

test("nullDash falls back to em dash", () => {
  assert.equal(nullDash(undefined), "—");
  assert.equal(nullDash(""), "—");
  assert.equal(nullDash("x"), "x");
});

test("formatDate handles iso and epoch and junk", () => {
  assert.equal(formatDate(null), "—");
  assert.equal(formatDate("not-a-date"), "not-a-date");
  // Rendered in local time, so assert the shape rather than a tz-specific value.
  assert.match(formatDate("2026-01-02T03:04:05Z"), /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
});
