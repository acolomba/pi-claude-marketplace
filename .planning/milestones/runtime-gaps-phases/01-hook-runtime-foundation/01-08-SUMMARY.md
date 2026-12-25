---
phase: 01-hook-runtime-foundation
plan: 08
subsystem: hooks
status: complete
tags: [hooks, handler-types, info, catalog, cucumber]
requires:
  - "01-03: the catalog state available-with-hook-type-mismatch-note"
  - "01-04: hookTypeMismatches on the resolver's materializable arms, and the private hookTypeMismatchText"
provides:
  - "hookTypeMismatchText exported from orchestrators/plugin/shared.ts, shared by the debug line and the info note"
  - "one info note per mismatched hook in previewFileAdvisories, for an available and an installed plugin"
  - "two info scenarios in features/hook/handler-types.feature"
affects: [01-09]
tech-stack:
  added: []
  patterns:
    - "A note that a resolver field drives goes last in previewFileAdvisories and reads the field off the resolved arm, so the unavailable arm's lenient object adds none"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - test/orchestrators/plugin/shared.test.ts
    - test/orchestrators/plugin/info.test.ts
    - features/hook/handler-types.feature
    - docs/output-catalog.md
    - test/architecture/catalog-uat/fixtures/plugin-info.ts
    - test/architecture/catalog-uat/catalog-contract.test.ts
key-decisions:
  - "Info notes each hook whose type Claude Code does not run on its event, after the other file notes, in declaration order, with the sentence of the debug line (HTYP-01, D-RG1-02)"
  - "Installed info reads the note from the plugin's current hooks file; state.json gains no field (GEN-01), and a cold git plugin gets no note and no clone (INFO-05, NFR-5)"
  - "A warm installed git plugin whose files resolve partially-available keeps its record's facts and gets no hook note (RSTA-04, D-78-04); a unit test pins this known limit"
requirements-completed: [HTYP-01]
duration: 17 min
completed: 2026-12-14
estimate:
  tokens: 70000
  tasks: 2
actuals:
  tokens: 5970
  tasks: 2
  commits: 2
plan_head_before: fd1195210a4a0622948e02615e5cfc5f145f4698
plan_head_after: 14de8d409666a5f45dc07575b78d83505f7e75c6
coverage:
  - deliverable: "hookTypeMismatchText exported with the fixed wording, shared by the debug line and the info note"
    human_judgment: false
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/shared.test.ts#hookTypeMismatchText"
        status: pass
      - kind: command
        ref: "npm run test:coverage:direct -- test/orchestrators/plugin/shared.test.ts"
        status: pass
  - deliverable: "Info on a plugin that is not installed notes each mismatched hook"
    human_judgment: false
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/info.test.ts#HTYP-01: hook notes follow the skills path and workflow notes, in declaration order"
        status: pass
      - kind: command
        ref: "npm run test:coverage:direct -- test/orchestrators/plugin/info.test.ts"
        status: pass
      - kind: cucumber
        ref: "features/hook/handler-types.feature#Info on a plugin whose only hook is a prompt hook on SessionStart names it available"
        status: pass
  - deliverable: "Info on an installed plugin notes its mismatched hook from the current hooks file, with no network read"
    human_judgment: false
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/info.test.ts#INFO-05 / NFR-5: info on an installed git plugin with no cached clone notes no hook and clones nothing"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/info.test.ts#RSTA-04 / D-78-04: a warm installed git plugin that resolves partially-available keeps its record's facts and notes no hook type mismatch"
        status: pass
      - kind: cucumber
        ref: "features/hook/handler-types.feature#Info on an installed plugin with a prompt hook on SessionStart notes the hook and its matcher"
        status: pass
      - kind: command
        ref: "npm run check:static (in the commit hook)"
        status: pass
---

# Phase 1 Plan 08: The info note for each mismatched hook Summary

`info` now names each hook whose type Claude Code does not run on its event, with its event, its matcher, its type, and the cause, for a plugin that is not installed and for an installed one, in the same words as the debug line.

## Performance

- Start: 2026-12-14T19:57:00Z
- End: 2026-12-14T20:14:03Z
- Duration: 17 min
- Tasks: 2
- Files: 8 modified, 0 created

## Accomplishments

- `hookTypeMismatchText` is exported from `orchestrators/plugin/shared.ts`. Its doc comment names its two consumers and the fixed sentence. `logHookTypeMismatches` and `info` both call it.
- `previewFileAdvisories` in `info.ts` takes `hookTypeMismatches` from the resolved plugin and adds one note per hook after the skills path and workflow notes, in declaration order. The unavailable arm passes a lenient object without the field, so it adds no note. A row with no note keeps no `notes` field (WR-09).
- `composeResolvedComponents` names the same optional field in its parameter type, so the flow from the resolver to the note is visible.
- Installed info gets the note with no production change: `installableFacts` and `nonInstallablePathFacts` already pass the resolved plugin of the current files.
- `features/hook/handler-types.feature` states the note on the available scenario and adds the installed scenario with the matcher sentence.
- The catalog state `available-with-hook-type-mismatch-note` now shows the `hooks:` line that `info` prints for this plugin.

## Task Commits

1. Task 1 (tracer): `68be07bd` feat(hooks): note each hook type mismatch in plugin info
2. Task 2 (tdd): `14de8d40` test(hooks): note a hook type mismatch on installed plugin info

## Verification

- Task 1 `<verify>`: `info.test.ts` and `shared.test.ts` (483 cases pass), `npm run test:coverage:direct` for each test, the two grep counts (2 and 1), and the adapter scenario "Info on a plugin whose only hook is a prompt hook on SessionStart names it available". All pass. With the note line replaced by an empty spread, the scenario failed on the `plugin notes` row. The tracer gate re-ran the verify on the committed tree: tracer verified end to end, then Task 2 ran.
- Task 2 `<verify>`: `info.test.ts` (307 cases pass), `npm run test:coverage:direct -- test/orchestrators/plugin/info.test.ts`, the two grep counts (2 and 1), and `npm run test:cucumber:profile -- --profile adapter features/hook/handler-types.feature` (5 scenarios pass). `npm run check:static` ran in the commit hook of `14de8d40` and passed. With the note line removed, the installed scenario failed.
- Plan `<verification>`: the two owner test files, `check:static`, and the feature file under the adapter profile. All pass.
- Mutation check of the known-limit pin: with `installedGitFacts` widened to every resolved tree, the pin fails and shows the note, so its warm tree really resolves `partially-available`.
- The pre-commit hook (`npm run check:commit`) passed on both commits. The full `npm run check` was not run; the orchestrator runs it after the wave.

## TDD Gate Compliance

Task 2 carried `tdd="true"`. The plan expects no production change in Task 2, because Task 1 made the change.

- RED: the five Task 2 cases ran against `info.ts` as it stood at `fd119521`, before this plan. Three failed on their `deepStrictEqual` assertions, each missing the note line: the installed path plugin, the partially installed path plugin, and the warm git plugin that resolves installable. The cold git case and the known-limit pin passed, as expected for cases that assert no note. Semantic check: the failures are the planned assertions, with no load, syntax, or fixture fault.
- GREEN: with Task 1's `info.ts`, all 307 cases of `info.test.ts` pass. `14de8d40` commits the cases.
- REFACTOR: none needed.
- Task 1 (a tracer) was also written test first: three of its five cases failed before the change (the two negative cases passed), and all passed after. The failing cases were committed with the implementation, because the commit hook runs the tests of a staged source-test pair and `--no-verify` is not allowed.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The catalog state of the info note had no `hooks:` line**
- Found during: Task 1
- Issue: for a plugin whose only hooks do not run, the resolver sets no `hooksConfigPath`, so `info` lists the events of the hooks file through its lenient reader. The real block has `hooks:` and `SessionStart` before `skills: greet`. The catalog state from 01-03 did not.
- Fix: added the two lines to the state, a sentence to its paragraph that explains them, the lenient entry to its fixture, and raised `EXPECTED_UTF8_BYTES` from 64,204 to 64,234. The state count stays 348.
- Files modified: `docs/output-catalog.md`, `test/architecture/catalog-uat/fixtures/plugin-info.ts`, `test/architecture/catalog-uat/catalog-contract.test.ts` (not named by the plan)
- Commit: `68be07bd`

**2. [Rule 3 - Blocking] fallow private-type leak**
- Found during: Task 1 (commit hook)
- Issue: the exported `hookTypeMismatchText` named the private alias `HookTypeMismatch`.
- Fix: the parameter names the resolver type inline, and the alias, which nothing else used, is gone.
- Files modified: `extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts`
- Commit: `68be07bd`

**3. [Rule 2 - Missing test] An unavailable plugin gets no hook note**
- Found during: Task 1
- Issue: a must-have truth says an unavailable plugin gets no hook note, and no case of the plan's behavior list pinned it.
- Fix: one case in `info.test.ts` with a mismatched SessionStart prompt hook beside a prompt hook with no prompt.
- Commit: `68be07bd`

**Total deviations:** 3 auto-fixed (2 blocking, 1 missing test). **Impact:** no change of scope. Three extra files, all for the catalog state.

## Issues Encountered

- The first commit of Task 2 failed in the hook: `test/architecture/partial-vocabulary-guard.test.ts` (D-75-01) rejects a standalone backticked `unsupported` in prose, and two helper doc comments had it. They now say "the given unsupported kinds". The second commit passed.

## Questionable decisions

1. **The catalog state shows `hooks: SessionStart` for hooks that never run.** `info` prints that line for this plugin today (01-02 left the lenient reader's `supported: true` as it is), and the orchestrator asked that the catalog match the real output. So I changed the catalog, not `info`. The other option was to keep mismatched-only events out of the `hooks:` line, which changes the lenient reader and is outside this plan.
2. **Known limit for warm git plugins (RSTA-04, D-78-04).** An installed git plugin whose cached files resolve `partially-available` gets no hook note, as it gets no other file note, because `installedGitFacts` keeps the record's facts unless the tree resolves installable. A unit test pins this, and 01-09 states it in `docs/hooks-compatibility.md`. The other option was to add the file notes for a partially-available warm tree, which would change every other note on those rows, and the plan forbids it for this phase.
3. **Note order.** The hook notes come after the skills path and workflow notes, as the plan says. On a not-installed row, the unset-required-option note (D-PG10-06) still comes after them, because `composeResolvedComponents` appends it after `previewFileAdvisories`. The other option was to put the hook notes last on the row.
4. **The installed scenario keeps an empty `plugin reasons` row.** The plan says the installed info "shows no `plugin reasons` row". The step prints that row with an empty value whenever the row has no reason, as the available scenario does, so the table holds the empty row. The meaning is the same: the record has no reason.
5. **Test plugins carry one skill.** Without any component that installs, a plugin whose only other hook is dropped resolves `unavailable`, not `partially-available`. The partial cases seed one skill so that they test the arm their titles name; the mutation check above confirms it for the git case.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

Ready for 01-11 in this wave and 01-07 in the next. 01-09 states the warm git limit in `docs/hooks-compatibility.md`.

## Self-Check: PASSED

- FOUND: all 8 modified files exist on disk.
- FOUND: `68be07bd` and `14de8d40` are ancestors of HEAD.
