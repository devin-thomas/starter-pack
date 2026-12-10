import { analyticsHost } from "./analytics-config";

// Same-origin proxy for PostHog US cloud: the browser only talks to this site.
// /ingest/static/* and /ingest/array/* go to the asset host; everything else is ingestion.
const PREFIX: string = "/ingest";
const ASSET_ORIGIN: string = "https://us-assets.i.posthog.com";
const API_ORIGIN: string = "https://us.i.posthog.com";

// Request headers PostHog needs. Cookies, auth and Cloudflare headers stay on this site.
const FORWARDED_REQUEST_HEADERS: readonly string[] = [
  "accept",
  "accept-encoding",
  "accept-language",
  "content-encoding",
  "content-type",
  "user-agent",
];

export function posthogUpstream(url: URL): URL | null {
  if (url.pathname !== PREFIX && !url.pathname.startsWith(`${PREFIX}/`))
    return null;
  const path: string = url.pathname.slice(PREFIX.length) || "/";
  const origin: string =
    path.startsWith("/static/") || path.startsWith("/array/")
      ? ASSET_ORIGIN
      : API_ORIGIN;
  return new URL(`${path}${url.search}`, origin);
}

export type ProxyFetch = (request: Request) => Promise<Response>;

export async function routePosthog(
  request: Request,
  fetchUpstream: ProxyFetch = (upstream: Request): Promise<Response> =>
    fetch(upstream),
): Promise<Response | null> {
  const url: URL = new URL(request.url);
  if (!analyticsHost(url.hostname)) return null;
  const upstream: URL | null = posthogUpstream(url);
  if (upstream === null) return null;
  if (!["GET", "HEAD", "POST", "OPTIONS"].includes(request.method)) {
    return new Response(null, {
      status: 405,
      headers: { Allow: "GET, HEAD, POST, OPTIONS" },
    });
  }
  const headers: Headers = new Headers();
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value: string | null = request.headers.get(name);
    if (value !== null) headers.set(name, value);
  }
  // fetch() sets Host from the upstream URL. PostHog reads the visitor's address from here.
  const visitor: string | null = request.headers.get("cf-connecting-ip");
  if (visitor !== null) headers.set("x-forwarded-for", visitor);
  const body: ArrayBuffer | null =
    request.method === "POST" ? await request.arrayBuffer() : null;
  const response: Response = await fetchUpstream(
    new Request(upstream.toString(), {
      method: request.method,
      headers,
      body,
      redirect: "manual",
    }),
  );
  const responseHeaders: Headers = new Headers(response.headers);
  responseHeaders.delete("set-cookie");
  // Ingestion answers are per request; only SDK assets may be cached, by PostHog's own headers.
  if (upstream.origin === API_ORIGIN)
    responseHeaders.set("cache-control", "no-store");
  return new Response(request.method === "HEAD" ? null : response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: responseHeaders,
  });
}
