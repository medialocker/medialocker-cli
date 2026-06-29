/**
 * Persistent config: `~/.config/medialocker/config.json` (honors $XDG_CONFIG_HOME).
 * Holds per-profile server URL + credentials, so it is written with 0600 perms.
 *
 * All functions take an explicit `baseDir` so they are trivially unit-testable
 * with a temp directory.
 */
import { homedir } from "node:os";
import { join } from "node:path";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  chmodSync,
} from "node:fs";
import { z } from "zod";
import { CliError } from "./errors.js";

export const DEFAULT_URL = "https://api.medialocker.io";
export const DEFAULT_PROFILE = "default";

export const ProfileSchema = z.object({
  url: z.string().url().optional(),
  /** The API key secret sent as `Authorization: Bearer <apiKey>`. */
  apiKey: z.string().optional(),
  /** The public `ml_…` access key id, stored for display only. */
  accessKeyId: z.string().optional(),
  /** Cached org id from the last `whoami`, for display. */
  org: z.string().optional(),
});
export type Profile = z.infer<typeof ProfileSchema>;

export const ConfigSchema = z.object({
  defaultProfile: z.string().default(DEFAULT_PROFILE),
  profiles: z.record(z.string(), ProfileSchema).default({}),
});
export type Config = z.infer<typeof ConfigSchema>;

const EMPTY_CONFIG: Config = { defaultProfile: DEFAULT_PROFILE, profiles: {} };

/** Resolve the config directory, honoring XDG and an explicit override. */
export function configDir(baseDir?: string): string {
  if (baseDir) return baseDir;
  const xdg = process.env.XDG_CONFIG_HOME;
  const root = xdg && xdg.trim() ? xdg : join(homedir(), ".config");
  return join(root, "medialocker");
}

export function configPath(baseDir?: string): string {
  return join(configDir(baseDir), "config.json");
}

export function loadConfig(baseDir?: string): Config {
  const path = configPath(baseDir);
  if (!existsSync(path)) return structuredClone(EMPTY_CONFIG);
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(path, "utf8"));
  } catch {
    throw new CliError(`Config file at ${path} is not valid JSON.`, {
      hint: "Fix or delete it, then re-run.",
    });
  }
  const parsed = ConfigSchema.safeParse(raw);
  if (!parsed.success) {
    throw new CliError(`Config file at ${path} has an invalid shape.`, {
      hint: "Delete it to start fresh, or correct the offending fields.",
    });
  }
  return parsed.data;
}

export function saveConfig(config: Config, baseDir?: string): void {
  const dir = configDir(baseDir);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true, mode: 0o700 });
  const path = configPath(baseDir);
  writeFileSync(path, JSON.stringify(config, null, 2) + "\n", { mode: 0o600 });
  // Ensure perms even if the file pre-existed with looser bits.
  try {
    chmodSync(path, 0o600);
  } catch {
    /* best effort on platforms without chmod semantics */
  }
}

/** Name of the profile to use given an explicit `--profile` flag. */
export function resolveProfileName(config: Config, flagProfile?: string): string {
  return flagProfile ?? config.defaultProfile ?? DEFAULT_PROFILE;
}

export function getProfile(config: Config, name: string): Profile {
  return config.profiles[name] ?? {};
}

/** Returns a new Config with the given profile fields merged in. */
export function setProfileFields(
  config: Config,
  name: string,
  fields: Partial<Profile>,
): Config {
  const next: Config = {
    defaultProfile: config.defaultProfile,
    profiles: { ...config.profiles },
  };
  next.profiles[name] = { ...(next.profiles[name] ?? {}), ...fields };
  return next;
}
