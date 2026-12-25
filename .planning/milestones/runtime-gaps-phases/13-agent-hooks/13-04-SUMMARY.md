---
phase: 13-agent-hooks
plan: "04"
subsystem: hooks
tags: [agent, notices, timeout, model, subagents]
requires:
  - phase: 13-01
    provides: Agent permission policy and companion limits
provides:
  - Fixed failure messages and a safe agent label
  - Agent deadlines and local selection through the prompt model resolver
  - Exclusion of agent checks from observed child stops
affects: [13-07, 13-09, 13-12, HTYP-06]
tech-stack:
  added: []
  patterns: [Typed failure causes, shared model resolution]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts
    - test/bridges/hooks/exec-result.test.ts
    - extensions/pi-claude-marketplace/bridges/hooks/hook-labels.ts
    - test/bridges/hooks/hook-labels.test.ts
    - extensions/pi-claude-marketplace/bridges/hooks/timeout.ts
    - test/bridges/hooks/timeout.test.ts
    - extensions/pi-claude-marketplace/bridges/hooks/hook-model.ts
    - test/bridges/hooks/hook-model.test.ts
    - extensions/pi-claude-marketplace/bridges/hooks/observed-subagent.ts
    - test/bridges/hooks/observed-subagent.test.ts
key-decisions:
  - "The label agent hook keeps the declaration and child input out of denial feedback."
  - "UserPromptSubmit keeps the 60-second agent default. Other handlers retain their event defaults."
  - "A completed child cannot use a verdict. Exclude prompt and agent checks before dispatch."
requirements-completed: [HTYP-06]
coverage:
  - id: D1
    description: Keep agent warnings bounded and denial reasons separate.
    requirement: HTYP-06
    verification:
      - kind: unit
        ref: test/bridges/hooks/hook-labels.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: Resolve local models and safe agent timeouts.
    requirement: HTYP-06
    verification:
      - kind: unit
        ref: test/bridges/hooks/timeout.test.ts
        status: pass
      - kind: unit
        ref: test/bridges/hooks/hook-model.test.ts
        status: pass
    human_judgment: false
  - id: D3
    description: Preserve sibling calls and notices without observer model work.
    requirement: HTYP-06
    verification:
      - kind: unit
        ref: test/bridges/hooks/observed-subagent.test.ts
        status: pass
    human_judgment: false
actuals:
  tokens: 5659
  tasks: 3
  commits: 3
plan_head_before: 5d978462dcd276bca3242540de0d29292f637fe0
plan_head_after: 3bbe21a910d33ee1571f446cb40d95c74284531d
duration: 25min
completed: 2026-12-22
status: complete
---

# Phase 13 Plan 04: Agent notices, deadlines and observer behavior Summary

A failed check names the plugin and a fixed cause. The action remains unchecked. Agent checks default to 60 seconds and use the existing model resolver. A parent skips both model types when a child has ended. Installed agent admission stays closed. HTYP-06 still needs delegation and public tests.

## Task commits and evidence

1. `4415739b` added the closed `AgentFailureCause` union and fixed notices. The failing test showed a private command in the display name. Agent denials now use `agent hook` and retain the intended reason. Tests cover all eleven messages, the 200-character failure limit, credential redaction and long private fields.
2. `cded1483` corrected the blocking UserPromptSubmit default from 30 to 60 seconds. The model fallback test initially reported a prompt failure. Calling `selectPromptModel(raw, ctx, "agent")` now identifies the agent without echoing the selection. Tests cover explicit and mapped models, same-provider fallback, unavailable keys, invalid budgets, the one-second floor, large durations and SessionEnd limits.
3. `3bbe21a9` filtered agent hooks before scheduling a completed child's SubagentStop. The failing tests recorded an extra agent execution for a waiting fork, workflow callback and stale observer. The passing tests check the full command and HTTP history and the resulting notices.

## Verification

Node v26.15.1 ran offline with isolated homes, injected executors and scripted model registries. No paid request or live delegation ran. GSD accepted four failing TAP reports with `check tdd-red-evidence`.

- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/{exec-result,hook-labels,dispatch}.test.ts` passed 478 cases. The tracer passed again after the first commit, including coverage and typecheck.
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/{timeout,hook-model,dispatch-prompt}.test.ts` passed 161 cases.
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/observed-subagent.test.ts` passed 22 cases. Running `subagent-lifecycle.test.ts` with `--test-isolation=none` passed 142 more. A separate in-memory workflow update and tool result through `createSubagentLifecycle` delivered the complete stop event only to command and HTTP executors.
- `npm run test:coverage:direct -- test/bridges/hooks/<name>.test.ts` passed for all five pairs. The four runtime modules reached 100% line, branch and function coverage. TypeScript checked the type-only exec-result module.
- `npm run typecheck`, `npm run fallow`, scoped `fallow audit --base HEAD`, pre-commit checks and all three `npm run check:commit` hooks passed. The coordinator runs `npm run check` on the combined tree.

## Deviations from Plan

The mandatory commit hook requires passing tests. Each task kept the failing evidence locally and committed its tests with the implementation.

## Pending review

D-RG13-01 through D-RG13-04 and R1 through R5 await maintainer review. This work resolves the budget in seconds. The delegation caller must enforce the deadline. Cancellation cannot guarantee immediate child termination.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All ten source and test files and this summary exist. Git confirmed all three task commits in the branch history. The diff passed `git diff --check`.
