// The theme the real shell opens in, on a throwaway data folder per case, through the control
// channel only (never a second instance, never focus). Four cases (D-020, D-022):
//
//   unmarked  window.json holds light with no mark of a choice (what a page that reports its
//             starting theme, or an older build, can leave behind): the window opens dark, its
//             colour is the dark chrome colour, the page is dark, and window.json is rewritten dark.
//   chosen    window.json holds light with themeChosenBy "user": the window opens light, and the
//             mark survives the start.
//   fresh     no window.json: dark.
//   dark      window.json holds dark with no mark: dark, nothing added.
//   picked    a fresh data folder; the site's own theme toggle is pressed in the page (--qa-theme,
//             electron/qa.ts): the page turns light, the shell saves light with the mark, and the
//             next start opens light. Then a route loaded without the shell's #theme= stays light.
//   unnamed   the chosen case again, then a route loaded without #theme= (a reload on another route,
//             Go Home): the page stays light, because the named theme was copied to the site's pick.
//
// Every case also reads the page's own background, so a light that only changes an attribute and
// not the colours the person sees fails (D-028: before the site had a light theme, the page stayed
// dark under a light window).
//
// Each case also checks that the system's own parts (menus, scrollbars, the frame) follow the
// app's theme, not the system's, and that the window did not take focus. The page with scripts
// off is checked by test/dark-default.test.ts.
//
// --show-at=<x,y> opens the windows at that point (a second display, so they stay out of the way).
// --shots=<folder> writes a picture of the window in each start case there (theme-<case>.png).
// Usage: node qa/theme-start.ts   (writes qa/evidence/theme-start.json)
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Diagnostics } from '../electron/main.ts';
import { launchDev, root } from '../scripts/lib/launch.ts';

const evidence = join(root, 'qa', 'evidence');
const at = process.argv.find((a) => a.startsWith('--show-at='))?.slice(10).split(',').map(Number);
const bounds = at && at.length === 2 ? { x: at[0], y: at[1], width: 1180, height: 760 } : undefined;
const shots = process.argv.find((a) => a.startsWith('--shots='))?.slice('--shots='.length);
if (shots) mkdirSync(shots, { recursive: true });
// The window's background colours, as electron/main.ts gives them (COLOURS.chrome).
const DARK = '#141413';
const LIGHT = '#f6f5f3';
/** getBackgroundColor() answers #AARRGGBB or #RRGGBB depending on the system; compare the colour part. */
const rgb = (hex: string): string => hex.replace('#', '').slice(-6).toLowerCase();
/** Lightness 0 to 1 of a computed CSS colour: oklch() gives it directly, rgb() is weighted. */
function lightness(colour: unknown): number | null {
  if (typeof colour !== 'string') return null;
  const ok = /oklch\(\s*([\d.]+)(%?)/.exec(colour);
  if (ok?.[1]) return Number(ok[1]) / (ok[2] ? 100 : 1);
  const c = /rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/.exec(colour);
  if (c) return (0.2126 * Number(c[1]) + 0.7152 * Number(c[2]) + 0.0722 * Number(c[3])) / 255;
  return null;
}
/** The page shows the theme the person sees: light above 0.8, dark below 0.3. */
const looks = (colour: unknown, theme: 'dark' | 'light'): boolean => {
  const l = lightness(colour);
  return l !== null && (theme === 'light' ? l > 0.8 : l < 0.3);
};
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const failures: string[] = [];
const results: Record<string, unknown> = {};
const check = (trial: string, condition: unknown, message: string): void => {
  if (!condition) failures.push(`${trial}: ${message}`);
};

interface Expect {
  theme: 'dark' | 'light';
  background: string;
  /** fields window.json must hold after the start */
  savedAfter: Record<string, unknown>;
}

async function startCase(name: string, windowState: Record<string, unknown> | null, expect: Expect, keep = false): Promise<void> {
  const dataDir = join(root, 'qa', 'data', `theme-${name}`);
  if (!keep) {
    rmSync(dataDir, { recursive: true, force: true });
    mkdirSync(dataDir, { recursive: true });
  }
  if (windowState) writeFileSync(join(dataDir, 'window.json'), JSON.stringify({ ...windowState, ...(bounds ? { bounds } : {}) }));
  const app = launchDev({ dataDir, timeoutMs: 120_000 });
  try {
    const file = join(evidence, `theme-${name}-diagnostics.json`);
    // The page has to have loaded for its probe to answer: ask until it does.
    let diag: Diagnostics | null = null;
    for (let i = 0; i < 60 && !diag?.shell?.window?.page?.theme; i++) {
      await sleep(500);
      rmSync(file, { force: true });
      const reply = await app.ask([`--diagnostics=${file}`]);
      if (reply.ok && existsSync(file)) diag = JSON.parse(readFileSync(file, 'utf8')) as Diagnostics;
    }
    rmSync(file, { force: true });
    if (shots) await app.ask([`--capture=${join(shots, `theme-${name}.png`)}`]);
    const win = diag?.shell?.window;
    check(name, win?.open, 'the window is not open');
    check(name, win?.chosen?.theme === expect.theme, `the window chose ${win?.chosen?.theme}, expected ${expect.theme}`);
    check(name, win && rgb(win.backgroundColor ?? '') === rgb(expect.background), `the window background is ${win?.backgroundColor}, expected ${expect.background}`);
    check(name, win?.nativeTheme?.themeSource === expect.theme, `the system's own parts follow ${win?.nativeTheme?.themeSource}, expected ${expect.theme}`);
    check(name, win?.page?.theme === expect.theme, `the page is in ${win?.page?.theme}, expected ${expect.theme}`);
    check(name, win?.page?.dark === (expect.theme === 'dark'), `the page's colour scheme is ${win?.page?.dark ? 'dark' : 'light'}`);
    check(name, looks(win?.page?.pageBackground, expect.theme), `the page's background is ${win?.page?.pageBackground}, which does not look ${expect.theme}`);
    check(name, win?.focused === false, 'the window took focus');
    // A fresh data folder has no window.json until the window's size is first saved.
    const stateFile = join(dataDir, 'window.json');
    const saved = existsSync(stateFile) ? (JSON.parse(readFileSync(stateFile, 'utf8')) as Record<string, unknown>) : {};
    for (const [k, v] of Object.entries(expect.savedAfter)) check(name, saved[k] === v, `window.json ${k} is ${JSON.stringify(saved[k])}, expected ${JSON.stringify(v)}`);
    if (!('themeChosenBy' in expect.savedAfter)) check(name, !('themeChosenBy' in saved), `window.json has themeChosenBy ${JSON.stringify(saved['themeChosenBy'])} with no pick made`);
    const life = await app.lifecycle();
    check(name, life?.secondLaunches === 0, `the app counted ${life?.secondLaunches} second launches`);
    results[name] = {
      theme: win?.chosen?.theme,
      background: win?.backgroundColor,
      themeSource: win?.nativeTheme?.themeSource,
      page: win?.page && { theme: win.page.theme, background: win.page.pageBackground, dark: win.page.dark },
      savedAfter: saved,
    };
  } finally {
    await app.stop();
    await app.exited;
    if (!keep) rmSync(dataDir, { recursive: true, force: true });
  }
}

interface PageTheme {
  theme?: string | null;
  background?: string;
  stored?: string | null;
  url?: string;
}

/** One start with --qa-theme: the page as it opened, after an optional pick from the page, and after a load without #theme=. */
async function pageCase(name: string, dataDir: string, pick: boolean): Promise<{ start?: PageTheme; afterPick?: PageTheme; unnamedLoad?: PageTheme; error?: string; saved: Record<string, unknown> }> {
  const out = join(dataDir, '..', `theme-${name}-page.json`);
  rmSync(out, { force: true });
  const app = launchDev({ dataDir, timeoutMs: 120_000, args: [`--qa-theme=${out}`, ...(pick ? ['--qa-theme-pick=1'] : [])] });
  // The scenario closes the window when it has written its report. On macOS closing the last
  // window does not end the app (D-008), so the app is asked to quit once the report is there.
  for (let i = 0; i < 120 && !existsSync(out); i++) await sleep(500);
  await sleep(300);
  await app.stop();
  const code = await app.exited;
  const report = existsSync(out) ? (JSON.parse(readFileSync(out, 'utf8')) as { start?: PageTheme; afterPick?: PageTheme; unnamedLoad?: PageTheme; error?: string }) : { error: `no report; the app ended with ${JSON.stringify(code)}` };
  rmSync(out, { force: true });
  const stateFile = join(dataDir, 'window.json');
  const saved = existsSync(stateFile) ? (JSON.parse(readFileSync(stateFile, 'utf8')) as Record<string, unknown>) : {};
  check(name, !report.error, `the page scenario failed: ${report.error}`);
  return { ...report, saved };
}

/** A pick made with the site's own toggle is the person's pick: saved with the mark, kept on the next start, and on loads without #theme=. */
async function pickedCase(): Promise<void> {
  const name = 'picked';
  const dataDir = join(root, 'qa', 'data', `theme-${name}`);
  rmSync(dataDir, { recursive: true, force: true });
  mkdirSync(dataDir, { recursive: true });
  try {
    const run = await pageCase(name, dataDir, true);
    check(name, run.start?.theme === 'dark' && looks(run.start?.background, 'dark'), `a fresh start was not dark: ${JSON.stringify(run.start)}`);
    check(name, run.afterPick?.theme === 'light' && looks(run.afterPick?.background, 'light'), `the toggle did not turn the page light: ${JSON.stringify(run.afterPick)}`);
    check(name, run.unnamedLoad?.theme === 'light' && looks(run.unnamedLoad?.background, 'light'), `a load without #theme= after the pick was not light: ${JSON.stringify(run.unnamedLoad)}`);
    check(name, run.saved['theme'] === 'light' && run.saved['themeChosenBy'] === 'user', `the shell did not save the pick with its mark: window.json ${JSON.stringify(run.saved)}`);
    results[`${name}-in-page`] = { page: run, saved: run.saved };
    // The next start opens in the pick (results[name]).
    await startCase(name, null, { theme: 'light', background: LIGHT, savedAfter: { theme: 'light', themeChosenBy: 'user' } }, true);
  } finally {
    rmSync(dataDir, { recursive: true, force: true });
  }
}

/** A start in a saved light, then a load without #theme=: still light, the page and the window agreeing. */
async function unnamedCase(): Promise<void> {
  const name = 'unnamed';
  const dataDir = join(root, 'qa', 'data', `theme-${name}`);
  rmSync(dataDir, { recursive: true, force: true });
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(join(dataDir, 'window.json'), JSON.stringify({ theme: 'light', themeChosenBy: 'user', ...(bounds ? { bounds } : {}) }));
  try {
    const run = await pageCase(name, dataDir, false);
    check(name, run.start?.theme === 'light' && looks(run.start?.background, 'light'), `a saved light did not open light: ${JSON.stringify(run.start)}`);
    check(name, run.unnamedLoad?.theme === 'light' && looks(run.unnamedLoad?.background, 'light'), `a load without #theme= went back to ${run.unnamedLoad?.theme} (${run.unnamedLoad?.background}) under a light window`);
    results[name] = { page: run };
  } finally {
    rmSync(dataDir, { recursive: true, force: true });
  }
}

mkdirSync(evidence, { recursive: true });
await startCase('unmarked', { theme: 'light' }, { theme: 'dark', background: DARK, savedAfter: { theme: 'dark' } });
await startCase('chosen', { theme: 'light', themeChosenBy: 'user' }, { theme: 'light', background: LIGHT, savedAfter: { theme: 'light', themeChosenBy: 'user' } });
await startCase('fresh', null, { theme: 'dark', background: DARK, savedAfter: {} });
await startCase('dark', { theme: 'dark' }, { theme: 'dark', background: DARK, savedAfter: { theme: 'dark' } });
await pickedCase();
await unnamedCase();
writeFileSync(join(evidence, 'theme-start.json'), JSON.stringify({ at: new Date().toISOString(), system: process.platform, results, failures, passed: failures.length === 0 }, null, 2));
if (failures.length) {
  console.error(`theme-start: ${failures.length} failure(s)\n${failures.map((f) => `  ${f}`).join('\n')}`);
  process.exit(1);
}
console.log(`theme-start: all cases pass (${Object.keys(results).join(', ')})`);
