// Hosted skill files under public/skills are served byte for byte as the skills release holds them,
// and the release holds the committed git blobs. A .gitattributes inside a hosted skill (the
// desktop-app starter keeps its Windows scripts CRLF on checkout) makes the checked-out bytes differ
// from the blob, so after the build has copied public/ into the output folder, every hosted file whose
// bytes differ from its blob is written again from the blob.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const HOSTED = "public/skills/";

const blobId = (bytes) => createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");

/** Rewrites the served copy of each tracked file under public/skills/ whose bytes differ from its git blob. Returns the repository paths it rewrote. */
export function restoreHostedBlobBytes(root, outDir) {
  const listing = execFileSync("git", ["-C", root, "ls-files", "--stage", "-z", "--", HOSTED], { maxBuffer: 1 << 28 }).toString("utf8");
  const restored = [];
  for (const record of listing.split("\0").filter(Boolean)) {
    const tab = record.indexOf("\t");
    const [mode, sha] = record.slice(0, tab).split(" ");
    const path = record.slice(tab + 1);
    if (mode === "120000" || mode === "160000") continue;
    const served = join(outDir, path.slice("public/".length));
    if (!existsSync(served)) continue;
    if (blobId(readFileSync(served)) === sha) continue;
    writeFileSync(served, execFileSync("git", ["-C", root, "cat-file", "blob", sha], { maxBuffer: 1 << 28 }));
    restored.push(path);
  }
  return restored;
}
