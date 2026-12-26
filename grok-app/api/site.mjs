// Forwards each request to one fixed site, run by the owner of this app. A visitor chooses only the
// path and query, never the host. That site applies its own rate limits and input checks.
const LIVE_ORIGIN = "https://starter.uppercut-labs.com";
const MAX_BODY_BYTES = 50_000;

// Cookies, the host's own tokens and forwarding headers stay out because they are not listed.
const REQUEST_HEADERS = [
  "accept",
  "accept-language",
  "access-control-request-headers",
  "access-control-request-method",
  "authorization",
  "content-type",
  "idempotency-key",
  "if-modified-since",
  "if-none-match",
  "last-event-id",
  "mcp-protocol-version",
  "mcp-session-id",
  "range",
  "user-agent",
];

// fetch has already decoded the body, so its encoding and length no longer describe it.
const DROPPED_RESPONSE_HEADERS =
  /^(?:content-encoding|content-length|transfer-encoding|set-cookie|connection|keep-alive|proxy-connection|trailer|upgrade|server|cf-.*|nel|report-to|alt-svc)$/;

const refuse = (status, error) =>
  Response.json({ ok: false, error }, { status, headers: { "Cache-Control": "no-store" } });

// The host hides this app's public address, so Origin cannot be compared with it.
function sentFromThisSite(headers) {
  const site = headers.get("sec-fetch-site");
  if (site !== null) return site === "same-origin" || site === "none";
  const origin = headers.get("origin");
  return origin !== null && origin !== "null";
}

/** Reads the request body, or returns null once it passes the limit. */
async function readBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request.body ?? []) {
    size += chunk.byteLength;
    if (size > MAX_BODY_BYTES) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function localLocation(location, target) {
  const url = URL.parse(location, target);
  if (url?.origin !== LIVE_ORIGIN) return location;
  // A browser reads a leading // as another host.
  return url.pathname.replace(/^\/+/, "/") + url.search + url.hash;
}

export async function forward(request, fetchUpstream = fetch) {
  const { pathname, search } = new URL(request.url);
  const target = new URL(LIVE_ORIGIN);
  target.pathname = pathname;
  target.search = search;

  const headers = new Headers();
  for (const name of REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value !== null) headers.set(name, value);
  }

  const apiWrite = target.pathname.startsWith("/api/") && !["GET", "HEAD", "OPTIONS"].includes(request.method);
  if (apiWrite && !sentFromThisSite(request.headers)) return refuse(403, "Please submit from the Starter Pack site.");
  const origin =
    apiWrite || request.headers.get("sec-fetch-site") === "same-origin" ? LIVE_ORIGIN : request.headers.get("origin");
  if (origin !== null) headers.set("origin", origin);

  const init = { method: request.method, headers, redirect: "manual" };
  if (request.method !== "GET" && request.method !== "HEAD") {
    const body = await readBody(request);
    if (body === null) return refuse(413, "This request is too large.");
    if (body.byteLength > 0) init.body = body;
  }

  let upstream;
  try {
    upstream = await fetchUpstream(target, init);
  } catch {
    return new Response("The Starter Pack site did not respond. Please try again.", {
      status: 502,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const responseHeaders = new Headers(upstream.headers);
  for (const name of upstream.headers.keys()) {
    if (DROPPED_RESPONSE_HEADERS.test(name)) responseHeaders.delete(name);
  }
  const location = upstream.headers.get("location");
  if (location !== null) responseHeaders.set("location", localLocation(location, target));
  const bodiless = request.method === "HEAD" || [204, 205, 304].includes(upstream.status);
  return new Response(bodiless ? null : upstream.body, { status: upstream.status, headers: responseHeaders });
}

export default { fetch: (request) => forward(request) };
