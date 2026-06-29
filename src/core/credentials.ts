/**
 * The single source of truth for auth + URL resolution.
 *
 * Precedence (highest wins):
 *   1. explicit flags (--url, --api-key)
 *   2. environment (MEDIALOCKER_API_URL, MEDIALOCKER_API_KEY)
 *   3. active profile in the config file
 *   4. built-in default URL (https://api.medialocker.io)
 *
 * MediaLocker authenticates with an API-key secret sent as a Bearer token.
 */
import { AuthError } from "./errors.js";
import {
  DEFAULT_URL,
  getProfile,
  resolveProfileName,
  type Config,
} from "./config.js";

export type Source = "flag" | "env" | "profile" | "default";

export interface GlobalFlags {
  url?: string;
  apiKey?: string;
  profile?: string;
}

export interface ResolvedCredentials {
  baseUrl: string;
  urlSource: Source;
  profileName: string;
  /** Header pair to authenticate, or null when no credentials are available. */
  authHeader: { name: string; value: string } | null;
  authSource: Source | null;
}

function firstDefined<T>(
  ...candidates: Array<[T | undefined, Source]>
): [T, Source] | null {
  for (const [value, source] of candidates) {
    if (value !== undefined && value !== null && value !== "") {
      return [value, source];
    }
  }
  return null;
}

function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

export function resolveCredentials(
  config: Config,
  flags: GlobalFlags,
  env: NodeJS.ProcessEnv = process.env,
): ResolvedCredentials {
  const profileName = resolveProfileName(config, flags.profile);
  const profile = getProfile(config, profileName);

  // URL resolution
  const urlPick =
    firstDefined<string>(
      [flags.url, "flag"],
      [env.MEDIALOCKER_API_URL, "env"],
      [profile.url, "profile"],
    ) ?? ([DEFAULT_URL, "default"] as [string, Source]);
  const baseUrl = stripTrailingSlash(urlPick[0]);

  // Auth resolution — an API-key secret presented as a Bearer token.
  const apiKeyPick = firstDefined<string>(
    [flags.apiKey, "flag"],
    [env.MEDIALOCKER_API_KEY, "env"],
    [profile.apiKey, "profile"],
  );

  if (apiKeyPick) {
    return {
      baseUrl,
      urlSource: urlPick[1],
      profileName,
      authHeader: { name: "Authorization", value: `Bearer ${apiKeyPick[0]}` },
      authSource: apiKeyPick[1],
    };
  }

  return {
    baseUrl,
    urlSource: urlPick[1],
    profileName,
    authHeader: null,
    authSource: null,
  };
}

/** Throw a friendly AuthError if no credentials were resolved. */
export function requireAuth(creds: ResolvedCredentials): void {
  if (!creds.authHeader) {
    throw new AuthError(
      "No API key configured.",
      "Run `medialocker login`, set `MEDIALOCKER_API_KEY`, or pass --api-key. Mint a key in the dashboard or with `medialocker apikeys create`.",
    );
  }
}
