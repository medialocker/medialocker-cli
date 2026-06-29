import type { Command } from "commander";
import { contextFromCommand } from "../util.js";
import { setProfileFields } from "../../core/config.js";

export function registerLogout(program: Command): void {
  program
    .command("logout")
    .description("Remove the stored API key from the active profile")
    .action(() => {
      const ctx = contextFromCommand();
      const profileName = ctx.creds.profileName;
      const next = setProfileFields(ctx.config, profileName, {
        apiKey: undefined,
        accessKeyId: undefined,
        org: undefined,
      });
      ctx.saveConfig(next);
      ctx.out.data({ status: "logged_out", profile: profileName }, () => {
        ctx.out.success(`Cleared credentials for profile "${profileName}".`);
      });
    });
}
