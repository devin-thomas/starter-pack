import assert from "node:assert/strict";
import test from "node:test";
import siteOrigins from "../src/site-origin.json";

type Upstream = (url: URL, init: RequestInit) => Promise<Response>;
type Forward = (request: Request, fetchUpstream: Upstream) => Promise<Response>;

const moduleUrl = new URL("../grok-app/api/site.mjs", import.meta.url).href;
const { forward } = (await import(moduleUrl)) as { forward: Forward };

const live = siteOrigins.canonicalOrigin;
const app = "https://provider-address.example";

/** Sends one request through the app and records what the live site received. */
async function send(path: string, init: RequestInit = {}, reply: () => Response = () => new Response("ok")) {
  const seen: { url: string; method: string; headers: Headers; body: string; redirect: string | undefined }[] = [];
  const response = await forward(new Request(app + path, init), async (url, sent) => {
    seen.push({
      url: url.href,
      method: sent.method ?? "GET",
      headers: new Headers(sent.headers),
      body: await new Response(sent.body ?? null).text(),
      redirect: sent.redirect,
    });
    return reply();
  });
  return { response, seen, sent: seen[0] };
}

const write = (headers: Record<string, string>, body = "{}"): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json", ...headers },
  body,
});

test("the path and query reach the live site unchanged", async () => {
  const { response, sent } = await send("/phases/1?step=a%20b&x=1");
  assert.equal(sent?.url, `${live}/phases/1?step=a%20b&x=1`);
  assert.equal(sent?.method, "GET");
  assert.equal(await response.text(), "ok");
});

test("a visitor cannot choose another host", async () => {
  for (const path of ["//evil.example/x", "/\\evil.example/x", "/https://evil.example/x", "/@evil.example/x", "/.//evil.example"]) {
    const { sent } = await send(path);
    assert.ok(sent, path);
    assert.equal(new URL(sent.url).origin, live, path);
  }
});

test("only listed request headers are sent on", async () => {
  const { sent } = await send(
    "/mcp",
    write({
      Accept: "text/event-stream",
      Authorization: "Bearer caller",
      "MCP-Protocol-Version": "2025-06-18",
      Cookie: "session=1",
      "X-Cursor-App-Token": "secret",
      Forwarded: "for=192.0.2.1",
      "X-Forwarded-Host": "provider-address.example",
      "X-Forwarded-For": "192.0.2.1",
      "X-Vercel-Id": "iad1",
      "CF-Connecting-IP": "192.0.2.1",
    }),
  );
  assert.deepEqual(Object.fromEntries(sent?.headers ?? []), {
    accept: "text/event-stream",
    authorization: "Bearer caller",
    "content-type": "application/json",
    "mcp-protocol-version": "2025-06-18",
  });
});

test("API writes from this app reach the live site as its own origin", async () => {
  for (const headers of [
    { "Sec-Fetch-Site": "same-origin", Origin: "https://starterpack.apps.grok.bot" },
    { "Sec-Fetch-Site": "none" },
    { Origin: "https://starterpack.apps.grok.bot" },
  ] as Record<string, string>[]) {
    const { response, sent } = await send("/api/feedback", write(headers, '{"kind":"x"}'));
    assert.equal(response.status, 200);
    assert.equal(sent?.headers.get("origin"), live);
    assert.equal(sent?.body, '{"kind":"x"}');
  }
});

test("API writes from other sites are refused before the live site sees them", async () => {
  for (const headers of [
    { "Sec-Fetch-Site": "cross-site", Origin: live },
    { "Sec-Fetch-Site": "same-site", Origin: "https://other.apps.grok.bot" },
    { Origin: "null" },
    {},
  ] as Record<string, string>[]) {
    for (const path of ["/api/chat", "/x/../api/chat"]) {
      const { response, seen } = await send(path, write(headers));
      assert.equal(response.status, 403);
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.deepEqual(await response.json(), { ok: false, error: "Please submit from the Starter Pack site." });
      assert.equal(seen.length, 0);
    }
  }
});

test("the live site still decides which origins may use MCP", async () => {
  const other = await send("/mcp", write({ "Sec-Fetch-Site": "cross-site", Origin: "https://other.example" }));
  assert.equal(other.sent?.headers.get("origin"), "https://other.example");
  const own = await send("/mcp", write({ "Sec-Fetch-Site": "same-origin", Origin: "https://starterpack.apps.grok.bot" }));
  assert.equal(own.sent?.headers.get("origin"), live);
  const agent = await send("/mcp", write({}));
  assert.equal(agent.sent?.headers.get("origin"), null);
});

test("redirects within the live site stay on this address", async () => {
  const cases = [
    [`${live}/start/make?a=1#b`, "/start/make?a=1#b"],
    ["/start/make", "/start/make"],
    [`${live}//evil.example/x`, "/evil.example/x"],
    ["https://github.com/devin-thomas/skills", "https://github.com/devin-thomas/skills"],
    ["//cdn.example/x", "//cdn.example/x"],
  ] as const;
  for (const [location, expected] of cases) {
    const { response, sent } = await send("/start/try", {}, () => new Response(null, { status: 301, headers: { Location: location } }));
    assert.equal(sent?.redirect, "manual");
    assert.equal(response.status, 301);
    assert.equal(response.headers.get("location"), expected);
  }
});

test("transport headers and cookies are removed and the rest are kept", async () => {
  const kept = {
    "access-control-allow-origin": "*",
    "cache-control": "public, max-age=60",
    "content-disposition": "attachment",
    "content-type": "text/markdown",
    etag: '"abc"',
    link: `<${live}/>; rel="canonical"`,
    "retry-after": "60",
  };
  const { response } = await send("/AGENTS.md", {}, () =>
    new Response("body", {
      status: 429,
      headers: {
        ...kept,
        "Content-Encoding": "br",
        "Content-Length": "999",
        "Transfer-Encoding": "chunked",
        "Set-Cookie": "a=1",
        Connection: "keep-alive",
        Server: "cloudflare",
        "CF-Ray": "1",
        "CF-Cache-Status": "HIT",
        NEL: "{}",
        "Report-To": "{}",
        "Alt-Svc": "h3",
      },
    }),
  );
  assert.equal(response.status, 429);
  assert.deepEqual(Object.fromEntries(response.headers), kept);
  assert.equal(await response.text(), "body");
});

test("the reply streams before the live site has finished it", async () => {
  let finish = (): void => {};
  const { response } = await send("/api/chat", write({ "Sec-Fetch-Site": "same-origin" }), () =>
    new Response(
      new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode("first"));
          finish = () => controller.close();
        },
      }),
    ),
  );
  const reader = response.body?.getReader();
  const first = await reader?.read();
  assert.equal(new TextDecoder().decode(first?.value), "first");
  finish();
  assert.equal((await reader?.read())?.done, true);
});

test("replies that cannot have a body have none", async () => {
  const head = await send("/", { method: "HEAD" }, () => new Response("page", { headers: { ETag: '"a"' } }));
  assert.equal(head.sent?.method, "HEAD");
  assert.equal(head.response.body, null);
  assert.equal(head.response.headers.get("etag"), '"a"');
  for (const status of [204, 205, 304]) {
    const { response } = await send("/", {}, () => new Response(null, { status }));
    assert.equal(response.status, status);
    assert.equal(response.body, null);
  }
});

test("a body the live site could accept passes and a larger one is refused", async () => {
  const own = { "Sec-Fetch-Site": "same-origin" };
  const largest = await send("/api/feedback", write(own, "x".repeat(48_000)));
  assert.equal(largest.sent?.body.length, 48_000);
  const over = await send("/api/feedback", write(own, "x".repeat(60_000)));
  assert.equal(over.response.status, 413);
  assert.equal(over.seen.length, 0);
});

test("a failed connection answers 502 without details", async () => {
  const { response } = await send("/", {}, () => {
    throw new Error("connect ECONNREFUSED 192.0.2.1");
  });
  assert.equal(response.status, 502);
  assert.match(response.headers.get("content-type") ?? "", /^text\/plain/);
  assert.doesNotMatch(await response.text(), /ECONNREFUSED|192\.0\.2\.1/);
});
