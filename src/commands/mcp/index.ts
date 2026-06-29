import type { Command } from "commander";
import { registerMcpServe } from "./serve.js";
import { registerMcpInstall } from "./install.js";

export function registerMcp(program: Command): void {
  const mcp = program
    .command("mcp")
    .description("Model Context Protocol integration for AI agents");
  registerMcpServe(mcp);
  registerMcpInstall(mcp);
}
