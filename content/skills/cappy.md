---
skill_id: cappy
updated: 2026-12-25
---

# Cappy

Set up and run Cappy to capture reproducible game footage: connect a Godot game or write an adapter for another one, configure capture presets, record, replay, compare builds, and read Cappy errors.

## Use this when

You are making a game and want footage you can reproduce: the same scenario with the same parameters, or a freeform play session replayed exactly, then cut into clips, stills, and thumbnails by FFmpeg. Cappy records through OBS, has a Godot game render every frame offline, or records one window on an Apple silicon Mac. Cappy writes a manifest for every capture with hashes, timing, and the game's event timeline, so a clip can be anchored to a moment like `BOSS_DEFEATED` instead of a guessed second, and two builds can be compared frame by frame.

Not the right fit for general screen recording, video editing, streaming, or configuring OBS itself. Cappy changes your OBS only when a preset asks it to, and the skill tells you before it adds that to a preset.

## How it works

The skill takes the agent from nothing to one verified capture, reading before it records:

1. **Install Cappy and find the project** — Checks Node.js 24+, installs `@uppercut-labs/cappy` as a dev dependency, and finds the game folder that holds `cappy.config.json`. It never installs the unrelated unscoped `cappy` package.

2. **Connect the game** — For Godot, runs `cappy addon install`, which copies the addon into the game and locks its version. For an emulator, a native game or a renderer, writes a small Node adapter with `@uppercut-labs/cappy-adapter`. Then it registers a scenario (a named, parameterized moment) or a replay provider (the game's own input log). Event times are simulation milliseconds, so the same input gives the same timeline.

3. **Write the configuration** — Starts from a minimal `cappy.config.json`. The OBS password stays in an environment variable and never enters the file.

4. **Check, then explore** — Runs `cappy doctor` and `cappy scenarios`, which record nothing, and fixes every failure before anything records.

5. **Capture** — Asks before the first recording, then runs a scenario or records a session and replays it, first with `--no-capture` to verify the playback, then as a capture. Cappy checks every finished video and fails one that is black, frozen or silent. A capture counts only when its manifest says `succeeded`.

6. **Compare and export** — When asked, scores two captures or two builds, exports the timeline as captions, and previews cleanup with `--dry-run` before deleting anything.

## Inputs

- **A game** — a Godot 4.x project, or anything a Node adapter can start, such as an emulator, a native game or Blender
- **A way to record** — an OBS scene that shows the game window, Cappy's own portable OBS on Windows, the movie recorder for Godot, or the window recorder on an Apple silicon Mac
- **Approval** — before the first recording and before any deletion

## Outputs

- A working `cappy.config.json` and capture presets
- Verified captures: master, derivatives, and `manifest.json` under `.cappy/captures/`
- Replayable sessions, comparisons, and timeline exports
- An honest list of what was not verified, such as capture on a host without OBS or a display

## Prerequisites

- **macOS or Windows** (accepted with real OBS, FFmpeg, and Godot 4.7.2) or **Linux** (accepted, real OBS capture not yet verified)
- **Node.js 24 or newer** and the **`@uppercut-labs/cappy`** npm package
- **FFmpeg and ffprobe** — needed for every capture
- **OBS Studio 28+** with its WebSocket server on — needed when a preset records through your own OBS. `cappy obs install` downloads a separate one for Cappy on Windows, and the movie and window recorders need none

## Installation and use

Cappy is a product-specific agent skill that ships inside the `@uppercut-labs/cappy` npm package, at `.agents/skills/cappy/SKILL.md`. Install it in your game project with `npm install --save-dev @uppercut-labs/cappy`; the skill is then at `node_modules/@uppercut-labs/cappy/.agents/skills/cappy/SKILL.md`. Cappy's own tests fail whenever the skill names a command, flag, error code, or addon call that does not exist. Once Cappy is installed, point your agent at the skill:

```text
Read the Cappy skill and help me capture the boss intro in my Godot game.
```

The skill reads before it records: it asks before OBS records the screen and before anything is deleted, and it never stores your OBS password.

## Example

> "My Godot party game has a board turn I want to capture for the trailer, and I want the same shot again after I change the camera."

The agent checks Node 24, installs the Cappy package, runs `cappy addon install`, and registers a `board_turn` scenario with a `seed` parameter. It writes a config with a `trailer` preset that cuts a clip from `DICE_ROLLED` to `TURN_ENDED`, runs `cappy doctor` (all checks pass) and `cappy scenarios` (it lists `board_turn`), then asks before recording. `cappy run board_turn --param seed=7 --preset trailer` produces a master, the clip, and a manifest marked `succeeded`. After the camera change, `cappy compare-builds board_turn base new-camera --param seed=7` captures both builds and shows exactly where the frames differ.

## MCP connections

Cappy includes a local MCP server. From a local agent environment, launch it with `npx @uppercut-labs/cappy mcp -C /absolute/path/to/game` using your actual game folder. Its tools use the same project configuration and environment as the CLI.

This page describes Cappy 2.0.3. In 2.0, a `--json` result says `"kind": "succeeded"` or `"kind": "failed"` where 1.x said `"ok"`. If your scripts read those results, [Migrating to Cappy 2.0](https://docs.uppercut-labs.com/cappy/migrating-to-2/) has each change.

The hosted dvn connection can load the public Cappy skill and references. Capturing footage still runs through the local Cappy CLI or local MCP server on the computer with the game.
