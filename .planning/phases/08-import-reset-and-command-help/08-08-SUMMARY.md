---
phase: 08-import-reset-and-command-help
plan: "08"
subsystem: browser
tags: [reset, recovery, retry, cucumber]
requires:
  - phase: 08-05
    provides: Guarded Reset review and observed outcomes
  - phase: 08-07
    provides: Settings Reset and retained history
provides:
  - Scope and file diagnostics for excluded recovery targets
  - New confirmation for unfinished sweeps and Apply guidance after rebuild failures
  - Close, history and reload checks with real skill and server activation
affects: [08-09, 08-12, 08-13, 08-14]
actuals:
  tokens: 571441
  basis: touched
  tasks: 3
  commits: 1
  plan_head_before: b468271cbf587fc77f3871074bda28eeb4dd27bd
  plan_head_after: 3259821a6cecf8cc8627056bcc74b1de219445b2
tech-stack:
  added: []
  patterns: [guarded Reset review, observed scope effects, retained messages]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/retry.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts
    - features/plugin/tui/reset.feature
    - features/step_definitions/plugin/operations.steps.ts
    - features/step_definitions/plugin/reset.steps.ts
    - scripts/tui-scenarios.mjs
    - test/edge/browser/browser-session.test.ts
    - test/edge/browser/operation.test.ts
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/browser/retry.test.ts
    - test/edge/handlers/plugin/browse.test.ts
    - test/orchestrators/reset/reset.test.ts
    - test/orchestrators/reset/sweep.test.ts
key-decisions:
  - Offer Retry for eligible unswept scopes and require new confirmation every time.
  - Give a scoped Apply command when the sweep succeeded but rebuilding failed.
requirements-completed: [PBS-06]
coverage:
  - id: D1
    description: Live generation changes and unreadable files select safe targets and identify exclusions.
    requirement: PBS-06
    verification:
      - kind: integration
        ref: features/plugin/tui/reset.feature generation and unsafe recovery scenarios
        status: pass
      - kind: unit
        ref: test/orchestrators/reset/sweep.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: Retry preserves the data policy, excludes completed sweeps and requires fresh consent.
    requirement: PBS-06
    verification:
      - kind: integration
        ref: features/plugin/tui/reset.feature retry and failed rebuild scenarios
        status: pass
      - kind: unit
        ref: test/edge/browser/plugin-browser.test.ts
        status: pass
    human_judgment: false
  - id: D3
    description: Results survive closure and rebuilt skills and servers activate after reload.
    requirement: PBS-06
    verification:
      - kind: integration
        ref: features/plugin/tui/reset.feature close and activation scenarios
        status: pass
      - kind: unit
        ref: test/edge/handlers/plugin/browse.test.ts
        status: pass
    human_judgment: false
duration: 26min
completed: 2026-12-30
status: complete
---

# Phase 8 Plan 08 Reset recovery summary

Reset now asks for fresh consent before retrying an unfinished sweep and directs rebuild failures to Apply.

## Accomplishments

- D1. Settings reviews the actual scopes after generation changes. An excluded target names its unreadable file without exposing paths or file contents.
- D2. Messages preserves completed work and Keep data. Retry checks the remaining targets on opening the message and again on selection. The new review starts on Cancel. A failed rebuild after a successful sweep shows the scoped Apply command.
- D3. A held rebuild can finish after closing the browser. Tests verify the retained message, a late error after partial success, registered skills and a real MCP call after reload.

## Task commits

Tasks 1 to 3 share `3259821a6cecf8cc8627056bcc74b1de219445b2` because review, message and retry types cross task boundaries. The three groups passed together before commit.

## Verification

Used Node v26.15.1 with disposable homes under `/var/tmp/pbt`, local services and spike 029 at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. Retained logs are in `/var/tmp/pbt/agent-p8-08/`.

| Command or selection | Result | Log |
| --- | --- | --- |
| `node scripts/tui-scenarios.mjs '^Reset '` | 37 passed | pin-final |
| `npm run test:coverage:direct --` with all seven listed test files | 100% lines, functions and branches for each pair | pairs-final |
| `npm run test:cucumber:profile -- --profile adapter` with the generation, scope choice and unsafe recovery names | 12 passed twice, including the tracer gate | green1, gate1 |
| Same profile for preview drift and retries | 10 passed | green2 |
| Same profile for closing and activation, then builtin activation | 2 and 1 passed | pi3b, builtin |
| Same adapter command for TUI Reset, Browse and shared workflow Reset | 51 passed, 1231 steps | adapter-final |
| Builtin profile for TUI Reset | 4 passed, 86 steps | mcp |
| Adapter and builtin profiles for `features/plugin/reset*.feature` | 57 and 13 passed | typed-adapter, typed-builtin |
| `npm run check:features`, typecheck, Fallow audit against the base and commit hooks | Passed | features-final, type, audit3, commit |

The first Pi run showed generic diagnostics on four damaged files. Four partial failures then showed only Dismiss in Messages. The failing assertions are in `red1`, `redunit1`, `red2` and `redunit2`. A held key timing issue and missing server and data fixtures affected test setup. The corrected scenarios use a held read, a declared server and real saved data. All final selections passed without skips.

## Evidence handoff

The 14 new titles in `features/plugin/tui/reset.feature` follow RS4 in file order. Their 32 examples use the exact shared boundaries in `scripts/tui-scenarios.mjs` before Pi changes files, holds a lock or reads a live registry. The evidence owner assigns final IDs in 08-14. Existing RS1 through RS4 remain unchanged.

| New scenario after "Reset" | Outcome step | Fault caught |
| --- | --- | --- |
| reviews the incompatible scopes after Browse opens | 17 | Widened generation selection |
| honors a single choice during recovery | 16 | Sibling changed |
| refuses an unsafe recovery without losing the other result | 18 | Missing file or lost sibling result |
| refuses a changed preview | 19 | Stale consent |
| retries only the unfinished scope | 26 | Repeated sweep or changed data policy |
| retries only unresolved recovery work | 20 | Repaired scope still offered |
| keeps its result after closing during rebuild | 23 | Lost result |
| activates the rebuilt skill and server | 14, 18 | Missing registration or failed call |
| restores a missing base file after Autoapply refuses an old record | 20 | Missing projected declaration |
| leaves both scopes intact when an unreadable user record blocks Project | 14 | Unsafe dependent write |
| refuses aliased roots before showing a destructive action | 10 | Shared store offered |
| removes marked servers without a project installation folder | 10, 14 | Lost owner or stale registration |
| suggests Apply after a successful sweep and failed rebuild | 15 | Redundant Reset |
| rejects a changed target after opening a retry | 23 | Removal without current consent |

Both profiles cover the two unsafe MCP files, activation and marked server removal. The other new examples use the adapter profile.

## Decisions made

Keep retry eligibility in private message metadata. Restrict one unfinished scope explicitly and consult the current generation selection before offering recovery again. Keep completed effects visible even when a later scope fails.

## Deviations from Plan

**Rule 2.** The preview discarded the filename of invalid config and MCP documents. The Reset and sweep modules and their paired tests now carry a safe basename through the private review. The typed command retains its original behavior.

The parent owns the combined checks, evidence inventory and planning state updates. No new dependencies or configuration files were needed.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

Verified all 17 changed files and the implementation commit. The coverage classifier accepted all three deliverables without errors.
