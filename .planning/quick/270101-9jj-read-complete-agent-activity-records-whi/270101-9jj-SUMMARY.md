---
phase: quick-270101-9jj
plan: "01"
subsystem: testing
tags: [cucumber, hooks, jsonl]
key-files:
  modified:
    - features/lib/scripted-model/script.ts
    - features/step_definitions/hook/agent-limits.steps.ts
    - test/architecture/agent-hook-script.test.ts
completed: 2027-01-01
---

# Poll complete agent activity records

Commit `4f5a731ee` makes the agent-limit observer wait for a newline before parsing each activity record. Pi can open the bus or child-call log before writing its first byte. Reading at that point reproduced the failure in [the original job](https://github.com/acolomba/pi-claude-marketplace/actions/runs/53128436063/job/164519241067). A split write can also leave a partial row after complete rows. The original log does not establish which timing occurred on CI.

Only the polling step opts into this behavior. Final reads still parse the entire log. Invalid complete rows still fail immediately. The feature assertions, timeouts and production code are unchanged.

## Verification

Ran on macOS with Node 26.15.1 against base `d427f4d25`.

- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/agent-hook-script.test.ts` reproduced `Unexpected end of JSON input` at `script.ts:447` before the fix. All 12 tests passed after it, including checks for split writes, invalid records and strict final reads.
- `npm run test:cucumber:profile -- --profile adapter --parallel 1 --order random:264956 features/hook/agent-limits.feature:248` passed all 18 steps through Pi.
- `npm run test:cucumber:profile -- --profile adapter --parallel 2 --order random:264956 features/hook/agent-limits.feature` passed all 7 scenarios and 124 steps.
- `git diff --cached --check` and the commit hooks passed. The first attempt exposed a private type in the helper signature and exhausted the ESLint worker heap. The final signature uses a literal union. The successful commit used `NODE_OPTIONS=--max-old-space-size=8192 TEST_CONCURRENCY=2`.

The original timing was reproduced in the architecture test. Local Pi did not fail spontaneously. This task did not rerun a hosted job or the full adapter shard.

## Plan deviations

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The commit contains the three planned test files. The working tree retains the plan and summary for the GSD orchestrator.
