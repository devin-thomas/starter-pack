import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { build } from "esbuild";
import matter from "gray-matter";
import { staticRoutes } from "../src/reading-routes";
import { parseRegistry } from "../src/workbench/registry";

// Song2Vid facts in the Level 1 lesson were read from song2vid-app at this commit:
// README.md, SPEC.md sections 15, 17 and 20, site/llms.txt and site/index.md.
// The live site at song2vid.pages.dev served the same llms.txt on 2026-12-04.
const song2vidCommit = "599e3bcb51c8823a17784989e37724c18ed6ddc2";

test("the Level 1 lesson is routed, linked from Phase 3 and stays a milestone", async () => {
  const { data: lesson, content } = matter(await readFile("content/lessons/agent-ready-website.md", "utf8"));
  assert.equal(lesson.route, "/phases/3/agent-ready-website");
  assert.ok(staticRoutes.includes(lesson.route));
  const phase = matter(await readFile("content/phases/3.md", "utf8"));
  assert.equal(phase.data.status, "current", "Phase 3 is open");
  const level1 = phase.content.split("### Level 1: Discoverable")[1].split("\n### ")[0];
  assert.ok(level1.includes("](/phases/3/agent-ready-website)"), "the Level 1 section links to the lesson");
  assert.ok(level1.includes("does not finish Phase 3"));
  assert.ok(level1.includes("https://song2vid.pages.dev/"), "the Level 1 section names Song2Vid's site");
  const registry = parseRegistry(JSON.parse(await readFile("content/workbench-steps.json", "utf8")));
  const step = registry.steps["agent-ready-website"];
  assert.equal(step.verification, "readiness");
  assert.deepEqual(step.gate_for, []);
  assert.equal(step.guide, "/phases/3#level-1-discoverable");
  assert.ok(!JSON.stringify(registry.phases["phase-3"].gate).includes("agent-ready-website"));
  assert.ok(!Object.values(registry.groups).some((group) => JSON.stringify(group).includes("agent-ready-website")));
  assert.match(content, /does not finish Phase 3 on its own/);
  assert.match(content, /`@uppercut-labs\/agent-native` package, version 1\.1\.0/, "cite the released package version");
  assert.doesNotMatch(content, /agent-native` package, version 1\.(?:[2-9]|1\d)/, "the agent-native package stays at the released 1.1.0");
});

test("the Level 1 example names Song2Vid and cites its site at the recorded commit", async () => {
  const lesson = await readFile("content/lessons/agent-ready-website.md", "utf8");
  const example = lesson.split("## See it in an example")[1]?.split("\n## ")[0] ?? "";
  assert.ok(example.length > 0, "the lesson has an example section");
  assert.ok(example.includes(song2vidCommit));
  const required = [
    "https://song2vid.pages.dev/",
    "https://song2vid.pages.dev/llms.txt",
    "https://song2vid.pages.dev/index.md",
    "https://song2vid.pages.dev/docs.md",
    "https://song2vid.pages.dev/sitemap.xml",
    "https://song2vid.pages.dev/agent.md",
    "https://github.com/devin-thomas/song2vid-app/blob/599e3bcb51c8823a17784989e37724c18ed6ddc2/README.md",
    "https://github.com/devin-thomas/song2vid-app/blob/599e3bcb51c8823a17784989e37724c18ed6ddc2/SPEC.md",
    "is a free app for Mac and Windows that turns one song and one image into an MP4 video.",
    "planned and built in public with the [Starter Pack](https://starter.uppercut-labs.com) course (Phase 2)",
    "SPEC section 20",
    "`scripts/build-site.py` makes the Markdown copies `index.md` and `docs.md`, plus `llms.txt` and `sitemap.xml`",
    "`scripts/check-site.sh` fails if any of them drift",
    "the installed command prints with `song2vid --skill`",
    "`scripts/build-agent-md.sh` makes that copy",
    "Release 1.1.0 added the command and published the Agent Guide.",
    "The current release is 1.2.0.",
    "a Mac needs macOS 14 or later and a PC needs Windows 10 or 11 (64-bit)",
    "The repository licence is MIT.",
  ];
  for (const line of required) assert.ok(example.includes(line), line);
  assert.equal(example.includes("/examples/agent-ready-website/"), false);
});

test("the Level 1 lesson does not name the withdrawn example", async () => {
  const lesson = await readFile("content/lessons/agent-ready-website.md", "utf8");
  assert.doesNotMatch(lesson, new RegExp("Lant" + "ern", "i"));
});

test("the fictional example site, its routes and its generator are gone", async () => {
  for (const path of [
    "content/examples/agent-ready-website",
    "src/example-sites.ts",
    "scripts/example-site.ts",
    "scripts/verify-example-site.ts",
  ]) await assert.rejects(access(path), path);
  const bundle = await build({ entryPoints: ["src/worker.ts"], bundle: true, write: false, format: "esm", platform: "browser" });
  assert.equal(bundle.outputFiles[0].text.includes("/examples/agent-ready-website/"), false);
  const index = await readFile("public/artifacts/index.md", "utf8");
  assert.equal(index.includes("/examples/agent-ready-website/"), false);
  assert.ok(index.includes("https://song2vid.pages.dev/llms.txt"));
  assert.ok(index.includes("https://song2vid.pages.dev/agent.md"));
});
