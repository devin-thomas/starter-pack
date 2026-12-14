import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { App } from "../src/App";
import {
  buildProgressDocument,
  phase1Steps,
  progressFileText,
  stepPath,
} from "../src/flow";
import type { FlowState, Step } from "../src/flow";
import { StepFinishPage, StepPage } from "../src/StepPage";
import { readingRoute } from "../src/worker";
import { loadContent } from "./content";

test("step route renders the step from data and unknown step keys get the not-found page", async () => {
  const data = await loadContent();
  const aiApp = phase1Steps[0];
  assert.ok(aiApp, "phase1Steps[0] should exist");
  const route = stepPath(aiApp.key);
  assert.equal(readingRoute(route), route);
  assert.equal(readingRoute("/start/unknown"), undefined);

  const stepHtml = renderToString(createElement(App, { path: route, data }));
  assert.match(stepHtml, /Your AI subscriptions/);
  assert.ok(stepHtml.includes(aiApp.what));
  assert.ok(stepHtml.includes(aiApp.why));
  assert.match(stepHtml, /<legend class="sr-only">Your AI subscriptions<\/legend>/);
  assert.match(stepHtml, /Continue/);
  assert.match(stepHtml, /Back/);

  const notFoundHtml = renderToString(
    createElement(App, { path: "/start/unknown", data }),
  );
  assert.match(notFoundHtml, /Page not found/);

  const homeHtml = renderToString(createElement(App, { path: "/", data }));
  assert.match(homeHtml, /href="\/start\/ai-app"[^>]*>Get Started/);
  assert.match(homeHtml, /href="#already-started"[^>]*>[\s\S]*Already started\?/);
  assert.doesNotMatch(homeHtml, /Copy prompt/);
  assert.doesNotMatch(homeHtml, /id="starting-prompt"/);
  assert.doesNotMatch(homeHtml, /id="step-start"/);
});

test("StepPage renders progress element with accessible name, max, value, and step position label", () => {
  const base = phase1Steps[0]!;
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
  ).map((key) => ({
    ...base,
    key,
    title: `Title ${key}`,
    checks: [
      {
        id: `${key}-check`,
        label: `Check ${key}`,
        requirement: "primary-ai-phone-app",
      },
    ],
  }));

  const html = renderToString(
    createElement(StepPage, {
      step: sevenSteps[2]!,
      steps: sevenSteps,
      backHref: "/start/github",
      checked: ["ai-app-check", "github-check", "cloudflare-check"],
      choices: {},
      direction: 1,
      focusHeading: false,
      onToggle: () => {},
      onContinue: () => {},
      onBack: () => {},
    }),
  );

  assert.match(html, /Step 3 of 7/);
  assert.match(html, /<progress[^>]*aria-label="Phase 1 progress"/);
  assert.match(html, /<progress[^>]*max="7"/);
  assert.match(html, /<progress[^>]*value="3"/);
});

test("an agent change names the check and offers Undo", () => {
  const github = phase1Steps.find((step) => step.key === "github");
  if (github === undefined) throw new Error("missing github step");
  const html = renderToString(
    createElement(StepPage, {
      step: github,
      backHref: "/",
      checked: ["github-mobile-ready"],
      choices: {},
      direction: 1,
      focusHeading: false,
      history: [
        {
          id: "change-1",
          check: "github-mobile-ready",
          done: true,
          by: "agent",
        },
      ],
      onToggle: () => {},
      onUndo: () => {},
      onContinue: () => {},
      onBack: () => {},
    }),
  );
  assert.match(html, /GitHub Mobile is installed and opens my profile marked done/);
  assert.match(html, />Undo</);

  const learnerHtml = renderToString(
    createElement(StepPage, {
      step: github,
      backHref: "/",
      checked: ["github-account"],
      choices: {},
      direction: 1,
      focusHeading: false,
      history: [
        {
          id: "change-1",
          check: "github-account",
          done: true,
          by: "learner",
        },
      ],
      onToggle: () => {},
      onContinue: () => {},
      onBack: () => {},
    }),
  );
  assert.equal(learnerHtml.includes("step-agent-change"), false);
  assert.equal(learnerHtml.includes(">Undo<"), false);
});

test("StepFinishPage gate count excludes optional extra credit", () => {
  const base = phase1Steps[0]!;
  const catalog: Step[] = [
    {
      ...base,
      key: "ai-app",
      checks: [
        {
          id: "ai-app-ready",
          label: "AI app",
          requirement: "primary-ai-phone-app",
        },
      ],
    },
    {
      ...base,
      key: "github",
      checks: [
        {
          id: "github-account",
          label: "GitHub",
          requirement: "core-accounts",
        },
      ],
    },
    {
      ...base,
      key: "extra-credit",
      optional: true,
      checks: [
        {
          id: "extra-credit-live",
          label: "Extra credit",
          requirement: "phase-1-deployment-extra-credit",
        },
      ],
    },
  ];

  // With only extra credit checked, gate shows 0 of 2 and the finish handoff stays hidden
  const onlyExtraHtml = renderToString(
    createElement(StepFinishPage, {
      steps: catalog,
      checked: ["extra-credit-live"],
      backHref: "/start/extra-credit",
      direction: 1,
      focusHeading: false,
      onBack: () => {},
      agentPrompt: "Help me begin Phase 2.",
      updatedAt: "2026-12-05T03:00:00.000Z",
    }),
  );
  assert.match(onlyExtraHtml, /What is left in Phase 1/);
  assert.doesNotMatch(onlyExtraHtml, /You finished Phase 1/);
  assert.doesNotMatch(onlyExtraHtml, /Download progress file/);
  assert.doesNotMatch(onlyExtraHtml, /Help me begin Phase 2/);
  assert.doesNotMatch(onlyExtraHtml, /Put your app online/);
  assert.match(onlyExtraHtml, /href="\/start\/ai-app"/);
  assert.match(onlyExtraHtml, /href="\/start\/github"/);
  assert.equal(onlyExtraHtml.match(/primary-action/g)?.length, 1);
  assert.match(onlyExtraHtml, /0 of 2 required parts done/);
  assert.match(onlyExtraHtml, /<progress[^>]*aria-label="Phase 1 progress"/);
  assert.match(onlyExtraHtml, /<progress[^>]*max="2"/);
  assert.match(onlyExtraHtml, /<progress[^>]*value="0"/);

  // With both required checks checked (no extra credit), gate shows 2 of 2 and hands over the file
  const updatedAt = "2026-12-05T03:00:00.000Z";
  const prompt = "Help me begin Phase 2 of Computer Setup.";
  const choices: FlowState["choices"] = { aiApp: "claude" };
  const checked = ["ai-app-ready", "github-account"];
  const requiredDoneHtml = renderToString(
    createElement(StepFinishPage, {
      steps: catalog,
      checked,
      choices,
      agentPrompt: prompt,
      updatedAt,
      backHref: "/start/extra-credit",
      direction: 1,
      focusHeading: false,
      onBack: () => {},
    }),
  );
  assert.match(requiredDoneHtml, /<h1[^>]*>You finished Phase 1<\/h1>/);
  // Graduation: what they did, then one next step with one file.
  assert.match(requiredDoneHtml, /<ul class="grad-list" aria-label="What you did">/);
  assert.match(requiredDoneHtml, /Your AI app: <strong>Claude<\/strong>/);
  assert.match(requiredDoneHtml, /<h2[^>]*>Next: Phase 2, on your computer<\/h2>/);
  assert.match(requiredDoneHtml, /Help me start Phase 2/);
  // The agent for Phase 2: every agent when no subscription was picked, the AI app's first.
  assert.match(requiredDoneHtml, /<p id="([^"]+)-question" class="grad-agents-question">Which agent will you use on your computer\?<\/p><div class="grad-agent-tiles" role="radiogroup" aria-labelledby="\1-question">/);
  assert.equal(requiredDoneHtml.match(/name="phase-2-agent"/g)?.length, 5);
  assert.match(requiredDoneHtml, /name="phase-2-agent" checked="" value="claude-code"/);
  assert.match(requiredDoneHtml, /open Claude Code and give it the file/);
  assert.doesNotMatch(requiredDoneHtml, /What is left in Phase 1/);
  assert.doesNotMatch(requiredDoneHtml, /Agent prompt/);
  assert.doesNotMatch(requiredDoneHtml, /<pre class="finish-prompt"/);
  assert.doesNotMatch(requiredDoneHtml, /<form/);
  assert.match(requiredDoneHtml, /Download progress file/);
  assert.match(requiredDoneHtml, /Copy progress file/);
  assert.equal(requiredDoneHtml.match(/primary-action/g)?.length, 1);
  assert.match(requiredDoneHtml, /Start Phase 2/);
  assert.match(
    requiredDoneHtml,
    /class="[^"]*\bprimary-action" href="\/phase-2\/computer-agent"/,
  );
  // The prompt travels inside the file, not as a wall of text on the page.
  assert.equal(
    requiredDoneHtml.includes(`<pre class="finish-prompt">${prompt}`),
    false,
  );
  const fileText = progressFileText(
    { version: 2, at: "finish", checked, choices, history: [] },
    updatedAt,
    { steps: catalog, agentInstructions: prompt },
  );
  const downloaded = progressDownloadText(requiredDoneHtml);
  assert.equal(downloaded, fileText);
  assert.deepEqual(
    JSON.parse(downloaded),
    buildProgressDocument(
      { version: 2, at: "finish", checked, choices, history: [] },
      updatedAt,
      { steps: catalog, agentInstructions: prompt },
    ),
  );
  assert.match(JSON.parse(downloaded).for_agents, /Help me begin Phase 2 of Computer Setup\./);
});

function progressDownloadText(html: string): string {
  const match = html.match(
    /<a class="[^"]*\bfinish-download" href="(data:application\/json;charset=utf-8,[^"]+)" download="starter-progress.json">/,
  );
  assert.ok(match, "download link named starter-progress.json");
  const prefix = "data:application/json;charset=utf-8,";
  const href = match[1] ?? "";
  assert.ok(href.startsWith(prefix));
  // The browser decodes the attribute's HTML entities before the data URL.
  const attribute = href
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");
  return decodeURIComponent(attribute.slice(prefix.length));
}

test("ai-app step asks which subscriptions, one company logo each, then the follow-ups for the one in use", async () => {
  const data = await loadContent();
  const html = renderToString(createElement(App, { path: "/start/ai-app", data }));
  const fieldset = html.match(/<fieldset class="step-choices subscription-choices"[\s\S]*?<\/fieldset>/)?.[0];
  assert.ok(fieldset, "the subscriptions question renders");
  assert.match(fieldset, /<legend class="sr-only">Which AI subscriptions do you have\?<\/legend>/);
  const expected = [
    ["anthropic", "Anthropic", "anthropic"],
    ["xai", "xAI", "xai"],
    ["google", "Google", "google"],
    ["openai", "OpenAI", "chatgpt"],
    ["other", "Other", "muse-color"],
    ["none", "None yet", null],
  ] as const;
  let previous = -1;
  for (const [value, company, mark] of expected) {
    const at = fieldset.indexOf(`value="${value}"`);
    assert.ok(at > previous, `${value} appears in Devin's order`);
    const tile = fieldset.slice(at, fieldset.indexOf("</label>", at));
    assert.match(tile, /type="checkbox"|value=/);
    assert.ok(tile.includes(company), `${value} names ${company}`);
    if (mark) assert.ok(tile.includes(`/icons/brands/${mark}.svg`), `${value} shows one logo`);
    previous = at;
  }
  assert.match(fieldset, /opencode\.svg/, "Other shows the OpenCode mark");
  assert.match(fieldset, /circle-question-mark\.svg/, "None yet shows a question mark");
  assert.equal((fieldset.match(/type="checkbox"/g) ?? []).length, 6, "every subscription is a checkbox");
  const { SubscriptionStep } = await import("../src/SubscriptionStep");
  const otherHtml = renderToString(
    createElement(SubscriptionStep, { choices: { subscriptions: ["other"] } }),
  );
  assert.match(otherHtml, /You can use your own app/);
  assert.match(otherHtml, /ask your agent directly as you go/);
  assert.doesNotMatch(otherHtml, /subscription-setup-title/);
  assert.doesNotMatch(html, /\bCursor\b/, "the step says Grok Build, never Cursor");
  assert.doesNotMatch(html, /subscription-setup-title/, "no follow-ups before a pick");

  // A saved Google pick shows the Google follow-ups and its sources.
  const google = renderToString(
    createElement(SubscriptionStep, {
      choices: { subscriptions: ["google"], setup: { "google.start": "antigravity", "google.remote": "none" } },
    }),
  );
  assert.match(google, /With your Google subscription/);
  assert.match(google, /Are you ready to go into Antigravity, or do you want to start with Gemini\?/);
  assert.match(google, /Antigravity is a harness/);
  assert.match(google, /href="https:\/\/www\.youtube\.com\/shorts\/ODUa4NkN6Sc"/, "the follow-up links Devin's harness short");
  assert.doesNotMatch(google, /Antigravity on your computer and Gemini on your phone/);
  assert.match(google, /\/icons\/brands\/gemini\.svg/);
  assert.match(google, /Can you reach Antigravity on your computer with Remote Control\?/);
  assert.match(google, /Remote Agents/);
  assert.match(google, /href="https:\/\/antigravity\.google\/docs\/remote-control\/"/);
  const xai = renderToString(
    createElement(SubscriptionStep, { choices: { subscriptions: ["xai"], setup: { "xai.app": "grok-build" } } }),
  );
  assert.match(xai, /Grok Bot, for most of Starter Pack/);
  assert.match(xai, /Grok Build in the browser/);
  const openai = renderToString(
    createElement(SubscriptionStep, { choices: { subscriptions: ["openai"] } }),
  );
  assert.match(openai, /brand-icon-mask brand-icon-codex/, "Codex shows as the white monochrome mark");
  assert.doesNotMatch(openai, /codex-color/);
  const two = renderToString(
    createElement(SubscriptionStep, { choices: { subscriptions: ["anthropic", "openai"] } }),
  );
  assert.match(two, /Which one will you use for Starter Pack\?/);
  assert.doesNotMatch(two, /With your/, "follow-ups wait until the learner picks one");
});

test("GitHub step renders through the shared StepPage with two checks", async () => {
  const data = await loadContent();
  assert.equal(readingRoute("/start/github"), "/start/github");
  const html = renderToString(createElement(App, { path: "/start/github", data }));
  assert.match(html, /<h1[^>]*>GitHub<\/h1>/);
  assert.ok(html.includes(`Step 2 of ${phase1Steps.length}`));
  assert.match(html, /name="github-account"/);
  assert.match(html, /name="github-mobile-ready"/);
  assert.match(html, /class="text-link step-back"[^>]*href="\/start\/ai-app"/);
});

test("Cloudflare step renders through the shared StepPage", async () => {
  const data = await loadContent();
  assert.equal(readingRoute("/start/cloudflare"), "/start/cloudflare");
  const html = renderToString(createElement(App, { path: "/start/cloudflare", data }));
  assert.match(html, /<h1[^>]*>Cloudflare<\/h1>/);
  assert.ok(html.includes(`Step 3 of ${phase1Steps.length}`));
  assert.match(html, /name="cloudflare-account"/);
  assert.match(html, /class="text-link step-back"[^>]*href="\/start\/github"/);
});

test("Neon step renders through the shared StepPage", async () => {
  const data = await loadContent();
  assert.equal(readingRoute("/start/neon"), "/start/neon");
  const html = renderToString(createElement(App, { path: "/start/neon", data }));
  assert.match(html, /<h1[^>]*>Neon<\/h1>/);
  assert.ok(html.includes(`Step 4 of ${phase1Steps.length}`));
  assert.match(html, /an account is enough for now/i);
  assert.match(html, /name="neon-account"/);
  assert.match(html, /class="text-link step-back"[^>]*href="\/start\/cloudflare"/);
});

test("Instant builder step renders four builder choices including v0 and checkbox", async () => {
  const data = await loadContent();
  assert.equal(readingRoute("/start/builder"), "/start/builder");
  const html = renderToString(createElement(App, { path: "/start/builder", data }));
  assert.match(html, /<h1[^>]*>Your instant builder<\/h1>/);
  assert.ok(html.includes(`Step 5 of ${phase1Steps.length}`));
  for (const id of ["google-ai-studio", "lovable", "v0", "replit"]) {
    assert.ok(html.includes(`value="${id}"`), `builder radio ${id}`);
    assert.ok(html.includes(`brand-icon-${id}`), `builder mark ${id}`);
  }
  assert.equal(html.includes("base44"), false, "base44 is replaced by v0");
  assert.match(html, /name="builder-ready"/);
  assert.match(html, /class="text-link step-back"[^>]*href="\/start\/neon"/);
});

test("Make your first app asks what the app does and whether it works, in place of a checkbox", async () => {
  const data = await loadContent();
  assert.equal(readingRoute("/start/make"), "/start/make");
  const html = renderToString(createElement(App, { path: "/start/make", data }));
  assert.match(html, /<h1[^>]*>Make your first app<\/h1>/);
  assert.ok(html.includes(`Step 6 of ${phase1Steps.length}`));
  assert.equal(html.includes('class="guided-checks"'), false, "the questions replace the checkbox");
  assert.match(html, /<label[^>]*>What does your app do\?<\/label>/);
  assert.match(html, /<input[^>]*name="app-about"/);
  assert.match(html, /<legend>Does it work\?<\/legend>/);
  assert.match(html, /<input[^>]*type="radio"[^>]*name="app-works"[^>]*value="yes"/);
  assert.match(html, /Yes, it works/);
  assert.match(html, /Not yet/);
  assert.match(html, /href="\/phases\/1#make-one-app-that-does-something"/);
  assert.match(html, /class="text-link step-back"[^>]*href="\/start\/builder"/);
});

test("Put it online asks Yes, Not now or It is already live, without an eyebrow label", async () => {
  const data = await loadContent();
  assert.equal(readingRoute("/start/extra-credit"), "/start/extra-credit");
  const html = renderToString(
    createElement(App, { path: "/start/extra-credit", data }),
  );
  assert.match(html, /<h1[^>]*>Put it online \(optional\)<\/h1>/);
  assert.ok(html.includes(`Step 7 of ${phase1Steps.length}`));
  assert.match(html, /<legend>Do you want to put it online\?<\/legend>/);
  for (const [value, label] of [["yes", "Yes, show me how"], ["no", "Not now"], ["live", "It’s already live"]])
    assert.ok(html.includes(`name="app-online" value="${value}"/><span>${label}</span>`), label);
  assert.equal(html.includes('name="extra-credit-live"'), false);
  assert.match(html, /href="\/phases\/1#extra-credit-put-your-app-online"/);
  assert.match(html, /class="text-link step-back"[^>]*href="\/start\/make"/);
  assert.doesNotMatch(html, /class="eyebrow"/);
});

function missingGuideAnchors(
  steps: readonly Step[],
  phase1Html: string,
): string[] {
  const headingIds = new Set(
    Array.from(phase1Html.matchAll(/\bid="([^"]+)"/g), (match) => match[1]!),
  );
  return steps
    .map((step) => step.guideAnchor)
    .filter((anchor) => !headingIds.has(anchor));
}

test("classic guide is reachable from the header, every step guide anchor exists on Phase 1, and missing anchors fail the check", async () => {
  const data = await loadContent();
  for (const route of ["/", "/start/ai-app", "/start/finish"]) {
    const html = renderToString(createElement(App, { path: route, data }));
    assert.match(
      html,
      /<nav class="header-links"[\s\S]*<a class="header-guide" href="\/guide"[^>]*>Guide<\/a>/,
      `header on ${route} links /guide`,
    );
  }

  const guideHtml = renderToString(
    createElement(App, { path: "/guide", data }),
  );
  assert.match(guideHtml, /<h1[^>]*>Guide<\/h1>/);
  assert.match(guideHtml, /href="\/phases\/1"/);

  const phase1Html = renderToString(
    createElement(App, { path: "/phases/1", data }),
  );
  for (const step of phase1Steps) {
    const stepHtml = renderToString(
      createElement(App, { path: stepPath(step.key), data }),
    );
    assert.ok(
      stepHtml.includes(`href="/phases/1#${step.guideAnchor}"`),
      `step ${step.key} links /phases/1#${step.guideAnchor}`,
    );
  }
  assert.deepEqual(missingGuideAnchors(phase1Steps, phase1Html), []);

  assert.deepEqual(
    missingGuideAnchors(
      [
        ...phase1Steps,
        { ...phase1Steps[0]!, guideAnchor: "missing-phase-1-anchor" },
      ],
      phase1Html,
    ),
    ["missing-phase-1-anchor"],
  );

  const phase2Html = renderToString(
    createElement(App, { path: "/phases/2", data }),
  );
  assert.doesNotMatch(phase2Html, /Page not found/);
  assert.match(phase2Html, /Phase 2: Harness your power/);

  const phase3Html = renderToString(
    createElement(App, { path: "/phases/3", data }),
  );
  assert.doesNotMatch(phase3Html, /Page not found/);
  assert.match(phase3Html, /Phase 3: Make It Agent Native/);
});
