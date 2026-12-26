---
phase: 01-saved-values-in-hooks-and-mcp-servers
plan: 07
subsystem: orchestrators
tags: [user-config, reconcile, plugin-list, plugin-info, notifications, output-catalog]

requires:
  - "01-01: readSavedOptions, recordedOptionsOf with saved values, and the refused options of ResolvedOptions"
  - "01-02: the reason invalid options"
  - "01-04: CauseListError, unreadableOptionsCause, and the held catalog patches 1 and 2"
provides:
  - "A warning row at each load and apply for an enabled plugin with a refused saved value, or with saved values that cannot be read"
  - "optionFaultReasonOf(options): the one reason of a plugin's options, which the load, list, search, and info share"
  - "refusedOptionSentences(record, options): one sentence for each refused option, with no saved value"
  - "The reason and the note of refused options in list, search, and info"
affects: [load rows, plugin list, plugin search, plugin info, output catalog]

actuals:
  tokens: 28500
  tasks: 3
  commits: 3
plan_head_before: e8973464b83d7b5cf7ec05b096b06561a67ef928
plan_head_after: e07a3572d7c9c8317c91ca8dcaceeb5057bf7fed

tech-stack:
  added: []
  patterns:
    - "A surface that shows the options of a record resolves them once with the user's saved values and derives the reason and the sentences from that one result"
    - "A catalog fixture of a load row takes its cause from the code that builds the row"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/reconcile/delisted-plugins.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/list-installed-row.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - features/plugin/options.feature
    - features/hook/options.feature

key-decisions:
  - "The load, list, search, and info share optionFaultReasonOf and refusedOptionSentences in reconcile/delisted-plugins.ts"
  - "The user's saved values decide the row in both scopes, and a run of list reads them once"
  - "A disabled plugin gets no row at the load, and keeps {invalid options} in list and info"

patterns-established:
  - "The reason of a plugin's options stands last in the reasons of its row, once"

requirements-completed: [OPTST-05]

coverage:
  - id: D1
    description: "Each load names a refused option, its reason, and the way out"
    requirement: "OPTST-05"
    verification:
      - kind: e2e
        ref: "features/plugin/options.feature#Every reload warns about a saved option value that does not fit (D-PO1-08)"
        status: pass
      - kind: e2e
        ref: "features/plugin/options.feature#Every reload warns about saved options that cannot be read, and names the member of the file (D-PO1-08)"
        status: pass
    human_judgment: false
  - id: D2
    description: "list and info show the refused options of a plugin"
    requirement: "OPTST-05"
    verification:
      - kind: e2e
        ref: "features/plugin/options.feature#The plugin list shows a plugin with a refused option value as invalid options (D-PO1-08)"
        status: pass
      - kind: e2e
        ref: "features/plugin/options.feature#Info names each refused option of a plugin (D-PO1-08)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The output catalog holds the new rows (held patch 3)"
    verification:
      - kind: unit
        ref: "test/architecture/catalog-uat/catalog-contract.test.ts, on the tree with the held patches 1 to 3"
        status: pass
    human_judgment: false

duration: 32min
completed: 2026-12-26
status: complete
---

# Phase 1 Plan 7: Refused option values at each load, in list, and in info Summary

> **Update:** Nothing of this plan is held any more. On 2026-12-26 the maintainer approved that the two IPv6 cases skip themselves on a machine without IPv6 (`65ca5d6`). After that, task 3 is committed as `e78dc27`, each through the full commit hook. Where the text below says "held" or "not committed", it describes the state before that.

**A load, `list`, `search`, and `info` now name a saved option value that is refused, with its reason and the way out, and never the value.**

## Performance

- **Duration:** 32 min
- **Started:** 2026-12-26T09:00:10Z
- **Completed:** 2026-12-26T09:32:00Z
- **Tasks:** 3 (Task 3 is held)
- **Files modified:** 13 committed, 7 more in the held patch

## Accomplishments

- Each load and `apply` shows one `(failed)` warning for each enabled plugin with a refused value. It has `{invalid options}`, one cause line for each option, and the command or the file to correct. When the saved values cannot be read, the row has `{unreadable}` and names the member of the file.
- `list` and `search` end the reasons of an enabled or disabled plugin with the same reason. One run of `list` reads the saved values once.
- `info` shows the same reason and one note with each refused option. The note about unset required options leaves out an option that has a saved value.

## Task Commits

1. **Task 1: the warning at each load** - `29de282` (feat), then `b07dc2d` (test), which corrects four scenarios that `29de282` broke
2. **Task 2: `list` and `info`** - `e07a357` (feat)
3. **Task 3: the output catalog** - held, see below

## Held commit

Task 3 is held as `3.patch` and `3-message.txt` in `/tmp/claude-0/s/747546746061/scratchpad/held-01-07/`. A commit that stages catalog fixtures makes the hook run every coverage pair, and that run cannot pass in this container. The patch applies after patches 1 and 2 of plan 01-04. It changes `docs/output-catalog.md`, three fixture files, and the pinned counts of three tests: 390 states, 74,708 bytes, and 408 presented payloads.

## Checks

| Check | Result |
|-------|--------|
| Two load scenarios and the three scenarios of Task 2, before their code | failed as expected |
| 11 feature files, `adapter` profile, 191 scenarios, before the commit of Task 2 | passed |
| Every feature that names `pluginConfigs` or `configure`, after Task 1 (264 of 268 scenarios) | 4 failed, corrected in `b07dc2d`; `features/hook/options.feature` then passed (13) |
| Unit tests of the changed modules, `apply`, `load`, and `search` (1003) | passed |
| Direct coverage of the 6 changed source files | passed |
| `npm run check:commit` through the hook, for each commit | passed |
| With the held patches 1 to 3: catalog and notification tests (250), `check:static`, `test:unpaired`, the pre-commit fixers | passed |

Not run: the `builtin` profile, the integration tests, and `npm run check:merge`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Four scenarios of `features/hook/options.feature` failed after the first commit**

- **Found during:** Task 1, in the run of related features
- **Issue:** The scenarios reload Pi in a setup step that accepts no warning, and a load now warns about a refused value. I sent the commit `29de282` in the same step as that run, so the commit was made before I read the 4 failures. At `29de282` alone, these four scenarios fail.
- **Fix:** The reload is now an action, and each scenario checks the whole warning row.
- **Files modified:** `features/hook/options.feature`, which is not in the plan's file list
- **Commit:** `b07dc2d`

**2. [Rule 3 - Blocking] The shared functions became exports in the second commit**

- **Issue:** fallow fails on an export that nothing imports, and `list` and `info` import them only in Task 2.
- **Fix:** `optionFaultReasonOf` and `refusedOptionSentences` came with Task 2.
- **Commit:** `e07a357`

### Additions

- A third load scenario and a unit case: the user's config file does not parse, and a project plugin declares an option. The scenario was written after the code, so it was not seen to fail first.
- The counts in `catalog-parser.test.ts` and `catalog-wire.test.ts` change too, in the held patch.

## Issues Encountered

None that stay open.

## Questionable decisions

- **The wording.** For a value: the reason of the option's rule, then `Run /claude:plugin configure <id> KEY=VALUE to save another value, and then run /reload.` For values that cannot be read: `The saved values of <keys> cannot be read, because <reason>.`, then `Correct the user's claude-plugins.json, and then run /reload.` The first line already names the member, so the second line names only the file.
- **A sensitive option.** `configure` cannot save one, so the row tells the user to remove the key from the file. A plugin with both kinds gets both lines.
- **The full stop in `info`.** The reasons of the option rules do not all end with a full stop. The note of `info` joins them, so it adds the missing one. The cause lines of a load keep the text of the rule.
- **The place of the shared functions.** They stand in `orchestrators/reconcile/delisted-plugins.ts`, next to the load row, and `list` and `info` import them from there. `configure` already did so for its own row, and fallow finds no cycle.
- **`{options not set}` after a value was saved.** The installation record holds that reason from the install, so `list` and `info` still show it for a required option that now has a saved value. Only the note changes, as the plan says.
- **The reads of the file.** `list` reads the saved values once for each run. A load reads them once for each scope pass, and `info` once for each block.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

- A scenario that reloads Pi while a saved value is refused must use `When the user reloads pi` and check the row. The setup step `the user has reloaded pi` fails on the warning.
- `composeInstalledListRow` needs the member `saved`. `loadPluginListPayload` takes the reader of the saved values as an optional second parameter.
- The orchestrator must commit the held patches in the order 01-04 `1`, 01-04 `2`, 01-07 `3`. Another plan that adds a catalog state must change the pinned counts from 390 states and 74,708 bytes.
- `.planning/codebase/ARCHITECTURE.md` and `orchestrators/reconcile/README.md` list the warnings of a load and do not name this one yet.

## Self-Check: PASSED

The three commits are on the branch, the changed files exist, and the held patch and its message are in their folder.
