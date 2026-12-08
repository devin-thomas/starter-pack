---
id: agent-api
kind: lesson
phase: phase-3
level: 2
title: "Level 2: Give your project an HTTP API"
label: PHASE 03 / LEVEL 2
summary: Give a web app or hosted tool one documented, read-only HTTP endpoint an agent can call, check and see fail clearly.
route: /phases/3/agent-api
status: current
updated: 2026-12-04
---

# Level 2: Give your project an HTTP API

An HTTP API lets an agent ask your web app a question over the internet and get structured data back, without clicking through pages. This lesson adds one documented endpoint to a project that already runs on the web, such as a site, a tracker or a hosted tool. You work on your own project. You do not need a command-line tool, an MCP server or a package.

This lane is one of the two Level 2 choices. A working endpoint that passes the [real-client checks](/phases/3#prove-it-with-a-real-client) completes Phase 3 on its own. If your project runs on a computer rather than the web, [the command lesson](/phases/3/agent-cli) fits better.

## Start with your own project

Ask your agent to read your project's source and its live site before it changes anything, then agree on four things:

1. **One question.** What should an agent be able to ask your app? "Which books am I reading", "what is on this week's schedule", "is this tool available". A read-only endpoint is a good start.
2. **The code that already answers it.** The endpoint calls the same function or query your pages use. It does not get its own copy of the logic.
3. **What is public.** Choose the fields the endpoint returns. Everything else, such as private notes, personal data and anything behind a sign-in, stays out.
4. **What stays protected.** Anything that changes data or shows private data keeps the sign-in and permission checks your app already has. A public endpoint never skips them.

That short list is your plan. Review it and give your go-ahead before your agent writes code.

## Design the endpoint

### One address, one method

Use `GET` for reading, on a stable path with a version in it, such as `/api/v1/books` for a list and `/api/v1/books/42` for one item. A version in the path lets a later `v2` change the shape without breaking anyone using `v1`. Accept only the query parameters you document, and reject everything else with an error instead of ignoring it. Then nobody can ask for a field you did not mean to share.

### A response an agent can trust

Return JSON with `Content-Type: application/json`, the same keys every time, a version field, and a date that says how fresh the data is. Build each item from a list of fields you chose to show (an allowlist), not from the whole database row.

```json
{
  "api_version": "1",
  "updated": "2026-11-08",
  "book": { "id": "42", "title": "Example title", "status": "reading" }
}
```

### Errors with one shape

Every failure uses the right status code and the same JSON shape, so an agent can read it like any other answer:

```json
{ "api_version": "1", "error": { "code": "not_found", "message": "No book has that id.", "status": 404 } }
```

| Status | When |
| --- | --- |
| `200` | Success |
| `400` | Unknown or invalid parameter |
| `401` or `403` | The operation needs a sign-in or a permission the caller does not have |
| `404` | Nothing has that id, or there is no endpoint at that address |
| `405` | Wrong method, with an `Allow` header naming the right ones |
| `429` | Too many requests, with a `Retry-After` header |

Error messages explain what to change. They never include stack traces, keys, private data or the caller's own sensitive input.

### Limit how often it is called

Rate limiting protects your app and your costs. Use your host's rate-limiting service where it has one (Cloudflare Workers has a rate-limiting binding, for example) and answer `429` with `Retry-After` when a client goes over. A counter kept in your server's memory is only a courtesy limit: each server instance counts on its own and a restart clears it.

### Keep protected operations separate

Writing data, such as lending a tool or adding a book, belongs behind your app's sign-in, checked on every request. Keep those routes separate from the public read-only ones and answer `401` when the caller is not signed in. Never accept a password or key in a URL, and only allow other websites to read (`Access-Control-Allow-Origin`) endpoints that are public and read-only.

## Document it

Describe the endpoint in an [OpenAPI](https://spec.openapis.org/oas/v3.1.0) document, a JSON or YAML file that lists each path, its parameters, its responses and their shapes. Serve it at a stable address next to the API, such as `/api/v1/openapi.json`, and add a short README section with an example request. Add a test that checks real responses against the document, so the two cannot drift apart.

## Deploy and check from outside

Your test suite is not what an agent receives. Deploy, then check the live address with ordinary HTTP requests. Ask your agent to run these and show you the results:

| Check | What to expect |
| --- | --- |
| Your endpoint | `200`, JSON, the documented keys, a version and a freshness date |
| An id that does not exist | `404` with the error shape |
| An unknown query parameter | `400` with the error shape |
| A protected operation without a sign-in | `401`, and nothing changes |
| The OpenAPI document | `200`, and it matches the responses above |
| Your private fields | Absent from every response and from the document |

```sh
curl -si https://example.com/api/v1/books/42
curl -s https://example.com/api/v1/books/999999
curl -s "https://example.com/api/v1/books?include=notes"
```

## Prove it with a real agent

Open a new session in an agent app that can fetch web addresses or run `curl`, such as Claude Code or Codex. It has not seen your project. Give it the endpoint's address and ask:

> Fetch `https://example.com/api/v1/books/42` and tell me the title and status it returns. Then fetch `https://example.com/api/v1/books/999999` and tell me the HTTP status and the error code.

The check passes when the agent reports the values your live data really holds, and reports the failing request's status and error code without inventing a result. Compare both with what you expect. If the agent cannot use the endpoint, improve its documentation or error messages and ask again in a fresh session.

## Record your milestone

Ask your agent to mark the `agent-api` step completed in your private progress file, with a short `verification` object as the [Phase 3 page](/phases/3#save-your-milestones) and the progress guide describe:

```json
"verification": {
  "interface": "api",
  "client": "<the agent app you used>",
  "operation": "GET https://example.com/api/v1/books/42",
  "expected_output_check": "passed",
  "negative_case_check": "passed",
  "learner_confirmed": true,
  "verified_at": "<when you checked, as an ISO date and time>",
  "requirements_revision": "<the current requirements revision>",
  "summary": "Agent reported the right title and status, and 404 not_found for a missing id."
}
```

Save only these short notes, never logs, keys or private data. With your confirmation, this completes Phase 3.

## See it in an example

[Perfect Playlist](https://perfectplaylist.dev) is a command and Python package for a real problem: asking an AI to generate a Spotify playlist passes the request through layers that can change the songs and their order. It builds the playlist you chose, exactly as you chose it. Install the released package from PyPI. Version 1.0.0 is the package built in its live QA notes. Its agent skill is published from the repository onto the site.

The claims here match the README, CLI contract, implementation plan and live QA notes at commit `c76f628d235ad5ae791593c0eddc82b7acb13c47`. Copy these addresses:

```text
https://github.com/devin-thomas/perfect-playlist/blob/c76f628d235ad5ae791593c0eddc82b7acb13c47/README.md
https://github.com/devin-thomas/perfect-playlist/blob/c76f628d235ad5ae791593c0eddc82b7acb13c47/docs/CLI-CONTRACT.md
https://github.com/devin-thomas/perfect-playlist/blob/c76f628d235ad5ae791593c0eddc82b7acb13c47/docs/IMPLEMENTATION-PLAN.md
https://github.com/devin-thomas/perfect-playlist/blob/c76f628d235ad5ae791593c0eddc82b7acb13c47/docs/LIVE-QA.md
https://perfectplaylist.dev/SKILL.md
```

The commands below are copied from that README and CLI contract. They do not name a track or a playlist. You supply your own after Search and Inspect.

```sh
python -m pip install perfect-playlist
perfect-playlist --help
```

You need Python 3.11 or newer and your own Spotify developer app. Register a loopback redirect address such as `http://127.0.0.1:8888/callback`. Keep the client ID and secret in a private file outside the project:

```env
SPOTIPY_CLIENT_ID=your_client_id_here
SPOTIPY_CLIENT_SECRET=your_client_secret_here
SPOTIPY_REDIRECT_URI=http://127.0.0.1:8888/callback
```

Point the command at that file, then sign in once. The README shows this on PowerShell:

```powershell
$env:PERFECT_PLAYLIST_SECRETS_FILE='C:\path\to\spotify-secrets.env'
perfect-playlist auth login
```

Keep `PERFECT_PLAYLIST_SECRETS_FILE` set whenever you run the command, or set the three `SPOTIPY_*` variables directly. Tokens are stored in the operating system's user cache, not in the project.

Search and Inspect only read. Build and Add take a Source of exact track references:

```text
perfect-playlist search QUERY
perfect-playlist inspect TRACK_REFERENCE
perfect-playlist build SOURCE --name "Road Trip"
perfect-playlist add SOURCE --target PLAYLIST
perfect-playlist verify LEFT RIGHT
perfect-playlist export SOURCE --out playlist.yaml
```

With no `--name` or `--target`, Build creates a new public playlist named `My Perfect Playlist`, and adds a numeric suffix when you already own that name. Use `--target` only for an empty playlist you own. Add requires `--target` and appends without changing earlier tracks or visibility.

Perfect Playlist was built from one reconciled implementation plan. That plan orders three parent tasks so each waits on the one before it, then chains the child tasks in the same dependency order. Its execution prompt selects and completes the single next executable child. An independent final review checked the finished implementation against the CLI contract. The plan is `docs/IMPLEMENTATION-PLAN.md`. The review's evidence is `docs/LIVE-QA.md`. The one-child prompt is `.ralph/TASK-EXECUTION-PROMPT.md`. Copy its address:

```text
https://github.com/devin-thomas/perfect-playlist/blob/c76f628d235ad5ae791593c0eddc82b7acb13c47/.ralph/TASK-EXECUTION-PROMPT.md
```

## Use someone else's API with care

The endpoint you add to your own project is one side of an HTTP API. Perfect Playlist is the other side: a careful client of Spotify's API. These five decisions are what to copy when you call an API you do not control. Each one is in the file named here, at the commit above.

1. **Use your own developer app.** A Spotify developer app, a loopback redirect address, and a one-time sign-in. The client ID and secret stay in a private file outside the project. Tokens stay in the operating system's user cache. [`perfect_playlist/auth.py`](https://github.com/devin-thomas/perfect-playlist/blob/c76f628d235ad5ae791593c0eddc82b7acb13c47/perfect_playlist/auth.py) loads that file and the three `SPOTIPY_*` variables. [`perfect_playlist/config.py`](https://github.com/devin-thomas/perfect-playlist/blob/c76f628d235ad5ae791593c0eddc82b7acb13c47/perfect_playlist/config.py) puts the token cache in the user cache directory.
2. **Read before you write.** Search and Inspect only read. Build and Add take exact track URIs, never a song name to guess from. [`perfect_playlist/search.py`](https://github.com/devin-thomas/perfect-playlist/blob/c76f628d235ad5ae791593c0eddc82b7acb13c47/perfect_playlist/search.py) searches and inspects without writing. [`perfect_playlist/track_refs.py`](https://github.com/devin-thomas/perfect-playlist/blob/c76f628d235ad5ae791593c0eddc82b7acb13c47/perfect_playlist/track_refs.py) accepts only a Spotify track URI or an `open.spotify.com` track URL.
3. **Respect the API's limits.** Tracks are added in batches of 100, and the batches stay in order. [`perfect_playlist/playlist.py`](https://github.com/devin-thomas/perfect-playlist/blob/c76f628d235ad5ae791593c0eddc82b7acb13c47/perfect_playlist/playlist.py) splits the list into those batches and sends them from first to last.
4. **Check what the API stored.** Spotify has accepted a request for a private playlist and then reported the created playlist as public. Perfect Playlist reads the playlist back and fails before adding tracks when the stored visibility is wrong. A private build fills an empty private playlist you already own, one Spotify already reports as private, instead of claiming it can create a private playlist reliably. That check is in `perfect_playlist/playlist.py`.
5. **Do not retry a half-finished write.** Add appends. If a later batch is rejected, tracks from an earlier batch may already be stored, so sending the same batch again could append them twice. `perfect_playlist/playlist.py` does not send the failed batch again. It reports the playlist and the failure, and says the playlist may be incomplete.

This site does not serve Perfect Playlist. The commands run on your computer, against your Spotify app.

## Go deeper when it helps

These are optional. Choose one only when your project needs it.

- **Your framework's API tools.** Many frameworks can generate the OpenAPI document from your route definitions and validate requests for you.
- **Caching with `ETag`,** so clients can ask whether data changed without downloading it again.
- **Signed-in reads.** When an agent should read a user's own private data, use your app's existing sign-in and give the agent its own limited token, rather than making that data public.
- **Uppercut Agent Native.** The released `@uppercut-labs/agent-native` package, version 1.1.0, describes an operation once and serves it as an HTTP API, a command or an MCP tool. It is an optional accelerator. Installing it is not the finish line; a working endpoint that passes the checks is.

When your milestone is recorded, return to [Phase 3](/phases/3#choose-what-an-agent-should-do). One verified level finishes Phase 3. Add a [command](/phases/3/agent-cli) or an MCP tool later when your project needs one.
