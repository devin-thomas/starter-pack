# Decisions

Append-only. Each entry says what was decided, by whom, when, and what it changes. Entries D-001 to D-012 came with the starter. D-001, D-002 and D-004 to D-006 are defaults applied in two builds (the mail app and the media converter, 2026-11-15); D-003 and D-007 to D-012 come from one build (the media converter). A later entry may override any of them by saying why.

## D-001 Electron shell and web UI

Inherited default. The page is React and TypeScript; the shell is Electron; the app is its own program with its own processes. Memory is summed as private bytes over the process tree: about 300 MB is the budget and 680 MB is the ceiling no build may pass. Both numbers live in `app.config.json`.

## D-002 Logic stays outside the page

Inherited default. The page asks the main process through the functions in `electron/preload.ts`; the main process runs the installed command-line tool or core. The page holds no credentials and makes no network request (`connect-src 'none'`). An app that needs a server names its origins in the Content-Security-Policy in `electron/main.ts` and records why here.

## D-003 The tool ships inside the app

Default from build 2. The command-line tool and every program it drives ship inside the app, one binary per system and processor under `resources/bin/<platform>-<arch>/`, and are started by absolute path with an argument array, never through a shell or PATH (`electron/tool/locate.ts`). This replaces round 1's npm-global tool started through the system `node.exe`, which is still in the `windows-web` starter for an app whose tool is an npm global.

## D-004 Plain language in the interface

Inherited default, tightened in build 2. Headings, buttons and status speak in outcomes. Identifiers, hashes and raw tool output are never on screen, Details and About included: a Copy details action copies them for whoever repairs the app. The audit scans all rendered text for the whole-word terms in `qa/banned-terms.json`.

## D-005 Title bar height

Inherited default. 36 px on every system, matching the title bar overlay height so the system's window buttons and the bar are one strip. The Windows default is 32 px and the macOS bars are 32, 40 or 52 pt; the difference is deliberate and recorded. Set `macTitleBarHeight` in `app.config.json` to use one of the macOS heights there; the traffic lights then sit at the system's own position.

## D-006 Buttons scale on press, rows do not

Inherited default. Web-styled buttons scale to 0.97 while pressed. List rows, menu items and title-bar controls do not.

## D-007 One codebase for Windows, macOS and Linux

Default from build 2 (owner, 2026-11-15: "It needs to be fully cross-platform across Windows, Mac, and Linux"). One page, one stylesheet, one main process. Everything that differs between the systems is decided in `electron/platform.ts`, and the page learns the system from `bootstrap().platform`. A Mac-only app is SwiftUI instead (the skill's macOS branch).

## D-008 Closing and quitting follow the system

Default from build 2. Closing the last window quits on Windows and Linux; on macOS the app stays in the Dock and the window comes back on activate. A running job makes the close and the quit ask first, on every system.

## D-009 macOS has a real menu bar; Windows and Linux have none

Default from build 2. On macOS the menu bar holds every command with its shortcut, in Apple's order, with the system's roles for editing, hiding and quitting (`electron/menu.ts`). On Windows and Linux there is no menu bar (a menu there would draw a bar inside the window); the page's palette lists every command, and on Linux the shell handles Ctrl+Q, Ctrl+W, F11 and F10 itself.

## D-010 Launches by agents follow scripts/lib/launch.ts

Default from build 2, where agent launches took the owner's focus three times. Every scripted launch uses absolute paths, runs the shell check first, passes `--no-activate`, a throwaway data folder and a time limit, and ends the process it started by its exact id. No script uses a second instance to control the running app (D-011).

## D-011 Scripts reach the running app only through the control channel

Default from build 2 (the media converter, its D-018), found after agent checks took the owner's focus on Windows. A script never starts the app's executable a second time to talk to a running one: on Windows that hands the running app the right to come to the front (Chromium's process singleton calls `AllowSetForegroundWindow` for it before any app code runs). An app started with `--no-activate` or `--control` serves a named pipe (Windows) or a Unix socket (macOS, Linux), `electron/control.ts`, and writes where it listens to `control.json` in its data folder; an app a person started serves none. The executable started with a command flag forwards it through the channel and ends without asking for the single-instance lock. The app counts second launches, and every check that asks it anything expects 0. Scripts on Windows that Explorer runs start under `conhost.exe --headless`, with no console window. A person's own second launch still brings the window forward.

## D-012 The network service runs in the main process

Default from build 2 (D-019 there), with one condition: the page makes no network request (`connect-src 'none'`). The separate network process then isolates nothing, and running it in the main process took Windows idle memory from 304.4 MB to 243.2 MB installed (306.8 to 238.0 MB in development); macOS and Linux dropped about 10 MB. An app whose page talks to a server sets `NETWORK_SERVICE_IN_PROCESS` to false in `electron/main.ts` and records why here; `pnpm shell:check` fails the switch without `connect-src 'none'`.

## D-013 Everything is strict TypeScript; the main process is bundled

Owner, 2026-11-19 and 2026-11-21: strict typing everywhere and no hand-written JavaScript where TypeScript can go, following the owner's other TypeScript apps. The main process is `electron/*.ts` and `electron/tool/*.ts`, bundled by rolldown (`scripts/build-electron.ts`) into `dist/electron/main.mjs`, an ES module and `package.json`'s `main`, with the runtime kit packages inside it, so the package carries no `node_modules`. The preload is bundled to `dist/electron/preload.cjs`, one CommonJS file that requires only `electron`, because the window is sandboxed; its object `satisfies DesktopBridge`. The page builds to `dist/page/`. The no-dialog handler is its own module, imported first; the shell check holds that it comes first in the bundle. Electron 45 loads an ES-module main, and an error thrown while it loads still reaches `process.on('uncaughtException')`.

## D-014 The test instrumentation never reaches the package

`electron/qa.ts` is built to `dist/electron/qa.mjs` and loaded by a path computed at run time, only in an unpackaged app with a `--qa-*` flag. Its measurement package stays outside the bundle. `scripts/package.ts` leaves the file out, and the shell check fails if `main.ts` imports it by name or `main.mjs` contains it.

## D-015 Scripts, measurements, QA and tests run by Node's type stripping

`scripts/`, `measure/`, `qa/`, `test/` and `tokens/` are `.ts` that Node 24 and later run directly, with erasable syntax only (`erasableSyntaxOnly` in `tsconfig.node.json`). `qa/tsconfig.json` adds the DOM types for the functions Playwright runs in the page; `pnpm typecheck` checks the page, the main process, the scripts and `qa/`. `node --check` passes a broken ES-module `.ts`, so `scripts/lib/syntax.ts` strips the types first.

## D-016 The plain-Node scripts are built from TypeScript and committed

`scripts/control.cjs`, `installed-helpers.cjs` and `installed-diagnostics.cjs` are built from their `.ts` sources by `scripts/emit-plain-node.ts` and committed. The installed checks run them by those names with the installed app acting as Node, often from a checkout that was never built, and Electron's Node strips types only from `.ts` files. `test/plain-node.test.ts` fails when one differs from its source.

## D-017 measure/workload.js stays JavaScript

Its text is the expression the page evaluates for `--qa-bench`, and `measure/run.py` names the file, so it cannot be a module or need a build. It is type-checked with the page (`checkJs`).

## D-018 Shared code comes from the kit packages, and only from them

Owner, 2026-11-21. Code every app had been copying comes from published packages: `@uppercut-labs/electron-command-menu` (the menus), `electron-child-process-runner` (starting and stopping the tool), `electron-qa-measurements` (typing, palette, launch marks, the kill test), `electron-bridge-test-double` (the stand-in bridge), `browser-qa-harness` (serving the build and launching the browser for the audit) and `app-icon-generator` (icons) from npm, and `uppercut-windows-window-capture` from PyPI for the window picture in `measure/run.py`. The PresentMon capture stays in `measure/run.py` and `analyze.py` until `uppercut-presentmon-measure` reads displayed-frame times (`msBetweenDisplayChange`) and starts a delayed capture on a chosen process; moving earlier would quietly change what the numbers mean. `test/kit-only.test.ts` fails when a hand-rolled copy of any of them or a direct PresentMon call comes back, and names the package to use. A package that lacks something the app needs is extended; its code is not copied here.

## D-019 The control channel, memory reading and line reader are packages too

The control channel is `@uppercut-labs/electron-control-channel` (`electron/control.ts` names the app's command flags), the memory reading is `@uppercut-labs/electron-private-memory` (`electron/memory.ts` gives it the budget and ceiling), and the bounded line reader is `createLineReader` from `@uppercut-labs/electron-child-process-runner` 0.2.0. `scripts/control.cjs` is built from `scripts/control.ts` with the package bundled in, so installed checks still run it with no `node_modules`. `test/kit-only.test.ts` holds all three.

## D-020 Desktop apps are dark by default

Owner, 2026-11-21. A generated app starts dark on first run and with any fresh data folder, whatever the operating system's theme is. Light is a choice the person made and the app saved; the saved choice wins on every later start. `electron/theme.ts` holds the one rule (`resolveTheme`, which D-022 narrowed), `electron/window.ts` paints the window with it, and `index.html` sets the page the same way before first paint (the shell names its theme in the address, a plain browser reads `localStorage`, and with neither the theme is dark). The system setting is never read. `test/dark-default.test.ts` fails when a fresh profile renders anything but dark, with the operating system set to light. The QA helpers open pages dark, and a critique round (`pnpm qa:shots --quick`) photographs dark alone; the audit still checks both themes, because light stays available.

## D-021 Rules 104 to 111 are built in, each with a check that fails when it is broken

2026-11-21. The starter had the page checks but nothing for the shell's trust: a crashed renderer, a window saved on a monitor that is gone, what the page may ask Chromium for, the fuses, focus under a contrast theme, colour outside the tokens, or a picture that changed. They are now rules 104 to 111 of the premium bar, with code and checks in the starter: `electron/bounds.ts` and the crash handling in `electron/window.ts`, `electron/boundary.ts`, `scripts/lib/fuses.ts`, `pnpm qa:crash`, `pnpm shell:check` (rule 10), the audit's `forced` and `tokens` gates, `pnpm fuses:check` and `pnpm qa:visual`. `pnpm qa:planted` makes one break per rule in a throwaway copy of the app and requires its check to fail, so a check cannot quietly stop checking.

- **Fuses.** `NODE_OPTIONS` and `--inspect` off, the app only from `app.asar`, no extra file-protocol privileges, asar integrity on macOS only (on another system only after its packaged app has started with it). `RunAsNode` stays on, with `RUN_AS_NODE_REASON`, because the installed checks run the app's own binary as Node; turning it off is the next step. `--inspect` off means Playwright's `_electron` cannot drive a packaged app: drive the development app, which is never fused.
- **Permissions.** One allowed: writing to the clipboard, for Copy details. An app that needs another adds it to `ALLOWED` in `electron/boundary.ts` with its reason, and the test names it.
- **Baselines.** Per system, because each system draws fonts its own way, in `qa/baselines/<system>/`. The starter keeps none (`.gitignore`); an app removes that line and commits its own after reviewing the pictures. The threshold is 0.02 with anti-aliasing excluded, and a picture fails above 0.05% changed pixels: 0.1, the library's default, cannot see the design's smallest step.
- **Crash loop.** More than 3 renderer crashes in 60 s stop the reloads. The notice that tells the person is never shown under `--no-activate`, because a dialog would take focus.

## D-022 A saved light theme counts only if the person picked it

2026-11-27, from an app built from this starter. A freshly installed copy of that app opened light on a dark system. Its first-paint script had not run, so the page painted light and then told the window its theme, as the page does at every start, and the shell saved what it was told: `window.json` held `"theme":"light"` though nobody had chosen it, and D-020's "a saved choice wins" kept it. This starter's script does run, but the flaw is the same: the shell cannot tell a choice from an echo. Now:

- A theme counts as the person's only beside `themeChosenBy: "user"` in `window.json`. Only the toggle, the menu item and the palette entry save it (`setTheme(theme, chosen)` in the bridge, the shell's `app:theme` handler with `chosenPatch`); the page reporting the theme it opened with saves nothing. A saved light without the mark opens dark and the file is rewritten (`resolveTheme`, `resetPatch` in `electron/theme.ts`). A plain browser keeps its pick in `app.theme` beside `app.themeChosenBy` the same way.
- The first paint is dark with no script at all: the generated stylesheet's default (`:root`) is the dark theme, light applies only through `data-theme="light"` (`tokens/build.ts`), the colour-scheme meta says dark, and the script in `index.html` can only add light, for a marked pick.
- `nativeTheme.themeSource` follows the app's theme, so menus, scrollbars and the frame do not follow the system.
- The QA helpers open a light page by storing a marked pick (`qa/lib.ts`). Before this, since D-020, a light run only set the browser's colour scheme, which the page ignores, so every "light" audit run and light screenshot rendered dark.
- Checks: `test/dark-default.test.ts` (the rule's cases, the shell saving only a pick, the page with scripts off, an unmarked saved light opening dark) and `pnpm qa:theme` (`qa/theme-start.ts`): the real shell on four data folders (unmarked light, marked light, fresh, dark), reading the window's colour, `nativeTheme`, the page's theme and `window.json` afterwards.

## D-023 QA captures use the software rasterizer; a running job is sampled every frame

2026-11-27, from an app built from this starter.

- **Rasterizer.** That app's `qa:visual` failed now and then on a few hundred pixels of icon and image edges. On Windows, 12 identical captures of one screen gave three different pictures with the GPU rasterizer and one with `--disable-gpu`, so every QA browser launch passes it (`qa/lib.ts`). On this starter on macOS the largest change between runs stayed about the same (0.013% after, 0.015% before), within the 0.05% limit; the gain shown is on Windows. Baselines made before the change are redrawn once with `qa:visual --update`, after review.
- **Progress gate.** The same app showed a long job with its stage, a meter, the time left and Cancel, and checked them on a live run. The audit's `progress` gate does the same for the starter's job: it samples the status bar every frame, with and without reduced motion, and fails when the meter goes back or reads 100% before the outcome, a stage shows for under 300 ms, Cancel is missing while the job runs, time left is not coarse words, an unknown total shows a number, or anything in the status bar animates under reduced motion (rules 9, 22, 65, 66). The stand-in's save stage now lasts 400 ms: it lasted 100 ms, which rule 9 does not allow and which the gate caught. An app gives its stand-in the tool's real stages, or the gate checks only the stand-in.

## Preferences ledger

Every preference the app offers is listed here with the reason a default could not serve. The starter has one: the theme, which starts dark and keeps a person's own pick (D-020, D-022).

## D-024 No bundled command-line tool

This app has no CLI. The page is the guided site. The starter's tool adapter (`electron/tool/`), the stand-in tool, the staging of helper binaries and the job that a quit used to ask about are removed. Packaging ships `THIRD-PARTY-NOTICES.txt` and no `resources/bin`. The installed checks treat a missing helper folder as the expected case. The desktop TypeScript project uses bundler module resolution, the same as the site, so it can import the shared page resolver. The scripts themselves still import with `.ts` extensions and Node runs them directly.

## D-025 The network service stays in its own process

`NETWORK_SERVICE_IN_PROCESS` is false. The page requests `/api/chat` and `/api/feedback`. The in-process switch is for a page that makes no request (`connect-src 'none'`). The page's `connect-src` is `'self'`: those two paths are served by the app and forwarded by the main process. The page does not talk to the hosted origin itself. `script-src` also allows `'unsafe-eval'` because the guided site compiles its progress schema with Ajv (`new Function` in `src/resume-progress.ts`) while the page loads. The shell check allows that only while `electron/main.ts` says so. Wildcards stay out.

## D-026 Chat and feedback are forwarded with the hosted origin as Origin

`/api/chat` and `/api/feedback` are handled in the main process with `net.fetch` to `hostedOrigin` in `app.config.json` (the live site, `https://starter.uppercut-labs.com`). The response body is passed through unread, so a chat answer streams as SSE. The Worker's chat handler allows a browser request only when the `Origin` header equals the request URL's own origin (`chatOriginAllowed` in `src/chat.ts`). A main-process fetch is not a browser request, so the forward sets `Origin` to the hosted origin. That check exists to refuse other sites in a browser.

Feedback is stricter: the Worker also requires the origin to be one of the origins in `src/site-origin.json`. The preview origin is not in that list, so a feedback post from the app to the preview can answer 403. Chat on the preview is allowed by the preview-host pattern. Both still go to the configured hosted origin, as the app is built. Changing the feedback target to the canonical site would be a separate decision.

Every other `/api/*` path, `/mcp` and the OAuth paths answer 404 in the app.

## D-027 Links

A path on `app://` stays in the window. An absolute link whose origin is in `src/site-origin.json` is opened as the same path inside the app, including a guide link the reply renderer marks to open in a new window. Any other `http:`, `https:` or `mailto:` link opens in the default browser through the boundary. The window never navigates away from `app://`.

## D-028 The site starts dark; the shell names the theme on the first page

The guided site's markup is `data-theme="dark"`, and its tokens (`src/ui.css`) are dark at `:root` and light only under `data-theme="light"`. The shell still starts dark and keeps only a light the person picked (D-020, D-022). It writes `#theme=dark` or `#theme=light` on the first page, and the app inserts a short script (`/desktop-theme.js`, `electron/page-shell.ts`) that copies that name onto `data-theme`. Since the site's redesign (#78) that gives the page the site's own light theme; before it, a light choice changed only the window chrome. D-033 covers a pick made in the page.

Spellcheck is off. Chromium would otherwise download Hunspell dictionaries on first run.

The workbench index is served as `text/html` in the app so it opens in the window. The hosted site sends that file as a download.

## D-029 Release defaults in force

Unsigned Windows. Ad-hoc signed macOS (`identity "-"`, hardened runtime, the ad-hoc entitlement that turns library validation off). No updater and no update feed. The audience is the owner until the app has been reviewed. Version 1.0.0; 1.0.1 carries the title bar and full-screen fixes (D-034, D-035). The version lives in `package.json` only: the installer's name, the exe's file version and the uninstall entry are read from it. The GitHub Release is not created here.


## D-030 The page's localStorage is written to disk within 100 ms of an edit

2026-12-05, from `pnpm qa:kill` on Windows 11 x64. The guided site keeps a person's unsent step question (`src/ask-draft.ts`) and progress checks (`src/flow-store.ts`) in localStorage, and Chromium commits localStorage to disk only seconds after a write. A kill 600 ms, 300 ms or 60 ms after the last key restored 0 of 82 characters, and a 20,000-character question saved and reloaded before the kill was lost too; the same question killed 8 s after the last key, or after a clean quit, came back whole.

The preload listens to the page's `input` and `change` events (they reach the isolated world) and asks the shell, at most once per 100 ms and once more 100 ms after the last event, to write DOM storage now (`app:flush-storage`, checked with `trusted(event)`, calling `session.flushStorageData()`). The request carries nothing. After the change all four kill trials restored every character. Typing latency in the same field stayed within the bar (95th percentile 11 to 19 ms, slowest key 26.7 ms).

## D-031 After a renderer crash, a no-focus launch's window cannot be activated until the page reloads

2026-12-05, from `pnpm qa:crash` with `measure/foreground-sampler.ps1` on Windows 11 x64. When the new renderer is ready after a crash, Chromium focuses the page (`ShouldFocusPageAfterCrash`, which Electron leaves on). On Windows that activated the window, and it became the foreground window in both runs of the check, twice each: once after the crash in the `recover` trial and once in the `loop` trial. A killed renderer did the same; a reload from the menu did not. The app can take the foreground there because it was started from the program in front, which gives it that right.

Under `--no-activate` on Windows, `electron/window.ts` now calls `setFocusable(false)` before the reload and `setFocusable(true)` one second after the reloaded page has loaded. Making the window non-focusable from creation also stopped it, but the app then took 15 to 19 s to end after `--quit` instead of under a second, so the guard covers the reload only. A person's launch is unchanged: after a crash their window is focused as before.

## D-032 The on-screen checks run against the guided site

2026-12-05. `pnpm qa:typing`, `pnpm qa:kill` and `pnpm measure:focus` came from the starter, which typed into a note body and timed a command palette. Here:

- **The field.** Both checks open `/start/github`, press "Ask about this step" from the page (a DOM click) and type into its question field through the DevTools protocol with page focus emulated, so the window is never focused and no system input is used. No key is Enter, which would send the question to the hosted chat: the kit's generated line breaks are typed as spaces. `test/qa-site-field.test.ts` fails when the site renames the route's field, its open button or its storage key.
- **No palette.** The site has no command palette, so `qa/premium-gate.ts` reports that limit as not applicable instead of failing it. A palette result, if one is given, is still judged.
- **The kill test** restores the step's saved question from localStorage after the kill (D-030).
- **Where test windows open.** `QA_WINDOW_BOUNDS="x,y,width,height"` makes every `launchDev` launch whose data folder names no bounds open there, so on a machine with a second display nobody watches, test windows stay off the main one. The crash test's `maximized` trial uses it too. Its `lost` trial still opens on the primary display, because that is what it checks.

## D-033 A light picked in the site's own toggle is the person's pick

2026-12-05, from `pnpm qa:theme` on Windows 11 x64 after the site's redesign (#78) gave it a light theme and a toggle in the header. In the app the toggle changed only the page. The shell did not hear of it, so the window frame stayed dark, nothing was saved, and the next start opened dark. A page loaded without the shell's `#theme=` (a reload after the site moved to another route, Go Home) read the site's own saved pick in localStorage instead, so a light saved by the shell went dark there under a light window. Both showed in the run before the fix (`qa/evidence/win32-x64/theme-start-before-fix.json`).

- The site's toggle (`ThemeToggle` in `src/SiteMenu.tsx`) also calls the bridge's `setTheme(theme, true)` when the bridge is there. The shell repaints the frame and saves the theme with the mark of a pick (D-022). A browser has no bridge and keeps only its own localStorage pick.
- `/desktop-theme.js` copies the theme the shell names into the site's saved pick (`starter-pack.theme`, set for light and removed for dark), so a load without the name agrees with the window. The site's pre-paint script (`public/theme-boot.js`) yields to a named theme and reads that key otherwise.
- Checks: `pnpm qa:theme` reads the page's own background in every case and adds `picked` (the site's toggle pressed in the page, then a restart) and `unnamed` (a saved light, then a route loaded without `#theme=`). `pnpm qa:audit` runs every page in the dark default and in a picked light and checks each background. `test/dark-default.test.ts` holds the storage key and the bridge call equal on both sides.

## D-034 The page carries the title bar's drag areas, and F11 and Alt+Enter toggle full screen

2026-12-05, from the owner's use on Windows 11 x64 at 4K and 125%: double-clicking the top of the window did nothing, the window could not be dragged by it, and neither F11 nor Alt+Enter entered full screen.

- **Drag areas.** With `titleBarStyle: 'hidden'` and the overlay, Windows draws only the caption buttons. Moving the window, double-click to maximize and snap come from `app-region: drag` areas in the page, and the site (built for the browser) had none, so the 36 px band was dead. `electron/page-shell.ts` now inserts a fixed strip the height of `env(titlebar-area-height)` across the window as the first element of every served page, painted with the page's background, and marks the site's header as a drag area with its links, buttons, menus and dialogs excluded. The strip spans the whole width; the system's buttons sit over it and keep their own input, so it never needs to know which side they are on (premium bar rules 39, 78, 79).
- **Full screen.** The shell handled F11 only on Linux; Windows had no shell keys (round 1's behaviour). Windows and Linux now take F11 and Alt+Enter, the key Windows games, players and terminals use, through `before-input-event` (premium bar rule 94 extended to Windows at the owner's request). macOS keeps Control+Command+F from its menu.
- **What covers the strip.** The site's sticky rail and the phone conversation dialog start below `env(titlebar-area-height)`, so neither slides under the strip.
- Checks: `test/title-bar.test.ts` (the strip, its styles and the keys); on screen, `measure/title-bar-check.ts` (below, D-035).

## D-035 In full screen the title bar overlay has no height; the title bar is checked with WM_NCHITTEST

2026-12-05, from the on-screen check of D-034 on Windows 11 x64 (development build, Electron 45.6.1). F11 and Alt+Enter entered and left full screen, and the window answered as D-034 intends. In full screen Windows hid the window buttons and answered `HTCLIENT` across the top, but Chromium kept reporting the 36 px title bar area: `env(titlebar-area-height)` stayed 36 and `navigator.windowControlsOverlay` stayed visible, so the page kept an empty 36 px band across the top (the drag strip and the body's padding), and the site's rail and conversation panel kept their offset.

- `electron/window.ts` sets the overlay's height on `enter-full-screen` and `leave-full-screen` (`platform.overlayHeight`): none in full screen, the bar again after it. A theme change uses the same height. Electron keeps 1 px of overlay when given 0, so in full screen the page starts 1 px from the top. No site change was needed: everything that offsets by `env(titlebar-area-height)` follows.
- **The check.** `measure/title-bar-check.ts` asks the window, through `measure/nchittest.ps1`, what is at screen points with `WM_NCHITTEST`: the question Windows asks before it moves, maximizes or snaps a window. It sends no input and moves no focus, so it replaces the double-click D-034 named. In a window it expects `HTCAPTION` in the strip left of the window buttons and in the empty middle of the header, `HTCLIENT` on a header link and on page content, and `HTMAXBUTTON` on the maximize button (snap layouts); in full screen `HTCLIENT` everywhere. It also reads the page through the DevTools protocol (the element at y 10 is the strip, its `app-region` is `drag`, its height is `env(titlebar-area-height)`), and in a development build presses F11 and Alt+Enter with `--qa-press`. With `--attach` it checks an installed app started with `debug-port=<n>`. Results: `qa/evidence/win32-x64/title-bar-*.json`.
