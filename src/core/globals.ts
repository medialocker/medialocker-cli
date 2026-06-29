/**
 * Global flags (--json, --url, --api-key, --profile, --no-color, --verbose) are
 * pre-parsed out of argv so they work in ANY position (`medialocker media list
 * --json` as well as `medialocker --json media list`). Commander only recognizes
 * root options before the subcommand, so we strip these before handing the rest
 * to commander.
 *
 * The parsed flags are stashed in a module singleton that command handlers read
 * via getGlobalFlags().
 */

export interface GlobalFlags {
  json: boolean;
  color: boolean;
  verbose: boolean;
  profile?: string;
  url?: string;
  apiKey?: string;
}

const VALUE_FLAGS: Record<string, keyof GlobalFlags> = {
  "--profile": "profile",
  "--url": "url",
  "--api-key": "apiKey",
};

let current: GlobalFlags = { json: false, color: true, verbose: false };

export function getGlobalFlags(): GlobalFlags {
  return current;
}

export function setGlobalFlags(flags: GlobalFlags): void {
  current = flags;
}

/** Parse + strip global flags from a user arg list (argv without node/script). */
export function parseGlobalFlags(args: string[]): {
  globals: GlobalFlags;
  rest: string[];
} {
  const globals: GlobalFlags = { json: false, color: true, verbose: false };
  const rest: string[] = [];

  for (let i = 0; i < args.length; i++) {
    const a = args[i]!;

    if (a === "--") {
      rest.push(...args.slice(i));
      break;
    }
    if (a === "--json") {
      globals.json = true;
      continue;
    }
    if (a === "--no-color") {
      globals.color = false;
      continue;
    }
    if (a === "--color") {
      globals.color = true;
      continue;
    }
    if (a === "--verbose") {
      globals.verbose = true;
      continue;
    }

    // Value flags: support `--flag value` and `--flag=value`.
    const eq = a.indexOf("=");
    const name = eq === -1 ? a : a.slice(0, eq);
    const field = VALUE_FLAGS[name];
    if (field) {
      if (eq !== -1) {
        (globals[field] as string) = a.slice(eq + 1);
      } else {
        const next = args[i + 1];
        if (next === undefined) {
          // Let commander report the missing value via the (kept) root option.
          rest.push(a);
        } else {
          (globals[field] as string) = next;
          i++;
        }
      }
      continue;
    }

    rest.push(a);
  }

  return { globals, rest };
}
