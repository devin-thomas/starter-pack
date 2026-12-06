import assert from "node:assert/strict";
import test from "node:test";
import { loadContent } from "./content";
import { phase1Steps, type Step } from "../src/flow";
import type { ClaudeContentBlock, ClaudeMessageParam } from "../src/lib/claude";
import { phase1GuideSections } from "../src/phase-1-guide-sections";
import {
  buildStepPrompt,
  chatTools,
  guideSectionText,
  guideSectionsForSteps,
  stripToolBlocks,
  beginnerRules,
} from "../src/step-prompt";

// Sentences copied from content/phases/1.md, not from the extractor.
const sectionMarks: Readonly<Record<string, string>> = {
  "prepare-your-apps-and-accounts":
    "Complete this checklist before your first build.",
  "make-one-app-that-does-something": "What do you want to build?",
  "try-the-main-action": "Try the main action yourself.",
  "extra-credit-put-your-app-online":
    "Do you feel confident enough in this idea to share a live version?",
};
const nextSectionMarks: Readonly<Record<string, string>> = {
  "prepare-your-apps-and-accounts":
    "Do you want a Vercel account as another deployment option?",
  "make-one-app-that-does-something": "Try the main action yourself.",
  "try-the-main-action": "Each choice is independent.",
  "extra-credit-put-your-app-online":
    "Yes. For a small HTML/CSS/JavaScript site, follow",
};
const secretsRule: string =
  "Never ask for passwords, verification codes, or recovery details.";

function textOf(
  table: Readonly<Record<string, string>>,
  anchor: string,
): string {
  const text: string | undefined = table[anchor];
  if (text === undefined) throw new Error(`Missing guide text for #${anchor}`);
  return text;
}

function promptText(
  step: Step,
  guideSection: string,
  progress: string,
): string {
  return buildStepPrompt({ step, guideSection, progress })
    .system.map((block): string => block.text)
    .join("\n");
}

test("for each step the prompt contains its title, what, why and guide section text", async () => {
  const data = await loadContent();
  const phase = data.phases.find((entry) => entry.order === 1);
  assert.ok(phase);
  const live = guideSectionsForSteps(phase.html, phase1Steps);
  assert.deepEqual(
    live,
    phase1GuideSections,
    "src/phase-1-guide-sections.ts drifted from the rendered Phase 1 guide",
  );
  assert.throws(
    () => guideSectionText("<p>No heading here.</p>", "missing-phase-1-anchor"),
    /No guide heading #missing-phase-1-anchor/,
  );
  for (const step of phase1Steps) {
    const section: string = textOf(live, step.guideAnchor);
    assert.ok(section.length > 80, step.key);
    assert.equal(/<[a-z][^>]*>/i.test(section), false, step.key);
    assert.ok(
      section.includes(textOf(sectionMarks, step.guideAnchor)),
      step.key,
    );
    assert.equal(
      section.includes(textOf(nextSectionMarks, step.guideAnchor)),
      false,
      step.key,
    );
    const text: string = promptText(step, section, "Saved so far.");
    assert.ok(text.includes(step.title), step.key);
    assert.ok(text.includes(step.what), step.key);
    assert.ok(text.includes(step.why), step.key);
    assert.ok(text.includes(section), step.key);
    assert.ok(text.includes(`/phases/1#${step.guideAnchor}`), step.key);
    assert.ok(text.includes(`(${step.key})`), step.key);
    for (const check of step.checks) {
      assert.ok(text.includes(check.id), step.key);
      assert.ok(text.includes(check.label), step.key);
    }
    if (step.checks.length === 0)
      assert.ok(text.includes("This step has no checks."), step.key);
    if (step.optional === true)
      assert.ok(text.includes("This step is optional."), step.key);
    else assert.equal(text.includes("This step is optional."), false, step.key);
  }
});

test("cache_control ephemeral is set on the system block and the tool definitions", () => {
  const step: Step | undefined = phase1Steps.find(
    (entry) => entry.key === "github",
  );
  assert.ok(step);
  const prompt = buildStepPrompt({
    step,
    guideSection: "GUIDE-SECTION-TOKEN",
    progress: "   PROGRESS-TOKEN-91   ",
  });
  assert.equal(prompt.system.length, 2);
  const cached = prompt.system[0];
  const progress = prompt.system[1];
  assert.ok(cached);
  assert.ok(progress);
  assert.deepEqual(cached.cache_control, { type: "ephemeral" });
  assert.equal(progress.cache_control, undefined);
  assert.equal(
    prompt.system.filter((block) => block.cache_control !== undefined).length,
    1,
  );
  assert.ok(cached.text.includes("GUIDE-SECTION-TOKEN"));
  assert.ok(cached.text.includes(step.title));
  assert.equal(cached.text.includes("PROGRESS-TOKEN-91"), false);
  assert.equal(progress.text, "Progress summary: PROGRESS-TOKEN-91");
  assert.deepEqual(
    prompt.tools.map((tool) => tool.name),
    chatTools.map((tool) => tool.name),
  );
  assert.ok(prompt.tools.length > 0);
  for (const tool of prompt.tools)
    assert.deepEqual(tool.cache_control, { type: "ephemeral" });
  const update = prompt.tools.find((tool) => tool.name === "update_progress");
  assert.ok(update);
  assert.equal(update.description?.includes("undo"), true);
  assert.deepEqual(update.input_schema["required"], ["check", "done"]);
  const empty = buildStepPrompt({
    step,
    guideSection: "Guide.",
    progress: "  ",
  });
  assert.equal(empty.system[1]?.text, "Progress summary: none yet.");
});

test("the prompt carries the no-passwords-or-codes rule", () => {
  const step: Step | undefined = phase1Steps.find(
    (entry) => entry.key === "neon",
  );
  assert.ok(step);
  const prompt = buildStepPrompt({
    step,
    guideSection: "Neon account setup is enough today.",
    progress: "No Neon account yet.",
  });
  const cached = prompt.system.find(
    (block) => block.cache_control?.type === "ephemeral",
  );
  assert.ok(cached);
  assert.ok(cached.text.includes(secretsRule));
  assert.ok(cached.text.includes("You are Starter Bot, the Starter Pack's AI guide, powered by Claude."));
  assert.ok(cached.text.includes("Provider facts (from each provider's own pages, read 2026-12-05)"));
  for (const source of [
    "https://claude.com/pricing",
    "https://grok.com/pricing",
    "https://antigravity.google/docs/remote-control/",
    "https://learn.chatgpt.com/docs/pricing",
  ])
    assert.ok(cached.text.includes(source), `prompt cites ${source}`);
  assert.doesNotMatch(cached.text, /\bCursor\b(?! until November 30, 2026)/, "the prompt calls it Grok Build");
  assert.ok(cached.text.includes("Lead with the point."));
  // Beginners: context first, plain words, technical words explained, and a
  // fresh start when they say they do not understand (after wait-what).
  assert.ok(cached.text.includes(beginnerRules));
  assert.match(cached.text, /Talk to a beginner/);
  assert.match(cached.text, /Source code: the files your app is made of/);
  assert.match(cached.text, /Wait, what\?/);
  assert.ok(cached.text.includes("End with at most one question."));
  assert.equal(cached.text.includes("No Neon account yet."), false);
});

test("the auxiliary-call helper removes tool_use and tool_result blocks", () => {
  const conversation: readonly ClaudeMessageParam[] = [
    { role: "user", content: "Where do I install GitHub Mobile?" },
    {
      role: "assistant",
      content: [
        { type: "text", text: "Install it from the App Store." },
        {
          type: "thinking",
          thinking: "The check id is github-mobile-ready.",
        },
        {
          type: "tool_use",
          id: "toolu_1",
          name: "update_progress",
          input: { check: "github-mobile-ready", done: true },
        },
      ],
    },
    {
      role: "user",
      content: [
        {
          type: "tool_result",
          tool_use_id: "toolu_1",
          content: "Marked GitHub Mobile done.",
        },
      ],
    },
    {
      role: "assistant",
      content: [{ type: "text", text: "GitHub Mobile is marked done." }],
    },
  ];
  const stripped: ClaudeMessageParam[] = stripToolBlocks(conversation);
  const serialized: string = JSON.stringify(stripped);
  assert.equal(serialized.includes("tool_use"), false);
  assert.equal(serialized.includes("tool_result"), false);
  assert.equal(serialized.includes("Marked GitHub Mobile done."), false);
  assert.deepEqual(stripped, [
    { role: "user", content: "Where do I install GitHub Mobile?" },
    {
      role: "assistant",
      content: [
        { type: "text", text: "Install it from the App Store." },
        { type: "thinking", thinking: "The check id is github-mobile-ready." },
        { type: "text", text: "GitHub Mobile is marked done." },
      ],
    },
  ]);
  const plain: readonly ClaudeMessageParam[] = [
    { role: "user", content: "The words tool_use and tool_result stay." },
    { role: "assistant", content: "They are not blocks." },
  ];
  assert.deepEqual(stripToolBlocks(plain), plain);
  const kept: ClaudeContentBlock[] | string = stripped[1]?.content ?? "";
  assert.equal(Array.isArray(kept), true);
});
