## Why use this C++ guide?

Uppercut C++ starts from the 39 C rules and keeps them wherever C++ offers no real gain. A C++ feature earns its place when it does something C cannot, such as rejecting a narrowing conversion, running a destructor on every exit or making an empty result impossible to read by accident. Every type, write and owner stays visible to a maintainer or a reader from another language.

## Finished and approved

C++ 2.0.0 is the stable house guide. All 52 rules are accepted and ready for agents to read and apply; no further owner decisions or guide-level approval remain. The owner made each decision that differs from C against compiled examples and measured costs. 2.0.0 replaces the 1.0.0 that was published before his review: functions open their brace on the same line, exceptions are off in all first-party C++, and a value crosses a call by value only when it fits in the smallest target pointer.

## How to apply it

The guide covers engine, game and mod code, offline tools and desktop apps. Rules about the simulation tick, allocation during play, original compilers and mod hosts apply where that code exists. Choose one dialect per build target, from a probed C++11 subset on sixth-generation consoles to C++20 on modern targets, and keep the [C guide](/style/C) for every header C can include.

## Checking code against it

Each rule says how it is checked. [`uppercut-style-check`](https://pypi.org/project/uppercut-style-check/) decides the ones marked "the style checker" and lists the places where a rule needs a reader's judgment. Run it in a repository with `uvx uppercut-style-check`, or add `--changed` to look only at the lines you changed. A clean run covers those rules alone: the ones marked "review" still need someone to read the code.
