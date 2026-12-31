# Phase 2: Search and Navigation - Research

**Researched:** 2026-12-23
**Domain:** Terminal UI (Pi overlay component): search, text editing, pointer input, list windowing
**Confidence:** HIGH for the prototype, production code and Pi's contract, which were read and run. MEDIUM for the effort of the test-evidence work.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Tabs and view state
- Show only tabs that have working content, as the staging rule in 01-CASES.md says. In this phase those are Browse, Installed and Marketplaces. Messages and Settings join the strip in Phase 3, Pending in Phase 7. The compact position counts visible tabs only.
- Left, Right, Tab, Shift+Tab and a click on a tab or on the compact arrows switch root tabs, also from an empty search field (TUI-S24, TUI-S47). Each tab keeps its own search text and scope (TUI-S14). A tab switch starts on the first row, as the prototype does.
- Back, refresh, resize, a scope change and a filter change keep the cursor on the same item. When that item is gone, the row that took its place gets the cursor (TUI-S46, TUI-S53, TUI-S100, TUI-S105).
- Escape works in this order: clear the text of the active field, leave the empty field, clear a committed search, go back one page, close at the root (TUI-S23).
- View state lives as long as the open browser. A new `/claude:plugin` starts fresh, and nothing new is written to disk.

#### Search
- Plugin searches use the typed command's code: `tokenizeArgs`, `rankMatch` and `compareSearchHits`, over the name, display name, description and marketplace name. A quoted phrase is one term. There is no result limit.
- With a search the best match comes first. Without one, names stay alphabetical (D-PBT-07).
- Search fields: Browse, Installed, Marketplaces, the catalog of one marketplace, and the marketplace list in Filters. A marketplace matches when every term is in its name or its source.
- Any character typed on a list starts a new search. `/` starts an empty one, and Up from the first row returns to the current one (TUI-S34).
- An empty result names what is empty, quotes the search and names the key that helps (TUI-S27, the prototype's `emptyText`).

#### Scope and Filters
- The Scope control lists All, Project, User and starts on All. Ctrl+S steps through it, and a click picks an option (TUI-S14, TUI-S32, TUI-S118).
- Filters holds five status checkboxes and the searchable marketplace checklist. Available, Partial and Remote start on, Installed and Unavailable start off (TUI-S25). A marketplace name recorded in both scopes is one checkbox that names both scopes (TUI-S101).
- The Filters control shows how many filters differ from the first view. The row of Select all or Clear that would change nothing stays in place, dim, and the cursor skips it (TUI-S40).
- In this phase, the selections that a cleared filter must restore are the marketplace choices and the focused row. The install checkboxes follow in Phase 4.

#### Text editing
- One search editor serves every search field, with the keys of TUI-S86, TUI-S92 to TUI-S98 and TUI-S111. Movement and deletion act on whole characters, combined ones included.
- The ten latest cuts belong to the open browser and paste into any of its fields. The system clipboard is not used.
- A paste never submits. Trailing line endings are removed, and a paste with another control character inside is ignored.

#### Pointer and scrolling
- The pointer works through Pi's own mouse events, which Pi sends in fullscreen mode, its default. In regular mode the terminal owns the mouse, so every pointer action also has a key.
- A press arms its target and the release on the same target runs it. A drag, a wheel step, a key or a resize cancels a pending click (TUI-S81, TUI-S83). Secondary buttons, key releases and a too-small terminal never act (TUI-S86, TUI-S88).
- Long lists and long text get the prototype's scrollbar: arrow cells, a draggable thumb and track clicks (TUI-S18). The wheel moves one row for each event.

#### Rows and Info
- Info shows what `/claude:plugin info` knows offline, in the prototype's order: identity, version, status, description, components with their support, reasons, unset options, requirements and dependencies. An unknown is written as unknown.
- The source shown is the marketplace's source, on its row and its page, as in the prototype. Plugin pages name their marketplace.

#### Decided autonomously
- [Tabs] Q: "Do Pending, Messages and Settings appear now, as the roadmap line says?" → Selected: "No. They join the strip in the phase that fills them." — Adding a tab later is one entry in the tab list and its scenarios.
- [Search] Q: "Does marketplace search take quoted phrases, which the prototype does not?" → Selected: "Yes. One tokenizer serves every field." — One call site, and the result differs only for a query that holds a quote.
- [Keys] Q: "What does ? do on a list before Help exists?" → Selected: "Nothing. The key stays reserved." — One branch that Phase 8 replaces.
- [Editing] Q: "Does the editor include the Source field's own rules now?" → Selected: "No. Phase 6 adds them with the field." — The editor is a separate module with its own tests.
- [Structure] Q: "Where does the new code go?" → Selected: "New modules beside plugin-browser.ts for the text editor, for the filtered and ranked list, and for pointer targets." — Internal file layout.
- [Scale] Q: "How is bounded formatting proved?" → Selected: "A unit test counts the records that a cursor move reads for display, at two catalog sizes. A script records timings, and no test asserts a time." — Test method only.

### Claude's Discretion

Implementation details that the decisions above and the prototype leave open. List any that a maintainer may want to revisit in the plan's SUMMARY under "Decisions to revisit".

### Deferred Ideas (OUT OF SCOPE)

- Pending, Messages and Settings tabs: Phases 3 and 7.
- The Source field and its Delete, Home and End rules: Phase 6.
- Install checkboxes, the hidden-selection count and `i`: Phase 4.
- Help on `?`: Phase 8.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description (short; full text in REQUIREMENTS.md:81-97) | Research support |
| --- | --- | --- |
| PBN-03 | Reach the visible tabs by keyboard and pointer. Nested pages keep their controls. Escape clears, returns or closes. | Inventory N and P, Escape order, pointer targets |
| PBN-04 | Search, filters, selection and focus survive Back, refresh and resize. An empty list has no hidden action. | Inventory N9 to N14, "Focus by identity" pattern |
| PBN-05 | All, Project, User in that order, starting on All, remembered per tab. | Inventory F1 to F5 |
| PBN-06 | Paging, bounds, visible ranges, mouse controls. A canceled click cannot act. | Inventory P, Pi mouse contract |
| PBN-07 | Caret, paste, cut and restore with Unicode. Paste cannot submit. | Inventory T, `text-editor.ts` |
| PBN-08 | Everything fits from 60×20. Smaller terminals block actions and recover. | Inventory L |
| PBC-02 | Existing tokenizer, match fields and ranking. No cap. | Inventory S, shared code reuse |
| PBC-03 | Status filters plus the marketplace checklist. Duplicate names share one filter. | Inventory F6 to F16 |
| PBC-04 | Rows and Info show every offline fact, with unknowns explicit. | Inventory D, data section |
| PBC-07 | A cursor move formats only visible rows and bounded nearby rows. | Scale section, counting test |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

Source: `AGENTS.md`, `.planning/codebase/CONVENTIONS.md`, `.agents/skills/*`.

- Trace the callers of a function before changing it.
- A change that a user can see in `/claude:plugin` ships with a cucumber scenario under `features/` that fails without the change.
- Every source file has exactly one paired test and 100% direct line, function and branch coverage.
- ESLint cognitive complexity is at most 15. Fallow cognitive is at most 15 and cyclomatic at most 20. The two tools score differently, and both must pass.
- `edge/` may import `orchestrators/`, `domain/`, `shared/` and `platform/` only (`.fallowrc.json:92-95`). No import cycles.
- `fallow dupes` fails on every clone group. Unused exports fail.
- No `console.*`, no direct `process.stdout`, no direct `ctx.ui.notify`. No network in list, search and info (NFR-5).
- Comments and test titles cite durable IDs only (`TUI-S34`, `D-PBT-07`, `PBC-07`), never a phase, plan or wave number. No comment on trivial code.
- Commits follow Conventional Commits with the scope `browser`, a title of 5 to 72 characters and body lines of at most 80. They name no phase, plan or milestone. No `--no-verify`, `--amend`, stash, rebase or `git add -A`.
- Tests run under a hermetic home. Set `TMPDIR=/var/tmp/pbt` for heavy commands.
- Production never imports the prototype.
- Every plan `SUMMARY.md` has a `## Threat Flags` section.
- D-PBT-04: scenarios come first and run on the pinned prototype before production changes. One functional area finishes before the next one starts.
- Write no negative-control tests for repository gates.

## Summary

The pinned prototype already defines nearly every behavior of this phase, and production already has the page stack, safe text and most of the frame. The new work is a text editor, a list model, pointer handling, a Filters page and two missing Info lines. No new package is needed. The matching and ranking code exists in `domain/search-match.ts` and `edge/args.ts`, and the display name is available from an existing hook in `list-flow.ts` with no extra read.

Two facts shape the plan. First, the comparison tools are red today. STATE.md says `current_phase: 2`, and every allowance with `due: 2` has expired although the controls do not exist yet. A single comparison case fails, and `tui-scenarios.mjs` refuses to start. The first plan must restage those tools, or no later plan can use them. Second, production finds a row by its index in an unfiltered list, and it rebuilds and formats every row on every key. Search, filters and refresh all break the first assumption, and PBC-07 forbids the second. Both are fixed by one list model that holds stable row ids and is rebuilt only when its inputs change.

A cursor move costs 0.89 ms at 100 entries, 3.3 ms at 1,000 and 49 ms at 10,000, and it reads every description. Sorting takes more than half of that. After the change a move must read the same number of records at any catalog size.

**Primary recommendation:** Restage the comparison tools and add the list model first, then deliver search with its editor, Scope and Filters, the pointer, and Info data in that order, each with its scenarios run on the pin first.

## Architectural Responsibility Map

| Capability | Primary tier | Secondary tier | Rationale |
| --- | --- | --- | --- |
| Key and pointer decoding | Pi host (`pi-tui`) | `edge/browser` | Pi turns SGR reports into `TuiMouseEvent`. The browser never parses SGR. |
| Text editing, cut ring | `edge/browser/text-editor.ts` | none | Pure state and keys. No Pi object needed. |
| Filter, match, rank, group | `edge/browser/browser-list.ts` | `domain/search-match.ts`, `edge/args.ts` | The model decides which records show. The domain owns the match rule. |
| Window, paging, scrollbar geometry | `edge/browser/viewport.ts` | none | One geometry for lists and long text. |
| Click, drag and wheel | `edge/browser/pointer.ts` | `plugin-browser.ts` | The pointer finds the target. The page runs it. |
| Page stack, dispatch, mutations | `edge/browser/plugin-browser.ts` | none | Existing owner. |
| Catalog and display names | `edge/handlers/plugin/browse.ts` | `orchestrators/plugin/list-flow.ts` | The handler builds entries. The list row source reads the catalogs. |
| Info facts | `orchestrators/plugin/info.ts` | `edge/browser/info-rows.ts` | Already complete. Only the drawing is missing. |

## Standard Stack

No new package. Everything comes from the repository, Node or Pi.

### Core

| Library | Version | Purpose | Why |
| --- | --- | --- | --- |
| `@earendil-works/pi-tui` | 1.9.1 at runtime, 1.10.0 in unit tests | `parseKey`, `matchesKey`, `isKeyRelease`, `decodePrintableKey`, `visibleWidth`, `sliceByColumn`, `truncateToWidth`, `wrapTextWithAnsi`, `TuiMouseEvent` | [VERIFIED: node_modules/@earendil-works/pi-coding-agent/node_modules/@earendil-works/pi-tui/package.json:3] `"version": "1.9.1"`; [VERIFIED: node_modules/@earendil-works/pi-tui/package.json:3] `"version": "1.10.0"` |
| `Intl.Segmenter` | Node built-in | Grapheme edges for caret and deletion | The prototype uses it (`terminal.mjs:54`) |
| `rankMatch`, `compareSearchHits` | `domain/search-match.ts` | Match and order | Same code as the typed command (PBC-02) |
| `tokenizeArgs` | `edge/args.ts:75-106` | Quoted phrases | Same code as the typed command |
| `compareNames`, `compareByNameThenScope` | `shared/compare-name-scope.ts` | Order without a search | D-PBT-07 |

Pi's loader gives the extension its own nested `pi-tui` (`dist/core/extensions/loader.js:56,68,76`), so users get 1.9.1. Unit tests resolve the root copy, 1.10.0. The mouse and key modules were compared and are identical.

### Alternatives considered

| Instead of | Could use | Tradeoff |
| --- | --- | --- |
| Own editor | Pi's `Input` component | `Input` has its own key bindings and no Alt+Y cycle across fields. Pi does not export its kill ring or word navigation. The prototype's rules (TUI-S92 to S98) differ. |
| Own window | Pi's `SelectList` | It has no variable row height, headings, checkboxes or scrollbar. |

**Installation:** none.

## Package Legitimacy Audit

No package is installed in this phase, so no legitimacy check was run.

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Inventory of behaviors in scope

This table seeds `02-CASES.md`. Columns: `t:` is a line of `.planning/spikes/029-plugin-browser-terminal/terminal.mjs` at the pin. "Production" is a line of `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts`, or "missing". Tests: **U** unit, **P** scenario on the pinned prototype, **C** the same scenario in real Pi, **X** cell comparison. "Verify" marks a behavior that exists and needs proof in its new surroundings.

### S. Search

| ID | Behavior | Req | Decision | Prototype | Production | Test |
| --- | --- | --- | --- | --- | --- | --- |
| S1 | Browse has `⌕ Search plugins…` under the controls | PBC-02 | S34 | controls t:804, render t:3434 | missing | P C X |
| S2 | Installed has `⌕ Search installed plugins…` | PBC-02 | S34 | t:804 | missing | P C X |
| S3 | Marketplaces has `⌕ Search marketplaces…` | PBC-02 | S101 | t:804, t:516 | missing | P C X |
| S4 | A marketplace's catalog has `⌕ Search plugins…` | PBC-02 | S34 | t:804 | missing | P C X |
| S5 | Filters has `⌕ Search marketplaces…` | PBC-03 | S10 | t:804 | missing | P C X |
| S6 | A field shows only when its tab, catalog or marketplace list holds a record | PBN-04 | S113 | searchField t:406, tabHasData t:414 | missing | U P C |
| S7 | A typed character on a list clears the old search and starts a new one | PBC-02 | S34 | handleInput t:4083 (last branch) | missing | U P C |
| S8 | A paste on a list does the same with the pasted text | PBN-07 | S34, S111 | same | missing | U P C |
| S9 | `/` starts an empty search. Inside a field it is text | PBC-02 | S34 | same | missing | U P C |
| S10 | Up from the first actionable row enters the field with its text kept and the caret at the end | PBC-02 | S34 | move t:3978, edit t:592 | missing | U P C |
| S11 | Every edit filters at once, and offset and cursor go to 0 | PBC-02 | S34 | field branch of t:4083 | missing | U P C |
| S12 | Terms from `tokenizeArgs`. A quoted phrase is one term | PBC-02 | none | ranked t:1051 | missing | U P C |
| S13 | Fields: name, display name, description, marketplace name | PBC-02 | none | t:1051 | missing | U C |
| S14 | With terms, order by `compareSearchHits`. Without, alphabetical | PBC-02 | D-PBT-07 | t:1051 | order only, 247 | U P C |
| S15 | No result cap. Every hit is reachable | PBC-02 | S12 | t:1051 | missing | U C |
| S16 | A marketplace matches when every term is in its name or source | PBC-03 | S101 | marketMatches t:516 | missing | U P C |
| S17 | Enter or Down leaves the field for the first result. In Filters, for the first matching marketplace | PBC-02 | S42, S101 | field branch, `seekAction` in render | missing | U P C |
| S18 | Up in a field does nothing | PBN-07 | S32 | field branch | missing | U P C |
| S19 | A committed search stays visible, without a marker or caret | PBN-04 | S42 | render | missing | P C X |
| S20 | `No plugins match “q”. Esc clears the search.` and the variants for Installed, Marketplaces and the catalog | PBN-04 | S27 | emptyText t:3300 | missing | U P C X |
| S21 | A scope other than All adds ` in Project scope` or ` in User scope` to the sentence | PBN-04 | S27 | t:3300 | missing | U P C |
| S22 | A search that matches only one tab leaves the other tabs' lists alone | PBN-04 | S14 | `queries` per tab | missing | P C |
| S23 | The catalog's search is empty each time Browse plugins opens it | PBN-04 | none | items t:1430 | missing | U P C |
| S24 | Removing the last record of a tab clears its search | PBN-04 | S113 | render t:3436 | missing | U C |

### F. Scope and Filters

| ID | Behavior | Req | Decision | Prototype | Production | Test |
| --- | --- | --- | --- | --- | --- | --- |
| F1 | `Scope ^S: (x) All  ( ) Project  ( ) User` on the three root tabs | PBN-05 | S14, S118 | choice t:727, controls t:804 | missing | P C X |
| F2 | Ctrl+S selects the next option and wraps, from the list and from a field | PBN-05 | S32 | hot key in t:4083 | missing | U P C |
| F3 | A click on an option selects it. A click on the label selects nothing | PBN-05 | S83 | `optionAt`, `pick` | missing | U P C |
| F4 | Each tab remembers its scope | PBN-05 | S14 | `scopes` | missing | U P C |
| F5 | No Scope control on a tab with no records, on nested pages or on Filters | PBN-05 | S40 | t:804 | missing | U P C |
| F6 | `Filters ^F` on Browse when any plugin is known | PBC-03 | S9, S32 | t:804 | missing | P C X |
| F7 | `Filters (N) ^F` counts the statuses that differ, plus 1 when a marketplace is off | PBC-03 | none | activeFilters t:857 | missing | U P C X |
| F8 | Ctrl+F on Browse opens Filters from the list and from the field. A click does too | PBC-03 | S32, S93 | t:4083 | missing | U P C |
| F9 | Heading Status, then Installed, Available, Unavailable, Partial, Remote. Available, Partial and Remote start on | PBC-03 | S25 | items t:1488, t:51 | missing | U P C X |
| F10 | Status rule: any installed record is Installed. Else remote, unavailable, partial or available | PBC-03 | S25 | rootItems t:1119 | `offer` 251, `currentRows` 283 | U C |
| F11 | Space, Enter or a click on the box toggles. The first click on another row only focuses it | PBC-03 | S83 | row hit in render | missing | U P C |
| F12 | Heading Marketplaces, `Select all marketplaces`, `Clear marketplace selection`, then one checkbox per name | PBC-03 | S10, S101 | marketFilterItems t:1196 | missing | U P C X |
| F13 | One name in both scopes is `[x] tools [project, user]` | PBC-03 | S101 | t:1196 | missing | U P C X |
| F14 | A bulk row that changes nothing is dim, stays in place, and the cursor skips it | PBC-03 | S40 | t:1196 | missing | U P C X |
| F15 | Bulk rows act on all marketplaces, also while a search narrows the checklist. With no match both bulk rows disappear | PBC-03 | S10 | t:1196 | missing | U P C |
| F16 | No match shows `No marketplaces match “q”. Esc clears the search.` under the heading. The statuses stay, and Enter goes to them | PBC-03 | S101 | t:1196 | missing | U P C X |
| F17 | The checklist search survives leaving and reopening Filters | PBN-04 | S14 | `marketQuery` | missing | U P C |
| F18 | Back from Filters returns to the same plugin, else to the row that took its place | PBN-04 | S46 | back t:634 | `back` 406 keeps an index | U P C |
| F19 | `No plugins match the filters. Ctrl+F changes them.`, also with a search when the filters alone hide everything | PBN-04 | S27 | t:3300, unsearched t:3291 | missing | U P C |
| F20 | `No plugins to install. Ctrl+F shows installed and unavailable plugins.` | PBN-04 | S27 | t:3300 | 1243 says `See Installed.` | U P C X |
| F21 | `No marketplaces in User scope. Ctrl+S shows the other scope.` | PBN-04 | S27 | t:3300 | missing | U P C |
| F22 | A marketplace that appears later in the session starts checked | PBC-03 | S104 | later phase in t: | missing | U |

### T. Text editor

All rows apply to every search field. Prototype: field branch of `handleInput` t:4083, `fieldKey` t:56, `wordEdge` t:68, `printable` t:600, `insert` t:608, `withCaret` t:617. Production: missing. Tests: U for every key form, P and C for one path per row.

| ID | Behavior | Req | Decision |
| --- | --- | --- | --- |
| T1 | Left, Ctrl+B move one grapheme back. Right, Ctrl+F one forward, unless a visible control owns the key | PBN-07 | S86, S93 |
| T2 | Home, Alt+Home, Ctrl+A go to the start. End, Alt+End, Ctrl+E to the end | PBN-07 | S93, S96 |
| T3 | `CSI 1~`, `4~`, `7~`, `8~`, `H` and `F` forms work with Shift, Alt or both. Ctrl alone does nothing. Ctrl with Shift or Alt moves the caret | PBN-07 | S96 to S98 |
| T4 | Ctrl or Alt with Left or Right, and Alt+B or Alt+F, move by word and stop at punctuation | PBN-07 | S93 |
| T5 | Backspace deletes the previous grapheme. Delete, Ctrl+Delete and Alt+Delete delete the next one | PBN-07 | S86, S98 |
| T6 | Ctrl+W cuts back over spaces and then non-spaces | PBN-07 | S92 |
| T7 | Alt+Backspace and Ctrl+Backspace cut a word back, Alt+D a word forward, both stopping at punctuation | PBN-07 | S93, S94 |
| T8 | Ctrl+U cuts to the start, Ctrl+K to the end | PBN-07 | S92 |
| T9 | Consecutive cuts join in reading order, in either direction. An empty cut adds nothing and ends the chain | PBN-07 | S92 |
| T10 | Ctrl+Y inserts the latest cut in any field, but does nothing on a list | PBN-07 | S92, S94 |
| T11 | Alt+Y directly after Ctrl+Y or Alt+Y replaces only that text with the next older cut and wraps | PBN-07 | S94 |
| T12 | The ring holds 10 cuts and lives with the open browser | PBN-07 | S94 |
| T13 | A click on the same field that leaves text and caret as they were does not end a cut chain or an Alt+Y cycle | PBN-07 | S96 |
| T14 | A paste inserts at the caret, loses trailing line endings and never submits | PBN-07 | S111 |
| T15 | A paste with any other control character is ignored whole | PBN-07 | S111 |
| T16 | Wide and combined characters stay whole. A lone combining mark joins the letter before the caret, and the caret moves to the end of the joined character | PBN-07 | S86 |
| T17 | A long text scrolls sideways, with `…` at the clipped left, and keeps the caret in view | PBN-07 | S86 |
| T18 | The caret is an inverse cell. An empty field shows it on the first letter of the hint | PBN-07 | S86 |
| T19 | Key releases change nothing | PBN-06 | S88 |
| T20 | `?`, Space, `i` and digits are text inside a field | PBN-07 | S34 |

### N. Tabs, Escape and focus

| ID | Behavior | Req | Decision | Prototype | Production | Test |
| --- | --- | --- | --- | --- | --- | --- |
| N1 | Left and Right switch root tabs and wrap | PBN-03 | S24 | switchTab t:704 | navigate 901 | Verify |
| N2 | Tab and Shift+Tab do the same on a list | PBN-03 | S24, S34 | `tabStep` in t:4083 | missing | U P C |
| N3 | All four work from an empty root field | PBN-03 | S47 | field branch | missing | U P C |
| N4 | With text, Left and Right move the caret, and Tab does nothing | PBN-03 | S47 | field branch | missing | U P C |
| N5 | On a nested page these keys never switch a tab | PBN-03 | S24 | t:4083 | 901 | Verify |
| N6 | A click on a tab or on a compact arrow switches | PBN-03 | S83 | hits in render | missing | U P C |
| N7 | A switch starts on the first row and leaves the field | PBN-04 | S14 | t:704 | 906 | Verify |
| N8 | Only Browse, Installed and Marketplaces show. The compact form reads `‹ Browse 1/3 ›` | PBN-03 | S05, S30 | t:88 | 131, 970 | Verify |
| N9 | Escape: clear the active text and stay in the field, leave the empty field, clear a committed search, back, close | PBN-03 | S23 | back t:634 | 406 | U P C |
| N10 | Leaving an empty field puts the cursor on the first row | PBN-04 | S42 | t:634 | missing | U P C |
| N11 | Clearing a committed search keeps the cursor on the same item | PBN-04 | S46 | t:634 | missing | U P C |
| N12 | A scope change keeps the cursor on the same item, else on the row that took its place (CONTEXT). The pin goes to the first row instead, see Open Questions | PBN-04 | S46, S53 | keepRow t:487 | missing | U P C |
| N13 | Refresh and Back keep the same item, else the row at the same index | PBN-04 | S46 | t:634 | restoreList 780, index into an unfiltered list | U P C |
| N14 | A resize keeps the item, the action and the field with its caret | PBN-04 | S100, S105 | render t:3434 | cursor index only | U P C X |
| N15 | One `❯` on screen: on the field while it has the keyboard, else on the row | PBN-08 | S42 | render | 1262 | U P C X |
| N16 | An empty list has no marker, and Enter and Space do nothing | PBN-04 | S42 | t:3434 | 917 | Verify |
| N17 | Ctrl+C closes from a field, a list and Filters | PBN-03 | S95 | t:4083 | 872 | Verify |
| N18 | `?` on a list does nothing and starts no search | PBN-03 | S34 | t:4083 | dropped today | U C |
| N19 | Up and Down stop at the ends | PBN-06 | S39 | move t:3978 | 941 | Verify |
| N20 | Closing and reopening the browser starts fresh | PBN-04 | none | none | per-open object | C |

### P. Pointer, paging and scrollbar

| ID | Behavior | Req | Decision | Prototype | Production | Test |
| --- | --- | --- | --- | --- | --- | --- |
| P1 | A press arms, and the release on the same target and part runs it | PBN-06 | S81, S83 | mouse t:3994 | missing | U P C |
| P2 | A release elsewhere, a drag, a wheel step, a key or a resize cancels | PBN-06 | S83 | t:3994, t:3434 | missing | U P C |
| P3 | A click on another row focuses it. A click on the focused row opens it | PBN-06 | S35 | row hit | missing | U P C |
| P4 | A row click ends editing and keeps the search | PBN-06 | S42 | row hit | missing | U P C |
| P5 | A checkbox and its row are different targets, as are two options of a choice | PBN-06 | S83 | `part` | missing | U P C |
| P6 | A click on a search field starts editing with the caret at the end | PBN-06 | S86 | `activate` | missing | U P C |
| P7 | A click on `‹ title` goes back. Menu rows, form choices and the Cancel and Uninstall buttons take clicks too | PBN-06 | S83 | render hits | missing | U P C |
| P8 | The scrollbar shows only when the items do not fit: `↑`, `↓`, thumb `┃`, track `│` at column width−4 | PBN-06 | S18 | render | documents only, 1168 | U P C X |
| P9 | Arrow cells act on the press and move one row | PBN-06 | S18, S81 | t:3994 | missing | U P C |
| P10 | A thumb drag maps rows to offsets and keeps the grab point. The cursor is clamped into view | PBN-06 | S18 | t:3994 | missing | U P C |
| P11 | A track press jumps, puts the cursor on the first visible row and starts a drag | PBN-06 | S18 | t:3994 | missing | U P C |
| P12 | The wheel moves one row per event, whatever the delta, and moves the cursor only to keep it in view | PBN-06 | S18 | scroll t:3969 | missing | U P C |
| P13 | Middle and right buttons, bare motion and Pi's `click` event do nothing | PBN-06 | S88 | handleMouse t:4070 | Pi drops them today | U C |
| P14 | Below the minimum size the pointer does nothing | PBN-06 | S86 | t:4070 | no handler | U C |
| P15 | PgUp and PgDn move cursor and offset by a page. At the end they reach the first or last row | PBN-06 | S16, S39 | t:4083 | cursor only, 941 | U P C X |
| P16 | Home and End reach the first and last item | PBN-06 | S18 | t:4083 | 941 | Verify |
| P17 | The range reads `15–28 of 40` and follows the filters | PBN-06 | S41 | render | 1307 | U P C X |
| P18 | Info and long results scroll by wheel, scrollbar and keys. Info inside the install form scrolls by wheel | PBN-06 | S18, S119 | t:3994 `infoWindow` | keys only | U P C |
| P19 | `PgUp/PgDn page` shows only when the list has more than one page | PBN-06 | S41 | footer t:3338 | 1348 | Verify |

### D. Rows and Info

| ID | Behavior | Req | Decision | Prototype | Production | Test |
| --- | --- | --- | --- | --- | --- | --- |
| D1 | A plugin row shows glyph, name, status word from 80 columns, marketplace, scope and description | PBC-04 | S26, S79 | pluginItem t:1072 | labelFor 300 | Verify |
| D2 | One cut per row, at the marketplace name first | PBC-04 | S79 | t:1072 | 300 | Verify |
| D3 | A marketplace row shows counts and source. The page shows Source, Available, Installed, Autoupdate | PBC-04 | S102, S110 | t:1021, t:3434 | 463, 1206 | Verify |
| D4 | Browse shows installed and unavailable rows when their filters are on | PBC-03 | S25 | t:1119 | missing | U P C |
| D5 | Info: identity and scope, version or `unknown`, status, description or `No description provided.` | PBC-04 | S110 | pluginInfo t:1320 | infoRows 206 | Verify |
| D6 | Info: each component kind with its support. An MCP server with `unsupportedFeature` reads as unsupported | PBC-04 | none | support.mjs | `Kind · supported` only, 217 | U P C |
| D7 | Info: each compatibility reason, on partial and unavailable plugins | PBC-04 | none | support.mjs | only in the blocked form, 218 | U P C |
| D8 | Info: unset options | PBC-04 | none | support.mjs | through `notes`, 224 | Verify |
| D9 | Info: companions the plugin needs, with the missing ones marked | PBC-04 | none | support.mjs | missing | U P C |
| D10 | Info: declared dependencies | PBC-04 | CONTEXT | none | missing | U C |
| D11 | Info of a remote plugin: `Compatibility unknown until the source is fetched.`, plus the dependencies the catalog lists | PBC-04 | none | support.mjs | line exists, 228. Dependencies missing | U P C |
| D12 | An unreadable catalog keeps its warning, and the other marketplaces stay usable | PBC-04 | none | none | feedback 1369 | Verify |

### L. Layout

| ID | Behavior | Req | Decision | Prototype | Production | Test |
| --- | --- | --- | --- | --- | --- | --- |
| L1 | Controls share a row, wrap between controls, and the search field sits on the row under them | PBN-08 | S32 | render t:3434 | missing | U P C X |
| L2 | The blank row after the controls shows from 24 rows | PBN-08 | S30 | render | list 1284 | U X |
| L3 | At 60×20 the Scope row, Filters, search, list and both hint rows fit | PBN-08 | S30 | render | missing | C X |
| L4 | Hints name what the keys do now, for each state in the table below | PBN-08 | S49, S87 | footer t:3338 | 1313, 1339 | U P C X |
| L5 | Without color, focus and caret stay visible | PBN-08 | D-PBT-06 | palette | partly | C X |
| L6 | Below 60×20 only the resize page shows. Recovery restores page, field, text, caret and row | PBN-08 | S86 | render, t:4083 | 863, 1407 | U P C X |
| L7 | The full strip starts at 80 columns, the logo returns at 88. Both are fixed numbers until all six tabs exist | PBN-08 | S30 | `widest` in render | 970 | Verify |

### Every decision in the manifest

| Owner | Decisions |
| --- | --- |
| This phase, main work | S09, S10, S14, S16, S18, S23, S24 (Tab), S25 (filters), S27, S32 (Ctrl+S, Ctrl+F), S34, S40 (bulk rows), S42, S43 (`^S`, `^F`), S46, S47, S53, S81, S83, S86, S87 (search hints), S88 (pointer), S92, S93, S94, S96, S97, S98, S100, S101, S105 (list rows), S111 (paste), S113, S118 (scope order in filters) |
| This phase must verify, first delivered before | S05 (visible tabs), S12, S17, S26, S28 (feedback row), S29, S30, S39, S41, S49, S79 (the cut), S102, S110 |
| Delivered before, no new work | S02, S07, S13, S20, S21, S22, S31, S36, S37, S38, S50, S51, S52, S55, S56, S58, S59, S61 (short form of D-PBT-05), S63, S65, S66, S68, S69, S71, S72, S73, S74, S75, S76, S77, S112, S119 (single plugin) |
| Phase 3 | S03, S11, S15, S44, S57, S61 (`See Messages.`), S91, S106, S107, S108 |
| Phase 4 | S35, S45, S78, S79 (hidden count), S80, S82, S84, S87 (install hint), S89 (Partial), S99 |
| Phase 5 | S06, S48, S60, S62, S64, S67, S70 |
| Phase 6 | S04, S19, S54, S85, S89 (Source), S90, S103, S104, and the Source rules of S93, S97, S98 |
| Phase 7 | S08, S109, S115, S116 |
| Phase 8 | S117, S118 (Reset and bulk) |
| Superseded or the host's | S01 (by S33), S33 (done), S95 (host), S114 (by S115) |

## Prototype rules that a reader would miss

Each rule was read in `terminal.mjs`. Those marked (run) were also rendered from the pin on 2026-12-23.

**Text editor**

1. The caret is a UTF-16 index that always sits on a grapheme edge. After every edit, if the caret would split a joined character, it moves to the end of that character.
2. `wordEdge` first skips everything that is not a letter or digit, then skips one run of letters and digits. A combining mark belongs to its letter. A path separator is punctuation.
3. Ctrl+W uses a different rule: `\S*\s*$`, so it takes a whole path.
4. A cut that removes nothing does not reach the ring, and it ends the chain. Any other key also ends it.
5. Alt+Y replaces the exact span of the last paste, by its start and length, not the text around it. Any other key first makes Alt+Y do nothing.
6. An edit in a field always sends list offset and cursor to 0. So does a caret movement.
7. A field strips `shift+` from a key name, so Shift+Left moves the caret and selects nothing.
8. Plain text passes `decodePrintableKey` first, so a Kitty-encoded letter works.

**Keys and focus**

9. Control keys are tested before the field. On Browse, Ctrl+F opens Filters from inside the field. On Installed, Marketplaces, a catalog and Filters it moves the caret, because no control there owns it.
10. A scope change that removes the focused row puts the cursor on the first row, not on a neighbor. (run: `c` was third, and after Ctrl+S the marker was on `a`)
11. A scope change from inside a field keeps the field and its caret. The list cursor goes to 0, because the field has the focus and no row id is kept.
12. Typing on a list replaces the search. Up from the first row is the only key that returns to the old text.
13. Escape on a committed search and Escape in a field differ. The first keeps the row. The second goes to the top and stays in the field.
14. After Down from the Filters field, the target is the first matching marketplace, not the first status. With an empty query it is the first status. (run)
15. In Filters, the status rows stay visible while the checklist is searched. (run)
16. When the cursor lands on a row that does nothing, it moves to the nearest row on screen that does.
17. PgDn moves the cursor by a page only when the offset moved. Otherwise it goes to the last actionable row. (run: 40 rows at 80×24 give `1–14`, `15–28`, `27–40`)
18. The list never counts a readOnly row as a stop, but it scrolls over text one row at a time.

**Pointer**

19. A release runs the target only when row, column start and part are the same as at the press. After a scope pick, focus and row id are kept as for Ctrl+S.
20. The scrollbar tests `x === width - 4`. It acts on the press, and it is the only thing that does.
21. Thumb size is `max(1, floor(track × capacity / items))`, where track is the list height minus 2. The start is `1 + round(offset / maxOffset × (track − size))`. A drag gives offset `round((y − top − 1 − grab) / max(1, travel) × maxOffset)`.
22. A wheel step ends a drag. A wheel step over the header still scrolls the list.
23. The first click on a Filters row outside its box only focuses it. The second toggles it.
24. A resize clears the armed press and the drag.

**Layout**

25. Each control reserves two columns for a marker, so the row starts at column 4 and the gap between controls is three columns.
26. A plugin row is one line plus at most one description line. When all rows have the same height above 1, the odd line left over is not used for the list.
27. The empty sentence wraps and is never cut.
28. A tab strip decides its form by the widest possible strip, not by the current one.

**Hint rows by state** (`footer` t:3338). Under 70 columns `↑ ↓ navigate` becomes `↑↓ move`, `Enter details` becomes `Enter open`, `← → tabs` becomes `←→ tabs`, `PgUp/PgDn page` becomes `PgUp/Dn`, and `Esc clear search` becomes `Esc clear`.

| State | First row | Second row (without `? help`) |
| --- | --- | --- |
| Root field, empty | `Type to search · ← → tabs · ↓ / Enter results` | `Esc results`, or `Esc back` with no rows |
| Field with text and results | `Type to search · ← → caret · ↓ / Enter results` | `Esc clear` |
| Field with text, no result | `Type to search · ← → caret` | `Esc clear` |
| Filters field, no match or no text | ends in `↓ / Enter filters` | `Esc clear` or `Esc results` |
| Any field after a cut | as above | adds `Ctrl+Y paste deleted text` before Esc |
| Browse or catalog row | `↑ ↓ navigate · Enter details · type to search` | `PgUp/PgDn page · ← → tabs · Esc close`, `Esc clear search` or `Esc back` |
| Installed row | `↑ ↓ navigate · Space disable · Enter details · type to search` | same |
| Marketplaces row | `↑ ↓ navigate · Enter details · type to search` | same |
| Filters row | `↑ ↓ navigate · Space toggle · type to search marketplaces`, or `Enter select` on a bulk row | `Esc back` |
| No row, filters to blame | `Ctrl+F filters` | `← → tabs · Esc close` |
| No row, otherwise | `type to search` | `← → tabs · Esc clear search` or `Esc close` |

If the first row is wider than width−3, the search hint goes first and the movement hint second (TUI-S87).

**Later behavior that must stay hidden:** plugin checkboxes and `Space select`, `i install N` and its key, Partial and Map model, Bootstrap `^B`, Add marketplace `^N`, Actions `^A`, Clear messages `^L`, Reload now `^R`, Messages and Pending and Settings tabs, the message count beside the compact strip, Fetch, Update, Reinstall, Prune, Keep data, `? help`, `See Messages.`, and the ten-second notice timer.

**One consequence:** the pin gives Ctrl+B to Bootstrap on Browse and Marketplaces, and Ctrl+A to Actions on Installed and Marketplaces. Pi has neither control yet, so there those keys move the caret. Comparison cases for Ctrl+A and Ctrl+B must run where no control owns them: a catalog, Filters, or Browse with the official marketplace present.

## Architecture Patterns

### System architecture diagram

```text
 state.json, config files, cached catalogs (offline)
        |
        v
 browse.ts readScope (per scope) -- select hook records display names
        |  MarketplaceEntry[] (a new array on each refresh)
        v
 browser-list.ts  <---- view state of the tab: query, scope, filters
        |  ordered entries with stable ids, height flags, empty sentence
        |  (kept until one of its inputs changes)
        v
 viewport.ts  <---- height, width, offset, cursor id
        |  indexes of the visible entries, range, scrollbar geometry
        v
 plugin-browser.ts formats only those entries ---> frame lines + hit targets
        ^                    ^                               |
        | actions            | edits                         v
 pointer.ts            text-editor.ts                  Pi draws the overlay
        ^                    ^                               |
        | TuiMouseEvent      | key bytes, paste              |
        +--------------------+---- Pi terminal host <--------+

 Enter on a plugin --> browse.ts perform("info") --> info.ts (offline)
                       --> info-rows.ts --> Info page
```

### Pi's component contract

Read from the installed `pi-tui` 1.9.1 and probed in a real Pi 1.9.1 terminal on 2026-12-23 (`/var/tmp/pbt/probe.mjs`).

[VERIFIED: node_modules/@earendil-works/pi-coding-agent/node_modules/@earendil-works/pi-tui/dist/tui.d.ts:10-44], quoted:

```typescript
export type TuiMouseEventType = "press" | "release" | "move" | "drag" | "click" | "wheel";
export type TuiMouseButton = "left" | "middle" | "right" | "none";
```

The event carries `x` and `y` "Coordinates local to the receiving component", zero-based, and `wheelDelta?` "Logical lines. Negative values scroll up." The result has `handled?`, `capture?` ("Route subsequent drag/release events to this component. Implies handled."), `focus?` and `render?`.

| Question | Answer |
| --- | --- |
| Where does the mouse arrive? | At `handleMouse(event)` on the object given to `ctx.ui.custom`. `browse.ts:527-540` returns `capturesViewportInput`, `render`, `handleInput`, `invalidate` and `dispose`, so it needs one more member |
| In which modes? | Fullscreen only, which is Pi's default. In regular mode no event arrives |
| Do SGR bytes reach `handleInput`? | No. Pi consumes them |
| What follows a press and release on one cell? | `press`, `release`, then a synthesized `click`. The browser must ignore `click` |
| What follows a press and a move? | `drag` events, then `release`, and no `click` |
| Press, resize, release? | `release` and `click` still arrive. The browser must disarm itself on resize |
| Wheel | One event per report. `wheelDelta` can grow with speed and is multiplied with Alt. Use only the sign |
| Right and middle buttons | Arrive with their name. Ignore them |
| Window focus lost during a drag | Pi drops its capture and tells nobody. The next press must reset the drag |
| Paste | One `handleInput` call with `\x1b[200~` and `\x1b[201~` around the text, and its line endings and tabs intact |
| Key releases | Not delivered, because `wantsKeyRelease` is unset. Keep the `isKeyRelease` guard |
| Combining input | A typed decomposed `é` arrives as two calls, `e` and then `U+0301`. The editor must accept a lone mark |
| Reserved by Pi | `ctrl+shift+f`. Ctrl+F, Ctrl+S, Ctrl+Y and Alt+Y arrive |
| Input method marker | `CURSOR_MARKER` and `Focusable` place a hardware cursor. The prototype does not use them. Do not add them in this phase |

`handleMouse` returns `{ handled: true, capture: armed || dragging, focus: true, render: true }`, and `{ handled: true }` for ignored events. The prototype's own host (`terminal.mjs:4364+`) turns on modes 1000, 1002 and 1006 and handles Ctrl+Z. The comparison runs the prototype inside real Pi, so both sides receive Pi's events there.

### Data: what the browser must load

Everything is offline and already returned by an existing call.

| Fact | Source | When | Unknown looks like |
| --- | --- | --- | --- |
| Name, version, description, status | `loadPluginListPayload` (`browse.ts:86-92`) | Open and refresh | Version `unknown`, empty description |
| Display name | The `select` hook of the same call (`list-flow.ts:195-213`) | Open and refresh | Absent. The match skips it |
| Marketplace source | `marketplaceSource(source)`, already redacted | Open and refresh | none |
| Components with support | `info` for the opened plugin: `components`, and `mcp[].unsupportedFeature` | On open, one plugin | `componentsResolved: false` for a remote plugin |
| Reasons | `info.reasons` | On open | Absent |
| Unset options | The last sentence in `info.notes` (`info.ts:1147-1158`) | On open | Absent |
| Companions | `info.requires` | On open | Absent when none is needed |
| Dependencies | `info.dependencies`, rendered as text | On open | A remote plugin lists only what its catalog entry declares |

[VERIFIED: extensions/pi-claude-marketplace/shared/notification-types.ts:1311-1330], quoted: `readonly requires?: readonly CompanionRequirement[];`, `readonly dependencies?: readonly string[];`, and `readonly componentsResolved: false;`. [VERIFIED: extensions/pi-claude-marketplace/shared/concerns/soft-dep.ts:78-85], quoted: `readonly companion: Companion;` and `readonly missing: boolean;`.

**Display name.** [VERIFIED: extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts:201-213] the hook receives `pluginScope`, `mpName` and `candidates` with `name`, `displayName?`, `description` and `installed`, and returns `Promise<ReadonlySet<string>>`. `browse.ts` passes a `select` that stores each display name under the marketplace and plugin name and returns every candidate name. That costs no extra read and no new API. The display name is used only to match. It is never drawn.

**Freshness.** The list goes through the status cache, which checks its files on every read, and `info` reads the files. This phase adds no cache on disk. A row's facts are as old as the last open or refresh, and opening the plugin reads them again.

**Same marketplace in both scopes.** Production loads one entry per scope record, so an offered plugin appears once as `[project]` and once as `[user]` under All. The pin does the same when its fixture holds both records (run). The fixture builder must create one plugin per marketplace record, or the pin shows only one row and an empty User scope.

### Recommended module split

All files go in `extensions/pi-claude-marketplace/edge/browser/`, each with a pair in `test/edge/browser/`.

| Module | Owns | Exports (proposed) |
| --- | --- | --- |
| `text-editor.ts` | Text, caret, cut ring, paste cleaning, drawing of the field | `SearchEditor` class: `text`, `caret`, `handle(data): boolean`, `open(text)`, `clear()`, `render(width, theme, hint)`. `CutRing` created once per open browser. `typedText(data): string \| undefined` for typing on a list |
| `browser-list.ts` | Which entries show, in which order. Filters state, marketplace groups, active filter count, empty sentence | `createBrowserList(markets)` with `plugins(view)`, `catalog(market, query)`, `marketplaces(view)`, `checklist(query)`. Types `ListView`, `ListEntry` with `id`. `activeFilters(view)`, `emptyText(view)` |
| `viewport.ts` | Offset, capacity, last offset, paging, thumb geometry, for lists and documents | `windowOf({ length, heightAt, room, cursor, offset, uniformHeight })`, `pageMove(...)`, `scrollbar(...)`, `offsetAt(...)` |
| `pointer.ts` | Armed target, drag, wheel sign, cancellation | `PointerTracker` with `handle(event, targets, scrollbar)`, `cancel()`, `capturing`. Type `HitTarget { x, y, width, part?, run }` |
| `info-rows.ts` | The text of Info: `infoRows`, `kinds`, `status`, plus the new reasons, companions and dependencies | `infoRows(detail, mode)`, `kinds(info)`, `status(plugin)` |
| `browser-text.ts` | Safe text: `clean`, `cut`, `safeProse`, `proseRows` | The same names. It prevents an import cycle between the class and the new modules |
| `plugin-browser.ts` | Page stack, key dispatch, forms, mutations, frame | `PluginBrowser`, entry types |

Move `clean`, `cut`, `safeProse`, `proseRows` (147-179), `infoRows`, `kinds`, `status` (189-245), `sortedPlugins`, `offer`, `currentRows` (247-294) and the window code of `list` (1279-1312) and `document` (1168-1196) out of the class file. Entry types stay where they are, and the new modules use `import type`, which creates no runtime cycle. Check that fallow agrees in the first commit.

An export with no production consumer fails fallow. So each module lands in the plan that uses it.

### Pattern 1: focus by identity

A position holds `id` as well as `cursor` and `offset`. Every rebuild of the list looks up the id first and falls back to the old index, clamped. `restoreList` (780-818) indexes an unfiltered list today: `at(currentRows(old, installed), root.cursor)`. With a search active that index names another plugin, or none, and then `at` throws. The id of a plugin is scope, marketplace and name. `JSON.stringify([scope, marketplace, name])` cannot collide, but `name@market:scope` can.

### Pattern 2: compute on demand, not on render

Pi can deliver several keys before it draws. Today the browser empties `items` after a change and drops keys until the next frame. That is right for Enter on a stale page, but wrong for typing `abc` followed by Enter in one burst. The list model must answer from the current query at once. Enter then acts on the list that the query describes, not on the last drawn one.

### Pattern 3: the view is one value

Each tab has `{ query, scope }`. Browse adds the statuses and the marketplaces that are off. Keep the marketplaces that are **off**, not those that are on. A marketplace that appears later is then on by default (F22), and removing and adding one needs no repair.

### Anti-patterns to avoid

- **Parsing SGR in production.** Pi already did it.
- **Reading a hit's plugin back from the drawn row.** Targets hold the entry.
- **Measuring row heights by formatting them.** Every row is one or two lines, and the model knows which.
- **A second tokenizer or matcher.** Marketplace search uses `tokenizeArgs` too.
- **Sorting in `render`.**

## Don't Hand-Roll

| Problem | Do not build | Use instead | Why |
| --- | --- | --- | --- |
| Quoted phrases | A split on spaces | `tokenizeArgs` | Unclosed quotes and empty quotes are already defined |
| Match and rank | An `includes` filter | `rankMatch`, `compareSearchHits` | Whole-word and marks rules match the typed command |
| Character edges | Index arithmetic | `Intl.Segmenter` | Joined emoji and combining marks |
| Cell widths | `string.length` | `visibleWidth`, `sliceByColumn`, `truncateToWidth` | Wide characters |
| Key names | Byte comparisons | `parseKey`, `matchesKey`, `decodePrintableKey` | Kitty, tmux and legacy forms. Only `CSI 1~` and `4~` need the prototype's rewrite |
| Name order | `localeCompare` | `compareByNameThenScope` | One shared collator, D-PBT-07 |
| Safe text | New escaping | `clean`, `safeProse` | PBC-06 is proved there |

**Key insight:** the risk here is a small difference from existing behavior, not missing capability. Every shared function removes one place where the browser and the typed command can disagree.

## Scale

Measured with `/var/tmp/pbt/scale.mjs`: a 100×32 viewport, one Down key and the render after it, median.

| Entries | One move | Descriptions read per move | Sort alone | `JSON.stringify` keys | Rank and sort for a query |
| --- | --- | --- | --- | --- | --- |
| 100 | 0.89 ms | 100 | 0.13 ms | 0.07 ms | 0.24 ms |
| 1,000 | 3.3 ms | 1,000 | 1.65 ms | 0.58 ms | 1.75 ms |
| 10,000 | 48.96 ms | 10,000 | 26.6 ms | 7.9 ms | 24.1 ms |

Sorting alone is more than half of a move at 10,000 entries. There, input takes 0.03 ms and the rest is `render`. Its cause is `this.items = this.actions(page)`, which filters, sorts and cleans all rows on every frame (1407-1448). One keystroke in a search costs about 24 ms at 10,000 entries, which is acceptable for a full pass.

**Cache rule.** Keep the last result per list. Its key is the identity of the `markets` array, the tab or the catalog's marketplace, the scope, the query, the set of shown statuses and the set of marketplaces that are off. A refresh creates a new array, so it invalidates by itself. Width, height, cursor and offset are not part of the key. One entry per tab is enough.

**What the model computes once per rebuild:** order, ids, whether each entry has a description, and whether all rows have the same height. The last value is needed for rule 26 above, and computing it in `render` would read every record again. The last offset is found from the end and stops when one page is full.

**The unit test.** Give each fixture entry a counting getter for `description`, and another for `version`, which only formatting reads. Render once, set the counters to 0, send Down, render, and read the counters. Do this at 100 and 2,000 entries with the same viewport. Assert that both counts are equal, above 0 and no larger than the visible rows plus two. Repeat for PgDn, End, a wheel step and a thumb drag. `/var/tmp/pbt/scale.mjs` shows the getter. The timing script goes to `scripts/` only if a plan needs to keep it. No test asserts a time.

Separately check the full set: the first and last entry of a filtered and a sorted list of 2,000 must equal the first and last of the same operation on the plain arrays.

## Test harness: what exists and what is missing

| Need | Prototype comparison (`tui-compare.mjs`) | Pinned scenarios (`tui-scenarios.mjs`) | Real Pi scenarios (`features/`) |
| --- | --- | --- | --- |
| Typing, control keys, paste, SGR mouse | Works today: a step's `text` is raw bytes | Needs keys and steps | `typeText` sends raw bytes. Needs keys and steps |
| PageUp, PageDown, Backspace, Delete, Ctrl and Alt keys by name | not needed | missing in its `keys` map | missing in `keys` of `features/lib/plugin-picker.ts` |
| A key that changes nothing | `unchanged: true` | `ignoredInput` | `sendIgnoredInput`, but no general step. `pressPickerKey` waits for a changed screen and times out |
| Click a row or control by its text | raw coordinates | missing | missing |
| Press, drag, release apart | raw | missing | missing |
| Resize during a scenario | works | `resizeTerminal` | steps exist |
| Hint rows | whole frame compared | missing | missing: `currentPickerScreen` leaves them out |
| Caret position, monochrome cue | cell attributes compared | missing | `the terminal has inverse styling disabled` exists. A caret step is missing |
| Scrollbar | cells compared | missing | missing |
| Display names, options, partial and remote plugins in a fixture | `seed` accepts any plugin field | same | `the marketplace … publishes this manifest:` takes any entry, so `displayName`, remote, partial and unavailable plugins work today (`browse.feature:140-175`). No existing step writes a plugin with an unset option |
| Many plugins | loop in the fixture | needs a step | a long manifest works, but the plugin folders need a step such as `the marketplace "tools" offers 40 numbered plugins` |

**Where the additions go**

- `features/lib/plugin-picker.ts`: the `keys` map, `clickText`, `pressAt`, `dragTo`, `releaseAt`, `wheel`, and readers for hint rows, control rows, scrollbar and inverse cells.
- `features/step_definitions/plugin/`: a new `picker-input.steps.ts` for typing, paste and pointer. `picker.steps.ts` already has 876 lines.
- `scripts/tui-scenarios.mjs`: the same steps against `handleInput` and `handleMouse`. Share the `keys` map between the two files instead of copying it a third time.
- `scripts/tui-browser-cases.mjs`: cases and branches. `scripts/tui-compare.mjs`: staging rules and the `lengths` table. `scripts/tui-case-proof.mjs`: new faults, such as a query that is ignored, a click that acts on the press, and a paste that submits.

**A step for typing** must send a string in one write and also one character at a time, because the two paths differ (Pattern 2).

**Timings on this machine**

| Command | Result |
| --- | --- |
| One comparison case, 80×24 | 31.5 s wall, most of it setup |
| One Cucumber scenario of 23 steps | 14.7 s, 29.2 s wall with setup |
| Comparator self-test | 41 s, 15 tests |
| `tui-browser-cases.mjs --test-audit` | passes, 6 tests |
| Full comparison (`--all`) | not measured in this session. The first delivery compared 17,038 transitions |

**Evidence ledger.** `scripts/tui-browser-evidence.json` has 127 rows. The audit computes a fingerprint from the scenario's title, example, fault, step number and step text, so any edit of a scenario's text makes its row stale. A new case needs an entry in `cases` and `branches`, a scenario, a passing run and a failing run with its fault. Then `node scripts/tui-case-audit.mjs --record-selected <dir> <ID,...>` records it. Cases whose ID starts with `A` are a fixed list of production-only cases. Every other production case must also be a comparison case, and every scenario in `features/plugin/tui/` needs exactly one.

**No CI job, npm check or architecture test runs these scripts.** `npm run check` stays green with a stale ledger. The phase gate must run them by name.

## What this phase breaks

| Item | Today | After |
| --- | --- | --- |
| `tui-compare.mjs` | **Red now.** `node scripts/tui-compare.mjs --case K2-80x24-dark-color` exits 1 with 0 matched. The pin shows `Pending` in the strip, and the `due: 2` allowance has expired | Restaged first |
| `tui-scenarios.mjs` | **Red now.** It asserts `/^current_phase: 0?1$/m` (line 1100) and exits in 0.8 s | The guard names the phase of the next expiry |
| Its default run | Expects exactly 88 scenarios (line 1111) | A new count, or a rule that needs no count |
| 88 of 255 `the plugin browser shows these rows:` tables | List root rows with no Scope or search row | See the decision below |
| Catalog tables that start with `‹ tools [scope]` | No search row | Same |
| `No plugins to install. See Installed.` | `plugin-browser.ts:1243-1260`, unit test 158-169, `browse.feature` | `No plugins to install. Ctrl+F shows installed and unavailable plugins.` |
| `tui-verify.mjs` | Exact Browse and Installed rows | Updated rows |
| `docs/interactive-tui-harness.md` | Wait examples and staging text | Updated |
| `README.md:443-458`, `README.es.md` | No search, filters or pointer. The `readme` skill keeps translations in sync | A short addition, plus one CHANGELOG bullet |
| Unit tests of `plugin-browser.ts` | Assert rows and hints | Many expected strings gain `type to search` |
| Hint `See Installed.` as a staged replacement in the comparator | Allowed until now | Removed |

**The 88 tables.** `currentPickerScreen` can leave out the control and search rows, so the old scenarios and their ledger rows stay valid. New scenarios then assert those rows with their own step. The comparison still checks every cell of every frame. This is the recommended route. Editing 88 tables would need 88 new passing and failing runs, about 40 minutes of machine time or more, and it would prove nothing new.

**Controls that span phases (01-CASES.md:138-162).** This phase removes the row "Scope ^S, Filters ^F, Search plugins…, Search installed plugins…, Search marketplaces…, type to search, Ctrl+F and Ctrl+S guidance" (owner 2). It changes the owner of the tab strip row from "2, then 3 and 7" to "3 and 7". It removes the sentence "When Filters is absent, direct users with no addable items to Installed". All other rows stay.

## Order of work

Six plans, in sequence. Plans 2 to 5 all edit `plugin-browser.ts`, `tui-compare.mjs`, `tui-browser-cases.mjs`, `tui-scenarios.mjs` and the picker steps, so they cannot run in parallel. Plan 5 could run beside plan 4 only if it stayed inside `info-rows.ts` and `browse.ts`, and the shared case files rule that out.

| Plan | Area | Contents | Inventory | Done when |
| --- | --- | --- | --- | --- |
| 1 | Tools and list model | Restage the comparator and the scenario runner. `02-CASES.md`. Keys and steps for typing, paste, pointer, paging and unchanged input. Then `browser-text.ts`, `browser-list.ts`, `viewport.ts`, focus by id, drawn scrollbar, paging of cursor and offset | N13, P8, P15 to P17, P19, PBC-07 | The old comparison cases pass again. The counting test passes at two sizes |
| 2 | Search | `text-editor.ts`, five fields, Tab keys, Escape order, hints, empty sentences for searches, display names through `select` | S, T, N2 to N4, N9 to N11, N14, N15, N18, L1 (search row), L4 | A quoted phrase gives the same order as `/claude:plugin search` |
| 3 | Scope and Filters | Scope control, Filters page, checklist, counts, empty sentences for filters | F, D4, N12, L1 to L3 | Zero match, clear and return restore choices and row |
| 4 | Pointer | `handleMouse`, `pointer.ts`, targets on every page, scrollbar and wheel | P, F3, F11, N6 | A canceled press never acts, checked with real effects on Uninstall |
| 5 | Rows and Info | `info-rows.ts`, support, reasons, companions, dependencies, unknowns | D | Info agrees with `/claude:plugin info` for five plugin kinds |
| 6 | Acceptance | Full comparison at all sizes and themes, both Cucumber profiles, ledger, 01-CASES cleanup, `tui-verify`, docs, README, CHANGELOG | L5 to L7, all "Verify" rows | Every gate below passes on one tree |

In plans 2 to 5 the order inside the plan is: write the scenarios, run them on the pin, see them fail in Pi, change production, run both, compare frames.

**Restaging between plans.** While `phase` alone decides, Scope, Filters and search all count as delivered at once, and the comparison stays red until plan 3. Replace `due: 2` for these three with a small constant in `tui-compare.mjs`, such as `const delivered = { search: false, scope: false, filters: false }`. The plan that ships a control removes its key and its rules. Plan 6 checks that the constant is gone. The tab rules (`Pending, Messages, Settings`, `/6 ›` to `/3 ›`) become `due: 3`.

**The pin cannot hide a control by itself.** Between plans 2 and 3 the search row in Pi sits one row higher than in the pin, because the Scope row is missing. The comparator already moves rows up for hidden controls (`omitRow`, 359), so this case is covered.

## Common Pitfalls

### Pitfall 1: text that `parseKey` does not know
**What goes wrong:** Wide characters, a combining mark and every paste are dropped.
**Why:** `handleInput` returns when `parseKey(data)` is `undefined` (878-880).
**How to avoid:** Ask the editor or `typedText` before that return.
**Warning sign:** ASCII scenarios pass and `東` does nothing.

### Pitfall 2: the synthesized click
**What goes wrong:** A click acts twice, or a canceled press acts after all.
**Why:** Pi sends `click` after an unmoved release, also after a resize.
**How to avoid:** Ignore `click`. Disarm when the size changes, in `handleMouse` as well as in `render`, because the release can arrive before the next frame.

### Pitfall 3: targets of an old frame
**What goes wrong:** A release runs a control that a refresh has replaced.
**How to avoid:** Rebuild the targets on each frame, clear them on every page change, and compare row, column and part at the release.

### Pitfall 4: a refresh with a search active
**What goes wrong:** `at(currentRows(old, installed), root.cursor)` names the wrong plugin or throws.
**How to avoid:** Restore by id. Test an install, a disable and an uninstall from a filtered list whose cursor is not on the first row.

### Pitfall 5: offset that always follows the cursor
**What goes wrong:** The wheel and the scrollbar jump back at the next frame.
**Why:** `list` recomputes the offset from the cursor on every render (1287-1296).
**How to avoid:** Move the offset for the cursor only when the cursor moved. After a wheel step clamp the cursor into view instead.

### Pitfall 6: Working… swallows typing
**What goes wrong:** Letters typed while a plugin opens are lost, or land in a search after it opens.
**Why:** Input is dropped while `reading` is set (882-885).
**How to avoid:** Keep the drop for list and page keys. Test Enter and then letters in one burst: nothing may start behind the opened page.

### Pitfall 7: complexity limits
**What goes wrong:** A direct port of the prototype's `handleInput` (250 lines) fails both gates.
**How to avoid:** Map key names to editor commands in a table. Handle keys in stages: global, control keys, field, list. Each stage is one function that answers handled or not.

### Pitfall 8: an empty quoted term
**What goes wrong:** `""` in a search gives one empty term, and it matches everything.
**Status:** This is what the typed tokenizer does. Keep it, and cover it with a unit case, so nobody adds a special rule in one place only.

### Pitfall 9: hostile text in new places
**What goes wrong:** A marketplace name in the checklist, a dependency string or a pasted search forges a row or a control sequence.
**How to avoid:** Pass every drawn string through `clean`, the query in the empty sentence included. A paste with control characters is refused, but bidirectional controls are not control characters under the prototype's test, and `clean` replaces them when drawn.

### Pitfall 10: tests that cannot fail
**What goes wrong:** A scenario for a canceled click passes because the click never hit the control.
**How to avoid:** Each cancel scenario first shows that the same press and release does act, or its fault run removes the cancel and must fail.

## Code Examples

Proposals in the style of the repository. None of them exists yet.

### Collect display names without a second read

```typescript
// Source: the hook of orchestrators/plugin/list-flow.ts:201-213.
const displayNames = new Map<string, string>();
const blocks = await loadPluginListPayload({
  ctx,
  cwd,
  scope,
  mcpImplementation: run.softDeps.mcpImplementation,
  completionCache,
  select: ({ mpName, candidates }) => {
    for (const { name, displayName } of candidates) {
      if (displayName !== undefined) {
        displayNames.set(JSON.stringify([mpName, name]), displayName);
      }
    }

    return Promise.resolve(new Set(candidates.map(({ name }) => name)));
  },
});
```

### Match and order

```typescript
// Source: the prototype's ranked(), terminal.mjs:1051, and orchestrators/plugin/search.ts:97-111.
function matching(rows: readonly PluginEntry[], query: string): readonly PluginEntry[] {
  const terms = tokenizeArgs(query).map(({ value }) => value);
  if (terms.length === 0) {
    return [...rows].sort(sortedPlugins);
  }

  return rows
    .flatMap((plugin) => {
      const rank = rankMatch(terms, plugin);
      return rank === undefined ? [] : [{ ...plugin, rank, plugin }];
    })
    .sort(compareSearchHits)
    .map(({ plugin }) => plugin);
}
```

`rankMatch` needs `displayName: string | undefined` on the entry ([VERIFIED: extensions/pi-claude-marketplace/domain/search-match.ts:60-73]: `readonly displayName: string | undefined;`, `readonly marketplace: string;`). Make it a required member of `PluginEntry`, so a missing value fails to compile.

### Text from a key or a paste

```typescript
// Source: printable(), terminal.mjs:600-607.
export function typedText(data: string): string | undefined {
  const paste = data.startsWith("\x1b[200~") && data.endsWith("\x1b[201~");
  const text = paste ? data.slice(6, -6).replace(/[\r\n]+$/u, "") : data;
  return decodePrintableKey(data) ?? (/\p{Cc}/u.test(text) ? undefined : text);
}
```

The prototype tests `[\x00-\x1f\x7f]`. `\p{Cc}` also refuses the C1 controls, which some terminals run as escape codes. An empty paste gives an empty string, and the caller must not start a search with it.

### Pass the pointer to the browser

```typescript
// browse.ts, in the object that ctx.ui.custom receives.
handleMouse: (event: TuiMouseEvent) => browser.handleMouse(event),
```

## State of the Art

| Old approach | Current approach | Changed in | Impact |
| --- | --- | --- | --- |
| Components parse SGR mouse bytes | Pi normalizes to `TuiMouseEvent` for `handleMouse` | Present in 1.9.1, the declared floor. The first version was not looked up | The prototype still carries its own parser for its standalone host. Do not port it |

**Outdated in this repository:** the `See Installed.` sentence, and the 01-CASES rule that Filters is absent.

## Assumptions Log

| # | Claim | Section | Risk if wrong |
| --- | --- | --- | --- |
| A1 | Editing all 88 tables needs about 40 minutes of machine time or more. It is an estimate from one scenario at 14.7 s, two runs each and two at a time | What this phase breaks | Low. It only supports the choice to leave them |
| A2 | Type-only imports from `plugin-browser.ts` into the new modules raise no fallow cycle | Module split | Low. If they do, the entry types move to `browser-types.ts` |
| A3 | A new step can write a `userConfig` block with a required option into a plugin's `plugin.json` in the same way as the existing file steps | Harness | Low. It is fixture work in plan 5 |
| A4 | Six plans fit one executor context each. Plan 2 is the largest | Order of work | Medium. Plan 2 can split at the editor |
| A5 | `handleMouse` exists at every Pi version from the declared floor on | Pi contract | Low. Checked at 1.9.1 and 1.10.0 only. An older host without it ignores the member |

## Open Questions (RESOLVED)

1. **Where does the cursor go when a scope change removes the focused row?** — RESOLVED: to the row that took its place (02-CONTEXT.md, "Decided after research", [Focus]).
   - What we know: CONTEXT and TUI-S46 say the row that took its place. The pin goes to the first row, in the run above and in `keepRow` (t:487).
   - What is unclear: which of the two the comparison should accept.
   - Recommendation: follow CONTEXT, which is locked, and record one reviewed difference for that case. If the maintainer prefers the pin, it is a one-line change.

2. **What does Browse show under All when a plugin is installed in both scopes and the Installed filter is on?** — RESOLVED: each installed record once, and an offered plugin once for each scope record (02-CONTEXT.md, "Decided after research", [Rows]).
   - What we know: the pin shows the User record, once per marketplace record, so it can appear twice as the same row (run). That is an effect of its fixture model.
   - Recommendation: show each installed record once, with its own scope and status, as the Installed tab does. Record the difference.

3. **How does Info word companions and dependencies?** — RESOLVED: the prototype's sentence for a missing companion, `Requires X` for a loaded one, then `Dependencies: a, b` (02-CONTEXT.md, "Decided after research", [Info]).
   - What we know: the prototype has `{requires X} Runtime requirement; installation can proceed.` and no dependencies line. The typed Info prints `requires:` and `dependencies:` lines.
   - Recommendation: show the prototype's sentence only for a missing companion, a plain `Requires X` for a loaded one, and `Dependencies: a, b` after them.

4. **Do reasons keep the token form?** — RESOLVED: yes, and `options not set` is left out when a note names the options (02-CONTEXT.md, "Decided after research", [Info]).
   - What we know: `info.reasons` holds short tokens. The prototype shows full sentences. For a partial plugin the tokens are [VERIFIED: extensions/pi-claude-marketplace/shared/probe-classifiers.ts:77-83] `"unsupported hooks"`, `"lsp"`, `"unsupported source"`, `"unsupported component"`, `"unsupported mcp"` and `"options not set"`. An unavailable plugin can add `"malformed mcp"`, `"source missing"`, `"unreadable manifest"` and `"invalid manifest"` (lines 90-95).
   - So a plugin with a required option that has no value is a partial plugin, and its reason and its note say the same thing twice.
   - Recommendation: print each token as `⊘ token`, as the blocked form does today, and leave out `options not set` when the note that names the options is present. Do not invent sentences for the tokens.

## Decisions to revisit

| Choice | Alternative | Cost to change later |
| --- | --- | --- |
| Shared row steps leave out the control and search rows, and new steps assert them | Edit 88 tables and record their evidence again | High. It grows with each new scenario |
| Collect display names in the existing `select` hook | Add `displayName` to the rows of `list` | Low. One call site |
| An offered plugin has one row per scope under All | One row for both scopes | Medium. Focus, install targets and cases use the scope of a row |
| A per-control `delivered` switch in the comparator | Accept a red comparison until plan 3 | None. It is removed in plan 6 |
| Remember the marketplaces that are off | Remember those that are on, as the pin does | Low. Internal to the list model |
| A dependencies line in Info, which the pin does not have | Leave it out | Low. One line and its cases |
| Refuse C1 controls in a paste as well | The prototype's exact test | Low. One expression |
| `viewport.ts`, `info-rows.ts` and `browser-text.ts` beside the three modules that CONTEXT names | Keep that code in the class | Low. Internal layout |
| After a scope change, a neighbor row and not the first row | Follow the pin | Low. One branch and its cases |

## Environment Availability

| Dependency | Required by | Available | Version | Fallback |
| --- | --- | --- | --- | --- |
| Node | everything | yes | v26.15.1 (CI uses 24) | none needed |
| Python 3 | PTY driver | yes | 3.15.3 | none |
| git | pinned reference, fixtures | yes | 2.56.1 | none |
| Pi | scenarios, comparison | yes | 1.9.1 | none |
| Optional peers in `node_modules/.cache/optional-peers` | both Cucumber profiles | yes | declared floors | `scripts/install-test-peers.mjs` |
| `/var/tmp/pbt` | temporary files | yes | none | another folder outside `/tmp` |

**Missing dependencies with no fallback:** none
**Missing dependencies with fallback:** none

Unit tests use `pi-tui` 1.10.0 and Pi runs 1.9.1. A type or behavior that only 1.10.0 has passes the unit tests and fails for users. The Cucumber run is the check for that.

## Validation Architecture

### Test framework

| Property | Value |
| --- | --- |
| Framework | `node:test` (Node 26 locally, 24 in CI), cucumber-js, pinned comparison with `@xterm/headless` |
| Config file | `cucumber.json`, `package.json` scripts, `scripts/tui-*.mjs` |
| Quick run command | `npm run test:coverage:direct -- test/edge/browser/<module>.test.ts` |
| Full suite command | `npm run check` |

Before any heavy command: `export TMPDIR=/var/tmp/pbt`.

| Purpose | Command |
| --- | --- |
| One unit test | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-name-pattern '<title>' test/edge/browser/<module>.test.ts` |
| Scenarios on the pin | `node scripts/tui-scenarios.mjs '^<title>'` |
| Scenarios in Pi | `npm run test:cucumber:profile -- --profile adapter features/plugin/tui --name '<title>'` |
| One comparison case | `node scripts/tui-compare.mjs --case <ID>` |
| All comparison cases | `node scripts/tui-compare.mjs --all` |
| Comparator self-test | `node scripts/tui-compare.mjs --self-test` |
| Case inventory and ledger | `node scripts/tui-browser-cases.mjs --test-audit` and `--audit-cases` |
| Feature file rules | `npm run check:features` |

### Phase requirements to test map

New scenarios go in new files under `features/plugin/tui/`, so no old file grows past what one reader can follow.

| Req | Behavior | Test type | Automated command | File exists? |
| --- | --- | --- | --- | --- |
| PBN-03 | Tabs by key and pointer, Escape order | scenario, comparison | cucumber `features/plugin/tui/search.feature`, `pointer.feature` | No |
| PBN-04 | Focus and view state after Back, refresh, resize | unit, scenario | `test/edge/browser/plugin-browser.test.ts`, `view-state.feature` | Unit yes, feature no |
| PBN-05 | Scope order, default and memory | unit, scenario | `browser-list.test.ts`, `filters.feature` | No |
| PBN-06 | Paging, range, scrollbar, canceled clicks | unit, scenario, comparison | `viewport.test.ts`, `pointer.test.ts`, `pointer.feature` | No |
| PBN-07 | Editor keys, Unicode, paste | unit, scenario | `text-editor.test.ts`, `text-editing.feature` | No |
| PBN-08 | Fit, hints, monochrome, recovery | comparison, scenario | `tui-compare.mjs --all`, `terminal.feature` | Yes, extend |
| PBC-02 | Phrases, fields, ranking, no cap | unit, scenario against the typed command | `browser-list.test.ts`, `search.feature` | No |
| PBC-03 | Statuses with checklist, one name for two scopes, clearing | unit, scenario | `browser-list.test.ts`, `filters.feature` | No |
| PBC-04 | Rows and Info for available, partial, unavailable, remote and installed | unit, scenario | `info-rows.test.ts`, `plugin-info.feature` | No |
| PBC-07 | Equal record reads at two sizes, first and last results | unit | `test/edge/browser/plugin-browser.test.ts` | Yes, extend |

The strongest check for PBC-02 is a scenario that runs `/claude:plugin search "code review"` and the same query in the browser, and compares the order of the names.

### Sampling rate

- **Per task commit:** the direct coverage of the changed pairs, and the scenarios of the area on the pin and in Pi. The commit hook runs `npm run check:commit`.
- **Per plan:** the comparison cases of the area at 60×20, 80×24 and 100×32, then `npm run check` on the merged tree.
- **Phase gate:** `npm run check`, both Cucumber profiles over `features/plugin/tui`, `tui-compare.mjs --all`, `--self-test`, `--test-audit`, `--audit-cases` and `npm run test:tui`, all on one tree. The TUI scripts must be named here because no other gate runs them.

### Gaps to fill first

- [ ] `scripts/tui-compare.mjs`: restage the expired rules
- [ ] `scripts/tui-scenarios.mjs`: the phase guard, the count of 88 and the hidden rows
- [ ] `features/lib/plugin-picker.ts`: keys, pointer helpers, readers for hints, controls, scrollbar and caret
- [ ] `features/step_definitions/plugin/picker-input.steps.ts`: typing, paste, pointer, unchanged input
- [ ] `features/lib/path-marketplace.ts`: many numbered plugins, and a plugin with an unset option
- [ ] `scripts/tui-case-proof.mjs`: faults for search, filters, pointer and Info
- [ ] `02-CASES.md`

No framework install is needed.

## Security Domain

`security_enforcement` is not set in `.planning/config.json`, so it counts as enabled.

### Applicable ASVS categories

| Category | Applies | Control |
| --- | --- | --- |
| V2 Authentication | no | none |
| V3 Session management | no | none |
| V4 Access control | no | No new write. Pointer actions run the same confirmed handlers |
| V5 Input validation | yes | Control characters refused in typed and pasted text. Catalog text through `clean` and `safeProse` |
| V6 Cryptography | no | none |

### Known threat patterns

| Pattern | STRIDE | Mitigation |
| --- | --- | --- |
| Catalog text, display name or dependency string with terminal codes | Tampering | `clean` before drawing. The display name is never drawn |
| Catalog text that imitates a checkbox, a marker or a result row | Spoofing | `safeProse`. The checklist draws its box before the cleaned name |
| A paste with a line ending that confirms an action | Elevation of privilege | Paste goes only to the editor. It never reaches the key dispatch |
| A click meant for one row that lands on another after a refresh | Tampering | Targets of the current frame only, and the same target at press and release |
| A search with nested quantifiers or a very long text | Denial of service | `rankMatch` builds no pattern from a term. Cost grows with catalog and query length |
| Credentials in a marketplace source that a search could reveal | Information disclosure | Match the redacted source that the row shows, not the stored one |

The last row matters: a match on the stored source would let a search confirm a hidden password one character at a time. `MarketplaceEntry.source` is already the redacted text, so use that field.

## Sources

### Primary (HIGH confidence)

- `.planning/spikes/029-plugin-browser-terminal/terminal.mjs` and `support.mjs`, identical to the pin `a0b0e3cbf`. Read, and rendered through `scripts/tui-reference.mjs`
- `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts`, `edge/handlers/plugin/browse.ts`, `edge/args.ts`, `domain/search-match.ts`, `shared/compare-name-scope.ts`, `orchestrators/plugin/{list-flow,search,info}.ts`, `shared/notification-types.ts`
- Installed Pi 1.9.1: `pi-tui/dist/tui.d.ts`, `tui-alt-screen.js`, `docs/tui.md`, `docs/settings.md`, plus the live probe
- `scripts/tui-*.mjs`, `features/lib/plugin-picker.ts`, `features/lib/pi-tui.ts`, `features/step_definitions/plugin/picker.steps.ts`
- `.planning/sketches/MANIFEST.md`, `01-CASES.md`, `02-CONTEXT.md`, `REQUIREMENTS.md`, `ROADMAP.md`, `PROJECT.md`

### Secondary and tertiary

None. No web source was needed.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH. No new package, versions read from the installed files
- Architecture: HIGH for the current code and the split of duties, MEDIUM for the proposed function names
- Pitfalls: HIGH for 1 to 6, which follow from code or a probe. MEDIUM for the rest

**Research date:** 2026-12-23
**Valid until:** 2027-01-22, or until the Pi floor or `plugin-browser.ts` changes
