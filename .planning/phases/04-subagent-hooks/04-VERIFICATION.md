---
phase: 04-subagent-hooks
verified: 2026-12-16T21:00:00Z
status: gaps_found
score: 4/5 must-haves verified
covered_files:
  - ".planning/phases/04-subagent-hooks/04-01-PLAN.md"
  - ".planning/phases/04-subagent-hooks/04-01-SUMMARY.md"
  - ".planning/phases/04-subagent-hooks/04-02-PLAN.md"
  - ".planning/phases/04-subagent-hooks/04-02-SUMMARY.md"
  - ".planning/phases/04-subagent-hooks/04-03-PLAN.md"
  - ".planning/phases/04-subagent-hooks/04-03-SUMMARY.md"
  - ".planning/phases/04-subagent-hooks/04-04-PLAN.md"
  - ".planning/phases/04-subagent-hooks/04-04-SUMMARY.md"
  - ".planning/phases/04-subagent-hooks/04-05-PLAN.md"
  - ".planning/phases/04-subagent-hooks/04-05-SUMMARY.md"
  - ".planning/phases/04-subagent-hooks/04-06-PLAN.md"
  - ".planning/phases/04-subagent-hooks/04-06-SUMMARY.md"
  - ".planning/phases/04-subagent-hooks/04-07-PLAN.md"
  - ".planning/phases/04-subagent-hooks/04-07-SUMMARY.md"
  - ".planning/phases/04-subagent-hooks/04-08-PLAN.md"
  - ".planning/phases/04-subagent-hooks/04-08-SUMMARY.md"
  - ".planning/phases/04-subagent-hooks/04-09-PLAN.md"
  - ".planning/phases/04-subagent-hooks/04-09-SUMMARY.md"
  - ".planning/phases/04-subagent-hooks/04-10-PLAN.md"
  - ".planning/phases/04-subagent-hooks/04-10-SUMMARY.md"
  - ".planning/phases/04-subagent-hooks/04-11-PLAN.md"
  - ".planning/phases/04-subagent-hooks/04-11-SUMMARY.md"
covered_digest: "v4:sha256:bf3e5ef348a862cf2beb3806956fd8e3cb3891ba71d98b8e1a83db9ab224f5c9"
behavior_unverified: 0
overrides_applied: 0
re_verification: false
gaps:
  - truth: "SubagentStart and SubagentStop run exactly once for each child, in each run kind that gives a signal (roadmap criterion 4, HEVT-07)"
    status: partial
    reason: "An in-process child of a background workflow (a workflow call with async: true while asyncByDefault is false) runs neither SubagentStart nor SubagentStop, in the main session or in the child. pi-subagents 0.89.2 does give a signal for this run kind (subagent:child-status at the start, a status file at the end), so the run kind is not a no-signal kind. The records class it as our own gap (BACKLOG WFBGCHILD-01), which is none of the three closing states of REQUIREMENTS.md (shipped, a recorded decision with an ID, or a named companion gap with a drafted request). It is not carried by any later phase's criteria."
    artifacts:
      - path: "extensions/pi-claude-marketplace/bridges/hooks/subagent-lifecycle.ts"
        issue: "follows live tool_execution_update rows only; a background workflow call has no update after its result, and the bridge does not read subagent:child-status or the status file"
      - path: "docs/hooks-compatibility.md"
        issue: "names the limit in 'These limits apply in the main session' (honest, but it is a stated limit and not a closed state)"
    missing:
      - "Either run SubagentStart and SubagentStop for these children (subscribe to subagent:child-status in platform/subagent-bus.ts and read the workflow run's status file for the end, with one event per child), or close the slice by a recorded decision with an ID in PROJECT.md (state 2) that the maintainer accepts, or by a named SAGAP entry with a drafted request if the maintainer judges the missing end signal a pi-subagents gap"
deferred: []
---

# Phase 4: Subagent Hooks Verification Report

**Phase Goal:** Hooks see a pi-subagents run as Claude Code hooks see an `Agent` run. Tool hooks that name `Agent` run on the pi-subagents tool, and `SubagentStart` and `SubagentStop` run exactly once for each child, in each run kind that gives a signal.
**Verified:** 2026-12-16
**Status:** gaps_found
**Re-verification:** No, initial verification

The phase delivers its goal in every run kind the scenarios cover, and the code at HEAD 8193b951 matches the records. One run kind that gives a signal is left unserved and is not closed in any of the three states, so the exactly-once clause of the goal is not met for it. Everything else verifies.

## Goal Achievement

### Observable Truths (the five roadmap criteria)

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | A `PreToolUse`, `PostToolUse`, or `PostToolUseFailure` hook whose matcher names `Agent` runs when the model calls the pi-subagents tool; stdin carries `tool_name: "Agent"` and Claude Code's `tool_input` and `tool_response`; a `PreToolUse` block stops the call in every form the rule counts; the rule is in `docs/hooks-compatibility.md` (HMAT-01, HMAT-03) | VERIFIED | Source: `domain/components/hooks/agent-call.ts` (`isAgentSubagentCall`, D-RG4-02, R2), `bridges/hooks/agent-tool-source.ts` (package-name proof, R1), `bridges/hooks/dispatch.ts` (`agentToolCheck`, `toolEventView` renames to `Agent`, carries `hookAgentCall`; the result handler runs `PostToolUse` or `PostToolUseFailure`, and a `subagent_launch` result runs no `PostToolUse`), `tool-input-agent.ts`, `tool-result-agent.ts`, `event-adapters.ts` (WR-01 guard against a rewrite into an unseen single call). Scenarios (features/hook/agent-tool.feature): "A single Agent call under a tool allowlist without subagent_launch reaches the tool hooks as Agent" (input and response rows, foreground), "A background Agent call reaches PostToolUse with the response of a background launch", "A failed Agent call reaches PostToolUseFailure as Agent", "A PreToolUse hook rewrites the task of an Agent call", "A PreToolUse hook cannot turn another subagent call into an Agent call that no Agent hook saw", "A foreign subagent tool keeps its own name, input, and result in the tool hooks", "A PreToolUse hook whose matcher names Task blocks an Agent call" (single call block), "A PreToolUse hook on Agent stops a workflow child under a tool allowlist that lists subagent_launch", "...rewrites the task of a workflow child", "...cannot change the agent of a workflow child", "...stops a tasks child and a chain child before they start", "...stops the child of a background workflow after the turn that started it". Rule text: docs/hooks-compatibility.md "The Agent call". Unit: agent-call 29/29, agent-tool-source 17/17 pass when run here. |
| 2 | A hook whose matcher names `Task` acts as recorded evidence shows Claude Code 2.1.347 acts, and HMAT-02 closes in one of three states (HMAT-02) | VERIFIED | Closes in state 1 (shipped, "a live alias", D-RG4-01). `AGENT_MATCHER_NAMES = [Agent, Task]` in `domain/components/hooks/matcher.ts`; `dispatch.ts` tests an exact `Agent` against `agentCall` and a regex against both names; `if-field/index.ts` reads the same table (bare name and `(*)` select all, other arguments select none). Evidence file `docs/research/claude-subagent-hooks.md` section 2 (probes p1, p2). Scenarios: "A PreToolUse hook whose matcher names Task blocks an Agent call", "An if of Agent(*) runs on an Agent call and an if that names an agent runs on none". |
| 3 | `SubagentStart` runs when a child starts with `agent_id` and `agent_type`, and its `additionalContext` reaches the child before its first prompt where the run kind allows it; `SubagentStop` runs at the end with `agent_id`, `agent_type`, `stop_hook_active`, and where a source exists `last_assistant_message` and `agent_transcript_path`; a block keeps the child running where the run kind allows it (HEVT-05, HEVT-06) | VERIFIED | Source: `bridges/hooks/subagent-start.ts` (`runSubagentStart`), `payloads/subagent-start.ts`, `payloads/subagent-stop.ts`, `event-router.ts` (`CHILD_EVENT_POLICY`: `SessionStart` to `SubagentStart`, `Stop` to `SubagentStop`, `markSubagentStarted` claim), `settle.ts` (`StopLane`, block, exit 2, `continue: false`, cap, `stop_hook_active`), `subagent-lifecycle.ts` (foreground observer, 840 lines), `child-last-message.ts`, `bounded-read.ts`. Real background child scenarios (runner process recorded): "A real background child runs SubagentStart once, gets its context, and a SubagentStop block runs it once more" (context in the first request, block feedback in the last, `stop_hook_active` false then true); "A real background child gets no text from a SubagentStart exit 2 or plain output, a SubagentStop exit 2 or bare block runs it once more, and a continue false ends it despite a block". Foreground: "A real foreground child of an ordinary agent runs no plugin hook for its tool calls" (order PreToolUse Agent, SubagentStart, SubagentStop, PostToolUse Agent; `last_assistant_message` "Done."; `agent_transcript_path` named). The foreground lane's no-effect limit is a named gap (SAGAP-01) with a drafted request in BACKLOG and a doc row. Unit: subagent-lifecycle 118/118, settle 112/112 pass when run here. |
| 4 | Each run fires each event exactly once, whether parent or child dispatches it; a run kind with no signal or no way to block is a named pi-subagents gap with a drafted request listed in `docs/hooks-compatibility.md`; the matcher and `agent_type` name a plugin agent `<plugin>:<agent>` (HEVT-07, HEVT-08) | PARTIAL (FAILED for one run kind) | VERIFIED parts: exactly-once by scenario count in each real-child scenario (runner children run their own events and the main session none: "Each runner child of a foreground workflow runs its own SubagentStart and SubagentStop, and the main session runs neither"; foreground chain: "Each in-process child of a foreground chain ends in the main session before the next step launches, and a failed child runs StopFailure"; background single, failing background child StopFailure with no SubagentStop; foreground failing child). Gaps SAGAP-01 to SAGAP-07 each have a BACKLOG entry with drafted request text ("Drafted only; nothing sent", GAPS-02 files under `.planning/upstream/` in Phase 17) and appear in `docs/hooks-compatibility.md` ("Guards that cannot see a child", "These limits apply in the main session"). `<plugin>:<agent>`: `demo:runner` matches and `demo:other` does not in the real-child scenarios, and `agent_type` columns hold `demo:runner`; the matcher rule follows `parseNameMatcher`. NOT MET: an in-process child of a background workflow runs neither event (see gap and judgment 1). |
| 5 | Each behavior has a cucumber scenario that fails without the change, and the background lane is proven with a real background child | VERIFIED (with unit-only edges, judgment 3) | Real background child: `features/lib/real-subagent-child.ts` starts real pi-subagents runner children, and the scenarios assert `runner process: recorded` and each child's own request texts. Red evidence per plan: 04-01 task 1 to 4 (`04-01-red-task1..4.txt`, task 4 by name-only mutation), 04-02 tasks 1 and 2, 04-03 (three scenarios red at `Then the result has these fields`), 04-04 (SubagentStart row missing), 04-05 tasks 1 and 2 (SubagentStop, StopFailure rows missing), 04-06 tasks 1 to 3, 04-07 task 1 (three scenarios failed), 04-08 task 1 red and task 2 runner guard shown by mutation, 04-09 and 04-10 (severity info where warning expected, marker missing), 04-11 docs only (grep gates). Review fixes: WR-01 scenario red on old code, WR-05 twelve mutation runs, IN-03 red, second-round chain fix (two unit cases red, scenario not red, stated), NT-5 scenario red with the launch rule turned off. 04-VALIDATION audit added four scenarios and extended others, each shown red by breaking its guarded line. `npm run check` exited 0 on 2a0e3617 (log tail read here: `CHECK_EXIT=0`, 2723 adapter and 253 builtin scenarios passed, 423 coverage records). |

**Score:** 4/5 truths verified. 0 present-but-behavior-unverified.

The behavior-dependent truths (exactly once, order, block continuation) have passing named behavioral evidence: the real-child scenarios in the passing full run, and the lifecycle and settle unit files run here (118/118, 112/112, 0 fail).

### Required Artifacts

| Artifact | Expected | Status | Details |
| --- | --- | --- | --- |
| `domain/components/hooks/agent-call.ts` | One-child call classifier | VERIFIED | 69 lines, read in full; used by `dispatch.ts`, `event-adapters.ts`, `mcp-tool-view.ts` |
| `bridges/hooks/agent-tool-source.ts` | Package-name source proof | VERIFIED | 139 lines, read in full; used by `mcp-tool-view.ts` `agentTool` |
| `bridges/hooks/tool-input-agent.ts`, `tool-result-agent.ts` | Claude-form input and response codecs | VERIFIED | wired through `payloads/pre-tool-use.ts`, `post-tool-use.ts`, `post-tool-use-failure.ts`, `event-adapters.ts` |
| `bridges/hooks/subagent-start.ts`, `payloads/subagent-start.ts`, `payloads/subagent-stop.ts` | Event run and stdin | VERIFIED | wired in `event-router.ts` and `settle.ts` |
| `bridges/hooks/subagent-lifecycle.ts`, `platform/subagent-bus.ts` | Foreground observer and bus | VERIFIED | `createSubagentLifecycle` called at event-router line 1966; the bus answers `isBackgroundRun` |
| `domain/components/hooks/pi-subagents-need.ts` | One `{requires pi-subagents}` predicate | VERIFIED | used on install, list, info, enable, update, reinstall; configuration, enable, reinstall, update scenarios |
| `docs/hooks-compatibility.md` "Subagent hooks", `docs/research/claude-subagent-hooks.md` | Rule and evidence | VERIFIED | read here; state the rule, lanes, fields, and gaps |
| BACKLOG SAGAP-01..07, STOPFAILTYPE-01, WFBGCHILD-01, HOOKMATCHRUN-01 | Named gaps with drafted requests | VERIFIED (exists) | drafted text and "nothing sent" line in each SAGAP entry |

### Key Link Verification

| From | To | Via | Status |
| --- | --- | --- | --- |
| `index.ts` / `event-router.ts` | `createSubagentLifecycle` | `tool_call`, `tool_execution_update`, `tool_result` handlers | WIRED |
| `dispatch.ts` tool handlers | `HookToolView.agentTool` | source proof per path | WIRED |
| `event-router.ts` `CHILD_EVENT_POLICY` | `runSubagentStart`, `settle.ts` `StopLane` | child marker and known identity | WIRED |
| install/list/info/enable/update/reinstall rows | `needsPiSubagents` | one predicate | WIRED |
| `subagent:child-status` and the workflow status file | the lifecycle | none | NOT_WIRED (the gap) |

### Requirements Coverage

Every requirement ID of the phase appears in at least one PLAN frontmatter: HMAT-01 (plans 01, 02, 06, 07, 09, 10, 11), HMAT-02 (02, 09, 10, 11), HMAT-03 (01, 02, 07, 11), HEVT-05 (03, 04, 06, 08, 11), HEVT-06 (03, 05, 06, 08, 11), HEVT-07 (04, 05, 06, 08, 11), HEVT-08 (03, 04, 05, 11). No orphaned requirement: REQUIREMENTS.md maps exactly these seven IDs to Phase 4.

| Requirement | Status | Evidence |
| --- | --- | --- |
| HMAT-01 | SATISFIED | truth 1 |
| HMAT-02 | SATISFIED (state 1, live alias) | truth 2 |
| HMAT-03 | SATISFIED | truth 1; rule in the doc; each counted form has a block scenario |
| HEVT-05 | SATISFIED | truth 3 |
| HEVT-06 | SATISFIED | truth 3 |
| HEVT-07 | PARTIAL | truth 4: one signalling run kind unserved and unclosed |
| HEVT-08 | SATISFIED | truth 4 |

REQUIREMENTS.md marks HEVT-07 `[x]` Complete. That mark is premature for the one run kind named in the gap.

### Anti-Patterns Found

No `TBD`, `FIXME`, `XXX`, `TODO`, `HACK`, or `PLACEHOLDER` in any file changed between af5cc617 and HEAD. No stub files. 04-SECURITY.md: `threats_open: 0`.

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Agent call classifier | `node --import scripts/isolated-pi-home.mjs --test test/domain/components/hooks/agent-call.test.ts` | 29 pass, 0 fail | PASS |
| Source proof | same, `agent-tool-source.test.ts` | 17 pass, 0 fail | PASS |
| Foreground observer, order, exactly once | same, `subagent-lifecycle.test.ts` | 118 pass, 0 fail | PASS |
| Stop lane, block, cap | same, `settle.test.ts` | 112 pass, 0 fail | PASS |
| Companion marker predicate | same, `pi-subagents-need.test.ts` | 23 pass, 0 fail | PASS |
| Full check | not re-run (orchestrator ran it); log tail read | `CHECK_EXIT=0`; only `.planning/` changed since | PASS (cited) |

No cucumber or full check was run here, by instruction.

### Human Verification Required

None. Every behavior has automated evidence. The decisions D-RG4-01 to D-RG4-05 wait for the maintainer's review, which is not a verification item.

## Judgment calls

1. **WFBGCHILD-01 (gap, gaps_found).** The goal says "in each run kind that gives a signal", and HEVT-07 closes a run kind only by shipping it, by a recorded decision with an ID, or as a named companion gap with a drafted request. A background workflow whose children run in pi's own process (async: true, asyncByDefault false) gets a start signal on pi-subagents' bus and an end in a status file, so it is not a no-signal kind. The phase classes it as "our gap", which is none of the three states, and the evidence file's lane table row says "neither event". No later phase's criteria carry it (Phase 17 lists only unshipped requirements by state). The scope is narrow: the default setup runs these children in runners, which run their own events, and the `Agent` guard does see these children (NT-5 scenario). So the severity is low, and the fix is small to decide: implement the bus and status-file read, or have the maintainer record a decision (or a SAGAP draft). I give it `gaps_found` and not `passed` because the clause "exactly once ... in each run kind that gives a signal" is observably not met for it, and `human_needed` would hide an unclosed requirement slice behind a question.
2. **Decisions awaiting review** (D-RG4-01 to D-RG4-05, plus the autonomous rulings R1 to R20) are honored in the code and documents as written. They are not a reason for `human_needed`.
3. **Criterion 5 holds for the behaviors of criteria 1 to 4.** Every user-visible behavior has a scenario that was seen red, and the background lane runs a real runner child. These edges have unit cases and no scenario, as 04-VALIDATION says: overlapping updates, a bridge load during a child, the 64-call limit, the cap of 8 blocks, the notice of a `SubagentStart` exit 2 (the harness records no notice), and the new `agent_id` of a resumed child (a recorded difference from Claude Code, with no test at all). None is a primary behavior of criteria 1 to 4: the cap of 8 is the existing `Stop` behavior reused, and the resume difference is documented and labelled. I record them as info, not as gaps.
4. **`agentId` in a background launch response, and `SubagentStart` context as a user message** differ from Claude Code and are recorded (SAGAP-05, R5). `STOPFAILTYPE-01` (HTTP 400 gives `invalid_request` where Claude Code gives `unknown`) predates the phase and is backlogged. Neither affects the goal.
5. **Drafted requests live in BACKLOG, not yet under `.planning/upstream/`.** REQUIREMENTS state 3 says a companion gap "also gets a drafted upstream request under `.planning/upstream/`". Each SAGAP entry says "GAPS-02 files it under `.planning/upstream/`", and GAPS-02 is a Phase 17 requirement, so this is carried by a later phase and is not a Phase 4 gap.

## Gaps Summary

One gap. The in-process children of a background workflow run no `SubagentStart` or `SubagentStop`, although pi-subagents signals them. The phase documents and backlogs it as WFBGCHILD-01 but does not close it in one of the three states. Close it by wiring the bus and status-file read, or by a recorded decision (or SAGAP draft) the maintainer accepts. Then HEVT-07 can stand as complete. Every other must-have, all seven requirement IDs' remaining behavior, the documents, and the red-run evidence verify against the code at HEAD.

---

_Verified: 2026-12-16T21:00:00Z_
_Verifier: Claude (gsd-verifier)_
