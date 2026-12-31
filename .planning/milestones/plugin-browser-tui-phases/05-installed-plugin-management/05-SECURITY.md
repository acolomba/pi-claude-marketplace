---
phase: "05"
slug: installed-plugin-management
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-27"
---

# Phase 5 — Security

`threats_open` counts what blocks: open threats of high severity.

## Trust Boundaries

| Boundary | What can go wrong |
| --- | --- |
| Catalog and plugin files to the browser | Names, versions and hooks are text of a stranger, and a broken file can look like an empty answer |
| Question to the locked command | The facts of the question can be older than the records |
| Another Pi to the same scope | It can add a dependent, a dependency or a configuration while a question is open |
| Browser to the network | Opening a page, a form or Info must contact no host. Only a confirmed command may |
| Form to the plugin repository | The source can move between the consent and the sync |
| Form to the typed command | A lost word makes the command wider |
| Typed command to the browser | One command serves both, but only the browser asked the user about an offer |
| Row of a command to the result | A failure can stand under another name, and an early end must not read as finished |
| One key to many data folders | A single press can delete the saved data of every plugin |
| Dry run to the later prune | The list can be old when the prune starts |
| Old message to a new command | Retry runs later, on data and consents of an earlier moment |
| Text of a message to a command | Shown text must never become what runs |
| Evidence to the repository | Reports come from terminals that showed sources and paths |
| Document to the user | Users follow a sentence about data or undo when it matters |

## Threat Register

The nine plans share the dependency check. The table counts it once.

Line numbers are those of `0553f5897`. Short names:
- `plugin-browser.ts`, `removal-text.ts`, `info-rows.ts`, `shown-command.ts`, `bulk-outcome.ts`, `change-outcome.ts`, `update-form.ts`, `retry.ts` and `browser-text.ts` are in `extensions/pi-claude-marketplace/edge/browser/`.
- `browse.ts` is in `edge/handlers/plugin/`.
- `uninstall.ts`, `prune.ts`, `removal-preview.ts`, `omitted-parts.ts`, `update-preflight.ts`, `update-flow.ts`, `materialize-latest.ts` and `reinstall-flow.ts` are in `orchestrators/plugin/`.
- Tests stand at the same place under `test/`. Features are in `features/plugin/tui/`.

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
| --- | --- | --- | --- | --- | --- | --- |
| T-05-01 | Information disclosure | `readDependents` | high | mitigate | A failed read is an answer of its own (`unknown`) with its own sentence, never an empty list, and the typed command refuses on its own. Evidence: `removal-preview.ts:48-88`; `info-rows.ts:233`; `removal-preview.test.ts:262`, `:326`, `:338`; `info-rows.test.ts:608`; E36-unreadable (`plugin-info.feature:516`). | closed |
| T-05-02 | Spoofing | Scope row, `changeOutcome` | medium | mitigate | The state comes from the merged configuration and the record. The end of a change comes from the status and reasons of its row, never from its text. Evidence: `browse.ts:115`, `:212`; `change-outcome.ts:79`; `browse.test.ts:1049`, `:1309`; E32-base (`installed.feature:449`). | closed |
| T-05-03 | Tampering | Names in `Required by:` and in causes | medium | mitigate | Names pass `clean`, and each line of a message passes `shownText`. Evidence: `info-rows.ts:233-238`; `plugin-browser.ts:2976-2983`; `info-rows.test.ts:608` (a name with control characters); `shown-command.test.ts:186`; `plugin-browser.test.ts:11090`. | closed |
| T-05-04 | Tampering | `decideRemoval` | high | mitigate | Under the scope lock, the command compares target, scope, configuration, `keepData` and `prune` with the question. Then it finds the unused dependencies with the function that the sweep uses. One plugin more than the question named refuses before any change; one fewer goes on. Evidence: `uninstall.ts:569-585`, `:615-622`, sweep `:1047`; `uninstall.test.ts:6994` (records, files and data folders unchanged); N34-more and N34-fewer (`uninstall.feature:1139`, `:1194`). | closed |
| T-05-05 | Information disclosure | `readDependents` and the question of a removal | high | mitigate | The browser reads the dependents again before each question. After a failed read, the question says so and offers only `Cancel`. The command also refuses. Evidence: `plugin-browser.ts:2291-2304`, `:2345-2353`; `removal-text.ts:47-68`, `:129-132`; `removal-text.test.ts:209`; `plugin-browser.test.ts:954`; `uninstall.test.ts:6314`; N37-unreadable (`uninstall.feature:1346`). | closed |
| T-05-06 | Tampering | Data folder in a removal | high | mitigate | The question says `Delete` or `Keep saved plugin data`, also for the unused dependencies. The choice travels as `--keep-data` and is part of what the command compares under the lock. Data goes only after the save. Evidence: `removal-text.ts:137-139`; `uninstall.ts:577`, `:1358`; `removal-text.test.ts:100`; `uninstall.test.ts:7083`, `:7169`; N33-delete and N33-keep read the folders (`uninstall.feature:240`). | closed |
| T-05-07 | Repudiation | Retry of a removal | high | mitigate | Retry reads the plugin again and opens a new question with `Cancel` selected. No path runs a removal straight from a message. Evidence: `plugin-browser.ts:2306-2317`, `:2515`; `plugin-browser.test.ts:10586`, `:10624`; Y33-again (`retry.feature:406`). | closed |
| T-05-08 | Spoofing | Lists in the question | medium | mitigate | Every name passes `clean`. A long question scrolls, and its buttons stay in view at 60x20. Evidence: `removal-text.ts:54-60`, `:88`, `:111-142`; `plugin-browser.ts:3872-3881`; `plugin-browser.test.ts:2858`; N31-names (`uninstall.feature:1082`). No test puts a hostile name into the question itself. That part is read in the code only. | closed |
| T-05-09 | Tampering | `Update` without Partial | high | mitigate | The browser adds `--partial` only from the box, and without it the command itself declines a version that leaves parts out. Evidence: `shown-command.ts:27-46`; `update-preflight.test.ts:1296`; U36-partial compares the files (`update.feature:472`). | closed |
| T-05-10 | Information disclosure | Offer in the form and in Info | high | mitigate | The form and Info read the offer through `info` without `--fetch`, so opening them needs no network (NFR-5). Evidence: `browse.ts:1135-1149`; `browse.test.ts:3835`; U32-unknown counts the requests at the git host (`update.feature:84`). It would not see a git command that sends no request. | closed |
| T-05-11 | Spoofing | Line of the versions | medium | mitigate | The form says `available` or `offered`, never that this version will be installed. The result takes both versions from the row of the command. Evidence: `update-form.ts:13`; `change-outcome.ts:124`, `:226`; `update-form.test.ts:50`; `change-outcome.test.ts:214`. | closed |
| T-05-12 | Tampering | Versions and names of components | medium | mitigate | Versions and names pass `clean`. A long version wraps and leaves every choice in view. Evidence: `browser-text.ts:18`; `info-rows.ts:76-94`; `update-form.test.ts:59`; `info-rows.test.ts:556`; `plugin-browser.test.ts:14903`. | closed |
| T-05-13 | Tampering | `preparePluginUpdate` | high | mitigate | After the sync and before the first change to the plugin or its dependencies, the command compares what the new version leaves out with what the form showed. Each new omission declines. This also holds for a disabled plugin, without Partial, and when nobody could read the offer. Evidence: `omitted-parts.ts:164-182`; `update-preflight.ts:1244`, `:1409-1420`; `materialize-latest.ts:105` before `:118`; `omitted-parts.test.ts:140`, `:329`; `update-preflight.test.ts:1262`; `update-flow.test.ts:8966`; U38-moved, U38-grown, U38-unknown, U38-disabled (`update.feature:544`, `:620`, `:752`, `:822`). Its known limits are in the log. | closed |
| T-05-14 | Tampering | Dependencies of the new version | medium | accept | The check does not compare what a dependency lacks. Info names the dependencies before, and the result names each one with what it lacks. Evidence: comment at `update-preflight.ts:1240-1243`; `05-CASES.md:188`; `dependency-move.test.ts:53` (a dependency move cannot receive the shown offer). The user accepted this limit on 2026-12-27, see the Accepted Risks Log. | closed |
| T-05-15 | Spoofing | `resultFor` | medium | mitigate | A failed row named after the marketplace or the command counts for the asked plugin. A row of another plugin never counts, and no raw text stands for a success. Evidence: `browse.ts:732`, `:751`; `browse.test.ts:1544`, `:2572`; U43-gone (`update.feature:1014`). | closed |
| T-05-16 | Denial of service | A host that does not answer | medium | mitigate | Each git command has a time limit of 120 seconds by default. Browsing goes on meanwhile, and the user can close the browser. Evidence: `platform/git-timeout.ts:14`; `plugin-browser.test.ts:8701`; X32-closed with a held answer (`operations.feature:149`). | closed |
| T-05-17 | Repudiation | Closed browser | medium | mitigate | The session gets the message and the reload mark before the browser reads any list again, so closing loses neither. Evidence: `plugin-browser.ts:2817`, `:2958-2994`; `plugin-browser.test.ts:6811`; X32-closed (`operations.feature:149`). | closed |
| T-05-18 | Tampering | Data folder of the plugin (Reinstall) | high | mitigate | The form always opens on `Keep data`, with the sentence that data is deleted without it. A second Enter only checks the box. The choice reaches the typed handler as `--keep-data`. Evidence: `plugin-browser.ts:1584-1588`; `removal-text.ts:24`; `plugin-browser.test.ts:15160`, `:15193`; `browse.test.ts:2633`; `reinstall.test.ts:603`; R32-delete and R32-keep read the folder (`reinstall.feature:87`). | closed |
| T-05-19 | Tampering | Failed reinstall | high | mitigate | The command returns before the deletion of the data unless the outcome is `reinstalled`. Evidence: `reinstall-flow.ts:319`, `:337`; `reinstall-flow.test.ts:3020`; R32-failed (`reinstall.feature:142`). That scenario fails on a held lock. For a failure in the middle of the copy, the proof is this order in the code. | closed |
| T-05-20 | Tampering | Parts that a reinstall leaves out | medium | mitigate | The form names the reasons before, and the result says what was left out and points to Info. Evidence: `update-form.ts:32`; `update-form.test.ts:101`; `plugin-browser.test.ts:15263`; R31-form and R33-moves (`reinstall.feature:6`, `:173`). | closed |
| T-05-21 | Information disclosure | Reinstall and its form | high | mitigate | Reinstall uses the copy on this computer and does not refresh the marketplace, and its form reads offline. Evidence: `reinstall-flow.ts:231` (`refreshSource: false`); R34-offline with a host that answers 503 (`reinstall.feature:210`). A missing copy, or a commit that the marketplace pinned since, is still downloaded after the confirmation. The README claims no offline reinstall. | closed |
| T-05-22 | Tampering | Scope and flags of a command for several plugins | high | mitigate | Before the handler runs, `runSelection` parses its own words and compares target, scope and every flag with the selection. A lost or extra word runs nothing. Evidence: `browse.ts:296-325`; `browse.test.ts:1620`, `:2070`; B3-market and B4-local read the plugins that had to stay (`bulk.feature:127`, `:209`). | closed |
| T-05-23 | Repudiation | Plugins that an update never reached | high | mitigate | The command reports its targets before the first one, and the report sorts each target once, also under `Not started`. Rows that do not fit give an error and no summary. Evidence: `update-flow.ts:529`, `:567`, `:663`; `bulk-outcome.ts:254`; `update-flow.test.ts:16845`; `bulk-outcome.test.ts:412`; B6-stopped and B10-thrown (`bulk.feature:444`, `:710`). | closed |
| T-05-24 | Tampering | Partial for many plugins | medium | mitigate | Partial is off each time the form opens. The message says for each plugin what was left out. Evidence: `plugin-browser.ts:2407`; `plugin-browser.test.ts:8471`; X31-message (`messages.feature:643`). | closed |
| T-05-25 | Denial of service | One failure hides the others | medium | mitigate | The groups have a fixed order, and the message has a line for each plugin, also with 40 of them. Evidence: `bulk-outcome.ts:447`; `bulk-outcome.test.ts:319`, `:367`; B5-causes (`bulk.feature:370`). | closed |
| T-05-26 | Tampering | Saved data of every plugin (bulk reinstall) | high | mitigate | The form opens on `Keep data` with its sentence, and the key that opened it cannot start it. Evidence: `plugin-browser.ts:2407-2424`; `plugin-browser.test.ts:8087`, `:8103` (three more Enter start nothing); B8-installed and B8-market read the files, also of a marketplace that had to stay (`bulk.feature:510`, `:577`). | closed |
| T-05-27 | Tampering | Dry run | high | mitigate | `--dry-run` is compared with the selection like every flag. `Would prune` comes only from rows of a dry run, and a dry run that removed something is an error. Evidence: `browse.ts:845`; `bulk-outcome.ts:221`; `browse.test.ts:2253`, `:2343`; `bulk-outcome.test.ts:581`; P31-dry (`prune.feature:92`). | closed |
| T-05-28 | Tampering | Plugins that somebody still needs (Prune) | high | mitigate | The browser selects nothing. The command finds the unused dependencies under the scope lock and can restore what it removed if the save fails. Evidence: `prune.ts:288-325`; P33-kept (`prune.feature:248`). | closed |
| T-05-29 | Repudiation | Failed read of the dependencies (Prune) | high | mitigate | Only the command's own word `prune-empty` gives "nothing to prune". Any other end without a row is an error. Evidence: `browse.ts:845-853`; `bulk-outcome.test.ts:581`; `browse.test.ts:2343`; P34-unreadable (`prune.feature:346`). | closed |
| T-05-30 | Tampering | Records that changed after a dry run | medium | mitigate | The list of a dry run is information only. The prune looks again under the lock, and the result names what went. The README says so. Evidence: `prune.ts:298`; P34-changed (`prune.feature:399`); `README.md:478`. | closed |
| T-05-31 | Elevation of privilege | Consent of an old attempt | high | mitigate | Retry gives the command the offer that the first form showed, and the command compares it after its sync. A changed offer clears Partial and opens the form. A missing offer refuses each omission. Evidence: `plugin-browser.ts:2105-2150`, `:2899`; `browse.ts:242`; `plugin-browser.test.ts:10801`, `:10881`, `:10947`; Y34-changed (`retry.feature:1673`). | closed |
| T-05-32 | Tampering | Saved data in a repeated reinstall | high | mitigate | `Keep data` is copied from the first attempt and compared with the parsed words. After several plugins, only those that the first attempt named and left run again. Evidence: `plugin-browser.ts:2164-2181`; `retry.ts:319`; `plugin-browser.test.ts:10783`, `:11310`; `retry.test.ts:529`; `browse.test.ts:1902`; Y30-reinstall and Y31-rest (`retry.feature:1633`, `:1821`). | closed |
| T-05-33 | Tampering | Shown command | high | mitigate | Retry uses the stored selection and never the text of a message. A name that no command can hold has no Retry and runs nothing. Each line of a message is cleaned. Evidence: `shown-command.ts:10-24`, `:79`; `plugin-browser.ts:731`; `shown-command.test.ts:104`, `:186`; `retry.test.ts:546`; `browse.test.ts:906`, `:2070`. | closed |
| T-05-34 | Denial of service | A marketplace that does not answer during Retry | medium | mitigate | A failed refresh ends only the turn of its own marketplace, and the others follow. The git time limit applies, and closing the browser is possible. Evidence: `browse.ts:1176-1219`; `browse.test.ts:1943`, `:1971`; Y31-closed (`retry.feature:1957`). | closed |
| T-05-35 | Information disclosure | Credentials or home paths in the evidence | medium | mitigate | The committed ledger holds no home, temp or other absolute path. A search of it and of the phase folder found no provider token and no URL with a password. The reports were searched on `962af46be` only (`05-CASES.md:900`). The reports of the final run were searched too. They hold no real credential, and no path of the home folder but that of this checkout. | closed |
| T-05-36 | Repudiation | Evidence from different trees | medium | mitigate | The full run is recorded with its revisions in `05-CASES.md`, "Final evidence". | closed |
| T-05-37 | Spoofing | A document that promises more than the program does | medium | mitigate | `README.md:472-480`, its Spanish copy and the CHANGELOG say what deletes data. The two READMEs also say that nothing can be stopped or undone. `05-CASES.md:834` records a session for each README sentence. One sentence is wider than the check: "If Pi leaves out more of that version than the form showed, …" (README and CHANGELOG) does not hold for the limits of T-05-13. Accept these limits or narrow the sentence. | closed |
| T-05-SC | Tampering | Package installs | high | mitigate | No package was installed. `package.json`, `package-lock.json`, `.npmrc` and `.github` did not change since `c58db3405`. | closed |

## Accepted Risks Log

The user accepted these limits on 2026-12-27, together with the other points of [05-UAT.md](05-UAT.md).

| Limit | Rationale |
| --- | --- |
| **T-05-14.** An update can move or bring in dependencies that lack parts which the question did not name (question 2) | Info names the dependencies before, and the result names each loss. An installation does the same |
| **T-05-13.** The check compares parts as Info names them. It misses a second handler under a hook that was shown, another language server, output style or unset option under a reason that was shown, a matcher when the plugin installs no hook, and a local folder that changes between check and copy (question 2) | Documented at `05-CASES.md:182-188` and `omitted-parts.ts:154-163` |
| **T-05-13.** "Shown" means shown in the form or in its Info. Nothing checks that the user opened Info | The form has an Info row, and Partial is off at first |
| **T-05-24, T-05-31.** Partial for several plugins covers everything that they leave out, also in Retry, also when Retry has one plugin left | The README says it, and the message names each loss |
| **T-05-18, T-05-26.** A reinstall without `Keep data` deletes data after a sentence in the form, with no question (questions 3 and 7) | The form opens on the box, and a second Enter only checks it |
| **T-05-32.** Retry of a reinstall without `Keep data` deletes data with no new question (question 11) | It repeats a choice that the user made |
| **T-05-32.** After a bulk reinstall that an error ended, Retry repeats the whole command. It can delete data again, also of plugins already reinstalled or installed since | Nobody knows which plugins the first run reached. Needs an unexpected error. `plugin-browser.test.ts:8209` shows the repeat |
| **T-05-04.** A plugin that comes to need the removed one after the question does not refuse the removal. A newer version put there by another Pi does not either | Nothing more is removed than the question named, and the result names the dependents. The point about the version is read in the code only |
| **T-05-06.** If a data folder cannot be deleted, only the debug log says so | The result never claims that data was deleted (`05-CASES.md`, "Flagged assumptions") |
| **T-05-23.** When an error ends a bulk update, the message names what moved, not what is left (question 15) | It says that the command failed, and a reload is due |
| **T-05-17.** `/reload` or quitting Pi during a Retry of several plugins loses its message and the commands that are left | The README says to wait for the result |
| **T-05-08.** `clean` removes control, direction and line characters, but keeps zero-width ones. Two names of one catalog can look the same | Read in the code, not tried. The command still acts on the exact record |
| Local reports under `/var/tmp/pbt` hold paths of this checkout | The user accepted this in an earlier phase, and it is still valid |

## Unregistered Surface

**None that needs a new threat.** All nine SUMMARY files say "None" under `## Threat Flags`, and I found nothing against that. The phase did not change `domain/`, `platform/` or `shared/`, and it adds no new network caller, file writer or process.

The review fixes `9c6f7ec36..495bcd3bf` changed seven source files. No mitigation got weaker:

| What the fixes added | Covered by |
| --- | --- |
| `Already updated: …` puts plugin names from events into a message (`browse.ts:789-801`) | T-05-03: the text passes `shownText` |
| A missing or unreadable marketplace becomes the reason of the failure (`browse.ts:751`) | T-05-15 |
| After an error, a bulk update or reinstall asks for a reload. A reinstall does so also when nothing changed | T-05-23: errs on the safe side |
| Info and the command take the same row as "shown" (`info-rows.ts:258`) | T-05-13: this makes it stronger |
| A refused update reads its offer again in the background. Two races can leave an older state on the page (WR-22, being fixed) | T-05-31: consent stays safe, because the command compares again after its sync |
| Enabling a plugin in part counts as a success that names what stays out | T-05-02 |
| `update-preflight.ts` passes a value as an argument | No change in behavior |

## Security Audit Trail

| Audit date | Threats total | Closed | Open | Run by |
| --- | --- | --- | --- | --- |
| 2026-12-27 | 38 | 35 | 3, below the blocking level (T-05-14, T-05-35 and T-05-36) | Security auditor, on `0553f5897`. It read the code and the tests and ran nothing |
| 2026-12-27 | 38 | 37 | 1, below the blocking level (T-05-14, which waits for the decision of the user) | Orchestrator, on `262898f84`. The fourth review checked T-05-10, T-05-13 and T-05-31 again on `b2a528d89`: opening a form or Info uses no network, the command compares after the sync and before its first change, and Retry of one plugin carries no consent to another offer. The full evidence ran, and its reports were searched. No new security audit of the code after `0553f5897` |
| 2026-12-27 | 38 | 38 | 0 | Orchestrator, on `5308406d4`. The user accepted T-05-14. The change after `262898f84` touches one label of the page and no mitigation. The reports of the new evidence run were searched again |

## Sign-Off

- [x] All threats have a disposition
- [x] Accepted risks are in the log
- [x] `threats_open: 0` confirmed for the blocking level

**Approval:** 2026-12-27, by the maintainer
