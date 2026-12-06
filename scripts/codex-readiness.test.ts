import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { instructionPacket, normalizeGeneratedText, renderProse } from "./content";

test("generated text normalizes CRLF and CR to LF for consistent resource bytes", () => {
  assert.equal(normalizeGeneratedText("first\r\nsecond\rthird\n"), "first\nsecond\nthird\n");
});

test("Codex guide heading renders the ChatGPT brand mark as a decorative mask", async () => {
  const rendered = await renderProse("## Build with Codex\n\n## See your progress locally");
  assert.match(rendered, /<h2 id="build-with-codex" class="has-brand-heading-icon">/);
  assert.match(rendered, /brand-icon brand-icon-mask heading-brand-icon" aria-hidden="true"/);
  assert.match(rendered, /mask-image:url\('\/icons\/brands\/chatgpt\.svg'\)/);
  assert.match(rendered, /<span class="heading-label">Build with Codex<\/span><\/h2>/);
  assert.match(rendered, /<h2 id="see-your-progress-locally">See your progress locally<\/h2>/);
  const css = await readFile("src/index.css", "utf8");
  assert.match(css, /\.prose \.has-brand-heading-icon\s*\{[^}]*align-items:\s*center/);
  assert.match(css, /\.prose \.has-brand-heading-icon > \.heading-brand-icon\s*\{[^}]*width:\s*24px;[^}]*height:\s*24px/);
});

test("generated Phase 1 packet includes readiness before the first action", async () => {
  const packet = await instructionPacket();
  const readinessHeading = packet.indexOf("## Codex readiness checkpoint");
  const phaseHeading = packet.indexOf("## Phase 1 guidance");
  assert.notEqual(readinessHeading, -1);
  assert.ok(readinessHeading < phaseHeading);
  assert.match(packet, /Use this check before the first Phase 1 action/);
  assert.match(packet, /conversation host[\s\S]*selected computer harness[\s\S]*target/);
  assert.match(packet, /codex --version/);
  assert.match(packet, /codex login status/);
  assert.match(packet, /use the already available selected harness, prepare or continue computer setup, or defer and keep using the current supported companion/);
  assert.match(packet, /Do not install or start Codex, invoke `codex login`, read credential files, start a session, call a model/);
  assert.doesNotMatch(packet, /\]\(\/(?!\/)|\b(?:href|src)="\/(?!\/)/);
});

test("readiness checkpoints cover milestones and the required scenarios", async () => {
  const guide = await readFile("public/setup/codex-readiness.md", "utf8");
  for (const milestone of [
    "Phase 1 closeout and device/companion handoff",
    "Computer Setup entry and closeout",
    "Phase 2 project planning and the transition to approved implementation",
    "deployment/release and phase closeout",
    "after a material change to host, machine, workspace, permissions, runtime, or authentication",
  ]) assert.ok(guide.includes(milestone), milestone);
  for (const scenario of [
    "Codex is selected and its target is reachable",
    "The conversation is outside Codex but the selected Codex target is reachable",
    "Harness or target is unknown",
    "Phone only, no target access",
    "Codex CLI is missing",
    "CLI is present but sign-in is absent or unknown",
    "Only API-key authentication is available",
    "Machine, workspace, runtime, permission, or authentication changed",
    "The learner already declined",
    "A deferred blocker changes",
    "Phase 1 or a later phase is already complete",
  ]) assert.ok(guide.includes(scenario), scenario);
  assert.match(guide, /An explicit decline remains declined/);
  assert.match(guide, /A deferral can be revisited only when its recorded blocker changes or the learner asks/);
});

test("readiness notes stay nonsecret and older harness records remain schema-valid", async () => {
  const [schemaText, exampleText, guide] = await Promise.all([
    readFile("public/schemas/starter-progress.schema.json", "utf8"),
    readFile("public/artifacts/progress/starter-progress.json", "utf8"),
    readFile("public/setup/codex-readiness.md", "utf8"),
  ]);
  const schema = JSON.parse(schemaText);
  const state = JSON.parse(exampleText);
  const ajv = new Ajv2020();
  addFormats(ajv);
  const validate = ajv.compile(schema);

  // Progress saved before the retired harness experiment was removed must still load.
  state.steps["programmatic-harness"] = {
    status: "deferred",
    notes: ["CLI sign-in status was not checked because the target is unavailable."],
  };
  state.artifacts.programmatic_harness = { attempts: [{ provider: "codex", target: "local", outcome: "declined" }] };
  assert.equal(validate(state), true, JSON.stringify(validate.errors));
  assert.match(guide, /Record readiness as concise nonsecret notes on the `computer-setup` step/);
  assert.match(guide, /Version and sign-in do not prove plan eligibility or model availability/);
  assert.match(guide, /Do not save a machine name, workspace path, account identity, credentials, raw status output, or session ID/);
  assert.doesNotMatch(guide, /programmatic|proof/i);
});

test("readiness guide, skills, version catalog, and setup manifest agree", async () => {
  const versions = JSON.parse(await readFile("public/skills/versions.json", "utf8"));
  const setup = JSON.parse(await readFile("public/setup/computer-setup.manifest.json", "utf8"));
  const skills = JSON.parse(await readFile("content/skills/catalog.generated.json", "utf8"));
  assert.equal(setup.focused_guides.codex_readiness, "https://starter.uppercut-labs.com/setup/codex-readiness.md");
  assert.equal(setup.skill_version, skills.skills.find((item: { id: string }) => item.id === "computer-setup").version);
  for (const skill of versions.skills) {
    const current = await readFile(`public${skill.current}`, "utf8");
    const numbered = await readFile(`public${skill.versioned}`, "utf8");
    assert.equal(current, numbered, `${skill.id} current and numbered skill contents match`);
    // Skills carry no version frontmatter unless their author gave one; the release's version is the catalog's.
    // The two course companions always declare theirs.
    const frontmatter: string = /^---\n([\s\S]*?)\n---/.exec(current)?.[1] ?? "";
    const declared: string | undefined = /^version: (\S+)$/m.exec(frontmatter)?.[1];
    if (declared !== undefined) assert.equal(declared, skill.version, `${skill.id} frontmatter version matches the catalog`);
    if (skill.id === "starter-pack" || skill.id === "computer-setup") assert.ok(declared, `${skill.id} declares its version`);
  }
  for (const id of ["starter-pack", "computer-setup"]) {
    const entry = skills.skills.find((item: { id: string }) => item.id === id);
    const release = versions.skills.find((item: { id: string }) => item.id === id);
    assert.ok(entry && release, `${id} is present in both skill catalogs`);
    assert.equal(entry.version, release.version);
  }
});

test("phone-only and returning learners are not treated as having a computer account or a fresh start", async () => {
  const [skill, phase, packet] = await Promise.all([
    readFile("public/skills/starter-pack/current/SKILL.md", "utf8"),
    readFile("content/phases/1.md", "utf8"),
    instructionPacket(),
  ]);
  assert.match(skill, /Missing pasted progress does not mean the learner is new/);
  assert.match(skill, /ask whether they have a saved record or want help finding it before creating fresh state/);
  assert.match(skill, /do not assume a computer, account, or subscription exists/);
  assert.match(skill, /already using a supported app and can send messages/);
  assert.match(phase, /A computer is not required to begin/);
  assert.ok(packet.includes(skill.trim()), "The fallback packet includes the current companion guidance");
  assert.ok(packet.includes("A computer is not required to begin"));
  assert.match(packet.slice(0, 2000), /A first visit or missing pasted file does not prove the learner has no prior progress/);
  assert.match(packet.slice(0, 2000), /do not claim a new record exists without confirmation/);
  assert.doesNotMatch(phase, /Sign in with the account you use on your computer/);
});
