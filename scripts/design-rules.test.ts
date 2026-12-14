import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import {
  aiAppIds,
  harnessIds,
  harnessOptions,
  phase1Steps,
  providerIds,
  starterPackMark,
  stepMarks,
  type FlowState,
} from "../src/flow";
import { isBrandName } from "../src/Icons";
import {
  knownOptionIds,
  phasePageText,
  questionIds,
  questions,
  stepMarksFor,
  visibleChecks,
  type Block,
  type BlockLink,
  type PhaseContext,
  type PhaseStep,
  type QuestionId,
} from "../src/phase-flow";
import { agentRoutes, phaseSteps, planPrompt } from "../src/phase-steps";
import { staticRoutes } from "../src/reading-routes";
import { stuckAgentMessage, stuckPrompts } from "../src/step-ask";
import { beginnerRules } from "../src/step-prompt";
import { PhaseFinishPage, privateLinkNote } from "../src/PhaseStepPage";
import { finishOffer } from "../src/FinishOffer";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { initialPhasesState, type PhasesState } from "../src/phase-flow";


const subscriptionSets: readonly FlowState["choices"][] = [
  {},
  { subscriptions: ["anthropic"] },
  { subscriptions: ["xai"] },
  { subscriptions: ["google"] },
  { subscriptions: ["openai"] },
  { subscriptions: ["other"] },
  { subscriptions: ["anthropic", "xai", "google", "openai"] },
];

/** Answers for a step: none, then each option of each question the step asks. */
function contexts(step: PhaseStep): readonly PhaseContext[] {
  const result: PhaseContext[] = [];
  const asked = new Set<QuestionId>();
  const empty: PhaseContext = {
    phase1: {},
    answers: {},
    texts: {},
    checked: [],
  };
  const frontier: PhaseContext[] = [empty];
  const seen = new Set<string>();
  while (frontier.length > 0) {
    const context = frontier.pop() as PhaseContext;
    const key: string = JSON.stringify(context.answers);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(context);
    for (const block of step.body(context)) {
      if (block.kind !== "question") continue;
      asked.add(block.id);
      if (context.answers[block.id] !== undefined) continue;
      for (const option of knownOptionIds(block.id))
        frontier.push({
          ...context,
          answers: { ...context.answers, [block.id]: option },
        });
    }
  }
  const earlier: readonly QuestionId[] = [
    "agent",
    "computer",
    "phone",
    "p3-level",
    "p3-lane",
    "host",
  ];
  const extra: PhaseContext[] = [];
  for (const base of result)
    for (const id of earlier) {
      if (asked.has(id)) continue;
      for (const option of knownOptionIds(id))
        extra.push({ ...base, answers: { ...base.answers, [id]: option } });
    }
  const combined: PhaseContext[] = [...result, ...extra];
  for (const phase1 of subscriptionSets)
    combined.push({ ...empty, phase1 });
  for (const agent of harnessIds)
    for (const computer of knownOptionIds("computer"))
      for (const phone of knownOptionIds("phone"))
        combined.push({
          ...empty,
          answers: { agent, computer, phone, "p3-level": "operable", "p3-lane": "api" },
          texts: { "project-idea": "Picks a game to practice", "p3-goal": "Read today’s pick" },
        });
  return combined;
}

const allContexts: ReadonlyMap<PhaseStep, readonly PhaseContext[]> = new Map(
  phaseSteps.map((step) => [step, contexts(step)]),
);

function blocksOf(step: PhaseStep): readonly Block[] {
  return (allContexts.get(step) ?? []).flatMap((context) =>
    step.body(context),
  );
}

function linksOf(blocks: readonly Block[]): readonly BlockLink[] {
  return blocks.flatMap((block): readonly BlockLink[] => {
    if (block.kind === "actions")
      return [
        ...(block.source ? [block.source] : []),
        ...block.items.flatMap((item) => (item.link ? [item.link] : [])),
      ];
    if (block.kind === "note" && block.link) return [block.link];
    if (block.kind === "examples")
      return block.items.map((item) => ({ label: item.label, url: item.url }));
    return [];
  });
}

/** Every string a learner can read on a Phase 2 or 3 step. */
function wordsOf(step: PhaseStep): readonly string[] {
  const words: string[] = [
    step.title,
    step.what,
    step.why,
    ...step.suggestions,
    ...step.checks.map((check) => check.label),
  ];
  for (const context of allContexts.get(step) ?? []) {
    words.push(phasePageText(step, context));
    for (const block of step.body(context))
      if (block.kind === "question")
        for (const option of questions[block.id].options(context))
          words.push(option.label, option.detail ?? "");
  }
  return words;
}

function phase1Words(): readonly string[] {
  return phase1Steps.flatMap((step) => [
    step.title,
    step.what,
    step.why,
    ...step.suggestions,
    ...step.checks.map((check) => check.label),
  ]);
}

async function manifestMarks(): Promise<ReadonlySet<string>> {
  const manifest = JSON.parse(
    await readFile("public/icons/brands/manifest.json", "utf8"),
  ) as { readonly icons: readonly { readonly file: string }[] };
  return new Set([
    starterPackMark,
    ...manifest.icons.map((icon) => icon.file.replace(/\.[a-z]+$/, "")),
  ]);
}


test("rule 1: a page asks one question at a time; the next appears after an answer", () => {
  for (const step of phaseSteps) {
    const first = step.body({
      phase1: {},
      answers: {},
      texts: {},
      checked: [],
    });
    const questionsShown = first.filter((block) => block.kind === "question");
    assert.ok(
      questionsShown.length <= 1,
      `${step.key}: ${questionsShown.length} questions before any answer`,
    );
    if (first[0]?.kind === "question")
      assert.equal(
        questions[first[0].id].text,
        step.what,
        `${step.key}: the opening question is the step's what`,
      );
  }
});

test("rule 2: what and why are one short sentence each", () => {
  for (const step of [...phase1Steps, ...phaseSteps])
    for (const field of ["what", "why"] as const) {
      const text: string = step[field];
      assert.ok(text.length > 0 && text.length <= 140, `${step.key}.${field}`);
    }
});


test("rule 3: every step shows a logo, and every logo is in the brand manifest", async () => {
  const known = await manifestMarks();
  for (const step of phase1Steps)
    for (const mark of stepMarks(step, {}))
      assert.ok(known.has(mark), `${step.key}: ${mark}`);
  for (const step of phaseSteps) {
    assert.ok(step.marks.length > 0, `${step.key}: no logo`);
    for (const context of allContexts.get(step) ?? []) {
      const marks = stepMarksFor(step, context);
      assert.ok(marks.length > 0, `${step.key}: no logo for these answers`);
      for (const mark of marks) assert.ok(known.has(mark), `${step.key}: ${mark}`);
      for (const block of step.body(context)) {
        if (block.kind === "actions")
          for (const mark of block.marks ?? [])
            assert.ok(known.has(mark), `${step.key}: ${mark}`);
        if (block.kind === "tools")
          for (const item of block.items)
            assert.ok(known.has(item.mark), `${step.key}: ${item.mark}`);
      }
    }
  }
});

test("rule 4: every answer a learner picks shows a logo or an icon", async () => {
  const known = await manifestMarks();
  const empty: PhaseContext = { phase1: {}, answers: {}, texts: {}, checked: [] };
  for (const id of questionIds)
    for (const option of questions[id].options(empty)) {
      assert.ok(option.mark || option.icon, `${id}.${option.id}: no logo or icon`);
      if (option.mark) assert.ok(known.has(option.mark), `${id}.${option.id}`);
    }
});

test("rule 5: a link to a vendor's own site carries that vendor's logo", () => {
  const vendors: readonly [RegExp, string][] = [
    [/(^|\.)claude\.(ai|com)$/, "claude"],
    [/(^|\.)tailscale\.com$/, "tailscale"],
    [/(^|\.)antigravity\.google(\.com)?$/, "antigravity"],
    [/(^|\.)grok\.com$|(^|\.)x\.ai$|(^|\.)cursor\.com$/, "grok"],
    [/(^|\.)chatgpt\.com$|(^|\.)openai\.com$/, "codex"],
    [/(^|\.)cloudflare\.com$/, "cloudflare"],
    [/(^|\.)vercel\.com$/, "vercel"],
    [/(^|\.)youtube\.com$|(^|\.)youtu\.be$/, "youtube"],
  ];
  for (const step of phaseSteps)
    for (const link of linksOf(blocksOf(step))) {
      if (!/^https:/.test(link.url)) continue;
      const host: string = new URL(link.url).hostname;
      const vendor = vendors.find(([pattern]) => pattern.test(host));
      if (vendor === undefined) continue;
      assert.ok(link.mark, `${step.key}: ${link.url} has no logo`);
    }
});


test("rule 6: agents are always listed in Devin's order", () => {
  assert.deepEqual([...providerIds], ["anthropic", "xai", "google", "openai"]);
  assert.deepEqual(aiAppIds.slice(0, 4), [
    "claude",
    "grok-bot",
    "grok-build",
    "antigravity",
  ]);
  assert.deepEqual(
    [...harnessIds],
    ["claude-code", "grok-bot", "grok-build", "antigravity", "codex", "other"],
  );
  for (const phase1 of subscriptionSets) {
    const offered = harnessOptions(phase1);
    const order = harnessIds.filter((id) => offered.includes(id));
    assert.deepEqual([...offered], order, JSON.stringify(phase1));
    const shown = questions.agent
      .options({ phase1, answers: {}, texts: {}, checked: [] })
      .map((option) => option.id);
    assert.deepEqual(shown, order, "the Phase 2 agent question keeps the order");
  }
});

test("rule 7: the agents offered in Phase 2 are the ones the learner's subscriptions include", () => {
  const only = questions.agent.options({
    phase1: { subscriptions: ["google"] },
    answers: {},
    texts: {},
    checked: [],
  });
  assert.deepEqual(
    only.map((option) => option.id),
    ["antigravity"],
  );
  const all = questions.agent.options({
    phase1: { subscriptions: ["anthropic", "xai", "google", "openai"] },
    answers: {},
    texts: {},
    checked: [],
  });
  assert.deepEqual(
    all.map((option) => option.id),
    harnessIds.filter((id) => id !== "other"),
  );
  const otherOnly = questions.agent.options({
    phase1: { subscriptions: ["other"] },
    answers: {},
    texts: {},
    checked: [],
  });
  assert.deepEqual(
    otherOnly.map((option) => option.id),
    ["other"],
  );
});

test("rule 8: Grok Build is never called Cursor on screen", () => {
  for (const text of [...phase1Words(), ...phaseSteps.flatMap(wordsOf)]) {
    const withoutUrls: string = text.replace(/https?:\/\/\S+|cursor\.com\/\S*/g, "");
    const mentions = withoutUrls.match(/[^.]*\bCursor\b[^.]*/g) ?? [];
    for (const mention of mentions)
      assert.match(mention, /formerly Cursor/, `Says Cursor: ${mention.trim()}`);
  }
});

test("rule 9: the Codex logo is the monochrome one", async () => {
  const icons = await readFile("src/Icons.tsx", "utf8");
  assert.match(icons, /codex: \{ name: "Codex", color: false \}/);
});


/** Developer words a beginner does not know. Each needs plain words instead. */
const unexplained: readonly RegExp[] = [
  /\bIDE\b/,
  /\bCLI\b/,
  /\btailnet\b/i,
  /\bMagicDNS\b/,
  /\bSSH\b/,
  /\bPATH\b/,
  /\brepo\b/i,
  /\bdeploy(ed|ing|ment)?\b/i,
  /\bendpoint\b/i,
  /\bOAuth\b/,
  /\benv(ironment)? (var|file)/i,
  /\btoken\b/i,
  /\bharness(es)?\b/i,
  /\bMarkdown\b/,
];

test("rule 10: Phase 2 and 3 pages use plain words, not developer words", () => {
  for (const step of phaseSteps)
    for (const text of wordsOf(step)) {
      const withoutUrls: string = text
        .replace(/\S+:\/\/\S+|\/[\w./-]+/g, "")
        .replace(/Antigravity (IDE|CLI)/g, "Antigravity");
      for (const pattern of unexplained)
        assert.equal(
          pattern.test(withoutUrls),
          false,
          `${step.key}: "${withoutUrls.match(pattern)?.[0]}" in: ${withoutUrls.slice(0, 160)}`,
        );
    }
});

/** Hedging and filler words. */
const hedges: RegExp =
  /\b(might|maybe|perhaps|probably|hopefully|simply|just|obviously|basically|easily|should work)\b/i;

test("rule 11: no hedging words on any guided page", () => {
  for (const text of [...phase1Words(), ...phaseSteps.flatMap(wordsOf)])
    assert.equal(hedges.test(text), false, `Hedges: ${text.slice(0, 160)}`);
});

test("rule 12: every numbered action is one short instruction", () => {
  for (const step of phaseSteps)
    for (const block of blocksOf(step)) {
      if (block.kind !== "actions") continue;
      assert.ok(block.items.length > 0 && block.items.length <= 9, `${step.key}: ${block.title}`);
      for (const item of block.items)
        assert.ok(item.text.length <= 140, `${step.key}: ${item.text}`);
    }
});

test("rule 13: no page shows undefined values or a missing name", () => {
  for (const step of phaseSteps)
    for (const text of wordsOf(step))
      assert.equal(/\bundefined\b|\bnull\b|\[object/.test(text), false, `${step.key}: ${text.slice(0, 160)}`);
});


test("rule 14: titles name the step; no slogans and no full stops", () => {
  for (const step of [...phase1Steps, ...phaseSteps]) {
    assert.ok(step.title.length <= 40, `${step.key}: title too long`);
    assert.equal(/\.\s|\.$/.test(step.title), false, `${step.key}: ${step.title}`);
    assert.equal(/, not /i.test(step.title), false, `${step.key}: ${step.title}`);
  }
});

test("rule 15: an optional step says so in its title and offers Not now", () => {
  for (const step of [...phase1Steps, ...phaseSteps]) {
    if (!step.optional) continue;
    assert.match(step.title, /\(optional\)$/, step.key);
  }
  for (const step of phaseSteps) {
    if (!step.optional) continue;
    const question = step
      .body({ phase1: {}, answers: {}, texts: {}, checked: [] })
      .find((block) => block.kind === "question");
    if (question?.kind !== "question") continue;
    const labels = questions[question.id]
      .options({ phase1: {}, answers: {}, texts: {}, checked: [] })
      .map((option) => option.label);
    assert.ok(labels.includes("Not now"), `${step.key}: no Not now`);
  }
});

test("rule 16: checks are things the learner can confirm about their own work", () => {
  for (const step of [...phase1Steps, ...phaseSteps])
    for (const check of step.checks)
      assert.match(check.label, /\b(I|my|My)\b/, `${step.key}: ${check.label}`);
});


test("rule 17: every step has three questions to ask Starter Bot", () => {
  for (const step of [...phase1Steps, ...phaseSteps]) {
    assert.equal(step.suggestions.length, 3, step.key);
    for (const suggestion of step.suggestions) {
      assert.ok(suggestion.length <= 70, `${step.key}: ${suggestion}`);
      assert.match(suggestion, /[?.]$/, `${step.key}: ${suggestion}`);
    }
    assert.equal(new Set(step.suggestions).size, 3, `${step.key}: repeated`);
  }
});

test("rule 18: Starter Bot is named, shows a bot icon, and says it is powered by Claude", async () => {
  const ask = await readFile("src/StepAsk.tsx", "utf8");
  assert.match(ask, /BotIcon/);
  assert.match(ask, /Starter Bot/);
  assert.match(ask, /Powered by Claude/);
  const phasePage = await readFile("src/PhaseStepPage.tsx", "utf8");
  assert.match(phasePage, /<StepAsk/, "Phase 2 and 3 steps carry Starter Bot");
  assert.match(phasePage, /answers=\{phaseAskAnswers\(context\)\}/, "Starter Bot sees the learner's answers");
});

test("rule 19: whenever the page tells the learner to talk to their agent, it gives the exact words to copy", () => {
  for (const step of phaseSteps)
    for (const block of blocksOf(step)) {
      if (block.kind !== "say") continue;
      const words: string = block.text.replace(/ \(https?:[^)]*\)/g, "");
      assert.ok(words.length >= 10 && words.length <= 220, `${step.key}: ${block.text}`);
      assert.match(block.to, /^(Tell|From your phone)/, `${step.key}: ${block.to}`);
    }
});


test("rule 20: every vendor fact comes from a vendor page read within 60 days", () => {
  const age: number =
    (Date.parse("2026-12-07") - Date.parse(agentRoutes.checked_at)) / 86_400_000;
  assert.ok(age >= 0 && age <= 60, `agent-routes.json checked ${agentRoutes.checked_at}`);
  for (const id of harnessIds) {
    if (id === "other") continue;
    const route = agentRoutes.harnesses[id];
    assert.ok(route.sources.length > 0, `${id}: no sources`);
    for (const source of route.sources) assert.match(source.url, /^https:\/\//);
    assert.match(route.remote.url, /^https:\/\//, `${id}: remote steps have no source`);
  }
});

test("rule 21: every link is https or a page this site serves", () => {
  const files: ReadonlySet<string> = new Set([
    "/examples/mcp-tool-library/README.md",
    "/artifacts/agent-native-example/README.md",
  ]);
  for (const step of phaseSteps)
    for (const link of linksOf(blocksOf(step))) {
      if (link.url.startsWith("https://")) continue;
      assert.ok(
        staticRoutes.includes(link.url.split("#")[0] ?? "") || files.has(link.url),
        `${step.key}: ${link.url}`,
      );
    }
});


test("rule 22: finishing a phase is celebrated with real confetti, and none under reduced motion", async () => {
  const page = await readFile("src/PhaseStepPage.tsx", "utf8");
  assert.match(page, /<GraduationConfetti/);
  const steps = await readFile("src/AppSteps.tsx", "utf8");
  assert.match(steps, /canvas-confetti/);
  assert.match(steps, /prefers-reduced-motion/);
});

test("rule 23: every answer is a labeled native control a personal agent can operate", async () => {
  const page = await readFile("src/PhaseStepPage.tsx", "utf8");
  assert.match(page, /type="radio"/);
  assert.match(page, /type="checkbox"/);
  assert.match(page, /<legend/);
  assert.match(page, /htmlFor=/);
});


/** British spellings, each with its United States form. */
const british: readonly [RegExp, string][] = [
  [/\bpractis(e|ed|es|ing)\b/i, "practice"],
  [/\bcolour/i, "color"],
  [/\bfavourite/i, "favorite"],
  [/\bbehaviour/i, "behavior"],
  [/\brecognis/i, "recognize"],
  [/\borganis/i, "organize"],
  [/\bcustomis/i, "customize"],
  [/\bcentre|\bcentred\b/i, "center"],
  [/\blicence\b/i, "license"],
  [/\bcatalogue/i, "catalog"],
  [/\b(cancelled|cancelling|labelled|labelling|travelled|modelled)\b/i, "single l"],
  [/\bjudgement\b/i, "judgment"],
  [/\bprogramme\b/i, "program"],
  [/\bgrey\b/i, "gray"],
  [/\b(whilst|amongst)\b/i, "while, among"],
];

test("rule 24: United States spelling everywhere", async () => {
  const texts: string[] = [...phase1Words(), ...phaseSteps.flatMap(wordsOf)];
  for (const step of [...phase1Steps, ...phaseSteps])
    texts.push(
      ...stuckPrompts(step).map((prompt) => `${prompt.label} ${prompt.question}`),
      stuckAgentMessage(1, step.title),
    );
  for (const file of [
    "content/agent-routes.json",
    "src/StepAsk.tsx",
    "src/PhaseStepPage.tsx",
    "content/phases/1.md",
    "content/phases/2.md",
    "content/phases/3.md",
    "content/lessons/agent-ready-website.md",
  ])
    texts.push(await readFile(file, "utf8"));
  for (const text of texts)
    for (const [pattern, us] of british)
      assert.equal(
        pattern.test(text),
        false,
        `"${text.match(pattern)?.[0]}" should be ${us}: ${text.slice(Math.max(0, (text.search(pattern) ?? 0) - 40), (text.search(pattern) ?? 0) + 40)}`,
      );
  assert.match(beginnerRules, /United States spelling/, "Starter Bot spells the same way");
});

test("rule 25: every step offers Stuck? Ask Starter Bot, with ready-made questions and words for the learner's own agent", async () => {
  for (const step of [...phase1Steps, ...phaseSteps]) {
    const prompts = stuckPrompts(step);
    assert.ok(prompts.length >= 3, step.key);
    assert.ok(prompts.some((prompt) => prompt.question.includes(step.title)), `${step.key}: no prompt names the step`);
    assert.ok(prompts.some((prompt) => /Where am I/.test(prompt.label)), `${step.key}: no general help`);
    for (const prompt of prompts) {
      assert.ok(prompt.label.length <= 30, prompt.label);
      assert.match(prompt.question, /[.?]$/, prompt.question);
    }
  }
  const ask = await readFile("src/StepAsk.tsx", "utf8");
  assert.match(ask, /Stuck\?<span className="step-stuck-more"> Ask Starter Bot<\/span>/);
  assert.match(ask, /onAsk\(prompt\.question\)/, "a prompt opens the conversation and sends");
  for (const page of ["src/StepPage.tsx", "src/PhaseStepPage.tsx"])
    assert.match(await readFile(page, "utf8"), /stuckMessage=\{\{/, `${page}: no words for the learner's own agent`);
});

test("rule 26: the learner can always bring their own idea", () => {
  const empty: PhaseContext = { phase1: {}, answers: {}, texts: {}, checked: [] };
  const start = questions["project-start"].options(empty);
  assert.equal(start[0]?.id, "own", "having your own idea comes first");
  assert.ok(
    questions["project-kind"].options(empty).some((option) => option.id === "something-else"),
    "the list of kinds ends in Something else",
  );
  const idea = phaseSteps.find((step) => step.key === "project-idea");
  assert.ok(idea);
  for (const answers of [
    { "project-start": "own" },
    { "project-start": "phase-1-app" },
    { "project-start": "ideas", "project-kind": "something-else" },
  ])
    assert.ok(
      idea.body({ ...empty, answers }).some((block) => block.kind === "text"),
      `${JSON.stringify(answers)}: no place to write the idea`,
    );
  const p3 = questions["p3-project"].options(empty).map((option) => option.id);
  assert.ok(p3.includes("existing") && p3.includes("new"));
});

test("rule 27: example projects are Devin's real Phase 2 work, led by Song2Vid", () => {
  const idea = phaseSteps.find((step) => step.key === "project-idea");
  assert.ok(idea);
  const examples = idea
    .body({ phase1: {}, answers: {}, texts: {}, checked: [] })
    .find((block) => block.kind === "examples");
  assert.ok(examples?.kind === "examples");
  assert.deepEqual(
    examples.items.map((item) => item.label),
    ["Song2Vid", "Resample Studio", "Daily Combo Trials"],
  );
  for (const item of examples.items) assert.ok(item.story, `${item.label}: no phase story`);
  for (const step of phaseSteps)
    for (const text of wordsOf(step))
      assert.equal(/devthomas\.site/.test(text), false, `${step.key} shows devthomas.site`);
});

test("rule 28: planning is never a choice; the project prompt carries the idea and asks for Grill to Build", () => {
  const empty: PhaseContext = { phase1: {}, answers: {}, texts: {}, checked: [] };
  for (const id of questionIds)
    for (const option of questions[id].options(empty))
      assert.equal(/quick build|grill to build/i.test(`${option.label} ${option.detail ?? ""}`), false, `${id} offers ${option.label}`);
  for (const step of phaseSteps)
    for (const text of wordsOf(step))
      assert.equal(/quick build|quick-build/i.test(text), false, `${step.key} mentions Quick Build`);
  const idea = phaseSteps.find((step) => step.key === "project-idea");
  assert.ok(idea);
  for (const start of ["own", "phase-1-app"]) {
    const say: Block | undefined = idea
      .body({ ...empty, answers: { "project-start": start }, texts: { "project-idea": "Turns my voice memos into song ideas" } })
      .find((block) => block.kind === "say");
    assert.ok(say?.kind === "say", `${start}: no prompt`);
    assert.match(say.text, /Turns my voice memos into song ideas/, "the prompt carries the learner's own words");
    assert.match(say.text, /Grill to Build \(https:\/\/starter\.uppercut-labs\.com\/skills\/grill-to-build\)/);
    assert.match(say.text, /build nothing until I say go/);
  }
  assert.equal(phaseSteps.some((step) => step.key === "project-plan"), false, "no separate planning page");
});

test("rule 29: Tailscale (Internal) keeps a project private on the learner's own devices, never public", () => {
  const empty: PhaseContext = { phase1: {}, answers: {}, texts: {}, checked: [] };
  const hosts = questions.host.options(empty).map((option) => option.label);
  assert.deepEqual(hosts, ["Cloudflare", "Vercel", "Tailscale (Internal)"]);
  assert.equal(hosts.some((label) => /VPS|server/i.test(label)), false);
  const live = phaseSteps.find((step) => step.key === "project-live");
  assert.ok(live);
  const blocks = live.body({ ...empty, answers: { host: "tailscale" } });
  const text = phasePageText(live, { ...empty, answers: { host: "tailscale" } });
  assert.match(text, /Tailscale Serve/);
  assert.match(text, /Do not use Funnel/);
  assert.match(text, /only your devices can open it/);
  const link = blocks.find((block) => block.kind === "link");
  assert.ok(link?.kind === "link");
  assert.equal(link.share, undefined, "a private link is never offered for sharing");
  assert.match(privateLinkNote, /Nothing is sent to Starter Pack's servers/);
  assert.match(agentRoutes.deploy.tailscale.url, /^https:\/\/tailscale\.com\//);
});

test("rule 30: Phase 3 is part of the course, never called optional", async () => {
  const hedge =
    /Phase 3[^.\n]{0,60}\b(optional|if you want|extra credit)\b|\b(optional|if you want)[^.\n]{0,30}Phase 3|you can stop (here|after)/i;
  const texts: string[] = [...phaseSteps.flatMap(wordsOf)];
  for (const file of [
    "src/App.tsx",
    "src/PhaseStepPage.tsx",
    "src/phase-steps.ts",
    "src/mcp.ts",
    "src/workbench/app.ts",
    "scripts/content.ts",
    "content/pages/guide.md",
    "content/pages/about.md",
    "content/lessons/agent-api.md",
    "content/lessons/agent-cli.md",
    "content/skills/starter-pack.md",
    "commands/start.md",
    "content/phases/2.md",
    "content/phases/3.md",
    "content/lessons/phase-2-planning.md",
    "public/artifacts/progress/README.md",
    "public/artifacts/progress-workbench/README.md",
  ])
    texts.push(await readFile(file, "utf8"));
  for (const text of texts)
    assert.equal(
      hedge.test(text),
      false,
      `Phase 3 is hedged: ${text.slice(Math.max(0, text.search(hedge) - 40), text.search(hedge) + 80)}`,
    );
  const prompt: string = await readFile("src/step-prompt.ts", "utf8");
  assert.match(prompt, /lead the learner into it, and never call it optional/, "Starter Bot leads into Phase 3");
  assert.match(await readFile("commands/start.md", "utf8"), /lead the learner into Phase 3/);
});

test("rule 31: Phase 3 asks for the most useful agent interface, never the smallest", () => {
  const empty: PhaseContext = { phase1: {}, answers: {}, texts: {}, checked: [] };
  const levels = questions["p3-level"].options(empty);
  assert.equal(levels.find((option) => option.id === "operable")?.label, "Run actions & commands");
  const scopedDown = /\bsmallest\b|read-only|\bone action\b|start small/i;
  for (const step of phaseSteps.filter((item) => item.phase === 3))
    for (const text of wordsOf(step))
      assert.equal(scopedDown.test(text), false, `${step.key}: "${text}"`);
  for (const option of [...levels, ...questions["p3-project"].options(empty)])
    assert.equal(scopedDown.test(`${option.label} ${option.detail ?? ""}`), false, option.id);
  const plan = (answers: Record<string, string>, texts: Record<string, string> = {}): string =>
    planPrompt({ ...empty, answers, texts });
  for (const answers of [{}, { "p3-level": "operable" }, { "p3-level": "operable", "p3-lane": "cli" }, { "p3-level": "operable", "p3-lane": "api" }, { "p3-level": "connected" }, { "p3-level": "native" }]) {
    const text = plan(answers);
    assert.match(text, /^Help me make my project agent native/, text);
    assert.match(text, /most useful/, text);
    assert.doesNotMatch(text, /Grill to Build|smallest|read-only/i, text);
    assert.match(text, /build nothing until I say go/, text);
  }
  const level1 = plan({ "p3-level": "discoverable" });
  assert.match(level1, /Prerender for Agents \(https:\/\/starter\.uppercut-labs\.com\/skills\/prerender-for-agents\)/);
  assert.match(level1, /agent-ready-website/);
  assert.doesNotMatch(plan({ "p3-level": "native" }), /prerender/i, "other levels get their own tools");
  assert.match(plan({ "p3-level": "native" }), /Uppercut Agent Native/);
  assert.match(plan({ "p3-level": "connected" }), /MCP server/);
  assert.match(plan({ "p3-level": "operable" }, { "p3-goal": "Tell me today’s challenge" }), /An agent should be able to: Tell me today’s challenge\./);
});

test("rule 32: the only offer is one quiet Uppercut Labs card after the whole pack, with no price and no gate", async () => {
  const checked: string[] = [
    ...new Set(phaseSteps.flatMap((step) => step.checks.map((check) => check.id))),
  ];
  const finished = {
    ...initialPhasesState(),
    checked,
    links: { "p3-url": { url: "https://example.com/", share: false } },
  };
  const render = (phase: 2 | 3, state: PhasesState = finished): string =>
    renderToString(
      createElement(PhaseFinishPage, {
        phase,
        state,
        phase1: {} as FlowState["choices"],
        backHref: "/",
        direction: 1,
        focusHeading: false,
        onBack: () => undefined,
      }),
    );
  const done = render(3);
  assert.match(done, /You finished Phase 3/);
  assert.ok(done.includes('class="finish-offer"'), "the Phase 3 finish shows the card");
  assert.ok(done.indexOf("grad-next") < done.indexOf("finish-offer"), "the free path comes first");
  assert.equal(render(2).includes("finish-offer"), false, "never mid-pack");
  assert.equal(render(3, initialPhasesState()).includes("finish-offer"), false, "never before the pack is done");
  const card: string = done.slice(done.indexOf('class="finish-offer"'));
  assert.doesNotMatch(card, /<button|role="dialog"|aria-modal|Not now|dismiss/i, "no popup and no dismiss");
  assert.ok(card.includes('href="https://uppercut-labs.com/?ref=starter-finish"'), "the front page with the ref");
  assert.doesNotMatch(card, /\/onboarding|finish-offer-note|\bpaid\b|stays free|costs? nothing/i, "no paid/free note and no /onboarding");
  assert.match(card, /opens in a new tab/);
  const words: string = Object.values(finishOffer).join(" ");
  assert.doesNotMatch(words, /\$|\bUSD\b|\bprice\b|limited|unlock|exclusive|premium|countdown|only \d|today only|level up|guru/i);
  assert.ok(finishOffer.heading.length <= 40 && !/[.!]$/.test(finishOffer.heading), "heading rule 14");
  assert.ok(finishOffer.body.length <= 140, "body rule 2");
  const css: string = await readFile("src/index.css", "utf8");
  assert.match(css, /prefers-reduced-motion: reduce\) \{\s*\.finish-offer \{\s*animation: none/);
  const prompt: string = await readFile("src/step-prompt.ts", "utf8");
  assert.match(prompt, /Starter Pack is free and complete on its own/);
  assert.match(prompt, /never push them/);
  assert.doesNotMatch(prompt, /uppercut-labs\.com\/onboarding/);
});

test("rule 33: copy says what happens, never reassures about harm nobody expected", async () => {
  const pages: string[] = (await readdir("content/pages")).map((name) => `content/pages/${name}`);
  const files: string[] = [
    "src/App.tsx",
    "src/Guided.tsx",
    "src/Feedback.tsx",
    "src/FinishOffer.tsx",
    "src/PhaseStepPage.tsx",
    "src/phase-steps.ts",
    "src/phase-flow.ts",
    "src/flow.ts",
    "src/workbench/index.html",
    ...pages,
  ];
  const reassurance =
    /\bstays? (yours|free|private|with you|in this browser|in your own)|accounts? stays?\b|\bnothing (is |was )?(sent|stored|saved|published|shared)|\bnever (sees|reaches|published|shared|sold)|will never be published|\bour servers|Starter Pack's servers|this site (does not|doesn't) (track|store|see|keep)|stays a shared guide|private by default|keep ownership/i;
  for (const file of files) {
    const text: string = (await readFile(file, "utf8")).replace(privateLinkNote, "");
    for (const [index, line] of text.split("\n").entries()) {
      assert.doesNotMatch(line, reassurance, `${file}:${index + 1}`);
    }
  }
  assert.match(privateLinkNote, /Nothing is sent to Starter Pack's servers/, "the private-link note stays");
  assert.doesNotMatch(Object.values(finishOffer).join(" "), /accounts|free/i);
  const prompt: string = await readFile("src/step-prompt.ts", "utf8");
  assert.match(prompt, /Never reassure them about something they did not ask about/);
});
