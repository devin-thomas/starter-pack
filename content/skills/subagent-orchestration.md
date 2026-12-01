---
skill_id: subagent-orchestration
updated: 2026-12-01
---

# Subagent Orchestration

Plan and supervise bounded parallel sub-agents for investigation, implementation, review and verification.

## Use this when

A task splits into independent parts, such as separate research areas, competing explanations, code that does not overlap or an independent check, and parallel workers would finish it faster or better. Small, step-by-step or tightly coupled work stays with one agent.

## How it works

1. The agent maps what depends on what and decides whether delegating is worth it. Asking for this skill is a request to consider delegation, not to start agents for their own sake.
2. It reads your worker preferences from the skill's configuration: model and effort per role and harness, and limits on how many workers run and how deep they nest. Your explicit choice wins, and a preference the harness cannot honor is reported.
3. Each worker gets one objective, its inputs, its own files or hypothesis, what it may and may not do, and an output it can be checked against.
4. It uses the harness's own subagents. A separate CLI agent through [Agent CLI](/skills/agent-cli) is used only when you want one. With no way to start workers, it does the work itself and says so.
5. It checks the reports against files and evidence, runs the combined tests, and reports one outcome with a routing receipt: roles, worker count, route, the model and effort asked for and observed, and the checks that ran.

## Inputs and outputs

Provide the task and any worker preferences. You get one integrated, verified result and its receipt. The skill never changes accounts, providers, billing or global settings on its own, and it does not grant workers any permission the parent agent lacks.

## Try it

> Use Subagent Orchestration to investigate these three flaky tests in parallel, one worker per test, then verify the fix.
