import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import type { ChildProcessWithoutNullStreams } from "node:child_process";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { App } from "../src/App";
import type { SiteData, SkillEntry, SkillLesson } from "../src/site-data";
import { buildSkillEntries } from "../src/skill-catalog";
import { loadContent } from "./content";
import { curly } from "../src/typography";

test("skill links resolve lessons by ID when the URL slug differs", async (): Promise<void> => {
  const data: SiteData = await loadContent();
  const source: SkillEntry | undefined = data.skills.manifest.find(
    (entry: SkillEntry): boolean => data.skills.lessons[entry.id] !== undefined,
  );
  assert.ok(source);
  const dependency: SkillEntry = { ...source, id: "planner-skill", slug: "planning", title: "Planning" };
  const entry: SkillEntry = {
    ...source,
    id: "consumer-skill",
    slug: "consumer",
    title: "Consumer",
    relatedSkills: [dependency.id],
    prerequisites: [{ skillId: dependency.id }],
  };
  const fixture: SiteData = {
    ...data,
    skills: {
      ...data.skills,
      manifest: [entry, dependency],
      lessons: {
        [entry.id]: { skillId: entry.id, updated: "2026-10-23", html: "<p>Consumer lesson</p>" },
        [dependency.id]: { skillId: dependency.id, updated: "2026-10-23", html: "<p>Planning lesson</p>" },
      },
    },
  };
  const html: string = renderToStaticMarkup(createElement(App, { path: "/skills/consumer", data: fixture }));
  assert.equal([...html.matchAll(/href="\/skills\/planning"/g)].length, 2);
  assert.ok(!html.includes('href="/skills/planner-skill"'));
});

test("a cold dev server serves a direct skill lesson before any other page", { timeout: 30_000 }, async (context): Promise<void> => {
  let child: ChildProcessWithoutNullStreams = spawn(process.execPath, ["--import", "tsx", "scripts/dev.ts"], {
    stdio: "pipe",
    env: { ...process.env, NO_COLOR: "1" },
  });
  context.after((): void => { child.kill("SIGTERM"); });
  const origin: string = await new Promise<string>((resolve, reject): void => {
    let output: string = "";
    let timer: ReturnType<typeof setTimeout> = setTimeout((): void => {
      reject(new Error("Dev server did not become ready."));
    }, 20_000);
    child.once("error", (cause: Error): void => { clearTimeout(timer); reject(cause); });
    child.once("exit", (code: number | null): void => {
      clearTimeout(timer);
      reject(new Error(`Dev server exited before readiness (${code}).`));
    });
    child.stdout.on("data", (chunk: Buffer): void => {
      output += chunk.toString();
      const match: RegExpMatchArray | null = output.match(/http:\/\/127\.0\.0\.1:\d+\//);
      if (match !== null) { clearTimeout(timer); resolve(match[0]); }
    });
  });
  let response: Response = await fetch(new URL("/skills/execute-task", origin));
  assert.equal(response.status, 200);
  assert.match(await response.text(), /Execute Task/);
  for (const route of ["/skills", "/skills/recommendations"]) {
    let hub: Response = await fetch(new URL(route, origin));
    assert.equal(hub.status, 200, route);
  }
});

test("every catalog skill, pointer entry and retired id has a page, and only catalog ids appear", async (): Promise<void> => {
  const data: SiteData = await loadContent();
  const catalog = JSON.parse(await readFile("content/skills/catalog.generated.json", "utf8"));
  const expected: readonly string[] = [
    ...catalog.skills.filter((skill: { id: string }) => !catalog.retired.some((item: { id: string }) => item.id === skill.id)).map((skill: { id: string }) => skill.id),
    ...catalog.pointers.map((pointer: { id: string }) => pointer.id),
    ...catalog.retired.map((item: { id: string }) => item.id),
  ];
  assert.deepEqual(data.skills.manifest.map((entry: SkillEntry): string => entry.id).sort(), [...expected].sort());
  assert.equal(data.skills.bundledCount, catalog.skills.length);
  for (const entry of data.skills.manifest) {
    const html: string = renderToStaticMarkup(createElement(App, { path: `/skills/${entry.slug}`, data }));
    for (const slug of entry.dvnSlugs) assert.ok(html.includes(`https://dvn.pw/${slug}`), entry.id);
    if (entry.dvnSlugs.length === 0) assert.ok(!html.includes("https://dvn.pw/"), `${entry.id} links dvn although dvn does not serve it`);
    assert.ok(html.includes(`https://starter.uppercut-labs.com/skills/${entry.slug}.md`), entry.id);
    assert.ok(!html.includes("private-skills"), entry.id);
  }
  for (const id of ["execute-task", "execute-task-cycles", "task-execution-prompt"]) {
    const lesson: SkillLesson | undefined = data.skills.lessons[id];
    if (!lesson) continue;
    assert.match(lesson.html, /repair/i);
    assert.match(lesson.html, /independent/i);
  }
});

test("pointer entries and retired ids render their product's install steps, and dvn is linked only where it serves the skill", async (): Promise<void> => {
  const fixture = JSON.parse(await readFile("scripts/fixtures/skills-catalog-with-pointers.json", "utf8"));
  const overlay = { schemaVersion: 1 as const, skills: {}, pointers: {} };
  const entries: readonly SkillEntry[] = buildSkillEntries(fixture, overlay);
  const data: SiteData = { ...(await loadContent()), skills: { manifest: entries, lessons: {}, recommendations: [], bundledCount: fixture.skills.length } };
  const page = (slug: string): string => renderToStaticMarkup(createElement(App, { path: `/skills/${slug}`, data }));
  // A retired id still listed among the catalog skills is one retired page, not a skill page.
  assert.equal(entries.filter((entry: SkillEntry): boolean => entry.id === "perfect-playlist" && entry.kind === "skill").length, 0);
  const perfect: string = page("perfect-playlist");
  assert.match(perfect, /perfect-playlist left the Uppercut Labs skills catalog in 2\.0\.0/);
  assert.ok(perfect.includes("python -m pip install perfect-playlist"));
  assert.ok(perfect.includes("https://dvn.pw/perfect-playlist"));
  const retiredVid: string = page("vidchopper-cli");
  assert.match(retiredVid, /vidchopper-cli left the Uppercut Labs skills catalog in 2\.0\.0/);
  assert.ok(retiredVid.includes("https://dvn.pw/vidchopper-cli"));
  assert.ok(!retiredVid.includes("https://dvn.pw/vidchopper-mcp"));
  const vid: string = page("vidchopper");
  for (const slug of ["vidchopper", "vidchopper-mcp", "vidchopper-cli"]) assert.ok(vid.includes(`https://dvn.pw/${slug}`), slug);
  assert.ok(vid.includes("Download the app"));
  assert.ok(vid.includes("Copy the skill from the repository"));
  for (const slug of ["editbay", "agent-native"]) assert.ok(!page(slug).includes("https://dvn.pw/"), slug);
  const editbay: string = page("editbay");
  assert.ok(editbay.includes("Install the plugin"));
  assert.ok(editbay.includes("claude plugin marketplace add devin-thomas/editbay"));
  assert.ok(page("cappy").includes("npm install --global @uppercut-labs/cappy"));
  const hub: string = renderToStaticMarkup(createElement(App, { path: "/skills", data }));
  assert.ok(hub.includes("Ships with its product"));
  for (const slug of ["editbay", "agent-native", "cappy", "vidchopper"]) assert.ok(hub.includes(`href="/skills/${slug}"`), slug);
});

test("a catalog skill with no lesson still has a complete page", async (): Promise<void> => {
  const data: SiteData = await loadContent();
  const entry: SkillEntry | undefined = data.skills.manifest.find((item: SkillEntry): boolean => item.kind === "skill");
  assert.ok(entry);
  const bare: SiteData = { ...data, skills: { ...data.skills, lessons: {} } };
  const html: string = renderToStaticMarkup(createElement(App, { path: `/skills/${entry.slug}`, data: bare }));
  assert.ok(html.includes(curly(entry.summary).replace(/&/g, "&amp;")));
  assert.ok(html.includes(`id="get-skills"`));
});

test("skill summaries and install text read with curly apostrophes on skill pages and the skills page", async (): Promise<void> => {
  const data: SiteData = await loadContent();
  const withApostrophe: readonly SkillEntry[] = data.skills.manifest.filter((entry: SkillEntry): boolean => entry.summary.includes("'"));
  assert.ok(withApostrophe.length > 0, "the catalog has a summary with an apostrophe");
  const hub: string = renderToStaticMarkup(createElement(App, { path: "/skills", data }));
  for (const entry of withApostrophe) {
    const page: string = renderToStaticMarkup(createElement(App, { path: `/skills/${entry.slug}`, data }));
    assert.ok(page.includes(curly(entry.summary).replace(/&/g, "&amp;")), `${entry.id} page`);
    assert.ok(hub.includes(curly(entry.summary).replace(/&/g, "&amp;")), `${entry.id} on the skills page`);
  }
  const cappy: string = renderToStaticMarkup(createElement(App, { path: "/skills/cappy", data }));
  assert.ok(!cappy.includes("Cappy ships with Cappy"));
  assert.ok(!/<p>[^<]*&#x27;/.test(cappy), "install text uses curly apostrophes");
});

test("Cappy compatibility keeps every platform and application subject beside its requirement", async (): Promise<void> => {
  const data: SiteData = await loadContent();
  const html: string = renderToStaticMarkup(createElement(App, { path: "/skills/cappy", data }));
  const compatibility: string | undefined = /<h2>Compatibility<\/h2>([\s\S]*?)<\/section>/.exec(html)?.[1];
  assert.ok(compatibility);
  const text: string = compatibility.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&");
  const expected: readonly string[] = [
    "macOS: Accepted with real OBS, FFmpeg, and Godot 4.7.2",
    "Windows: Accepted with real OBS, FFmpeg, and Godot 4.7.2",
    "Linux: Accepted; real OBS capture not yet verified",
    "Node.js 24+: Cappy runs from its npm package",
    "OBS Studio 28+ and FFmpeg: Needed for capture",
  ];
  for (const requirement of expected) assert.ok(text.includes(requirement), requirement);
  assert.equal([...compatibility.matchAll(/<li>/g)].length, expected.length);
});


test("the skill catalog gives agents its canonical catalog before detailed installation steps", async (): Promise<void> => {
  const data: SiteData = await loadContent();
  const html: string = renderToStaticMarkup(createElement(App, { path: "/skills", data }));
  const handoff: number = html.indexOf('aria-label="Choose a skill with your agent"');
  const installation: number = html.indexOf('id="get-skills"');
  assert.ok(handoff > 0 && installation > handoff);
  assert.ok(html.includes("Read https://starter.uppercut-labs.com/skills.json and help me choose and install the public skill that fits my project."));
});
