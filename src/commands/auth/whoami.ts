import type { Command } from "commander";
import { contextFromCommand } from "../util.js";
import { renderTable } from "../../ui/table.js";

export function registerWhoami(program: Command): void {
  program
    .command("whoami")
    .description("Show the principal behind the current API key (GET /me)")
    .action(async () => {
      const ctx = contextFromCommand();
      const client = ctx.client({ auth: true });
      const me = await client.get<Record<string, any>>("/me");

      ctx.out.data(me, () => {
        const rows: string[][] = [];
        const org = me?.currentOrg ?? me?.organizations?.[0];
        const user = me?.user ?? me;
        const scopes = user?.scopes;
        const keyName = user?.name;
        if (user?.type) rows.push(["Principal", String(user.type)]);
        if (keyName) rows.push(["API key", String(keyName)]);
        if (org?.name || org?.id) rows.push(["Organization", `${org.name ?? ""} (${org.id})`.trim()]);
        if (Array.isArray(scopes)) rows.push(["Scopes", scopes.join(", ")]);
        if (user?.bucketScope) rows.push(["Bucket scope", String(user.bucketScope)]);
        rows.push(["Endpoint", ctx.creds.baseUrl]);
        rows.push(["Profile", ctx.creds.profileName]);
        ctx.out.line(renderTable(["Field", "Value"], rows));
      });
    });
}
