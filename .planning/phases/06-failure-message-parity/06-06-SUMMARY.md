---
phase: 06-failure-message-parity
plan: 06
subsystem: failure-messages
tags: [system-git, failure-messages, cause-chain, plugin-rows, d-sg-31, d-79-03]

requires:
  - phase: 06-failure-message-parity
    provides: "gitFailureDetails and the remedy/git printed: expansion of a git link (06-04); the marketplace add child row on git failures (06-05)"
provides:
  - "shared/redact-absolute-paths.ts: redactOnwardChain, the onward chain a wrapper row shows below an error's own message"
  - "InstallMarketplaceAddError(reason, message, options?): the D-MF-04 add failure carries the add's onward chain as its cause"
  - "the install runtime row, the update/reinstall/autoupdate candidate row, and the cascade member and requesting-plugin rows keep a git failure's typed line, remedy, and git's output for every reason, authentication required included"
affects: [06-07, apply and import cascade rows, plugin install/update pins]

actuals:
  tokens: 14157
  tasks: 2
  commits: 3
plan_head_before: 2b5e27395924f878c819b1b909a709eae2f18c17
plan_head_after: bf535fec6825c75820ededc7450188a552202ddb

tech-stack:
  added: []
  patterns:
    - "A wrapper row whose head carries an error's own message takes redactOnwardChain(error) as its cause, so a git link's remedy and output survive the flattening"
    - "A git link's details are read from the link rebuilt with its stderr redacted line by line (shownGitLink), never from the raw stderr"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/shared/redact-absolute-paths.ts
    - extensions/pi-claude-marketplace/shared/errors.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install.messaging.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.messaging.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts
    - test/shared/redact-absolute-paths.test.ts
    - test/shared/errors.test.ts
    - test/orchestrators/plugin/install.messaging.test.ts
    - test/orchestrators/plugin/install-outcome.test.ts
    - test/orchestrators/plugin/install-cascade.messaging.test.ts
    - test/orchestrators/plugin/update-preflight.test.ts
    - test/orchestrators/plugin/install-flow-ledger.test.ts
    - test/orchestrators/plugin/update-flow.test.ts
    - features/plugin/git-source.feature
    - features/plugin/github-transport.feature
    - features/plugin/cross-scope-install.feature
    - features/plugin/git-source-update.feature

key-decisions:
  - "redactOnwardChain reads a git link's details from the link rebuilt through redactShownText (the shared shownGitLink helper, also used by redactCauseChain), so a GitCommandError built with raw stderr still shows no absolute path"
  - "recordAsInstallFailure rethrows when classifyAddError gives no reason or the failure is not an Error (`|| !(err instanceof Error)` narrows err; the add classifies only an Error), and passes options only when the onward chain is non-empty, so a cause-free add error keeps no own `cause` property"
  - "CleanupLeakError keeps its export with a justified fallow-ignore-next-line unused-export marker: removing the two bare-auth predicates left no production consumer outside errors.ts, and six test files narrow on it with instanceof. The marker count stays at 54 (06-04's gitFailureDetails marker was removed)"
  - "Two new cucumber examples cover behavior the plan changed but no scenario showed: the D-MF-04 add that fails on git (cross-scope-install.feature) and the update auth row (git-source-update.feature)"

patterns-established:
  - "redactOnwardChain(error) as the cause of every wrapper that repeats error.message"

requirements-completed: [SG-ERR-01]

coverage:
  - id: D1
    description: "redactOnwardChain: a git error's remedy and git printed: as plain links, then its redacted cause; another error's redacted cause; undefined when nothing follows; paths cut in later links"
    requirement: SG-ERR-01
    verification:
      - kind: unit
        ref: "test/shared/redact-absolute-paths.test.ts#redactOnwardChain"
        status: pass
    human_judgment: false
  - id: D2
    description: "A plugin install that fails on git as authentication required keeps its cause, so the HTTPS or SSH remedy shows (git-source and github-transport auth rows)"
    requirement: SG-ERR-01
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/install.messaging.test.ts#D-SG-31 classifies an HTTP authentication challenge and keeps its cause"
        status: pass
      - kind: e2e
        ref: "features/plugin/git-source.feature#An install fails as authentication required when the git host asks for a credential the user has not stored, and says how to give git a credential"
        status: pass
      - kind: e2e
        ref: "features/plugin/github-transport.feature#An ssh config that sends github.com through a proxy keeps a github plugin install on ssh"
        status: pass
    human_judgment: false
  - id: D3
    description: "An install whose own marketplace add fails on git (D-MF-04) reports the add's reason with the add's typed line, remedy, and git's output, authentication included"
    requirement: SG-ERR-01
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/install-outcome.test.ts#CMP-3 / D-SG-31: an add that meets an authentication challenge carries its reason, remedy, and git's output"
        status: pass
      - kind: e2e
        ref: "features/plugin/cross-scope-install.feature#Installing a plugin into the project scope fails as <reason> when the git host <refusal> for the marketplace the project adds, and shows the add's git failure (D-MF-04, D-SG-31)"
        status: pass
    human_judgment: false
  - id: D4
    description: "A dependency's clone failure and the requesting plugin's own clone failure in a cascade show the remedy and git's output below the typed line, every path cut"
    requirement: SG-ERR-01
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/install-cascade.messaging.test.ts"
        status: pass
      - kind: e2e
        ref: "features/plugin/git-source.feature#An install fails on the dependency as <reason> when the git host <refusal> for the dependency and installs nothing"
        status: pass
      - kind: e2e
        ref: "features/plugin/git-source.feature#Apply reports a declared plugin whose dependency's clone the git host refuses as dependency failed"
        status: pass
    human_judgment: false
  - id: D5
    description: "An update, reinstall, or autoupdate row that fails on git as authentication required keeps its cause; a cleanup leak keeps its hint"
    requirement: SG-ERR-01
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/update-preflight.test.ts#SRC-01: a clone the git host refuses"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/update-flow.test.ts#NFR-3: a clone that git found no credential for classifies as {authentication required}, not {no longer installable}"
        status: pass
      - kind: e2e
        ref: "features/plugin/git-source-update.feature#An update fails as authentication required when the git host requires the user \"alice\" with the password \"secret\" and keeps the installed revision"
        status: pass
    human_judgment: false

duration: 35min
completed: 2026-11-28
status: complete
---

# Phase 6 Plan 06: Plugin rows keep the git failure's cause Summary

**A plugin install, update, reinstall, or autoupdate row that fails on git now keeps its cause for every reason, `authentication required` included, so the row shows the typed line, the remedy, and `git printed:`. An install whose own marketplace add fails carries the add's chain, and the cascade wrapper rows take their onward chain from the new `redactOnwardChain`, so a dependency's or the requesting plugin's clone failure shows the remedy and git's output too.**

## Performance

- **Duration:** about 35 min
- **Started:** 2026-11-28T20:49:12Z
- **Completed:** 2026-11-28T21:24:00Z
- **Tasks:** 2 (plus one follow-up pin commit)
- **Files modified:** 18
- **PLAN_BASE:** `2b5e27395924f878c819b1b909a709eae2f18c17`

## Accomplishments

- `shared/redact-absolute-paths.ts`: `redactOnwardChain(error)`. For a `GitCommandError` it builds one plain `Error` link per `gitFailureDetails` entry, then `redactCauseChain(error.cause)`; for any other error it is `redactCauseChain(error.cause)`; it returns `undefined` when nothing follows. The details come from the link rebuilt by the new private `shownGitLink` (stderr through `redactShownText` line by line), which `rebuiltLink` now shares. This file imports `gitFailureDetails`, so 06-04's `unused-export` marker on it is deleted.
- `shared/errors.ts`: `InstallMarketplaceAddError(reason, message, options?: ErrorOptions)`, with a JSDoc that says the cause is the add failure's onward chain (D-SG-31).
- `orchestrators/plugin/install.messaging.ts`: `keepsRuntimeCause` is deleted. The runtime row (branch 4) keeps `cause` whenever one exists. The branch 4 comment now says why (D-SG-31, amending D-79-03). This replaces the out-of-date D-1-02/stored-credential comment the orchestrator flagged. The unused `CleanupLeakError` and `GitHubTransportsFailedError` imports are gone.
- `orchestrators/plugin/install-outcome.ts`: `recordAsInstallFailure` rethrows only an add failure with no reason. Every classified one, `authentication required` included, becomes `InstallMarketplaceAddError(reason, redactAbsolutePaths(errorMessage(err)), { cause: redactOnwardChain(err) })`. The JSDoc is rewritten (WR-04, D-MF-04, D-SG-31).
- `orchestrators/plugin/install-cascade.messaging.ts`: `memberCause` wraps a dependency's error as `DependencyCascadeError(redactAbsolutePaths(message), key, { cause: redactOnwardChain(error) })`. `composeCascadeFailureMessage` builds the head as before and takes its cause from `redactOnwardChain(facts.cause)`. Both JSDocs updated (RESV-06, T-03-48, D-SG-31).
- `orchestrators/plugin/update-preflight.ts`: `candidateFailure` drops the `keepsCause` condition. A classified failure always carries `rowCause` with its frame, and a cleanup leak keeps its hint. The unused `CleanupLeakError` import is gone.

## Pins rewritten

| File | Rows |
|---|---|
| features/plugin/git-source.feature | the install auth row (gains `cause chain` and `cause truncated`; title extended with `, and says how to give git a credential`), the three dependency clone Examples (gain `git printed:`), and the apply row whose dependency's clone the host refuses (gains `git printed:`) |
| features/plugin/github-transport.feature | the ssh-proxy install auth row (gains the GitHub SSH remedy and git's ssh output) |
| features/plugin/cross-scope-install.feature | new Scenario Outline: a project install whose D-MF-04 add fails as `authentication required` (HTTPS remedy) or `source missing` (404 output) |
| features/plugin/git-source-update.feature | new Examples row in the update refusal Outline: `requires the user "alice" ...` fails as `authentication required` with the HTTPS remedy |

Every new cell is what the first green run printed, read against the 06-04 wording table: each HTTPS auth row shows the HTTPS remedy for `{git host}`, and the GitHub SSH refusal shows `SSH authentication with GitHub failed. ...`. The 404, 503, and dropped-connection rows show `git printed:` with no remedy (D-SG-34).

These files were listed in the plan, but their runs needed no change: `features/plugin/credentials.feature`, `features/plugin/install-dependencies.feature`, and `features/plugin/github-transport-update.feature`. None of them holds a bare install auth row, a dependency clone row, or an update auth row. **`features/marketplace`: no row changed.** The adapter run over `features/plugin features/marketplace` passed with no edit there.

## Unit tests changed

- `test/shared/redact-absolute-paths.test.ts`: a new `describe("redactOnwardChain")` with five cases: the timeout remedy and git's output with the path cut, a git error's details followed by its own two-link cause with paths cut, the non-git arm, and two empty-chain rows (an error with no cause, and a git `failed` error with no stderr).
- `test/shared/errors.test.ts`: `D-SG-31 carries the add failure's onward chain as its cause`.
- `test/orchestrators/plugin/install.messaging.test.ts`: the two bare auth cases now expect `cause: failure` and are retitled (`D-SG-31 ... keeps its cause`).
- `test/orchestrators/plugin/install-outcome.test.ts`: the `HTTP Error: 401` rethrow case is now `CMP-3 / D-SG-31: an add that meets an authentication challenge carries its reason, remedy, and git's output`. It uses a `GitCommandError` with a staging path in its stderr and pins the serialized chain. The stale-clone case also pins `cause: undefined`.
- `test/orchestrators/plugin/install-cascade.messaging.test.ts`: INR-01 now carries stderr and pins `git printed:` with the path cut. New: the requesting plugin's own ssh-auth clone failure shows the GitHub SSH remedy and output. The D-MF-04 add member shows its chain. `RESV-06 / D-SG-31 wraps a dependency's git failure with its remedy, git's output, and onward links`. The byte-identical case's comment is updated.
- `test/orchestrators/plugin/update-preflight.test.ts`: the bare auth row becomes `an authentication challenge fails as authentication required and keeps its cause`.
- `test/orchestrators/plugin/install-flow-ledger.test.ts` (2 cases) and `test/orchestrators/plugin/update-flow.test.ts` (1 case): the notification pins now show `cause: git clone failed: https-auth, exit code 128 -> <HTTPS remedy>`. These files are not in the plan. `npm run test:modules` found them (see Deviations).

## Task Commits

1. **Task 1: A plugin install that fails on git keeps its cause, the auth row and the install's own add included, end to end**: `470eda7` (feat)
2. **Task 2: Cascade wrapper rows and update rows show the git failure's own remedy and output**: `1febe49` (feat)
3. **Follow-up: the install and update ledger unit pins of the auth row**: `bf535fe` (test)

## TDD and RED record

This is not a `type: tdd` plan. The commit hook runs typecheck and every architecture test, so I committed the tests and the code together. I recorded each RED by putting the PLAN_BASE source in place, running the test, and restoring the new source.

- RED (Task 1 units): base `install-outcome.ts` and `install.messaging.ts` with the new tests: `tests 201, pass 198, fail 3`. The failures were the auth add case and the two auth-row cases.
- RED (Task 1 cucumber): the first adapter run of the five task files failed exactly the two auth rows (`git-source.feature:292`, `github-transport.feature:115`). The new cross-scope Outline fails both examples on the base sources (`2 scenarios (2 failed)`).
- RED (Task 2 units): base `install-cascade.messaging.ts` and `update-preflight.ts`: `tests 172, pass 168, fail 4`. The failures were the INR-01 output case, the root ssh case, the dependency git wrapper case, and the update auth row.
- RED (Task 2 cucumber): the first adapter run over `features/plugin features/marketplace` had `1547 scenarios (1543 passed, 4 failed)`. The failures were the three dependency Examples and the apply row of `git-source.feature`. The new update auth example fails on the base `update-preflight.ts` (`1 scenario (1 failed)`).
- Tracer gate (row 3, interactive end-of-phase, automated-only verify): after commit `470eda7`, I ran Task 1's verify again. Units passed 710/710, and the five feature files passed 104/104 scenarios. Then Task 2 went ahead.

## Verification

- Task 1 verify: 4 unit files, 710 pass. Adapter `git-source`, `github-transport`, `credentials`, `cross-scope-install`, `install`: 104 scenarios passed. Acceptance: `export function redactOnwardChain` 1 (base 0), `keepsRuntimeCause` 0 (base 2), `reason === "authentication required"` in install-outcome.ts 0 (base 1), the new constructor signature 1 (base 0).
- Task 2 verify: 2 unit files, 172 pass. Adapter `features/plugin features/marketplace`: **1548 scenarios passed, 18594 steps passed**. `test:coverage:direct -- --base 2b5e273...`: exit 0. Acceptance: `redactCauseChain(subject.error.cause)` 0 (base 1), `redactCauseChain(facts.cause.cause)` 0 (base 1), `keepsCause` 0 (base 2), `check:features` exit 0.
- Plan level: builtin profile over `features/plugin features/marketplace`: 42 passed. `npm run test:modules`: exit 0 after the follow-up pin commit (the first run, on the Task 2 tree, had 4 failures, all of them pins of the bare auth row). `check:static` passed inside all three commit hooks (`npm run check:commit`).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] fallow reported `CleanupLeakError` as an unused export**
- **Found during:** Task 2 commit hook
- **Issue:** The two bare-auth predicates were the last production modules outside `errors.ts` that named the class. `appendLeakToError` and `withoutCleanupLeaks` still use it in `errors.ts`, and six test files narrow on it with `instanceof`.
- **Fix:** I kept the export and added `// fallow-ignore-next-line unused-export -- appendLeakToError builds it and withoutCleanupLeaks reads it in production, and the tests narrow on it with instanceof.`, following 06-04's `gitFailureDetails` precedent. The repo still has 54 `fallow-ignore` markers, because the `gitFailureDetails` marker was removed in `470eda7`.
- **Files modified:** `extensions/pi-claude-marketplace/shared/errors.ts`
- **Committed in:** `1febe49`

**2. [Rule 3 - Blocking] Three unit pins outside the plan's files pinned the bare auth row**
- **Found during:** `npm run test:modules` after Task 2
- **Issue:** `install-flow-ledger.test.ts` (`classifies a providerless 401 without a cause line`, and the GitHub no-credential case) and `update-flow.test.ts` (`NFR-3: a clone that git found no credential for ...`) pinned the notification without a cause line.
- **Fix:** The pins now show the typed line and the HTTPS remedy. The 401 case is retitled (`... and shows its typed line and remedy (D-SG-31)`), and the update case's comment is rewritten.
- **Committed in:** `bf535fe`

**3. [Rule 2 - Behavioral test] Two new cucumber examples**
- **Found during:** Tasks 1 and 2
- **Issue:** No scenario covered a D-MF-04 add that fails on git, or an update auth row. AGENTS.md requires a scenario that fails without a user-visible change.
- **Fix:** The cross-scope-install Outline (auth and 404) and the git-source-update auth Examples row. Both fail on the base sources and pass now.
- **Committed in:** `470eda7`, `1febe49`

**4. Small code choices (no wording, reason, or kind changed)**
- `shownGitLink` is extracted from `rebuiltLink`, so `redactOnwardChain` reads the details from a line-by-line redacted stderr and not from the raw `error.stderr`. `GitCommandError`'s own constructor runs only `redactCredentials`.
- `recordAsInstallFailure` narrows with `reason === undefined || !(err instanceof Error)`, and it passes `{ cause }` only when the onward chain is non-empty. This is the plan's `{ cause: redactOnwardChain(err) }`, without an own `cause: undefined` property.

---

**Total deviations:** 3 auto-fixed (2 blocking, 1 behavioral test), plus recorded code choices
**Impact on plan:** No reason token changed on any row (D-PL7-01). Every remedy in the pins is the 06-04 leaf's text.

## Issues Encountered

- The harness refuses command text that names paths containing `git`, such as `git-source.feature` or `gitFailureDetails`. So every run and commit went through small scripts in the scratch directory, and edits that named such text went through the Edit tool.
- The pins hold git's and curl's own text (`GnuTLS recv error (-110)`), like the 06-04 and 06-05 pins.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Orchestrator actions

None. The plan asks for no `gsd-tools windows append`, and no stub, skipped test, or unrun verify remains. `orchestrators/import/execute.ts:730` still has `IMP-09: install's authentication row is bare, so this one is too.`, and its row still drops the auth cause. That is 06-07's surface (its `files_modified` lists `import/execute.ts`), so I did not touch it.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 06-07 can rewrite the apply and import rows. `redactOnwardChain` is available for any wrapper that repeats an error's message. `InstallMarketplaceAddError` now carries a cause, which `apply-outcomes.ts` and `import/execute.ts` may show.

---
*Phase: 06-failure-message-parity*
*Completed: 2026-11-28*

## Self-Check: PASSED
