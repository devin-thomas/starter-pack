import test from "node:test";
import assert from "node:assert/strict";
import { access, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { parseRegistry, phaseIds, projectCatalog } from "../src/workbench/registry";
import { phase3Progress, phaseCompletion, safeProgress, type Progress } from "../src/workbench/model";

// Level 2 command checks use Song2Vid's published docs. The HTTP API lesson
// cites Perfect Playlist at a recorded commit. Neither reads the Level 1 example site.

const text = (file: string) => readFile(file, "utf8");
const origin = "https://starter.uppercut-labs.com";
const song2vidDocsCommit = "599e3bcb51c8823a17784989e37724c18ed6ddc2";
const perfectPlaylistCommit = "c76f628d235ad5ae791593c0eddc82b7acb13c47";

// Progress records: either lane alone graduates once the real-client checks pass.
const registry = parseRegistry(JSON.parse(await text("content/workbench-steps.json")));
const catalog = projectCatalog(registry, phaseIds.map((id) => ({ id, title: id, url: `${origin}/phases/${id.slice(-1)}`, preview: id === "phase-3" })));
const graduated = JSON.parse(await text("scripts/fixtures/phase-3-entry/phase-3-api-graduated.json"));
const lanes = {
  "agent-cli": { interface: "cli", client: "Codex CLI", operation: "song2vid check song.mp3 cover.png", summary: "Read Song2Vid's docs: check writes nothing, and a dry-run ends on a result line" },
  "agent-api": { interface: "api", client: "Claude Code", operation: "GET https://example.com/api/v1/books/42", summary: "Agent reported the right title and status, and 404 not_found for a missing id." },
} as const;
function progressWith(lane: keyof typeof lanes, overrides: Record<string, unknown> = {}): Progress {
  const value = structuredClone(graduated);
  delete value.steps["agent-api"];
  value.steps[lane] = {
    status: "completed", phase: "phase-3", updated_at: "2026-11-09T17:00:00Z",
    verification: { ...lanes[lane], expected_output_check: "passed", negative_case_check: "passed", learner_confirmed: true, verified_at: "2026-11-09T17:00:00Z", requirements_revision: registry.requirements_revision, ...overrides },
  };
  const { progress, coreValid } = safeProgress(value);
  assert.ok(progress && coreValid);
  return progress;
}

test("either lane alone graduates Phase 3, and only with full real-client evidence", () => {
  for (const lane of Object.keys(lanes) as Array<keyof typeof lanes>) {
    const progress = progressWith(lane);
    assert.equal(phaseCompletion(progress, "phase-3", catalog)?.requirements_revision, registry.requirements_revision, lane);
    const levels = phase3Progress(progress, catalog)!.levels;
    assert.equal(levels.find((level) => level.id === lane)?.state, "verified", lane);
    assert.equal(levels.find((level) => level.id === (lane === "agent-cli" ? "agent-api" : "agent-cli"))?.state, "not_recorded", lane);
    for (const missing of [{ negative_case_check: "not_run" }, { expected_output_check: "failed" }, { learner_confirmed: false }, { client: "" }]) {
      const incomplete = progressWith(lane, missing);
      assert.equal(phaseCompletion(incomplete, "phase-3", catalog), undefined, `${lane} ${JSON.stringify(missing)}`);
      assert.equal(phase3Progress(incomplete, catalog)!.graduationEvidence, false);
    }
  }
});

// The two lessons: one per lane, each complete on its own.
const lessonFiles = { "agent-cli": "content/lessons/agent-cli.md", "agent-api": "content/lessons/agent-api.md" } as const;

test("each Level 2 lane has its own lesson that stands alone", async () => {
  const { staticRoutes } = await import("../src/reading-routes");
  const matter = (await import("gray-matter")).default;
  for (const [id, file] of Object.entries(lessonFiles)) {
    const { data, content } = matter(await text(file));
    assert.deepEqual(
      { id: data.id, kind: data.kind, phase: data.phase, level: data.level, route: data.route, status: data.status },
      { id, kind: "lesson", phase: "phase-3", level: 2, route: `/phases/3/${id}`, status: "current" },
    );
    assert.equal(data.title, registry.steps[id].title, `${id} title matches its registry step`);
    assert.ok(staticRoutes.includes(data.route));
    const other = id === "agent-cli" ? "agent-api" : "agent-cli";
    for (const part of [
      "](/phases/3#prove-it-with-a-real-client)", "](/phases/3#save-your-milestones)", `](/phases/3/${other})`,
      `"interface": "${id === "agent-cli" ? "cli" : "api"}"`, `\`${id}\` step`, "Start with your own project",
      "completes Phase 3 on its own", "`@uppercut-labs/agent-native` package, version 1.1.0",
    ]) assert.ok(content.includes(part), `${id}: ${part}`);
    // Learner-facing copy only: no tracker references.
    assert.doesNotMatch(content, /\bticket|issues\//i, id);
  }
});

test("the command lesson copies Song2Vid and does not use the fictional site", async () => {
  const lesson = await text(lessonFiles["agent-cli"]);
  assert.doesNotMatch(lesson, new RegExp(["lant" + "ern-tools", "lant" + "ern street", "cordless-drill"].join("|"), "i"));
  assert.equal(lesson.includes("/examples/agent-ready-website/"), false);
  assert.equal(lesson.includes("content/examples/agent-ready-website/"), false);
  assert.ok(lesson.includes(song2vidDocsCommit));
  const copied = [
    "It comes with the app on Mac and on Windows, and makes the same video as the window does.",
    "The command is inside the app. Both systems use the command name `song2vid`.",
    "mkdir -p ~/.local/bin\nln -sf /Applications/Song2Vid.app/Contents/Helpers/song2vid ~/.local/bin/song2vid\nsong2vid --version",
    "echo 'export PATH=\"$HOME/.local/bin:$PATH\"' >> ~/.zshrc",
    "[Environment]::SetEnvironmentVariable('Path', [Environment]::GetEnvironmentVariable('Path','User') + \";$env:LOCALAPPDATA\\Programs\\Song2Vid\\resources\\bin\\win32-x64\", 'User')",
    "song2vid check <audio> <image> [-j]",
    "song2vid -h | -v | -S | -R | -u",
    "`check` reads a song and an image and reports what Song2Vid would make from them. It writes nothing.",
    "`--help` prints help. After a command it prints that command's help.",
    "`--skill` prints the agent instructions at `https://song2vid.pages.dev/agent.md`.",
    "song2vid check song.mp3 cover.png",
    "song2vid make song.mp3 cover.png --dry-run --json",
    String.raw`{"api_version":"1","type":"progress","stage":"encoding","percent":52.0,"elapsed_seconds":4.1,"remaining_seconds":3.8,"encoder":"apple"}`,
    String.raw`{"api_version":"1","type":"result","command":"make","output":{"name":"song.mp4","width":1920,"height":1080,"duration_seconds":144.0,"bytes":6153216},"placement":"fit","enlarged":false,"dry_run":false,"codec":"h264","encoder":"apple","encoder_fallback":false}`,
    String.raw`{"api_version":"1","type":"error","error":{"code":"output_exists","message":"The output file already exists. Use --overwrite to replace it."}}`,
    "| 1 | An input file does not exist. | `audio_not_found`, `image_not_found` |",
    "| 2 | Usage error. | `usage` |",
    "| 3 | An input can't be used or the chosen Codec is unavailable. | `audio_unreadable`, `image_unreadable`, `image_too_small`, `codec_unavailable` |",
    "| 4 | The output can't be written. | `output_exists`, `output_not_writable`, `output_not_mp4`, `disk_full`, `output_in_use` (Windows only: another program holds the existing output open, so `--overwrite` could not replace it within 2 seconds; nothing changed) |",
    "or run `song2vid --skill` for the same text.",
  ];
  for (const line of copied) assert.ok(lesson.includes(line), line);
});

test("the API lesson copies Perfect Playlist and does not name the withdrawn example", async () => {
  const lesson = await text(lessonFiles["agent-api"]);
  assert.doesNotMatch(lesson, new RegExp("Lant" + "ern", "i"));
  assert.ok(lesson.includes(perfectPlaylistCommit));
  const copied = [
    "python -m pip install perfect-playlist\nperfect-playlist --help",
    "SPOTIPY_CLIENT_ID=your_client_id_here\nSPOTIPY_CLIENT_SECRET=your_client_secret_here\nSPOTIPY_REDIRECT_URI=http://127.0.0.1:8888/callback",
    "$env:PERFECT_PLAYLIST_SECRETS_FILE='C:\\path\\to\\spotify-secrets.env'\nperfect-playlist auth login",
    "perfect-playlist search QUERY\nperfect-playlist inspect TRACK_REFERENCE\nperfect-playlist build SOURCE --name \"Road Trip\"\nperfect-playlist add SOURCE --target PLAYLIST\nperfect-playlist verify LEFT RIGHT\nperfect-playlist export SOURCE --out playlist.yaml",
    "With no `--name` or `--target`, Build creates a new public playlist named `My Perfect Playlist`",
    "Version 1.0.0 is the package built in its live QA notes.",
    "https://perfectplaylist.dev/SKILL.md",
    "reconciled implementation plan",
    "three parent tasks",
    "single next executable child",
    "docs/IMPLEMENTATION-PLAN.md",
    "docs/LIVE-QA.md",
    ".ralph/TASK-EXECUTION-PROMPT.md",
  ];
  for (const line of copied) assert.ok(lesson.includes(line), line);
  const titles = [
    "1. **Use your own developer app.**",
    "2. **Read before you write.**",
    "3. **Respect the API's limits.**",
    "4. **Check what the API stored.**",
    "5. **Do not retry a half-finished write.**",
  ];
  const tied = [
    ["perfect_playlist/auth.py", "perfect_playlist/config.py"],
    ["perfect_playlist/search.py", "perfect_playlist/track_refs.py"],
    ["batches of 100", "perfect_playlist/playlist.py"],
    ["fails before adding tracks", "perfect_playlist/playlist.py"],
    ["may be incomplete", "perfect_playlist/playlist.py"],
  ];
  for (const [index, title] of titles.entries()) {
    const start = lesson.indexOf(title);
    const end = index + 1 < titles.length ? lesson.indexOf(titles[index + 1]) : lesson.indexOf("This site does not serve Perfect Playlist.");
    assert.ok(start >= 0 && end > start, title);
    const body = lesson.slice(start, end);
    for (const part of tied[index]) assert.ok(body.includes(part), `${title} ${part}`);
  }
  // The live QA sample playlist, and the tracks Inspect recorded for it, stay out of the lesson.
  for (const id of [
    "4t20ivHxAQtDiMnGINvsmL",
    "5Qamlcya1Hz5Z4AgzdQ5q8",
    "5irdISp39LC6kD10muguYh",
    "6fNlPrHOIAtVLXHuBE23Vl",
    "2NpCynruGo9XeJPiq4SzB9",
    "0w7x8ZkT6Yz1eKKKGz1CBG",
  ]) assert.equal(lesson.includes(id), false, id);
});

test("the site's llms.txt lists both lessons in level order without the withdrawn example API", async () => {
  const { generateResources, loadContent } = await import("./content");
  const folder = await mkdtemp(path.join(tmpdir(), "lesson-llms-"));
  try {
    await generateResources(await loadContent(), folder);
    const llms = await text(path.join(folder, "llms.txt"));
    const order = ["/phases/3/agent-ready-website.md", "/phases/3/agent-api.md", "/phases/3/agent-cli.md"].map((route) => llms.indexOf(route));
    assert.ok(order.every((index) => index > 0) && order[0] < order[1] && order[1] < order[2], "lessons in level order");
    assert.equal(llms.includes("/examples/" + "lant" + "ern-tools/v1/openapi.json"), false);
    assert.match(llms, /https:\/\/song2vid\.pages\.dev\//);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

test("the Phase 3 page's Level 2 section links both lessons", async () => {
  const page = await text("content/phases/3.md");
  const level2 = page.slice(page.indexOf("### Level 2: Operable"), page.indexOf("### Level 3"));
  assert.ok(level2.includes("](/phases/3/agent-cli)") && level2.includes("](/phases/3/agent-api)"));
  assert.match(level2, /The command lesson's example is the `song2vid` command/);
  assert.match(level2, /The API lesson's example is Perfect Playlist/);
  assert.doesNotMatch(level2, /offered as a command and as an API/);
  assert.match(page, /^status: current$/m);
});

test("the withdrawn example command, API and pack script are gone", async () => {
  const stem = "lant" + "ern-tools";
  const gone = [
    `examples/${stem}/README.md`,
    `examples/${stem}/bin/${stem}.mjs`,
    `examples/${stem}/package.json`,
    `examples/${stem}/openapi.json`,
    `examples/${stem}/data/catalog.json`,
    `examples/${stem}/lib/catalog.mjs`,
    `examples/${stem}/lib/catalog.d.mts`,
    `public/examples/${stem}/${stem}-0.1.0.tgz`,
    `public/examples/${stem}/${stem}-0.1.0.tgz.sha256`,
    "scripts/pack-example-cli.ts",
    "src/example-api.ts",
    "src/example-archive.ts",
  ];
  for (const file of gone) await assert.rejects(access(file), { code: "ENOENT" }, file);
  const pkg = JSON.parse(await text("package.json"));
  assert.equal(pkg.scripts["pack:example-cli"], undefined);
  const index = await text("public/artifacts/index.md");
  assert.equal(index.includes(`/examples/${stem}/`), false);
  assert.match(index, /The command lesson's example is Song2Vid/);
  assert.match(index, /The API lesson's example is Perfect Playlist/);
});
