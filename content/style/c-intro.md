## Why use this C guide?

Uppercut C was written for Uppercut Engine and retro console games, where a byte, a stack frame and an allocation during play all cost something you can measure. Its rules make every width, owner, write and failure visible on the line where it happens, so a maintainer or a reader from another language can follow the code without running it.

## Finished and approved

C 2.0.0 is the stable house guide. All 39 rules are accepted and ready for agents to read and apply; no further owner decisions or guide-level approval remain. 2.0.0 replaces the 1.0.0 that put a function's brace on its own line: every brace, function included, now opens on the same line (C031). The rule text matches Uppercut Engine's own copy word for word, and a check keeps the two the same.

## How to apply it

The guide targets C23. Its examples use the engine's width aliases from `uce/types.h`; outside the engine, define `u8` through `i64` once in the project's own types header from `<stdint.h>`. Choose a level per project, from Open to Max, and bring older files up to it as they change. C++ follows the [C++ guide](/style/Cpp), which starts from these rules.

## Checking code against it

Each rule says how it is checked. [`uppercut-style-check`](https://pypi.org/project/uppercut-style-check/) decides the ones marked "the style checker" and lists the places where a rule needs a reader's judgment. Run it in a repository with `uvx uppercut-style-check`, or add `--changed` to look only at the lines you changed. A clean run covers those rules alone: the ones marked "review" still need someone to read the code.
