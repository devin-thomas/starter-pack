import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  applyPhaseEvent,
  initialPhasesState,
  parsePhasesState,
  phaseAskAnswers,
  phaseAskSummary,
  phaseGate,
  phasePageText,
  phasePath,
  phaseRemaining,
  type PhaseContext,
  type PhaseEvent,
  type PhasesState,
} from "../src/phase-flow";
import { phase2Steps, phase3Steps, phaseSteps, workAgent } from "../src/phase-steps";
import { phaseGuideSections } from "../src/phase-guide-sections";
import { phaseGuideSectionsFromContent } from "./write-phase-guide-sections";
import { staticRoutes } from "../src/reading-routes";
import { phase1Steps } from "../src/flow";

function run(events: readonly PhaseEvent[]): PhasesState {
  return events.reduce(
    (state: PhasesState, event: PhaseEvent): PhasesState =>
      applyPhaseEvent(state, event, phaseSteps),
    initialPhasesState(),
  );
}

function context(state: PhasesState): PhaseContext {
  return {
    phase1: {},
    answers: state.answers,
    texts: state.texts,
    checked: state.checked,
  };
}

test("step keys are unique across all three phases and every page has a route", () => {
  const keys = [...phase1Steps, ...phaseSteps].map((step) => step.key);
  assert.equal(new Set(keys).size, keys.length);
  for (const step of phaseSteps)
    assert.ok(staticRoutes.includes(phasePath(step.phase, step.key)), step.key);
  assert.ok(staticRoutes.includes("/phase-2/finish"));
  assert.ok(staticRoutes.includes("/phase-3/finish"));
});

test("every check names a Phase 2 or Phase 3 requirement in the registry", async () => {
  const registry = JSON.parse(
    await readFile("content/workbench-steps.json", "utf8"),
  ) as { readonly steps: Readonly<Record<string, { readonly phase: string }>> };
  for (const step of phaseSteps)
    for (const check of step.checks) {
      const entry = registry.steps[check.requirement];
      assert.ok(entry, `${check.id}: ${check.requirement} is not in the registry`);
      assert.equal(entry.phase, `phase-${step.phase}`, check.id);
    }
});

test("an answer is saved, an unknown answer throws, and a new answer replaces the old", () => {
  const state = run([
    { type: "answer", question: "agent", value: "antigravity" },
    { type: "answer", question: "computer", value: "macos" },
    { type: "answer", question: "computer", value: "windows" },
  ]);
  assert.deepEqual(state.answers, { agent: "antigravity", computer: "windows" });
  assert.throws(
    () =>
      applyPhaseEvent(
        state,
        { type: "answer", question: "computer", value: "amiga" },
        phaseSteps,
      ),
    /Unknown answer/,
  );
});

test("Yes, it works checks the build; Not yet clears it", () => {
  const yes = run([{ type: "answer", question: "build-works", value: "yes" }]);
  assert.deepEqual(yes.checked, ["p2-build-works"]);
  const no = applyPhaseEvent(
    yes,
    { type: "answer", question: "build-works", value: "not-yet" },
    phaseSteps,
  );
  assert.deepEqual(no.checked, []);
});

test("an agent's check can be undone, and an unknown check throws", () => {
  const state = run([
    { type: "check", check: "p2-repo-private", by: "agent" },
  ]);
  assert.deepEqual(state.checked, ["p2-repo-private"]);
  const change = state.history[0];
  assert.ok(change);
  const undone = applyPhaseEvent(state, { type: "undo", change: change.id }, phaseSteps);
  assert.deepEqual(undone.checked, []);
  assert.throws(
    () => applyPhaseEvent(state, { type: "check", check: "nope", by: "agent" }, phaseSteps),
    /Unknown check/,
  );
});

test("saved state keeps known values and drops the rest", () => {
  const raw = JSON.stringify({
    version: 1,
    at: { "2": "send-files", "3": "nowhere" },
    checked: ["p2-file-to-phone", "made-up"],
    answers: { agent: "codex", phone: "fax" },
    texts: { "project-idea": "Picks a game", other: "x" },
    links: { "project-url": { url: "example.pages.dev", share: true } },
    history: [],
  });
  const state = parsePhasesState(raw, phaseSteps);
  assert.deepEqual(state.at, { 2: "send-files" });
  assert.deepEqual(state.checked, ["p2-file-to-phone"]);
  assert.deepEqual(state.answers, { agent: "codex" });
  assert.deepEqual(state.texts, { "project-idea": "Picks a game" });
  assert.deepEqual(state.links["project-url"], {
    url: "https://example.pages.dev/",
    share: true,
  });
  assert.deepEqual(parsePhasesState("not json", phaseSteps), initialPhasesState());
});

test("Phase 2 is complete only when every required part is done, the phone and computer parts included", () => {
  const required = phase2Steps.flatMap((step) =>
    step.optional ? [] : step.checks.map((check) => check.id),
  );
  const all = run(
    required.map((check): PhaseEvent => ({ type: "check", check, by: "learner" })),
  );
  assert.deepEqual(phaseGate(2, all.checked, phaseSteps), {
    done: 6,
    total: 6,
    complete: true,
  });
  const noFile = applyPhaseEvent(
    all,
    { type: "uncheck", check: "p2-file-to-phone", by: "learner" },
    phaseSteps,
  );
  const gate = phaseGate(2, noFile.checked, phaseSteps);
  assert.equal(gate.complete, false, "one file direction missing keeps the remote part open");
  assert.equal(gate.done, 5);
});

test("Phase 3 needs the project and any one working level 2, 3 or 4 action; Level 1 alone is not enough", () => {
  const project = run([{ type: "check", check: "p3-project-chosen", by: "learner" }]);
  assert.equal(phaseGate(3, project.checked, phaseSteps).complete, false);
  const website = applyPhaseEvent(
    project,
    { type: "check", check: "p3-website-ready", by: "learner" },
    phaseSteps,
  );
  assert.equal(phaseGate(3, website.checked, phaseSteps).complete, false);
  const api = applyPhaseEvent(
    website,
    { type: "check", check: "p3-api-works", by: "learner" },
    phaseSteps,
  );
  assert.equal(phaseGate(3, api.checked, phaseSteps).complete, true);
});

test("the Phase 3 build step shows only the check for the chosen level", () => {
  const build = phase3Steps.find((step) => step.key === "agent-build");
  assert.ok(build?.checksFor);
  const state = run([
    { type: "answer", question: "p3-level", value: "operable" },
    { type: "answer", question: "p3-lane", value: "cli" },
  ]);
  assert.deepEqual(
    build.checksFor(context(state)).map((check) => check.id),
    ["p3-command-works"],
  );
  const left = phaseRemaining(3, context(state), phaseSteps);
  assert.ok(left.some((item) => item.key === "agent-build"));
});

test("a Grok Bot learner does Phase 2 in Grok Build on their own computer", () => {
  const state = run([{ type: "answer", question: "agent", value: "grok-bot" }]);
  assert.equal(workAgent(context(state)), "grok-build");
  const agentStep = phase2Steps[0];
  assert.ok(agentStep);
  const text = phasePageText(agentStep, context(state));
  assert.match(text, /Grok Bot works on its own cloud computer/);
  const withComputer = applyPhaseEvent(
    state,
    { type: "answer", question: "computer", value: "macos" },
    phaseSteps,
  );
  assert.match(
    phasePageText(agentStep, context(withComputer)),
    /Install Grok Build on your Mac/,
  );
});

test("Other gets a note and generic steps, not a made-up install", () => {
  const agentStep = phase2Steps.find((step) => step.key === "computer-agent");
  const remoteStep = phase2Steps.find((step) => step.key === "phone-control");
  const setupStep = phase2Steps.find((step) => step.key === "computer-setup");
  assert.ok(agentStep && remoteStep && setupStep);
  const state = run([
    { type: "answer", question: "agent", value: "other" },
    { type: "answer", question: "computer", value: "windows" },
  ]);
  const picked = phasePageText(agentStep, context(state));
  assert.match(picked, /You can use your own app/);
  assert.match(picked, /ask your agent directly as you go/);
  assert.match(picked, /Set up your app on Windows/);
  assert.match(picked, /Help me set you up on this computer/);
  assert.doesNotMatch(picked, /Install Claude Code|Install Codex|Install Grok|Install Antigravity/);
  const remote = phasePageText(remoteStep, context(state));
  assert.match(remote, /Ask your agent how to send it a message from your phone/);
  assert.doesNotMatch(remote, /claude remote-control|antigravity\.google/);
  const setup = phasePageText(setupStep, context(state));
  assert.match(setup, /Tell your agent/);
  assert.match(setup, /Run Starter Pack Computer Setup/);
});

test("each agent gets its own install steps and its own phone control steps", () => {
  const agentStep = phase2Steps.find((step) => step.key === "computer-agent");
  const remoteStep = phase2Steps.find((step) => step.key === "phone-control");
  assert.ok(agentStep && remoteStep);
  const expected: Readonly<Record<string, RegExp>> = {
    "claude-code": /claude remote-control|Remote Control/,
    antigravity: /antigravity\.google\.com/,
    codex: /Control this Mac or PC/,
    "grok-build": /\/remote-control/,
  };
  for (const [agent, remote] of Object.entries(expected)) {
    const state = run([
      { type: "answer", question: "agent", value: agent },
      { type: "answer", question: "computer", value: "windows" },
    ]);
    assert.match(phasePageText(agentStep, context(state)), /Install .+ on Windows/, agent);
    assert.match(phasePageText(remoteStep, context(state)), remote, agent);
  }
});

test("Starter Bot gets a short summary and the answers, with the agent resolved", () => {
  const state = run([
    { type: "answer", question: "computer", value: "windows" },
    { type: "text", id: "project-idea", value: "Picks a game to practice" },
  ]);
  const step = phase2Steps[0];
  assert.ok(step);
  const withPhase1: PhaseContext = {
    ...context(state),
    phase1: { subscriptions: ["anthropic"] },
  };
  const summary = phaseAskSummary(step, withPhase1);
  assert.ok(summary.length <= 600);
  assert.match(summary, /Agent: Claude Code/);
  assert.match(summary, /Picks a game to practice/);
  assert.deepEqual(phaseAskAnswers(withPhase1), {
    computer: "windows",
    agent: "claude-code",
  });
});

test("src/phase-guide-sections.ts matches the rendered Phase 2 and 3 guides", async () => {
  assert.deepEqual(
    await phaseGuideSectionsFromContent(),
    phaseGuideSections,
    "Run: npx tsx scripts/write-phase-guide-sections.ts",
  );
});
