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
| [uninstall.feature](../../../features/plugin/tui/uninstall.feature) | N30 to N37, and the changed M3, M4 and R11-dependent |
| [retry.feature](../../../features/plugin/tui/retry.feature) | Y30, Y31, Y34, Y35, Y33-again, and the changed Y4-remove |
| [update.feature](../../../features/plugin/tui/update.feature) | U31 to U40, X33-half |
| [reinstall.feature](../../../features/plugin/tui/reinstall.feature) | R31 to R34 |
| [bulk.feature](../../../features/plugin/tui/bulk.feature) | B1 to B9 |
| [prune.feature](../../../features/plugin/tui/prune.feature) | P30 to P34 |
| [operations.feature](../../../features/plugin/tui/operations.feature) | X32-closed |
| [messages.feature](../../../features/plugin/tui/messages.feature) | X30-rows, X31-message |
| [install-scope.feature](../../../features/plugin/tui/install-scope.feature) | The changed H6-second, which now also runs on the pin |
| [reload-now.feature](../../../features/plugin/tui/reload-now.feature) | V30-journey |

## Rules of the comparison

`scripts/tui-unshipped.mjs` holds one entry for each control that the pin has and Pi does not have yet. The table of the entries is in [04-CASES.md](../04-compatibility-and-batch-installs/04-CASES.md), "Rules of the comparison". `plugin updates` and `removal options` have ended: every control of this phase is in Pi, and no tool leaves one out. The other entries belong to later phases. No plan adds an entry or widens a rule.

When a decision gives Pi a row or a sentence that the pin lacks, `seed` in `scripts/tui-reference.mjs` gives it to the pin from the fixture. The pin lays it out and moves over it with its own code, so both sides show one page and every cell is compared. The words come from the plans, never from the output of Pi.

| Words | What `seed` does | Reason |
| --- | --- | --- |
| `(Local overrides Base)` in the Scope row | Wraps `layerTag` for a plugin whose two values of `enabled` differ. A marketplace keeps the words of the pin | D-05 |
| `Open plugin` on the message of a change that Local overrides | Gives the message its plugin, and no Retry | TUI-S71: every message about a plugin leads to it |
| `Dependencies:` and `Required by:` in Info | Adds the lines to `pluginInfo`, before the sentence about a remote or an unavailable plugin. The rule `nameDependencies` of the comparison is gone | PBC-04, and D-06 for `Required by:` |
| In the question of a removal: each unused dependency with ` (unused dependency)`, `Still needed by:` with its plugins, what becomes of them, and `, also of the unused dependencies` behind the sentence about the data | `wordRemoval` wraps `removalPlan`. The names come from the records of the fixture through the `pruneCandidates` of the pin | PBL-08. It replaces the sentence of the pin that is false, see "Reviewed differences" |
| `Pruned: …`, `Still needed by …` and `Data kept.` after `Uninstalled app.` | `wordRemoval` wraps `notify`. Three names, and then `and N more` | The command says it, and the pin does not |
| The versions on the form of an update, as its first row | `wordUpdate` wraps `items`. The words are those of Info on the pin | PBL-07. The user sees the versions before the command runs |
| On the form of a reinstall: `[ ] Keep data` with the marker on it, `Without it, the plugin's saved data is deleted.`, and `The offered version leaves parts out: unsupported hooks.` | `wordReinstall` wraps `items` and `openOperation`. The box is the one that the pin has on the form of a removal. The omitted parts come from the record | PBL-07. A reinstall deletes the saved data and takes the offered version without another question |
| ` Data kept.` after the result of a reinstall | `wordReinstall` wraps `notify`. The versions and `Unsupported content left out; see Info.` are the pin's own words | PBL-07 |
| `Content left out: lib.` after an update of several plugins, and a line for each plugin in its message | `wordBulkUpdate` wraps `execute` and `notify`. The names, the versions and the reasons come from the records of the fixture | PBL-07. The pin leaves the parts out and does not say so |
| On the form of a reinstall of several plugins: `[ ] Keep data` with the marker on it, and `Without it, the plugins' saved data is deleted.` | `wordReinstall`, as for one plugin. On Installed no action follows the choices, because each scope runs the command | PBL-07, and D-13 for the marker. The prototype opens on `All`, so there a second Enter deletes the data |
| ` Data kept.` after the result of a reinstall of several plugins, and a line for each plugin in its message | `wordBulkReinstall` wraps `execute` and `notify`. The groups `Disabled, not reinstalled` and `Content left out` are the pin's own words | PBL-07 |
| `The saved data of what it removes is deleted.` on the form of a prune, and a line for each plugin in its message | `wordPrune` wraps `items`, `execute` and `notify` | PBL-09. The prune deletes the data, and the pin does not say so |
| `: 1.0.0 → 2.0.0` after `Updated app`, and ` Omitted: unsupported hooks.` | `wordUpdate` wraps `notify`, with both versions and the lost parts of the record | PBL-07. The command says it, and the pin does not |

A fixture can name plugins in `uninstalled`. Pi installs and uninstalls them before the browser opens, so a dependency of such a plugin is left over. The pin has only the result.

The first line of a question can end with the arrow of a scrollbar at 60x20, because the sentence about Prune made the question longer. `markPlainChoice` leaves out that arrow when it looks for the title and the first line of the question without inverse. Its self-test has such a frame.

### A newer version

An installation of a fixture takes `updateAvailable`, `candidateVersion`, `candidateComponents` and `candidatePartial`. After all installs, `publishUpdates` in `scripts/tui-reference.mjs` publishes the marketplace again with that offer. The pin gets the same record, and its other offers of the plugin get the newer version too. A replayed scenario gets the fields from its own steps: `readUpdates` in `scripts/tui-scenarios.mjs` compares the offer at the time of the install with the last one.

`isWorkRow` in `features/lib/plugin-picker.ts` knows the rows of Update, Reinstall and Prune. X32-closed shows the row of an update, and `plugin-browser.test.ts` has the rows of the others.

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

| H6-second | `app` 1.0.0 is in Project, and the User marketplace now offers 2.0.0 with a command. The page says `upgradable`, and `Install in User scope` shows `Status: available · Version: 2.0.0` and `Commands · supported` on both sides. It was a case of Pi only, compared with the installed version. | `stale offer` |

## Uninstall

`edge/browser/removal-text.ts` holds the options of the form and the lines of the question. The options are in the form only while the plugin really goes. They travel in the selection, so the message of the removal shows them as `--keep-data` and `--prune`, and Retry asks with them.

The browser reads the records again before each question (`ask` in `plugin-browser.ts`). `Working…` stands there meanwhile, and Escape goes back. `readDependents` finds the unused dependencies with `pruneOrphans`, which is the function that the command uses. The question carries their names to the command, and `decideRemoval` compares them under the scope lock. One name more refuses before any change.

| Typed row | Kind | What the browser does |
| --- | --- | --- |
| `failed {concurrently updated}` of Uninstall | `changed` | It says `Uninstall preview changed. Review it again.`, reads again, and asks with the new names and Cancel selected. If the plugin is gone, it goes back to the list |
| `failed {dependents remain}` of Uninstall | `needed` | `lib stays installed.` and the first cause of the row. The question refuses first, so this takes another Pi in between |

| Case | Result and what must not happen | Fault |
| --- | --- | --- |
| N30-options | `app` is in Base alone. The form opens on `[ ] Keep data`, with `[x] Prune unused dependencies` below it. After `Space Down Space End Enter` the question says `Keep saved plugin data.` and `Leave unused dependency installations in place.` Cancel returns to the form with both choices as they were | `wrong check` |
| N33-delete, N33-keep (only Pi) | `app` and its unused dependency `lib` each have a file in their data folder. By default both folders go. With `Keep data` both files keep their text. The result says `Pruned: lib@tools.`, and `Data kept.` in the second case | `lingering data`, `lost data` |
| N31-names | `app` needs `lib`, which needs `core`. `old` is left over from an earlier removal. `top` and the disabled `off` need `app`. The question names all six, says that the next `/claude:plugin apply` installs `app` again for the enabled one, and that Enable of the disabled one fails until then. The result names what went and `top@tools` | `unnamed removal` |
| N34-more (only Pi) | With the question for `app` open, another Pi uninstalls `other`, so `lib` would go too. `Uninstall` changes no declaration, record, staged file or data file. The question comes again and names `lib@tools` | `write on cancel` |
| N34-fewer (only Pi) | The question names `lib`. Another Pi installs `other`, which needs it. The removal goes on, and `lib` stays | `pruned dependency` |
| N35-needed (only Pi) | `lib` came with `top`. Its question gives the reason, and `Cancel` is the only button | `offered removal` |
| N36-reload (only Pi) | After the removal of `app`, Enable of `off` fails and names `app@tools`. After `Ctrl+R` the skill of `top` is there, and the load says that `app` will install | `wrong reason` |
| N37-unreadable (only Pi) | The catalog of `other@spare` is broken. The question says so, and `Cancel` is the only button | `offered removal` |
| Y33-again (only Pi) | A removal of `app` with `Keep data` fails, because the scope is locked. Then `other` goes. Retry asks with Cancel selected, keeps `Keep data`, and names `lib`. After `Uninstall`, the data of `lib` is still there | `unnamed removal` |
| R11-dependent | `lib` needs `app`. The question has `Still needed by:` with `lib@tools`, and the result says `Still needed by lib@tools.` | `lost result` |
| M4-retain, M4-delete (only Pi in the race) | As before, up to the refusal. Then the new question is there at once | `write on cancel` |

## Update

`Update now` is the second action of every installed plugin. Its form has Partial, Map model, `Info` and `Update`. It has the choice of a configuration when Base and Local both declare the plugin, and else it writes the one that does.

The page, the form and Info read the offer with `info`, and that read uses no network (NFR-5). The typed command updates the marketplace first. So the form says `available` or `offered`, and only the result says which version is installed now.

| Known without the network | First row of the form |
| --- | --- |
| Both versions, and they differ | `Update available: 1.0.0 → 2.0.0` |
| Both versions, and they are equal | `Installed and offered: 1.0.0` |
| The installed one alone | `Installed: 1.0.0. The offered version is not known here.` |
| The offered one alone | `Offered: 2.0.0. The installed plugin has no version.` |
| None | No row |

The form opens on `Update`. It opens on Partial when the offered version leaves parts out. When the offer cannot be read, it opens on `Update`, because the command reads the marketplace again.

`updateOutcome` in `edge/browser/change-outcome.ts` reads the row of the command. `updateText` has the sentences.

| Typed row | Kind | What the browser says | Mark, Retry |
| --- | --- | --- | --- |
| `updated`, the versions differ | `updated` | `Updated app: 1.0.0 → 2.0.0.` With a twin in the other scope: `Updated app in Project scope: 1.0.0 → 2.0.0.` | ✓ |
| `updated`, the versions are equal | `updated` | `Updated app.` | ✓ |
| `partially-installed` | `updated` | The same, and then ` Omitted: unsupported hooks.` | ✓ |
| `skipped {up-to-date}` | `current` | `app is already up to date.` | ✓, and no reload is due |
| `partially-upgradable` | `needs-partial` | `lib needs Partial. Info lists what it omits.` The form stays | ⊘, no Retry |
| `skipped {not in manifest}` | `gone` | `app stays at 1.0.0. tools does not offer it any more.` | ⊘, no Retry |
| `skipped` with a reason of a lost part | `offer-changed` | `The offer changed. Check it again.` The form stays with the new offer, Partial is off, and the marker is on it | ⊘, no Retry |
| `skipped {already disabled}` | `recorded` | `off is disabled: version 2.0.0 recorded, nothing installed.` Without a readable version: `off is disabled: the offered version is recorded, nothing installed.` | ✓, and no reload is due |
| `skipped {dependents constrain}` | `held` | `app stays at 1.0.0: ` and the first cause of the row, which names the version, the range and the plugin that needs it. A version that no person can read becomes `app stays installed: …` | ⊘, no Retry |
| `failed` with a reason | | `Update failed for app: lock held.` The causes are in Messages | ⊘ |

A row that is named after the plugin decides. Without one, a failed row that is named after the marketplace or `(update)` is the failure of the plugin, because the command stopped before it came to the plugin. A failed row of another plugin is never the failure of this one, and the success of another plugin never hides this failure. `targetRow` in `handlers/plugin/browse.ts` holds the rule.

When a range of another plugin chose an older version than the newest one, the update goes on, and its message has the cause of the row.

A failed update offers no Retry yet. The plan of Y30 adds it.

| Case | Result and what must not happen | Fault |
| --- | --- | --- |
| U31-form | `app` has a newer version, `lib` has one with a hook that Pi leaves out, and `both` is up to date in Base and Local. The marker is on `Update`, on Partial and on `Update`. The first row has the versions | `wrong neighbor` |
| U32-unknown (only Pi) | The catalog names a commit of `app` that this machine never fetched. The form opens and says that the offered version is not known. The git host gets no request from the list, the page, the form or Info | `unexpected request` |
| U33-info | The page of `lib` says `Update introduces unsupported content; see Info.` Info from the page and Info from the form both name the version, the lost hook and `Skills · supported` | `lost omission` |
| U34-plain | The result names both versions. The page, the record and the staged skill are those of 2.0.0. A second update says that `app` is up to date and changes no file | `lost versions` |
| U34-same (only Pi) | The repository of `app` gets a commit with version 1.0.0 while the form is open. The result is `Updated app.`, and the staged skill has the new text | `missing skill` |
| U35-current | `app is already up to date.` No reload is due, and no declaration, record or staged file changes | `false reload` |
| U36-partial | `Update` without Partial changes no declaration, record or staged file. The form stays with the marker on `Update` | `newer version` |
| U37-omits | With Partial, the result names the versions and `unsupported hooks`. The page says `partially installed`, and the record has 2.0.0 | `lost omission` |

### Consent to what an update leaves out

The browser passes `shownOffer` to the command: the row that the form showed, or no row when nobody could read the offer. After the command has updated the marketplace and resolved the new version, and before its first change, `omitsMore` in `orchestrators/plugin/omitted-parts.ts` compares both. If the new version leaves out a part that the form did not name, the command changes nothing. The typed command passes no `shownOffer` and works as before.

- The check also runs without Partial, and for a disabled plugin, whose record would else take the loss without a word.
- A version that leaves out less, or the same parts, goes on without a question.
- Without a row in the form, each lost part counts as new.
- After a refusal the form reads the offer again. Partial is off, also when the user had checked it.

The check compares parts as Info names them. So it does not notice these changes:

- a second handler under an event and a matcher that the form named already
- another language server, output style or unset option under a reason that the form showed already
- a matcher, when the plugin installs no hook at all: Info then names the events alone
- a change of a local folder between the check and the copy
- what a dependency of the new version lacks: the result names it, but the question does not

When the range of another plugin chooses an older version than the form showed, the form cannot show what that version leaves out. It then asks again each time. The typed command with `--partial` still does it.

| Case | Result and what must not happen | Fault |
| --- | --- | --- |
| U38-moved (only Pi) | The form shows 2.0.0, which loses a hook, and Partial is on. Then the repository gets 3.0.0, which loses an MCP server. `Update` changes no declaration, record or staged file. The form names 3.0.0, and Partial is off. After `Space End Enter` the page says `partially installed`. It also runs with the built-in MCP of Pi | `newer version` |
| U38-grown (only Pi) | The same, but 3.0.0 loses one more hook under the same reason. It asks again | `newer version` |
| U38-fewer (only Pi) | 3.0.0 loses nothing. The update goes on, and the result has no `Omitted:` | `lost versions` |
| U38-unknown (only Pi) | The form could not read the offer. With Partial, the first `Update` changes nothing and shows the offer. The second one installs it | `newer version` |
| U38-disabled (only Pi) | A disabled `lib` lacks one hook. Then 3.0.0 lacks two. The first `Update` records nothing, and the second one records 3.0.0 | `newer version` |
| U39-disabled | The record has 2.0.0, the plugin stays disabled, and no skill is staged. No reload is due | `false reload` |
| U40-held (only Pi) | `top` needs `app@^1.0.0`, and the marketplace offers 2.0.0. The result names `top@tools`. No declaration, record or staged file changes | `wrong reason` |
| U40-locked | Another process holds the lock of the scope. No declaration, record or staged file changes | `newer version` |
| X32-closed (only Pi) | The git host holds its answer. The row says `Updating app…` without `Cancel ^X`, a second `Enter` says what still runs, `Ctrl+X` does nothing, and Info opens. After `Ctrl+C` the record still has 1.0.0. The host answers, and the next browser has `Updated app: 1.0.0 → 2.0.0.` in Messages and the reload | `lost versions` |

## Reinstall

`Reinstall` stands below `Update now` on the page of an enabled plugin. The page of a disabled plugin lacks it, because the command would skip that plugin.

The form always opens, on `Keep data`, and the box is off. `Without it, the plugin's saved data is deleted.` stands below the box. When Base and Local both declare the plugin, the choice of a configuration stands above them, and the marker still starts on `Keep data`. A reinstall takes the version that the marketplace offers and leaves out what Pi cannot run. It asks for no consent, so the form names the kinds of parts. When nobody can read the offer, that line is missing, and the action still runs.

`reinstallOutcome` in `edge/browser/change-outcome.ts` reads the row of the command.

| Typed row | Kind | What the browser says | Mark, Retry |
| --- | --- | --- | --- |
| `reinstalled`, the versions differ | `reinstalled` | `Reinstalled app: 1.0.0 → 2.0.0.` With a twin in the other scope: `Reinstalled app in Project scope: 1.0.0 → 2.0.0.` | ✓ |
| `reinstalled`, the versions are equal | `reinstalled` | `Reinstalled app.` | ✓ |
| `reinstalled` with the reason of a lost part | `reinstalled` | The same, and then ` Unsupported content left out; see Info.` For an option without a value: ` Some options are not set.` | ✓ |
| `reinstalled {data kept}` | `reinstalled` | The same, and ` Data kept.` last | ✓ |
| `skipped {already disabled}` | `disabled` | `app is disabled: nothing reinstalled.` | ✓, and no reload is due |
| `skipped {dependents constrain}` | `held` | `app stays at 1.0.0: ` and the first cause of the row | ⊘, no Retry |
| `skipped {not in manifest}` | `gone` | `app stays at 1.0.0. tools does not offer it any more.` | ⊘, no Retry |
| `failed` or `manual recovery` | | `Reinstall failed for app: lock held.` The causes are in Messages | ⊘ |

A skipped row has no version, so the browser reads the record for it, without the network. `targetRow` takes a failed row named `(reinstall)` as the failure of the plugin. The command never names a marketplace in such a row.

A failed reinstall offers no Retry yet. The plan of Y30 adds it.

| Case | Result and what must not happen | Fault |
| --- | --- | --- |
| R31-form | `app` is in Base alone, `both` in Base and Local, and the offered `lib` has a hook that Pi cannot run. The marker is on `Keep data` in all three forms. `Enter` checks the box and starts nothing: declarations and staged files stay as they were. The form of `lib` names `unsupported hooks` | `lost omission` |
| R32-delete, R32-keep (only Pi) | The user deleted a staged file. `Reinstall` brings it back and deletes the data folder. With `Keep data` the file in that folder keeps its text, and the result says `Data kept.` | `lingering data`, `lost data` |
| R32-failed (only Pi) | Another process holds the lock of the scope. The reinstall fails, and the saved data keeps its text although `Keep data` is off | `lost data` |
| R33-moves | The result names both versions, the omission and `Data kept.` The page says `partially installed`, and the record has 2.0.0 | `lost versions` |
| R34-offline (only Pi) | The git host answers 503. `Reinstall` brings the deleted skill back, and the host gets no request | `unexpected request` |

## Update of several plugins

`Actions ^A` stands at the end of the Scope row of Installed while a plugin is installed. The key opens `Plugin actions`. The page of a marketplace has the same `Update plugins`. Its form names the scope of the record, and the marker starts on `Configurations`.

One command does the work, and it takes the words `--scope`, `--local` and `--partial` from the form. The browser gives it no offer, so Partial is general consent here. `bulkReport` in `edge/browser/bulk-outcome.ts` puts each target of the command in one place, from the rows and from the events of the run.

| Typed row or event | Where the result names the plugin | Line in Messages |
| --- | --- | --- |
| `updated`, or `partially-installed` | Counted in `Updated 2 plugins.` | `app@tools [user]: 1.0.0 → 2.0.0.` |
| The same, with a reason of a lost part | Also in `Content left out:` | ` Content left out (unsupported hooks).` behind the versions |
| `skipped {up-to-date}` | Nowhere. When every plugin is current: `Already up to date.` | None |
| `skipped` for a new version that needs Partial | `Needs Partial:` | `needs Partial (unsupported hooks).` |
| `skipped`, disabled, with a newer version | `Disabled, not installed:` | `disabled. The offered version is recorded, nothing installed.` |
| `skipped {not in manifest}` | `No longer offered:` | `not offered any more.` |
| `skipped {dependents constrain}` | `Held:` | `stays at 1.0.0.` and then the cause |
| `failed`, and each reason that nobody knows | `Failed:` | The reason, and then the causes |
| A started target without a row or an event of its own | `Not started:` | `not started.` |

The groups stand in the order `Needs Partial`, `Disabled, not installed`, `Content left out`, `No longer offered`, `Held`, `Failed`, `Not started`. A plugin that is held, that failed or that did not start makes the result an error. The other groups do not. When the rows and the events do not fit together, the browser shows the text of the command as an error.

| Case | Result and what must not happen | Fault |
| --- | --- | --- |
| B1-actions | No `Actions ^A` while nothing is installed, and the key draws nothing. After an install the key opens the page | `lost scope action` |
| B2-installed | The form opens on `All`. `app` and `tool` move, `lib` needs Partial and keeps 1.0.0, and `off` stays disabled | `wrong neighbor` |
| B2-count (only Pi) | The git host holds its answer: `Updating ghp@gits: 1 of 2 done`, without Cancel. `Ctrl+X` changes nothing | `lost progress` |
| B3-market | The form opens on `Configurations`. Both plugins of `tools` move, `lib` with a part left out, and the plugin of `more` keeps 1.0.0 | `wrong neighbor` |
| B4-local | `both` and `loc` move, and `app`, which only Base declares, keeps 1.0.0. The message has the whole command | `wider update` |
| B5-causes (only Pi) | Seven plugins. Each one that did not move stands in its group, and its line has the reason | `lost group` |
| B6-stopped (only Pi) | The marketplace `gits` cannot be synced, so the command ends there. The files of the User scope stay as they were, and the three plugins that never began are under `Not started` | `lost group` |
| B7-none | Four sentences for four empty updates. No reload is due, and the record keeps its bytes | `false reload` |

## Reinstall of several plugins

`Reinstall plugins` stands in `Plugin actions` and on the page of a marketplace with an installed plugin. The form has the scopes of `Update plugins`, `Configurations`, and `Keep data`. The marker starts on `Keep data` in both places, so the key that opens the form cannot start the command, however often it comes.

The command goes through every target and shows its rows at its end, so it needs no events. `reinstallReport` in `edge/browser/bulk-outcome.ts` reads them.

| Typed row | Where the result names the plugin | Line in Messages |
| --- | --- | --- |
| `reinstalled` | Counted in `Reinstalled 2 plugins.` | `app@tools [user]: reinstalled.`, or both versions |
| The same, with a reason of a lost part | Also in `Content left out:` | ` Content left out (unsupported hooks).` behind it |
| `skipped {already disabled}` | `Disabled, not reinstalled:` | `disabled. Nothing reinstalled.` |
| `skipped {not in manifest}` | `No longer offered:` | `not offered any more.` |
| `skipped {dependents constrain}` | `Held:` | `stays at 1.0.0.` and then the cause |
| `failed`, `manual recovery`, and each reason that nobody knows | `Failed:` | The reason, and then the causes |
| The row `(reinstall)` | The whole command failed: `Reinstall failed: unreadable.` | The causes alone |

The reason `data kept` gives `Data kept.` once, at the end. A result in which every plugin is disabled is one sentence with the target, such as `Every installed plugin of User scope is disabled: nothing reinstalled.`

The browser shows the text of the command as an error when it cannot say where each target stands: for two rows of one target, for a row of another kind, and without a row when the command did not say that it had no target. An invalid `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL` can end the command after some plugins, and then it shows no row. The result says so: `Some plugins may be reinstalled already. Reload Pi to use them.`

| Case | Result and what must not happen | Fault |
| --- | --- | --- |
| B8-installed | The form opens on `Keep data`, and `Enter` there starts nothing. Both scopes come in again, and their files keep their text | `lost data` |
| B8-market | The saved data of `app` and `lib` is gone, and that of `fmt` in another marketplace is not | `lost data` |
| B9-disabled | `off` stays disabled and is named, and so is `lib`, which lost its hook. In User scope every plugin is disabled, and its files keep their bytes | `lost group` |

## Prune

`Prune unused dependencies` is the last row of `Plugin actions`. Its form opens on the scope: User, or Project when only Project holds a record. `Dry run` starts off. The browser chooses no plugin. The command selects under its own lock, and the result comes from its rows.

| End of the command | Result |
| --- | --- |
| Rows of a dry run | `✓ Would prune 2 unused dependencies: lib@tools, old@tools`. No reload is due |
| Rows of removed plugins | `✓ Pruned 2 unused dependencies: lib@tools, old@tools`. A reload is due |
| Some rows removed and some failed | `⊘ Pruned 1 unused dependency: free@tools. Failed: mid@tools. See Messages.` A reload is due |
| `prune-empty` | `✓ No unused dependencies to prune.` Nothing else gives this sentence |
| A failed row and nothing removed | `⊘ Prune failed: lock held. See Messages.` The form stays |
| Anything else | The text of the command, as an error |

| Case | Result and what must not happen | Fault |
| --- | --- | --- |
| P30-form | Records in Project alone: the form opens on Project. After an install in User it opens on User. Every choice works by key and by pointer, and Escape changes no file | `wrong scope` |
| P31-dry | Two names, and every file of both scopes keeps its bytes. The message has `--dry-run` | `write on cancel` |
| P32-prune | The records, the staged skills and the saved data of both plugins are gone. The unused `mid` of Project stays | `lingering data` |
| P32-none | The sentence, also for a dry run, and no reload | `false reload` |
| P33-kept (only Pi) | `own`, which the user installed later by name, stays, and so does `dep` of the disabled `app`. Only `free` goes | `lost data` |
| P34-locked (only Pi) | Another process holds the lock. The dry run answers, the prune fails and changes no file, and after the release the same form prunes | `write on cancel` |
| P34-unreadable (only Pi) | The manifest of `app` is broken, so nobody knows what it needs. The dry run and the prune are errors, and no file changes. The message names `app` | `wrong reason` |
| P34-changed (only Pi) | The dry run names `old`. Another Pi installs `old` by name and removes `tool`. The prune takes `fresh`, says so, and `old` stays | `wrong reason` |

## Retry and Messages

A failed operation keeps `Retry` in its message, and its result ends with `See Messages.` Both come from `retrySelection` in `edge/browser/retry.ts`, so they always agree.

| First attempt | Offered while | What Retry runs |
| --- | --- | --- |
| Update of one plugin | The scope still has it, and the chosen configuration declares it, or nothing does and it is a dependency | The same command, with scope, configuration, Partial and Map model |
| Reinstall of one plugin | The same, and the plugin is enabled | The same command, with `Keep data` as it was |
| Update or reinstall of several | One of the failed or not started plugins still passes the test above | One command for each of them, in their order. When the first attempt failed before it named a plugin, the same command again |
| Prune | Always | The same scope and `Dry run`. The command selects anew |

There is no Retry for a result without an error, and none for the ends `needs-partial`, `offer-changed`, `held`, `recorded`, `gone`, `disabled` and `overridden`. The same choice would end the same way.

The pin repeats a whole command. It has one failure for a whole command and starts it again with the old choices, so it would also update what is done already. Pi knows what is left and runs only that. So the two sides are compared only where Retry repeats one command: Y30-update, Y30-reinstall, Y35-prune and X33-half.

Consent follows the command. The repeated update of one plugin compares the offer with what the form of the first attempt showed (Y34-changed). Partial of a bulk form was a consent to whatever stays out, so it goes with each command of the rest.

A Retry of several plugins has no Cancel. Closing the browser stops none of its commands (Y31-closed). When Pi itself reloads or changes its session, the running command ends, no later one starts, and the message is lost. Installed then shows the version of each plugin.

A result that needs more than two rows starts with `See Messages.` The message always has all of it, one line for each plugin, the scopes, and the command. `Open plugin` leads to the plugin in the scope of the operation, and `Open marketplace` to the marketplace. A message over both scopes has neither, and one of a prune has neither.

| Case | Result and what must not happen | Fault |
| --- | --- | --- |
| Y30-update | The lock is held. After the release, Retry updates `app` with `--local --map-model`, and the new result stands above the old one | `lost option` |
| Y30-reinstall | The same with `Keep data`. The saved file keeps its text | `lost data` |
| Y31-rest (only Pi) | Two Retries: `three` succeeds in the first one, `one` and `two` in the second. `app`, which was done, gets no command | `lost option` |
| Y31-closed (only Pi) | The browser closes while the host holds its answer. Both records say 2.0.0 before another browser opens | `lost progress` |
| Y34-changed (only Pi) | A second hook came to the offer. Retry opens the form with Partial off, and nothing changes until the user agrees | `newer version` |
| Y35-prune | After the release, Retry prunes User. `own` of Project stays | `lost retry` |
| X30-rows | At 60 columns, an update and a prune name Messages first, and their messages have every name | `late pointer` |
| X31-message | Five lines for five plugins, with four lost hooks, though the result counts one of them. No `Open plugin` | `lost plugin line` |
| X33-half (only Pi) | `rollback partial`. The message has the command that repairs it. After the file is gone, Retry updates | `lost retry` |

## One browser, one reload

V30-journey goes through all four single operations of this phase without a stop between them. The running Pi answers for its skills, not the disk.

| Case | Result and what must not happen | Fault |
| --- | --- | --- |
| V30-journey | `app` is updated to a version with a second skill and reinstalled with `Keep data`. `kit` goes, and its unused dependency `lib` with it. A prune finds nothing more. The reload notice stands from the first result on, and Messages has four rows with their commands. After one `Ctrl+R` the same process has `app-skill` and `app-extra`, and no skill of `kit` or `lib`. The saved file of `app` keeps its text. The next browser has no message and no notice | `lost result` |

The pin runs the scenario up to the reload, and the comparison covers the same part.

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
| U30 | `Update now` on every installed plugin | 05-03 | 52 blocks of rows in 14 features have it below `Disable plugin` or `Enable plugin` |
| U31 | The form: rows, opening row with and without Partial | 05-03 | U31-form. `plugin-browser.test.ts` has a partial installation and a failed read |
| U32 | Installed, offered and unknown version (D) | 05-03 | U31-form, U32-unknown. `update-form.test.ts` has every pair of versions |
| U33 | Info in the form shows the offer | 05-03 | U33-info. `info-rows.test.ts` has a server, an option and a partial installation |
| U34 | Updated, also with the same version | 05-03 | U34-plain, U34-same |
| U35 | Up to date | 05-03 | U35-current, and the second half of U34-plain |
| U36 | Needs Partial: nothing changes, form stays | 05-03 | U36-partial. `plugin-browser.test.ts` has a form whose offer changed |
| U37 | With Partial: omissions named | 05-03 | U37-omits |
| U38 | Offer changed after consent: nothing changes, asked again | 05-04 | U38-moved, U38-grown, U38-fewer, U38-unknown, U38-disabled. `omitted-parts.test.ts` has each kind of part |
| U39 | Disabled: version recorded, nothing installed | 05-04 | U39-disabled |
| U40 | Held by a dependent's range | 05-04 | U40-held. U40-locked has the lock. `browse.test.ts` has a range that chose an older version, and the failed rows of the marketplace and of the command |
| R30 | `Reinstall` on an enabled plugin only | 05-05 | 67 blocks of rows in 16 features have it below `Update now`, and no page with `Enable plugin` has it |
| R31 | The form, opens on Keep data (D) | 05-05 | R31-form. `plugin-browser.test.ts` has a new offer under an open form and a failed read. `update-form.test.ts` has each kind of offer |
| R32 | Data folder with and without Keep data, and after a failure | 05-05 | R32-delete, R32-keep, R32-failed |
| R33 | Version change, omitted content, `Data kept.` | 05-05 | R33-moves. `handlers/plugin/browse.test.ts` has each typed row |
| R34 | Works offline | 05-05 | R34-offline |
| N30 | Keep data off, Prune on, both absent while the other configuration declares it | 05-02 | N30-options. M4-cancel has the form of two configurations without the options |
| N31 | The question: lists first, Cancel selected, scroll at 60×20 | 05-02 | N31-names in all 16 folders. `plugin-browser.test.ts` has the long question |
| N32 | It names prune members and dependents (D) | 05-02 | N31-names, R11-dependent. `removal-text.test.ts` has hostile names and each mix of enabled and disabled plugins |
| N33 | Data folder, also of pruned plugins | 05-02 | N33-delete and N33-keep, on the real disk |
| N34 | More would go: refusal, fresh question. Fewer: proceeds | 05-02 | N34-more, N34-fewer, M4-retain, M4-delete. `uninstall.test.ts` has the check under the lock |
| N35 | Undeclared dependency that is needed: reason, no button | 05-02 | N35-needed |
| N36 | Dependents are disabled after Reload | 05-02 | N36-reload proves the opposite: they still load. See "Reviewed differences" |
| N37 | Unreadable catalog: the question says so | 05-02 | N37-unreadable. An invalid configuration gives the same question without a name, in `removal-preview.test.ts` |
| N38 | After the removal: back to the list | 05-02 | M3-confirm |
| B1 | `Actions ^A`: rows, order, when it shows | 05-06 | B1-actions. `plugin-browser.test.ts` has the click and the key. 05-07 added `Reinstall plugins` and `Prune unused dependencies` |
| B2 | Update plugins on Installed | 05-06 | B2-installed in all 16 folders, B2-count |
| B3 | Update plugins on a marketplace page | 05-06 | B3-market |
| B4 | One command for both scopes, `Local only` | 05-06 | B2-installed, B4-local. `handlers/plugin/browse.test.ts` compares the words of the command with the form |
| B5 | The result names every plugin left out, by cause | 05-06 | B5-causes, B2-installed, B3-market. `bulk-outcome.test.ts` has every kind of row, and one result with 40 plugins that failed |
| B6 | An abort names what was not started (D) | 05-06 | B6-stopped. `update-flow.test.ts` has the events of each end |
| B7 | Nothing installed, all up to date | 05-06 | B7-none |
| B8 | Reinstall plugins, both places, opens on Keep data (D) | 05-07 | B8-installed in all 16 folders, B8-market. `plugin-browser.test.ts` has the opening key three times more |
| B9 | It names the disabled ones that it left alone | 05-07 | B9-disabled. `bulk-outcome.test.ts` has each target with disabled plugins alone |
| P30 | Prune form: scope, Dry run, action | 05-07 | P30-form in all 16 folders |
| P31 | Dry run: names, no change, no reload | 05-07 | P31-dry |
| P32 | Prune: names, reload due. Nothing to prune | 05-07 | P32-prune, P32-none |
| P33 | Explicit plugins and dependencies of disabled ones stay | 05-07 | P33-kept |
| P34 | Lock held, unreadable catalog, change after a dry run | 05-07 | P34-locked, P34-unreadable, P34-changed |
| X30 | Two rows and `See Messages.` for each new kind | 05-08 | X30-rows in all 16 folders. `plugin-browser.test.ts` has the rows of the other kinds |
| X31 | Messages: command, scopes, causes, full lists | 05-08 | X31-message. `plugin-browser.test.ts` "Every end of a change has a message" goes over every kind, and a new kind without a row does not compile |
| X32 | Work rows `Updating`, `Reinstalling`, `Pruning`, no Cancel, also after closing | 05-04 | X32-closed. `plugin-browser.test.ts` "has no Cancel, and it ends after the browser closes" has Enable, Disable, Uninstall, Update, Reinstall, `Reinstall plugins` and Prune |
| X33 | Half-failed update: the hint | 05-08 | X33-half |
| Y30 | Retry of Update and Reinstall of one | 05-08 | Y30-update, Y30-reinstall |
| Y31 | Retry of a bulk run: failed and not started only | 05-08 | Y31-rest, Y31-closed. `handlers/plugin/browse.test.ts` has the words of each command |
| Y32 | No Retry for needs Partial, held, `stays installed` | 05-08 | No case of its own. `retry.test.ts` has every kind |
| Y33 | Retry of a removal asks again with new facts | 05-02 | Y33-again, Y4-remove |
| Y34 | Retry with Partial after the offer changed opens the form | 05-08 | Y34-changed |
| Y35 | Retry of a prune | 05-08 | Y35-prune |

## Reviewed differences

The rows of the table in "Rules of the comparison" are lasting differences from the pin. The pin keeps `(Base, Local)` when the two values differ, its message of a refused change leads nowhere, and its Info names neither what a plugin needs nor who needs it.

The pin says before a removal: `Any plugins that require this plugin will be disabled on the next load.` That is false in Pi, and the browser does not say it. Measured on commit `e7e6c9c7`, with `lib` that needs `app`: after the removal of `app` and a load, `lib` still loads, and the load reports `app` as `will install`. No load disables a plugin (APL-D1). The next `/claude:plugin apply` installs `app` again, and it disables `lib` only when that fails. The question says this instead. N36-reload repeats the first half.

The pin always offers `Uninstall`. Pi has only `Cancel` when the command would refuse: for a dependency that another plugin needs, and when nobody can read who needs the plugin.

The reviewed differences of [04-CASES.md](../04-compatibility-and-batch-installs/04-CASES.md) still hold, but for its first one: `Update now` and `Reinstall` are there, so both sides now show the same page of an installed plugin at every size. The routes that ended before that page go on, see "Longer routes".

The pin has no row with the versions on the form of an update, and its result names no version. Pi has both, and the table in "Rules of the comparison" gives them to the pin. The table with two rows that the research suggested is not there: one row in the words of Info says the same.

The page of a disabled plugin on the pin says `Update introduces unsupported content; see Info.` when the offered version leaves parts out. Pi says that on the page of an enabled plugin only. The form of the update opens on Partial in both cases, and Info has the parts. So U38-disabled is compared with an offer that Pi can use whole.

An update of several plugins on the pin takes a new version with Partial and does not say that parts stay out. Pi names such a plugin under `Content left out`, and the seed gives the pin the same words. A reinstall of several plugins on the pin already has that group.

The message of an update that had nothing to do leads nowhere on the pin. In Pi it has `Open marketplace` when the command named one, as every message about a marketplace has. B7-none does not open that message on either side.

`Reinstall plugins` on the pin starts with the marker on `All`, or on `Configurations` for a marketplace. In Pi both forms open on `Keep data`, below the scopes, and the seed moves the marker of the pin there (D-13).

The pin updates from the facts that it holds, so no command of it stops early. In Pi the command first syncs each marketplace, and a sync that fails ends the command (PUP-2). The plugins that it never reached stand under `Not started`, and the marketplace under `Failed`.

## Prohibitions that a person must judge

No tool checks these sentences as a whole. Each row says where to look.

| Rule | Where the proof is |
| --- | --- |
| PBL-06. The browser must never show a state that another configuration overrides as the effective one | The mark and the status of a plugin come from the merged configuration and the record, through the rows of `list`. `pluginLayer` in `handlers/plugin/browse.ts` adds which configuration decides. E32-base picks Base under a Local that decides, and the page keeps the state of Local |
| PBL-06. The browser must never offer a change without naming the plugins that it affects, as far as they can be read | Info has them (E33, E36). A blocked Disable names them (E34), and Enable names what came back (E35). The order of the state is that of the command: `readDependents` uses `withoutDisabledHolders`, as Disable does |
| PBL-08. The browser must never remove a plugin or its data that the question did not name | The command compares the names under the lock (N34-more), so an old question cannot remove more. The sentence about the data covers the dependencies (N33-delete, N33-keep). Someone has to judge whether the sentences say it plainly enough |
| PBL-08. Saved data must never be deleted when the user chose Keep data, or without a sentence of the question that says so | N33-keep and Y33-again read the files after the removal. The sentence stands above the names in every question that removes the plugin |
| PBL-08. A failed read of the dependents must never look like a plugin that nothing needs | N37-unreadable. In `plugin-browser.test.ts`, a read that throws gives the same question, with `Cancel` alone |
| PBL-08. A question must never promise what Pi does not do | N36-reload shows what a load does. `removal-text.ts` has every sentence |
| PBL-07. The form must never present the offered version as the one that the update will install | `versionLine` in `update-form.ts` has every sentence of the form. The result takes both versions from the row of the command |
| PBL-07. An update without Partial must never leave out a part without saying so | `--partial` comes from the box alone, and the command refuses without it (U36-partial, on the disk) |
| PBL-07. A reinstall must never delete saved data without a sentence that says so | The form always opens, with the box and the sentence in R31-form. A double Enter only checks the box. R32-failed keeps the data after a failure. No question follows the form, so someone has to judge whether the sentence is enough |
| PBL-07. A command on several plugins must never read as finished when it stopped early | B6-stopped. `bulkReport` puts each target that never began under `Not started`, and rows that do not fit make an error. Someone has to judge whether the names of the groups say enough |
| PBL-07. A form must never change more than it says | B3-market and B4-local read the records of the plugins that had to stay. `handlers/plugin/browse.test.ts` has each word of the form |
| PBL-07. A reinstall must never leave out a part without saying so | The form names the kinds of parts before the run, and the result says it again (R31-form, R33-moves). The offer can move between the form and the run, and then only the result says it |
| PBL-07. A consent must never cover a part that the form did not name | U38-moved, U38-grown, U38-unknown and U38-disabled, on the disk. The limits of the check are above, in "Consent to what an update leaves out" |

| PBL-09. A dry run must never be shown as a removal, and a prune must never take a plugin that the user installed | P31-dry and P33-kept, on the disk. `pruneReport` takes only rows of the kind that the choice asks for. Someone has to judge whether `Would prune` is plain enough |
| PBL-07. A bulk reinstall must never start from the key that opened its form | `plugin-browser.test.ts` "the key that opens the form for … cannot start it", in both places. The marker of B8-installed stands on the box |

## Flagged assumptions

- PBL-06: two configurations that declare the same state show no override. `browse.test.ts` has the pairs of values, and nobody asked a user whether the row should say more.
- PBL-06: a scope whose records cannot be read offers no change of its plugins. The browser does not open then, and it keeps the lists that it has when a later read fails.
- PBL-08: when the plugin is gone but its data folder cannot be deleted, only the debug log knows. So the result says when data was kept, and never that it was deleted.
- PBL-08: a plugin that needs the removed one and that came after the question does not refuse the removal. The result names it. Only one more plugin that goes refuses.

- PBL-09: when a prune removes a plugin and its data folder cannot be deleted, only the debug log knows. The result says which dependencies went, and nothing about their data. This is an assumption without a check in the browser.
- PBL-09: the list of a dry run is information. The browser does not compare it with the prune that follows (P34-changed).

## Pi only

| Case | Why the pin cannot show it |
| --- | --- |
| E34-needed | The pin disables a plugin that another one needs |
| E35-back | The pin brings no dependency back |
| E36-unreadable, N37-unreadable | The pin reads no file, so no catalog can break |
| N33-delete, N33-keep, Y33-again | The pin has no data folders. The scenarios read the files on disk |
| N34-more, N34-fewer, Y33-again | The pin has no second session and no lock. The check of the names under the scope lock is proved in Pi and in `uninstall.test.ts` alone |
| N35-needed | The pin removes a dependency that another plugin needs |
| N36-reload | The pin loads nothing |
| U32-unknown, U34-same, U38-moved, U38-grown, U38-fewer, U38-unknown, U38-disabled | The pin has no repository and no commit |
| U40-held | The pin updates a plugin that another one holds back |
| R32-delete, R32-keep, R32-failed | The pin has no data folders and no staged files |
| R34-offline | The pin has no host that counts requests |
| X32-closed | The pin ends each update at once |
| B2-count | The pin ends each update at once |
| B5-causes | The pin holds no plugin back, and no update of it fails or finds a plugin that left its marketplace |
| B6-stopped | No command of the pin stops early |
| P33-kept | The pin has a rule of its own for unused dependencies, and no files |
| P34-locked, P34-changed | The pin has no lock and no second session |
| P34-unreadable | The pin reads no manifest, so none can break |
| Y31-rest | The pin has one failure for a whole command, and its Retry repeats that command |
| Y31-closed | The pin ends an operation at once, so nothing outlives its browser |
| Y34-changed | The pin takes no second look at an offer |
| X33-half | The pin has no files, so none can be in the way of a skill |

## Where the two sides are not compared

| Cases | What the comparison shows instead |
| --- | --- |
| E34-needed | Info of `lib` with `Required by: top@tools` |
| E35-back | The list and the page of the disabled `app` |
| E36-unreadable | Info of `lib` beside `other@spare`, while both catalogs can be read |
| N33-delete, N33-keep | The whole removal of an `app` without a dependency |
| N34-more | The whole removal of `app`, while `other` still needs `lib` |
| N34-fewer | The whole removal of `app` and `lib` |
| N35-needed, N37-unreadable | The form of the removal, up to `Uninstall` |
| N36-reload | The whole removal, with `top` and `off` in the question and `top` in the result |
| Y33-again | The failure and the question after Retry, while `other` still needs `lib` |
| U32-unknown | The form and Info of a git plugin whose offer is known |
| U34-same | The same update, without a new commit |
| U38-moved, U38-grown, U38-fewer, U38-unknown, U38-disabled | The form of an update whose offer does not move |
| U40-held | The form, up to `Update` |
| R32-delete, R32-keep | The whole reinstall and its message, without a file in the data folder |
| R32-failed | The failure and its message, without a file in the data folder |
| R34-offline | The same reinstall of a git plugin |
| X32-closed | The whole update, and then `Ctrl+C` |
| B2-count | The whole update of two plugins |
| B5-causes | An update of the Project scope, with `Needs Partial` and `Disabled, not installed` |
| B6-stopped | An update of the User scope |
| P33-kept | The whole prune of the same records |
| P34-locked | The prune that fails, without the dry run |
| Y31-rest | An update of both scopes and its message, without a failure |
| Y31-closed | The whole update of two plugins, and then `Ctrl+C` |
| Y34-changed | The failure and its message, up to `Retry` |
| P34-unreadable | The form with both states of `Dry run` |
| P34-changed | The dry run and its message |

### Longer routes

These routes ended before the page of an installed plugin, because the pin had two rows more there. They now go on to the end of their scenario. The table in [04-CASES.md](../04-compatibility-and-batch-installs/04-CASES.md), "Where the two sides are not compared", is older.

| Case | What the comparison has now |
| --- | --- |
| H1-partial | The install with Partial, the page of the partial plugin, both messages, and the way back |
| H5-scope | The install in Project and its message. Only Pi compares the records of both scopes |
| J1-remote | The install and its message. Only Pi counts the requests |
| J2-omits | The install after the download, the page and both messages |
| J3-unavailable | Info, the page and the list of messages. The message itself has a reason and `Open plugin` in Pi alone |
| Q3-keep | `old` is disabled on Installed, and Browse still shows both boxes checked |
| U37-omits | The update with its result |
| Z5-journey | As before. It matches at 60x20 without a rule of its own |
| H6-second | The route has the description of the plugin, as the scenario does. It showed at 61x21 that Pi put two facts on one row while there was still room for one each. That rule kept room for the two rows that only the pin had, and it is gone |

Q1-box stays short. With `Fetch plugins`, an installed plugin and a long source, which adds `Info`, the pin has eight actions on the page of a marketplace and packs its facts at 60x20. Pi has five of them. The other three are `Update marketplace`, `Enable autoupdate` or `Disable autoupdate`, and `Remove marketplace`. They belong to Phase 6, and with them the rest of the route. Until then a shared case on that page has at most seven actions on the pin, one row of a result and the reload notice.

## Weak proofs

- The case where another Pi writes Local between the look and `Space` on the list has a unit test alone, in `plugin-browser.test.ts`: "Space on the list says so, and the next Space writes Local".
- No scenario shows the browser with a reinstall that a dependent holds back, or a plugin that the marketplace no longer offers. `handlers/plugin/browse.test.ts` and `change-outcome.test.ts` have the rows of the command.
- R32-failed and R34-offline passed the first time that `Reinstall` could run. Their proof is the fault run.
- The new scenarios of N31 and N34 to N37 were written after the code of the question. Their proof that they can fail is the fault run, not a run against the old code.
- P33-kept and the three cases of P34 have no red run. They were written after the code of the prune.
- An error that ends a reinstall of several plugins before its rows has a unit test alone.
- B1-actions has its red run in the first change. B3-market, B4-local and B7-none were written after the code of the forms, and passed the first time that they ran in Pi. Their proof is the fault run.
- X30-rows, X31-message and X33-half have no red run of the product. Their first runs failed at rows that the scenario had wrong. Their proof is the fault run.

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

### What Uninstall keeps

| Check | Result |
| --- | --- |
| Red in Pi before the change | `uninstall.feature`: 15 of 18 scenarios failed, at the rows of the form or at the keys that expect them. `0502/red1.log` |
| Faults and clean run | 22 of 22 faults failed at their step, 22 of 22 clean runs passed |

### What a removal takes and who needs the plugin

| Check | Result |
| --- | --- |
| Faults and clean run | `0502/t2`: 25 of 25 faults failed at their step, 25 of 25 clean runs passed. These are all cases that open the form or the question and whose scenario changed, and M3-confirm and M4-cancel |
| Pin | `node scripts/tui-scenarios.mjs`: 207 passed |
| N30-options and N31-names in all 16 folders | 32 of 32 matched. `shard-mx-0.log` to `shard-mx-3.log` |
| All cases at the default size and at 60x20 | Four parts, 618 names asked, 620 of 620 folders matched. `shard-full-0.log` to `shard-full-3.log` |
| Ledger | 340 rows. `--audit-cases`: adapter 321, builtin 19 |

### Update of one plugin

| Check | Result |
| --- | --- |
| Red in Pi before the change | U34-plain failed at the rows of the page: `‹ Uninstall · app` instead of `❯ Update now`. U31-form and U33-info failed at the note and at the row of the versions. `0503/red1.log`, `0503/red2.log` |
| Faults and clean run | `0503/t1`: 57 rows, the 56 whose page gained `Update now` and U34-plain. `0503/t2`: U31, U32 and U33. `0503/t3`: U34-same, U35, U36 and U37. Every fault failed at its step, and every clean run passed |
| Pin | `node scripts/tui-scenarios.mjs`: 213 passed |
| U31-form in all 16 folders and U33-info in three | 19 of 19 matched. `shard-t3u31-0.log` to `shard-t3u31-3.log` |
| All cases at the default size and at 60x20 | Five parts, 634 names asked, 636 of 636 folders matched. `shard-t3full-0.log` to `shard-t3full-4.log` |
| Ledger | 348 rows. `--audit-cases`: adapter 329, builtin 19 |

### Consent, a held update and a closed browser

| Check | Result |
| --- | --- |
| Red in Pi before the change | U38-moved, U38-grown, U38-unknown and U38-disabled failed at the rows after `Update`: the update had gone through, for example `✓ Updated app: 1.0.0 → 3.0.0. Omitted: unsupported mcp.` U38-fewer passed. `0504/red1.log`. U39-disabled failed at the row of the components, which the scenario lacked. U40-held failed at the result, which was the raw text of the command. U40-locked failed at `See Messages.`, which the scenario had too much. `0504/red2.log` |
| Faults and clean run | `0504/t3b`: 9 of 9 faults failed at their step in the adapter profile and 1 of 1 in the builtin profile. Every clean run passed |
| Pin | `node scripts/tui-scenarios.mjs`: 214 passed |
| All cases at the default size and at 60x20 | Five parts, 652 names asked, 654 of 654 folders matched. `shard-p4full-0.log` to `shard-p4full-4.log` |
| W5-toggle and W6-away | Each failed in some runs since Info names who needs a plugin, with `Cannot inspect this plugin`. The scenarios hold the catalog of `tools` with a pipe, a second reader wanted the same catalog, and a pipe serves one reader. The other plugin now comes from `extras`, so only one reader is left. Five runs in a row passed, and `0504/t3c` has the new fault and clean runs |
| Ledger | 358 rows. `--audit-cases`: adapter 338, builtin 20 |

### Reinstall

| Check | Result |
| --- | --- |
| Red in Pi before the change | R32-delete, R32-keep and R32-failed failed at the page or the form, which had no `Reinstall`. `0505/red1.log`. R31-form failed at the form of `lib`, which had no line about left-out parts, and R33-moves at the result `✓ Reinstalled lib. Data kept. unsupported hooks`. `0505/red2.log`. R34-offline could not run there, because one of its steps had a wrong name, and it passed with the change |
| Faults and clean run | `0505/rec1`, `rec2` and `rec3`: each fault of a new scenario and of a page that gained the row failed at its step. `0505/inst` has the six other cases with a page of an installed plugin, one of them with the built-in MCP of Pi: six faults failed, six clean runs passed, and the ledger stayed the same |
| Pin | `node scripts/tui-scenarios.mjs`: 216 passed |
| All cases at the default size and at 60x20 | Seven parts, 664 names asked, 666 of 666 folders matched. `shard-p5fin-0.log` to `shard-p5fin-6.log` |
| H6-second at 61x21 | It failed on the page of `app`, `shard-p5long-6.log`. After the change of the packed page, all cases at 60x20 and at 61x21: 666 of 666 folders matched, `shard-p5sm-0.log` to `shard-p5sm-6.log` |
| Ledger | 364 rows. `--audit-cases`: adapter 344, builtin 20 |

### Update of several plugins

| Check | Result |
| --- | --- |
| Red in Pi before the change | B1-actions and B2-installed failed, because Installed had no `Actions ^A`. `0506/red1.log`. B2-count failed at `Updating ghp@gits: 1 of 2 done`, B5-causes at the groups, and B6-stopped at `Not started`. `0506/red2.log` |
| Faults and clean run | `0506/rec2`: each fault of the 8 new cases and of 13 cases whose rows moved failed at its step, and every clean run passed. `0506/moved2` has the other cases with the page of a marketplace or `Plugin actions`, and four with the fault `lost names` |
| Pin | `node scripts/tui-scenarios.mjs`: 221 passed |
| All cases at the default size and at 60x20 | Four parts, 680 names asked, 682 of 682 folders matched. `shard-full-0.log` to `shard-full-3.log` |
| Self-test of the comparison | 38 passed. The test of `offersFetch` went with that rule |
| B2-installed | All 16 folders matched |
| Ledger | 372 rows. `--audit-cases`: adapter 352, builtin 20 |

### Reinstall of several plugins and Prune

| Check | Result |
| --- | --- |
| Red in Pi before the change | P30-form, P31-dry, P32-prune and P32-none failed at the row `Prune unused dependencies`, which was not there. `0507/t1-red.log`. B8-installed, B8-market and B9-disabled failed at `Reinstall plugins`. `0507/t2-red.log` |
| No red run | P33-kept, P34-locked, P34-unreadable and P34-changed were written after the code and passed at once. `0507/t3-a.log`. Their proof is the fault run |
| Faults and clean run | `0507/rec1`: 31 of 31 faults failed at their step, for the 11 new cases and for the 20 whose scenario changed since the last record. Every clean run passed |
| Pin | `node scripts/tui-scenarios.mjs`: 228 passed. `0507/pin-all.log` |
| B8-installed and P30-form in all 16 folders, and the others as the plan names them | 43 of 43 folders matched, and 13 more at 60x20 and 61x21. `shard-mx-0.log` to `shard-mx-5.log` |
| All cases at the default size and at 60x20 | Six parts, 702 names asked, 704 of 704 folders matched. `shard-full7-0.log` to `shard-full7-5.log` |
| All cases at 61x21 | Seven parts, 351 names asked, 352 of 352 folders matched. `shard-sm61-0.log` to `shard-sm61-6.log` |
| Ledger | 383 rows. `--audit-cases`: adapter 363, builtin 20 |

### Retry and Messages

| Check | Result |
| --- | --- |
| Red in Pi before the change | Y30-update, Y30-reinstall and Y34-changed failed because the result and the message offered no Retry. `0508/t1-red.log`. Y31-rest, Y31-closed and Y35-prune failed for the same reason. `0508/t2-red.log` |
| Negative run | Y31-closed with a loop that ends with its browser failed at the installation record. `0508/t2-neg-closed.log` |
| No red run | X30-rows, X31-message and X33-half. Their first runs failed only at rows that the scenario had wrong. `0508/t3-red.log`, `0508/t3-red2.log` |
| Faults and clean run | `0508/rec2` has 6 cases and `0508/rec3` the 3 of the messages. Every fault failed at its step, and every clean run passed |
| Pin | `node scripts/tui-scenarios.mjs`: 235 passed. `0508/pin-all.log` |
| X30-rows in all 16 folders, and the others as the plan names them | 27 of 27 folders matched. `shard-t3final-0.log` to `shard-t3final-3.log` |
| All cases at the default size and at 60x20 | Six parts, 720 names asked, 722 of 722 folders matched. `shard-full8-0.log` to `shard-full8-5.log` |
| Self-test of the comparison | 38 passed |
| Ledger | 392 rows. `--audit-cases`: adapter 372, builtin 20 |

### The journey

| Check | Result |
| --- | --- |
| No red run | V30-journey passed in Pi and on the pin the first time that its steps were right. No defect between two areas came up. Its proof is the fault run |
| Faults and clean run | `0509/rec1`: the fault failed at the step with the four messages, and the clean run passed |
| V30-journey in all 16 folders | 16 of 16 matched. `shard-j9-0.log` to `shard-j9-3.log` |

### The hold of a refresh

| Check | Result |
| --- | --- |
| R14-long before the repair | 5 of 12 clean runs failed at the page of `app` with `{unparseable}`. A count of the readers of the held pipe gave two in every run of R14-long and one in every run of R14-short. The second one was `readDependents`. A pipe serves one reader, so the other one read an empty catalog. `0507/r14-base-*.log`, `0507/fds.log` |
| R14-long after the repair | All reads of the catalog now wait for the one read of the pipe. The scenario did not change. 12 of 12 clean runs passed, and 6 of 6 fault runs failed at their own step. `0507/r14-clean-*.log`, `0507/r14-fault-*.log` |
