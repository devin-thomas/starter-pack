import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile, readdir } from "node:fs/promises";
import { Ajv2020 } from "ajv/dist/2020.js";

// The Level 3 workshop cites recorded tools/list snapshots. It does not ship or boot a server.
const folder = "public/examples/mcp-tool-library";
const snapshots = ["editbay-hosted", "cappy-hosted", "cappy-local"] as const;
const [readme, phase3, progressSchema, index, ...loaded] = await Promise.all([
  readFile(`${folder}/README.md`, "utf8"),
  readFile("content/phases/3.md", "utf8"),
  readFile("public/schemas/starter-progress.schema.json", "utf8").then(JSON.parse),
  readFile("public/artifacts/index.md", "utf8"),
  ...snapshots.map((id) => readFile(`${folder}/snapshots/${id}.json`, "utf8").then(JSON.parse)),
]);
const recorded = Object.fromEntries(snapshots.map((id, index) => [id, loaded[index]])) as Record<(typeof snapshots)[number], {
  tools: { name: string; annotations: { readOnlyHint: boolean; destructiveHint: boolean } }[];
  address?: string;
  launch?: string;
  transport: string;
  authentication: string;
  commit: string;
}>;
const level3 = phase3.slice(phase3.indexOf("### Level 3: Connected"), phase3.indexOf("### Level 4"));

function toolSection(id: string): string {
  const start = readme.indexOf(`<!-- tools:${id} -->`);
  const end = readme.indexOf(`<!-- /tools:${id} -->`);
  assert.ok(start >= 0 && end > start, id);
  return readme.slice(start, end);
}

test("the workshop's tool lists match the recorded tools/list snapshots, in order", () => {
  for (const id of snapshots) {
    const rows = [...toolSection(id).matchAll(/^\| `([a-z0-9_]+)` \| (Reads|Acts) \|/gm)];
    assert.deepEqual(rows.map((row) => row[1]), recorded[id].tools.map((tool) => tool.name), id);
    for (const [, name, kind] of rows) {
      const tool = recorded[id].tools.find((item) => item.name === name);
      assert.equal(kind, tool!.annotations.readOnlyHint ? "Reads" : "Acts", `${id}.${name}`);
    }
  }
  assert.deepEqual(recorded["cappy-hosted"].tools.map((tool) => tool.name).sort(), ["read_guide", "read_skill", "search_docs", "setup_cappy"]);
  const clean = recorded["cappy-local"].tools.find((tool) => tool.name === "cappy_clean");
  const remove = recorded["cappy-local"].tools.find((tool) => tool.name === "cappy_delete");
  assert.equal(clean?.annotations.readOnlyHint, true);
  assert.equal(remove?.annotations.readOnlyHint, false);
  assert.equal(remove?.annotations.destructiveHint, true);
});

test("the workshop names each server's address or launch command, transport and authentication from the recorded commits", () => {
  assert.match(readme, /3ba1d7b95984687fba3d09104d2ce79c8281b708/);
  assert.match(readme, /9805b358adf4f7b4836f33fcee614a627371b820/);
  assert.match(readme, /devin-thomas\/editbay/);
  assert.match(readme, /uppercut-labs\/cappy/);
  assert.match(readme, /Apache-2\.0/);
  assert.match(readme, /\bMIT\b/);
  for (const id of snapshots) {
    const server = recorded[id];
    assert.match(readme, new RegExp(server.transport.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), id);
    if (server.address) assert.ok(readme.includes(server.address), server.address);
    if (server.launch) assert.match(readme, /cappy mcp -C/);
  }
  assert.match(readme, /No sign-in or API key/);
  assert.match(readme, /No account or token/);
  assert.match(readme, /obs\.passwordEnv/);
  assert.match(readme, /never comes from a prompt/);
  assert.match(readme, /Streamable HTTP/);
  assert.match(readme, /stdio/);
});

test("the workshop says which tools only read and which act, and that Cappy previews a clean before any delete", () => {
  assert.match(readme, /Which tools read, and which act/);
  assert.match(readme, /\*\*Reads\*\*/);
  assert.match(readme, /\*\*Acts\*\*/);
  assert.match(readme, /cappy_clean` only reads\. It previews a cleanup/);
  assert.match(readme, /preview with `cappy_clean` before any delete/);
  assert.match(readme, /cappy_delete` is a separate tool/);
  assert.match(readme, /confirmDelete/);
  assert.match(readme, /must ask before it records or deletes/);
  assert.match(readme, /get_skill for the skill named video-director/);
});

test("the fictional example server, its file and the artifacts-index listing are gone", async () => {
  await assert.rejects(access(`${folder}/server.mjs`));
  const names = await readdir(folder);
  assert.deepEqual(names.sort(), ["README.md", "snapshots"]);
  const street = "lant" + "ern-street";
  const place = "Lant" + "ern Street";
  assert.doesNotMatch(readme, new RegExp(["server\\.mjs", "8765", street, place, "search_tools"].join("|")));
  assert.doesNotMatch(index, /read-only example server|server\.mjs|mcp-tool-library\/server/);
  assert.match(index, /MCP workshop/);
  assert.match(index, /EditBay's hosted server and Cappy's local server/);
  assert.doesNotMatch(level3, /example server on your computer/);
  assert.match(level3, /https:\/\/editbay\.uppercut-labs\.com\/mcp/);
  assert.match(level3, /Cappy's local server/);
});

test("the recorded verification example fits the agent-mcp progress contract", () => {
  const samples = [...readme.matchAll(/```json\n([\s\S]*?)\n```/g)].map((match) => JSON.parse(match[1]));
  const sample = samples.find((item) => item.interface === "mcp");
  assert.ok(sample, "missing progress example");
  const validate = new Ajv2020({ strict: false }).addSchema({ ...progressSchema, $id: "progress" }).getSchema("progress#/$defs/capabilityVerification")!;
  assert.ok(validate(sample), JSON.stringify(validate.errors));
  assert.equal(sample.expected_output_check, "passed");
  assert.equal(sample.negative_case_check, "passed");
  assert.equal(sample.learner_confirmed, true);
  assert.match(readme, /Practising with EditBay or Cappy does not count on its own/);
});

// Planning and private-repository words, built from parts so this public file never spells them out.
const planningTerms = new RegExp(["S" + "P3-", "walkthrough", "G" + "RILL", "starter-pack-" + "internal", "devin-thomas\\/(?!editbay\\b)"].join("|"));

test("public workshop files carry no planning or private material", () => {
  const allowed = readme.replaceAll("devin-thomas/editbay", "public-editbay-repo");
  for (const [name, body] of [["README.md", allowed], ["Level 3", level3]] as const) {
    assert.doesNotMatch(body, planningTerms, name);
    assert.doesNotMatch(body, /[\w.+-]+@(?!modelcontextprotocol\/)[\w-]+\.[\w.]+/, name);
    assert.doesNotMatch(body, /\bD[Vv][Nn]\b/, name);
    assert.doesNotMatch(body, /dvn\.pw\/(mcp|sign-in|downloads)/, name);
    assert.doesNotMatch(body, /Bearer [A-Za-z0-9]|api[_-]?key\s*[:=]/i, name);
  }
  assert.match(readme, /devin-thomas\/editbay/);
});

test("the Phase 3 Level 3 section points at the workshop and keeps its promises", () => {
  assert.ok(level3.includes("`https://starter.uppercut-labs.com/examples/mcp-tool-library/README.md`"));
  assert.match(level3, /EditBay/);
  assert.match(level3, /does not publish a plugin anywhere/);
  assert.match(level3, /Claude Code or the Codex CLI/);
  assert.match(level3, /\[dvn\]\(https:\/\/dvn\.pw\/\)/);
  assert.match(level3, /public ChatGPT app is not published yet/);
  assert.match(level3, /aria-labelledby="phase-3-dvn-spotlight"/);
  assert.match(level3, /id="phase-3-dvn-spotlight"/);
  assert.doesNotMatch(phase3, /\bpreview\b/i);
});
