---
phase: 04-subagent-hooks
plan: 02
subsystem: hooks
status: complete
tags: [hooks, pi-subagents, agent, matcher, if-field, cucumber]
requires:
  - phase: 04-01
    provides: the source proof, the one-child classifier, AGENT_TOOL_NAME, and McpToolIdentity.agentCall
provides:
  - Agent and Task in a tool matcher's exact list map to the AGENT_TOOL_NAME literal (AGENT_MATCHER_NAMES in matcher.ts)
  - the Agent arm of matcherFiresOnToolEvent, gated on McpToolIdentity.agentCall; a regex is tested against Agent and Task for an Agent call
  - the agent-call and no-call kinds of IfPredicate
  - the cucumber projection of a failed subagent result keeps a PreToolUse block reason
affects: [04-09, 04-10, 04-11]
tech-stack:
  added: []
  patterns:
    - "A matcher name that Pi has no tool for maps to a literal that dispatch compares only with a fact on the identity, never with the tool name"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/components/hooks/matcher.ts
    - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
    - extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts
    - features/hook/agent-tool.feature
    - features/hook/configuration.feature
    - features/lib/upstream/subagents.ts
    - test/domain/components/hooks/matcher.test.ts
    - test/domain/components/hooks/partition.test.ts
    - test/bridges/hooks/dispatch.test.ts
    - test/bridges/hooks/if-field/index.test.ts
key-decisions:
  - "The two names live in one export, AGENT_MATCHER_NAMES in matcher.ts, which the matcher, the dispatch regex arm, and the if compiler share (D-RG4-01)"
  - "An if of Agent(<x>) selects no call only when <x> is not exactly *; Agent( * ) with spaces selects no call (D-RG4-01)"
requirements-completed: [HMAT-02, HMAT-01, HMAT-03]
duration: 33min
completed: 2026-12-16
actuals:
  tokens: 5900
  tasks: 2
  commits: 2
plan_head_before: 35675184db91de9db45ab3b8f838e8033193dc68
plan_head_after: 11f6f7cd7d7131a8d8d6646252c46f32cb4b92c2
coverage:
  - id: D1
    description: "A tool matcher that names Agent or Task selects an Agent call, and only an Agent call"
    requirement: HMAT-02
    verification:
      - kind: unit
        ref: "test/bridges/hooks/dispatch.test.ts#tool matchers on Agent calls (HMAT-02, D-RG4-01)"
        status: pass
      - kind: unit
        ref: "test/domain/components/hooks/matcher.test.ts#HMAT-02: maps Agent to the Agent literal"
        status: pass
      - kind: other
        ref: "features/hook/agent-tool.feature#A PreToolUse hook whose matcher names Task blocks an Agent call"
        status: pass
      - kind: other
        ref: "features/hook/agent-tool.feature#A foreign subagent tool keeps its own name, input, and result in the tool hooks"
        status: pass
    human_judgment: false
  - id: D2
    description: "A plugin whose only hook guards Agent installs without --partial"
    requirement: HMAT-02
    verification:
      - kind: unit
        ref: "test/domain/components/hooks/partition.test.ts#HMAT-02: keeps a tool group that names Agent or Task and drops one that names agent"
        status: pass
      - kind: other
        ref: "features/hook/configuration.feature#A plugin whose only hook guards the Agent tool installs without --partial"
        status: pass
    human_judgment: false
  - id: D3
    description: "An if that names Agent or Task selects an Agent call only with * or no argument, and no other tool"
    requirement: HMAT-02
    verification:
      - kind: unit
        ref: "test/bridges/hooks/if-field/index.test.ts#D-RG4-01 cases"
        status: pass
      - kind: other
        ref: "features/hook/agent-tool.feature#An if of Agent(*) runs on an Agent call and an if that names an agent runs on none"
        status: pass
    human_judgment: false
---

# Phase 4 Plan 02: Agent and Task in Matchers and `if` Summary

A plugin hook whose tool matcher names `Agent` or `Task` now installs without --partial and runs on a call of pi-subagents' own `subagent` tool that starts one child, as Claude Code 2.1.347 does. An `if` that names `Agent` or `Task` no longer falls open on every tool: a bare name or `(*)` selects an Agent call, and any other argument selects no call.

## Performance

- **Duration:** 33 min (2026-12-16T05:02:42Z to 2026-12-16T05:35:03Z)
- **Tasks:** 2 of 2
- **Files modified:** 10

## What was built

- **Matcher (HMAT-02, D-RG4-01).** `classifyAlternative` maps the exact, case-sensitive members `Agent` and `Task` to the literal `AGENT_TOOL_NAME`, before the native lookup. `agent`, `task`, and `Tas` stay unmapped, so their group is still dropped as an unmapped tool. The partition needed no change.
- **Dispatch.** In `matcherFiresOnToolEvent`, the `Agent` literal fires only when the identity has `agentCall: true`. It never goes through `toolLiteralNames`, so a foreign tool registered as `Agent` does not fire it. For an Agent call, a regex is tested against `Agent` and against `Task`. Every other identity keeps the existing test.
- **`if` (D-RG4-01).** `IfPredicate` has two new kinds. `agent-call` comes from a bare `Agent` or `Task` and from `Agent(*)` or `Task(*)`, and fires only for an Agent call. `no-call` comes from `Agent(<x>)` or `Task(<x>)` with any other argument, and never fires. On a tool-less event, `Agent` still compiles to `tool-less-event`.
- **Shared names.** `AGENT_MATCHER_NAMES` in `matcher.ts` holds the two names. The matcher, the dispatch regex arm, and the `if` compiler all read it.

## Commits

| Task | Commit | Title |
| ---- | ------ | ----- |
| 1 (tracer) | ed3c8ee2 | feat(hooks): let a tool matcher that names Agent or Task select Agent |
| 2 | 11f6f7cd | feat(hooks): select only Agent calls with an if that names Agent |

## Red evidence

Each output is in the scratch directory `/tmp/claude-1000/s/146450685420/scratchpad/`.

- **Task 1** (`/tmp/claude-1000/s/146450685420/scratchpad/04-02-red-task1.txt`, at base commit 35675184):
  - "A PreToolUse hook whose matcher names Task blocks an Agent call" failed at `Given the user has run "/claude:plugin install demo@fixtures --scope user"`. The plugin was `partially-available` with the hint `partial-install`.
  - "A plugin whose only hook guards the Agent tool installs without --partial" failed at `Then the result has these fields:`. The severity was `error`, `needs reload` was `false`, and the summary read `A plugin operation has failed.`
  - "A foreign subagent tool keeps its own name, input, and result in the tool hooks" (extended with a denying `Agent` guard) failed at the install Given, with the same `partially-available` status.
- **Task 2** (`/tmp/claude-1000/s/146450685420/scratchpad/04-02-red-task2.txt`, at the Task 1 commit): "An if of Agent(*) runs on an Agent call and an if that names an agent runs on none" failed at `Then the hooks record these runs:`. The hook `named` ran too, because `Agent(demo:reviewer)` fell open.

## Verification

- Task 1 `<verify>`: passed, all of it. That covers the three unit files, direct coverage of the matcher, partition, and dispatch pairs, the two greps, `check:features`, the peer install, the title greps, the three anchored adapter runs (each `1 scenario (1 passed)`), and the adapter run of `agent-tool.feature`, `configuration.feature`, `matchers.feature`, and `tool-use.feature` (101 scenarios passed). The tracer gate re-ran the whole block after the commit, and it passed again (101 scenarios).
- Task 2 `<verify>`: passed. That covers the if-field and dispatch unit tests, direct coverage of the if-field pair, the two greps, `check:features`, the peer install, the title grep, the anchored run, and the adapter run of `agent-tool.feature`, `tool-use.feature`, `mcp-tool-names.feature`, and `configuration.feature` (104 scenarios passed).
- Plan `<verification>`: the matcher, dispatch, and if-field unit files passed (462 tests), and `test:cucumber:profile --profile adapter features/hook` passed 411 scenarios (5596 steps).
- Rule 13: `test/index.test.ts` passed, as did the tests of every module that imports a changed module: `model-switch`, `event-router`, `settle`, `claude-model-names`, `domain/components/hooks`, `dispatch-exec`, `event-adapters`, `handler-router`, `routing-state`, and the architecture tests `hooks-dispatch`, `hooks-foundation`, and `hooks-if-field`.
- Both commit hooks (`npm run check:commit`) passed. The full `npm run check` is left to the orchestrator.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The cucumber projection hid the block reason of a subagent call**
- **Found during:** Task 1
- **Issue:** `projectSubagentResult` in `features/lib/upstream/subagents.ts` reduces every failed `subagent` result to `error`, so the model-calls table could only state `subagent failed: error`. The plan wants the scenario to read `PreToolUse:Agent hook error: no review`. A wrong reason would have passed.
- **Fix:** A failed result whose text starts with `PreToolUse:<tool> hook error: ` is kept whole. The extension writes that text, so it is a fact the extension owns. No existing scenario has a failed subagent result of this shape.
- **Files modified:** features/lib/upstream/subagents.ts
- **Commit:** ed3c8ee2

**2. [Rule 3 - Blocking] Import order in matcher.ts**
- **Found during:** Task 1 (the first commit attempt failed in the hook on `import-x/order`)
- **Fix:** `eslint --fix` added the blank line between import groups. The commit was made again.
- **Files modified:** extensions/pi-claude-marketplace/domain/components/hooks/matcher.ts
- **Commit:** ed3c8ee2

### Other notes

- The plan says the `Task` names live in `matcher.ts` and in the dispatch regex arm. They are one export, `AGENT_MATCHER_NAMES`, which the `if` compiler also reads, so the two names cannot drift apart.
- No existing if-field case expected `Agent(...)` to fall open, so no case changed. The "dispatches all seven predicate arms" case now covers nine arms.
- The block scenario runs pi-subagents with no tool allowlist, as the plan words it. The 04-01 scenarios use the allowlist.

**Total deviations:** 2 auto-fixed (both blocking). **Impact:** a harness change of 7 lines that makes the block reason visible; no change to production behavior beyond the plan.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Questionable decisions

- **`Agent( * )` selects no call.** The argument must be exactly `*`, with no trim. Claude Code was probed only with `Agent(*)`. The other option is to trim the argument first, so that the spaced form selects every Agent call.
- **A lowercase `if` of `agent` or `task` still falls open on every tool.** The plan makes the matcher members case-sensitive and says nothing about a lowercase `if`. I left the existing fall-open rule for an unrecognized shape. The other option is a `no-call` predicate for those spellings.
- **The cucumber projection keeps a hook block reason whole.** The harness keeps only facts this extension owns, and the reason text is one of them. A maintainer may prefer a narrower rule, for example only the reason of an `Agent` block.

## Self-Check: PASSED

- Commits exist on the branch: ed3c8ee2, 11f6f7cd.
- Red outputs exist: /tmp/claude-1000/s/146450685420/scratchpad/04-02-red-task1.txt and /tmp/claude-1000/s/146450685420/scratchpad/04-02-red-task2.txt.
- Every modified file is in a commit, and `git status --short` was clean before this summary.
