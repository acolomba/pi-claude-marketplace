---
phase: 04-subagent-hooks
reviewed: 2026-12-16T00:00:00Z
depth: standard
iteration: 1
files_reviewed: 115
files_reviewed_list:
  - docs/hooks-compatibility.md
  - docs/output-catalog.md
  - extensions/pi-claude-marketplace/bridges/hooks/agent-tool-source.ts
  - extensions/pi-claude-marketplace/bridges/hooks/async-rewake/rewake-text.ts
  - extensions/pi-claude-marketplace/bridges/hooks/bounded-read.ts
  - extensions/pi-claude-marketplace/bridges/hooks/child-last-message.ts
  - extensions/pi-claude-marketplace/bridges/hooks/child-root-session.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts
  - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-labels.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-payload.ts
  - extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts
  - extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-view.ts
  - extensions/pi-claude-marketplace/bridges/hooks/on-failure.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/post-tool-use-failure.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/post-tool-use.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/pre-tool-use.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/stop-failure.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/subagent-start.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/subagent-stop.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/tool-event-facts.ts
  - extensions/pi-claude-marketplace/bridges/hooks/runtime.ts
  - extensions/pi-claude-marketplace/bridges/hooks/settle.ts
  - extensions/pi-claude-marketplace/bridges/hooks/subagent-lifecycle.ts
  - extensions/pi-claude-marketplace/bridges/hooks/subagent-start.ts
  - extensions/pi-claude-marketplace/bridges/hooks/timeout.ts
  - extensions/pi-claude-marketplace/bridges/hooks/tool-input-agent.ts
  - extensions/pi-claude-marketplace/bridges/hooks/tool-input.ts
  - extensions/pi-claude-marketplace/bridges/hooks/tool-result-agent.ts
  - extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts
  - extensions/pi-claude-marketplace/domain/components/hook-events.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/agent-call.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/matcher.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/pi-subagents-need.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/list-installed-row.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
  - extensions/pi-claude-marketplace/platform/pi-api.ts
  - extensions/pi-claude-marketplace/platform/subagent-bus.ts
  - extensions/pi-claude-marketplace/shared/concerns/hooks.ts
  - features/hook/agent-tool.feature
  - features/hook/configuration.feature
  - features/hook/handler-types.feature
  - features/hook/prompt-and-stop.feature
  - features/lib/foreign-subagent-tool.ts
  - features/lib/hook-run-tokens.ts
  - features/lib/pi-rpc.ts
  - features/lib/real-subagent-child.ts
  - features/lib/upstream/subagents.ts
  - features/plugin/enable.feature
  - features/plugin/reinstall.feature
  - features/plugin/subagent-child.feature
  - features/step_definitions/companion.steps.ts
  - features/step_definitions/hook/runs.steps.ts
  - features/step_definitions/hook/tool-use.steps.ts
  - features/step_definitions/model.steps.ts
  - features/step_definitions/plugin/subagent-hooks.steps.ts
  - features/support/world.ts
  - test/architecture/closed-set-enrollment.test.ts
  - test/architecture/hook-run-tokens.test.ts
  - test/architecture/hooks-lifecycle.test.ts
  - test/architecture/hooks-translators.test.ts
  - test/bridges/hooks/agent-tool-source.test.ts
  - test/bridges/hooks/async-rewake/rewake-text.test.ts
  - test/bridges/hooks/bounded-read.test.ts
  - test/bridges/hooks/child-last-message.test.ts
  - test/bridges/hooks/child-root-session.test.ts
  - test/bridges/hooks/dispatch.test.ts
  - test/bridges/hooks/event-adapters.test.ts
  - test/bridges/hooks/event-router.test.ts
  - test/bridges/hooks/hook-payload.test.ts
  - test/bridges/hooks/if-field/index.test.ts
  - test/bridges/hooks/mcp-tool-view.test.ts
  - test/bridges/hooks/on-failure.test.ts
  - test/bridges/hooks/payloads/post-tool-use-failure.test.ts
  - test/bridges/hooks/payloads/post-tool-use.test.ts
  - test/bridges/hooks/payloads/pre-tool-use.test.ts
  - test/bridges/hooks/payloads/stop-failure.test.ts
  - test/bridges/hooks/payloads/subagent-start.test.ts
  - test/bridges/hooks/payloads/subagent-stop.test.ts
  - test/bridges/hooks/payloads/tool-event-facts.test.ts
  - test/bridges/hooks/runtime.test.ts
  - test/bridges/hooks/settle.test.ts
  - test/bridges/hooks/subagent-lifecycle.test.ts
  - test/bridges/hooks/subagent-start.test.ts
  - test/bridges/hooks/timeout.test.ts
  - test/bridges/hooks/tool-input-agent.test.ts
  - test/bridges/hooks/tool-result-agent.test.ts
  - test/bridges/hooks/wire-protocol.test.ts
  - test/domain/components/hook-events.test.ts
  - test/domain/components/hooks/agent-call.test.ts
  - test/domain/components/hooks/handler-types.test.ts
  - test/domain/components/hooks/matcher.test.ts
  - test/domain/components/hooks/partition.test.ts
  - test/domain/components/hooks/pi-subagents-need.test.ts
  - test/index.test.ts
  - test/orchestrators/plugin/enable-disable.test.ts
  - test/orchestrators/plugin/info.test.ts
  - test/orchestrators/plugin/install-cascade.test.ts
  - test/orchestrators/plugin/install-flow-ledger.test.ts
  - test/orchestrators/plugin/install-flow-results.test.ts
  - test/orchestrators/plugin/install-outcome.test.ts
  - test/orchestrators/plugin/list-installed-row.test.ts
  - test/orchestrators/plugin/update-swap.test.ts
  - test/platform/subagent-bus.test.ts
  - test/shared/concerns/hooks.test.ts
findings:
  critical: 0
  warning: 5
  info: 4
  total: 9
  necessity: 0
status: issues_found
---

# Phase 04: Code Review Report

**Reviewed:** 2026-12-16
**Depth:** standard
**Files Reviewed:** 115
**Status:** issues_found

## Summary

I reviewed `git diff af5cc617..2388c732` (HEAD 2388c732) against the 13 focus areas of the brief. I read the source at HEAD, and I checked the pi-subagents 0.89.2 and Pi 1.9.1 code that the classifier and the observer depend on. I ran no tests and changed no repository file.

What holds up:

- **Classifier (`agent-call.ts`).** I checked it against pi-subagents' `flattenSubagentToolOptions` and `normalizePublicSubagentExecution`. I found no input shape that starts one child while the classifier says "not Agent". Over-counting fails safe.
- **Source proof.** It fails toward "foreign", as R1 records. I have one finding about the cache (WR-02).
- **Error handling in Pi handlers (NFR-2).** Every new Pi handler catches its own errors: `onUpdate`, `beforeToolResult`, `stopLaneOf`, `subagentStartPart`, and `showStartNotices`. `beforeLaunch` uses `Promise.allSettled`, so it cannot reject. Its wait is the SubagentStart time plus the SubagentStop time, which matches Claude Code's order.
- **Concurrency in the observer.** I traced start/start, start/end, and end/start. The start claim is taken before the first `await`. `endsOf` takes a snapshot. A start triggered by an end does not wait on `endsOf`. I found no deadlock and no double run below the cap.
- **Bounded reads.** `bounded-read.ts` opens with `O_NONBLOCK` and runs `isFile` on the handle. It sizes the tail read to the size at `stat`. `child-last-message.ts` drops the partial first line, which also removes a split UTF-8 character.
- **SubagentStop lane in `settle.ts`.** The block count and cap of 8 are shared with Stop. `stop_hook_active` is set, and `continue:false` holds the notice with the lane's label. Plain Stop changes only in the two feedback texts that 04-05 recorded (`[<command>]: <stderr>` and `Blocked by hook`).
- **Matchers.** `Agent`/`Task` in an exact list compiles to the `Agent` literal. A regex on an Agent call is tested against both names, so `^(?!Agent$)` matches through `Task`. The probe shows Claude Code tests both names too, so this is parity and not a finding.
- **Persisted state.** `STATE_SCHEMA_VERSION` stays 4, `persistence/` has no diff, and the marker reads the existing `hookEntries`.
- **pi-subagents-need marker.** It reaches every site the brief lists: install, list, info, enable, update, reinstall, promotion, import (through `stagedAgents`), and apply.

StopFailure in a child (focus area 7): a foreground child's HTTP 400 gets `invalid_request` from the main-session text classifier. The probe got `unknown` from Claude Code. The 04-06 Questionable decisions record this. The reasoning holds as far as it goes: both lanes use one classifier, and the probe's `unknown` probably comes from the stub's error body and not from being in a child. Nobody probed a 400 in a main session, so the scenario pins a value that Claude Code was not shown to give. That is a judgment call and not a defect.

## Warnings

### WR-01: A PreToolUse rewrite of a non-Agent `subagent` call can turn it into a single-child call that no Agent hook saw

**File:** `extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts:346-356` (with `bridges/hooks/tool-input.ts:257` and `bridges/hooks/dispatch.ts:1750-1758`)
**Issue:** `agentToolCheck` classifies the input of a `subagent` call before the hooks run. A management call (`{action: "list"}`), a workflow call, or a `tasks`/`chain` call that some other classification lets through is seen under its own name, `subagent`, so `hookAgentCall` is undefined. Its rewrite then goes through `decodeHookToolInput("subagent", ...)`, which has no codec for that tool and returns `accepted(candidate)` (`tool-input.ts:257`). A `*` or regex PreToolUse hook from any plugin can therefore return `updatedInput: {agent: "x", task: "y"}`, and `replaceToolCallInput` writes it into Pi's input. pi-subagents then starts one child. Every `Agent`/`Task` PreToolUse hook and every `if: Agent(*)` guard was tested against the original input and never ran. In Claude Code, a rewrite cannot change which tool runs, so an Agent guard always sees an Agent start. Focus area 1 asks about exactly this case: a rewrite that starts something the hook did not see. The tool_result lane also re-classifies the rewritten input, so the same call then reaches PostToolUse and the observer as `Agent`, after a PreToolUse that ran under `subagent`.
**Fix:** In `adaptToolCallMutation`, when `event.hookAgentCall === undefined` and `event.toolName` is `subagent`, refuse an accepted rewrite whose result starts one child:

```ts
if (
  decoded.kind === "accepted" &&
  event.hookAgentCall === undefined &&
  event.toolName === SUBAGENT_TOOL_NAME &&
  isAgentSubagentCall(decoded.input)
) {
  hookDebugLog("dispatch: a rewrite that starts one subagent child was ignored");
  // treat as { kind: "ignored", category: "value" }
}
```

Pin it with a unit case in `event-adapters.test.ts` (a `*` hook rewrites `{action: "list"}` into `{agent, task}`, and the input stays unchanged).

### WR-02: A transient read failure of `package.json` turns the Agent guards off for the rest of the bridge load

**File:** `extensions/pi-claude-marketplace/bridges/hooks/agent-tool-source.ts:65-67, 103-113`
**Issue:** `createAgentToolSource` caches each path's answer as a promise for the life of the view, which is one bridge generation. `readFileHead` reports any error other than ENOENT/ENOTDIR as `refused`, for example EMFILE, EIO, or EACCES during a reinstall. A truncated read is also cached, as `unreadable package.json`, which answers `false`. After one such transient failure, every later `subagent` call in that generation is seen as the foreign tool `subagent`. Every `Agent` PreToolUse deny hook, every `if: Agent(*)`, the observer, and SubagentStart/SubagentStop then stop working until the next `/reload`, with one debug line as the only trace. R1 records the "foreign" direction and "read once". It does not say that a temporary I/O error should disable a security-relevant guard for the whole session.
**Fix:** Cache only stable verdicts (`own`, `other package`, `relative path`, `no package.json`). When the verdict is `unreadable package.json` because of a `refused` read, delete the cache entry, so the next call reads again:

```ts
const answer = sourceVerdict(sourcePath, readHead).then((verdict) => {
  if (verdict === "unreadable package.json") answers.delete(sourcePath);
  ...
});
```

Or have `nearestPackageVerdict` return a separate `"read failed"` verdict that is never cached.

### WR-03: Test titles cite ruling number R9

**File:** `test/bridges/hooks/subagent-lifecycle.test.ts:1151, 1177, 1195`
**Issue:** Three test titles start with `R9:`. R1 to R20 are planning rulings in `04-CONTEXT.md`. Project policy (typescript-style comments rule, and the comment-cleanup memory) allows only durable spec IDs in titles and comments, not ruling or plan numbers, because those IDs go stale when the phase is archived. The rest of this phase's code correctly cites HEVT-/HMAT-/D-RG4- IDs.
**Fix:** Replace `R9:` with the durable ID the ruling implements, `HEVT-07` or `D-RG4-04`. For example: `HEVT-07: a ${flag} child runs no end event when its call ...`.

### WR-04: Edited comments state counts and inventories

**File:** `extensions/pi-claude-marketplace/bridges/hooks/event-router.ts:1697, 1720-1721`; `extensions/pi-claude-marketplace/index.ts:99, 207`; `extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts:29-30, 92, 273`
**Issue:** The phase updated these counts instead of removing them: "17 pi.on call sites", "15 names ... so 17 calls", "the `IfPredicate` union has nine arms ... Adding a tenth", "Nine-arm discriminated union", and "Seven compile paths". The counts are correct at HEAD (17 `pi.on(` calls in `event-router.ts`). But the comments rule forbids counts and inventories in comments, because every new handler or arm makes them wrong. Each later change to this file now has to edit them, as this phase did.
**Fix:** Remove the numbers. For example: "Register the pi.on call sites listed below", "the dispatch switch over `predicate.kind` lists every arm and carries no default", and "Each compile path is guarded ...".

### WR-05: Ordering tests use fixed 100 ms sleeps across real file I/O

**File:** `test/bridges/hooks/subagent-lifecycle.test.ts:2198-2201` (`settleWork`, used at 2232, 2273, 2350, 2421), and `test/bridges/hooks/event-router.test.ts:4799`
**Issue:** `settleWork()` sleeps 100 ms, and then the tests assert positive progress while the executor is held. For example, at 2238-2242, `whileHeld` must already contain `"stopper child-1 begins"`. To get there, the code reads the session header and tail from real temp files and runs the start hooks. On a loaded CI runner, especially under coverage, this can take longer than 100 ms, and the test then fails with no real bug. The project already tracks a CI flake cluster of this kind. The negative checks ("did not launch while held") prove nothing if the wrong code is slower than 100 ms. The deterministic `steps.slice(3)` order check makes up for that in the lifecycle tests, but `event-router.test.ts:4799` has only the timed check.
**Fix:** Wait for an event, not a fixed time. Have `heldExecutor` resolve a deferred when it records `"<name> <child> begins"`, and `await` it before taking `whileHeld`. In the event-router test, assert after `release()` that the launch came after the release (for example, record an order array that both handlers push to), instead of sampling a flag after a sleep.

## Info

### IN-01: The SubagentStart and SubagentStop rows of `MATCHED_NAME_FIELDS` are never read

**File:** `extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts:1027-1039`
**Issue:** `matchedName` is called only from `entryFires` (line 1805), and `entryFires` only receives `CompositeDispatchEvent`. The two subagent events never pass through it: their matchers run in `subagent-start.ts:98` and `settle.ts::laneFires` through `matcherFiresOnCommandName` with the agent type directly. The rows exist only because `NameRuleEvent` covers every event with `MATCHER_RULES[E] === "name"`. The comment at 1024-1026 says these rows are what the subagent events compare, which is not true.
**Fix:** Narrow the record to `Extract<NameRuleEvent, CompositeDispatchEvent>` and drop the two rows and the comment clause. Alternatively, keep them and correct the comment to say that no dispatch path reads them.

### IN-02: `subagent_launch` literal is defined twice

**File:** `extensions/pi-claude-marketplace/bridges/hooks/subagent-lifecycle.ts:183`
**Issue:** `LAUNCH_TOOL_NAME = "subagent_launch"` repeats `SUBAGENT_LAUNCH_TOOL_NAME`, which `mcp-tool-view.ts:42` exports and `dispatch.ts` imports. The proof (`AGENT_TOOL_NAMES`) and the launch wait must agree on the name. Two literals can drift apart.
**Fix:** Import `SUBAGENT_LAUNCH_TOOL_NAME` from `./mcp-tool-view.ts`, as `dispatch.ts` does, and delete the local constant.

### IN-03: The 64-entry cap can still drop an entry and restart an ended workflow child (recorded)

**File:** `extensions/pi-claude-marketplace/bridges/hooks/subagent-lifecycle.ts:266-283, 437-440`
**Issue:** `entryFor` removes the oldest entries without checking `ended` or the claim. If a workflow follows more than 64 children before its result, a dropped child whose stale `running` row (still carrying `activity`) arrives later gets a new entry with claim `none`. It then runs SubagentStart again, and SubagentStop again when its end row comes. A dropped child that was still running also loses its SubagentStop, because `claimEnds` (line 482) and `endWorkflow` find no entry for it. The 04-08 SUMMARY records the first case as a known limit. This finding only adds the second effect, which the record does not mention.
**Fix:** Drop only entries with `claim === "none"` and not `ended`. Or keep a small per-call `Set` of ended child keys, cleared in `endWorkflow`, that `onWorkflowChild` checks before it calls `entryFor`.

### IN-04: The `plugin-enabled` comment in reconcile/notify.ts says no dependencies are plumbed

**File:** `extensions/pi-claude-marketplace/orchestrators/reconcile/notify.ts:1510-1516`
**Issue:** The comment says no dependencies come from the enable outcome and that "the empty dependencies array suppresses soft-dep markers". But `enabledRowFromOutcome` (line 1056) derives `dependencies` through `enableRowDependencies`, and the block comment at 1026-1033 and `docs/output-catalog.md` say so too. This phase widened that dependency to cover hooks that need pi-subagents, so the stale comment is now wrong in two ways. The text predates this phase, but the brief names it.
**Fix:** Replace the paragraph with one line that points to `enabledRowFromOutcome`/`enableRowDependencies` (WR-06, HMAT-01).

---

_Reviewed: 2026-12-16_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
