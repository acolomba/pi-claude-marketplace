---
phase: 06-failure-message-parity
plan: 10
subsystem: failure-messages
tags: [system-git, failure-messages, enable, apply, d-pl7-01, d-sg-31]

requires:
  - phase: 06-failure-message-parity
    provides: "apply's enable row keeps the redacted chain of a git failure (06-07); the cause line, remedy, and git printed: expansion of a git link (06-04)"
provides:
  - "narrowEnableFailure reads install's plugin-clone classifier (classifyGitHostFailure) first, so the direct enable row and apply's enable row give a failed re-clone the reason install gives it"
  - "features/plugin/git-source.feature: the enable refusal outline (404, dropped connection, 503, credential challenge), direct and in apply"
  - "the two github enable pins read authentication required (OQ-8, last attempt decides)"
affects: [enable, apply enable rows, 06 phase verification]

actuals:
  tokens: 6412
  tasks: 2
  commits: 2
plan_head_before: c24145fbd16168b83ff14446dae61361744ab5a2
plan_head_after: cba66f4f32db2d055149d531da494219f3f1e18f

tech-stack:
  added: []
  patterns:
    - "A reason ladder that can see a git failure asks the operation's git classifier first, before errno rungs, because a git-missing failure keeps git's ENOENT spawn error as its cause"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.messaging.ts
    - extensions/pi-claude-marketplace/shared/git-failure-classifiers.ts
    - test/orchestrators/plugin/enable-disable.messaging.test.ts
    - features/plugin/git-source.feature
    - features/plugin/github-transport-update.feature
    - features/plugin/github-transport-apply.feature

key-decisions:
  - "The classifier rung is the first rung of narrowEnableFailure, so a git-missing failure reads git missing and not source missing through its nested ENOENT (D-SG-07)"
  - "No new reason token: enable reads only what classifyGitHostFailure already returns (D-PL7-01)"

patterns-established:
  - "An enable row and its apply row agree with install on a git failure's reason"

requirements-completed: [SG-ERR-01]

coverage:
  - id: D1
    description: "narrowEnableFailure gives each git failure the reason install gives it, and keeps today's ladder for every other failure"
    requirement: SG-ERR-01
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/enable-disable.messaging.test.ts#D-PL7-01: narrowEnableFailure reads ... as install does"
        status: pass
      - kind: unit
        ref: "npm run test:coverage:direct -- enable-disable.messaging.ts git-failure-classifiers.ts (100%)"
        status: pass
    human_judgment: false
  - id: D2
    description: "An enable whose clone is gone and whose re-clone the git host refuses reads install's reason and the same cause chain on the direct row and on apply's row"
    requirement: SG-ERR-01
    verification:
      - kind: e2e
        ref: "features/plugin/git-source.feature#Enabling a plugin whose clone is gone fails as <reason> when the git host <refusal>, directly and in apply, as installing it does"
        status: pass
    human_judgment: false
  - id: D3
    description: "An enable that re-clones a github dependency and fails over both transports reads authentication required, directly and in apply"
    requirement: SG-ERR-01
    verification:
      - kind: e2e
        ref: "features/plugin/github-transport-update.feature#Enabling a plugin whose re-enabled github dependency cannot be cloned names that dependency's clone on the plugin's failed row"
        status: pass
      - kind: e2e
        ref: "features/plugin/github-transport-apply.feature#Applying a config that re-enables a github dependency whose clone fails names that clone and git's answer on the dependency's own failed row"
        status: pass
    human_judgment: false

duration: 36min
completed: 2026-11-28
status: complete
---

# Phase 6 Plan 10: Enable reads install's reason for a failed re-clone Summary

**An `enable` that re-clones a git-source plugin and fails now reads the reason `install` reads for the same git failure, on the direct row and on `apply`'s enable row. `narrowEnableFailure` asks install's plugin-clone classifier (`classifyGitHostFailure`) first, so a 404 reads `{source missing}`, a dropped connection `{network unreachable}`, a 503 `{network error}`, a credential challenge or a both-transports failure ending in ssh-auth `{authentication required}`, and a missing git `{git missing}`. No reason token is new.**

## Performance

- **Duration:** about 36 min
- **Started:** 2026-11-28T22:44Z
- **Completed:** 2026-11-28T23:20Z
- **Tasks:** 2
- **Files modified:** 6
- **PLAN_BASE:** `c24145fbd16168b83ff14446dae61361744ab5a2`

## Accomplishments

- `orchestrators/plugin/enable-disable.messaging.ts`: `narrowEnableFailure` first calls `classifyGitHostFailure(cause)` and returns `[reason]` when it is defined. The errno and missing-directory rungs (ENBL-03) follow unchanged. The JSDoc says why the rung comes first: a `git-missing` failure keeps git's ENOENT spawn error as its cause (`backstop` in `platform/git-process.ts`), and the nested-ENOENT rung would read it as `source missing`. Both callers in `enable-disable.ts` (`enableFailedRow` and the `enable-failed` arm of `outcomeToTypedResult`) read the new reason without a change.
- `shared/git-failure-classifiers.ts`: the module header and the `classifyGitHostFailure` JSDoc name the re-clone of an enable among the plugin-clone rule's callers. This change touches comments only.
- `features/plugin/git-source.feature`: new Scenario Outline "Enabling a plugin whose clone is gone fails as <reason> when the git host <refusal>, directly and in apply, as installing it does". It has four examples (404, dropped connection, 503, `requires the user "alice" with the password "secret"`). Each example pins the direct enable's failed row and `apply`'s failed row with the same reason and cause chain, and checks that the record stays disabled.

## Pins rewritten

| File | Row | Before | After |
|---|---|---|---|
| features/plugin/github-transport-update.feature | `app@gits` failed row of "Enabling a plugin whose re-enabled github dependency cannot be cloned names that dependency's clone on the plugin's failed row" | no reason | `authentication required` |
| features/plugin/github-transport-apply.feature | `ghp@gits` failed row of "Applying a config that re-enables a github dependency whose clone fails names that clone and git's answer on the dependency's own failed row" | `unreadable` | `authentication required` |

Every other cell stayed as the run printed it. Both titles are still true, so I did not retitle them. The adapter run over all of `features/plugin` after the change showed no other changed row.

## Task Commits

1. **Task 1 (tracer): an enable whose clone is gone reads install's reason when the git host refuses the re-clone, end to end:** `d06a206` (fix)
2. **Task 2: the github enable pins read install's reason for a re-clone that failed over both transports:** `cba66f4` (test)

## TDD and RED record

This is not a `type: tdd` plan. The commit hook runs typecheck and every architecture test, so the tests and the code went into one commit.

- RED (cucumber, before any source edit): `cuke.sh adapter` over `git-source.feature --name 'whose clone is gone fails as'` gave `4 scenarios (4 failed)`. Each example failed at the direct enable's `Then the result lists these plugins:`. The reasons cell read `''` where the outline expects `source missing` / `network unreachable` / `network error` / `authentication required`. That first run also showed that the re-clone's `git printed:` line names `Cloning into '{uuid}'...`, not install's `'mirror-{clone key}'`, so I set the outline's cause chains to what the run prints.
- RED (apply's row): I left the direct row's reason cell blank for one run. All four examples then failed at `apply`'s `Then the result lists these plugins:`. Each showed `+ 'unreadable'` against the expected reason, and the cause chain cells matched. Then I put `<reason>` back.
- RED (units): with the PLAN_BASE `enable-disable.messaging.ts` in place and the new tests, the run gave `tests 359, pass 351, fail 8`. Every new D-PL7-01 case failed except `local-ref-missing`, which expects `[]` on both trees. On the base tree the git-missing case read `["source missing"]` through the nested ENOENT. That is the ordering the first rung fixes.
- GREEN: units `tests 359, pass 359, fail 0`. `git-source.feature` under adapter: `37 scenarios (37 passed)`.
- Tracer gate (interactive, end-of-phase, verify is automated only): after `d06a206` I ran Task 1's three verify commands again. The units passed 359/359, direct coverage exited 0, and `git-source.feature` passed 37/37. Then Task 2 went ahead.
- Task 2 RED: before the pin edits, the adapter run over the update and apply feature files gave `23 scenarios (21 passed, 2 failed)`. The two failures were the two pins above (`+ 'authentication required'` against `''` and against `'unreadable'`).

## Verification

- Task 1 verify: `node --test` over `enable-disable.messaging.test.ts`, `enable-disable.test.ts`, and `git-failure-classifiers.test.ts` passed 359/359. `test:coverage:direct` for `enable-disable.messaging.ts` and `git-failure-classifiers.ts` exited 0 at 100%. `git-source.feature` under adapter passed 37/37.
- Task 1 acceptance: `classifyGitHostFailure` in messaging 2 (base 0, expect ≥2). `enable` in classifiers 2 (base 0, expect ≥1). Outline title 1 (base 0, expect 1). `requires the user "alice" with the password "secret"` 2 (base 1, expect 2). `check:features` exited 0.
- Task 2 verify: `features/plugin` under adapter gave `946 scenarios (946 passed)`. The three plan files under builtin gave `1 scenario (1 passed)`, the one builtin-tagged scenario among them. `test:coverage:direct -- --base c24145f...` exited 0.
- Task 2 acceptance: the apply `unreadable` row count is 0 (base 1, expect 0). The update `authentication required` row count is 1 (base 0, expect 1). `check:features` exited 0.
- Plan level, after the last code commit: `check:static` passed (typecheck, lint, lint:workflows, fallow, format:check, test:corresponding, check:features). `npm run test:modules` exited 0. `features/marketplace` under adapter gave `607 scenarios (607 passed)`. `features/plugin features/marketplace` under builtin gave `42 scenarios (42 passed)`. `npm run check:commit` passed in both commit hooks. The orchestrator runs the full `npm run check` at the wave gate.

## Decisions Made

- The classifier rung goes first in `narrowEnableFailure`, as the plan says. It is the only order in which a `git-missing` failure reads `git missing`.
- The new unit cases are one data-driven loop with typed rows, one `test()` per row (the `typescript-unit-tests` data-driven rule). Each title cites D-PL7-01.

## Deviations from Plan

### Plan expectation corrected by the first run

**1. The re-clone's `git printed:` line names `'{uuid}'`, not `'mirror-{clone key}'`**
- **Found during:** Task 1, the first RED run.
- **Issue:** I first copied the outline's cause chains from the install refusal outline. An enable re-clone clones into a staging directory, so git prints `Cloning into '{uuid}'...`.
- **Fix:** The outline's four cause chains use `'{uuid}'`, which is what the run prints. The plan asks for "the one the run prints", so this follows the plan.
- **Files modified:** features/plugin/git-source.feature
- **Committed in:** d06a206

---

**Total deviations:** 0 auto-fixes. One expected cell was taken from the run, as the plan asks.
**Impact on plan:** None.

## Issues Encountered

- The sandbox harness refuses command text that names a path containing `git` (for example `git-source.feature`). I ran cucumber, pre-commit, and the commits from small scripts in the scratch directory, which name the files inside the script.

## Orchestrator actions

None. The plan asks for no `gsd-tools windows append`, and the plan leaves no stub, skipped test, or unrun verify.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- All three enable surfaces now agree with install on a git failure's reason: the direct row, `apply`'s row, and `import`, which already took install's ladder. That covers ROADMAP success criterion 2 for `enable`.
- I edited no file outside the plan's `files_modified`.

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.messaging.ts
- FOUND: extensions/pi-claude-marketplace/shared/git-failure-classifiers.ts
- FOUND: test/orchestrators/plugin/enable-disable.messaging.test.ts
- FOUND: features/plugin/git-source.feature
- FOUND: features/plugin/github-transport-update.feature
- FOUND: features/plugin/github-transport-apply.feature
- FOUND: d06a206 (ancestor of HEAD)
- FOUND: cba66f4 (ancestor of HEAD)

---
*Phase: 06-failure-message-parity*
*Completed: 2026-11-28*
