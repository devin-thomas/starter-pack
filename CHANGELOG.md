# Changelog

## Unreleased

- **Agent Native 1.5.0.** The Level 4 example, its guide and the Phase 3 lessons use `@uppercut-labs/agent-native` 1.5.0 with `zod` 4.6.7. The example's commands, routes and output are the same.

- **Cappy 2.0.3.** The Cappy page describes the current version: adapters for games outside Godot, recording without OBS, and the check on every finished video. The MCP workshop's two Cappy tool lists were recorded again.

- **Numbered questions in Grill to Build.** Grill to Build 1.4.0 gives every discovery question a permanent number, such as "Question 6", that runs across rounds and is never renumbered. Every question lets you answer in your own words and add a comment, and a comment can override the option you selected. It ships in skills release 2.3.0, which also brings review-page 1.0.1, style 1.2.0, starter-pack 1.2.2 and computer-setup 1.2.2.

- **Other apps.** On the subscription step, Other sits beside None yet. It is for Muse, OpenCode, and apps the list does not name. A short note says some Starter Pack features may not be supported, and to ask your agent as you go. Later steps follow that choice with plain instructions for your own app.

## 2.1.0 (2026-12-08)

Phase 2 and Phase 3 are now guided, one step per page, like Phase 1. Phase 3 is part of the course, and your agent leads you into it when Phase 2 is done.

### Phase 2, step by step

- **One task per page.** Phase 2 walks through your computer agent, bringing your progress, Computer Setup, your private progress repository, connecting your phone and computer, your project idea, building it, putting it online and the final save. Each page has a checklist of what your agent checks, and a finish page.
- **Plan with Grill to Build.** The project step gives you a prompt to copy that carries your idea and asks your agent to plan it with Grill to Build. The interview stops early when your idea is already clear.
- **A private choice for hosting.** Besides Cloudflare and Vercel, a project only for you can run on your computer with Tailscale (Internal). Tailscale Serve gives it a link that opens only on your own devices.

### Phase 3, step by step

- **Part of the course.** After Phase 2, your agent leads you into Phase 3, Make It Agent Native. One verified level finishes it.
- **Choose a level.** Level 1 makes your site easy for agents to find and read. Level 2 is "Run actions & commands": a command or a web API. Level 3 connects your assistant through MCP, and Level 4 is Uppercut Agent Native.
- **Plan it with your agent.** The plan step builds a prompt from your level and your goal, asking your agent for the most useful agent interface. Level 1 starts with Prerender for Agents.
- **Finish.** The Phase 3 finish page has a card for working on your project with Devin at Uppercut Labs.

### Writing

- Pages say what happens and where things are kept, in United States spelling.
- The progress Workbench opens on your phone only over your private Tailscale connection. The Cloudflare Access route is gone.
- Antigravity's command line is called the Antigravity CLI.
- Phase 2 shows Song2Vid and Resample Studio as examples of projects that started small.

### Skills

- starter-pack 1.2.0, computer-setup 1.2.0 and no-useless-copy 1.2.0 match the new course. style 1.1.2, better-ui 1.1.1 and desktop-app 1.0.2 use United States spelling. They ship in skills release 2.1.0.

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
