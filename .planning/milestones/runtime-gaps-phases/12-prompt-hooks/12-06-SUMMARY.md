---
phase: 12-prompt-hooks
plan: "06"
subsystem: hooks
tags: [typescript, model-registry, prompt-hooks, usage]
requires:
  - phase: 12-02
    provides: Model import checks
  - phase: 12-03
    provides: Typed prompt failures and PreToolUse termination
provides:
  - A PreToolUse evaluator behind the closed handler gate
  - Session-local model selection and usage recording
  - Typed JSON parsing and verdict validation
affects: [12-07, 12-08, HTYP-05]
tech-stack:
  added: []
  patterns: [Pi registry snapshots, shared hook deadline, session generation checks]
key-files:
  created:
    - extensions/pi-claude-marketplace/bridges/hooks/dispatch-prompt.ts
    - extensions/pi-claude-marketplace/bridges/hooks/hook-model.ts
    - extensions/pi-claude-marketplace/domain/components/hooks/hook-verdict.ts
    - test/bridges/hooks/dispatch-prompt.test.ts
    - test/bridges/hooks/hook-model.test.ts
    - test/bridges/hooks/prompt-registry.ts
    - test/domain/components/hooks/hook-verdict.test.ts
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts
    - extensions/pi-claude-marketplace/platform/pi-api.ts
    - test/platform/pi-api.test.ts
key-decisions:
  - "The evaluator uses Pi's available model objects for both explicit choices and defaults."
  - "An expired call can contribute reported usage only while its originating session, generation and trust remain current."
requirements-completed: []
actuals:
  tokens: 10900
  tasks: 3
  commits: 3
plan_head_before: f225d0c7b8fe654c6ead703a2fd7b8f90899f250
plan_head_after: 2aa94195a6ff529766dc986bec61b5bdaf23e4a0
duration: 35min
completed: 2026-12-22
status: complete
---

# Phase 12 Plan 06: Prompt evaluator Summary

A matched PreToolUse prompt can obtain one verdict through the session's Pi registry. The executor rejects incomplete answers, bounds the call and accounts for the usage Pi reports. Installed prompt hooks remain disabled until plan 12-08.

## Task Commits

1. `492849a9` added the guarded request, reader, validator and handler reference. The executor substitutes unescaped `$ARGUMENTS` using the command hook's bounded JSON. An escaped token becomes literal text. With no substitution it appends the JSON after a blank line and `ARGUMENTS: `.
2. `67560db8` added model selection using D-RG7-02 and a shared scripted registry. Explicit names use the full catalog. Defaults use keyed Haiku on the active provider, then the configured session model.
3. `2aa94195` added Pi-derived request and result types and one `claude_hook` usage record per returned report. Accounting failures preserve the verdict. Cancellation and timeout end the wait independently of the provider.

## TDD evidence

Each named test failed its assertion before the corresponding change. GSD returned `RED_EVIDENCE_OK` for all three isolated TAP reports. The reports and assessments are in the ignored `.gsd/tdd-evidence/12-06/` directory.

| Test | Expected | Observed before implementation |
| --- | --- | --- |
| denies a tool call from a fenced verdict | `{kind:"block",reason:"denied",fromStderr:true,endsTurn:true}` | `{kind:"noop"}` |
| chooses a local Haiku for the child session | `[["child","claude-haiku-5-5"]]` | `[["child","faux-1"]]` |
| records the routed model and original billed error exactly once | One `claude_hook` report from `routed/provider-model` with 10 total tokens, 3 cache reads, 4 cache writes and total cost 10 | `[]` |

The tracer used `faux/faux-1`, a single user message, one abort signal and the options `{timeoutMs:30000,maxRetries:10,maxTokens:4096,toolChoice:"none"}`. The child request used its model limit of 512 tokens. No request included a tool list, reasoning option or session override. These checks cover request construction only. They cannot verify a provider's internal reasoning or retry behavior.

## Verification

Node v26.15.1 ran the isolated suites against Pi 1.9.1. The model tests used in-memory sessions and scripted streams. The existing router test used its local HTTP fixture. No call reached an external service or paid model.

The tracer passed 60 cases before and after its commit. The model tests passed 91 cases before accounting. The final tree passed each command below. The groups share the dispatch tests.

- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/components/hooks/hook-verdict.test.ts test/bridges/hooks/dispatch-prompt.test.ts test/bridges/hooks/handler-router.test.ts` passed 76 cases.
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/hook-model.test.ts test/bridges/hooks/dispatch-prompt.test.ts test/domain/claude-model.test.ts` passed 104 cases.
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/platform/pi-api.test.ts test/bridges/hooks/dispatch-prompt.test.ts test/bridges/hooks/abort.test.ts` passed 133 cases.
- `npm run test:coverage:direct -- <test-file>` passed for each of the verdict, dispatch, router, model and Pi API pairs with 100% lines, branches and functions.
- `npm run typecheck`, `npm run fallow`, the scoped pre-commit checks, all three `npm run check:commit` hooks and `git diff --check f225d0c7..2aa94195` passed. The coordinator owns the combined-tree gate.

## Deviations from Plan

The repository requires green commits, so each task kept the failing assertion in local evidence and committed its tests with the implementation. Fallow flagged a validator exported only for tests. The executor now passes the reader's parsed value to the exported validator directly. Handler calls still take five arguments. Tests can supply an optional clock in the same way as the existing tool handlers.

An initial serialization test used a Bash input field that the translator discards. The corrected fixture uses a custom tool that passes the value through. It now checks for an unavailable input without any model request.

## Pending maintainer review

D-RG12-01 through D-RG12-05 and rulings R1 through R9 remain pending. HTYP-05 stays open for the other event paths, admission and combined verification.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All ten implementation and test files and this summary exist. All three task commits are ancestors of HEAD. The diff has no skipped tests or unfinished stubs.
