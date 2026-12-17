# Run a repeatable terminal study

Run commands from the repository root in the intended worktree. Use the Node version required by `package.json`, Python 3 with PTY support, and installed npm dependencies. For PNG captures with the existing Playwright helper, install the Chromium revision required by this checkout with `npx playwright install chromium`. If it is unavailable, record the capture gap; do not silently substitute another renderer or browser version. The existing Pi test bench supplies the real extension fixture. Claude is an installed external binary; these tools do not download it or sign in.

## Start and choose a backend

```sh
node scripts/tui-study/cli.mjs --help
node scripts/tui-study/cli.mjs --port 0
```

Keep the process in a managed terminal session. Its first JSON line gives `url` and `artifacts`. Set `study_url` to that exact loopback URL and inspect capabilities:

```sh
curl --fail --silent --show-error "$study_url/capabilities"
curl --fail --silent --show-error -H 'Content-Type: application/json' \
  --data '{"kind":"pi"}' "$study_url/start"
```

Use `kind: "claude"` for the reference. Claude currently requires macOS `sandbox-exec`; unsupported systems fail closed. Use `--claude-bin /absolute/path` when the installed executable is not found on PATH. The backend creates a new home, project, cache, and local 45-plugin marketplace. It uses a scrubbed environment and a dummy key, denies network and real Claude credential/keychain access, and probes the restrictions before running even `--version`. There is no unsandboxed fallback. Pi uses the existing disposable, model-free fixture rather than a second copy of the extension test bench.

For a trusted standalone candidate renderer, supply its entry at server startup:

```sh
node scripts/tui-study/cli.mjs --candidate /absolute/path/to/candidate.mjs
```

Then start `kind: "candidate"`. This runs local Node code in a PTY with a disposable HOME. It is not OS-sandboxed. Use it only for reviewed local mockup code that has no real-account operations. The HTTP API cannot choose arbitrary executables or change the configured entry. To test the production extension, use the Pi backend.

The optional `--artifacts DIR` selects a local evidence directory. Keep it outside the deliverable or ignored by git. Never stage an entire study directory blindly.

## Observe, act, and wait

Set `study_id` to the session ID returned by `/start`. Read its screen before choosing an action:

```sh
curl --fail --silent --show-error "$study_url/screen?id=$study_id"
curl --fail --silent --show-error -H 'Content-Type: application/json' \
  --data '{"text":"/plugin\r"}' "$study_url/input?id=$study_id"
```

Use `/plugin` only after Claude's ordinary prompt is ready. Accept workspace trust only for the generated fixture and only the supplied dummy-key confirmation. Stop on real authentication or unrelated permission requests. Record the actual renderer with `/tui` when supported, then save that observation:

```sh
curl --fail --silent --show-error -H 'Content-Type: application/json' \
  --data '{"renderer":"fullscreen, observed through /tui"}' \
  "$study_url/notes?id=$study_id"
```

Do not save an assumed renderer as an observation. In Pi, `/start` returns the fixture marketplace path. Add that local path through `/claude:plugin marketplace add`, with an explicit scope, then open `/claude:plugin browse`. Quote the path using the command parser's normal quoted-argument syntax.

The response to input means the bytes were sent, not that a transition completed. Wait for decisive visible text, then read the full current screen:

```sh
curl --fail --silent --show-error -H 'Content-Type: application/json' \
  --data '{"text":"Plugins","timeoutMs":10000}' "$study_url/wait?id=$study_id"
```

The expected text depends on the observed version and view. Do not blindly use Plugins as the ready marker for every program. A wait is bounded to 30 seconds; inspect the failure screen rather than repeatedly increasing the timeout.

| Method / route        | Data or result                                                                    |
| --------------------- | --------------------------------------------------------------------------------- |
| `GET /capabilities`   | Available backends and isolation boundaries                                       |
| `POST /start`         | `{ "kind": "pi", "theme": "dark" }`; returns ID and metadata                      |
| `GET /screen?id=…`    | Current grid, dimensions, cursor, metadata, exit/diagnostic fields when available |
| `POST /input?id=…`    | `{ "text": "…" }`; keyboard or terminal mouse bytes                               |
| `POST /resize?id=…`   | `{ "columns": 80, "rows": 24 }`                                                   |
| `POST /wait?id=…`     | `{ "text": "expected text", "timeoutMs": 10000 }`                                 |
| `POST /notes?id=…`    | `{ "renderer": "observed renderer and method" }`                                  |
| `GET /events?id=…`    | Live server-sent terminal events                                                  |
| `GET /recording?id=…` | Recording envelope with metadata, grid, and ordered events                        |
| `POST /stop?id=…`     | Stop the owned session, save evidence, remove temporary fixture state             |

Use the printed `127.0.0.1` URL. The server rejects foreign Host and Origin values and limits sessions, request sizes, waits and output. Do not expose it through a public tunnel or change it to listen on all interfaces.

## Keyboard and mouse

Send JSON-escaped terminal sequences in `text`. Keep requests sequential because earlier input changes the meaning of later input. Coordinates are one-based cells and must come from a fresh screen after each resize or layout change.

| Input                            | JSON text value                                          |
| -------------------------------- | -------------------------------------------------------- |
| Enter, Escape, Tab, Space        | `"\r"`, `"\u001b"`, `"\t"`, `" "`                        |
| Up, Down, Left, Right            | `"\u001b[A"`, `"\u001b[B"`, `"\u001b[D"`, `"\u001b[C"`   |
| Page Up, Page Down, Home, End    | `"\u001b[5~"`, `"\u001b[6~"`, `"\u001b[H"`, `"\u001b[F"` |
| Mouse hover at column 70, row 12 | `"\u001b[<35;70;12M"`                                    |
| Press / release there            | `"\u001b[<0;70;12M"`, `"\u001b[<0;70;12m"`               |
| Drag while held to row 16        | `"\u001b[<32;70;16M"`, then release                      |

Those mouse coordinates are examples, not fixed controls. Inspect the reference renderer and its active terminal mouse protocol. Test hover, single-row arrows, track clicks, drag, Page Up/Down, and leaving the list as separate observations.

## Browser visuals and passive replay

Open the printed URL for the xterm.js viewer. Use separate tabs for reference and candidate at the same dimensions. The viewer renders actual PTY output, not an HTML reconstruction of the TUI. Choose a backend, use the terminal, resize, and export the recording. The server has no dependency on a particular candidate.

When live reference access through Computer is prohibited, keep the independent CLI probe separate. Load its saved JSON through Replay recording in a separate viewer tab. Replay disconnects the live session and disables terminal input; it cannot control Claude. This comparison establishes appearance in xterm.js, not Ghostty fonts or native OS pointer behavior. Never use a browser terminal as a workaround to control an application that Computer blocked.

Recordings use `schemaVersion: 1`, `metadata`, the current grid, and ordered `events`. The replay viewer also accepts a raw event array. Metadata includes the program kind, start time, available version/fixture facts, and the recorded renderer note. Missing exit codes remain unknown; the existing Pi adapter reports successful closure rather than exposing its raw child exit status. Do not call that exit 0.

Inspect rendered screenshots, not only `/screen` text. The existing `features/lib/tui-capture.ts` and `scripts/tui-verify.mjs` produce Pi PNG evidence; Computer/browser screenshots cover live or passive xterm views. No pixel or native-terminal claim is valid without the corresponding observation.

## Verification and cleanup

```sh
node --test scripts/tui-study/*.test.mjs
node scripts/tui-verify.mjs /absolute/path/to/ignored-evidence
```

The first command tests the generic tooling. The second exercises the existing production Pi journey in light and dark themes. Follow local-verification for additional checks; neither command proves that all candidate flows are complete. The study tests also run through `npm run test:unpaired` in CI.

Save decisive `/screen` responses and `/recording` output. Each session has a JSON evidence file in the printed artifacts directory. Before stopping Claude, exit its panel, send `/exit` at the normal prompt, and inspect the terminal's actual exit state when practical. Call `/stop` for every session you created, including failed experiments. Stop the server with SIGINT or SIGTERM after all researchers finish. Owned children and fixture directories are removed; recordings are preserved. Remove disposable test artifacts when no longer needed. Leave another researcher's session and any explicitly requested live preview alone.
