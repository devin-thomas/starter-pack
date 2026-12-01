---
skill_id: desktop-app
updated: 2026-12-01
---

# Desktop App

Build or improve a fast, measured desktop app on the stack that fits where it runs.

## Use this when

You are making or changing a desktop app for macOS, Windows or Linux, and it has to start fast, stay within a memory budget and feel finished.

## How it works

1. The agent pins down the app's main action, a representative workload and the capabilities it needs, such as text editing, controls, saving, windows and how it will be installed. It reuses your earlier answers and asks only about a decision that changes the work.
2. It picks one branch and its starter:
   - **macOS only:** Swift and SwiftUI.
   - **Windows utility:** a small native Rust app on the fastwin template, for a picker, launcher, tray tool or viewer that must appear instantly.
   - **Content app:** a React page in an Electron shell over a bundled command-line tool or core, for forms, text editing, long lists, sign-in or rich content, and for any app that must run on more than one system from one codebase.
3. It loads the matching [Style](/skills/style) guide before writing code, and takes control choices and keyboard and form conventions from [Better UI](/skills/better-ui).
4. Every branch follows the same rules: dark on first run whatever the system theme, under about 680 MB of memory across all its processes, motion at the fastest connected display's refresh rate, no drawing work while nothing changes, no lost edits when a save fails, and agent launches that never take your focus.
5. It checks the app on each target system and reports separate verdicts for behavior, accessibility and text, pacing, idle, focus and distribution. Anything not checked is marked unverified, and calling the app premium waits for your own use of it.

## Inputs and outputs

Provide the app idea or the existing project, the systems it must run on and a typical workload. You get a working app built from the matching starter, with an existing app's code and data preserved, and a measured report for each system. Linux is built only as a content app and has so far been tested in containers, not in a full GNOME or KDE session; the report says so.

## Try it

> Use Desktop App to build a small Mac app that renames a folder of photos by the date they were taken.
