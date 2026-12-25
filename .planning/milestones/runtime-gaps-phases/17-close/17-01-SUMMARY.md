---
phase: 17-close
plan: "01"
subsystem: hooks
tags: [prompt-hooks, once, skill-hooks, claude-code-parity]
requires:
  - phase: "10"
    provides: The spend of a skill's `once` hook after a success (D-RG10-03)
  - phase: "12"
    provides: The prompt hook executor
provides:
  - A skill's prompt hook with `once: true` stops after its first approval
  - The same hook on Stop stops after an answer with `impossible: true`
  - The measured runs of `once` in Claude Code 2.1.357 on a tracked page
affects: [17-close, FMRUN-06, GAPS-01, docs/hooks-compatibility.md]
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - features/skill/hooks.feature
    - extensions/pi-claude-marketplace/bridges/hooks/dispatch-prompt.ts
    - extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts
    - test/bridges/hooks/dispatch-prompt.test.ts
    - test/bridges/hooks/exec-result.test.ts
    - docs/research/claude-skill-hooks.md
key-decisions:
  - "D-RG17-07 as planned. It was settled autonomously and awaits the maintainer's review."
requirements-completed: []
actuals:
  tokens: 6199
  tasks: 3
  commits: 3
plan_head_before: 503da0b91f8c4379cb8aa655bd1900da7e36b3ca
plan_head_after: 6048354f729acc10dcba0c727449bd1be6550649
coverage:
  - id: D1
    description: "A skill's once prompt hook that allows a call checks the first tool call and not the second"
    requirement: FMRUN-06
    verification:
      - kind: e2e
        ref: "features/skill/hooks.feature#A skill's once prompt hook that allows a call checks the first tool call only"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/dispatch-prompt.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "A skill's once prompt hook that finds its stop condition impossible does not check the next stop"
    requirement: FMRUN-06
    verification:
      - kind: e2e
        ref: "features/skill/hooks.feature#A skill's once prompt hook that finds the stop condition impossible does not check the next stop"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/exec-result.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "The evidence page holds the measured rule for once and the two differences that stay"
    requirement: GAPS-01
    verification:
      - kind: other
        ref: "the command of task 3"
        status: pass
    human_judgment: false
duration: 30min
completed: 2026-12-23
status: complete
---

# Phase 17 Plan 01: Once for a skill's prompt hook Summary

**A skill's `prompt` hook with `once: true` now asks its paid model until the first `ok: true`, or until it answers `impossible: true` on Stop, and then no more.**

## What was built

- `decide()` in `dispatch-prompt.ts` marks two answers with `succeeded: true`: an approval, and an impossible condition on `Stop` or `SubagentStop`. `runHooks` in `dispatch.ts` already spends a `once` hook on that mark, so `dispatch.ts` and `settle.ts` did not change.
- The `stop` arm of `HookExecResult` has the optional member `succeeded`. The readers of a `stop` result in `settle.ts`, `dispatch.ts` and `event-adapters.ts` do not look at it. Only `runHooks` does.
- Two scenarios stand at the end of `features/skill/hooks.feature`, so no cited line moved.
- `docs/research/claude-skill-hooks.md` has the section "Once by event and matcher", the later run under "Source", the rule of the extension, and the two differences that stay.

## What keeps the hook

Only the two answers above carry the mark. These unit cases compare the whole result, so an added mark fails them:

| Case | Test in `dispatch-prompt.test.ts` |
| --- | --- |
| A denial on a tool event | "denies a tool call from a fenced verdict", "preserves PostToolUse and appends feedback …" |
| `impossible: true` on `PreToolUse` | "preserves an escaped token and continues after a denial only when requested" |
| `impossible: true` on `UserPromptSubmit` | "stops a submitted prompt on a false verdict" |
| A denial on `UserPromptExpansion` | "stops an expansion that the judge denies without a reason" |
| A plain denial on `Stop` | "continues Stop when a condition still needs work" |
| A failed call, a timeout, a cancelled call | "handles a provider …", "bounds a provider that ignores the deadline", "cancels an outstanding request when Pi aborts" |
| An unreadable or empty reply | "ignores … and reports only its cause" |

A plugin's own hook with `once` is never spent: "a plugin hook with once (D-CF5-17)" in `skill-hook-overlay.test.ts` holds that, unchanged.

## First failures

S1, "A skill's once prompt hook that allows a call checks the first tool call only", on the unchanged source. The hook model got a second call (`index` 1, `overflow` true):

```text
- "faux/claude-haiku-5-5" "1" "true" "off" "[]" "user"
- "Check {...\"hook_event_name\":\"PreToolUse\",\"tool_name\":\"Bash\",\"tool_input\":{\"command\":\"echo two\"},\"tool_use_id\":\"{tool use 2}\"}"
1 scenario (1 failed)
15 steps (13 passed, 1 skipped, 1 failed)
```

S2, "A skill's once prompt hook that finds the stop condition impossible does not check the next stop", with the change of task 1 only:

```text
- "faux/claude-haiku-5-5" "1" "true" "off" "[]" "user"
- "Condition: Check {...\"hook_event_name\":\"Stop\",\"last_assistant_message\":\"Final.\",\"stop_hook_active\":false}"
1 scenario (1 failed)
17 steps (16 passed, 1 failed)
```

With the new tests and the old source, `tsc` reported `exec-result.test.ts(130,23): error TS2353 ... 'succeeded' does not exist in type '{ kind: "stop"; ...`, and "lets a child end on an impossible condition and uses its own provider" failed.

With the source of task 1 and the old unit tests, exactly the ten cases that the plan names failed (five tests and the `approval` row for five events). Each has a reply with `ok: true`.

## Commands

Node v26.15.1.

| Command | Exit | Result |
| --- | --- | --- |
| `npm run check:static`, run once to warm the caches while task 1 was edited | 0 | all seven checks passed |
| Task 1 `<automated>` | 0 | 2 scenarios (2 passed), lint and full direct coverage passed |
| Task 2 `<automated>` | 0 | 4 scenarios (4 passed) |
| Task 3 `<automated>` | 0 | no output |
| Commit hook with `check:commit`, tasks 1 and 2 | 0 | passed |

After the command of task 2 I only wrapped one long comment line in `exec-result.ts`. The commit hook checked the final text.

## Commits

- `f101d0af` fix(hooks): stop a skill's once prompt hook after its first approval
- `db368be8` fix(hooks): end a once prompt hook on an impossible stop condition
- `6048354f` docs(hooks): record how Claude Code treats once in a skill

## Deviations from Plan

1. **The research table claims more than was run.** Table 1a of `17-RESEARCH.md` gives 5 runs without `once` for the rows with no matcher and with `""`, `"*"`, `"Ba.*"` and `"Bash|Read"`. The run logs hold only the `prompt` hook with no matcher (5). For `UserPromptSubmit` they hold only `prompt` (4). The evidence page says "not run" for the other cells. All other numbers match the logs.
2. **The later run is called `o1` on the page.** The name that the research uses is the name of the temporary folder.
3. **No new row for an impossible `PreToolUse` answer.** An existing case covers it.

Visible to a user, for `docs/hooks-compatibility.md`: only what D-RG17-07 says. A skill's `prompt` hook honors `once` whatever its matcher is. `ok: true` spends it, and so does `impossible: true` on `Stop`. A denial, a failed check and an unreadable reply keep it.

## Not run here

The `builtin` profile of the two scenarios, the whole cucumber suite and `npm run check`. The coordinator runs them after the merge.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-17-01 is mitigated and proven by S1. T-17-02 is mitigated: only the two named answers carry the mark. T-17-SC holds: nothing was installed or updated. The optional peers were copied from the coordinator's checkout.

## Self-Check: PASSED

The six changed files exist, and the three commits are ancestors of HEAD.
