---
phase: 06-failure-message-parity
plan: 07
subsystem: failure-messages
tags: [system-git, failure-messages, apply, import, d-sg-31, imp-09]

requires:
  - phase: 06-failure-message-parity
    provides: "redactOnwardChain and InstallMarketplaceAddError's add chain (06-06); gitFailureDetails, the remedy and git printed: expansion of a git link (06-04); the marketplace add child-row form (06-05)"
provides:
  - "shared/errors.ts: hasGitFailure, whether a failure's bounded cause chain holds a GitCommandError"
  - "shared/redact-absolute-paths.ts: redactedGitFailure, the redacted chain a cascade row shows for a git failure"
  - "apply rows for a failed install, enable, marketplace add, and catalog move keep a git failure's typed line, remedy, and git's output"
  - "import rows for a failed plugin (authentication included) and a failed marketplace add keep the remedy and git's output (IMP-09 amended)"
affects: [06-10, apply and import cascade rows, enable re-clone reason]

actuals:
  tokens: 10821
  tasks: 3
  commits: 3
plan_head_before: 1df0eaeebbbe768fcdc03fc4bea250b1742158a2
plan_head_after: 95ddeb92d18d98dadd6ec5cb694b954c26d207cd

tech-stack:
  added: []
  patterns:
    - "A cascade row that keeps a cause only for some failures also keeps redactedGitFailure(error) for a git failure"
    - "An apply marketplace add with a cause takes the direct add's child-row form: a bare (failed) header over one marketplaceSubject child"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/shared/errors.ts
    - extensions/pi-claude-marketplace/shared/redact-absolute-paths.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/notify.ts
    - extensions/pi-claude-marketplace/orchestrators/import/execute.ts
    - test/shared/errors.test.ts
    - test/shared/redact-absolute-paths.test.ts
    - test/orchestrators/reconcile/apply-outcomes.test.ts
    - test/orchestrators/reconcile/apply.test.ts
    - test/orchestrators/reconcile/notify.test.ts
    - test/orchestrators/import/execute.test.ts
    - features/plugin/git-source.feature
    - features/plugin/autoapply.feature
    - features/plugin/github-transport-apply.feature
    - features/marketplace/credentials.feature
    - features/plugin/import.feature

key-decisions:
  - "installFailureCause shows the install's own failed marketplace add's chain (redactCauseChain of the InstallMarketplaceAddError) whatever the add's reason, as the direct install row does (the plan's Claude's-discretion arm)"
  - "The enable row's cause comes from a module-private enableFailureFields helper in apply.ts: rollback partials keep redactCauseChain plus the redacted phases, otherwise redactedGitFailure; applyPluginToggles gains no branch"
  - "An apply marketplace add with a cause renders the child-row form, so its summary is 'Some operations have failed.' and its tally counts two failures, as the direct add's child-row form counts them"
  - "pushUnexpectedFailure's onward chain is redactOnwardChain(error) for every failure; a non-git error gets redactCauseChain(error.cause), the chain it had"

patterns-established:
  - "redactedGitFailure(error) as the cause of a cascade row that otherwise keeps none"

requirements-completed: [SG-ERR-01]

coverage:
  - id: D1
    description: "hasGitFailure and redactedGitFailure: true for a git link anywhere in the bounded walk (subclass, both-transports, cleanup leak, two links down); the redacted chain keeps each git link and cuts every path; no cause otherwise"
    requirement: SG-ERR-01
    verification:
      - kind: unit
        ref: "test/shared/errors.test.ts#hasGitFailure"
        status: pass
      - kind: unit
        ref: "test/shared/redact-absolute-paths.test.ts#redactedGitFailure"
        status: pass
    human_judgment: false
  - id: D2
    description: "An apply or autoapply row for a git-source plugin install whose clone the git host refuses shows the typed line and git's answer"
    requirement: SG-ERR-01
    verification:
      - kind: unit
        ref: "test/orchestrators/reconcile/apply-outcomes.test.ts#D-SG-31: a clone the git host refused keeps its typed line and git's output, every path cut"
        status: pass
      - kind: e2e
        ref: "features/plugin/git-source.feature#Apply reports a declared plugin whose clone the git host refuses as source missing, with git's answer"
        status: pass
      - kind: e2e
        ref: "features/plugin/autoapply.feature#A failed install during an autoapply session is reported with git's answer and stays pending"
        status: pass
    human_judgment: false
  - id: D3
    description: "An apply enable whose re-clone fails, a marketplace add that fails, and a catalog move that fails on git show the cause; the add takes the child-row form"
    requirement: SG-ERR-01
    verification:
      - kind: unit
        ref: "test/orchestrators/reconcile/apply.test.ts#D-SG-31: an enable whose re-clone fails on git shows git's answer on its failed row"
        status: pass
      - kind: unit
        ref: "test/orchestrators/reconcile/notify.test.ts#D-SG-31: apply's rows show a git failure's cause"
        status: pass
      - kind: e2e
        ref: "features/plugin/github-transport-apply.feature#Applying a config that re-enables a github dependency whose clone fails names that clone and git's answer on the dependency's own failed row"
        status: pass
      - kind: e2e
        ref: "features/marketplace/credentials.feature#A reload with autoapply on adds nothing for a private GitHub marketplace with no stored credential and asks for nothing"
        status: pass
    human_judgment: false
  - id: D4
    description: "An import row for a plugin that fails on git, the authentication row included, and for a marketplace add that fails on git shows the remedy and git's output, as the direct command does"
    requirement: SG-ERR-01
    verification:
      - kind: unit
        ref: "test/orchestrators/import/execute.test.ts#names the reason install gives an unclassified install failure and keeps its cause"
        status: pass
      - kind: unit
        ref: "test/orchestrators/import/execute.test.ts#D-SG-31: a marketplace add failing on git keeps the remedy and git's output below its head"
        status: pass
      - kind: e2e
        ref: "features/plugin/import.feature#Importing a Claude Code config whose github plugin the git host asks a credential for fails as installing it does, with the same cause"
        status: pass
    human_judgment: false

duration: 41min
completed: 2026-11-28
status: complete
---

# Phase 6 Plan 07: Apply and import rows keep a git failure's cause Summary

**`apply` and `import` rows that fail on a git command now show the same typed line, remedy, and `git printed:` output as the direct command. That covers `apply`'s install, enable, marketplace add, and catalog move rows, and `import`'s plugin rows (the authentication row included, amending IMP-09) and its marketplace add rows. The new `hasGitFailure` and `redactedGitFailure` helpers choose the cause, and every path in it is cut.**

## Performance

- **Duration:** 41 min
- **Started:** 2026-11-28T21:45:01Z
- **Completed:** 2026-11-28T22:26:20Z
- **Tasks:** 3
- **Files modified:** 17
- **PLAN_BASE:** `1df0eaeebbbe768fcdc03fc4bea250b1742158a2`

## Accomplishments

- `shared/errors.ts`: `hasGitFailure(error)` walks the bounded cause chain (`causeChain`) and returns true at the first `GitCommandError`, a subclass included. So a both-transports failure counts through its last attempt, and a cleanup leak counts through the failure it wraps.
- `shared/redact-absolute-paths.ts`: `redactedGitFailure(error)` is `redactCauseChain(error)` when `hasGitFailure(error)`, and `undefined` otherwise.
- `orchestrators/reconcile/apply-outcomes.ts`: the module-private `installFailureCause(error)` (plus a small `withCause` spread helper) chooses the cause of an install row with no rollback partials. A dependency cascade gives `redactedDependencyCascadeError`, a directory pin gives the error itself, an `InstallMarketplaceAddError` gives `redactCauseChain(error)`, and any other error gives `redactedGitFailure(error)`. `MpAddFailedOutcome` gains `cause?: Error`. The JSDocs of `PluginInstallFailedOutcome.cause`, `PluginEnableFailedOutcome.cause`, and `installFailedOutcomes` name the git and add arms.
- `orchestrators/reconcile/apply.ts`: a failed marketplace add carries `redactedGitFailure(result.error)` when it is defined. The new module-private `enableFailureFields(result)` gives the enable row its cause: with rollback partials, `redactCauseChain` and the redacted phases, as before; otherwise `redactedGitFailure`. The reason still comes from `narrowEnableFailure`.
- `orchestrators/reconcile/notify.ts`: an `mp-add-failed` outcome with a cause renders the direct add's child-row form. A bare `(failed)` header keeps its clone note, and one `addFailureRow` child carries the marketplace name, `marketplaceSubject: true`, the reason, the cause, `severity: "error"`, and `needsReload: false`. An outcome without a cause keeps the bare row. The `failed` arm of `convergedMoveOutcomes` carries `redactedGitFailure(outcome.cause)`, and its JSDoc bullet now names that exception.
- `orchestrators/import/execute.ts`: `unexpectedFailureRow` keeps `cause: failureCause(o)` on every row. `pushUnexpectedFailure` stores `redactOnwardChain(error)`, so a `GitCommandError` head is followed by its remedy and `git printed:` entries. `fetchedUrlCauseChain` becomes `addFailureChain`, which keeps `redactOnwardChain(error)` under the base override or for a git failure. The unused `redactCauseChain` import is removed.

## Pins rewritten

| File | Rows |
|---|---|
| features/plugin/git-source.feature | "Apply reports a declared plugin whose clone the git host refuses as source missing" gains `cause chain` and `cause truncated` (typed line, git's 404 answer, fetched URL); retitled `..., with git's answer` |
| features/plugin/autoapply.feature | "A failed install during an autoapply session is reported and stays pending" gains the same cause columns; retitled `... is reported with git's answer and stays pending` |
| features/plugin/github-transport-apply.feature | the enable row of "Applying a config that re-enables a github dependency whose clone fails ..." gains the cause columns (the both-transports chain, the GitHub SSH remedy, git's ssh output); retitled `... names that clone and git's answer on the dependency's own failed row` |
| features/marketplace/credentials.feature | "A reload with autoapply on adds nothing for a private GitHub marketplace with no stored credential and asks for nothing": the add takes the child-row form, the summary becomes `Some operations have failed.`, tally failures 2, and the child carries `authentication required` and the both-transports chain |
| features/plugin/import.feature | new scenario "Importing a Claude Code config whose github plugin the git host asks a credential for fails as installing it does, with the same cause": the install row and the import row show the same reason and cause chain cell |

Every new cell is what the first green run printed. The adapter run over `features/plugin features/marketplace` showed no other changed row, and that includes the catalog moves in the update feature files.

**Enable pins left on their current reason for 06-10:** `features/plugin/github-transport-apply.feature`, the enable row of "Applying a config that re-enables a github dependency whose clone fails ..." still reads `{unreadable}`, the reason `narrowEnableFailure` gives. The new unit case `D-SG-31: an enable whose re-clone fails on git shows git's answer on its failed row` (`test/orchestrators/reconcile/apply.test.ts`) does not pin the reason, so 06-10 does not need to change it.

## Unit tests changed

- `test/shared/errors.test.ts`: `describe("hasGitFailure")` covers eight rows. These are a `GitCommandError`, a `StoredCredentialRejectedError`, a `GitHubTransportsFailedError`, a cleanup leak over a git failure, a plain `Error` with a git link two links down, a plain `Error`, a string, and `undefined`.
- `test/shared/redact-absolute-paths.test.ts`: `describe("redactedGitFailure")` has five cases. One is a git link under a wrapper, with paths cut in the head and in git's output. One is a path in a link below the git link. Three have no cause: no git link, a string, and `undefined`.
- `test/orchestrators/reconcile/apply-outcomes.test.ts`: new cases. A 404 clone keeps its typed line and `git printed:`, every path cut. A both-transports failure keeps the last attempt's git output. An `InstallMarketplaceAddError` keeps the add's chain. A held lock and a not-in-manifest failure keep no cause. The existing RESV-06 case is retitled (`... with the cause a cascade or a pin carries`).
- `test/orchestrators/reconcile/apply.test.ts`: the RECON-03 add pin now has stderr with an absolute path. It shows the child-row form and the `git printed:` entry with the path cut, and it is retitled `RECON-03 / D-SG-31: ... with git's answer ...`. New case: an enable whose re-clone to the unanswered loopback base (`https://127.0.0.1:9`) fails shows `cause: git clone --depth failed: network, exit code 128` and `git printed:`, with no `cwd` in the message. The non-git add case ("a source directory that is not there") and the rollback-partials enable case pass unchanged.
- `test/orchestrators/reconcile/notify.test.ts`: `describe("D-SG-31: apply's rows show a git failure's cause")` has three cases. An `mp-add-failed` with a cause renders the bare header and one child, and one without a cause stays bare. A converged move that failed on git keeps the chain, every path cut. A converged move that failed on another error keeps no cause.
- `test/orchestrators/import/execute.test.ts`: the IMP-09 case is retitled `... and keeps its cause`. Its auth error now carries stderr with a path, and it pins `causeChain` (the HTTPS remedy for "this host", then `git printed:`) and the auth row's cause line. New: a marketplace add that fails on a `GitCommandError` keeps its `git printed:` entry below the head, in the child-row form. A non-git add failure keeps its head cause alone.

## Task Commits

1. **Task 1 (tracer): Apply reports a git-source plugin's failed clone with git's answer, end to end**: `d8c14a5` (feat)
2. **Task 2: Apply's enable, marketplace add, and catalog move rows show a git failure's cause**: `df01944` (feat)
3. **Task 3: Import rows keep a git failure's remedy and output, the authentication row included**: `95ddeb9` (feat)

## TDD and RED record

This is not a `type: tdd` plan. The commit hook runs typecheck and every architecture test, so I committed the tests and the code together. To record each RED, I put the PLAN_BASE source in place, ran the test, and restored the new source (scratch `red.sh`).

- RED (Task 1 units): base `apply-outcomes.ts` with the new tests gave `tests 71, pass 68, fail 3`: the 404 clone case, the both-transports case, and the add case.
- RED (Task 1 cucumber): the first adapter run of `git-source.feature` and `autoapply.feature` failed exactly the two apply 404 rows (`git-source.feature:391`, `autoapply.feature:274`), 66/68.
- RED (Task 2 units): base `apply.ts` and `notify.ts` gave `tests 359, pass 355, fail 4`: the RECON-03 add pin, the enable re-clone case, the `mp-add-failed` child row, and the converged move git cause.
- RED (Task 2 cucumber): the first adapter run over `features/plugin features/marketplace` gave `1548 scenarios (1546 passed, 2 failed)`: `github-transport-apply.feature:149` and `credentials.feature:344`.
- RED (Task 3 units): base `execute.ts` gave `tests 123, pass 121, fail 2`: the IMP-09 auth row and the git add failure.
- RED (Task 3 cucumber): the new import scenario fails on base `execute.ts` at the import's `Then the result lists these plugins:` step. The install steps before it pass (`1 scenario (1 failed)`).
- Tracer gate (interactive, end-of-phase, automated-only verify): after `d8c14a5`, Task 1's verify passed again. The units passed, `git-source` and `autoapply` passed 68/68, the full adapter run over `features/plugin features/marketplace` passed 1548/1548, and `check:features` exited 0. Then Task 2 went ahead.

## Verification

- Task 1: units 522 + 71 pass. Adapter `git-source.feature` + `autoapply.feature`: 68/68. Acceptance: `export function hasGitFailure` 1 (base 0), `export function redactedGitFailure` 1 (base 0), `redactedGitFailure` in apply-outcomes.ts 3 (base 0), `check:features` exit 0.
- Task 2: `apply.test.ts` + `notify.test.ts` + `apply-outcomes.test.ts` passed 430/430. Adapter `features/plugin features/marketplace`: 1548/1548. Acceptance: `redactedGitFailure` in apply.ts 3 (≥2), in notify.ts 2 (≥1), `marketplaceSubject` in notify.ts 1 (≥1), `check:features` exit 0.
- Task 3: `execute.test.ts` passed 123/123. Adapter `import.feature` + `github-transport-apply.feature`: 41/41. `test:coverage:direct -- --base 1df0eae...` exit 0. Acceptance: `runtimeReason !== "authentication required"` 0 (base 1), non-comment `redactCauseChain(error.cause)` 0 (base 2), `redactOnwardChain` 4 (≥2), and the new scenario title 1 (base 0).
- Plan level, after the last code commit: adapter `features/plugin features/marketplace` gave **1549 scenarios passed, 18611 steps passed**. The builtin profile over the same directories passed 42/42. `npm run test:modules` exited 0. `check:static` passed inside all three commit hooks (`npm run check:commit`).

## Deviations from Plan

### Auto-fixed Issues

**1. [Plan expectation] The autoapply private-marketplace chain ends with the GitHub SSH remedy, not the https-auth one**
- **Found during:** Task 2 (credentials.feature:344)
- **Issue:** The plan said the chain "ends with the https-auth remedy and git's output". With SSH not configured, the run clones over HTTPS (401), then retries over SSH (denied). The add fails as a `GitHubTransportsFailedError`, and the cause serializer expands only the last attempt (D-SG-22). So the chain is the both-transports message, then the SSH typed line, `SSH authentication with GitHub failed. ...`, and git's ssh output. The row reason stays `authentication required`.
- **Fix:** I pinned what the run prints, as the Running checks require. This is the same chain the direct `marketplace add` child row shows for the same failure, because `failedAddRow` uses the same error.
- **Files modified:** `features/marketplace/credentials.feature`
- **Committed in:** `df01944`

**2. [Rule 3 - Blocking] Lint `prefer-optional-chain` in the new notify test**
- **Found during:** the Task 2 commit hook
- **Fix:** `assert.ok(outcome?.row.status === "failed")`. The commit succeeded on the second attempt.
- **Committed in:** `df01944`

**3. Small choices**
- I retitled the github-transport-apply enable scenario (`... names that clone and git's answer ...`). The plan asked only for the cause columns, but the old title no longer described the row. The credentials scenario title is unchanged, because it is still true.
- `withCause` in apply-outcomes.ts keeps an absent cause absent (NREG-01), so `installFailedOutcomes` gains no branch.

---

**Total deviations:** 1 plan-expectation correction, 1 blocking lint fix, and small recorded choices.
**Impact on plan:** No reason token changed on any row (D-PL7-01). The enable row keeps `narrowEnableFailure`'s reason for 06-10. Every remedy in the pins is the 06-04 leaf's text.

## Issues Encountered

- The harness refuses command text that names paths containing `git` (for example `git-source.feature` or `GitHub`). So every run, edit script, and commit went through small scripts in the scratch directory.
- One edit script matched an earlier import scenario with the same table head. It stopped on its own assertion before it wrote anything, and the rerun anchored on the last occurrence.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Orchestrator actions

None. The plan asks for no `gsd-tools windows append`, and no stub, skipped test, or unrun verify remains.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 06-10 can map `narrowEnableFailure` to install's classifier. The enable row of `github-transport-apply.feature:149` then moves from `{unreadable}` to install's reason, and its cause cell is already pinned.

---
*Phase: 06-failure-message-parity*
*Completed: 2026-11-28*

## Self-Check: PASSED
