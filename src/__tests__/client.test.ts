import { test } from "node:test";
import assert from "node:assert/strict";
import { createClient, mapHttpError, mapNetworkError } from "../core/client.js";
import { AuthError, NetworkError, NotFoundError, CliError } from "../core/errors.js";

function res(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers });
}

test("mapHttpError maps status codes to typed errors", () => {
  assert.ok(mapHttpError(res(401, { error: { message: "nope" } }), null, "u") instanceof AuthError);
  assert.ok(mapHttpError(res(404, { error: { message: "gone" } }), { error: { message: "gone" } }, "u") instanceof NotFoundError);
  const rate = mapHttpError(res(429, {}, { "retry-after": "5" }), {}, "u");
  assert.ok(rate instanceof CliError);
  assert.match(rate.hint ?? "", /5s/);
});

test("mapHttpError surfaces the API error message", () => {
  const e = mapHttpError(res(400, { error: { message: "bad input" } }), { error: { message: "bad input" } }, "u");
  assert.equal(e.message, "bad input");
});

test("mapNetworkError recognizes connection failures", () => {
  const e = mapNetworkError({ cause: { code: "ECONNREFUSED" } }, "http://localhost:9");
  assert.ok(e instanceof NetworkError);
  assert.match(e.message, /Could not reach/);
});

test("client GET parses JSON and sends auth + query", async () => {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (url: any, init: any) => {
    calls.push({ url: String(url), init });
    return res(200, { buckets: [] });
  }) as typeof fetch;
  try {
    const client = createClient({
      baseUrl: "https://api.test",
      authHeader: { name: "Authorization", value: "Bearer k" },
      version: "9.9.9",
    });
    const out = await client.get<{ buckets: unknown[] }>("/media", { query: { limit: 10, skip: undefined } });
    assert.deepEqual(out, { buckets: [] });
    assert.equal(calls.length, 1);
    assert.equal(calls[0]!.url, "https://api.test/api/media?limit=10");
    const headers = calls[0]!.init.headers as Record<string, string>;
    assert.equal(headers["Authorization"], "Bearer k");
    assert.equal(headers["user-agent"], "medialocker-cli/9.9.9");
  } finally {
    globalThis.fetch = original;
  }
});

test("client throws a typed error on 404", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = (async () => res(404, { error: { message: "not here" } })) as typeof fetch;
  try {
    const client = createClient({ baseUrl: "https://api.test" });
    await assert.rejects(() => client.get("/media/x"), (e) => e instanceof NotFoundError);
  } finally {
    globalThis.fetch = original;
  }
});

test("client sends an Idempotency-Key on mutations", async () => {
  let header: string | undefined;
  const original = globalThis.fetch;
  globalThis.fetch = (async (_url: any, init: any) => {
    header = (init.headers as Record<string, string>)["idempotency-key"];
    return res(200, { ok: true });
  }) as typeof fetch;
  try {
    const client = createClient({ baseUrl: "https://api.test" });
    await client.post("/buckets", { body: { name: "x" } });
    assert.match(header ?? "", /[0-9a-f-]{36}/);
  } finally {
    globalThis.fetch = original;
  }
});
