import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { loadContent } from "./content";
import {
  appLink,
  applyFlowEvent,
  harnessOptions,
  phase2Harness,
  buildProgressDocument,
  builderIds,
  builderMarkSteps,
  completedRequirements,
  flowStorageKey,
  initialFlowState,
  parseFlowState,
  primaryProvider,
  phase1GateStatus,
  phase1Remaining,
  phase1RequirementIds,
  phase1Steps,
  progressFileText,
  starterPackMark,
  stepMarks,
  stepProblems,
  stepProgress,
  suggestionLimit,
  v1GuideStorageKey,
  whatWhyLimit,
} from "../src/flow";
import { readFlowState, writeFlowState } from "../src/flow-store";
import type { FlowEvent, FlowState, Step } from "../src/flow";
import { phaseGate } from "../src/workbench/model";
import {
  parseRegistry,
  phaseIds,
  projectCatalog,
  type RequirementsRegistry,
} from "../src/workbench/registry";

const registryRaw = JSON.parse(
  await readFile("content/workbench-steps.json", "utf8"),
);
const registry: RequirementsRegistry = registryRaw;
const parsedRegistry = parseRegistry(registryRaw);
const workbenchCatalog = projectCatalog(
  parsedRegistry,
  phaseIds.map((id) => ({
    id,
    title: id,
    url: `https://starter.uppercut-labs.com/phases/${id.slice(-1)}`,
    preview: id === "phase-3",
  })),
);
const progressSchema = JSON.parse(
  await readFile("public/schemas/starter-progress.schema.json", "utf8"),
);
const ajv = new Ajv2020({ allErrors: true });
addFormats(ajv);
const validateProgress = ajv.compile(progressSchema);
const manifest: { icons: { file: string }[] } = JSON.parse(
  await readFile("public/icons/brands/manifest.json", "utf8"),
);
const requirements = phase1RequirementIds(registry);
const aiApp = phase1Steps[0] as Step;
const apply = (state: FlowState, ...events: FlowEvent[]) =>
  events.reduce((next, event) => applyFlowEvent(next, event), state);
const step = (overrides: Partial<Step>): Step => ({ ...aiApp, ...overrides });

test("Phase 1 requirement ids come from the registry's Phase 1 gate and optional list", () => {
  assert.deepEqual(
    [...requirements].sort(),
    [
      "core-accounts",
      "github-mobile",
      "instant-build",
      "phase-1-deployment-extra-credit",
      "primary-ai-phone-app",
    ],
  );
  for (const id of requirements) assert.ok(registry.steps[id], `${id} is a registry step`);
});

test("the step catalog has no problems", () => {
  assert.deepEqual(stepProblems(phase1Steps, requirements), []);
});

test("the Your AI app step is first and carries every field of a step", () => {
  assert.equal(aiApp.key, "ai-app");
  assert.equal(aiApp.title, "Your AI subscriptions");
  assert.equal(aiApp.what, "Which AI subscriptions do you have?");
  assert.ok(aiApp.what && aiApp.why && aiApp.guideAnchor);
  assert.deepEqual(aiApp.marks, ["claude", "grok-bot", "gemini", "chatgpt"]);
  assert.ok(aiApp.suggestions.length > 0 && aiApp.suggestions.length <= 3);
  assert.equal(aiApp.optional, undefined);
  assert.equal(step({ optional: true }).optional, true);
});

test("the Your AI app check rolls up to the primary AI phone app requirement", () => {
  assert.deepEqual(
    aiApp.checks.map((check) => check.requirement),
    ["primary-ai-phone-app"],
  );
  const check = aiApp.checks[0]?.id ?? "";
  assert.deepEqual(completedRequirements([]), []);
  assert.deepEqual(completedRequirements([check]), ["primary-ai-phone-app"]);
  assert.equal(registry.steps["primary-ai-phone-app"]?.title, "Your AI phone app");
});

test("a requirement is done only when every check tied to it is checked", () => {
  const split: Step[] = [
    step({
      key: "github",
      checks: [
        { id: "github-account", label: "GitHub", requirement: "core-accounts" },
        { id: "github-mobile", label: "GitHub Mobile", requirement: "github-mobile" },
      ],
    }),
    step({
      key: "neon",
      checks: [{ id: "neon-account", label: "Neon", requirement: "core-accounts" }],
    }),
  ];
  assert.deepEqual(completedRequirements(["github-account"], split), []);
  assert.deepEqual(completedRequirements(["github-account", "neon-account"], split), [
    "core-accounts",
  ]);
});

test("a step with more than three suggestions is a problem", () => {
  const tooMany = step({
    suggestions: ["One?", "Two?", "Three?", "Four?"],
  });
  assert.deepEqual(stepProblems([tooMany], requirements), [
    `ai-app: more than ${suggestionLimit} suggestions`,
  ]);
  for (const entry of phase1Steps) {
    assert.ok(
      entry.suggestions.length <= suggestionLimit,
      `${entry.key} has ${entry.suggestions.length} suggestions`,
    );
    assert.ok(entry.suggestions.length >= 1, `${entry.key} has no suggestions`);
    for (const question of entry.suggestions) {
      assert.equal(question.trim(), question);
      assert.ok(question.length > 0, `${entry.key} has a blank suggestion`);
    }
  }
});

test("what or why over 140 characters is a problem", () => {
  const long = "x".repeat(whatWhyLimit + 1);
  assert.deepEqual(stepProblems([step({ what: long })], requirements), [
    `ai-app: what is ${whatWhyLimit + 1} characters, over ${whatWhyLimit}`,
  ]);
  assert.deepEqual(stepProblems([step({ why: long })], requirements), [
    `ai-app: why is ${whatWhyLimit + 1} characters, over ${whatWhyLimit}`,
  ]);
  assert.deepEqual(stepProblems([step({ what: "x".repeat(whatWhyLimit) })], requirements), []);
});

test("a check naming a requirement the registry lacks is a problem", () => {
  const unknown = step({
    checks: [{ id: "ai-app-ready", label: "Ready", requirement: "authenticator" }],
  });
  assert.deepEqual(stepProblems([unknown], requirements), [
    "ai-app: check ai-app-ready names authenticator, which the registry lacks",
  ]);
  const notPhase1 = step({
    checks: [{ id: "ai-app-ready", label: "Ready", requirement: "computer-setup" }],
  });
  assert.equal(stepProblems([notPhase1], requirements).length, 1);
});

test("a step with no brand mark is a problem", () => {
  assert.deepEqual(stepProblems([step({ marks: [] })], requirements), [
    "ai-app: no brand mark",
  ]);
});

test("steps about the learner's own app show the chosen builder's mark", () => {
  assert.deepEqual(builderMarkSteps, ["make", "extra-credit"]);
  for (const key of builderMarkSteps) {
    const own = step({ key, marks: [] });
    assert.deepEqual(stepMarks(own, {}), [starterPackMark]);
    assert.deepEqual(stepMarks(own, { builder: "lovable" }), ["lovable"]);
    assert.deepEqual(stepProblems([own], requirements), []);
  }
  assert.deepEqual(stepMarks(aiApp, { builder: "lovable" }), aiApp.marks);
});

test("every mark a step shows is in the brand manifest or is the Starter Pack mark", () => {
  const known = new Set([
    starterPackMark,
    ...manifest.icons.map((icon) => icon.file.replace(/\.[a-z]+$/, "")),
  ]);
  for (const entry of phase1Steps)
    for (const mark of stepMarks(entry, {})) assert.ok(known.has(mark), `${entry.key}: ${mark}`);
});

test("every guide anchor is a heading in the Phase 1 guide", async () => {
  const data = await loadContent();
  const phase = data.phases.find((entry) => entry.order === 1);
  assert.ok(phase);
  for (const entry of phase1Steps)
    assert.match(phase.html, new RegExp(`<h[23][^>]* id="${entry.guideAnchor}"`), entry.key);
});

test("check and uncheck record who changed what", () => {
  const start = initialFlowState();
  const checked = apply(start, { type: "check", check: "ai-app-ready", by: "learner" });
  assert.deepEqual(checked.checked, ["ai-app-ready"]);
  assert.deepEqual(checked.history, [
    { id: "change-1", check: "ai-app-ready", done: true, by: "learner" },
  ]);
  assert.deepEqual(start.checked, [], "the earlier state is unchanged");

  const again = apply(checked, { type: "check", check: "ai-app-ready", by: "agent" });
  assert.equal(again, checked, "checking a checked box changes nothing");

  const unchecked = apply(checked, { type: "uncheck", check: "ai-app-ready", by: "agent" });
  assert.deepEqual(unchecked.checked, []);
  assert.deepEqual(unchecked.history.at(-1), {
    id: "change-2",
    check: "ai-app-ready",
    done: false,
    by: "agent",
  });
  assert.equal(
    apply(unchecked, { type: "uncheck", check: "ai-app-ready", by: "learner" }),
    unchecked,
  );
});

test("an unknown check is refused", () => {
  assert.throws(
    () => apply(initialFlowState(), { type: "check", check: "nope", by: "agent" }),
    /Unknown check: nope/,
  );
});

test("an agent check records its source and undo restores the previous state", () => {
  const start = apply(initialFlowState(), {
    type: "check",
    check: "github-account",
    by: "learner",
  });
  const marked = apply(start, {
    type: "check",
    check: "github-mobile-ready",
    by: "agent",
  });
  const agentChange = marked.history[marked.history.length - 1];
  if (agentChange === undefined) throw new Error("missing agent change");
  assert.equal(agentChange.by, "agent");
  assert.equal(agentChange.check, "github-mobile-ready");
  assert.equal(agentChange.done, true);
  assert.deepEqual(marked.checked, ["github-account", "github-mobile-ready"]);
  const restored = apply(marked, { type: "undo", change: agentChange.id });
  assert.deepEqual(restored, start);
  assert.equal(apply(restored, { type: "undo", change: agentChange.id }), restored);

  const cleared = apply(marked, {
    type: "uncheck",
    check: "github-account",
    by: "agent",
  });
  const removal = cleared.history[cleared.history.length - 1];
  if (removal === undefined) throw new Error("missing agent removal");
  assert.equal(removal.by, "agent");
  assert.equal(removal.done, false);
  assert.equal(removal.check, "github-account");
  const putBack = apply(cleared, { type: "undo", change: removal.id });
  assert.deepEqual(putBack, marked);
});

test("continue and back move through the steps and continue from the last step finishes", () => {
  const start = initialFlowState();
  assert.equal(start.at, "start");
  const first = apply(start, { type: "continue" });
  assert.equal(first.at, "ai-app");
  assert.equal(apply(first, { type: "back" }).at, "start");
  assert.equal(apply(start, { type: "back" }).at, "start");

  let cursor = first;
  for (let i = 1; i < phase1Steps.length; i++) {
    cursor = apply(cursor, { type: "continue" });
  }
  const finish = apply(cursor, { type: "continue" });
  assert.equal(finish.at, "finish");
  assert.equal(apply(finish, { type: "continue" }).at, "finish");
  assert.equal(apply(finish, { type: "back" }).at, phase1Steps.at(-1)!.key);
});

test("continue and back walk a longer flow in order, without needing a check", () => {
  const steps = [aiApp, step({ key: "github" }), step({ key: "neon" })];
  const walk = (state: FlowState, type: "continue" | "back", times: number) => {
    const places: string[] = [];
    for (let i = 0; i < times; i++) {
      state = applyFlowEvent(state, { type }, steps);
      places.push(state.at);
    }
    return { state, places };
  };
  const forward = walk(initialFlowState(), "continue", 4);
  assert.deepEqual(forward.places, ["ai-app", "github", "neon", "finish"]);
  assert.deepEqual(forward.state.checked, []);
  assert.deepEqual(walk(forward.state, "back", 4).places, ["neon", "github", "ai-app", "start"]);
});

test("choose saves the AI app and the builder, and refuses unknown values", () => {
  const chosen = apply(
    initialFlowState(),
    { type: "choose", field: "aiApp", value: "claude" },
    { type: "choose", field: "builder", value: "replit" },
  );
  assert.deepEqual(chosen.choices, { aiApp: "claude", builder: "replit" });
  assert.throws(
    () => apply(chosen, { type: "choose", field: "aiApp", value: "lovable" }),
    /Unknown aiApp: lovable/,
  );
  assert.throws(
    () => apply(chosen, { type: "choose", field: "builder", value: "claude" }),
    /Unknown builder: claude/,
  );
});

test("the flow module imports nothing from React or the browser", async () => {
  const source = await readFile("src/flow.ts", "utf8");
  assert.doesNotMatch(source, /^\s*import\b|\brequire\(|\bimport\(/m, "no imports at all");
  const code = source.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(
    code,
    /\b(window|document|localStorage|sessionStorage|navigator|fetch|React)\b/,
  );
});

test("saved version 1 guide state is read once and carries over Phase 1 checks", () => {
  const v1 = JSON.stringify({
    version: 1,
    start: "new",
    phases: {
      "1": {
        step: "ai-app",
        visited: ["ai-app"],
        checked: ["primary-ai-phone-app"],
      },
    },
    savedAt: "2026-12-04T12:00:00Z",
  });
  const storage = {
    getItem(key: string): string | null {
      return key === v1GuideStorageKey ? v1 : null;
    },
    setItem(): void {},
  };
  const migrated = readFlowState(storage);
  assert.deepEqual(migrated.checked, ["ai-app-ready"]);

  // Once v2 flow state is saved, v2 wins over v1.
  const v2 = JSON.stringify({ ...initialFlowState(), checked: [] });
  const both = {
    getItem(key: string): string | null {
      if (key === flowStorageKey) return v2;
      if (key === v1GuideStorageKey) return v1;
      return null;
    },
    setItem(): void {},
  };
  assert.deepEqual(readFlowState(both).checked, []);
  assert.deepEqual(parseFlowState(null, v1).checked, ["ai-app-ready"]);
});

test("blocked or private-window storage still gives a working flow state", () => {
  const throwingStorage = {
    getItem(): string | null {
      throw new Error("SecurityError: storage blocked");
    },
    setItem(): void {
      throw new Error("SecurityError: storage blocked");
    },
  };
  const state = readFlowState(throwingStorage);
  assert.deepEqual(state, initialFlowState());
  const next = applyFlowEvent(state, {
    type: "check",
    check: "ai-app-ready",
    by: "learner",
  });
  assert.doesNotThrow(() => writeFlowState(next, throwingStorage));
  assert.deepEqual(next.checked, ["ai-app-ready"]);
});

test("stepProgress reports position, label, max, and value as learner moves and checks", () => {
  // 1-step catalog
  const singleStep = [aiApp];
  const initial1 = stepProgress("ai-app", [], singleStep);
  assert.deepEqual(initial1, {
    position: 1,
    total: 1,
    value: 0,
    max: 1,
    label: "Step 1 of 1",
  });

  const checked1 = stepProgress("ai-app", ["ai-app-ready"], singleStep);
  assert.deepEqual(checked1, {
    position: 1,
    total: 1,
    value: 1,
    max: 1,
    label: "Step 1 of 1",
  });

  // 7-step catalog
  const sevenSteps: Step[] = (
    [
      "ai-app",
      "github",
      "cloudflare",
      "neon",
      "builder",
      "make",
      "extra-credit",
    ] as const
  ).map((key) =>
    step({
      key,
      checks: [
        {
          id: `${key}-check`,
          label: `${key} check`,
          requirement: "primary-ai-phone-app",
        },
      ],
    }),
  );

  // At step 3 with nothing checked: position 3 of 7, value = 2
  const at3Empty = stepProgress("cloudflare", [], sevenSteps);
  assert.equal(at3Empty.position, 3);
  assert.equal(at3Empty.total, 7);
  assert.equal(at3Empty.max, 7);
  assert.equal(at3Empty.label, "Step 3 of 7");
  assert.equal(at3Empty.value, 2);
  assert.ok(at3Empty.value >= 0 && at3Empty.value <= at3Empty.max);

  // Checking step 3 advances value to 3
  const at3Checked = stepProgress("cloudflare", ["cloudflare-check"], sevenSteps);
  assert.equal(at3Checked.value, 3);
  assert.equal(at3Checked.label, "Step 3 of 7");

  // Unchecking returns value to 2
  const at3Unchecked = stepProgress("cloudflare", [], sevenSteps);
  assert.equal(at3Unchecked.value, 2);

  // Moving back to step 1 while 4 steps are checked keeps completedStepCount (4)
  const at1WithFourChecked = stepProgress(
    "ai-app",
    ["github-check", "cloudflare-check", "neon-check", "builder-check"],
    sevenSteps,
  );
  assert.equal(at1WithFourChecked.label, "Step 1 of 7");
  assert.equal(at1WithFourChecked.value, 4);

  // Unknown step throws RangeError
  assert.throws(() => stepProgress("extra-credit", [], singleStep), RangeError);
});

test("GitHub step has two checks tied to core-accounts and github-mobile", () => {
  const githubStep = phase1Steps.find((s) => s.key === "github");
  assert.ok(githubStep, "github step exists in phase1Steps");
  assert.deepEqual(githubStep.marks, ["github"]);
  assert.equal(githubStep.guideAnchor, "prepare-your-apps-and-accounts");
  assert.deepEqual(
    githubStep.checks.map((c) => c.requirement),
    ["core-accounts", "github-mobile"],
  );
  assert.deepEqual(completedRequirements(["github-mobile-ready"]), [
    "github-mobile",
  ]);
  assert.deepEqual(completedRequirements(["github-account"], [githubStep]), [
    "core-accounts",
  ]);
});

test("Cloudflare step has one check tied to core-accounts and notes no domain is needed", () => {
  const cloudflareStep = phase1Steps.find((s) => s.key === "cloudflare");
  assert.ok(cloudflareStep, "cloudflare step exists in phase1Steps");
  assert.deepEqual(cloudflareStep.marks, ["cloudflare"]);
  assert.equal(cloudflareStep.guideAnchor, "prepare-your-apps-and-accounts");
  assert.match(cloudflareStep.what, /do not need to buy a web address/i);
  assert.deepEqual(
    cloudflareStep.checks.map((c) => c.requirement),
    ["core-accounts"],
  );
  assert.deepEqual(
    completedRequirements(["cloudflare-account"], [cloudflareStep]),
    ["core-accounts"],
  );
});

test("Neon step has one check tied to core-accounts and says an account is enough for now", () => {
  const neonStep = phase1Steps.find((s) => s.key === "neon");
  assert.ok(neonStep, "neon step exists in phase1Steps");
  assert.deepEqual(neonStep.marks, ["neon"]);
  assert.equal(neonStep.guideAnchor, "prepare-your-apps-and-accounts");
  assert.match(neonStep.why, /an account is enough for now/i);
  assert.deepEqual(
    neonStep.checks.map((c) => c.requirement),
    ["core-accounts"],
  );
  assert.deepEqual(
    completedRequirements(["neon-account"], [neonStep]),
    ["core-accounts"],
  );
});

test("Instant builder step lists v0 instead of base44 and completes core-accounts with GitHub, Cloudflare, and Neon", () => {
  assert.deepEqual(builderIds, ["google-ai-studio", "lovable", "v0", "replit"]);
  const builderStep = phase1Steps.find((s) => s.key === "builder");
  assert.ok(builderStep, "builder step exists in phase1Steps");
  assert.deepEqual(builderStep.marks, ["google-ai-studio", "lovable", "v0", "replit"]);
  assert.deepEqual(
    builderStep.checks.map((c) => c.requirement),
    ["core-accounts"],
  );

  const chosenV0 = apply(initialFlowState(), { type: "choose", field: "builder", value: "v0" });
  assert.equal(chosenV0.choices.builder, "v0");
  assert.throws(() => apply(chosenV0, { type: "choose", field: "builder", value: "base44" }), /Unknown builder: base44/);

  // core-accounts completes only when github-account, cloudflare-account, neon-account, and builder-ready are all checked
  assert.deepEqual(
    completedRequirements(["github-account", "cloudflare-account", "neon-account"]),
    [],
  );
  assert.deepEqual(
    completedRequirements([
      "github-account",
      "cloudflare-account",
      "neon-account",
      "builder-ready",
    ]),
    ["core-accounts"],
  );
});

test("Make your first app holds the instant-build check, links make-one-app-that-does-something, and uses the chosen builder mark", () => {
  const makeStep = phase1Steps.find((s) => s.key === "make");
  assert.ok(makeStep, "make step exists in phase1Steps");
  assert.equal(makeStep.title, "Make your first app");
  assert.deepEqual(makeStep.checks, [
    {
      id: "instant-build-ready",
      label: "I tried my app’s main action and it worked",
      requirement: "instant-build",
    },
  ]);
  assert.equal(makeStep.guideAnchor, "make-one-app-that-does-something");
  assert.deepEqual(stepMarks(makeStep, {}), [starterPackMark]);
  assert.deepEqual(stepMarks(makeStep, { builder: "v0" }), ["v0"]);

  const nextFromMake = apply({ ...initialFlowState(), at: "make" }, { type: "continue" });
  assert.equal(nextFromMake.at, "extra-credit");
});

test("Does it work? is the instant-build check; What does it do? is kept for the progress file", () => {
  const described = apply(initialFlowState(), { type: "app-about", value: "Picks a dinner" });
  assert.equal(described.choices.appAbout, "Picks a dinner");
  const works = apply(described, { type: "works", value: "yes" });
  assert.ok(works.checked.includes("instant-build-ready"));
  assert.equal(works.choices.appWorks, "yes");
  const notYet = apply(works, { type: "works", value: "not-yet" });
  assert.equal(notYet.checked.includes("instant-build-ready"), false);
  assert.equal(notYet.choices.appWorks, "not-yet");
  assert.throws(() => apply(works, { type: "works", value: "maybe" }), RangeError);
  const cleared = apply(described, { type: "app-about", value: "  " });
  assert.equal(cleared.choices.appAbout, undefined);
});

test("Put it online: Not now skips, a saved link checks extra credit and records sharing", () => {
  const no = apply(initialFlowState(), { type: "online", value: "no" });
  assert.equal(no.choices.online, "no");
  const noDoc = buildProgressDocument(no, "2026-12-06T00:00:00.000Z");
  assert.equal(noDoc.steps["phase-1-deployment-extra-credit"]?.status, "skipped");

  const live = apply(initialFlowState(), { type: "online", value: "live" });
  const saved = apply(live, { type: "app-link", url: "my-app.lovable.app", share: true });
  assert.equal(saved.choices.appUrl, "https://my-app.lovable.app/");
  assert.equal(saved.choices.share, true);
  assert.equal(saved.choices.online, "live");
  assert.ok(saved.checked.includes("extra-credit-live"));
  const doc = buildProgressDocument(saved, "2026-12-06T00:00:00.000Z");
  assert.deepEqual(doc.steps["phase-1-deployment-extra-credit"]?.notes, [
    "Live link: https://my-app.lovable.app/",
    "Starter Pack may share it.",
  ]);
  assert.throws(() => apply(live, { type: "app-link", url: "not a link", share: false }), RangeError);
  assert.throws(() => apply(live, { type: "app-link", url: "javascript:alert(1)", share: false }), RangeError);
  assert.equal(appLink("https://user:pw@example.com"), undefined);
});

test("a saved place on the old Try it step opens Make your first app", () => {
  const raw = JSON.stringify({ version: 2, at: "try", checked: [], choices: {}, history: [] });
  assert.equal(parseFlowState(raw).at, "make");
  const kept = JSON.stringify({
    version: 2,
    at: "extra-credit",
    checked: [],
    choices: { appAbout: "Picks a dinner", appWorks: "yes", online: "live", appUrl: "https://x.lovable.app/", share: false },
    history: [],
  });
  assert.deepEqual(parseFlowState(kept).choices, {
    appAbout: "Picks a dinner",
    appWorks: "yes",
    online: "live",
    appUrl: "https://x.lovable.app/",
    share: false,
  });
});

test("the Phase 2 agent comes from the picked subscriptions, defaults to the AI app's, and can change", () => {
  const every: FlowState["choices"] = {
    subscriptions: ["anthropic", "xai", "google", "openai"],
    aiApp: "grok-bot",
  };
  assert.deepEqual(harnessOptions(every), [
    "claude-code",
    "grok-bot",
    "grok-build",
    "antigravity",
    "codex",
  ]);
  assert.equal(phase2Harness(every), "grok-bot");
  assert.deepEqual(harnessOptions({ subscriptions: ["google"] }), ["antigravity"]);
  assert.equal(phase2Harness({ subscriptions: ["google"], aiApp: "gemini" }), "antigravity");
  assert.deepEqual(harnessOptions({ subscriptions: ["none"] }), harnessOptions({}));
  assert.equal(harnessOptions({}).length, 5);

  let state = apply(
    initialFlowState(),
    { type: "subscriptions", value: ["anthropic", "openai"] },
    { type: "primary", value: "anthropic" },
  );
  assert.equal(phase2Harness(state.choices), "claude-code");
  state = apply(state, { type: "harness", value: "codex" });
  assert.equal(phase2Harness(state.choices), "codex");
  assert.throws(() => apply(state, { type: "harness", value: "copilot" }), RangeError);
  // A pick outside the subscriptions falls back to the suggestion.
  const outside = apply(state, { type: "harness", value: "antigravity" });
  assert.equal(phase2Harness(outside.choices), "claude-code");
  const saved = JSON.stringify({ version: 2, at: "finish", checked: [], choices: { harness: "codex" }, history: [] });
  assert.equal(parseFlowState(saved).choices.harness, "codex");
});

test("the progress file explains itself to the learner and to an agent", () => {
  const state = {
    ...initialFlowState(),
    checked: [
      "ai-app-ready",
      "github-account",
      "github-mobile-ready",
      "cloudflare-account",
      "neon-account",
      "builder-ready",
      "instant-build-ready",
    ],
    choices: { aiApp: "claude" as const, builder: "lovable" as const, appAbout: "Picks a dinner" },
  };
  const doc = buildProgressDocument(state, "2026-12-06T00:00:00.000Z", {
    agentInstructions: "Help me begin Phase 2.",
  });
  const keys = Object.keys(doc);
  assert.deepEqual(keys.slice(0, 3), ["about", "summary", "for_agents"]);
  assert.match(doc.about, /open Claude Code on your computer, give it this file, and say: Help me start Phase 2/);
  assert.deepEqual(doc.summary, [
    "Phase 1 is complete (2026-12-06).",
    "AI app: Claude.",
    "Instant builder: Lovable.",
    "The app: Picks a dinner.",
    "Agent for Phase 2: Claude Code.",
    "Next is Phase 2, on a computer: set up the computer, then plan and build a bigger project with an AI agent there.",
  ]);
  assert.equal(doc.choices["phase_2_agent"], "claude-code");
  assert.match(doc.for_agents, /chose Claude Code as their agent for Phase 2/);
  assert.match(doc.for_agents, /may never have written code/);
  assert.match(doc.for_agents, /Help me begin Phase 2\./);
  assert.deepEqual(doc.steps["instant-build"]?.notes, ["The app: Picks a dinner"]);
});

test("phase1Remaining lists required steps that still have an unchecked check", () => {
  assert.deepEqual(
    phase1Remaining(["extra-credit-live"]).map((item) => item.key),
    ["ai-app", "github", "cloudflare", "neon", "builder", "make"],
  );
  assert.deepEqual(
    phase1Remaining([
      "ai-app-ready",
      "github-account",
      "github-mobile-ready",
      "cloudflare-account",
      "neon-account",
      "builder-ready",
      "instant-build-ready",
    ]),
    [],
  );
  const githubLeft = phase1Remaining(["github-account"]).find(
    (item) => item.key === "github",
  );
  assert.deepEqual(githubLeft?.left, [
    "GitHub Mobile is installed and opens my profile",
  ]);
  assert.equal(githubLeft?.href, "/start/github");
});

test("phase1GateStatus excludes optional extra-credit checks from the Phase 1 gate", () => {
  const catalog: Step[] = [
    aiApp,
    step({
      key: "github",
      checks: [
        { id: "github-account", label: "GitHub", requirement: "core-accounts" },
        { id: "github-mobile", label: "GitHub Mobile", requirement: "github-mobile" },
      ],
    }),
    step({
      key: "neon",
      checks: [
        { id: "neon-account", label: "Neon", requirement: "core-accounts" },
      ],
    }),
    step({
      key: "extra-credit",
      optional: true,
      checks: [
        {
          id: "extra-credit-live",
          label: "Extra credit",
          requirement: "phase-1-deployment-extra-credit",
        },
      ],
    }),
  ];

  // Empty
  assert.deepEqual(phase1GateStatus([], catalog), {
    done: 0,
    total: 3,
    complete: false,
    requiredRequirements: ["primary-ai-phone-app", "core-accounts", "github-mobile"],
    completedRequired: [],
  });

  // Checking extra-credit alone changes nothing
  assert.deepEqual(phase1GateStatus(["extra-credit-live"], catalog), {
    done: 0,
    total: 3,
    complete: false,
    requiredRequirements: ["primary-ai-phone-app", "core-accounts", "github-mobile"],
    completedRequired: [],
  });

  // Completing all required checks completes the gate even without extra credit
  const requiredOnly = [
    "ai-app-ready",
    "github-account",
    "github-mobile",
    "neon-account",
  ];
  assert.deepEqual(phase1GateStatus(requiredOnly, catalog), {
    done: 3,
    total: 3,
    complete: true,
    requiredRequirements: ["primary-ai-phone-app", "core-accounts", "github-mobile"],
    completedRequired: ["primary-ai-phone-app", "core-accounts", "github-mobile"],
  });

  // Checking/unchecking extra-credit when required are done changes nothing
  assert.deepEqual(
    phase1GateStatus([...requiredOnly, "extra-credit-live"], catalog),
    phase1GateStatus(requiredOnly, catalog),
  );

  // Explicit 1-step catalog
  assert.deepEqual(phase1GateStatus([], [aiApp]), {
    done: 0,
    total: 1,
    complete: false,
    requiredRequirements: ["primary-ai-phone-app"],
    completedRequired: [],
  });
  assert.deepEqual(phase1GateStatus(["ai-app-ready"], [aiApp]), {
    done: 1,
    total: 1,
    complete: true,
    requiredRequirements: ["primary-ai-phone-app"],
    completedRequired: ["primary-ai-phone-app"],
  });
});

test("the instant-build check finishes the Phase 1 gate when paired with prior required checks", () => {
  const allRequiredChecks = [
    "ai-app-ready",
    "github-account",
    "github-mobile-ready",
    "cloudflare-account",
    "neon-account",
    "builder-ready",
    "instant-build-ready",
  ];
  assert.deepEqual(completedRequirements(allRequiredChecks), [
    "primary-ai-phone-app",
    "core-accounts",
    "github-mobile",
    "instant-build",
  ]);
  assert.deepEqual(phase1GateStatus(allRequiredChecks), {
    done: 4,
    total: 4,
    complete: true,
    requiredRequirements: [
      "primary-ai-phone-app",
      "core-accounts",
      "github-mobile",
      "instant-build",
    ],
    completedRequired: [
      "primary-ai-phone-app",
      "core-accounts",
      "github-mobile",
      "instant-build",
    ],
  });
});

test("Optional extra credit step ties to phase-1-deployment-extra-credit and never blocks the Phase 1 gate", () => {
  assert.equal(phase1Steps.length, 7);
  const extraCredit = phase1Steps.find((s) => s.key === "extra-credit");
  assert.ok(extraCredit, "extra-credit step exists in phase1Steps");
  assert.equal(extraCredit.optional, true);
  assert.equal(extraCredit.guideAnchor, "extra-credit-put-your-app-online");
  assert.match(extraCredit.title, /optional/i);
  assert.match(extraCredit.why, /optional/i);
  assert.deepEqual(extraCredit.checks, [
    {
      id: "extra-credit-live",
      label: "I put my first app online and opened the live link",
      requirement: "phase-1-deployment-extra-credit",
    },
  ]);

  const nextFromExtraCredit = apply(
    { ...initialFlowState(), at: "extra-credit" },
    { type: "continue" },
  );
  assert.equal(nextFromExtraCredit.at, "finish");

  assert.deepEqual(phase1GateStatus(["extra-credit-live"]), {
    done: 0,
    total: 4,
    complete: false,
    requiredRequirements: [
      "primary-ai-phone-app",
      "core-accounts",
      "github-mobile",
      "instant-build",
    ],
    completedRequired: [],
  });

  const requiredChecks = [
    "ai-app-ready",
    "github-account",
    "github-mobile-ready",
    "cloudflare-account",
    "neon-account",
    "builder-ready",
    "instant-build-ready",
  ];
  assert.deepEqual(phase1GateStatus(requiredChecks), {
    done: 4,
    total: 4,
    complete: true,
    requiredRequirements: [
      "primary-ai-phone-app",
      "core-accounts",
      "github-mobile",
      "instant-build",
    ],
    completedRequired: [
      "primary-ai-phone-app",
      "core-accounts",
      "github-mobile",
      "instant-build",
    ],
  });
});

test("buildProgressDocument emits schema-valid progress for empty, partial, and complete Phase 1 flow states and passes Workbench phaseGate", () => {
  const updatedAt = "2026-12-05T03:00:00Z";

  // 1. Empty flow state
  const emptyDoc = buildProgressDocument(initialFlowState(), updatedAt);
  assert.equal(
    validateProgress(emptyDoc),
    true,
    `empty schema errors: ${ajv.errorsText(validateProgress.errors)}`,
  );
  assert.equal(emptyDoc.schema_version, 1);
  assert.equal(emptyDoc.starter_pack_version, parsedRegistry.version);
  assert.equal(emptyDoc.updated_at, updatedAt);
  assert.equal(emptyDoc.phase.current, "phase-1");
  assert.equal(emptyDoc.phase.status, "not_started");
  assert.equal("completed_at" in emptyDoc.phase, false);
  assert.deepEqual(emptyDoc.choices, {});
  for (const req of [
    "primary-ai-phone-app",
    "core-accounts",
    "github-mobile",
    "instant-build",
    "phase-1-deployment-extra-credit",
  ]) {
    assert.deepEqual(emptyDoc.steps[req], {
      status: "not_started",
      phase: "phase-1",
    });
  }
  const emptyGate = phaseGate(emptyDoc, workbenchCatalog);
  assert.equal(emptyGate?.complete, false);

  // 2. Partial flow state with partly checked core-accounts and aiApp choice
  const partialState = apply(
    initialFlowState(),
    { type: "choose", field: "aiApp", value: "claude" },
    { type: "check", check: "ai-app-ready", by: "learner" },
    { type: "check", check: "github-account", by: "learner" },
  );
  const partialDoc = buildProgressDocument(partialState, updatedAt);
  assert.equal(
    validateProgress(partialDoc),
    true,
    `partial schema errors: ${ajv.errorsText(validateProgress.errors)}`,
  );
  assert.equal(partialDoc.phase.status, "in_progress");
  assert.equal("completed_at" in partialDoc.phase, false);
  assert.deepEqual(partialDoc.choices, { ai_app: "claude", phase_2_agent: "claude-code" });
  assert.equal(partialDoc.steps["primary-ai-phone-app"]?.status, "completed");
  assert.equal(partialDoc.steps["core-accounts"]?.status, "in_progress");
  assert.equal(partialDoc.steps["github-mobile"]?.status, "not_started");
  assert.equal(partialDoc.steps["instant-build"]?.status, "not_started");
  const partialGate = phaseGate(partialDoc, workbenchCatalog);
  assert.equal(partialGate?.complete, false);

  // 3. Complete Phase 1 state without optional extra credit
  const completeState = apply(
    initialFlowState(),
    { type: "choose", field: "aiApp", value: "grok-bot" },
    { type: "choose", field: "builder", value: "v0" },
    { type: "check", check: "ai-app-ready", by: "learner" },
    { type: "check", check: "github-account", by: "learner" },
    { type: "check", check: "github-mobile-ready", by: "learner" },
    { type: "check", check: "cloudflare-account", by: "learner" },
    { type: "check", check: "neon-account", by: "learner" },
    { type: "check", check: "builder-ready", by: "learner" },
    { type: "check", check: "instant-build-ready", by: "learner" },
  );
  const completeDoc = buildProgressDocument(completeState, updatedAt);
  const fileText = progressFileText(completeState, updatedAt);
  assert.equal(fileText, `${JSON.stringify(completeDoc, null, 2)}\n`);
  assert.deepEqual(JSON.parse(fileText), completeDoc);
  assert.equal(
    validateProgress(completeDoc),
    true,
    `complete schema errors: ${ajv.errorsText(validateProgress.errors)}`,
  );
  assert.equal(completeDoc.phase.status, "completed");
  assert.equal(completeDoc.phase.completed_at, updatedAt);
  assert.deepEqual(completeDoc.choices, { ai_app: "grok-bot", builder: "v0", phase_2_agent: "grok-bot" });
  assert.equal(
    completeDoc.steps["phase-1-deployment-extra-credit"]?.status,
    "not_started",
  );
  const completeGate = phaseGate(completeDoc, workbenchCatalog);
  assert.equal(completeGate?.complete, true);
  assert.deepEqual(completeGate?.missing, []);
  assert.deepEqual(completeGate?.conflicts, []);

  // 4. Complete Phase 1 state with optional extra credit
  const extraCreditState = apply(completeState, {
    type: "check",
    check: "extra-credit-live",
    by: "learner",
  });
  const extraCreditDoc = buildProgressDocument(extraCreditState, updatedAt);
  assert.equal(
    validateProgress(extraCreditDoc),
    true,
    `extra credit schema errors: ${ajv.errorsText(validateProgress.errors)}`,
  );
  assert.equal(
    extraCreditDoc.steps["phase-1-deployment-extra-credit"]?.status,
    "completed",
  );
  const extraCreditGate = phaseGate(extraCreditDoc, workbenchCatalog);
  assert.equal(extraCreditGate?.complete, true);
  assert.deepEqual(extraCreditGate?.missing, []);
  assert.deepEqual(extraCreditGate?.conflicts, []);
});

test("the AI app step asks which subscriptions, then follows the one in use", () => {
  const start = initialFlowState();
  const google = applyFlowEvent(start, { type: "subscriptions", value: ["google"] });
  assert.deepEqual(google.choices.subscriptions, ["google"]);
  assert.equal(primaryProvider(google.choices), "google");
  assert.equal(google.choices.aiApp, undefined, "no companion until the learner says how to start");

  const antigravity = applyFlowEvent(google, { type: "answer", key: "google.start", value: "antigravity" });
  assert.equal(antigravity.choices.aiApp, "antigravity");
  const remote = applyFlowEvent(antigravity, { type: "answer", key: "google.remote", value: "installed" });
  assert.deepEqual(remote.choices.setup, { "google.start": "antigravity", "google.remote": "installed" });
  const gemini = applyFlowEvent(remote, { type: "answer", key: "google.start", value: "gemini" });
  assert.equal(gemini.choices.aiApp, "gemini");

  const two = applyFlowEvent(gemini, { type: "subscriptions", value: ["openai", "google", "anthropic"] });
  assert.deepEqual(two.choices.subscriptions, ["anthropic", "google", "openai"], "kept in Devin's order");
  assert.equal(primaryProvider(two.choices), undefined, "several subscriptions wait for the learner to pick one");
  const claude = applyFlowEvent(two, { type: "primary", value: "anthropic" });
  assert.equal(claude.choices.aiApp, "claude");

  const xai = applyFlowEvent(start, { type: "subscriptions", value: ["xai"] });
  assert.equal(applyFlowEvent(xai, { type: "answer", key: "xai.app", value: "grok-bot" }).choices.aiApp, "grok-bot");
  assert.equal(applyFlowEvent(xai, { type: "answer", key: "xai.app", value: "grok-build" }).choices.aiApp, "grok-build");

  const none = applyFlowEvent(claude, { type: "subscriptions", value: ["anthropic", "google", "openai", "none"] });
  assert.deepEqual(none.choices.subscriptions, ["none"], "None yet stands alone");
  assert.equal(none.choices.primary, undefined);
  assert.equal(none.choices.aiApp, undefined);
  const back = applyFlowEvent(none, { type: "subscriptions", value: ["none", "openai"] });
  assert.deepEqual(back.choices.subscriptions, ["openai"], "picking a company clears None yet");

  const other = applyFlowEvent(back, { type: "subscriptions", value: ["openai", "other"] });
  assert.deepEqual(other.choices.subscriptions, ["other"], "Other stands alone");
  assert.equal(other.choices.aiApp, "other");
  assert.equal(phase2Harness(other.choices), "other");
  const otherDoc = buildProgressDocument(other, "2026-12-14T00:00:00.000Z");
  assert.equal(otherDoc.choices["ai_app"], "other");
  assert.deepEqual(otherDoc.choices["subscriptions"], ["other"]);
  assert.equal(otherDoc.choices["phase_2_agent"], "other");
  assert.match(otherDoc.summary.join("\n"), /AI app: Other/);
  assert.match(otherDoc.summary.join("\n"), /Agent for Phase 2: Other/);
  assert.match(otherDoc.for_agents, /chose Other as their app/);
  assert.match(otherDoc.for_agents, /Answer their questions directly as they go/);
  const otherDone = buildProgressDocument(
    {
      ...other,
      checked: [
        "ai-app-ready",
        "github-account",
        "github-mobile-ready",
        "cloudflare-account",
        "neon-account",
        "builder-ready",
        "instant-build-ready",
      ],
    },
    "2026-12-14T00:00:00.000Z",
  );
  assert.match(otherDone.about, /open your own app on your computer/);
  assert.doesNotMatch(otherDone.about, /open Other /);
  const cleared = applyFlowEvent(other, { type: "subscriptions", value: ["other", "anthropic"] });
  assert.deepEqual(cleared.choices.subscriptions, ["anthropic"], "picking a company clears Other");
  assert.equal(cleared.choices.aiApp, "claude");

  assert.throws(() => applyFlowEvent(start, { type: "subscriptions", value: ["meta"] }), RangeError);
  assert.throws(() => applyFlowEvent(start, { type: "answer", key: "google.start", value: "maybe" }), RangeError);

  const saved = parseFlowState(JSON.stringify(remote));
  assert.deepEqual(saved.choices, remote.choices, "the answers survive a reload");
  const doc = buildProgressDocument(remote, "2026-12-05T12:00:00Z");
  assert.deepEqual(doc.choices["subscriptions"], ["google"]);
  assert.deepEqual(doc.choices["ai_setup"], { "google.start": "antigravity", "google.remote": "installed" });
  assert.equal(doc.choices["ai_app"], "antigravity");
});
