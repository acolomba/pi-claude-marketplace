# Phase 5 browser cases and evidence contract

This file records the cases of Enable and Disable, Update, Reinstall, Uninstall, Prune and their bulk forms. The execution rules, the meaning of **Read**, **Write** and **Cancel**, and the reference are those of [01-CASES.md](../01-persistent-browser-and-first-install/01-CASES.md). The pin is `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. The decisions are in [05-CONTEXT.md](05-CONTEXT.md).

A new case needs all of these:

- a scenario that passes on the pin and in Pi
- a comparison case in `scripts/tui-browser-cases.mjs` and its number of transitions in `scripts/tui-compare.mjs`
- a fault run that fails at the named step
- a row in `scripts/tui-browser-evidence.json`

A scenario that the pin cannot run goes into the `onlyInPi` list of `scripts/tui-scenarios.mjs`, and one that the pin can run up to a step into `firstOnlyInPi`. The comparison case then has a route with the nearest screens that both sides have.

The letters are those of the inventory: E for Enable and Disable, U for Update, R for Reinstall, N for Uninstall, B for the bulk forms, P for Prune, X for results and Messages, and Y for Retry. Numbers start at 30, because these letters have older cases.

## Production feature files

| Feature | Cases |
| --- | --- |
| [installed.feature](../../../features/plugin/tui/installed.feature) | E32-base, E34-needed, E35-back, and the changed M5-form-true, M5-form-false, M5-form-absent |
| [plugin-info.feature](../../../features/plugin/tui/plugin-info.feature) | E33-needed, E36-unreadable |
| [install-scope.feature](../../../features/plugin/tui/install-scope.feature) | The changed H6-second, which now also runs on the pin |

## Rules of the comparison

`scripts/tui-unshipped.mjs` holds one entry for each control that the pin has and Pi does not have yet. The table of the entries is in [04-CASES.md](../04-compatibility-and-batch-installs/04-CASES.md), "Rules of the comparison". `plugin updates` ends in this phase, and `removal options` has ended: the form of a removal has every row of the pin. The other entries belong to later phases. No plan adds an entry or widens a rule.

When a decision gives Pi a row or a sentence that the pin lacks, `seed` in `scripts/tui-reference.mjs` gives it to the pin from the fixture. The pin lays it out and moves over it with its own code, so both sides show one page and every cell is compared. The words come from the plans, never from the output of Pi.

| Words | What `seed` does | Reason |
| --- | --- | --- |
| `(Local overrides Base)` in the Scope row | Wraps `layerTag` for a plugin whose two values of `enabled` differ. A marketplace keeps the words of the pin | D-05 |
| `Open plugin` on the message of a change that Local overrides | Gives the message its plugin, and no Retry | TUI-S71: every message about a plugin leads to it |
| `Dependencies:` and `Required by:` in Info | Adds the lines to `pluginInfo`, before the sentence about a remote or an unavailable plugin. The rule `nameDependencies` of the comparison is gone | PBC-04, and D-06 for `Required by:` |

| ` Data kept.` after `Uninstalled app.` | `wordRemoval` adds it when `Keep data` was on | The command says it, and the pin does not |

The first line of a question can end with the arrow of a scrollbar at 60x20, because the sentence about Prune made the question longer. `markPlainChoice` leaves out that arrow when it looks for the title and the first line of the question without inverse. Its self-test has such a frame.

### A newer version

An installation of a fixture takes `updateAvailable`, `candidateVersion`, `candidateComponents` and `candidatePartial`. After all installs, `publishUpdates` in `scripts/tui-reference.mjs` publishes the marketplace again with that offer. The pin gets the same record, and its other offers of the plugin get the newer version too. A replayed scenario gets the fields from its own steps: `readUpdates` in `scripts/tui-scenarios.mjs` compares the offer at the time of the install with the last one.

`isWorkRow` in `features/lib/plugin-picker.ts` knows the rows of Update, Reinstall and Prune. No scenario shows them before the plans of X32 and of the bulk forms.

## The ends of an Enable or Disable

`changeOutcome` in `edge/browser/change-outcome.ts` reads the status and the reasons of the row, never its text. A row without one of these reasons keeps the text that it had.

| Typed row | Kind | What the browser says | Retry |
| --- | --- | --- | --- |
| `failed {enabled in local layer}` | `overridden` | `app stays enabled: Local enables it. Choose Local to disable it.` | No. The form stays |
| `failed {disabled in local layer}` | `overridden` | `app stays disabled: Local disables it. Choose Local to enable it.` | No. The form stays |
| `failed {dependents remain}` of Disable | `needed` | `lib stays enabled.` and the first cause of the row, which names the plugins and the order | Yes |

Local overrides Base when Local has a value for `enabled` and Base says something else. Base without a value counts as on.

The result of an Enable adds `Also enabled: ` with the plugins whose row has `dependency enabled` and no other reason, three names and then `and N more`. A dependency that came back without some parts keeps its own note, so it is named once.

| Case | Result and what must not happen | Fault |
| --- | --- | --- |
| E32-base | `app` is on in Base and in Local. With Base picked, `Disable` says that Local decides, the form stays with the marker on `Disable`, and no declaration, record or staged file changes. No reload is due. With Local picked it writes only Local, and the page says `project (Local overrides Base)`. The message of the refusal has no Retry | `wrong reason` |
| M5-form-true, M5-form-false, M5-form-absent | As before. The Scope row says `(Local overrides Base)` after the first one, and `(Base, Local)` after the other two | `wrong configuration`, `wrong plugin key`, `wrong configuration` |
| E33-needed | In Project, `top` and the disabled `old` need `lib`. In User, `far` needs its own `lib`. Info of the Project `lib` says `Required by: old@tools (disabled), top@tools`, and that of User says `Required by: far@tools`. No plugin of the other scope is named | `missing fact` |
| E34-needed | `Space` on `lib` says `lib stays enabled. Disable top@tools first, then lib@tools.` and points to Messages. Nothing changes. After `Space` on `top`, Retry of the message disables `lib` | `wrong reason` |
| E35-back | `app` and its dependency `lib` are off. `Space` on `app` says `Enabled app. Also enabled: lib@tools.`, and the list and the record have both on | `wrong reason` |
| E36-unreadable | The catalog of `spare` is broken, and `other@spare` is installed beside `lib`. Info of `lib` says that the dependencies of `other@spare` cannot be read. Disable fails with `unreadable`, changes nothing, and its message names `other@spare` | `missing fact` |
| D10 and "Info of a plugin that was not fetched says what is unknown" | As before. The pin now shows `Dependencies:` itself, so D10 matches without a rule, and the second scenario runs on the pin up to its last typed command | `missing fact` |

| H6-second | `app` 1.0.0 is in Project, and the User marketplace now offers 2.0.0 with a command. The page says `upgradable`, and `Install in User scope` shows `Status: available · Version: 2.0.0` and `Commands · supported` on both sides. It was a case of Pi only, compared with the installed version. The plugin of the route has no description: while `plugin updates` is an entry, the pin has two more rows on the page, and at 61x21 a description then moves the blank rows. The scenario has the description on both sides. When the entry goes, the route can take it too | `stale offer` |

## Uninstall

`edge/browser/removal-text.ts` holds the options of the form and the lines of the question. The options are in the form only while the plugin really goes. They travel in the selection, so the message of the removal shows them as `--keep-data` and `--prune`, and Retry asks with them.

| Case | Result and what must not happen | Fault |
| --- | --- | --- |
| N30-options | `app` is in Base alone. The form opens on `[ ] Keep data`, with `[x] Prune unused dependencies` below it. After `Space Down Space End Enter` the question says `Keep saved plugin data.` and `Leave unused dependency installations in place.` Cancel returns to the form with both choices as they were | `wrong check` |
| N33-delete, N33-keep (only Pi) | `app` and its unused dependency `lib` each have a file in their data folder. By default both folders go. With `Keep data` both files keep their text | `lingering data`, `lost data` |

## Inventory rows

The rows are those of [05-RESEARCH.md](05-RESEARCH.md), "Inventory of prototype behavior". The third column names the one plan that owns the row. The numbers of the plans in the research are older.

| ID | Behavior | Plan | Evidence |
| --- | --- | --- | --- |
| E30 | The page shows the effective state and what decides it | 05-01 | E32-base and M5-form-true: `project (Local overrides Base)`. M5-form-false and M5-form-absent: `project (Base, Local)`. `browse.test.ts` has each pair of values |
| E31 | Space writes the deciding configuration, both ways, one and two configurations | 05-01 | M5-space-true, M5-space-false, M5-space-absent, and M2-space for one configuration in each of two scopes |
| E32 | Refusal because Local overrides: Base picked in the form | 05-01 | E32-base |
| E33 | Info names dependencies and `Required by` (D) | 05-01 | E33-needed. `info-rows.test.ts` and `removal-preview.test.ts` have the unread, the empty and the hostile answers |
| E34 | A dependent blocks Disable, names in the result | 05-01 | E34-needed. `browse.test.ts` "a disable that another plugin blocks names it once and offers Retry" |
| E35 | Enable brings disabled dependencies back, all named | 05-01 | E35-back. `browse.test.ts` "the result of an enable names …" has five dependencies and one that lost parts |
| E36 | Unreadable catalog: Info says so, Disable refuses | 05-01 | E36-unreadable |
| U30 | `Update now` on every installed plugin | 05-03 | |
| U31 | The form: rows, opening row with and without Partial | 05-03 | |
| U32 | Installed, offered and unknown version (D) | 05-03 | |
| U33 | Info in the form shows the offer | 05-03 | |
| U34 | Updated, also with the same version | 05-03 | |
| U35 | Up to date | 05-03 | |
| U36 | Needs Partial: nothing changes, form stays | 05-03 | |
| U37 | With Partial: omissions named | 05-03 | |
| U38 | Offer changed after consent: nothing changes, asked again | 05-04 | |
| U39 | Disabled: version recorded, nothing installed | 05-04 | |
| U40 | Held by a dependent's range | 05-04 | |
| R30 | `Reinstall` on an enabled plugin only | 05-05 | |
| R31 | The form, opens on Keep data (D) | 05-05 | |
| R32 | Data folder with and without Keep data, and after a failure | 05-05 | |
| R33 | Version change, omitted content, `Data kept.` | 05-05 | |
| R34 | Works offline | 05-05 | |
| N30 | Keep data off, Prune on, both absent while the other configuration declares it | 05-02 | N30-options. M4-cancel has the form of two configurations without the options |
| N31 | The question: lists first, Cancel selected, scroll at 60×20 | 05-02 | |
| N32 | It names prune members and dependents (D) | 05-02 | |
| N33 | Data folder, also of pruned plugins | 05-02 | N33-delete and N33-keep, on the real disk |
| N34 | More would go: refusal, fresh question. Fewer: proceeds | 05-02 | |
| N35 | Undeclared dependency that is needed: reason, no button | 05-02 | |
| N36 | Dependents are disabled after Reload | 05-02 | |
| N37 | Unreadable catalog: the question says so | 05-02 | |
| N38 | After the removal: back to the list | 05-02 | |
| B1 | `Actions ^A`: rows, order, when it shows | 05-06 | |
| B2 | Update plugins on Installed | 05-06 | |
| B3 | Update plugins on a marketplace page | 05-06 | |
| B4 | One command for both scopes, `Local only` | 05-06 | |
| B5 | The result names every plugin left out, by cause | 05-06 | |
| B6 | An abort names what was not started (D) | 05-06 | |
| B7 | Nothing installed, all up to date | 05-06 | |
| B8 | Reinstall plugins, both places, opens on Keep data (D) | 05-07 | |
| B9 | It names the disabled ones that it left alone | 05-07 | |
| P30 | Prune form: scope, Dry run, action | 05-07 | |
| P31 | Dry run: names, no change, no reload | 05-07 | |
| P32 | Prune: names, reload due. Nothing to prune | 05-07 | |
| P33 | Explicit plugins and dependencies of disabled ones stay | 05-07 | |
| P34 | Lock held, unreadable catalog, change after a dry run | 05-07 | |
| X30 | Two rows and `See Messages.` for each new kind | 05-08 | |
| X31 | Messages: command, scopes, causes, full lists | 05-08 | |
| X32 | Work rows `Updating`, `Reinstalling`, `Pruning`, no Cancel, also after closing | 05-04 | |
| X33 | Half-failed update: the hint | 05-08 | |
| Y30 | Retry of Update and Reinstall of one | 05-08 | |
| Y31 | Retry of a bulk run: failed and not started only | 05-08 | |
| Y32 | No Retry for needs Partial, held, `stays installed` | 05-08 | |
| Y33 | Retry of a removal asks again with new facts | 05-02 | |
| Y34 | Retry with Partial after the offer changed opens the form | 05-08 | |
| Y35 | Retry of a prune | 05-08 | |

## Reviewed differences

The rows of the table in "Rules of the comparison" are lasting differences from the pin. The pin keeps `(Base, Local)` when the two values differ, its message of a refused change leads nowhere, and its Info names neither what a plugin needs nor who needs it.

The reviewed differences of [04-CASES.md](../04-compatibility-and-batch-installs/04-CASES.md) still hold, up to the one that ends with this phase.

## Prohibitions that a person must judge

No tool checks these sentences as a whole. Each row says where to look.

| Rule | Where the proof is |
| --- | --- |
| PBL-06. The browser must never show a state that another configuration overrides as the effective one | The mark and the status of a plugin come from the merged configuration and the record, through the rows of `list`. `pluginLayer` in `handlers/plugin/browse.ts` adds which configuration decides. E32-base picks Base under a Local that decides, and the page keeps the state of Local |
| PBL-06. The browser must never offer a change without naming the plugins that it affects, as far as they can be read | Info has them (E33, E36). A blocked Disable names them (E34), and Enable names what came back (E35). The order of the state is that of the command: `readDependents` uses `withoutDisabledHolders`, as Disable does |

## Flagged assumptions

- PBL-06: two configurations that declare the same state show no override. `browse.test.ts` has the pairs of values, and nobody asked a user whether the row should say more.
- PBL-06: a scope whose records cannot be read offers no change of its plugins. The browser does not open then, and it keeps the lists that it has when a later read fails.

## Pi only

| Case | Why the pin cannot show it |
| --- | --- |
| E34-needed | The pin disables a plugin that another one needs |
| E35-back | The pin brings no dependency back |
| E36-unreadable | The pin reads no file, so no catalog can break |

## Where the two sides are not compared

| Cases | What the comparison shows instead |
| --- | --- |
| E34-needed | Info of `lib` with `Required by: top@tools` |
| E35-back | The list and the page of the disabled `app` |
| E36-unreadable | Info of `lib` beside `other@spare`, while both catalogs can be read |

## Weak proofs

- The case where another Pi writes Local between the look and `Space` on the list has a unit test alone, in `plugin-browser.test.ts`: "Space on the list says so, and the next Space writes Local".

## Evidence

Each folder is under `/var/tmp/pbt`, on the machine of the run.

### What Local decides

| Check | Result |
| --- | --- |
| Red in Pi before the change | E32-base failed at the rows after `End Enter`: the page of `app` with `⊘ Disable failed for app in Base: enabled in local layer. See Messages.` M5-form-true failed at the Scope row. `0501-red1.log` |
| Faults and clean run | `0501/t1`: 4 of 4 faults failed at their step, 4 of 4 clean runs passed |

### Who needs a plugin

| Check | Result |
| --- | --- |
| Red in Pi before the change | All four scenarios failed at their new text: no `Required by:` in the two of Info, `Disable failed for lib: dependents remain. See Messages.`, and `Enabled app. lib@tools installed (dependency enabled)`. `0501-red2.log` |
| Faults and clean run | `0501/t2`: 4 of 4 faults failed at their step, 4 of 4 clean runs passed |
| Comparison | E33, E34, E35, E36, D10 and D11 at four sizes: 24 of 24 matched |

### A marketplace that moved on

| Check | Result |
| --- | --- |
| Pin | `node scripts/tui-scenarios.mjs`: 205 passed. "A second scope shows what the marketplace offers now" is new there |
| Comparison | H6-second in all 16 folders: 16 of 16 matched, with version 2.0.0 on both sides |
| Work rows | `test/architecture/plugin-picker.test.ts`: 182 passed |
| All cases at the default size and at 60x20 | Four parts, 598 names asked, 600 of 600 folders matched. `shard-full5-0.log` to `shard-full5-3.log` |
