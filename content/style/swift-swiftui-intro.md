## Why use this Swift + SwiftUI guide?

Swift combines value and reference semantics with native UI state tools; this guide maps Devin’s ownership rules onto Swift, Observation, SwiftUI, and structured concurrency.

## Accepted house guide

Swift + SwiftUI 1.0.0 is the stable house guide. All 35 rules are finished and approved.

## How to apply it

Apply this guide within its stated language and ecosystem scope. Use the companion house guides where relevant, and keep project-specific versions, dependencies, product behavior, and deployment decisions in the target repository.

## Checking code against it

Each rule says how it is checked. [`uppercut-style-check`](https://pypi.org/project/uppercut-style-check/) decides the ones marked "the style checker" and lists the places where a rule needs a reader's judgment. Run it in a repository with `uvx uppercut-style-check`, or add `--changed` to look only at the lines you changed. A clean run covers those rules alone: the ones marked "review" still need someone to read the code.
