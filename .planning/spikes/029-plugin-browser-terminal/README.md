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

To open Pending with sample differences in both scopes, run

```sh
node .planning/spikes/029-plugin-browser-terminal/terminal.mjs pending
```

Pending compares the installed plugins with the configuration. If they
differ, Apply appears immediately before the list of proposed changes.
Press Ctrl+S to switch between All, Project and User. Press Enter on Apply
to make all the changes in the selected scope or scopes. On a long list,
Home returns to Apply.

Browse keeps a separate selection for `i` to install. The default example
already calls for a Project install of `formatter@marketplace-01`.

You can also run the prototype alongside Claude Code. See Interactive use.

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

The last argument of `new-session` selects the fixture. Choose `mixed`, `pending`,
`messages`, `empty` or `failure`. After Escape closes the prototype,
`$study tmux respawn-pane -t prototype` starts it again. `$study stop` ends every session of the study, Claude Code included.

To try the same component inside Pi:

```sh
pi -e .planning/spikes/029-plugin-browser-terminal/terminal.mjs
```

Then run `/browser-prototype` or `/browser-prototype pending`. Both leave
`/claude:plugin browse` unchanged. Reload closes the fixture and leaves
real plugins alone.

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
PARTIAL because operation effects are simulated. Fixtures cover mixed
install results, marketplaces in both scopes, inheritance, pruning, required
dependencies and reset. Network refresh, import outcomes, progress and
cancellation still need more work. Production effects need integration and
behavioral scenarios. The prototype uses a separate options screen.
The untracked scratchpad records decisions to revisit.

The original status glyphs are retained. The logo uses the exact 16×12 bitmap in
an 8×3 Braille fallback. `PI_BROWSER_LOGO=octant` selects the denser octant form;
that form still requires font verification in Ghostty.

### State-aware controls

Known on/off states expose one action that changes the current state. Marketplace
updates and plugin enablement recalculate that action when the target scope
changes. Boolean options use one checkbox.

When you install one plugin, the form shows the offered version, status,
components, requirements and description above the trust warning. This also
works when you check one plugin and press `i`. Use Page Up, Page Down or the
mouse wheel to read long details without moving the controls. Unsupported
components and unset options come first. Displaying the form never fetches
a remote source. If inspection later rules out installation, the form shows
the reason immediately. For a batch, open Selected plugins to review each one.

When a command supports both scopes, its menu opens on All, followed by
Project and User. All omits `--scope`. Project and User add `--scope project`
and `--scope user`, respectively. Escape goes back without running the command.

In Settings, Import runs as soon as you press Enter on a scope. All keeps
each marketplace and plugin in its Claude Code scope.

Settings has one Reset entry. To preserve saved plugin data, toggle Keep
data with Space before choosing a scope. Press Enter on the scope to preview
the rebuild. All targets both scopes unless one needs recovery. In that case,
All targets only that scope. The preview names the scopes and says whether
Reset will delete saved data. Cancel has focus. Press Right and Enter to
confirm. The prototype simulates the command and records the result in Messages.

Bulk Update, Fetch and Reinstall also run when you press Enter on a scope.
Set any options below the scope list first. In marketplace Autoupdate, the
scope filters the counts for Enable and Disable. Each tab remembers its
own scope filter separately.

In Settings, open Autoapply. The rows show User and Project. The columns
show Base and Local. Use the arrow keys to move between cells. Press
Space or Enter, or click a cell, to cycle through Inherit, On and Off.

The effective value and its source appear below the matrix. Pi uses the
first explicit value in this order.

1. Project Local
2. Project Base
3. User Local
4. User Base

If Pi does not trust the project, it skips both Project values. If every
applicable file inherits, Autoapply defaults to Off. Inherit removes the
key from the sample configuration. The CLI can only set On or Off, so
Messages shows no command for a return to Inherit.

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
spacing and move expanded metadata to the reading view. Feedback has a reserved
row above the item count, and Reload shares the count row. Plugin rows retain Pi's
glyphs and `[project]` or `[user]` notation; separate scope records remain separate
rows. The design review on 2026-12-19 below changes several of these points.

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

Pending shows a read-only plan. Once the records match, Apply disappears
even if Pi still needs a reload. The [backlog](../../BACKLOG.md#reconui-01-fine-grained-reconciliation-of-installed-plugins-and-configuration)
tracks individual choices and local overrides.

Reset opens a preview with Cancel selected and rebuilds retained declarations
after confirmation. Prune lists orphaned dependencies and honors Dry run.
Marketplace removal retains dependencies that other plugins still need.
These examples run in memory. They skip filesystem writes and runtime activation.

The checks cover navigation, layout and plugin support. A real Pi session
loads the component, searches and opens details. It toggles a fixture plugin,
applies the pending plan and cancels Clear messages with Escape. Then it
closes the overlay with Ctrl+R and opens it again. Reviewers
checked the layout, keyboard and mouse behavior. The compact Help view exposes all text
through paging. Detail actions have a blank row above them at standard heights,
and compact list summaries leave a cell before the scrollbar.

Import outcomes, network refresh, generated model/artifact changes and switching
the active MCP implementation remain production integration work. The fixture
provides routes and emits the corresponding commands, but does not claim to
perform those external operations. The separate tooling PR contains none of this
prototype or its evidence.

## Design review on 2026-12-19

A review of the prototype on its own, with the `tui-design` skill, found keys that
lost work, empty and error states that said too little, and a screen that gave
less than half its rows to data at 80×24. The prototype now has these changes.

Keys:

- Left and Right switch tabs only on a root page. On a nested page they change a
  radio choice or do nothing. `1` to `6` jump to a tab from a root page.
- Escape clears a committed search before it closes the browser or leaves Filters.
  This replaces the earlier choice to follow Claude Code here.
- Up from the first list row reaches the controls, and Down from the last control
  returns to the list. Later the same day the controls got Ctrl keys, and the
  arrows no longer reach them.
- A page opens on its first action when that action is on the first screen.

States:

- An empty list names what is empty and the next action, such as
  `No marketplaces. Add one or run Bootstrap.`
- An error stays until its page changes or a new result replaces it, and it names
  its cause. A success still clears on the next input or after 10 seconds.
- The feedback row is always reserved, so a result never changes the list height.
- `Filters (2)` counts the filters that differ from the first view: each status,
  and a marketplace subset.

Layout:

- A plugin row shows the status word of the `list` command after the name, such as
  `● formatter (installed)`, beside the glyph.
- Browse lists the plugins a user can add: available, partially available, and
  remote. Installed and unavailable plugins are hidden at first, so every row has
  a checkbox, and a checkbox means only "selected for install". Filters starts
  with those three statuses selected, and its Installed and Unavailable boxes show
  the hidden rows again, without a checkbox. `Filters (1)` counts each status that
  differs from the first view. Claude Code's Discover also drops an installed
  plugin from its list and its search (observed in 2.1.353). Browse plugins on a
  marketplace does not follow this rule: see the second review of the same date.
- Scope and the action controls share rows and wrap between controls. The blank
  rows around the search field are gone. Browse shows 7 plugins at 80×24, where it
  showed 5.
- The count row no longer has Previous and Next. Lists no longer end with Back,
  Cancel, or Done: Escape does that, and a click on the page title goes back.
- Marketplace rows have no glyph. Filters has Status and Marketplaces headings.
- A list of two-row items never ends with a row that holds only the scrollbar arrow.
- Help keeps each key on one row with its meaning, and lists the Ctrl keys of the
  controls, `i`, Ctrl+R, `1` to `6`, and Ctrl+C.

Size and colour:

- The minimum is 60 columns × 20 rows.
- Below 80 columns the tab row shows the current tab and its position, such as
  `‹ Browse 1/6 ›`. The logo shows whole or not at all: below 80 columns and from
  88 columns. The width of the widest tab row decides both, so a new message never
  moves the header.
- Radio options take one row each when they do not fit on one row.
- Colours are semantic styles. In a plain terminal `NO_COLOR` removes every colour
  and keeps bold, dim and inverse. Inside Pi they come from the session's theme.
- The search field shows `❯` and a caret while it has the keyboard.
- The standalone runner restores the terminal when a render throws. No check
  covers this path.

Still open: progress and cancellation have no design, and the fixture completes
every operation at once.

## Independent alignment review on 2026-12-19

A separate agent, given none of the earlier conclusions, compared the prototype
with Claude Code 2.1.353 through the `claude-tui-alignment` skill. Its
observations are in the skill's `references/upstream-observations.md`. The
prototype now has these changes. The decisions of this date are TUI-S23 to
TUI-S32 in `../../sketches/MANIFEST.md`.

Now as Claude Code does:

- Tab and Shift+Tab switch tabs on a root page. They no longer walk the controls.
- A character typed on a plugin or marketplace list starts a search with that
  character. `/` still moves to the search field. The keys that have a meaning on
  the list keep it: Space, `?`, and `i` while plugins are selected. The digit keys
  no longer switch tabs (TUI-S34). The Filters page takes `/`.
- Left, Right, Home and End move the caret in a text field, and the field draws
  the caret. A text field types `?` and does not offer help.
- Up from the first list row moves to the search field.
- Browse plugins on a marketplace opens a page under the marketplace's name, with
  its own search. It lists every plugin of the marketplace: an installed row has
  its status and no checkbox. Escape returns to the marketplace's details. It no
  longer changes the filters of the Browse tab.
- Add marketplace opens with the keyboard in the source field. Enter adds the
  typed source, Down moves to the scope and configuration, and Escape leaves an
  empty form at once.
- A marketplace row shows its counts in the wording of D-BG-1201:
  `1 available • 1 installed -- example/team-1`. The details page uses the same
  counts.
- A plugin's page has the plugin's name as its title, then `Status`, `Version`,
  `Marketplace` and `Scope`. The description wraps into the rows that the actions
  leave free, and a cut ends with `…`. One row lists the component kinds when it
  fits.
- The install form starts with `⚠ Plugins can run code on your computer. Install
only plugins that you trust.`
- Below 80 columns a plugin row drops the status word, which the glyph already
  shows. A name that is still too long is cut, and `@marketplace  [scope]` stays
  whole.
- After an uninstall the browser returns to the list.
- Cut text ends with `…`, not `...`.

Controls:

- The Scope choice and the buttons are now above the search field, and the search
  field is next to the list that it filters. Up from the list reaches the search
  field and nothing above it.
- The arrow keys never reach the controls, because on a list they belong to the
  list. Each control has a Ctrl key (TUI-S32), shown on the control: `Scope ^S`,
  `Filters ^F`, `Bootstrap ^B`, `Actions ^A`, `Add marketplace ^N`, and
  `Clear messages ^L`. A key works from any row of the list and from the search
  field, and only where its control is shown. `f` is now a letter that a search
  can start with. A click on a control leaves the keyboard on the list.
- With no marketplace, Add marketplace in Marketplaces and Bootstrap in Browse
  are marked, and Enter runs them. Left and Right still switch tabs there.
- This run inside Pi covered Ctrl+S, Ctrl+F, Ctrl+B, Ctrl+A and Ctrl+N. The
  2026-12-20 recheck added Ctrl+L and Ctrl+R. Ctrl+B is the default tmux
  prefix, so a tmux user who kept it presses Ctrl+B twice.

Fixes:

- Reload is Ctrl+R, and it works while a search has the keyboard. `r` is now a
  letter that a search can start with.
- The Messages badge reads `100+` only above 100 messages (TUI-S15).
- A form for an installed plugin or a registered marketplace offers only the
  scopes that hold it. With one such scope the form names it and offers no choice.
- A removal that cannot run shows only `Esc back`.
- An installed partial plugin reads `Installed without its unsupported content`.
- An update with nothing to do reports `Already up to date.` and asks for no
  reload.
- Changes with nothing pending shows `No pending changes. Configuration edits
appear here.` and no Pending row.
- A message has a blank row above its actions. Both Import rows in Settings have a
  description.

Not changed: the review listed differences that TUI-S02, TUI-S06, TUI-S10,
TUI-S14, TUI-S15, TUI-S18, TUI-S21 and TUI-S22 already cover, and the places where
the prototype does more than Claude Code.

## Review cycle on 2026-12-19

The user asked for repeated reviews by separate agents, first with the
`claude-tui-alignment` skill and then with the `tui-design` skill, each followed
by fixes, until only suggestions are left. Each reviewer gets the decisions of
`../../sketches/MANIFEST.md` as settled. The decisions of this cycle start at
TUI-S33.

### Alignment round 1

The reviewer compared the prototype with Claude Code 2.1.353 at 100x32, 80x24 and
60x20 and reported 23 problems and 16 suggestions. All are addressed except the
two named under "Not changed".

Focus:

- The list takes the keyboard as soon as it has a row. After Bootstrap or an add
  in an empty browser, the cursor is on the list.
- A control key pressed in the search field opens its page, and Escape returns to
  the list with a cursor.
- In Filters the cursor never rests on a heading. Select all and Clear keep their
  rows: the one that would change nothing is dim, and the cursor skips it. After
  a search the cursor is on the first marketplace found, and a search that finds
  nothing says so.
- A failed Space on Installed stays on the list and shows the error.
- After an add, the new marketplace has the cursor. Installed and Marketplaces
  are in name order, then scope, as the `list` command orders them.

As Claude Code does:

- A selection no longer adds an `Install selected` control, so it never moves the
  list. The footer reads `i install 1`.
- Every character typed on a list starts a new search, digits included, and `/`
  opens an empty field. Up from the first row edits the last search (TUI-S34).
- A text field has Delete, Ctrl+W, Ctrl+U and Ctrl+K.
- A plugin's page has one field on each row, in the order Status, Marketplace,
  Scope, Version, with the values in one column and blank rows around the text.
  With few rows the fields share two rows.
- A marketplace's page is titled with its name and scope, and shows Source,
  Available, Installed and Autoupdate. Its Info action shows only when the source
  is too long for its row.
- A form with nothing to choose runs from the page that names it, so Update
  marketplace no longer opens a page of its own (TUI-S37).
- A result names what it did: `Installed review-kit.`, `Disabled formatter.`,
  `Added marketplace tools.` (TUI-S36).
- A click on a box changes it on any page, and every row of an item is one target.
- Page Down at the end moves to the last row, and Page Up at the start to the
  first.

No inert actions and no untrue text:

- Changes lists an Apply row only for a scope with a change.
- A plugin's page offers `Install in Project scope` or `Install in User scope`
  only for a scope that does not hold the plugin, and the page keeps the record
  that it showed.
- Filters shows only where there is a plugin, and Actions only where there is a
  record. Filters has no marketplace part with no marketplace.
- A second add of the same name in the same scope is refused.
- The empty text names Ctrl+F. A bulk row in Filters reads `Enter select`.
- A failure in the `messages` fixture offers Retry (TUI-S15).
- Help does not open itself. Paging keys show only where a list has more than
  one page, and a range shows only on a data list or a page that does not fit.

Layout:

- A confirmation keeps its choices one blank row under its text (TUI-S38).
- A plugin row has its name in full weight and the rest dim, focused or not.
- The compact tab row marks only the tab's name.
- An empty search field keeps its hint in place when it takes the keyboard.

Not changed: lists stop at their ends, where Claude Code wraps on Marketplaces
and stops on Discover (TUI-S39). The details page reads `partially upgradable`
and the row reads `(partially-upgradable)`, the token of the `list` command.

### Alignment round 2

A second separate reviewer confirmed the round 1 changes and reported 10 problems
and 14 suggestions. All are addressed except the two named under "Not changed".

Bugs:

- Space on Installed, and the Enable or Disable form, now write the layer that
  decides the state: Local where the record is declared there (TUI-S31). Before,
  a plugin that only Local declared could not be disabled, and the browser said
  that it was. A removal form opens on the one configuration that declares the
  record.
- Retry runs the operation that failed. Before, a Retry of a failed Disable ran
  Enable once the plugin was disabled. A Retry that would change nothing does not
  show.
- A result stays when the mouse button that ran the action is released.
- Update plugins and Reinstall plugins on a marketplace's page act on the
  marketplace's own scope, and show only when a plugin of it is installed there.
  A bulk action with no target is an error and asks for no reload.

Decisions that the prototype did not meet:

- After a marketplace is removed, the list keeps its place and the cursor is on
  the row that followed (TUI-S12, TUI-S16).
- A character typed on Filters searches its marketplaces (TUI-S34).
- A both-scope action runs from the row that names it: Fetch all plugins, Update
  all marketplaces, Import, Apply all (TUI-S37). Fetch on a plugin's page runs at
  once when one scope holds the source.
- Clear messages is a confirmation with Cancel marked (TUI-S38).
- A description of more than two rows ends with `…`.
- The Autoapply result reads `Turned Autoapply on in Project scope (Local).`
  (TUI-S36).

Suggestions:

- Page Down and Page Up move the cursor by one page.
- The cursor is never on text while a row that does something is on screen. Help
  no longer loses its cursor after Home or Page Down.
- A plugin that is not installed has no Scope field on its page.
- A key is written `^R` on a control and `Ctrl+R` in a sentence (TUI-S43). The
  count row reads `Changes applied. Reload now ^R`.
- A list with nothing in it has no Scope choice and no search field. Browse with
  no marketplace reads `Run Bootstrap, or add one in Marketplaces.`
- Changes with only a reload left reads `No pending changes.` above Reload now.
- Reset names `User scope`. A failure names its subject: `Install failed for
tool-06: source unreachable.`
- Typing a source clears `Enter a marketplace source.`
- Escape from a plugin's page returns to that plugin's row, also after an install
  in the other scope added a row. After Retry the new result has the cursor.
- The confirmation footer offers `? help`.

Not changed: `Browse plugins (0)` stays on a marketplace with no plugin, as in
Claude Code. Bootstrap keeps its page, because the page says what it downloads.

### Alignment round 3

A third separate reviewer chained actions and reported 12 problems and 13
suggestions. All are addressed except those under "Not changed".

Bugs:

- A click on a list row while the search field has the keyboard gives the list
  the keyboard. Before, two `❯` showed (TUI-S42).
- Enable in Base while Local disables the plugin now reads `formatter stays
disabled: Local overrides the Base value.`, as an error. Before, it read
  `Enabled formatter.`
- A plugin installed into a second scope from the page of a disabled record is a
  new, enabled record. Before, it copied the layer values of the page's record,
  and Space on it reported a change that did not happen.
- Retry does not show for an install that a later run completed.
- A failure that needs Partial names its plugins and only a row that the form
  has: `Needs Partial: tool-07. See Selected plugins.`

Decisions that the prototype did not meet:

- An operation on another tab leaves the Browse selection. Only the plugins that
  an install installed leave it (TUI-S35).
- On a marketplace's page, `i install N` counts and installs only the checked
  plugins of that marketplace (TUI-S45).
- After Bootstrap the cursor is on the item it was on, or on the new marketplace
  in Marketplaces. The same holds after a filter change and after Escape clears
  a search (TUI-S46).
- A page with no search field does not say `type to search`, and a marketplace
  with no plugin has no search field (TUI-S40). Browse with marketplaces and no
  plugin reads `No plugins in your marketplaces. Add a marketplace, or update
the ones you have.`
- A removal form names the one configuration that declares the record and offers
  no other (TUI-S40).
- In an empty search field on a root page, Left and Right switch tabs, as in
  Claude Code (TUI-S47).

Suggestions:

- The footer names the one thing that Space does: `Space disable` on an enabled
  row, `Space deselect` on a checked one. With a selection it keeps
  `Enter details`.
- A search with no match offers no `↓ / Enter results`.
- A marketplace is found by its source too, and by terms in any order.
- The words of the confirmation buttons start in the column of the text.
- A prune with nothing to prune reads `No unused dependencies to prune.`
- Help has a Pointer group.
- Reset reads `Scopes: Project and User`.
- On Add marketplace, the source field takes text whenever the cursor is on it.

Not changed: versions and per-scope counts that come from the fixture
(`Version: unknown`, `Installed: 0` on a project marketplace whose plugin is
installed in User scope, which production prevents by recording the marketplace
in the target scope). `Fetch plugins · one scope` opens on the first scope that
has a source.

### Alignment round 4

A fourth separate reviewer reported 7 problems and 7 suggestions, and confirmed
every round 3 change. All are addressed.

Results that said more than was true (TUI-S48):

- An uninstall from one configuration, while the other still declares the
  plugin, reads `formatter stays installed: Local still declares it.`, as an
  error, asks for no reload, and its command has no `--prune`. Before, it read
  `Uninstalled formatter.` A marketplace removal has the same rule.
- Autoapply written to a configuration that another one overrides reads
  `Autoapply stays on: Project scope (Local) overrides this value.`

Forms:

- Every form on an existing record (Enable, Disable, Update, Reinstall,
  Autoupdate, and the removals) offers only the configurations that declare the
  record, as the commands do (TUI-S50). Before, Enable in Base on a plugin that
  only Local declares reported a success that the command refuses.
- A form whose scope and configuration are both fixed has nothing to choose. The
  action runs from its row, and a removal goes straight to its question
  (TUI-S51). Remove marketplace now takes one Enter and one confirmation.
- An open batch install form lists the live selection. A plugin that was
  installed from its own page leaves it, and the form closes when nothing is
  left (TUI-S45).
- Escape leaves the Add marketplace form at once, with text or without, as in
  Claude Code. Before, a typed source needed two.
- The install form opens on `Install` when no plugin needs Partial, as Claude
  Code's page opens on its install action.

Cursor:

- Ctrl+S, and a click on a Scope option, keep the cursor on its plugin while the
  new scope lists it (TUI-S46). Escape that clears the marketplace search in
  Filters keeps the cursor on its marketplace.

Suggestions:

- A result has its own mark, `✓`. Before, it had `●`, the glyph of an installed
  plugin (TUI-S52).
- A Browse list that the filters emptied reads `Ctrl+F filters` in the footer,
  not `type to search`.
- The rows of Selected plugins show the status glyph, so a plugin that needs
  Partial shows there.
- A plugin's page has a blank row between its note and its description where
  rows are free.

### Alignment round 5

A fifth separate reviewer compared the forms and results with Pi's own command
contracts (`docs/output-catalog.md`, `docs/plugin-enablement.md`) and reported 8
problems and 7 suggestions. All are addressed except the one under "Not
changed".

Results and forms that the commands contradict:

- Enable in Base while Local disables the plugin is refused and writes nothing,
  as the command does (LAYER-04): `formatter stays disabled: Local disables it.
Choose Local to enable it.` Round 3 wrote the Base value and reported the
  override. Disable has the mirror rule.
- An install into a scope that has the plugin installs nothing (LAYER-05). In
  the same configuration it is refused: `Already installed in User scope:
tool-06.` In the other configuration it only declares: `Declared tool-09 in
Local: already installed.`, with no reload. Before, both read `Installed`.
- A marketplace removal asks for a reload only when it removes a plugin, and its
  question says `Reload after removal` only then. A marketplace record alone
  needs no reload.
- A removal of a marketplace that the other configuration still declares reads
  `Removed marketplace x from Base. Local still declares it.`, a success, as the
  command reports it.
- A bulk Update moves each plugin once. The second run reads `Already up to
date.` Before, it read `Updated 1 plugin.` each time.
- With Local, a bulk Update or Reinstall covers only the plugins that Local
  declares, and with none it is an error. An update or a reinstall writes no
  declaration.
- Autoapply written under an override is a success that names the value that
  holds, as the command reports it: `Turned Autoapply off in Project scope
(Base). Still on: Project scope (Local) overrides it.` Round 4 made it an
  error.
- Bootstrap adds the official marketplace with autoupdate on (D-PL8-07).

Interface:

- The Add marketplace footer reads `Esc back` with text too.
- Retry does not show when the record of its operation is gone.
- The sentence of an empty page wraps at 60 columns. Before, it was cut.
- A failure row that does not fit drops `See Messages.` first.
- The message of a Partial refusal offers Open plugin, and no Retry.
- The Autoapply box shows the value of the chosen configuration, so one Space
  sets it. The line under it has the effective value.
- `Import · one scope` stands beside `Import · both scopes`. Scope words have a
  capital in sentences: `Apply Project changes`.

Not changed: an installed plugin's page has no action that declares it in the
other configuration of its scope. The batch form reaches that case, and a seventh
action on the page for it is a question for the user.

### Alignment round 6

A sixth separate reviewer reported 6 problems and 9 suggestions. It found no
layout or key defect: each problem is a form or a result that Pi's command
contract contradicts. All are addressed except the two under "Not changed".

- A User install needs the plugin's marketplace in User scope (CMP-4). The
  install form shows `Scope: Project (this repository)` as text for a plugin of
  a Project marketplace, the plugin's page offers no `Install in User scope`,
  and a selection offers only the scopes that every plugin can go to. Before, the
  form offered User, chose it, and reported `Installed`.
- A Project install from a User marketplace records the marketplace in Project
  scope (CMP-3), so the Project list shows it.
- Both configurations of a scope may declare one marketplace (LAYER-01). A
  second add of the same source in the other configuration reads `Declared
marketplace tools in Base.` In the same configuration it reads `Marketplace
tools is already added in User scope.`, with no error. Another source under
  the same name is refused. Before, every second add was refused.
- The Enable or Disable form follows the plugin's state in both configurations.
  Before, the verb turned into its opposite when the other configuration was
  chosen. A configuration that declares a plugin holds a value, so the refusal
  of round 5 has one wording.
- A reinstall leaves a disabled plugin as it is (ENBL-05). Its page does not
  offer Reinstall, and a retry of one reads `tool-12 is disabled: nothing
reinstalled.`, with no reload.
- A bulk Update without Partial updates what it can and names the rest
  (SEV-04): `Updated 1 plugin. Needs Partial: tool-11.` Before, it refused the
  whole batch.
- A message about a marketplace that is gone offers neither Retry nor Open
  marketplace.
- A new installation takes the catalog's version.
- A result that does not fit takes one row of the list while it shows, with its
  second row under its text. The longest results are shorter: `Turned Autoapply
off in Project scope (Base). Local keeps it on.`, `formatter stays installed:
uninstall it from Local too.`
- A page names the configurations of its record when Local is one of them:
  `Scope: user (Base, Local)`, `marketplace-01 [user] (Local)`.
- A marketplace's page reads `Available: 1 plugin` and names its installed
  plugins, as Claude Code's page does.
- The question of a marketplace with no installed plugin has one sentence, and
  no list of consequences.
- Help names the one-click rule of buttons and controls, and Space or Enter on a
  radio row.

Not changed:

- `Installed components` stays one row. Claude Code gives each kind a row with
  its component names, and the example data has kinds only.
- An action row of a page still takes two clicks (TUI-S35). The reviewer saw
  that Claude Code runs an action row, a Marketplaces row and an answer on one
  click, and opens only a plugin row on the second. This is a question for the
  user.

### Alignment round 7

A seventh separate reviewer went through `docs/output-catalog.md` arm by arm and
drove the route of each arm that the browser can reach. Its table lists 60 arms:
45 agree with the command, 8 were problems, and the others have no route in the
example data (dependencies, prune candidates, an install that lands disabled).
It also made 7 suggestions. All are addressed except those under "Not changed".

- An install into Base needs the marketplace in Base (FIX-03). Where only Local
  declares the marketplace in the chosen scope, the form shows `Configuration:
Local` as text. Before, Base took a plugin whose marketplace Base did not
  declare.
- A new record takes the catalog's content with its version. A second scope's
  install of a plugin whose new version has unsupported content needs Partial,
  and reads `partially installed`.
- A selection installs what it can and keeps the rest selected: `Installed
tool-06. Needs Partial: tool-05.` Before, one such plugin refused the whole
  selection.
- A result that the command reports as nothing to do has the success mark, and
  its form closes: `Nothing to update: no plugins are declared in Local of User
scope.`, `tool-10 is disabled: nothing reinstalled.` Round 3 made the first an
  error.
- A reset with nothing to rebuild reads `Reset: nothing to change.`, with no
  reload.
- An update of a disabled plugin records the version and installs nothing
  (WR-10): `tool-10 is disabled: version 1.1.0 recorded, nothing installed.`,
  with no reload. A bulk result names such plugins after its count, and a bulk
  Reinstall names the disabled plugins that it left out.
- Autoupdate written under a Local value names the value that holds: `Enabled
autoupdate for tools in Base. Local keeps it off.` The Autoupdate form of a
  marketplace keeps its verb in both configurations, as the plugin form does.
- The Update and Reinstall forms that name no plugin read `Configurations: (x)
All ( ) Local only`, as the bulk Autoupdate form does. Before, they read `Base`
  for a command that covers both.
- The page of a marketplace's plugins has the scope in its title, and tags an
  available plugin with that scope.
- A Messages row shows one command and `+2 more`. The mark of a failure is red
  on the row, focused or not.
- A removed marketplace leaves no pending install of its plugins in Changes. A
  fetched plugin loses the description that says to fetch it.

Not changed:

- Browse with Scope All hides a plugin that one scope has installed, and Scope
  User lists it as available there. Browse hides installed plugins, and All
  means installed anywhere. The other scope's install has two routes.
- `Update marketplace` always reads `Updated`, and `Import` adds nothing to a
  list: the example data models no network refresh and no import.
- With both configurations declaring a plugin, Uninstall opens on Base, and
  Enable and Disable open on Local, the configuration that decides the state.
- The reviewer repeated the evidence against two clicks on an action row
  (TUI-S35), and noted that below 80 columns `upgradable` and `installed` share
  a glyph and no status word shows (TUI-S26). Both are questions for the user.

### Alignment round 8

An eighth separate reviewer confirmed the eight fixes of round 7, drove the arms
next to them again, and reported 5 problems and 4 suggestions. All are addressed
except those under "Not changed".

- The two configurations merge field by field (LAYER-09). A configuration that
  declares a record without a value takes the other one's value. Round 6 gave
  each declaring configuration a value of its own, so `Enable autoupdate` in
  Base read `Local keeps it off.` for a Local that set nothing. Now the Base
  value holds there, and the refusals of rounds 5 and 6 apply only where Local
  sets the other value.
- A reset asks for a reload only where it rebuilds a plugin. A scope with only a
  marketplace record reads `Reset User scope.`, and its question does not
  mention rebuilt artifacts.
- A form that shows one configuration as text gives the user's own choice back
  when both are offered again. Before, `Configuration: Local` for Project scope
  left Local chosen for User scope.
- The install form of a plugin whose new version needs Partial opens on its
  first choice, not on `Install` (TUI-S55).
- A reinstall installs the version that the marketplace offers now (REI-04):
  `Reinstalled tool-10: 1.0.0 → 1.1.0.` Where the new version has unsupported
  content, the record reads `partially installed` and the result adds
  `Unsupported content left out; see Info.` Before, the plugin stayed
  `upgradable`.
- After a selection install the cursor is on the row that took the place of its
  row (TUI-S46). Before, it was one row further for each installed row above.
- A fetched or installed remote plugin loses the description that says to fetch
  it, on the open page too.
- The Filters footer reads `type to search marketplaces`.

Not changed:

- A Marketplaces row does not show a second configuration. TUI-S59 puts the
  configurations on the page of a record, and an Installed row has no room for
  them.
- The footer of a checkbox row reads `Space toggle`. Enter toggles too.

### Alignment round 9

A ninth separate reviewer confirmed the changes of round 8, drove every arm that
they touch, and reported 3 problems and 6 suggestions. All are addressed.

- A configuration that takes a plugin's declaration declares the plugin's
  marketplace too (LAYER-06). After an install with Local, the marketplace's
  page reads `(Base, Local)`, its forms offer both configurations, and a removal
  from Base reads `Removed marketplace marketplace-09 from Base. Local still
declares it.` and uninstalls nothing. Before, the removal took the marketplace
  and the plugin.
- An uninstall that leaves the plugin installed changes nothing that runs. The
  record keeps its state, the page keeps its rows and its cursor, and no reload
  is asked for. Where the configuration that is left holds another value, the
  difference shows in Changes until it is applied. Before, the plugin was
  enabled at once.
- The bulk Autoupdate form with `All` sets Base, and Local only where the value
  that applies still differs, so a Local entry without a value keeps none. The
  form counts marketplaces by the value that applies: `Enable autoupdate (1)`.
  With `Local only` its result reads `Enabled autoupdate in User scope (Local).`
- The Enable, Disable and Autoupdate forms open on the configuration that
  decides the value: Local where Local sets one or alone declares the record,
  Base otherwise.
- The Update form of one plugin opens on `Update` when no Partial is needed, as
  the install form does.
- A bulk Reinstall names a plugin whose new version left content out: `Content
left out: tool-11.`
- A recorded command has quotes only around a source with a space.
- A press on the scrollbar track takes the thumb, so a drag from there scrolls.
- The message of a result that names a plugin or a marketplace offers `Open
plugin` or `Open marketplace`, as the message of a failure does.

### Alignment round 10

A tenth separate reviewer confirmed the changes of round 9 and reported 6
problems and 4 suggestions. Five problems are in how the example data follows
the two configurations; none is a layout or key defect. All are addressed.

- An autoupdate flip writes a value only where it changes the value that
  applies. The bulk form with `Local only` leaves a Local entry alone when Base
  already gives it the value. A named flip in a Base that has no value, for a
  value that is the default, reads `Autoupdate for both is already off in Base.
Local keeps it on.` and writes nothing.
- The marketplace record that a Project install adds from a User marketplace
  starts with autoupdate off, as an add does. Before, it copied the User value.
- An update or a reinstall leaves a pending Enable or Disable in Changes.
  Before, it removed the difference without an Apply.
- The message of `Added marketplace tools.`, of Bootstrap, and of a selection
  that installed one plugin offers `Open marketplace` or `Open plugin` too.
- A removal question lists `Will uninstall:` and `Will retain:` under its first
  rows, before the general sentences, so 60x20 shows them on the first screen.
  When nothing is uninstalled it says nothing about deleted data.
- After an install from a plugin's page the cursor rests on `Info`. Before, it
  was on `Disable plugin`, and a second Enter disabled the new plugin.
- Settings reads `Choose scope and configuration`.

Not changed:

- A result stays on the page of its action. Claude Code returns to the list
  after `Disable plugin` and closes the panel after `Update now`. TUI-S71
  records this difference, which an agent chose; it is for the user to confirm.

### Alignment round 11

An eleventh separate reviewer confirmed the changes of round 10 and reported 4
problems and 5 suggestions. All are addressed.

- A marketplace without an autoupdate value has the default for its name: on
  for `claude-plugins-official`, off for the example names (D-PL8-07). This
  holds for an add by source, for the Project record that an install adds, and
  for a flip in Base. Before, only Bootstrap gave the official marketplace `on`.
- A form that chose the other scope leaves the page on the record that it
  showed, with the cursor on the same action. Before, the page changed to the
  other scope's record, and the cursor could land on `Remove marketplace`.
- A result names the scope when both scopes hold a record of that name:
  `Disabled autoupdate for marketplace-09 in User scope.`, `Disabled formatter
in Project scope.`
- `Update marketplaces` for a scope with no marketplace reads `Nothing to
update: no marketplaces in Project scope.`
- The Uninstall form of a plugin that both configurations declare has no `Keep
data` and no `Prune`: the uninstall removes a declaration only (TUI-S40).
- A marketplace removal names what it uninstalled: `Removed marketplace
marketplace-01 and uninstalled formatter.`
- A result of two rows shows whole on a plugin's or a marketplace's page at 60
  by 20: the page gives it a row and keeps every action on screen.
- The footer of a radio row reads `Space/Enter next`. Enter on a page that only
  reads does nothing; Escape goes back.

Not changed:

- Enter on a radio row moves to the next choice, and the forms that name no
  plugin open on their Scope row, so a first Enter there changes the scope. The
  forms on one plugin open on their action (TUI-S55, TUI-S70). Claude Code's
  Enter always acts on its row. This is for the user to decide.

### Alignment round 12

A twelfth separate reviewer confirmed the changes of round 11 and reported 4
problems and 5 suggestions. All four problems were in one path: a form on a
record's page that chose the other scope.

- A form on a record acts on that record. The forms that a plugin's page or a
  marketplace's page opens (Enable, Disable, Update, Reinstall, Uninstall,
  Autoupdate, Update marketplace, Remove) show the record's scope as text, or
  run from their row when nothing is left to choose. The other scope's record
  has its own row and its own page. This removes the path, and with it the
  wrong update result, the wrong starting configuration, and the swapped page.
- Every result of an operation names the scope when both scopes hold a record
  of that name, also a result with a note: `Removed marketplace marketplace-09
from Base of Project scope. Local still declares it.`, `tool-11 in Project
scope is already up to date.`
- A removal from one configuration names what it uninstalled: `Removed
marketplace marketplace-09 from Local and uninstalled tool-09. Base still
declares it.`
- An update with nothing to do names its plugin: `formatter is already up to
date.`
- A form for one scope opens on Project when only Project holds what it works
  on.

Not changed:

- `Autoupdate · one scope` shows `No marketplaces in this scope` and no action
  for an empty scope, while `Update marketplaces` runs and reports `Nothing to
update`. The Autoupdate form has no action to run until a direction exists.
- At 80 columns the Marketplaces controls wrap and `Bootstrap ^B` has a row of
  its own while the official marketplace is not added.

### Alignment round 13

A thirteenth separate reviewer confirmed the changes of round 12 on every arm
that it drove and reported 3 problems and 4 suggestions. All are addressed.

- A marketplace's plugin list shows the records of its own scope. Before, the
  list of the Project marketplace showed the User record of a plugin that both
  scopes hold, and the list of a marketplace whose scope did not hold the
  plugin showed the other scope's record as installed.
- An update of one marketplace's plugins with nothing to do names the
  marketplace: `Nothing updated for marketplace-11. Needs Partial: tool-11.`,
  `The plugins of marketplace-01 are already up to date.` With a twin, the
  scope follows the name.
- The Prune form opens on Project when only Project holds a plugin, as the
  Update and Reinstall forms do.
- An autoupdate result names the configuration when the marketplace has both:
  `Enabled autoupdate for marketplace-01 in Base.`
- The message of `… stays installed: …` offers `Open plugin`.
- An empty search field reads `Esc back` when no row shows. While the filters
  alone hide every row, the list keeps `No plugins match the filters. Ctrl+F
changes them.` during a search too.
- A command's help says only what holds for that command: `prune` reads
  `Changes one scope: …` and `The scope to change.`

### Alignment round 14

A fourteenth separate reviewer confirmed the seven changes of round 13 and
reported 6 problems and 5 suggestions. All are addressed, except the last
suggestion below.

- A selection from a marketplace's list installs into that marketplace's
  scope: its form opens there. From Browse the form opens on User, or on
  Project when User holds every selected plugin. Before, the form of a Project
  list opened on User, where the install was refused.
- The result of a one-plugin selection and of a marketplace add names the scope
  when both scopes hold a record of that name. An install also names its scope
  when the list that it came from shows the other scope.
- A reinstall that finds only disabled plugins says what it covered: `The
installed plugins of marketplace-12 are disabled: nothing reinstalled.`, or
  `Every installed plugin of Project scope is disabled: …` Before, it said that
  every installed plugin was disabled.
- Command help names the scopes that a command works on without `--scope`:
  both for apply, import, reset, the marketplace update and autoupdate
  commands, and update, reinstall and fetch without a plugin name; User for
  install, enable, disable, autoapply, prune and marketplace add.
- Enable and Disable name the configuration that they wrote where the record
  has both: `Disabled formatter in Local.`
- Tab and Shift+Tab switch tabs from an empty search field, as the arrows do.
- The footer counts the checked rows that the list does not show: `i install 2
(1 hidden)`, at 80 columns and more.
- A narrow row has one cut: the marketplace's name where that leaves the
  plugin's name whole, else the plugin's name.
- The footer shows `Ctrl+F filters` while the filters hide every row, also with
  a search committed.

Not changed:

- On Messages at 60 columns a long result can leave its `[project]` tag alone
  on a second row. No text is lost.

### Alignment round 15

A fifteenth separate reviewer confirmed the changes of round 14 and reported 5
problems and 2 suggestions. All are addressed.

- A selection installs what it can. A plugin that the install finds
  unavailable leaves the selection and is named: `Installed tool-09.
Unavailable: tool-19.` When nothing could be installed, the result is a
  failure: `Nothing installed. Unavailable: tool-19.` Before, one such plugin
  refused the whole selection, and it stayed checked with no row to uncheck.
- The footer counts a checked plugin as hidden only when the list has no row
  for it.
- After a refused add, the source field keeps the keyboard, as in Claude Code.
- A marketplace declared in one configuration names its scope when both
  scopes record the name: `Declared marketplace tools in Local of User scope.`
- Command help says which record a command takes without `--scope`: enable,
  disable, uninstall and marketplace remove take the Project record when there
  is one, else the User record. `marketplace update` says that it works on both
  scopes without a name, and `autoapply` that its bare form shows every file's
  value.
- The pointer acts on the release, and only when the release is on the target
  that took the press, as in Claude Code. A release somewhere else cancels.
  The scrollbar still acts on the press, where a drag starts.
- An install of several rows names its scope when a row shows the other
  scope: `Installed 3 plugins in Project scope.`

### Alignment round 16

A fresh reviewer reported 7 problems and 2 suggestions. All are addressed.
The reviewer used Claude Code 2.1.353 in fullscreen mode with 45 local
plugins and compared the prototype at 100 × 32, 80 × 24 and 60 × 20. The
study included 3,123 scripted pointer cases. The private server was stopped.

- Escape cancels a pressed confirmation. Releasing over another control,
  including another radio option or the label beside a checkbox, cancels too.
  Claude Code sometimes switches tabs on a release over a different tab
  without an intervening motion report. We keep cancellation (TUI-S83).
- A refused add puts the marker back on Source even from the Add button.
  A naming conflict stays visible through edits. The empty-source prompt
  clears as soon as the field has content.
- A selection of tool-05 and tool-19 without Partial reports both reasons
  for refusal. A successful install still names Project when only one of
  several User rows installs there. Fetch and individual installs also
  remove unavailable rows from open selections. Failed downloads leave the
  remote item and the selection untouched.
- Help explains which scopes Reset uses when neither needs recovery and
  which files Autoapply shows with a filter.

Additional checks found that Space could disable a plugin behind the resize
prompt and that a single Backspace could split an emoji. The prompt now
blocks hidden actions, and long fields keep the caret visible as they scroll.
The colour test sets both palettes explicitly so it also runs under
`NO_COLOR=1`. All 192 checks and the terminal and Pi runs passed.

### Alignment round 17

The next reviewer reproduced 4 problems and no suggestions. The nine
round 16 cases passed. All four fixes have regression checks.

- Typing after Down and Home now clears the empty Source prompt.
- A search with no matches keeps the install shortcut and hidden count,
  as observed with Claude Code 2.1.353 at all three sizes. The footer drops
  whole hints as space runs out.
- Update and Reinstall help describe what `--local` selects for a named
  plugin and for a group (LAYER-04). Help also explains the limit of Partial
  without promising to overwrite a collision.
- Joining two characters into a flag or a combined emoji leaves the caret
  after it. Delete then removes only the next character.

Additional terminal checks caught a second activation on a key release, a
right-click treated as a primary click inside Pi and control sequences in
redirected output. The launcher now checks for a terminal before starting.
In a separate PTY, Escape, Ctrl+C, SIGTERM and Ctrl+Z restored the original
terminal attributes. SIGCONT restored the browser. The terminal test also
covers a key release and a resize below 20 rows. All 199 checks passed with
and without `NO_COLOR`, as did the tmux and Pi runs.

### Alignment round 18

A fresh reviewer found 2 problems and no suggestions. Both are fixed.

- Help now describes `--partial` as a filter on List and Search and as
  consent on Install and Update. All 26 help pages opened at each size.
- After Down and Home or Page Up, Source used to drop the first slash of
  an absolute path. Returning with Up, Home, Page Up or the mouse now puts
  the keyboard in the field immediately.

All 201 checks passed in both colour modes. The tmux check and the extended
Pi check passed, including Ctrl+L and Ctrl+R. The standalone PTY restored
the terminal after Escape, interrupt, termination and suspension.

### Alignment round 19

A separate reviewer found 1 problem and no suggestions. Entering `/` as
the source crashed the populated list and added a nameless marketplace
to the empty list. The prototype now reports that it cannot determine a
name and keeps Source ready for correction. The reviewer verified a
successful retry in both fixtures at all three sizes. All 202 checks,
the terminal test and the Pi test passed.

### Alignment round 20

A fresh reviewer reported 1 problem and no suggestions. A failed Retry
from Messages used a form with no Source field. It now goes through Add
marketplace with the original source, scope and configuration. The reviewer
confirmed 18 retry cases at three sizes, including a correction in Project
and Local at 60 × 20. All 204 checks and the terminal and Pi runs passed.

### Alignment round 21

A fresh reviewer found 1 problem and no suggestions. Ctrl+Y did not restore
text after a cut. The fix passed the reviewer's 54 combinations of field,
size and keys, including consecutive cuts and repeated pastes. All 48
alternate-target retries also passed. The Pi check now cuts and restores a
marketplace source inside the overlay. All 205 checks and both live runs
passed.

### Alignment round 22

A fresh reviewer found 1 problem and no suggestions. Source and search now
accept the caret and word shortcuts from Claude Code. A visible control
still owns its key. Alt+Backspace and Alt+D use punctuation as a word
boundary, while Ctrl+W cuts to whitespace. Three new checks cover movement,
cuts, pasted text and shortcut conflicts. All 208 checks and both live runs
passed. The reviewer could not send Ctrl+Backspace by name through tmux.

### Alignment round 23

The reviewer reported 2 problems and no suggestions. Alt+Y now cycles
through the last ten cuts immediately after Ctrl+Y. The field recognises
modified movement and deletion keys, including Ctrl+Backspace when the
terminal reports it separately. The reviewer’s 720 input cases were rerun
on the fix. All 214 checks and the terminal and Pi runs passed.

Not changed. Double Ctrl+D closes unrelated Claude panels too. The
prototype leaves this host shortcut alone. Escape and Ctrl+C still work.

### Alignment round 24

The reviewer found 2 problems and no suggestions. The previous change
missed tmux’s Home and End sequences. The live check now builds the
search term with both keys. It failed before the fix and passed after.
Clicking blank space no longer breaks a sequence of cuts or an Alt+Y
cycle. Changing focus does. All 72 Home/End cases and 72 pointer cases
passed across six fields at three sizes, along with all 216 checks and
both live runs.

### Alignment round 25

A fresh reviewer found 1 problem and no suggestions. Modified Home and
End worked with only one of two terminal numbering schemes. Both now
work. The reviewer confirmed that Ctrl combined with Shift or Alt moves
the caret in Discover and leaves it alone in Add marketplace for these
sequences. The 504 input cases passed with that distinction. All 217
checks and both live runs passed.

### Alignment round 26

A fresh reviewer found 1 problem and no suggestions. Home and End now
follow the same rule when the terminal sends H and F. The reviewer also
found that the Alt+Delete behaviour observed in Add marketplace differs
from Discover. TUI-S98 narrows TUI-S93 accordingly. All 36 Delete and
Backspace inputs matched both screens. All 218 checks and both live runs
passed.

### Alignment round 27

A fresh reviewer found no problems or suggestions. The review included
576 letter and CSI-u cases, 504 numeric Home and End cases and 324 Delete
and Backspace cases followed by paste. The live test in both programs
confirmed that Alt+Delete replaces the latest cut only in Source. All
218 checks, the tmux run and the Pi run passed. This closes the alignment
cycle. The next reviewers use only the terminal design skill.

### Design round 1

The first independent review using only the terminal design skill found
5 problems and 1 suggestion. All are addressed.

- Leaving a nested install restores the batch scope, configuration,
  Partial and Map model. The check reads the resulting commands too.
- The standalone process stays alive for SIGCONT after its startup
  timers expire. A separate PTY verified ten resumes, two per run.
- Resizing a marketplace page keeps the focused action even when Info
  appears or disappears. A hidden Info returns focus to Browse plugins.
- One marketplace filter now lists both scopes when they share a name.
  A search that finds no marketplace offers a return to the filters.
- Removed the decorative rule and gave the example plugins distinct
  summaries. At 60 × 20, controls, decoration and repeated text fell
  from 51% to 38% of nonblank cells on the initial Browse screen. The
  same five plugins fit. At 80 × 24, seven fit, and at 100 × 32, eleven.

All 224 checks and the tmux and Pi runs passed. The reviewer's screen
checks passed on the fixes across 2,488 frames in both colour modes.

### Design round 2

A fresh reviewer verified the first round's fixes and found 5 problems
and no suggestions. Removing the last copy of a marketplace retires its
catalog, its selections and retries that need its missing plugins.
Bootstrap after removal adds one copy. Messages and Help keep the focused
action as lines wrap, including after returning from a nested page.
A scope change keeps a visible message or Changes action focused. Adding
a marketplace reveals it without clearing compatible filters. Repeating
an add or adding another scope preserves the Browse checkbox. All 232
checks, the standalone terminal run and the Pi run passed.

### Design round 3

The reviewer confirmed the second round's fixes and found 3 problems
and no suggestions. A failed Bootstrap no longer offers Retry after
success. Even a repeated invocation preserves the one catalog and its
filter. An install retries only missing declarations. A removal, uninstall
or reset always asks again, with the current consequences and Cancel
selected. All 237 checks and both live runs passed.

### Design round 4

The reviewer found 4 problems and no suggestions. A failed Disable
can no longer recreate Base after a reinstall in Local. A completed
Autoupdate hides Retry. A failed bulk Autoupdate keeps both scopes when
chosen. Confirming a retried Reset returns to Messages, verified in a
separate PTY at each size. Open plugin reads the latest catalog entry
even when the message predates an inspection. All 242 checks and the
tmux and Pi runs passed.

### Design round 5

The reviewer found 4 problems and no suggestions. Apply preserves
updated versions and components when reconciling declarations. A new
Project installation also records the marketplace in that scope. Long
marketplace names leave scope visible, with the configuration on the
detail page and in Info. A trailing line ending no longer discards a
paste. The separate PTY check passed with LF, CR and CRLF at all three
sizes. When inspection rules out installation, Info takes focus and Enter
no longer repeats the failure. All 247 checks and both live runs passed.

### Design round 6

The reviewer found 1 problem and no suggestions. Installing formatter
in Project Local before applying Project Base discarded Base. The plugin
and its marketplace now retain both declarations. The reviewer verified
the fix at all three sizes in both colour modes. Removing Local leaves
Base installed. All 248 checks and both live runs passed.

### Design round 7

The reviewer found 1 problem and no suggestions. After uninstalling the
last plugin, the empty view said Escape would clear a search that no
longer had a field. The reviewer confirmed the fix for both Uninstall
and Remove marketplace across all sizes and both colour modes. All 249
checks, the terminal test and the Pi test passed.

### Design round 8

A fresh reviewer found no problems or suggestions. This closes the
design cycle. The review included 2,488 frames, all four fixtures, both
colour modes, 100 × 32, 80 × 24, 60 × 20 and sizes below the minimum.
It confirmed search cleanup, pointer and keyboard actions, cross-scope
changes and recovery after suspension. The separate PTY also restored
terminal modes after an injected render failure.

The final run passed all 249 checks with and without NO_COLOR on Node
26.15.1. The tmux test and Pi 1.9.1 overlay test passed. No production
build inputs changed. Operations still use fixtures. The result remains
PARTIAL for production integration, live catalog operations and
cancellation. Native Ghostty font and pointer behaviour remain unverified.
