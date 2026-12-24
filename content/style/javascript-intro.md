## Why use this JavaScript guide?

JavaScript remains executable source while JSDoc and static checking make contracts visible; this guide defines when that tradeoff is appropriate and how to keep it safe.

## Accepted house guide

JavaScript 1.1.0 is the stable house guide. All 29 rules are finished and approved.

## How to apply it

Apply this guide within its stated language and ecosystem scope. Use the companion house guides where relevant, and keep project-specific versions, dependencies, product behavior, and deployment decisions in the target repository.

Website and application UI defaults to text and proper icons. Add emoji only when the user explicitly requests them; check source and rendered output before handoff.

## Checking code against it

Each rule says how it is checked. [`uppercut-style-check`](https://pypi.org/project/uppercut-style-check/) decides the ones marked "the style checker" and lists the places where a rule needs a reader's judgment. Run it in a repository with `uvx uppercut-style-check`, or add `--changed` to look only at the lines you changed. A clean run covers those rules alone: the ones marked "review" still need someone to read the code.
