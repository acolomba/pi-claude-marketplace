---
phase: 12-prompt-hooks
plan: "12"
subsystem: hooks
tags: [prompt, privacy, trust, offline, cucumber]
requires:
  - phase: 12-08
    provides: Installed prompt hooks and scripted local request assertions
provides:
  - Exact failure notices, debug categories and continued Bash and Stop behavior
  - Whole-process checks for protected commands, session loads and model restoration
  - Registered lifecycle guards against model access and usage reporting
affects: [HTYP-05, NFR-5]
tech-stack:
  added: []
  patterns: [Scripted Pi models, RPC usage records, terminal notices, guarded session callbacks]
key-files:
  created:
    - features/hook/prompt-failures.feature
    - features/step_definitions/hook/prompt-failures.steps.ts
    - features/hook/prompt-offline.feature
    - features/step_definitions/hook/prompt-offline.steps.ts
  modified:
    - test/bridges/hooks/event-router.test.ts
key-decisions:
  - "Failure reports use the existing command hook notice severity of info, including the fixed cause text."
  - "Each command uses a new profile process with a separate installed user sentinel and a real exit witness."
requirements-completed: [HTYP-05]
coverage:
  - id: D1
    description: Missing verdicts leave real actions enabled and keep response and provider data private.
    requirement: HTYP-05
    verification:
      - kind: e2e
        ref: features/hook/prompt-failures.feature
        status: pass
      - kind: unit
        ref: test/bridges/hooks/dispatch-prompt.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: Protected commands and restoration stay offline. Only trusted declarations receive events.
    requirement: HTYP-05
    verification:
      - kind: e2e
        ref: features/hook/prompt-offline.feature
        status: pass
      - kind: unit
        ref: test/bridges/hooks/event-router.test.ts
        status: pass
    human_judgment: false
actuals:
  tokens: 10094
  tasks: 2
  commits: 2
plan_head_before: b8b68758217cc7838daade930e765d40c30780ca
plan_head_after: b1f2d4053e16135854a2da8cebabb72d39a39e43
duration: 33min
completed: 2026-12-22
status: complete
---

# Phase 12 Plan 12: Prompt failure and offline checks Summary

A failed prompt check leaves Bash and the main conversation free to continue. Four protected commands, an untouched load, and restoration followed by reload made zero model requests in their observed processes.

## Task commits

1. `d08258f6` checks six unusable responses, a delayed denial, a missed Stop verdict, repeated failures and a terminal provider error. RPC reports use the existing `info` severity. The terminal renders the same warning text. Both transports exclude private answer and provider markers. The enabled debug log identifies the plugin, event and cause.
2. `b1f2d405` checks the complete command results, plugin records after removal, and both model logs after Pi exits. A saved Opus turn made one main request and two checks. After restoring Opus, reloading and quitting, those counts were unchanged. A trusted project sent one submission. Refusing that project left only the user Stop check. Registered callbacks refuse all model registry access and usage reports during startup, reload, resume, commands and shutdown.

## Verification

Node v26.15.1 ran with isolated Pi and Claude homes, local marketplaces and scripted models. No external service, real provider or paid model was used. All commands below exited zero.

- `npm run typecheck` and `npm run check:features` passed for both tasks.
- `npm run test:cucumber:profile -- --profile adapter features/hook/prompt-failures.feature` passed 10 scenarios and 188 steps before and after the tracer commit.
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/event-router.test.ts test/bridges/hooks/dispatch-prompt.test.ts test/bridges/hooks/model-switch.test.ts` passed 512 named cases with zero skips. These include late charges, a session provider without configured models, retry options, revoked trust, stale generations and child routing.
- `npm run test:coverage:direct -- test/bridges/hooks/event-router.test.ts` passed the 100% line, branch and function thresholds.
- `npm run test:cucumber:profile -- --profile adapter features/hook/prompt-offline.feature` passed 8 scenarios and 166 steps. The builtin profile excludes these features by tag.
- Scoped pre-commit checks and both `npm run check:commit` hooks passed. The coordinator owns the combined-tree gate.

## TDD evidence

All controls were removed before verification. GSD accepted 18 Cucumber JUnit records and three Node TAP records with `RED_EVIDENCE_OK`. The Node JUnit reporter placed cases directly under the suite collection, so the unit control was rerun with TAP.

- **A model without a usable verdict leaves Bash alone** failed the file-content check in all six rows when a valid denial replaced the failure outcome. The marker was absent for prose, missing ok, invalid types, blank text, a truncated denial and a provider error.
- **A timed-out evaluator cannot deny the next turn** lost the expected main call when a longer deadline let a delayed denial win. With the real deadline, the second scripted reply completes after the original response window. Exactly two usage entries cover the two checks.
- **A missed Stop verdict lets the session settle** and **Repeated missing verdicts warn once each** rejected an unsafe suffix on the exact RPC notice. **A failed check keeps provider details out of the terminal** caught the private marker in terminal output.
- **Plugin commands stay offline through shutdown**, **Local plugin info stays offline through shutdown**, **Uninstall leaves the user prompt hook offline**, **Removing a marketplace leaves the user prompt hook offline** and **A non-autoapply load stays offline until exit** rejected an extra hook record at index 42 after process exit.
- **A restored model and reload make no evaluator request** rejected the extra record after the original baseline passed. **A trusted session turn calls the evaluator** and **An untrusted project cannot supply a prompt evaluation** both rejected the resulting second call.
- **keeps prompt hooks offline through commands and shutdown after** startup, reload and resume failed immediately on forced registry access.

## Decisions and limitations

D-RG12-01 through D-RG12-05 remain pending maintainer review. The prompt fixture supports `on failure` only for other handler types. The executor tests cover `onFailure: "block"` and a provider that answers after cancellation. The scripted provider honors abort, so these scenarios establish no real provider latency or retry guarantees.

## Deviations from Plan

The four commands have separate cases so each compares the full output shape, including list totals and the distinct info fields. No runtime or dependency changes were needed.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The five test files exist. Both task commits are ancestors of the verified head. The diff from the assigned base contains only those files and passes `git diff --check`.
