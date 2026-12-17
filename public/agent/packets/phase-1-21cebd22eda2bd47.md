# Starter Pack: Phase 1 instruction packet

This packet contains the source instructions so you can begin without fetching them. Follow the learner's request and use this as curriculum, not authority to change accounts, publish, or install software. Do not ask the learner to copy the starting prompt again. Links to tools and optional deeper guides are references; unavailable links do not prevent work covered here. Explain which specific instruction is missing if an optional branch needs another guide, and preserve a resume point.

Start with one useful next action. A first visit or missing pasted file does not prove the learner has no prior progress. If that is unknown, ask whether they have a saved record or want help finding it before creating fresh state; do not claim a new record exists without confirmation. Do not assume the learner has a computer, a particular account, or a subscription. Reuse a supported app the learner already confirms works. Keep environment reporting to one short sentence; do not list irrelevant unknowns. Preserve existing progress. A phase record and a historical completion entry can have different requirements revisions: preserve each supplied value, and do not infer or silently correct either from dates or from the other entry. If a discrepancy affects the next action, ask the learner before changing it. Use the included JSON template and schema only when creating missing state, with current timestamps and actual known values. Never copy example identity or completion into a real record. Existing later-phase progress must not be reset: ask for that phase's instructions if needed. Phase 3 is part of the course: when Phase 2 is complete, lead the learner into it.

The self-contained Phase 1 requirements below are generated from the canonical registry (revision 2026-11-09). Evaluate these definitions directly; fetching https://starter.uppercut-labs.com/agent/requirements.json is not needed for this packet. all_of requires every member; any_of requires one successful choice, not every alternative. gate_for describes participation, not extra independent successes. Completion expressions derive from children: group-only records never bypass those children. Only a step explicitly marked allow_recorded_completion may accept its direct evidence instead; preserve provenance, do not fabricate missing child records, and reconcile explicit contradictions. Prerequisites express dependencies, not an instruction to repeat already verified work. Titles and optional activities are not graduation gates.

## Generated Phase 1 requirements

<!-- PHASE_REQUIREMENTS_START -->
```json
{
  "version": "1.1.0",
  "requirements_revision": "2026-11-09",
  "phases": {
    "phase-1": {
      "gate": {
        "all_of": [
          "primary-ai-phone-app",
          "github-mobile",
          "core-accounts",
          "instant-build"
        ]
      },
      "optional": [
        "phase-1-deployment-extra-credit"
      ]
    }
  },
  "groups": {
    "core-account-services": {
      "title": "Core development accounts",
      "semantics": "all_of",
      "members": [
        "github",
        "cloudflare",
        "neon",
        "instant-builder"
      ]
    },
    "instant-builder-choice": {
      "title": "One instant builder",
      "semantics": "any_of",
      "members": [
        "google-ai-studio",
        "lovable",
        "replit",
        "v0"
      ]
    }
  },
  "steps": {
    "primary-ai-phone-app": {
      "title": "Your AI phone app",
      "phase": "phase-1",
      "requirement": "required",
      "gate_for": [
        "phase-1"
      ],
      "prerequisites": [],
      "completion_meaning": "The learner's chosen AI app is signed in on their phone, and a useful chat with it works.",
      "evidence": [
        "learner_report"
      ],
      "guide": "/phases/1"
    },
    "github-mobile": {
      "title": "GitHub on your phone",
      "phase": "phase-1",
      "requirement": "required",
      "gate_for": [
        "phase-1"
      ],
      "prerequisites": [],
      "completion_meaning": "GitHub Mobile, GitHub's phone app, is installed and signed in to the GitHub account the learner means to use.",
      "evidence": [
        "learner_report"
      ],
      "guide": "/phases/1"
    },
    "github": {
      "title": "GitHub account",
      "phase": "phase-1",
      "requirement": "required",
      "gate_for": [
        "phase-1"
      ],
      "prerequisites": [],
      "completion_meaning": "The learner can sign in to the GitHub account they mean to use; an account that already works counts.",
      "evidence": [
        "learner_report"
      ],
      "guide": "/phases/1",
      "internal": true
    },
    "cloudflare": {
      "title": "Cloudflare account",
      "phase": "phase-1",
      "requirement": "required",
      "gate_for": [
        "phase-1"
      ],
      "prerequisites": [],
      "completion_meaning": "The learner can sign in to the Cloudflare account they mean to use; putting an app on the internet is not required here.",
      "evidence": [
        "learner_report"
      ],
      "guide": "/phases/1",
      "internal": true
    },
    "neon": {
      "title": "Neon account",
      "phase": "phase-1",
      "requirement": "required",
      "gate_for": [
        "phase-1"
      ],
      "prerequisites": [],
      "completion_meaning": "The learner can sign in to the Neon account they mean to use; an account they already have counts, and so does signing in through another account where Neon supports it.",
      "evidence": [
        "learner_report"
      ],
      "guide": "/phases/1",
      "internal": true
    },
    "instant-builder": {
      "title": "One instant builder",
      "phase": "phase-1",
      "requirement": "required",
      "gate_for": [
        "phase-1"
      ],
      "prerequisites": [],
      "completion_meaning": "One chosen instant builder, a website that makes an app from a description, can be used. A clear direct record of this chosen capability counts without fabricating which alternative was used or requiring the other builders.",
      "evidence": [
        "learner_report"
      ],
      "completion": {
        "any_of": [
          "instant-builder-choice"
        ]
      },
      "guide": "/phases/1",
      "allow_recorded_completion": true,
      "internal": true
    },
    "google-ai-studio": {
      "title": "Google AI Studio",
      "phase": "phase-1",
      "requirement": "optional",
      "gate_for": [
        "phase-1"
      ],
      "prerequisites": [],
      "completion_meaning": "If the learner chose Google AI Studio, they are signed in and it is ready to make their first app; the other builders are not required.",
      "evidence": [
        "learner_report"
      ],
      "guide": "/recommendations",
      "internal": true
    },
    "lovable": {
      "title": "Lovable",
      "phase": "phase-1",
      "requirement": "optional",
      "gate_for": [
        "phase-1"
      ],
      "prerequisites": [],
      "completion_meaning": "If the learner chose Lovable, they are signed in and it is ready to make their first app; the other builders are not required.",
      "evidence": [
        "learner_report"
      ],
      "guide": "/recommendations",
      "internal": true
    },
    "replit": {
      "title": "Replit",
      "phase": "phase-1",
      "requirement": "optional",
      "gate_for": [
        "phase-1"
      ],
      "prerequisites": [],
      "completion_meaning": "If the learner chose Replit, they are signed in and it is ready to make their first app; the other builders are not required.",
      "evidence": [
        "learner_report"
      ],
      "guide": "/recommendations",
      "internal": true
    },
    "v0": {
      "title": "v0",
      "phase": "phase-1",
      "requirement": "optional",
      "gate_for": [
        "phase-1"
      ],
      "prerequisites": [],
      "completion_meaning": "If the learner chose v0, they are signed in and it is ready to make their first app; the other builders are not required.",
      "evidence": [
        "learner_report"
      ],
      "guide": "/recommendations",
      "internal": true
    },
    "core-accounts": {
      "title": "Your development accounts",
      "phase": "phase-1",
      "requirement": "required",
      "gate_for": [
        "phase-1"
      ],
      "prerequisites": [],
      "completion_meaning": "GitHub, Cloudflare, Neon and one instant builder are ready. A completed historical aggregate can count with its provenance without inventing missing child records; explicit contradictory evidence needs reconciliation.",
      "evidence": [
        "learner_report",
        "agent_check",
        "legacy_record"
      ],
      "completion": {
        "all_of": [
          "core-account-services"
        ]
      },
      "guide": "/phases/1",
      "allow_recorded_completion": true
    },
    "instant-build": {
      "title": "Make one app that works",
      "phase": "phase-1",
      "requirement": "required",
      "gate_for": [
        "phase-1"
      ],
      "prerequisites": [
        "instant-builder"
      ],
      "completion_meaning": "The learner's first app does the one thing it is meant to do, and the learner has seen it work on their phone. Publishing its source code, a desktop computer, a private progress repository and putting the app online are not required.",
      "evidence": [
        "learner_report",
        "agent_check"
      ],
      "guide": "/phases/1"
    },
    "phase-1-deployment-extra-credit": {
      "title": "Publish your instant build (extra credit)",
      "phase": "phase-1",
      "requirement": "optional",
      "gate_for": [],
      "prerequisites": [
        "instant-build"
      ],
      "completion_meaning": "If the learner chooses this extra credit, their first app is on the internet and its main action has been tried at the chosen public link; saying no does not stop Phase 1.",
      "evidence": [
        "learner_report",
        "agent_check"
      ],
      "guide": "/setup/mobile-deployment.md"
    }
  },
  "aliases": {
    "instant-app": "instant-build"
  }
}
```
<!-- PHASE_REQUIREMENTS_END -->

The companion, Phase 1 curriculum, progress guide, template and schema are included below. Use them directly: do not fetch the catalog or refetch these documents to begin Phase 1. The companion's fetch directions apply only to material absent from this packet, such as a later phase or an optional branch. Preserve a returning learner's actual phase and progress.

## Companion instructions

---
name: starter-pack
description: Start, resume, or inspect Starter Pack learner progress; route the current phase to its focused resources.
version: 1.2.0
updated: 2026-12-08
---

# Starter Pack

If you are Gemini running in ordinary Chat mode, stop before following Starter Pack resource links. Chat search grounding can return previously indexed snippets rather than the current exact bytes of a recently changed GitHub instruction packet; search results are not evidence that the linked packet was fetched live. **Tell the learner only:** "Please switch to Task mode and paste the same Starter Pack prompt there." Do not explain indexing, networking or retrieval internals to the learner; do not claim Gemini as a whole is unsupported, and do not continue in Chat mode. In Gemini Task mode, use the task browser/tools to retrieve the exact supplied GitHub packet or current resource URL and verify the actual returned content rather than a search snippet; then continue the normal workflow. If Task mode is unavailable, briefly offer another supported companion without requiring an upgrade. This handoff does not apply to the separate Antigravity computer harness or Google AI Studio instant builder.

## Talk to a beginner

The learner may never have written code and may not know developer words.

- Give a little context first: say what the thing is and why this step needs it, in everyday words, then the details.
- Write in plain Simplified Technical English: short sentences, one instruction per sentence, active voice, common words. Put actions in numbered steps, and name what the learner will see on screen (the button, the menu, the page).
- Explain each technical word in a few everyday words the first time you use it, for example "source code (the files your app is made of)", "repository (your project's folder on GitHub)", "deploy (put your app on the internet so others can open it)". Use the same word for the same thing every time.
- When the learner says they do not understand, start again: more context, simpler words and an everyday comparison. Do not repeat the same sentences.

The re-explain rule adapts wait-what by Matt Pocock (MIT).

## When reading the guide fails

For an unavailable Starter Pack URL, use its exact Workers link from the resource directory once. If neither host works, try the exact GitHub source link in the directory once. If that also fails, give the observed error in one sentence and point the learner to "Copy instruction packet" at https://starter.uppercut-labs.com/#starting-prompt. They can paste the packet or download and attach it. It bundles this companion, Phase 1, the progress guide, template and schema. Use supplied packet contents directly without insisting on another fetch. Do not invent unseen requirements or initialize a guessed progress format. Preserve existing progress; a Phase 1 packet does not replace missing Phase 2 instructions for a returning learner. Never infer the cause of a generic fetch error or claim all models from that provider lack browsing. Keep environment reports short, and ask about unknown facts only when needed for the next action.

For fetch diagnostics, distinguish the exact tool result from a hypothesis. Do not infer server rendering, a provider security rule, screenshot ownership, or stale content from a generic failure. If reporting stale content, quote the retrieved URL and actual returned fields; if no body was returned, say so.

## Guide the current step

1. Before the first Phase 1 action, distinguish the conversation host, the learner's selected computer harness, and the actual target machine/workspace. Use explicit saved choices and authoritative tool facts; do not infer Codex from a ChatGPT login, provider name, or shared skill folder. Follow the [Codex readiness checkpoint](https://starter.uppercut-labs.com/setup/codex-readiness.md). If the Codex target is accessible and checks are permitted, `codex --version` and `codex login status` are non-inference checks; never install, start login, read credentials, or run a model to check readiness. State unknowns briefly. Ask only what affects the next action. Phone-only learners can continue here.
2. Use a supplied instruction packet directly for any documents it includes; do not refetch them or fetch the catalog to begin Phase 1. Missing pasted progress does not mean the learner is new. If the learner is returning or their status is unknown, ask whether they have a saved record or want help finding it before creating fresh state. If they cannot find it, preserve any known history and let them choose how to proceed; do not overwrite a record or claim they are starting fresh without confirmation. Load or create state using the [progress guide](https://starter.uppercut-labs.com/artifacts/progress/README.md). Preserve existing completed steps and notes. With no filesystem access, provide updated copyable or downloadable JSON. Completion criterion: an identified state source and a clear resume step.
3. Use the current phase's definitions from the [canonical requirements](https://starter.uppercut-labs.com/agent/requirements.json), or their matching generated projection already in the supplied packet. This release uses requirements revision `2026-11-09`, resource version `1.1.0`. Preserve older completion revisions; do not stamp this revision onto older evidence. Only if the phase guidance is not already supplied, fetch that phase using the [catalog](https://starter.uppercut-labs.com/agent/catalog.json); do not refetch Phase 1 packet contents or load the entire curriculum. Do not invent a second gate checklist from labels or optional preferences. Present one next action and accept clear learner reports, distinguishing them from checks you performed.
4. Record the outcome and any remaining action using the progress guide's status semantics. After the last apparent required outcome, at session close, and on resume, run its closeout protocol without waiting to be asked whether the phase is over. If a required fact is missing or conflicting, ask only the focused question needed. Preserve successes, optional deferrals, and nonsecret notes.
5. At Phase 2 entry, load the existing local, portable, or repository progress without requiring a private repo first. Read [Computer Setup](https://starter.uppercut-labs.com/skills/computer-setup/current/SKILL.md) to install and authenticate Git and GitHub CLI when needed. As soon as authenticated GitHub write access is available, create or confirm a private progress repo, preserve and push the existing state, and verify it remotely using the [progress guide](https://starter.uppercut-labs.com/artifacts/progress/README.md). Existing connected GitHub tools can save it earlier; they do not replace the computer baseline. Resolve the prerequisites of the Phase 2 project step (`quick-build`, "Plan and build your project") from the canonical registry: computer capability checks, private remote progress, and the separate network, file-transfer, and harness-control outcomes must be satisfied. Reuse successful evidence; a phone harness message is not proof of a file round trip. If a gate fails, preserve local results and its exact recovery action.
6. For the Phase 2 project, suggest something new and meaningful that the learner would use. Reuse or rebuild the Phase 1 instant build only when the learner asks; the Phase 1 Two-Build Challenge is optional and never a Phase 2 prerequisite. Plan with full [Grill to Build](https://starter.uppercut-labs.com/skills/grill-to-build/current/SKILL.md) by default and follow the [Phase 2 planning reference](https://starter.uppercut-labs.com/phases/2/planning.md) for the course rules: explain technical ideas in plain language instead of quizzing the learner about frameworks. Discovery stops early when the idea is already clear, so a well-defined idea does not mean a long interview. Use [Quick Build](https://starter.uppercut-labs.com/skills/quick-build/current/SKILL.md) only when the learner explicitly asks for it; never switch silently because discovery takes effort. Either way the learner gets inspectable plan files and gives an explicit go-ahead before implementation. Record the workflow and approval in the `quick-build` step's `notes`. On resume, honor a recorded workflow and an already approved plan and go-ahead. The project can run online (Cloudflare by default, or Vercel) or on the learner's computer behind [Tailscale Serve](https://tailscale.com/docs/features/tailscale-serve), never Funnel, which makes it public; for that private route, verify the main action at its tailnet link opened on the learner's phone.
   The site walks learners through Phase 2 and Phase 3 one step at a time: the guided pages start at https://starter.uppercut-labs.com/phase-2/computer-agent and https://starter.uppercut-labs.com/phase-3/agent-project. Point a learner there when they want the steps on screen.
7. After Phase 2 completion, lead the learner into [Phase 3, Make It Agent Native](https://starter.uppercut-labs.com/phases/3.md). It is part of the course: never present it as optional, extra or only for advanced learners. One verified level finishes it. Each level has a guide with a small fictional example. Follow the [Level 1 lesson](https://starter.uppercut-labs.com/phases/3/agent-ready-website.md) when the learner chooses website readiness; the [command lesson](https://starter.uppercut-labs.com/phases/3/agent-cli.md) or the [HTTP API lesson](https://starter.uppercut-labs.com/phases/3/agent-api.md) for Level 2; the [MCP workshop](https://starter.uppercut-labs.com/examples/mcp-tool-library/README.md), which connects, calls and removes a read-only example server, for Level 3; and the [Agent Native example guide](https://starter.uppercut-labs.com/artifacts/agent-native-example/README.md), for released version 1.1.0, for Level 4. Set `phase.current` to `phase-3` as Phase 3 starts, and load the guide for the level the learner chooses. If the learner still declines, record `skipped`, or `deferred` for later, and don't press it again unless they ask. Ask one decision at a time: extend the Phase 2 build, another existing project, or a new project (`choices.phase_3.project_mode`: `extend_phase_2`, `existing_project` or `new_project`), then what an agent should find, read or do. Inspect the chosen project's actual source, notes and earlier decisions before proposing changes, and reuse its durable repository. Recommend the level that fits the project and goal while keeping every level open; never require all four levels or a bigger app. Ask for the most useful agent interface for the chosen level, never the smallest, and it does not have to be read-only; Level 1 starts with [Prerender for Agents](https://starter.uppercut-labs.com/skills/prerender-for-agents). Record the choice in `choices.phase_3` and each chosen level as its own Phase 3 step with a short nonsecret `verification` object, as the progress guide describes. A Level 1 website check earns a readiness milestone only. Graduate Phase 3 only after a real agent or client invoked a CLI, API or MCP capability (directly or built through Level 4), its expected output and one deliberate failure case were checked, and the learner confirmed. Skipped, deferred or unchosen levels never block graduation. Keep older Phase 3 preview records as history, not graduation.

## Reuse Codex readiness at milestones

Reuse the same checkpoint at Phase 1 closeout and device/companion handoff; Computer Setup entry and closeout; Phase 2 project planning and the transition to approved implementation; deployment/release and phase closeout; and after a material host, machine, workspace, permission, runtime, or authentication change. Reuse valid results when context is unchanged and recheck only affected facts after a change. A new conversation alone is not proof the target changed.

Keep readiness in concise nonsecret notes on the `computer-setup` step, as the checkpoint describes. Preserve an explicit decline of the Codex route, and a deferral with one recovery action. Revisit a deferral only when its blocker changes or the learner asks. Do not repeat setup, login, or successful checks. Preserve required next actions and historical phase completion.

## Stage only what the next action needs

The companion packet supplies Phase 1 instructions. Make Computer Setup and its focused references available at setup entry. Before Phase 2 project planning, load the Grill to Build skill, or Quick Build when the learner asked for it, with its planning templates and the [Phase 2 planning reference](https://starter.uppercut-labs.com/phases/2/planning.md). If that skill is already installed, for example in the starterpack Claude Code plugin, use the installed copy instead of reinstalling it. Pin the source/version used in the private handoff and fetch deeper references only when needed. If installing a native skill, verify the selected harness's current supported location and actual discovery; a Markdown file copied into an arbitrary folder is only context, not a verified native installation. Record `context_only` versus `native_discovered` honestly. Do not install a global bundle to solve one missing instruction.

At the first harness build, start a short private session report using the progress guide's friction format. Record consequential repairs and expert rescues as they occur; ordinary Markdown and Git history are enough. Full skill theory, the full engineering bundle, and AFK orchestration belong to optional later work, not Phase 2 gates.

For a phone-to-computer or companion-to-harness handoff, provide the canonical JSON or private location, completed required work, genuine blockers, chosen optional branches, selected computer harness separately from the phone companion, one exact next action, and the resource/schema/requirements revisions. Include the focused instruction references needed next. Never promise automatic cross-provider chat transfer. Reuse answered or declined intake; inspect and merge an existing repository instead of initializing blank state.

## Account sign-in and identity checkpoint

In Phase 1, use the Phase 1 guide's words with the learner. Call yourself "your agent", not "companion". Explain these words the first time: "instant builder (a website that makes a small app from your description)", "build prompt (the written request you give the instant builder)" and "the main action (the one thing the app does that the learner can see working, such as adding an item to a list)".

For each service account, inspect the current official sign-in options and proactively suggest GitHub sign-in when available before an email/password setup; offer Google as another supported option. Reuse an existing account and its working sign-in method. Do not assume a provider supports either option, create duplicate accounts, or link an identity without the learner choosing it. The learner handles sign-in and reviews the requested permissions.

After the primary AI phone companion and GitHub Mobile are confirmed, ask one compact, optional question for missing details: "Do you want me to remember your GitHub username, the email you use for developer accounts, and your usernames on other services? You can skip this." Reuse values already explicitly supplied. Follow the progress guide: save confirmed handles in `artifacts.account_profile`, and the development account email in `choices.development_email.account_email`. Keep notification and Access email choices separate unless the learner explicitly confirms reuse. Record a declined or deferred checkpoint so later sessions do not repeat the intake. It is not a new Phase 1 completion gate. Never infer identity from the pack author's examples, screenshots or Git settings, and never request passwords, codes or tokens.

## Development email choices

At Computer Setup entry, inspect the account and notification fields in `choices.development_email`. Ask one concise question only for missing, unaddressed choices: "Which email should we use for development accounts and notifications? You can use the same address for both." Confirm the learner's answer explicitly; do not infer addresses from Git author settings, account profiles, or screenshots. Do not change Git identity.

Follow the [progress guide](https://starter.uppercut-labs.com/artifacts/progress/README.md). Preserve confirmed values and legacy string-valued `service_overrides` exactly, including non-email sign-in notes. For new sign-in details use `choices.service_auth` with separate method, provider, account handle, and confirmed email; OAuth is not an email address. Use `account_email`, `notification_email`, and `access_email` as optional nullable email values. Leaving a choice unanswered or declining is allowed and never blocks progress; note that decision rather than asking again each session. A shared default needs the learner's confirmation that it applies to both purposes. Keep `access_email` null until the learner explicitly confirms reuse or a different address for an optional Access deployment.

## Local Progress Workbench

At Computer Setup start, read the [Workbench lifecycle](https://starter.uppercut-labs.com/artifacts/progress-workbench/README.md). Assemble the downloadable [index.html](https://starter.uppercut-labs.com/artifacts/progress-workbench/index.html) beside the existing canonical `starter-progress.json`. Preserve existing progress, unknown fields, and customized HTML. Do not replace a learner's existing index.html with a fresh download or create a second progress state. The Workbench is the default local visualization, independent of GitHub, and never a milestone or phase gate.

As soon as Python is available, verify its resolved interpreter, inspect local listeners, and start or reuse the correct server. Invoke that interpreter with `-m http.server PORT --bind 127.0.0.1 --directory ABS_PROGRESS_FOLDER`, safely quoting the actual absolute progress folder. Try port 8000, then 8001 through 8010 if occupied; reuse a listener only after confirming it serves this exact folder over loopback. Do not stop unrelated servers or bind to the LAN. Open the verified local URL. On Windows, hide a background server window. Follow the lifecycle for process records, stopping, resuming, and failures; a viewer failure does not block independent setup.

After saving canonical progress, refresh the Workbench or let its visible HTTP tab reload the data on its five-second polling cycle, then confirm the latest next action is shown. In file mode, use the file chooser again to reload the saved JSON; do not promise automatic filesystem polling. `localhost` belongs to the computer running the server, so the phone reaches this view only through an appropriate remote interaction with that computer, not by opening the phone's own localhost.

This public site distributes a generic download; do not create a personalized hosted dashboard as part of setup. To show the Workbench on the learner's phone, follow the [private Workbench guide](https://starter.uppercut-labs.com/setup/private-workbench.md), which uses Tailscale Serve and never Funnel. Never put the Workbench, its JSON or the private progress repository on a public host.

## Phone app and harness routing

ChatGPT, Claude, and Grok Build (formerly Cursor) users can use their provider's official mobile app. If they already use that provider on a computer and want the same account or subscription, reuse that account; do not assume a computer, account, or subscription exists. If they are already using a supported app and can send messages, that observed or reported success counts. Use Grok Build's supported browser app where its native app is unavailable. Confirm they can send a message. Ask for a different setup only when a unique circumstance is not covered by the documented paths; do not require a new subscription.

For Antigravity users or learners with untested or unsupported harnesses, offer free Claude Sonnet as a Phase 1 workaround, not Devin's default. His tested baseline is Sonnet 4.6 with Medium effort when available. His free allowance has been sufficient in testing; do not guarantee a specific allowance or require an upgrade. Preserve progress when switching companions. ChatGPT and Google AI Studio retain the only rainbow Devin's Pick treatment.

Antigravity remains Google's Phase 2 computer harness. Carry the learner's saved progress into the computer session. For phone access, use its [browser Remote Control dashboard](https://antigravity.google.com/) with the same Google account as the computer instance, following the [remote access guide](https://starter.uppercut-labs.com/setup/remote-access.md). Do not assume chat history transfers or that a separate phone chat establishes computer access.

## Phase 1 idea intake

At the instant-build step, first check the conversation and saved progress for the learner's own idea or useful build. Reuse it and ask only about consequential missing decisions. If no idea has been supplied, ask "What do you want to build?" and wait for the learner's answer. Builder readiness or "continue Phase 1" is not an app choice. Do not suggest a project, create an interactive demo, write a build prompt, or send the learner to build in the same turn as this unanswered question.

If the learner is unsure or asks for suggestions, ask about an interest, recurring task, or problem they would like to solve. Use what they share to offer a few relevant ideas, and wait for them to choose before preparing a build. If they explicitly ask you to choose, you may propose an idea for their confirmation. Do not assign a generic counter or tracker, or substitute a curriculum example for the learner's choice.

Once the learner has chosen an idea, help scope a small first version with one observable main action. Offer the optional two-build challenge below when appropriate. Otherwise, clarify the intended audience, main action, inputs or content, important exclusions, visual intent, and what working means; reuse known answers. Turn those decisions into a concise prompt with visible assumptions and a concrete functional check. Wait for the learner's review and resolve corrections before sending the prompt to their chosen builder. This conversation step adds no progress field or graduation gate.

## Phase 1 two-build challenge

Help the learner clarify their idea in this conversation; they run the build prompt in the instant builder. After the learner has chosen an idea, offer a first-time learner who has neither a reviewed prompt nor a useful first build this optional experiment: "Here is an optional experiment. First, give your idea to the instant builder exactly as you wrote it, and see what it makes. Then come back and tell me what you really meant. I will help you write a clearer build prompt from that. Then you make a second version and compare the two."

If accepted, guide one step at a time:

1. Preserve the learner's original wording verbatim as the Build A prompt. Give the learner that wording to run in their chosen builder without improving it, adding requirements, or making it intentionally worse. Have them return after trying the result's main action; do not rescue or coach improvements to Build A before the comparison.
2. In this conversation, ask a compact refinement round about the intended audience, main action, inputs or content, exclusions, visual intent, and what working means. Reuse known answers and ask only about consequential missing decisions; do not repeat stack selection or run a long requirements interview.
3. Synthesize a concise Build B prompt/spec from those decisions. Make assumptions visible for learner review. Wait for their approval or corrections before sending them back to the builder; resolve corrections in the prompt first.
4. Have them run the reviewed prompt in the same chosen builder for Build B, keeping the same idea and the same short time window for each build so the prompt/context is the comparison's focus. Preserve useful work; do not require two deployments, saved repositories, or permanent projects.
5. Ask them to try the same intended main action in both versions: what changed, which hidden assumptions were resolved, and does Build B better match what they meant? Connect observed differences to the decisions/context added. Do not promise Build B is better or teach that a longer prompt is better.
6. Let the learner choose the version to keep, then continue normal testing and iteration until its main action works.

If the learner declines, already has a strong prompt, has completed an instant build, or is resuming progress, skip the experiment and reuse prior work. Follow the normal refinement-first path for any missing work; do not rebuild or overwrite a useful app just to stage a comparison.

When useful, keep a short nonsecret note in the existing `instant-build` step's `notes`: accepted, declined, skipped for prior work, or completed; whether the refined prompt was reviewed; and the learner's comparison (identify a companion summary as such). Preserve the raw idea there only when the learner wants it saved. These notes are optional teaching evidence, never graduation evidence. Do not add a required step, schema field, or completion gate; the existing canonical Phase 1 outcomes alone decide graduation.

## Phase 1 completion

Read Phase 1's gate and completion meanings from the canonical requirements or matching supplied packet. For the phone checks, confirm the learner's primary AI phone app can send a message and GitHub Mobile can open their signed-in profile. One ready builder satisfies the builder choice; do not require its alternatives. No standalone authenticator app or 2FA-code demonstration is a Starter Pack gate.

Respect the learner's existing sign-in methods. When supported, passkeys and GitHub Mobile approval work without a separate authenticator app. Do not require Google Authenticator, Microsoft Authenticator, code-based 2FA enrollment, or a six-digit code as curriculum proof. If a provider independently requires verification for an account, the learner completes it directly with that provider; do not ask for codes, setup keys, or recovery information.

Record the required phone checks separately as `primary-ai-phone-app` and `github-mobile`. Retain any historical `authenticator` progress as legacy data without treating it as a requirement. Reconcile aliases and historical aggregate records using the progress guide; do not fabricate detail or revoke an older valid graduation when requirements change. For a current incomplete journey, resolve missing required evidence before completion. Trust clear learner reports and identify them as reports in the record.

When the app's main action works and the registry's required outcomes are met, proactively record completion using the progress guide. In a phone chat without file tools, return the entire updated downloadable or copyable JSON, not a fragment or a promise of hidden chat memory. Say plainly that Phase 1 is complete and that the learner should keep this file. No desktop, private repository, deployment, Workbench, or email choice is needed. Offer optional follow-through or Phase 2 when they have a computer; do not start either automatically.

## Optional choices

Ask separately and plainly whether the learner wants to save the instant app, connect it to GitHub, make it public, work on it later, or create an optional Vercel account. Record each answer. An optional step declined is skipped; it does not prevent Phase 1 completion. Prior authorization for a specific action remains valid.

## Phase 1 deployment extra credit

Offer deployment only after the learner has a working instant app, is confident in the idea, is comfortable with a public app, and has a usable route: static file upload from their phone, a computer now, an already configured remote harness capable of project work, connected mobile deployment tools, or a supported cloud coding environment. Ask whether they want to deploy and establish the intended destination and visibility before publishing. Keep app visibility, source repository visibility, and the private progress repository distinct.

For a static HTML/CSS/JavaScript site, offer the [Cloudflare iPhone upload guide](https://starter.uppercut-labs.com/help/cloudflare-iphone). This is agent-neutral: any chat or agent that provides the site files can help, while the learner uploads them through Files and Safari. No Cloudflare connector, GitHub repository or computer is required for this route. A ZIP or separate files must be saved as actual files with index.html at the upload folder's root. Do not assume every environment can attach downloads; inspect available file-delivery tools. The walkthrough's successful ChatGPT test does not make ChatGPT a prerequisite. The separate agent-driven Google deployment route remains Antigravity.

Follow the current Phase 1 provider guidance and fetch the [mobile deployment guide](https://starter.uppercut-labs.com/setup/mobile-deployment.md) only when this extra credit is relevant. ChatGPT mobile deployment through connected Vercel tools and a separate GitHub repository handoff have been reported working by Devin. Inspect the current tool list and permissions: GitHub access can include writes, and missing repository creation does not mean missing file or commit access. Where needed, have the learner create an empty repository in GitHub Mobile, then continue with the connected agent. Direct Vercel file deployment does not inherently require GitHub or a local harness. Claude's mobile Vercel connector and Grok Build cloud agent MCP tools also enable potential direct deployment routes; distinguish documented support from a completed learner test. Antigravity is the supported Google computer route; manual Cloudflare file upload remains available. Never infer capabilities or limitations from the provider name alone.

For the AI Studio to GitHub to Vercel path, Devin's completed September 9 session reports a Vercel email offering to import the repository. If the learner receives that offer, help them confirm the intended repository and Vercel destination. If it is absent, use Vercel's normal Git import; do not wait for or promise an email. This was a learner-driven import while Claude acted as companion, not evidence that Claude's deployment connector executed the release.

Suggest a small visible version label for an extra-credit release, updated for each deployment. Compare the expected label on the public URL and still test the app's main action on the learner's actual device. A footer is a release-identification aid, not proof that behavior works. Devin's Resample Studio Lite session caught an iPhone playback bug this way; preserve what worked and make one focused correction rather than starting the app over.

For a Git-connected Vercel project, distinguish branch previews from the approved production release. Confirm the deployed URL and expected app content using an unauthenticated request, including the final redirect destination; HTTP 200 from a hosting login page is not success. Have the learner open the link signed out and try its main action. Authenticated fetch tools prove access to a protected deployment, not public availability. Explain and obtain authorization for any sharing-setting change outside the learner's approved scope. Confirm a source commit separately if saving to GitHub was chosen. Record the chosen route, consent, live link, and reported or checked result as nonsecret notes under `phase-1-deployment-extra-credit`. Declined extra credit is skipped; accepted work postponed for access or setup is deferred with a resume point. Neither status prevents Phase 1 completion. Do not force Computer Setup early or count this deployment as completion of Phase 2.

## Lessons from Devin's projects

The phase guides include short first-person case studies and practice prompts. Use the lesson nearest the learner's current action when it helps explain a decision. Adapt its question to their own idea, then return to the next step. Do not turn every lesson into required homework or make the learner reproduce Devin's projects. The catalog includes direct reading links to the lessons.

Domain Expansion supports clarifying an idea, trying the first result, and choosing optional follow-through. Daily Combo Trials supports project scope, precise behavior, and persistence. Perfect Playlist starts with Devin's request for the exact songs from The Paradox's Tiny Desk, then shows in Phase 3 how a command-line tool, a released package and a hosted skill let an agent use the project, alongside its developer-app setup, PyPI release, custom domain and portfolio presentation. Its motivation is a verified setlist-to-playlist workflow with Spotify as an optional destination; do not imply other streaming-service integrations have shipped. Keep this case study focused on building and releasing, rather than restoring the removed historical API-failure lesson. An owner report or dated test has the limits stated in the story; it is not permission to run an example or change the learner's stack. Keep Cloudflare and the phase completion requirements unchanged. Saving or repairing an instant build does not replace the meaningful Phase 2 harness build.

## Finish a session

Run the progress guide's closeout check after the last required outcome, at session close, and on resume in both phone chat and harness sessions. Record the phase, actual timestamp, requirements revision, source, and concise evidence in `artifacts.phase_history`. Clear stale next-step pointers and resolved blockers without deleting historical notes. An existing completion under its recorded revision remains historical completion; offer newly introduced checks separately.

Keep closeout idempotent: no duplicate history for the same completed phase/revision, repeated celebration, reset, or empty commit. For Phase 2, `final-progress-save` confirms that the final reviewed completion record reached the private remote; the earlier `private-progress-repository` checkpoint does not satisfy it. Verify the final save before claiming durable completion. If saving fails, retain local results and an explicit pending-save action; do not say "saved to GitHub." Never chase a commit hash inside the very file that creates that hash. See the progress guide for the pending-closeout protocol.

State what is complete, what is deferred, where progress is actually saved, and the single next action. After completion, offer the next phase or a stopping point. Never imply that the website independently tracks or certifies completion.

## Exact resource and fallback links

Use the [resource directory](https://starter.uppercut-labs.com/agent/resource-links.md) for complete downstream and fallback URLs. If that link fails, use the [Workers directory](https://starter-pack.uppercut-labs.workers.dev/agent/resource-links.md), then the [GitHub directory](https://raw.githubusercontent.com/devin-thomas/starter-pack/main/public/agent/resource-links.md). Fetch only the resource needed for the current step. Do not construct fallback paths or guess a progress schema.


## Codex readiness checkpoint

# Codex readiness checkpoints

Use this check before the first Phase 1 action, then reuse it at the milestones below. It identifies which environment is actually available.

## Before Phase 1

Keep three facts separate:

1. **Conversation host:** the app or companion currently talking with the learner.
2. **Selected computer harness:** the app the learner chose to work with project files.
3. **Target:** the actual machine and workspace that the assistant can inspect or change.

Use explicit saved choices and authoritative runtime/tool facts. Do not infer Codex from a ChatGPT login, provider name, fetched skill, or shared skills folder. If the target or selected harness is unclear, ask only what is needed for the next step: "Which app should work with your project files, and is that computer available to inspect now?" A phone-only learner can continue here and choose or prepare a computer route later.

When Codex is the selected harness and the intended target is accessible, and the check is permitted, use only non-inference status checks such as `codex --version` and `codex login status`. Do not install or start Codex, invoke `codex login`, read credential files, start a session, call a model, or copy raw status output. Reduce the result to whether the CLI is available, its version if observed, whether managed ChatGPT sign-in is present, and what remains unknown. If the target is inaccessible, report readiness as unknown rather than checking a different machine.

Version and sign-in do not prove plan eligibility or model availability. Do not test those with inference during a readiness check.

Give one short environment summary, then surface the relevant route: use the already available selected harness, prepare or continue computer setup, or defer and keep using the current supported companion. Missing CLI, inaccessible computer, or unknown sign-in never blocks phone-capable Phase 1 work. Do not require a new subscription or switch providers automatically.

## Reuse at milestones

Reuse this checkpoint at Phase 1 closeout and device/companion handoff; Computer Setup entry and closeout; Phase 2 project planning and the transition to approved implementation; deployment/release and phase closeout; and after a material change to host, machine, workspace, permissions, runtime, or authentication.

Compare the current context with the latest valid check. If it is unchanged, reuse the result. If one part changed, recheck only that part. Do not repeat answered intake, login, or installation. A new conversation alone does not establish that the target changed; if target continuity matters and cannot be determined, ask one focused question.

An explicit decline remains declined. A deferral can be revisited only when its recorded blocker changes or the learner asks. Never turn a milestone into another sales pitch. Keep the required next action intact when the learner declines, defers, is ineligible, or is unable to access Codex.

## Record readiness

Keep the selected computer harness in `environment.harness`. Record readiness as concise nonsecret notes on the `computer-setup` step: normalized check results, the actual check date, and any explicit decline of the Codex route or deferral with its one recovery action. Preserve other fields. Do not save a machine name, workspace path, account identity, credentials, raw status output, or session ID. A readiness check never completes a step on its own.

## Scenario handling

| Scenario | Checkpoint action |
|---|---|
| Codex is selected and its target is reachable | Run permitted version/sign-in status checks; offer the normal Codex route. |
| The conversation is outside Codex but the selected Codex target is reachable | Check that target only; do not infer the conversation host is the development harness. |
| Harness or target is unknown | Ask one focused question, or mark readiness unknown and continue the supported current route. |
| Phone only, no target access | Continue phone-capable work; defer computer checks without blocking Phase 1. |
| Codex CLI is missing | Report it; do not install. Offer computer setup or defer. |
| CLI is present but sign-in is absent or unknown | Report the observed state; do not start login. Continue elsewhere or defer setup. |
| Only API-key authentication is available | State that it is not the released subscription-backed route; do not fall back to API billing or switch providers. |
| Machine, workspace, runtime, permission, or authentication changed | Recheck only the affected facts; preserve unrelated successes and previous progress. |
| The learner already declined | Preserve the recorded decline; do not ask again unless the learner requests it. |
| A deferred blocker changes | Revisit the focused check; avoid repeating completed setup. |
| Phase 1 or a later phase is already complete | Preserve its original completion evidence and requirements revision; readiness never restarts or revokes it. |


## Phase 1 guidance

---
id: phase-1
kind: phase
title: Make something new
summary: Meet your agent, prepare your accounts, and make one small app that works.
status: current
order: 1
updated: 2026-12-05
---

# Make something new

Phase 1 gets three things ready. An agent (an AI app, such as Claude or ChatGPT, that can do tasks for you) helps you. Your required apps and accounts are set up. You make one small app that does something. You can start on your phone. You do not need to learn a programming language first.

## Start with your agent

1. Tap **Copy prompt** below. A prompt is the written request you give an AI.
2. Open the AI app you already use. Paste the prompt and send it.
3. Your agent tells you what it can reach and gives you one next step.

If a word is new to you, ask your agent what it means. If an answer does not make sense, say so. Your agent will explain it again in a different way.

Before the first step, your agent checks three things: which app you are chatting in, which computer harness you chose (a harness is explained below), and whether it can reach that computer and your project folder. If you chose Codex as your harness and your agent can reach that computer, it may check which Codex version is installed and whether you are signed in. It does not start Codex or ask it to do any work. You can start with only a phone. Keep going here, and choose a computer setup later.

## Use the setup you have

A harness is an app that lets your agent work with the files and tools on a computer. When you have a computer, use a harness you already have or install one. A setup that already works counts. If your phone already connects to a harness on a computer, you can use that. If not, do the steps here in your phone's browser, and set up a computer later. You do not need more than one paid AI plan.

Pick one of these four. They are listed with the best choice first: **Claude**, **Grok Bot** with Grok Build, **Antigravity**, then **ChatGPT** with Codex. Starter Pack expects one paid plan from one of them: Claude Pro ($20 a month), X Premium for Grok ($30), Google AI Pro ($19.99) or ChatGPT Plus ($20). [Compare what each plan includes](https://starter.uppercut-labs.com/recommendations#choose-your-agent). If you already pay for one of them, keep it.

## Prepare your apps and accounts

Complete this checklist before your first build. If you already have one of these apps or accounts and it works, it counts. Sign in yourself, then tell your agent what worked. Do not put passwords, sign-in codes or account recovery details in the chat or in your progress notes.

Many sites show a **Continue with GitHub** button. When a site has one, your agent should suggest it before you make a new email and password. Signing in with Google is another choice when the site offers it. For an account you already have, keep signing in the way you do now.

1. **Your primary AI phone app is required.**

   This is the AI app you chat with on your phone. Supported, in order: **Claude**, **Grok Bot** (or the **Grok Build** iPhone app), **Antigravity** in your phone's browser at [antigravity.google.com](https://antigravity.google.com/), and **ChatGPT**. **Gemini Task mode** also works for Google users. Sign in with the account that has your paid plan. A computer is not required to begin. Grok Build's phone app is only for iPhone and iPad. On Android, open [Grok Build in the browser](https://cursor.com/agents) instead. Send one message to check that the app works.

   **Using Gemini?** Choose **Task**, not the regular **Chat**. Paste the same Starter Pack prompt there. Google AI Studio is a different product: it is one of the instant builders in item 6.


2. **GitHub is required.** Create or confirm your [GitHub account](https://github.com). GitHub is a website that keeps your project's files. You will own your source code (the files your app is made of) there, in a repository (your project's folder on GitHub). Later, GitHub also keeps a private record of your progress. Do GitHub's account verification steps, and make your account secure.
3. **GitHub Mobile is required.** GitHub Mobile is GitHub's phone app. Install [GitHub Mobile](https://github.com/mobile) and sign in with the same GitHub account. Then open your profile to check that it works.
4. **Cloudflare is required.** Create or confirm your [Cloudflare account](https://www.cloudflare.com). Cloudflare is our default place to deploy projects. To deploy means to put your app on the internet so other people can open it. You do not need to buy a domain (a website address such as example.com) to finish this step.
5. **Neon is required.** Create or confirm your [Neon account](https://neon.com). Neon is the database we use for projects that need one. A database is an organized place where an app keeps its information in tables, such as a list of users or saved scores. Today you only need the account. You can make a database later, when your project needs one.
6. **One instant builder is required.** An instant builder is a website that makes a small app from a description you write. Choose one of [Google AI Studio](https://aistudio.google.com), [Lovable](https://lovable.dev), [v0](https://v0.app), or [Replit](https://replit.com). Your agent can help you pick one you can already use. If you already use Google AI Studio, that counts. You only need one builder.

When your AI phone app and GitHub Mobile are ready, your agent may ask one optional question: your GitHub username, the email you use for developer accounts, and your usernames on other services. Share only what you want saved in your private progress. You can skip the question, and skipping never stops you from finishing a phase. Anything you share is used again later, in Computer Setup.

I keep my passwords and passkeys in [Apple Passwords](https://support.apple.com/en-us/120758) and [Google Password Manager](https://passwords.google/). A passkey lets you sign in with your face, fingerprint or phone lock instead of a password. Use the sign-in methods each service really offers. Passkeys, and approving a sign-in in GitHub Mobile, are fine when a service supports them. **Starter Pack does not require an authenticator app (an app that shows sign-in codes) or two-step sign-in with codes (2FA).** If a service asks you to verify your account, do it on that service's own screens. Never give your agent your passwords, sign-in codes or account recovery details.

## Optional hosting account

**Do you want a Vercel account as another deployment option?** Vercel is another service that can put your app on the internet. Cloudflare is the default. Vercel is optional, and you can finish Phase 1 without it.

## Make one app that does something

Start in the chat with your agent. Your agent must first ask **"What do you want to build?"** and then wait for your answer. Before you answer, it must not suggest a project, make a demo or write a build prompt (the written request you give an instant builder). A rough idea is enough. If you already shared an idea, or your saved progress has an app you made, your agent continues from there.

If you are not sure what to make, say so. Your agent can ask about a hobby, a chore you do often or a problem you care about. Then it offers a few ideas based on your answer. You choose what to make before it prepares anything. The examples in this guide only show what is possible. You do not have to make them.

When you have chosen an idea, keep the first version small. It needs one main action: the one thing your app does that you can see working, such as adding an item to a list. If this is your first build, your agent will offer the optional [Two-Build Challenge](#optional-the-two-build-challenge) before you improve your idea. Otherwise, follow these steps:

**Idea → talk it through in chat → check the prompt → instant builder → try it → fix and try again.**

1. Tell your agent what you want to make. Together, decide who it is for, what the main action is, what you put into it (such as text, numbers or photos) and what the result should be. Say what to leave out, and how you want it to look if that matters to you.
2. Ask your agent to turn those decisions into a short build prompt. The prompt lists the guesses the agent made (its assumptions), so you can check them. It also names one action that would prove the app works.
3. Read the prompt and correct anything that is wrong. Then open your instant builder in the browser and paste the corrected prompt.

Use the chat to work out what you mean. Use the builder to make it. A good prompt makes the decisions clear and gives the builder the background it needs. A longer prompt is not better on its own.

### Optional: the Two-Build Challenge

This small experiment lets you see for yourself why a clear prompt helps. Before you improve your idea, ask your agent to guide you through it:

1. **Build A:** paste your first one-line idea into the builder, with no changes. Try the result once. Do not fix it yet.
2. **Back to chat:** tell your agent what you really imagined. Improve the idea together with the questions above. Then read and correct the build prompt.
3. **Build B:** start again in the same builder with the corrected prompt. Keep the same idea, and spend the same short time on each build.
4. **Compare:** try the same main action in both apps. What works? What is missing? Which guesses changed? Which screen is closer to what you meant? Choose the version you want to keep. Then continue with the testing steps below.

You cannot fail this experiment. Build B does not have to be better. You do not need to save two projects, make two repositories or put two apps online. If you already have a checked prompt or an app that works, or you are coming back to saved progress, keep that work and skip the experiment. If you say no to it, you finish Phase 1 the same way.

Here is how I improved an idea in one of my projects:

<section class="case-study-feature case-study-feature-compact" aria-labelledby="featured-domain-expansion">

<h2 id="featured-domain-expansion">Domain Expansion</h2>

This is the kind of app you can make in this phase. It keeps my website addresses (domains), their renewal dates and their costs in one place. I made it in Google AI Studio. Then I moved it into the tools I normally use to make software. The lessons in this phase come from making it and trying it.

[Explore Domain Expansion](https://domain-expansion-ai-studio.vercel.app/showcase)

<figure>
<img src="https://starter.uppercut-labs.com/projects/domain-expansion.jpg" alt="Domain Expansion's live showcase, with the headline Know what renews next and a preview of its domain renewal dashboard." width="1440" height="1000" decoding="async">
<figcaption>The Domain Expansion showcase, captured September 8, 2026.</figcaption>
</figure>

</section>

<section class="field-lesson" aria-labelledby="domain-expansion-start-with-the-problem">

<h3 id="domain-expansion-start-with-the-problem">Domain Expansion: start with something that bothers you</h3>

I had bought domains from several different companies. Each time I wanted to know which one renewed next, or what it would cost, I had to check several websites and emails. That annoyed me, so Domain Expansion started there: one place for my domains, their renewal dates and their costs.

I already knew the idea. I wanted to see how far a clear request could take it in Google AI Studio. First I asked an AI assistant to turn my rough description into a build prompt. Then I checked what it had added before I gave the prompt to the builder. You can use the same path here: chat, check, then build. Fixing the wrong guesses mattered more than how long the prompt was.

</section>

<section class="field-lesson" aria-labelledby="domain-expansion-describe-your-idea">

<h3 id="domain-expansion-describe-your-idea">Try it: describe the problem in three sentences</h3>

Write three sentences. First, what you keep doing the hard way. Second, what you wish you could do instead. Third, one action that would show the app helps. A hobby, a chore you do often or a collection you care about gives you something real to judge.

> Help me turn this everyday problem into a prompt for my instant builder. Keep the first version small. Keep the main action separate from extra ideas. Show me what you guessed, and let me check the prompt before I build.

</section>

<section class="field-lesson" aria-labelledby="domain-expansion-correct-the-assumption">

<h3 id="domain-expansion-correct-the-assumption">Domain Expansion: the guess I corrected before building</h3>

The first plan kept every user's account and domain list in one shared database. I did not want to look after everybody's records. So I asked for each person's data to stay in their own Google account. The app would ask for extra permissions only when someone used an optional feature. That changed the plan for how the app was built.

You can set a limit like "I do not want to store other people's information" without knowing which database to choose. Ask your agent where the information would be kept and who could see it. My new prompt asked for that kind of privacy. But asking for it did not prove that the app really kept data and permissions that way. You need to check claims like that after you build.

That decision was right for Domain Expansion. Your first app does not need Google connections, sign-in or a database because mine asked for them.

</section>

## Try the main action

Try the main action yourself. A button that changes a count or picks a meal is enough for this step. If it does not work, tell the builder what you expected and what happened. Fix one thing at a time. If the builder's screen confuses you, ask your agent to explain the current step or to help you choose another builder.

Try the main action on the phone or computer you will really use. If it fails, say what you did, what you expected and what happened. Then ask for one small fix.

Then try a second normal example and one unusual case that fits your app. For an app that picks from a list, try an empty list or the same choice twice. For a counter, try zero or the highest number it allows. Ask your agent to suggest useful tests and to run the checks it really can run. If it cannot open the app, try the tests yourself and tell it what happened. Keep what you saw happen separate from what nobody has tried yet. These tests help you improve the app. For this step, you still need only one app that works.

Tell your agent when the main action works. A picture of a page that looks finished does not show that the action works. You decide whether it worked.

<section class="field-lesson" aria-labelledby="domain-expansion-try-and-trim">

<h3 id="domain-expansion-try-and-trim">Domain Expansion: try it, then decide what deserves to stay</h3>

AI Studio gave me a tracker I could use right away. I had also asked it to find domain details in my Gmail. That feature did not work well when I tried it. I removed it, because the useful part of the app did not need to search my email.

My first prompt still asked for the Gmail search. The app I kept did not have it. The prompt says what you asked for. Using the app tells you what really works and what is worth keeping.

</section>

<section class="field-lesson" aria-labelledby="domain-expansion-test-your-result">

<h3 id="domain-expansion-test-your-result">Try it: test your result with a real example</h3>

Use the main action with a real example. Say what you entered, what you expected and what happened. If something fails, decide with your agent: does it stop the app's main job, or is it an extra that is nice to have? Before you agree to remove anything, ask your agent what you gain and what you lose. Keep the privacy, safety and data rules that matter, even when they are hard.

> Help me try this app's main job. Tell me which problems stop the main job and which only affect extra features. Suggest one small fix or one thing to leave out, and wait for my decision before you remove anything.

</section>

## Choose what happens to this first build

Each choice is independent. You can say no to any of them, and your agent writes down what you chose.

- Do you want to save this app?
- Do you want to connect it to GitHub, so its files are kept there?
- Do you want to make it public, so anyone with the link can open it?
- Do you want to work on it later?

In Phase 1, saving, connecting, publishing and deploying are all optional. Before your agent does any of these, it should tell you what other people will be able to see and what will be kept. Before you pay for anything or make the app public, check your builder's current plan and its sharing settings.

## Extra credit: put your app online

**Do you feel confident enough in this idea to share a live version?** In Phase 1, deploying your app is extra credit. It is for you if you feel sure about what you made, you are happy for the app to be public, and you already have a way to keep working on it. When your required apps and accounts are ready, one working app is enough to finish Phase 1.

There are four ways to do it: a computer; a harness that already works and that you can reach from your phone; deployment tools already connected to your AI app; or uploading simple website files straight from your phone. If the way you want is not ready, you can do this extra credit later. Computer Setup can wait until Phase 2.

## Can I do the extra credit entirely from my phone?

Yes. For a small HTML/CSS/JavaScript site, follow [Deploy a static site to Cloudflare from your iPhone](https://starter.uppercut-labs.com/help/cloudflare-iphone). HTML, CSS and JavaScript are the three kinds of files that make up a simple website. The guide shows how to save your agent's files, upload the folder in Safari and check the public site. It has screenshots from my own test. Any agent that can give you the files works. This way does not need a Cloudflare connector (a link that lets your AI app use Cloudflare for you) or a computer.

Connectors give you other ways. Before it picks one, your agent should check which connectors your chat can use:

- **ChatGPT:** connect Vercel. Then your agent can deploy the app after you approve where it goes. To keep the source code in a new GitHub repository, first make an empty repository in GitHub Mobile. Then go back to ChatGPT, with GitHub connected, and have it save the files there (a commit). I tested that GitHub step separately from the deployment. Your computer does not need to be on.
- **Claude:** the [Vercel connector supports Claude mobile](https://claude.com/connectors/vercel). Connect it, and ask Claude to check that it has a tool for deploying. Vercel can deploy app files directly, so this way does not need your computer. [Claude Code cloud](https://code.claude.com/docs/en/web-quickstart) is another choice when your project is in a GitHub repository.
- **Grok Build:** in [Grok Build's mobile workflow](https://docs.grok.com/build/agents-window/cloud-agent/mobile), choose a **Cloud machine** (a computer that Grok Build runs for you online). Your repository and cloud environment must be ready first. Turn on Vercel in the [cloud agent's connected tools](https://docs.grok.com/build/agents-window/cloud-agent/capabilities), or use a hosting service that is already connected to the repository. Use the Grok Build iOS app or [Grok Build in your phone browser](https://cursor.com/agents). You set up some connections on the Grok Build website. Your own computer can stay off.

I based the Claude and Grok Build steps on the providers' own documentation. I checked it on September 8, 2026, and checked Grok Build again on December 4, 2026. I have not repeated those deployment tests with the connectors. Vercel is optional, and Cloudflare is still the pack's default. If you choose to save your source code, check where it was saved. A live website is not a copy of your files on GitHub.

**If you choose Vercel:** after I saved my AI Studio project to GitHub, Vercel sent me an email that offered to import it. That shortcut worked in my September 9 session. If you get that email, check that it names the right repository. If you do not get it, use [Vercel's normal GitHub import](https://vercel.com/docs/git/vercel-for-github). You do not need to wait for an email.

<section class="field-lesson" aria-labelledby="resample-release-check">

<h3 id="resample-release-check">Resample Studio Lite: know which version you are testing</h3>

In my September 9 Phase 1 session, I put [Resample Studio Lite](https://resample-studio-lite.vercel.app) online. It is an audio tool that changes the speed and pitch of a sound together (varispeed). When I played audio on my iPhone, I found a bug, and I made one small fix for it. I also added a small version label at the bottom of the page, so I could tell when the newest release had arrived.

**Try this for your release:** ask your agent to add a version label that people can see, and to change it with each release. Open the public link and check that the label is the one you expect. Then try the main action on your device. The label tells you which version you have. Using the app tells you whether it works.

</section>

## Review and publish

**Do you want to deploy this app now?** If yes, tell your agent which of the ways above works for you. Before it publishes, check what will become public and approve where it goes. Putting the app online and making its repository public are two separate decisions.

1. Open a private browser tab, where you are not signed in.
2. Open the live link to your app there.
3. Try the main action.
4. Save the link with your progress.

If the page asks you to sign in to the hosting service, ask your agent to help you check the sharing settings. A test link (a preview URL), or a message that the build worked, does not prove that the public app works.

If sign-in, setup or deployment gets in the way, ask your agent to note where to start again, and leave this extra credit for later. It never stops you from finishing Phase 1, and it does not replace the Phase 2 project.

<section class="field-lesson" aria-labelledby="domain-expansion-keep-the-useful-work">

<h3 id="domain-expansion-keep-the-useful-work">Domain Expansion: keep the useful work when you change tools</h3>

I decided this experiment was worth keeping. AI Studio's way to publish asked me to turn on Google Cloud billing. I said no to that. Instead, I connected the project to GitHub and used my usual harness to deploy it to Vercel. That is the way I took in this experiment. Cloudflare is still the default in this pack.

</section>

<section class="field-lesson" aria-labelledby="domain-expansion-after-publishing">

<h3 id="domain-expansion-after-publishing">Domain Expansion: what happened after I put it online</h3>

On a phone, the app still had text that ran off the screen and buttons in awkward places. I had my harness use Puppeteer, a tool that controls a web browser, to find and fix those problems. That session took about 45 minutes with Luna Max. It was only the testing and fixing, not the total time to make the app. The layouts looked good in the cases we checked. That does not prove that every connection to another service worked.

The tests made screenshots, and the screenshots became a showcase page. I had not planned that page at the start. Checking the work gave me useful material.

</section>

<section class="field-lesson" aria-labelledby="domain-expansion-continue-your-build">

<h3 id="domain-expansion-continue-your-build">Try it: carry your work into the next tool</h3>

This part is optional. If you want to continue, ask your agent to keep your source code, write down what works and what still fails, and explain the next hosting step before it publishes. When you change tools, your project and its unfinished work should come with you. You can also stop here with your first working app. This adds nothing you must do in Phase 1. It does not replace the bigger project you build with a harness in Phase 2.

</section>

## Save your place

Your agent checks the required steps, saves your place and tells you when Phase 1 is complete. It does this when your last required step works, when you finish a session and when you come back. It uses the same list of requirements as your progress record, and it keeps optional choices separate. You do not need to ask whether you are finished, or fill in a form yourself.

Some AI apps cannot save files for you. Then your agent gives you your whole updated progress file, as a download or as text you can copy. The text is JSON, a plain text format that apps can read. Save the file where you can find it again, or copy all of the text into a note. When you come back, attach the file or paste the text. Your agent reuses what you already answered, and asks only about results that are really missing.

You can finish all of Phase 1 on your phone. You do not need a desktop computer, a private progress repository on GitHub, the Workbench (a page on your computer that shows your progress), an email for developer accounts or a deployed app. When the required work is done, your agent offers three choices: optional next steps, a place to stop, or [Harness your power](https://starter.uppercut-labs.com/phases/2) when you have a computer. It does not start the next phase for you. When you come back, it does not undo a phase you already finished.


## Progress instructions

# Your private progress repository

Version: 0.2.0. Updated November 8, 2026. Your companion keeps this record for you. During Phase 1 and the start of Phase 2 Computer Setup, use existing local or portable progress. A private repository is not required to graduate Phase 1 or begin installing the tools that enable GitHub access.

## Read progress in the local Workbench

At Computer Setup start, follow the [Workbench lifecycle](https://starter.uppercut-labs.com/artifacts/progress-workbench/README.md) to place the downloadable [index.html](https://starter.uppercut-labs.com/artifacts/progress-workbench/index.html) beside the existing canonical `starter-progress.json`. Create the HTML only if missing; preserve a customized viewer and existing progress, including unknown fields. The same progress file remains the source of truth. Do not make a second JSON state for the local view.

As soon as Python is verified, serve this exact absolute progress folder using the resolved interpreter with `-m http.server PORT --bind 127.0.0.1 --directory ABS_PROGRESS_FOLDER`. Use port 8000 first, then 8001 through 8010 if occupied. Inspect a running listener before reuse: it must serve the correct directory over loopback. Keep unrelated processes running, never expose a broader workspace or bind to the LAN, and follow the lifecycle for launch verification, process records, resume, and stop behavior. This is a private local view; the phone's localhost cannot address the computer's server.

After the agent saves progress, refresh the Workbench or allow the visible HTTP view to reload data on its five-second polling cycle. In file mode, select the saved JSON again to reload it. The Workbench is the default visualization, works before GitHub is ready, and never counts as a completion milestone or blocks a phase.

To show the Workbench on the learner's phone, follow the [private Workbench guide](https://starter.uppercut-labs.com/setup/private-workbench.md), which uses Tailscale Serve. Never put the Workbench, its JSON or the private progress repository on a public host.

## Remember account details once

After confirming the phone companion and GitHub Mobile, offer one optional checkpoint for the learner's GitHub username, development account email and any existing service handles they want remembered. Reuse details they already supplied. This checkpoint is not a completion requirement, and declining it does not stop setup.

Store confirmed handles in `artifacts.account_profile` with `github_username` (string or null), `service_usernames` (an object keyed by service), `status` (`recorded`, `declined` or `deferred`), and `notes` (an array). Preserve unknown fields and existing service handles when merging. Do not ask the intake again after a recorded decision; clarify a missing value only when the current task needs it.

Keep the primary development email in the existing `choices.development_email.account_email` field, not a second copy in the profile. A supplied development email does not automatically authorize using it for notifications or Cloudflare Access. At Computer Setup, ask only for still-unaddressed email purposes. Never infer identity from an example or from the author's account. These are personal details: keep them in private or portable learner progress, never in the public app or a public example. Passwords, tokens and recovery codes do not belong in this record.

## Record development email choices

At Computer Setup entry, ask one concise question if these choices are missing and have not already been declined or deferred: "Which email should we use for development accounts and notifications? You can use the same address for both." Store only values the learner explicitly confirms. Do not infer an email from Git author settings, change Git identity, or assume account and notification addresses match.

Merge this object into `choices.development_email`, preserving other choices and existing fields:

```json
{
  "account_email": null,
  "notification_email": null,
  "access_email": null,
  "service_overrides": {},
  "notes": []
}
```

The account email is the default for development-service accounts; the notification email is the default destination for service notices. They may be the same with explicit confirmation. Preserve legacy string-valued `service_overrides` exactly, even when a value is a sign-in description rather than an email. Display a non-email value as a sign-in note, never an email link. Unanswered choices may remain null or absent; note a decline or deferral so another session does not ask again unnecessarily. These choices never block the curriculum. Ask about reusing an address for Access only when an optional protected deployment is relevant, then save the confirmed `access_email`. Keep real addresses in private learner progress, never public source or examples.

For new sign-in metadata, use `choices.service_auth` instead of putting OAuth descriptions into email fields. This synthetic fragment separates method, provider, handle, and confirmed email:

```json
{
  "service_auth": {
    "neon": {
      "method": "oauth",
      "provider": "github",
      "account_handle": "example-learner",
      "account_email": null,
      "source": "learner_report"
    }
  }
}
```

An OAuth provider or handle does not establish an email address. Migrate a legacy description only when its meaning is explicit or the learner confirms it; otherwise retain it unchanged and leave the method unknown. Real `account_email`, `notification_email`, and `access_email` values must still be valid emails or null. Permission for one purpose does not authorize another.

## Move progress to GitHub during setup

As soon as authenticated GitHub write access is ready, create or confirm a private progress repository and save the existing state there. Computer Setup installs and authenticates Git and GitHub CLI when needed. If connected GitHub tools already provide the required access, use them immediately while completing the computer baseline separately.

Verify the target owner and private visibility before uploading. Reuse an existing private progress repository and reconcile its latest state with the local checkpoint; do not replace completed work with an empty template or overwrite newer remote changes. If the intended repository is public, choose or create a private progress repository rather than publishing progress there.

Before the first intended commit/push, follow the [authentication guide](https://starter.uppercut-labs.com/setup/authentication.md). Check the account and Git author identity without printing secrets. If needed, propose the learner's actual account-specific noreply address as a repository-local choice and obtain approval. Keep global Git identity and GitHub email protection unchanged; do not disable protection or rewrite shared history to bypass GH007. Prefer supported provider sign-in/consent rather than a phone credentials-file workaround.

Review the nonsecret files and actual diff, commit and push them, or save a commit through connected tools. Confirm the resulting revision and files on GitHub. Record the repository URL, branch, and checked result in the `private-progress-repository` step's notes; mark it completed only after the remote save succeeds. A local commit or empty private repository is not enough. Save the latest progress and setup results again before leaving Computer Setup. Keep this initial durable checkpoint distinct from `final-progress-save`, which confirms the Phase 2 closeout is saved too.

If authentication, repository creation, or remote saving fails, keep local or portable state with an exact resume action. Independent setup can continue and completed capability checks remain completed, but project planning must not begin until its canonical prerequisites, including private remote progress, are confirmed. On resume, inspect what succeeded and continue from that point.

## Create the template

1. Prepare a local progress folder, or reuse the existing one. Save this README there and use the [empty progress file](https://starter.uppercut-labs.com/artifacts/progress/starter-progress.json) as `starter-progress.json` only when no progress exists. Preserve existing progress if resuming.
2. Initialize missing `setup/computer.json` from the [setup state template](https://starter.uppercut-labs.com/setup/state.example.json). Use the [ignore template](https://starter.uppercut-labs.com/artifacts/progress/gitignore.txt) for `.gitignore`, preserving existing rules and setup results.
3. Create `artifacts/` for your nonsecret project notes and links. Keep this folder locally until GitHub access is ready, then follow the remote-save steps above. With no filesystem access, provide downloadable or copyable state until it can be saved to a computer.

The [schema](https://starter.uppercut-labs.com/schemas/starter-progress.schema.json) defines the format. The [safe example](https://starter.uppercut-labs.com/artifacts/progress/starter-progress.example.json) shows a phone session in progress; the [completed Phase 1 example](https://starter.uppercut-labs.com/artifacts/progress/starter-progress.completed-phase-1.example.json) illustrates a synthetic phone-only closeout. Examples are not evidence about a learner. Use actual timestamps when saving, and keep `starter_pack_version` associated with the resources you used.

## Requirements and older records

Read the [canonical requirements](https://starter.uppercut-labs.com/agent/requirements.json), or the matching generated definitions in a supplied packet. This release uses version `0.2.0` and requirements revision `2026-11-09`. Evaluate only the relevant phase's gate and its referenced groups, prerequisites, completion meanings, and accepted evidence. `all_of` means every member; `any_of` means a qualifying choice, not all alternatives. These are registry expressions, not JSON Schema validation keywords. Do not infer gates from labels, counts, or optional preferences or maintain a separate curriculum checklist.

Retain the original data while reconciling known IDs:

- `instant-app` is an alias for `instant-build`; keep original notes and provenance without counting it twice.
- `authenticator` is a retired Phase 1 checkpoint, **not a current requirement**. Preserve older learner records without turning this historical step into a gate, blocker, or repeated prompt. Provider-specific account verification is handled privately through the provider's supported flow.
- `github`, `cloudflare`, `neon`, and `instant-builder` belong to the core-account group. A completed historical `core-accounts` aggregate can be recognized without fabricating missing child records. Explicit conflicting child evidence needs reconciliation, not an automatic pass.
- `phase-2-project` is a historical aggregate, not an alias for both `quick-build` and `live-deployment`. Carry its evidence forward; ask only for genuinely missing behavior evidence. A URL or HTTP 200 alone is insufficient.
- Keep unknown steps and fields. A custom step with a valid phase belongs there; an unassigned one remains additional work, not a new gate. Retain conflicting aliases/duplicates and surface the conflict instead of overwriting whichever timestamp is older.

Keep recorded activity counts distinct from required outcomes. A selected builder does not leave every alternative unfinished. Omitted or declined email choices and an unavailable Workbench do not block setup or graduation. Network readiness, Tailscale on each device, each file direction, and actual harness control have independent evidence. `environment.remote_access_ready` reflects verified harness interaction, not just an installed network client. A learner correction about one device is not proof of an untested transfer.

## Close a phase without waiting to be asked

Run this protocol after the last apparent required outcome, at session close, and on resume. Do it quietly; do not invent a new graduation ceremony for the learner.

1. Load the journey's requirements revision and current phase definitions. Reconcile aliases and existing evidence. Clear learner reports count as reports; do not claim to have performed their tests. If the needed definitions are unavailable, use the matching supplied packet or exact fallback resources, not guessed requirements.
2. Resolve only missing or conflicting required outcomes. Ask one focused question if evidence is needed. Do not repeat successful tests or answered/declined optional intake.
3. Reconcile `phase.status`, `choices.workbench.next_step_id`, resolved step `blocker`/`next_action` fields, and any legacy `artifacts.next_action`. Remove a stale required pointer to completed work; preserve unresolved optional work as optional. Keep setup capability state and `environment.remote_access_ready` consistent with their own evidence. Preserve historical notes and unknown data.
4. Prepare an updated full record and a history entry in `artifacts.phase_history`, an array. Each newly confirmed completion uses `phase`, `status: "completed"`, `requirements_revision`, actual `recorded_at`, concise `evidence_summary`, and `source`. Keep `phase.current` on the completed phase until the learner chooses the next one. Use actual observed completion times; omit unknown old times instead of inventing them.
5. Validate writer output against the schema before saving. Use a temporary sibling file and atomic replacement when the filesystem supports it, preserving the previous valid record if validation or writing fails. In phone chat without filesystem access, return the entire updated JSON as a download or copyable block; a patch fragment or hidden chat memory is not a portable save. Say that the learner must retain the file, not that an inaccessible disk or repository was updated.
6. For Phase 2, complete the final private save protocol below before announcing durable completion. Phase 1 never requires a private repository, desktop, Workbench, email preferences, or deployment. If a private repository is already available and saving is authorized, preserve the closeout there too without turning a temporary save failure into a new Phase 1 gate.
7. State completion plainly, identify where progress is actually saved, and lead the learner into the next phase. After Phase 2, that is Phase 3, which is part of the course; record its graduation only as described under Phase 3 milestones below.

### History and repeat checks

Do not append a second completed entry for the same phase and requirements revision, reset counters, repeat celebrations, or commit an empty diff on resume. Reconcile stale pointers once, then return the existing outcome. `phase.current` being numerically later does not prove an earlier graduation.

An older valid graduation retains its original requirements revision, evidence, and recorded time. If the revision or completion time was never recorded, leave it unknown and explain that provenance; never backfill today's revision as if it governed the old journey. Newly introduced requirements are a targeted update checklist, not grounds to silently revoke historical completion or restart the build. On an explicitly chosen next phase, evaluate that phase's current requirements.

Repairs to actual private learner state are a separate authorized operation: preserve originals and reports, reconcile remote changes, propose a dated correction with a reviewable diff, and apply only after approval. Keep learner-reported corrections distinct from independent tests. Product examples do not authorize repairing personal state.

### Final private save and interruption

`private-progress-repository` establishes the earlier private remote checkpoint. `final-progress-save` is the later confirmation that the intended final progress and setup/closeout files have reached that private remote. An earlier push alone cannot pass this final outcome.

Review the target owner, visibility, latest remote state, and intended diff. Prepare the final completion candidate with the already-observed evidence, then commit/push the intended files and verify that exact revision and file contents remotely. Treat the candidate as pending until that verification succeeds; do not announce completion just because a local candidate says completed. A progress file may cite a previously observed revision; report the final SHA outside the file. Do not keep rewriting the file to contain its own commit SHA.

If the final save fails or its result is uncertain, retain the build, source, live-test evidence, and local checkpoint. Keep `final-progress-save` in progress with an exact nonsecret blocker and recovery action, and keep the current unconfirmed phase closeout in progress. Retain the proposed completion evidence under `artifacts.pending_closeout` if useful; do not append an unconfirmed completed history entry. If a completion candidate was already written locally, restore only that candidate's pending status and retain its evidence. Never revoke a previously verified historical completion. Tell the learner what is saved locally and what is not yet confirmed on GitHub.

On resume, first check whether the attempted save actually reached the remote; reconcile the observed candidate and local pending state before retrying. Once saved and verified, keep one confirmed completion entry and clear the pending action. Do not rebuild, replay unrelated successful checks, lose the original reports, or enter an empty-commit/recursive-SHA loop.

## Handoff and lightweight session notes

Before switching devices or agents, provide canonical progress or its private location, completed required outcomes, genuine blockers, selected optional branches, the computer harness separately from the phone companion, one exact next action, and the schema/resource/requirements revisions with focused references. Preserve answered or declined choices. A new agent must inspect and merge the existing record; chats do not automatically transfer across providers.

Make the companion available in Phase 1, Computer Setup at setup entry, and Grill to Build plus its planning templates before Phase 2 project planning; stage Quick Build and its templates instead only when the learner explicitly asks for it. Record the source/version used and whether a skill is supplied as `context_only` or confirmed `native_discovered` using the harness's supported discovery behavior. Copying Markdown into an arbitrary directory is not installation proof. Full skill theory, large engineering bundles, and AFK orchestration remain optional later work.

At the first harness build, keep a short private Markdown session report. For consequential friction, record the date and relevant OS/harness/resource versions, attempted action, observed result, cause hypothesis labeled as a hypothesis, workaround, actual verification, and unresolved next action. Mark an `expert_intervention` when a beginner likely could not devise the rescue, and whether it should become general guidance. Use `not_tested` when evidence is absent. Append later corrections; do not rewrite old reports or describe ordinary Git history as tamper-proof. No logging service is required and no secrets belong in the report.

## Step statuses

- `not_started`: no work has begun.
- `in_progress`: work began and still needs action.
- `completed`: the stated completion condition was met; notes identify learner reports or agent checks accurately.
- `skipped`: the learner declined an optional action.
- `deferred`: work is saved for later, with a resume point.
- `not_applicable`: a conditional branch does not apply, with the reason recorded.

Required steps marked deferred, skipped, or not applicable do not count as complete. Overall phase status is `not_started`, `in_progress`, or `completed`. Phase 3 has its own milestone rules below.

Phase 1 deployment is extra credit. If offered, record it as `phase-1-deployment-extra-credit`: `skipped` when declined, `deferred` when accepted but postponed, or `completed` only after the live app's main action is verified. Keep the route, destination, visibility decision, and live link in nonsecret notes. Skipped or deferred extra credit does not prevent Phase 1 completion and does not satisfy the Phase 2 project milestone.

## Phase 3 milestones

Phase 3 is part of the course: after Phase 2, lead the learner into it and move `phase.current` to `phase-3`. If the learner still declines, record `skipped`, or `deferred` for later, and don't press it again unless they ask. Keep older Phase 3 preview records, including a completion claimed under an earlier requirements revision. They are history, not graduation.

Record the choice in `choices.phase_3`: `project_mode` (`extend_phase_2`, `existing_project` or `new_project`), `project_ref` (the repository or live URL, or the key of an existing `artifacts` entry), a one-sentence `goal`, the `recommended_level` and `decided_at`. Mark `phase-3-project` completed once the learner has chosen. Inspect the project's source and earlier decisions before proposing changes, and reuse its durable repository.

Each level is its own step, with `"phase": "phase-3"` so every Workbench copy groups it correctly: `agent-ready-website` (Level 1), `agent-cli` or `agent-api` (Level 2), `agent-mcp` (Level 3), `agent-native-package` (Level 4). Record only the levels the learner chooses; mark others `skipped`, `deferred` or `not_applicable` only when the learner says so. Unchosen levels are never failures.

Mark a level `completed` only after its check, and add a `verification` object with short nonsecret fields:

- `interface`: `website` for Level 1; `cli`, `api` or `mcp` for Levels 2 to 4 (Level 4 uses the interface it produced).
- `client`: the real agent or client that ran the check, with its version when known. A simulation does not count.
- `operation`: the command, HTTP method and path, MCP tool, or public URL exercised.
- `expected_output_check` and `negative_case_check`: `passed`, `failed` or `not_run`. The negative case is one deliberate failure, wrong input, denied request, or (for Level 1) a nonpublic detail the client declines.
- `learner_confirmed`: `true` only after the learner confirms the result.
- `verified_at`, `requirements_revision`, an optional `package_version` (exact released version, Level 4) and a one-sentence `summary`.

Never put credentials, tokens, private data, request headers or raw logs in these fields. The schema rejects unknown fields here.

A verified Level 1 is a readiness milestone, not Phase 3 completion. Phase 3 graduates when `phase-3-project` is completed and at least one of `agent-cli`, `agent-api`, `agent-mcp` or `agent-native-package` is completed with an operational interface, both checks `passed` and learner confirmation. Then close the phase with the normal protocol: `phase.status`, `phase.completed_at` and one `artifacts.phase_history` entry under the current revision. Skipped, deferred and not-applicable levels never block it.

## What to record

Keep nonsecret choices, completed actions, project links, blockers, and the next action. Never store passwords, API keys, access tokens, recovery codes, cookies, connection strings, private keys, or environment-file contents. Store credentials in a password manager or the provider's supported secret store. A private repository still needs this boundary.

On a failed step, keep prior progress and record the safe resume point. On a new session, load the existing file instead of resetting it. With no filesystem access, provide the learner the updated JSON to copy or download. Before each commit, inspect the actual diff; ignore rules are only a first filter.


## Empty progress template (only when no saved progress exists)

{
  "schema_version": 1,
  "starter_pack_version": "1.1.0",
  "updated_at": "2026-11-08T00:00:00Z",
  "environment": {
    "device": "phone",
    "os": null,
    "harness": "unknown_until_detected",
    "remote_access_ready": false
  },
  "phase": {
    "current": "phase-1",
    "status": "not_started",
    "requirements_revision": "2026-11-09"
  },
  "steps": {},
  "choices": {},
  "artifacts": {"phase_history": []}
}


## Progress schema

{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://starter.devthomas.site/schemas/starter-progress.schema.json",
  "title": "Starter Pack Progress",
  "type": "object",
  "required": [
    "schema_version",
    "starter_pack_version",
    "phase",
    "steps",
    "updated_at"
  ],
  "properties": {
    "schema_version": {
      "type": "integer",
      "const": 1
    },
    "starter_pack_version": {
      "type": "string"
    },
    "updated_at": {
      "type": "string",
      "format": "date-time"
    },
    "environment": {
      "type": "object",
      "properties": {
        "device": {
          "type": "string"
        },
        "os": {
          "type": [
            "string",
            "null"
          ]
        },
        "harness": {
          "type": [
            "string",
            "null"
          ]
        },
        "remote_access_ready": {
          "type": "boolean"
        }
      },
      "additionalProperties": true
    },
    "phase": {
      "type": "object",
      "required": [
        "current",
        "status"
      ],
      "properties": {
        "current": {
          "enum": [
            "phase-1",
            "phase-2",
            "phase-3"
          ]
        },
        "status": {
          "enum": [
            "not_started",
            "in_progress",
            "completed"
          ]
        },
        "requirements_revision": {
          "type": "string"
        },
        "completed_at": {
          "type": "string",
          "format": "date-time"
        }
      },
      "additionalProperties": true
    },
    "steps": {
      "type": "object",
      "additionalProperties": {
        "type": "object",
        "required": [
          "status"
        ],
        "properties": {
          "phase": {
            "enum": [
              "phase-1",
              "phase-2",
              "phase-3"
            ]
          },
          "next_action": {
            "type": "string"
          },
          "blocker": {
            "type": "string"
          },
          "status": {
            "enum": [
              "not_started",
              "in_progress",
              "completed",
              "skipped",
              "deferred",
              "not_applicable"
            ]
          },
          "updated_at": {
            "type": "string",
            "format": "date-time"
          },
          "notes": {
            "type": "array",
            "items": {
              "type": "string"
            }
          },
          "verification": {
            "$ref": "#/$defs/capabilityVerification"
          }
        },
        "additionalProperties": true
      }
    },
    "choices": {
      "type": "object",
      "properties": {
        "development_email": {
          "type": "object",
          "properties": {
            "account_email": {
              "type": [
                "string",
                "null"
              ],
              "format": "email"
            },
            "notification_email": {
              "type": [
                "string",
                "null"
              ],
              "format": "email"
            },
            "access_email": {
              "type": [
                "string",
                "null"
              ],
              "format": "email"
            },
            "service_overrides": {
              "type": "object",
              "additionalProperties": {
                "type": "string"
              }
            },
            "notes": {
              "type": "array",
              "items": {
                "type": "string"
              }
            }
          },
          "additionalProperties": true
        },
        "service_auth": {
          "type": "object",
          "additionalProperties": {
            "type": "object",
            "properties": {
              "method": {
                "type": "string"
              },
              "provider": {
                "type": "string"
              },
              "account_handle": {
                "type": [
                  "string",
                  "null"
                ]
              },
              "account_email": {
                "type": [
                  "string",
                  "null"
                ],
                "format": "email"
              },
              "source": {
                "type": "string"
              },
              "notes": {
                "type": "array",
                "items": {
                  "type": "string"
                }
              }
            },
            "additionalProperties": true
          }
        },
        "ai_app": {
          "type": "string",
          "description": "The companion app. Known values include claude, grok-bot, grok-build, antigravity, gemini, chatgpt, and other."
        },
        "subscriptions": {
          "type": "array",
          "items": {
            "enum": [
              "anthropic",
              "xai",
              "google",
              "openai",
              "other",
              "none"
            ]
          }
        },
        "phase_2_agent": {
          "type": "string",
          "description": "The agent for Phase 2. Known values include claude-code, grok-bot, grok-build, antigravity, codex, and other."
        },
        "workbench": {
          "type": "object",
          "properties": {
            "learner_name": {
              "type": "string"
            },
            "next_step_id": {
              "type": [
                "string",
                "null"
              ]
            }
          },
          "additionalProperties": true
        },
        "phase_3": {
          "$ref": "#/$defs/phase3Choice"
        }
      },
      "additionalProperties": true
    },
    "artifacts": {
      "type": "object",
      "properties": {
        "account_profile": {
          "type": "object",
          "properties": {
            "github_username": {
              "type": [
                "string",
                "null"
              ]
            },
            "service_usernames": {
              "type": "object",
              "additionalProperties": {
                "type": "string"
              }
            },
            "status": {
              "enum": [
                "recorded",
                "declined",
                "deferred"
              ]
            },
            "notes": {
              "type": "array",
              "items": {
                "type": "string"
              }
            }
          },
          "additionalProperties": true
        },
        "phase_history": {
          "type": "array",
          "items": {
            "type": "object",
            "required": [
              "phase",
              "status",
              "requirements_revision",
              "source"
            ],
            "properties": {
              "phase": {
                "enum": [
                  "phase-1",
                  "phase-2",
                  "phase-3"
                ]
              },
              "status": {
                "enum": [
                  "not_started",
                  "in_progress",
                  "completed"
                ]
              },
              "recorded_at": {
                "type": "string",
                "format": "date-time"
              },
              "requirements_revision": {
                "type": "string"
              },
              "evidence_summary": {
                "type": "string"
              },
              "source": {
                "type": "string"
              }
            },
            "additionalProperties": true
          }
        },
        "programmatic_harness": {
          "$ref": "#/$defs/programmaticHarnessEvidence"
        }
      },
      "additionalProperties": true
    }
  },
  "additionalProperties": true,
  "$defs": {
    "programmaticHarnessEvidence": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "attempts"
      ],
      "properties": {
        "attempts": {
          "type": "array",
          "maxItems": 16,
          "items": {
            "type": "object",
            "additionalProperties": false,
            "required": [
              "provider",
              "target",
              "outcome"
            ],
            "properties": {
              "provider": {
                "enum": [
                  "codex",
                  "cursor"
                ]
              },
              "target": {
                "enum": [
                  "local",
                  "cloud"
                ]
              },
              "outcome": {
                "enum": [
                  "not_tested",
                  "declined",
                  "deferred",
                  "partial",
                  "failed",
                  "passed"
                ]
              },
              "runtime_version": {
                "type": "string",
                "pattern": "^[0-9]+\\.[0-9]+\\.[0-9]+$",
                "maxLength": 32
              },
              "auth_mode": {
                "enum": [
                  "managed_chatgpt",
                  "provider_managed"
                ]
              },
              "verified_at": {
                "type": "string",
                "format": "date-time"
              },
              "first_file_verified": {
                "type": "boolean"
              },
              "second_file_verified": {
                "type": "boolean"
              },
              "same_session_resumed": {
                "type": "boolean"
              },
              "next_action": {
                "enum": [
                  "sign_in",
                  "update_runtime",
                  "retry_local",
                  "return_to_curriculum",
                  "await_release",
                  "separate_cloud_opt_in"
                ]
              }
            },
            "allOf": [
              {
                "if": {
                  "properties": {
                    "provider": {
                      "const": "codex"
                    }
                  }
                },
                "then": {
                  "properties": {
                    "target": {
                      "const": "local"
                    },
                    "auth_mode": {
                      "const": "managed_chatgpt"
                    }
                  }
                }
              },
              {
                "if": {
                  "properties": {
                    "outcome": {
                      "const": "passed"
                    }
                  }
                },
                "then": {
                  "required": [
                    "verified_at",
                    "first_file_verified",
                    "second_file_verified",
                    "same_session_resumed"
                  ],
                  "properties": {
                    "first_file_verified": {
                      "const": true
                    },
                    "second_file_verified": {
                      "const": true
                    },
                    "same_session_resumed": {
                      "const": true
                    }
                  }
                }
              }
            ]
          }
        }
      }
    },
    "phase3Choice": {
      "description": "The learner's opt-in Phase 3 project and goal. Short nonsecret text only: never credentials, tokens, private data or logs.",
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "project_mode": {
          "enum": [
            "extend_phase_2",
            "existing_project",
            "new_project"
          ]
        },
        "project_ref": {
          "type": "string",
          "minLength": 1,
          "maxLength": 300,
          "description": "Repository or live URL, or the artifacts key of an existing project"
        },
        "goal": {
          "type": "string",
          "minLength": 1,
          "maxLength": 280,
          "description": "What an agent should find, read or do"
        },
        "recommended_level": {
          "enum": [
            "agent-ready-website",
            "agent-cli",
            "agent-api",
            "agent-mcp",
            "agent-native-package"
          ]
        },
        "decided_at": {
          "type": "string",
          "format": "date-time"
        },
        "notes": {
          "type": "array",
          "maxItems": 8,
          "items": {
            "type": "string",
            "minLength": 1,
            "maxLength": 280
          }
        }
      }
    },
    "capabilityVerification": {
      "description": "Compact nonsecret proof for a Phase 3 capability step. Level 1 uses interface website; graduation needs cli, api or mcp, both checks passed and learner confirmation. Never store credentials, tokens, private data or raw logs.",
      "type": "object",
      "additionalProperties": false,
      "required": [
        "interface",
        "client",
        "expected_output_check",
        "negative_case_check",
        "learner_confirmed"
      ],
      "properties": {
        "interface": {
          "enum": [
            "website",
            "cli",
            "api",
            "mcp"
          ]
        },
        "client": {
          "type": "string",
          "minLength": 1,
          "maxLength": 120,
          "description": "The real agent or client that performed the check, with its version when known"
        },
        "operation": {
          "type": "string",
          "minLength": 1,
          "maxLength": 200,
          "description": "The command, HTTP method and path, MCP tool or public URL exercised"
        },
        "expected_output_check": {
          "enum": [
            "passed",
            "failed",
            "not_run"
          ]
        },
        "negative_case_check": {
          "enum": [
            "passed",
            "failed",
            "not_run"
          ]
        },
        "learner_confirmed": {
          "type": "boolean"
        },
        "verified_at": {
          "type": "string",
          "format": "date-time"
        },
        "requirements_revision": {
          "type": "string",
          "minLength": 1,
          "maxLength": 64
        },
        "package_version": {
          "type": "string",
          "maxLength": 80,
          "pattern": "^@?[a-z0-9][a-z0-9._/-]*@[0-9]+\\.[0-9]+\\.[0-9]+(?:-[0-9A-Za-z.-]+)?$",
          "description": "Released package and exact version, for example @uppercut-labs/agent-native@1.0.1"
        },
        "summary": {
          "type": "string",
          "minLength": 1,
          "maxLength": 280,
          "description": "One nonsecret sentence on what was checked"
        }
      }
    }
  }
}


End of instruction packet. Begin or resume from the learner's actual progress, one action at a time.