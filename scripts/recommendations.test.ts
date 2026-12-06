import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { App } from "../src/App";
import { loadContent } from "./content";

type Recommendation = {
  id: string;
  name: string;
  category: string;
  requirement: string;
  status: string;
  recommended_by: string;
  checked_at: string;
  reason: string;
  url: string;
  phase: string;
  kind?: string;
  ide?: {
    id: string;
    setup: string;
    agent_installs_and_configures: boolean;
  };
};

test("recommendations data validates against schema and marks Claude and Grok Bot as recommended primary agents", async () => {
  const [rawRecommendations, rawSchema] = await Promise.all([
    readFile("content/recommendations.json", "utf8"),
    readFile("public/schemas/recommendation.schema.json", "utf8"),
  ]);
  const recommendations: Recommendation[] = JSON.parse(rawRecommendations);
  const schema = JSON.parse(rawSchema);

  const ajv = new Ajv2020({ allErrors: true });
  addFormats(ajv);
  const validate = ajv.compile(schema);

  for (const entry of recommendations) {
    assert.equal(validate(entry), true, `${entry.id}: ${ajv.errorsText(validate.errors)}`);
  }

  const harnesses = recommendations.filter((item) => item.category === "harness");
  assert.deepEqual(
    harnesses.map((item) => item.id),
    ["claude", "grok-bot", "antigravity", "chatgpt"],
  );
  // All four are recommended, in Devin's order; each names its paid plan and price.
  assert.deepEqual(
    harnesses.filter((item) => item.status === "recommended").map((item) => item.id),
    ["claude", "grok-bot", "antigravity", "chatgpt"],
  );
  for (const [id, plan] of [
    ["claude", /Claude Pro is \$20 a month/],
    ["grok-bot", /X Premium is \$30 a month/],
    ["antigravity", /Google AI Pro is \$19\.99 a month/],
    ["chatgpt", /ChatGPT Plus is \$20 a month/],
  ] as const) {
    const item = harnesses.find((entry) => entry.id === id);
    assert.ok(item);
    assert.match(item.reason, plan, `${id} names its plan and price`);
    assert.doesNotMatch(item.reason, /check what your plan|depend on your plan|remain options?|possible alternative/i, `${id} reason hedges`);
  }

  for (const item of harnesses) {
    assert.ok(item.checked_at >= "2026-12-05", `${item.id} checked_at=${item.checked_at}`);
    assert.doesNotMatch(item.reason, /\b(I|I'm|I've|my|me)\b/i, `${item.id} reason contains first-person pronoun`);
  }

  const grokBot = harnesses.find((item) => item.id === "grok-bot");
  assert.ok(grokBot);
  assert.match(grokBot.reason, /Grok Build \(Cursor until November 30, 2026\)/);
  const antigravity = harnesses.find((item) => item.id === "antigravity");
  assert.ok(antigravity);
  assert.match(antigravity.reason, /antigravity\.google\.com/);
  assert.match(antigravity.reason, /Remote Control reaches Antigravity on your own computer/);

  const phoneApp = recommendations.find((item) => item.id === "primary-ai-phone-app");
  assert.ok(phoneApp);
  assert.ok(phoneApp.checked_at >= "2026-12-04");
  assert.match(phoneApp.reason, /Grok Bot/);
  assert.match(phoneApp.reason, /Gemini in Task mode/);
});

test("Phase 1 reading text does not present Codex as the recommended pick and includes Grok Bot", async () => {
  const phase1 = await readFile("content/phases/1.md", "utf8");
  assert.doesNotMatch(phase1, /I use Codex|personal preference|Codex.*recommended/i);
  assert.match(phase1, /\*\*Claude\*\*, \*\*Grok Bot\*\* with Grok Build, \*\*Antigravity\*\*, then \*\*ChatGPT\*\*/);
  assert.match(phase1, /Supported, in order:[\s\S]*Grok Bot[\s\S]*Antigravity[\s\S]*Gemini Task mode/);
  assert.doesNotMatch(phase1, /remain options|when available for your account|according to its documentation/);
});

test("/recommendations ranks the four agents in order and avoids duplicate optional hosting cards", async () => {
  const data = await loadContent();
  const html = renderToString(createElement(App, { path: "/recommendations", data }));

  assert.doesNotMatch(html, /I use Codex/);
  assert.match(html, /<strong>Grok Bot<\/strong>/);
  assert.match(html, /<strong>Antigravity<\/strong>/);

  const chooseSection = html.match(/<section id="choose-your-agent"[\s\S]*?<\/section>/)?.[0];
  assert.ok(chooseSection, "#choose-your-agent section renders");

  const expectedOrder = [
    { label: "Claude", badge: "1st choice" },
    { label: "Grok Bot and Grok Build", badge: "2nd choice" },
    { label: "Google Antigravity", badge: "3rd choice" },
    { label: "ChatGPT / Codex", badge: "4th choice" },
  ];
  let previousIndex = -1;
  for (const { label, badge } of expectedOrder) {
    const marker = `<span>${label}</span>`;
    const index = chooseSection.indexOf(marker);
    assert.ok(index > previousIndex, `${label} appears in expected order`);
    const articleStart = chooseSection.lastIndexOf("<article", index);
    assert.ok(articleStart !== -1);
    const cardHeader = chooseSection.slice(articleStart, index);
    assert.ok(cardHeader.includes(`>${badge}<`), `${label} badge is ${badge}`);
    assert.ok(!cardHeader.includes("Devin&#x27;s Pick") && !cardHeader.includes("Devin's Pick") && !cardHeader.includes("Devin’s Pick"), `${label} does not show Devin's Pick`);
    previousIndex = index;
  }

  for (const url of [
    "https://claude.com/pricing",
    "https://grok.com/pricing",
    "https://antigravity.google/docs/plans/",
    "https://learn.chatgpt.com/docs/pricing",
  ]) {
    assert.equal(html.split(`href="${url}"`).length - 1, 1, `${url} renders exactly once`);
  }

  const optionalHostingSection = html.match(/<h2>Optional hosting: Vercel<\/h2>[\s\S]*?<\/section>/)?.[0];
  assert.ok(optionalHostingSection);
  assert.match(optionalHostingSection, /<span>Vercel<\/span>/);
  for (const excluded of ["Google Antigravity", "ChatGPT / Codex", "Grok Bot and Grok Build"]) {
    assert.equal(optionalHostingSection.includes(`<span>${excluded}</span>`), false, `${excluded} not in Optional hosting`);
  }
});
