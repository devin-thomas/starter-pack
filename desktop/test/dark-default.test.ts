// Desktop apps are dark by default (D-020, D-022). This app's page is the guided
// site, which is dark in its own markup. The shell still chooses the window
// theme in electron/theme.ts, and only a light the person picked is kept.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { CHOSEN_BY_USER, DEFAULT_THEME, chosenPatch, resetPatch, resolveTheme } from '../electron/theme.ts';
import { SITE_THEME_KEY, THEME_BOOT, THEME_BOOT_JS } from '../electron/page-shell.ts';

const root = path.join(import.meta.dirname, '..');

test('the shell starts dark with no saved choice, and keeps only a light the person picked', () => {
  assert.equal(DEFAULT_THEME, 'dark');
  for (const none of [undefined, null, '', 'dark', 'system', 'auto', 1, {}, 'LIGHT']) assert.deepEqual(resolveTheme({ theme: none }), { theme: 'dark', reset: false }, String(none));
  for (const mark of [undefined, null, '', 'page', 'system', true, 'USER']) assert.deepEqual(resolveTheme({ theme: 'light', themeChosenBy: mark }), { theme: 'dark', reset: true }, String(mark));
  assert.deepEqual(resolveTheme({ theme: 'light', themeChosenBy: CHOSEN_BY_USER }), { theme: 'light', reset: false });
  assert.deepEqual(resolveTheme({ theme: 'dark', themeChosenBy: CHOSEN_BY_USER }), { theme: 'dark', reset: false });
  assert.deepEqual(chosenPatch('light'), { theme: 'light', themeChosenBy: 'user' });
  const before: Record<string, unknown> = { theme: 'light', themeChosenBy: 'page', bounds: 1 };
  assert.equal(JSON.stringify({ ...before, ...resetPatch() }), '{"theme":"dark","bounds":1}');
});

test('the main window takes its theme from resolveTheme, never from the system, and saves only a pick', () => {
  const window = fs.readFileSync(path.join(root, 'electron', 'window.ts'), 'utf8');
  assert.match(window, /resolveTheme\(saved\)/, 'electron/window.ts must choose the theme with resolveTheme (electron/theme.ts)');
  assert.match(window, /if \(resolved\.reset\) save\(resetPatch\(\)\)/, 'a saved light that was never a pick must be rewritten dark');
  assert.doesNotMatch(window, /shouldUseDarkColors/, 'a first run must not follow the system theme');
  assert.doesNotMatch(window, /nativeTheme\.on\(/, 'the window must not follow the system theme while it runs');
  const main = fs.readFileSync(path.join(root, 'electron', 'main.ts'), 'utf8');
  assert.match(main, /if \(chosen === true\) writeState\(chosenPatch\(theme\)\)/, 'app:theme must save the theme only when the person picked it, with the mark');
  assert.doesNotMatch(main, /writeState\(\{ theme \}\)/, 'the page telling the window its theme must not be saved as a choice');
});

test('the guided site is dark before any script runs', () => {
  const html = fs.readFileSync(path.join(root, '..', 'index.html'), 'utf8');
  assert.match(html, /data-theme="dark"/);
  assert.match(html, /content="dark"/);
  // The tokens live in src/ui.css: the default (:root) is the dark theme, and light applies only
  // through data-theme="light", which only a person's pick sets (public/theme-boot.js, the shell).
  const css = fs.readFileSync(path.join(root, '..', 'src', 'ui.css'), 'utf8');
  assert.match(css, /:root,\s*\[data-theme="dark"\]\s*\{\s*color-scheme:\s*dark;/, 'src/ui.css: the default theme must be dark');
  assert.doesNotMatch(css, /:root[^{]*\{[^}]*color-scheme:\s*light/, 'src/ui.css: :root must never be light');
  assert.match(css, /\[data-theme="light"\]\s*\{\s*color-scheme:\s*light;/, 'src/ui.css: light applies only through data-theme="light"');
  assert.doesNotMatch(css, /prefers-color-scheme/, 'src/ui.css must not follow the system theme');
  // The site's own pre-paint script yields to the theme the shell names in the address.
  const boot = fs.readFileSync(path.join(root, '..', 'public', 'theme-boot.js'), 'utf8');
  assert.match(boot, /theme=\/\.test\(location\.hash\)\) return;/, 'public/theme-boot.js must leave the page alone when the shell names a theme');
  assert.doesNotMatch(boot, /prefers-color-scheme/);
});

test('the shell can name a light theme, and an unnamed page stays dark', () => {
  assert.match(THEME_BOOT_JS, /theme=\(light\|dark\)/);
  assert.match(THEME_BOOT_JS, /dataset\.theme=named\[1\]/);
  assert.match(THEME_BOOT, /src="\/desktop-theme\.js"/);
  assert.doesNotMatch(THEME_BOOT_JS, /prefers-color-scheme/);
});

test('the named theme is copied to the site pick, and a pick in the page reaches the shell', () => {
  // A load without the name (a reload on another route, Go Home) reads the site's saved pick.
  const menu = fs.readFileSync(path.join(root, '..', 'src', 'SiteMenu.tsx'), 'utf8');
  const key = /export const themeStorageKey = "([^"]+)"/.exec(menu)?.[1];
  assert.equal(SITE_THEME_KEY, key, 'electron/page-shell.ts SITE_THEME_KEY must equal themeStorageKey in src/SiteMenu.tsx');
  assert.ok(THEME_BOOT_JS.includes(`localStorage.setItem('${SITE_THEME_KEY}','light')`), 'a named light must be saved where the site reads it');
  assert.ok(THEME_BOOT_JS.includes(`localStorage.removeItem('${SITE_THEME_KEY}')`), 'a named dark must clear the site pick');
  // The site's toggle tells the shell, which saves it as the person's pick (D-022).
  assert.match(menu, /setTheme\?\.\(theme, true\)/, 'the site toggle must call the bridge setTheme(theme, true)');
  assert.match(menu, /tellDesktop\(next\)/, 'the site toggle must tell the desktop app what was picked');
  // The site's pre-paint script runs on loads without a name and reads that same key.
  const boot = fs.readFileSync(path.join(root, '..', 'public', 'theme-boot.js'), 'utf8');
  assert.ok(boot.includes(`localStorage.getItem("${SITE_THEME_KEY}")`), 'public/theme-boot.js must read the key the shell writes');
});
