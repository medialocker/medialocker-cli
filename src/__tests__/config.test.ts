import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  loadConfig,
  saveConfig,
  setProfileFields,
  getProfile,
  DEFAULT_PROFILE,
} from "../core/config.js";

function tmp(): string {
  return mkdtempSync(join(tmpdir(), "ml-cli-cfg-"));
}

test("loadConfig returns an empty config when no file exists", () => {
  const cfg = loadConfig(tmp());
  assert.equal(cfg.defaultProfile, DEFAULT_PROFILE);
  assert.deepEqual(cfg.profiles, {});
});

test("saveConfig round-trips and writes 0600 perms", () => {
  const dir = tmp();
  const cfg = setProfileFields(loadConfig(dir), DEFAULT_PROFILE, {
    url: "https://api.example.test",
    apiKey: "secret123",
  });
  saveConfig(cfg, dir);

  const reloaded = loadConfig(dir);
  assert.equal(getProfile(reloaded, DEFAULT_PROFILE).url, "https://api.example.test");
  assert.equal(getProfile(reloaded, DEFAULT_PROFILE).apiKey, "secret123");

  const mode = statSync(join(dir, "config.json")).mode & 0o777;
  assert.equal(mode, 0o600);
});

test("setProfileFields merges without clobbering other fields", () => {
  const dir = tmp();
  let cfg = setProfileFields(loadConfig(dir), DEFAULT_PROFILE, { url: "https://a.test" });
  cfg = setProfileFields(cfg, DEFAULT_PROFILE, { apiKey: "k" });
  assert.equal(getProfile(cfg, DEFAULT_PROFILE).url, "https://a.test");
  assert.equal(getProfile(cfg, DEFAULT_PROFILE).apiKey, "k");
});
