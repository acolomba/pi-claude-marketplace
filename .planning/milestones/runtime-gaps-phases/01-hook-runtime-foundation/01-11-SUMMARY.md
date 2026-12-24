---
phase: 01-hook-runtime-foundation
plan: 11
subsystem: hooks
status: complete
tags: [hooks, payload, async-rewake, dispatch-exec, refactor]
requires:
  - phase: 01-hook-runtime-foundation
    provides: "01-05: bridges/hooks/handler-router.ts and the handlerType option of resolveTimeoutSeconds, which both dispatch lanes use"
provides:
  - "bridges/hooks/hook-payload.ts: buildPayload, the one payload builder of both dispatch lanes, with its private event table and WR-03 required-field table (HTYP-01)"
  - "The async-rewake lane writes the WR-03 required-field debug line, as the synchronous lane does"
affects: [later handler-type phases that add executors needing the same payload]
tech-stack:
  added: []
  patterns:
    - "One leaf module owns the per-event payload; each dispatch lane imports buildPayload and holds no event table"
key-files:
  created:
    - extensions/pi-claude-marketplace/bridges/hooks/hook-payload.ts
    - test/bridges/hooks/hook-payload.test.ts
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts
    - test/bridges/hooks/dispatch-exec.test.ts
    - extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts
    - test/bridges/hooks/async-rewake/registry.test.ts
key-decisions:
  - "buildPayload keeps its name and its debug text, so the pinned WR-03 lines read the same in both lanes (HTYP-01)"
  - "The dispatch-level null and non-object payload cases stay in dispatch-exec.test.ts, because they prove dispatch-exec's own containment; hook-payload.test.ts adds direct cases for the debug lines"
requirements-completed: [HTYP-01]
duration: 18 min
completed: 2026-12-14
estimate:
  tokens: 55000
  tasks: 2
actuals:
  tokens: 11000
  tasks: 2
  commits: 2
plan_head_before: 32c3249a3f9441ae49f63c57837bdbced7a99f51
plan_head_after: 2001d96f32a02f9d2cbdf3a0c84c5e9c22822000
coverage:
  - id: D1
    description: "One payload builder, buildPayload in bridges/hooks/hook-payload.ts, builds the stdin of every event for the synchronous lane"
    requirement: HTYP-01
    verification:
      - kind: unit
        ref: "test/bridges/hooks/hook-payload.test.ts#builds the PreToolUse payload with its own translator (PAYL-01)"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/hook-payload.test.ts#probes each PreToolUse envelope field against buildPayload's own required-field diagnostic"
        status: pass
      - kind: other
        ref: "npm run test:coverage:direct -- test/bridges/hooks/hook-payload.test.ts"
        status: pass
      - kind: e2e
        ref: "npx cucumber-js --profile adapter --name 'Identical hooks of one plugin run once'"
        status: pass
    human_judgment: false
  - id: D2
    description: "The async-rewake lane builds its stdin through the same builder, and its stdin equals buildPayload's output"
    requirement: HTYP-01
    verification:
      - kind: unit
        ref: "test/bridges/hooks/async-rewake/registry.test.ts#HTYP-01: sends a background hook the stdin that buildPayload builds, with its WR-03 line"
        status: pass
      - kind: other
        ref: "npm run test:coverage:direct -- test/bridges/hooks/async-rewake/registry.test.ts"
        status: pass
      - kind: e2e
        ref: "npx cucumber-js --profile adapter --name 'Background edit hooks receive every translated pair'"
        status: pass
    human_judgment: false
  - id: D3
    description: "The payload of every event is unchanged in both lanes"
    requirement: HTYP-01
    verification:
      - kind: unit
        ref: "test/bridges/hooks/dispatch-exec.test.ts#dispatches the PreToolUse translator with exact stdin bytes"
        status: pass
      - kind: e2e
        ref: "npm run test:cucumber:profile -- --profile adapter features/hook/async.feature features/hook/tool-use.feature features/hook/failures.feature"
        status: pass
    human_judgment: false
---

# Phase 1 Plan 11: One hook payload builder Summary

**`bridges/hooks/hook-payload.ts` now owns the event table, the WR-03 required-field table, and `buildPayload`; the synchronous lane (`dispatch-exec.ts`) and the async-rewake lane (`async-rewake/registry.ts`) both build their hook stdin through it, so neither lane holds an event table of its own.**

## Performance

- **Duration:** 18 min
- **Started:** 2026-12-14T20:16:37Z
- **Completed:** 2026-12-14T20:34:18Z
- **Tasks:** 2
- **Files modified:** 6 (2 created)

## Accomplishments

- `hook-payload.ts` exports only `buildPayload(claudeEvent, event, transCtx)`. `TRANSLATORS` and `REQUIRED_EVENT_FIELDS` stay private. The module imports only the payload translators, `shared/debug-log.ts`, and two types, so it imports no `node:child_process` and no dispatch module. `bridges/hooks/index.ts` does not re-export it, and the `@ts-expect-error` pins in `test/bridges/hooks/index.test.ts` still pass.
- `dispatch-exec.ts` builds its stdin with `buildPayload`. It keeps the `postCompactRunOf` import it uses itself.
- `registry.ts` builds its stdin with `buildPayload` and drops its own table and the eleven translator imports. The async-rewake lane now writes the WR-03 line, for example `[hooks] buildPayload: PreToolUse event missing required field "toolCallId"; partial envelope likely`.
- `hook-payload.test.ts` holds the required-field probe cases as direct calls, with their titles and debug strings. It adds one case per event that pins the whole translated payload, and two cases for the null and non-object debug lines. `hook-payload.ts` reaches 100% direct coverage.

## Task Commits

1. **Task 1: The synchronous lane builds every payload through hook-payload.ts** - `84b68c84` (refactor)
2. **Task 2: The async-rewake lane builds its stdin through the same builder** - `2001d96f` (refactor)

## Verification

- Task 1 `<verify>`: `hook-payload.test.ts`, `dispatch-exec.test.ts`, and `index.test.ts` pass (137 cases); direct coverage of `hook-payload.test.ts` and `dispatch-exec.test.ts` passes (exit 0); the two grep gates pass; "Identical hooks of one plugin run once" passes under the adapter profile (1 scenario, 13 steps). The commit hook's `check:commit` passed. Tracer gate: this verify ran on the committed tree, so the expansion went ahead.
- Task 2 `<verify>`: `registry.test.ts` and `hook-payload.test.ts` pass (175 cases); direct coverage of `registry.test.ts` passes (exit 0); the two grep gates pass; `npm run check:static` passes after a Prettier fix (see Issues); "Background edit hooks receive every translated pair" passes (1 scenario, 18 steps). The commit hook's `check:commit` passed.
- Plan `<verification>`: the four listed unit modules pass (288 cases).
- Wave checks the orchestrator asked for: `npm run fallow` passes (exit 0); `npm run test:unpaired` passes (1079 cases, 1079 passed); `npm run test:cucumber:profile -- --profile adapter features/hook/async.feature features/hook/tool-use.feature features/hook/failures.feature` gives 106 scenarios (106 passed) and 1615 steps (1615 passed). All hooks bridge unit tests plus `test/index.test.ts` pass (2291 cases).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Test bug] Six registry cases counted debug lines with an empty event**
- **Found during:** Task 2
- **Issue:** six cases in `registry.test.ts` pass `{}` as a PreToolUse event and assert an exact number of debug lines. With the WR-03 probe in the async-rewake lane, each case also got three `missing required field` lines, so they failed (for example 4 lines, expected 1).
- **Fix:** a helper `bashToolCall()` gives these six cases a complete PreToolUse event. Their assertions did not change. The other cases that pass `{}` count no debug lines and stay as they were.
- **Files modified:** `test/bridges/hooks/async-rewake/registry.test.ts`
- **Commit:** `2001d96f`

**Total deviations:** 1 auto-fixed (1 test bug). **Impact:** this is the planned adjacency (the async lane gains the WR-03 line); no payload byte changed.

No file outside the plan's `files_modified` list changed. No architecture test names a moved symbol: `test/architecture/hooks-async-rewake.test.ts` and `hooks-translators.test.ts` read other files and still pass.

## Issues Encountered

- `npm run check:static` first failed on `format:check` for `registry.test.ts` (the long new test title and the helper calls). `npx prettier --write` fixed it before the Task 2 commit.
- The `fallow-ignore-next-line code-duplication` marker in `registry.ts` (now line 482) hides no clone group: with the marker deleted, `npx fallow dupes` still exits 0. It hid no group before this plan either: I deleted it in a scratch checkout of the commit before this plan (`32c3249a`), and `fallow dupes` also exited 0 there. My edit did not change the span under the marker, so I left it. It is a stale marker that came before this plan. Its removal is out of scope.

## Questionable decisions

1. **Which probe cases moved.** The plan says to move the cases at lines 1270 to 1403 of `dispatch-exec.test.ts`. That range holds the per-event required-field probe loop and two dispatch cases, for a null and for a non-object payload. I moved the probe loop, with its titles and debug strings, as direct calls of `buildPayload`. I kept the two dispatch cases in `dispatch-exec.test.ts`, because they prove dispatch-exec's own behavior (a null payload settles as a runner failure with no child; a number payload still spawns). `hook-payload.test.ts` adds direct cases for their two debug lines. The other option was to move them whole, which would leave the runner-failure path of a null payload with no dispatch-level case.
2. **A new event table in the test.** The moved probes need one complete envelope per event. I wrote a small table in `hook-payload.test.ts` with its own literals, and did not share `TRANSLATOR_CASES` from `dispatch-exec.test.ts`. A shared seed module would be a file outside the plan's list. In `dispatch-exec.test.ts` I removed the `diagnosedOmissions` and `benignOmission` fields, which only the moved loop read.
3. **The lane-equality case compares with buildPayload.** The registry case computes the expected stdin with `buildPayload` and `buildTranslationContext`, as the plan asks. That calls production code for the expected value. The case still fails without the change, because the old async lane writes no WR-03 line.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

Phase 1's wave 3 is done from this plan's side. The orchestrator runs `npm run check` on the combined tree. A later executor builds its stdin with `buildPayload` from `bridges/hooks/hook-payload.ts`.

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/bridges/hooks/hook-payload.ts
- FOUND: test/bridges/hooks/hook-payload.test.ts
- FOUND: 84b68c84, 2001d96f (both ancestors of HEAD)
