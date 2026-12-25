---
phase: 04-subagent-hooks
plan: 07
subsystem: hooks
status: complete
tags: [hooks, pi-subagents, workflow, subagent-launch, agent-tool, pre-tool-use, cucumber]
requires:
  - phase: 04-06
    provides: the foreground child observer, whose own call check leaves subagent_launch out
  - phase: 04-01
    provides: the source proof, the Agent view of a subagent call, and decodeAgentToolInput
provides:
  - the launch value of hookAgentCall, set for a source-proved subagent_launch call
  - agentTool proves subagent_launch with the same source proof and per-path cache as subagent
  - SUBAGENT_LAUNCH_TOOL_NAME, exported from mcp-tool-view.ts
  - no PostToolUse or PostToolUseFailure hook for the result of a proved launch call
  - the launch arm of decodeAgentToolInput (only a fresh launch's prompt is applied)
  - harness steps that write pi-subagents' settings before pi starts (foreground workflow children, with or without workflow scripts), and a step that no model call holds a user text
affects: [04-08, 04-11]
tech-stack:
  added: []
  patterns:
    - "A tool event gets its Agent view from its name and input first; only a call that can start one child awaits the source proof"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-view.ts
    - extensions/pi-claude-marketplace/bridges/hooks/payloads/tool-event-facts.ts
    - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
    - extensions/pi-claude-marketplace/bridges/hooks/tool-input-agent.ts
    - extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts
    - test/bridges/hooks/mcp-tool-view.test.ts
    - test/bridges/hooks/payloads/tool-event-facts.test.ts
    - test/bridges/hooks/dispatch.test.ts
    - test/bridges/hooks/tool-input-agent.test.ts
    - test/bridges/hooks/event-adapters.test.ts
    - test/bridges/hooks/subagent-lifecycle.test.ts
    - features/step_definitions/companion.steps.ts
    - features/step_definitions/model.steps.ts
    - features/hook/agent-tool.feature
key-decisions:
  - "Each source-proved subagent_launch call is an Agent call for PreToolUse, with hookAgentCall launch; its result runs no PostToolUse or PostToolUseFailure hook (HMAT-03, D-RG4-02)"
  - "A launch rewrite may change only prompt, and only for a launch with no resume; any other change shows `PreToolUse:Agent ignored input rewrite (field)` (HMAT-03)"
requirements-completed: [HMAT-03, HMAT-01]
duration: 28min
completed: 2026-12-16
actuals:
  tokens: 13645
  tasks: 2
  commits: 2
plan_head_before: f19fedf907ec8a08ad3f8521bc42c11ed8f7a13f
plan_head_after: 44e6f42ad44d87f6523aad07d44fa605f4be9039
coverage:
  - id: D1
    description: "A PreToolUse block on Agent stops a workflow child before it starts, under a tool allowlist that lists subagent and subagent_launch"
    requirement: HMAT-03
    verification:
      - kind: other
        ref: "features/hook/agent-tool.feature#A PreToolUse hook on Agent stops a workflow child under a tool allowlist that lists subagent_launch"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/dispatch.test.ts#gives a PreToolUse hook pi-subagents' own subagent_launch call as an Agent launch, sharing Pi's input (HMAT-03)"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/mcp-tool-view.test.ts#answers ${own} for the subagent_launch tool from the source proof of its path, after one tool read (D-RG4-02)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A PreToolUse block on Agent stops a tasks child and a chain child before they start"
    requirement: HMAT-03
    verification:
      - kind: other
        ref: "features/hook/agent-tool.feature#A PreToolUse hook on Agent stops a tasks child and a chain child before they start"
        status: pass
    human_judgment: false
  - id: D3
    description: "Two launch calls of one workflow give two PreToolUse Agent runs in delivery order; the outer workflow call keeps the name subagent and its raw input"
    requirement: HMAT-03
    verification:
      - kind: unit
        ref: "test/bridges/hooks/dispatch.test.ts#gives two launch calls of one workflow two PreToolUse Agent runs in the order Pi delivers them (HMAT-03)"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/dispatch.test.ts#keeps the name subagent and the input of a workflow call and asks nothing about the tool's source (D-RG4-02)"
        status: pass
    human_judgment: false
  - id: D4
    description: "A launch call runs no PostToolUse and no PostToolUseFailure hook, and the foreground observer records no launch call"
    requirement: HMAT-03
    verification:
      - kind: unit
        ref: "test/bridges/hooks/dispatch.test.ts#runs no ${PostToolUse|PostToolUseFailure} hook for the result of pi-subagents' own subagent_launch call (D-RG4-02)"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/subagent-lifecycle.test.ts#D-RG4-02: a result of pi-subagents' own subagent_launch call runs nothing and gives no fact"
        status: pass
    human_judgment: false
  - id: D5
    description: "A hook's rewrite of prompt reaches a fresh launch's child; other launch rewrites, and any rewrite of a resume launch, show the ignored-rewrite notice"
    requirement: HMAT-01
    verification:
      - kind: other
        ref: "features/hook/agent-tool.feature#A PreToolUse hook rewrites the task of a workflow child"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/tool-input-agent.test.ts#ignores a launch rewrite with ${label} as ${category} (HMAT-03)"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/event-adapters.test.ts#ignores ${label} with the notice and keeps the input (HMAT-03)"
        status: pass
    human_judgment: false
---

# Phase 04 Plan 07: Agent guards on workflow children Summary

pi-subagents calls its `subagent_launch` tool before it starts each child of a workflow, a `tasks` call, or a `chain` call. When the tool source proves that call is pi-subagents' own, PreToolUse hooks now see it as Claude Code's `Agent` call. A block stops that child before it starts, and a new `prompt` reaches it. Any other rewrite of a launch is refused with the existing notice.

## Performance

- **Duration:** about 28 min (2026-12-16T10:59Z to 2026-12-16T11:28Z)
- **Tasks:** 2 of 2
- **Files:** 0 created, 14 modified

## What was built

- **The source proof (`mcp-tool-view.ts`).** `agentTool` now reads Pi's tool list for `subagent_launch` as well as `subagent`, and asks the same source proof, so one package read serves both tools. The module exports `SUBAGENT_LAUNCH_TOOL_NAME`.
- **The launch fact (`payloads/tool-event-facts.ts`).** `hookAgentCall` takes `"single"` or `"launch"`. It adds no stdin member.
- **Dispatch (`dispatch.ts`).** `agentToolCheck` asks the source proof for a `subagent_launch` call whatever its input, and for a `subagent` call only when its input starts one child. Every other tool event still gets no promise, so its hooks start with no wait. `toolEventView` names a proved call `Agent` and sets `hookAgentCall` to `launch` or `single`. The Agent input of a launch comes from its `task`, `agent`, `async`, and `model`, as for a single call. The tool-result handler returns before PostToolUse and PostToolUseFailure for a proved launch. The outer `subagent` call of a workflow keeps its name and raw input. A foreign `subagent_launch` keeps its name and gets its PostToolUse hook.
- **The launch rewrite (`tool-input-agent.ts`, `event-adapters.ts`).** `decodeAgentToolInput` takes the call kind. For a launch, after the shape, key, and type checks, the rewrite may differ from the launch's Claude form only in `prompt`, and only when the launch holds no `resume`. The accepted input replaces only `task`. Every other difference is ignored as `field`. A launch may name no agent, so its rewrite may leave `subagent_type` out. `adaptToolCallMutation` passes the event's `hookAgentCall`.
- **The observer.** The foreground child lifecycle of 04-06 checks the tool name `subagent` itself, so it records no launch call. Two unit cases now pin that.
- **Harness.** `companion.steps.ts` has two Given steps that write pi-subagents' settings file (`<agent dir>/extensions/subagent/config.json`, as `features/lib/real-subagent-child.ts` writes it) before pi starts: `asyncByDefault: false`, and the same with `disabledFeatures: ["workflow-scripts"]`. The release removes the file. `model.steps.ts` has the Then step `no model call holds a user message containing {string}`.
- **Scenarios (`features/hook/agent-tool.feature`).** Three new scenarios, all under the adapter profile with no MCP tag:
  - "A PreToolUse hook on Agent stops a workflow child under a tool allowlist that lists subagent_launch". Its allowlist step is `Given pi runs with the scripted model, the tool allowlist "read,bash,subagent,subagent_launch", and these companions:`. The hooks record `watch` on `subagent` with the raw workflow input, then `guard` on `Agent` with `{"prompt":"Review the README.","subagent_type":"demo:reviewer"}`. No model call holds `Review the README.` in a user message.
  - "A PreToolUse hook rewrites the task of a workflow child". The child's model call holds `task Review the LICENSE.`, and no model call holds `Review the README.` in a user message.
  - "A PreToolUse hook on Agent stops a tasks child and a chain child before they start". The hooks record `watch` on the `tasks` call, `guard` on its child, `watch` on the `chain` call, and `guard` on its child. No model call holds either task. Both forms passed `subagent_launch`, so neither becomes a named gap.
  - No scenario pins the refused launch's tool result or the outer workflow result.

## Commits

| Task | Commit | Title |
| ---- | ------ | ----- |
| 1 (tracer) | 3c9e295e | feat(hooks): run Agent guards on each workflow child before it starts |
| 2 | 44e6f42a | feat(hooks): refuse a workflow child rewrite other than a new task |

## Red evidence

**Task 1.** `/tmp/claude-1000/s/146450685420/scratchpad/04-07-red-task1.txt`: the three scenarios and the new harness steps, with the source at f19fedf9 (3 scenarios failed, 49 steps, 36.4 s):

- The allowlist scenario failed at `When the user prompts "Ask the reviewer to check the README."` with "the model was called past the end of its script" (`call 3`): the workflow child started and took a model call.
- The rewrite scenario failed at `Then the model call 2 receives these messages:`: the child got `task Review the README.`, not `task Review the LICENSE.`.
- The `tasks` and `chain` scenario failed at its When step with `call 4` and `call 5` past the script: both children started.

Green: `/tmp/claude-1000/s/146450685420/scratchpad/04-07-green1.txt` (3 scenarios, 49 steps passed, 36.4 s). After the red run, only the table alignment and the feature description changed.

**Task 2.** `/tmp/claude-1000/s/146450685420/scratchpad/04-07-red-task2.txt`: the new decode cases with the Task 1 source. Six failed. One is "ignores a launch rewrite with another agent as field (HMAT-03)": the Task 1 code accepted the rewrite and gave `agent: 'demo:linter'`. `/tmp/claude-1000/s/146450685420/scratchpad/04-07-red-task2-adapters.txt`: both new adapter cases failed, because no notice showed and the input changed.

## Verification

- Task 1 `<verify>` passed, all of it: the four unit files and the lifecycle file (600 tests), direct coverage of the mcp-tool-view, tool-event-facts, dispatch, event-adapters, and subagent-lifecycle pairs, the three greps, `npm run check:features`, the peer install, the four title greps, the three anchored runs (`1 scenario (1 passed)` each), and the adapter run of `agent-tool.feature` (9 scenarios, 133 steps). Output: `/tmp/claude-1000/s/146450685420/scratchpad/04-07-verify-task1a.txt` and `04-07-verify-task1b.txt` in the same directory.
- Task 2 `<verify>` passed: the tool-input-agent and event-adapters unit files (198 tests), direct coverage of both pairs, the `resume` grep, the peer install, and the adapter run of `agent-tool.feature` with `tool-use.feature` (78 scenarios, 1179 steps, 1m 9s). Output: `/tmp/claude-1000/s/146450685420/scratchpad/04-07-verify-task2.txt`.
- Plan `<verification>`: `dispatch.test.ts` with `tool-input-agent.test.ts` (376 tests) passed on the final tree. The adapter run of `agent-tool.feature` passed in both verify blocks.
- Rule 13: `test/index.test.ts`, `event-router`, `model-switch`, the three tool payload tests, `settle`, `subagent-start`, `tool-result-agent`, `tool-input-agent`, and the hooks `index` test passed after Task 1 (675 tests). The importers of `tool-input-agent.ts` and `event-adapters.ts`, `test/integration/hooks-result-boundary.test.ts` included, passed after Task 2 (204 tests). `npx fallow dupes` exited 0 after each task.
- Commit hooks: Task 1 passed `check:commit` on the first attempt. Task 2's first attempt failed in fallow (see Deviation 4). The second attempt passed.
- Load: `uptime` showed load averages near 4 at the end. No run timed out.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `event-adapters.ts` did not change in Task 1**
- **Found during:** Task 1
- **Issue:** `adaptToolCallMutation` already decodes an Agent rewrite with `decodeAgentToolInput` for any event with `hookAgentCall`, so a launch rewrite was decoded with no source change.
- **Fix:** Task 1 adds a unit case for a launch rewrite of `prompt` only. The source changes in Task 2, where it passes the call kind.
- **Files modified:** test/bridges/hooks/event-adapters.test.ts
- **Commit:** 3c9e295e

**2. [Rule 2 - Missing] The lifecycle test gained two launch cases**
- **Found during:** Task 1
- **Issue:** `subagent-lifecycle.ts` classifies each call itself (04-06, Deviation 1), so "the lifecycle records no launch call" needs its own proof. The plan did not name the test file.
- **Fix:** one `onUpdate` case and one `beforeToolResult` case, with a tool check that proves both tools.
- **Files modified:** test/bridges/hooks/subagent-lifecycle.test.ts
- **Commit:** 3c9e295e

**3. [Rule 3 - Blocking] The constant `SUBAGENT_LAUNCH_TOOL_NAME` lives in `mcp-tool-view.ts`**
- **Found during:** Task 1
- **Issue:** the plan's grep needs the literal `"subagent_launch"` in `mcp-tool-view.ts`, and `dispatch.ts` needs the name too.
- **Fix:** `mcp-tool-view.ts` exports the constant, and `dispatch.ts` imports it. `domain/components/hooks/agent-call.ts` did not change.
- **Commit:** 3c9e295e

**4. [Rule 1 - Bug] fallow found a private type leak in Task 2**
- **Found during:** Task 2 commit
- **Issue:** the exported `decodeAgentToolInput` named the module's private alias `AgentCallKind`, and `fallow dead-code` failed the hook.
- **Fix:** the exported signature spells the type as `NonNullable<HookToolFacts["hookAgentCall"]>`. No commit was made by the failed attempt.
- **Files modified:** extensions/pi-claude-marketplace/bridges/hooks/tool-input-agent.ts
- **Commit:** 44e6f42a

**5. [Rule 3 - Blocking] The scenarios record the outer call with a `^subagent$` matcher**
- **Found during:** Task 1
- **Issue:** the plan's tables list one `subagent` run and one `guard` run per child. A `*` hook would also run on each launch, at the same time as `guard`, and two hooks of one event append their lines in any order.
- **Fix:** the recording hook `watch` has the regular expression matcher `^subagent$`. An Agent call tests a regular expression against `Agent` and `Task` only, so `watch` runs only on the outer call. The tables then list the runs in order.
- **Files modified:** features/hook/agent-tool.feature
- **Commit:** 3c9e295e

**Total deviations:** 5 auto-fixed (3 blocking, 1 missing piece, 1 bug). **Impact:** one test file the plan did not name, one exported constant in the view module, one type spelling, and one hook matcher in the scenarios.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Questionable decisions

- **The tracer gate reused the verify run.** Task 1's `<verify>` ran in full on the tree that was then committed. The commit hook passed and changed no file, so the gate did not run it a second time.
- **A launch rewrite with a value of the wrong type shows `(value)` first.** The type checks run before the launch rule, as the plan says. So `subagent_type: 5` gives `value`, and `subagent_type: "demo:linter"` gives `field`. The other option was `field` for every change of a launch.
- **A launch rewrite may leave out `subagent_type` only when the launch names no agent.** pi-subagents' launch input has `agent` as optional. When the launch names an agent, a rewrite that leaves it out differs from the launch and shows `(field)`. The same holds for `run_in_background` and `model`.
- **`description` does not count as a change of a fresh launch.** It is dropped, as for a single call. For a launch that holds `resume`, a rewrite that only adds `description` still shows the notice, because any rewrite that is not equal to the input counts as a change there.
- **`resume` counts by its key.** A launch input with the key `resume`, whatever its value, takes no rewrite.
- **The negative model step does not mark the turn as compared.** It states only an absence. Each new scenario also has a step that compares the whole turn: the hooks runs table, or the child's model call.
- **The rewrite scenario pins only the child's call.** The outer workflow result is not pinned, because its text is on the probe's "Not verified" list.

## Self-Check: PASSED

- Files exist: every path in key-files.
- Commits exist on the branch: 3c9e295e, 44e6f42a.
- `commits: 2` is `git rev-list --count f19fedf9..44e6f42a`.
