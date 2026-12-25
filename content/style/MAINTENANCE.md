# Maintaining the published style guides

TypeScript has a stable 1.1.0 core, Godot a stable 1.0.1 core, Kotlin a stable 1.0.0 core with an Android TV profile, React + TypeScript a stable 1.1.0 companion, and Rust a stable 1.0.0 core. Their accepted rules are published in `typescript.md`, `godot.md`, `kotlin.md`, `react-typescript.md`, and `rust.md`; metadata drives the human pages, Markdown, JSON, catalog, and discovery entries. JavaScript is stable 1.1.0 through JS029. Python, Swift + SwiftUI, and Dart + Flutter remain finalized stable 1.0.0 guides, accepted through PY035, SW035, and DF035 respectively. Planning is not stored in public content.

Run `npm run format:style` when changing TypeScript code fences, then `npm run check`. The TypeScript checker compiles its examples with the accepted strict flags, checks explicit declaration contracts, tests rejected type operations, and runs executable behavior tests. The Godot release is hard-pinned to Godot 4.7.2; Starter Pack CI verifies its public 25-rule surface and metadata but does not claim to execute Godot without a pinned Godot binary. Project-level Godot enforcement belongs in the target Godot repository as described by G024. The Godot 1.0.1 examples and the G024 script gate were checked by hand against the official Godot 4.7.2 macOS build on 2026-09-25; repeat that check with a real 4.7.2 binary when changing GDScript examples.

Kotlin has 38 accepted rules, with K002 using native `val`/`var` binding semantics. Its companion pure Kotlin examples were compiled with `-Werror` and executed with Kotlin/JVM 1.9.0 on OpenJDK 21.0.11; an incomplete sealed-state consumer was rejected for the intended exhaustiveness diagnostic. This is not an Android build or a claim about a project's newer compiler. The guide's StateFlow fragment and Android/Compose guidance remain explicitly outside that executed core validation. Starter Pack CI checks publication structure and parity, not Kotlin compilation, emulator operation, or physical-device behavior. Project-specific versions and private deliberation are not public guide content.

`npm run verify:style` checks the built stable guide resources, including Rust. `Style guide audit` checks browser reading, clipboard success and denial, mobile overflow, fragment navigation, and hidden internal decision IDs for all published guides. The Kotlin browser case expects 38 rules plus purpose, validation, and reference sections; TypeScript has 26 rules; Godot retains its 25-rule expectation. Rust has 36 rules plus four supporting sections. The workflow runs on pull requests that change the guides, the site code or the audit. When you dispatch it by hand, the optional `verify_live` input also verifies an already owner-approved deployment. The workflow runs with read-only repository permissions and does not deploy or mutate source.

The checker uses the repository's native TypeScript 7 executable for independent type checks. Its syntax-inspection pass uses the pinned `@typescript/typescript6` compatibility API because TypeScript 7.0 does not expose the classic compiler API. This split is deliberate; do not replace the actual compiler check with a parser-only check. The installed lockfile records the precise dependencies.

Guide-example enforcement does not claim that every legacy source file in Starter Pack has migrated to this house style. The React UI and feedback Worker additionally use the complete TypeScript safety baseline, readonly named data contracts, explicit component contracts and an application formatting gate. Workbench and build-script migration is partial; architectural rules and remaining boundary validation require review. The general D025 enforcement contract is tool-agnostic; this repository pins concrete checks for the examples and application.

Example markers are HTML comments and do not appear in the human reading surface. The three D023 module files form one small multi-file example; other blocks are checked independently. Do not convert illustrative route strings into real site paths to satisfy a link checker. Link checks must distinguish actual metadata/Markdown links from source-code examples.

Existing hosting-toolchain dependency debt discovered during the audit is tracked separately in issue #3. A passing guide release is not a blanket security certification of the hosting application.

## How each rule is checked

Every rule carries a "Checked by" line under its heading, so an agent knows which rules a tool decides and which need a reader. The sentences come from the checker, not from the guides: `content/style/checks.json` is the output of `uvx uppercut-style-check --rules --json`, and `node scripts/style-checks.mjs --write` puts each sentence under its rule. `npm run check:style` fails when a line is missing or out of date, or when a rule's number or title differs from the checker's. These lines are not rules and do not change a guide's version.

After a new checker release, export `checks.json` again and run the script. After a rule or an example changes, update the checker first: its tests hold every guide's rule titles and examples (`packages/uppercut-style-check/tests/snapshot_guides.py` in uppercut-labs/py-kit), then release it and export again. The C guide is the exception. Its lines are part of the engine's text in `upstream/c-style.md`, and `uppercut-style-check` is the style checker they name outside the engine.

## Completion and agent authority

When the owner accepts the final outstanding decision for a completed guide and no substantive choices remain, record the guide as finished, stable `1.0.0`, and accepted through its final rule. Do not invent a second guide-level approval gate or leave accepted guidance labeled provisional. Apply the status consistently to the guide, introduction, maintenance record, README, generated machine-readable resources, catalogs, and tests. Stable guides are authoritative for agent use; ordinary future improvements do not make an accepted version unfinished.

Track merge, deployment, live verification, and implementation-specific validation separately. These are delivery or evidence states, not reasons to relabel an accepted guide as in progress. A real unresolved decision must be identified specifically; do not infer approval of choices that have not been made.

## Finalized companion guides

The owner accepted PY-Q01–Q03, SW-Q01–SW-Q02, JS-Q01–JS-Q02, and DF-Q01–DF-Q02 on 2026-10-23. Each accepts the displayed candidate A. All eleven published guides are complete; no guide-level approval remains. Metadata, introductions, raw resources, catalogs, and publication checks must agree. Browser and surface checks verify publication mechanics; implementation-specific validation remains separate.

## React + TypeScript 1.1.0

React + TypeScript is finished and owner-approved: `status: stable`, `version: 1.1.0`, `accepted_through: RX034`. All 34 rules are authoritative alongside TypeScript 1.1.0. RX-Q01 A remains accepted in RX006; there is no further guide-level approval gate. The scoped Next.js profile applies only to Next.js projects.

The guide, introduction, README, human page, Markdown/JSON resources and catalogs share this status. Surface checks require the full rule sequence, matching metadata, no provisional badges, and no stale draft wording. These publication checks do not certify example execution or an application's compliance; implementation review and validation are separate work.

## Rust 1.0.0

Rust is finished and owner-approved: `status: stable`, `version: 1.0.0`, `accepted_through: RS036`. All 36 rules are authoritative. The final RS-Q01 B decision is accepted in RS025, and no additional guide-level approval remains. First-party unsafe may support necessary integration and a demonstrated systems/performance requirement under the stated boundary and verification conditions. The published rationale explains why those needs justify an explicit exception to the normal strictness; it does not treat unsafe as a generic optimization.

`rust.md` and `rust-intro.md` generate `/style/Rust`, its Markdown/JSON resources, catalog and discovery links. The shared renderer removes the `RS` rule prefix from human headings while preserving it in agent-readable source. The stable guide contains 36 numbered rules and four supporting sections. The `companion-style-guide-surfaces.mjs` command verifies finalized companion guides: Rust must be stable, with matching version and full acceptance in JSON/catalog metadata, no provisional badge, and no stale review wording. Browser checks likewise use each guide's declared status.

On 2026-10-22, the nine Rust code fences were checked separately with Rust 1.90.0, edition 2024, rustfmt 1.8.0 (100 columns, style edition 2024), and Clippy 0.1.90. Compilation and lint used warnings as errors, with narrow allowances for standalone unused declarations and the deliberate explicit-unit policy. Twelve executable tests passed; an added unhandled enum variant was rejected with E0004. The 1.0.0 promotion leaves these examples and rules unchanged. This is example-level evidence, not a project MSRV commitment, runtime/FFI certification, or continuous Rust compilation in Starter Pack CI. Repeat an actual Rust check when changing these examples.

## UI text and icons, 1.1.0

The owner's October 31 instruction adds D026, JS029, and RX034: website and application UI uses text and proper icons by default; emoji require an explicit user request. The rules include encoded/generated content and image assets, preserve user-authored/imported content, and require source and rendered review before handoff. TypeScript, JavaScript, and React + TypeScript are stable 1.1.0, accepted through D026, JS029, and RX034. Existing code examples are unchanged.

Keep guide metadata, introductions, README, skill description, generated human/Markdown/JSON resources, catalogs, surface checks, browser heading counts, and the style skill's exact Git blob pins aligned. The public source is authoritative; historical internal reports remain immutable. Publication tests verify the policy reaches reading and agent surfaces, not automatic enforcement in every consuming website.

## C 2.0.0 and C++ 2.0.0

C and C++ are finished and owner-approved: `status: stable`, C `version: 2.0.0` accepted through `C039`, and C++ `version: 2.0.0` accepted through `CPP052`. The owner approved C001–C038 on 2026-12-02 and added C039 on 2026-12-05. C++ 1.0.0 was published on 2026-12-16 before the owner had answered every question; he decided the C++ rules in review rounds on 2026-12-16 and 2026-12-17, and 2.0.0 carries those decisions. C 2.0.0 (2026-12-20) carries his 2026-12-16 decision that a function's brace opens on the same line, and drops the approval line and ticket references that the engine's own guide no longer has.

`c.md` publishes Uppercut Engine's C guide. Its text from "Scope and levels" onward is generated from `upstream/c-style.md`, a copy of the engine's `docs/c-style.md`, with rule headings raised from level three to level two. `node scripts/c-style-upstream.mjs` fails when the two differ; to take a newer engine copy, replace `upstream/c-style.md` and run it with `--write`. Edit the rule text in the engine, never here.

`cpp.md` has 52 numbered rules and 11 supporting sections, and `c.md` has 39 rules and 5 supporting sections. Every C++ example was compiled with GCC 14.4, Clang 21 and the PS2 EE compiler (GCC 15.2) at `-std=c++20 -Wall -Wextra -Werror -pedantic` with exceptions and RTTI off on 2026-12-17, and the legacy menu also as C++11. Behavior checks ran the palette, tile count, effect pool, level parse, configuration rate, plugin header, byte reader, spawn check and enemy pool examples. Starter Pack CI checks publication structure and parity, not C or C++ compilation.
