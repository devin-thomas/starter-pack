---
skill_id: vidchopper-mcp
updated: 2026-12-05
---

# VidChopper MCP

Use the VidChopper MCP server's tools to probe videos, make or check chapters, run exports in the background, follow their progress and verify the clips.

## Use this when

You ask for MCP or the VidChopper tools, or the [VidChopper](/skills/vidchopper) skill picks MCP: chapters still to make or change, an even split, a look at the video first, several videos, a long export, progress, cancelling, or checking finished clips. For a simple one-shot cut, [VidChopper CLI](/skills/vidchopper-cli) is shorter.

Not the right fit for general video editing, cloud media processing, or tools other than VidChopper.

## How it works

1. **Find the tools.** They come from the MCP server `vidchopper` (`mcp__vidchopper__<tool>` in Claude Code). If they are not visible, the agent connects through the [VidChopper](/skills/vidchopper) skill, tells you to start a new session, and stops. It does not use the command line in place of tools you asked for.
2. **Check capabilities.** The agent calls `get_capabilities` once and continues only when ffmpeg and ffprobe are ready.
3. **Get the chapters.** From a ChapterFile you have, from times you typed (used with your names and times as given), from the video's own chapters found with `probe_video`, or from an even split made with `generate_chapters`.
4. **Start the export.** `start_export` returns a run id at once and the export keeps running. The agent follows it with `get_export_status`, waiting up to 20 seconds each call, and uses `plan_export` first only when you ask to see the paths or it needs them in advance.
5. **Check the result.** The agent reports success only when the run `succeeded`, every clip is `published`, and verification has no failed or unchecked clips. It gives you the exact clip and manifest paths.
6. **Recover from collisions and failures.** The server only creates new files. A taken path means nothing was created, and the agent exports into a folder that does not exist yet. A failed or cancelled run keeps its finished clips, and only the chapters that are not published are exported again.

## Inputs and outputs

Provide one or more videos and a ChapterFile, chapter times, an embedded-chapters request, or a number of even chapters. You get the clips, manifests, the status of the run, and a report with the exact paths. Nothing leaves your computer.

## Prerequisites

- **Windows 10/11 x64** or **macOS 15+ on Apple Silicon**
- **VidChopper 1.4.0 or newer** with its MCP server registered for your agent client; the [VidChopper](/skills/vidchopper) skill does the registering. Installing this skill installs it too.
- **ffmpeg and ffprobe 6.1 through 9.x**, installed by you

## Try it

> Use VidChopper MCP to cut my two recordings into chapter clips, follow the exports to the end and give me the clip paths.
