---
phase: 13-agent-hooks
plan: "15"
subsystem: testing
tags: [usage, concurrency, tool-budget, deadline, pi-subagents]
requires:
  - phase: 13-05
    provides: Scripted child, held replies and request observations
  - phase: 13-12
    provides: Installed agent checks on the seven eligible events
provides:
  - Saved parent charges compared with the companion's own terminal reports
  - A mixed batch held at the shared limit of twelve checks
  - Real checks at tool calls 50 and 51 and a refusal that arrives after its deadline
  - Peer evidence that malformed calls pass the companion's budget guard uncounted
affects: [13-16, HTYP-06]
tech-stack:
  added: []
  patterns: [Held replies released by observed events, companion executor run in place with a scripted provider]
key-files:
  created:
    - features/hook/agent-usage.feature
    - features/hook/agent-limits.feature
    - features/step_definitions/hook/agent-limits.steps.ts
    - test/integration/agent-hook-budget-conformance.test.ts
  modified: []
key-decisions:
  - "Production keeps the limit of 50. Only the integration test gives the companion a limit of two."
  - "A fourth scenario sends one malformed answer, because only it separates the local count from the companion's guard."
requirements-completed: [HTYP-06]
coverage:
  - id: D1
    description: The saved parent holds one charge for each reported check and none for an unmatched one.
    requirement: HTYP-06
    verification:
      - kind: integration
        ref: features/hook/agent-usage.feature
        status: pass
    human_judgment: false
  - id: D2
    description: Prompt and agent checks share twelve slots and keep their own answers.
    requirement: HTYP-06
    verification:
      - kind: integration
        ref: features/hook/agent-limits.feature
        status: pass
    human_judgment: false
  - id: D3
    description: Call 50 can decide. Call 51, a malformed attempt over the limit and a late refusal cannot.
    requirement: HTYP-06
    verification:
      - kind: integration
        ref: features/hook/agent-limits.feature
        status: pass
      - kind: integration
        ref: test/integration/agent-hook-budget-conformance.test.ts
        status: pass
      - kind: unit
        ref: test/bridges/hooks/agent-delegation.test.ts
        status: pass
    human_judgment: false
actuals:
  tokens: 15500
  tasks: 3
  commits: 3
plan_head_before: 79f50090bbeb05bcb0715e6b1babb0d6abcb0c45
plan_head_after: 8a4c0c6dda756956b77f95d91f1bbe025075ee50
completed: 2026-12-22
status: complete
---

# Phase 13 Plan 15: Agent check usage, slots and limits

Real scripted children show what an agent check costs its parent, how many checks run at once and when an answer is too late to count.

Two executors did this work. The first committed tasks 1 and 2. The second started from that branch in a new worktree, did task 3 and wrote this summary.

## Task commits

1. `1b33f2ad` compares the saved parent session with the companion's terminal report. It covers a check that reads a file, a failed check, a prompt sibling, an unmatched check and four model choices.
2. `9b03f306` holds sixteen mixed checks at the shared limit of twelve, answers two pairs in reverse order and removes the plugin while a check waits.
3. `8a4c0c6d` runs real checks at the tool limit and past the deadline. It also runs the companion's own foreground executor with a limit of two calls.

## Verification

Node v26.15.1 used isolated homes, local directory marketplaces, the cached pi-subagents 0.89.2 and scripted models. There were no installs, no external requests and no paid model calls.

Seen by the second executor. The feature run, type check, feature check and `fallow` used the final task 3 files. The 658 tests ran just before the last edit to the step module, which none of them load.

- `npm run test:cucumber:profile -- --profile adapter features/hook/agent-usage.feature features/hook/agent-limits.feature` passed 15 scenarios and 263 steps. This run covers the scenarios of tasks 1 and 2, including the two blank lines added to the steps after their last run.
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test` passed 658 of 658 tests in the new integration file, `agent-delegation`, `dispatch-agent`, `subagent-bus`, `agent-usage`, `hook-model` and `dispatch`.
- `npm run typecheck`, `npm run check:features`, `npm run fallow` and the scoped pre-commit fixers passed.
- `git commit` ran `npm run check:commit`, which passed.

Read from the first executor's logs and not rerun: `prompt-hooks.feature` and `prompt-failures.feature` passed 37 scenarios and 646 steps on the task 2 tree. Of the files those features load, task 3 changed only `agent-limits.steps.ts`.

Not run here: `npm run check` on the combined tree and the builtin profile. No scenario of this plan has an implementation tag, so the builtin profile selects none of them. The coordinator owns the combined gate.

## What the companion does at the limit

- With production's limit of 50, 49 reads and an answer at call 50 completed. The terminal report said 50 turns and 50 tool calls.
- With 50 reads and an answer at call 51, the first progress report of 51 made the extension cancel. The companion then reported `cancelled` with 51 tool calls.
- With 49 reads, one malformed answer and a correct answer at call 51, the companion's guard skips the malformed call, so call 51 is only the fiftieth it counts. The extension's own count stopped the check.
- With a limit of two, three malformed answers and a corrected fourth completed with 4 reported calls. Two reads and an answer ended as `structured_output_failed`, because the guard blocked the third call.
- The late check sent one cancellation with its exact three IDs. Its provider ignored that until the test released it. The refusal then arrived while the next check was waiting, and it changed nothing. No case claims that a cancellation stops a provider at once.

The slot history of task 2 is twelve starts, one checkpoint with twelve active, one return, one replacement start and then the rest. The peak is twelve and each check returns once.

The owner tests already covered the cases that task 3 names: missing usage, a completed report over the limit, a synchronous overrun, a peer that stays silent after the deadline and a changed session or generation. They passed unchanged, so no owner test changed.

## TDD evidence

The ignored directory `.gsd/tdd-evidence/13-15/` holds the reports. `check tdd-red-evidence` returned `RED_EVIDENCE_OK` for each task 3 record. The rows for tasks 1 and 2 come from the first executor's records.

| Scenario or case | Temporary control | Failing assertion |
| --- | --- | --- |
| Seven of the eight usage scenarios | Leave out the parent append | `0 !== 1` charges, or `1 !== 2` with a prompt sibling |
| A child that inspects a file records one aggregate in its parent | Append the charge twice | `2 !== 1` |
| An unmatched child adds no charge | Make its rule match | One agent row where the table has none |
| A prompt and agent batch shares twelve slots | Raise the event limit to 13 | A thirteenth `start` before the checkpoint |
| Concurrent checks keep their own answers | Give the refusal to the next command | The first command ran and the second was refused |
| Removing the plugin abandons its waiting check | Raise the event limit to 13 | An extra call from `faux/rule13` |
| The fiftieth tool call can submit a verdict | Stop at 50 instead of above 50 | `bash returned: (no output)` where the table has the denial |
| A check that exhausts its budget leaves the action unchecked | Raise the companion's and the local limit to 51 | `[agent hook]: The evidence disagrees.` where the table has `ok` |
| A malformed answer still counts toward the budget | Raise only the local limit to 51 | `[agent hook]: The evidence disagrees.` where the table has `ok` |
| A timed-out check cannot deny the next action | Treat the deadline as a refusal | `[agent hook]: The late check disagrees.` where the table has `ok` |
| The same scenario | Make the deadline ten times longer | `missing cancellation` |
| A corrected verdict passes the guard after more malformed calls than its limit | Replace two malformed calls with reads | `structured_output_failed` where the case has `completed` |
| The guard blocks a verdict after two inspections spend its limit | Replace one read with a malformed call | `completed` where the case has `structured_output_failed` |

Each control was removed, and `git diff` then showed no change under `extensions/`. After `8a4c0c6d` the late refusal control ran again and failed the same way, and the clean scenario passed.

## Deviations from Plan

**1. [Rule 2 - Missing coverage] A fourth limit scenario**

- **Found during:** Task 3
- **Issue:** In the planned call 51 scenario both the companion and the extension refuse the answer. By that reading it would still pass with only one of the two limits broken. The control for that scenario had to raise both.
- **Fix:** "A malformed answer still counts toward the budget" makes one attempt that the companion's guard misses. Only the extension's count can refuse it.
- **Commit:** `8a4c0c6d`

**2. The new steps reuse `runPromptTurn`.** The first version copied a private helper of `prompt-hooks.steps.ts`, and `npm run fallow` rejected the clone. The step for reverse replies now runs its turn the same way. Its held part and Pi's settlement share the turn's own deadline of 20 seconds. They had separate deadlines before.

**3. The late check has a six second deadline.** Its child must reach the model before the deadline, so a one second deadline as in the prompt scenario would be too short on a slow runner.

No production file and no shared harness file changed. Commit `1b33f2ad` has no attribution lines, and history was not rewritten to add them.

## Pending maintainer review

- HTYP-06 is shared with plans 13-13, 13-14 and 13-16. The coordinator decides when to close it.
- D-RG13-01 through D-RG13-04 and R1 through R5 still await review.
- The parent records no charge for a check that the extension cancels, at the limit or at the deadline. The bus client stops listening when it cancels, so it never reads the companion's later `cancelled` report. In these runs that report held real usage: 51 tool calls and 52 turns. The summary of plan 13-09 accepts this. A user who hits either limit pays for tokens that the session total does not show.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The four files exist, and the three task commits are ancestors of the recorded head. The diff from the base holds only those four files, with no stub or skipped test.
