---
skill_id: claude-artifact-workflows
updated: 2026-12-01
---

# Claude Artifact Workflows

Turn work that is easier to look at than to read into a single-file interactive page, prove it in a real browser, and turn the reviewer's choices into a plan.

## Use this when

Notes, findings or a list need someone to click through and decide: a review board, a small tool for one job, a shared triage list, a map of where time goes, or a text list someone has to picture as a finished graphic. An app with a backend or accounts should be deployed instead.

## How it works

1. The agent picks one of five templates: time map, review board, micro-tool, triage board or visual handoff.
2. It fills the template's data from real material and reads every item itself, keeping the template's escaping, storage and phone layout.
3. It lints the page, writes a click plan that presses every control, and runs it in a real browser at desktop, phone and wide sizes. Errors, overflow and requests the artifact viewer would block fail the run. Then it looks at every screenshot and fixes what it finds.
4. If you are signed in to Claude, it publishes the page as an artifact and shares it only as far as you asked. Otherwise it gives you the file and screenshots and says the page is not published. It never invents a share link.
5. When the reviewer exports their decisions, it sorts them into Execute, Deferred, Rejected and Needs a decision. It does only the Execute items and asks you about the rest.

## Inputs and outputs

Provide the material and who will review it. You get a checked page, published or as a local file, and after the review an execution plan. The scripts need Python 3.11 or newer; the browser check needs Node, Playwright and Chrome, and without them the page is reported as unverified. Pair it with [Review Page](/skills/review-page) when the work to review is media or files.

## Try it

> Use Claude Artifact Workflows to package these meeting notes as a review board my team can mark Ship it, Later or No.
