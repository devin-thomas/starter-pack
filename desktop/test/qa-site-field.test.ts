// The typing and kill tests (electron/qa.ts) type into the guided site's step question field and
// read its saved question back. They name the site's storage key, route and field themselves,
// because the site's modules need the DOM's types. This test fails when the site changes any of
// them, so the on-screen checks cannot quietly type into nothing.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const desktop = path.join(import.meta.dirname, '..');
const site = path.join(desktop, '..', 'src');
const read = (file: string): string => fs.readFileSync(file, 'utf8');
const qa = read(path.join(desktop, 'electron', 'qa.ts'));

const constant = (name: string): string => {
  const match = new RegExp(`const ${name} = '([^']+)'`).exec(qa);
  assert.ok(match?.[1], `electron/qa.ts has no ${name}`);
  return match[1];
};

test('the saved-question key matches the site', () => {
  const match = /export const askDraftStorageKey = "([^"]+)"/.exec(read(path.join(site, 'ask-draft.ts')));
  assert.ok(match?.[1], 'src/ask-draft.ts no longer exports askDraftStorageKey as a string');
  assert.equal(constant('ASK_DRAFT_KEY'), match[1]);
});

test('the field and its open button are the ones the step page renders', () => {
  const stepAsk = read(path.join(site, 'StepAsk.tsx'));
  assert.equal(constant('FIELD'), 'textarea[aria-label="Ask about this step"]');
  assert.match(stepAsk, /<textarea[\s\S]{0,200}aria-label="Ask about this step"/, 'the step page has no textarea labelled "Ask about this step"');
  assert.equal(constant('OPEN_BUTTON'), 'button.step-ask-open');
  // The button's classes come from cn(buttonVariants(...), "step-ask-open") since the site's UI pass.
  assert.match(stepAsk, /<button[^>]*?className=\{cn\([\s\S]{0,200}?"step-ask-open"/, 'the step page has no step-ask-open button');
  assert.match(stepAsk, /className="step-ask"[\s\S]{0,200}data-step=\{step\.key\}/, 'the step-ask section no longer carries data-step');
});

test('the step route is one the app serves', () => {
  const route = constant('STEP_ROUTE');
  assert.equal(route, '/start/github');
  assert.ok(fs.readdirSync(site).some((f) => /flow\.ts$/.test(f)), 'src/flow.ts is missing');
  assert.match(read(path.join(site, 'flow.ts')), /github/, 'the GitHub step is gone from src/flow.ts');
});
