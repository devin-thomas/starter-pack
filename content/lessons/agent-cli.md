---
id: agent-cli
kind: lesson
phase: phase-3
level: 2
title: "Level 2: Give your project a command"
label: PHASE 03 / LEVEL 2
summary: Give software that runs on a computer one documented command an agent can run, read as JSON, and see fail clearly.
route: /phases/3/agent-cli
status: current
updated: 2026-12-04
---

# Level 2: Give your project a command

A command-line tool (CLI) lets an agent use your software the way it already uses `git` or `npm`: it runs a command in a terminal, reads what comes back and checks whether it worked. This lesson adds one such command to a project that runs on a computer, such as a desktop app, a script or a local tool. You work on your own project. You do not need a website, an HTTP API, an MCP server or a package.

This lane is one of the two Level 2 choices. A working command that passes the [real-client checks](/phases/3#prove-it-with-a-real-client) completes Phase 3 on its own. If your project is a web app or hosted tool, [the HTTP API lesson](/phases/3/agent-api) fits better.

## Start with your own project

Ask your agent to read your project's source before it changes anything, then agree on three things:

1. **One question or task.** What should an agent be able to ask your software? Pick something you would use: "which books am I reading", "what is in this folder's report", "is this tool available". Reading is a good start.
2. **The code that already does it.** Find the function your app already uses for that. The command calls that function; it does not get its own copy of the logic, so the app and the command cannot disagree.
3. **What must stay out.** Private fields, personal data, file paths you would not share, and every password, key or token. Write them down; your checks will look for them.

That short list is your plan. Review it and give your go-ahead before your agent writes code.

## Design the command

Keep the first version small: one command, maybe two, with the same shape every time.

### Name it and document it

Give the command a short name and a verb: `books list`, `report show 2026-11`. Make `--help` print what it does, its usage, two or three examples and its exit statuses. An agent reads `--help` before it runs anything unfamiliar, so the help text is part of the interface.

### Print JSON an agent can trust

Readable text is fine by default. Add `--json` for agents, and keep that output stable: the same keys in the same order, documented, and changed only on purpose. Include a version field and, when the data changes over time, a date that says how fresh it is.

```json
{
  "api_version": "1",
  "updated": "2026-11-08",
  "book": { "id": "42", "title": "Example title", "status": "reading" }
}
```

Build the output from a list of fields you chose to show (an allowlist) rather than printing your whole record. Then a private field added later stays private until you add it to the list.

### Fail visibly

When something goes wrong, exit with a nonzero status and say what happened in one line. Use a different status for each kind of failure and list them in `--help`:

| Status | Meaning |
| --- | --- |
| `0` | Success |
| `1` | Nothing matched, such as an unknown id |
| `2` | Usage error: unknown command or option, missing or invalid value |
| `3` | The data file cannot be read or is not valid |

Send human error messages to standard error, so standard output stays clean. With `--json`, print the error as JSON too, for example `{ "error": { "code": "not_found", "message": "…" } }`, so an agent can read both outcomes the same way.

### Keep secrets out of every output

A command's output usually ends up in an agent's context and its logs. So:

- Read keys and tokens from the environment or your system's keychain, never from a command-line argument, and never print them.
- Do not echo what the user typed back in an error. Say "Unknown option" and list the valid ones instead.
- Catch errors from parsing files. Some runtimes quote part of the file in their error message, which can expose a private note.
- Check `--help`, success and every error path, in both text and JSON, for your private fields and for a fake secret you planted in the environment.

### Ask before changing anything

If your command can change data, keep the change behind an explicit flag such as `--yes`, offer a `--dry-run` that shows what would change, and have your agent ask you before running it. A read-only command needs none of this, which is one reason it is a good start.

## Make it installable

"Works in my project folder" is not installed. Choose the way your language already distributes command-line tools:

- **Node.js:** a `bin` entry in `package.json`. Install it with `npm install -g` from npm, or share a versioned archive made with `npm pack` and install that file.
- **Python:** a console script entry point, installed with `pipx install` or `uv tool install`.
- **A compiled tool:** a binary placed on the `PATH`, with a release archive for each operating system.

Add `--version`. If you share an archive, publish its SHA-256 checksum next to it and check the checksum before installing. Then install it into a clean folder, outside your project, and run it from there. That is how your agent will meet it.

## Check it yourself

Ask your agent to run these and show you the results:

| Check | What to expect |
| --- | --- |
| `--help` | Usage, examples and exit statuses; status `0` |
| Your command with `--json` | Valid JSON with the documented keys; status `0` |
| An id or input that does not exist | Status `1` and a clear message, also as JSON with `--json` |
| An unknown option | Status `2`, usage hint, the option is not echoed |
| A planted secret in the environment, and your private fields | Absent from every output above |
| Run from a clean folder after installing | Same results |

## Prove it with a real agent

Open a new session in an agent app that can run terminal commands, such as Claude Code or Codex. It has not seen your project. Install the command there or confirm it is installed, then ask:

> Run `books show 42 --json` and tell me the title and status it returns. Then run `books show 999999 --json` and tell me the exit status and the error code.

The check passes when the agent reports the values your data really holds, and reports the failing call's nonzero status and error code without inventing a result. Compare both with what you expect. If the agent guessed or skipped a step, improve the help text or the output and ask again in a fresh session.

## Record your milestone

Ask your agent to mark the `agent-cli` step completed in your private progress file, with a short `verification` object as the [Phase 3 page](/phases/3#save-your-milestones) and the progress guide describe:

```json
"verification": {
  "interface": "cli",
  "client": "<the agent app you used>",
  "operation": "books show 42 --json",
  "expected_output_check": "passed",
  "negative_case_check": "passed",
  "learner_confirmed": true,
  "verified_at": "<when you checked, as an ISO date and time>",
  "requirements_revision": "<the current requirements revision>",
  "summary": "Agent reported the right title and status, and exit 1 with not_found for a missing id."
}
```

Save only these short notes, never logs, keys or private data. With your confirmation, this completes Phase 3.

## See it in an example

Song2Vid is also a command for Terminal and PowerShell, for scripts and for agents. It comes with the app on Mac and on Windows, and makes the same video as the window does. The commands and output lines below are copied from Song2Vid's [docs page](https://song2vid.pages.dev/docs/). That page is `site/docs.md` in song2vid-app at commit `599e3bcb51c8823a17784989e37724c18ed6ddc2`.

Download Song2Vid for your system from [the download page](https://song2vid.pages.dev/). The command is inside the app. Both systems use the command name `song2vid`.

### On a Mac

Move Song2Vid to Applications and open it once (see the first-open step below). Then link the command onto your path:

```sh
mkdir -p ~/.local/bin
ln -sf /Applications/Song2Vid.app/Contents/Helpers/song2vid ~/.local/bin/song2vid
song2vid --version
```

If Terminal says `command not found`, add the folder to your path for zsh, then open a new Terminal window:

```sh
echo 'export PATH="$HOME/.local/bin:$PATH"' >> ~/.zshrc
```

**First open.** The app is not signed with a paid Apple developer account. The first time, macOS says "Song2Vid.app Not Opened". Go to System Settings → Privacy & Security and click **Open Anyway**. The command works after that.

### On Windows

Unzip the download and run `Install Song2Vid.cmd`. It copies the app to `%LOCALAPPDATA%\Programs\Song2Vid`, adds a Start menu shortcut and needs no administrator rights. It stops with a message if Song2Vid is running. To remove the app and its shortcut, run `Uninstall Song2Vid.cmd` in the installed folder. It never removes your data or videos.

**First open.** The app is not signed, so Windows SmartScreen warns about a downloaded copy. Click **More info**, then **Run anyway**.

The installer does not change your path. To run the command from any terminal, run this line once in PowerShell:

```powershell
[Environment]::SetEnvironmentVariable('Path', [Environment]::GetEnvironmentVariable('Path','User') + ";$env:LOCALAPPDATA\Programs\Song2Vid\resources\bin\win32-x64", 'User')
```

Then open a new terminal and run `song2vid --version`. The command is the file `%LOCALAPPDATA%\Programs\Song2Vid\resources\bin\win32-x64\song2vid.exe`, so you can also run it by that full path before you change your path.

The docs page lists the commands this way. `--help` prints help. After a command it prints that command's help. `--skill` prints the agent instructions at `https://song2vid.pages.dev/agent.md`.

```text
song2vid check <audio> <image> [-j]
song2vid check <file> [-j]
song2vid make  <audio> <image> [-o <file.mp4>] [-s <shape>] [-r <resolution>] [-c <h,v>] [-C <codec>] [-w] [-n] [-j] [-q] [-E]
song2vid encoders [-j]
song2vid preview <image> -o <file.png> [-w] [-j] [-E]
song2vid -h | -v | -S | -R | -u
```

`check` reads a song and an image and reports what Song2Vid would make from them. It writes nothing. With one file, it reports only that file: the song's facts, or the image's size and every output size. The kind comes from what is inside the file.

`--dry-run` checks everything and reports what would be made. Writes nothing.

```sh
# What would Song2Vid make from these two files?
song2vid check song.mp3 cover.png

# Plan it without writing anything, as JSON
song2vid make song.mp3 cover.png --dry-run --json
```

With `--json`, every line has `"api_version":"1"` and a `"type"` of `progress`, `result` or `error`. The last line of a run is exactly one `result` or `error`.

```text
{"api_version":"1","type":"progress","stage":"encoding","percent":52.0,"elapsed_seconds":4.1,"remaining_seconds":3.8,"encoder":"apple"}
{"api_version":"1","type":"result","command":"make","output":{"name":"song.mp4","width":1920,"height":1080,"duration_seconds":144.0,"bytes":6153216},"placement":"fit","enlarged":false,"dry_run":false,"codec":"h264","encoder":"apple","encoder_fallback":false}
{"api_version":"1","type":"error","error":{"code":"output_exists","message":"The output file already exists. Use --overwrite to replace it."}}
```

| Status | Meaning | Error codes |
| --- | --- | --- |
| 0 | Success, including `--dry-run` and `check`. |  |
| 1 | An input file does not exist. | `audio_not_found`, `image_not_found` |
| 2 | Usage error. | `usage` |
| 3 | An input can't be used or the chosen Codec is unavailable. | `audio_unreadable`, `image_unreadable`, `image_too_small`, `codec_unavailable` |
| 4 | The output can't be written. | `output_exists`, `output_not_writable`, `output_not_mp4`, `disk_full`, `output_in_use` (Windows only: another program holds the existing output open, so `--overwrite` could not replace it within 2 seconds; nothing changed) |
| 5 | Making the video or preview failed, or `--update` could not reach GitHub. | `export_failed`, `network` |
| 130 | Canceled by a signal or by standard input with `--cancel-on-eof`. The unfinished file is deleted. | `cancelled` |

An agent can read `https://song2vid.pages.dev/agent.md`, or run `song2vid --skill` for the same text. It covers both routes, the window and the command, on Mac and on Windows, and the rules an agent follows: ask before `--overwrite`, leave the input files alone, report only what the command printed, and leave the first-open step to the person.

## Go deeper when it helps

These are optional. Choose one only when your project needs it.

- **Your language's CLI library.** Libraries such as Commander for Node.js or Typer for Python generate help text and check arguments for you.
- **Shell completion and a man page,** once the command has settled.
- **A test that runs the installed command** and fails when output keys change or a private field appears.
- **Uppercut Agent Native.** The released `@uppercut-labs/agent-native` package, version 1.1.0, describes an operation once and serves it as an HTTP API, a command or an MCP tool. It is an optional accelerator. Installing it is not the finish line; a working command that passes the checks is.

When your milestone is recorded, return to [Phase 3](/phases/3#choose-what-an-agent-should-do). One verified level finishes Phase 3. Add an [HTTP API](/phases/3/agent-api) or an MCP tool later when your project needs one.
