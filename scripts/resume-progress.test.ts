import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  applyFlowEvent,
  buildProgressDocument,
  initialFlowState,
  phase1Steps,
} from "../src/flow";
import type { FlowEvent, FlowState } from "../src/flow";
import {
  nextFlowAfterResume,
  progressCheckCoverage,
  progressFileByteLimit,
} from "../src/resume-progress";

const apply = (state: FlowState, ...events: FlowEvent[]): FlowState =>
  events.reduce((next, event) => applyFlowEvent(next, event), state);

const saved = (): FlowState =>
  apply(
    initialFlowState(),
    { type: "choose", field: "aiApp", value: "claude" },
    { type: "check", check: "neon-account", by: "learner" },
  );

test("every Phase 1 check maps to a progress step", () => {
  assert.deepEqual(progressCheckCoverage(phase1Steps), []);
});

test("a valid Phase 1 progress file restores the matching checks and opens the first open step", async () => {
  const current = saved();
  const completed = await readFile(
    "public/artifacts/progress/starter-progress.completed-phase-1.example.json",
    "utf8",
  );
  const restored = nextFlowAfterResume(current, completed);
  assert.equal(restored.reason, null);
  assert.notEqual(restored.state, current);
  assert.deepEqual(current.checked, ["neon-account"]);
  assert.deepEqual(restored.state.checked, [
    "ai-app-ready",
    "github-account",
    "github-mobile-ready",
    "cloudflare-account",
    "neon-account",
    "builder-ready",
    "instant-build-ready",
  ]);
  assert.equal(restored.state.choices.builder, "google-ai-studio");
  assert.equal(restored.state.choices.aiApp, undefined);
  assert.equal(restored.state.at, "finish");

  const empty = await readFile(
    "public/artifacts/progress/starter-progress.json",
    "utf8",
  );
  const fresh = nextFlowAfterResume(current, empty);
  assert.equal(fresh.reason, null);
  assert.deepEqual(fresh.state.checked, []);
  assert.equal(fresh.state.at, "ai-app");

  const partial = buildProgressDocument(
    apply(
      initialFlowState(),
      { type: "choose", field: "aiApp", value: "claude" },
      { type: "check", check: "ai-app-ready", by: "learner" },
      { type: "check", check: "github-account", by: "learner" },
    ),
    "2026-12-05T03:00:00Z",
  );
  const partialResume = nextFlowAfterResume(current, JSON.stringify(partial));
  assert.equal(partialResume.reason, null);
  assert.deepEqual(partialResume.state.checked, ["ai-app-ready"]);
  assert.equal(partialResume.state.choices.aiApp, "claude");
  assert.equal(partialResume.state.at, "github");

  const openExtra = buildProgressDocument(
    apply(
      initialFlowState(),
      { type: "choose", field: "builder", value: "v0" },
      { type: "check", check: "ai-app-ready", by: "learner" },
      { type: "check", check: "github-account", by: "learner" },
      { type: "check", check: "github-mobile-ready", by: "learner" },
      { type: "check", check: "cloudflare-account", by: "learner" },
      { type: "check", check: "neon-account", by: "learner" },
      { type: "check", check: "builder-ready", by: "learner" },
      { type: "check", check: "instant-build-ready", by: "learner" },
    ),
    "2026-12-05T03:00:00Z",
  );
  const extra = nextFlowAfterResume(current, JSON.stringify(openExtra));
  assert.equal(extra.reason, null);
  assert.deepEqual(extra.state.checked, [
    "ai-app-ready",
    "github-account",
    "github-mobile-ready",
    "cloudflare-account",
    "neon-account",
    "builder-ready",
    "instant-build-ready",
  ]);
  assert.equal(extra.state.choices.builder, "v0");
  assert.equal(extra.state.at, "extra-credit");

  const child = {
    schema_version: 1,
    starter_pack_version: "1.1.0",
    updated_at: "2026-12-05T03:00:00Z",
    phase: {
      current: "phase-1",
      status: "in_progress",
      requirements_revision: "2026-11-09",
    },
    steps: {
      "primary-ai-phone-app": { status: "completed", phase: "phase-1" },
      "github-mobile": { status: "completed", phase: "phase-1" },
      github: { status: "completed", phase: "phase-1" },
      cloudflare: { status: "not_started", phase: "phase-1" },
      "core-accounts": { status: "completed", phase: "phase-1" },
    },
    choices: {},
  };
  const childResume = nextFlowAfterResume(current, JSON.stringify(child));
  assert.equal(childResume.reason, null);
  assert.deepEqual(childResume.state.checked, [
    "ai-app-ready",
    "github-account",
    "github-mobile-ready",
    "neon-account",
    "builder-ready",
  ]);
  assert.equal(childResume.state.checked.includes("cloudflare-account"), false);
  assert.equal(childResume.state.at, "cloudflare");
});

test("an invalid or unrelated progress file shows the reason and keeps the saved state", async () => {
  const current = saved();

  const malformed = nextFlowAfterResume(current, "{");
  assert.equal(malformed.state, current);
  assert.match(malformed.reason ?? "", /not valid JSON/);
  assert.match(malformed.reason ?? "", /left unchanged/);

  const schema = nextFlowAfterResume(
    current,
    JSON.stringify({ schema_version: 1 }),
  );
  assert.equal(schema.state, current);
  assert.match(schema.reason ?? "", /does not match the progress schema/);
  assert.match(schema.reason ?? "", /left unchanged/);

  const unrelated = await readFile(
    "scripts/fixtures/phase-3-entry/phase-3-in-progress.json",
    "utf8",
  );
  const phase3 = nextFlowAfterResume(current, unrelated);
  assert.equal(phase3.state, current);
  assert.match(phase3.reason ?? "", /phase-3/);
  assert.match(phase3.reason ?? "", /not Phase 1/);
  assert.match(phase3.reason ?? "", /left unchanged/);

  const oversized = nextFlowAfterResume(
    current,
    "x".repeat(progressFileByteLimit + 1),
  );
  assert.equal(oversized.state, current);
  assert.match(oversized.reason ?? "", /too large/);
  assert.deepEqual(current.checked, ["neon-account"]);
  assert.equal(current.choices.aiApp, "claude");
});
