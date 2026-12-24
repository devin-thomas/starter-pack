## Why use this React + TypeScript guide?

React is a UI framework; this guide applies Devin’s TypeScript ownership and contract rules to components, hooks, effects, browser boundaries, and an optional Next.js profile.

## What is settled and what is not

React + TypeScript 1.1.0 is the stable house guide. All 34 rules are finished and approved, including the React hook-binding exception in RX006. Agents may read and apply the complete guide alongside TypeScript 1.1.0 without further style approval. Keep framework, dependency, and deployment choices specific to the project.

## How to apply it

Use the stable TypeScript, Godot, and Kotlin guides as established precedent where relevant, then apply this guide to React and its scoped Next.js profile. Keep project-specific versions, dependencies, product behavior, and deployment decisions in the target repository.

Website and application UI defaults to text and proper icons. Add emoji only when the user explicitly requests them; check source and rendered output before handoff.

## Checking code against it

Each rule says how it is checked. [`uppercut-style-check`](https://pypi.org/project/uppercut-style-check/) decides the ones marked "the style checker" and lists the places where a rule needs a reader's judgment. Run it in a repository with `uvx uppercut-style-check`, or add `--changed` to look only at the lines you changed. A clean run covers those rules alone: the ones marked "review" still need someone to read the code.
