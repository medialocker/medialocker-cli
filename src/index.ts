import { Command } from "commander";
import { registerAll } from "./commands/index.js";
import { VERSION } from "./version.js";
import { renderBanner } from "./ui/banner.js";
import { setColorEnabled, shouldUseColor } from "./ui/theme.js";
import { emitError } from "./ui/output.js";
import { CliError, ExitCode, isCliError } from "./core/errors.js";
import { parseGlobalFlags, setGlobalFlags, getGlobalFlags } from "./core/globals.js";

export function buildProgram(): Command {
  const program = new Command();

  program
    .name("medialocker")
    .description("📦 MediaLocker — cloud object storage for media creators, from your terminal.")
    .version(VERSION, "-v, --version", "print the version")
    // Pre-parsed in main() so they work in any position; declared here purely so
    // they appear in --help.
    .option("--json", "machine-readable JSON output")
    .option("--profile <name>", "config profile to use")
    .option("--url <url>", "API base URL (overrides config/env)")
    .option("--api-key <key>", "API key secret (overrides config/env)")
    .option("--no-color", "disable colored output")
    .option("--verbose", "verbose diagnostics on stderr")
    .showHelpAfterError("(add --help for usage)");

  program.addHelpText("beforeAll", () => {
    const g = getGlobalFlags();
    setColorEnabled(shouldUseColor({ color: g.color, json: g.json }));
    return renderBanner();
  });

  registerAll(program);

  // Bare invocation → banner + help.
  program.action(() => {
    program.help();
  });

  return program;
}

export async function main(argv: string[]): Promise<number> {
  // argv is the full process.argv; user args start at index 2.
  const { globals, rest } = parseGlobalFlags(argv.slice(2));
  setGlobalFlags(globals);
  setColorEnabled(shouldUseColor({ color: globals.color, json: globals.json }));

  const program = buildProgram();
  const reconstructed = [argv[0]!, argv[1]!, ...rest];

  try {
    await program.parseAsync(reconstructed);
    return ExitCode.OK;
  } catch (err) {
    if (isCliError(err)) {
      emitError({ message: err.message, hint: err.hint }, globals.json);
      return err.exitCode;
    }
    const message = err instanceof Error ? err.message : String(err);
    emitError({ message }, globals.json);
    if (globals.verbose && err instanceof Error && err.stack) {
      process.stderr.write(err.stack + "\n");
    }
    return ExitCode.GENERIC;
  }
}

const code = await main(process.argv);
if (code !== 0) process.exitCode = code;

export { CliError };
