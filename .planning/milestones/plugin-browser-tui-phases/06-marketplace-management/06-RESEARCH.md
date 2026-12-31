# Phase 6: Marketplace Management - Research

**Researched:** 2026-12-26
**Domain:** Pi TUI plugin browser over the typed marketplace commands
**Confidence:** HIGH for the commands (read and run), MEDIUM for the seams (proposals) and the evidence tools (read, not run)

Path prefixes: `E` = `extensions/pi-claude-marketplace`, `OM` = `E/orchestrators/marketplace`, `OP` = `E/orchestrators/plugin`, `ED` = `E/edge/handlers`, `BR` = `E/edge/browser`, `PB` = `BR/plugin-browser.ts`, `BH` = `ED/plugin/browse.ts`, `pin` = `terminal.mjs` at `a0b0e3cbf`. Lines are those of commit `37d0a3a61`. Phase 5 moves the lines of `PB`, `BH` and `retry.ts`, so find a function there by its name.

Marks: `[RUN]` = seen in a run of the typed command. `[ASSUMED]` = a proposal or an inference. A claim with a file and line was read there this session.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

The IDs D-01 to D-30 are local to this file. Do not cite them in source, tests or commit messages: PROJECT.md uses similar IDs for other decisions.

#### Every operation
- **D-01:** Each operation is the typed command, with its own locks, rollback and checks. The browser adds no second way to change a marketplace. What a page or form shows is information, and the command decides again.
- **D-02:** An action on a record acts on that record's scope and offers only the configurations that declare it (TUI-S50, S51, S76). An action without a choice or a warning runs from its row (TUI-S37).
- **D-03:** Results follow the outcome of the command: a refusal is an error, nothing to do is a success, and a result says what is true now (TUI-S48, S56, S62). What happened to the marketplace and what happened to its plugins are separate sentences.
- **D-04:** Opening a page or a form never uses the network. Add, Bootstrap and Update do, as the typed commands do.
- **D-05:** None of these operations has a Cancel. Closing the browser lets a running one finish, and Messages has the result. The time limit of git ends a host that does not answer.

#### Inspect
- **D-06:** The list shows name, scope, counts and source, as the prototype does. The page also shows the configuration when Local is one of them (TUI-S59) and the effective autoupdate. When both configurations declare the marketplace, the page says which one decides.
- **D-07:** `Browse plugins` and every count belong to the scope of the record (TUI-S77). The other scope's record has its own row and page.
- **D-08:** A marketplace whose catalog cannot be read keeps its page. It gives the reason and still offers Update, Autoupdate and Remove, because these repair it.

#### Add
- **D-09:** The form has Source, Scope, Configuration and `Add marketplace`. It opens with the keyboard in Source. Escape leaves it at once (TUI-S54). Source takes the editing commands of the search fields, with its own Delete, Home and End rules (TUI-S92 to S98), and a paste never submits it (TUI-S111).
- **D-10:** The text of Source is one argument. It is never split and never read as an option.
- **D-11:** An empty Source asks for one and runs nothing. After a refusal the form keeps the text, shows the reason of the command, and the cursor and the keyboard return to Source (TUI-S85).
- **D-12:** After a success the new record has the cursor on Marketplaces. Only a search or a scope that hides it is cleared (TUI-S104). Only a new name starts checked in the filter of Browse.
- **D-13:** The same source in the same configuration is a success that says so. In the other configuration the result reads `Declared marketplace ... in Local.` Another source under a recorded name is an error.
- **D-14:** Results, Messages and Info hide a credential inside a source, as the typed commands do. Retry uses the source as it was typed, and it lives in memory only.
- **D-15:** Adding a marketplace can install dependencies that waited for it. The result names them, and a reload is then due.

#### Bootstrap
- **D-16:** `Bootstrap` shows on Browse and Marketplaces while no scope has the official marketplace (TUI-S106). It opens the page of the prototype, which says what it downloads, and runs the typed `bootstrap` in User scope.
- **D-17:** The command checks again. If the marketplace arrived in the meantime, nothing is added twice, and the result says that it is already there. The same holds for Retry.

#### Update
- **D-18:** `Update marketplace` runs at once for the record of the page. `Update marketplaces` under `Actions` offers All, Project and User, and opens on All (TUI-S118).
- **D-19:** The result names what changed, what was already up to date and what failed. An unreachable marketplace does not stop the others. Retry covers the failed ones.
- **D-20:** With autoupdate on, the typed command updates the plugins of the marketplace too. The result names them in a sentence of their own: the versions, what a plugin lost, what a dependent holds back, and what failed. A reload is due only when a plugin changed.
- **D-21:** A refreshed catalog renews the open pages, the counts and the offered versions. Checks and Retry of plugins that it no longer offers go.

#### Autoupdate
- **D-22:** The page has one action, `Enable autoupdate` or `Disable autoupdate`, by the value that applies. With both configurations it opens a form with Configuration, on the one that decides (TUI-S68). A value that Local overrides is named in the result (TUI-S63, S65).
- **D-23:** `Autoupdate` under `Actions` has Scope, `All` or `Local only`, and one action for each direction with its count. The counts follow the choices and the present records. An action that would change nothing does not show.

#### Remove
- **D-24:** `Remove marketplace` leads to a question with Cancel selected. When both configurations declare the marketplace, a form with Configuration comes first.
- **D-25:** The question names from the present records: the plugins that will be uninstalled and that their saved data is deleted, the plugins and dependencies that stay and why, and the installed plugins of other marketplaces that need one of the removed ones. The lists come before the general sentences (TUI-S73). There is no Keep data here, because the command has none.
- **D-26:** Confirming removes nothing that the question did not name. If more would go, the command refuses before any change, and the browser shows a fresh question. If less would go, it proceeds.
- **D-27:** When the command would refuse, because a plugin that stays needs one of them or a configuration cannot be read, the question gives that reason and offers no Remove.
- **D-28:** Retry always asks again, with Cancel selected (TUI-S107). A declaration that is gone cannot be removed again.
- **D-29:** After the removal the list shows, with the cursor on the row that took the place. When the last record of the name goes, its catalog, checks and retries go too. While the other scope has the name, they stay (TUI-S103).

#### Evidence
- **D-30:** The entry `marketplace actions` of `scripts/tui-unshipped.mjs` ends in this phase, with the sentence `Add a marketplace, or update the ones you have.` Extend every route that stopped early because of it to its full length, Q1-box among them. Where Pi does more than the prototype (D-15, D-20, D-25, D-26), prove it in Pi only, and let `06-CASES.md` say so.

#### Decided autonomously
- [Cancel] Q: "Can Add or Update of a marketplace be stopped?" → Selected: "No." — The same rule as Update of a plugin. Alternative: a Cancel as Fetch has it.
- [Bootstrap] Q: "What if only Project has the official marketplace?" → Selected: "Bootstrap does not show." — As in the prototype. The typed command still adds it to User.
- [Autoupdate cascade] Q: "Does the browser stop the plugin updates that come with a marketplace update?" → Selected: "No, it names them." — They are the point of autoupdate, and the typed command makes them.
- [Changed preview] Q: "What if another plugin of the marketplace was installed meanwhile?" → Selected: "Refuse and show the new question." — The same rule as Uninstall.
- [Broken catalog] Q: "What can the user do with a marketplace that cannot be read?" → Selected: "Update, Autoupdate and Remove." — A page without them would leave only the typed commands.

### Claude's Discretion
Module layout, the exact words where the prototype has none, and how the browser learns the effective autoupdate and the removal plan without the network. List what a maintainer may want to revisit in each SUMMARY under "Decisions to revisit".

### Deferred Ideas (OUT OF SCOPE)

- A Cancel for Add and Update. Fetch shows how one could work.
- Keep data for the removal of a marketplace. The typed command has no such option.
- Pending and Autoapply: Phase 7. Import, Reset and Help: Phase 8.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research support |
| --- | --- | --- |
| PBM-01 | Search marketplaces, inspect source, configuration, counts and effective autoupdate, browse the scoped catalog | question 3, MV1 to MV4 |
| PBM-02 | Add supported sources to a scope and layer. A failure keeps the input. Success shows the record and keeps unrelated filters | questions 1, 2, 7, AD1 to AD12 |
| PBM-03 | Bootstrap adds the official marketplace in User only when absent. A stale retry cannot add it twice | questions 1, 8, BS1 to BS4 |
| PBM-04 | Update refreshes one catalog or the chosen scopes, and shows changes and failures. Plugin updates and fetches stay distinct | question 4, MU1 to MU7 |
| PBM-05 | Autoupdate follows effective values and counts, and writes only the intended declarations | question 6, AU1 to AU6 |
| PBM-06 | Removal previews plugins, retained declarations and dependencies, Cancel selected. Other scopes stay, stale rows and retries go | question 5, RM1 to RM10 |
| PBN-07 | The source field takes the prototype's caret, paste, cut and restore commands. A paste cannot submit | question 2, AD2 to AD4 |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

- Upstream parity is the default, and the typed commands carry it. The approved prototype decides the interaction.
- Output only through the notification chokepoint. The browser reads it with `captureTuiPresentations`. No `console.*`.
- NFR-5: `list` and `marketplace remove` use no network. The browser reaches git only through the typed handlers, so `NETWORK_SEAMS` stays. NFR-1, NFR-10: atomic writes inside the allowed roots. NFR-2: no fix needs a Pi restart. NFR-3: safe to repeat.
- 100% direct coverage for each source-test pair. ESLint cognitive complexity 15, fallow cyclomatic 20 and cognitive 15, no clone groups, no unused export. `npm run check` at the end of the phase.
- BLOCK C of `eslint.config.js`: no marketplace ledger (`add`, `remove`, `update`, `autoupdate`) imports another. A shared removal plan must be a leaf.
- A visible change ships with a scenario that fails without it. Comments and test titles cite durable IDs only (`PBM-06`, `TUI-S73`), never `D-01` to `D-30`. Commits use scope `browser`, no `--no-verify`, no rebase. Each `SUMMARY.md` has `## Threat Flags`.

## Summary

The typed commands do almost everything that this phase needs. Most of the work is forms, texts and evidence. Four gaps need a small change outside the browser:

1. `readScope` computes the effective autoupdate wrongly when Local declares a marketplace without a value.
2. The row `(added)` looks the same for a new marketplace, a second declaration and a repaired clone.
3. The row `(removed)` looks the same for one configuration, for everything, and for a record that stays.
4. Only the lock body of `remove.ts` knows what a removal takes. The question needs the same function, and the command a check against the question.

**Primary recommendation:** eight plans, facts and Bootstrap first. Give Add and Remove one typed fact each beside their rows. Extract the removal plan into a leaf that the question and the lock body share. Read what "is true now" from the lists after the command.

## Findings that touch a decision in CONTEXT.md

| Decision | Finding | Recommendation |
| --- | --- | --- |
| D-06 | `readScope` takes Local's entry whole, `ownValue(other) ?? ownValue(current)`, and reads its `autoupdate` (`BH`:153-157). An entry of Local without a value, which `add --local` writes, hides the value of Base. `[RUN]` In that state `marketplace list` says `<autoupdate>`. The page would say `off` | Fix it first, with a test. Return both values |
| D-08, D-27 | `[RUN]` Remove refuses with `{unreadable}`, `cannot read the dependencies of app@tools: its marketplace manifest is invalid`, when the marketplace holds a dependency record, or when one of two configurations goes and takes a plugin along (`readRetentionIndex`, `OM/remove.ts`:767). An unreadable catalog of **another** marketplace blocks it too | D-08 is too broad. Keep the row, and let the question give the reason and name that marketplace |
| D-02, D-22, D-24, D-29 | `[RUN]` The record stays while a dependency under it is needed (`commitRemove`, remove.ts:725), and no file declares it. Update works, Autoupdate fails with `{marketplace not added}`, Remove says `(removed)` again and changes nothing | A state of its own, open question 1 |
| D-25 | `[RUN]` A full removal also uninstalls each dependency of this marketplace that nothing needs any more (`cascadeDependencies`, remove.ts:847). The prototype says they are retained | Name them in the first list |
| D-25 | The prototype says `... will be disabled on the next load.` `[RUN]` `one@spare`, which needs `lib`, still loads. The next `apply` cannot install `lib` without its marketplace, so it disables `one`: `(disabled) {dependency unsatisfied}`. A reviewed difference of Phase 5 (`05-CONTEXT.md`:85) covers the plain case, where `apply` installs the plugin again | `Still needed by:` with the names, and that they load until the next `apply`, which disables them while `tools` is missing |
| D-27 | `{dependents remain}` refuses only the removal of one of two configurations (`refuseHeldRemovals`, remove.ts:818). `[RUN]` A full removal goes on | Block in the first case, warn in the second |
| D-10 | `[RUN]` `add "--x"` answers `Unknown flag: "--x".`, because `tokenizeArgs` (`E/edge/args.ts`:75) drops the quotes. `"--local"` is read as an option | Pass the source as a value, question 2 |
| D-13 | `[RUN]` The same folder in another spelling (`/m/tools/`) is `{duplicate name}` | The error names the recorded source: `tools is already added in User scope from ~/m/tools.` |
| D-19 | A record that another Pi removes during its update gives **no** notification (`snapshotAfterRefresh`, `OM/update.ts`:699) | Compare the rows with the records of the lists |
| D-20 | `[RUN]` The plugin updates install a version that loses content without asking: `lib v1.0.0 → v2.0.0 (partially-installed) {lsp}`, severity `warning`. The marketplace is `(updated)` also when a plugin failed | Name lost content in its own sentence. The mark is ⊘ when a marketplace or a plugin failed |
| D-23 | An unnamed flip writes Base wherever Base differs, also when Local already gives the asked value (`planEveryFlip`, `OM/autoupdate.ts`:508). `[RUN]` It reports more marketplaces than the button counts | Count by effective value, on the button and in the result |
| D-30 | One entry covers three controls that ship in different plans | Split it first: `bootstrap`, `add marketplace`, `marketplace actions` |

## Architectural Responsibility Map

One process. "Tier" means a layer.

| Capability | Primary | Rationale |
| --- | --- | --- |
| change of a marketplace, what a removal takes | orchestrators | locks, rollback, network, one rule for question and command |
| scope and generation checks | edge gates | `runSelection` runs both. They know every `marketplace ...` id and `plugin bootstrap` from `E/edge/router.ts`:331-437 |
| facts of a page | `BH`, `readScope` | one read for each refresh, no network |
| forms, texts, Retry, editing | `BR` | pure functions over the facts |

## Standard Stack

Nothing new.

## Package Legitimacy Audit

This phase installs no external package. Removed [SLOP]: none. Flagged [SUS]: none.

## Outcomes of the typed commands (question 1)

All rows are `[RUN]` unless a line stands beside them. Most failures are a failed header with a failed child of the same name and a cause, severity error. Extra notifications come only from staging and MCP notices.

**Add.** One notification. Default scope is User.

| Case | Row | Disk |
| --- | --- | --- |
| new | `tools [user] (added)`. GitHub adds the line `Cloning via HTTPS: ...` | the source as typed in the chosen file, a record |
| same source, same file | `(skipped) {already added}`, info | nothing |
| same source, other file | `(added)` | only that entry |
| the clone is gone | `(added)` (`recordedSourceAction`, `OM/add.ts`:640) | the clone again |
| other source, same name | header `{duplicate name}`, no child, named after the **marketplace** | nothing |
| folder or catalog missing / no JSON / wrong shape | header `{source missing}` / `{unparseable}` / `{invalid manifest}`, named after the **typed source** | nothing |
| `word`, `-y`, `ssh://...`, a blank before the path | `{unsupported source}` | nothing |
| only blanks | usage error `Source must not be empty.` | nothing |
| no answer / sign-in needed | child `{network unreachable}` / `{authentication required}` (`classifyAddError`, add.ts:390) | nothing |
| lock held | child `{lock held}`. Add holds the lock during its download (`runAddInGuard`, add.ts:1205) | nothing |
| a plugin waited for a dependency from it | `(added)`, child `lib@tools v1.0.0 (installed) {dependency installed}`. Reload due, only here | the dependency too. A plugin that `apply` had disabled for it stays disabled until the next `apply` |

**Bootstrap** runs the same body with `anthropics/claude-plugins-official`, always User and Base (`OP/bootstrap.ts`:116-124), and refuses every argument. Again: `{already added}`. Only Local declares it: `(added)`, no download. It writes no `autoupdate`: the name has it on by default (`E/domain/official-marketplaces.ts`:39).

**Update.** One notification for **each** marketplace, Project first. A failure does not stop the others. Without a record: one `(no marketplaces)`.

| Case | Row |
| --- | --- |
| nothing new | `(skipped) {up-to-date}` |
| new catalog, autoupdate off | `(updated)`, no child |
| autoupdate on | `(updated)`, and a child for **every** installed plugin: `(updated)`, `(partially-installed) {lsp}`, `(skipped) {up-to-date}`, `(installed)` for a new dependency, `(failed)` |
| failure | child `{unparseable}`, `{source missing}`, `{network error}`, `{lock held}` |
| no answer, with `CLAUDE_CODE_PLUGIN_KEEP_MARKETPLACE_ON_FAILURE` | `(skipped) {network unreachable}`, warning (`notifyKept`, update.ts:1043) |

A reload is due when a plugin row changed resources, never for a catalog alone. There is no `--local`.

**Autoupdate.** One notification, never a reload.

| Case | Row |
| --- | --- |
| named, changed / that file has the value | `<autoupdate>` / `<autoupdate> {already autoupdate}`, also when Local overrides. **No hint** says so |
| `--local`, only Base declares it | `{marketplace in base layer only}` |
| all | one row for each declared record |
| all, lock held | a failed row with the name `(unknown)` |
| all, the second scope fails | the rows of the first and the failure (`flipScopes`, autoupdate.ts:568) |

**Remove.** One notification. Reload due when a plugin was uninstalled.

| Case | Row | Disk |
| --- | --- | --- |
| one of two configurations | `(removed)`, children: explicit plugins that only this file declared, and dependencies that only they needed | that file. The record stays |
| the only configuration | `(removed)`, `app (uninstalled)`, then the unused dependencies | record, plugins, their data and the clone are gone |
| a dependency is still needed | the same. The kept one has no row | the record stays with it |
| refused | child `{dependents remain}` with cause `Uninstall one@spare first, then remove the marketplace tools again.`, `{unreadable}`, `{invalid manifest}`, `{lock held}` | nothing |
| one plugin fails | failed header, uninstalled and failed children (`emitPartialFailure`, remove.ts:385) | the others are gone with their data. Record and files stay |
| gone just before | `(removed)`, no child (`runRemoveLockBody`, remove.ts:894) | nothing |

Without `--scope`, a named flip changes both scopes and Remove prefers Project. So the browser always passes `--scope` for a record.

**What the rows cannot say:** added, declared or repaired. Whether one file or all went, and whether the record stays. Whether Local still decides. Which marketplaces an update did not reach. The lists before and after answer the last two. For the others I propose `[ASSUMED]` an optional `onOutcome(fact)` in `AddMarketplaceOptions` (add.ts:234) and `RemoveMarketplaceOptions` (remove.ts:215), called once after the commit:

```typescript
type AddFact = { kind: "added" | "declared" | "repaired" | "unchanged"; name: string };
type RemoveFact = { layerOnly: boolean; recordKept: boolean };
```

The present mode with typed outcomes does not serve: Add then writes no configuration, and Remove always takes everything. `UninstallHandler` (`ED/plugin/uninstall.ts`:36) shows a handler with an argument that the typed command never has.

## The Source field (question 2)

**Accepted** (`parsePluginSource`, `E/domain/source.ts`:583, and `parseAddableSource`, add.ts:844): a path that starts with `./`, `../`, `/` or `~`, the address of a catalog file, an `http(s)` git address, `git@host:path`, and `owner/repo` with `@ref` or `#ref`. Every other `scheme://` is refused, `file://` too (`isCommandLineRefusal`, add.ts:815).

**One argument.** `[RUN]` Quoted text passes for blanks, both kinds of quotes, `~` and `-y`, and fails for a leading `--`. Proposal `[ASSUMED]`: `AddHandler = (...params: [...Parameters<SubcommandHandler>, { source: string }?])`. With the value, the handler reads only scope and `--local` from the text. The command that Messages shows still needs quotes: a function `quoted(text)` in `BR/shown-command.ts`, tested by `tokenizeArgs(quoted(x))`.

**Editor.** `SearchEditor` (`BR/text-editor.ts`:164) has every key. These differ in Source:

| Key | Search | Source |
| --- | --- | --- |
| Alt+Delete, Ctrl+Alt+Delete | one character | cut to the end, into the ring (TUI-S93, S98) |
| Home, End with Ctrl and Shift or Alt | move (`fieldKey`, :34) | nothing (TUI-S97, S98) |
| Enter, Down | leave the field | submit, first row below (pin:4146-4147) |
| Home, Page Up, Up, a click, from below | to the controls | back into Source (TUI-S89) |
| Escape | clears first | leaves the form (TUI-S54) |

Use a constructor option for the first two, not a subclass. `typedText` already does TUI-S111. The hint `owner/repo, Git URL, catalog URL or local path` must be cut to the width: `render` returns it whole.

**Credentials.** `[RUN]` The command masks them in its rows and causes: `https://***@127.0.0.1:1/x/y.git`. Page, list, Info and search use `marketplaceSource` (`BR/marketplace-source.ts`:40). New texts need `shownText` (`BR/shown-command.ts`:62): the result, the shown command, the working row `Adding ...`. The field shows what the user types, and the configuration file holds it, as today. Retry keeps the raw text in the selection of the message (`selectionOf`, `PB`:539) and nowhere else. Extend `test/architecture/no-credential-leak.test.ts`.

## Facts without the network (question 3)

`readScope` (`BH`:109) gives name, scope, `pluginCount`, `installedCount`, masked `source`, `sourceKey`, `layer` and `autoupdate`. `layers.current` is Base, `layers.other` Local.

| Fact | Change |
| --- | --- |
| effective autoupdate | merge by field, see Code Examples |
| who decides | Local when it holds a value, else Base |
| declared where | `layer` suffices. `none` is a record without a declaration |
| official in any scope | from the present lists at each draw (pin:1242) |
| catalog unreadable | `pluginCount` is undefined, and the page says `unknown`. Add the reason. `[RUN]` `marketplace info` gives `{unparseable}`, so its classifier fits. Do not run `info` on every refresh |

With an unreadable catalog, installed plugins keep their rows and nothing is offered. An unreadable configuration file makes `readScope` throw `Cannot read user configuration.` (`BH`:139). So a removal question meets it only as a race.

## Update and its plugins (question 4)

`cascadeAutoupdates` (update.ts:767) runs after the refresh, inside the same command. Its rows are children of the marketplace row. A child with `marketplaceSubject: true` belongs to the marketplace, every other one to a plugin.

Fold all presentations in a pure function in a new `BR/market-outcome.ts`, the analog of `bulk-outcome.ts` of plan 05-06. Key each block by scope and name. Ignore the tallies. A record of the lists without a block is `not updated`, or `no longer added` when it is gone. Plugins get their own sentences, with the groups of `bulkText`.

Proposed words `[ASSUMED]`, the first and the last from the pin:

| Case | Text |
| --- | --- |
| new catalog | `Updated marketplace tools.` |
| nothing new | `Marketplace tools is already up to date.` |
| with plugins | `Updated marketplace tools. Plugins updated: app 1.0.0 → 2.0.0, lib 1.0.0 → 2.0.0. Content left out: lib.` |
| several | `Updated 2 marketplaces, 3 already up to date. Failed: ghm. See Messages.` |
| none | `Nothing to update: no marketplaces in User scope.` |

The pin always says `Updated the marketplaces of User scope.` TUI-S48 and TUI-S62 ask for the truth, so the comparison needs a seeded result (`seedResult`, `tui-reference.mjs`). A progress count would need a new callback, and no decision asks for one.

## The removal question (question 5)

**Who decides**, all in `runRemoveLockBody` (remove.ts:894): `planStandaloneRemove` (:655) chooses one file or everything, `layerRemovalEntries` (:700) and `fullRemovePlan` (:630) choose the plugins, `readRetentionIndex` (:767) reads who needs what, `refuseHeldRemovals` (:818) refuses, `cascadeDependencies` (:847) takes unused dependencies.

**Proposal** `[ASSUMED]`: a leaf `OM/removal-plan.ts` holds these decisions without the cascade.

```typescript
interface MarketplaceRemovalPlan {
  readonly layerOnly: boolean;
  /** The explicit plugins and the unused dependencies, as keys. */
  readonly removed: readonly string[];
  /** What stays under this marketplace, and who needs it. */
  readonly kept: readonly { key: string; neededBy: readonly string[] }[];
}
```

- `planMarketplaceRemoval` is pure over what was read. The lock body calls it on the locked state.
- `previewMarketplaceRemoval` loads state and both files without the lock, calls it and never throws, as `readDependents` (`OP/removal-preview.ts`:39) does.
- The needy plugins of **other** marketplaces come from a second, tolerant read. For a full removal without a dependency record the command reads no index, so that a broken marketplace stays removable. When that read fails, the question says so and still offers Remove.

**Compared under the lock**, after `refuseHeldRemovals` and before the first `cascadePluginsInPlace`:

| Now, compared with the question | Result |
| --- | --- |
| one more key in `removed` | refuse, `concurrently updated` |
| the question said one configuration, now everything would go | refuse, also with the same keys: record and clone would go |
| fewer keys, or everything became one configuration | go on |
| only the kept or the needy plugins changed | go on |

The precedent is `decideRemoval` (`OP/uninstall.ts`:560) with `RemovalExpectation.pruned` of plan 05-02. Use an error class of its own, because `remove.ts` may not import a plugin ledger. After the refusal the browser reads the lists and shows the fresh question, Cancel selected.

**Order of the text** (TUI-S73): scope and configuration, `Will uninstall:`, `Will stay:` with reasons, the needy plugins, `Their saved data is deleted.`, the other configuration. `removal-text.ts` and the scrolling question of plan 05-02 serve it. The findings table lists where the prototype differs. Only a removal without those cases can be compared with it.

## Autoupdate (question 6)

**Named.** The value that applies gives the verb (TUI-S63). One configuration runs at once, two open a form on the deciding one. When the lists afterwards still show the other value, the result names it, as the pin does (pin:2906-2914): `Enabled autoupdate for tools in Base. Local keeps it off.`, or `Autoupdate for tools is already on in Base. Local keeps it off.` for `{already autoupdate}`.

**Bulk.**

| Choice | Command | Counts each record that |
| --- | --- | --- |
| `All` | no `--local` | a configuration declares |
| `Local only` | `--local` | Local declares |
| Scope Project, User / All | `--scope ...` / none | stands in that scope / in both |

On → `Disable autoupdate (n)`, off → `Enable autoupdate (n)`. Disable stands first, and a direction with 0 does not show (pin:1624-1668). The pin also counts records without a declaration. The command skips them, so leave them out. After the flip every counted record has the asked value `[RUN]`, so the lists confirm the count of the result: `Enabled autoupdate for 2 marketplaces.` After a failure in one scope: `Enabled autoupdate for 1 marketplace. Failed in User scope: lock held.` `(unknown)` never shows. Texts without an action: `No marketplaces in this scope`, `No marketplace declarations in Local configuration`.

## Views after a change (question 7)

`renew` (`PB`:2444) takes new lists, renews open pages and drops checks. New rules:

| Thing | New record | Removed record |
| --- | --- | --- |
| filter of Browse | a new name starts checked, because `Filters.off` (`BR/browser-list.ts`:20) lists names without a check. A name of the other scope keeps its check | drop the name from `off` with its last record. Otherwise it is off after a later add |
| scope, search of Marketplaces | All, or cleared, only if they hide it | cleared when no record is left (TUI-S113) |
| checks | stay | go with their last offer (`afterRefresh`, `BR/selection.ts`:89) |
| open pages | the form is left | back to the list. `renewPages` (`BR/open-pages.ts`:68) keeps the page of a record that is gone, so this rule is new |
| cursor | the record on Marketplaces. After Bootstrap on Browse, the first plugin | `successorOf` in `entries()` (TUI-S46) |
| `Bootstrap` | hidden when it is the official one | back when the last official one goes |
| messages | the old failed add has no Retry | `Open marketplace` and Retry go, unless the message belongs to the other scope |

`controls()` (`PB`:1101) returns nothing without records. It must then give `Bootstrap` on Browse, and `Add marketplace`, `Bootstrap` on Marketplaces, with the marker on the first, no Scope and no search (TUI-S32). Four texts of `emptyText` (`BR/browser-list.ts`:346) change to those of pin:3300-3335: Browse and Marketplaces without a marketplace, no offers, and an empty catalog. `^B`, `^N` and `^A` belong to the controls from now on, also in the search field of their tab (TUI-S93).

## Retry (question 8)

| Operation | Offered while | It runs |
| --- | --- | --- |
| add | that file does not declare the same source | the form with source, scope and configuration, at once. A failure leaves the caret in Source (TUI-S91) |
| bootstrap | no scope has the official marketplace | the command. If it came meanwhile: `✓ Marketplace claude-plugins-official is already added.` |
| update | a failed record still exists | one named command with `--scope` for each, as plan 05-08 does |
| autoupdate | a record of the choice is still declared there and has the other value | the same command. It skips what is done |
| remove | that file still declares it | the question, anew |

Compare sources with `sourceKey` (`BH`:105), not as text. No Retry for a changed question, `{dependents remain}`, `{duplicate name}` and `{unsupported source}`: they fail again until the user changes something else. Such an endless offer was a finding of Phase 4 (WR-08).

## Races (question 9)

| Race | The command | The browser needs |
| --- | --- | --- |
| a Phase 5 operation, or the background autoupdate pass of this Pi | one operation at a time (`session.work`), and the pass waits (`runForeground`, `E/index.ts`:707) | nothing |
| another Pi changes the scope | `{lock held}`, no wait. Add and Update hold the lock during a download | the reason in plain words, Retry |
| Add or Bootstrap won elsewhere | `{already added}` | a success text |
| the record goes during Update | no notification | `Marketplace tools is no longer added.` An empty set must not read as success |
| a plugin comes, or the other file goes, before Remove is confirmed | takes more | the expectation |
| the record goes before Remove is confirmed | `(removed)` alone, or `{marketplace not added}` | the same sentence, as a success |

## Inventory of prototype behavior

The prefixes AD, BS, MU, AU, RM and MV are free: the 299 cases and the Phase 5 plans use single letters. "Pair" = compared with the pin, "Pi" = proved in Pi only.

| ID | Behavior | Rows | Evidence |
| --- | --- | --- | --- |
| BS1 | An empty Browse starts on `Bootstrap ^B`. Enter opens its page | S32, S40 | pair |
| BS2 | The page says what it downloads. It adds, returns, and Browse shows the offers | S38, S106 | pair |
| BS3 | It shows on both tabs while no scope has the marketplace, and not when only Project has it | S106 | pair |
| BS4 | It arrived meanwhile: action and Retry say so and add nothing | S106, S108 | Pi |
| AD1 | `Add marketplace ^N` opens with the caret in Source, User, Base | S32, S37 | pair |
| AD2 | Words, cuts, Ctrl+Y and Alt+Y over both fields, wide characters, a text wider than the field | S92 to S96 | pair |
| AD3 | Alt+Delete, Home and End in Source | S97, S98 | pair |
| AD4 | A paste never submits. `/` and `?` are text | S89, S111 | pair |
| AD5 | Empty: `Enter a marketplace source.`, gone at the first letter | S85 | pair |
| AD6 | A refused source stays with reason and caret, is corrected and added | S85, S90 | pair, disk in Pi |
| AD7 | The new record has the cursor. Only a hiding scope or search changes | S46, S104 | pair |
| AD8 | `Marketplace tools is already added in User scope.`, `Declared marketplace tools in Local.` | S62 | pair |
| AD9 | Another source under the name is an error that names the recorded one | S85 | pair, seeded |
| AD10 | The name in the other scope: the result says the scope, the filter stays | S77, S101 | pair |
| AD11 | A credential shows in no place, and Retry works | S91 | Pi |
| AD12 | A waiting dependency is named, reload due. Blanks, quotes, `~`, `--` in a source | | Pi |
| MU1 | `Update marketplace` runs from the page, and the marker stays | S37, S71 | pair |
| MU2 | A new catalog renews counts, offers, open pages and checks | S100 | pair, checks in Pi |
| MU3 | `Actions ^A`, `Update marketplaces` with All, Project, User | S118 | pair |
| MU4 | One of several is unreachable: named, and Retry takes it alone | S48 | Pi |
| MU5 | Plugins of the update: versions, lost, held, failed, new dependency | | Pi |
| MU6 | Nothing new: `already up to date`, no reload | S62 | Pi |
| MU7 | The record goes during the update | | Pi |
| AU1 | One configuration: runs at once, and the row changes its verb | S37, S63 | pair |
| AU2 | Two: a form on the deciding one | S68, S76 | pair |
| AU3 | Local overrides: the result names it | S63, S65 | pair |
| AU4 | Bulk form: scope, `All` / `Local only`, counts | S64, S72 | pair |
| AU5 | What is written to the four files | S68, S72 | Pi |
| AU6 | One scope fails, the other is done | S108 | Pi |
| RM1 | The question, Cancel selected, names plugins and data | S38, S73 | pair |
| RM2 | Two configurations: form, question, `Local still declares it.` | S56, S76 | pair |
| RM3 | Unused dependencies go and are named | | Pi |
| RM4 | A needed dependency and its record stay | | Pi |
| RM5 | A plugin elsewhere needs one: a warning, or a refusal for one of two files | | Pi |
| RM6 | Another Pi installed a plugin: nothing goes, a fresh question | | Pi |
| RM7 | A catalog that cannot be read: reason, no Remove. Without a dependency it can go | | Pi |
| RM8 | After it: the next row, and name, checks and Retry go. The other scope stays | S46, S103, S113 | pair |
| RM9 | A long question at 60×20 keeps Cancel in view | S38, S73 | pair |
| RM10 | Retry of a failed removal asks again | S107 | pair, seeded |
| MV1 | Page: source, counts, autoupdate, configuration, who decides | S59, S110 | pair, "who decides" in Pi |
| MV2 | All actions of the page, packed at 60×20 | S100 | pair (Q1-box) |
| MV3 | The page of an unreadable catalog | | Pi |
| MV4 | A resize keeps the marked action | S100 | pair |

Order of the page (pin:1417): `Browse plugins (N)`, `Info` when something is cut, `Update marketplace`, `Update plugins`, `Fetch plugins`, `Reinstall plugins`, `Enable autoupdate` or `Disable autoupdate`, `Remove marketplace`.

## Architecture Patterns

```text
key ─► PluginBrowser ─► form or question ◄─ lists, previewMarketplaceRemoval (no lock)
              │ selection { action, marketplace?, source?, scope?, local? }
              ▼
        both gates ─► typed handler (+ source, expectation, onOutcome)
              ▼
        orchestrator (lock, git, files) ─► captured rows, typed fact
              ▼
        lists read again ─► market-outcome.ts (pure) ─► text, mark, causes, what is left
              ▼
        session.add(message), renew(lists), cursor
```

**New modules** `[ASSUMED]`: `BR/market-outcome.ts` (results), `BR/market-forms.ts` (items and counts), `BR/market-removal-text.ts` (question), `OM/removal-plan.ts`. `PB` has 3,917 lines and only wires them.

- **Route.** `runSelection` (`BH`:254) compares the parsed target with the selection. A marketplace command has a bare name and no `@`, so give it a function of its own.
- **Selection.** A closed union. Phase 5 reads "no plugin" as "several plugins", and `startAgain` (`PB`:1808) then starts a fetch. Every such place must ask for the action.
- **Reload.** From `envelope.needsReload` of any presentation.

**Anti-patterns:** `(removed)` read as "gone" or `(added)` as "new", a second copy of the removal rules, a source inside a command text, a rule on the words of a cause.

## Don't Hand-Roll

| Problem | Use |
| --- | --- |
| who needs a plugin | `buildScopeDeclarationIndex`, `findDependents`, `withoutDisabledHolders`, `pruneOrphans` |
| effective autoupdate | `effectiveMarketplaceAutoupdate` over merged values |
| masking, source equality | `marketplaceSource`, `shownText`, `sourceKey` |

## Common Pitfalls

1. **A new text leaks the source.** The working row and a thrown error are easy to forget. Look for `s3cret` in every captured frame.
2. **No list and no field.** In an empty browser `navigate` and `isOnFirst` have neither. Sign: Enter does nothing.
3. **A repeated Enter** after Add opens the new record, after Remove the next one. The question starts on Cancel for this reason.
4. **The packed page.** With all its actions the pin packs the facts at 60×20 (`tall`, pin:3672). Pi must pack at the same height.
5. **`Cloning via HTTPS: ...`** is a line of the header, no plugin and no cause.

## What must change in the evidence tools (question 10)

`marketplace actions` hides these rows now, `[VERIFIED: scripts/tui-unshipped.mjs:28-36]`:

```text
"    Update marketplace", "    Enable autoupdate", "    Remove marketplace",
"    Bootstrap ^B", "    Add marketplace ^N   Actions ^A   Bootstrap ^B"
```

`Disable autoupdate` is missing there, because `seed` in `tui-reference.mjs` sets `auto: false` everywhere.

| Place | What ends |
| --- | --- |
| `tui-compare.mjs` :480 `stageNoOffers`, :660 `stageLocal`, :692 `stageEmpty` | rules for controls and texts. The self-tests at :2037, :2778, :2908 name Bootstrap |
| `tui-scenarios.mjs` :520 `withoutMarketplaceActions`, :1888 `referenceKeys` | replaced texts and `End Enter` |
| `features/lib/plugin-picker.ts` :304 `pickerControls` | the expression that strips two controls. About 22 steps `shows these controls`, 17 of them in `filters.feature`, then see `Bootstrap ^B` |
| `browse.feature` :10, :23 and four unit tests | the advice to run `marketplace add` after closing |

**Longer routes:** Q1-box (the three rows of the page). P8 gets its 40 offers (`tui-browser-cases.mjs`:331). P9, P15 and P15-mixed get a long Browse list (`02-CASES.md`:428). C8-long can use End (`tui-browser-cases.mjs`:652). E1 gets its control, text and hint. I found no batch case that waits for Bootstrap.

**Fixtures.** Present in `features/lib`: folders, git repositories, https and ssh hosts, the GitHub redirect, a lock holder, layer files. `features/plugin/bootstrap.feature` adds the official marketplace without the network. Missing: autoupdate by configuration and an official marketplace in `seed`, a second catalog version on the pin, seeded results for update, duplicate name and removal, a paste step, a check of all frames for a secret. The pin takes the name from the last folder of the source (pin:2828), so that folder must have the name of its catalog. `file://` is refused, so a git source needs the redirect or the https host.

**Only in Pi:** the rows with "Pi" above, and what Pi loads after Reload.

## Order of work (question 11)

| Plan | Content | Rows |
| --- | --- | --- |
| 1 | Split of the entry, the facts of question 3, the route, Bootstrap on both tabs, controls without records, empty texts | BS1 to BS3, MV1, MV3 |
| 2 | The form Add with its field, a plain add, empty and refused source | AD1 to AD7 |
| 3 | The other results of Add, `onOutcome`, credentials, dependencies, filter, Retry of Add and Bootstrap | AD8 to AD12, BS4 |
| 4 | `Update marketplace`, `Actions` with `Update marketplaces`, one result from many rows, Retry | MU1 to MU7 |
| 5 | Autoupdate for one and for several, Retry | AU1 to AU6 |
| 6 | `removal-plan.ts`, preview, check under the lock, question | RM1, RM2, RM5, RM6, RM9 |
| 7 | What stays, unreadable, partial failure, views after it, Retry | RM3, RM4, RM7, RM8, RM10 |
| 8 | Q1-box and the long lists, one journey, both profiles, `06-CASES.md`, README, changelog, audit | MV2, MV4 |

Each plan removes its part of the entry and leaves the tree green. All change `PB` and `BH`, so they run one after another. 4 and 5 can change places.

Plan 1 is at the limit, because about 22 control steps change. If it grows, move MV1 and MV3 to plan 5, but keep the fix of `readScope` in plan 1. In plan 6 the extraction of `removal-plan.ts` without a change of behavior is its own first task.

## Code Examples

`expectedRemoval` and `RemovalChangedError` are proposed names `[ASSUMED]`.

```typescript
// In runRemoveLockBody, after refuseHeldRemovals and before the first cascade.
if (opts.expectedRemoval) {
  const { layerOnly, removed } = opts.expectedRemoval;
  const isMore = plan.removed.some((key) => !removed.includes(key));
  if (isMore || (layerOnly && !plan.layerOnly)) {
    throw new RemovalChangedError();
  }
}

// In readScope: the values, not the entries.
const base = ownValue(layers.current.marketplaces, name)?.autoupdate;
const local = ownValue(layers.other.marketplaces, name)?.autoupdate;
const autoupdate = effectiveMarketplaceAutoupdate(name, local ?? base);
```

## Assumptions Log

| # | Claim | Section | Risk if wrong |
| --- | --- | --- | --- |
| A1 | `onOutcome`, the source as a value and `removal-plan.ts` pass the boundary and dead-code gates | questions 1, 2, 5 | another place for the seam |
| A2 | The reason of an unreadable catalog reaches the entry without a second read | question 3 | one more read, or a general sentence |

## Open Questions (RESOLVED)

The orchestrator answered all three under "Decided after research" in `06-CONTEXT.md`. The user did not rule on them, so they are among the points for the user's acceptance at the end of the phase.

1. **What does the page offer for a record that no configuration declares?**
   - What we know: it exists for a needed dependency. Update works, Autoupdate is refused, Remove changes nothing.
   - What's unclear: no decision covers it.
   - Recommendation: `Configuration: none`, no Autoupdate. Remove opens a question that names what holds the record. It offers the button only when nothing does.
   - RESOLVED: entry [Undeclared record].
2. **Does the form trim blanks around a source?**
   - What we know: the command refuses `" /m/tools "`, and the pin sends the text as it is.
   - What's unclear: D-10 says one argument. A paste often brings a blank.
   - Recommendation: trim both ends before the command, and keep the text in the field.
   - RESOLVED: entry [Source text].
3. **Is it enough that Remove gives only a reason for some unreadable catalogs?**
   - What we know: the command refuses, and Update cannot help when a folder is gone. The user must bring it back or run `reset`.
   - What's unclear: D-08 says that Remove repairs such a marketplace.
   - Recommendation: accept it here. A change of the typed command is work of its own.
   - RESOLVED: entry [Unreadable catalog].

## Decisions to revisit

- `already up to date` where the prototype says `Updated` (its text).
- No count while several marketplaces update (a callback in `updateAllMarketplaces`).
- Bulk Autoupdate counts values that apply (count the written entries).
- A changed list of needy plugins does not refuse a removal (refuse it too).
- `{duplicate name}` has no Retry (offer it).
- Lost content after an update with autoupdate has the mark ✓ (a warning).
- `Cloning via ...` shows only in the message of a failure (always).

## Environment Availability

| Dependency | Required by | Available | Version | Fallback |
| --- | --- | --- | --- | --- |
| Node, git | everything | yes | 26.15.1, 2.56.1 | none |
| Companions in `node_modules/.cache/optional-peers` | both MCP profiles | not checked | | `scripts/install-test-peers.mjs`, needs the network |

## Validation Architecture

### Test Framework

| Property | Value |
| --- | --- |
| Framework | `node:test`, cucumber-js in a real Pi terminal, comparison with the pin |
| Config file | `cucumber.json`, `package.json`, `scripts/tui-*.mjs` |
| Quick run command | `npm run test:coverage:direct -- test/edge/browser/<module>.test.ts` |
| Full suite command | `npm run check` |

Scenarios: `npm run test:cucumber:profile -- --profile adapter features/plugin/tui --name '<title>'`, and `node scripts/tui-scenarios.mjs '^<title>'` on the pin. Comparison: `node scripts/tui-compare.mjs --case <ID>`.

### Phase Requirements → Test Map

| Req ID | Behavior | Test type | File | Exists? |
| --- | --- | --- | --- | --- |
| PBM-01 | Local without a value does not hide Base | unit | `browse.test.ts` | extend, plan 1 |
| PBM-01 | page, search, unreadable catalog | scenario | `marketplace.feature` | plan 1 |
| PBM-02 | each outcome has its text and mark | unit table | `market-outcome.test.ts` | plans 2 to 4 |
| PBM-02 | refused, corrected, added. Cursor, scope, search, filter | scenario with disk, comparison | `add-marketplace.feature` | plan 2 |
| PBM-02 | the source arrives unchanged: blanks, quotes, `~`, `--x` | unit | `handlers/marketplace/add.test.ts` | extend, plan 3 |
| PBM-02 | no frame, message or command holds the secret | scenario, architecture | `add-marketplace.feature`, `no-credential-leak.test.ts` | plan 3 |
| PBM-03 | once, also after a stale Retry | scenario with disk | `tui/bootstrap.feature` | plans 1, 3 |
| PBM-04 | many notifications, none, a missing record | unit table | `market-outcome.test.ts` | plan 4 |
| PBM-04 | one unreachable, plugins move | scenario with disk | `update-marketplace.feature` | plan 4 |
| PBM-05 | counts for scope × configuration × values | unit table | `market-forms.test.ts` | plan 5 |
| PBM-05 | the four files after each action | scenario with disk | `marketplace-autoupdate.feature` | plan 5 |
| PBM-06 | question and command agree. One plugin more: no byte changes | unit, scenario | `removal-plan.test.ts`, `remove.test.ts`, `remove-marketplace.feature` | plan 6 |
| PBM-06 | rows, checks, filter and Retry of a removed name | unit, scenario | `plugin-browser.test.ts`, `remove-marketplace.feature` | plan 7 |
| PBN-07 | the rules of Source, one ring for both fields, paste | unit table, comparison | `text-editor.test.ts`, `text-editing.feature` | extend, plan 2 |

### Sampling Rate

- **Per task commit:** direct coverage of the changed pairs and the scenarios of the area. The hook runs `npm run check:commit`.
- **Per wave merge:** `npm run check:merge` and the comparison cases of the area at 60×20, 80×24 and 100×32.
- **Phase gate:** `npm run check`, both profiles over `features/plugin/tui`, `tui-scenarios.mjs`, `tui-compare.mjs --all` and `--self-test`, `tui-browser-cases.mjs --test-audit` and `--audit-cases`, `npm run test:tui`, all on one tree.

### Wave 0 Gaps

- [ ] the split of the entry, and self-tests that name an entry that stays
- [ ] the new modules with their tests, the fixtures and steps of question 10
- [ ] the new feature files and `06-CASES.md`

## Security Domain

`security_enforcement` is not in `.planning/config.json`, so it counts as enabled.

| ASVS category | Applies | Standard control |
| --- | --- | --- |
| V2, V3, V6 | no | git never asks |
| V4 Access control | yes | both gates, the expectation under the lock |
| V5 Input validation | yes | `parseAddableSource`, `typedText`, the source as a value |
| V7 Errors and logging | yes | `shownText` before storage |

| Pattern | STRIDE | Standard mitigation |
| --- | --- | --- |
| a credential shows in a result, a message or the working row | Information disclosure | mask each new text, a test over all frames |
| a source that starts with `--` changes the command | Tampering | the source as a value |
| a paste submits, or moves the terminal | Tampering | `typedText`, `clean` |
| more is removed than the question named | Tampering | the expectation |
| a catalog has control characters in a name | Spoofing | `clean`, `isTypable` |
| an update installs new content unasked | Elevation | the user turned autoupdate on. The result names it |

## Sources

- **Primary (HIGH):** the files named above, read on 2026-12-26. Seven runs of the typed commands in temporary homes, with local folders and `file://` repositories. Scripts and output: `/var/tmp/pbt/p6-research` (`add`, `gh`, `upd`, `rem`, `edge`, `edge2`, `needy`)
- **Secondary (MEDIUM):** plans 05-02, 05-06, 05-07 and 05-08 for what is not built yet, and the case records of Phases 1 to 4

## Metadata

**Not verified by a run:** a removal that fails in part, a record that goes during its update, a sign-in, the repair of a clone, a failure in the second scope, the autoupdate bug on the page itself, the pin, the evidence tools, and the https and ssh hosts of the harness.

**Research date:** 2026-12-26. **Valid until:** the end of Phase 5 for line numbers. For the rest, the first change of a marketplace command, or 30 days.
