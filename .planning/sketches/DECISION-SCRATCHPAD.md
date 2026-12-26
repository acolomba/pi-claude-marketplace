# Decisions to revisit

Untracked working notes, requested by the user. Public design decisions only.

- Build the terminal prototype with the installed Pi terminal utilities and the
  existing Python PTY bridge. xterm.js displays actual terminal output and sends
  actual input. Operations remain fixture simulations during design review.
- Use a separate options screen first. This gives scope, layer and partial support
  enough room at 80×24. Compare against Claude's live detail actions before settling it.
- Computer is locally cached but no desktop-control tool is exposed in this
  session. Directory search did not return the bundled plugin. Use a real Claude
  PTY with xterm.js inspection; Ghostty-specific font/mouse behavior remains unknown.
- Retain the exact logo bitmap. Try the octant glyphs in the real terminal;
  provide a Braille raster fallback when the terminal font lacks octants.
- Source forms name accepted source formats. Remove the unsupported claim
  “Use a local path to avoid a download.” from every prototype.
- Keep this file untracked, including when other prototype artifacts are committed.

## Decisions made after live review

- Use the separate options screen for the terminal prototype. It fits Pi's extra
  choices at 80×24 and keeps details close to Claude's structure.
- Default new writes to User/Base, matching the typed commands. Actions on an
  installed plugin retain that installation's scope. Catalog scope is metadata,
  not an installation target. All remains the default for read views.
- Keep the requested scrollbar even though this Claude terminal mode showed
  more-item counts rather than a draggable bar. Ghostty behavior is still unverified.
- Use the source parser/ranker and flag catalog directly in the prototype. This
  avoids teaching search rules or options that differ from the typed command.
- The 8×3 Braille logo preserves the bitmap's pixels as dots and renders here;
  the denser octant form remains available via PI_BROWSER_LOGO=octant. Font/rendering
  support for the exact octant artwork needs a Ghostty check before final adoption.
- Remaining design probes: duplicate marketplace names in independent scopes,
  operation progress/cancel, partial bulk failures, effective config inheritance,
  import choices, dependency prune previews and reset reconstruction. These are
  not implemented by the in-memory operation fixtures.

## Shared-checkout incident

The shared checkout changed from features/tui-redesign to features/pixel-logo,
then main during this session (confirmed by reflog). Commit 11cfb3587 landed on
local main before this was detected. It is preserved on features/tui;
nothing was pushed. Main's local ref was left unchanged to obey the no-history-rewrite
rule. Future implementation should use an isolated worktree. Resolve the local-main
checkpoint placement before publishing or merging any branch.

## Branch repair completed

The user authorized repair and isolation. Local main now matches origin/main at
59fdfaca0. All three prototype commits remain on features/tui
in pi-claude-marketplace-tui, which is
attached to this chat. The scratchpad was copied byte-for-byte before the shared
checkout copy was removed. Subsequent work must use this isolated checkout.
Nothing was pushed. The shared checkout is clean on main.

## Fullscreen and independent alignment follow-up

- After the app restarted, Computer tools became available but explicitly denied
  Ghostty access. Separate isolated CLI PTY research remains available. The
  upstream research skill now documents that method and its evidence boundaries.
- Claude 2.1.348 fullscreen reveals its scrollbar on hover, hides it on pointer
  exit, supports thumb dragging, and advances one item per arrow click. Preserve
  our always-visible overflowing-list bar for discoverability and the user's
  requested pagination. Ghostty font and native pointer behavior remain unknown.
- A fresh independent agent reproduced radio hit targeting, query leakage,
  missing descriptions, and unnamed batch targets. The prototype now selects the
  clicked radio value, remembers queries by tab, shows descriptions, and exposes
  batch counts plus a paginated review list. Explicit checkbox clicks toggle.
- Marketplace Browse deliberately clears stale Search text, status filters, and
  scope restrictions, then selects that marketplace. Ordinary tab switching keeps
  each tab's query and scope. Enter/Escape help now describes the actual behavior.
- Operation progress/cancellation, partial batch failure, duplicate marketplace
  identities, effective configuration, import selection, dependency pruning, and
  reset reconstruction remain production-design work. Keep these limitations
  visible rather than treating fixture success as a production verdict.

## Visual review correction

The first alignment review concentrated on behavior and missed the oversized cyan
block scrollbar. The user caught it. Claude's recorded fullscreen output uses a
thin `┃` thumb, `│` track, and `↑`/`↓` arrows. The prototype now uses those glyphs
with neutral coloring, and its actual browser rendering was visually inspected.
Retain the full cell as the mouse hit area. Future flow review must distinguish
pixel inspection, character-grid inspection, behavior tests, and documentation.
The separate reviewer is expanding the coverage record rather than claiming that
the initial navigation review covered every Claude plugin flow.

The separate image reviewer inspected the captured pixels and confirmed the
thin-bar correction. Follow-up corrections match Claude's scrollbar inset
(column 97 at width 100) and track/arrow gray (#A8A8A8). The longer thumb follows
the different fixture item counts. Pi's stronger selected-row emphasis remains
a secondary visual difference for later review.

The expanded flow review now exercises the requested local install/uninstall
scope branches, personal-disable alternative, marketplace add/duplicate/error/
refresh/remove, and recovery paths. It still does not establish remote/auth flows,
rich component configuration, partial batch failure, or cancellation. Highest
priority design follow-ups: full detail content without truncation; scope-aware
uninstall consequences; marketplace removal effects based on Pi handlers; and
an explicit search-Escape behavior decision. See FLOW-COVERAGE.md and
VISUAL-REVIEW.md in spike 029 for the evidence and limits.

## Removal and details follow-up

- Full details use a separate bounded reading view, leaving the action menu one
  Escape away. This preserves adaptive pagination without hiding long content.
- Removal options lead to a review screen before execution; scope and layer are
  explicit. Dependency/data copy follows Pi handlers, not Claude's third scope.
- Search Escape follows fresh successful, empty, and no-match Claude probes.
- Fixture declarations model Base/Local sharing; production must use actual
  operation planning for dependency closures and retained marketplace data.

- State-aware controls: one inverse action for a known boolean state. For bulk
  operations, the user explicitly confirmed two controls when states are mixed;
  show affected counts. Re-evaluate after scope changes and omit no-op actions.

- User renamed Search tab to Browse. Search remains the input action and CLI
  search command. Keep shortcuts in contextual help, never duplicate them in
  placeholders. Root tabs already identify the view; omit duplicate headings.
- Apply layout decisions across all screens: fixed regions, two-column margin,
  descriptions aligned with names, compact metadata readers, feedback above
  navigation. Match existing command square-bracket scopes and Pi status glyphs.
- Fetch visibility must reflect actual source work; warm unpinned Git has a
  meaningful Refresh source action, whereas path/pinned-warm sources do not.

## Terminology audit, 2026-12-16

Use the Pi verb for actions unless a recorded Claude label is intentionally retained. Keep Disable plugin and Update now from observed Claude. Combine the invented component/details split into Info; show remote metadata without an implicit fetch. Keep removal consequences and default Cancel, using named operation buttons. Autoupdate follows the command and list spelling. Message reading needs no second reader screen. See TERMINOLOGY-REVIEW.md for the implemented audit.

## Design review, 2026-12-19

User approved every finding of the tui-design review of the prototype, with two
changes: empty states drop "yet", and plugin rows show the `list` status word
after the name, in addition to the glyph. This reverses one earlier entry: Escape
now clears a committed search before it closes, where it followed the Claude
probes. Left/Right switch tabs only on root pages. The scrollbar stays; Previous
and Next are gone. Minimum size is 60×20. Progress and cancel remain undesigned.
See the README section of the same date.

User chose, 2026-12-19: Browse hides installed plugins by default, as Claude
Code 2.1.353 Discover does; the Installed status filter shows them. Checkboxes
stay install-only. Not chosen: a pre-filled box whose Space uninstalls.

User chose, 2026-12-19: Browse also hides unavailable plugins by default. Filters
shows the shown statuses preselected (Available, Partial, Remote); Installed and
Unavailable are off, with no extra wording on Installed.

## Independent alignment review, 2026-12-19

User asked for a second review by a separate agent with the claude-tui-alignment
skill, then asked to address all of it. Done in the prototype; see the README
section of this name. The decisions of the day now have IDs TUI-S23 to TUI-S32 in
MANIFEST.md.

To revisit, because the user has not seen them yet:

- The control row (Scope, Filters, buttons) moved above the search field, so that
  Up from the list reaches search first, as in Claude Code.
- Decided by the user the same day: no arrow path into that row. Each control has
  a Ctrl key (TUI-S32). The user named Ctrl+S, Ctrl+F and Ctrl+B. Ctrl+A Actions,
  Ctrl+N Add marketplace and Ctrl+L Clear messages are the agent's letters, and
  the caret form on the control (`Filters ^F`) is the agent's choice too.
- Reload moved from `r` to Ctrl+R, because typing now starts a search. The
  2026-12-20 run in Pi verified Ctrl+L and Ctrl+R.
- Ctrl+B is the default tmux prefix: a tmux user who kept it presses it twice.
- Open question from the user, not decided: route selected installs and
  uninstalls through the Changes tab. My advice was a plan page pushed from
  Browse and Installed instead. Claude Code stages in place and installs at once.

Review cycle, 2026-12-19. The user asked: run `/claude-tui-alignment` in a
subagent, fix the problems, repeat until only suggestions are left, fix those,
then the same with `/tui-design`, and record decisions so that the design does
not flip-flop. Alignment round 1: 23 problems and 16 suggestions, addressed.
Decisions TUI-S33 to TUI-S41 are in MANIFEST.md.

To show the user, because the agent decided them:

- The digit keys `1` to `6` no longer switch tabs (TUI-S34). The first design
  review had them. A digit now starts a search, as in Claude Code.
- The `Install selected (N)` control is gone (TUI-S35). The footer names `i`.
- The first reviewer listed four decisions that the user may want to revisit.
  Nothing was changed for them:
  - Claude Code uses Ctrl+S on Discover to filter by marketplace. Ours changes
    the scope (TUI-S32, the user's choice).
  - Ctrl+A in the search field opens Actions. In most line editors it moves to
    the start of the line. The letter was the agent's.
  - Space on Installed writes the Base layer with no question (TUI-S31). Disable
    plugin on the plugin's page asks for the configuration.
  - `?` opens Help, where Claude Code types it into the search.

Alignment round 2, 2026-12-20: 10 problems and 14 suggestions, addressed.
TUI-S31 and TUI-S40 amended; TUI-S42 to TUI-S44 added. For the user:

- Space on Installed now writes Local where the record is declared there.
- Both-scope actions (Import, Fetch all, Update all marketplaces, Apply all) run
  with one Enter, with no form in between.

Alignment round 3, 2026-12-20: 12 problems and 13 suggestions, addressed.
TUI-S45 to TUI-S50 added. Reviewer's "revisit" items, nothing changed:
Ctrl+S filters by marketplace in Claude Code and by scope here (TUI-S32);
whether a selection should belong to the page it was made on (TUI-S35, now
narrowed by TUI-S45).

Alignment round 4, 2026-12-20: 7 problems and 7 suggestions, addressed.
TUI-S51 to TUI-S55 added, TUI-S48 extended. For the user: the result mark is
now `✓` (was `●`); Remove marketplace, Enable and Disable skip their form when
one scope and one configuration declare the record; a scope change keeps the
cursor on its plugin, where Claude Code goes to the first row (TUI-S53).

Alignment round 5, 2026-12-20: 8 problems and 7 suggestions, addressed against
the output catalog. TUI-S56 and TUI-S57 added. Open for the user: whether an
installed plugin's page gets a `Declare in Local` action (reviewer's E9).

Alignment round 6, 2026-12-20: 6 problems and 9 suggestions, all contract
mismatches. TUI-S58 to TUI-S61 added. Open for the user: one click or two on an
action row (reviewer's evidence against TUI-S35); one row per component kind on
an installed plugin's page.

Alignment round 7, 2026-12-20: contract audit of 60 arms; 8 problems and 7
suggestions. TUI-S62 to TUI-S64 added. Open for the user: TUI-S35 clicks (second
reviewer with the same evidence); TUI-S26 status word below 80 columns; Browse
All fold.

Alignment round 8, 2026-12-20: 5 problems and 4 suggestions. TUI-S65 corrects
TUI-S59 (my round-6 model contradicted LAYER-09). TUI-S66 and TUI-S67 added.

Alignment round 9, 2026-12-20: 3 problems and 6 suggestions, all addressed.
TUI-S68 to TUI-S70 added. The reviewer had no decision to revisit.

Alignment round 10, 2026-12-20: 6 problems and 4 suggestions, all addressed.
TUI-S71 to TUI-S73 added. For the user: TUI-S71 (a result stays on the page;
Claude Code returns to the list) is an agent's choice.

Alignment round 11, 2026-12-20: 4 problems and 5 suggestions, all addressed.
TUI-S74 and TUI-S75 added. For the user: Enter on a radio row changes the
choice, and bulk forms open on their Scope row.

Alignment round 12, 2026-12-20: 4 problems and 5 suggestions. TUI-S76 added:
forms on a record's page no longer offer the other scope.

Alignment round 13, 2026-12-20: 3 problems and 4 suggestions, all addressed.
TUI-S77 added. The reviewer had no decision to revisit.

Alignment round 14, 2026-12-20: 6 problems and 5 suggestions. TUI-S78 and
TUI-S79 added. The reviewer had no decision to revisit.

Alignment round 15, 2026-12-20: 5 problems and 2 suggestions. TUI-S80 to
TUI-S82 added. The reviewer asked for a sentence in TUI-S63 for an unavailable
plugin (TUI-S80) and in TUI-S78 for Scope All (TUI-S82).

Alignment round 16, 2026-12-20: 7 problems and 2 suggestions addressed.
TUI-S83 to TUI-S86 cover pointer cancellation, selections, source errors,
undersized terminals and text editing. Keep release on a different tab inert.

Alignment round 17, 2026-12-20: 4 problems addressed. TUI-S87 and TUI-S88
keep the install hint visible, clarify Local and define standalone terminal
input. TUI-S85 and TUI-S86 also cover Home and combined characters.

Alignment round 18, 2026-12-20: 2 problems addressed. TUI-S89 distinguishes
the two meanings of Partial and covers all routes back to Source.

Alignment round 19, 2026-12-20: 1 problem addressed. TUI-S90 covers
a source with no name in the in-memory fixture.

Alignment round 20, 2026-12-20: 1 problem addressed. TUI-S91 covers
a marketplace add through Retry and when to retire that action.

Alignment round 21, 2026-12-20: 1 problem addressed. TUI-S92 records
the behaviour of cuts and Ctrl+Y verified in Claude Code and in Pi.

Alignment round 22, 2026-12-20: 1 problem, no suggestions. TUI-S93 preserves
the controls above a list and adds the other field shortcuts. Checked 208
cases plus the standalone and Pi sessions.

Alignment round 23, 2026-12-20: 2 problems addressed. TUI-S94 covers the ten most recent cuts and
modified movement and deletion. TUI-S95 leaves Ctrl+D to the host.

Alignment round 24, 2026-12-20: 2 problems addressed. TUI-S96 covers tmux Home and End and preserves
the editing sequence on a blank click.

Alignment round 25, 2026-12-20: 1 problem addressed. TUI-S97 follows Discover in searches and Add
marketplace in Source for modified Home and End.

Alignment round 26, 2026-12-20: 1 problem addressed. TUI-S98 applies the movement rule to both
encodings and narrows the Alt+Delete rule to Source based on new evidence.

Alignment round 27, 2026-12-20: No problems or suggestions. The independent alignment cycle is
complete. TUI-S98 held in both fields.

Design round 1, 2026-12-20: 5 problems and 1 suggestion addressed. TUI-S99 to TUI-S102 cover
batch choices, marketplace focus, shared filters and the plainer header.
TUI-S88 now holds after idle suspension as well.

Design round 2, 2026-12-20: 5 problems addressed. TUI-S103 to TUI-S105 cover marketplace
removal and addition and focus across reflow or scope changes.

Design round 3, 2026-12-20: 3 problems addressed. TUI-S106 and TUI-S107 cover stale retries,
partial completion and renewed confirmation.

Design round 4, 2026-12-20: 4 problems addressed. TUI-S108 covers the original configuration
and current state of an action opened from Messages.

Design round 5, 2026-12-20: 4 problems addressed. TUI-S109 to TUI-S111 cover Apply, marketplace
identity, pasted line endings and unavailable installs.

Design round 6, 2026-12-20: 1 problem addressed. TUI-S112 protects a pending declaration
when an install chooses the other configuration.

Design round 7, 2026-12-20: 1 problem addressed. TUI-S113 retires searches when the last
record leaves a searchable list.

Design round 8, 2026-12-20: No problems or suggestions. Both requested review cycles are
complete. The decisions through TUI-S113 remain provisional for user
review. No commit was requested.

## Autonomous run from 2026-12-23, phases 2 to 8

Choices made without asking, for review. Each one names what would undo it.

### Phase 2, search and navigation

- Pending, Messages and Settings stay hidden in this phase. The roadmap line
  named all six tabs, but the staging rule approved on 2026-12-20 hides a view
  with no working content. Messages and Settings appear in phase 3, Pending in
  phase 7. The roadmap, PBN-03 and the control inventory now say so.
  Undo: give the three tabs a read-only view now.
- "Restores eligible selections" is read as the marketplace choices and the
  focused row, because install checkboxes arrive in phase 4.
- The Source field and its own key rules move to phase 6 with the Add form. The
  search editor is built now. PBN-07 says so.
- Marketplace search accepts quoted phrases. The prototype splits on spaces and
  searches a quote as a character.
- `?` does nothing on a list until Help exists. It does not start a search, so
  its meaning does not change later.
- A tab switch starts on the first row and keeps the search and the scope, as
  the prototype does. The requirement's "keep focus" is read as covering Back,
  refresh and resize only.
- Speed is recorded by a script. A test counts how many records a cursor move
  reads, and no test asserts a time.
- When a scope change removes the focused row, the row that took its place gets
  the cursor. The prototype goes to the first row, so this is one deliberate
  difference. Undo: one branch and its cases.
- A plugin installed in both scopes shows each record once in Browse. The
  prototype can show the User record twice.
- Info adds a `Dependencies:` line that the prototype lacks, and prints reasons
  as the short tokens that the typed command uses, not as full sentences.
- The 88 existing row tables in the scenarios do not list the new search and
  control rows. New steps assert those rows. Changing this later is expensive.
- A paste that holds C1 control characters is refused too. The prototype
  refuses only the older control range.
- When a filter is cleared after it matched nothing, the plugin that had the
  cursor gets it back. The prototype goes to the first row. Undo: one branch.
- Without inverse styling the search field shows no caret mark. The Uninstall
  prompt does get a visible mark (D-PBT-06), so this is less consistent than it
  could be. Undo: one style rule and one case.
- A missing companion extension is shown in the install form as well as in Info.
  `Requires` and the dependency list appear in Info only. Undo: four scenarios.
- Info gives reasons for every status. It does not show the state of MCP servers
  or the names of unset variables, and says nothing about hooks that nobody
  checked. Undo: more lines in Info and their tests.
- `Install` on a remote plugin stays hidden until phase 4, because no document
  names its phase. Phase 3 brings Fetch and could show it earlier.
  Undo: one number and one table row.
- The page of a partial or remote plugin opens on `Install` in the prototype,
  while Pi has only `Info` there for now. The comparison sends the prototype one
  extra `End` key, and the case inventory lists this exception.
- Very long lists and Ctrl+A, Ctrl+B and Ctrl+F are compared with the prototype
  inside one marketplace only, not on the main tabs.
- The both-scopes case is compared with the prototype only up to Info, because
  the Info wording differs there on purpose.
- PBC-04 (facts shown for each plugin) rests on an assumption: nothing proves
  that the list of facts in the plan is complete.
- Enter pressed right after a tab key now opens the first row of the new tab at
  once. Before, the browser had to draw a frame in between. Undo: one branch.
- The test tools name the 26 scenarios that only Pi can run in a list, instead
  of a title pattern and a count. A new Pi-only scenario needs an edit there.
- Temporary differences from the prototype end at phase 3 and are deleted when
  the control ships. A forgotten one could hide a real difference until then.
  The last plan of phase 2 checks that none is left.
- Marketplace search treats quotes as the search command does, and a quoted
  phrase must lie inside the name or inside the source, not across both. The
  prototype treats quotes as plain text. Undo: one matching rule.
- The rule that drops key hints on a narrow row (TUI-S87) is not written yet,
  because no current hint is wide enough to need it. The plan that adds a wider
  hint must write it.
- When the last record of a tab goes away, the search of that tab is cleared.
  It could be hidden and restored later. Undo: one branch.
- Each list remembers only the result of its last search, so going back to an
  earlier word filters again. Undo: a small cache.
- The search scenarios were run against the old browser code after the new code
  was written, not before. 13 of 14 failed there, as they should. The other,
  "An empty tab has no search field", passes without the change and needs a
  fault run in the next plan.
- The long marketplace catalog is compared with the prototype using 8 available
  and 32 unavailable plugins, because Pi has no Scope row yet and would show one
  more plugin on Browse. The Pi scenario keeps 40 available. When Scope ships,
  a long Browse list needs its own comparison.
- No comparison types a quote on Marketplaces, where Pi differs from the
  prototype on purpose. The difference is written down, but no comparison would
  notice if it changed.
- A test fault that proved two older scenarios had silently stopped working when
  the search field shipped. It is repaired, but the audits do not notice this
  kind of loss. All faults must be run again after a row is added above a list.
- Ctrl+Shift with a letter works like Ctrl with that letter in a search field,
  so Ctrl+Shift+W cuts a word. The prototype ignores Shift only for named keys
  such as arrows, Home and End. Undo: one condition.
- Ctrl+W keeps a space with a combining mark in one piece. The prototype can
  split it.
- A refused paste ends a run of joined cuts, as in the prototype, although the
  text did not change. Undo: one condition.
- Ctrl+A, Ctrl+B and Ctrl+F as editing keys are compared with the prototype only
  inside a marketplace catalog. On the main tabs they will belong to later
  controls, and each of those needs its own comparison.
- When a scope change hides the marked plugin, the marker takes the row in its
  place. The prototype goes to the first row. Undo: a few lines, two scenarios.
- Filters lists marketplaces by name. The prototype keeps the order of the
  records. Undo: one sort.
- In the Filters checklist, Escape that clears a search keeps the current row,
  and Up from the first status goes straight to the search field. The prototype
  jumps to the first status, and shows the heading first. Undo: one condition
  each.
- The comparison of the two-scope Browse list needed one plugin entry for each
  marketplace record on the prototype side, for that case only.
- The long marketplace catalog is still compared with 8 available plugins, and a
  long Browse list has no comparison. Bootstrap takes its own row in the
  prototype at 60 columns, so this waits for Bootstrap (phase 6).
- One commit of the Scope and Filters work has 13 failing unit tests, because
  the commit hook does not run those files. The next commit corrects them. This
  matters only to someone who bisects the history before the squash merge.
- The unit tests for Scope and Filters were written after the code. Only the
  Cucumber scenarios were seen failing without it.
- A page key or a wheel step that arrives before a new page has drawn its first
  frame does nothing. Undo: a small queue.
- The code for clicks and the code for scrolling are in one commit, so the click
  alone was not proved first, as the plan asked.
- No test sends a data refresh during an open mouse press, because the browser
  cannot reach that state. Two narrower tests stand in for it.
- The comparison of a canceled press turns the wheel up, not down, because down
  scrolls the question itself at 60x20.
- With no mouse support, the canceled-press case failed on a button highlight,
  not on a click. Pi's own text selection is the likely cause. Nobody traced it.
- The scrollbar and paging of long lists are compared in a marketplace catalog
  only. Browse waits for Bootstrap (phase 6).
- 116 older ledger rows hold a moved line number until the full replay at the
  end of phase 2.
- Ctrl+S between two cuts does not end the run of joined cuts. This is older
  behavior that the pointer work found and left alone.
- Nothing proves that the list of facts in Info is complete. Info leaves out
  these facts of the typed info command: the state of an MCP server; the names
  of unset or withheld variables; the names of skills, commands, agents and
  workflows; the hooks and servers that Pi does run; the registered server name;
  and the marker that components were not read. Undo: more lines in one module.
- An unavailable plugin with readable files still lists `Skills · supported`
  above its reasons, as the prototype does. This can look like a promise that it
  installs. Undo: one condition, but it then differs from the prototype.
- A hook that nobody checked gets no line in Info, so its state is not stated.
- Reasons show in Info for every status, not only for limited plugins.
- The page of a remote plugin has no Install until phase 4. No document names
  the phase for it.
- Info words unset options differently from the prototype and lists
  dependencies, which the prototype does not. The comparison stops before Info
  in the first case. The second is a lasting allowed difference.
- At 60x20, a partial installation with no description packs its fields closer,
  so its last action stays in view.
- With no inverse styling, a text field shows no caret, and the full tab strip
  does not show which tab is open. The prototype is the same. Undo: one branch
  and one reviewed difference each.
- `Info` disappears on a resize and `Browse plugins` takes the marker
  (TUI-S100). This was seen by hand and had no committed test at acceptance.
- The first clean Cucumber run at acceptance failed 1 of 177 scenarios on a 25 s
  limit, because Pi compiled the whole extension inside that step (about 22 s
  with an empty compile cache). The second run passed. I left the test runner
  alone. The same timeout can come back in CI.
- The changelog bullet has no pull request number yet.
- The rule about dropping hints on a narrow row (TUI-S87) moved to phase 4,
  which adds the first hint that is wide enough.

Fixes after the code review (2026-12-24):

- PgUp and PgDn no longer skip plugins when some rows have a description and
  others do not. The prototype does skip them. This is a new allowed difference
  (P15-mixed, TUI-S18). Undo: the page rule in `viewport.ts`, one scenario and
  one allowance.
- A press that clears a notice of two rows leaves those rows empty until the
  press ends, so the click lands where the user aimed. The prototype moves the
  page at once and can lose the click (P7-notice, TUI-S81).
- After a list changes, page keys, the wheel and clicks are ignored until the
  next frame. They are not queued. Only unit tests prove this, because the
  harness cannot force two inputs between frames.
- The comparison accepts a description row that ends in the scrollbar, and the
  allowance for the checkbox column covers four more plugins in P15-mixed only.
- The security record accepts one low risk, T-02-05: a long query or a very
  large catalog can slow the open browser (94 ms for a search in 10,000
  plugins, 95th percentile). There is no limit on either. Undo: add a limit.

Server facts in Info, and long searches (2026-12-24):

- Info and the install form now say what an MCP server lacks, one short line for
  each fact: `Runtime: MCP server: api · variables not set: A, B`. The
  prototype's own examples are full sentences. Undo: one text for each fact.
- A credential that Claude Code never gives to a plugin server reads
  `credentials it never gets: ANTHROPIC_API_KEY`. The alternative was
  `credentials withheld`.
- Two server states have no line, because nothing is wrong: `connected`, and
  `cached, connects on first use`. Every other state has one, `status unknown`
  included.
- The lines also stand in the install form, as in the prototype, and push the
  description down. The alternative was Info only.
- Info names the kinds of components, as the prototype does. The typed command
  also lists every name.
- The prototype says `MCP implementation: builtin` where Pi says `Requires mcp`.
  This is a lasting allowed difference.
- No scenario shows the state of an installed server under pi-mcp-adapter,
  because the adapter asks a question at its start that covers the editor. Unit
  tests prove every state.
- When a very long search finds nothing, its message is cut at the height of the
  list, without a mark. The prototype shows no mark either.
- In Filters on a 60x20 screen, the message for a very long search that finds
  nothing stays out of view, and no key shows it. The prototype does the same,
  so I left it. Undo: cut it as in the other lists, a few lines and a scenario.

### Phase 3, fetch, messages and reload

Chosen while writing the phase context (2026-12-24):

- Only Fetch can be canceled. Install, Enable, Disable and Uninstall offer no
  Cancel, because they change several files under a lock.
- The message history lives in memory for the Pi session. It survives closing
  the browser, is never saved to disk, and a reload empties it.
- Closing the browser during a fetch cancels the fetch.
- While one operation runs, users can move around, but a second action is
  refused with one line. Nothing is queued.
- The browser does not open again after Reload now (TUI-S03 left this open).
- A canceled fetch has the error mark `⊘` and offers Retry for what is left.
- An operation that ends after the browser closed still adds its message and its
  reload notice.
- `Actions ^A` on Installed ships in phase 3 with `Fetch plugins` alone. The
  prototype's other rows of that menu come in phase 5.
- Messages show no time, because the prototype shows none.
- Cancel uses Ctrl+X. The prototype has no such key.

Chosen while writing the plans (2026-12-24). The plan check can still change
some of them:

- Ctrl+X in the progress row cancels a fetch. The alternative was a page with a
  Cancel button. Undo: a key, a click target, the Cancel scenarios, README.
- The browser closes before the reload checks for a busy session. The
  alternative was to check first and stay open. Undo: the reload handler and one
  scenario.
- `Actions ^A` is hidden when no installed plugin has a git source. Undo: one
  condition and one comparison rule.
- Messages show the command `/claude:plugin fetch`. The prototype shows
  `info --fetch`. Undo: one word and one rule.
- One operation gives one message, also when a fetch covers both scopes. The
  alternative was one message for each scope. Undo: the message type, the counts
  and several scenarios.
- A fetch that finishes only in part has the error mark. The alternative was
  success with a warning. Undo: one value and its scenarios.
- `See Messages.` appears only when Retry is offered. The alternative was every
  error. Undo: one condition and several rows.
- After a failure Pi returns to the plugin or marketplace page. The prototype
  stays on the form. Undo: medium, in the operation code.
- When the offer changed since a failed install, Retry opens the form again. The
  prototype installs at once. Undo: small, but it drops a safety check.
- `Nothing left to retry.` does not become a message. Undo: one line.
- A Retry of the unfinished plugins shows the command of the whole fetch. The
  alternative was to list the plugins. Undo: text only.
- Escape goes back while an operation runs. A user who left the page and came
  back counts as being elsewhere when the result arrives. Undo: one module and
  its scenarios.
- The old lists stay on the screen when a refresh fails, and the message history
  has no limit. Undo: small.
- In Messages the marker follows its message when a new one arrives, and the 10
  seconds of a success start when it is first drawn. Undo: small.
- The comparison uses `file://` repositories, not a local git host. Undo:
  medium, in the test tools only.
- The prototype has no words for progress, a busy browser, a canceled fetch and
  a failed refresh, so these texts are ours. Undo: text and scenarios.

Added after the plan check (2026-12-24):

- Space on Installed reads the plugin's Info first and then changes it, all as
  one operation on the list. The alternative was to start the change at once.
- If the user closes the browser right after Space, before the change starts,
  nothing changes, as today. The alternative was to let it finish. Undo: one
  check.
- While an operation runs, every choice on its own form is refused with the busy
  line, also `Cancel` on the Uninstall question. Escape still goes back.
- A failed read of Info before a change, and a reload that Pi refuses, add no
  message to Messages. The prototype stores neither. Undo: small.
- The list and the notice show only the first line of a message. Its own page
  shows all lines.
- An unreadable catalog in a fetch is an error outside the plugin count, and it
  offers no Retry when nothing else failed. Undo: one rule and some texts.
- With no installed plugin there is no way to fetch every plugin at once, as in
  the prototype.

Added after the fixes to Info (Phase 2, 2026-12-24):

- After every action from a list, the browser reads Info again. This costs one
  more offline read, and `Working…` stays until it ends. The alternative was to
  change the old facts by hand. Undo: small.
- If that read fails, Info shows the reason with the result below it, and Escape
  goes to the list. The plugin page with its actions does not come back by
  itself. Undo: small.
- Info hides the reason `installs disabled` for a plugin that is installed, also
  when the offer is for the other scope and the reason is true there. Undo:
  remove one condition.
- The prototype has no server state. The comparison gives it the expected lines
  after Disable, so only the scenario in Pi proves that the state goes away.

Added at the close of Phase 2 (2026-12-24):

- PBN-03 (all six tabs) and PBN-07 (search and Source fields) stay open. Phase 2
  delivered only their first part. They now close with Phase 7 and Phase 6. The
  alternative was to call them complete, as the tool did. Undo: two rows.

Added after Reload now and Settings (Phase 3, 2026-12-24):

- The browser closes first and then checks whether Pi is busy. If Pi refuses,
  the user must open the browser again. The alternative was to check first and
  stay open. Undo: medium, because the prototype has no such page.
- When Pi is busy, the browser says "Wait until it is idle, then use Reload now
  or /reload." The typed command keeps Claude Code's words. Undo: one text and
  its tests.
- The reload notice stays after a refused or failed reload. The prototype clears
  it on Ctrl+R. Undo: a new rule for when it comes back.
- Nothing proves what a reload that fails halfway leaves behind, because Pi has
  no way to force that failure. A unit test covers only a rejected reload.
- All test Pis share one compile cache, because a cold start took longer than
  the 15-second limit. The alternative was one warmed cache for each run. Undo:
  a few lines.

Added after Messages (Phase 3, 2026-12-24):

- Messages live in memory, from one reload of Pi to the next, with no upper
  limit. A reload empties the list. Nothing measures the memory that a very long
  session needs. Undo: one line for a limit, more for a history on disk.
- Every operation that the user submits adds a message, also when nothing
  changed. The alternative was only for changes. Undo: one condition.
- A message is one paragraph: the result and then its notes. The alternative was
  one line for each note. Undo: small, but the prototype has no such page.
- "Open plugin" shows the plugin in the scope of the operation. If it is not
  there, it shows the row that the user started from. Undo: one line.
- The Messages list decides about its spare bottom row from the messages in
  view. The prototype looks at all of them, which gets slow with a long history.
  The scrollbar can grow by one row while scrolling. Undo: small.

Added after two-row results and Clear messages (Phase 3, 2026-12-24):

- When the lists cannot be read after an operation, the browser keeps the old
  lists and says so. Phase 1 emptied them. The old rows can be out of date.
  Undo: small, in one function and its tests.
- The ten seconds of a success start when it is first drawn, not when the
  operation ends. Undo: one line.
- The warning about a failed refresh joins the message of the operation and
  keeps its mark, so a success still goes away after ten seconds. The
  alternatives were a message of its own or an error mark. Undo: small.
- Typing and Ctrl+S keep an error on screen. The alternative was to end it, as
  another page does. Undo: two lines, but it would differ from the prototype.
- The full check of this step first failed on one integration test (a Pi start
  took more than 30 seconds, as once before after Reload now). It passed three
  times alone, and then all integration tests passed. I kept the results of the
  other parts and did not raise the limit. Another project kept the computer
  busy, which is the likely cause but not proven.

Added after free use during an operation (Phase 3, 2026-12-24):

- The row says "Installing app…". A second action gets "Still installing app.
  Wait for it to finish." and starts nothing. Undo: small, words and their tests.
- Escape goes back during an operation. Before, it closed the browser. Undo:
  small.
- On the form or question of the running operation, every choice gives the
  "Still installing" answer, Cancel included, because it cannot stop a command.
  Undo: small for Cancel.
- If the browser closes while Space on Installed still reads the plugin, the
  change is dropped. The alternative was to finish it after closing. Undo: small.
- A user who left the page and opened it again counts as elsewhere, so the
  result does not move them. Undo: medium.
- Messages counts a result before the lists are read again. Undo: small.
- Ctrl+R says nothing during an operation when no reload is due. Undo: small.
- After Escape from the question of a running removal, the Uninstall form stays
  open when the result comes. The command refuses a plugin that is gone. Undo:
  small.
- The full check found an unreliable test of /claude:plugin reload, outside the
  browser. It could read the warnings that Pi shows at its start as the result
  of the reload. I fixed the test step now and did not leave it for later. No
  product code changed. Undo: one commit.

Added after Fetch for one plugin (Phase 3, 2026-12-25):

- A failed fetch gives the reason in the words of the typed command. The
  prototype always says "source unreachable". Undo: small.
- Messages shows `/claude:plugin fetch …`, not `info --fetch` as the prototype
  does. Undo: small.
- "Nothing to fetch: X is up to date." has no error mark. Undo: small.
- After a fetch the marker stays on Fetch, or moves to Info when Fetch is gone.
  The alternative was to keep the row number. Undo: small.
- A git plugin without a pinned commit always offers Fetch, even when nothing
  is new. To know that, the browser would have to ask the host first, which the
  network rule forbids. Undo: medium.
- Every action of the browser now passes the check for two scopes in one
  folder, as typed commands do. Before, only typed commands did. Undo: small.
- The comparison uses git repositories on disk (`file://`), not a local server.
  Undo: medium.
- Four of the five Fetch cases never failed before the code existed, because
  the first step already covered them. Their proof is that a planted fault
  makes each one fail.

Added after Fetch for many plugins (Phase 3, 2026-12-25):

- Cancel is `Cancel ^X` in the progress row, by key or click. The alternative
  was a page with a button. Undo: medium.
- The words "Fetching two@gits: 1 of 3 done", "Canceling…" and "Fetch canceled:
  1 fetched, 1 canceled, 1 not started." are ours. The prototype finishes at
  once and has none. Undo: small.
- `Actions ^A` on Installed shows only with an installed plugin and something
  to fetch. So with nothing installed, there is no fetch of every plugin. Each
  marketplace page still has `Fetch plugins`. Undo: small.
- A marketplace whose catalog cannot be read is an error without a number. The
  alternative was to count it as a failed plugin. Undo: small.
- "Fetched 1 of 2 plugins." has the error mark. The alternative was a success
  with a warning. Undo: small.
- A whole fetch gives one message, not one for each scope. Undo: medium.
- For a marketplace that both scopes have, `Fetch plugins` asks for no scope.
  The prototype shows a scope form there. Undo: small.
- A lock held by another Pi stays a failure after Cancel, because no git ran
  for that plugin. Undo: small.
- Open assumption: after Cancel, git ends in about two seconds here. A check of
  the ssh connection (3 seconds) runs to its end. Tried with one git, on Linux,
  with a local host only.

Added after Retry (Phase 3, 2026-12-25):

- If the plugin on offer changed since the first attempt, Retry opens the
  install form. The alternative was to install at once, unseen. Undo: small.
- "Nothing left to retry." adds no message. The alternative was to keep it in
  the history. Undo: small.
- When only catalogs could not be read, there is no Retry. Undo: medium.
- A Retry of the unfinished plugins of a fetch still shows the whole typed
  command. The alternative was to list the plugins. Undo: medium.
- The notice says "See Messages." only when Retry is offered. The alternative
  was to say it for every error. Undo: small.
- After a failure the browser returns to the page of the operation, with the
  marker on the action that failed. The alternative was to stay on the form.
  Undo: medium.
- While an opened message reads the lists, only Escape works. The alternative
  was to allow other keys, with a risk of old data. Undo: small.
- There is no Retry when the plugin is already installed in that scope, also
  if the other configuration was meant. Undo: small.
- Remaining gap: another Pi can act between the last read and the lock of the
  command. The checks of the command decide then.
- A fix for list reads that overlap has no test that forces the overlap.

Added after the final evidence of Phase 3 (2026-12-25):

- OPEN FOR THE USER: the plan says that the evidence must never hold a real
  home folder. The local reports in /var/tmp/pbt hold paths of this checkout,
  which lies in the home folder. No path outside it, no credential, and
  nothing of it is committed. The plan said to stop. The orchestrator had the
  record written with the finding open. The alternative is a repeat from a
  folder outside home, about 45 minutes.
- The README describes the keys in prose. The alternative was a table of keys.
  Undo: small, two files.
- The changelog extends the browser entry. The alternative was an entry of its
  own. Undo: small.
- The full comparison ran in six parts at the same time and not as one run of
  about two hours. The parts were checked against the full list. Undo: none.

Added after the fixes of the Phase 3 code review (2026-12-25):

- Closing the browser still cancels its fetch. A browser that opens meanwhile
  shows "Canceling…" and offers no Cancel. The alternative was a fetch that
  survives closing. Undo: medium, it needs a rule for who may stop it.
- The result of an operation goes to the browser that is open, also when an
  earlier browser started it. The alternative was only a message. Undo: small.
- Retry of a dependency that nothing declares works for Base, not for --local.
  Its page never starts one with --local. Undo: small.
- A fetch of several plugins that failed before it named one repeats its whole
  selection. The alternative was to keep the plugin list from before the
  command, which can differ from what the command finds. Undo: small.
- The six new scenarios run only in Pi. The prototype cannot show these states,
  so the comparison covers only the nearest screens. Undo: none.
- The text that a failed refresh adds to an open message has a unit test and no
  scenario, because the test driver cannot hit that moment. Undo: none.

Added after the security audit of Phase 3 (2026-12-25):

- A quoted row of a result that was full loses up to three characters. The
  alternative was to wrap again, which can need a third row and cuts more.
  Messages keeps the whole text. Undo: small.
- Two browsers on top of each other: when the upper one closes, its result goes
  to Messages only. The lower one shows no result and keeps its old lists until
  its next operation. The alternative was a session that remembers all open
  browsers. Undo: small.
- Closing the upper browser also cancels a fetch that the lower one started.
  Found by reading, no test covers it, not changed. The message says
  "canceled". The alternative is that a browser cancels only its own fetch.
  Undo: small, one check and a test.

Added after the phase verification of Phase 3 (2026-12-25). The two entries
above about two browsers on top of each other are now out of date: the lower
browser shows the result, and closing the upper one leaves its fetch running.

- After a fetch, its result shows at once, and an open Info changes a moment
  later, when its read ends. The alternative was to hold the result back until
  then. Undo: small.
- When that read fails, Info keeps its old text and says nothing. The
  alternative was a note on the page. Undo: small.
- Cancel in the upper browser can still stop a fetch that the lower one
  started, because a person chose it. The alternative was to offer Cancel only
  in the browser that started the fetch. Undo: small.

Added at the start of Phase 4 (2026-12-25), before planning:

- A batch install can be canceled between two plugins; the running one always
  finishes. Closing the browser does the same. The alternatives were no Cancel,
  or a batch that finishes after closing. Undo: small.
- Partial that was checked before a remote plugin was downloaded does not count
  for what the download finds. The form shows the omissions once and asks
  again. The prototype and the typed command install directly. Undo: small.
- A batch in which some plugins failed has the error mark, also when others were
  installed. The alternative was the success mark with a note. Undo: small.

Added after the research for Phase 4 (2026-12-25):

- In a batch with Partial checked, a remote plugin whose content was not known
  is installed without Partial. If something would be omitted, it stays
  checked for a second attempt. The prototype installs it at once. Undo: small.
- A dependency that Partial shortened is named only after the install. A
  warning before it needs a new fact in `info`. Undo: medium.
- The source of a remote plugin can change between the shown offer and the
  install, because the typed install asks the host again. The alternative is to
  pin the shown commit. Undo: medium.
- Map model is lost after Disable and Enable, as with the typed command today.
  A fix needs a change of the saved state. Not changed.
- Installing a plugin by hand that is declared as disabled leaves a record that
  the next apply disables. Inferred from the code, not run, not changed.

Added after the planning of Phase 4 (2026-12-25), chosen by the planner:

- After an install finds a plugin unavailable, Info replaces the form. The
  alternative is the plugin's page, as after other failures. Undo: small.
- The browser refuses a missing Partial itself. The alternative is to run the
  command and read its refusal. Undo: small.
- Partial stays checked when a download finds omissions, and the form asks to
  check them and install again. The alternative is to clear the box. Undo:
  small.
- A changed version or status drops the consent for Partial. Keeping it is
  small to change, but weakens the consent.
- A plugin found fully supported installs without `--partial`, though it was
  checked. The alternative is to pass the flag. Undo: small.
- A result group names at most three plugins. The prototype names all. Undo:
  small.
- Scenarios do not show an unchecked box. Writing it changes 384 lines in 21
  feature files. Undo: medium.
- Installing one remote plugin is three calls of the browser. The alternative
  is one new command. Undo: large.
- After a batch, the marker goes to the next plugin that stayed. The
  alternative is to keep the row number. Undo: small.
- The mark `⊘` also stands for a canceled batch in which a plugin failed or was
  not started. The alternative is a warning mark. Undo: small.
- Messages has our own line for each plugin of a batch. The prototype has only
  the headline. Undo: small.
- A failure caused by a dependency keeps its general sentence. A reason of its
  own needs a change of the typed command. Undo: medium.
- Retry of several plugins starts without a form. The alternative is to open
  the form with the rest. Undo: small.
- A plugin that another Pi installed meanwhile is listed under `Already
  installed`, as in the prototype.
- When every plugin of a batch turns out unavailable, Info or the list replaces
  the form, as in the prototype.
- README gets one paragraph on several installs, and the changelog extends the
  browser entry. The alternative is a section and an entry of their own.

Added after the plan check of Phase 4 (2026-12-25):

- One checked remote plugin is downloaded first, with Cancel, as when it is
  installed from its page. With two or more, each downloads inside its own
  install, without Cancel. The alternative was one rule for both. Undo: small.
- A batch member whose command reports nothing the browser knows counts as
  failed. The alternative is to call it unknown. Undo: small.
- Plan 4 stays whole, though it is large. If its executor runs out of room, the
  comparison work of its third task becomes a plan of its own.
- A check also ends when the plugin came in as a dependency or by another Pi.
  The alternative is only for the plugins of the install. Undo: small.
- A checked plugin whose catalog cannot be read stays checked, but is not
  counted and `i` does not take it. The alternative is to count it. Undo:
  small.
- One checked plugin has the sentences, Retry and pages of a single install.
  The prototype says `Needs Partial: ghp.` and keeps the form. Undo: small.
- When the scope already had every checked plugin, the form and the checks
  stay, as in the prototype. Undo: small.
- Failures without a reason are only named in the headline, with their text in
  Messages. Undo: small.

Added after the merge of main (2026-12-25):

- `reinstall` now has `--keep-data`. Reinstall in the browser (Phase 5) offers
  Keep data too, and warns that data is deleted without it. The prototype has
  no such choice, so this is a reviewed difference. The start value is open
  until Phase 5 is discussed: off matches the typed command, on is safer.
- The decisions and plan times of runtime-gaps and foreground-child-hooks moved
  from STATE.md to STATE-ARCHIVE.md, because their phase numbers repeat ours.

## 2026-12-25: merge from main, finished

- The browser's example of an unsupported hook (case D6) was `Notification`, which main now supports. It uses `ConfigChange` now, on both sides of the comparison. The records of the closed Phase 2 still say `Notification`, because they describe what was checked then.
- After the merge I replayed only the ledger cases that the merge touched (D6, A1 to A4 and A6 in the terminal), not all 222. The full recording at the end of Phase 4 covers the rest.

## 2026-12-25: decisions made while building the ends of a typed install

- The comparison tools leave out controls that Pi lacks through one list of
  named controls. The alternative was a plan number per rule, which lets every
  rule of a phase expire at once again.
- After an install that turned out unavailable, Info replaces the form. The
  alternative is the plugin's page, as after other failures. Undo: small.
- The new broken-plugin scenario runs under both MCP implementations, because
  the feature check wants an MCP tag on it. The ledger's builtin total is
  therefore 7, not 6 as the later plans say. The alternative is adapter only.
- Other lines of the command, such as a warning or a failed dependency, stand
  after the reason in the message. The alternative is the reason only. Undo:
  small.
- An install without some parts lists them in a fixed order, not in the order
  of the command. Undo: one line.

## 2026-12-25: decisions made while building Partial and Map model

- Without Partial, the browser refuses the install itself and runs no command.
  The alternative is to run the command and read its refusal. Undo: small.
- The result of a partial install says `Omitted: …` and `Some options are not
  set.` The alternative is only a pointer to Info. Undo: small.
- When a plugin changed since the user read it, Retry opens the form with
  Partial and Map model still as the user set them. The form shows the new
  omissions and asks for a new press of Install. The alternative is to turn
  both off, which asks for consent again. Undo: one line. Worth a look.
- Map model is lost when a plugin is disabled and enabled again, as with the
  typed commands. Keeping it needs a new field in the installation record.
- The browser cannot name a left-out hook on the page of an installed plugin,
  because the installation record does not hold it (INFO-11). The form names it
  before the install.
- The side-by-side runs of two partial cases (H1, H5) stop before the installed
  page. On small screens the prototype's Update and Reinstall rows change its
  layout until Phase 5 ships them. Phase 5 should extend both runs.
- `test/architecture/pi-rpc-sandbox.test.ts` failed once under load in a commit
  hook and passed on its own. It comes from main, not from this work.

## 2026-12-25: decisions made while building the install of remote plugins

- Installing a plugin that is not here yet runs three steps in the browser:
  fetch, read the offer again, install. The alternative is one new command.
- When the download finds omissions, Partial stays checked if the user had
  checked it, and the form asks to look at the omissions and press Install
  again. The alternative is to clear the box. Undo: one line.
- If the download shows that nothing is left out, the install runs without
  `--partial`, also when Partial was checked. Undo: one condition.
- With Partial on, a source that changed once more between the read and the
  install is installed anyway, and the result names what was left out. The
  alternative is one more download before each such install. Worth a look.
- Project downloads the plugin again when User already has the marketplace.
  Sharing the copy needs a change of the clone cache, outside the browser.
- Not tested in the browser: the source is still missing after a download that
  worked, for example because another Pi removed it. The install then runs and
  gets the source itself. To look at in the code review of this phase.

## 2026-12-25: decisions made while building the boxes and the batch install

- A plugin of a batch that is not here yet downloads inside its own typed
  install, without Cancel until plan 7. It never gets `--partial`, because
  nobody could read its omissions: with Partial checked, the result can still
  say `Needs Partial: name.` The alternative is to download and read each one
  first. Worth a look.
- The result of a batch has a group `Failed: …`, and each group names at most
  three plugins. The prototype has no such group and names all. Undo: small.
- When an installed plugin leaves the list, the marker goes to the next plugin
  that stayed. The alternative is to keep the row number. Undo: small.
- One checked plugin uses the sentences and the scopes of a single install. The
  prototype says `Needs Partial: name.` and always offers both scopes.
- A check on a plugin whose catalog cannot be read stays, but does not count in
  `i install N`. The alternative is to count it.
- On a marketplace page, the checked plugins are chosen by the name of the
  marketplace, not by its scope too. The prototype does the same.
- The behavior tests do not write down a box that is unchecked. The alternative
  is to add it to 384 lines of the feature files.
- A batch result has no `See Messages.` until Retry exists (plan 7).
- The side-by-side run for one checked plugin (U2) uses a large terminal only,
  until `Selected plugins` ships in plan 5.

## 2026-12-26: decisions made while building `Selected plugins`

- A batch of several plugins from one User marketplace into Project installed
  only the first (a bug of the batch install, now fixed). The check before each
  install now accepts a marketplace that the same batch just added to Project,
  if its source is the one the user saw. The alternative is to renew the lists
  after each install. Worth a look.
- A check also ends when the plugin came in as a dependency or through another
  Pi. The user can then no longer make that dependency an explicit install with
  the same check. The alternative is to end only the checks of the plugins that
  the batch installed. Worth a look.
- `Selected plugins` cannot uncheck a plugin, as in the prototype. The
  alternative is Space in this list. Undo: one key and its hint.
- When the chosen scope is not permitted any more, the form uses the other one,
  and the choice comes back when it is permitted again. The alternative is to
  keep the other one. Undo: small.
- A plugin that a fetch finds partial stays checked, and its form asks for
  Partial. The alternative is to uncheck it. Undo: one status.
- A read that finds a plugin unavailable ends its check in both scopes. The
  alternative needs a scope in the key of each check.
- After such a fetch the marker stays on `Fetch`. The prototype goes to `Info`.
- The result names the scope only when the list behind the form shows the other
  scope. The alternative is to name it always, which changes many texts.
- Three rules each give the result of the scenario Q6, so it fails only without
  all three. Unit tests prove two of them alone.

## 2026-12-26: decisions made while building the results of a batch

- A batch into Local installed only one plugin of each marketplace (a bug of
  the batch install, now fixed). The first install declares the marketplace in
  Local, and the check before the next one took that for a change. The check
  now accepts it after any install of the same batch, if the source is the one
  the user saw.
- The headline of a batch does not say `See Messages.` when details stand
  there, as in the prototype. The alternative is to add it. Worth a look.
- All omissions of a batch stand in Messages, not in the headline. The
  alternative is to add them there, which makes it long. Worth a look.
- The form cannot say which parts a dependency loses, because an offer names
  only the parts of its own plugin. The result names them after the install.
- When a dependency stops an install, the headline says only `dependency
  failed`. The cause stands in Messages. The alternative changes the typed
  command.
- After a failure of one checked plugin the list shows. The prototype keeps the
  form. A batch that installed nothing does keep its form.
- A plugin that another Pi installed in the meantime counts as already
  installed. The alternative is to count it as failed.
- A checked dependency that came in without some parts is named as needing
  Partial, but loses its check, because it is installed. Undo: `selection.ts`.
- A skipped plugin shows the text of its command in Messages.
- For the code review: with a dependency record and without Partial, a row
  `skipped` is also read as needing Partial (`dependencyResult`, browse.ts).
  That row can only come when another Pi changed the record in between.

## 2026-12-26: decisions made while building progress, Cancel and Retry of a batch

- Cancel and closing the browser wait for the plugin that is running, also for
  its download. The alternative is to stop a download at once, which needs the
  download outside the typed install. Worth a look.
- No Cancel shows while the last plugin installs, because nothing is left to
  stop. The alternative is to show it without effect, or to build an undo.
- Retry of a batch starts at once, without a form. The alternative is to open
  the form with the plugins that are left. Undo: `installRest`. Worth a look.
- When one plugin is left, Retry runs it as a single install, which opens the
  form if the offer changed. The alternative is a batch of one.
- The result has the mark for a problem when a plugin was not started, also
  beside installed ones. The alternative is the mark for success.
- On Retry, a changed version or status drops the consent to Partial. The
  plugin then counts as needing Partial.
- For the code review: a batch compares only status, version and source of an
  offer. A single install compares all that Info shows. So a batch keeps the
  consent when the content changes but the version does not.
- When a marketplace has another source, a batch fails that plugin with a line
  in Messages. A single install opens its form instead.
- Retry is offered for a dependency that was refused as already installed,
  because another version may accept it. Undo: the exception in `canInstall`.
- After a refused key, the count of the progress row stays hidden until the
  next key. A fetch does the same.
- The commit `c48e4b057` alone fails three tests in `browse.test.ts`. The next
  commit corrects them, but its message does not say so.

## 2026-12-26: decisions made while finishing the batch installs

- The README describes the install of several plugins in one paragraph. The
  alternative is a section of its own.
- The changelog extends the browser entry. The alternative is an own entry.
- The README says that Ctrl+X lets the current plugin finish and starts no
  other. The plan said that it stops before the next one, which can be read as
  stopping the running plugin.
- README and changelog do not say that a dependency can lose parts, nor that a
  download can drop the consent to Partial. The alternative is a sentence each.
- The local reports contain paths of this checkout, which lies in the real home
  folder. This follows the choice accepted for the fetch phase.

## 2026-12-26: decisions made while fixing the review of the batch installs

- The form of several plugins offers only the scopes that fit every plugin. When
  one of them is already installed in User, User is gone for the whole batch. The
  alternative is to offer User and to skip that plugin with a word, which needs a
  new kind of result. This differs from the prototype. Undo: `batchScopes`. Worth
  a look.
- When no scope fits every plugin, both stay, and the result names what failed.
  The alternative is a mark in `Selected plugins`.
- After Cancel, the browser reads the lists for at most two seconds to find
  plugins that came in as dependencies. On a very slow disk such a plugin can
  still be called not started. Undo: `STOPPED_MS`.
- A canceled batch that brought a checked plugin in as a dependency keeps the mark
  for a problem and Retry, which can make the plugin explicit.
- With Partial, a batch reads Info of each affected plugin before its first
  command, and Retry reads it again. This settles the earlier entry about a batch
  that compares only status, version and source: a change of what Partial leaves
  out now takes the consent back.
- What Partial leaves out is noted just after the press of Install, not from a
  page that the user opened. A change between the two is not noticed.
- The browser compares sources by a hash of the whole source, so a change in its
  hidden part counts. The hash is never shown.
- One case has no browser scenario: another Pi makes a dependency explicit between
  the check and the command. Only unit tests cover it.

## 2026-12-26: decisions made in the second fix round of the batch installs

- Retry drops Partial for the whole batch when what one plugin leaves out changed
  or cannot be compared. The user then consents again for unchanged plugins too.
  The alternative, only for that plugin, lets another one bring it in. Worth a
  look.
- For the last plugin, any change of Info asks again, also a new description. The
  alternative is a list of fields that count, which could miss a later field.
- For several plugins, a change that touches no omission installs without a
  question. The alternative is a form for each changed plugin. Worth a look.
- A batch reads Info of every plugin before its first command, also without
  Partial. The cost is one local read for each plugin.
- When several dependencies are left and none can run, Retry opens the form of the
  first one only. The alternative is a new page for all of them.
- While Retry of several plugins reads, the page says "Working…". Esc stops it, but
  there is no Cancel row.
- The commit `c7ff4add9` alone fails eight tests in `browse.test.ts`. The next
  commit `767838d39` corrects them.
- Replaced: a changed version or status alone no longer drops the consent of a
  batch. What Info says of the plugin decides.

## 2026-12-26: decisions made in the third fix round of the batch installs

- Retry of an enabled dependency only marks it as installed by the user. It shows
  no offer, asks nothing and keeps the installed version. It passes Partial
  exactly when the installed copy is partial. Worth a look.
- The result says "It stays at version ..." for every partial copy, also when its
  source did not change, because the list hides that. The alternative is one more
  read of Info. A plugin without a version gets no such note.
- Replaced: for several plugins, a change that touches no omission no longer keeps
  the consent. Any change of one offer takes Partial from every member that is
  not an enabled dependency.
- While a plugin still needs Partial, Retry gives Partial to no other plugin. In
  the first attempt, a plugin that Info shows without dependencies keeps it. The
  alternative is the strict rule in both. Worth a look.
- A plugin that lost Partial still runs and can fail because of its dependency.
  The alternative is not to start it, but then the message has no reason.
- "The offer changed" can still stand over an unchanged plugin that is remote
  again. Accepted: it asks once too often and installs nothing unasked.
- A change between the last refresh of the lists and the press of Install is not
  noticed. Accepted.
- Six tests of the rule for dependencies stand in `fa5134bc3`, whose message names
  only Cancel, because two commits ran at the same time.
- Not changed, same in the typed command: making a disabled dependency explicit
  copies the current files but keeps the old version in the record.

## 2026-12-26: decisions made after the fourth review of the batch installs

- Info names the dependencies of a plugin that needs Partial too, also in the
  typed `info` command. Before, only fully supported plugins named them. The
  alternative is to treat them as unknown in the browser alone, but then Retry
  cannot see a new dependency. Worth a look.
- An enabled dependency still becomes explicit without a question, but a change of
  its offer takes Partial from the other plugins of the batch.
- Accepted: a marketplace folder that never answers can still block the browser
  after Cancel. It needs a dead disk or network folder.

## Phase 4, fourth fix round (2026-12-26, `cb3685244..f00237abb`)

- **Info of an installed plugin that is incomplete still names no dependencies.** Only plugins that are not installed got the line. Alternative: add it there too.
- **The install form names no dependencies, for any plugin.** They stand in Info only. Alternative: show Info's line in the form.
- **Retry of several plugins reads Info for enabled dependencies too**, always. Alternative: only when another plugin has Partial.
- **A dependency that is gone after an attempt to make it explicit always asks again.** Alternative: compare its offer with the first one and install without a question if it is the same.
- **If that dependency's marketplace also has another source by then, Retry runs nothing** and says `The marketplace changed. Check the offer again.` Alternative: open the form.
- **"It stays partially installed at version ..." also appears when the source has nothing newer.** Alternative: read Info once more after the install.
- **A stopped batch waits at most two seconds for its reads, then loses the Partial consent of all its plugins.** Alternative: keep each offer as soon as it is read.
- **Typed `info` has a new dependencies line for plugins that need Partial, with no CHANGELOG line of its own.** Look at this again when the PR text is written.
- **History:** commit `7eaf75eb9` holds three fixes (changed dependency, form start value, result text) but its message names only the last. Not rewritten, as history must stay.

## Phase 4, fifth review (2026-12-26)

- **`info <plugin> --fetch` still misses a plugin's own dependencies on the first run** when the git plugin was not downloaded before. I described it in the output catalog and did not change the code, because it is older than this milestone. Alternative: read the list again after the fetch (about ten lines in `orchestrators/plugin/info.ts`). A candidate for the backlog.
- **The fix for the Partial box has a unit test only**, no Cucumber scenario: it needs another Pi to remove a plugin between two attempts.

## Phase 4, closing (2026-12-26)

- **Three judgment rules were never put to the user**: unknown compatibility is never called compatible, the browser has no install path of its own, and the limits of Retry. The verifier matched them to accepted points by mistake. The phase stays open until the user answers.
- **Two details of accepted points were named only after the acceptance**: N6 and the plugin folder that cannot be read. `04-SECURITY.md` says so.
- The research of Phase 5 starts before Phase 4 is closed. It changes no code.

## Phase 5, decisions before planning (2026-12-26)

- **Reinstall always opens a form, with Keep data off** and the cursor on it. The prototype reinstalls at once. Alternatives: start with Keep data on, or no form.
- **Uninstall refuses when more would go than the question named**, and asks again. Alternative: remove what is unused at that moment, as the typed command does.
- **Update, Reinstall and Prune cannot be canceled.** Alternative: a stop between two plugins, which the typed command has no place for.
- **Bulk Update and Reinstall are one typed command**, not one for each plugin as in the batch install.
- **Disable asks nothing first.** Info shows the installed plugins that need the plugin. Alternative: a question when something needs it.

## Phase 5, decisions after research (2026-12-26)

- **The typed `update` gets two optional inputs**: what the form showed, checked before the swap, and a progress report. Alternatives: check only in the browser, with a gap while the marketplace syncs; one general sentence for plugins that were not reached.
- **`Reinstall plugins` opens on Keep data**, not on `All` as TUI-S118 says for bulk forms. Alternative: a question with Cancel.
- **A plugin held back by a dependent is an error** in the browser for a targeted update. The typed command gives a warning.
- **A bulk update that finds only plugins needing Partial is a success** that names them.
- **`Required by` stands only in the browser's Info**, not in the typed `info`.
- **A bulk update still stops at a marketplace that cannot be reached**, as the typed command does. Retry runs the rest, one command for each plugin.
- **Partial in a bulk update covers losses that no form listed.** The result names them.

## Phase 5, decisions of the plans (2026-12-26)

- **The removal question no longer says "disabled on the next load".** That is false in Pi: the plugin still loads, and the next `apply` installs the missing one again. Alternative: keep the prototype's sentence.
- **Consent for an update compares hooks by event and matcher, MCP servers by name, the rest by kind of loss.** It misses a second handler under the same event, or one more part of a kind that was already shown. Alternative: count every part.
- **A version that leaves out the same or less than shown is installed without a question.** Alternative: ask for each different offer.
- **If Pi cannot tell who needs a plugin, the removal question has only Cancel.** Alternative: allow it with a warning.
- **Retry of a Reinstall repeats without asking**, with the same Keep data choice. Alternative: open the form again. Worth a look, because without Keep data it deletes data.
- **After closing the browser, a Retry of several updates runs to its end, as a bulk update does.** A batch install still starts no other plugin after closing. Alternative: the same rule as the batch install.
- **The removal question also names disabled plugins that need the removed one.** They do not block it.
- **A prune is not compared with its dry run.** Alternative: refuse when they differ.
- **A plugin that its marketplace no longer offers is an error for one plugin, but only named in a bulk update.**
- **The comparison route Q1 stays short** until Phase 6 ships the marketplace page.
