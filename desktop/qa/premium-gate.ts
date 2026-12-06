// The verdict on the typing measurements (electron/qa.ts, qa/typing.ts).
//
// @uppercut-labs/electron-qa-measurements reports numbers and does not decide what is good
// enough. The limits that decide are the ones published in the desktop-app skill's
// references/premium-bar.md: rule 41 (every key to paint, 95th percentile 50 ms or less over
// at least 200 keys, never over 100 ms), rule 7 (the palette within 50 ms) and the no-focus
// rule (the window is never focused by a test). Passing them earns "passes the automated bar",
// not the word premium: that is the owner's verdict after real use.
//
// This app's page is the guided site. Its text field is the step page's question field
// ("Ask about this step"), and it has no command palette, so the palette limit is reported as
// not applicable rather than run (a palette result, when one is given, is still judged).
import type { PaletteResult, TypingResult } from '@uppercut-labs/electron-qa-measurements';

export interface GateInput {
  typing: Record<string, TypingResult>;
  /** Absent when the page has no command palette. */
  palette?: PaletteResult;
  windowFocusedAfterTyping?: boolean;
}

export interface GateCheck {
  name: string;
  passed: boolean;
  reason?: string;
  /** The page has nothing this check applies to; it neither passes nor fails the gate. */
  notApplicable?: boolean;
}

export interface GateResult {
  passed: boolean;
  checks: GateCheck[];
  reasons: string[];
  /** Where the limits come from. */
  judgedBy: 'premium-bar.md';
  summary: string;
}

/** The published limits (references/premium-bar.md, rules 7, 27 and 41). */
export const PUBLISHED = { typingMinSamples: 200, typingP95Ms: 50, typingMaxMs: 100, paletteMaxMs: 50 };

function typingCheck(name: string, result: TypingResult): GateCheck {
  const { samples, p95, max } = result.latency;
  const check = `typing ${name}`;
  if (!result.focused) return { name: check, passed: false, reason: 'the field was not the active element, so the keys went nowhere' };
  if (result.fieldLengthAfter < result.typed) return { name: check, passed: false, reason: `the field holds ${result.fieldLengthAfter} characters after ${result.typed} keys` };
  if (samples < PUBLISHED.typingMinSamples) return { name: check, passed: false, reason: `${samples} samples, at least ${PUBLISHED.typingMinSamples} needed` };
  if ((p95 ?? Infinity) > PUBLISHED.typingP95Ms) return { name: check, passed: false, reason: `p95 ${p95} ms over ${PUBLISHED.typingP95Ms} ms` };
  if ((max ?? Infinity) > PUBLISHED.typingMaxMs) return { name: check, passed: false, reason: `max ${max} ms over ${PUBLISHED.typingMaxMs} ms` };
  return { name: check, passed: true };
}

function paletteCheck(palette: PaletteResult | undefined): GateCheck {
  if (!palette) return { name: 'palette', passed: true, notApplicable: true, reason: 'not applicable: the guided site has no command palette' };
  const { open } = palette;
  return open.samples > 0 && (open.max ?? Infinity) <= PUBLISHED.paletteMaxMs
    ? { name: 'palette', passed: true }
    : { name: 'palette', passed: false, reason: open.samples ? `slowest open ${open.max} ms over ${PUBLISHED.paletteMaxMs} ms` : 'the palette never opened' };
}

/** The verdict by the published limits. */
export function judgePublished(input: GateInput): Omit<GateResult, 'judgedBy' | 'summary'> {
  const checks = Object.entries(input.typing).map(([name, result]) => typingCheck(name, result));
  checks.push(paletteCheck(input.palette));
  if (input.windowFocusedAfterTyping !== undefined) checks.push(input.windowFocusedAfterTyping ? { name: 'window never focused', passed: false, reason: 'the window had focus after typing' } : { name: 'window never focused', passed: true });
  if (!Object.keys(input.typing).length) checks.push({ name: 'typing', passed: false, reason: 'no typing run' });
  const reasons = checks.filter((c) => !c.passed).map((c) => `${c.name}: ${c.reason ?? 'failed'}`);
  return { passed: reasons.length === 0, checks, reasons };
}

/** The verdict, with a one-line-per-check summary. */
export async function judge(input: GateInput): Promise<GateResult> {
  const result = judgePublished(input);
  const mark = (c: GateCheck) => (c.notApplicable ? 'n/a ' : c.passed ? 'pass' : 'FAIL');
  const summary = [...result.checks.map((c) => `${mark(c)}  ${c.name}${c.reason ? `: ${c.reason}` : ''}`), result.passed ? 'premium bar: passed (published limits)' : 'premium bar: FAILED (published limits)'].join('\n');
  return { ...result, judgedBy: 'premium-bar.md', summary };
}
