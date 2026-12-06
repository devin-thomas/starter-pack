// Plan, write, verify and commit one sync of the site and plugin to a skills release.
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, rmdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { gitBlobShas } from "../git-blobs.mjs";
import { artifactName, artifactUrl, blobId, fetchArtifact, readArtifact } from "./artifact.mjs";
import {
  CATALOG_FILE, LOCK_FILE, PLUGIN_FILE, RELEASE_FILE, SETUP_MANIFEST_FILE, SOURCES_DOC, VERSIONS_FILE,
  checkSyncedState, hostedSkills, ownedDigest, pluginFile, readJson, readRelease, replaceSourcesBlock,
  setupManifestWithVersion, sourcesBlock, stringify, versionsFile, walkFiles,
} from "./state.mjs";

const SEMVER = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/;

export function parseVersion(version) {
  const match = SEMVER.exec(version ?? "");
  if (!match) throw new Error(`"${version}" is not a version such as 2.0.0`);
  if (Number(match[1]) < 1) throw new Error(`${version} is below 1.0.0`);
  return { numbers: match.slice(1, 4).map(Number), pre: match[4] ?? null };
}

/** Negative, zero or positive, by semver precedence (a prerelease sorts before its release). */
export function compareVersions(left, right) {
  const a = parseVersion(left);
  const b = parseVersion(right);
  for (let index = 0; index < 3; index++) if (a.numbers[index] !== b.numbers[index]) return a.numbers[index] - b.numbers[index];
  if (a.pre === b.pre) return 0;
  if (a.pre === null) return 1;
  if (b.pre === null) return -1;
  const x = a.pre.split(".");
  const y = b.pre.split(".");
  for (let index = 0; index < Math.max(x.length, y.length); index++) {
    if (x[index] === undefined) return -1;
    if (y[index] === undefined) return 1;
    const numeric = /^\d+$/.test(x[index]) && /^\d+$/.test(y[index]);
    if (numeric && Number(x[index]) !== Number(y[index])) return Number(x[index]) - Number(y[index]);
    if (!numeric && x[index] !== y[index]) return x[index] < y[index] ? -1 : 1;
  }
  return 0;
}

const git = (root, ...args) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8", maxBuffer: 1 << 26 }).trim();

function removeStaleFolder(root, folder, keep, deletes) {
  for (const path of walkFiles(root, folder)) if (!keep.has(path)) deletes.add(path);
}

/**
 * Everything a sync writes, as { writes: Map<path, { bytes, mode }>, deletes: Set<path> }.
 * It reads the checkout (for the files it only edits) but changes nothing.
 */
export function plan(root, artifact) {
  const writes = new Map();
  const deletes = new Set();
  const put = (path, bytes, mode = "100644") => writes.set(path, { bytes: Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes, "utf8"), mode });
  const { entries, catalog, install, lock, version } = artifact;
  const frozen = [];

  // The plugin: skills/ is exactly the artifact's plugin tree.
  for (const [path, entry] of entries) if (path.startsWith("plugin/skills/")) put(path.slice("plugin/".length), entry.bytes, entry.mode);
  removeStaleFolder(root, "skills", new Set(writes.keys()), deletes);
  put(LOCK_FILE, entries.get("plugin/starterpack.lock.json").bytes);

  // Hosted folders. A version folder that is already committed is frozen: the artifact must match it.
  for (const [key, files] of artifact.hostedByFolder) {
    const [id, hostedVersion] = key.split("/");
    const folder = `public/skills/${id}/${hostedVersion}`;
    const committed = walkFiles(root, folder).map((path) => path.slice(folder.length + 1));
    if (committed.length > 0) {
      const existing = gitBlobShas(root, committed.map((path) => `${folder}/${path}`));
      const same = committed.length === files.size && committed.every((path, index) => files.has(path) && blobId(files.get(path).bytes) === existing[index]);
      if (!same) frozen.push(folder);
      continue;
    }
    for (const [path, entry] of files) put(`${folder}/${path}`, entry.bytes, entry.mode);
  }
  if (frozen.length > 0) {
    throw new Error(`These version folders are already committed and differ from the artifact, and a committed version is never edited: ${frozen.join(", ")}`);
  }
  for (const skill of hostedSkills(catalog)) {
    const folder = `public/skills/${skill.id}/current`;
    const source = artifact.hostedByFolder.get(`${skill.id}/${skill.version}`);
    for (const [path, entry] of source) put(`${folder}/${path}`, entry.bytes, entry.mode);
    removeStaleFolder(root, folder, new Set(writes.keys()), deletes);
  }

  // Files derived from the catalog.
  const previousVersions = existsSync(join(root, VERSIONS_FILE)) ? readJson(root, VERSIONS_FILE) : undefined;
  put(VERSIONS_FILE, stringify(versionsFile(catalog, previousVersions)));
  put(PLUGIN_FILE, stringify(pluginFile(readJson(root, PLUGIN_FILE), catalog, version)));
  const sources = new Map(lock.skills.map((skill) => [skill.id, skill.source]));
  put(CATALOG_FILE, stringify({ ...catalog, skills: catalog.skills.map((skill) => ({ ...skill, source: sources.get(skill.id) })), install }));
  const computerSetup = catalog.skills.find((skill) => skill.id === "computer-setup");
  if (computerSetup) put(SETUP_MANIFEST_FILE, setupManifestWithVersion(readFileSync(join(root, SETUP_MANIFEST_FILE), "utf8"), computerSetup.version));
  const release = releaseRecord(artifact);
  put(SOURCES_DOC, replaceSourcesBlock(readFileSync(join(root, SOURCES_DOC), "utf8"), sourcesBlock(catalog, release, lock)));
  return { writes, deletes, release };
}

export function releaseRecord(artifact, filesDigest = "0".repeat(64)) {
  return {
    schemaVersion: 1,
    package: artifact.catalog.package,
    version: artifact.version,
    source: "release",
    artifact: { name: artifactName(artifact.version), url: artifactUrl(artifact.version), sha256: artifact.sha256 },
    filesDigest,
  };
}

function apply(root, { writes, deletes }) {
  const paths = [...writes.keys()];
  const existing = paths.filter((path) => existsSync(join(root, path)));
  const current = new Map(existing.map((path, index) => [path, index]));
  const blobs = gitBlobShas(root, existing);
  const changed = [];
  for (const [path, { bytes, mode }] of writes) {
    if (current.has(path) && blobs[current.get(path)] === blobId(bytes)) continue;
    const target = join(root, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, bytes);
    changed.push(path);
  }
  for (const [path, { mode }] of writes) if (process.platform !== "win32") chmodSync(join(root, path), mode === "100755" ? 0o755 : 0o644);
  for (const path of deletes) {
    rmSync(join(root, path), { force: true });
    for (let folder = dirname(join(root, path)); folder.length > root.length; folder = dirname(folder)) {
      if (readdirSync(folder).length > 0) break;
      rmdirSync(folder);
    }
  }
  const written = paths.filter((path) => changed.includes(path));
  const after = gitBlobShas(root, paths);
  paths.forEach((path, index) => {
    if (after[index] !== blobId(writes.get(path).bytes)) throw new Error(`${path} was written but git reads it as different bytes; check the line-ending attributes`);
  });
  return written;
}

/** Throws unless the working tree already holds exactly what `plan` would write. */
export function verifyPlan(root, { writes, deletes, release }) {
  const problems = [];
  const paths = [...writes.keys()].filter((path) => existsSync(join(root, path)));
  const blobs = gitBlobShas(root, paths);
  for (const path of writes.keys()) if (!existsSync(join(root, path))) problems.push(`${path} is missing`);
  paths.forEach((path, index) => {
    if (blobs[index] !== blobId(writes.get(path).bytes)) problems.push(`${path} differs from the release`);
  });
  for (const path of deletes) if (existsSync(join(root, path))) problems.push(`${path} is not in the release`);
  const recorded = readRelease(root);
  const { filesDigest, ...rest } = recorded;
  const { filesDigest: ignored, ...expected } = release;
  if (JSON.stringify(rest) !== JSON.stringify(expected)) problems.push(`${RELEASE_FILE} does not record this release`);
  if (problems.length > 0) throw new Error(problems.slice(0, 20).join("\n"));
}

function runPrepareStartup(root) {
  if (!existsSync(join(root, "node_modules", "tsx"))) throw new Error("Run npm ci first: the sync also refreshes the Phase 1 startup packet with tsx");
  execFileSync(process.execPath, ["--import", "tsx", "scripts/prepare-startup.ts"], { cwd: root, stdio: "inherit" });
}

export async function sync({ root, version, file, expectedSha256, commit = true, verify = false, prepareStartup = true, log = console.log }) {
  parseVersion(version);
  if (!verify) {
    if (git(root, "status", "--porcelain") !== "") throw new Error("The working tree has changes. Sync from a clean checkout of a new branch.");
    if (commit) {
      const branch = git(root, "symbolic-ref", "--quiet", "--short", "HEAD");
      if (branch === "main") throw new Error(`Run the sync on a branch, not main: git switch -c sync-skills-${version}`);
    }
  }
  const previous = existsSync(join(root, RELEASE_FILE)) ? readRelease(root) : undefined;
  if (previous && compareVersions(version, previous.version) < 0) {
    throw new Error(`This checkout is synced to ${previous.version}; it will not go back to ${version}`);
  }
  log(`Reading skills release ${version}${file ? ` from ${file}` : ""}`);
  const fetched = await fetchArtifact({ version, file, expectedSha256 });
  const artifact = { ...readArtifact(fetched.bytes, version), sha256: fetched.sha256 };
  const planned = plan(root, artifact);
  if (verify) {
    verifyPlan(root, planned);
    checkSyncedState(root);
    log(`The checkout matches skills release ${version} (SHA-256 ${fetched.sha256}).`);
    return { changed: false };
  }

  const written = apply(root, planned);
  if (prepareStartup) runPrepareStartup(root);
  const digest = ownedDigest(root, artifact.catalog);
  writeFileSync(join(root, RELEASE_FILE), stringify(releaseRecord(artifact, digest)));

  const paths = ["skills", LOCK_FILE, PLUGIN_FILE, CATALOG_FILE, RELEASE_FILE, SOURCES_DOC, SETUP_MANIFEST_FILE, "public/skills", "public/agent", "public/prompts"];
  git(root, "add", "-A", "--", ...paths.filter((path) => existsSync(join(root, path))));
  const executable = new Set([...planned.writes].filter(([, { mode }]) => mode === "100755").map(([path]) => path));
  const listing = execFileSync("git", ["-C", root, "ls-files", "-s", "-z", "--", "skills", "public/skills"], { encoding: "utf8", maxBuffer: 1 << 26 });
  for (const line of listing.split("\0").filter(Boolean)) {
    const [meta, path] = line.split("\t");
    const mode = meta.split(" ")[0];
    const wanted = planned.writes.has(path) ? (executable.has(path) ? "100755" : "100644") : mode;
    if (mode !== wanted) git(root, "update-index", wanted === "100755" ? "--chmod=+x" : "--chmod=-x", "--", path);
  }
  // The recorded digest must equal what a fresh checkout hashes to, then the tree must match the release.
  checkSyncedState(root);
  verifyPlan(root, planned);
  if (git(root, "status", "--porcelain") === "") {
    log(`Already in sync with skills release ${version}; nothing to commit.`);
    return { changed: false };
  }
  if (!commit) {
    log(`Wrote skills release ${version} (${written.length} files changed); not committed.`);
    return { changed: true };
  }
  const message = `Sync skills ${version}\n\nGenerated by npm run sync-skills -- ${version} from ${artifactUrl(version)}\nSHA-256 ${fetched.sha256}\n`;
  git(root, "commit", "-m", message);
  log(`Committed "Sync skills ${version}" (${git(root, "rev-parse", "--short", "HEAD")}).`);
  return { changed: true };
}
