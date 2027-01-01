---
phase: 08-import-reset-and-command-help
plan: "06"
subsystem: browser
tags: [cucumber, reset, state-generation, scope-isolation]
requires:
  - phase: 08-03
    provides: Registered Pi terminal and typed command fixtures
  - phase: 08-04
    provides: Reload and registry assertions
provides:
  - Recovery from a refused Browse invocation in a single Pi terminal
  - Refusal and file preservation for unknown records and shared roots
affects: [08-08, 08-13, 08-14, 08-15]
tech-stack:
  added: []
  patterns: [disposable Pi home, registry probe, byte comparisons]
key-files:
  created: []
  modified:
    - features/plugin/state-generation-refusal.feature
    - features/plugin/shared-scope-roots.feature
    - features/step_definitions/plugin/reset.steps.ts
key-decisions:
  - Keep D-NBC-10 at startup and prove activation with an absent staged skill.
requirements-completed: [PBS-06, PBV-03]
actuals:
  tokens: 231395
  basis: touched
  tasks: 2
  commits: 2
  plan_head_before: 05cc9f332492a0159c811cddb5ce5bfe696953d7
  plan_head_after: d7dac0fe194768d92b727585c5a879fdfaade5a1
coverage:
  - id: D1
    description: Both Browse spellings refuse an old scope, then open after typed Reset and reload with the repaired skill active.
    requirement: PBV-03
    verification:
      - kind: automated_ui
        ref: features/plugin/state-generation-refusal.feature#L13
        status: pass
    human_judgment: false
  - id: D2
    description: Failed resets preserve stores, the advised remedy preserves the original record and linked scopes reject writes.
    requirement: PBS-06
    verification:
      - kind: integration
        ref: features/plugin/state-generation-refusal.feature#L74
        status: pass
      - kind: integration
        ref: features/plugin/state-generation-refusal.feature#L118
        status: pass
      - kind: integration
        ref: features/plugin/shared-scope-roots.feature#L17
        status: pass
      - kind: integration
        ref: features/plugin/shared-scope-roots.feature#L37
        status: pass
    human_judgment: false
duration: 25min
completed: 2026-12-30
status: complete
---

# Phase 8 Plan 06: Typed recovery before Browse summary

**Real Pi refuses incompatible records before Browse opens. The prescribed scoped Reset restores the staged skill and the same Pi activates it after `/reload`.**

## Accomplishments

- `52863d468` checks startup warnings, refusals, both scopes' files, the Reset cascade, preserved data, restored inventory and registry activation. Reopening shows the two installed plugins under their original scopes.
- `d7dac0fe1` checks rejected resets, recovery with the unreadable record moved safely outside the extension folder, and the shared-root refusal ahead of generation handling. The recovered files match their original inventory and the backup matches the original bytes.

## Proof handoff

All 13 new examples are adapter-only typed admission or recovery journeys. No shared browser case ID or pin boundary changed. Spike 029 at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849` has no typed admission route to replay. Production and spike files are unchanged.

| Feature and title | Example tuples and checks |
| --- | --- |
| [Browse refuses an old scope until Reset and reload](../../../features/plugin/state-generation-refusal.feature#L13) | Each of `/claude:plugin` and `/claude:plugin browse` with (old, healthy) of (project, user) or (user, project). A 0.23.0 record with the staged skill deleted makes activation observable. No early browser frame or changed sibling bytes. |
| [Browse recovery leaves an unknown record untouched](../../../features/plugin/state-generation-refusal.feature#L74) | Both spellings with (a schema version this release does not read, `{newer schema version}`) or (a nonnumeric schema version before the reset, `unknown`). The project record must move aside first. |
| [Browse recovery leaves corrupt json untouched until the user moves it aside](../../../features/plugin/state-generation-refusal.feature#L118) | `[]` corrupt user record, explicit Browse, failed Reset with unparseable status, move aside and retry. |
| [Reset cannot write through a shared root](../../../features/plugin/shared-scope-roots.feature#L17) | (direct, `--keep-data`), (agent symlink, `--scope user --keep-data`), (agent symlink, `--scope project --keep-data`). A readable old record still gets the roots refusal. |
| [Reset cannot write through a shared root with a linked parent](../../../features/plugin/shared-scope-roots.feature#L37) | `[]` linked parent, malformed project record, `--scope project --keep-data`. The refusal leaves the shared store and notes intact. |

## Verification

Node v26.15.1 with `TMPDIR=/var/tmp/pbt` and `TEST_CONCURRENCY=3`. The logs in `/var/tmp/pbt/p806/` include the commands and selectors. Unless noted, commands exited 0. The parent owns the combined gates.

- At `52863d468`, the first plan command with `--parallel 3` passed twice, 6 scenarios and 164 steps each, including Help and Reload (`tracer.log`, `tracer-repeat.log`). Removing the same-terminal reload from the first example produced exit 1 at the active skill assertion. The registry still reported `demo-skill absent` (`missing-reload.log`). Restoring the step cleared the fault.
- At `d7dac0fe1`, the second plan command with `--parallel 3` passed 11 scenarios and 202 steps including JSON and terminal controls (`recovery-final.log`). Attempting Reset before moving aside each damaged record yielded the expected failure and unchanged bytes.
- `npm run test:cucumber:profile -- --profile adapter` passed 113 scenarios and 1,764 steps across the changed features and reset.feature (`changed.log`). The same profile passed 35 scenarios and 555 steps across reset-removal, reset-upgrade and workflow/shared-folder (`adjacent.log`). The applicable `--profile builtin` cases in reset-removal and reset-upgrade passed 4 scenarios and 68 steps (`builtin.log`).
- `npm run check:features` and both normal commit hooks passed. No production source or paired test changed.

## Deviations from Plan

- The first terminal comparison included Pi's own provider and extension greetings. The step compares both complete scope notices separately and checks the output for premature browser frames. The existing admission gate and Help, Reload and ordinary command controls stay in place.
- The linked-parent fixture requires the child folder to be absent when Pi starts. That case now plants the corrupt record after startup. The corrupt JSON check uses a wide terminal so the temporary path length cannot shift the expected line breaks. Its recovery verifies the data-kept reason and the actual file. These were fixture and presentation issues, with no production behavior change.

## Deferred Issues

Browse already includes the local state path in its corrupt JSON cause. Its generic error fallback can label a project parse error as user. The test checks the user case with the sandbox token and confirms Reset redacts the path. Reported to the parent for separate consideration.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All three changed files exist. Both code commits are ancestors of HEAD. The coverage classifier accepted both deliverables and reported no errors.
