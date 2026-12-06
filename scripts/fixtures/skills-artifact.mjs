// Builds a small skills distribution artifact for the sync tests: the same layout the skills
// release command writes (plugin/, hosted/, catalog/, files.json), with a few made-up skills.
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";

const blob = (bytes) => createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
const json = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`, "utf8");

function header(path, size, mode) {
  const block = Buffer.alloc(512);
  const octal = (value, length) => value.toString(8).padStart(length - 1, "0");
  block.write(path, 0, 100, "utf8");
  block.write(octal(mode, 8), 100, 8);
  block.write(octal(0, 8), 108, 8);
  block.write(octal(0, 8), 116, 8);
  block.write(octal(size, 12), 124, 12);
  block.write(octal(0, 12), 136, 12);
  block.fill(0x20, 148, 156);
  block.write("0", 156, 1);
  block.write("ustar\0", 257, 6);
  block.write("00", 263, 2);
  let sum = 0;
  for (const byte of block) sum += byte;
  block.write(`${sum.toString(8).padStart(6, "0")}\0 `, 148, 8);
  return block;
}

/** entries: [[path, { bytes, mode?, type? }]]; writes them in the order given. */
export function tarGz(entries) {
  const blocks = [];
  for (const [path, { bytes, mode = "100644", type }] of entries) {
    const block = header(path, bytes.length, mode === "100755" ? 0o755 : 0o644);
    if (type) {
      block.write(type, 156, 1);
      block.fill(0x20, 148, 156);
      let sum = 0;
      for (const byte of block) sum += byte;
      block.write(`${sum.toString(8).padStart(6, "0")}\0 `, 148, 8);
    }
    blocks.push(block, bytes, Buffer.alloc((512 - (bytes.length % 512)) % 512));
  }
  blocks.push(Buffer.alloc(1024));
  return gzipSync(Buffer.concat(blocks), { level: 9 });
}

export const sha256Hex = (bytes) => createHash("sha256").update(bytes).digest("hex");

/**
 * skills: [{ id, version, files: { "SKILL.md": "text" }, hostedOlder?: [{ version, files }] }]
 * Returns { bytes, sha256, entries }.
 */
export function buildArtifact({ version, skills, pointers = [], retired = [], extra = [] }) {
  const entries = new Map();
  const add = (path, bytes, mode = "100644") => entries.set(path, { bytes: Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes, "utf8"), mode });
  const lock = [];
  for (const skill of skills) {
    const files = Object.entries(skill.files);
    for (const [path, text] of files) {
      add(`plugin/skills/${skill.id}/${path}`, text, path.endsWith(".sh") ? "100755" : "100644");
      add(`hosted/${skill.id}/${skill.version}/${path}`, text, path.endsWith(".sh") ? "100755" : "100644");
    }
    for (const older of skill.hostedOlder ?? []) {
      for (const [path, text] of Object.entries(older.files)) add(`hosted/${skill.id}/${older.version}/${path}`, text);
    }
    lock.push({
      id: skill.id,
      source: "devin-thomas/skills",
      revision: `tree-${skill.id}`,
      files: files.map(([path, text]) => ({ path, gitBlobSha: blob(Buffer.from(text, "utf8")) })),
    });
  }
  add("plugin/starterpack.lock.json", json({ schemaVersion: 1, plugin: "starterpack", version, skills: lock }));
  add("plugin/bundled-skill-ids.json", json(skills.map((skill) => skill.id)));
  add("catalog/site-catalog.json", json({
    schemaVersion: 1,
    package: "@uppercut-labs/skills",
    packageVersion: version,
    categories: ["plan", "build"],
    skills: skills.map((skill, index) => ({
      kind: "skill",
      id: skill.id,
      title: skill.id,
      summary: `The ${skill.id} skill.`,
      category: "plan",
      order: index + 1,
      version: skill.version,
      relatedSkills: [],
      prerequisites: [],
      hosted: { current: `/skills/${skill.id}/current/SKILL.md`, versioned: `/skills/${skill.id}/${skill.version}/SKILL.md` },
      hostedVersions: [...(skill.hostedOlder ?? []).map((older) => older.version), skill.version],
    })),
    pointers: pointers.map((pointer) => ({ kind: "pointer", ...pointer })),
    retired: retired.map((item) => ({ kind: "retired", ...item })),
  }));
  add("catalog/install.json", json({ package: "@uppercut-labs/skills", version, command: `npx @uppercut-labs/skills@${version}` }));
  for (const [path, bytes] of extra) add(path, bytes);
  const files = [...entries].sort(([a], [b]) => (a < b ? -1 : 1)).map(([path, { bytes, mode }]) => ({ path, blob: blob(bytes), mode, bytes: bytes.length }));
  add("files.json", json({ schemaVersion: 1, package: "@uppercut-labs/skills", packageVersion: version, files }));
  const ordered = [...entries].sort(([a], [b]) => (a < b ? -1 : 1));
  const bytes = tarGz(ordered);
  return { bytes, sha256: sha256Hex(bytes), entries };
}

export const pointerFixture = {
  id: "cappy",
  title: "Cappy",
  summary: "A capture tool.",
  homepage: "https://cappy.example.com",
  skills: [{ id: "cappy", repository: "uppercut-labs/cappy", path: ".agents/skills/cappy/SKILL.md", dvnSelector: "public/cappy", hostedUrl: null }],
  install: [{ kind: "npm", text: "npm install --global @uppercut-labs/cappy", url: "https://cappy.example.com/install" }],
  replaces: ["old-skill"],
};
