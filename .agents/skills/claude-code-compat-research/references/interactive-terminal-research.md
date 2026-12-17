# Observe the real Claude terminal interface

Use this procedure when the question concerns interactive behavior that the binary tables or official documentation do not settle. A pseudoterminal (PTY) gives the installed Claude binary an interactive terminal with a known size. The harness forwards keyboard and mouse sequences to that process and decodes its ANSI output into a character grid.

Apply the parent skill's sandbox rules before starting Claude. Keep the user's running terminal, configuration, credentials, and plugin cache outside the probe. Do not use this procedure to bypass a tool's application restriction.

## Use the existing harness

The current harness is `.planning/spikes/029-plugin-browser-terminal/serve.mjs`. Its `setupClaude` function creates a disposable home, configuration, project, cache, and 45-plugin local marketplace. On macOS, it runs Claude through `sandbox-exec` with network access denied and real Claude credentials and keychain access blocked. It supplies a dummy API key and scrubs the child environment. Read the current implementation before reuse because these paths and protections can change.

The harness uses `features/lib/pi-tui-pty.py` for the PTY and `@xterm/headless` for the character grid. Its loopback API supports terminal research without a browser. The optional xterm.js viewer renders the same output when browser use is permitted. Keep these forms of evidence distinct.

From the repository root, start the harness in a managed terminal session:

```sh
node .planning/spikes/029-plugin-browser-terminal/serve.mjs
```

The first output line gives its loopback URL and temporary artifact directory. Keep that terminal session so you can stop the server afterward. In a second terminal, set `study_url` to the exact URL it printed. Start a Claude session:

```sh
curl --fail --silent --show-error \
  -H 'Content-Type: application/json' \
  --data '{"kind":"claude"}' "$study_url/start"
```

The response gives the session `id` and Claude version. Set `study_id` to that ID. Read the current terminal before sending input:

```sh
curl --fail --silent --show-error "$study_url/screen?id=$study_id"
```

The JSON includes `columns`, `rows`, `lines`, `exited`, `diagnostics`, and `version`. The `lines` array is the rendered viewport, not a transcript of all prior output. Respond to startup prompts from this output. Accept workspace trust only for the generated fixture, and accept only its known dummy key. Stop if a prompt asks for real credentials or unrelated access.

Once the ordinary prompt is ready, send `/tui` to record the renderer:

```sh
curl --fail --silent --show-error \
  -H 'Content-Type: application/json' \
  --data '{"text":"/tui\r"}' "$study_url/input?id=$study_id"
```

Read `/screen` again before proceeding. Send `/plugin\r` through the same endpoint to open the plugin panel. Keep requests sequential, because an earlier key can change the meaning of a later key. Poll for the expected screen with a bounded timeout rather than assuming that an accepted input request means the operation finished.

Use these endpoints for the rest of the probe:

| Method and path       | Request or result                                                        |
| --------------------- | ------------------------------------------------------------------------ |
| `POST /input?id=…`    | `{"text":"…"}` sends terminal input.                                     |
| `POST /resize?id=…`   | `{"columns":80,"rows":24}` resizes the PTY and decoder.                  |
| `GET /screen?id=…`    | Returns the current viewport and process state.                          |
| `GET /recording?id=…` | Returns the ordered input, output, resize, and exit events.              |
| `POST /stop?id=…`     | Stops that session, saves its recording, and removes it from the server. |

The API has no authentication and is for local research only. Keep its existing loopback binding and host/origin checks. Do not expose the listener outside the machine.

## Probe keyboard and mouse behavior

Use the JSON escapes below in the `text` field. Mouse coordinates are one-based terminal cells. Derive their values from a fresh screen after every resize or layout change.

| Input                      | JSON string content                                             |
| -------------------------- | --------------------------------------------------------------- |
| Enter / Escape / Space     | `\r` / `\u001b` / a literal space                               |
| Up / Down / Right / Left   | `\u001b[A` / `\u001b[B` / `\u001b[C` / `\u001b[D`               |
| Page Up / Page Down        | `\u001b[5~` / `\u001b[6~`                                       |
| Hover at column X, row Y   | `\u001b[<35;X;YM`                                               |
| Left press / release       | `\u001b[<0;X;YM` / `\u001b[<0;X;Ym`                             |
| Drag with left button held | Press, then `\u001b[<32;X;YM` at the destination, then release. |

These mouse inputs use SGR terminal mouse reporting. Make sure that the application requested compatible reporting before treating them as a terminal interaction. The recording retains those output sequences. Send only input for the local command panel under study, not a model prompt that delegates further work.

For a long list, observe the viewport before and after hover. Compare an arrow click with Page Down, then test track clicks and thumb dragging separately. Move the pointer outside the list to test whether the bar hides. Keep the current-row cursor distinct from selection checkboxes, and inspect both after details/back navigation. Repeat at a smaller height to see whether rows and help text adapt.

Claude Code 2.1.348, observed on 2026-12-16, reported `Current renderer: fullscreen`. Its Discover list revealed an arrow-ended scrollbar on hover. One down-arrow click advanced from `study-01` to `study-02`; Page Down then moved focus to `study-10`. Dragging the thumb toward the bottom displayed `study-37` through `study-45`. Leaving the list hid the bar. At 80×24, Claude displayed fewer items and shorter footer help. These observations concern the generated local marketplace, not every plugin panel or terminal emulator.

The [fullscreen reference](https://code.claude.com/docs/en/fullscreen.md#use-the-mouse), retrieved on 2026-12-16, documents hover scrollbars, track clicks, thumb dragging, and one-row arrows. Consult the [documentation index](https://code.claude.com/docs/llms.txt) again when researching a later release. The live renderer command and documented aliases can differ across versions, so record what the installed binary accepts.

## Preserve evidence and clean up

For visual alignment, inspect rendered captures of both the reference and the candidate at comparable terminal dimensions. Compare spacing, wrapping, glyph weight, color, borders, scrollbar proportions, and focus indicators. Passing interaction tests does not establish visual similarity. If only the reference's character grid is available, record that limit and leave pixel-level alignment unverified.

A saved ANSI recording can also be rendered in a passive xterm.js page beside the candidate, using the same font, theme, and dimensions. Disable input and leave the page disconnected from any terminal process. Label it as recorded-output comparison, which establishes appearance in that renderer but not the original terminal emulator. Account for different item counts when comparing thumb length.

For a flow review, list each reachable tab, action, option, and return path. Mark each as directly observed, documentation-only, unverified, or inapplicable to Pi. Record the reason for each unverified flow. Do not describe a navigation sample as a review of all flows.

Record the version, renderer, dimensions, fixture, exact inputs, decisive before/after lines, and process exit status. Preserve `/recording` and relevant `/screen` responses before stopping the session. Raw recordings contain ANSI sequences, so save them as JSON rather than pasting terminal escape bytes into Markdown. Clearly label a character-grid capture as terminal evidence. It does not prove font appearance, pixel-level rendering, or operating-system pointer behavior.

Exit the panel with Escape, then send `/exit\r` at the ordinary prompt. Wait for `exited: true` and inspect the exit event in `/recording`. Call `/stop` for each session you created. After all researchers finish, stop the harness with SIGINT or SIGTERM and wait for it to exit. Its shutdown removes the generated Claude fixture after stopping its children and preserves the recordings in the printed artifact directory. Keep only the evidence needed for the research record, then remove temporary helper scripts and remaining study artifacts. Never remove another researcher's active session or a preexisting user plugin.
