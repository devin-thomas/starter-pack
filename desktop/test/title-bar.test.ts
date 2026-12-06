// The title bar and full screen (D-034). With a hidden title bar the system draws only the
// window buttons; moving the window, double-click to maximize and snap layouts come from the
// page's drag areas, which the app inserts into every page it serves. Full screen on Windows
// and Linux comes from keys the shell handles itself.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decorateHtml, TITLEBAR_FIT, TITLEBAR_STRIP } from '../electron/page-shell.ts';
import { barHeight, facts, overlayHeight } from '../electron/platform.ts';

const page = '<!doctype html><html lang="en"><head><title>x</title></head><body class="site"><div id="root"></div></body></html>';

test('every served page gets a drag strip as the first thing in its body', () => {
  const html = decorateHtml(page);
  assert.ok(html.includes(`<body class="site">${TITLEBAR_STRIP}<div id="root">`), html);
  assert.equal(html.split(TITLEBAR_STRIP).length, 2, 'one strip');
  assert.ok(html.indexOf(TITLEBAR_FIT) < html.indexOf('</head>'), 'the styles are in the head');
});

test('the strip drags, fills the title bar area and keeps the page clickable below it', () => {
  assert.match(TITLEBAR_FIT, /\.desktop-titlebar\{[^}]*position:fixed/);
  assert.match(TITLEBAR_FIT, /\.desktop-titlebar\{[^}]*height:env\(titlebar-area-height,0px\)/);
  assert.match(TITLEBAR_FIT, /\.desktop-titlebar\{[^}]*-webkit-app-region:drag/);
  assert.match(TITLEBAR_FIT, /body\{padding-top:env\(titlebar-area-height,0px\)\}/);
  // The header's empty space drags too; its controls and any menu or dialog over it do not.
  assert.match(TITLEBAR_FIT, /\.brand-header\{-webkit-app-region:drag/);
  assert.match(TITLEBAR_FIT, /\.brand-header :is\(a,button,[^)]*\)[^{]*\[role=dialog\][^{]*\{-webkit-app-region:no-drag/);
});

test('a page without a body tag is still decorated, without a strip', () => {
  const html = decorateHtml('<p>fragment</p>');
  assert.ok(html.startsWith('<script'), html);
  assert.equal(html.includes(TITLEBAR_STRIP), false);
});

test('F11 and Alt+Enter toggle full screen where there is no menu bar', () => {
  const keys = facts().shellKeys;
  if (process.platform === 'darwin') {
    assert.ok(keys.some((k) => k.keys === 'Control+Command+F' && k.does === 'full screen'));
    return;
  }
  const full = keys.filter((k) => k.does === 'full screen').map((k) => [k.keys, k.match]);
  assert.deepEqual(full, [
    ['F11', { key: 'f11' }],
    ['Alt+Enter', { key: 'enter', alt: true }],
  ]);
});

test('full screen gives the title bar overlay no height, and leaving it gives the bar back (D-035)', () => {
  const config = { titleBarHeight: 36 };
  assert.equal(overlayHeight(true, config), 0);
  assert.equal(overlayHeight(false, config), barHeight(config));
});

test('the window fits its overlay when it enters and leaves full screen, and a theme change keeps that height', () => {
  const source = readFileSync(new URL('../electron/window.ts', import.meta.url), 'utf8');
  assert.match(source, /win\.on\('enter-full-screen', \(\) => \{[^}]*fitOverlay\(\);/);
  assert.match(source, /win\.on\('leave-full-screen', \(\) => \{[^}]*fitOverlay\(\);/);
  assert.match(source, /const fitOverlay = \(\) => \{[\s\S]*?setTitleBarOverlay\(\{ height: platform\.overlayHeight\(win\.isFullScreen\(\), config\) \}\)/);
  assert.match(source, /symbolColor: colours\.symbol\[theme\], height: platform\.overlayHeight\(win\.isFullScreen\(\), config\)/);
});
