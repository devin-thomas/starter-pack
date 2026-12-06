// Fetch, check and read the skills distribution artifact (skills-distribution-<version>.tgz) that
// `npm run release -- <version> --publish` attaches to a GitHub release of devin-thomas/skills.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { readTarGz } from "./tar.mjs";

export const SKILLS_REPOSITORY = "devin-thomas/skills";
export const PACKAGE_NAME = "@uppercut-labs/skills";

export const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
/** The id git stores a file under (the file's LF bytes). */
export const blobId = (bytes) => createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");

export function artifactName(version) {
  return `skills-distribution-${version}.tgz`;
}

export function artifactUrl(version) {
  return `https://github.com/${SKILLS_REPOSITORY}/releases/download/v${version}/${artifactName(version)}`;
}

/** The first 64-hex-digit word of a `.sha256` file. */
export function parseChecksumFile(text, label) {
  const match = /^([0-9a-f]{64})(?:\s|$)/i.exec(text.trim());
  if (!match) throw new Error(`${label} does not start with a SHA-256 value`);
  return match[1].toLowerCase();
}

async function download(url) {
  let response;
  try {
    response = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(120_000) });
  } catch (error) {
    throw new Error(`Could not download ${url}: ${error.message}`);
  }
  if (!response.ok) throw new Error(`Could not download ${url}: HTTP ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

/**
 * Get the artifact bytes and the SHA-256 they must have.
 * With `file`, read it from disk (its `.sha256` file beside it, or `expectedSha256`);
 * otherwise download the GitHub release's artifact and its `.sha256` file.
 */
export async function fetchArtifact({ version, file, expectedSha256 }) {
  let bytes;
  let expected = expectedSha256?.toLowerCase();
  let source;
  if (file) {
    bytes = readFileSync(file);
    source = file;
    if (!expected) {
      let text;
      try {
        text = readFileSync(`${file}.sha256`, "utf8");
      } catch {
        throw new Error(`No SHA-256 for ${file}: put the file's .sha256 beside it or pass --sha256 <value>`);
      }
      expected = parseChecksumFile(text, `${file}.sha256`);
    }
  } else {
    const url = artifactUrl(version);
    source = url;
    bytes = await download(url);
    if (!expected) expected = parseChecksumFile((await download(`${url}.sha256`)).toString("utf8"), `${url}.sha256`);
  }
  if (!/^[0-9a-f]{64}$/.test(expected)) throw new Error("The expected SHA-256 is not 64 hexadecimal digits");
  const actual = sha256(bytes);
  if (actual !== expected) {
    throw new Error(`SHA-256 mismatch for ${source}: expected ${expected}, got ${actual}. The artifact was not used.`);
  }
  return { bytes, sha256: actual, source, url: file ? artifactUrl(version) : source };
}

const fail = (message) => {
  throw new Error(`Invalid distribution artifact: ${message}`);
};

function json(entries, path) {
  const entry = entries.get(path);
  if (!entry) fail(`${path} is missing`);
  try {
    return JSON.parse(entry.bytes.toString("utf8"));
  } catch (error) {
    return fail(`${path} is not JSON (${error.message})`);
  }
}

/**
 * Read and cross-check an artifact: every file against `files.json`, the plugin tree against the
 * plugin lock, the hosted folders against the plugin tree, and the catalog against both.
 */
export function readArtifact(bytes, version) {
  const entries = readTarGz(bytes);
  const manifest = json(entries, "files.json");
  if (manifest.schemaVersion !== 1 || manifest.package !== PACKAGE_NAME) fail("files.json is not a schema 1 file list for " + PACKAGE_NAME);
  if (manifest.packageVersion !== version) fail(`it is for ${manifest.packageVersion}, not ${version}`);

  const listed = new Map(manifest.files.map((file) => [file.path, file]));
  if (listed.size !== manifest.files.length) fail("files.json lists a path twice");
  for (const path of entries.keys()) if (path !== "files.json" && !listed.has(path)) fail(`${path} is in the archive but not in files.json`);
  for (const [path, file] of listed) {
    const entry = entries.get(path);
    if (!entry) fail(`${path} is in files.json but not in the archive`);
    if (blobId(entry.bytes) !== file.blob) fail(`${path} does not match its blob id in files.json`);
    if (entry.bytes.length !== file.bytes) fail(`${path} does not match its size in files.json`);
    if (entry.mode !== file.mode) fail(`${path} does not match its mode in files.json`);
  }

  const catalog = json(entries, "catalog/site-catalog.json");
  const install = json(entries, "catalog/install.json");
  const lock = json(entries, "plugin/starterpack.lock.json");
  const bundledIds = json(entries, "plugin/bundled-skill-ids.json");
  if (catalog.schemaVersion !== 1 || catalog.package !== PACKAGE_NAME) fail("site-catalog.json is not a schema 1 catalog");
  if (catalog.packageVersion !== version || install.version !== version || lock.version !== version) fail("the catalog, install and lock files name different versions");
  if (install.package !== PACKAGE_NAME || typeof install.command !== "string") fail("install.json is incomplete");

  const skills = catalog.skills ?? [];
  const ids = skills.map((skill) => skill.id);
  if (new Set(ids).size !== ids.length) fail("the catalog lists a skill id twice");
  if (skills.some((skill) => skill.kind !== "skill")) fail("catalog.skills holds an entry that is not kind skill");
  if (JSON.stringify(bundledIds) !== JSON.stringify(ids)) fail("bundled-skill-ids.json does not equal the catalog skill ids, in order");
  if (JSON.stringify(lock.skills.map((skill) => skill.id)) !== JSON.stringify(ids)) fail("the plugin lock does not list the catalog skills in order");
  const pointers = catalog.pointers ?? [];
  const retired = catalog.retired ?? [];
  if (pointers.some((pointer) => pointer.kind !== "pointer") || retired.some((item) => item.kind !== "retired")) fail("pointer or retired entries have the wrong kind");
  const pointerIds = new Set(pointers.map((pointer) => pointer.id));
  if (pointerIds.size !== pointers.length) fail("the catalog lists a pointer id twice");
  for (const item of retired) if (!pointerIds.has(item.pointer)) fail(`retired ${item.id} names pointer ${item.pointer}, which is not in the catalog`);

  // Plugin files: exactly the lock's files, byte for byte.
  const pluginPaths = [...entries.keys()].filter((path) => path.startsWith("plugin/skills/"));
  const lockPaths = new Set();
  for (const skill of lock.skills) {
    for (const file of skill.files) {
      const path = `plugin/skills/${skill.id}/${file.path}`;
      lockPaths.add(path);
      const entry = entries.get(path);
      if (!entry || blobId(entry.bytes) !== file.gitBlobSha) fail(`${path} does not match the plugin lock`);
    }
  }
  if (pluginPaths.length !== lockPaths.size || pluginPaths.some((path) => !lockPaths.has(path))) fail("plugin/skills holds files the plugin lock does not list");

  // Hosted folders: the current version of each skill is its plugin folder, byte for byte.
  const hostedByFolder = new Map();
  for (const path of entries.keys()) {
    const match = /^hosted\/([^/]+)\/([^/]+)\/(.+)$/.exec(path);
    if (!match) continue;
    const key = `${match[1]}/${match[2]}`;
    if (!hostedByFolder.has(key)) hostedByFolder.set(key, new Map());
    hostedByFolder.get(key).set(match[3], entries.get(path));
  }
  for (const skill of skills) {
    const declared = skill.hostedVersions ?? [];
    for (const hostedVersion of declared) if (!hostedByFolder.has(`${skill.id}/${hostedVersion}`)) fail(`${skill.id} ${hostedVersion} is listed as hosted but has no folder`);
    if (!declared.includes(skill.version)) fail(`${skill.id} ${skill.version} (its current version) is not among its hosted versions`);
    const folder = hostedByFolder.get(`${skill.id}/${skill.version}`);
    const plugin = new Map(lock.skills.find((item) => item.id === skill.id).files.map((file) => [file.path, file.gitBlobSha]));
    if (folder.size !== plugin.size || [...folder].some(([path, entry]) => plugin.get(path) !== blobId(entry.bytes))) {
      fail(`hosted/${skill.id}/${skill.version} differs from plugin/skills/${skill.id}`);
    }
  }
  for (const key of hostedByFolder.keys()) {
    const [id, hostedVersion] = key.split("/");
    const skill = skills.find((item) => item.id === id);
    if (!skill || !(skill.hostedVersions ?? []).includes(hostedVersion)) fail(`hosted/${key} is not listed in the catalog`);
  }

  return { version, entries, catalog, install, lock, bundledIds, hostedByFolder };
}
