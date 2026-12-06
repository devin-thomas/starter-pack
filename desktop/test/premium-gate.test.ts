// qa/premium-gate.ts decides whether pnpm qa:typing passes. It must fail a run over the published
// limits, a run whose keys went nowhere, and a focused window; and with no palette on the page it
// reports that limit as not applicable instead of failing it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { TypingResult } from '@uppercut-labs/electron-qa-measurements';
import { judge } from '../qa/premium-gate.ts';

const run = (p95: number, max: number, over: Partial<TypingResult> = {}): TypingResult => ({ latency: { samples: 220, p50: 3, p95, max }, typed: 220, fieldLengthAfter: 220, interactionsOverThreshold: 0, worstEventTimingMs: 0, focused: true, ...over });

test('a fast run with no palette passes, and the palette is not applicable', async () => {
  const r = await judge({ typing: { empty: run(12, 25) }, windowFocusedAfterTyping: false });
  assert.equal(r.passed, true, r.summary);
  assert.equal(r.checks.find((c) => c.name === 'palette')?.notApplicable, true);
  assert.match(r.summary, /^n\/a +palette: not applicable/m);
});

test('each broken limit fails the gate', async () => {
  assert.equal((await judge({ typing: { slow: run(51, 60) } })).passed, false, 'p95 over 50 ms');
  assert.equal((await judge({ typing: { spike: run(20, 101) } })).passed, false, 'a key over 100 ms');
  assert.equal((await judge({ typing: { few: run(10, 20, { latency: { samples: 150, p95: 10, max: 20 } }) } })).passed, false, 'under 200 keys');
  assert.equal((await judge({ typing: { lost: run(10, 20, { focused: false }) } })).passed, false, 'the field never had the keys');
  assert.equal((await judge({ typing: { short: run(10, 20, { fieldLengthAfter: 100 }) } })).passed, false, 'the field holds fewer characters than were typed');
  assert.equal((await judge({ typing: { ok: run(10, 20) }, windowFocusedAfterTyping: true })).passed, false, 'the window had focus');
  assert.equal((await judge({ typing: {} })).passed, false, 'no typing run');
});

test('a palette result, when given, is still judged', async () => {
  const palette = { open: { samples: 6, p50: 30, p95: 70, max: 70 }, samples: [], runs: 6, missed: 0 };
  assert.equal((await judge({ typing: { ok: run(10, 20) }, palette })).passed, false);
});
