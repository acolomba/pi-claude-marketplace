---
phase: 04-subagent-hooks
plan: 05
subsystem: hooks
status: complete
tags: [hooks, pi-subagents, subagent-stop, stop-failure, agent-before-settle, cucumber]
requires:
  - phase: 04-04
    provides: the SubagentStart lane, the child identity in the hooks runtime, and the real-child harness option extraHooks
provides:
  - settle.ts StopLane, the SubagentStop lane of the one stop path (bucket, matcher on agent_type, stdin, context label, notice label)
  - event-router.ts stopLaneOf, which picks the Stop lane, the SubagentStop lane, or none at agent_before_settle
  - the child policy StopFailure dispatch, and agent_type and agent_id in the StopFailure stdin of a child
  - the real-child harness options lastUserTexts and the `final model call` column (an HTTP 400 answer)
affects: [04-06, 04-08, 04-09, 04-11]
tech-stack:
  added: []
  patterns:
    - "One stop path with a lane parameter: the SubagentStop lane shares the block, the cap of 8, stop_hook_active, the continuation entry, and the held stop notice with Stop"
    - "The runtime holds the full stop notice text, so the agent_settled handler shows it with the label of the lane that held it"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/settle.ts
    - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
    - extensions/pi-claude-marketplace/bridges/hooks/runtime.ts
    - extensions/pi-claude-marketplace/bridges/hooks/payloads/stop-failure.ts
    - test/bridges/hooks/settle.test.ts
    - test/bridges/hooks/event-router.test.ts
    - test/bridges/hooks/payloads/stop-failure.test.ts
    - features/lib/real-subagent-child.ts
    - features/step_definitions/plugin/subagent-hooks.steps.ts
    - features/plugin/subagent-child.feature
key-decisions:
  - "A child whose identity is known runs SubagentStop at agent_before_settle on a stop ending, with agent_id (its own session id), agent_type, and agent_transcript_path (its own session file, left out when it has none); a main session runs Stop; any other child runs neither (HEVT-06, D-RG4-04)"
  - "The SubagentStop lane shares the Stop path: a block sends `Stop hook feedback:\\n<reason>`, additionalContext sends `SubagentStop hook additional context: <text>`, and the eighth continuation is the last"
  - "A pi-subagents child runs StopFailure with agent_type and agent_id, and runs no SubagentStop on an error or length ending (HEVT-07)"
requirements-completed: [HEVT-06, HEVT-07, HEVT-08]
duration: 29min
completed: 2026-12-16
actuals:
  tokens: 17376
  tasks: 2
  commits: 2
plan_head_before: 34e60ffdbc5cce2093e1f12297331ee7f2b6841c
plan_head_after: 280c83923a0453f95181e4b92dbb73976b27b9ad
coverage:
  - id: D1
    description: "A background child runs its plugin's SubagentStop hooks when its run settles, with agent_id, agent_type, stop_hook_active, last_assistant_message, and agent_transcript_path; a block continues the child for one more turn"
    requirement: HEVT-06
    verification:
      - kind: other
        ref: "features/plugin/subagent-child.feature#A real background child runs SubagentStart once, gets its context, and a SubagentStop block runs it once more"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/event-router.test.ts#HEVT-06: a known child's stop boundary runs SubagentStop as itself with ${title}, and no Stop hook"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/settle.test.ts#HEVT-06: a SubagentStop block and context continue the child, the context under its own label"
        status: pass
    human_judgment: false
  - id: D2
    description: "A child runs SubagentStop and never Stop; a child whose identity is unknown, or whose session cannot be read, runs nothing; an empty bucket lets the child end"
    requirement: HEVT-06
    verification:
      - kind: unit
        ref: "test/bridges/hooks/event-router.test.ts#HEVT-06: a child whose identity is unknown runs no SubagentStop and leaves the cached ending"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/event-router.test.ts#NFR-2: a child's stop boundary whose session cannot be read runs nothing and writes one debug line"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/settle.test.ts#HEVT-06: an empty SubagentStop bucket lets the child end"
        status: pass
    human_judgment: false
  - id: D3
    description: "stop_hook_active is false on the first run and true after a block; the eighth continuation is the last"
    requirement: HEVT-06
    verification:
      - kind: unit
        ref: "test/bridges/hooks/settle.test.ts#HEVT-06: a SubagentStop run after a block is active, and the eighth continuation is the last"
        status: pass
      - kind: other
        ref: "features/plugin/subagent-child.feature#A real background child runs SubagentStart once, gets its context, and a SubagentStop block runs it once more"
        status: pass
    human_judgment: false
  - id: D4
    description: "A background child whose model call fails runs StopFailure with agent_id and agent_type and no SubagentStop; an aborted child runs neither"
    requirement: HEVT-07
    verification:
      - kind: other
        ref: "features/plugin/subagent-child.feature#A real background child whose model call fails runs StopFailure with its identity and no SubagentStop"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/event-router.test.ts#HEVT-07: a known child whose run ends with ${stopReason} runs ... and no SubagentStop"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/payloads/stop-failure.test.ts#HEVT-07: the envelope of a child names its agent type and id before the effort"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/settle.test.ts#HEVT-06: an ending of ${stopReason} runs no SubagentStop hook"
        status: pass
    human_judgment: false
  - id: D5
    description: "A SubagentStop group runs only when its matcher fires on the child's agent_type"
    requirement: HEVT-08
    verification:
      - kind: unit
        ref: "test/bridges/hooks/settle.test.ts#HEVT-08: the SubagentStop lane runs the groups whose matcher fires on the agent type, with the child's fields"
        status: pass
    human_judgment: false
---

# Phase 04 Plan 05: SubagentStop and StopFailure in a background child Summary

A pi-subagents background child now runs its plugins' `SubagentStop` hooks when its run ends with `stop`, and a block keeps the child running for one more turn. A child whose model call fails runs `StopFailure` with its `agent_type` and `agent_id`, and no `SubagentStop`.

## Performance

- **Duration:** 29 min (2026-12-16T08:20Z to 2026-12-16T08:49Z)
- **Tasks:** 2 of 2
- **Files modified:** 10 (none created)

## What was built

- **The lane (`settle.ts`).** `StopLane` is `{ event: "Stop" }` or `{ event: "SubagentStop", agentId, agentType, agentTranscriptPath? }`. The boundary handler takes it as a third argument. The SubagentStop lane reads the `SubagentStop` bucket, runs the groups whose matcher fires on the agent type (`matcherFiresOnCommandName`), and sends `agent_id`, `agent_type`, `last_assistant_message`, `stop_hook_active`, and `agent_transcript_path`. The block, the cap of 8, `stop_hook_active`, the hidden `claude-hook-stop-block` entry, and `continue: false` are the Stop code. A block sends `Stop hook feedback:\n<reason>`. An `additionalContext` value sends `SubagentStop hook additional context: <text>`, as the probe showed. The notices carry the label `SubagentStop:<agent type>`.
- **The held notice (`settle.ts`, `runtime.ts`).** The runtime now holds the full stop notice text, so `agent_settled` shows `SubagentStop:demo:runner hook stopped continuation: <reason>` for a child and `Stop hook stopped continuation: <reason>` for a main session. Only the doc comments of `runtime.ts` changed.
- **The lane choice (`event-router.ts`).** `stopLaneOf` gives the Stop lane in a main session. In a child whose identity is `known`, it gives the SubagentStop lane with the child's own session id and session file. Any other child runs nothing at the boundary. A session read that throws writes `SubagentStop: session read failed: <message>` and runs nothing.
- **StopFailure in a child (`event-router.ts`, `payloads/stop-failure.ts`).** The child policy of `StopFailure` is now `dispatch`. The policy check in the `agent_settled` registration could no longer be false, so it was removed. `translateStopFailure` adds `agent_type` and `agent_id` from the child identity, in the same place as `translatePreToolUse`.
- **The harness (`features/lib/real-subagent-child.ts`, `subagent-hooks.steps.ts`).** `lastUserTexts` keeps the user texts of each child's last request, and a new Then step checks them. The runs table may add the columns `stop hook active` and `agent transcript path`. An agents table may add the column `final model call` (`answers` or `fails`). With `fails`, the provider answers the child's model call after its tool calls with HTTP 400 and the message `stub model error`.
- **The scenarios (`features/plugin/subagent-child.feature`).** The 04-04 scenario is renamed "A real background child runs SubagentStart once, gets its context, and a SubagentStop block runs it once more". A `SubagentStop` hook blocks once and allows on re-entry. The scenario expects two `SubagentStop` runs (`stop_hook_active` false, then true, with the child's own session file), and `Stop hook feedback:\nAdd a summary line.` in the child's last request. The new scenario "A real background child whose model call fails runs StopFailure with its identity and no SubagentStop" expects one `SubagentStart` row, the tool rows, one `StopFailure` row (agent type `demo:failer`, agent id `first`), and no `SubagentStop` row. It pins no `last_assistant_message` or `error` value.

## Commits

| Task | Commit | Title |
| ---- | ------ | ----- |
| 1 (tracer) | c1a8ed8f | feat(hooks): run SubagentStop in a background child when it settles |
| 2 | 280c8392 | feat(hooks): run StopFailure in a background child that fails |

## Red evidence

**Task 1.** The red run is in `/tmp/claude-1000/s/146450685420/scratchpad/04-05-red-task1.txt`. It ran the extended scenario with the harness and feature changes and no source change, at base commit 34e60ffd. The scenario failed at `Then the real children's hooks record these runs in any order, and no main-session run names a child:`. The two expected rows `main | SubagentStop | | demo:runner | first | session file of main | main | false | session file of first` and the same row with `true` were missing, because the child ran no `SubagentStop` (1 failed, 6 passed, 3 skipped, 36.0 s). The green run is in `/tmp/claude-1000/s/146450685420/scratchpad/04-05-green-task1.txt` (10 steps passed, 37.9 s).

**Task 2.** The red run is in `/tmp/claude-1000/s/146450685420/scratchpad/04-05-red-task2.txt`. It ran the new scenario with the harness change and no source change, after the Task 1 commit. The scenario failed at the same step. The expected row `main | StopFailure | | demo:failer | first | session file of main | main` was missing, because a child ran no `StopFailure` (6 steps passed, 1 failed, 36.3 s). The green run is in `/tmp/claude-1000/s/146450685420/scratchpad/04-05-green-task2.txt` (7 steps passed, 37.3 s).

**Scenario times and CI legs.** Both scenarios carry `@mcp` (see Deviation 1), so each runs in the **adapter lifecycle** leg and the **builtin all** leg.

| Scenario | adapter | builtin |
| -------- | ------- | ------- |
| A real background child runs SubagentStart once, gets its context, and a SubagentStop block runs it once more | 36.9 s, 37.9 s | 32.5 s |
| A real background child whose model call fails runs StopFailure with its identity and no SubagentStop | 37.3 s, 37.5 s | 31.7 s |

## Verification

- Task 1 `<verify>` passed, all of it: the three unit files (452 tests), direct coverage of the settle and event-router pairs, both greps (no `getRoutingBucket("Stop")` in code; `StopLane` at least twice), `npm run check:features`, the peer install, the title grep, the anchored adapter run (`1 scenario (1 passed)`), and the adapter run of `subagent-child.feature` with `prompt-and-stop.feature` (30 scenarios, 396 steps passed, 1m 14s). After the commit, the tracer gate ran the unit files, both coverage runs, and the anchored scenario again, and they passed.
- Task 2 `<verify>` passed, all of it: the event-router and stop-failure unit files, direct coverage of both pairs (and of settle again), both greps, `npm run check:features`, the peer install, the title grep, the anchored adapter run (`1 scenario (1 passed)`), and the adapter run of `subagent-child.feature` with `stop-failure.feature` (56 scenarios, 656 steps passed, 1m 17s).
- Plan `<verification>` after Task 2: the three unit files (487 tests) and the adapter run of `subagent-child.feature`, `prompt-and-stop.feature`, and `stop-failure.feature` (64 scenarios, 770 steps passed, 1m 8s; output in `/tmp/claude-1000/s/146450685420/scratchpad/04-05-plan-verify.txt`).
- Rule 13: `test/index.test.ts`, `test/bridges/hooks/index.test.ts`, `runtime.test.ts`, and `hook-payload.test.ts` passed after each task. After Task 2, every test under `test/bridges/hooks/` and `test/index.test.ts` passed (2637 tests).
- Both commit hooks (`npm run check:commit`) passed. The first Task 1 commit attempt failed the hook on one ESLint padding error in `settle.test.ts` (a blank line before a `return`), which was fixed before the commit. The full `npm run check` is left to the orchestrator.
- Load: `uptime` showed load averages from 1.7 to 2.9. No run timed out.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The new failure scenario carries `@mcp`**
- **Found during:** Task 2
- **Issue:** the plan wanted the scenario untagged. It reuses the real-child When step, whose text names a "stub mcp server", and `npm run check:features` requires an MCP implementation tag on any scenario with such a step (04-04 Deviation 1).
- **Fix:** the scenario is tagged `@mcp`, like its neighbours. It also runs under the builtin profile, and both times are recorded above.
- **Files modified:** features/plugin/subagent-child.feature
- **Commit:** 280c8392

**2. [Rule 1 - Bug] The held stop notice carries the lane's label**
- **Found during:** Task 1
- **Issue:** the runtime held only the stop reason, and `agent_settled` always showed it with the label `Stop`. A SubagentStop `continue: false` would have shown as a `Stop` notice.
- **Fix:** the boundary holds the full notice text built with the lane's label, and `agent_settled` shows it as is. The doc comments of `holdStopReason` and `takeHeldStopReason` in `runtime.ts`, a file the plan did not list, now say so. The method names stay.
- **Files modified:** extensions/pi-claude-marketplace/bridges/hooks/settle.ts, extensions/pi-claude-marketplace/bridges/hooks/runtime.ts
- **Commit:** c1a8ed8f

**3. [Rule 3 - Blocking] The policy check in the `agent_settled` registration was removed**
- **Found during:** Task 2
- **Issue:** with `StopFailure: "dispatch"`, the check `!dispatchesInCurrentSession("Stop") && !dispatchesInCurrentSession("StopFailure")` can never be true. Its branch would be dead code, and direct coverage of `event-router.ts` would fall below 100 percent.
- **Fix:** the registration binds `settleHandlerFor` directly.
- **Files modified:** extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
- **Commit:** 280c8392

### Other notes

- The settle tests' `runStop` and `runStops` helpers take an optional lane, with the Stop lane as the default, so the existing cases did not change.
- The Task 2 harness change also needed a `final model call` column in the agents table. The plan named the behaviour and not the table shape.

**Total deviations:** 3 auto-fixed (2 blocking, 1 bug). **Impact:** one tag, one notice-holding change with doc edits in `runtime.ts`, and one removed check.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Questionable decisions

- **The held stop notice is now the full text.** `runtime.holdStopReason` keeps its name, but it now holds `<label> hook stopped continuation: <reason>`, not the bare reason. Renaming it would touch more callers than the plan named.
- **A SubagentStop `systemMessage` shows as `SubagentStop:<agent type> says: <text>`.** The probe did not check how Claude Code shows it.
- **The stop-loop state is per hooks runtime, and each child session has its own runtime.** The cap count and the active flag live in the runtime that the extension factory creates (`extensions/pi-claude-marketplace/index.ts:124`). pi-subagents 0.89.2 builds a `DefaultResourceLoader` for each child session (`src/runs/shared/child-session.js:456`) and marks it loaded before its first `reload()` (`:144-150`, `:503`), which clears Pi's extension cache. Pi's loader caches only an extension's factory function (`@earendil-works/pi-coding-agent` 1.9.1 `dist/core/extensions/loader.js:492-521`) and runs it for each load. So Pi runs our factory once per child, and concurrent children in one runner process do not share the count.
- **A child whose identity is unknown runs StopFailure without `agent_type` and `agent_id`.** The `dispatch` policy applies to every child, and the translator adds the fields only when the identity is known. The other option is to run nothing for such a child, as the SubagentStop lane does.
- **Both real-child scenarios carry `@mcp`** (Deviation 1), so each adds about 32 to 38 s to two CI legs.

## Self-Check: PASSED

- Files exist: every path in key-files.
- Commits exist on the branch: c1a8ed8f, 280c8392.
- `commits: 2` is `git rev-list --count 34e60ffd..280c8392`.

## Follow-up: the Stop feedback of an exit 2 and a bare block

The exit 2 feedback of the stop path left out the `[<command>]: ` prefix that Claude Code sends. `04-CONTEXT.md` does not record that difference, so it was fixed after the plan.

**Probe.** Four sandboxed runs of Claude Code 2.1.347 (p10 to p13), with the setup that `04-UPSTREAM-PROBE.md` describes: `unshare -rnm` with a tmpfs over the home directory, `env -i` with a throwaway `HOME` and `CLAUDE_CONFIG_DIR`, a loopback stub of the API, and a dummy key. No request left the machine. The scripts are in `/tmp/claude-1000/s/146450685420/scratchpad/04-05-probe-scripts/`, and the runs, with each request the stub logged, are in `/tmp/claude-1000/s/146450685420/scratchpad/04-05-probe-runs2/`. The results are in section 4 of `04-UPSTREAM-PROBE.md`:

- A `Stop` hook that exits 2 with stderr `fix it` sends the user text `Stop hook feedback:\n[<command>]: fix it` (p10), and so does a `SubagentStop` hook (p13).
- A `Stop` hook that prints `{"decision":"block"}` with no `reason` sends `Stop hook feedback:\nBlocked by hook` (p11), and so does a `SubagentStop` hook (p12).

**Fix.** The stop path writes a block's text with `blockMessage` from `hook-labels.ts`, now exported, the rule the other events already use. It serves both lanes. An exit 2 with no stderr now sends `[<command>]: No stderr output`, as `blockMessage` writes it for the other events; the probe did not run that case on `Stop`. The cap notice and the user notices did not change. HOOKSTOPREASON-01 is closed in `.planning/BACKLOG.md`, and the "Stop continuation" paragraph of `docs/hooks-compatibility.md` now describes both texts.

**Red evidence.** `/tmp/claude-1000/s/146450685420/scratchpad/04-05-red-followup.txt`: the two new scenarios of `features/hook/prompt-and-stop.feature` failed at `Then the model receives these calls:`, with `Stop hook feedback:\nfix it` in place of `Stop hook feedback:\n[${CLAUDE_PLUGIN_ROOT}/hooks/guard.sh]: fix it`, and `Stop hook feedback:\n` in place of `Stop hook feedback:\nBlocked by hook`. The green run is `/tmp/claude-1000/s/146450685420/scratchpad/04-05-green-followup.txt` (2 scenarios, 23.1 s). For `SubagentStop`, unit cases in `settle.test.ts` pin the three texts on both lanes, and one more case covers a hook with no command.

**Verification.** The settle, event-router, and hook-labels unit tests passed, with 100 percent direct coverage of each pair. Every test under `test/bridges/hooks/` with `test/index.test.ts` passed (2642 tests). `npm run check:features` passed. The adapter run of `features/hook/prompt-and-stop.feature` and `features/plugin/subagent-child.feature` passed (33 scenarios, 429 steps), and so did the adapter run of the `async`, `failures`, `messages`, and `stop-failure` hook features (83 scenarios). The commit hook passed.

| Commit | Title |
| ------ | ----- |
| a0e5b8ae | docs(hooks): record the Stop feedback of an exit 2 and a bare block |
| 97824c9f | fix(hooks): send Claude Code's Stop feedback for exit 2 and a bare block |
| c0d2abb3 | docs(hooks): describe the Stop feedback of an exit 2 and a bare block |
| 172a4395 | docs(backlog): close the Stop block with no reason |
