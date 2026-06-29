import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const TSX = join(process.cwd(), "node_modules", ".bin", "tsx");
const ENTRY = join(process.cwd(), "src", "index.ts");

function run(args: string[]): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      XDG_CONFIG_HOME: mkdtempSync(join(tmpdir(), "ml-cli-home-")),
      NO_COLOR: "1",
    };
    delete env.MEDIALOCKER_API_KEY;
    delete env.MEDIALOCKER_API_URL;
    execFile(TSX, [ENTRY, ...args], { env }, (err, stdout, stderr) => {
      const code = err && typeof (err as any).code === "number" ? (err as any).code : 0;
      resolve({ code, stdout, stderr });
    });
  });
}

test("--help exits 0 and lists commands", async () => {
  const { code, stdout } = await run(["--help"]);
  assert.equal(code, 0);
  assert.match(stdout, /Usage: medialocker/);
  assert.match(stdout, /buckets/);
  assert.match(stdout, /mcp/);
});

test("--version prints the version", async () => {
  const { code, stdout } = await run(["--version"]);
  assert.equal(code, 0);
  assert.match(stdout.trim(), /^\d+\.\d+\.\d+/);
});

test("an authed command without credentials exits 3 (AuthError)", async () => {
  const { code, stdout } = await run(["--json", "buckets", "list"]);
  assert.equal(code, 3);
  assert.match(stdout, /No API key configured/);
});

test("config list works without credentials and reports the default", async () => {
  const { code, stdout } = await run(["--json", "config", "list"]);
  assert.equal(code, 0);
  const parsed = JSON.parse(stdout);
  assert.equal(parsed.authenticated, false);
  assert.equal(parsed.urlSource, "default");
});
