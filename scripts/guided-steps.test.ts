import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { loadContent } from "./content";
import {
  foldEyebrows,
  guidedPhases,
  splitPhase,
  stepHolding,
} from "../src/guided-steps";
import type { GuidedRequirement, GuidedStep } from "../src/guided-steps";
import { parseGuideState } from "../src/guide-state";

type Registry = {
  readonly phases: Record<
    string,
    {
      readonly gate: { readonly all_of: readonly string[] };
      readonly optional?: readonly string[];
    }
  >;
  readonly steps: Record<string, { readonly title: string }>;
  readonly groups: Record<string, { readonly title: string }>;
};

const registry: Registry = JSON.parse(
  await readFile("content/workbench-steps.json", "utf8"),
);
const data = await loadContent();

test("every phase has a guided flow that covers its whole page", () => {
  assert.deepEqual(
    guidedPhases.map((phase) => phase.order),
    data.phases.map((phase) => phase.order),
  );
  for (const definition of guidedPhases) {
    const phase = data.phases.find((entry) => entry.order === definition.order);
    assert.ok(phase);
    const html: string = foldEyebrows(phase.html);
    assert.doesNotMatch(html, /class="eyebrow"/, "no labels above headings");
    assert.deepEqual(
      [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]),
      [...phase.html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]),
      "folding keeps every id",
    );
    const steps: GuidedStep[] = splitPhase(html, definition);
    assert.equal(
      steps.map((step) => step.html).join(""),
      html,
      `Phase ${definition.order} steps drop or repeat text`,
    );
    assert.equal(
      new Set(steps.map((step) => step.key)).size,
      steps.length,
      "Step keys are unique",
    );
    for (const step of steps) {
      assert.match(step.html, /<h2 id="/, `${step.key} has a heading`);
      const opened = (step.html.match(/<section\b/g) ?? []).length;
      const closed = (step.html.match(/<\/section>/g) ?? []).length;
      assert.equal(opened, closed, `${step.key} keeps its sections whole`);
      assert.doesNotMatch(step.key, /^finish$/, "finish is reserved");
    }
    for (const entry of phase.outline)
      assert.ok(
        stepHolding(steps, entry.id) >= 0,
        `#${entry.id} opens a step in phase ${definition.order}`,
      );
  }
});

test("checklists match the requirement registry", () => {
  for (const definition of guidedPhases) {
    const phase = registry.phases[`phase-${definition.order}`];
    assert.ok(phase);
    const required: string[] = definition.checklist
      .filter((item: GuidedRequirement) => !item.optional)
      .map((item: GuidedRequirement) => item.id);
    assert.deepEqual(required, [...phase.gate.all_of]);
    for (const item of definition.checklist) {
      const source = registry.steps[item.id] ?? registry.groups[item.id];
      assert.ok(source, `${item.id} is in the registry`);
      assert.equal(item.title, source.title, `${item.id} title`);
      if (item.optional)
        assert.ok(phase.optional?.includes(item.id), `${item.id} is optional`);
    }
    const placed: string[] = definition.steps.flatMap(
      (step) => step.requirements,
    );
    for (const id of placed)
      assert.ok(
        definition.checklist.some((item) => item.id === id),
        `${id} is on the phase ${definition.order} checklist`,
      );
    for (const item of definition.checklist)
      assert.equal(
        placed.filter((id) => id === item.id).length,
        1,
        `${item.id} is checked off in exactly one step`,
      );
  }
});

test("labels above headings fold into the headings", () => {
  assert.equal(
    foldEyebrows(
      '<p class="eyebrow">Try it / Your idea</p>\n<h3 id="a">Describe the problem</h3>',
    ),
    '<h3 id="a">Try it: describe the problem</h3>',
  );
  assert.equal(
    foldEyebrows(
      '<p class="eyebrow">From my projects / Domain Expansion</p>\n<h3 id="b">Start here</h3>',
    ),
    '<h3 id="b">Domain Expansion: start here</h3>',
  );
  assert.equal(
    foldEyebrows(
      '<p class="eyebrow">Inside Perfect Playlist</p>\n<h3 id="c">Give each stage a job</h3>',
    ),
    '<h3 id="c">Perfect Playlist: give each stage a job</h3>',
  );
  assert.equal(
    foldEyebrows(
      '<p class="eyebrow">Built by Devin / The project</p>\n<h2 id="d">Perfect Playlist started</h2>',
    ),
    '<h2 id="d">Perfect Playlist started</h2>',
  );
  assert.equal(
    foldEyebrows(
      '<p class="eyebrow">A Phase 1 example</p>\n<h2 id="e">Domain Expansion</h2>',
    ),
    '<h2 id="e">Domain Expansion</h2>',
  );
});

test("saved guide state is read defensively", () => {
  assert.deepEqual(parseGuideState(null).phases, {});
  assert.deepEqual(parseGuideState("not json").phases, {});
  assert.deepEqual(parseGuideState('{"version":2}').phases, {});
  const state = parseGuideState(
    JSON.stringify({
      version: 1,
      start: "phase-2",
      savedAt: "2026-12-04T18:00:00.000Z",
      phases: {
        "1": {
          step: "accounts",
          visited: ["agent", "accounts"],
          checked: ["github-mobile"],
        },
        "2": { step: 4, visited: [], checked: [] },
        "9": { step: null, visited: [], checked: [] },
      },
    }),
  );
  assert.equal(state.start, "phase-2");
  assert.deepEqual(Object.keys(state.phases), ["1"]);
  assert.deepEqual(state.phases["1"]?.checked, ["github-mobile"]);
  assert.deepEqual(state.phases["1"]?.visited, ["agent", "accounts"]);
  assert.deepEqual(
    parseGuideState('{"version":1,"phases":{"1":{"step":null,"checked":[]}}}')
      .phases["1"]?.visited,
    [],
  );
  assert.equal(parseGuideState('{"version":1,"start":"admin"}').start, null);
});
