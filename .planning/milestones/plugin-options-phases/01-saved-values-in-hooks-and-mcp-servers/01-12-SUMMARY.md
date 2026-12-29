---
phase: 01-saved-values-in-hooks-and-mcp-servers
plan: 12
subsystem: plugin-options
tags: [hooks, option-values, spawn, redaction]
requires:
  - phase: 01-saved-values-in-hooks-and-mcp-servers
    provides: "plan 01: saved values in entry.options.values, which planSpawn fills into the program of an exec-form hook"
provides:
  - "bridges/hooks/start-error.ts: startErrorText(entry, error), the one text for an error that Node gives when it starts a command hook"
  - "Both lanes name the option and the error code, and never the value, when a hook cannot start"
affects: [hook refusals, documents of the hooks]
actuals:
  tokens: 7300
  tasks: 2
  commits: 2
plan_head_before: 33bd9d939c7262ea0fd18be510b359387fa3b65c
plan_head_after: 17f4fd0d7084e07531d91a63d3a12882ff1a6793
tech-stack:
  added: []
  patterns:
    - "A text about a failed start is built from the declared command, not cut out of Node's text"
key-files:
  created:
    - extensions/pi-claude-marketplace/bridges/hooks/start-error.ts
    - test/bridges/hooks/start-error.test.ts
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts
    - extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts
    - test/bridges/hooks/dispatch-exec.test.ts
    - test/bridges/hooks/async-rewake/registry.test.ts
    - features/hook/process.feature
key-decisions:
  - "Only the declared command decides whether Node's text is replaced, because Node names no argument and no variable"
  - "The spawn call has a catch of its own, so Node's error never reaches the outer catch"
requirements-completed: [OPTUSE-01]
coverage:
  - id: D1
    description: "A saved program that does not exist gives a message with the option and the code, and the prompt goes on"
    requirement: OPTUSE-01
    verification:
      - kind: automated_ui
        ref: "features/hook/process.feature#A hook whose program is a saved value and cannot start names the option and not the value (D-PO1-09)"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/start-error.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "A saved empty program, which Node refuses before it starts anything, gives a message with the option and the code"
    requirement: OPTUSE-01
    verification:
      - kind: automated_ui
        ref: "features/hook/process.feature#A hook whose program is a saved empty text names the option (D-PO1-09)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The onFailure block, the PostCompact line, and the debug lines of both lanes hold no saved value"
    requirement: OPTUSE-01
    verification:
      - kind: unit
        ref: "test/bridges/hooks/dispatch-exec.test.ts#D-PO1-09"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/async-rewake/registry.test.ts#D-PO1-09"
        status: pass
    human_judgment: false
duration: 16min
completed: 2026-12-26
status: complete
---

# Phase 1 Plan 12: Start errors without saved values Summary

**When a hook takes its program from an option and cannot start, every text about it names the option and Node's error code, and none shows the saved value.**

## Performance

- **Duration:** about 16 min
- **Completed:** 2026-12-26
- **Tasks:** 2
- **Files modified:** 7, all in the plan's `files_modified`

## Accomplishments

- `startErrorText` words the error of a failed start. For an exec-form hook whose command names an option, the text is `spawn <declared command> <code>`. Every other hook keeps Node's text with cut paths.
- The waiting lane uses it for the `error` event of the child and for an exception of the spawn call. The text goes into the message, the reason of an `onFailure` block, the line after `/compact`, and the debug line.
- The background lane uses it for its two debug lines of a failed start.

## Task Commits

1. **Task 1: A saved program that does not exist fails without showing the value, end to end** - `c768dab` (fix)
2. **Task 2: The other texts of a hook that cannot start** - `17f4fd0` (fix)

## Verification

- Each new scenario failed before its change: the first message held the marked name, and the second held Node's text about the argument `file`. Both pass now.
- With the source of the commit before, the two new `dispatch-exec` tests of Task 1 and the five new tests of Task 2 failed, each because of the marked value. They pass now.
- The tests of `start-error.test.ts` were run for the first time after the module was written, so they have no failing run of their own.
- `features/hook/process.feature` and `features/hook/failures.feature`, adapter profile: 28 scenarios passed. `failures.feature` has no edit.
- Regression check (`async`, `compaction`, and `options` of `features/hook/`, and `features/skill/hooks.feature`), adapter profile: 73 scenarios passed.
- The three paired unit test files: 311 tests passed. Direct coverage of `start-error.ts`, `dispatch-exec.ts`, and `async-rewake/registry.ts` passed.
- `npx tsc --noEmit` and `npm run fallow` exit 0. The commit hook ran `check:commit` for both commits and passed.

## Decisions Made

See `## Questionable decisions`. The rest follows D-PO1-04 and D-PO1-09.

## Deviations from Plan

None in the code. Two small additions to the tests: `start-error.test.ts` has one more row than the behavior list, for an exec-form hook with no command, because the module has a branch for it. `makeEntry`, `createEntry`, and `throwingSpawn` take one more optional field each, for the options and the error code.

## Issues Encountered

- The first run of the new unit tests did not end. The tests passed the saved values in a wrong shape, so the hook never started, and the test waited for the start. The shape is `{ kind: "values", values: new Map(...) }`. I stopped only the processes of that run.

## Questionable decisions

1. **The output of a hook that started stays as it is** (named in the plan). A shell that does not find a program prints its name, and that name can be a saved value. The hook or its shell prints it, and this extension adds no value to it. The alternative is to search the output for each value and replace it, which garbles the output for a short value. Cost to change: medium, one more pass over stdout and stderr on both lanes.
2. **Nobody checked Claude Code's message for this case** (named in the plan). The probe did not look at a missing program that comes from an option, so D-PO1-09 alone decides. If Claude Code shows the value, this is a divergence that D-PO1-09 licenses. Cost to change: one function and its tests.
3. **The message names the option also when the value is the default** (named in the plan). The user corrects both with the same command, but the message does not say which program was missing, although a default is no secret. The alternative is to show Node's text while only defaults fill the command. Cost to change: `startErrorText` would need to know which values are saved, and `ResolvedOptions` does not say so today.
4. **The declared command is not cut in messages, but the debug log cuts it.** Each debug line goes through `redactShownText`, so a declared command such as `${CLAUDE_PLUGIN_ROOT}/bin/run-${user_config.tool}.sh` can lose a slash there. The message to the user keeps it. The alternative is an exception in the debug log, which would weaken D-SG-35. Cost to change: not worth it.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- A new place that words an error of a hook's spawn call must take its text from `startErrorText`.
- Errors that this extension throws before the spawn call, such as a refused option, still reach the outer catch of `dispatchHookExec` and keep their own text. A new error of `planSpawn` must therefore hold no value itself.
- `docs/` and `CHANGELOG.md` say nothing about the new text yet. The plan leaves the documents to a later plan.
- OPTUSE-01 is shared with other plans of the phase, so it is not complete with this plan alone.

## Self-Check: PASSED
