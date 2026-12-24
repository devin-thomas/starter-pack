## Why use TypeScript?

TypeScript is a strong fit when a JavaScript project has enough moving parts that explicit contracts and compiler feedback start paying for themselves. It is especially useful in web apps, React and React Native projects, Node.js services, CLIs, agent tooling, and codebases where several people or agents may touch the same data and APIs.

The value is not that every program needs more syntax. The value is that important assumptions become visible in source and checkable before the code runs. For a tiny one-off script or experiment where that structure would add more friction than protection, plain JavaScript can still be enough.

## UI text and icons

TypeScript 1.1.0 defaults website and application UI to text and proper icons. Add emoji only when the user explicitly requests them; check source and rendered output before handoff.

## Checking code against it

Each rule says how it is checked. [`uppercut-style-check`](https://pypi.org/project/uppercut-style-check/) decides the ones marked "the style checker" and lists the places where a rule needs a reader's judgment. Run it in a repository with `uvx uppercut-style-check`, or add `--changed` to look only at the lines you changed. A clean run covers those rules alone: the ones marked "review" still need someone to read the code.
