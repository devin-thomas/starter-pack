// Data safety under a crash. For each trial: start the development shell, let it type a known
// sentence into the GitHub step page's question field ("Ask about this step") through real key
// events, terminate that exact process a set time after the last key, start the app again and
// compare the restored question with what was typed. The site keeps an unsent question per step
// (src/ask-draft.ts); electron/qa.ts types and reads it.
//
// Trials killed 300 ms or more after the last key must restore every character.
// The 60 ms trial may lose only the tail typed in the last second.
//
// The window opens where QA_WINDOW_BOUNDS says (scripts/lib/launch.ts), else centred on the
// primary display. Run it only when the owner has said the machine is free.
//
// Usage: node qa/kill-test.ts   (writes qa/evidence/kill-test.json)
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { KillRecord } from '@uppercut-labs/electron-qa-measurements';
import { launchDev, root } from '../scripts/lib/launch.ts';

const evidence = join(root, 'qa', 'evidence');
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** What --qa-type-then-wait writes: the kit's record and the step it typed on, or the app's error. */
type TypedRecord = KillRecord & { step: string; error?: string };
/** What --qa-read-body writes: the question as restored after a relaunch. */
interface RestoredBody {
  body: string | null;
  step: string;
  error?: string;
}

/** The JSON file the app writes at `file`, as the shape `T` that the flag documents. */
async function waitFor<T extends { error?: string }>(file: string, timeoutMs: number): Promise<T> {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    if (existsSync(file)) {
      let value: T | null = null;
      try {
        value = JSON.parse(readFileSync(file, 'utf8')) as T;
      } catch {
        // still being written
      }
      if (value?.error) throw new Error(`the app reported: ${value.error}`);
      if (value) return value;
    }
    await sleep(20);
  }
  throw new Error(`timed out waiting for ${file}`);
}

interface TrialResult {
  name: string;
  killedAfterMs: number;
  startedWithChars: number;
  typedChars: number;
  expectedChars: number;
  restoredChars: number;
  intact: boolean;
  restoredIsPrefix: boolean;
  charsLost: number;
  /** From the kill to the relaunched app reporting the restored question. */
  recoveryMs: number;
}

async function trial(name: string, killAfterMs: number, longChars?: number): Promise<TrialResult> {
  const dataDir = join(root, 'qa', 'data', `kill-${name}`);
  const typedFile = join(evidence, `kill-${name}-typed.json`);
  const readFile = join(evidence, `kill-${name}-restored.json`);
  for (const f of [typedFile, readFile]) rmSync(f, { force: true });
  rmSync(dataDir, { recursive: true, force: true });

  const first = launchDev({ args: [`--qa-type-then-wait=${typedFile}`, '--mute-audio', ...(longChars ? [`--qa-long=${longChars}`] : [])], dataDir, timeoutMs: 90_000 });
  const child = first.child;
  let typed: TypedRecord;
  try {
    typed = await waitFor<TypedRecord>(typedFile, 60_000);
  } catch (error) {
    await first.stop();
    throw error;
  }
  if (typed.pid !== child.pid) {
    await first.stop();
    throw new Error(`the app reported PID ${typed.pid}, but ${child.pid} was started`);
  }

  // Terminate that exact process, by PID (the check above proved the app's PID is the one started), the set time after its last key.
  await sleep(Math.max(0, typed.lastKeyAt + killAfterMs - Date.now()));
  const killedAt = Date.now();
  const killedAfterMs = killedAt - typed.lastKeyAt;
  process.kill(typed.pid);
  await first.exited;
  await sleep(1500); // let the helper processes notice and exit

  const again = launchDev({ args: [`--qa-read-body=${readFile}`, '--mute-audio'], dataDir, timeoutMs: 90_000 });
  const restored = await waitFor<RestoredBody>(readFile, 60_000);
  const recoveryMs = Date.now() - killedAt;
  await again.exited;

  const body = restored.body ?? '';
  const intact = body === typed.expected;
  const isPrefix = typed.expected.startsWith(body);
  const lost = typed.expected.length - body.length;
  rmSync(dataDir, { recursive: true, force: true });
  for (const f of [typedFile, readFile]) rmSync(f, { force: true });
  return { name, killedAfterMs, startedWithChars: longChars ?? 0, typedChars: typed.typed.length, expectedChars: typed.expected.length, restoredChars: body.length, intact, restoredIsPrefix: isPrefix, charsLost: intact ? 0 : lost, recoveryMs };
}

mkdirSync(evidence, { recursive: true });
const results: TrialResult[] = [];
results.push(await trial('600ms', 600));
results.push(await trial('300ms', 300));
results.push(await trial('300ms-long', 300, 20000));
results.push(await trial('60ms', 60));

const failures: string[] = [];
for (const r of results) {
  const mustBeIntact = r.name !== '60ms';
  if (mustBeIntact && !r.intact) failures.push(`${r.name}: restored ${r.restoredChars} of ${r.expectedChars} characters`);
  // 25 ms per key: one second of typing is 40 characters.
  if (!mustBeIntact && (!r.restoredIsPrefix || r.charsLost > 40)) failures.push(`${r.name}: lost ${r.charsLost} characters, more than the last second`);
  console.log(`${r.intact ? 'intact ' : 'partial'} kill at ${String(r.killedAfterMs).padStart(4)} ms after the last key (${r.name}): ${r.restoredChars}/${r.expectedChars} characters restored, relaunch to restored question ${r.recoveryMs} ms`);
}
writeFileSync(join(evidence, 'kill-test.json'), JSON.stringify({ at: new Date().toISOString(), field: 'Ask about this step, /start/github', results, failures, passed: failures.length === 0 }, null, 2));
if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.log('kill test passed');
