/**
 * Spinner factory pre-themed to brand cyan. Becomes a no-op in JSON / non-TTY
 * mode so it never writes to stdout or corrupts machine output.
 */
import ora, { type Ora } from "ora";

export interface SpinnerLike {
  update(text: string): void;
  succeed(text?: string): void;
  fail(text?: string): void;
  stop(): void;
}

const noop: SpinnerLike = {
  update() {},
  succeed() {},
  fail() {},
  stop() {},
};

export function spinner(text: string, opts: { json: boolean }): SpinnerLike {
  if (opts.json || !process.stderr.isTTY) return noop;
  const instance: Ora = ora({
    text,
    color: "cyan",
    spinner: "dots",
    stream: process.stderr,
  }).start();
  return {
    update(t) {
      instance.text = t;
    },
    succeed(t) {
      instance.stopAndPersist({ symbol: "✔", text: t ?? text });
    },
    fail(t) {
      instance.fail(t ?? text);
    },
    stop() {
      instance.stop();
    },
  };
}
