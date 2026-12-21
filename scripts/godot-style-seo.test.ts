import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  godotStylePageDescription,
  godotStylePageTitle,
} from "../src/godot-style-seo";
import origins from "../src/site-origin.json";

const escapedTitle = godotStylePageTitle.replace(/&/g, "&amp;");

function jsonLdBlocks(html: string): Record<string, unknown>[] {
  const head = html.slice(0, html.indexOf("</head>"));
  return [...head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(
    (match) => JSON.parse(match[1] ?? "null") as Record<string, unknown>,
  );
}

test("godot style search snippet, H1, canonical, and hub link", async () => {
  assert.equal(godotStylePageTitle.length, 71);
  assert.equal(godotStylePageDescription.length, 153);
  const html = await readFile("dist/style/Godot.html", "utf8");
  const head = html.slice(0, html.indexOf("</head>"));
  assert.equal(head.match(/<title>([^<]+)<\/title>/)?.[1], escapedTitle);
  assert.ok(head.includes(`property="og:title" content="${escapedTitle}"`));
  assert.equal(
    head.match(/<meta name="description" content="([^"]*)"/)?.[1],
    godotStylePageDescription,
  );
  assert.ok(
    head.includes(`property="og:description" content="${godotStylePageDescription}"`),
  );
  assert.equal(html.match(/<h1[^>]*>([^<]*)<\/h1>/)?.[1], "Godot style guide");
  assert.equal(
    head.match(/<link rel="canonical" href="([^"]+)"/)?.[1],
    `${origins.canonicalOrigin}/style/Godot`,
  );
  assert.ok(!/<meta[^>]+name="robots"[^>]+noindex/i.test(html));
  const article = jsonLdBlocks(html).find((block) => block["@type"] === "TechArticle");
  assert.ok(article);
  assert.equal(article.name, godotStylePageTitle);
  assert.equal(article.headline, godotStylePageTitle);
  assert.equal(article.description, godotStylePageDescription);
  const typescript = await readFile("dist/style/TypeScript.html", "utf8");
  assert.equal(
    typescript.match(/<title>([^<]+)<\/title>/)?.[1],
    "TypeScript Style Guide | Uppercut Labs",
  );
  const hub = await readFile("dist/style.html", "utf8");
  const card = hub.match(/<a\b[^>]*href="\/style\/Godot"[^>]*>([\s\S]*?)<\/a>/);
  assert.ok(card, 'dist/style.html links href="/style/Godot"');
  assert.equal(
    (card[1] ?? "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim(),
    "Godot",
  );
});
