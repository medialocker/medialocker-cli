import type { Command } from "commander";
import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { loadConfig } from "../../core/config.js";
import { getGlobalFlags } from "../../core/globals.js";
import { resolveCredentials, requireAuth } from "../../core/credentials.js";
import { createClient } from "../../core/client.js";
import { uploadFile } from "../../core/transfer.js";
import { VERSION } from "../../version.js";

/**
 * Runs the CLI as a stdio MCP server. IMPORTANT: stdout belongs to the MCP
 * protocol here, so this command must never write to stdout — only stderr.
 */
export function registerMcpServe(mcp: Command): void {
  mcp
    .command("serve")
    .description("Run the CLI as a stdio MCP server for AI agents")
    .action(async () => {
      const g = getGlobalFlags();
      const config = loadConfig();
      const creds = resolveCredentials(config, { url: g.url, apiKey: g.apiKey, profile: g.profile });
      requireAuth(creds);
      const client = createClient({
        baseUrl: creds.baseUrl,
        authHeader: creds.authHeader,
        version: VERSION,
      });

      const server = new McpServer({ name: "medialocker", version: VERSION });
      const asText = (data: unknown) => ({
        content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }],
      });

      server.tool(
        "list_buckets",
        "List storage buckets in the organization.",
        {},
        async () => asText(await client.get("/buckets")),
      );

      server.tool(
        "create_bucket",
        "Create a new storage bucket.",
        { name: z.string().describe("globally-unique bucket name, 3–63 chars") },
        async (args) => asText(await client.post("/buckets", { body: { name: args.name } })),
      );

      server.tool(
        "list_media",
        "List media objects, optionally filtered by bucket/kind/search.",
        {
          bucketId: z.string().optional(),
          kind: z.string().optional().describe("image|video|audio|pdf|3d|other"),
          search: z.string().optional(),
          limit: z.number().optional(),
          offset: z.number().optional(),
        },
        async (args) => asText(await client.get("/media", { query: args })),
      );

      server.tool(
        "search_media",
        "Full-text + facet search across media.",
        {
          q: z.string().optional(),
          bucketId: z.string().optional(),
          kind: z.string().optional(),
          limit: z.number().optional(),
        },
        async (args) => asText(await client.get("/search", { query: args })),
      );

      server.tool(
        "get_object",
        "Get full metadata for a media object by id.",
        { id: z.string() },
        async (args) => asText(await client.get(`/media/${args.id}`)),
      );

      server.tool(
        "get_object_url",
        "Get a presigned, time-limited download URL for an object.",
        { id: z.string(), expiresIn: z.number().optional().describe("seconds, 60–604800") },
        async (args) =>
          asText(
            await client.post("/presign/download", {
              body: { objectId: args.id, ...(args.expiresIn ? { expiresIn: args.expiresIn } : {}) },
            }),
          ),
      );

      server.tool(
        "upload_object",
        "Upload a local file to a bucket (presigned, direct to storage).",
        {
          bucketId: z.string(),
          filePath: z.string().describe("absolute path to a local file"),
          key: z.string().optional(),
          contentType: z.string().optional(),
        },
        async (args) =>
          asText(
            await uploadFile(client, {
              bucketId: args.bucketId,
              filePath: args.filePath,
              key: args.key,
              contentType: args.contentType,
            }),
          ),
      );

      server.tool(
        "get_usage",
        "Get the organization's storage and request usage snapshot.",
        {},
        async () => asText(await client.get("/usage")),
      );

      const transport = new StdioServerTransport();
      await server.connect(transport);
      process.stderr.write(`medialocker MCP server ready (stdio) → ${creds.baseUrl}\n`);
    });
}
