# Phase 6: Marketplace Management - Context

**Gathered:** 2026-12-26
**Status:** Ready for planning

<domain>
## Phase Boundary

Fill an empty browser and manage each marketplace. This phase adds the form `Add marketplace` with its Source field, `Bootstrap`, `Update marketplace` and `Update marketplaces`, the named and the bulk Autoupdate, and `Remove marketplace` with a preview. It completes the page of a marketplace.

Pending and Autoapply are Phase 7. Import, Reset and Help are Phase 8.

D-PBT-01 to D-PBT-08 in PROJECT.md and TUI-S01 to TUI-S119 in sketches/MANIFEST.md govern the interaction. A later decision wins over an earlier one. For this phase the main ones are TUI-S04, S16, S32, S37, S38, S40, S43, S46, S48 to S51, S54, S56 to S60, S63 to S66, S68, S72 to S77, S81, S85, S89 to S98, S100, S101, S103 to S108, S110, S111, S113 and S118.

</domain>

<decisions>
## Implementation Decisions

The IDs D-01 to D-30 are local to this file. Do not cite them in source, tests or commit messages: PROJECT.md uses similar IDs for other decisions.

### Every operation
- **D-01:** Each operation is the typed command, with its own locks, rollback and checks. The browser adds no second way to change a marketplace. What a page or form shows is information, and the command decides again.
- **D-02:** An action on a record acts on that record's scope and offers only the configurations that declare it (TUI-S50, S51, S76). An action without a choice or a warning runs from its row (TUI-S37).
- **D-03:** Results follow the outcome of the command: a refusal is an error, nothing to do is a success, and a result says what is true now (TUI-S48, S56, S62). What happened to the marketplace and what happened to its plugins are separate sentences.
- **D-04:** Opening a page or a form never uses the network. Add, Bootstrap and Update do, as the typed commands do.
- **D-05:** None of these operations has a Cancel. Closing the browser lets a running one finish, and Messages has the result. The time limit of git ends a host that does not answer.

### Inspect
- **D-06:** The list shows name, scope, counts and source, as the prototype does. The page also shows the configuration when Local is one of them (TUI-S59) and the effective autoupdate. When both configurations declare the marketplace, the page says which one decides.
- **D-07:** `Browse plugins` and every count belong to the scope of the record (TUI-S77). The other scope's record has its own row and page.
- **D-08:** A marketplace whose catalog cannot be read keeps its page. It gives the reason and still offers Update, Autoupdate and Remove, because these repair it.

### Add
- **D-09:** The form has Source, Scope, Configuration and `Add marketplace`. It opens with the keyboard in Source. Escape leaves it at once (TUI-S54). Source takes the editing commands of the search fields, with its own Delete, Home and End rules (TUI-S92 to S98), and a paste never submits it (TUI-S111).
- **D-10:** The text of Source is one argument. It is never split and never read as an option.
- **D-11:** An empty Source asks for one and runs nothing. After a refusal the form keeps the text, shows the reason of the command, and the cursor and the keyboard return to Source (TUI-S85).
- **D-12:** After a success the new record has the cursor on Marketplaces. Only a search or a scope that hides it is cleared (TUI-S104). Only a new name starts checked in the filter of Browse.
- **D-13:** The same source in the same configuration is a success that says so. In the other configuration the result reads `Declared marketplace ... in Local.` Another source under a recorded name is an error.
- **D-14:** Results, Messages and Info hide a credential inside a source, as the typed commands do. Retry uses the source as it was typed, and it lives in memory only.
- **D-15:** Adding a marketplace can install dependencies that waited for it. The result names them, and a reload is then due.

### Bootstrap
- **D-16:** `Bootstrap` shows on Browse and Marketplaces while no scope has the official marketplace (TUI-S106). It opens the page of the prototype, which says what it downloads, and runs the typed `bootstrap` in User scope.
- **D-17:** The command checks again. If the marketplace arrived in the meantime, nothing is added twice, and the result says that it is already there. The same holds for Retry.

### Update
- **D-18:** `Update marketplace` runs at once for the record of the page. `Update marketplaces` under `Actions` offers All, Project and User, and opens on All (TUI-S118).
- **D-19:** The result names what changed, what was already up to date and what failed. An unreachable marketplace does not stop the others. Retry covers the failed ones.
- **D-20:** With autoupdate on, the typed command updates the plugins of the marketplace too. The result names them in a sentence of their own: the versions, what a plugin lost, what a dependent holds back, and what failed. A reload is due only when a plugin changed.
- **D-21:** A refreshed catalog renews the open pages, the counts and the offered versions. Checks and Retry of plugins that it no longer offers go.

### Autoupdate
- **D-22:** The page has one action, `Enable autoupdate` or `Disable autoupdate`, by the value that applies. With both configurations it opens a form with Configuration, on the one that decides (TUI-S68). A value that Local overrides is named in the result (TUI-S63, S65).
- **D-23:** `Autoupdate` under `Actions` has Scope, `All` or `Local only`, and one action for each direction with its count. The counts follow the choices and the present records. An action that would change nothing does not show.

### Remove
- **D-24:** `Remove marketplace` leads to a question with Cancel selected. When both configurations declare the marketplace, a form with Configuration comes first.
- **D-25:** The question names from the present records: the plugins that will be uninstalled and that their saved data is deleted, the plugins and dependencies that stay and why, and the installed plugins of other marketplaces that need one of the removed ones. The lists come before the general sentences (TUI-S73). There is no Keep data here, because the command has none.
- **D-26:** Confirming removes nothing that the question did not name. If more would go, the command refuses before any change, and the browser shows a fresh question. If less would go, it proceeds.
- **D-27:** When the command would refuse, because a plugin that stays needs one of them or a configuration cannot be read, the question gives that reason and offers no Remove.
- **D-28:** Retry always asks again, with Cancel selected (TUI-S107). A declaration that is gone cannot be removed again.
- **D-29:** After the removal the list shows, with the cursor on the row that took the place. When the last record of the name goes, its catalog, checks and retries go too. While the other scope has the name, they stay (TUI-S103).

### Evidence
- **D-30:** The entry `marketplace actions` of `scripts/tui-unshipped.mjs` ends in this phase, with the sentence `Add a marketplace, or update the ones you have.` Extend every route that stopped early because of it to its full length, Q1-box among them. Where Pi does more than the prototype (D-15, D-20, D-25, D-26), prove it in Pi only, and let `06-CASES.md` say so.

### Decided autonomously
- [Cancel] Q: "Can Add or Update of a marketplace be stopped?" → Selected: "No." — The same rule as Update of a plugin. Alternative: a Cancel as Fetch has it.
- [Bootstrap] Q: "What if only Project has the official marketplace?" → Selected: "Bootstrap does not show." — As in the prototype. The typed command still adds it to User.
- [Autoupdate cascade] Q: "Does the browser stop the plugin updates that come with a marketplace update?" → Selected: "No, it names them." — They are the point of autoupdate, and the typed command makes them.
- [Changed preview] Q: "What if another plugin of the marketplace was installed meanwhile?" → Selected: "Refuse and show the new question." — The same rule as Uninstall.
- [Broken catalog] Q: "What can the user do with a marketplace that cannot be read?" → Selected: "Update, Autoupdate and Remove." — A page without them would leave only the typed commands.

### Decided after research
- [Effective autoupdate] The browser reads the value as `marketplace list` does: Local's own value, then Base's, then the default for the name. Today an entry of Local without a value hides Base's, so Info can say `off` while the command says on. The first plan fixes this with a test.
- [Undeclared record] Q: "What does the page of a record without a declaration offer?" → Selected: "No Autoupdate. The removal question gives the reason." — The typed Autoupdate fails there. Remove can still uninstall what nothing holds, and then the question offers it. Otherwise it gives only the reason.
- [Unreadable catalog] D-08 is too strong for Remove. The command refuses it in some cases. The row stays, and the question gives the reason and offers no Remove.
- [Source text] The browser gives the source to the handler as a value, not as command text, because a text that starts with `--` cannot pass as text. Blanks around it are removed for the command. The field keeps them.
- [Outcomes] Add and Remove report a small typed fact of what they did. Their rows look the same for different ends. The typed commands do not change.
- [Same folder, other spelling] The command calls it a duplicate name. The error names the recorded source.
- [Update] The result compares the rows with the records of the list and names each record without a row. Versions that lost content have a sentence of their own. The result has the error mark when a marketplace or a plugin failed.
- [Bulk Autoupdate] The counts follow the value that applies and leave out undeclared records.
- [Full removal] The question also names the dependencies that become unused, because the command uninstalls them. A plugin elsewhere that needs a removed one does not block a full removal, so the question warns: it still loads, and the next `/claude:plugin apply` disables it while the marketplace is missing.
- [One of two configurations] Only this removal is refused with `{dependents remain}`. The question then gives the reason and offers no Remove.
- [Evidence] The entry `marketplace actions` becomes three entries, so that each plan ends its own part.
- [Info] The user decided on 2026-12-27 that Info says what an entry is, whatever its state (D-PBT-08). The page and Info of a marketplace use the same labels in every state, and show the state, such as the autoupdate value or an unreadable catalog, in a row of its own.

### Claude's Discretion
Module layout, the exact words where the prototype has none, and how the browser learns the effective autoupdate and the removal plan without the network. List what a maintainer may want to revisit in each SUMMARY under "Decisions to revisit".

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `edge/handlers/marketplace/{add,update,autoupdate,remove}.ts` and `orchestrators/plugin/bootstrap.ts` are the typed commands. `orchestrators/marketplace/{add,remove}.ts` also have a mode with typed outcomes.
- `edge/browser/text-editor.ts` is the editor of the search fields. `PluginBrowser` owns the cut text that all fields share.
- `orchestrators/plugin/removal-preview.ts` and `RemovalExpectation` are the model for a question that the command checks again.
- The bulk forms, the progress rows and the report of several plugins from Phase 5 serve `Update marketplaces` and `Autoupdate`.
- `.planning/spikes/029-plugin-browser-terminal/terminal.mjs` holds the reference: `removalPlan`, `addMarketplace`, `resultText`, `retryable` and the pages `market`, `add`, `bootstrap` and `actions`. Production must not import it.
- `docs/output-catalog.md` describes every result of these commands.

### Established Patterns
- The typed `marketplace update` without a name sends one notification for each marketplace, and with autoupdate on it updates plugins too, a partial one without asking.
- The typed `marketplace remove` changes one configuration, refuses with `{dependents remain}`, and can fail in part.
- The rules of 05-CONTEXT.md for controls, pointer targets, shown text, messages and unshipped entries hold here too.

### Integration Points
- A new or removed marketplace changes the filter of Browse, the counts, the checks, open pages, and which messages can offer Retry.
- `Bootstrap` depends on the records of both scopes at each moment, not on those at the start.

</code_context>

<specifics>
## Specific Ideas

Compare 60×20, 80×24, 100×32, and below the minimum through recovery, in dark, light and monochrome. Include an empty browser, a long source, wide characters and a paste in Source, the same name in both scopes, a marketplace in both configurations, and a long removal question at 60×20.

Prove in a real Pi with local folders and local git repositories, never the network: a refused source that is corrected and added, a source with a credential, the official marketplace that arrives before a Retry, an update with autoupdate that moves a plugin and takes parts away, one unreachable marketplace among several, a removal after another Pi installed a plugin, a removal that a dependent blocks, and what Pi loads after Reload.

</specifics>

<deferred>
## Deferred Ideas

- A Cancel for Add and Update. Fetch shows how one could work.
- Keep data for the removal of a marketplace. The typed command has no such option.
- Pending and Autoapply: Phase 7. Import, Reset and Help: Phase 8.

</deferred>
