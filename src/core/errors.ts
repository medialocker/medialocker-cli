/**
 * Error types carrying an `exitCode` so the top-level handler can map failures to
 * meaningful process exit codes for scripting.
 */

export const ExitCode = {
  OK: 0,
  GENERIC: 1,
  USAGE: 2,
  AUTH: 3,
  NETWORK: 4,
  NOT_FOUND: 5,
} as const;

export type ExitCodeValue = (typeof ExitCode)[keyof typeof ExitCode];

export class CliError extends Error {
  readonly exitCode: ExitCodeValue;
  /** Optional actionable hint shown beneath the error message. */
  readonly hint?: string;

  constructor(message: string, opts: { exitCode?: ExitCodeValue; hint?: string } = {}) {
    super(message);
    this.name = "CliError";
    this.exitCode = opts.exitCode ?? ExitCode.GENERIC;
    this.hint = opts.hint;
  }
}

export class AuthError extends CliError {
  constructor(message: string, hint?: string) {
    super(message, { exitCode: ExitCode.AUTH, hint });
    this.name = "AuthError";
  }
}

export class NetworkError extends CliError {
  constructor(message: string, hint?: string) {
    super(message, { exitCode: ExitCode.NETWORK, hint });
    this.name = "NetworkError";
  }
}

export class NotFoundError extends CliError {
  constructor(message: string, hint?: string) {
    super(message, { exitCode: ExitCode.NOT_FOUND, hint });
    this.name = "NotFoundError";
  }
}

export class UsageError extends CliError {
  constructor(message: string, hint?: string) {
    super(message, { exitCode: ExitCode.USAGE, hint });
    this.name = "UsageError";
  }
}

export function isCliError(err: unknown): err is CliError {
  return err instanceof CliError;
}
