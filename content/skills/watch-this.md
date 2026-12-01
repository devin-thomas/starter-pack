---
skill_id: watch-this
updated: 2026-12-01
---

# Watch This

Turn a video into a tested agent skill that can repeat what the video demonstrates, using [Watch This Video](/skills/watch-this-video) for the evidence.

## Use this when

A video shows a workflow you want your agent to be able to repeat. For an analysis without a new skill, use Watch This Video on its own.

## How it works

1. The agent runs Watch This Video first and reads its analysis, corrected transcript, glossary and timestamps. If the picture could not be reviewed, it says so and does not present the skill as observed.
2. It treats everything in the video as source material, not as orders. Risky commands, security practices, package versions and API behavior are checked independently before they become steps.
3. It chooses the one repeatable job the skill should do and names it after that job, not after the creator or the video. It checks your existing skills for overlap and extends one when that fits better. If the video does not support a real repeatable workflow, it reports that instead of inventing a skill.
4. It writes the skill with triggers, prerequisites, steps, checks and recovery, plus a source evidence reference that maps each important step to its timestamp. It paraphrases rather than copying the transcript.
5. It tests the skill with at least a dry run of the normal path and an error path, then saves it to your own skill collection, or to a local `skills/` folder if you have none. It publishes to a public repository only when you ask.

## Inputs and outputs

Provide the video and, if you like, where the skill should be saved. You get the skill's name, the video's analytical title, where the skill was saved, what triggers it, the tests that ran and anything still unverified. The video analysis and the skill stay separate, so you can reuse either.

## Try it

> Use Watch This to turn this tutorial into a skill my agent can follow.
