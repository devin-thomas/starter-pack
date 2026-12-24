---
skill_id: style
updated: 2026-12-24
---

# Style

Apply the finalized coding guide for the language or framework you are working in.

## Use this when

Ask an agent to follow your coding conventions, review a diff, or refactor code to the house style. All eleven guides are finalized: TypeScript, Godot, Kotlin, React + TypeScript, Python, Swift + SwiftUI, JavaScript, Dart + Flutter, Rust, C, and C++.

## How it works

The agent reads the [style catalog](/style), loads the matching guide, and applies its accepted rules. React and JavaScript also use the TypeScript companion. Existing repository instructions and explicit user requirements take precedence. For JavaScript, TypeScript, and React UI, the guides default to text and proper icons; emoji require an explicit user request, with source and rendered output checked before handoff.

The agent runs [`uppercut-style-check`](https://pypi.org/project/uppercut-style-check/), which decides 213 of the 384 rules in full or in part and prints each finding with its file, line and rule number. The agent fixes those until the check is clean, then reads the code for the rules that need judgment and gives a verdict on each. The same command works in CI.

For existing code, the agent refactors to the guide and runs the repository checks. Ask for an audit to get concrete locations and proposed changes without editing. New code follows the matching guide directly.

## Try it

> Use the Style skill to review this diff against the TypeScript guide.

The result lists what the check found, a verdict on each rule that needed a reader, and the suggested changes. [Browse all eleven guides](/style).
