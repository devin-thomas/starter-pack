import siteOrigins from "../src/site-origin.json" with { type: "json" };
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import matter from "gray-matter";

// Verify the complete accepted companion guides across every published surface.
const specs = [
  {
    "id": "react-typescript",
    "route": "/style/React-TypeScript",
    "prefix": "RX",
    "rules": 34,
    "headings": 36,
        "accepted": "RX034",
    "version": "1.1.0",
    "status": "stable"
  },
  {
    "id": "python",
    "route": "/style/Python",
    "prefix": "PY",
    "rules": 35,
    "headings": 37,
        "accepted": "PY035",
    "version": "1.0.0",
    "status": "stable"
  },
  {
    "id": "swift-swiftui",
    "route": "/style/Swift-SwiftUI",
    "prefix": "SW",
    "rules": 35,
    "headings": 37,
        "accepted": "SW035",
    "version": "1.0.0",
    "status": "stable"
  },
  {
    "id": "javascript",
    "route": "/style/JavaScript",
    "prefix": "JS",
    "rules": 29,
    "headings": 31,
        "accepted": "JS029",
    "version": "1.1.0",
    "status": "stable"
  },
  {
    "id": "dart-flutter",
    "route": "/style/Dart-Flutter",
    "prefix": "DF",
    "rules": 35,
    "headings": 37,
        "accepted": "DF035",
    "version": "1.0.0",
    "status": "stable"
  },
  {
    "id": "rust",
    "route": "/style/Rust",
    "prefix": "RS",
    "rules": 36,
    "headings": 40,
        "accepted": "RS036",
    "version": "1.0.0",
    "status": "stable"
  },
  {
    "id": "c",
    "route": "/style/C",
    "prefix": "C",
    "rules": 39,
    "headings": 44,
    "accepted": "C039",
    "version": "1.0.0",
    "status": "stable"
  },
  {
    "id": "cpp",
    "route": "/style/Cpp",
    "prefix": "CPP",
    "rules": 52,
    "headings": 63,
    "accepted": "CPP052",
    "version": "1.0.0",
    "status": "stable"
  }
];
const liveAt = process.argv.indexOf("--live");
const live = liveAt >= 0 ? new URL(process.argv[liveAt + 1]) : null;
if (live && (live.origin !== siteOrigins.canonicalOrigin)) throw new Error("Live checks require the canonical HTTPS host");
async function read(route, contentType) {
  if (live) {
    const response = await fetch(new URL(route, live), { redirect: "manual", signal: AbortSignal.timeout(15_000), cache: "no-store" });
    assert.equal(response.status, 200, route + ": HTTP " + response.status);
    assert(contentType.test(response.headers.get("content-type") || ""), route + ": wrong MIME type");
    return response.text();
  }
  const file = route === "/style" ? "dist/style.html" : specs.some((spec) => spec.route === route) ? "dist" + route + ".html" : "dist" + route;
  return readFile(file, "utf8");
}
const catalog = JSON.parse(await read("/style/catalog.json", /application\/json/));
const agentCatalog = JSON.parse(await read("/agent/catalog.json", /application\/json/));
const llms = await read("/llms.txt", /text\/plain/);
const sitemap = await read("/sitemap.xml", /(?:application|text)\/xml/);
const hub = (await read("/style", /text\/html/)).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
const results = [];
for (const spec of specs) {
  const parsed = matter(await readFile("content/style/" + spec.id + ".md", "utf8"));
  const data = parsed.data, markdown = parsed.content.trimStart();
  const expectedStatus = spec.status;
  assert.equal(data.status, expectedStatus, spec.id + ": status");
  assert.equal(data.version, spec.version, spec.id + ": version");
  assert.equal(data.accepted_through, spec.accepted, spec.id + ": accepted_through");
  assert.equal(data.route, spec.route, spec.id + ": route");
  const ids = [...markdown.matchAll(new RegExp("^## (" + spec.prefix + "\\d{3}) — ", "gm"))].map((m) => m[1]);
  assert.equal(ids.length, spec.rules, spec.id + ": rule count");
  assert.equal(new Set(ids).size, spec.rules, spec.id + ": duplicate rule IDs");
  assert.equal([...markdown.matchAll(/^## /gm)].length, spec.headings, spec.id + ": heading count");
  if (spec.id === "react-typescript") {
    assert(markdown.includes("Accepted RX-Q01 A"), "React accepted decision marker");
    assert(!markdown.includes("Pending RX-Q01"), "React decision remains pending");
    assert.deepEqual(ids, Array.from({ length: 34 }, (_, index) => `RX${String(index + 1).padStart(3, "0")}`), "React accepted rule sequence");
    assert(markdown.includes("All 34 rules, RX001–RX034, are authoritative"), "React full-guide authority");
    const intro = await readFile("content/style/react-typescript-intro.md", "utf8");
    assert(intro.includes("React + TypeScript 1.1.0 is the stable house guide"), "React introduction authority");
    for (const forbidden of ["**In progress", "**in progress", "0.9.0-review", "remains a draft", "not a separate historical owner vote", "rest of the guide remains", "awaits final guide-level review", "VALIDATION.md", "published review draft", "still being reviewed"]) {
      assert(!markdown.includes(forbidden) && !intro.includes(forbidden), "React stale provisional wording: " + forbidden);
    }
  } else if (spec.id === "rust") {
    assert.deepEqual(ids, Array.from({ length: 36 }, (_, index) => `RS${String(index + 1).padStart(3, "0")}`), "Rust accepted rule sequence");
    assert(markdown.includes("Accepted RS-Q01 B"), "Rust accepted decision marker");
    assert(markdown.includes("Stable 1.0.0 — finished and approved"), "Rust completed authority marker");
    assert(markdown.includes("All 36 rules, RS001–RS036, are authoritative"), "Rust full-guide authority");
    const intro = await readFile("content/style/rust-intro.md", "utf8");
    assert(intro.includes("Rust 1.0.0 is the stable house guide"), "Rust introduction authority");
    for (const forbidden of ["Pending RS-Q01", "**In progress", "**in progress", "status: in-progress", "0.9.0-review", "retains its review status", "remains in progress", "proposed house contract", "Rust-native translations are prepared wording", "guide-level review status", "examples in this draft"]) {
      assert(!markdown.includes(forbidden) && !intro.includes(forbidden), "Rust stale provisional wording: " + forbidden);
    }
  }
  assert.deepEqual(ids, Array.from({ length: spec.rules }, (_, index) => `${spec.prefix}${String(index + 1).padStart(3, "0")}`), spec.id + ": accepted rule sequence");
  for (const decision of markdown.matchAll(/<!-- DECISION:([A-Z]+-Q\d+):START -->/g)) {
    assert(markdown.includes("Accepted " + decision[1] + (spec.id === "rust" ? " B" : " A")), spec.id + ": accepted owner choice " + decision[1]);
  }
  const intro = await readFile("content/style/" + spec.id + "-intro.md", "utf8");
  for (const forbidden of ["**In progress", "**in progress", "0.9.0-review", "remains a draft", "not a separate historical owner vote", "published review draft", "still being reviewed", "VALIDATION.md", "Pending " + spec.prefix + "-Q"]) {
    assert(!markdown.includes(forbidden) && !intro.includes(forbidden), spec.id + ": stale provisional wording: " + forbidden);
  }
  assert(!hub.includes('class="style-status"'), "hub contains provisional status badges");
  assert.equal(catalog.status, "stable", "catalog finalized status");
  assert(!/\bCTX:[A-Z][A-Z0-9_-]*|\(private (?:planning|source) evidence\)/.test(markdown), spec.id + ": unsupported source annotation");
  const json = JSON.parse(await read(spec.route + ".json", /application\/json/));
  for (const field of ["status", "version", "accepted_through"]) {
    assert.equal(json[field], data[field], spec.id + ": JSON metadata " + field);
  }
  assert.equal(json.markdown, markdown, spec.id + ": JSON/source parity");
  const raw = await read(spec.route + ".md", /text\/plain/);
  assert.equal(raw, markdown, spec.id + ": Markdown/source parity");
  const html = await read(spec.route, /text\/html/);
  const visible = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "").replace(/<!--[\s\S]*?-->/g, "");
  if (["javascript", "react-typescript"].includes(spec.id)) {
    assert(visible.includes("Use text and proper icons; emoji require an explicit request"), spec.id + ": visible emoji policy");
    assert(markdown.includes("Do not add emoji unless the user explicitly requests them"), spec.id + ": agent emoji policy");
  }
  assert(visible.includes("Copy for agent") && visible.includes("style-guide-prose"), spec.id + ": human page");
  if (expectedStatus === "stable") {
    assert(!visible.includes('class="style-status"'), spec.id + ": stable guide shows provisional badge");
    assert(visible.includes("finished and approved"), spec.id + ": visible completion marker");
  } else {
    assert(visible.includes('class="style-status"') && visible.includes("In progress"), spec.id + ": in-progress badge");
  }
  assert(!new RegExp("<h2[^>]*>[^<]*" + spec.prefix + "\\d{3}\\s*[—-]").test(visible), spec.id + ": internal IDs leaked");
  const href = 'href="' + spec.route + '"', at = hub.indexOf(href);
  assert(at >= 0, spec.id + ": hub link");
  const card = hub.slice(hub.lastIndexOf("<a", at), hub.indexOf("</a>", at) + 4);
  assert(!card.includes("<p"), spec.id + ": hub card has no redundant description");
  assert.equal(card.includes("style-status"), expectedStatus !== "stable", spec.id + ": hub status badge");
  const entry = catalog.guides.find((item) => item.id === spec.id);
  assert(entry, spec.id + ": catalog entry");
  for (const field of ["status", "version", "accepted_through"]) {
    assert.equal(entry[field], data[field], spec.id + ": catalog metadata " + field);
  }
  assert.equal(entry.markdown, siteOrigins.canonicalOrigin + spec.route + ".md", spec.id + ": catalog markdown");
  assert.equal(agentCatalog.resources.find((item) => item.id === "style-" + spec.id)?.markdown, entry.markdown, spec.id + ": agent catalog");
  assert(llms.includes(spec.route + ".md"), spec.id + ": llms");
  assert(sitemap.includes(siteOrigins.canonicalOrigin + spec.route), spec.id + ": sitemap");
  results.push({ id: spec.id, status: expectedStatus, version: data.version, acceptedThrough: data.accepted_through, rules: ids.length, markdownSha256: createHash("sha256").update(raw).digest("hex") });
}
console.log(JSON.stringify({ surface: live ? live.href : "built dist", status: "passed", guides: results }));
