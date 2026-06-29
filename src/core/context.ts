/**
 * RunContext bundles everything a command handler needs: resolved config,
 * credentials, a lazily-built REST client, and the active output gate.
 *
 * It is created once per invocation from the global flags.
 */
import { loadConfig, saveConfig, type Config } from "./config.js";
import {
  resolveCredentials,
  requireAuth,
  type GlobalFlags,
  type ResolvedCredentials,
} from "./credentials.js";
import { createClient, type MlClient } from "./client.js";
import { createOutput, type Output } from "../ui/output.js";
import { shouldUseColor } from "../ui/theme.js";
import { VERSION } from "../version.js";

export interface ContextOptions extends GlobalFlags {
  json?: boolean;
  color?: boolean;
  verbose?: boolean;
  /** Override the config base dir (tests). */
  baseDir?: string;
}

export class RunContext {
  readonly opts: ContextOptions;
  readonly config: Config;
  readonly creds: ResolvedCredentials;
  readonly out: Output;
  private _client?: MlClient;

  constructor(opts: ContextOptions) {
    this.opts = opts;
    this.config = loadConfig(opts.baseDir);
    this.creds = resolveCredentials(this.config, opts);
    this.out = createOutput({
      json: opts.json ?? false,
      color: shouldUseColor({ color: opts.color ?? true, json: opts.json ?? false }),
      verbose: opts.verbose ?? false,
    });
  }

  /** Build (or reuse) a client. `auth: true` requires credentials to exist. */
  client(opts: { auth?: boolean } = {}): MlClient {
    if (opts.auth ?? true) requireAuth(this.creds);
    if (!this._client) {
      this._client = createClient({
        baseUrl: this.creds.baseUrl,
        authHeader: this.creds.authHeader,
        version: VERSION,
      });
    }
    return this._client;
  }

  /** Persist a mutated config back to disk. */
  saveConfig(next: Config): void {
    saveConfig(next, this.opts.baseDir);
  }
}
