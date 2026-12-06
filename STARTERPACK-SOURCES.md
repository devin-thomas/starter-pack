# starterpack plugin sources

The `starterpack` Claude Code plugin bundles existing public skills. It does not relicense the Starter Pack course or the work of the skills' authors.

Every public skill, including the Starter Pack companion (`starter-pack`) and Computer Setup (`computer-setup`), is edited only in [devin-thomas/skills](https://github.com/devin-thomas/skills). Its release command publishes a distribution artifact, and this repository takes everything it serves and bundles from that artifact. Do not edit a skill file here.

<!-- sync-skills:start -->
The plugin bundles the 35 skills of the `@uppercut-labs/skills` 2.0.0 catalog, taken unmodified from its distribution artifact. `npm run sync-skills -- <version>` rewrites this block, the plugin version, the skill ids in `.claude-plugin/plugin.json` and the lock.

| Source | Skills |
| --- | --- |
| `devin-thomas/skills` | 35 |

Release 2.0.0: [skills-distribution-2.0.0.tgz](https://github.com/devin-thomas/skills/releases/download/v2.0.0/skills-distribution-2.0.0.tgz), SHA-256 `a0c5a1212961a09e5b9d859d40374d6adc35aa9f9f04d68898800c8f337bc44b`.
<!-- sync-skills:end -->

## Take a skills release

After a release of `devin-thomas/skills` is published:

```sh
git switch -c sync-skills-<version>
npm ci
npm run sync-skills -- <version>
npm run check
```

`npm run sync-skills -- <version>` downloads `skills-distribution-<version>.tgz` from the GitHub release, checks its SHA-256, and writes:

- the plugin's `skills/` tree and [`starterpack.lock.json`](starterpack.lock.json);
- the plugin version and `bundledSkillIds` in `.claude-plugin/plugin.json`;
- `content/skills/catalog.generated.json`, the one list of skills, pointer entries and retired ids that the site, `skills.json`, `skills.md` and the MCP `list_skills` tool read;
- `public/skills/<id>/<version>/` and `public/skills/<id>/current/` for each hosted skill, and `public/skills/versions.json`;
- the Computer Setup version in `public/setup/computer-setup.manifest.json`, the Phase 1 startup packet, the block above, and `skills-release.json`, which records the release, the artifact's SHA-256 and a digest of the generated files.

It then makes one commit, `Sync skills <version>`. Open a pull request from that branch. Running it again changes nothing, and `npm run sync-skills -- <version> --verify` checks a checkout against the release without writing.

Version folders already committed under `public/skills/<id>/<version>/` are never edited: the sync stops if the artifact disagrees with one. Page text that is not in a skill, such as the lesson for each skill page, stays hand-written in `content/skills/<id>.md`. The page-only fields of a pointer entry (where it sits on the skills page, its compatibility list) are in `content/skills/overlay.json`, which cannot add or remove an entry.

Its Grill to Build and Quick Build are byte-identical to the copies the site serves at `/skills/grill-to-build/current/` and `/skills/quick-build/current/`. The Phase 2 course rules for planning are in the [Phase 2 planning reference](https://starter.uppercut-labs.com/phases/2/planning), not in a skill. No bundled skill is modified; the `/starterpack:start` command is the only file written for the plugin.

[`starterpack.lock.json`](starterpack.lock.json) records every bundled file by its Git blob hash, the id `git add` stores, so a checkout's line endings do not change it. `npm run check` re-hashes every bundled file against it. Installing the plugin never runs the sync, never updates sources and never installs software.

Each source's license and notices apply as provided in its repository. The Starter Pack [LICENSE](LICENSE) governs the course. The plugin contains no keys, personal progress, private settings or machine-specific paths.
