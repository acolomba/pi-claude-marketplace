# Phase 2: Search and Navigation - Context

**Gathered:** 2026-12-23
**Status:** Ready for planning

<domain>
## Phase Boundary

Search, filter and move through the whole offline catalog in the open browser, by keyboard and pointer, at every supported terminal size. This phase adds the search fields, the Scope control, Filters, the pointer, the scrollbar and paging, per-tab view state, and complete offline rows and Info. It also bounds the work of moving the cursor in a large list.

It changes no installation, configuration or marketplace. Fetch, Messages and Reload are Phase 3. Install checkboxes, Partial and Map model are Phase 4. Installed maintenance is Phase 5, marketplace changes and the Source field are Phase 6, Pending and Autoapply are Phase 7, and Settings actions beyond Reload, with Help, are Phase 8.

D-PBT-01 to D-PBT-07 in PROJECT.md and TUI-S01 to TUI-S119 in sketches/MANIFEST.md govern the interaction. A later decision wins over an earlier one.

</domain>

<decisions>
## Implementation Decisions

### Tabs and view state
- Show only tabs that have working content, as the staging rule in 01-CASES.md says. In this phase those are Browse, Installed and Marketplaces. Messages and Settings join the strip in Phase 3, Pending in Phase 7. The compact position counts visible tabs only.
- Left, Right, Tab, Shift+Tab and a click on a tab or on the compact arrows switch root tabs, also from an empty search field (TUI-S24, TUI-S47). Each tab keeps its own search text and scope (TUI-S14). A tab switch starts on the first row, as the prototype does.
- Back, refresh, resize, a scope change and a filter change keep the cursor on the same item. When that item is gone, the row that took its place gets the cursor (TUI-S46, TUI-S53, TUI-S100, TUI-S105).
- Escape works in this order: clear the text of the active field, leave the empty field, clear a committed search, go back one page, close at the root (TUI-S23).
- View state lives as long as the open browser. A new `/claude:plugin` starts fresh, and nothing new is written to disk.

### Search
- Plugin searches use the typed command's code: `tokenizeArgs`, `rankMatch` and `compareSearchHits`, over the name, display name, description and marketplace name. A quoted phrase is one term. There is no result limit.
- With a search the best match comes first. Without one, names stay alphabetical (D-PBT-07).
- Search fields: Browse, Installed, Marketplaces, the catalog of one marketplace, and the marketplace list in Filters. A marketplace matches when every term is in its name or its source.
- Any character typed on a list starts a new search. `/` starts an empty one, and Up from the first row returns to the current one (TUI-S34).
- An empty result names what is empty, quotes the search and names the key that helps (TUI-S27, the prototype's `emptyText`).

### Scope and Filters
- The Scope control lists All, Project, User and starts on All. Ctrl+S steps through it, and a click picks an option (TUI-S14, TUI-S32, TUI-S118).
- Filters holds five status checkboxes and the searchable marketplace checklist. Available, Partial and Remote start on, Installed and Unavailable start off (TUI-S25). A marketplace name recorded in both scopes is one checkbox that names both scopes (TUI-S101).
- The Filters control shows how many filters differ from the first view. The row of Select all or Clear that would change nothing stays in place, dim, and the cursor skips it (TUI-S40).
- In this phase, the selections that a cleared filter must restore are the marketplace choices and the focused row. The install checkboxes follow in Phase 4.

### Text editing
- One search editor serves every search field, with the keys of TUI-S86, TUI-S92 to TUI-S98 and TUI-S111. Movement and deletion act on whole characters, combined ones included.
- The ten latest cuts belong to the open browser and paste into any of its fields. The system clipboard is not used.
- A paste never submits. Trailing line endings are removed, and a paste with another control character inside is ignored.

### Pointer and scrolling
- The pointer works through Pi's own mouse events, which Pi sends in fullscreen mode, its default. In regular mode the terminal owns the mouse, so every pointer action also has a key.
- A press arms its target and the release on the same target runs it. A drag, a wheel step, a key or a resize cancels a pending click (TUI-S81, TUI-S83). Secondary buttons, key releases and a too-small terminal never act (TUI-S86, TUI-S88).
- Long lists and long text get the prototype's scrollbar: arrow cells, a draggable thumb and track clicks (TUI-S18). The wheel moves one row for each event.

### Rows and Info
- Info shows what `/claude:plugin info` knows offline, in the prototype's order: identity, version, status, description, components with their support, reasons, unset options, requirements and dependencies. An unknown is written as unknown.
- The source shown is the marketplace's source, on its row and its page, as in the prototype. Plugin pages name their marketplace.

### Decided autonomously
- [Tabs] Q: "Do Pending, Messages and Settings appear now, as the roadmap line says?" → Selected: "No. They join the strip in the phase that fills them." — Adding a tab later is one entry in the tab list and its scenarios.
- [Search] Q: "Does marketplace search take quoted phrases, which the prototype does not?" → Selected: "Yes. One tokenizer serves every field." — One call site, and the result differs only for a query that holds a quote.
- [Keys] Q: "What does ? do on a list before Help exists?" → Selected: "Nothing. The key stays reserved." — One branch that Phase 8 replaces.
- [Editing] Q: "Does the editor include the Source field's own rules now?" → Selected: "No. Phase 6 adds them with the field." — The editor is a separate module with its own tests.
- [Structure] Q: "Where does the new code go?" → Selected: "New modules beside plugin-browser.ts for the text editor, for the filtered and ranked list, and for pointer targets." — Internal file layout.
- [Scale] Q: "How is bounded formatting proved?" → Selected: "A unit test counts the records that a cursor move reads for display, at two catalog sizes. A script records timings, and no test asserts a time." — Test method only.

### Decided after research
- [Focus] Q: "Where does the cursor go when a scope change removes the focused row, which the prototype sends to the first row?" → Selected: "To the row that took its place, as decided above. The comparison records one reviewed difference." — One branch and its cases.
- [Rows] Q: "What does Browse show when a plugin is installed in both scopes?" → Selected: "Each installed record once, with its own scope and status, as on Installed. An offered plugin has one row for each scope record." — The prototype can repeat the User record. The comparison records the difference.
- [Info] Q: "How does Info word companions, dependencies and reasons?" → Selected: "The prototype's sentence for a missing companion, `Requires X` for a loaded one, then `Dependencies: a, b`. A reason prints as its token, and `options not set` is left out when a note names the options." — Wording only.
- [Evidence] Q: "Do the 88 existing row tables gain the new control rows?" → Selected: "No. The shared row step leaves those rows out, and new steps assert them. The comparison still checks every cell." — Costly to change later, so the scratchpad lists it.

### Claude's Discretion
Implementation details that the decisions above and the prototype leave open. List any that a maintainer may want to revisit in the plan's SUMMARY under "Decisions to revisit".

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `edge/args.ts` has `tokenizeArgs`. `domain/search-match.ts` has `rankMatch` and `compareSearchHits`. The typed search reads its candidates, display names included, through the `select` hook of `orchestrators/plugin/list-flow.ts`.
- `edge/browser/plugin-browser.ts` (1449 lines) already has the page stack, the compact strip, safe text, the document scrollbar drawing, paging keys and the too-small page. `edge/handlers/plugin/browse.ts` builds its entries and runs the handlers.
- `.planning/spikes/029-plugin-browser-terminal/terminal.mjs` holds the reference logic: `controls`, `marketFilterItems`, `emptyText`, `footer`, `render`, `mouse`, `handleMouse` and `handleInput`. Production must not import it.
- The PTY driver writes raw bytes, so a scenario can send SGR mouse reports. `scripts/tui-scenarios.mjs` already sends one.

### Established Patterns
- Callbacks hold scoped records, never text read back from the screen. Catalog text passes through `clean` and `safeProse` before display.
- Each source file has one paired test with 100% direct coverage. Functions stay under both complexity limits.
- Hidden controls follow the inventory in 01-CASES.md: hide the label, key, hint, focus stop and pointer target together.

### Integration Points
- `rootItems` rebuilds, sorts and cleans every row on every render. PBC-07 needs the filtered and ranked list to be kept until its inputs change, with only the visible rows formatted.
- `PluginEntry` has no display name, and `MarketplaceEntry` keeps the source as display text.
- The browser object that `browse.ts` gives to `ctx.ui.custom` has no `handleMouse` yet. A Pi component receives `TuiMouseEvent` through it.
- `switchTab`, `back` and `reconcile` own the focus rules that search and filters must respect.

</code_context>

<specifics>
## Specific Ideas

Compare 60×20, 80×24, 100×32, and below the minimum through recovery, in dark, light and monochrome. Include wide and combined characters in search text, a catalog long enough to page, the same marketplace name in both scopes, and a search that matches only one tab.

Record every case in `02-CASES.md`, in the form of 01-CASES.md. Keep the inventory of controls that span phases in 01-CASES.md current, and remove the entries that this phase delivers.

</specifics>

<deferred>
## Deferred Ideas

- Pending, Messages and Settings tabs: Phases 3 and 7.
- The Source field and its Delete, Home and End rules: Phase 6.
- Install checkboxes, the hidden-selection count and `i`: Phase 4.
- Help on `?`: Phase 8.

</deferred>
