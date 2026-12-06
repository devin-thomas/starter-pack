---
skill_id: vidchopper-cli
updated: 2026-12-05
---

# VidChopper CLI

Cut a local video into chapter clips with VidChopperCLI in create-only safe mode, then check every clip.

## Use this when

You ask for the VidChopper command line or CLI, or the [VidChopper](/skills/vidchopper) skill picks it for a quick one-shot cut from a ChapterFile, from chapters embedded in the video, or from times you gave. For several videos, progress or cancelling, use [VidChopper MCP](/skills/vidchopper-mcp).

Not the right fit for general video editing, cloud media processing, or tools other than VidChopper.

## How it works

1. **Check the program.** The agent finds `VidChopperCLI` (`vidchopper` on macOS) and confirms it is 1.4.0 or newer, whose `--help` lists `--non-destructive`. An older program has no safe mode, so the agent does not use it with these flags and tells you to update. It also confirms ffmpeg and ffprobe are installed, and installs nothing itself unless you ask.
2. **Choose the chapter source.** A ChapterFile you have is used exactly as it is. The video's own chapters use `--embedded`. Times you typed go into a new ChapterFile at a path that does not exist yet.
3. **Run in safe mode.** Every export uses `--non-destructive`, which only creates new files: nothing that exists is overwritten, replaced, skipped or renamed, no settings file is written, and nothing asks for confirmation. Your request to cut the video is the permission, so there is no preview step unless you ask for one with `--dry-run`.
4. **Read the JSON result.** The agent reports success only when `data.status` is `succeeded` and every clip is `created` and `verified`, and it gives you the exact media and manifest paths.
5. **Handle a collision.** If a planned path is taken, nothing is created. When you named the destination, the agent reports the paths and stops. Otherwise it runs again into a folder that does not exist yet, and never deletes, moves or overwrites existing files.
6. **Recover from a partial run.** After a failure that came after work started, published clips are kept. The agent cuts only the chapters that failed or were not created, into a new folder.

## Inputs and outputs

Provide a video and a ChapterFile (JSON or YAML, including ChapterBuilder exports), the video's embedded chapters, or the times you want. You get the chapter clips, a manifest per run, and a report with the exact paths.

## Prerequisites

- **Windows 10/11 x64** or **macOS 15+ on Apple Silicon**
- **VidChopperCLI 1.4.0 or newer**, verified against ChapterFile schema 1, export-manifest schema 1 and skill-contract 2
- **ffmpeg and ffprobe 6.1 through 9.x**, installed by you
- The [VidChopper](/skills/vidchopper) skill, which holds the steps for finding and connecting the program. Installing this skill installs it too.

## Try it

> Use VidChopper CLI to cut talk.mp4 into the chapters in talk.chapters.json and check the clips.
