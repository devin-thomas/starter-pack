# Starter Pack

[Starter Pack](https://starter.uppercut-labs.com) is a free course from Uppercut Labs for making and deploying software with your own AI agent. Your agent follows the course with you and keeps your progress in a file you own. There is no Starter Pack account, and the site stores no learner data.

The course has three phases:

1. **Phase 1:** set up an AI app on your phone and the free accounts you need, then make your first working app.
2. **Phase 2:** set up your computer, plan a project with your agent and deploy it.
3. **Phase 3 (optional):** make your software usable by other agents, from a discoverable website up to a full agent-native interface.

## Start the course

Open [starter.uppercut-labs.com](https://starter.uppercut-labs.com) and press **Get Started**. Phase 1 is a series of short pages, one task each. Starter Bot, powered by Claude, answers questions beside every step. At the end you save one progress file and give it to the agent on your computer for Phase 2.

### Claude Code plugin

The `starterpack` plugin bundles the course companion, Computer Setup, Grill to Build, Quick Build and the rest of the public Uppercut Labs skills, plus the read-only Starter Pack MCP server.

```sh
claude plugin marketplace add devin-thomas/starter-pack
claude plugin install starterpack@starterpack
```

Then run `/starterpack:start` to begin or resume the course. In Claude on the web or desktop (paid plans), add the same marketplace under **Customize > Plugins > Add > Add marketplace**.

### Other agents

Any MCP client can connect to `https://starter.uppercut-labs.com/mcp`. It is read-only and needs no sign-in. It answers what each phase requires, what to do next and which skills are available.

An agent with a browser can also walk you through Phase 1 on the site itself. Each step page has a Markdown copy at `/start/<step>.md` that names its questions, and [`/AGENTS.md`](https://starter.uppercut-labs.com/AGENTS.md) explains how.

## Style guides

The site publishes coding style guides your agent can follow: [TypeScript](https://starter.uppercut-labs.com/style/TypeScript), [JavaScript](https://starter.uppercut-labs.com/style/JavaScript), [React + TypeScript](https://starter.uppercut-labs.com/style/React-TypeScript), [Python](https://starter.uppercut-labs.com/style/Python), [Rust](https://starter.uppercut-labs.com/style/Rust), [Swift + SwiftUI](https://starter.uppercut-labs.com/style/Swift-SwiftUI), [Dart + Flutter](https://starter.uppercut-labs.com/style/Dart-Flutter), [Kotlin](https://starter.uppercut-labs.com/style/Kotlin), [Godot](https://starter.uppercut-labs.com/style/Godot), [C](https://starter.uppercut-labs.com/style/C) and [C++](https://starter.uppercut-labs.com/style/Cpp). Each page also has Markdown and JSON versions for agents, for example `/style/TypeScript.md` and `/style/TypeScript.json`, and `/style/catalog.json` lists them all.

## Report a problem

Found a confusing step or something that doesn't work? [Open an issue](https://github.com/devin-thomas/starter-pack/issues/new?template=bug_report.yml) with the page or phase, what you tried, and your device, browser and AI app. Issues are public, so leave out your progress file, conversations, account details and credentials.

For private feedback, feature requests or a project you'd like to share, use the [contact form](https://starter.uppercut-labs.com/contact) or email starter@uppercut-labs.com.

## What's in this repository

| Path | Contents |
| --- | --- |
| `content/` | Course text: phases, lessons, pages, style guides and the requirement registry (`workbench-steps.json`) |
| `public/` | Files served as-is: hosted skills and their numbered releases, startup packets, templates, schemas, brand and interface icons, and setup guides |
| `src/` | The website and its guided Phase 1, Starter Bot, the Cloudflare Worker that serves it, the MCP server, the contact form handler and the Progress Workbench |
| `scripts/` | The site build, content checks, tests and browser checks |
| `skills/`, `commands/`, `.claude-plugin/` | The `starterpack` Claude Code plugin; [STARTERPACK-SOURCES.md](STARTERPACK-SOURCES.md) records where each bundled skill comes from |
| `desktop/` | The Starter Pack desktop app for macOS and Windows: the course in its own window ([desktop/README.md](desktop/README.md)) |

## Run it locally

You need Node.js 24 or newer.

```sh
npm ci
npm run dev
```

`npm run check` runs the tests, the full build and the link and style checks. The build writes every page as HTML, Markdown and JSON into `dist/`, which is not committed. The browser checks (`npm run test:step-ask-browser` and the other `*-browser` scripts) need a built `dist/` and Playwright's Chromium.

A few parts of the repository change in specific ways:

- **Skills** are edited only in [devin-thomas/skills](https://github.com/devin-thomas/skills), including the Starter Pack companion and Computer Setup. After a release there, run `npm run sync-skills -- <version>` on a new branch: it writes the plugin bundle, the lock, the skill catalog (`content/skills/catalog.generated.json`) and the hosted skill folders from that release, and makes one commit. Do not edit a generated file or a file under `public/skills/` or `skills/` here; `npm run check` fails if one differs from the recorded sync. Released numbered folders under `public/skills/<id>/` are never edited. [STARTERPACK-SOURCES.md](STARTERPACK-SOURCES.md) lists what the command writes.
- **Startup packets** in `public/agent/packets/` are named by content hash and kept for learners who already started. After changing any packet source, run `npm run prepare:startup` and commit the new packet with the updated prompt.
- **The plugin bundle** is written by the sync above, which records every bundled file in `starterpack.lock.json`.
- **Starter Bot** reaches Claude through the Uppercut AI Gateway service binding; the site never holds a provider key.

Changes merged to `main` deploy to the live site automatically. Releases are listed in [CHANGELOG.md](CHANGELOG.md).

## License

Copyright (c) 2026 Devin Thomas. All rights reserved. You may read, reference and follow Starter Pack for your own learning. You may not resell, commercially reuse, redistribute or publish a copied or adapted version of the course without written permission. See [LICENSE](LICENSE) for the full terms, including your rights to the projects you build. The source is public, but this is not an open-source project.

## Credits

The site includes a small set of SVG icons from Lucide (ISC and MIT), Lobe Icons (MIT) and Simple Icons (CC0). Provider marks identify their own products. Sources, licenses and file hashes are in [`public/icons/interface`](public/icons/interface) and [`public/icons/brands`](public/icons/brands). Graduation confetti uses [canvas-confetti](https://github.com/catdad/canvas-confetti) (ISC). Starter Bot's "Wait, what?" rule adapts [wait-what](https://github.com/mattpocock/skills) by Matt Pocock (MIT).
