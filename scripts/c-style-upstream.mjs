import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";

// content/style/c.md publishes Uppercut Engine's C guide. Its rule text must match the engine copy word for word.
const upstreamPath = "content/style/upstream/c-style.md";
const guidePath = "content/style/c.md";
const start = "## Scope and levels\n";
const upstream = await readFile(upstreamPath, "utf8");
const guide = await readFile(guidePath, "utf8");
const upstreamAt = upstream.indexOf(start);
const guideAt = guide.indexOf(start);
assert(upstreamAt >= 0, upstreamPath + ": missing the Scope and levels section");
const expected = upstream.slice(upstreamAt).replace(/^### (C\d{3}) — /gm, "## $1 — ");
if (process.argv.includes("--write")) {
  await writeFile(guidePath, (guideAt >= 0 ? guide.slice(0, guideAt) : guide) + expected);
  console.log("Wrote " + guidePath + " from " + upstreamPath);
} else {
  assert(guideAt >= 0, guidePath + ": missing the Scope and levels section");
  assert.equal(guide.slice(guideAt), expected, guidePath + " differs from the engine's C guide; run node scripts/c-style-upstream.mjs --write");
  console.log("C guide matches the engine copy");
}
