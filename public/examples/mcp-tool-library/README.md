# Level 3 workshop: connect your assistant to a tool you built

In this workshop you connect your AI assistant to MCP servers that already exist, call one, and see the difference between a server that only reads and a server that acts. Both servers help make a video. EditBay holds the editing knowledge. Cappy captures the footage.

It takes about 30 minutes. You need a computer with **Claude Code** or the **Codex CLI** (the harness you set up in Phase 2). Connecting the hosted servers needs no install. Cappy's local server needs **Node.js 24 or later** and a game folder you are allowed to capture.

Files in this folder:

- `https://starter.uppercut-labs.com/examples/mcp-tool-library/README.md`: this guide.
- `snapshots/`: recorded `tools/list` answers for the three servers below.

## Three things people call a plugin

These are different things. Knowing which one you are making keeps your promises accurate.

| What it is | Who sets it up | Example | Does it publish anything? |
| --- | --- | --- | --- |
| **An MCP server**: a program that offers tools to any client that speaks MCP | The person who runs it | EditBay's hosted server; Cappy's local server | No. A hosted server is already on the internet. A local server runs where you start it |
| **A connection you add**: you give your own client the server's address or launch command | Each user, in their own client | The steps below | No. Only your client sees it |
| **A host-specific plugin or app**: a package made for one host, such as a Claude plugin or a ChatGPT app, that you upload or submit under that host's rules | The builder, separately for each host | dvn's plugin downloads (see the spotlight below) | Only if you upload or submit it, and a host directory listing is a separate review |

Connecting a server to your assistant is the second row. It does not create a plugin, and no server appears in any app directory on its own.

## The three servers

Addresses, the launch command, transports and authentication are copied from [EditBay's MCP README](https://github.com/devin-thomas/editbay/blob/3ba1d7b95984687fba3d09104d2ce79c8281b708/mcp/README.md) and [hosted guidance note](https://github.com/devin-thomas/editbay/blob/3ba1d7b95984687fba3d09104d2ce79c8281b708/docs/REMOTE-MCP.md) at commit `3ba1d7b`, and from [Cappy's MCP page](https://github.com/uppercut-labs/cappy/blob/2b324b54427a90b10e2ba32b8dd6c597ca10cfa3/site/content/mcp.md) at commit `2b324b5`, the source of Cappy 2.0.3. EditBay's commit was the tip of its repository on December 4, 2026. EditBay is [devin-thomas/editbay](https://github.com/devin-thomas/editbay), Apache-2.0. Cappy is [uppercut-labs/cappy](https://github.com/uppercut-labs/cappy), MIT, and the npm package is `@uppercut-labs/cappy`.

| Server | Address or launch command | Transport | Authentication |
| --- | --- | --- | --- |
| **EditBay**, hosted knowledge | `https://editbay.uppercut-labs.com/mcp` | Streamable HTTP | No sign-in or API key. The server is read-only |
| **Cappy**, hosted guidance | `https://cappy.uppercut-labs.com/mcp` | Streamable HTTP | No account or token. The server only reads |
| **Cappy**, local capture | `cappy mcp -C` followed by your game folder | stdio | The OBS password comes from the server process environment, the variable named in `obs.passwordEnv`. It never comes from a prompt, and it never goes in the JSON config |

EditBay's hosted server lists skills, runbooks and script source as text. It runs nothing, takes no media and never touches your computer. Your agent runs any fetched script locally. Cappy's hosted server is the same idea inside Cappy: four read-only tools for docs, the skill and setup. Cappy's local server is different. You give it your project folder, and its tools can launch the game, record it, make clips with FFmpeg, and delete captures.

## Which tools read, and which act

The lists below match `tools/list` snapshots stored in `snapshots/`. EditBay's was recorded on December 4, 2026, and Cappy's two on December 25, 2026 (America/Chicago). **Reads** means the tool's `readOnlyHint` is true. **Acts** means that hint is false: the tool can change something on the machine where the server runs.

A hosted read-only server needs no trust in your machine. A local action server is given your project folder. It must ask before it records or deletes.

### EditBay hosted

<!-- tools:editbay-hosted -->

| Tool | Kind | What it does |
| --- | --- | --- |
| `list_skills` | Reads | Lists every EditBay skill. The server tells you to start with `video-director` |
| `search_editbay` | Reads | Searches skills, runbooks and docs |
| `get_skill` | Reads | Loads one complete skill. The instructions are for your agent; the server does not run them |
| `read_document` | Reads | Reads one published document path |
| `list_tools` | Reads | Lists the Python scripts as source text. The server does not run them |
| `get_tool` | Reads | Returns one script's source, with its SHA-256, for you to save and run locally |

<!-- /tools:editbay-hosted -->

### Cappy hosted

<!-- tools:cappy-hosted -->

| Tool | Kind | What it does |
| --- | --- | --- |
| `search_docs` | Reads | Finds an official Cappy guide |
| `read_guide` | Reads | Reads one guide, including the bundled skill text |
| `read_skill` | Reads | Returns the public Cappy skill or one of its references |
| `setup_cappy` | Reads | Returns install and MCP setup instructions. It does not install software or change your client |

<!-- /tools:cappy-hosted -->

### Cappy local

<!-- tools:cappy-local -->

| Tool | Kind | What it does |
| --- | --- | --- |
| `cappy_doctor` | Acts | Checks config, the game, FFmpeg and OBS. It may create the managed workspace. It does not launch the game or record |
| `cappy_addon_install` | Acts | Installs or updates Cappy's Godot addon in the project and writes its lock file. It replaces the addon files Cappy manages, and its `destructiveHint` is true |
| `cappy_scenarios` | Acts | Launches the game, lists authored scenarios, then closes the game. It records nothing |
| `cappy_inventory` | Reads | Lists capture, session, comparison and log IDs |
| `cappy_run` | Acts | Captures one authored scenario with the local game and the preset's recorder: OBS, the offline movie recorder or the macOS window recorder |
| `cappy_record` | Acts | Records a replayable session. It can also record an OBS master |
| `cappy_replay` | Acts | Replays a stored session and can capture it with the preset's recorder |
| `cappy_compare` | Acts | Compares two captures and writes a report |
| `cappy_compare_builds` | Acts | Captures the same source with two builds, then compares them |
| `cappy_timeline` | Reads | Reads a timeline as JSON, CSV or WebVTT |
| `cappy_clean` | Reads | Previews a cleanup and reports protected or modified files. It is always a dry run |
| `cappy_delete` | Acts | Deletes the selected Cappy-managed items. It requires `confirmDelete` set to true, and its `destructiveHint` is true |

<!-- /tools:cappy-local -->

`cappy_clean` only reads. It previews a cleanup. `cappy_delete` is a separate tool, and it is the one that deletes. Cappy's own server instructions say to preview with `cappy_clean` before any delete. The agent should also ask you to confirm the OBS scene before the first recording. The OBS password stays in the server's environment.

## Which clients can add them

| Client | Hosted EditBay and Cappy | Local Cappy | Add and remove | Checked |
| --- | --- | --- | --- | --- |
| **Claude Code** | Yes. Streamable HTTP | Yes. A stdio command, as on Cappy's MCP page | `claude mcp add --transport http …` and `claude mcp remove …` ([Claude Code MCP docs](https://code.claude.com/docs/en/mcp)) | The HTTP commands were run headless with Claude Code 2.1.286 on November 8, 2026, against another public HTTP server. Use the same command shape with the addresses in the table above |
| **Codex CLI** | Yes | Yes, with a stdio command in your Codex settings | `codex mcp add … --url …` and `codex mcp remove …` ([Codex MCP docs](https://learn.chatgpt.com/docs/extend/mcp?surface=cli)) | The HTTP commands were run headless with Codex CLI 0.159.2 on November 8, 2026. The local command follows Cappy's MCP page |
| **Grok Build** (desktop, formerly Cursor) | Yes, according to its docs: a `url` entry in `.cursor/mcp.json` | Yes, according to its docs, with a command entry | Remove the server in Grok Build's settings ([Grok Build MCP docs](https://docs.grok.com/build/agents-window/mcp)) | Documentation only |
| **Claude** (web and desktop app) | Yes, when the plan allows a custom connector. The address is public HTTPS | No. A local stdio server is on your computer | Customize > Connectors ([Claude custom connectors](https://claude.com/docs/connectors/custom/add-unlisted)) | Documentation only |
| **ChatGPT** | Yes, on the web, when your plan and workspace role allow a custom MCP server | No. Custom MCP servers are added on the web and need a public address | Settings > Plugins > Disconnect ([OpenAI: custom MCP servers](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt), [managing apps](https://help.openai.com/en/articles/20001494-connecting-and-managing-app-accounts-in-chatgpt)) | Documentation only |

On the Claude Free plan you can add one custom connector, and on Team and Enterprise plans an Owner adds it. There is no supported way to add Cappy's local server from a phone.

## Step 1: read EditBay's video-director skill

EditBay needs no account. Add it, then ask your agent to load the skill the server names first.

Claude Code:

```sh
claude mcp add --transport http editbay https://editbay.uppercut-labs.com/mcp
claude mcp list
```

Codex CLI:

```sh
codex mcp add editbay --url https://editbay.uppercut-labs.com/mcp
codex mcp list
```

`claude mcp list` should show `editbay` with `✔ Connected`. Start a new session and ask:

> Use the EditBay MCP server. Call get_skill for the skill named video-director. In one sentence, say what that skill is for, and name the tool you called.

Check two things:

1. The client shows a call to `get_skill` (it may call `list_skills` first).
2. The answer describes an editing runbook and mentions no local file it claims to have changed. EditBay only reads.

Then remove it when you are done with this step:

```sh
claude mcp remove editbay
codex mcp remove editbay
```

## Step 2: read Cappy's hosted guidance

Cappy's hosted server is the read-only half of the same product. Add `https://cappy.uppercut-labs.com/mcp` the same way, under the name `cappy-docs`.

Ask:

> Use the cappy-docs MCP server. Call read_guide or read_skill and tell me, in one sentence, whether this server can record my screen.

The answer should say that this hosted server cannot record your screen. The tool it calls is one of `search_docs`, `read_guide`, `read_skill` or `setup_cappy`. All four only read. Then remove `cappy-docs`.

## Step 3: Cappy on your computer

Do this only with a game folder you are allowed to capture. Install Cappy in that project (the snapshot used `@uppercut-labs/cappy` 2.0.3):

```sh
npm install --save-dev @uppercut-labs/cappy
npx @uppercut-labs/cappy --version
```

The launch command from Cappy's MCP page is `cappy mcp -C` followed by the game directory. In a client's config, that looks like this. Replace the sample directory with the absolute path of the game that contains `cappy.config.json`:

```json
{
  "mcpServers": {
    "cappy": {
      "command": "npx",
      "args": ["@uppercut-labs/cappy", "mcp", "-C", "/absolute/path/to/game"]
    }
  }
}
```

Put the OBS password in the server process environment, using the variable named in `obs.passwordEnv`. Leave it out of the JSON and out of anything you paste to the agent.

Before the first recording, the agent should ask you to confirm the OBS scene. A capture through OBS needs a visible game, a running OBS, a prepared scene, and FFmpeg. Start with `cappy_doctor`, then `cappy_scenarios`. Those tools act (they can write the workspace, and scenarios launches the game), and they record nothing.

When you are ready to throw a capture away, call `cappy_clean` first. It previews the cleanup. Call `cappy_delete` only after you have read that report, and only with `confirmDelete` set to true.

Removing the local server means deleting that config entry and restarting the client. Stopping the process stops the tools. Cappy's files stay in the project until you delete them on purpose.

## The safety difference

EditBay, and Cappy's hosted server, answer over HTTPS and only read. They never see your disk, your OBS password or your game. You can connect them to learn the shape of an MCP tool.

Cappy's local server is the other kind. You start it with your project folder. Its acting tools can launch that game and write capture files there. `cappy_delete` can remove Cappy-managed files. Give that server only the folder you mean, and require a question before a recording or a delete.

## Make your own

Now give your own project one MCP tool. Your agent can use what you just saw: a hosted server that only reads, and a local server that acts only with a clear confirm.

1. **Choose one question an agent should answer from your project**, using data your project already shows publicly. Start read-only.
2. **List the fields that may leave the server**, and return only those.
3. **Describe the tool for the model**: a clear name, a description, and an input schema with a description for each argument.
4. **Fail clearly**: a wrong input returns a short error that says what to do instead, without repeating the input back. Never ask for, accept, log or return a password, key or token.
5. **Keep a local server on your own machine while you learn**, and keep a hosted server limited to public data.
6. **Connect, call, break, undo**: repeat the checks above against your own server.

Actions that change things need more care: a separate tool for each action, your explicit approval for each one, and a real sign-in on any server other people can reach. Cappy shows one version of that split: `cappy_clean` previews, and `cappy_delete` is the tool that deletes.

## Record your result

Phase 3 counts an MCP capability when a real client calls **your own** server's tool, the answer is checked, one failure is checked, and you confirm it. Practicing with EditBay or Cappy does not count on its own. Your agent saves a short note in the `agent-mcp` step of your private progress file, for example:

```json
{
  "interface": "mcp",
  "client": "Claude Code 2.1.286 with Claude Sonnet",
  "operation": "reading_tracker.list_books",
  "expected_output_check": "passed",
  "negative_case_check": "passed",
  "learner_confirmed": true,
  "verified_at": "2026-11-09T17:00:00Z",
  "summary": "Client discovered the tool, listed my current books, and got a clear error for an unknown shelf"
}
```

No passwords, keys, tokens, logs or private data go in that file.

## Where these facts come from

- **EditBay** commit `3ba1d7b95984687fba3d09104d2ce79c8281b708`. Address `https://editbay.uppercut-labs.com/mcp`, transport Streamable HTTP, authentication none. Server name `editbay`, version `0.1.0`, in the snapshot.
- **Cappy** commit `2b324b54427a90b10e2ba32b8dd6c597ca10cfa3`. Hosted address `https://cappy.uppercut-labs.com/mcp`, Streamable HTTP, no account or token, server name `cappy-guidance`, version `2.0.3`. Local launch `cappy mcp -C` and a game folder, transport stdio, OBS password from the environment.
- **Tool lists** are the `tools/list` results in `snapshots/editbay-hosted.json`, `snapshots/cappy-hosted.json` and `snapshots/cappy-local.json`, recorded December 4, 2026 for EditBay and December 25, 2026 for Cappy (America/Chicago). The local list came from `@uppercut-labs/cappy` 2.0.3.
- **Clients** change often. If an add or remove command differs, follow the linked docs.

## Spotlight: dvn, a personal plugin you can connect today

[dvn](https://dvn.pw/) is a skill companion for agents by Devin Thomas, who also makes Starter Pack. Its public page shows all three rows of the table at the top in one place:

- **An MCP server** with no sign-in for public skills, `https://dvn.pw/agent-native/v1/mcp`. On November 8, 2026 it offered four tools (`resolve_skill`, `list_skills`, `read_skill_reference`, `get_skill_status`), all marked read-only.
- **A connection you add**: step-by-step custom connector instructions for Claude and ChatGPT, with "No sign in" for public skills.
- **Host-specific plugins**: separate plugin ZIP files for Claude and ChatGPT that you upload to your own account yourself. Downloading one does not install it, and the page says plainly that dvn's public ChatGPT app is not published yet. That is the honest version of "a plugin": nothing appears in a directory until the host reviews and lists it.

Try it the same way as step 1:

```sh
claude mcp add --transport http dvn https://dvn.pw/agent-native/v1/mcp
```

Ask "Use dvn to list its public skills. Is there a skill named starter-pack?", check that the client called `list_skills`, then remove it with `claude mcp remove dvn`. Private dvn skills need a separate sign-in; this workshop uses only the public server.
