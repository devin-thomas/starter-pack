import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";

// The withdrawn Phase 3 example name is built from parts so this file can be
// scanned with the rest of the repository. Published skill release folders
// under public/skills/<id>/<version>/ stay in the scan: they are immutable
// history, and this repository's copies do not contain the name, so they
// need no exclusion.
const token = "Lant" + "ern";
const execFileAsync = promisify(execFile);

function hitsIn(files: { path: string; bytes: Buffer }[]): string[] {
  const needle = token.toLowerCase();
  return files
    .filter(
      (file) =>
        file.path.toLowerCase().includes(needle) ||
        file.bytes.toString("latin1").toLowerCase().includes(needle),
    )
    .map((file) => file.path);
}

function assertClear(hits: string[]): void {
  assert.deepEqual(hits, [], hits.join("\n"));
}

async function repositoryHits(): Promise<string[]> {
  const { stdout } = await execFileAsync("git", ["ls-files", "-c", "-o", "--exclude-standard", "-z"], {
    encoding: "utf8",
    maxBuffer: 8 * 1024 * 1024,
  });
  const paths = stdout.split("\0").filter(Boolean);
  const files = await Promise.all(paths.map(async (file) => ({ path: file, bytes: await readFile(file) })));
  return hitsIn(files);
}

test("the repository has no withdrawn example name", async () => {
  assertClear(await repositoryHits());
});

test("the guard fails when a fixture copy contains the withdrawn example name", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "synthetic-example-"));
  try {
    const copy = path.join(dir, "index.md");
    await cp("public/artifacts/index.md", copy);
    const clean = await readFile(copy);
    assertClear(hitsIn([{ path: "index.md", bytes: clean }]));
    await writeFile(copy, Buffer.concat([clean, Buffer.from(`\n${token}\n`)]));
    const planted = await readFile(copy);
    assert.throws(() => assertClear(hitsIn([{ path: "index.md", bytes: planted }])));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("the artifacts index points Levels 1 to 3 at real projects", async () => {
  const index = await readFile("public/artifacts/index.md", "utf8");
  const examples = index.slice(index.indexOf("Phase 3 examples:"));
  const lines = examples.split("\n").filter((line) => line.startsWith("- "));
  const level1 = lines.find((line) => line.includes("for Level 1"));
  const level2 = lines.find((line) => line.includes("for Level 2"));
  const level3 = lines.find((line) => line.includes("for Level 3"));
  assert.ok(level1, "missing Level 1 entry");
  assert.ok(level2, "missing Level 2 entry");
  assert.ok(level3, "missing Level 3 entry");
  assert.ok(level1.includes("Song2Vid's site"));
  assert.ok(level2.includes("The command lesson's example is Song2Vid."));
  assert.ok(level2.includes("The API lesson's example is Perfect Playlist."));
  assert.ok(level3.includes("EditBay's hosted server and Cappy's local server"));
});
