## Why use this C++ guide?

Uppercut C++ starts from the 39 C rules and keeps them wherever C++ offers no real gain. A C++ feature earns its place when it does something C cannot, such as rejecting a narrowing conversion, running a destructor on every exit or making an empty result impossible to read by accident. Every type, write and owner stays visible to a maintainer or a reader from another language.

## Finished and approved

C++ 1.0.0 is the stable house guide. All 52 rules are accepted and ready for agents to read and apply; no further owner decisions or guide-level approval remain. Each decision that differs from C was made against the owner's own C++ in games, mods, tools and desktop apps.

## How to apply it

The guide covers engine, game and mod code, offline tools and desktop apps. Rules about the simulation tick, allocation during play, original compilers and mod hosts apply where that code exists. Choose one dialect per build target, from a probed C++11 subset on sixth-generation consoles to C++20 on modern targets, and keep the [C guide](/style/C) for every header C can include.
