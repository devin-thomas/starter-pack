// Inserted into every HTML page the app serves, before the page's own scripts.
// The shell names the theme it painted in the address (`#theme=light`), and only
// a picked light reaches it (electron/theme.ts). The site's markup is dark and its
// tokens (src/ui.css) switch to light on data-theme="light", so setting the
// attribute here gives the page the site's own light theme (D-028). The site's
// pre-paint script (public/theme-boot.js) yields to a named theme.
//
// Only the first page carries the name. A load without it (a reload after the site
// moved to another route, Go Home) falls back to the site's saved pick in
// localStorage, so the named theme is copied there too: those loads then agree
// with the window. SITE_THEME_KEY is the site's themeStorageKey (src/SiteMenu.tsx);
// test/dark-default.test.ts holds them equal.

/** Where the site keeps a light pick (themeStorageKey in src/SiteMenu.tsx). */
export const SITE_THEME_KEY = 'starter-pack.theme';

export const THEME_BOOT_JS: string =
  "(function(){var named=/(?:^#|&)theme=(light|dark)(?:&|$)/.exec(location.hash);if(!named)return;document.documentElement.dataset.theme=named[1];" +
  `try{if(named[1]==='light')localStorage.setItem('${SITE_THEME_KEY}','light');else localStorage.removeItem('${SITE_THEME_KEY}');}catch(e){}})();`;

/** A file the app serves, so the page's script-src 'self' allows it. An inline script would be refused. */
export const THEME_BOOT: string = '<script src="/desktop-theme.js"></script>';

// The title bar (premium bar rules 39 and 78). With a hidden title bar the system draws only
// the window buttons; dragging, double-click to maximize and (on Windows) snap come from the
// page's `app-region: drag` areas, and the page had none (D-034). The app inserts one strip the
// height of the title bar area, across the whole window: the buttons sit over its right end
// (or left, on a Mac and some Linux desktops), so it never needs to know which side they are
// on. The strip has the page's background, so content scrolled under the buttons is hidden.
// The site's own header is a second drag area, with its links and buttons left clickable, so
// the empty space a person reaches for at the top of the window moves the window. In full
// screen the shell gives the overlay no height (electron/window.ts, D-035), so the strip and the
// padding shrink with env(titlebar-area-height); the system answers HTCLIENT there in any case.
export const TITLEBAR_FIT: string =
  '<style>' +
  'body{padding-top:env(titlebar-area-height,0px)}' +
  '.desktop-titlebar{position:fixed;z-index:2147483000;top:0;left:0;right:0;height:env(titlebar-area-height,0px);background:var(--bg,#111419);-webkit-app-region:drag;app-region:drag}' +
  '.brand-header{-webkit-app-region:drag;app-region:drag}' +
  '.brand-header :is(a,button,input,select,textarea,summary,label,[role=button],[tabindex]),[data-radix-popper-content-wrapper],[role=dialog],[role=menu]{-webkit-app-region:no-drag;app-region:no-drag}' +
  '</style>';

/** The drag strip, first in the body so it is there before the page's script runs. */
export const TITLEBAR_STRIP: string = '<div class="desktop-titlebar" aria-hidden="true"></div>';

export function decorateHtml(html: string): string {
  const inject = `${THEME_BOOT}${TITLEBAR_FIT}`;
  let out: string;
  const head = html.indexOf('<head>');
  if (head !== -1) out = `${html.slice(0, head + '<head>'.length)}${inject}${html.slice(head + '<head>'.length)}`;
  else out = `${inject}${html}`;
  const body = /<body[^>]*>/.exec(out);
  if (body) out = `${out.slice(0, body.index + body[0].length)}${TITLEBAR_STRIP}${out.slice(body.index + body[0].length)}`;
  return out;
}
