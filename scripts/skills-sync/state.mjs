// The files `npm run sync-skills` owns, what they must contain, and the check that proves a
// checkout still holds exactly what the last sync wrote. Nothing here reads the network.
import { createHash } from "node:crypto";
import { existsSync, lstatSync, readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { gitBlobShas } from "../git-blobs.mjs";
import { artifactUrl } from "./artifact.mjs";

export const RELEASE_FILE = "skills-release.json";
export const CATALOG_FILE = "content/skills/catalog.generated.json";
export const OVERLAY_FILE = "content/skills/overlay.json";
export const LOCK_FILE = "starterpack.lock.json";
export const PLUGIN_FILE = ".claude-plugin/plugin.json";
export const VERSIONS_FILE = "public/skills/versions.json";
export const SETUP_MANIFEST_FILE = "public/setup/computer-setup.manifest.json";
export const SOURCES_DOC = "STARTERPACK-SOURCES.md";
export const SOURCES_START = "<!-- sync-skills:start -->";
export const SOURCES_END = "<!-- sync-skills:end -->";

export const stringify = (value) => `${JSON.stringify(value, null, 2)}\n`;
export const readJson = (root, path) => JSON.parse(readFileSync(join(root, path), "utf8"));

/** Every file under `dir` (relative to `root`, forward slashes), sorted; refuses links. */
export function walkFiles(root, dir) {
  const base = join(root, dir);
  if (!existsSync(base)) return [];
  const found = [];
  const visit = (absolute) => {
    for (const entry of readdirSync(absolute, { withFileTypes: true })) {
      const next = join(absolute, entry.name);
      const info = lstatSync(next);
      if (info.isSymbolicLink() || !(info.isDirectory() || info.isFile())) throw new Error(`Unsupported entry in ${dir}: ${relative(root, next)}`);
      if (info.isDirectory()) visit(next);
      else found.push(relative(root, next).split(sep).join("/"));
    }
  };
  visit(base);
  return found.sort();
}

/** The catalog skills that have hosted files, in catalog order. */
export function hostedSkills(catalog) {
  return catalog.skills.filter((skill) => (skill.hostedVersions ?? []).length > 0);
}

/** The folders under public/skills that sync-skills keeps equal to the release: current and the catalog version. */
export function hostedFolders(catalog) {
  return hostedSkills(catalog).flatMap((skill) => [`public/skills/${skill.id}/current`, `public/skills/${skill.id}/${skill.version}`]);
}

/** Every file a sync writes in full, found on disk so that a stray extra file shows up too. */
export function ownedFiles(root, catalog) {
  return [
    ...walkFiles(root, "skills"),
    ...(existsSync(join(root, LOCK_FILE)) ? [LOCK_FILE] : []),
    CATALOG_FILE,
    VERSIONS_FILE,
    ...hostedFolders(catalog).flatMap((folder) => walkFiles(root, folder)),
  ].sort();
}

/** SHA-256 over "path<TAB>git blob id" lines of the owned files, hashed the way `git add` stores them. */
export function ownedDigest(root, catalog) {
  const files = ownedFiles(root, catalog);
  const blobs = gitBlobShas(root, files);
  const hash = createHash("sha256");
  files.forEach((file, index) => hash.update(`${file}\t${blobs[index]}\n`));
  return hash.digest("hex");
}

export function versionsFile(catalog, previous) {
  return {
    ...(previous && "current" in previous ? { current: previous.current } : {}),
    skills: hostedSkills(catalog).map((skill) => ({
      id: skill.id,
      version: skill.version,
      current: `/skills/${skill.id}/current/SKILL.md`,
      versioned: `/skills/${skill.id}/${skill.version}/SKILL.md`,
    })),
  };
}

export function pluginFile(plugin, catalog, version) {
  return { ...plugin, version, metadata: { ...plugin.metadata, bundledSkillIds: catalog.skills.map((skill) => skill.id) } };
}

/** The generated block of STARTERPACK-SOURCES.md. */
export function sourcesBlock(catalog, release, lock) {
  const bySource = new Map();
  for (const skill of lock.skills) bySource.set(skill.source, (bySource.get(skill.source) ?? 0) + 1);
  const what = release.artifact
    ? `the ${catalog.skills.length} skills of the \`${catalog.package}\` ${release.version} catalog, taken unmodified from its distribution artifact`
    : `the ${catalog.skills.length} skills committed here before the first sync, taken unmodified (plugin version ${release.version})`;
  const lines = [
    SOURCES_START,
    `The plugin bundles ${what}. \`npm run sync-skills -- <version>\` rewrites this block, the plugin version, the skill ids in \`.claude-plugin/plugin.json\` and the lock.`,
    "",
    "| Source | Skills |",
    "| --- | --- |",
    ...[...bySource].map(([source, count]) => `| \`${source}\` | ${count} |`),
    "",
    release.artifact
      ? `Release ${release.version}: [${release.artifact.name}](${release.artifact.url}), SHA-256 \`${release.artifact.sha256}\`.`
      : `Release ${release.version}: committed here without an artifact; the next sync replaces it with a published one.`,
    SOURCES_END,
  ];
  return lines.join("\n");
}

export function replaceSourcesBlock(document, block) {
  const start = document.indexOf(SOURCES_START);
  const end = document.indexOf(SOURCES_END);
  if (start < 0 || end < start) throw new Error(`${SOURCES_DOC} needs the ${SOURCES_START} and ${SOURCES_END} markers`);
  return document.slice(0, start) + block + document.slice(end + SOURCES_END.length);
}

export function setupManifestWithVersion(text, version) {
  const pattern = /("skill_version"\s*:\s*")[^"]*(")/g;
  if ((text.match(pattern) ?? []).length !== 1) throw new Error(`${SETUP_MANIFEST_FILE} must hold exactly one skill_version`);
  return text.replace(pattern, `$1${version}$2`);
}

const SEMVER = /^(\d+)\.(\d+)\.(\d+)(-[0-9A-Za-z.-]+)?$/;

export function readRelease(root) {
  const release = readJson(root, RELEASE_FILE);
  if (release.schemaVersion !== 1) throw new Error(`${RELEASE_FILE}: unknown schemaVersion`);
  const match = SEMVER.exec(release.version ?? "");
  if (!match || Number(match[1]) < 1) throw new Error(`${RELEASE_FILE}: version must be semver and at least 1.0.0`);
  if (release.artifact === null) {
    if (release.source !== "committed-tree") throw new Error(`${RELEASE_FILE}: a release without an artifact must say source "committed-tree"`);
  } else {
    if (release.source !== "release") throw new Error(`${RELEASE_FILE}: source must be "release" or "committed-tree"`);
    if (!/^[0-9a-f]{64}$/.test(release.artifact?.sha256 ?? "")) throw new Error(`${RELEASE_FILE}: artifact.sha256 is not 64 hexadecimal digits`);
    if (release.artifact.url !== artifactUrl(release.version)) throw new Error(`${RELEASE_FILE}: artifact.url is not the GitHub release file for ${release.version}`);
  }
  if (!/^[0-9a-f]{64}$/.test(release.filesDigest ?? "")) throw new Error(`${RELEASE_FILE}: filesDigest is not 64 hexadecimal digits`);
  return release;
}

/** Throws a message naming the first way the checkout departs from its recorded sync. */
export function checkSyncedState(root) {
  const release = readRelease(root);
  const catalog = readJson(root, CATALOG_FILE);
  const problems = [];
  const expect = (condition, message) => {
    if (!condition) problems.push(message);
  };
  expect(catalog.schemaVersion === 1, `${CATALOG_FILE}: unknown schemaVersion`);
  // A release says one version everywhere. The files committed before the first sync keep the plugin's
  // version beside the installer version the site named at that time.
  if (release.source === "release") expect(catalog.packageVersion === release.version, `${CATALOG_FILE} is for ${catalog.packageVersion}, not the recorded ${release.version}`);
  expect(catalog.install?.version === catalog.packageVersion, `${CATALOG_FILE} install version ${catalog.install?.version} differs from its package version ${catalog.packageVersion}`);
  const ids = catalog.skills.map((skill) => skill.id);
  expect(new Set(ids).size === ids.length, `${CATALOG_FILE} lists a skill twice`);

  const plugin = readJson(root, PLUGIN_FILE);
  expect(plugin.version === release.version, `${PLUGIN_FILE} says ${plugin.version}, not ${release.version}`);
  expect(JSON.stringify(plugin.metadata?.bundledSkillIds) === JSON.stringify(ids), `${PLUGIN_FILE} bundledSkillIds differ from the catalog skills`);
  const lock = readJson(root, LOCK_FILE);
  expect(lock.version === release.version, `${LOCK_FILE} is for ${lock.version}, not ${release.version}`);
  expect(JSON.stringify(lock.skills.map((skill) => skill.id)) === JSON.stringify(ids), `${LOCK_FILE} skills differ from the catalog skills`);

  const versions = readJson(root, VERSIONS_FILE);
  expect(JSON.stringify(versions) === JSON.stringify(versionsFile(catalog, versions)), `${VERSIONS_FILE} differs from what the catalog generates`);
  const setup = readFileSync(join(root, SETUP_MANIFEST_FILE), "utf8");
  const computerSetup = catalog.skills.find((skill) => skill.id === "computer-setup");
  expect(!computerSetup || /"skill_version"\s*:\s*"([^"]*)"/.exec(setup)?.[1] === computerSetup.version, `${SETUP_MANIFEST_FILE} skill_version is not Computer Setup ${computerSetup?.version}`);
  const document = readFileSync(join(root, SOURCES_DOC), "utf8");
  expect(document.includes(sourcesBlock(catalog, release, lock)), `${SOURCES_DOC} has a generated block that differs from the release`);

  // Hosted folders: the catalog version, the current alias and the plugin copy are one set of bytes.
  for (const skill of hostedSkills(catalog)) {
    const plugged = new Map(lock.skills.find((item) => item.id === skill.id)?.files.map((file) => [file.path, file.gitBlobSha]) ?? []);
    for (const folder of [`public/skills/${skill.id}/current`, `public/skills/${skill.id}/${skill.version}`]) {
      const files = walkFiles(root, folder).map((path) => path.slice(folder.length + 1));
      const blobs = gitBlobShas(root, files.map((path) => `${folder}/${path}`));
      const same = files.length === plugged.size && files.every((path, index) => plugged.get(path) === blobs[index]);
      expect(same, `${folder} is not the same files as skills/${skill.id}`);
    }
  }
  expect(ownedDigest(root, catalog) === release.filesDigest, `Generated files were edited by hand: their digest differs from ${RELEASE_FILE}. Change the skill in devin-thomas/skills and run npm run sync-skills -- <version>`);
  if (problems.length > 0) throw new Error(problems.join("\n"));
  return { release, catalog, lock, plugin };
}
