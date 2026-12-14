---
phase: 01-hook-runtime-foundation
plan: 05
subsystem: hooks
status: complete
tags: [hooks, handler-types, router, timeout, dedupe]
requires:
  - phase: 01-hook-runtime-foundation
    provides: "01-02: ClaudeHandlerType and the private RUNNABLE_HANDLER_TYPES in domain/components/hooks/handler-types.ts"
provides:
  - "bridges/hooks/handler-router.ts: routeHookHandler (the default executor of the three bucket runners) and hookDedupeKey (HTYP-01)"
  - "RUNNABLE_HANDLER_TYPES and RunnableHandlerType exports of domain/components/hooks/handler-types.ts"
  - "The handlerType option of resolveTimeoutSeconds and the private HANDLER_TYPE_DEFAULT_SECONDS table (HTYP-02)"
affects: [01-11, later handler-type phases]
tech-stack:
  added: []
  patterns:
    - "A total Readonly<Record<RunnableHandlerType, HandlerSpec>> holds each runnable type's executor and dedupe key; a new runnable type is a compile error until both exist"
    - "The router declares the executor signature itself, so dispatch.ts -> handler-router.ts stays one-directional"
key-files:
  created:
    - extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts
    - test/bridges/hooks/handler-router.test.ts
  modified:
    - extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts
    - test/domain/components/hooks/handler-types.test.ts
    - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
    - extensions/pi-claude-marketplace/bridges/hooks/settle.ts
    - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
    - extensions/pi-claude-marketplace/bridges/hooks/timeout.ts
    - test/bridges/hooks/timeout.test.ts
    - extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts
    - extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts
key-decisions:
  - "routeHookHandler takes an optional trailing executors record (one executor per runnable type) so a unit test can observe the call; production passes none (HTYP-01)"
  - "A declared timeout above 1.5 s on a blocking SessionEnd hook stays capped at the budget for every handler type (D-BG-604 kept)"
requirements-completed: [HTYP-01, HTYP-02]
duration: 19 min
completed: 2026-12-14
estimate:
  tokens: 75000
  tasks: 2
actuals:
  tokens: 10640
  tasks: 2
  commits: 2
plan_head_before: 4fc20acbbbc0b29d033412fd2c4ce642fb0838a1
plan_head_after: c434ec90843a6b1ab63303b3a8fa835346162914
coverage:
  - id: D1
    description: "Every hook runs through routeHookHandler; only command has an executor; any other type runs nothing and writes a debug line"
    requirement: HTYP-01
    verification:
      - kind: unit
        ref: "test/bridges/hooks/handler-router.test.ts#HTYP-01: runs no executor for a hook of a type it cannot run and logs the type"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/handler-router.test.ts#HTYP-01: runs a command hook with the command executor when none is given"
        status: pass
      - kind: command
        ref: "npm run test:coverage:direct -- test/bridges/hooks/handler-router.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "Command hooks block, add context, change input, fail, and dedupe exactly as before"
    requirement: HTYP-02
    verification:
      - kind: unit
        ref: "test/bridges/hooks/handler-router.test.ts#HTYP-02: returns the command executor's block result unchanged"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/handler-router.test.ts#D-CF5-10: keys a command hook with {} by root, type, shell, command, arguments, and if"
        status: pass
      - kind: e2e
        ref: "npm run test:cucumber:profile -- --profile adapter features/hook/failures.feature features/hook/tool-use.feature features/hook/async.feature"
        status: pass
    human_judgment: false
  - id: D3
    description: "Each handler type has Claude Code's default timeout, after the declared value and the turn-blocking event default"
    requirement: HTYP-02
    verification:
      - kind: unit
        ref: "test/bridges/hooks/timeout.test.ts#HTYP-02: defaults a blocking PreToolUse prompt hook to 30 seconds"
        status: pass
      - kind: command
        ref: "npm run test:coverage:direct -- test/bridges/hooks/timeout.test.ts"
        status: pass
      - kind: e2e
        ref: "npx cucumber-js --profile adapter --name 'A failing prompt hook with onFailure block stops the prompt'"
        status: pass
    human_judgment: false
---

# Phase 1 Plan 05: Handler-type router and per-type timeouts Summary

**Every hook now runs through `routeHookHandler`, a spec table keyed by runnable handler type whose one entry, `command`, runs `dispatchHookExec` with the unchanged D-CF5-10 dedupe key; `resolveTimeoutSeconds` gives each of Claude Code's five handler types its own default timeout.**

## Performance

- **Duration:** 19 min
- **Started:** 2026-12-14T18:53:20Z
- **Completed:** 2026-12-14T19:12:14Z
- **Tasks:** 2
- **Files modified:** 11 (2 created)

## Accomplishments

- `bridges/hooks/handler-router.ts` holds the spec table (`execute`, `dedupeKey`) over `RUNNABLE_HANDLER_TYPES`. `routeHookHandler` is the default executor of `collectBucketOutcomes`, `compositeHandlerFor`, and `toolResultCompositeHandler`. A hook of a type with no spec runs nothing, writes `routeHookHandler: no executor for handler type "<type>" on <plugin>/<event>; skipping`, and gives `{ kind: "noop" }`.
- `hookDedupeKey` replaces `hookIdentity` in `dedupeHooks`. The command key is the D-CF5-10 key byte for byte. A type with no spec takes the command-shaped key, which holds its type, so it never merges with a command hook.
- The router imports nothing from `dispatch.ts`; it declares the executor signature itself. `npm run fallow` (with its circular-deps run) passes.
- `resolveTimeoutSeconds` takes `handlerType`. The precedence is the declared value, then the turn-blocking event default (UserPromptSubmit 30 s, SessionEnd 1.5 s) on the blocking lane, then the type default (command, http, mcp_tool 600 s; prompt 30 s; agent 60 s). Both command lanes pass `handlerType: "command"`.

## Task Commits

1. **Task 1: Every hook runs through the router** - `e765f591` (feat)
2. **Task 2: Default timeout of each handler type** - `c434ec90` (feat; RED cases committed with the implementation, see TDD Gate Compliance)

## Verification

- Task 1 `<verify>`: the five unit modules (730 cases) pass; direct coverage of `handler-router.test.ts`, `dispatch.test.ts`, and `handler-types.test.ts` passes at 100%; the four grep gates pass; `grep -c 'from "./dispatch.ts"' handler-router.ts` prints 0; the scenarios "Identical hooks of one plugin run once" (1 passed), "The same hook in two plugins runs once for each plugin" (1 passed), and "A failing prompt hook with onFailure block stops the prompt" (4 passed) pass under the adapter profile. The tracer gate re-ran this verify end to end before Task 2.
- Task 2 `<verify>`: `timeout.test.ts`, `dispatch-exec.test.ts`, and `async-rewake/registry.test.ts` (313 cases) pass; direct coverage of `timeout.test.ts` passes; the three grep gates pass; the failures outline, with its timeout row, passes (4 passed).
- Plan `<verification>`: the five listed unit modules pass (632 cases). `npm run check:static` ran in the commit hook (`check:commit`) for both commits and passed. `npm run fallow` passed after each task.
- Command behavior: `npm run test:cucumber:profile -- --profile adapter features/hook/failures.feature features/hook/tool-use.feature features/hook/async.feature` gives 106 scenarios (106 passed) and 1615 steps (1615 passed).

## TDD Gate Compliance

Task 2 carried `tdd="true"`.

- RED: the new cases ran against the unchanged `timeout.ts`. Ten new HTYP-02 cases failed on their assertions (for example 600 !== 30 for a prompt hook); 35 cases passed. The record `.gsd/tdd-evidence/01-05/red.json` (TAP report, git-ignored) returned `RED_EVIDENCE_OK` for "HTYP-02: defaults a blocking PreToolUse prompt hook to 30 seconds". Semantic assessment: every failure is a planned assertion on a type default; there was no load, syntax, or fixture fault.
- GREEN: `c434ec90` makes all 45 timeout cases pass.
- REFACTOR: none needed.
- The failing cases were committed with the implementation, as in 01-02 and 01-04, because the commit hook runs the tests of a staged source-test pair and `--no-verify` is not allowed.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Test bug] The declared-5 case meets the SessionEnd cap**
- Found during: Task 2 (RED run)
- Issue: the plan's behavior "a declared 5 wins on every lane, event, and type" conflicts with "keep the SessionEnd cap": a blocking SessionEnd hook with `timeout: 5` gets 1.5 s (D-BG-604). My first draft of the case failed for command hooks too.
- Fix: the case covers every lane and every event but SessionEnd. The existing cases already pin the SessionEnd cap on the blocking lane and the kept value on the background lane.
- Files modified: `test/bridges/hooks/timeout.test.ts`
- Commit: `c434ec90`

**2. [Rule 2 - Testability] An injected executor for the router test**
- Found during: Task 1
- Issue: the plan asks the test to prove that the router calls the command executor once with the same entry, event, ctx, pi, and runtime, and calls no executor for a prompt hook. An ESM import cannot be spied on in place, and the spec table holds `dispatchHookExec` directly.
- Fix: `routeHookHandler` takes an optional trailing `executors` record (`Readonly<Record<RunnableHandlerType, typeof dispatchHookExec>>`). Production passes none, and the bucket runners call it with five arguments. One case runs the real default through the no-spawn branch of `dispatchHookExec` (an `async` hook with no `pi`) to prove the production wiring.
- Files modified: `extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts`
- Commit: `e765f591`

**Total deviations:** 2 auto-fixed (1 test bug, 1 testability seam). **Impact:** no behavior change; both stay inside the plan's files.

No file outside the plan's `files_modified` list changed. In `timeout.test.ts` the existing helper `sessionEndDebugLines` was renamed to `hookDebugLines`, because the new prompt-hook cases use it too.

## Questionable decisions

1. **The router's test seam.** The plan names `routeHookHandler(entry, event, ctx, pi, runtime)`. I added an optional sixth parameter, `executors`, so a unit test can observe the call. The other option was to run real child processes through `dispatchHookExec` for the block, context, input-change, and failure results, which is slower and could not prove that the router calls the executor exactly once with the same arguments.
2. **Declared timeouts on a blocking SessionEnd hook.** The plan says a declared 5 wins on every event, and also says to keep the SessionEnd cap. I kept the cap (D-BG-604, as Claude Code does) for every handler type, so a declared 5 on a blocking SessionEnd hook gives 1.5 s. The other option was to exempt some types from the cap, which has no upstream support.
3. **The debug line for a type with no executor.** The line reads `routeHookHandler: no executor for handler type "<type>" on <plugin>/<event>; skipping`, in the style of the other `[hooks]` lines. Only a bug can produce it, because the partition keeps such hooks out of the routing table.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

Ready for 01-10 (effort scenarios) and 01-11 (one payload builder). A later handler-type phase adds one entry to `HANDLER_SPECS` and one member to `RUNNABLE_HANDLER_TYPES`; the type's default timeout is already in `HANDLER_TYPE_DEFAULT_SECONDS`.

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts
- FOUND: test/bridges/hooks/handler-router.test.ts
- FOUND: e765f591, c434ec90 (both ancestors of HEAD)
