---
phase: 09-idle-notification-hook
plan: 02
subsystem: hooks
tags: [hooks, notification, idle_prompt, subagent-bus, pi-subagents, background-runs]
status: complete
requires:
  - phase: 04-subagent-hooks
    provides: "`createSubagentBus`, its `subagent:async-started` reader, `MAX_RUN_IDS`, and `isBackgroundRun` (D-RG4-04)"
provides:
  - "`SubagentBus.backgroundRunning()`: whether a background run that pi-subagents announced, and that is not a workflow's child, has not ended (D-RG9-01)"
  - "`SubagentBus.onBackgroundIdle(listener)`: a listener that runs each time the last such run ends; the returned function removes it (D-RG9-01)"
  - "a second bus subscription, to `subagent:async-complete`, with the private `RUN_END_VALIDATOR`, `endedRunIdOf`, `heldRunIdOf`, and `remember`"
  - "`test/platform/subagent-bus-fake.ts`: `started(id)`"
  - "a channel-aware `busWithPublisher` (`publish` for a start, `complete` for an end) in `test/platform/subagent-bus.test.ts`"
affects: [09-04, 09-05, 09-07]
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/platform/subagent-bus.ts
    - test/platform/subagent-bus.test.ts
    - test/platform/subagent-bus-fake.ts
    - test/index.test.ts
key-decisions:
  - "D-RG9-01 applied: the bus keeps a running list from `subagent:async-started` and `subagent:async-complete`; a run with a string `parentWorkflowRunId` stays out of it; `isBackgroundRun` is unchanged and never forgets an ended run"
  - "D-RG9-01 cap: the running list keeps at most 256 ids, oldest first out, as the plan's must-have states; the executor built the open side as the plan's first must-have stated, and the orchestrator changed it after the plan to the closed side: after a drop the bus reads as running for the rest of the load and wakes no idle listener (questionable decision 9.17)"
  - "D-RG9-01 end id: an end reads `runId` when it is a string, else `id` when it is a string, as pi-subagents reads it; `RUN_END_VALIDATOR` checks only that the payload is an object"
requirements-completed: []
duration: 13min
completed: 2026-12-19
actuals:
  tokens: 4740
  tasks: 2
  commits: 2
plan_head_before: cceb4be01b185b2c240be6c0de0ab45ec5c2589a
plan_head_after: da64d8f0cd21a07ae011957732b3660bccfd7925
---

# Phase 9 Plan 02: Running Background Runs on the Subagent Bus Summary

The subagent bus now knows which background runs are still running. It reads pi-subagents' `subagent:async-complete` as well as `subagent:async-started`. `backgroundRunning()` says whether a background run that is not a workflow's child has not ended, and `onBackgroundIdle(listener)` runs each listener once when the last such run ends. Each listener runs in its own try/catch, and a throw writes one debug line. `isBackgroundRun` and the fork's `ASYNC_COMPLETE_VALIDATOR` keep their names and behavior.

No user-visible change: no production code reads the two new members yet. The idle clock (09-04) is their reader.

## Commits

| Task | Commit | Title |
|------|--------|-------|
| 1 | fee80068 | feat(hooks): track running background subagent runs on the bus |
| 2 | da64d8f0 | test(hooks): pin the edges of the running background run list |

## Task 1: the running list and the idle wake-up (fee80068)

- Red first: the tracer case `D-RG9-01: a background run that starts and ends runs each idle listener once` failed with `TypeError: bus.onBackgroundIdle is not a function`. The changed strict-mock case (`HEVT-07: subscribes once each to subagent:async-started and subagent:async-complete ...`) failed on the unmet `subagent:async-complete` expectation. The factory test in `test/index.test.ts` failed in every case that builds the factory, on the same unmet expectation. 131 failures in total, all on these two causes.
- Green: `createSubagentBus` keeps `running` and `idleListeners` beside `runIds`, subscribes to `subagent:async-complete`, and returns `backgroundRunning` and `onBackgroundIdle`. A shared private `remember` dedupes an id and keeps at most `MAX_RUN_IDS`, oldest first out, for both lists.
- The bus fake gains `started(id)`, which sends `{ id }` on `subagent:async-started`. The factory test states the third bus subscription; `pi.events` is still read three times.
- Two cases of the Task 2 behavior list moved into this task (the listener throw and the removed listener), because the commit hook's direct coverage of the bus pair needs them. See Deviations.
- Guard mutations (each run, then the file restored): a no-op remove function failed the removed-listener case; a listener call outside its try/catch failed the listener-throw case; no listener call failed the tracer case and the listener-throw case.
- Verify block: the four test files passed (294 tests), direct coverage of the bus pair 100 percent, `typecheck`, `lint`, and `fallow` clean, and all four greps passed.

## Task 2: the edges of the running list (da64d8f0)

- `busWithPublisher` is channel-aware: one handler list per channel, `publish` reaches only the `subagent:async-started` handler, `complete` only the `subagent:async-complete` handler, and a subscription to any other channel throws. The D-RG4-04 cases still call `publish`.
- New cases, each titled `D-RG9-01: ...`: no run before a start; four end-id rows (a string `runId`, only a string `id`, a `runId` and a different `id`, a `runId` that is not a string and a string `id`); five no-op rows (an unknown run, no string `runId` or `id`, no run id at all, a payload that is not an object, a throwing getter); an end while nothing runs; the first and the second of two runs; a run announced twice; a workflow's child; the cap; `isBackgroundRun` after an end. With the two cases of Task 1, the file holds 11 literal `test("D-RG9-01: ` cases and 9 row cases.
- Red: the row `a runId that is not a string and a string id` failed against the Task 1 code. The Task 1 validator (`runId` and `id` as optional strings) refused the whole payload. The fix: `RUN_END_VALIDATOR` takes both fields as `Type.Unknown()`, and `endedRunIdOf` returns `runId` when it is a string, else `id` when it is a string. The other new cases passed on first run, because Task 1 had already built their behavior; the guard mutations below show that each one discriminates.
- Guard mutations (each run, then the file restored, `cmp` confirmed):
  - `id` read before `runId`: failed `a runId and a different id`.
  - `runId` only: failed `only a string id` and `a runId that is not a string and a string id`.
  - no `parentWorkflowRunId` filter: failed the workflow-child case.
  - no dedupe: failed `a run announced twice`.
  - no cap on the running list: failed the cap case.
  - a cap that refuses the newest instead of dropping the oldest: failed the cap case.
  - listeners run on any end while the list is empty: failed `a completion while no run is running`.
  - listeners run at every end: failed the cap case and both two-run cases.
  - no try/catch in `endedRunIdOf`: failed the throwing-getter row.
- Verify block: the four test files passed (311 tests), direct coverage of the bus pair 100 percent, `lint` (after one blank-line fix in the double) and `fallow` clean, 11 literal D-RG9-01 cases (at least 10 required).

## At the cap: which side the code takes

**Changed after this plan.** The orchestrator changed the cap to the closed side in a later commit, because a limit must fail closed: after the first drop, `backgroundRunning()` stays true and no idle listener runs for the rest of the load. The cap case now pins that, and a second case pins that exactly 256 runs drop none. The plan's must-have, its behavior item, and threat row T-09-06 say the same. The text below records what the executor built first.

The running list keeps at most 256 ids and drops the oldest at the 257th start. The dropped run's later end is unknown to the list and changes nothing. If the dropped run still runs when the 256 newer ones end, the list empties and the idle listeners run. So at the cap the code takes the open side: an idle hook can run while a background child still runs.

Why: the plan's must-have says so ("after 257 starts the completion of the 256 newest empties it and runs the listeners"), and the cap case pins it. This also keeps a run whose end never reaches the bus (a killed runner) from holding the clock until the next `/reload` once 256 more runs have started. The orchestrator note asked for the closed side. The two conflict, and the must-have was kept. The closed-side choice is recorded as questionable decision 9.17 with how to switch. In practice, more than 256 background runs at the same time means a flood on the bus. Any extension can already forge an end (T-09-05, accepted), so the open side adds no new forgery path.

## Deviations from Plan

**1. [Rule 3 - Blocking] Two Task 2 cases moved into Task 1**
- **Found during:** Task 1
- **Issue:** The Task 1 code holds a listener try/catch and a remove function. The tracer case alone leaves them uncovered (`functions 40/41, lines 671/674`). The commit hook runs every pair's direct coverage, because the commit stages the bus fake, so the commit would fail.
- **Fix:** The listener-throw case and the removed-listener case were written in Task 1. Each was checked by a guard mutation before the commit.
- **Commit:** fee80068

**2. [Rule 1 - Bug] An end with a non-string `runId` and a string `id` was refused**
- **Found during:** Task 2 (red row)
- **Issue:** The validator in the plan's Task 1 step (`runId` and `id` as optional strings) refuses such a payload as a whole. The plan's must-have and pi-subagents' own reader use `id` when `runId` is not a string.
- **Fix:** `RUN_END_VALIDATOR` takes both fields as unknown values; `endedRunIdOf` checks `typeof` on each. Recorded as questionable decision 9.18.
- **Files modified:** extensions/pi-claude-marketplace/platform/subagent-bus.ts
- **Commit:** da64d8f0 (typed `test`, because most of the change is test code; it carries this one source fix)

**3. [Rule 3 - Blocking] The fake's `started` is written in method form**
- **Found during:** Task 1 verify
- **Issue:** The verify grep counts `started(` outside comments. The arrow-property form `started: (id) =>`, which the fake's other members use, has no such text.
- **Fix:** The object literal writes `started(id) { ... }`. The interface member stays a property (`readonly started: (id: string) => void`), so `unbound-method` is unaffected.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-09-06 (cap and dedupe) and T-09-07 (try/catch around each payload read and listener call) are mitigated, and the cap case, the malformed-payload rows, and the listener-throw case cover them. T-09-05 stays accepted.

## Questionable decisions

The decisions D-RG9-01 to D-RG9-04 were settled autonomously and wait for the maintainer's review. Appended to `tmp/runtime-gaps-questionable-decisions.md`:

- **9.16:** a workflow's child (`parentWorkflowRunId`) does not hold the idle clock; its workflow's own run or tool call does. Other option: keep children in the list, with the risk of a clock that never starts again.
- **9.17:** at the 256-run cap the oldest run is dropped. The executor built the open side (an idle hook can run early). The orchestrator changed it to the closed side after the plan: a flag holds the clock until the next `/reload` after any drop.
- **9.18:** an end whose `runId` is not a string ends the run named by its string `id`, as pi-subagents reads it, against the plan's named schema. Other option: refuse such an end.

## Paths on which an idle hook could run when it must not

- At the cap, as first built (9.17). Closed after the plan: a drop holds the clock for the rest of the load.
- A forged `subagent:async-complete` from another extension ends a run early (T-09-05, accepted).
- A background child started before a `/reload`, or in another session, is unknown to the new load's bus, so the clock may run while it runs (research Pattern 5, recorded limit).
- None of these is a path for a hook while the user types, in a child, twice for one idle, or as a wake loop: those are the idle clock's guards (09-04). The bus wakes listeners once per transition from one or more runs to none, and a repeated end of an ended run changes nothing.

## What the next plans must know

- 09-04: `index.ts` creates one bus per load (`createSubagentBus(pi.events)`) and passes `isBackgroundRun`. Pass `backgroundRunning` and `onBackgroundIdle` the same way. `onBackgroundIdle` returns a remover. Listeners run synchronously inside Pi's bus emit, so the clock should only change its state there and start its timer, never await.
- The idle listener runs at each transition to none, also when no clock is armed. The clock must treat a wake-up in its idle state as a no-op (research Pattern 5).
- `test/index.test.ts` now states three bus subscriptions. Any new subscription in the factory must be added there.

## Self-Check: PASSED
