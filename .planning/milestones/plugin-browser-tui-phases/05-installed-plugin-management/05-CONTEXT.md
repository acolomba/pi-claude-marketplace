# Phase 5: Installed Plugin Management - Context

**Gathered:** 2026-12-26
**Status:** Ready for planning

<domain>
## Phase Boundary

Maintain what is installed. This phase completes Enable and Disable, adds `Update now`, `Reinstall` and the bulk forms `Update plugins`, `Reinstall plugins` and `Prune unused dependencies`, and gives Uninstall its real preview with Keep data and Prune.

Marketplace changes (Update marketplace, Autoupdate, Remove) are Phase 6, Pending and Autoapply Phase 7, Import, Reset and Help Phase 8.

D-PBT-01 to D-PBT-07 in PROJECT.md and TUI-S01 to TUI-S119 in sketches/MANIFEST.md govern the interaction. A later decision wins over an earlier one. For this phase the main ones are TUI-S06, S21, S31, S36 to S38, S40, S48 to S51, S56 to S60, S62, S64 to S77, S87, S89, S107, S108 and S118.

</domain>

<decisions>
## Implementation Decisions

The IDs D-01 to D-24 are local to this file. Do not cite them in source, tests or commit messages: PROJECT.md uses similar IDs for other decisions.

### Every operation
- **D-01:** Each operation is the typed command, with its own locks, rollback and checks. The browser adds no second way to change an installation. What a form shows is information, and the command decides again.
- **D-02:** Forms on a record act on that record's scope and offer only the configurations that declare it (TUI-S50, S51, S76). A form without a choice or a warning does not show (TUI-S37).
- **D-03:** Results follow the outcome of the command: a refusal is an error, nothing to do is a success, and a result says what is true now (TUI-S48, S56, S62). Every plugin that a bulk operation leaves out is named or counted.

### Enable and Disable
- **D-04:** Space on Installed and the detail action write the configuration that decides the state (TUI-S31, S68). When Local overrides Base and the user picks Base, the command refuses and changes nothing. The result is that refusal, and it names Local.
- **D-05:** The installed record shows its effective state and the overriding configuration when there is one. Info of an installed plugin names its dependencies and the installed plugins that need it, so the effect of Disable is visible before it runs. The typed command decides whether a dependent blocks it, and the browser shows that reason and those names.

### Update
- **D-06:** `Update now` opens a form with Partial, Map model, Info and `Update`. It opens on `Update` when no Partial is needed (TUI-S70). The form names the installed and the offered version when both are known without the network.
- **D-07:** An update that would leave parts out, without consent, changes nothing. The result names the plugin and points to Info, which lists what it omits. Consent covers what was shown, as in Phase 4: if the omissions changed since, the form asks again.
- **D-08:** `Update plugins` on Installed and on a marketplace's page is one typed command for the chosen scopes and `All` or `Local only` (TUI-S64, S77, S118). It moves what it can, and names what needs Partial, is held by a dependent's version range, is disabled or failed.
- **D-09:** An update of a disabled plugin records the version and installs nothing. The result says that.
- **D-10:** Opening a form never uses the network. `Update` may, as the typed command does.

### Reinstall
- **D-11:** `Reinstall` opens a form with `Keep data` and the sentence that the plugin's saved data is deleted without it. This is a reviewed difference: the prototype reinstalls at once and knows no Keep data (D-RG17-17).
- **D-12:** `Keep data` starts off, as in the typed command and in the Uninstall form. The form opens on `Keep data`, so a second Enter toggles a choice and deletes nothing.
- **D-13:** `Reinstall plugins` has the same choice beside scope and `All` or `Local only`, and it opens on `Keep data` too. This differs from TUI-S118, which opens on `All`, because Enter there would delete the data of every plugin. A disabled plugin offers no Reinstall, and a bulk run names the disabled ones that it left alone.
- **D-14:** The result names both versions when they differ, the content that was left out, and `Data kept.` when it was.

### Uninstall
- **D-15:** The form has `Keep data` (off) and `Prune unused dependencies` (on, TUI-S06), and the question starts on Cancel. Neither row shows while the other configuration still declares the plugin, because then nothing is uninstalled or deleted.
- **D-16:** The question names from the present records: what will be uninstalled, which unused dependencies Prune takes with it, which installed plugins need this one and what becomes of them, what is retained, and whether data is deleted. The lists come before the general sentences (TUI-S73).
- **D-17:** Confirming removes nothing that the question did not name. If more would go than the question said, the command refuses before any change, and the browser shows a fresh question. If less would go, it proceeds.
- **D-18:** Retry of a removal always asks again, with a fresh preview and Cancel selected (TUI-S107).

### Prune
- **D-19:** `Prune unused dependencies` has a scope, `Dry run` (off, as in the prototype) and its action. A dry run changes nothing and names what would go.
- **D-20:** The command recomputes what is eligible under its lock. Explicit installations and dependencies of disabled plugins stay. When a prune removes something, a reload is due. After a dry run none is.

### While it runs
- **D-21:** Update, Reinstall, Uninstall and Prune have no Cancel, because each changes files under a lock. Closing the browser lets them finish, and Messages has the result. The time limit of git ends a host that does not answer.
- **D-22:** Retry of Update and Reinstall repeats the same target, scope, configuration and options, and Retry of Prune the same scope and Dry run. After a bulk run it covers only what can still change. A plugin that needs Partial has no Retry, because it would be refused again.

### Evidence
- **D-23:** The entries `plugin updates` and `removal options` of `scripts/tui-unshipped.mjs`, and the spacing rule of Z5-journey, end in this phase. The routes H1, H5, J1, J2, J3, Q1 and Q3 stop early because of them. Extend them to their full length.
- **D-24:** The prototype changes invented records at once. Locks, rollback, data on disk, dependency protection and closing are proved in Pi only, and `05-CASES.md` says so.

### Decided autonomously
- [Keep data] Q: "Does Keep data start on or off for Reinstall?" → Selected: "Off, with the warning beside it and the cursor on it." — One rule for the typed command, Uninstall and Reinstall. Alternative: on, which is safer but differs from the command.
- [Reinstall form] Q: "Must Reinstall of one plugin ask at all?" → Selected: "Yes, always the form." — It deletes data, and the browser cannot say that a plugin has none without reading its folder.
- [Changed preview] Q: "What if another Pi made more dependencies unused meanwhile?" → Selected: "Refuse and show the new question." — A question that names five plugins must not remove six.
- [Bulk] Q: "One command or one for each plugin?" → Selected: "One typed command." — Update and Reinstall already work on a marketplace or a scope, in the right order of dependencies.
- [Cancel] Q: "Can an update be stopped?" → Selected: "No." — This follows the rule of Phase 3. Alternative: a stop between two plugins, which the typed command has no place for.
- [Dependents] Q: "Where does the user see what Disable affects?" → Selected: "In Info and in the refusal." — No question before a Space toggle, as TUI-S31 wants.

### Decided after research
- [Offered version] Q: "Which version does the Update form show?" → Selected: "The one that the last sync knows, as offered and not as promised." — Without the network nothing better exists. `Update now` therefore always shows, and the result has the true version.
- [Consent for an update] Q: "What if the repository moved after the form opened?" → Selected: "The command compares what the form showed, after its sync and before the swap. If the update would omit something that was not shown, it changes nothing, and the form asks again without Partial." — A run showed that `update --partial` can install a version whose losses nobody saw. The typed command without the browser keeps its behavior.
- [Bulk consent] Q: "What does Partial mean in a bulk update?" → Selected: "Consent for whatever the plugins omit, as in the prototype and the typed command." — No form lists the parts. It starts off, and the result names each plugin that lost something.
- [Aborted bulk update] Q: "How does the browser know which plugins an aborted run never reached?" → Selected: "The command reports its progress, as a fetch does." — The result then says `Not started: …`. The command still stops at a failed sync, by its own rule.
- [Who needs a plugin] Q: "Where does `Required by` stand?" → Selected: "In the browser's Info, for the same scope." — The typed `info` does not change.
- [Unreadable catalog] Q: "What does a question say when it cannot find out who needs the plugin?" → Selected: "It says so and offers no Uninstall." — The command refuses in that case too. An empty list would look like nothing needs it.
- [Needed dependency] Q: "What about Uninstall of a dependency without a declaration that an enabled plugin needs?" → Selected: "The question gives the reason and offers no Uninstall." — The command refuses it.
- [Prune in Uninstall] The question gets its list from the function that the command uses, and passes the names. The command refuses under its lock when it would remove another one. Changed dependents alone do not refuse, because they are not removed.
- [Prune] The form offers Project and User, no All, because the command takes one scope. It says that the saved data of what it removes is deleted.
- [Omitted content on Reinstall] Q: "Does Reinstall ask for Partial?" → Selected: "No, but the form says when the offered version would leave parts out." — The typed command asks no consent there.
- [Marks] A plugin that a dependent holds back is an error for a targeted update, because the move did not happen (TUI-S48). A bulk update that finds only plugins needing Partial is a success that names them, as in the prototype. It has the error mark when a plugin failed, was held or was not started.
- [Bulk Retry] Retry runs one typed command for each plugin that failed or was not started. No command takes a list.
- [Row names] A failure row can have the name of the marketplace, `(update)`, `(reinstall)` or `(prune)`. It counts as the failure of the target.

- [After the removal] Q: "What happens to a plugin that needs the removed one?" → Selected: "It still loads. The next `/claude:plugin apply` installs the missing plugin again, and disables the other one only when that fails." — Measured with the typed commands while planning. The prototype says "disabled on the next load", which is not true in Pi, so the question says what happens. This is a reviewed difference.

### Claude's Discretion
Module layout, the exact words where the prototype has none, and how the browser learns versions, dependents and prune candidates without the network. List what a maintainer may want to revisit in each SUMMARY under "Decisions to revisit".

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `edge/handlers/plugin/{update,reinstall,uninstall,prune,enable-disable}.ts` are the typed commands. Flags: `--partial`, `--map-model`, `--local`, `--keep-data` (`KEEP_DATA_FLAG`), `--prune`, `--dry-run`, `--scope`.
- `orchestrators/plugin/uninstall.ts` has `RemovalExpectation`, which compares the confirmed preview under the lock. It already carries `keepData` and `prune`, and the browser passes `prune: false` today (`plugin-browser.ts:549`). `sweepOrphans` finds and removes unused dependencies.
- `edge/browser/plugin-browser.ts`: `detailItems` has the actions of a plugin, `removal` the text of the question, `question` its buttons. `install-form.ts` has the rows of Partial and Map model, `install-outcome.ts` the outcomes, `retry.ts` the rules for a new attempt.
- `.planning/spikes/029-plugin-browser-terminal/terminal.mjs` holds the reference: `removalPlan`, `pruneCandidates`, `bulkLayers`, `commandFor`, `resultText`, and the branches for `update` and `reinstall`. Production must not import it.
- `docs/output-catalog.md` describes every result of these commands.

### Established Patterns
- Register the pointer target of a new control in the frame that draws it, give it a key, and add it to the table of the `TUI-S83` test. Call `dropFrame` on every state change that can move a row.
- Every shown text passes `clean` or `safeProse`. Callbacks hold records, never text from the screen.
- State that outlives one browser belongs in `BrowserSession`. `words` needs each new verb, `isWorkRow` in `features/lib/plugin-picker.ts` each new work row, `retrySelection` a rule for each new operation, and `seedResult` or `seedFailure` in `scripts/tui-reference.mjs` each new kind of result.
- When a control ships, delete its entry in `scripts/tui-unshipped.mjs` and every rule that names it.

### Integration Points
- An update or reinstall must renew the open pages and Info, and clear a check when a plugin came in as a dependency.
- `Actions ^A` on Installed already has `Fetch plugins`. The new bulk entries join it in the order of the prototype.

</code_context>

<specifics>
## Specific Ideas

Compare 60×20, 80×24, 100×32, and below the minimum through recovery, in dark, light and monochrome. Include a long removal question at 60×20, a plugin with both configurations, a disabled plugin, a plugin with and without a newer version, a newer version that needs Partial, and two scopes with the same plugin.

Prove in a real Pi with local folders and local git repositories, never the network: the data folder before and after Reinstall and Uninstall with and without Keep data, dependencies of a disabled plugin that Prune keeps, an explicit plugin that Prune keeps, a removal after another Pi changed the records, a held lock, an update that a dependent's version range holds back, and what Pi loads after Reload.

</specifics>

<deferred>
## Deferred Ideas

- A stop between two plugins of a bulk update. The typed command has no place for it.
- Update marketplace, Autoupdate and Remove marketplace: Phase 6.
- `info --fetch` that reads a plugin's own dependencies after the download (IN-08 of Phase 4).

</deferred>
