---
spike: 029
idea: plugin-browser-terminal
name: plugin-browser-terminal
type: standard
validates: "Given the browser design, when it runs in a real terminal, keyboard, mouse, resizing and all operation routes remain usable."
verdict: PARTIAL
related: [006, 007, 028]
tags: [tui, prototype, claude-parity, xterm]
---

# Plugin browser terminal prototype

## Requirements

Preserve TUI-S01 through TUI-S18 in `../../sketches/MANIFEST.md`.
Remove the local-path download advice. Run in a real terminal, inspect current
Claude Code, then obtain a separate agent's review against live evidence and docs.
Make routine decisions autonomously; record uncertainty in the untracked
`../../sketches/DECISION-SCRATCHPAD.md`.

## Research

The installed Pi terminal package provides normalized keyboard input and ANSI
width measurement. The existing `features/lib/pi-tui-pty.py` provides a real PTY
and resize protocol. xterm.js 6.0.0 is already installed. Its `onData`, `write`
and `resize` APIs provide a live viewer without an added dependency.
Reference: https://xtermjs.org/docs/api/terminal/classes/terminal/ (2026-12-16).

| Approach                            | Result                                                            |
| ----------------------------------- | ----------------------------------------------------------------- |
| Port more HTML controls             | Does not validate terminal input, cell layout or mouse reporting. |
| Pi terminal component in a real PTY | Selected; usable directly in a terminal and through xterm.js.     |

## How to run

`node .planning/spikes/029-plugin-browser-terminal/terminal.mjs`

Or run it in the terminal study of the TUI alignment skill, next to Claude Code.
See Interactive use.

All operations use disposable in-memory fixtures. No real plugins are changed.

## Investigation trail

- Started from the accepted HTML design and command-to-screen inventory.
- Reused the repository PTY transport, with a native terminal renderer.
- Claude Code is now 2.1.348, superseding the earlier 2.1.346 observation.

## Results

Terminal input, layout, mouse controls and Pi-host integration verified. The independent review is complete; operation effects remain fixtures.

## Interactive use

Run the commands from the repository root. The prototype is one more session on
the tmux server that `study.sh` uses:

```sh
study=.agents/skills/claude-tui-alignment/scripts/study.sh
$study tmux new-session -d -s prototype -x 100 -y 32 \
  node .planning/spikes/029-plugin-browser-terminal/terminal.mjs mixed
$study tmux attach-session -t prototype
$study shot prototype tmp/tui-study/prototype-browse-100x32.png
$study stop
```

The last argument of `new-session` is the fixture: `mixed`, `messages`, `empty`, or
`failure`. After Escape closes the prototype, `$study tmux respawn-pane -t prototype`
starts it again. `$study stop` ends every session of the study, Claude Code included.

To try the same component inside Pi:

```sh
pi -e .planning/spikes/029-plugin-browser-terminal/terminal.mjs
```

Then run `/browser-prototype`. This command is a fixture and does not replace
`/claude:plugin browse`. Its Reload action closes the fixture; it does not reload
real plugins.

`$study start claude` starts Claude Code beside it, sandboxed and with a
45-plugin local marketplace. The skill's
[study procedure](../../../.agents/skills/claude-tui-alignment/references/study-procedure.md)
has the input, mouse, resize, and capture commands for every session.

Computer became available after the app restarted, but it explicitly denied access
to Ghostty. Follow-up observations use a separate isolated Claude PTY through
terminal tools. They establish fullscreen scrollbar hover, one-row arrows, thumb
dragging, and keyboard behavior without accessing Ghostty. See `DESIGN-REVIEW.md`
for evidence and the command coverage audit, and `ALIGNMENT-REVIEW.md` for the
fresh independent comparison and follow-up checks.

The raw `claude-*.events.json` recordings that the reviews cite are deleted, because
only the former viewer could replay them.

`FLOW-COVERAGE.md` expands that review into named local flows and explicit
unverified branches. `VISUAL-REVIEW.md` records the separate image review and
the scrollbar glyph, color, and inset corrections. Neither is a production
readiness verdict.

## Verification

```sh
node --test .planning/spikes/029-plugin-browser-terminal/verify.mjs .planning/spikes/029-plugin-browser-terminal/alignment-verify.mjs .planning/spikes/029-plugin-browser-terminal/support-verify.mjs
node .planning/spikes/029-plugin-browser-terminal/verify-pi.mjs
node .planning/spikes/029-plugin-browser-terminal/verify-terminal.mjs
```

The terminal check needs tmux. It drives the prototype on a tmux server of its
own and stops that server at the end.

Verified on 2026-12-16, with the xterm.js viewer that the tmux study replaced:

- 20 focused checks: adaptive pagination, all 105 messages reachable, row/page
  movement, drag bounds, resize focus, 10-second/next-interaction feedback,
  scope/layer independence, pruning default, partial installs, query semantics,
  scoped installations, actual retry intent, batch command targets, exact radio
  and checkbox clicks, per-tab searches, descriptions, and paginated batch review.
- Real xterm keyboard and mouse: type/search, detail/install, disable, feedback,
  Page Down, one-row arrow clicks, thumb dragging, 24/32/40-row resizing; no browser errors.
- Real Pi host: load extension, open custom overlay, type/filter, open details,
  capture the screen and exit. The existing Pi harness owns cleanup.
- Independent Claude review: local installs, selections, scoped details,
  enablement, marketplace management, errors and paging. Version 2.1.348.

No production source, dependency or CI input changed. These checks validate the
prototype; they are not the production `npm run check` gate.

## Design status

The terminal mechanics and host integration are verified. The verdict remains
PARTIAL because operation effects are simulated. Full progress/cancellation,
partial bulk failure, duplicate marketplace scope identities and import outcomes
still need further fixtures. Inheritance, orphan pruning, required dependency
retention and reset reconstruction now have representative fixture checks. All
production effects still need integration and behavioral scenarios. The separate options screen is the
current choice. The untracked scratchpad records uncertain decisions.

The original status glyphs are retained. The logo uses the exact 16×12 bitmap in
an 8×3 Braille fallback. `PI_BROWSER_LOGO=octant` selects the denser octant form;
that form still requires font verification in Ghostty.

### State-aware controls

Known on/off states expose one action that changes the current state. Marketplace
updates and plugin enablement recalculate that action when the target scope
changes. Autoapply and boolean options use one checkbox.

Bulk controls show one action when all targets share a state, both actions with
change counts when states are mixed, and neither action when there are no targets.
Select all and Clear selection also omit actions that would change nothing.
The command reference still documents both explicit command forms.

### Layout and naming

The first tab is Browse, matching the browser command. Tabs identify root views;
there is no repeated root heading. Search fields use `⌕` and a plain placeholder,
with the shortcut shown once in help. Plugin summaries occupy one line beneath
the name; full descriptions and concrete support reasons remain available through Info.

Headers, controls, content, feedback, navigation, and help share a two-column
left margin. Forms pack wrapped rows individually. Compact terminals omit optional
spacing and move expanded metadata to the reading view. Feedback and Reload appear
above pagination. Marketplace and plugin rows retain Pi's glyphs and `[project]`
or `[user]` notation; separate scope records remain separate rows.

Source actions follow available work: local and cached pinned sources have no
Fetch action. Missing and cached unpinned Git sources offer Fetch. Scope changes
recalculate eligibility. Fetch inspects the fixture before installation can pass
its support gate.

## Alignment review on 2026-12-17

The current pass uses `.agents/skills/claude-tui-alignment/SKILL.md` and its Pi
differences inventory. Two separate reviewers inspect the current prototype:

- [Claude comparison](ALIGNMENT-REVIEW-2026-12-17.md) records actual Claude 2.1.348
  sessions, rendered comparisons, navigation and the changed-path recheck.
- [Pi differences review](PI-DIFFERENCES-REVIEW-2026-12-17.md) traces command routes
  and flags to current handlers, then reproduces and rechecks fixture defects.

For a new comparison, run the prototype in the terminal study as Interactive use
describes.

The updated fixture covers all nine status categories. Info explains unsupported
components, malformed content, unset options and runtime requirements separately.
A cold source resolves to clean, partial or unavailable metadata before Install
can proceed. Missing runtime companions alone do not block installation.

Manual Update follows its own consent rule. It requires Partial for a partial
candidate, except for the command's recorded-disabled-partial case. Reinstall
and dependency-cascade rules differ. The dependency MCP no-new-loss path is not
simulated here. A clean installation with a degrading update remains visibly
clean until the user accepts that update.

Scope and configuration choices affect the represented state. All browsing folds
matching installation records with User precedence. Named marketplace Autoupdate
writes the selected declaring layer. Bulk Autoupdate can target both scopes and
either all declaring configurations or Local only. Autoapply shows unset values,
the effective value and its source. An untrusted project's values do not win.

Pending opens a concrete plan. Apply reconciles the selected scope. Reset opens a
Cancel-first preview and rebuilds retained declarations. Prune reports actual
fixture orphan candidates and honors Dry run. Marketplace removal retains
dependencies needed by surviving roots. These are in-memory examples, not proof
of filesystem transactions or runtime activation.

The current suite contains 66 checks: 40 navigation/layout regressions, 18 review
regressions and 8 support-fixture checks. A real Pi session loads the component,
searches and opens details. Browser and reviewer evidence covers the visible
layout, keyboard and mouse behavior. The compact Help view now exposes all text
through paging. Detail actions have a blank row above them at standard heights,
and compact list summaries leave a cell before the scrollbar.

Import outcomes, network refresh, generated model/artifact changes and switching
the active MCP implementation remain production integration work. The fixture
provides routes and emits the corresponding commands, but does not claim to
perform those external operations. The separate tooling PR contains none of this
prototype or its evidence.
