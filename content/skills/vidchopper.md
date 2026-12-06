---
skill_id: vidchopper
updated: 2026-12-05
---

# VidChopper

Connect your agent to the VidChopper installed on your computer, then cut a local video into one clip per chapter through the command line or the MCP server, whichever fits the job.

## Use this when

You mention VidChopper, want your agent connected to it, or ask to split, chop or cut a video into chapters, segments or clips. Start here: this skill chooses between [VidChopper CLI](/skills/vidchopper-cli) and [VidChopper MCP](/skills/vidchopper-mcp) and hands the job to it.

Not the right fit for general video editing, cloud media processing or tools other than VidChopper.

## How it works

1. **Keep the work local.** The agent runs on your computer next to the video, the ChapterFile and the clips. If it runs somewhere that cannot read your files, it gives you the commands to run yourself and stops.
2. **Treat your request as the permission.** Every VidChopper export only creates new files. It never overwrites, replaces or deletes one, so a direct request to cut a video is enough. The agent runs it, verifies it and reports it without asking for a preview or a second yes.
3. **Choose the interface.** If you named one, the agent uses only that one: "command line", "CLI" or "script" mean the CLI, and "MCP" or "the tools" mean MCP. Otherwise a simple one-shot cut of one video with chapters already in a ChapterFile or inside the video goes to the CLI. Chapters still to make or change, more than one video, or progress and cancelling go to MCP.
4. **Connect when needed.** If you ask to connect, or the MCP tools or the command line cannot be found, the agent finds a VidChopper program, reads `agent status`, and registers your client (Claude Code, Codex or Claude Desktop) with `agent register`. It says VidChopper is connected only after the tools appear and `get_capabilities` answers. If you asked for MCP, it stops there and tells you to start a new session, and it does not do the job through the command line instead.
5. **Check the version.** The skill matches VidChopper 1.4.0 or newer. On an older install it gives no new flags, does not call the install safe, and tells you to update. The earlier review-first workflow for 1.2.0 stays available when you ask for it.

## Inputs and outputs

Provide the video and, if you have them, a ChapterFile, the chapter times, or the interface you want. You get the exact clip and manifest paths, and a statement of whether every clip was created and verified. VidChopper never uploads your media.

## Prerequisites

- **Windows 10/11 x64** or **macOS 15+ on Apple Silicon**
- **VidChopper 1.4.0 or newer**, installed by you. The agent never downloads or installs VidChopper or FFmpeg itself.
- **ffmpeg and ffprobe 6.1 through 9.x**

## Try it

> Use VidChopper to connect to my local VidChopper and cut my video into chapter clips.
