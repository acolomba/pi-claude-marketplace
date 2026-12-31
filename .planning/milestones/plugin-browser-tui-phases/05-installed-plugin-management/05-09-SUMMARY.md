---
phase: 05-installed-plugin-management
plan: "09"
subsystem: ui
tags: [tui, browser, readme, changelog, audit, tui-compare, evidence]
requires:
  - phase: 05-installed-plugin-management
    provides: "Enable, Disable, Update, Reinstall, Uninstall, Prune, the bulk forms and Retry in the browser (plans 05-01 to 05-08)"
provides:
  - "V30-journey: four operations in one browser, one Reload now, and exactly the named skills in the same Pi"
  - "README.md, README.es.md and CHANGELOG.md with what a user can do with installed plugins"
  - "The source audit, the full list of prohibitions, the 13 questions for a person and the weak proofs in 05-CASES.md"
affects: [plugin-browser, tui-compare, readme, 05, 06]
actuals:
  tokens: 29478
  tasks: 3
  commits: 4
plan_head_before: 8465b4a3bed065d2f24464332970f255fd8ae9f2
plan_head_after: 746ce460d88e219ad0e76b327c2479948f3c4e2c
tech-stack:
  added: []
  patterns:
    - "The size of the full comparison comes from the tool itself, through a load hook that stops before the first run"
key-files:
  created: []
  modified:
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/STRUCTURE.md
    - .planning/phases/01-persistent-browser-and-first-install/01-CASES.md
    - .planning/phases/02-search-and-navigation/02-CASES.md
    - .planning/phases/03-fetch-messages-and-reload/03-CASES.md
    - .planning/phases/04-compatibility-and-batch-installs/04-CASES.md
    - .planning/phases/05-installed-plugin-management/05-CASES.md
    - .planning/phases/05-installed-plugin-management/05-VALIDATION.md
    - CHANGELOG.md
    - README.es.md
    - README.md
    - docs/interactive-tui-harness.md
    - features/plugin/tui/reload-now.feature
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-compare.mjs
    - scripts/tui-scenarios.mjs
    - scripts/tui-verify.mjs
key-decisions:
  - "The full comparison and the four Cucumber streams wait for the tree after the code review and the security audit"
  - "The README tells the user to wait for a result before a reload or before quitting Pi, because both can end an operation early"
requirements-completed: []
coverage:
  - id: D1
    description: "A user updates, reinstalls, removes and prunes in one browser, and one Reload now gives the same Pi exactly the skills that the browser named."
    requirement: PBL-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/reload-now.feature (V30-journey)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The README in both languages and the changelog describe Update now, Reinstall, Uninstall, the bulk forms and Prune."
    verification:
      - kind: manual_procedural
        ref: "05-CASES.md, \"Sessions by hand\""
        status: pass
    human_judgment: true
    rationale: "Each sentence was tried in Pi. A person has to judge whether they say plainly enough what cannot be stopped or undone."
  - id: D3
    description: "05-CASES.md names a proof for every success criterion, requirement, decision and inventory row, and it says where a proof is weak."
    verification:
      - kind: other
        ref: "The check of the 84 IDs in 05-09-PLAN.md, and every cited case is in scripts/tui-browser-evidence.json"
        status: pass
    human_judgment: false
  - id: D4
    description: "The browser keeps the prohibitions of the nine plans."
    verification:
      - kind: manual_procedural
        ref: "05-CASES.md, \"Prohibitions that a person must judge\", with 13 questions"
        status: unknown
    human_judgment: true
    rationale: "Tests cover the known ways to break them. A person judges the sentences as a whole and accepts the written limits."
  - id: D5
    description: "One frozen tree has the full comparison and the four Cucumber streams."
    verification:
      - kind: other
        ref: "05-CASES.md, \"Final evidence\", which is open"
        status: unknown
    human_judgment: true
    rationale: "The caller moved this run behind the code review and the security audit. It was not made here."
completed: 2026-12-27
status: complete
---

# Phase 5 Plan 9: The Journey, the Documents and the Audit Summary

**One browser now has a proven journey through update, reinstall, removal and prune to a single reload. The README and the changelog describe these operations as Pi does them, and the record says what is proved, what is weak and what a person must judge.**

## Commits

| Commit | Title |
| --- | --- |
| `a725b5725` | test(browser): prove four operations with one Reload now |
| `90c21531c` | docs(browser): tell how to maintain installed plugins |
| `962af46be` | test(browser): expect the new actions of installed plugins |
| `746ce460d` | docs(browser): record what is proved and what the full run must hold |

## Accomplishments

- V30-journey found no defect between two areas.
- The README in both languages and the changelog have the operations on installed plugins. Each sentence was tried in a real Pi.
- `npm run test:tui` works again. It was broken since plan 05-05.
- `05-CASES.md` has the source audit, 16 prohibitions of the nine plans, 13 questions for a person, and the weak proofs.

## Checks

All on `962af46be`, the last commit that changes code or tests. Node v26.15.1. The logs are in `/var/tmp/pbt/0509/final`.

| Check | Exit | Result |
| --- | --- | --- |
| `tui-reference.mjs --probe` | 0 | 3 passed |
| `tui-scenarios.mjs` | 0 | 236 passed |
| `tui-compare.mjs --self-test` | 0 | 38 passed |
| `npm run test:tui` | 0 | Dark and light passed, after the repair |
| All 361 cases at the first size and at 60x20 | 0 in seven parts | 718 of 718 folders, 10,519 steps |
| V30-journey and N31-names in the other 14 folders each | 0 | 28 of 28 |
| V30-journey with its fault, and without | 1 and 0 | It failed at the messages, as recorded. The ledger row did not change |
| `--test-audit` and `--audit-cases` without streams | 0 | adapter 373, builtin 20, ledger 393 rows |
| Features of the typed commands against `c58db3405` | 0 | No change |
| `npm run test:modules` | 0 | Passed |
| Verify commands of the second task | 0 each | No entry of this phase in the tools, 84 of 84 IDs, all hooks passed |

## Not run here

The caller moved the full evidence behind the code review and the security audit, because both can change code and the disk has room for one full run. So these two verify commands of the third task were **not run**:

- `node scripts/tui-compare.mjs --all`
- `node scripts/tui-browser-cases.mjs --audit-cases "$reports"` with the four Cucumber streams

"Final evidence" in `05-CASES.md` is open and says what the run has to hold: 5,786 folders with 73,831 transitions, adapter 373, builtin 20, ledger 393 rows. `05-VALIDATION.md` has only the statuses that the runs above prove. The commands are in `/var/tmp/pbt/notes-05-09.md`. `npm run check` and `npm run check:merge` were not run here either.

## Deviations from Plan

1. **[Rule 1 - Bug] `npm run test:tui` failed in both themes.** `scripts/tui-verify.mjs` still expected the page without `Reinstall` (since 05-05) and Installed without `Actions ^A` (since 05-06). No earlier plan ran it, and no npm check and no CI job does. Commit `962af46be`.
2. **The third task was reduced by the caller,** see "Not run here".
3. **V30-journey had no red run.** It passed the first time that its steps were right. It also reads a saved file after the reinstall, which the plan did not ask for.
4. **The builtin profile has 20 proofs and the ledger 393 rows,** not 19 and 392. U38-moved runs in both profiles since 05-04.
5. **The total of folders is that of the plan.** The tool gives 361 cases, 362 routes and 5,786 folders: 356 routes with 16 folders and six with 15.
6. **716 names at two sizes, not 722.** Six cases start at 60x20, so their second name is the same folder. Earlier plans ran those six twice.
7. **The full comparison needs about 22 GB, not 17.** A folder takes about 4 MB, and the plan assumed 3.
8. **The earlier records name the days when each control shipped,** not only today: `removal options` ended on 2026-12-26.

### Sentences that differ from the plan

| Plan | README now | Why |
| --- | --- | --- |
| "Space changes the one that counts" | "Space changes **Local**" | It always is Local when both disagree |
| "Reinstall installs the plugin again without a download" | It does not refresh the marketplace first, and it can install a newer version that the marketplace already lists, without the parts that Pi does not support | Reinstall went from 1.0.0 to 1.1.0 in a session and downloaded a commit that was never fetched |
| "If that version leaves out more than the form showed, nothing changes" | "the plugin stays as it is" | The marketplace is refreshed all the same |
| Nothing about a plugin in Base and Local | Uninstall removes only the chosen declaration, and the plugin stays | The form has no Keep data and no Prune then |
| Uninstall: only the dependencies and the question | It deletes the saved data, and Keep data keeps it | The default deletes data, so the README has to say it |
| Nothing about Partial of several plugins, a failed refresh or Retry | One paragraph has all three | Partial covers every loss, the update stops at a marketplace that cannot be refreshed, and Retry runs the rest |
| "Check Dry run to see the list first" | The same, and that the prune looks again | P34-changed |
| "Any other operation … runs to its end …, unless you reload or quit Pi first" | It goes on, and the user waits for the result before a reload or before quitting Pi | A reload lets the running command finish, but Pi shows an error about a stale context. Quitting ended an update with nothing changed |

The changelog has a fourth sub-bullet, about the saved data that Reinstall deletes.

## Decisions to revisit

Of this plan:

| Choice | Alternative | Cost to change later |
| --- | --- | --- |
| The README describes installed plugins in five paragraphs of the browser section | A section of its own | Small |
| The changelog extends the browser entry | An entry of its own | Small |
| The README does not describe the error about the stale context, only the wait | Name it, or catch it in the product for typed commands and the browser | Small for the text, medium for the product |
| The pin gets every word of this phase that only Pi has through its seed | Rules in the comparison | Medium |
| `test:tui` stays out of `npm run check` and CI | Add it, so that a stale page shows at once | Small, about 20 seconds |

Of the whole phase, from the eight earlier summaries:

| Plan | Choice | Alternative | Cost to change later |
| --- | --- | --- | --- |
| 05-01 | `(Local overrides Base)` in the Scope row | A note below, or a line in Info | Small: one label, the seed of the pin and two scenarios |
| 05-01 | A blocked Disable shows the cause of the typed command | Own words with the names | Small. Own words need the names from `readDependents` |
| 05-01 | `Also enabled:` with three names and a count | The raw row, `lib@tools installed (dependency enabled)` | Small: `appliedNotes` in `browse.ts` |
| 05-01 | A plugin that `apply` holds back has no ` (disabled)` in `Required by:`, because the commands count it as enabled | Mark it too | Small, but Info and Disable would then disagree |
| 05-01 | Words that only Pi has reach the pin through its seed | Rules in the comparison | Medium: each seed becomes a rule with its self-test |
| 05-01 | Enable and Disable before Uninstall | The order of the research | None, it is done |
| 05-01 | Enable still says `Skipped lib@tools (already enabled)` for a dependency that was on | Leave this note out | Small. Then E35-back can be compared to its end |
| 05-02 | The question says what `/claude:plugin apply` does | Keep the sentence of the pin, which is false in Pi | Small: one text, the seed of the pin and the scenarios |
| 05-02 | ` (unused dependency)` behind the names | A list of its own | Small |
| 05-02 | No `Uninstall` in a question that the command would refuse | An ordinary refusal after it | Small: `canRun` |
| 05-02 | The fresh question opens at once after a refusal | The page with the notice, as before | Small: `keepsForm` and `show` |
| 05-02 | Dependents that changed since the question do not refuse | Refuse for any change | Medium: the expectation needs the dependents too |
| 05-02 | One list for enabled and disabled plugins that need it, with ` (disabled)` behind a name | Two lists | Small |
| 05-02 | The result names only the enabled ones, as the row of the command does | All of them | Small, but the row of the typed command has no disabled ones |
| 05-02 | `Pruned:` and `Still needed by` replace the typed words, such as `required by top@tools` | Show the typed words | Small: `removalNotes` in `browse.ts` |
| 05-02 | One more read before each question | Use the facts of the page | Small, but the question could then be old when it opens |
| 05-03 | One row about the versions as the first row of the form, in the words of Info | A table with two rows | Small: `versionLine`, the seed of the pin and the scenarios |
| 05-03 | Versions without a `v`, as on the prototype | With one, as in the typed command | Small: `versionLine` and `versionStep` |
| 05-03 | `Update` without Partial still runs the command, because only its sync knows the offer | Refuse in the form | Medium: the form would refuse on an offer that can be old |
| 05-03 | A plugin that its marketplace does not offer any more is an error of the update | A success without a change | Small: `endOf` and the unit tests |
| 05-03 | No Retry for a failed update until the plan about Retry | Retry at once | Small: one arm in `retry.ts` |
| 05-04 | The check compares parts as Info names them, with the limits in 05-CASES.md | Count every handler and component | Medium: the row of Info needs more data |
| 05-04 | A version that leaves out less or the same goes on without a question | Refuse every version that the form did not show | Small: `omitsMore` |
| 05-04 | Lost parts of dependencies are named afterwards | Ask for them before | Large: the preview has to resolve the dependencies |
| 05-04 | The sentence of a held update takes the cause of the command | Own words with the name and the range | Medium: the row has to carry both |
| 05-04 | The recorded version of a disabled plugin comes from a second offline read | A version in the row of the command | Medium: it changes the typed output |
| 05-04 | A form that could not read the offer counts as one that showed nothing | Let Partial cover whatever is left out then | Small: `omitsMore` |
| 05-04 | A disabled plugin that lacks parts is checked against its form, and goes on without Partial when the form showed the same parts, as in the typed command and on the prototype | Ask for Partial there too | Small: the preflight and one scenario |
| 05-04 | The page of a disabled plugin does not say that the offered version leaves parts out. The form and Info do. The pin says it on the page | Show the note there too | Medium: the row of the list has to carry the offer of a disabled plugin |
| 05-05 | The form opens on `Keep data` also when it has a choice of configuration above | The first choice, as in other forms | Small: one mark, the scenario and the words of the pin |
| 05-05 | The sentence about the data is a row below its choice | A longer label | Small: `dataWarning` and the pages of the scenarios |
| 05-05 | The line about left-out parts names reasons, not parts | An `Info` row in the form, as Update has | Medium: a control with its click, key and tests |
| 05-05 | `Reinstall` has no question before it deletes data | A question with Cancel, as Uninstall has | Medium: a new page, all scenarios and the pin |
| 05-05 | A version that leaves out more than the form named goes on, and the result says it | The check that Update has (`omitsMore`) | Medium: the command needs `shownOffer` |
| 05-05 | A form whose offer nobody could read has no line about parts and still runs | A line that says so | Small: `omissionLine` |
| 05-06 | The form of a marketplace opens on `Configurations`, as on the prototype | On `Update` | Small: one mark, the scenario and the words of the pin |
| 05-06 | A plugin that is not offered any more is named and is no error in a bulk update | An error, as for one plugin | Small: one list in `bulkText` |
| 05-06 | A failed sync shows its marketplace under `Failed` and its plugins under `Not started` | All of them under `Failed` | Small: `bulkReport` and B6-stopped |
| 05-06 | The result has names without marketplace and scope, also twice for two scopes, and the message has them complete | Complete everywhere | Small, but the result gets longer |
| 05-06 | The command goes on stopping at a failed sync | Go on with the next marketplace | Large: it changes the typed command |
| 05-06 | The lines of the message follow the rows of the command | The order of the groups | Small |
| 05-06 | Notices of the command stand only in the message | Also in the result | Small |
| 05-06 | A skipped row with a reason that the browser does not know stands under `Failed` | A group of its own | Small |
| 05-06 | A result where a held plugin is the only problem is an error | No error, as for a plugin that is not offered any more | Small: the same list |
| 05-06 | A command without a readable report goes back to the row that opened the form | The form stays open | Small: `keepsForm` |
| 05-07 | `Keep data` below `Configurations`, so a scope is above the first marker | The choice as the first row | Small: the order of one form, its scenarios and the words of the pin |
| 05-07 | The prune form opens on `Scope`, as on the prototype | On `Dry run` | Small: one mark |
| 05-07 | Its sentence stays while `Dry run` is on | A sentence for each state | Small |
| 05-07 | The names of a prune are complete with their marketplace, those of other groups are three without it | One rule for both | Small, but one of the results gets longer or says less |
| 05-07 | The list of a dry run is not compared with the prune that follows | Refuse when they differ | Medium: the command needs the list, as Uninstall has it |
| 05-07 | Q1 gets its full length in Phase 6 | A rule for the packed page until then | Small |
| 05-07 | The sentence about plugins that may be reinstalled already covers a thrown error | Change the typed command so that it always shows its rows | Medium: it changes the typed command |
| 05-07 | `Every plugin declared in Local is disabled` names the choice | The words of the plan, with `installed` | Small: one function |
| 05-07 | `Data kept.` stands when one row says so | Only when every row says so | Small |
| 05-08 | A Retry of an update uses the consent check of the command alone. A new version without a new loss installs without a question | Compare the whole offer, as a Retry of an installation does | Small: one comparison and its scenario |
| 05-08 | After a failed sync the next marketplace follows, although the bulk command stops there | Stop as well | Small: one condition of the loop |
| 05-08 | Pi's own `/reload` or a new session between two commands ends a Retry of several plugins, and its message goes with the old session | Keep the rest on disk and offer it again | Large: a new file with a format of its own |
| 05-08 | One plugin that is left of a bulk run keeps the Partial of the bulk form | Ask in its own form | Small |
| 05-08 | A reinstall repeats without a question, also when it deletes saved data | Ask, as for a removal | Medium: a question page and its scenarios |
| 05-08 | An old message of an update keeps its Retry while the plugin is installed | Compare the versions offline | Medium: only a sync knows the newest version |
| 05-08 | A plugin that nothing declares and that is no dependency gets no Retry | Offer it with the words of the first attempt | Small |
| 05-08 | A plugin that was not started counts in the total of the work row | Count only the commands that really run | Small |
| 05-08 | The result of the rest of one marketplace still says `of <marketplace>` | Leave the marketplace out | Small |

Two rows of this table are settled: Retry of a failed update came with 05-08, and Q1 waits for Phase 6.

## Flagged assumptions

- PBL-06: two configurations with the same state show no override, and a scope whose records cannot be read offers no change.
- PBL-08 and PBL-09: when a data folder cannot be deleted, only the debug log knows.
- PBL-08: a plugin that needs the removed one and came after the question does not refuse the removal.
- PBL-09: the list of a dry run is not compared with the prune that follows.

## Weak proofs

"Weak proofs" in `05-CASES.md` lists 28 cases without a useful red run, and the ends that only unit tests cover. The end of a Retry through `/reload` or through quitting Pi was seen in a session, and no scenario has it.

## What a person must judge

The 16 rules and 13 questions are in `05-CASES.md`, "Prohibitions that a person must judge" (D4), and the text of the README (D2).

## Next

- Code review and security audit, then the full run on the final tree.
- The digests of the verification reports of phases 01 to 04 are stale. All four were stale before this plan. `03-CASES.md` is a covered file that this plan changed for the first time since.
- Phase 6: see `/var/tmp/pbt/notes-05-09.md`.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

Every file in `key-files` exists, the four commits are ancestors of `HEAD`, and `uat.classify-coverage` reads the coverage block with no error. D2, D4 and D5 wait for a person or for the full run.
