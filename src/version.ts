/**
 * Resolves the package version at runtime from package.json, which sits one level
 * above both `src/` (dev via tsx) and `dist/` (built), and is shipped in `files`.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

function read(): string {
  try {
    const pkgUrl = new URL("../package.json", import.meta.url);
    const pkg = JSON.parse(readFileSync(fileURLToPath(pkgUrl), "utf8"));
    return typeof pkg.version === "string" ? pkg.version : "0.0.0";
  } catch {
    return "0.0.0";
  }
}

export const VERSION = read();
