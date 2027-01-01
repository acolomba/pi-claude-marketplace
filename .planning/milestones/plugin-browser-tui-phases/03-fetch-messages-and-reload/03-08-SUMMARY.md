---
phase: 03-fetch-messages-and-reload
plan: "08"
subsystem: ui
tags: [tui, browser, evidence, docs, tui-compare]
requires:
  - phase: 03-fetch-messages-and-reload
    provides: "Reload now, Settings, Messages, Fetch with Cancel, and Retry in the browser"
provides:
  - "Case Z5-journey: a remote plugin becomes a working skill in one Pi"
  - "README, README.es, changelog and harness guide for the new behavior"
  - "Source audit, inventory, prohibitions and remaining comparison rules in 03-CASES.md"
  - "Evidence of every check on one frozen revision"
affects: [plugin-browser, tui-compare, 04, 05, 06, 07, 08]
actuals:
  tokens: 21070
  tasks: 3
  commits: 3
plan_head_before: 61399f71e56d056db189e4063fd4cee697eb1924
plan_head_after: fa95d48962dae579ef06d621cc228e41b970719a
tech-stack:
  added: []
  patterns:
    - "The full comparison can run in parts, when a check proves that the parts equal the list of --all"
key-files:
  created: []
  modified:
    - features/plugin/tui/reload-now.feature
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-case-proof.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-scenarios.mjs
    - test/edge/handlers/plugin/browse.test.ts
    - README.md
    - README.es.md
    - CHANGELOG.md
    - docs/interactive-tui-harness.md
    - .planning/codebase/STRUCTURE.md
    - .planning/phases/01-persistent-browser-and-first-install/01-CASES.md
    - .planning/phases/03-fetch-messages-and-reload/03-CASES.md
    - .planning/phases/03-fetch-messages-and-reload/03-VALIDATION.md
key-decisions:
  - "The README describes keys and pages in prose"
  - "The changelog extends the entry of the browser"
  - "The spacing rule of Phase 5 also names Z5-journey"
requirements-completed: []
coverage:
  - id: D1
    description: "A user fetches a remote plugin, installs it, reloads from the browser, and the same Pi has its skill."
    requirement: PBO-06
    verification:
      - kind: e2e
        ref: "features/plugin/tui/reload-now.feature (Z5-journey)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The documents describe Fetch, Messages, Retry and Reload now, and no document asks for a restart of Pi after a failed reload."
    requirement: PBO-06
    verification:
      - kind: manual_procedural
        ref: "the README sentences tried in a harness session. Cancel, closing during a fetch and a busy session are proved by X9-cancel, X11-closed and Z4-busy, and a failed reload was not tried"
        status: pass
    human_judgment: true
    rationale: "It is a prohibition of the plan. 03-CASES.md says where to look."
  - id: D3
    description: "The evidence holds no credential, no token and no real home folder."
    requirement: PBO-04
    verification:
      - kind: manual_procedural
        ref: "search of the report folders of the final runs"
        status: unknown
    human_judgment: true
    rationale: "Open finding: the local reports hold paths of this checkout, which lies in the real home folder."
status: complete
---

# Phase 3 Plan 8: Journey, Documents and Final Evidence Summary

**One journey takes a remote plugin to a working skill in one Pi. The documents describe the new behavior, and every check passed on one frozen revision. One finding about the reports is open for a person.**

## What a person must judge

1. **Open finding, PBO-04: "The evidence must never hold a credential, a token or a real home folder."** The local reports of the final runs hold paths of this checkout, and the checkout lies in the real home folder. They come from the startup warning of Pi and from stack traces. The search found no path of the home folder outside the checkout, and no real credential or token, only invented values of the fixtures. The reports are not committed, and the committed files of this plan hold no such path. The plan asked to stop at a finding, and the run stopped. The orchestrator then had the record written with the finding open. The user has not judged it. The options:
   - Accept paths of the checkout in local reports. No cost now, but it narrows the prohibition.
   - Repeat the runs from a checkout outside the home folder. About 45 minutes, and work outside this worktree.
   - Keep the counts and name no folder. The record then loses the way to the reports.
2. The other prohibitions of the eight plans, in `03-CASES.md` under "Prohibitions that a person must judge". None is marked as judged.

## Commits

| Commit | Title |
| --- | --- |
| `0d401689` | test(browser): take a remote plugin to a working skill in one Pi |
| `711c5b3c` | docs(browser): explain Fetch, Messages, Retry and Reload now |
| `fa95d489` | docs(browser): record the evidence of the frozen tree |

## Runs on the frozen tree

Revision `711c5b3c987fa14f3064ac14f3b730a579acaffa`, Node v26.15.1, Linux, 2026-12-25.

| Check | Exit | Result |
| --- | --- | --- |
| `tui-reference.mjs --probe` | 0 | 3 of 3 |
| `tui-scenarios.mjs` | 0 | 173 of 173 |
| `tui-compare.mjs --self-test` | 0 | 44 of 44 |
| `npm run test:tui` | 0 | 2 of 2 |
| Full comparison in six parts | 0 each | 3,402 of 3,402 cells, 39,483 of 39,483 steps, 1,473 seconds |
| Cucumber with faults | 1, as it must | adapter 224 of 224 and builtin 6 of 6 failed at their named step |
| Cucumber without faults | 0 | adapter 224 of 224, 5,600 steps. builtin 6 of 6, 119 steps |
| `tui-browser-cases.mjs --record-cases` | 0 | the ledger did not change |
| `--audit-cases`, with and without the reports | 0 | adapter 224, builtin 6 |
| `--test-audit` | 0 | 6 of 6 |
| `npm run test:modules` | 0 | passed |

The plan calls 3,402 cells a lower bound, and the number computed from the case list is the same. `03-CASES.md` names the report folders. The two audits without and with the reports ran after the first edits of the record, which they do not read.

Before the freeze, Z5-journey failed with its fault ("lost result") and passed without it: `/var/tmp/pbt/browser-selected.2DsGew`. Its 16 cells matched.

`npm run check` was not run here.

## Deviations from Plan

1. The full comparison ran in six parts and not as one `--all`. Before the runs a script proved that the parts equal the list of `--all`. After them each cell and step was counted.
2. The install in Z5 asks the git host once whether its copy is current. The scenario expects these two requests. The plan expected no request after the fetch.
3. The rule "Reinstall (component spacing)", due in Phase 5, also names Z5-journey, because the pin leaves out a blank row for `Update now` and `Reinstall`.
4. The fault "lost result" now also finds the rows of Messages, which stand two columns further right.
5. **[Rule 2 - Missing] The race of two overlapping list reads had no test.** A unit test in `browse.test.ts` now forces it. It failed on the old code and passes on the current one. Commit `0d401689`.
6. The row D-PBT-05 of PROJECT.md had already ended, so it did not change.
7. The run stopped at the finding above. The record was written later, on the decision of the orchestrator.

## Assumptions that nothing proves

- PBO-06: what a reload that fails halfway leaves behind. Pi has no way to force such a failure.
- PBO-04: how much memory a very long session needs. The history has no upper limit.
- PBO-03: after Cancel the ssh check (3 seconds at most) and a local git command run to their end. The stop was tried with one git, on Linux, with a host on the same computer.

Another Pi can also act between the last read of Retry and the lock of its command.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-03-31 is mitigated for credentials and for the committed files. Its part about home paths in the local reports is the open finding above.

## Decisions to revisit

This is the list of the whole phase.

| Plan | Choice | Alternative | Cost to change later |
| --- | --- | --- | --- |
| 03-01 | Settings comes before Messages | Both at once | None after 03-02 |
| 03-01 | The refusal has its own text in the browser: `Wait until it is idle, then use Reload now or /reload.` | Claude Code's words, as in the typed command | One text, one unit test and Z4-busy |
| 03-01 | The browser closes before the busy check | Check first and stay open | A busy check in the browser, a notice on the page, and new frames without a reference on the pin |
| 03-01 | Three rules of the comparison are due inside this phase | Delete them at once and accept red cases until the plans land | None after the last plan |
| 03-01 | The case IDs have the letter Z | The letters of the inventory, which older cases already use | New IDs in four files and the ledger |
| 03-01 | Every test Pi shares the compile cache of the shared Pi | One cache for each run, warmed before the first scenario | A few lines in two files, and one slow start for each run |
| 03-01 | The notice stays after a refused, failed or empty reload | Clear it on Ctrl+R, as the pin does | A new rule for when it returns, and a risk against PBO-06 |
| 03-02 | One message for each submitted operation, also without a change | Only for changes | One condition in `report` and its tests |
| 03-02 | The result and its notes are one paragraph | Separate lines | `report`, and new frames without a reference on the pin |
| 03-02 | List and notice show only the first line of a message | All lines | New row heights in the list |
| 03-02 | No message for an Info or an offer that cannot be read | Store it | One more call in `inspect`, another count in R9 and its seed in `tui-reference.mjs` |
| 03-02 | No message for a refused reload | Store it | A kind of message without plugin and scope |
| 03-02 | No upper limit of the history | A limit of a few hundred | One line in `add`, and a text that says so |
| 03-02 | 101 real toggles prove `100+` | A history given by the launcher | A test seam in the extension |
| 03-02 | `Open plugin` falls back to the row that the user started from | The exact scope only | One line and one unit test |
| 03-02 | A list leaves out an odd row only while each message in view has two rows | Look at every message, as the pin does | Against PBC-07 for a long history. When a longer message comes into view, the scrollbar grows by one row |
| 03-02 | The comparison route of G7-many does not open the long list | Accept different rooms at 60 and 61 columns | None after 03-03, which can extend the route |
| 03-03 | The old lists stay after a failed refresh | Empty them, as Phase 1 did | `mutate`, R8 and its unit tests |
| 03-03 | The ten seconds start with the first frame that shows the result | At the end of the operation | One call moves. A small terminal could then hide a result that nobody saw |
| 03-03 | The warning of a failed refresh joins the message of the operation | A message of its own | `report`, and another count in the strip |
| 03-03 | The mark stays that of the operation when only the refresh failed | An error mark | One condition, and the result would then stay until the page changes |
| 03-03 | Ctrl+S and typing keep an error | Treat them as another page | One call each, and a difference from the pin |
| 03-03 | Uninstall and Clear share one question | Two drawings | None |
| 03-04 | The sentences `Installing app…` and `Still installing app. Wait for it to finish.` | A spinner, or Claude Code's words | Small: `operation.ts`, `isWorkRow`, the scenarios and their digests |
| 03-04 | Escape goes back during an operation | It closes, as before | Small |
| 03-04 | A user who left the page and opened it again counts as elsewhere, and one who only went deeper does not | Show both the result page | Medium: a place needs a name instead of an object |
| 03-04 | A refused action reads nothing | Open its form and refuse at its button | Medium: each start point changes |
| 03-04 | A toggle still reads Info first | Start the command at once, because it checks the record itself | Medium: another error text for a plugin that cannot be read |
| 03-04 | Every choice on the form or question of the running operation refuses, `Cancel` included | Let the choices move, and go back on `Cancel` | Small for `Cancel`. The other choices need a copy of what was submitted |
| 03-04 | A toggle is dropped when the browser closes during its read of Info | Let the change finish | Small, but the user then gets a change after closing |
| 03-04 | An open search field takes keys before the notice is drawn | Drop them | Small |
| 03-04 | The strip counts the message before the lists are read again | Store the message after the refresh | Small, but closing in between needs its own path |
| 03-04 | Ctrl+R says nothing during an operation when no reload is due | Say what still runs | Small |
| 03-04 | After Escape from the question of a running removal, the Uninstall form stays open when the result comes | Close it | Small. The command refuses a plugin that is gone |
| 03-05 | The reason in the words of the command, such as `source missing` | The fixed `source unreachable` of the pin | Small: `fetchResult` in `browse.ts` and X5 |
| 03-05 | `/claude:plugin fetch` in the message | `/claude:plugin info --fetch`, which a remote plugin also accepts | Small: `shown-command.ts`, and one rule less in both tools |
| 03-05 | `Nothing to fetch: ghp is up to date.` for a plugin that is already here, and no error mark | An error, or the words of the command | Small |
| 03-05 | The marker follows its action, so it stays on `Fetch` when `Install` appears above it | Keep the row number | Small: one line in `showResult` |
| 03-05 | Repositories with `file://` addresses in the comparison | A loopback host as in Cucumber | Medium: the comparison would have to start a host and trust its certificate |
| 03-05 | A git source without a pinned commit always offers `Fetch`, also when nothing is new | Ask the host first, which NFR-5 forbids when a page opens | Medium |
| 03-05 | The scope check stands in front of every action of the browser, not only Fetch | Only in front of Fetch | Small, but the typed command has it for all |
| 03-06 | Ctrl+X, and `Cancel ^X` in the row of the progress | A page with a button | Medium: another page and its scenarios |
| 03-06 | `Fetching two@gits: 1 of 3 done`, and the groups `fetched`, `canceled` and `not started` | Other words | Small: `operation.ts` and the scenarios |
| 03-06 | `Actions ^A` on Installed only with an installed plugin and something to fetch | Always, with a page that says that there is nothing | Small |
| 03-06 | A catalog that cannot be read is an error without a number, also beside fetched plugins | Count it as one failed plugin | Small: `fetchEnd` |
| 03-06 | `Fetched 1 of 2 plugins.` with the error mark | A success with a warning | Small |
| 03-06 | One message for a whole fetch, also for both scopes | One message for each scope | Medium |
| 03-06 | A marketplace that both scopes have is fetched in the scope of its page | A form with Scope, as on the pin | Small |
| 03-07 | An install whose offer changed opens its form | Install the new offer at once, as the pin does | Small, but a user would install what they did not see |
| 03-07 | `Nothing left to retry.` adds no message | Keep it in the history | Small |
| 03-07 | A failure of catalogs alone offers no Retry | Offer it, because the catalog may be repaired by then | Medium: the message must then keep the catalogs |
| 03-07 | The message of a narrowed fetch shows the command of the whole fetch | List the plugins | Medium: no typed command takes a list |
| 03-07 | ` See Messages.` only when Retry is offered | For every error | Small, with many scenario rows |
| 03-07 | A failed operation returns to its page | Stay on the form, as the pin does | Medium, and it ends `leaveFailure` in the comparison |
| 03-07 | Only Escape works while the lists are read for an opened message | Let the other keys work on the old lists | Small, but Retry could then stand on old data |
| 03-07 | No Retry for an install of a plugin that is already in that scope | Offer it for the other configuration | Small: `canInstall` in `retry.ts` |
| 03-08 | The README describes keys and pages in prose | A table of keys | Small, in two files |
| 03-08 | The changelog extends the entry of the browser | An entry of its own | Small |
| 03-08 | The spacing rule of Phase 5 also names Z5-journey | A plugin without components. That moved the difference to the install form | None after Phase 5 |
| 03-08 | The full comparison runs in six parts | One run of `--all`, about two hours | None. The parts are checked against the list of `--all` |

## Next

- `03-CASES.md`, "Allowances that stay in the comparison", lists each rule with the phase that ends it.
- With no installed plugin, `Actions ^A` is absent, so a fetch of a whole scope starts only after an install. The page of each marketplace still has `Fetch plugins`.

## Self-Check: PASSED

The three commits are in the history, and the named files exist. This check says nothing about the open finding.
