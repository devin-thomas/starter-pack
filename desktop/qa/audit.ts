// Audits the guided pages the way the app serves them: the same route resolver,
// a stand-in chat response, at the default window and the minimum window, in the
// dark default and in a picked light (the site's own pick in localStorage, which is
// where the shell's #theme=light also puts it: electron/page-shell.ts). Each page's
// background must look like its theme. With --shots=<folder>, a picture of each page
// in each theme and size is written there for review.
// Exits 1 when a step fails. Writes qa/audit.json.
import { createServer, type Server } from 'node:http';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import type { AddressInfo } from 'node:net';
import { launchBrowser } from '@uppercut-labs/browser-qa-harness';
import type { Page } from 'playwright-core';
import { desktopApi, notFoundFile, resolveSitePath } from '../../src/page-routes.ts';
import { root } from '../scripts/lib/root.ts';

const site = join(root, '..', 'dist');
const config = JSON.parse(readFileSync(join(root, 'app.config.json'), 'utf8')) as {
  window: { width: number; height: number; minWidth: number; minHeight: number };
};
const failures: string[] = [];
const check = (name: string, condition: unknown, message: string): void => {
  if (!condition) failures.push(`${name}: ${message}`);
};

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
};

function fileInside(pathname: string): string | null {
  const abs = join(site, pathname.replace(/^\/+/, ''));
  // path.sep, not '/': on Windows join() writes backslashes, and a '/' test refused every file.
  const rootWithSep = site.endsWith(sep) ? site : `${site}${sep}`;
  if (!abs.startsWith(rootWithSep) && abs !== site) return null;
  try {
    return statSync(abs).isFile() ? abs : null;
  } catch {
    return null;
  }
}

const STAND_IN = [
  'data: {"type":"content_block_start","index":0,"content_block":{"type":"text"}}',
  '',
  'data: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"Read the Phase 1 guide at /phases/1 before you continue."}}',
  '',
  'data: {"type":"content_block_stop","index":0}',
  '',
  '',
].join('\n');

function listen(): Promise<{ url: string; close: () => Promise<void>; chats: number; resetChats: () => void }> {
  let chats = 0;
  const server: Server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    const api = desktopApi(url.pathname);
    if (api === 'forward' && url.pathname === '/api/chat' && req.method === 'POST') {
      chats += 1;
      res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store' });
      res.end(STAND_IN);
      return;
    }
    if (api === 'forward' || api === 'missing') {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('Not found.');
      return;
    }
    const resolved = resolveSitePath(url.pathname, (file) => fileInside(file) !== null);
    const abs = fileInside(resolved.file);
    if (!abs) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('Not found.');
      return;
    }
    const body = readFileSync(abs);
    const type = TYPES[abs.slice(abs.lastIndexOf('.'))] ?? 'application/octet-stream';
    res.writeHead(resolved.status, { 'content-type': type, 'cache-control': 'no-store' });
    res.end(resolved.file === notFoundFile && resolved.status === 404 ? body : body);
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address() as AddressInfo;
      resolve({
        url: `http://127.0.0.1:${address.port}`,
        close: () => new Promise<void>((done) => server.close(() => done())),
        get chats() {
          return chats;
        },
        resetChats: () => {
          chats = 0;
        },
      });
    });
  });
}

const shotsArg = process.argv.find((a) => a.startsWith('--shots='))?.slice('--shots='.length);
const shots = shotsArg ? (mkdirSync(shotsArg, { recursive: true }), shotsArg) : null;
const shot = async (page: Page, label: string): Promise<void> => {
  if (shots) await page.screenshot({ path: join(shots, `${label.replace(/[^a-z0-9-]+/gi, '-')}.png`) });
};

/** Lightness 0 to 1 of a computed CSS colour: oklch() gives it directly, rgb() is weighted. */
function lightness(colour: string): number | null {
  const ok = /oklch\(\s*([\d.]+)(%?)/.exec(colour);
  if (ok?.[1]) return Number(ok[1]) / (ok[2] ? 100 : 1);
  const c = /rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/.exec(colour);
  if (c) return (0.2126 * Number(c[1]) + 0.7152 * Number(c[2]) + 0.0722 * Number(c[3])) / 255;
  return null;
}

/** The page is in the theme asked for, and its background looks it: light above 0.8, dark below 0.3. */
async function themed(page: Page, label: string, theme: 'dark' | 'light'): Promise<void> {
  const seen = await page.evaluate(() => ({ theme: document.documentElement.dataset['theme'] ?? null, background: getComputedStyle(document.body).backgroundColor }));
  check(label, seen.theme === theme, `the page is in ${seen.theme}, expected ${theme}`);
  const l = lightness(seen.background);
  check(label, l !== null && (theme === 'light' ? l > 0.8 : l < 0.3), `the background ${seen.background} does not look ${theme}`);
}

async function overflow(page: Page, label: string): Promise<void> {
  const box = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }));
  check(label, box.scroll <= box.client + 1, `the page is ${box.scroll} px wide in a ${box.client} px window`);
}

async function main(): Promise<void> {
  if (!fileInside('/index.html')) throw new Error(`${site} has no index.html. Run "pnpm build" first.`);
  const served = await listen();
  const { browser } = await launchBrowser({
    envVar: 'QA_BROWSER',
    channels: ['msedge', 'chrome', 'bundled'],
    args: ['--disable-gpu', ...(process.platform === 'linux' ? ['--disable-dev-shm-usage'] : [])],
  });
  const sizes = [
    ['1280x800', config.window.width, config.window.height],
    ['minimum', config.window.minWidth, config.window.minHeight],
  ] as const;
  try {
    const runs = (['dark', 'light'] as const).flatMap((theme) => sizes.map(([size, width, height]) => [theme, size, width, height] as const));
    for (const [theme, size, width, height] of runs) {
      const label = `${theme} ${size}`;
      // The browser's own scheme is the opposite of the theme asked for: the page must not follow it.
      const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme === 'dark' ? 'light' : 'dark', locale: 'en-US' });
      if (theme === 'light') await context.addInitScript(() => localStorage.setItem('starter-pack.theme', 'light'));
      const page = await context.newPage();
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(String(error)));
      await page.goto(`${served.url}/`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('h1');
      check(`${label} home`, (await page.locator('h1').first().textContent())?.includes('Starter Pack') === true, 'home has no Starter Pack heading');
      await overflow(page, `${label} home`);
      await themed(page, `${label} home`, theme);
      await shot(page, `${label} home`);

      // The first step asks which AI subscriptions the person has, with follow-ups per answer.
      await page.goto(`${served.url}/start/ai-app`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('h1');
      check(`${label} subscriptions`, (await page.locator('h1').first().textContent())?.includes('subscriptions') === true, 'the subscriptions step did not open');
      const subscriptions = page.locator('input[name="subscriptions"]');
      check(`${label} subscriptions`, (await subscriptions.count()) >= 2, `the step shows ${await subscriptions.count()} subscription choices`);
      await overflow(page, `${label} subscriptions`);
      await themed(page, `${label} subscriptions`, theme);
      await shot(page, `${label} subscriptions`);
      const first = subscriptions.first();
      await first.check({ force: true });
      check(`${label} subscriptions pick`, await first.isChecked(), 'a subscription did not stay picked');
      await overflow(page, `${label} subscriptions picked`);
      await shot(page, `${label} subscriptions picked`);
      const none = page.locator('input[name="subscriptions"][value="none"]');
      await none.check({ force: true });
      check(`${label} subscriptions none`, await none.isChecked(), '"None yet" did not stay picked');
      await overflow(page, `${label} subscriptions none`);
      await shot(page, `${label} subscriptions none`);

      await page.goto(`${served.url}/start/github`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('h1');
      check(`${label} step`, (await page.locator('h1').first().textContent())?.includes('GitHub') === true, 'the GitHub step did not open');
      const box = page.getByRole('checkbox', { name: 'My GitHub account is signed in and verified' });
      await box.check();
      check(`${label} check`, await box.isChecked(), 'the check did not stay ticked');
      await overflow(page, `${label} step`);
      await themed(page, `${label} step`, theme);
      await shot(page, `${label} step`);

      if (size === '1280x800') {
        await page.getByRole('button', { name: 'Ask Starter Bot', exact: true }).click();
        await page.getByRole('textbox', { name: 'Ask about this step' }).fill('Where do I read the guide?');
        await page.getByRole('button', { name: 'Send' }).click();
        const answer = page.getByText('Read the Phase 1 guide at');
        await answer.waitFor({ timeout: 10_000 });
        check(`${label} ask`, served.chats === 1, `the stand-in chat was called ${served.chats} times`);
        await shot(page, `${label} step answer`);
        served.resetChats();
        await page.getByRole('link', { name: '/phases/1' }).click();
        await page.waitForURL(/\/phases\/1$/);
        check(`${label} guide link`, page.url().endsWith('/phases/1'), `the guide link left the page at ${page.url()}`);
        check(`${label} guide link stayed`, page.url().startsWith(served.url), 'the guide link left the app origin');
        await themed(page, `${label} guide`, theme);
        await shot(page, `${label} guide`);
      } else {
        // Narrower than 1280 px the conversation opens as a dialog over the page (docs/guided/ADR.md §7).
        await page.getByRole('button', { name: 'Ask Starter Bot', exact: true }).click();
        const dialog = page.getByRole('dialog', { name: 'Starter Bot' });
        const field = dialog.getByRole('textbox', { name: 'Ask about this step' });
        await field.waitFor({ timeout: 10_000 });
        check(`${label} ask dialog`, (await page.locator('section.step-ask').getAttribute('data-layout')) === 'dialog' && (await field.isVisible()), 'the conversation did not open as a dialog with its question field');
        await overflow(page, `${label} ask dialog`);
        await shot(page, `${label} step ask dialog`);
        await dialog.getByRole('button', { name: 'Close conversation' }).click();
        await dialog.waitFor({ state: 'detached', timeout: 10_000 });
      }

      await page.goto(`${served.url}/start/finish`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('h1');
      check(`${label} finish`, ((await page.locator('h1').first().textContent()) ?? '').length > 0, 'finish did not open');
      await overflow(page, `${label} finish`);
      await themed(page, `${label} finish`, theme);
      await shot(page, `${label} finish`);

      const missing = await page.goto(`${served.url}/this-page-does-not-exist`);
      check(`${label} 404`, missing?.status() === 404, `a missing page returned ${missing?.status()}`);
      check(`${label} errors`, errors.length === 0, errors.join('\n'));
      await context.close();
    }
  } finally {
    await browser.close();
    await served.close();
  }
  const report = { at: new Date().toISOString(), failures, passed: failures.length === 0 };
  writeFileSync(join(root, 'qa', 'audit.json'), `${JSON.stringify(report, null, 2)}\n`);
  if (failures.length) {
    console.error(failures.map((line) => `FAIL ${line}`).join('\n'));
    process.exit(1);
  }
  console.log('page audit passed: home, the subscriptions step, a Phase 1 step, a stand-in answer, the conversation as a dialog in the minimum window, a ticked check, finish, at 1280x800 and the minimum window, in the dark default and a picked light');
}

await main();
