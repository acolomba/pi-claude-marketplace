---
status: complete
---

# Interactive TUI harness

Implemented the authorized harness on `features/interactive-tui-harness`.
No product behavior, search implementation, PR, push, or merge is included.
The prepared Codex runtime and model-tier configuration is preserved.

## Delivered

- `PiTuiSession` uses an incremental xterm.js buffer shared by Cucumber and
  agent exploration. It records input, output, and resize events. Its Python
  PTY bridge accepts input and resize messages, sends SIGWINCH, and terminates
  the child when its input closes.
- `captureTui` replays a frozen recording in Chromium, compares its current
  rows/dimensions/cursor with the driver's snapshot, and saves styled PNG,
  screen JSON, raw ANSI, and JSON-lines events.
- `npm run tui:harness -- <artifact-directory>` exposes JSON-lines controls:
  start, type, key, resize, wait, screen, capture, stop. Each start owns a
  disposable home, project, and local marketplace. Browser resources are local;
  browser page requests are blocked. Pi starts offline without a model.
- `npm run test:tui -- <artifact-directory>` uses node:test to exercise the
  command-line marketplace add and keyboard-driven project install in light and
  dark themes, at 120x40 and 80x24. It compares the project declaration, installed
  record, complete installed skill, and unchanged user-scope files.
- The Cucumber scenario `Add a local marketplace and install through a resized
  browser` exercises the shared driver and protects an existing populated user
  scope. Existing picker steps can reuse the session that added the marketplace.
- `docs/interactive-tui-harness.md` documents setup, protocol, waits, captures,
  cleanup, and artifact retention. Generated captures remain outside git.

## Verification evidence

Environment: Node v26.15.0, Pi 1.9.1, xterm.js/headless 6.0.0, Playwright 1.66.0,
Chromium 160.0.8195.19, Linux. Chromium uses Playwright's Ubuntu fallback build
on this host. The execution sandbox blocks Chromium; approved elevated test
commands retain fixture isolation.

| Check | Outcome |
| --- | --- |
| Architecture screen and PTY tests | 18 passed, exit 0 |
| Existing adapter browser scenarios | 12 passed before adding the new journey |
| New adapter resize journey | 1 scenario, 21 steps passed, exit 0 |
| Browser scenarios under builtin world | 13 scenarios, 165 steps passed, exit 0 |
| Final `npm run test:tui -- /tmp/interactive-tui-verification-final` | 2 journeys passed, exit 0 |
| Agent CLI smoke | Start, no-op/live/invalid resize, screen, and SIGTERM cleanup passed, exit 0 |
| Pre-commit fixers and linters, npm-check deferred to commit | Passed, exit 0 |
| Full `NODE_OPTIONS=--max-old-space-size=6144 npm run check` | Passed, exit 0; adapter 2,591 scenarios / 32,939 steps; builtin 249 scenarios / 3,450 steps; 402 direct-coverage records |
| Commit hook | Passed, exit 0, including `npm run check:commit` |

Verified implementation commit: `e767ee552aab68ce12a08a131e1aab2b51f4f71c`.
The full gate covered the combined workspace. Only planning Markdown changed
afterward; the completion commit reuses that passing result with unchanged build
inputs. Final comparison:
`git diff e767ee55 -- . ':(exclude,glob).planning/**/*.md'` is empty, with no
untracked executable inputs.

The builtin run used a temporary copy of `cucumber.json` with builtin's tags
set to `not @adapter-only`, because its normal MCP-only filter excludes browse.
Command: `npm run test:cucumber:profile -- --config
../../../../tmp/interactive-tui-cucumber.json --profile builtin
features/plugin/browse.feature`. The repository profiles remain unchanged.

The first full-gate attempt was interrupted during the initial ESLint pass,
which approached Node's default 4 GiB heap limit. It is not passing evidence.
The final gate uses the 6 GiB heap from the repository's verification notes.

## Visual inspection and negative control

Inspected actual screenshots of marketplace addition, marketplace and plugin
lists, arrow-key focus, install scope, and installation result. Dark and light
captures preserve styling, borders, and cursor behavior. Resizing redraws the
current browser at 80x24. Captures and raw records are in
`/tmp/interactive-tui-verification-final/` and `/tmp/interactive-tui-captures/`.

The scenario exposed a resize race: PTY acknowledgement precedes Pi's redraw.
The driver now waits for acknowledgement and newly parsed output. Screen reads
also exclude cells beyond the resized right edge, before a redraw replaces them.

Temporarily changed the browser's `selectedText` theme callback to remove the
selection arrow. Both journeys failed the expected `selected: true` assertion
with `selected: false`; the run exited 1. Inspected the resulting screenshot,
which shows the missing arrow. The source was restored in a `finally` block and
verified byte-for-byte, then both original journeys passed. Evidence:
`/tmp/interactive-tui-negative-control.log` and
`/tmp/interactive-tui-negative-control/dark-failure.png`. An initial injection
through `selectedPrefix` did not affect this Pi version's renderer; the effective
control used the callback that renders the selected row.

Existing UI limits remain visible: long plugin labels are cut off even at 120
columns, and scope descriptions are cut off at 80 columns. These are observations
for the later interface rewrite, not accepted pixel baselines. Font rendering
depends on the host; matching terminal buffers does not judge visual quality.

## Threat Flags

None -- no security-relevant surface outside the plan's threat model was introduced.
