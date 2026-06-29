/**
 * REST client for the MediaLocker control-plane API.
 *
 * Wraps `fetch` so the `{ error: { code, message, details } }` envelope, HTTP
 * status codes, and network failures (ECONNREFUSED / DNS) become friendly
 * CliError / AuthError / NetworkError / NotFoundError instances. All paths are
 * resolved under `${baseUrl}/api`.
 */
import { randomUUID } from "node:crypto";
import { AuthError, CliError, NetworkError, NotFoundError } from "./errors.js";

export type Query = Record<string, string | number | boolean | undefined | null>;

export interface RequestOptions {
  query?: Query;
  body?: unknown;
  /** Idempotency-Key header value; auto-generated for mutations when omitted. */
  idempotencyKey?: string;
}

export interface MlClient {
  baseUrl: string;
  get<T = unknown>(path: string, opts?: RequestOptions): Promise<T>;
  post<T = unknown>(path: string, opts?: RequestOptions): Promise<T>;
  put<T = unknown>(path: string, opts?: RequestOptions): Promise<T>;
  del<T = unknown>(path: string, opts?: RequestOptions): Promise<T>;
}

export interface CreateClientOptions {
  baseUrl: string;
  authHeader?: { name: string; value: string } | null;
  version?: string;
}

interface ApiErrorBody {
  error?: { code?: string; message?: string; details?: Array<{ path?: string; message?: string }> };
}

export function createClient(opts: CreateClientOptions): MlClient {
  const apiRoot = `${opts.baseUrl}/api`;
  const userAgent = `medialocker-cli/${opts.version ?? "0.0.0"}`;

  async function request<T>(
    method: string,
    path: string,
    options: RequestOptions = {},
  ): Promise<T> {
    const url = buildUrl(apiRoot, path, options.query);
    const headers: Record<string, string> = {
      "user-agent": userAgent,
      accept: "application/json",
    };
    if (opts.authHeader) headers[opts.authHeader.name] = opts.authHeader.value;

    const isMutation = method !== "GET";
    if (isMutation) {
      headers["idempotency-key"] = options.idempotencyKey ?? randomUUID();
    }

    let bodyText: string | undefined;
    if (options.body !== undefined) {
      headers["content-type"] = "application/json";
      bodyText = JSON.stringify(options.body);
    }

    let res: Response;
    try {
      res = await fetch(url, { method, headers, body: bodyText });
    } catch (err) {
      throw mapNetworkError(err, opts.baseUrl);
    }

    if (res.status === 204) return undefined as T;

    const raw = await res.text();
    let parsed: unknown = undefined;
    if (raw) {
      try {
        parsed = JSON.parse(raw);
      } catch {
        parsed = raw;
      }
    }

    if (!res.ok) throw mapHttpError(res, parsed, opts.baseUrl);
    return parsed as T;
  }

  return {
    baseUrl: opts.baseUrl,
    get: (path, o) => request("GET", path, o),
    post: (path, o) => request("POST", path, o),
    put: (path, o) => request("PUT", path, o),
    del: (path, o) => request("DELETE", path, o),
  };
}

function buildUrl(apiRoot: string, path: string, query?: Query): string {
  const url = new URL(apiRoot + path);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));
    }
  }
  return url.toString();
}

export function mapHttpError(res: Response, body: unknown, baseUrl: string): CliError {
  const env = (body ?? {}) as ApiErrorBody;
  const apiMessage = env.error?.message;
  const code = env.error?.code;
  const details = env.error?.details
    ?.map((d) => `  • ${d.path ? `${d.path}: ` : ""}${d.message ?? ""}`)
    .join("\n");
  const message = apiMessage ?? `Request failed (HTTP ${res.status}).`;

  switch (res.status) {
    case 401:
      return new AuthError(
        message,
        "Your API key may be missing, expired, or revoked. Try `medialocker login`.",
      );
    case 403:
      return new CliError(message, {
        hint: "The key lacks the required scope, or is restricted to a different bucket.",
      });
    case 404:
      return new NotFoundError(message);
    case 409:
      return new CliError(message, { hint: details });
    case 429: {
      const retry = res.headers.get("retry-after");
      return new CliError("Rate limit exceeded (300 requests/min).", {
        hint: retry ? `Retry after ${retry}s.` : "Slow down and retry shortly.",
      });
    }
    case 400:
      return new CliError(message, { hint: details });
    default:
      if (res.status >= 500) {
        return new CliError(`Server error (HTTP ${res.status}) from ${baseUrl}.`, {
          hint: code ? `code: ${code}` : undefined,
        });
      }
      return new CliError(message, { hint: details });
  }
}

export function mapNetworkError(err: unknown, baseUrl: string): CliError {
  const code =
    (err as { cause?: { code?: string }; code?: string })?.cause?.code ??
    (err as { code?: string })?.code;
  if (
    code === "ECONNREFUSED" ||
    code === "ENOTFOUND" ||
    code === "EAI_AGAIN" ||
    code === "ETIMEDOUT" ||
    code === "UND_ERR_CONNECT_TIMEOUT"
  ) {
    return new NetworkError(
      `Could not reach the server at ${baseUrl}.`,
      "Is the URL correct and the server reachable? Set it with `medialocker config set url <url>` or --url.",
    );
  }
  if (err instanceof Error) return new NetworkError(err.message);
  return new NetworkError("A network error occurred.");
}
