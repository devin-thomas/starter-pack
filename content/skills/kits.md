---
skill_id: kits
updated: 2026-11-28
---

# Kits

Check the Uppercut Labs kits for a released package before your agent writes new code, and use the package when it fits.

## Use this when

Your agent is about to write a helper, client, wrapper or utility that a shared package might already cover, such as retrying HTTP calls, reading controller input or building a beat grid. Run it with no argument to check every need of the current task, or name one need to look for.

## How it works

1. The agent lists what the task needs, with the language and runtime each part must run in.
2. It reads the whole catalog at [kits.uppercut-labs.com](https://kits.uppercut-labs.com/) and compares each need with every package description, not just names that match a keyword.
3. For each candidate it reads the package README to confirm the API and runtime, and checks whether your project already depends on it.
4. It gives each need one verdict. **Fit** comes with the package version, its install line and a short example, and the agent installs it and uses it. **Partial** says what the package covers, and the agent writes only the gap. **No kit** means the agent writes the code.

## Inputs and outputs

Provide the task or a single need. You get a verdict for each need with the install line copied from the catalog, and on a fit, the package installed in your project.

## Try it

> /kits retry HTTP requests with exponential backoff in Python
