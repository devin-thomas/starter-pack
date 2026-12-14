import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  claudeApiUsagePageDescription,
  claudeApiUsagePageTitle,
} from "../src/claude-api-usage-seo";
import origins from "../src/site-origin.json";

const lessonHeadings = [
  "Check and reduce your Claude API usage",
  "Prompt caching",
  "Batch API",
  "Model choice",
  "Effort",
  "Context management",
];

const faqAnswers = [
  "The guide does not ask you to write code yourself. You do not need to learn every tool before making something, and you do not need to copy every command from this guide or maintain the plan by hand. Your part is to choose what you want, review consequential changes, sign in to your accounts, and try the app\u2019s main action.",
  "The starting prompt lists Claude, Grok Bot, Antigravity and ChatGPT as supported chat agents. On a computer, the guide describes building with Codex. You can keep another supported agent if that already works for you.",
  "No. Phase 1 says a phone is enough to begin. In Phase 2 you set up your computer, shape a real idea, build it, and put it online.",
  "Attach your saved progress file, or paste your saved progress text, into your agent when you return. Tell it what you have done and ask for clarification whenever you need it.",
];

const faqQuestions = [
  "Do I need to know how to code?",
  "Which AI agent should I use?",
  "Do I need a computer to start?",
  "How do I pick up where I left off?",
];

function jsonLdBlocks(html: string): Record<string, unknown>[] {
  const head = html.slice(0, html.indexOf("</head>"));
  return [...head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(
    (match) => JSON.parse(match[1] ?? "null") as Record<string, unknown>,
  );
}

function visibleText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function anchorTexts(html: string): string[] {
  return [...html.matchAll(/<a href="\/skills\/claude-api-usage"[^>]*>([^<]*)<\/a>/g)].map((match) =>
    (match[1] ?? "").replace(/\s+/g, " ").trim(),
  );
}

test("claude-api-usage search snippet, lesson, and hub links", async () => {
  assert.equal(claudeApiUsagePageTitle.length, 64);
  assert.equal(claudeApiUsagePageDescription.length, 144);
  const html = await readFile("dist/skills/claude-api-usage.html", "utf8");
  const head = html.slice(0, html.indexOf("</head>"));
  assert.equal(
    head.match(/<title>([^<]+)<\/title>/)?.[1],
    claudeApiUsagePageTitle,
  );
  assert.ok(head.includes(`property="og:title" content="${claudeApiUsagePageTitle}"`));
  assert.equal(
    head.match(/<meta name="description" content="([^"]*)"/)?.[1],
    claudeApiUsagePageDescription,
  );
  assert.ok(
    head.includes(`property="og:description" content="${claudeApiUsagePageDescription}"`),
  );
  assert.equal(
    html.match(/<h1[^>]*>([^<]*)<\/h1>/)?.[1],
    claudeApiUsagePageTitle,
  );
  assert.ok(html.includes("Get Claude API Usage"), "the skill name stays on the install block");
  assert.equal(
    head.match(/<link rel="canonical" href="([^"]+)"/)?.[1],
    `${origins.canonicalOrigin}/skills/claude-api-usage`,
  );
  assert.ok(!/<meta[^>]+name="robots"[^>]+noindex/i.test(html));
  const article = jsonLdBlocks(html).find((block) => block["@type"] === "TechArticle");
  assert.ok(article);
  assert.equal(article.name, claudeApiUsagePageTitle);
  assert.equal(article.headline, claudeApiUsagePageTitle);
  assert.equal(article.description, claudeApiUsagePageDescription);
  for (const heading of lessonHeadings) {
    const count = [...html.matchAll(new RegExp(`>(?:<[^>]*>)*${heading}<`, "g"))].length;
    assert.equal(count, 1, heading);
  }
  const markdown = await readFile("dist/skills/claude-api-usage.md", "utf8");
  for (const heading of lessonHeadings) assert.ok(markdown.includes(`## ${heading}`), heading);
  const other = await readFile("dist/skills/prerender-for-agents.html", "utf8");
  assert.equal(
    other.match(/<title>([^<]+)<\/title>/)?.[1],
    "Prerender for Agents skill | Uppercut Labs",
  );
  const skills = anchorTexts(await readFile("dist/skills.html", "utf8"));
  const resources = anchorTexts(await readFile("dist/resources.html", "utf8"));
  assert.ok(
    skills.includes(
      "how to check and reduce Claude API usage with prompt caching, the Batch API and model choice",
    ),
    skills.join(" | "),
  );
  assert.ok(resources.includes("how to check and reduce Claude API usage"), resources.join(" | "));
  assert.ok(!resources.some((text) => /nofollow/i.test(text)));
  const resourcesHtml = await readFile("dist/resources.html", "utf8");
  assert.ok(!resourcesHtml.includes('rel="nofollow"'));
  for (const file of [
    "public/skills/claude-api-usage/current/SKILL.md",
    "skills/claude-api-usage/SKILL.md",
  ]) {
    const current = createHash("sha256").update(await readFile(file)).digest("hex");
    const committed = createHash("sha256")
      .update(execFileSync("git", ["show", `HEAD:${file}`]))
      .digest("hex");
    assert.equal(current, committed, file);
  }
});

test("guide FAQ is visible and matches FAQPage JSON-LD", async () => {
  const html = await readFile("dist/guide.html", "utf8");
  assert.match(html, /<h2[^>]*>Frequently asked questions<\/h2>/);
  const questions = [...html.matchAll(/<h3[^>]*>([^<]*)<\/h3>/g)].map((match) => match[1]);
  assert.deepEqual(questions, faqQuestions);
  const blocks = jsonLdBlocks(html);
  assert.equal(blocks.filter((block) => block["@type"] === "WebPage").length, 1);
  const faq = blocks.filter((block) => block["@type"] === "FAQPage");
  assert.equal(faq.length, 1);
  const mainEntity = faq[0]?.mainEntity;
  assert.ok(Array.isArray(mainEntity));
  assert.equal(mainEntity.length, 4);
  const visible = visibleText(html);
  mainEntity.forEach((entry, index) => {
    assert.equal(entry["@type"], "Question");
    const question = entry as {
      name: string;
      acceptedAnswer: { "@type": string; text: string };
    };
    assert.equal(question.name, faqQuestions[index]);
    assert.equal(question.acceptedAnswer["@type"], "Answer");
    assert.equal(question.acceptedAnswer.text, faqAnswers[index]);
    assert.ok(visible.includes(question.name), question.name);
    assert.ok(visible.includes(question.acceptedAnswer.text), question.acceptedAnswer.text);
  });
  const faqHtml = html.slice(html.indexOf("Frequently asked questions"));
  const answers = [...faqHtml.matchAll(/<h3\b[^>]*>[\s\S]*?<\/h3>\s*<p>([\s\S]*?)<\/p>/g)];
  assert.equal(answers.length, 4);
  for (const answer of answers) assert.equal((answer[1] ?? "").includes("<a"), false);
  assert.equal(
    html.match(/<link rel="canonical" href="([^"]+)"/)?.[1],
    `${origins.canonicalOrigin}/guide`,
  );
  assert.ok(!/<meta[^>]+name="robots"[^>]+noindex/i.test(html));
  const guideMarkdown = await readFile("dist/guide.md", "utf8");
  assert.ok(guideMarkdown.includes("## Frequently asked questions"));
  for (const question of faqQuestions) assert.ok(guideMarkdown.includes(`### ${question}`));
});
