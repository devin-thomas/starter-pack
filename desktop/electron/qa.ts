// Test instrumentation for the development shell. main.ts loads it (as dist/electron/qa.mjs)
// only when the app is not packaged and a --qa-* flag is present; the packaged app does not
// include it (scripts/package.ts leaves it out, and the main bundle never imports it).
//
//   --qa-typing=<out.json>          key-event-to-frame latency while typing into the step page's question
//                                   field, with no saved question and with a 20,000-character one
//   --qa-type-then-wait=<out.json>  type a known text into the question field, report the PID and last key
//                                   time, then stay open (the kill test terminates this process from outside)
//   --qa-read-body=<out.json>       report the question field's text as restored, then quit
//   --qa-long=<n>                   with --qa-type-then-wait: start from a saved question of n characters
//   --qa-marks=<out.json>           launch and first-frame times, the display, and the result of --qa-bench
//   --qa-bench=<script.js>          run a scripted workload inside the page (measure/workload.js) and record what it returns
//   --qa-exit-after=<seconds>       quit after this long (the measurement harness uses it)
//   --qa-theme=<out.json>           the page's theme and background as it opened, then after a load of
//                                   another route without the shell's #theme= (a reload there, Go Home),
//                                   then quit; with --qa-theme-pick=1, the site's theme toggle is pressed
//                                   from the page (a DOM click) first (qa/theme-start.ts, D-028)
//
// The page is the guided site (D-024). Its one text field a person types into at length is the
// step page's question field: "Ask Starter Bot" opens it on a step route. The typing and kill
// tests open STEP_ROUTE, press that button from the page (a DOM click, no system input), and type
// into FIELD. The site saves an unsent question per step in localStorage (src/ask-draft.ts), which
// is what the kill test restores. Change STEP_ROUTE and FIELD when the site's step page changes.
//
// No key typed here is Enter: Enter in the question field sends the question to the chat, which
// the app forwards to the hosted origin. The kit's generated text breaks a line every 14 words, so
// those breaks are typed as spaces.
//
// Measurement comes from @uppercut-labs/electron-qa-measurements, a development dependency
// imported here at run time and never bundled. Every key goes into the page through the
// DevTools protocol with the page told it has focus, and every kit call is given that
// injector, so the window is never focused and no system input is used.
//
// The verdict: the premium bar's published limits decide (references/premium-bar.md, rules 7,
// 27 and 41). See qa/premium-gate.ts.
import fs from 'node:fs';
import path from 'node:path';
import { app, screen } from 'electron';
import type { BrowserWindow, KeyboardInputEvent } from 'electron';
import type { KeyInjector, WindowLike } from '@uppercut-labs/electron-qa-measurements';
import { judge } from '../qa/premium-gate.ts';
import { stackOf } from './errors.ts';

type Kit = typeof import('@uppercut-labs/electron-qa-measurements');
export interface QaOptions {
  launchedAt: number;
  system: 'windows' | 'macos' | 'linux';
}

/** The step page the typing and kill tests use. */
const STEP_ROUTE = '/start/github';
/** The step page's question field, opened by its "Ask about this step" button. */
const FIELD = 'textarea[aria-label="Ask about this step"]';
/** The button that opens the question field; hidden once the field is open. */
const OPEN_BUTTON = 'button.step-ask-open';
/**
 * Where the site keeps unsent questions (askDraftStorageKey in src/ask-draft.ts). Written out
 * here because that module needs the DOM's types; test/qa-site-field.test.ts holds them equal.
 */
export const ASK_DRAFT_KEY = 'starter-pack-ask-drafts';
/** The site's theme toggle in the header (ThemeToggle in src/SiteMenu.tsx). */
const THEME_TOGGLE = 'button.theme-toggle';

function arg(name: string): string | null {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : null;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/**
 * Ends a scenario: the app quits. Closing the window alone ends the app on Windows and Linux
 * but not on macOS, where an app stays open with no window (D-008), so the script waiting for
 * the process to end ran into its time limit there.
 */
const finish = (): void => app.quit();
const kitOf = (): Promise<Kit> => import('@uppercut-labs/electron-qa-measurements');
/** The kit's deterministic text, on one line: Enter in the question field would send it. */
const oneLine = (kit: Kit, count: number): string => kit.generateText(count).replace(/\n/g, ' ');

/**
 * The window as the kit's WindowLike, which takes input events with any `type` string where
 * Electron names its four key event types. It has no focus(): the kit cannot focus the window
 * through it, whatever it is asked.
 */
function windowFor(win: BrowserWindow): WindowLike {
  return {
    getBounds: () => win.getBounds(),
    isVisible: () => win.isVisible(),
    isFocused: () => win.isFocused(),
    close: () => win.close(),
    webContents: {
      executeJavaScript: (source) => win.webContents.executeJavaScript(source) as Promise<unknown>,
      sendInputEvent: (event) => win.webContents.sendInputEvent({ ...event, type: event.type as KeyboardInputEvent['type'] } as KeyboardInputEvent),
      reload: () => win.webContents.reload(),
      once: (event, listener) => win.webContents.once(event as 'did-finish-load', listener),
    },
  };
}

/** The DevTools protocol on this window's page, with the page behaving as focused. */
async function protocolInjector(win: BrowserWindow, kit: Kit): Promise<KeyInjector> {
  const dbg = win.webContents.debugger;
  if (!dbg.isAttached()) dbg.attach('1.3');
  const send = (method: string, params: Record<string, unknown> = {}) => dbg.sendCommand(method, params) as Promise<unknown>;
  await kit.emulatePageFocus(send);
  return kit.createProtocolInjector(send);
}

/** Polls an expression in the page until it is truthy, and returns its value. */
async function until<T>(win: BrowserWindow, expression: string, what: string, timeoutMs = 15_000): Promise<T> {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const value = (await win.webContents.executeJavaScript(expression)) as T;
    if (value) return value;
    await sleep(50);
  }
  throw new Error(`timed out waiting for ${what}`);
}

/**
 * Opens the step page and its question field, and returns the step's key. The address keeps the
 * shell's theme fragment. "Ask about this step" is clicked from the page; when a saved question
 * exists the site opens the field itself and the button is hidden.
 */
async function openStep(win: BrowserWindow): Promise<string> {
  const here = new URL(win.webContents.getURL());
  // URL.origin is "null" for the app:// scheme in Node, so the route is resolved against the address.
  if (here.pathname !== STEP_ROUTE) await win.loadURL(new URL(`${STEP_ROUTE}${here.hash}`, here).href);
  const step = await until<string>(win, `document.querySelector('section.step-ask')?.dataset.step ?? ''`, 'the step page');
  await win.webContents.executeJavaScript(`(() => { const b = document.querySelector(${JSON.stringify(OPEN_BUTTON)}); if (b && !b.hidden) b.click(); return true; })()`);
  await until<boolean>(win, `(() => { const f = document.querySelector(${JSON.stringify(FIELD)}); return !!f && f.offsetParent !== null; })()`, 'the question field');
  return step;
}

/** Saves `text` as the step's unsent question the way the site does, and reloads the page so it restores it. */
async function saveQuestion(win: BrowserWindow, kit: Kit, step: string, text: string): Promise<void> {
  await win.webContents.executeJavaScript(`localStorage.setItem(${JSON.stringify(ASK_DRAFT_KEY)}, ${JSON.stringify(JSON.stringify({ version: 1, drafts: { [step]: text } }))}); true`);
  await kit.reloadPage(windowFor(win));
  await openStep(win);
}

async function typingScenario(win: BrowserWindow, outFile: string): Promise<void> {
  const kit = await kitOf();
  const display = screen.getDisplayMatching(win.getBounds());
  const step = await openStep(win);
  let injector = await protocolInjector(win, kit);
  await sleep(800);

  // No saved question: 220 keys into the question field.
  const emptyDraft = await kit.measureTyping(windowFor(win), { field: FIELD, text: oneLine(kit, 220), injector });

  // A long question: restart the page with about 20,000 characters already saved for this step.
  await saveQuestion(win, kit, step, kit.generateText(20000));
  injector = await protocolInjector(win, kit);
  await sleep(800);
  const longDraft = await kit.measureTyping(windowFor(win), { field: FIELD, text: oneLine(kit, 220), injector });

  // Leave no saved question behind in the throwaway profile.
  await win.webContents.executeJavaScript(`localStorage.removeItem(${JSON.stringify(ASK_DRAFT_KEY)}); true`);

  const focused = win.isFocused();
  const gate = await judge({ typing: { emptyDraft, longDraft }, windowFocusedAfterTyping: focused });
  const report = {
    at: new Date().toISOString(),
    route: STEP_ROUTE,
    step,
    field: FIELD,
    display: { hz: display.displayFrequency, scale: display.scaleFactor, primary: display.id === screen.getPrimaryDisplay().id, workArea: display.workArea },
    window: kit.describeWindow(windowFor(win)),
    note: 'Times run from the key event timestamp to the end of the frame that rendered the change, on the page clock. They do not include the compositor or the display.',
    emptyDraft,
    longDraft,
    palette: null,
    gate,
    passed: gate.passed,
  };
  await kit.writeJsonReport(path.resolve(outFile), report);
}

async function typeThenWait(win: BrowserWindow, outFile: string): Promise<void> {
  const kit = await kitOf();
  const step = await openStep(win);
  const longCount = Number(arg('qa-long') ?? 0);
  if (longCount > 0) await saveQuestion(win, kit, step, kit.generateText(longCount));
  const injector = await protocolInjector(win, kit);
  await sleep(800);
  const text = `Kill test ${Date.now()}: this sentence must survive the process being terminated. `;
  const record = await kit.typeAndRecord(windowFor(win), { field: FIELD, text, injector });
  fs.writeFileSync(path.resolve(outFile), JSON.stringify({ ...record, step }));
}

/** The page's theme as the person sees it: the attribute, the body's colour and the site's saved pick. */
const THEME_PROBE = `(() => ({ theme: document.documentElement.dataset.theme ?? null, background: getComputedStyle(document.body).backgroundColor, stored: localStorage.getItem('starter-pack.theme') }))()`;

async function themeScenario(win: BrowserWindow, outFile: string): Promise<void> {
  const probe = () => win.webContents.executeJavaScript(THEME_PROBE) as Promise<Record<string, unknown>>;
  await until<boolean>(win, `!!document.querySelector('h1') && !!document.querySelector(${JSON.stringify(THEME_TOGGLE)})`, 'the page and its theme toggle');
  const report: Record<string, unknown> = { at: new Date().toISOString(), start: { url: win.webContents.getURL(), ...(await probe()) } };
  if (arg('qa-theme-pick') === '1') {
    await win.webContents.executeJavaScript(`document.querySelector(${JSON.stringify(THEME_TOGGLE)}).click(); true`);
    await sleep(500);
    report['afterPick'] = await probe();
  }
  // Another route without the shell's #theme=, as a reload there or Go Home loads it.
  const here = new URL(win.webContents.getURL());
  await win.loadURL(new URL(STEP_ROUTE, here).href);
  await until<boolean>(win, `!!document.querySelector('section.step-ask')`, 'the step page');
  report['unnamedLoad'] = { url: win.webContents.getURL(), ...(await probe()) };
  fs.writeFileSync(path.resolve(outFile), JSON.stringify(report, null, 2));
  finish();
}

async function readBody(win: BrowserWindow, outFile: string): Promise<void> {
  const kit = await kitOf();
  const step = await openStep(win);
  await sleep(600);
  const body = await kit.readField(windowFor(win), FIELD);
  fs.writeFileSync(path.resolve(outFile), JSON.stringify({ body, step }));
  finish();
}

/**
 * Launch-to-first-frame marks and an optional scripted workload, for measure/run.py. The marks
 * are written as soon as the first frame is in, before the workload runs: run.py waits for
 * firstFrameAfterLoad to time everything after it, and the workload takes most of a minute.
 */
async function marksScenario(win: BrowserWindow, outFile: string, options: QaOptions): Promise<void> {
  const kit = await kitOf();
  const exitAfter = Number(arg('qa-exit-after') ?? 0);
  const marks: Record<string, unknown> = {
    ...(await kit.measureLaunchMarks(windowFor(win), {
      launchedAt: options.launchedAt,
      getDisplay: (bounds) => {
        const d = bounds ? screen.getDisplayMatching(bounds) : screen.getPrimaryDisplay();
        return { hz: d.displayFrequency, scale: d.scaleFactor, primary: d.id === screen.getPrimaryDisplay().id };
      },
    })),
  };
  const flush = () => fs.writeFileSync(path.resolve(outFile), JSON.stringify({ pid: process.pid, marks }, null, 2));
  flush();
  if (exitAfter > 0)
    setTimeout(() => {
      flush();
      app.quit();
    }, exitAfter * 1000);
  const bench = arg('qa-bench');
  if (bench) {
    try {
      marks['bench'] = await win.webContents.executeJavaScript(fs.readFileSync(path.resolve(bench), 'utf8'));
    } catch (error) {
      marks['benchError'] = String(error);
    }
    flush();
  }
}

export async function run(win: BrowserWindow, options: QaOptions): Promise<void> {
  try {
    const marks = arg('qa-marks');
    if (marks) return await marksScenario(win, marks, options);
    const typing = arg('qa-typing');
    const typeWait = arg('qa-type-then-wait');
    const read = arg('qa-read-body');
    const theme = arg('qa-theme');
    if (theme) return await themeScenario(win, theme);
    if (typing) {
      await typingScenario(win, typing);
      finish();
    } else if (typeWait) await typeThenWait(win, typeWait);
    else if (read) await readBody(win, read);
  } catch (error) {
    process.stderr.write(`qa: ${stackOf(error)}\n`);
    const out = arg('qa-typing') ?? arg('qa-type-then-wait') ?? arg('qa-read-body') ?? arg('qa-marks') ?? arg('qa-theme');
    if (out) fs.writeFileSync(path.resolve(out), JSON.stringify({ error: stackOf(error) }));
    finish();
  }
}
