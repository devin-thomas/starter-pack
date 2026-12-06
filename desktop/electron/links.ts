// Where a link the page asks to open is allowed to go.
// Same-site paths are already `app://` once the page is the app, so they stay.
// An absolute link to one of the site's own origins (src/site-origin.json) is
// the same page inside the app. Any other http(s) or mailto link opens in the
// default browser. The window never navigates away from app://.
import siteOrigins from '../../src/site-origin.json' with { type: 'json' };

export const SITE_ORIGINS: readonly string[] = Object.values(siteOrigins);

export type NavDecision = { kind: 'stay' } | { kind: 'in-app'; url: string } | { kind: 'external'; url: string } | { kind: 'deny' };

/** `appOrigin` is the page's origin, "app://local". */
export function decideNavigation(target: string, appOrigin: string, origins: readonly string[] = SITE_ORIGINS): NavDecision {
  let url: URL;
  let app: URL;
  try {
    url = new URL(target);
    app = new URL(appOrigin);
  } catch {
    return { kind: 'deny' };
  }
  // `app://` is not a special scheme, so its origin is the string "null".
  if (url.protocol === app.protocol && url.host === app.host) return { kind: 'stay' };
  if ((url.protocol === 'https:' || url.protocol === 'http:') && origins.includes(url.origin)) {
    app.pathname = url.pathname;
    app.search = url.search;
    app.hash = url.hash;
    return { kind: 'in-app', url: app.href };
  }
  if (url.protocol === 'https:' || url.protocol === 'http:' || url.protocol === 'mailto:') return { kind: 'external', url: url.href };
  return { kind: 'deny' };
}
