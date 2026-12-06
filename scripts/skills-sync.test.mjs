// Tests of `npm run sync-skills`: reading and checking the artifact, one commit, no change on a
// second run, refusal of a damaged artifact, and detection of hand edits to generated files.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fetchArtifact, readArtifact } from "./skills-sync/artifact.mjs";
import { checkSyncedState, readJson } from "./skills-sync/state.mjs";
import { compareVersions, sync } from "./skills-sync/sync.mjs";
import { readTarGz } from "./skills-sync/tar.mjs";
import { buildArtifact, pointerFixture, sha256Hex, tarGz } from "./fixtures/skills-artifact.mjs";

const git = (root, ...args) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8" }).trim();

const skillFiles = (name) => ({ "SKILL.md": `---\nname: ${name}\n---\n# ${name}\n`, "dvn.json": "{}\n" });
const release = (version, { title = "one" } = {}) => buildArtifact({
  version,
  skills: [
    { id: "computer-setup", version: "1.1.1", files: skillFiles("computer-setup") },
    { id: "quick-build", version: "1.2.0", files: { ...skillFiles("quick-build"), "scripts/run.sh": `echo ${title}\n` } },
  ],
  pointers: [pointerFixture],
  retired: [{ id: "old-skill", retiredIn: "2.0.0", pointer: "cappy" }],
});

/** A small site repository, committed on main, with the files a sync edits in place. */
function makeSite() {
  const root = mkdtempSync(join(tmpdir(), "sync-skills-test-"));
  const put = (path, text) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  git(root, "init", "-q", "-b", "main");
  git(root, "config", "user.name", "Test");
  git(root, "config", "user.email", "test@example.com");
  git(root, "config", "core.autocrlf", "false");
  put(".gitattributes", "* text=auto eol=lf\n");
  put(".claude-plugin/plugin.json", `${JSON.stringify({ name: "starterpack", version: "1.7.0", metadata: { bundledSkillIds: ["old-skill"] } }, null, 2)}\n`);
  put("public/skills/versions.json", `${JSON.stringify({ current: "1.1.0", skills: [] }, null, 2)}\n`);
  put("public/setup/computer-setup.manifest.json", '{\n  "skill_version": "1.1.0",\n  "other": true\n}\n');
  put("STARTERPACK-SOURCES.md", "# Sources\n\n<!-- sync-skills:start -->\n<!-- sync-skills:end -->\n\nFooter.\n");
  put("skills/old-skill/SKILL.md", "---\nname: old-skill\n---\nold\n");
  put("starterpack.lock.json", `${JSON.stringify({ schemaVersion: 1, plugin: "starterpack", version: "1.7.0", skills: [] })}\n`);
  // A version folder committed before the sync: frozen.
  put("public/skills/quick-build/1.1.0/SKILL.md", "frozen\n");
  git(root, "add", "-A");
  git(root, "commit", "-q", "-m", "start");
  git(root, "switch", "-q", "-c", "sync");
  return root;
}

function writeArtifact(directory, name, artifact) {
  const file = join(directory, name);
  writeFileSync(file, artifact.bytes);
  writeFileSync(`${file}.sha256`, `${artifact.sha256}  ${name}\n`);
  return file;
}

const options = (root, file, extra = {}) => ({ root, version: "2.0.0", file, prepareStartup: false, log: () => {}, ...extra });

test("the archive reader returns files and refuses paths and entries that could escape or hide content", () => {
  const files = readTarGz(tarGz([["a/b.txt", { bytes: Buffer.from("hello") }], ["run.sh", { bytes: Buffer.from("x"), mode: "100755" }]]));
  assert.equal(files.get("a/b.txt").bytes.toString(), "hello");
  assert.equal(files.get("run.sh").mode, "100755");
  for (const path of ["../outside.txt", "/absolute.txt", "a//b.txt", "a/./b.txt", "c:/windows.txt", "a\\b.txt"])
    assert.throws(() => readTarGz(tarGz([[path, { bytes: Buffer.from("x") }]])), /unsafe path/, path);
  assert.throws(() => readTarGz(tarGz([["link", { bytes: Buffer.alloc(0), type: "2" }]])), /not a regular file/);
  assert.throws(() => readTarGz(tarGz([["a", { bytes: Buffer.from("1") }], ["a", { bytes: Buffer.from("2") }]])), /twice/);
  assert.throws(() => readTarGz(Buffer.from("not an archive")), /not a gzip file/);
});

test("version order puts a release after its prerelease and refuses nothing below 1.0.0 silently", () => {
  assert.ok(compareVersions("2.0.0", "1.7.0") > 0);
  assert.ok(compareVersions("2.0.0", "2.0.0-rc.1") > 0);
  assert.ok(compareVersions("2.0.0-rc.2", "2.0.0-rc.1") > 0);
  assert.equal(compareVersions("2.0.0", "2.0.0"), 0);
  assert.throws(() => compareVersions("0.9.0", "1.0.0"), /below 1\.0\.0/);
});

test("an artifact whose SHA-256 does not match is refused, and so is one with no checksum", async () => {
  const directory = mkdtempSync(join(tmpdir(), "sync-skills-artifact-"));
  try {
    const artifact = release("2.0.0");
    const file = writeArtifact(directory, "skills-distribution-2.0.0.tgz", artifact);
    assert.equal((await fetchArtifact({ version: "2.0.0", file })).sha256, artifact.sha256);
    const tampered = Buffer.from(artifact.bytes);
    tampered[tampered.length - 20] ^= 0xff;
    writeFileSync(file, tampered);
    await assert.rejects(fetchArtifact({ version: "2.0.0", file }), /SHA-256 mismatch/);
    await assert.rejects(fetchArtifact({ version: "2.0.0", file, expectedSha256: "0".repeat(64) }), /SHA-256 mismatch/);
    rmSync(`${file}.sha256`);
    await assert.rejects(fetchArtifact({ version: "2.0.0", file }), /No SHA-256/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("an artifact whose files disagree with its own file list is refused", () => {
  const artifact = release("2.0.0");
  assert.equal(readArtifact(artifact.bytes, "2.0.0").catalog.skills.length, 2);
  assert.throws(() => readArtifact(artifact.bytes, "2.0.1"), /it is for 2\.0\.0, not 2\.0\.1/);
  const entries = [...artifact.entries];
  const swapped = entries.map(([path, entry]) => (path === "plugin/skills/quick-build/SKILL.md" ? [path, { ...entry, bytes: Buffer.from("changed\n") }] : [path, entry]));
  assert.throws(() => readArtifact(tarGz(swapped.sort(([a], [b]) => (a < b ? -1 : 1))), "2.0.0"), /does not match its blob id/);
  const missingHosted = entries.filter(([path]) => !path.startsWith("hosted/quick-build/"));
  const withFiles = missingHosted.filter(([path]) => path !== "files.json");
  assert.throws(() => readArtifact(tarGz(withFiles), "2.0.0"), /files\.json is missing/);
});

test("a sync writes the plugin, the catalog and the hosted folders, and makes one commit", async () => {
  const root = makeSite();
  const directory = mkdtempSync(join(tmpdir(), "sync-skills-artifact-"));
  try {
    const file = writeArtifact(directory, "skills-distribution-2.0.0.tgz", release("2.0.0"));
    const before = git(root, "rev-list", "--count", "HEAD");
    await sync(options(root, file));
    assert.equal(git(root, "rev-list", "--count", "HEAD"), String(Number(before) + 1));
    assert.equal(git(root, "log", "-1", "--format=%s"), "Sync skills 2.0.0");
    assert.equal(git(root, "status", "--porcelain"), "");
    assert.equal(git(root, "ls-files", "skills"), "skills/computer-setup/SKILL.md\nskills/computer-setup/dvn.json\nskills/quick-build/SKILL.md\nskills/quick-build/dvn.json\nskills/quick-build/scripts/run.sh");
    assert.match(git(root, "ls-files", "-s", "skills/quick-build/scripts/run.sh"), /^100755 /);
    const plugin = readJson(root, ".claude-plugin/plugin.json");
    assert.equal(plugin.version, "2.0.0");
    assert.deepEqual(plugin.metadata.bundledSkillIds, ["computer-setup", "quick-build"]);
    const catalog = readJson(root, "content/skills/catalog.generated.json");
    assert.deepEqual(catalog.skills.map((skill) => skill.source), ["devin-thomas/skills", "devin-thomas/skills"]);
    assert.equal(catalog.pointers[0].id, "cappy");
    assert.equal(catalog.retired[0].id, "old-skill");
    assert.equal(catalog.install.version, "2.0.0");
    assert.equal(readFileSync(join(root, "public/skills/quick-build/current/SKILL.md"), "utf8"), readFileSync(join(root, "skills/quick-build/SKILL.md"), "utf8"));
    assert.equal(readFileSync(join(root, "public/skills/quick-build/1.2.0/scripts/run.sh"), "utf8"), "echo one\n");
    assert.equal(readFileSync(join(root, "public/skills/quick-build/1.1.0/SKILL.md"), "utf8"), "frozen\n", "a committed version folder is untouched");
    assert.deepEqual(readJson(root, "public/skills/versions.json"), {
      current: "1.1.0",
      skills: [
        { id: "computer-setup", version: "1.1.1", current: "/skills/computer-setup/current/SKILL.md", versioned: "/skills/computer-setup/1.1.1/SKILL.md" },
        { id: "quick-build", version: "1.2.0", current: "/skills/quick-build/current/SKILL.md", versioned: "/skills/quick-build/1.2.0/SKILL.md" },
      ],
    });
    assert.match(readFileSync(join(root, "public/setup/computer-setup.manifest.json"), "utf8"), /"skill_version": "1\.1\.1",\n {2}"other": true/);
    const document = readFileSync(join(root, "STARTERPACK-SOURCES.md"), "utf8");
    assert.match(document, /bundles the 2 skills of the `@uppercut-labs\/skills` 2\.0\.0 catalog/);
    assert.ok(document.includes(`SHA-256 \`${sha256Hex(readFileSync(file))}\``));
    const record = readJson(root, "skills-release.json");
    assert.equal(record.version, "2.0.0");
    assert.equal(record.source, "release");
    assert.equal(record.artifact.url, "https://github.com/devin-thomas/skills/releases/download/v2.0.0/skills-distribution-2.0.0.tgz");
    checkSyncedState(root);
    // The checkout matches the release, and a different release is reported as different.
    await sync(options(root, file, { verify: true }));
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(directory, { recursive: true, force: true });
  }
});

test("a second sync of the same release changes nothing", async () => {
  const root = makeSite();
  const directory = mkdtempSync(join(tmpdir(), "sync-skills-artifact-"));
  try {
    const file = writeArtifact(directory, "skills-distribution-2.0.0.tgz", release("2.0.0"));
    await sync(options(root, file));
    const head = git(root, "rev-parse", "HEAD");
    const result = await sync(options(root, file));
    assert.equal(result.changed, false);
    assert.equal(git(root, "rev-parse", "HEAD"), head);
    assert.equal(git(root, "status", "--porcelain"), "");
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(directory, { recursive: true, force: true });
  }
});

test("a later release replaces changed skills, keeps what it did not change and never goes back", async () => {
  const root = makeSite();
  const directory = mkdtempSync(join(tmpdir(), "sync-skills-artifact-"));
  try {
    await sync(options(root, writeArtifact(directory, "skills-distribution-2.0.0.tgz", release("2.0.0"))));
    const next = buildArtifact({
      version: "2.1.0",
      skills: [
        { id: "computer-setup", version: "1.1.1", files: skillFiles("computer-setup") },
        { id: "quick-build", version: "1.3.0", files: { ...skillFiles("quick-build"), "scripts/run.sh": "echo two\n" }, hostedOlder: [{ version: "1.2.0", files: { ...skillFiles("quick-build"), "scripts/run.sh": "echo one\n" } }] },
      ],
      pointers: [pointerFixture],
      retired: [{ id: "old-skill", retiredIn: "2.0.0", pointer: "cappy" }],
    });
    await sync(options(root, writeArtifact(directory, "skills-distribution-2.1.0.tgz", next), { version: "2.1.0" }));
    assert.equal(git(root, "log", "-1", "--format=%s"), "Sync skills 2.1.0");
    assert.equal(readFileSync(join(root, "public/skills/quick-build/current/scripts/run.sh"), "utf8"), "echo two\n");
    assert.equal(readFileSync(join(root, "public/skills/quick-build/1.2.0/scripts/run.sh"), "utf8"), "echo one\n", "the earlier version stays hosted");
    assert.equal(readJson(root, ".claude-plugin/plugin.json").version, "2.1.0");
    await assert.rejects(sync(options(root, writeArtifact(directory, "skills-distribution-2.0.0.tgz", release("2.0.0")))), /will not go back to 2\.0\.0/);
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(directory, { recursive: true, force: true });
  }
});

test("a sync refuses a dirty tree, the main branch, a damaged artifact and an edited committed version", async () => {
  const root = makeSite();
  const directory = mkdtempSync(join(tmpdir(), "sync-skills-artifact-"));
  try {
    const artifact = release("2.0.0");
    const file = writeArtifact(directory, "skills-distribution-2.0.0.tgz", artifact);
    writeFileSync(join(root, "stray.txt"), "x\n");
    await assert.rejects(sync(options(root, file)), /working tree has changes/);
    rmSync(join(root, "stray.txt"));
    git(root, "switch", "-q", "main");
    await assert.rejects(sync(options(root, file)), /not main/);
    git(root, "switch", "-q", "sync");
    const damaged = Buffer.from(artifact.bytes);
    damaged[damaged.length - 20] ^= 0xff;
    writeFileSync(file, damaged);
    await assert.rejects(sync(options(root, file)), /SHA-256 mismatch/);
    assert.equal(git(root, "status", "--porcelain"), "", "a refused sync writes nothing");
    // The artifact disagrees with a version folder that is already committed.
    const clash = buildArtifact({
      version: "2.0.0",
      skills: [{ id: "quick-build", version: "1.1.0", files: { "SKILL.md": "---\nname: quick-build\n---\nnew text\n" } }],
      pointers: [pointerFixture],
      retired: [],
    });
    await assert.rejects(sync(options(root, writeArtifact(directory, "clash.tgz", clash))), /never edited/);
    assert.equal(git(root, "status", "--porcelain"), "");
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(directory, { recursive: true, force: true });
  }
});

test("hand edits to generated files, and a count that disagrees with the catalog, fail the check", async () => {
  const root = makeSite();
  const directory = mkdtempSync(join(tmpdir(), "sync-skills-artifact-"));
  try {
    await sync(options(root, writeArtifact(directory, "skills-distribution-2.0.0.tgz", release("2.0.0"))));
    const edits = [
      ["skills/quick-build/SKILL.md", "---\nname: quick-build\n---\nedited by hand\n", /not the same files|edited by hand/],
      ["public/skills/quick-build/current/SKILL.md", "edited\n", /not the same files|edited by hand/],
      ["content/skills/catalog.generated.json", null, /bundledSkillIds|digest|differ/],
    ];
    for (const [path, text] of edits) {
      const original = readFileSync(join(root, path), "utf8");
      writeFileSync(join(root, path), text ?? original.replace('"version": "1.2.0"', '"version": "9.9.9"'));
      assert.throws(() => checkSyncedState(root), undefined, path);
      writeFileSync(join(root, path), original);
      checkSyncedState(root);
    }
    // An extra file beside the generated ones is a hand edit too.
    writeFileSync(join(root, "skills/quick-build/extra.md"), "extra\n");
    assert.throws(() => checkSyncedState(root), /digest|edited by hand/);
    rmSync(join(root, "skills/quick-build/extra.md"));
    const plugin = readJson(root, ".claude-plugin/plugin.json");
    plugin.metadata.bundledSkillIds.pop();
    writeFileSync(join(root, ".claude-plugin/plugin.json"), `${JSON.stringify(plugin, null, 2)}\n`);
    assert.throws(() => checkSyncedState(root), /bundledSkillIds/);
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(directory, { recursive: true, force: true });
  }
});
