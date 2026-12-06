// The only surface the page can reach. Context isolation and the sandbox are
// on; the page gets these functions and nothing else from Electron. The list is
// exactly `DesktopBridge` in src/bridge.ts: `satisfies` below checks the types, and
// test/preload.test.ts compares the names. Each function is one narrow call;
// ipcRenderer itself is never exposed. The page never sees a file path: files are
// named by opaque ids the main process keeps (a dropped file's location is resolved
// here with webUtils.getPathForFile and sent straight to the main process).
//
// A sandboxed preload must be one CommonJS file that requires nothing but electron, so
// scripts/build-electron.ts bundles this into dist/electron/preload.cjs.
import { contextBridge, ipcRenderer } from 'electron';
import type { IpcRendererEvent } from 'electron';
import type { DesktopBridge } from '../src/bridge.ts';

/** Subscribes `listener` to one channel from the shell; returns the unsubscribe function. */
function subscribe<T>(channel: string, listener: (payload: T) => void): () => void {
  if (typeof listener !== 'function') return () => {};
  const forward = (_event: IpcRendererEvent, payload: T) => listener(payload);
  ipcRenderer.on(channel, forward);
  return () => {
    ipcRenderer.removeListener(channel, forward);
  };
}

type Page = {
    location: { origin: string; assign: (url: string) => void; reload: () => void };
    history: { back: () => void; forward: () => void };
};
const page = globalThis as unknown as Page;

/** Menu commands the shell carries out. The guided pages have no command registry of their own. */
const NAVIGATION: Record<string, () => void> = {
    'go-home': () => page.location.assign(`${page.location.origin}/`),
    'go-back': () => page.history.back(),
    'go-forward': () => page.history.forward(),
    reload: () => page.location.reload(),
};
ipcRenderer.on('app:menu-command', (_event: IpcRendererEvent, command: unknown) => {
  if (typeof command === 'string') NAVIGATION[command]?.();
});

// The guided site keeps a person's work in localStorage: the unsent question for each step
// (src/ask-draft.ts) and the progress checks (src/flow-store.ts). Chromium commits localStorage
// to disk only seconds after a write, so a killed app or a lost machine lost everything typed
// in the last few seconds (pnpm qa:kill restored 0 of 82 characters killed 600 ms after the last
// key). The page's own input and change events reach this isolated world, so after each one the
// shell is asked to write DOM storage to disk: once FLUSH_MS after the first event of a burst,
// then again for any event after that, so the last key is on disk within FLUSH_MS and a long
// run of typing is written every FLUSH_MS, not once per key. The request carries nothing.
const FLUSH_MS = 100;
let flushTimer: ReturnType<typeof setTimeout> | null = null;
const requestFlush = (): void => {
  if (flushTimer !== null) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    ipcRenderer.send('app:flush-storage');
  }, FLUSH_MS);
};
/** The window's event target; this project's types have no DOM. */
const events = globalThis as unknown as { addEventListener: (type: string, listener: () => void, capture: boolean) => void };
events.addEventListener('input', requestFlush, true);
events.addEventListener('change', requestFlush, true);

type Result<K extends keyof DesktopBridge> = Awaited<ReturnType<DesktopBridge[K]>>;

contextBridge.exposeInMainWorld('desktop', {
  bootstrap: () => ipcRenderer.invoke('app:bootstrap') as Promise<Result<'bootstrap'>>,
  setTheme: (theme, chosen) => ipcRenderer.send('app:theme', theme, chosen),
  saveState: (key, json) => ipcRenderer.send('app:save-state', key, json),
  onMenuCommand: (listener) => subscribe('app:menu-command', listener),
  setMenuState: (enabled) => ipcRenderer.send('app:menu-state', enabled),
} satisfies DesktopBridge);
