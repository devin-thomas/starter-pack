// Typing latency in the real shell. Starts the development shell without taking focus, opens
// the GitHub step page's question field ("Ask about this step"), sends 220 real key events into
// it with no saved question and again with a 20,000-character question saved for the step.
// Measured by @uppercut-labs/electron-qa-measurements inside the app (electron/qa.ts) and judged
// by qa/premium-gate.ts against the published premium bar (95th percentile 50 ms or less, no
// key over 100 ms, the window never focused). The guided site has no command palette, so the
// palette limit is reported as not applicable.
//
// The times run from the key event's timestamp to the end of the frame that rendered the
// change, on the page's clock. They leave out the compositor and the display, so they are a
// floor, not key-to-photon.
//
// The window opens where QA_WINDOW_BOUNDS says (scripts/lib/launch.ts), else centred on the
// primary display. Run it only when the owner has said the machine is free.
//
// Usage: node qa/typing.ts   (writes qa/evidence/typing.json)
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { Stats, TypingResult } from '@uppercut-labs/electron-qa-measurements';
import type { GateResult } from './premium-gate.ts';
import { launchDev, root } from '../scripts/lib/launch.ts';

interface Report {
  display: { hz: number; scale: number; primary: boolean };
  window: { focused?: boolean };
  route: string;
  emptyDraft: TypingResult;
  longDraft: TypingResult;
  gate: GateResult;
  passed: boolean;
  error?: string;
}

const evidence = join(root, 'qa', 'evidence');
const dataDir = join(root, 'qa', 'data', 'typing');
const out = join(evidence, 'typing.json');

mkdirSync(evidence, { recursive: true });
rmSync(out, { force: true });
rmSync(dataDir, { recursive: true, force: true });
const app = launchDev({ args: [`--qa-typing=${out}`, '--mute-audio'], dataDir, timeoutMs: 120_000 });
const exit = await app.exited;
rmSync(dataDir, { recursive: true, force: true });
if (exit.timedOut) {
  console.error('typing run FAILED: the app did not finish within its time limit');
  process.exit(1);
}

const report = JSON.parse(readFileSync(out, 'utf8')) as Report;
if (report.error) {
  console.error(`typing run FAILED inside the app: ${report.error}`);
  process.exit(1);
}
const line = (name: string, r: TypingResult) => {
  const s: Stats = r.latency;
  return `${name.padEnd(26)} p50 ${s.p50} ms, p95 ${s.p95} ms, max ${s.max} ms over ${s.samples} keys (field ${r.fieldLengthAfter} characters after)`;
};
console.log(`field: "Ask about this step" on ${report.route}`);
console.log(`display ${report.display.hz} Hz at ${report.display.scale}x, ${report.display.primary ? 'primary' : 'not the primary display'}`);
console.log(line('no saved question', report.emptyDraft));
console.log(line('20,000 characters saved', report.longDraft));
console.log(report.gate.summary);
if (!report.passed) {
  console.error(`typing gate FAILED (${report.gate.judgedBy}): ${report.gate.reasons.join('; ')}`);
  process.exit(1);
}
console.log(`typing gate passed (${report.gate.judgedBy})`);
