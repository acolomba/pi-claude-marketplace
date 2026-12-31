# Phase 5: Installed Plugin Management - Research

**Researched:** 2026-12-26
**Domain:** Enable, Disable, Update, Reinstall, Uninstall and Prune in the plugin browser, over the typed commands
**Confidence:** HIGH for the typed commands and the prototype, MEDIUM for the proposed seams and plan sizes

Marks: `[VERIFIED: path:lines]` was read in the code. `[RUN]` was observed in this session with the typed commands in a temporary home. `[ASSUMED]` is a proposal or a guess. No scenario, comparison or test was run.

Path prefixes: `OP` = `extensions/pi-claude-marketplace/orchestrators/plugin`, `ED` = `extensions/pi-claude-marketplace/edge`, `PB` = `ED/browser/plugin-browser.ts`, `BR` = `ED/handlers/plugin/browse.ts`, `PT` = `.planning/spikes/029-plugin-browser-terminal/terminal.mjs` (the pin).

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

The IDs D-01 to D-24 are local to this file. Do not cite them in source, tests or commit messages: PROJECT.md uses similar IDs for other decisions.

#### Every operation
- **D-01:** Each operation is the typed command, with its own locks, rollback and checks. The browser adds no second way to change an installation. What a form shows is information, and the command decides again.
- **D-02:** Forms on a record act on that record's scope and offer only the configurations that declare it (TUI-S50, S51, S76). A form without a choice or a warning does not show (TUI-S37).
- **D-03:** Results follow the outcome of the command: a refusal is an error, nothing to do is a success, and a result says what is true now (TUI-S48, S56, S62). Every plugin that a bulk operation leaves out is named or counted.

#### Enable and Disable
- **D-04:** Space on Installed and the detail action write the configuration that decides the state (TUI-S31, S68). If Local still overrides Base after the change, the result says so and names Local.
- **D-05:** The installed record shows its effective state and the overriding configuration when there is one. Info of an installed plugin names its dependencies and the installed plugins that need it, so the effect of Disable is visible before it runs. The typed command decides whether a dependent blocks it, and the browser shows that reason and those names.

#### Update
- **D-06:** `Update now` opens a form with Partial, Map model, Info and `Update`. It opens on `Update` when no Partial is needed (TUI-S70). The form names the installed and the offered version when both are known without the network.
- **D-07:** An update that would leave parts out, without consent, changes nothing. The result names the plugin and points to Info, which lists what it omits. Consent covers what was shown, as in Phase 4: if the omissions changed since, the form asks again.
- **D-08:** `Update plugins` on Installed and on a marketplace's page is one typed command for the chosen scopes and `All` or `Local only` (TUI-S64, S77, S118). It moves what it can, and names what needs Partial, is held by a dependent's version range, is disabled or failed.
- **D-09:** An update of a disabled plugin records the version and installs nothing. The result says that.
- **D-10:** Opening a form never uses the network. `Update` may, as the typed command does.

#### Reinstall
- **D-11:** `Reinstall` opens a form with `Keep data` and the sentence that the plugin's saved data is deleted without it. This is a reviewed difference: the prototype reinstalls at once and knows no Keep data (D-RG17-17).
- **D-12:** `Keep data` starts off, as in the typed command and in the Uninstall form. The form opens on `Keep data`, so a second Enter toggles a choice and deletes nothing.
- **D-13:** `Reinstall plugins` has the same choice beside scope and `All` or `Local only`. A disabled plugin offers no Reinstall, and a bulk run names the disabled ones that it left alone.
- **D-14:** The result names both versions when they differ, the content that was left out, and `Data kept.` when it was.

#### Uninstall
- **D-15:** The form has `Keep data` (off) and `Prune unused dependencies` (on, TUI-S06), and the question starts on Cancel. Neither row shows while the other configuration still declares the plugin, because then nothing is uninstalled or deleted.
- **D-16:** The question names from the present records: what will be uninstalled, which unused dependencies Prune takes with it, which installed plugins need this one and are disabled on the next load, what is retained, and whether data is deleted. The lists come before the general sentences (TUI-S73).
- **D-17:** Confirming removes nothing that the question did not name. If more would go than the question said, the command refuses before any change, and the browser shows a fresh question. If less would go, it proceeds.
- **D-18:** Retry of a removal always asks again, with a fresh preview and Cancel selected (TUI-S107).

#### Prune
- **D-19:** `Prune unused dependencies` has a scope, `Dry run` (off, as in the prototype) and its action. A dry run changes nothing and names what would go.
- **D-20:** The command recomputes what is eligible under its lock. Explicit installations and dependencies of disabled plugins stay. When a prune removes something, a reload is due. After a dry run none is.

#### While it runs
- **D-21:** Update, Reinstall, Uninstall and Prune have no Cancel, because each changes files under a lock. Closing the browser lets them finish, and Messages has the result. The time limit of git ends a host that does not answer.
- **D-22:** Retry of Update and Reinstall repeats the same target, scope, configuration and options. After a bulk run it covers only what can still change. A plugin that needs Partial has no Retry, because it would be refused again.

#### Evidence
- **D-23:** The entries `plugin updates` and `removal options` of `scripts/tui-unshipped.mjs`, and the spacing rule of Z5-journey, end in this phase. The routes H1, H5, J1, J2, J3, Q1 and Q3 stop early because of them. Extend them to their full length.
- **D-24:** The prototype changes invented records at once. Locks, rollback, data on disk, dependency protection and closing are proved in Pi only, and `05-CASES.md` says so.

#### Decided autonomously
- [Keep data] Q: "Does Keep data start on or off for Reinstall?" → Selected: "Off, with the warning beside it and the cursor on it." — One rule for the typed command, Uninstall and Reinstall. Alternative: on, which is safer but differs from the command.
- [Reinstall form] Q: "Must Reinstall of one plugin ask at all?" → Selected: "Yes, always the form." — It deletes data, and the browser cannot say that a plugin has none without reading its folder.
- [Changed preview] Q: "What if another Pi made more dependencies unused meanwhile?" → Selected: "Refuse and show the new question." — A question that names five plugins must not remove six.
- [Bulk] Q: "One command or one for each plugin?" → Selected: "One typed command." — Update and Reinstall already work on a marketplace or a scope, in the right order of dependencies.
- [Cancel] Q: "Can an update be stopped?" → Selected: "No." — This follows the rule of Phase 3. Alternative: a stop between two plugins, which the typed command has no place for.
- [Dependents] Q: "Where does the user see what Disable affects?" → Selected: "In Info and in the refusal." — No question before a Space toggle, as TUI-S31 wants.

### Claude's Discretion
Module layout, the exact words where the prototype has none, and how the browser learns versions, dependents and prune candidates without the network. List what a maintainer may want to revisit in each SUMMARY under "Decisions to revisit".

### Deferred Ideas (OUT OF SCOPE)
- A stop between two plugins of a bulk update. The typed command has no place for it.
- Update marketplace, Autoupdate and Remove marketplace: Phase 6.
- `info --fetch` that reads a plugin's own dependencies after the download (IN-08 of Phase 4).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research support |
| --- | --- | --- |
| PBL-06 | Space and the detail action enable or disable the intended installed record. Users see the effective state, including any overriding layer and dependency consequences | question 7, rows E30 to E36 |
| PBL-07 | Update and Reinstall target one plugin, a marketplace or the selected scopes and configurations. Honor options, disabled records, partial upgrades, skipped work and version changes. Reinstall offers Keep data | questions 1 to 3, 5, 6, 8, rows U30 to U40, R30 to R34, B1 to B9 |
| PBL-08 | Uninstall previews the actual consequences, offers Keep data when relevant and starts with Prune checked. Cancel has focus. What is still required remains | questions 4, 5, rows N30 to N38 |
| PBL-09 | Prune supports a scoped dry run and execution. Only eligible orphans disappear | question 4, rows P30 to P34 |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

- Upstream parity is the default. The typed commands carry it.
- Output only through the notification chokepoint. The browser reads it with `captureTuiPresentations`. No `console.*`.
- NFR-5: `list`, `info` without `--fetch`, `uninstall` and a prune use no network. NFR-1, NFR-10: atomic writes inside the allowed roots. NFR-2: no fix needs a Pi restart.
- Each source file has a paired test with 100% direct coverage. ESLint cognitive complexity 15, fallow cyclomatic 20, no clone groups. `npm run check` runs at the end of the phase.
- A visible change ships with a scenario that fails without it.
- Comments and test titles cite durable IDs only (`PBL-08`, `TUI-S73`). Commits use scope `browser`, no `--no-verify`, no rebase. Each `SUMMARY.md` has `## Threat Flags`.

## Summary

The typed commands already do all of the work. The browser lacks wiring (update, reinstall and prune are not among its handlers), forms, a reader for rows of several plugins, and three facts: the offered version of an installed plugin, the plugins that need it, and the dependencies that a prune would take. Existing code can read all three offline.

Three gaps need a small change in a command. A bulk update stops at its first thrown failure and does not name what it never reached. `update --partial` syncs the marketplace first, so it can accept omissions that the form never showed. `RemovalExpectation` compares the prune choice, but not the plugins that Prune would take.

The largest design risk is `Reinstall plugins`. By TUI-S118 it opens on `All`, where Enter runs at once. With Keep data off, two presses would delete the saved data of every plugin.

**Primary recommendation:** eight plans, one after the other: a shared base, Uninstall, Enable and Disable, Update of one, Reinstall of one, bulk Update, bulk Reinstall with Prune, then Retry and the full evidence.

## Findings that touch a decision in CONTEXT.md

| # | Decision | Finding | Recommendation |
| --- | --- | --- | --- |
| F1 | D-04 | "Local still overrides Base after the change" is never a success. The command refuses and writes nothing: `disabled in local layer`, `enabled in local layer` `[VERIFIED: OP/enable-disable.ts:1812-1820]` | Reword: the result is the refusal, and it names Local. It comes when the user picks Base in the form (`PB` 1385-1390), or after another Pi's change. Space avoids it (`BR` 181-192) |
| F2 | D-05 | Info shows `dependencies`, but not who needs the plugin (`ED/browser/info-rows.ts:215-228`) | The browser's Info gets `Required by: a@m, b@m (disabled)`, same scope only |
| F3 | D-06 | List rows have only the installed version, and `partially-installed` and `disabled` hide a newer one `[RUN]` | Read the offer with `info` and `offerOnly` when the form opens |
| F4 | D-06, D-10 | The offered version is what the last sync knows. `Update` can land another one `[RUN]` | Show it as offered, not as promised. The result has the true one |
| F5 | D-07 | The sync inside the command can overtake consent `[RUN]` | An expectation for update, checked before the swap (question 3) |
| F6 | D-03, D-08 | An aborted bulk update names nobody that it did not reach `[RUN]` | A progress callback in the command, as `fetch` has (question 6) |
| F7 | D-12, D-13 | TUI-S118 opens a bulk form on `All`, where Enter runs | `Reinstall plugins` opens on `Keep data`, as a reviewed difference |
| F8 | D-14 | `reinstall` never needs consent (`partial: true`, `OP/reinstall-flow.ts:449`). It moved v1.0.0 to v2.0.0 and left a hook out `[RUN]` | The form says so when the offer omits parts. The command keeps its rule |
| F9 | D-15, D-16 | A dependency that no configuration declares cannot be uninstalled while an enabled plugin needs it: `failed {dependents remain}`, `Uninstall top@tools first, then lib@tools.` `[RUN]` | The question gives the reason and has no Uninstall button |
| F10 | D-17 | `RemovalExpectation` has no list of prune members `[VERIFIED: OP/uninstall.ts:204-214]` | Add the confirmed keys (question 4) |
| F11 | D-19 | Prune takes one scope and always deletes the data of what it removes `[VERIFIED: OP/prune.ts:236,312]` | Project and User, no All. The form says that saved data is deleted |
| F12 | D-22 | It does not mention Prune | Retry repeats scope and Dry run. The command recomputes |
| F13 | D-23 | `seed` publishes each marketplace once, so no comparison can show an update today | A step that publishes a newer version (question 10) |

## Architectural Responsibility Map

| Capability | Primary tier | Secondary tier | Rationale |
| --- | --- | --- | --- |
| Changes, locks, rollback, data | Orchestrators | Transaction | D-01 |
| Orphans, dependents | Domain, `dependency-orphans.ts` | `OP/dependency-index.ts` | one rule for question and command |
| Refusal when confirmed facts changed | Orchestrators, under the lock | Edge passes the expectation | only the lock makes it safe |
| Gates, arguments, capture of rows | Edge handler (`BR`) | none | ISO-01, GEN-03 |
| Forms, questions, texts, Retry | Browser modules | `BrowserSession` for messages and work | no disk, no git |

## Standard Stack

Nothing new. Core: `@earendil-works/pi-tui` and `@earendil-works/pi-coding-agent` (overlay, input, host), `node:test` with `strong-mock`, `@cucumber/cucumber`, all as installed. Supporting: the modules in `ED/browser/`. **Installation:** none.

## Package Legitimacy Audit

No package is installed, so the check was not run. Removed ([SLOP]): none. Flagged ([SUS]): none.

## Outcomes of the typed commands (question 1)

Quoted from runs unless a line is named.

### Update

| Case | Presentation | Severity, reload | On disk |
| --- | --- | --- | --- |
| No newer version | one: `skipped {up-to-date}`. Bulk: only the text `Plugin update: nothing to update` `[RUN]` | info, no | unchanged |
| Newer | `updated`, from and to `[RUN]`. Same version: commits instead (`OP/update-cascade.ts:65-170`) | info, yes | new files and record |
| Needs Partial | `partially-upgradable {unsupported hooks}` `[RUN]` | warning, info in bulk, no | unchanged |
| With `--partial` | `partially-installed {unsupported hooks}`, from and to `[RUN]` | info, yes | the supported part |
| Held by a dependent | `skipped {dependents constrain}`, cause `version 2.0.0 falls outside what the combined range admits (^1.0.0) -- required by "four@bbb"` `[RUN]` | warning, no | unchanged |
| Disabled | `skipped {already disabled}`, without a version `[RUN]` | info, no | record has the new version, nothing installed (`OP/update-preflight.ts:892-1010`) |
| Disabled or partially installed, newer omits parts | `partially-upgradable`: consent is needed again `[RUN]` | warning, no | unchanged |
| Gone from the catalog | `skipped {not in manifest}` (`OP/update-preflight.ts:762-798`) | not observed | unchanged |
| Plugin folder missing | `failed {source missing}`. The bulk run goes on `[RUN]` | error | unchanged |
| State file unreadable | a row `(update)`, `failed {unreadable manifest}` `[RUN]` | error | unchanged |
| Lock held, or marketplace unreachable (git marketplace) | `failed {lock held}` or `failed {source missing}` on a row named after the **marketplace**, also for one plugin `[RUN]` | error | unchanged |
| Failure in the swap | `failed {rollback partial}`, with a hint to reinstall with `--keep-data` (`OP/update-swap.ts:1584`) | error | mixed. Reinstall repairs it |

`resultFor` looks for the plugin's own name (`BR` 598-608). The new reader must also take a failure on the marketplace's name, `(update)`, `(reinstall)` or `(prune)` as the failure of the target.

### Reinstall

| Case | Presentation | On disk |
| --- | --- | --- |
| Success | `reinstalled`, from and to when they differ. `{data kept}` with the flag `[RUN]` | files replaced, data folder deleted or kept |
| Omits parts | `reinstalled {unsupported hooks}`. Warning when this drops something new `[RUN]` | the supported part |
| Disabled, held | `skipped {already disabled}`, `skipped {dependents constrain}` `[RUN]` | unchanged |
| Lock held, bulk | one `failed {lock held}` row for **each** plugin `[RUN]` | unchanged |
| Unreadable catalog of any marketplace in the scope | `failed {unreadable}`, cause `cannot read the dependencies of lib@bbb: its marketplace manifest is invalid` `[RUN]` | unchanged |
| No targets | the text `(no marketplaces)` `[RUN]` | unchanged |

Reinstall does no marketplace sync and works offline when the files are there (`OP/reinstall-flow.ts:229-241`) `[RUN]`.

### Uninstall, Prune, Disable

| Case | Presentation |
| --- | --- |
| Uninstall `--prune --keep-data` | `uninstalled {data kept}`, `uninstalled {dependency pruned, data kept}`, reload `[RUN]` |
| Another configuration declares it | `skipped {still installed in local layer}` or `{still installed in base layer}` (`BR` 296-298) |
| Unreadable catalog in the scope | Uninstall, Disable, Prune and dry run: `failed {unreadable}`, cause names the declarer, no change `[RUN]` |
| Plugin gone | `failed {not installed}` `[RUN]` |
| State file unreadable | Uninstall throws without a row `[RUN]`. The browser shows `Command failed unexpectedly.` (`PB` 2213-2216) |
| Prune | `uninstalled {dependency pruned}`, reload. Dry run: `will uninstall {dependency pruned}`, no reload, no lock `[RUN]` |
| Prune, nothing to do | `Nothing to prune in user scope: no orphaned dependency installs were found.` `[RUN]` |
| Disable, needed by an enabled plugin | `failed {dependents remain}`, cause `Disable top@tools first, then lib@tools.` `[RUN]` |

**The notification alone cannot tell apart** a plugin that a bulk update did not reach, one that was up to date, and one that was no target. A data folder that could not be deleted is not shown at all (`OP/uninstall.ts:1334-1389`).

## What a form may show without the network (question 2)

| Fact | Source | Unknown when |
| --- | --- | --- |
| Installed version, status, configurations | list row, `pluginLayer` (`BR` 159-192) | never |
| Offered version, omissions | `pluginInfo` with `offerOnly: true`, which leaves the record out `[VERIFIED: OP/info.ts:187-188,3980]`. It gave `v2.0.0 (partially-available) {unsupported hooks}` for an installed, a partially installed and a disabled plugin `[RUN]` | the plugin left the catalog, or a git plugin has no local copy |
| That there is no newer version | none. A git marketplace that moved still reads `installed` `[RUN]` | always. So `Update now` is always there, as in the pin |
| Who needs the plugin, and which are enabled | `buildScopeDeclarationIndex` (`OP/dependency-index.ts:465`), `findDependents` (`domain/dependency-orphans.ts:45`), `withoutDisabledHolders` (`OP/dependency-index.ts:552`) | a catalog in the scope is unreadable: say so, never an empty list |
| What Prune would take | `pruneOrphans` (`domain/dependency-orphans.ts:113`) | as above |
| Whether there is saved data | not read (decided) | always |

Info has two meanings. On the plugin page it describes the **installation**, `v1.0.0 (installed)` `[RUN]`. In the Update form it must describe the **offer**, because the result says that Info lists what an update omits. A version that starts with `hash-` stands for none: do not show it (`BR` 836).

## Update and the network (question 3)

`update` syncs each marketplace of its targets once, before the first plugin of it, also for one plugin `[VERIFIED: OP/update-flow.ts:555-558]`. Folders and hosted catalogs are not synced. A git plugin also refreshes its own mirror.

- `[RUN]`: the form could know v2.0.0 with one unsupported hook, the repository had moved to v2.1.0 with two, and `update --partial` installed v2.1.0 without asking.
- Without `--partial` the command is safe. It declines, changes nothing, and the local catalog is fresh `[RUN]`. The browser reads the offer again and stays on the form, as for an install.

**Recommended seam** `[ASSUMED]`: `UpdatePluginsOptions` gets an optional `confirmed` with the version and reasons that the form showed, passed as an extra handler argument like `RemovalExpectation`. Check it in `preparePluginUpdate`, after `resolvePinnedUpdateCandidate` (`OP/update-preflight.ts:1264-1300`) and before any swap. `expectVersion` (lines 1075-1084) is the precedent in the same place. When the candidate omits something and differs from `confirmed`, return the existing decline (`partialUpgradable: true`, lines 651-656). The browser reads the offer, clears Partial and says `The offer changed. Check it again.`

Reasons are coarse: one or two hooks both read `unsupported hooks` `[RUN]`. So also compare the whole offer before the command, as `checkOffer` does (`BR` 784-815). What remains is a change during the sync with an equal version and equal reasons: a known limit.

- A dependency settle runs before the swap (`OP/materialize-latest.ts:118`), so an update can install or enable other plugins. The result names each.
- An update without Map model writes agents without it, whatever the installation used (`OP/update-swap.ts:532`). The box starts empty, as the command does.
- Bulk `--partial` is consent for plugins that no form lists. The pin has the box, so keep it. The result says what each plugin leaves out.

## Removal and prune candidates (question 4)

`RemovalExpectation` holds `marketplace`, `plugin`, `scope`, `local`, `declared`, `retainedBy`, `keepData` and `prune`. It is compared as a whole under the lock, before any change `[VERIFIED: OP/uninstall.ts:204-214,578-595]`. A difference throws `"concurrently updated"`, `"Uninstall preview changed. Review it again."`

For D-17:

1. Add the optional keys that the question named. Keep them out of the deep comparison, because fewer is fine.
2. Check them in `decideRemoval` after `readDeclarers` (lines 611-615), before the cascade at line 1700, with the call that the sweep starts from (lines 1743-1752). An unconfirmed key throws the same refusal.
3. The question takes its list from the same functions.

**New reader** `[ASSUMED]`: `OP/removal-preview.ts` reads one scope with `loadState` and the index. For one plugin it returns enabled dependents, disabled dependents and prune members, or the declarer that it cannot read. `BR` calls it when a question or Info opens. It does not belong in `readScope`, which runs after every operation. On an unreadable declarer the question says so and has no Uninstall button, because the command would refuse too `[RUN]`.

Rules:

- Only records with provenance `dependency` go. The sweep covers the whole scope and repeats, so an orphan left by an earlier uninstall goes too. The question lists it.
- A disabled plugin holds its dependencies against Prune `[RUN]`. For blocking and for "disabled on the next load", only enabled dependents count.
- The other scope is never consulted.
- Dependents that changed since the question are not removed, so do not refuse for them.
- A sweep member that fails keeps its record and what it holds.

## Keep data (question 5)

The folder is `locations.pluginDataDir(marketplace, plugin)`. `[RUN]`: gone after `reinstall`, there after `reinstall --keep-data`.

- Reinstall deletes it only after a success (`OP/reinstall-flow.ts:336-337,487-503`). A failure or a skip keeps it.
- Uninstall deletes it after the save, with one choice for the plugin and its pruned dependencies (`OP/uninstall.ts:1748`). Prune always deletes it. Update never touches it.
- A deletion that fails is only a debug line. So say `Data kept.` when it was kept, and nothing otherwise.

## The forms (question 6)

Order and texts are from the pin (`PT` 1502-1587 and 1608-1618).

| Form | Rows in order | Opens on | Command |
| --- | --- | --- | --- |
| Update of one | `Scope: …`; the configuration, a choice when both declare it; `[ ] Partial (omit unsupported components)`; `[ ] Map model (Claude to Pi)`; `Info`; `Update` | `Update`, or Partial when needed | `update p@m --scope s [--local] [--partial] [--map-model]` |
| Reinstall of one, not in the pin | scope; configuration; `[ ] Keep data`; the sentence; `Reinstall` | `Keep data` | `reinstall p@m --scope s [--local] [--keep-data]` |
| Uninstall | scope; configuration; `[ ] Keep data`; `[x] Prune unused dependencies`; `Uninstall` | as today | `uninstall p@m --scope s [--local] [--keep-data] [--prune]` |
| Update plugins, Installed | heading `Scope`; `All`, `Project`, `User`, which are the actions; blank; `Configurations: (x) All  ( ) Local only`; Partial; Map model | `All` | `update [--scope s] [--local] …` |
| Update plugins, marketplace | `Scope: …`; Configurations; Partial; Map model; `Update` | `Update` | `update @m --scope s …` |
| Reinstall plugins, both places | as the two above, with `[ ] Keep data` and the sentence instead of Partial and Map model | `Keep data` (F7) | `reinstall [@m] [--scope s] [--local] [--keep-data]` |
| Prune | Project or User; `[ ] Dry run`; `Prune` | the action | `prune --scope s [--dry-run]` |

- **One command for both scopes:** yes for update and reinstall: without `--scope` they take both, project first (`OP/update-flow.ts:1486-1584`). No for prune: it takes user (`OP/prune.ts:236`).
- **`--local`** names the declaring configuration of one plugin. In a bulk run it keeps the plugins that Local declares and the undeclared dependencies that they need (`OP/shared.ts:1006-1080`).
- `perform` asserts a plugin (`BR` 871). `targetOf` already knows marketplace and `all` (`BR` 231-244). Test `update --scope user` through `runSelection` first.
- **Actions `^A` on Installed** shows whenever something is installed: `Update plugins`, `Fetch plugins` (with a source), `Reinstall plugins`, `Prune unused dependencies`. `leaveForm` (`PB` 2343-2345) must close it only when it has no row.
- **Marketplace page:** `Update plugins`, `Fetch plugins`, `Reinstall plugins`, the first and last when something of it is installed. **Plugin page:** Enable or Disable, `Update now`, `Reinstall` (not when disabled), `Uninstall`, `Install in X scope`, `Fetch`, `Info`.

### Which plugins did a bulk run leave out

An abort gives one failure row, then a second cascade with what was done `[VERIFIED: OP/update-flow.ts:559-592,618-647,669-680,909-929]`. `[RUN]`: with `aaa` unreachable, an update of the scope said only that `aaa` failed. `four` and `lib` of `bbb` had updates, were not tried and were not named.

Recommended seam `[ASSUMED]`: `updatePluginsWith` gets an optional `onProgress`. It reports the targets after `enumerateTargets` (line 514) and each finished target at line 682, as `FetchProgress` does for a fetch (`BR` 703-726). Then the result can say `Not started: four@bbb, lib@bbb.`, the work row can count, and Retry knows what is left. Comparing the lists before and after cannot tell "not reached" from "up to date". Reinstall needs no seam: it reports each target and goes on after a failure (`OP/reinstall-flow.ts:586-607`) `[RUN]`.

## Enable and Disable (question 7)

**Done:** Space and the detail action, the deciding configuration (`BR` 181-192, `PB` 440-446), the form when both declare it, results that name the configuration (`PB` 2219-2222), rows of other plugins as notes.

**Missing:**

- The effective state and what decides it on the page, such as `Disabled by Local.` `pluginLayer` knows both.
- The refusal text when Local overrides (F1). The pin has `X stays disabled: Local disables it. Choose Local to enable it.` (`PT` 2502). No scenario covers it today.
- `Required by` in Info, from the removal preview.
- The names in a refusal. `changeFailure` (`BR` 516-537) puts causes behind `See Messages.` The result must show `Disable top@tools first, then lib@tools.` at once.

## Results, Messages and Retry (question 8)

Texts are from the pin (`PT` 2502, 2600-3222), new ones are marked. `X` has its scope when both scopes hold the name.

| Case | Text | Mark, Retry |
| --- | --- | --- |
| updated | `Updated X.` New: `Updated X: v1.0.0 → v2.0.0.` | ✓ |
| up to date | `X is already up to date.`, `The plugins of M are already up to date.`, `Already up to date.` | ✓ |
| needs Partial | `X needs Partial. Info lists what it omits.` | ⊘, no Retry |
| disabled | `X is disabled: version V recorded, nothing installed.` | ✓ |
| held | New: `X stays at v1.0.0.` with the cause | ⊘, no Retry |
| bulk | `Updated N plugins[ of M][ in scope].` ` Needs Partial: a.` ` Disabled, not installed: b.` New: ` Held: c.` ` Failed: d.` ` Not started: e.` | ⊘ when one failed, is held or was not started |
| nothing installed | `Nothing to update: no plugins are installed in either scope.` | ✓ |
| reinstalled | `Reinstalled X: v1 → v2.` ` Unsupported content left out; see Info.` New: ` Data kept.` | ✓ |
| reinstall, disabled | ` Disabled, not reinstalled: a.`, `Every installed plugin is disabled: nothing reinstalled.` | ✓ |
| uninstalled | `Uninstalled X.` New: ` Pruned: a@m.` | ✓ |
| other configuration | `X stays installed: uninstall it from Local too.` | ⊘, no Retry |
| prune | `Pruned 1 unused dependency: a@m`, `Would prune 2 unused dependencies: a@m, b@m`, `No unused dependencies to prune.` | ✓ |
| failure | `Update failed for X: source missing.` `See Messages.` | ⊘, Retry |

- **Version of a disabled record:** not in the row. Read it from the refreshed list. The row is the same when nothing moved.
- **See Messages:** two rows of result, then the hint (TUI-S61). Causes, all names and the commands are in the message.
- **Retry of one:** same target, scope, configuration and options. The record must still be declared there, and enabled for a reinstall (`PT` 1286-1299). With Partial, the offer must equal the confirmed one, as `isSameOffer` checks (`ED/browser/retry.ts:108-121`). If not, open the form.
- **Retry of a bulk run:** failed and not started only. No command takes a list, so run one `update p@m` for each, as the batch install does. When a marketplace failed and nothing was done, repeat the bulk command.
- **Half-failed update:** Retry repeats the update. The message keeps the hint of the command.
- **Uninstall:** `askAgain` (`PB` 1905-1911) opens the question, keeps the two choices and reads all facts again. **Prune:** F12.

## Races (question 9)

| Race | Rule |
| --- | --- |
| Lock held by another Pi | failure with Retry, no waiting |
| Plugin uninstalled meanwhile | failure without Retry, refresh, back to the list |
| Plugin updated meanwhile | `up-to-date`, show the refreshed version |
| Record changed during the swap | `concurrently updated`: failure with Retry |
| More unused dependencies than named | refuse before any change, fresh question, Cancel selected |
| Fewer | proceed. The result names what went |
| The other configuration now declares it | `retainedBy` differs, the present check refuses |
| Enabled state changed before Space | the refusal or skip of the command, refresh |
| Repository moved after the form opened | without Partial the command decides. With Partial: F5 |
| Browser closed, or a second one opened | the session keeps the work, the message and the reload note (`PB` 2351-2355). The second browser shows the work and refuses another operation |
| Refresh fails after a success | the success stays, the list says that it is old |
| A read of offer or preview never ends | it blocks neither a later read nor an exit |

## Inventory of prototype behavior

Numbers start at 30 where a letter has cases already. `B` is new. (D) is a reviewed difference from the pin. Proof: C comparison, S scenario, P Pi only.

| ID | Behavior | Proof | Plan |
| --- | --- | --- | --- |
| E30 | The page shows the effective state and what decides it | S, C | 3 |
| E31 | Space writes the deciding configuration, both ways, one and two configurations | S | 3 |
| E32 | Refusal because Local overrides: Base picked in the form | S, C | 3 |
| E33 | Info names dependencies and `Required by` (D) | S | 3 |
| E34 | A dependent blocks Disable, names in the result | S | 3 |
| E35 | Enable brings disabled dependencies back, all named | S | 3 |
| E36 | Unreadable catalog: Info says so, Disable refuses | P | 3 |
| U30 | `Update now` on every installed plugin | C | 4 |
| U31 | The form: rows, opening row with and without Partial | C, 3 sizes | 4 |
| U32 | Installed, offered and unknown version (D) | S | 4 |
| U33 | Info in the form shows the offer | S | 4 |
| U34 | Updated, also with the same version | S | 4 |
| U35 | Up to date | C | 4 |
| U36 | Needs Partial: nothing changes, form stays | S, C | 4 |
| U37 | With Partial: omissions named | S | 4 |
| U38 | Offer changed after consent: nothing changes, asked again | P | 4 |
| U39 | Disabled: version recorded, nothing installed | C, P | 4 |
| U40 | Held by a dependent's range | P | 4 |
| R30 | `Reinstall` on an enabled plugin only | C | 5 |
| R31 | The form, opens on Keep data (D) | S | 5 |
| R32 | Data folder with and without Keep data, and after a failure | P | 5 |
| R33 | Version change, omitted content, `Data kept.` | S | 5 |
| R34 | Works offline | P | 5 |
| N30 | Keep data off, Prune on, both absent while the other configuration declares it | C, 3 sizes | 2 |
| N31 | The question: lists first, Cancel selected, scroll at 60×20 | C | 2 |
| N32 | It names prune members and dependents (D) | S | 2 |
| N33 | Data folder, also of pruned plugins | P | 2 |
| N34 | More would go: refusal, fresh question. Fewer: proceeds | P | 2 |
| N35 | Undeclared dependency that is needed: reason, no button | S | 2 |
| N36 | Dependents are disabled after Reload | P | 2 |
| N37 | Unreadable catalog: the question says so | P | 2 |
| N38 | After the removal: back to the list | C | 2 |
| B1 | `Actions ^A`: rows, order, when it shows | C | 6 |
| B2 | Update plugins on Installed | C, 3 sizes | 6 |
| B3 | Update plugins on a marketplace page | C | 6 |
| B4 | One command for both scopes, `Local only` | S | 6 |
| B5 | The result names every plugin left out, by cause | S | 6 |
| B6 | An abort names what was not started (D) | P | 6 |
| B7 | Nothing installed, all up to date | C | 6 |
| B8 | Reinstall plugins, both places, opens on Keep data (D) | S, C | 7 |
| B9 | It names the disabled ones that it left alone | C | 7 |
| P30 | Prune form: scope, Dry run, action | C | 7 |
| P31 | Dry run: names, no change, no reload | S | 7 |
| P32 | Prune: names, reload due. Nothing to prune | S, C | 7 |
| P33 | Explicit plugins and dependencies of disabled ones stay | P | 7 |
| P34 | Lock held, unreadable catalog, change after a dry run | P | 7 |
| X30 | Two rows and `See Messages.` for each new kind | C | 8 |
| X31 | Messages: command, scopes, causes, full lists | S | 8 |
| X32 | Work rows `Updating`, `Reinstalling`, `Pruning`, no Cancel, also after closing | S | 4, 5, 7 |
| X33 | Half-failed update: the hint | P | 8 |
| Y30 | Retry of Update and Reinstall of one | S | 8 |
| Y31 | Retry of a bulk run: failed and not started only | S | 8 |
| Y32 | No Retry for needs Partial, held, `stays installed` | unit | 8 |
| Y33 | Retry of a removal asks again with new facts | S | 2 |
| Y34 | Retry with Partial after the offer changed opens the form | S | 8 |
| Y35 | Retry of a prune | S | 8 |

## Architecture Patterns

### Data flow

```text
key or click -> page (PB) -> Selection {action, target?, scope?, local, options}
     opening a form or question reads offline facts:
       offer   <- pluginInfo(offerOnly) <- catalog on disk
       preview <- removal-preview       <- state + declaration index
confirm -> BR.perform -> commandArgs -> scope roots gate -> generation gate -> typed handler
                                          | refused -> result    + expectation, onProgress
                                                                     v
            orchestrator: lock -> check expectation -> change -> save -> rows
                                    | mismatch: no change, fresh form or question
                                                                     v
            captured rows -> outcome table -> notice, Message, reload note -> refresh
```

### Module split `[ASSUMED]`

- `ED/browser/update-form.ts`: rows and opening row of Update, Reinstall and the bulk forms
- `ED/browser/removal-text.ts`: the question of Uninstall
- `ED/browser/change-outcome.ts`: status and reasons of the four commands to one kind, and the text for one and for many. It never reads text, like `install-outcome.ts`
- `OP/removal-preview.ts`: dependents and prune members

`PB` has about 3,900 lines: move a rule out before a plan adds one.

### Patterns

- **Expectation under the lock.** The command compares what the user saw just before a change.
- **Facts on demand.** Offer and preview are read when a page opens. A late answer for a closed page is dropped (`readOffer`, `PB` 1290).

### Anti-patterns

- A second orphan rule in the browser.
- A Retry that copies the old confirmation of a removal.
- An empty preview shown as "nothing needs it" when the read failed.

## Don't Hand-Roll

| Problem | Don't build | Use instead | Why |
| --- | --- | --- | --- |
| prune members, dependents | a walk over list rows | `pruneOrphans`, `findDependents`, `withoutDisabledHolders` | cycles, disabled holders |
| offered version | parsing `marketplace.json` | `pluginInfo` with `offerOnly` | tags, hashes, omissions |
| order of updates | sorting | the bulk command | it knows the closure |
| command and safe text | string building | `commandArgs`, `selectionFlags`, `shownText`, `clean` | quoting, credentials |

## Common Pitfalls

1. **The failure row has another name** (question 1). Test `lock held` and an unreachable host with one plugin.
2. **Several presentations for one command.** An abort sends two cascades. Reading only the first loses what was done, and its reload.
3. **`nothing to update` can end a cascade that has rows** for plugins that need Partial `[RUN]`. Decide by rows.
4. **Options leak or get lost.** `prune` refuses `--local`. `selectionOf` (`PB` 520-529) copies only Partial and Map model.
5. **About 35 scenarios list the rows of an installed plugin's page.** Change them in the plan that adds the row.
6. **Consent that outlives its offer** caused most of the trouble in Phase 4. Clear Partial whenever the shown offer changes.
7. **Fallow clones.** The forms look alike: one row builder with parameters.

## What must change in the evidence tools (question 10)

**`scripts/tui-unshipped.mjs`:** plan 2 deletes `removal options`. Each later plan deletes its own rows of `plugin updates`, and plan 7 deletes the entry. The self-test "every control that Pi lacks has a rule, and every rule has its control" guards this.

**Rules that name them** (lines move with each change): `scripts/tui-reference.mjs:105-125`; in `scripts/tui-compare.mjs` 530-556 (Z5-journey), 677-692, 1008-1030, 1059-1080 and 1335-1529 (steps of M3), and the self-tests 2475-2485, 2560-2605, 2790-2815; `scripts/tui-scenarios.mjs:1248-1256`.

**Routes to extend:** H1-partial, H1-refused, H5-scope, J1-remote, J2-omits, J3-unavailable, Q1-box, Q3-keep, Z5-journey. H6-second waits for a fixture with a newer version and gets it now. The route at line 2123 of `scripts/tui-browser-cases.mjs` stops at a page of Phase 6 and stays short.

**Fixtures.** The pin's seed takes `updateAvailable`, `candidateVersion`, `candidatePartial`, `candidateComponents`, `layers` and `autoInstalled` (`scripts/tui-reference.mjs:134-210`). Missing:

- a step that publishes a newer version after the install, for a folder and for local git. `setup` (617-743) publishes once, and `seed` asserts `1.0.0` for records with both configurations
- `seedResult` (252-315) and `seedFailure` (325-360) for update, reinstall and prune
- a data folder, a range that holds an update, an orphan, an unreadable catalog, a git host that disappears
- a change by another Pi between question and confirmation

**Scenarios that change:** `browse.feature` 187, 248, 262; `installed.feature` 46 to 413; the `install*.feature` files (about 20 places); `messages.feature` 150 to 508; `navigation.feature` 107, 302, 463 to 498, 634; `plugin-info.feature` 390; `uninstall.feature`. New: `update.feature`, `reinstall.feature`, `prune.feature`, `bulk.feature`. `isWorkRow` (`features/lib/plugin-picker.ts:449-453`) needs the new verbs. `picker.steps.ts` must not gain an import.

**Only Pi can prove** locks, data, rollback, range holds, refusals under the lock, closing, and what loads after Reload. The pin ends each operation at once and can fail only once in a run.

## Order of work (question 11)

Each plan changes `PB`, so none run side by side. A control ships together with its scenarios, cases and its rows in the unshipped list, so the tree stays green.

| Plan | Content | Rows |
| --- | --- | --- |
| 1 | Base with no new row on screen: selections without a plugin, flags, verbs, work rows, the three handlers in `register.ts` and `BR`, `change-outcome.ts`, the step that publishes a newer version | none |
| 2 | Uninstall: Keep data, Prune, `removal-preview.ts`, the question, the confirmed keys. Q1, Q3 | N30 to N38, Y33 |
| 3 | Enable and Disable: effective state, `Required by`, names in refusals | E30 to E36 |
| 4 | Update of one: offer, versions, consent, outcomes. H1, H6, J1 to J3 | U30 to U40, X32 |
| 5 | Reinstall of one. H5, Z5 | R30 to R34 |
| 6 | Update plugins in both places: Actions, forms, progress seam, results of many | B1 to B7 |
| 7 | Reinstall plugins and Prune | B8, B9, P30 to P34 |
| 8 | Retry, closing, messages, whole routes at all sizes and in both profiles, `05-CASES.md`, README, changelog | X30, X31, X33, Y30 to Y32, Y34, Y35 |

**Signs that a plan is too large:** it changes two orchestrators, it adds a control and changes more than 20 scenarios, or it needs new steps, new fixtures of the pin and a new command seam at once. Plans 2, 4 and 6 are at the limit. If plan 4 grows, make the consent seam (U38) its own plan right after it. If plan 6 grows, move B3 to plan 7 and Prune to a plan of its own.

## Code Examples

A sketch of the guard of a removal. `confirmedPrune` is a proposed name `[ASSUMED]`.

```typescript
// In decideRemoval, after readDeclarers and before the cascade.
if (args.prune && args.confirmedPrune) {
  const { candidates, index } = reading.snapshot;
  const order = pruneOrphans(candidates, index, new Set([`${plugin}@${marketplace}`]));
  if (order.some((key) => !args.confirmedPrune.includes(key))) {
    throw new UninstallRefusedError(
      "concurrently updated",
      "Uninstall preview changed. Review it again.",
    );
  }
}
```

## Assumptions Log

| # | Claim | Risk if wrong |
| --- | --- | --- |
| A1 | An optional `confirmed` in update is the right seam | another place, same behavior |
| A2 | An optional `onProgress` in update is acceptable | the browser says only that others may not have been tried |
| A3 | The new texts of question 8 | wording |
| A4 | Module names and eight plans | other sizes |

## Open Questions (RESOLVED)

1. **Where does `Reinstall plugins` open?** TUI-S118 says `All`, D-12 wants that a second Enter deletes nothing. Recommendation: on `Keep data`. Alternative: a question with Cancel. RESOLVED as recommended: D-13 of CONTEXT.
2. **Is a held plugin an error?** The command gives a warning. Recommendation: yes, because the move did not happen (TUI-S48). RESOLVED as recommended: "Marks" in CONTEXT.
3. **Is a bulk update with only plugins that need Partial a success?** Recommendation: ✓ with their names, as the pin does. RESOLVED as recommended: "Marks" in CONTEXT.
4. **Should a bulk update go on after a sync failure?** The command stops by design (`OP/update-flow.ts:562-569`). Recommendation: leave it. Retry covers the rest. RESOLVED as recommended: "Aborted bulk update" in CONTEXT.

## Decisions to revisit

- **Consent check inside `update`.** Alternative: only in the browser, with a gap during the sync. Later cost: one option.
- **Progress callback for update.** Alternative: a general sentence instead of names. Later cost: small, it is optional.
- **`Reinstall plugins` opens on `Keep data`.** Alternative: `All`. Later cost: one line and its cases.
- **`Required by` in the browser only.** Alternative: in the typed `info`. Later cost: a type, the output catalog, scenarios.
- **Retry of a bulk run as single commands.** Alternative: the same bulk command. Later cost: the Retry rule.
- **No refusal when only the dependents changed** since the question. Later cost: one more list in the expectation.

## Environment Availability

| Dependency | Required by | Available | Version | Fallback |
| --- | --- | --- | --- | --- |
| Node, git | everything, local repositories | yes, used in the runs | Node 26.15.1 | none |
| Companions in `node_modules/.cache/optional-peers` | both MCP profiles | not checked | | `scripts/install-test-peers.mjs`, needs the network |

Missing with no fallback: none known.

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
| PBL-06 | state, configuration, `Required by`, refusal | unit, scenario | `info-rows.test.ts`, `browse.test.ts`, `installed.feature` | extend |
| PBL-07 | each row of question 1 has its kind and text | unit table | `change-outcome.test.ts` | plan 1 |
| PBL-07 | offer, no consent, a repository that moves | unit, scenario with disk | `update-preflight.test.ts`, `update.feature` | extend, plan 4 |
| PBL-07 | data folder of Reinstall | scenario with disk | `reinstall.feature` | plan 5 |
| PBL-07 | a bulk run accounts for every target, also after an abort | unit, scenario | `update-flow.test.ts`, `bulk.feature` | extend, plan 6 |
| PBL-08 | the question names all, Cancel, 60×20 | unit, scenario, comparison | `removal-text.test.ts`, `uninstall.feature` | plan 2, extend |
| PBL-08 | one more orphan than named: no change | unit, scenario | `uninstall.test.ts`, `uninstall.feature` | extend |
| PBL-08 | needed dependencies stay | unit | `removal-preview.test.ts` | plan 2 |
| PBL-09 | dry run, real run, what stays | scenario with disk | `prune.feature` | plan 7 |
| all | Retry covers only what is left | unit, scenario | `retry.test.ts`, `retry.feature` | extend |

### Sampling Rate

- **Per task commit:** direct coverage of the changed pairs and the scenarios of the area. The hook runs `npm run check:commit`.
- **Per wave merge:** `npm run check:merge` and the comparison cases of the area at 60×20, 80×24 and 100×32.
- **Phase gate:** `npm run check`, both profiles over `features/plugin/tui`, `tui-scenarios.mjs`, `tui-compare.mjs --all` and `--self-test`, `tui-browser-cases.mjs --test-audit` and `--audit-cases`, `npm run test:tui`, all on one tree.

### Wave 0 Gaps

- [ ] the table in `change-outcome.test.ts`
- [ ] the fixtures and steps of question 10, `isWorkRow`
- [ ] the four new feature files and `05-CASES.md`


## Security Domain

`security_enforcement` is not in `.planning/config.json`, so it counts as enabled.

| ASVS category | Applies | Standard control |
| --- | --- | --- |
| V2, V3, V6 | no | git uses the user's own setup |
| V4 Access control | yes | both gates, consent and confirmation checked under the lock |
| V5 Input validation | yes | `isTypable`, the parser comparison in `runSelection` |
| V7 Errors and logging | yes | `shownText` before storage, also for causes |

| Pattern | STRIDE | Standard mitigation |
| --- | --- | --- |
| a repository moves after consent | Tampering | the confirmed offer, checked before the swap |
| more is deleted than the question named | Tampering | the confirmed keys, under the lock |
| a second Enter deletes all saved data | Denial of service | open on Keep data |
| an update brings new dependencies | Elevation | each is named in the result |
| a failed read looks like "nothing needs it", or a name draws a false row | Spoofing | say that it cannot be read. `clean` on each name |

## Sources

- **Primary (HIGH):** the files named above, read on 2026-12-26, and `docs/output-catalog.md`. Four runs of the typed commands in a temporary home, with local folders and a `file://` git repository
- **Secondary (MEDIUM):** the documents of Phase 4, for plan sizes and the lessons about Retry
- **Tertiary (LOW):** none, no web

## Metadata

**Confidence breakdown:** stack HIGH, nothing new. Architecture MEDIUM: the facts are verified, the three seams are proposals. Pitfalls HIGH for the commands, MEDIUM for the evidence tools, which were read and not run.

**Not verified by a run:** a thrown failure in the middle of a bulk update, the half-failed update, a data folder that cannot be deleted, an update to another commit with an equal version, a plugin gone from its catalog, and the pin.

**Research date:** 2026-12-26. **Valid until:** the first change of the update, reinstall or uninstall command, or 30 days.
