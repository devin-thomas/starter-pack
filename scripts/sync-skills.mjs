#!/usr/bin/env node
// Bring the site and the starterpack plugin to a published release of devin-thomas/skills.
//
//   npm run sync-skills -- <version> [--no-commit]
//   npm run sync-skills -- <version> --verify
//   npm run sync-skills -- <version> --artifact <file> [--sha256 <value>]   (a local copy of the release file)
//
// It downloads skills-distribution-<version>.tgz from the GitHub release, checks its SHA-256 against the
// release's .sha256 file, and writes the plugin tree, the lock, the plugin version and skill ids, the site
// catalog, the hosted skill folders, the version list, the Computer Setup version and the sources document.
// On a branch (never main) it makes one commit, "Sync skills <version>". Running it again changes nothing.
// --verify writes nothing: it downloads the release again and fails unless this checkout matches it.
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { sync } from "./skills-sync/sync.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const usage = "Usage: npm run sync-skills -- <version> [--verify] [--no-commit] [--artifact <file> [--sha256 <value>]]";

function parse(argv) {
  const options = { commit: true, verify: false };
  const positional = [];
  for (let index = 0; index < argv.length; index++) {
    const argument = argv[index];
    const value = () => {
      const next = argv[++index];
      if (!next || next.startsWith("--")) throw new Error(`${argument} needs a value`);
      return next;
    };
    if (argument === "--verify") options.verify = true;
    else if (argument === "--no-commit") options.commit = false;
    else if (argument === "--artifact") options.file = resolve(value());
    else if (argument === "--sha256") options.expectedSha256 = value();
    else if (argument.startsWith("--")) throw new Error(`Unknown option ${argument}`);
    else positional.push(argument);
  }
  if (positional.length !== 1) throw new Error("Give exactly one skills release version, such as 2.0.0");
  return { ...options, version: positional[0].replace(/^v/, "") };
}

try {
  await sync({ root, ...parse(process.argv.slice(2)) });
} catch (error) {
  console.error(`sync-skills: ${error.message}`);
  console.error(usage);
  process.exitCode = 1;
}
