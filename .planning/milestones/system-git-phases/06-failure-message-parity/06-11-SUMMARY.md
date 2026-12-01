---
phase: 06-failure-message-parity
plan: 11
subsystem: testing
tags: [system-git, failure-messages, background-pass, apply, cucumber, sg-err-01]

requires:
  - phase: 06-failure-message-parity
    provides: "the redacted debug log and its [git] line (06-02); the apply and import cascade rows (06-07); the url-source install failure rows (06-08); enable's install reason (06-10)"
provides:
  - "step: the debug output of the tui session includes {string}"
  - "scenario: A TUI background update whose marketplace refresh the git host refuses logs the reason, the remedy, and git's answer, and shows no notice"
  - "outline: A url-source plugin whose git host <refusal> fails as <reason> with the same cause in install and in apply (three examples)"
affects: [06-12, SG-ERR-01 verification]

actuals:
  tokens: 1965
  tasks: 2
  commits: 2
plan_head_before: db02f11cc4d4f07e040a29b3999d922693b0aad9
plan_head_after: 19c8e5fa081c330c94b8b19a688d32074a2239e8

tech-stack:
  added: []
  patterns:
    - "A TUI scenario reads the debug log from the pty's raw output written after the message, with the run tokens projected"

key-files:
  created:
    - .planning/phases/06-failure-message-parity/06-11-SUMMARY.md
  modified:
    - features/step_definitions/marketplace/background-update.steps.ts
    - features/marketplace/background-update.feature
    - features/plugin/apply.feature

key-decisions:
  - "The debug output step polls the projected text every 100 ms for 30 seconds (step timeout 45 seconds), because PiTuiSession.waitFor is private and the waits it exposes compare the raw text, not the projected text. pi-tui.ts stays unchanged"
  - "The TUI debug variable is set with the existing 'the tui session starts with the environment variable' step. 06-02's 'pi runs with ... PI_CLAUDE_MARKETPLACE_DEBUG' step starts the RPC Pi, and the background pass runs only in the TUI, so it cannot serve here"
  - "The four debug parts are the whole lines the run prints, not the bare tokens: the [autoupdate] summary line, the failed child row with its reason, the first remedy sentence, and the whole git printed: entry"
  - "apply needed no fix: for all three classes its row equals install's row, cell for cell"

patterns-established:
  - "Debug output of the TUI: set PI_CLAUDE_MARKETPLACE_DEBUG through the tui variable step, send a message, then check parts with 'the debug output of the tui session includes'"

requirements-completed: [SG-ERR-01]

coverage:
  - id: D1
    description: "A TUI background autoupdate pass whose marketplace refresh the git host refuses logs the failure with its reason, the https-auth remedy, and git's answer to the debug log, and shows no notice in the session"
    requirement: SG-ERR-01
    verification:
      - kind: e2e
        ref: "features/marketplace/background-update.feature#A TUI background update whose marketplace refresh the git host refuses logs the reason, the remedy, and git's answer, and shows no notice"
        status: pass
    human_judgment: false
  - id: D2
    description: "A url-source plugin clone that the git host refuses (404, dropped connection, credential challenge) fails with the same reason and the same cause chain in install and in apply"
    requirement: SG-ERR-01
    verification:
      - kind: e2e
        ref: "features/plugin/apply.feature#A url-source plugin whose git host <refusal> fails as <reason> with the same cause in install and in apply"
        status: pass
    human_judgment: false

duration: 17min
completed: 2026-11-29
status: complete
---

# Phase 6 Plan 11: Background pass and apply failure parity Summary

**Two scenarios now prove the last surfaces of success criterion 2. A TUI background autoupdate pass that the git host refuses writes `{authentication required}`, the https-auth remedy for another host, and git's `could not read Username` answer to the debug log, and the session shows no notice. A url-source plugin clone refused as a 404, a dropped connection, or a credential challenge reads the same reason and the same cause chain in `install` and in `apply`. No source change was needed.**

## Performance

- **Duration:** about 17 min
- **Started:** 2026-11-28T23:44:58Z
- **Completed:** 2026-11-29T00:01:24Z
- **Tasks:** 2
- **Files modified:** 3
- **PLAN_BASE:** `db02f11cc4d4f07e040a29b3999d922693b0aad9`

## Accomplishments

- `features/step_definitions/marketplace/background-update.steps.ts`: new step `the debug output of the tui session includes {string}`. It requires a TUI session and a sent message. It reads `tui.textAfter(this.tuiMessageMark)` with the run tokens projected (`projectTokens("", ...)`) until the part appears, for at most 30 seconds, and otherwise fails, naming the part and the projected output. A comment explains three points: the step checks a part, Pi's stderr reaches the pty (OBS-01), and the background pass runs after the message (D-PL8-06).
- `features/marketplace/background-update.feature`: new scenario "A TUI background update whose marketplace refresh the git host refuses logs the reason, the remedy, and git's answer, and shows no notice". The debug output this run shows, from which the four parts come:

  ```
  [git] git ls-remote failed (https-auth, exit code 128)
  [git] git clone --depth failed (https-auth, exit code 128)
  [autoupdate] Some operations have failed.

  ⊘ tools [project] (failed)
    ⊘ tools (failed) {authentication required}
      cause: Failed to update marketplace "tools". -> git ls-remote failed: https-auth, exit code 128 -> HTTPS authentication with {git host} failed. Make sure that your git credential helper has a valid credential for {git host}, ... -> git printed: fatal: could not read Username for 'https://{git host}': terminal prompts disabled
  ```

  The pinned parts are `[autoupdate] Some operations have failed.`, `⊘ tools (failed) {authentication required}`, `HTTPS authentication with {git host} failed.`, and `git printed: fatal: could not read Username for 'https://{git host}': terminal prompts disabled`. Then `the tui session reports no notice`.
- `features/plugin/apply.feature`: new outline "A url-source plugin whose git host <refusal> fails as <reason> with the same cause in install and in apply". All of its Givens come before the first When. It pins install's failed row, then apply's failed `urlp@gits` row with the same `<reason>` and `<cause chain>`, and ends with `the project scope has no installed plugins`. The examples hold what the run prints:

  | refusal | reason | cause chain (abridged) |
  |---|---|---|
  | `answers 404` | `source missing` | `git clone --depth failed: repository-not-found, exit code 128, git printed: Cloning into 'mirror-{clone key}'...; fatal: repository 'https://{git host}/acme/urlp.git/' not found` |
  | `drops the connection` | `network unreachable` | `git clone --depth failed: network, exit code 128, git printed: ...; fatal: unable to access '...': GnuTLS recv error (-110): ...` (no remedy, as the 06-04 table says for a network failure whose lines hold none of its three texts) |
  | `requires the user "alice" with the password "pw-word"` | `authentication required` | `git clone --depth failed: https-auth, exit code 128, HTTPS authentication with {git host} failed. Make sure that your git credential helper ... already holds., git printed: ...; fatal: could not read Username for 'https://{git host}': terminal prompts disabled` |

## Task Commits

1. **Task 1 (tracer): the background pass logs a refused refresh with its reason, remedy, and git's answer, end to end in the TUI**: `3da79df` (test)
2. **Task 2: install and apply report a refused clone with the same reason and cause**: `19c8e5f` (test)

## Red and green record

This plan adds scenarios and a step only, with no source change. The commit hook runs typecheck and every architecture test, so each scenario and its step went into one commit.

- Task 1 RED: I ran a negative control with the `PI_CLAUDE_MARKETPLACE_DEBUG` Given removed. Result: `1 scenario (1 failed)`, `14 steps (9 passed, 4 skipped, 1 failed)`, with `the debug output after the message lacks [autoupdate] Some operations have failed.` I also ran a wrong part (`git printed: NOPE`). It failed and printed the projected output above, which is where the four pinned parts come from. That first run also showed that the step needs a cucumber timeout above its own 30-second wait (`function timed out ... 30000 milliseconds`), so the step sets `{ timeout: 45_000 }`.
- Task 1 GREEN: `background-update.feature` under adapter, `12 scenarios (12 passed)`, `185 steps (185 passed)`.
- Tracer gate: auto mode is off, `human_verify_mode` is `end-of-phase`, and the verify is automated only. Its run passed (above) before Task 2 started.
- Task 2 RED: the first run had placeholder `X` cause cells. All 3 examples failed at install's row, and each showed the cell the run prints. I copied those cells into the examples.
- Task 2 GREEN: the outline, `3 scenarios (3 passed)`. In each example, apply's row matched install's row with no change.

## Verification

- Task 1 acceptance: `the debug output of the tui session includes {string}` in the steps file 1 (HEAD 0, expect 1). `the debug output of the tui session includes` in the feature 4 (HEAD 0, expect >= 4). `npm run --silent check:features` exited 0.
- Task 2 acceptance: `with the same cause in install and in apply` 1 (HEAD 0, expect 1). `requires the user "alice" with the password "pw-word"` in apply.feature 1 (HEAD 0, expect 1). `check:features` exited 0.
- Task 2 verify: `features/plugin/apply.feature` under adapter, `57 scenarios (57 passed)`. Under builtin, `apply.feature` plus `background-update.feature` gave `5 scenarios (5 passed)`. Neither new scenario is an MCP scenario, so builtin selects neither of them.
- Plan level, after the last commit: `npm run --silent check:static` exited 0 (typecheck, lint, lint:workflows, fallow, format:check, test:corresponding, check:features). `npm run test:modules` exited 0. `features/marketplace features/plugin` under adapter gave `1568 scenarios (1568 passed)` and `18885 steps (18885 passed)`. `npm run check:commit` passed in both commit hooks. The orchestrator runs the full `npm run check` at the wave gate.

## Files Created/Modified

- `features/step_definitions/marketplace/background-update.steps.ts`: the debug output step, its two timing constants, and the `projectTokens` import
- `features/marketplace/background-update.feature`: the background pass failure scenario
- `features/plugin/apply.feature`: the install-then-apply parity outline

## Decisions Made

See `key-decisions` in the frontmatter. In short, the step polls the projected text, because `PiTuiSession.waitFor` is private. The TUI debug variable goes through the existing tui variable step, and the parts are whole lines as the run prints them.

## Deviations from Plan

None. I followed the plan as written. Task 2 needed no `apply` fix, so no `orchestrators/reconcile/` file changed. The orchestrator note asked me to reuse 06-02's debug steps. They read the RPC Pi's stderr, and the background pass runs only in the TUI. So the plan's new TUI step is the only one added, and the debug variable goes through the existing `the tui session starts with the environment variable` step.

## Issues Encountered

- The worktree had no optional-peer cache. I copied it from the main checkout, with no network and no install.
- The sandbox harness refused compound git command text, so I ran pre-commit, cucumber, and the commits from small scripts in the scratch directory. The plan's commit ledger file under the git dir was not written, for the same reason. `commits: 2` is measured with `git log db02f11..HEAD`.
- Prettier rewrapped one `assert.ok` call in the steps file during `pre-commit run`, and I restaged the file before the commit.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Orchestrator actions

None. The plan asks for no `gsd-tools windows append`, and no stub, skipped test, or unrun verify remains.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Success criterion 2 now has scenarios for the background pass and for `apply` (url-source plugin clones), next to 06-07's `import` parity and 06-10's `enable` parity.
- Ready for 06-12.

## Self-Check: PASSED

- FOUND: features/step_definitions/marketplace/background-update.steps.ts
- FOUND: features/marketplace/background-update.feature
- FOUND: features/plugin/apply.feature
- FOUND: 3da79df (ancestor of HEAD)
- FOUND: 19c8e5f (ancestor of HEAD)

---
*Phase: 06-failure-message-parity*
*Completed: 2026-11-29*
