import type { Command } from "commander";
import { registerLogin } from "./auth/login.js";
import { registerLogout } from "./auth/logout.js";
import { registerWhoami } from "./auth/whoami.js";
import { registerConfig } from "./config/index.js";
import { registerBuckets } from "./buckets/index.js";
import { registerMedia } from "./media/index.js";
import { registerSearch } from "./search.js";
import { registerTags } from "./tags/index.js";
import { registerCategories } from "./categories/index.js";
import { registerSets } from "./sets/index.js";
import { registerStoryboards } from "./storyboards/index.js";
import { registerUsage } from "./usage/index.js";
import { registerBilling } from "./billing/index.js";
import { registerApiKeys } from "./apikeys/index.js";
import { registerMcp } from "./mcp/index.js";

export function registerAll(program: Command): void {
  registerLogin(program);
  registerLogout(program);
  registerWhoami(program);
  registerConfig(program);
  registerBuckets(program);
  registerMedia(program);
  registerSearch(program);
  registerTags(program);
  registerCategories(program);
  registerSets(program);
  registerStoryboards(program);
  registerUsage(program);
  registerBilling(program);
  registerApiKeys(program);
  registerMcp(program);
}
