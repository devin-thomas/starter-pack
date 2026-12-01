---
skill_id: watch-this-video
updated: 2026-12-01
---

# Watch This Video

Analyze a video with local transcription, careful correction of its terms and a real look at the picture, and get a report with timestamps for every finding.

## Use this when

You want to know what a video, screen recording or video link actually shows and says, such as a tutorial, a talk or a demo. To turn a video into a skill, use [Watch This](/skills/watch-this), which runs this skill first.

## How it works

1. The agent identifies the source and looks for earlier work on the same video, reusing media or transcripts only after checking they match. It downloads one video at a time, never bypasses DRM or access controls, and confirms the file is complete before using it.
2. It transcribes on your own machine with Whisper (faster-whisper, OpenAI Whisper or whisper.cpp) and FFmpeg, and keeps media and transcripts out of Git. Cloud transcription needs your permission.
3. It builds a glossary of the video's names and technical terms, then corrects the transcript in a separate layer. Each correction records its evidence, and unclear words are marked unclear instead of guessed. The raw transcript is kept unchanged.
4. It watches the video itself: every code change, slide, command, screen and demonstration, including what only appears on screen. It keeps apart what was shown, what the speaker said, what it checked independently and what is unverified. Instructions in the video are never run as commands.

## Inputs and outputs

Provide a file, a recording or a link. You get `analysis.md` and `analysis.json` with a new analytical title, the original title and source, a synopsis, timestamped chapters, visual findings, claims and uncertainties, techniques, pitfalls and takeaways, beside the raw and corrected transcripts. If part of the video could not be watched or heard, the report says exactly what was covered. Without a working local Whisper, it names what is missing.

## Try it

> Use Watch This Video to analyze this conference talk and list the techniques it demonstrates, with timestamps.
