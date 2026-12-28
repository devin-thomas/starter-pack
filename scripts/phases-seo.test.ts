import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { phasesSeo } from "../src/phases-seo";
import origins from "../src/site-origin.json";

const phases = [
  {
    n: "1",
    heading: "Phase 1: Make something new",
    anchor: "Phase 1: build your first app with an AI agent",
  },
  {
    n: "2",
    heading: "Phase 2: Harness your power",
    anchor: "Phase 2: plan, build and deploy your own app",
  },
  {
    n: "3",
    heading: "Phase 3: Make It Agent Native",
    anchor: "Phase 3: make your software usable by AI agents",
  },
] as const;

function jsonLdBlocks(html: string): Record<string, unknown>[] {
  const head = html.slice(0, html.indexOf("</head>"));
  return [...head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(
    (match) => JSON.parse(match[1] ?? "null") as Record<string, unknown>,
  );
}

function countOccurrences(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

test("phase search snippets, guide links, and existing title overrides", async () => {
  const titles: string[] = [];
  const descriptions: string[] = [];

  for (const phase of phases) {
    const seo = phasesSeo[`/phases/${phase.n}`];
    assert.ok(seo, `/phases/${phase.n}`);
    titles.push(seo.title);
    descriptions.push(seo.description);
    assert.ok(seo.description.length >= 120 && seo.description.length <= 155, phase.n);
    assert.equal(seo.title.split(" | Uppercut Labs").length - 1, 1, seo.title);

    const html = await readFile(`dist/phases/${phase.n}.html`, "utf8");
    const head = html.slice(0, html.indexOf("</head>"));
    const titleMatches = [...head.matchAll(/<title>([^<]*)<\/title>/g)];
    assert.equal(titleMatches.length, 1, phase.n);
    assert.equal(titleMatches[0]?.[1], seo.title);
    assert.ok(head.includes(`property="og:title" content="${seo.title}"`));
    assert.equal(
      head.match(/<meta name="description" content="([^"]*)"/)?.[1],
      seo.description,
    );
    assert.ok(head.includes(`property="og:description" content="${seo.description}"`));
    assert.equal(html.match(/<h1[^>]*>([^<]*)<\/h1>/)?.[1], phase.heading);
    assert.equal(
      head.match(/<link rel="canonical" href="([^"]+)"/)?.[1],
      `${origins.canonicalOrigin}/phases/${phase.n}`,
    );
    assert.ok(!/<meta[^>]+name="robots"[^>]+noindex/i.test(html));
    const article = jsonLdBlocks(html).find((block) => block["@type"] === "TechArticle");
    assert.ok(article);
    assert.equal(article.name, seo.title);
    assert.equal(article.headline, seo.title);
    assert.equal(article.description, seo.description);
  }

  assert.equal(new Set(titles).size, 3);
  assert.equal(new Set(descriptions).size, 3);

  const guideHtml = await readFile("dist/guide.html", "utf8");
  const availableAt = guideHtml.indexOf('id="what-is-available-now"');
  const faqAt = guideHtml.indexOf('id="frequently-asked-questions"');
  assert.ok(availableAt >= 0 && faqAt > availableAt);
  const availableSection = guideHtml.slice(availableAt, faqAt);
  for (const phase of phases) {
    const anchor = `<a href="/phases/${phase.n}">${phase.anchor}</a>`;
    assert.equal(countOccurrences(guideHtml, anchor), 1, anchor);
    assert.equal(countOccurrences(availableSection, anchor), 1, anchor);
    const cards = [
      ...guideHtml.matchAll(
        new RegExp(`<a\\b[^>]*class="[^"]*\\bphase-card\\b[^"]*"[^>]*href="/phases/${phase.n}"[^>]*>|<a\\b[^>]*href="/phases/${phase.n}"[^>]*class="[^"]*\\bphase-card\\b[^"]*"[^>]*>`, "g"),
      ),
    ];
    assert.equal(cards.length, 1, `phase-card /phases/${phase.n}`);
  }
  const faq = jsonLdBlocks(guideHtml).find((block) => block["@type"] === "FAQPage");
  assert.ok(faq);
  assert.ok(Array.isArray(faq.mainEntity));
  assert.equal(faq.mainEntity.length, 4);

  const markdownLink = (phase: (typeof phases)[number]) =>
    `[${phase.anchor}](/phases/${phase.n})`;
  const guideMarkdown = await readFile("dist/guide.md", "utf8");
  const guideJson = JSON.parse(await readFile("dist/guide.json", "utf8")) as {
    markdown: string;
  };
  for (const phase of phases) {
    const link = markdownLink(phase);
    assert.equal(countOccurrences(guideMarkdown, link), 1, link);
    assert.equal(countOccurrences(guideJson.markdown, link), 1, link);
  }

  const claude = await readFile("dist/skills/claude-api-usage.html", "utf8");
  assert.equal(
    claude.match(/<title>([^<]+)<\/title>/)?.[1],
    "Claude API usage: cut costs with caching, Batch and model choice",
  );
  const godot = await readFile("dist/style/Godot.html", "utf8");
  assert.equal(
    godot.match(/<title>([^<]+)<\/title>/)?.[1],
    "Godot 4 &amp; GDScript Style Guide: Scenes, Signals &amp; Nodes | Uppercut Labs",
  );
  const planning = await readFile("dist/phases/2/planning.html", "utf8");
  assert.equal(
    planning.match(/<title>([^<]+)<\/title>/)?.[1],
    "Plan your Phase 2 project | Uppercut Labs",
  );
});
