// @ts-check
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";

/** @typedef {Readonly<{ id: string, title: string, checked_by: string }>} RuleCheck */

// Each guide says under every rule how it is checked. content/style/checks.json holds those sentences, exported from the
// checker itself: uvx uppercut-style-check --rules --json > content/style/checks.json
// C is left out: its rule text, with its own "Checked by" lines, comes from upstream/c-style.md.
/** @type {string} */
const CHECKS_PATH = "content/style/checks.json";
/** @type {RegExp} */
const RULE = /^## ([A-Z]+\d{3}) — (.+)\n\n(?:Checked by [^\n]+\.\n\n)?/gm;

/**
 * @param {unknown} value
 * @returns {ReadonlyMap<string, readonly RuleCheck[]>}
 */
function parseChecks(value) {
  assert(typeof value === "object" && value !== null, `${CHECKS_PATH}: expected an object of guides`);
  /** @type {[string, readonly RuleCheck[]][]} */
  let guides = [];
  for (const [guide, rules] of Object.entries(value)) {
    assert(Array.isArray(rules), `${CHECKS_PATH}: ${guide} must list its rules`);
    for (const rule of rules) {
      assert(
        [rule?.id, rule?.title, rule?.checked_by].every((/** @type {unknown} */ field) => typeof field === "string"),
        `${CHECKS_PATH}: a rule of ${guide} is missing its id, title or checked_by`,
      );
    }
    guides.push([guide, rules]);
  }
  return new Map(guides);
}

/**
 * The guide with the current sentence under every rule, and nothing else changed.
 * @param {string} guide
 * @param {string} text
 * @param {readonly RuleCheck[]} rules
 * @returns {string}
 */
function withChecks(guide, text, rules) {
  /** @type {string[]} */
  let seen = [];
  /** @type {string} */
  const updated = text.replace(RULE, (/** @type {string} */ _match, /** @type {string} */ id, /** @type {string} */ title) => {
    /** @type {RuleCheck | undefined} */
    const rule = rules[seen.length];
    assert(rule?.id === id && rule.title === title, `${guide}: ${id} "${title}" does not match the checker's rule ${rule?.id} "${rule?.title}"`);
    seen.push(id);
    return `## ${id} — ${title}\n\nChecked by ${rule.checked_by}.\n\n`;
  });
  assert.equal(seen.length, rules.length, `${guide}: the checker lists ${rules.length} rules and the guide has ${seen.length}`);
  return updated;
}

/** @type {boolean} */
const isWriting = process.argv.includes("--write");
/** @type {unknown} */
const raw = JSON.parse(await readFile(CHECKS_PATH, "utf8"));
for (const [guide, rules] of parseChecks(raw)) {
  if (guide === "c") {
    continue;
  }
  /** @type {string} */
  const path = `content/style/${guide}.md`;
  /** @type {string} */
  const text = await readFile(path, "utf8");
  /** @type {string} */
  const expected = withChecks(guide, text, rules);
  if (isWriting) {
    await writeFile(path, expected);
  } else {
    assert.equal(text, expected, `${path}: a "Checked by" line is out of date; run node scripts/style-checks.mjs --write`);
  }
}
console.log(isWriting ? "Wrote how each rule is checked" : "Every rule says how it is checked");
