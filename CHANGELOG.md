# Changelog

## 2.0.0 (2026-12-05)

Starter Pack is now a guided course. Phase 1 is a series of short pages, one task each, with a guide that answers questions beside you. The course text, the skills and the progress file you keep all carry over: your existing progress file still works.

### Phase 1, step by step

- **One task per page.** Phase 1 is seven steps:
  1. your AI subscriptions;
  2. GitHub;
  3. Cloudflare;
  4. Neon;
  5. your instant builder;
  6. make your first app;
  7. put it online (optional).

  Each page has a progress bar, Back and Continue, and a link to the full guide. Your answers stay in your browser.
- **Start from what you already pay for.** The first step asks which AI subscriptions you have, shown with each company's and app's logos: Claude, Grok, Gemini or ChatGPT. It then asks only the questions that decide your route. Every answer is checked against each provider's own pages, which are linked.
- **Make your first app.** The make step is one page with three numbered actions and a link to your builder. It then asks two questions: "What does your app do?" and "Does it work?". If it doesn't work yet, the page shows how to ask your builder for one small fix.
- **Put it online, if you want to.** The online step asks whether you want to put the app on the internet. If you do, it shows your builder's own publish steps, then asks for the link and whether Starter Pack may share it. The link is saved in your progress file. It is sent to Starter Pack only when you tick "Starter Pack may share my app".
- **Graduation.** Finishing Phase 1 shows confetti, unless your device asks for reduced motion, and a short list of what you did. Pick the agent you will use on your computer from the ones your subscriptions include: Claude Code, Grok Bot, Grok Build, Antigravity or Codex. Then save one file to give it. The old links to the "Try it" step now open "Make your first app".

### Starter Bot

- **A guide beside each step.** Starter Bot, powered by Claude, answers questions about the step you are on. It knows the step, the guide and the boxes you have ticked, and it can tick a box for you, with Undo.
- **Written for beginners.** It gives a little context first, uses plain words and explains each technical word the first time. If an answer doesn't land, press **Wait, what?** and it starts again more simply.
- **Built like the best agent products.** The conversation docks beside the step on wide screens and fills the screen on a phone. A line names what it is doing while it works, and Stop ends an answer early. Each answer has Copy, Helpful and Not helpful.

### The progress file explains itself

`starter-progress.json` now opens with plain-language fields:
- `about` and `summary`, for you;
- `for_agents`, which tells any AI agent how to help you and what to do next, including the Phase 2 prompt.

The file records the app you made, its link if you shared one, and the agent you chose for Phase 2.

### Personal agents can drive the site

Every answer on the guided pages is an ordinary labelled control. Each step page has a Markdown copy at `/start/<step>.md` that names its questions. `AGENTS.md` explains how a personal agent with a browser, such as Grok Bot, can walk you through Phase 1.

### Plainer words throughout

- The step cards and the Phase 1 guide are rewritten in plain words, with each technical word explained once.
- The Starter Pack companion skill and Computer Setup carry the same rules for your own agent.

### Design

- **New look.** A new design with a light theme beside the dark default, a site menu, and layouts that hold from a phone to a 4K screen.
- **Logos you recognise.** Links to videos show the YouTube logo, and company and product logos appear wherever an app is named.

### Desktop app

The repository now includes the source of the Starter Pack desktop app for macOS and Windows: the course in its own window.
- **Title bar:** drag the window by its top edge, double-click to maximize, and use Snap on Windows.
- **Full screen:** F11 and Alt+Enter toggle it.
- **Theme:** the app starts dark.

### Examples

The Phase 3 lessons now use real projects: Song2Vid for the command line and the agent-ready site, Perfect Playlist for the HTTP API, and EditBay and Cappy for MCP servers. The earlier command-line example and its `examples/` folder are no longer in this repository.

### Credits

- **Starter Bot's "Wait, what?" rule** adapts [wait-what](https://github.com/mattpocock/skills) by Matt Pocock (MIT).
- **Graduation confetti** uses [canvas-confetti](https://github.com/catdad/canvas-confetti) (ISC).
- **Icons** come from Lucide, Lobe Icons and Simple Icons, as before.
