#!/usr/bin/env node
// Offline check of the starterpack Claude Code plugin and of everything `npm run sync-skills` writes.
// `npm run check` and the site build both run it. It reads the committed catalog
// (content/skills/catalog.generated.json) and proves that the plugin, its lock, the hosted skill
// folders, the version list and the generated files all agree with it and with skills-release.json.
// Locked hashes are git blob ids, compared with what `git add` would store for each file (see
// git-blobs.mjs), so the result does not depend on the checkout's line endings.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gitBlobShas } from "./git-blobs.mjs";
import { CATALOG_FILE, LOCK_FILE, checkSyncedState, readJson } from "./skills-sync/state.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(join(root, path));

// The sync's own consistency check: release record, catalog, plugin ids and version, lock, hosted
// folders, version list, Computer Setup version, sources document and the digest of generated files.
const { catalog, lock, plugin, release } = checkSyncedState(root);
const marketplace = readJson(root, ".claude-plugin/marketplace.json");
const mcp = readJson(root, ".mcp.json");
const expected = catalog.skills.map((skill) => skill.id);
assert.equal(plugin.name, "starterpack");
assert.equal(marketplace.name, "starterpack");
assert.equal(marketplace.plugins.length, 1);
assert.equal(marketplace.plugins[0].name, "starterpack");
assert.equal(marketplace.plugins[0].source, "./");
assert.equal(plugin.skills, undefined, "default skills/ must not be declared twice");
assert.equal(mcp.mcpServers.starterpack.type, "http", "remote MCP must specify HTTP transport");
assert.equal(mcp.mcpServers.starterpack.url, "https://starter.uppercut-labs.com/mcp");
const start = read("commands/start.md").toString("utf8");
assert.ok(!/phase2-/.test(start), "start command names a retired curriculum copy");
for (const needle of ["`grill-to-build`", "`quick-build`", "/phases/2/planning.md"])
  assert.ok(start.includes(needle), "start command must route Phase 2 planning through " + needle);
assert.ok(!/phase2-/.test(read("content/pages/guide.md").toString("utf8")), "guide names a retired curriculum copy");
assert.ok(read("content/pages/guide.md").toString("utf8").includes("starterpack@starterpack"));

// No file that is meant to derive the catalog's size may state it.
const literalCount = /\b(?:\d+|(?:twenty|thirty|forty)(?:-\w+)?)\s+(?:public\s+)?(?:uppercut labs\s+)?skills\b/i;
for (const file of ["content/pages/guide.md", "src/App.tsx", "src/skill-installation.ts", "scripts/site-contracts.test.ts"]) {
  const match = literalCount.exec(read(file).toString("utf8"));
  assert.ok(!match, `${file} states a skill count ("${match?.[0]}"): derive it from ${CATALOG_FILE}`);
}
const sourcesText = read("STARTERPACK-SOURCES.md").toString("utf8");
assert.ok(!/twenty-six/i.test(sourcesText), "STARTERPACK-SOURCES.md states a skill count outside the generated block");

// The bundle: exactly the skills of the catalog, each file exactly as locked.
const skillDir = join(root, "skills");
const actualDirs = readdirSync(skillDir, { withFileTypes: true });
assert.ok(actualDirs.every((entry) => entry.isDirectory()), "unexpected entry in bundle");
assert.deepEqual(actualDirs.map((entry) => entry.name).sort(), [...expected].sort());
function walk(dir, prefix = "") {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = prefix ? prefix + "/" + entry.name : entry.name;
    if (entry.isDirectory()) return walk(join(dir, entry.name), path);
    assert.ok(entry.isFile(), "nonregular file " + path);
    return [path];
  }).sort();
}
let checkedFiles = 0;
for (const record of lock.skills) {
  const base = join(skillDir, record.id);
  assert.ok(existsSync(join(base, "SKILL.md")), "missing skill instructions " + record.id);
  const skillName = readFileSync(join(base, "SKILL.md"), "utf8").match(/^name:\s*(\S+)\s*$/m)?.[1];
  assert.equal(skillName, record.id, "colliding or missing skill frontmatter name: " + record.id);
  assert.deepEqual(walk(base), record.files.map((file) => file.path).sort(), "missing/extra files in " + record.id);
  const hashes = gitBlobShas(root, record.files.map((file) => "skills/" + record.id + "/" + file.path));
  record.files.forEach((file, index) => {
    assert.equal(hashes[index], file.gitBlobSha, "unreviewed skill content changed: " + record.id + "/" + file.path);
    checkedFiles++;
  });
}
assert.ok(existsSync(join(root, LOCK_FILE)));
console.log(`starterpack release bundle validated: ${expected.length} native skills from skills release ${release.version}, ${checkedFiles} locked files. Still run claude plugin validate and real learner QA.`);
