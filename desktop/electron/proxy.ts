// Forwards /api/chat and /api/feedback to the hosted site. The request body is
// read here first: Chromium's net.fetch does not accept the page's stream as a
// request body. The response body is returned unread, so a chat answer streams.
// The hosted chat handler allows a request only when its Origin is the request
// URL's own origin (chatOriginAllowed in src/chat.ts). A main-process fetch is
// not a browser request, so this sends the hosted origin as Origin.
import { net } from 'electron';

const REQUEST_HEADERS: readonly string[] = ['content-type', 'accept', 'accept-language'];
const RESPONSE_HEADERS: readonly string[] = ['content-type', 'cache-control', 'retry-after'];

export async function forwardToHost(request: Request, hostedOrigin: string): Promise<Response> {
  const incoming = new URL(request.url);
  const target = new URL(`${incoming.pathname}${incoming.search}`, hostedOrigin);
  const headers = new Headers();
  for (const name of REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value !== null) headers.set(name, value);
  }
  headers.set('origin', new URL(hostedOrigin).origin);
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  const body = hasBody ? await request.arrayBuffer() : null;
  let upstream: Response;
  try {
    upstream = await net.fetch(target.href, {
      method: request.method,
      headers,
      body,
      redirect: 'manual',
    });
  } catch {
    return new Response('The guide could not be reached.', { status: 502, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  }
  const out = new Headers();
  for (const name of RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value !== null) out.set(name, value);
  }
  return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers: out });
}
