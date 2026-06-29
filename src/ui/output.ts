/**
 * The single output gate. In --json mode, structured data goes to stdout as JSON
 * and everything else (logs, spinners, banner) is suppressed or sent to stderr,
 * keeping piped stdout pure. In human mode, the provided renderer runs.
 */
import { setColorEnabled, theme } from "./theme.js";

export interface OutputOptions {
  json: boolean;
  color: boolean;
  verbose: boolean;
}

export interface Output {
  readonly json: boolean;
  readonly verbose: boolean;
  /** Emit a result: JSON to stdout in json-mode, else run `render`. */
  data<T>(payload: T, render: (payload: T) => void): void;
  /** Human-only line to stdout (suppressed in json mode). */
  line(text?: string): void;
  /** Status note to stderr (suppressed in json mode). */
  note(text: string): void;
  success(text: string): void;
  warn(text: string): void;
  /** Verbose-only diagnostic to stderr. */
  debug(text: string): void;
}

export function createOutput(opts: OutputOptions): Output {
  const useColor = opts.color && !opts.json;
  setColorEnabled(useColor);

  return {
    json: opts.json,
    verbose: opts.verbose,

    data(payload, render) {
      if (opts.json) {
        process.stdout.write(JSON.stringify(payload, null, 2) + "\n");
      } else {
        render(payload);
      }
    },

    line(text = "") {
      if (!opts.json) process.stdout.write(text + "\n");
    },

    note(text) {
      if (!opts.json) process.stderr.write(theme.dim(text) + "\n");
    },

    success(text) {
      if (!opts.json) process.stderr.write(theme.success(`✔ ${text}`) + "\n");
    },

    warn(text) {
      if (!opts.json) process.stderr.write(theme.warn(`! ${text}`) + "\n");
    },

    debug(text) {
      if (opts.verbose && !opts.json) {
        process.stderr.write(theme.dim(`· ${text}`) + "\n");
      }
    },
  };
}

/** Render an error to stderr (human) or stdout (json) consistently. */
export function emitError(
  err: { message: string; hint?: string },
  json: boolean,
): void {
  if (json) {
    process.stdout.write(
      JSON.stringify({ error: { message: err.message, hint: err.hint } }, null, 2) +
        "\n",
    );
    return;
  }
  process.stderr.write(theme.danger(`✖ ${err.message}`) + "\n");
  if (err.hint) {
    for (const ln of err.hint.split("\n")) {
      process.stderr.write(theme.dim(`  ${ln}`) + "\n");
    }
  }
}
