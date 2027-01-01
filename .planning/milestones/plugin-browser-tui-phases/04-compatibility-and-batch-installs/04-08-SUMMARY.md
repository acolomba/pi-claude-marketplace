---
phase: 04-compatibility-and-batch-installs
plan: "08"
subsystem: ui
tags: [tui, browser, batch, evidence, docs, tui-compare]
requires:
  - phase: 04-compatibility-and-batch-installs
    provides: "The install form with Partial and Map model, remote installs, the checked plugins, the batch, its result, Cancel and Retry (04-01 to 04-07)"
provides:
  - "Case V5-journey: a search, a check that the search hides, two installs and Reload now give two skills in one Pi"
  - "README, README.es, changelog and harness guide for Partial, Map model and installs of several plugins"
  - "Source audit, prohibitions, weak proofs and remaining comparison rules in 04-CASES.md"
  - "Evidence of every check on one frozen revision"
affects: [plugin-browser, tui-compare, 05, 06, 07, 08]
actuals:
  tokens: 20828
  tasks: 3
  commits: 3
plan_head_before: 709d07e5f374646a7811863f0c391cb4d4ec5369
plan_head_after: 3b05a8a3c39b018c8cc98f618576c2348943292b
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - features/plugin/tui/reload-now.feature
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-compare.mjs
    - scripts/tui-scenarios.mjs
    - README.md
    - README.es.md
    - CHANGELOG.md
    - docs/interactive-tui-harness.md
    - .planning/codebase/STRUCTURE.md
    - .planning/phases/01-persistent-browser-and-first-install/01-CASES.md
    - .planning/phases/02-search-and-navigation/02-CASES.md
    - .planning/phases/04-compatibility-and-batch-installs/04-CASES.md
    - .planning/phases/04-compatibility-and-batch-installs/04-VALIDATION.md
key-decisions:
  - "The README describes installs of several plugins in one paragraph of the browser section"
  - "The changelog extends the entry of the browser"
requirements-completed: []
coverage:
  - id: D1
    description: "A user checks two plugins, hides one with a search, installs both, reloads from the browser, and the same Pi has both skills."
    requirement: PBL-05
    verification:
      - kind: e2e
        ref: "features/plugin/tui/reload-now.feature (V5-journey)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The documents describe Partial, Map model and installs of several plugins, and promise no undo and no Cancel that stops a running installation."
    requirement: PBL-05
    verification:
      - kind: manual_procedural
        ref: "the README sentences tried in a harness session. Ctrl+X and closing are proved by U15 to U17 and J5-cancel, and were not tried in that session"
        status: pass
    human_judgment: true
    rationale: "It is a prohibition of the plan. 04-CASES.md says where to look."
  - id: D3
    description: "Every decision, requirement and row of the prototype has a proof on record, and no rule for a control of this phase is left in the comparison."
    requirement: PBL-04
    verification:
      - kind: automated_ui
        ref: "scripts/tui-compare.mjs --all on 5423138e7: 4,330 of 4,330 folders"
        status: pass
    human_judgment: false
completed: 2026-12-26
status: complete
---

# Phase 4 Plan 8: Journey, Documents and Final Evidence Summary

**One journey takes two checked plugins to two working skills in one Pi. The documents describe Partial, Map model and installs of several plugins, and every check passed on one frozen revision.**

## What a person must judge

1. The prohibitions of the eight plans, in `04-CASES.md` under "Prohibitions that a person must judge". None is marked as judged.
2. The two flagged assumptions below.
3. The local reports hold paths of this checkout, which lies in the real home folder. The user accepted that for Phase 3 on 2026-12-25. This phase relies on that decision and did not ask again.

## Commits

| Commit | Title |
| --- | --- |
| `a1cd38f80` | test(browser): prove a batch install up to its working skills |
| `5423138e7` | docs(browser): audit the batch installs against their decisions |
| `3b05a8a3c` | docs(browser): record the evidence of the batch installs on one tree |

## Runs on the frozen tree

Revision `5423138e7995fa25e493ae2f0e3f92759f93dd5b`, Node v26.15.1, Linux, 2026-12-26.

| Check | Exit | Result |
| --- | --- | --- |
| `tui-reference.mjs --probe` | 0 | 3 of 3 |
| `tui-scenarios.mjs` | 0 | 201 of 201 |
| `tui-compare.mjs --self-test` | 0 | 41 of 41 |
| `npm run test:tui` | 0 | 2 of 2 |
| Full comparison in six parts | 0 each | 4,330 of 4,330 folders, 52,353 of 52,353 steps, 2,024 seconds |
| Cucumber with faults | 1, as it must | adapter 282 of 282 and builtin 19 of 19 failed with an assertion at their named step |
| Cucumber without faults | 0 | adapter 282 of 282, 6,908 steps. builtin 19 of 19, 421 steps |
| `--record-cases` | 0 | the ledger did not change: 301 rows |
| `--audit-cases`, with and without the reports | 0 | adapter 282, builtin 19 |
| `--test-audit` | 0 | 6 of 6 |
| `npm run test:modules` | 0 | passed |

The four Cucumber streams are in `/var/tmp/pbt/browser-cases.iWtMGu`. The six parts of the comparison are `/var/tmp/pbt/pi-tui-compare-{HNOAKw,USqSdd,h1btwO,Pj6p6q,nxmDmL,GkMX07}`, and the other logs are in `/var/tmp/pbt/0408-final`. No terminal was slow, and no case ran again. `npm run check` and `npm run check:merge` were not run here.

The three verify commands of the documents passed too: no rule names a control of this phase, all 81 rows of the audit stand in the record, and mdformat and markdownlint pass on the four documents.

Before the freeze, V5-journey failed with its fault ("lost hidden count") at the step that reads the hints, and passed without it. Its 16 folders matched.

## Deviations from Plan

1. **The totals differ from the plan**, because the starting point was higher: 270 cases, 201 scenarios on the pin, 282 and 19 scenarios in Pi, 301 ledger rows, 4,330 folders. V5-journey adds one case, one ledger row and 16 folders.
2. **The final page of V5 says `No plugins to install. Ctrl+F shows installed and unavailable plugins.`** The plan expected another sentence. Pi and the pin agree on this one, so only the expectation changed.
3. **The README says that Ctrl+X lets the current plugin finish and starts no other.** The plan had "Ctrl+X stops before the next one", which a reader can take for a stop of the running plugin. The README also says that closing the browser cancels a fetch that `Install` started.
4. **No rule for a control of this phase was left to delete.** The plans before this one had removed them all. `tui-unshipped.mjs` did not change.
5. **The documents and the audit are in one commit**, whose message names only the audit. The first commit of two failed in gitlint with a title of 74 characters, its files stayed staged, and the second commit took them along.
6. **`04-VALIDATION.md` named wrong files for some risks.** An unavailable plugin after a download is in `install.feature`, and the table of every outcome is in `install-outcome.test.ts`.

## Known Stubs

None.

## Weak proofs

`04-CASES.md` lists them under "Weak proofs". The most important: a Retry after the marketplace was copied to Project, and a Retry of a plugin that came in as a dependency, have only unit tests here. No browser test has a source that is still `remote` after a successful download.

## Flagged assumptions

- PBL-01: the five statuses of today are all that an offer can have. Nothing proves the form for a status that a later release adds.
- PBL-03: consent belongs to one plugin, one offer and one press of `Install`. Nothing proves what the typed command reads after its own check, so only the result can name an omission that came in that moment.

## Requirements

PBL-01, PBL-03, PBL-04 and PBL-05 have their proofs in the source audit. PBN-03 waits for the tab Pending in Phase 7, and PBN-07 for the Source field in Phase 6.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

This plan changed no code of the extension. The reports hold no credential: `token=` stands there masked or with invented values of the fixtures, and the only URL with a password is `alice:demo@example.test`.

## Decisions to revisit

These are the decisions of the whole phase.

| Plan | Choice | Alternative | What a later change costs |
| --- | --- | --- | --- |
| 04-01 | A list of named controls decides what the comparison leaves out | Number each rule by its plan | Each rule needs a number, and a new phase can turn all of them off at once again |
| 04-01 | The rows of a control stand in the list | Two copies, one in each tool | Move them back into two files, and add a check that the copies agree |
| 04-01 | Info takes the place of the form after an unavailable install | The page of the plugin, as after other failures | One branch in `showResult`, one scenario and three unit tests |
| 04-01 | J9-broken counts under both MCP implementations | Record it for pi-mcp-adapter alone, although it runs under both | One name in `profilesOf` and one row in the ledger |
| 04-01 | Other lines of the command follow the sentence, such as a warning or a failed dependency | Only the sentence | One line in `installResult` and one unit test |
| 04-01 | The type `partial` keeps its omissions in a fixed order | The order of the row | One line in `installOutcome` |
| 04-02 | The browser refuses an install without Partial itself and runs no command | Run the command and read its refusal | Remove one check, and lose case H1-refused |
| 04-02 | The result says `Omitted: …` and `Some options are not set.` | Only a pointer to Info | One function in `browse.ts`, its tests and three scenarios |
| 04-02 | The reasons come first when no row names the omission, as with an output style | Leave them below the supported kinds | One condition in `info-rows.ts` and one unit test |
| 04-02 | A retry after a changed offer keeps both options | Start with both off | One spread in the form that Retry opens, and one row of its test |
| 04-02 | Map model is lost when a plugin is disabled and enabled again, as with the typed commands | Store the choice | A new field in the installation record, and a change of both commands |
| 04-02 | The reasons `unsupported hooks` and `unsupported mcp` also show below the rows that name each part | Leave them out there | One condition in `info-rows.ts`. The pin shows them, so it would be a new difference |
| 04-02 | H1 and H5 end before the page of the installed plugin | Widen the rule for that page until Phase 5 | Extend two routes and record two cases again |
| 04-03 | A remote install is three calls of the browser | One new command that does all | A new command with its own tests. `installRemote` goes away |
| 04-03 | Partial stays checked after the download found omissions, with `Check what Partial omits, then install again.` | Clear the box | One line in the form, and the rows of J6 |
| 04-03 | An available plugin is installed without `--partial` when Partial was checked before the download | Pass the flag | One condition. The shown command then has a flag that did nothing |
| 04-03 | With Partial, a source that moved again is installed and the result names the rest | Download again before each such install | One more fetch for each partial install, and J8 changes |
| 04-03 | Project takes a second download when the marketplace is in User | Share the cache between the scopes | A change of the clone cache, outside the browser |
| 04-03 | The page of a stopped download still says `remote`, and its message has no causes | Say how far the download came | One field in the result of a stop |
| 04-04 | The scenarios do not show a box that is not checked | Write it into 384 lines | An edit of 21 feature files and no code |
| 04-04 | The group `Failed: ….`, and at most three names in each group | The prototype has no such group and names all | `batchText` and its table |
| 04-04 | The marker goes to the next plugin that stayed | Keep the number of the row | `successorOf` |
| 04-04 | A remote member of several downloads inside its typed install, without Cancel | A download of its own | `runBatch` gets the three calls of a single install, and Cancel can then stop a download |
| 04-04 | One checked plugin has the sentences of a single install | The prototype's `Needs Partial: ghp.` | One branch in the browser |
| 04-04 | A check with an unread catalog does not count | Count it | `membersOf` and the hidden count |
| 04-04 | One checked plugin gets the scopes of its own page | The pin always offers both | `batchScopes` |
| 04-04 | A plugin counts as hidden when no row of the list has a box for it | The pin counts any row of the plugin | `hiddenCount` |
| 04-04 | The members on the page of a marketplace are chosen by its name, as in the pin | By its scope too | `membersOf` |
| 04-04 | The scope also stands in the sentence of a failed install of one checked plugin | Only in a success | One condition |
| 04-05 | `Selected plugins` has no control to uncheck a plugin, as in the prototype | Space in this list | One key and its hint |
| 04-05 | The choice of a scope comes back when it is permitted again | Keep the fallback | `choicesOf` |
| 04-05 | A plugin that a fetch finds partial stays checked, and its form then asks for Partial | Uncheck it | One status in `uncheckBarred` |
| 04-05 | A check also ends when the plugin came in as a dependency or by another Pi, so the user no longer makes a dependency explicit with it | End it only for the plugins of the install | Drop `arrivals` in `selection.ts` |
| 04-05 | A read that finds the plugin unavailable ends the check for both scopes | Only for the scope that was read | The key of a check gets a scope |
| 04-05 | After a fetch that finds the plugin unavailable, the marker stays on `Fetch` | Go to `Info`, as the pin does | The marker rule of the page of a plugin |
| 04-05 | The result names the scope when the list that led to the form shows only the other scope | Always name it | `placeOf` and many expected texts |
| 04-06 | The words of the lines in Messages. The prototype has only the headline | Other words | `memberLines` and the expected texts |
| 04-06 | A remote plugin runs without `--partial` even when the box is checked | Install it and name the omissions afterwards | One condition in `planBatch`, and U11 |
| 04-06 | A failure that a dependency causes keeps its general sentence, because the typed row does not say that Partial is missing | A reason of its own in the typed command | The typed command and its texts |
| 04-06 | All omissions of a batch stand in Messages, not in the headline | Add them to the headline | `batchText` |
| 04-06 | After a failure of one checked plugin its list shows, as after a single install | Keep the form, as the prototype does | `keepsBatch` |
| 04-06 | A plugin that another Pi installed in the meantime counts as already installed | Count it as failed | `installOutcome` |
| 04-06 | A dependency that lacks parts and came in during the same batch is named as needing Partial, but loses its check, because it is installed now | Keep it checked | `arrivals` in `selection.ts`, and a box on an installed row |
| 04-06 | A plugin that was skipped shows the text of its command, such as an added declaration | Always say `already installed.` | One line in `memberLines` |
| 04-06 | The headline of a batch does not point to Messages, as on the prototype | Add `See Messages.` when a line stands there | The pointer rule in `notice-rows.ts`, which today follows Retry, and several expected texts |
| 04-07 | Cancel waits for the running plugin, also for its download | Stop a download at once | The download of a batch has to leave the typed install, as for one plugin |
| 04-07 | No Cancel during the last plugin | Show it without an effect, or undo | One condition in `beginBatch`, or a new undo |
| 04-07 | Retry of a batch starts without a form | Open the form with the rest | `installRest` |
| 04-07 | With one plugin left it runs as a single install, which can open the form | A batch of one | One branch in `installRest` |
| 04-07 | `⊘` when a plugin was not started, also beside installed ones | `✓` | One condition in `batchText` |
| 04-07 | A changed version or status drops the consent to Partial | Keep it | `hasSameContent` in `repeatBatch` |
| 04-07 | A batch from another source fails with a line in Messages, and one plugin that is left opens its form | Open a form for the batch too | `installRest` and `repeatBatch` |
| 04-07 | Retry of a dependency that a command refused as already installed is offered, because another version may accept it | Do not offer it | The exception in `canInstall` |
| 04-07 | After a refused key the row says `Still installing` until the next key, so the count is hidden. A fetch does the same | Bring the count back at the next plugin | `stillRow` in `operation.ts` |
| 04-08 | The README describes the installs of several plugins in one paragraph of the browser section | A section of its own | Move one paragraph in both languages |
| 04-08 | The changelog extends the entry of the browser with three points | An entry of its own | One new bullet, and its reference |
| 04-08 | The README says that Ctrl+X lets the current plugin finish and starts no other | The words of the plan, `Ctrl+X stops before the next one` | One sentence in both languages |
| 04-08 | The changelog and the README say nothing about a dependency that lost parts, or about the consent that a download drops | A sentence for each | Two sentences in both languages |

## Self-Check: PASSED

All files of the list above exist. The three commits are ancestors of `HEAD`, and `git rev-list` counts three before this summary. The report folders exist.
