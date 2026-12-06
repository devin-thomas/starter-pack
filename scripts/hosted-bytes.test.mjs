// A hosted file that a nested .gitattributes checks out with CRLF is served with the committed LF bytes.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { restoreHostedBlobBytes } from "./hosted-bytes.mjs";

const git = (root, ...args) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8" }).trim();

test("hosted files are served as their git blobs, whatever a nested .gitattributes does on checkout", (t) => {
  const root = mkdtempSync(join(tmpdir(), "hosted-bytes-test-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const put = (path, text) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  git(root, "init", "-q", "-b", "main");
  git(root, "config", "user.name", "Test");
  git(root, "config", "user.email", "test@example.com");
  git(root, "config", "core.autocrlf", "false");
  put(".gitattributes", "* text=auto eol=lf\n");
  put("public/skills/demo/1.0.0/starter/.gitattributes", "*.ps1 text eol=crlf\n");
  put("public/skills/demo/1.0.0/starter/run.ps1", "Write-Output one\nWrite-Output two\n");
  put("public/skills/demo/1.0.0/SKILL.md", "# Demo\n");
  put("public/other.txt", "not hosted\n");
  git(root, "add", "-A");
  git(root, "commit", "-q", "-m", "fixture");
  rmSync(join(root, "public/skills/demo/1.0.0/starter/run.ps1"));
  git(root, "checkout", "--", "public/skills/demo/1.0.0/starter/run.ps1");
  assert.equal(readFileSync(join(root, "public/skills/demo/1.0.0/starter/run.ps1"), "utf8"), "Write-Output one\r\nWrite-Output two\r\n", "the checkout is CRLF");

  const dist = join(root, "dist");
  cpSync(join(root, "public"), dist, { recursive: true });
  assert.deepEqual(restoreHostedBlobBytes(root, dist), ["public/skills/demo/1.0.0/starter/run.ps1"]);
  assert.equal(readFileSync(join(dist, "skills/demo/1.0.0/starter/run.ps1"), "utf8"), "Write-Output one\nWrite-Output two\n");
  assert.equal(readFileSync(join(dist, "skills/demo/1.0.0/starter/.gitattributes"), "utf8"), "*.ps1 text eol=crlf\n");
  assert.equal(readFileSync(join(dist, "other.txt"), "utf8"), "not hosted\n");
  assert.deepEqual(restoreHostedBlobBytes(root, dist), [], "a second run finds nothing to rewrite");
});
