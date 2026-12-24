---
phase: 04-subagent-hooks
plan: 04
subsystem: hooks
status: complete
tags: [hooks, pi-subagents, subagent-start, before-agent-start, cucumber]
requires:
  - phase: 04-03
    provides: SubagentStart in BUCKET_A_EVENTS, translateSubagentStart, the name matcher rule, and failureNotices for the event
provides:
  - runtime.markSubagentStarted, the once-per-session SubagentStart claim, cleared on a bridge load
  - bridges/hooks/subagent-start.ts (runSubagentStart, SubagentStart), shared by the background and foreground lanes
  - the background-child lane in createBeforeAgentStartHandler, whose SubagentStart part goes first in the hidden hook context message
  - hookContextPart labels for SubagentStart
  - the real-child harness option extraHooks and the first request's user texts (firstUserTexts)
affects: [04-05, 04-06, 04-08, 04-09, 04-11]
tech-stack:
  added: []
  patterns:
    - "A lane that runs an event outside CompositeDispatchEvent calls collectBucketOutcomes with its own matcher predicate, then shows its notices through failureNotices and showHookNotice"
    - "A once-per-session claim is taken synchronously before the handler's first await, so an overlapping run start finds it taken"
key-files:
  created:
    - extensions/pi-claude-marketplace/bridges/hooks/subagent-start.ts
    - test/bridges/hooks/subagent-start.test.ts
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/runtime.ts
    - extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts
    - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
    - test/bridges/hooks/runtime.test.ts
    - test/bridges/hooks/event-adapters.test.ts
    - test/bridges/hooks/event-router.test.ts
    - features/lib/real-subagent-child.ts
    - features/step_definitions/plugin/subagent-hooks.steps.ts
    - features/support/world.ts
    - features/plugin/subagent-child.feature
key-decisions:
  - "SubagentStart runs once per child session per bridge load, claimed before the first await of before_agent_start; a run that a rewake started takes no claim (HEVT-05, D-RG4-04)"
  - "The exit 2 stderr of a SubagentStart hook shows as `SubagentStart:<agent_type> hook error: [<command>]: <stderr>`, as Claude Code's docs say; a JSON block decision and continue false are ignored with one debug line"
  - "The SubagentStart lane tests each matcher with matcherFiresOnCommandName on agent_type and does not read the MATCHED_NAME_FIELDS table, which only entryFires reads"
requirements-completed: [HEVT-05, HEVT-07, HEVT-08]
duration: 47min
completed: 2026-12-16
actuals:
  tokens: 13325
  tasks: 2
  commits: 2
plan_head_before: 345865402d8330b669921a6bc7a04d2345d90784
plan_head_after: becf7c6f064165c48702eed2f8d1a6b14b6b16d5
coverage:
  - id: D1
    description: "A background child of pi-subagents runs its plugin's SubagentStart hooks once, at its first run start, with agent_id (its own session id) and agent_type (<plugin>:<agent>), and the hooks' additionalContext reaches the child's first request"
    requirement: HEVT-05
    verification:
      - kind: other
        ref: "features/plugin/subagent-child.feature#A real background child runs SubagentStart once and its context reaches its first request"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/event-router.test.ts#HEVT-05: a known child's first run start runs SubagentStart, whose context goes first in the run's message"
        status: pass
    human_judgment: false
  - id: D2
    description: "A later run start of the same child session (a follow-up, a Stop continuation, or a rewake) runs no second SubagentStart, and two overlapping run starts claim it once"
    requirement: HEVT-05
    verification:
      - kind: unit
        ref: "test/bridges/hooks/event-router.test.ts#HEVT-05: a later run start of the same child session from ${title} runs no second SubagentStart"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/event-router.test.ts#HEVT-05: two run starts that overlap claim the child's SubagentStart once"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/runtime.test.ts#HEVT-05: claims the SubagentStart run once for each session"
        status: pass
    human_judgment: false
  - id: D3
    description: "A child whose identity is unknown and the main session run no SubagentStart; two children in two sessions each run it once"
    requirement: HEVT-07
    verification:
      - kind: unit
        ref: "test/bridges/hooks/event-router.test.ts#HEVT-05: a child whose identity is unknown runs no SubagentStart"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/event-router.test.ts#HEVT-07: a main session runs no SubagentStart"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/event-router.test.ts#HEVT-07: two children in two sessions each run SubagentStart once, with their own ids"
        status: pass
    human_judgment: false
  - id: D4
    description: "The matcher of a SubagentStart group is tested against the child's agent_type; a group that names another agent does not run"
    requirement: HEVT-08
    verification:
      - kind: unit
        ref: "test/bridges/hooks/subagent-start.test.ts#HEVT-08: runs the groups whose matcher fires on the agent type, with the child's two fields"
        status: pass
      - kind: other
        ref: "features/plugin/subagent-child.feature#A real background child runs SubagentStart once and its context reaches its first request"
        status: pass
    human_judgment: false
  - id: D5
    description: "The hidden message holds the SubagentStart, PostModelSwitch, and UserPromptSubmit parts in that order; a hook that exits 2, blocks, or fails adds no part and the run still starts"
    requirement: HEVT-05
    verification:
      - kind: unit
        ref: "test/bridges/hooks/event-router.test.ts#HEVT-05: the run's message holds the SubagentStart, PostModelSwitch, and UserPromptSubmit parts in that order"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/event-router.test.ts#HEVT-05: a SubagentStart hook that ${title} adds no part, and the run still starts with its other parts"
        status: pass
    human_judgment: false
---

# Phase 04 Plan 04: SubagentStart in a background child Summary

A pi-subagents background child now runs its plugins' `SubagentStart` hooks once, at its first run start. The hooks get `agent_id` (the child's own session id) and `agent_type` (`<plugin>:<agent>`), and their `additionalContext` is the first part of the hidden message of the child's first request.

## Performance

- **Duration:** 47 min (2026-12-16T07:12Z to 2026-12-16T07:59Z)
- **Tasks:** 2 of 2
- **Files modified:** 12 (2 created)

## What was built

- **The claim (`runtime.ts`).** `markSubagentStarted(sessionId)` answers true the first time it sees a session id and false after that. `resetChildIdentity`, which a bridge load runs, clears the claims.
- **The run (`subagent-start.ts`).** `runSubagentStart` runs the `SubagentStart` groups whose matcher fires on the child's `agent_type` (`matcherFiresOnCommandName`) through `collectBucketOutcomes`, and returns the non-empty `additionalContext` values in routing order. An empty bucket runs nothing. The stderr of an exit 2 shows as a hook error, `SubagentStart:demo:runner hook error: [<command>]: <stderr>`. A failed hook shows its failure notice (`failureNotices`). A JSON block decision and a `continue: false` change nothing and write one debug line, `SubagentStart: <n> block or stop answer(s) ignored`. A notice that fails to show writes one debug line. A stale generation gives no context and no notice.
- **The lane (`event-router.ts`).** `createBeforeAgentStartHandler` now takes the Pi API and the executor. For a child whose identity is `known`, when a rewake did not start the run, it takes the claim before its first await. It then resolves the root session (the read moved into `resolveChildRoot`, unchanged), drains the prompt parts, runs the hooks, and puts their part first: `[SubagentStart, PostModelSwitch, ...prompt parts]`. A run that rejects writes `SubagentStart: hook run failed: <message>` and gives no part, and the other parts still go out. A registration that went stale during the hooks returns nothing.
- **The label (`event-adapters.ts`).** `hookContextPart` accepts `SubagentStart`, so the part reads `SubagentStart hook additional context: <values>`.
- **The harness (`features/lib/real-subagent-child.ts`).** `extraHooks` adds hook rows to the real children's plugin. `firstUserTexts` keeps the user texts of each child's first request. The provider now reads the task marker from the last user message that holds one. A new Given step and a new Then step in `subagent-hooks.steps.ts` use them.

## Commits

| Task | Commit | Title |
| ---- | ------ | ----- |
| 1 (tracer) | 34b7712f | feat(hooks): run SubagentStart in a background child at its first run |
| 2 | becf7c6f | test(hooks): pin when a child runs SubagentStart and what it gives |

## Red evidence

The red run is in `/tmp/claude-1000/s/146450685420/scratchpad/04-04-red-task1.txt`. It ran the new scenario with the harness changes and no source change, at base commit 34586540. The scenario failed at `Then the real children's hooks record these runs in any order, and no main-session run names a child:`. The expected row `main | SubagentStart | | demo:runner | first | session file of main | main` was missing, because the child ran no `SubagentStart` (6 steps passed, 1 failed, 2 skipped, 35.7 s).

The green runs are in `/tmp/claude-1000/s/146450685420/scratchpad/04-04-green-task1.txt` and `/tmp/claude-1000/s/146450685420/scratchpad/04-04-green-task1-final.txt`.

**Scenario time and CI leg.** The new scenario takes about 37 s (36.5 s and 37.2 s in two runs). It is in `features/plugin/`, so it joins the **adapter lifecycle** leg (`features/marketplace features/plugin`). It carries the `@mcp` tag (see Deviation 1), so it also runs in the **builtin all** leg. The whole `subagent-child.feature` adapter run took 62 s (67 s wall) for 22 scenarios.

## Verification

- Task 1 `<verify>` passed, all of it. That covers the four unit files (579 tests), direct coverage of the runtime, subagent-start, event-adapters, and event-router pairs, the four greps, `npm run check:features`, the peer install, the title grep, the anchored adapter run (`1 scenario (1 passed)`), and the adapter run of `features/plugin/subagent-child.feature` (22 scenarios, 281 steps passed). After the commit, the tracer gate ran the unit files, the four coverage runs, `check:features`, and the anchored scenario again, and they passed.
- Task 2 `<verify>` passed. That covers the subagent-start and event-router unit tests (347 tests), direct coverage of both pairs, and the grep (12 lines match `HEVT-0[57]`).
- Plan `<verification>`: the two unit files passed after Task 2. The feature file passed before the Task 2 commit, and Task 2 changed only `event-router.test.ts`.
- Rule 13: `test/index.test.ts`, every test under `test/bridges/hooks/`, and the domain hooks tests passed (3235 tests).
- Both commit hooks (`npm run check:commit`) passed. The full `npm run check` is left to the orchestrator.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The new scenario carries `@mcp`**
- **Found during:** Task 1 (`npm run check:features`: "the MCP scenario carries no MCP implementation tag")
- **Issue:** the scenario reuses the real-child When step, whose text names a "stub mcp server". The feature gate counts any step that names MCP as an MCP scenario, and such a scenario needs an implementation tag. The plan expected no tag.
- **Fix:** the scenario is tagged `@mcp`, like its neighbours that use the same step. It now also runs under the builtin profile.
- **Files modified:** features/plugin/subagent-child.feature
- **Commit:** 34b7712f

**2. [Rule 1 - Bug] The harness reads the marker from the last marked user message**
- **Found during:** Task 1
- **Issue:** the plan's rule ("the first marker of the first user text that holds one") breaks the main session. Every request of the main session also holds the main control prompt's marker in its first user text, so every main request would follow that script.
- **Fix:** the provider takes the first marker of the last user message that holds a marker, and counts tool results after that message.
- **Files modified:** features/lib/real-subagent-child.ts
- **Commit:** 34b7712f

**3. [Rule 3 - Blocking] `features/support/world.ts` holds the extra hooks**
- **Found during:** Task 1
- **Issue:** the new Given step must keep its table until the When step builds the fixture. The plan's file list did not name the world.
- **Fix:** one field, `realChildExtraHooks`, with a one-line comment.
- **Files modified:** features/support/world.ts
- **Commit:** 34b7712f

**4. [Rule 2 - Missing] The exit 2 notice of SubagentStart**
- **Found during:** Task 1
- **Issue:** `failureNotices` shows only failures. Claude Code's docs say the stderr of a `SubagentStart` exit 2 shows to the user, and an exit 2 is a `block` result, not a failure.
- **Fix:** `runSubagentStart` shows each exit 2 as `hookErrorText(label, reason, command, true)`. See Questionable decisions.
- **Files modified:** extensions/pi-claude-marketplace/bridges/hooks/subagent-start.ts
- **Commit:** 34b7712f

### Other notes

- The plan's Task 1 and Task 2 unit cases were written together. Task 1 was committed with its own cases (the first run, a follow-up, the overlap, a rewake-started run, an unknown identity, the main session, a rejected run, a stale registration), and Task 2 added the others.
- A first draft of the main-session case set `PI_SUBAGENT_CHILD` after the fixture had entered a child. The case's restore order then left the variable set for later cases, and a later SessionStart case waited forever. The fixture now takes a `child` option, so that case never enters a child. Nothing of this reached a commit.
- `MATCHED_NAME_FIELDS` (04-03) was not used. `entryFires`, its only reader, is private to `dispatch.ts`. It runs only for composite dispatch, which `SubagentStart` is outside. Using the table would mean exporting a new helper for one caller. Its `SubagentStart` and `SubagentStop` rows stay unread.

**Total deviations:** 4 auto-fixed (2 blocking, 1 bug, 1 missing). **Impact:** one tag, the harness marker rule, one world field, and one notice beyond the plan.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Questionable decisions

- **An exit 2 shows its stderr.** The notice reads `SubagentStart:<agent_type> hook error: [<command>]: <stderr>`, the shape of the other hook errors. The docs say Claude Code shows the stderr to the user, but the probe did not check the wording. The other option is to show nothing and write a debug line.
- **A JSON block or a `continue: false` is ignored with a debug line.** `SubagentStart` cannot stop a child upstream. A `block` that also holds `additionalContext` still adds its context, because `contextValues` reads every result.
- **The claim is spent even when the run gives nothing.** If the registration goes stale during the root read, or the hook run rejects, the session does not run `SubagentStart` again. Claude Code runs it once per child. The other option is to give the claim back on those paths.
- **A run that a rewake started takes no claim.** That run runs no hooks, and the next run start runs them. A child's first run is not a rewake in practice, so this only matters in a test.
- **The rejected-run debug line names no session id.** The threat model (T-04-19) allows the session id. The brief limits debug lines to a path, a tool call id, or a failure class, and no other hooks debug line names a session id, so I left it out.
- **The scenario carries `@mcp`** (Deviation 1), so it runs in two CI legs and adds about 37 s to each.

## Self-Check: PASSED

- Files exist: extensions/pi-claude-marketplace/bridges/hooks/subagent-start.ts, test/bridges/hooks/subagent-start.test.ts.
- Commits exist on the branch: 34b7712f, becf7c6f.
- `commits: 2` is `git rev-list --count 34586540..becf7c6f`.
