import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveCredentials } from "../core/credentials.js";
import { DEFAULT_URL, type Config } from "../core/config.js";

const emptyConfig: Config = { defaultProfile: "default", profiles: {} };
const noEnv = {} as NodeJS.ProcessEnv;

test("falls back to the default URL with no auth", () => {
  const c = resolveCredentials(emptyConfig, {}, noEnv);
  assert.equal(c.baseUrl, DEFAULT_URL);
  assert.equal(c.urlSource, "default");
  assert.equal(c.authHeader, null);
});

test("precedence: flag > env > profile", () => {
  const config: Config = {
    defaultProfile: "default",
    profiles: { default: { url: "https://profile.test", apiKey: "profile-key" } },
  };
  const env = { MEDIALOCKER_API_URL: "https://env.test", MEDIALOCKER_API_KEY: "env-key" } as NodeJS.ProcessEnv;

  const flagWins = resolveCredentials(config, { url: "https://flag.test", apiKey: "flag-key" }, env);
  assert.equal(flagWins.baseUrl, "https://flag.test");
  assert.equal(flagWins.urlSource, "flag");
  assert.equal(flagWins.authHeader?.value, "Bearer flag-key");
  assert.equal(flagWins.authSource, "flag");

  const envWins = resolveCredentials(config, {}, env);
  assert.equal(envWins.baseUrl, "https://env.test");
  assert.equal(envWins.authHeader?.value, "Bearer env-key");
  assert.equal(envWins.authSource, "env");

  const profileWins = resolveCredentials(config, {}, noEnv);
  assert.equal(profileWins.baseUrl, "https://profile.test");
  assert.equal(profileWins.authHeader?.value, "Bearer profile-key");
  assert.equal(profileWins.authSource, "profile");
});

test("uses an Authorization Bearer header", () => {
  const c = resolveCredentials(emptyConfig, { apiKey: "abc" }, noEnv);
  assert.equal(c.authHeader?.name, "Authorization");
  assert.equal(c.authHeader?.value, "Bearer abc");
});

test("strips a trailing slash from the URL", () => {
  const c = resolveCredentials(emptyConfig, { url: "https://x.test/" }, noEnv);
  assert.equal(c.baseUrl, "https://x.test");
});
