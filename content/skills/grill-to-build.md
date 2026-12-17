---
skill_id: grill-to-build
updated: 2026-12-05
---

# Grill to Build

Turn a rough idea into an implementation-ready build pack through focused discovery, synchronized artifacts, an explicit specification, ordered tickets, and a list of every step only you can take.

## Use this when

You have an idea for a product, feature, migration, or architecture change and want to resolve uncertainty before writing code. Grill to Build is designed for projects that need more discovery than Quick Build provides — when the scope, domain, or integration surface is large enough that jumping straight to implementation would waste effort.

It is also the standard way to plan a Starter Pack Phase 2 project, explained for beginners: your agent asks about what the app should do and explains the technical ideas, rather than quizzing you about frameworks. The course rules for that are on the [Phase 2 planning page](/phases/2/planning). For a small app you want scoped in one conversation, you can ask for Quick Build instead.

## How it works

Grill to Build maintains a small set of living artifacts and runs a structured pipeline:

1. **Extract the raw idea** — Inspects your repository and request to pull out everything already known: problem, user, platform, constraints, technology preferences, and existing decisions. Initializes only missing discovery artifacts.

2. **Grill high-impact uncertainty** — Asks approximately 3-4 short questions per round, prioritized by downstream impact. Covers product boundaries, domain semantics, data integrity, user workflow, persistence, external dependencies, and destructive behavior. Stops once remaining decisions are inexpensive and reversible. Default budget: no more than 5 rounds or 20 total questions. Every question has a permanent number written into its text, such as "Question 6", that runs across all rounds and is never renumbered. Every question also lets you answer in your own words and add a comment, and a comment can override the option you selected.

3. **Close discovery** — Confirms that the important entities, lifecycle behavior, required data, platform boundaries, and edge cases are understood. Restates the agreed project.

4. **Write the specification** — Generates a SPEC.md from the accepted discovery artifacts. Makes behavior observable and testable. Does not introduce new product decisions while writing it.

5. **Decompose tickets** — Creates ordered ticket files with a stable prefix, each containing a goal, concrete scope, observable acceptance criteria, and dependencies. Prefers vertical increments over file-level chores.

6. **Scout prerequisites** — Before any ticket starts, reads every ticket and checks, without changing anything, what each one needs from outside the repository: tools, files, accounts, access, devices, approvals. Whatever the agent can supply goes into the ticket. Whatever only you can do, such as signing in, granting access, paying, approving a release or testing on your phone, becomes a **human action** named against the ticket that needs it. Every ticket gets a Human actions section, and the stage ends by telling you where the tickets are and which ones will need you. You can do the early ones right away, or leave each until its ticket.

7. **Build and feed back** — When implementation is requested, starts from the first ticket. Before each ticket starts, the agent raises any human action it still needs, then carries on with tickets that don't depend on it. It routes new information deliberately: requirements update PROJECT.md and SPEC, architectural decisions update ADR, future ideas go to Ideas.md, and implementation details leave product artifacts alone.

### The artifacts

- **PROJECT.md** — Living project brief: scope, agreed rules, discovery progress, open questions, and the system model
- **GLOSSARY.md** — The project's canonical terms only, created once the first term is settled
- **ADR.md** — Append-only record of consequential decisions (accepted, rejected, proposed, superseded)
- **Ideas.md** — Valuable work deliberately deferred from current scope
- **SPEC.md** — Implementation contract, created only after discovery stabilizes
- **tickets/*.md** — Ordered work units, created only after the specification stabilizes, each with a Human actions section
- **PREREQUISITES.md** — What each ticket needs from outside the repository, and every human action with its ticket, timing and where to do it

## Diagram format is a contract

Grill to Build keeps its living model in Markdown/Mermaid unless you choose another format, such as Graphviz DOT, Figma/FigJam, Excalidraw, diagrams.net, or no diagram. It does not open with a format question. An explicit choice is binding for the workflow.

The agent must **not** substitute an AI-generated raster image for the selected diagram format. Image generation is used only when you explicitly choose generated imagery as the diagram source or output method.

For Excalidraw specifically, the workflow creates an editable native Excalidraw scene through a supported authoring path or SDK. If you request a PNG or SVG preview, that preview is rendered or exported **from the Excalidraw scene**. “Excalidraw to PNG” therefore means native scene first, rendered preview second — not an image-model imitation of Excalidraw.

If the selected authoring path is unavailable, the agent should say so and use only the allowed fallback (normally Markdown/Mermaid unless you forbid it). It must not silently switch to image generation.

### Chat tools and harness tools are different

A diagram option can be available in one place and unavailable in another. Grill to Build should distinguish:

- **Chat-native tools** — integrations and renderers available directly to the conversational agent.
- **Harness/local tools** — CLIs and libraries available where the agent can execute code.

The agent should inspect what it actually has before recommending a format. It should weigh speed, deterministic output, editability, portability, and collaboration needs rather than defaulting to the most elaborate integration.

For system and architecture diagrams, **Graphviz DOT → SVG (+ optional PNG)** is a strong fast-path when Graphviz is available locally: DOT remains the editable, diffable source; SVG is the canonical rendered visual; PNG is convenient for previews. Mermaid, Excalidraw, diagrams.net, authored SVG, and Figma/FigJam remain valid choices when they better fit the user's preference and available tooling.

## Inputs

- **A rough idea** — the product, feature, or architecture change you want to build
- **Answers to discovery questions** — your decisions about scope, behavior, and boundaries
- **Approval** — confirmation of the specification before tickets and implementation begin

## Outputs

- A synchronized set of PROJECT, GLOSSARY, ADR, Ideas, SPEC, and ticket artifacts
- An implementation-ready build pack with testable acceptance criteria
- A list of the human actions the build will need from you, by ticket, so nothing stalls halfway through
- A ubiquitous vocabulary used consistently across all artifacts and code

## Prerequisites

None for standalone use. Works with any existing repository layout.

## Installation and use

Grill to Build is available as an agent skill. Point your agent at the canonical source:

```text
Read the Grill to Build skill and help me plan [your idea].
```

You can request just discovery, the full build pack, or discovery through implementation. The skill runs only the requested stages.

## Example

> "I want to build a recipe management app that imports recipes from URLs, organizes them into collections, and generates shopping lists."

The agent extracts known facts from the request, then grills through rounds: What is a recipe's lifecycle? Can recipes belong to multiple collections? How are ingredient quantities normalized? What happens when a URL cannot be parsed? After five rounds, the remaining open questions are reversible details. It writes the specification and decomposes ordered tickets (schema and models first, then import, collections, shopping list generation, and error handling). The prerequisite scout then finds that the deployment ticket needs you to sign in to a hosting account and that the final ticket needs you to check the app on your phone; it names both tickets in its handoff, and the build pack is ready for implementation.
