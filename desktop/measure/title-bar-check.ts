// Checks the title bar's drag areas and full screen on Windows with no system input and no
// focus (D-034, D-035). The window is asked through its control channel (--diagnostics, and
// --qa-press in a development build), the page is read through the DevTools protocol, and the
// window itself is asked what is at screen points with WM_NCHITTEST (measure/nchittest.ps1),
// which is what Windows asks before it moves, maximizes or snaps a window. Nothing is clicked.
//
//   node measure/title-bar-check.ts --out <folder> --data-dir <folder> --port <n>
//       starts the development shell (scripts/lib/launch.ts: --no-activate, the throwaway data
//       folder, a time limit, QA_WINDOW_BOUNDS) with the DevTools protocol on 127.0.0.1:<n>,
//       checks the title bar, F11 and Alt+Enter (in and out of full screen), and quits it
//   node measure/title-bar-check.ts --attach --out <folder> --data-dir <folder> --port <n>
//       checks the title bar of an app already running with that data folder and port (the
//       installed app, started by scripts\installed-check.ps1 launch with no-activate and
//       debug-port=<n>); full screen goes through the --full-screen command, as a packaged app
//       takes no --qa-press, and the app is left running
//
// Expected, in a window: HTCAPTION (2) in the 36 px strip left of the window buttons and in the
// empty middle of the site's header, HTCLIENT (1) on a header link and on page content,
// HTMAXBUTTON (9) on the maximize button (snap layouts). In full screen: HTCLIENT everywhere.
// Writes summary.json and the evidence behind each check into --out; exits 1 when one fails.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ask, launchDev, root } from '../scripts/lib/launch.ts';
import type { LaunchedApp } from '../scripts/lib/launch.ts';

const argv = process.argv.slice(2);
const opt = (name: string): string | null => {
  const i = argv.indexOf(`--${name}`);
  return i === -1 ? null : (argv[i + 1] ?? null);
};
const attach = argv.includes('--attach');
const out = resolve(opt('out') ?? '');
const dataDir = resolve(opt('data-dir') ?? '');
const port = Number(opt('port'));
if (!opt('out') || !opt('data-dir') || !Number.isInteger(port) || process.platform !== 'win32') {
  console.error('usage (Windows): node measure/title-bar-check.ts [--attach] --out <folder> --data-dir <folder> --port <n>');
  process.exit(2);
}
mkdirSync(out, { recursive: true });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface Check {
  name: string;
  pass: boolean;
  detail?: unknown;
}
const checks: Check[] = [];
const summary: Record<string, unknown> = { at: new Date().toISOString(), mode: attach ? 'attach' : 'development', checks };
const check = (name: string, pass: boolean, detail?: unknown) => {
  checks.push({ name, pass, detail });
  console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}${detail === undefined ? '' : ` ${JSON.stringify(detail)}`}`);
};

type Rect = { x: number; y: number; width: number; height: number };
interface WindowState {
  focused: boolean;
  fullScreen: boolean;
  bounds: Rect;
  contentBounds: Rect;
  mediaSourceId: string;
  display: { scaleFactor: number; primary: boolean };
  chosen: { fullScreen: [string, number][] } | null;
}
interface Diagnostics {
  pid: number;
  app: string;
  packaged: boolean;
  exe: string;
  shell: { window: WindowState; lifecycle: { secondLaunches: number; controlRequests: number } };
}

async function diagnostics(name: string, extra: string[] = []): Promise<Diagnostics> {
  const file = join(out, `${name}.json`);
  rmSync(file, { force: true });
  const reply = await ask(dataDir, [...extra, `--diagnostics=${file}`], { waitMs: 20_000, timeoutMs: 60_000 });
  if (!reply.ok || !existsSync(file)) throw new Error(`no diagnostics for ${name}: ${JSON.stringify(reply)}`);
  return JSON.parse(readFileSync(file, 'utf8')) as Diagnostics;
}

/** One expression in the app's page through the DevTools protocol. Sends no input. */
async function evaluate<T>(expression: string): Promise<T> {
  const list = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()) as { type: string; url: string; webSocketDebuggerUrl: string }[];
  const target = list.find((t) => t.type === 'page' && t.url.startsWith('app://'));
  if (!target) throw new Error(`no app page on port ${port}`);
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((done, fail) => {
    ws.onopen = done;
    ws.onerror = fail;
  });
  try {
    type Reply = { id?: number; result?: { result?: { value?: unknown }; exceptionDetails?: unknown } };
    const reply = await new Promise<Reply>((done, fail) => {
      ws.onmessage = (m) => {
        const message = JSON.parse(String(m.data)) as Reply;
        if (message.id === 1) done(message);
      };
      setTimeout(() => fail(new Error('Runtime.evaluate timed out')), 10_000);
      ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, returnByValue: true, awaitPromise: true } }));
    });
    if (reply.result?.exceptionDetails) throw new Error(JSON.stringify(reply.result.exceptionDetails));
    return reply.result?.result?.value as T;
  } finally {
    ws.close();
  }
}

type Element = { tag: string; cls: string | null; text: string; region: string | null } | null;
interface PageTitleBar {
  url: string;
  inner: { width: number; height: number };
  envTitlebarHeight: number;
  titlebarAreaRect: Rect | null;
  overlayVisible: boolean | null;
  strip: { rect: Rect; region: string | null; firstInBody: boolean } | null;
  at10: { x: number; el: Element }[];
  header: { rect: Rect; region: string | null } | null;
  guide: { rect: Rect; x: number; y: number; region: string | null; at: Element } | null;
  empty: { x: number; y: number; at: Element } | null;
  content: { x: number; y: number; at: Element } | null;
}

// What the page has at the top: the strip, the header, its "Guide" link, an empty stretch of the
// header (the longest run of points whose element is no link, button, menu or dialog) and the
// main heading. The no-drag list is the one in electron/page-shell.ts.
const PAGE = `(() => {
  const region = (el) => { const s = getComputedStyle(el); return s.getPropertyValue('-webkit-app-region') || s.getPropertyValue('app-region') || null; };
  const rect = (el) => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height }; };
  const describe = (el) => el ? { tag: el.tagName.toLowerCase(), cls: typeof el.className === 'string' ? el.className : null, text: (el.textContent || '').trim().slice(0, 40), region: region(el) } : null;
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;top:0;left:0;width:1px;height:env(titlebar-area-height,0px)';
  document.documentElement.appendChild(probe);
  const envHeight = parseFloat(getComputedStyle(probe).height);
  probe.remove();
  const strip = document.querySelector('.desktop-titlebar');
  const wco = navigator.windowControlsOverlay;
  const area = wco && wco.getTitlebarAreaRect ? wco.getTitlebarAreaRect() : null;
  const at10 = [40, Math.round(innerWidth / 2), Math.round(area ? area.x + area.width - 20 : innerWidth - 200)].map((x) => ({ x, el: describe(document.elementFromPoint(x, 10)) }));
  const header = document.querySelector('.brand-header');
  const noDrag = 'a,button,input,select,textarea,summary,label,[role=button],[tabindex],[data-radix-popper-content-wrapper],[role=dialog],[role=menu]';
  let guide = null, empty = null, headerInfo = null;
  if (header) {
    const hb = header.getBoundingClientRect();
    headerInfo = { rect: rect(header), region: region(header) };
    const link = [...header.querySelectorAll('a')].find((a) => a.textContent.trim() === 'Guide');
    if (link) { const r = rect(link); guide = { rect: r, x: r.x + r.width / 2, y: r.y + r.height / 2, region: region(link), at: describe(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) }; }
    const y = Math.round(hb.y + hb.height / 2);
    let run = null, best = null;
    for (let x = Math.ceil(hb.x) + 1; x < hb.x + hb.width - 1; x += 2) {
      const el = document.elementFromPoint(x, y);
      const ok = el && header.contains(el) && !el.closest(noDrag);
      if (ok) { run = run ? { start: run.start, end: x } : { start: x, end: x }; if (!best || run.end - run.start > best.end - best.start) best = { ...run }; } else run = null;
    }
    if (best) { const x = Math.round((best.start + best.end) / 2); empty = { x, y, at: describe(document.elementFromPoint(x, y)) }; }
  }
  const main = document.querySelector('main h1') || document.querySelector('h1');
  let content = null;
  if (main) { const r = rect(main); const x = Math.round(r.x + Math.min(r.width / 2, 200)); const y = Math.round(r.y + r.height / 2); content = { x, y, at: describe(document.elementFromPoint(x, y)) }; }
  return {
    url: location.href,
    inner: { width: innerWidth, height: innerHeight },
    envTitlebarHeight: envHeight,
    titlebarAreaRect: area ? { x: area.x, y: area.y, width: area.width, height: area.height } : null,
    overlayVisible: wco ? wco.visible : null,
    strip: strip ? { rect: rect(strip), region: region(strip), firstInBody: document.body.firstElementChild === strip } : null,
    at10, header: headerInfo, guide, empty, content,
  };
})()`;

interface HitResult {
  name: string;
  expect: string;
  code: number;
  codeName: string | null;
  pass: boolean;
  client: { x: number; y: number };
  screen: { x: number; y: number };
}

/** WM_NCHITTEST at the page's points, through measure/nchittest.ps1 on the window's own handle. */
function hitTest(name: string, diag: Diagnostics, page: PageTitleBar, fullScreen: boolean): HitResult[] {
  const w = diag.shell.window;
  // getMediaSourceId() is "window:<HWND>:0" on Windows.
  const hwnd = String(w.mediaSourceId).split(':')[1];
  const area = page.titlebarAreaRect ?? { x: 0, y: 0, width: page.inner.width, height: 0 };
  const reservedRight = page.inner.width - (area.x + area.width);
  if (!page.guide || !page.empty || !page.content) throw new Error(`${name}: the page has no Guide link, empty header stretch or heading`);
  const points = [
    { name: 'strip, left of the window buttons (y 18)', x: Math.round(area.x + area.width / 2), y: 18, expect: fullScreen ? 'HTCLIENT' : 'HTCAPTION' },
    { name: 'strip near its left end (x 200, y 10)', x: 200, y: 10, expect: fullScreen ? 'HTCLIENT' : 'HTCAPTION' },
    { name: 'empty middle of the site header', x: page.empty.x, y: page.empty.y, expect: fullScreen ? 'HTCLIENT' : 'HTCAPTION' },
    { name: 'header link "Guide"', x: Math.round(page.guide.x), y: Math.round(page.guide.y), expect: 'HTCLIENT' },
    { name: 'page content (the main heading)', x: page.content.x, y: page.content.y, expect: 'HTCLIENT' },
    // The three window buttons share the width reserved on the right; maximize is the middle one.
    { name: fullScreen ? 'where the maximize button is in a window' : 'maximize button', x: Math.round(page.inner.width - reservedRight / 2), y: 18, expect: fullScreen ? 'HTCLIENT' : 'HTMAXBUTTON' },
  ];
  const pointsFile = join(out, `${name}-points.json`);
  writeFileSync(pointsFile, JSON.stringify(points, null, 2));
  const ps = spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', join(root, 'measure', 'nchittest.ps1'), '-Hwnd', String(hwnd), '-ExpectPid', String(diag.pid), '-PointsFile', pointsFile, '-Scale', String(w.display.scaleFactor)], { encoding: 'utf8', windowsHide: true });
  if (ps.status !== 0) throw new Error(`nchittest.ps1 failed: ${ps.stderr || ps.stdout}`);
  const result = JSON.parse(ps.stdout) as { clientSize: { width: number; height: number }; results: HitResult[] };
  writeFileSync(join(out, `${name}.json`), JSON.stringify({ ...result, reservedRight }, null, 2));
  const cw = Math.round(w.contentBounds.width * w.display.scaleFactor);
  const ch = Math.round(w.contentBounds.height * w.display.scaleFactor);
  check(`${name}: the client area is the content bounds`, Math.abs(result.clientSize.width - cw) <= 2 && Math.abs(result.clientSize.height - ch) <= 2, { client: result.clientSize, contentBounds: { width: cw, height: ch } });
  for (const r of result.results) check(`${name}: ${r.name} -> ${r.codeName} (${r.code})`, r.pass, { expect: r.expect, client: r.client, screen: r.screen });
  return result.results;
}

let app: LaunchedApp | null = null;
try {
  if (!attach) {
    app = launchDev({ args: [`--remote-debugging-port=${port}`], dataDir, timeoutMs: 240_000 });
    summary['launchedPid'] = app.pid;
  }
  let first: Diagnostics | null = null;
  for (let i = 0; i < 60 && !first; i++) {
    try {
      first = await diagnostics('diagnostics-start');
    } catch {
      await sleep(1000);
    }
  }
  if (!first) throw new Error('the app did not answer through its control channel');
  for (let i = 0; i < 60; i++) {
    try {
      if (await evaluate<boolean>(`!!document.querySelector('.brand-header') && document.readyState === 'complete'`)) break;
    } catch {
      // The page is not there yet.
    }
    await sleep(500);
  }
  await sleep(1500);
  const d0 = await diagnostics('diagnostics-start');
  const w = d0.shell.window;
  summary['app'] = { version: d0.app, packaged: d0.packaged, exe: d0.exe, pid: d0.pid, bounds: w.bounds, display: w.display };
  check('the window is not focused', w.focused === false);

  const page = await evaluate<PageTitleBar>(PAGE);
  writeFileSync(join(out, 'page-title-bar.json'), JSON.stringify(page, null, 2));
  check('elementFromPoint(x, 10) is the .desktop-titlebar strip at three points across the window', page.at10.every((p) => p.el?.cls === 'desktop-titlebar'), page.at10);
  check('the strip is the first element of <body>', page.strip?.firstInBody === true);
  check("the strip's computed app-region is drag", page.strip?.region === 'drag', page.strip?.region);
  check('the strip is as tall as env(titlebar-area-height)', !!page.strip && Math.abs(page.strip.rect.height - page.envTitlebarHeight) < 0.5, { strip: page.strip?.rect.height, env: page.envTitlebarHeight });
  const configured = (JSON.parse(readFileSync(join(root, 'app.config.json'), 'utf8')) as { titleBarHeight: number }).titleBarHeight;
  check(`env(titlebar-area-height) is ${configured} px (app.config.json titleBarHeight)`, page.envTitlebarHeight === configured, page.envTitlebarHeight);
  check("the site header's app-region is drag", page.header?.region === 'drag', page.header);
  check('the header link "Guide" is no-drag', page.guide?.region === 'no-drag', page.guide);
  hitTest('nchittest-window', d0, page, false);

  // Full screen: in a development build through the keys (--qa-press), in an installed app
  // (which takes no --qa-press) through the --full-screen command.
  const toggles = attach
    ? [{ key: '--full-screen', name: 'full-screen-command', on: ['--full-screen=on'], off: ['--full-screen=off'] }]
    : ['F11', 'Alt+Enter'].map((key) => ({ key, name: key.replace('+', '-'), on: [`--qa-press=${key}`], off: [`--qa-press=${key}`] }));
  for (const [i, t] of toggles.entries()) {
    const on = await diagnostics(`diagnostics-${t.name}-on`, t.on);
    check(`${t.key} entered full screen`, on.shell.window.fullScreen === true, { fullScreen: on.shell.window.fullScreen, events: on.shell.window.chosen?.fullScreen, focused: on.shell.window.focused });
    if (i === 0) {
      const full = await evaluate<PageTitleBar>(PAGE);
      writeFileSync(join(out, 'page-full-screen.json'), JSON.stringify(full, null, 2));
      // Electron 45.6.1 keeps at least 1 px of overlay when given 0 (D-035).
      check('in full screen env(titlebar-area-height) is at most 1 px', full.envTitlebarHeight <= 1, { env: full.envTitlebarHeight, area: full.titlebarAreaRect });
      check('in full screen the header starts within 1 px of the top', (full.header?.rect.y ?? 99) <= 1, full.header?.rect);
      hitTest('nchittest-full-screen', on, full, true);
    }
    const off = await diagnostics(`diagnostics-${t.name}-off`, t.off);
    check(`${t.key} again left full screen`, off.shell.window.fullScreen === false, { fullScreen: off.shell.window.fullScreen, events: off.shell.window.chosen?.fullScreen, focused: off.shell.window.focused });
  }
  const d1 = await diagnostics('diagnostics-after');
  const after = await evaluate<PageTitleBar>(PAGE);
  check('after full screen env(titlebar-area-height) is back', after.envTitlebarHeight === configured, after.envTitlebarHeight);
  hitTest('nchittest-after-full-screen', d1, after, false);
  const last = await diagnostics('diagnostics-last');
  check('the window is still not focused', last.shell.window.focused === false);
  check('no request reached the app through a second launch', last.shell.lifecycle.secondLaunches === 0, last.shell.lifecycle);
} catch (error) {
  summary['error'] = String(error instanceof Error ? (error.stack ?? error.message) : error);
  console.error(summary['error']);
} finally {
  if (app) {
    await app.stop();
    const exit = await app.exited;
    summary['exit'] = exit;
    check('the app ended when asked to quit', exit.timedOut === false, exit);
  }
  summary['passed'] = !summary['error'] && checks.every((c) => c.pass);
  writeFileSync(join(out, 'summary.json'), JSON.stringify(summary, null, 2));
  console.log(summary['passed'] ? 'title bar check passed' : 'title bar check FAILED');
  process.exitCode = summary['passed'] ? 0 : 1;
}
