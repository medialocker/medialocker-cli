import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  target: "node22",
  platform: "node",
  outDir: "dist",
  clean: true,
  splitting: false,
  sourcemap: true,
  dts: false,
  shims: false,
  // Bundle our own code; keep node_modules external so the published package
  // resolves them at install time (smaller, faster builds).
  skipNodeModulesBundle: true,
});
