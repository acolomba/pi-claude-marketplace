# Interactive TUI harness

Use the harness to operate real Pi with this checkout's extension. Each session gets a temporary home, project, and local marketplace. Pi starts offline without a model, account, or user settings. The fixture offers `lint` and a plugin with a long name for inspecting truncation.

The harness uses the same `PiTuiSession` driver as Cucumber. Python supplies the pseudoterminal (PTY). xterm.js parses its output, including styles, cursor movement, wide characters, and alternate screens. Chromium renders that output for PNG captures. It loads xterm.js from `node_modules` and blocks page network requests.

## Setup and replay

Install the dependencies and Chromium once:

```sh
npm ci
npx playwright install chromium
```

Linux hosts also need Chromium's system libraries. If Chromium reports a missing library, use Playwright's documented `install-deps chromium` command for the host. An execution sandbox that blocks Chromium needs permission to run the capture command outside that sandbox.

Run both fixture journeys and save their screenshots:

```sh
npm run test:tui -- /tmp/tui-review
```

This uses `node:test`. Each light and dark run adds the local marketplace through `/claude:plugin marketplace add`, then installs `lint` through the browser. It starts at 120 columns by 40 rows and resizes the open browser to 80 by 24. It checks focus, the visible install result, the project declaration, the installation record, the installed skill's contents, and unchanged user-scope files. A failed journey saves a diagnostic capture before cleanup.

The regular `npm run check` gate exercises the shared terminal buffer and the Cucumber browser journey. It does not need Chromium. Run `test:tui` separately when changing screenshot capture or inspecting the interface.

## Agent controls

Start a persistent process with stdin kept open:

```sh
node scripts/tui-harness.mjs /tmp/tui-exploration
```

Send one JSON object per line. Each command returns one JSON response with `ok` and either `result` or `error`. Send `start` first:

```json
{"op":"start","theme":"dark"}
{"op":"type","text":"/claude:plugin marketplace add {marketplace} --scope project\r"}
{"op":"wait","text":"● inspection-tools [project] (added)"}
{"op":"capture","name":"marketplace-added"}
{"op":"type","text":"/claude:plugin browse\r"}
{"op":"wait","text":"→ inspection-tools [project]"}
{"op":"key","key":"enter"}
{"op":"wait","text":"[available] lint"}
{"op":"resize","columns":80,"rows":24}
{"op":"key","key":"down"}
{"op":"wait","text":"→ [available] lint"}
{"op":"capture","name":"lint-focused"}
{"op":"screen"}
{"op":"stop"}
```

`start` returns the fixture paths. `type` expands `{marketplace}` to the local fixture path. It sends exactly the supplied characters; `\r` presses Enter. `key` accepts `up`, `down`, `left`, `right`, `enter`, `escape`, `tab`, `backspace`, and `ctrl-c`. `start` also accepts the `light` theme.

`screen` returns the current rows, dimensions, and zero-based cursor position. The cursor column can equal the width when a terminal wrap is pending. `wait` looks for a substring on the current screen, with a 20-second deadline. It never matches old scrollback. Wait for a loaded row instead of a title that also appears while loading. Use a distinctive focus string: `"→ Project "` also matches `→ Project local`, so it cannot distinguish those scope choices.

`type` and `key` return after sending input. Follow them with a state wait before capturing. `resize` returns on PTY acknowledgement; that does not mean the application has redrawn. Before inspecting or capturing, wait for a distinctive screen state that was not already visible and proves the requested transition. The lower-level TypeScript API accepts screen predicates. `features/lib/plugin-picker.ts` supplies helpers for choosing an exact label in today's browser.

`stop`, stdin EOF, SIGINT, and SIGTERM release the session. The fixture directories are removed, so inspect installed files before stopping. Captures remain in the output directory.

## Captures and review

Each `capture` saves four files with the requested name:

| Suffix          | Contents                                 |
| --------------- | ---------------------------------------- |
| `.png`          | Styled terminal screenshot               |
| `.screen.json`  | Current rows, dimensions, and cursor     |
| `.ansi`         | Raw PTY output                           |
| `.events.jsonl` | Ordered output, input, and resize events |

The screenshot renderer replays every output and resize event. It compares its current rows, dimensions, and cursor with the driver's snapshot before saving the PNG. Input events are diagnostic records; replay does not execute commands. The `.ansi` file alone lacks resize boundaries, so use the event record when reconstructing a resized session.

Open the PNGs to assess colors, focus, clipping, and cursor placement. Text assertions and matching emulator buffers cannot judge visual quality. Screenshots use the host's monospace font, so pixel identity across operating systems is not promised.

Generated artifacts belong under `/tmp` or the ignored repository `tmp/` directory. Keep captures that explain a failure or a review finding. Do not commit routine captures or accept them as pixel baselines. The fixture recipes, journeys, and assertions are committed; screenshots require deliberate review.

The current browser cuts off long plugin labels even at 120 columns and scope descriptions at 80 columns. The fixture makes those limits visible. These captures are observations for future interface work, not approved visual baselines.

References: [xterm.js](https://github.com/xtermjs/xterm.js) documents its headless terminal and browser renderer. [Playwright screenshots](https://playwright.dev/docs/screenshots) documents the capture API.
