# Phase 4: Compatibility and Batch Installs - Context

**Gathered:** 2026-12-25
**Status:** Ready for planning

<domain>
## Phase Boundary

Decide what to install from the compatibility details, and install one plugin or a selection. This phase adds the inline offer on the install form, `Install` for partial and remote plugins, Partial, Map model, the checkboxes of Browse and of a marketplace's catalog, `i install N`, the batch form with `Selected plugins`, batch results, and Retry for a batch.

It adds no Update, Reinstall or Prune (Phase 5), so Partial and Map model ship on the install form alone. Marketplace changes are Phase 6, Pending and Autoapply Phase 7, Import, Reset and Help Phase 8.

D-PBT-01 to D-PBT-07 in PROJECT.md and TUI-S01 to TUI-S119 in sketches/MANIFEST.md govern the interaction. A later decision wins over an earlier one. For this phase the main ones are TUI-S07, S25, S35, S45, S55, S58 to S60, S63 to S66, S74 to S80, S82, S84, S87, S89, S99, S103, S106, S111, S112 and S119.

</domain>

<decisions>
## Implementation Decisions

The IDs D-01 to D-24 are local to this file. Do not cite them in source, tests or commit messages: PROJECT.md uses similar IDs for other decisions.

### The offer of one plugin
- **D-01:** The install form of one plugin, and of a selection of one, shows Info inline: name, status, offered version, support and description. What Partial omits comes first (TUI-S119). A second-scope install shows the version and the content that the marketplace offers now, not those of the installed record.
- **D-02:** Info scrolls inside the form with Page Up, Page Down and the wheel. The trust warning, the choices and the action stay visible, also at 60×20.
- **D-03:** The offer is read for the chosen scope, and again when the scope changes. The check that the confirmed offer is still the current one stays (`The offer changed. Check it again.`).
- **D-04:** A plugin that is found unavailable shows its Info with the reason at once, in place of the install choices (TUI-S111). It offers no `Install`.

### Partial, Map model and remote plugins
- **D-05:** `Partial (omit unsupported components)` and `Map model (Claude to Pi)` are independent checkboxes, both off on a new form. They become `--partial` and `--map-model` of the typed install, and nothing else interprets them.
- **D-06:** The form opens on its action when no plugin of it needs Partial, else on its first choice (TUI-S55). An install without the needed consent changes nothing, says `<name> needs Partial.` and returns Info to its top. Its message has no Retry, because the same attempt would be refused again.
- **D-07:** `Install` on a remote plugin first gets its source, through the fetch that the typed command already uses, and then decides. Available: it installs. Partial without consent: it stops as in D-06, and the form now names what would be omitted. Unavailable: D-04. A failed download changes nothing and leaves a selection alone (TUI-S84). Opening the form never uses the network.
- **D-08:** Consent covers what the form showed. When the download finds omissions, a Partial that was checked before the content was known does not count as consent to them: the form shows them once and asks for the action again.
- **D-09:** Three outcomes stay distinct in text: what Partial allows (unsupported components, and options that are not set), structural failures that nothing rescues, and runtime requirements that are not met now (a missing companion extension or server program). The last kind never blocks an install and never asks for Partial.

### The selection
- **D-10:** A checkbox means selected for install. Only an addable plugin has one: available, partial or remote. Other rows keep the columns free, so names stay aligned (TUI-S25).
- **D-11:** Space or a click on the box toggles it. A second click on a focused row opens its page (TUI-S35, S83).
- **D-12:** A selection is kept by plugin and marketplace name, and survives search, filters, paging, tabs, refresh and operations that do not install it (TUI-S45). It lives as long as the browser is open.
- **D-13:** `i` installs the selection. The footer reads `i install N` and counts hidden rows too. On a marketplace's page it covers only the plugins of that marketplace. A committed search without matches still shows it (TUI-S87).
- **D-14:** A plugin leaves the selection when it was installed, when an inspection finds it unavailable, or when its last marketplace is gone (TUI-S80, S84, S103).

### The batch
- **D-15:** The form of several plugins offers scope, configuration, Partial, Map model, `Selected plugins (N)` and `Install N plugins`. Its starting scope follows TUI-S78. `Selected plugins` lists them, and each opens its own page. Coming back keeps the options of the batch (TUI-S99).
- **D-16:** A batch is the typed install, once for each plugin, in the order of the list, each with its own lock and rollback. One that fails does not stop the others, and nothing that succeeded is undone.
- **D-17:** A plugin that a member of the batch already brought in as its dependency counts as installed. The typed install still runs for it, because that makes it an explicit installation, which Prune keeps. Only a record that came in as a dependency passes the present check for "already installed".
- **D-18:** The result accounts for every row that was selected: installed, needs Partial, unavailable, failed, not started. It names at most a few and leaves the rest to Messages. It has the error mark only when nothing was installed or something failed; plugins that only need Partial keep the success mark beside installed ones (TUI-S60, S80).
- **D-19:** What needs Partial, failed or was not started stays selected. Retry repeats exactly those that can still change, in the original scope, configuration and options, and never one that is installed (TUI-S106).

### While it runs
- **D-20:** The row above the hints names the plugin that is being installed and how many are done, as for a fetch of many.
- **D-21:** A batch offers Cancel, which acts between two plugins. The running one always finishes, with its lock and rollback untouched. The result has the mark `⊘` and lists what was not started. A single install has no Cancel, except while it downloads its source, which is a fetch.
- **D-22:** Closing the browser during a batch lets the running plugin finish and starts no other. Messages reports the rest as not started, with Retry.

### Evidence
- **D-23:** The allowances for `Install` on a partial or remote plugin (`omitOffer`), the note `Install shows what Partial will omit.` and the companion rows end in this phase. The scenario of TUI-S87 ships here.
- **D-24:** The prototype ends each operation at once and installs nothing. Progress, Cancel between plugins, closing, partial failure, dependencies and locks are proved in Pi only, and `04-CASES.md` says so.

### Decided autonomously
- [Cancel] Q: "Can a batch be stopped?" → Selected: "Yes, between two plugins." — Phase 3 said that only Fetch offers Cancel, because an install changes several files under a lock. This keeps that rule for each plugin and avoids an endless wait on a long batch.
- [Closing] Q: "Does a batch go on after the browser closed?" → Selected: "The running plugin finishes, the others do not start." — The user can no longer watch it.
- [Consent] Q: "Does Partial that was checked before a download cover what the download finds?" → Selected: "No, the form shows it once and asks again." — PBL-03 wants consent that names the omissions. The prototype installs directly here, so the comparison needs a reviewed difference.
- [Order] Q: "One combined transaction or one command for each plugin?" → Selected: "One for each plugin." — Retry of unfinished items (PBL-05) needs independent results.
- [Mark] Q: "Which mark has a batch in which some failed?" → Selected: "The error mark, with the installed ones named." — An error stays on screen until it is read.

### Decided after research
- [One checked plugin] Q: "Which form has a selection of one?" → Selected: "The prototype's: `Install · 1 plugin`, `Selected plugins (1)` and `Install 1 plugin`, with the inline offer of TUI-S119." — Copying the approved labels needs no difference in the comparison.
- [Partial in a batch] Q: "Which members get `--partial`?" → Selected: "Those whose content was known when Install was pressed." — A remote member runs without it. When its download finds omissions, it stays selected, and the next attempt can name them. This is D-08 for a batch, and a reviewed difference from the prototype.
- [Second download] Q: "What if the source moved between the offer and the install?" → Selected: "Without Partial the typed install refuses new omissions. With Partial the result names what was omitted." — The typed install of an unpinned source asks its host again. The install itself never runs in the abort scope, so this second contact has no Cancel.
- [Dependencies] Q: "What about a dependency that needs Partial?" → Selected: "The result names it." — The offer does not have this fact, and `--partial` covers the whole closure. A warning before the install needs a change to `info`, which waits.
- [Staying] Q: "Where is the user after an install that lacks consent, or after a batch that installed nothing?" → Selected: "On the form, with its choices kept." — Other failures of one plugin keep the page of PBO-05.
- [Retry] Q: "Does a result with the success mark offer Retry for what needs Partial?" → Selected: "No. It stays checked, and the footer counts it." — A new attempt without consent would be refused again.
- [Choices] Q: "Which scopes and configurations does a batch offer?" → Selected: "Those that every member permits." — As in the prototype.
- [Declared plugins] Q: "Does Retry show for a plugin that is declared but not installed?" → Selected: "Yes." — `canInstall` in `retry.ts` hides it today. Fix it in this phase.
- [Comparison] Q: "How do the tools know what is not built yet?" → Selected: "A list of unshipped controls, which shrinks in each plan, in place of phase numbers." — Every allowance due in Phase 4 has expired at once, so no plan before the last could be green.
- A selection of one runs as the single-plugin install does: a remote plugin is downloaded first, with Cancel during the download (D-07, D-21), and then decided. Only its labels are those of the batch form.
- An installed plugin leaves the selection whichever scope it went into, also when its row stays installable for the other scope (D-14).
- A check survives a refresh in which the marketplace's catalog cannot be read (D-12).
- A member whose command reports no row, or one the browser does not know, counts as failed and is named (D-18). It stays selected.

### Claude's Discretion
Module layout, the exact words where the prototype has none, and how the browser learns the offer after a download. List what a maintainer may want to revisit in each SUMMARY under "Decisions to revisit".

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `edge/handlers/plugin/install.ts` already takes `--scope`, `--local`, `--partial` and `--map-model`. The browser must call it and add no second install path.
- `edge/handlers/plugin/browse.ts` runs a handler with captured output, reads an offer without installing (`offerOnly`), and compares the confirmed offer before the change.
- `edge/browser/info-rows.ts` builds the text of Info, `viewport.ts` scrolls it, and `open-pages.ts` renews open pages after an operation.
- `edge/browser/operation.ts` counts the progress of a fetch of many, and `retry.ts` decides what a new attempt can change. Both need the install of many.
- `edge/browser/browser-list.ts` ranks and filters. `Filters` already has a list with checkboxes.
- `.planning/spikes/029-plugin-browser-terminal/terminal.mjs` holds the reference: `pluginItem`, `selection`, `deselect`, `installInfo`, `scrollInfo`, `needsPartial`, `remainingInstalls`, `commandFor`, `resultText` and the operation page. Production must not import it.

### Established Patterns
- Register the pointer target of a new control in the frame that draws it, give it a key, and add it to the table of the `TUI-S83` test. Call `dropFrame` on every state change that can move a row.
- Every shown text passes `clean` or `safeProse`. Callbacks hold records, never text from the screen.
- State that outlives one browser belongs in `BrowserSession`. A new row of the work line must be known to `isWorkRow` in `features/lib/plugin-picker.ts`, and a new kind of result needs its text in `seedResult` of `scripts/tui-reference.mjs`.
- When a control ships, delete its allowance in `scripts/tui-compare.mjs`.

### Integration Points
- `detailItems` in `plugin-browser.ts` and `installScopes` in `retry.ts` decide which plugins offer an action. `offers` in `browse.ts` holds only `displayName` and `fetchable`. `retrySelection` needs a rule for each new operation.
- A selection of one shows the inline offer of D-01 on the batch form, with the labels of the prototype (see "Decided after research").

</code_context>

<specifics>
## Specific Ideas

Compare 60×20, 80×24, 100×32, and below the minimum through recovery, in dark, light and monochrome. Include long compatibility text at 60×20, a selection hidden by a search, a filter and another tab, a batch with one plugin of each outcome, a retry after another Pi installed one of the rest, a dependency that is also selected, a plugin that turns out partial or unavailable after its download, and two scopes with the same marketplace name.

Prove installs in a real Pi against local folders and local git repositories, never the network. Prove Partial by what is on disk and what Pi loads after Reload, and Map model by the model in the installed agent.

</specifics>

<deferred>
## Deferred Ideas

- Partial and Map model for Update: Phase 5.
- A warning on the form that a dependency needs Partial. It needs a new fact in `info`.
- A plugin declared `enabled: false` that is installed by hand leaves a record that the next `apply` disables (inferred, not run). It is a matter of the typed install.
- A newly added marketplace name that starts checked in Browse (TUI-S104): Phase 6.
- Apply that installs declared plugins: Phase 7.
- A selection that survives closing the browser.

</deferred>
