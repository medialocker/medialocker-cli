import type { Command } from "commander";
import { contextFromCommand } from "../util.js";
import { setProfileFields, type Config } from "../../core/config.js";
import { UsageError } from "../../core/errors.js";
import { renderTable } from "../../ui/table.js";

const SETTABLE = ["url", "api-key", "default-profile"] as const;

export function registerConfig(program: Command): void {
  const config = program.command("config").description("Manage CLI configuration and profiles");

  config
    .command("set <key> <value>")
    .description(`Set a config value (${SETTABLE.join(" | ")})`)
    .action((key: string, value: string) => {
      const ctx = contextFromCommand();
      let next: Config = ctx.config;
      const profile = ctx.creds.profileName;
      switch (key) {
        case "url":
          next = setProfileFields(ctx.config, profile, { url: value.replace(/\/+$/, "") });
          break;
        case "api-key":
          next = setProfileFields(ctx.config, profile, { apiKey: value });
          break;
        case "default-profile":
          next = { defaultProfile: value, profiles: ctx.config.profiles };
          break;
        default:
          throw new UsageError(`Unknown config key "${key}".`, `Valid keys: ${SETTABLE.join(", ")}`);
      }
      ctx.saveConfig(next);
      ctx.out.data({ status: "set", key, profile }, () => {
        ctx.out.success(`Set ${key} on profile "${profile}".`);
      });
    });

  config
    .command("get <key>")
    .description("Get a single resolved config value")
    .action((key: string) => {
      const ctx = contextFromCommand();
      let value: string | undefined;
      switch (key) {
        case "url":
          value = ctx.creds.baseUrl;
          break;
        case "api-key":
          value = ctx.creds.authHeader ? "(set)" : undefined;
          break;
        case "default-profile":
          value = ctx.config.defaultProfile;
          break;
        default:
          throw new UsageError(`Unknown config key "${key}".`, `Valid keys: ${SETTABLE.join(", ")}`);
      }
      ctx.out.data({ key, value: value ?? null }, () => {
        ctx.out.line(value ?? "(unset)");
      });
    });

  config
    .command("list")
    .description("Show the effective configuration and where each value comes from")
    .action(() => {
      const ctx = contextFromCommand();
      const payload = {
        profile: ctx.creds.profileName,
        url: ctx.creds.baseUrl,
        urlSource: ctx.creds.urlSource,
        authenticated: Boolean(ctx.creds.authHeader),
        authSource: ctx.creds.authSource,
        defaultProfile: ctx.config.defaultProfile,
        profiles: Object.keys(ctx.config.profiles),
      };
      ctx.out.data(payload, () => {
        ctx.out.line(
          renderTable(
            ["Field", "Value", "Source"],
            [
              ["profile", payload.profile, ""],
              ["url", payload.url, payload.urlSource],
              ["authenticated", payload.authenticated ? "yes" : "no", payload.authSource ?? ""],
              ["default-profile", payload.defaultProfile, ""],
              ["profiles", payload.profiles.join(", ") || "—", ""],
            ],
          ),
        );
      });
    });
}
