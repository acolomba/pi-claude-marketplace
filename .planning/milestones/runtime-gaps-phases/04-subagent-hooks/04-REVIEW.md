---
phase: 04-subagent-hooks
reviewed: 2026-12-16T00:00:00Z
depth: standard
iteration: 2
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
  warning: 0
  info: 4
  total: 4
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

## Second pass

**Reviewed:** 2026-12-16, fixes `git diff aa48a7d5..d295d096` (commits f080b776 to d295d096, the extra test change 67e79312 included), read against `04-REVIEW-FIX.md`. I ran no tests and changed no repository file.

The frontmatter `findings` counts now hold only the new findings of this pass. All nine first-pass findings are resolved.

### Verdicts on the first-pass findings

- **WR-01: fixed, correct and complete.** `startsUnseenAgentCall` (`event-adapters.ts:381-393`) refuses an accepted rewrite only when all of these hold:
  - the view saw no Agent call (`hookAgentCall === undefined`);
  - the tool is named `subagent`;
  - the decoder returned a new object;
  - `isAgentSubagentCall` says the new input starts one child;
  - the tool view proves the tool is pi-subagents' own.

  It shows the notice that every other ignored rewrite shows, `PreToolUse:subagent ignored input rewrite (value)`, through `notifyIgnoredToolInputRewrite`. A foreign tool named `subagent` keeps its rewrite. The proof is asked last, so a rewrite that starts no single child reads no source, and the third unit case pins this: its tool view throws if anything asks.

  I checked the fix report's three claims against the code:
  - *A rewrite of a counted call cannot start an unseen child.* `decodeAgentToolInput` for `single` keeps every original key and only replaces `task`, `agent`, `async`, and `model`. It refuses any other key (`REWRITE_KEYS`). A counted input has no `action`, `workflow`, non-empty `tasks`/`chain`, or script, and the rewrite cannot add one.
  - *A rewrite of `subagent_launch` starts nothing unseen.* `launchRewrite` changes only `task`, and only with no `resume`.
  - *A proof that failed at classification time.* The proof is read again at rewrite time, so a call whose classification proof failed and whose rewrite proof succeeds gets its rewrite refused. That direction is safe.

  One wording gap is left in the docs (R2-IN-03).
- **WR-02: fixed, correct.**
  - **Shared read.** `answers.set` runs before any `then` callback can run, so asks of one path that overlap share one read. The second unit case pins this.
  - **Drop after a failed read.** The `then` callback deletes the entry when the verdict is `package.json read failed`.
  - **No drop of a newer answer.** The delete always removes the promise that made it. No newer answer can exist for that path while that promise is pending, because every ask in that window gets the pending promise. The delete runs in the same callback that settles it.
  - A successful `own` answer stays cached, so a call's proof cannot flip from true to false once it has read.

  New side effect: R2-IN-02.
- **WR-03: fixed.** The three titles cite `HEVT-07`. A search for `\bR([1-9]|1[0-9]|20)\b` over the phase's sources, tests, and features finds nothing.
- **WR-04: fixed.** The counts are gone from `event-router.ts`, `index.ts`, and `if-field/index.ts`. The remaining text says the same without numbers.
- **WR-05: fixed.** No fixed sleep remains in `subagent-lifecycle.test.ts` or in the router test (the remaining `setTimeout` uses are `t.mock.timers`).

  The lifecycle tests wait for `begun`, and `readHeaderId` records each header read. The wrong-order start would read its header within the microtasks after the update. The held end begins only after `readChildLastMessage` finishes real file I/O. So the check depends on the event loop's order and not on timing, and the fix report's mutation runs confirm this.

  The router test now compares one ordered list (`SubagentStop begins`, `SubagentStop ends`, `launch approved`) after the release. That is deterministic.
- **IN-01: fixed.** `NameRuleEvent` is narrowed to `CompositeDispatchEvent`, the record holds only `UserPromptExpansion`, and the comment is correct.
- **IN-02: fixed.** `subagent-lifecycle.ts` imports `SUBAGENT_LAUNCH_TOOL_NAME`.
- **IN-03: fixed for the reported cases, with one leftover (R2-IN-01).**
  - Entries are grouped by call (`calls: Map<toolCallId, Map<childId, entry>>`), and the cap counts calls. One workflow with more than 64 children no longer drops its own children. The 70-child test pins that each child starts once and ends once, and that a stale running row restarts no ended child.
  - **Order of drops.** `calls.keys()` gives insertion order, and touching a call does not move it, so the cap drops the call that started first.
  - **Interplay with `ending` and `beforeLaunch`.** Both keep their own map, and a drop does not touch them. An end in progress for a dropped call finishes on the entry it holds, and `beforeLaunch` still waits for it.
  - **Memory for a call with no result.** It is bounded at 64 calls, each with at most pi-subagents' per-run child budget (default 64, configurable). Pi's `agent-loop.js` sends a `tool_result` for every call it executes, an aborted one included (lines 435-446 and `finalizeExecutedToolCall`). So a call without a result needs a tool execution that never ends.

  The fix still has one gap (R2-IN-01): a dropped call that is still live and gets more updates comes back as a new call.

  Remark, not a finding: `endWorkflow` now also removes a single call's `SINGLE_CHILD` entry. It would run that entry through `endWorkflowChild` if the result's classification ever disagreed with the update's. Before the fix, that entry stayed until the cap dropped it. I found no input on which the update's `args` and the result's `input` classify differently, and a cached `own` answer cannot flip. So I did not count it.
- **IN-04: fixed.** The paragraph is one line that points to `enabledRowFromOutcome` and `enableRowDependencies`. Leaving out "(WR-06, HMAT-01)" was right. I had suggested WR-06 without checking it: it is a finding number from an earlier review, not a durable ID.
- **67e79312 (extra test change): correct.** The two ends of one update run at the same time, and nothing defines their order across two different children. The sort only removes that order. The assertion still compares every field of both runs.

### New findings

#### R2-IN-01: A live workflow call that the cap drops comes back as a new call and starts its running children again

**File:** `extensions/pi-claude-marketplace/bridges/hooks/subagent-lifecycle.ts:278-299` (`entryFor`), `:451-455` (`onWorkflowChild`), `:43-47` (module comment)
**Issue:** The cap drops the call inserted first, not the call that was idle longest. A long workflow is the oldest call, and it is the one most likely to still be live. If 64 newer calls are in flight, it is dropped while its children run.

The next update of that call holds rows with `activity`. `onWorkflowChild` then finds no entry and creates the call again. That evicts the next oldest call. Each running child gets a fresh entry with claim `none`, so it runs `SubagentStart` a second time. A running child whose next row is already an end row has no entry and no `activity`, so it gets no `SubagentStop`.

The module comment says "an ended child never starts again and a running child keeps its end". That holds only while the call is not dropped. Reaching this case needs more than 64 foreground calls in flight at once: every executed call gets a result, which removes it. So I rate it Info.
**Fix:** Do either of these:
- In `entryFor`, move a call to the end of `calls` each time it is touched (`calls.delete(id); calls.set(id, children)`), so the cap drops the call that was idle longest.
- Keep a small bounded set of dropped call ids, and have `onUpdate` and `claimEnds` ignore those ids instead of re-creating them. One debug line covers it.

Also limit the module comment to calls the observer still follows.

#### R2-IN-02: A `package.json` that can never be read is read again, with a debug line, on every check

**File:** `extensions/pi-claude-marketplace/bridges/hooks/agent-tool-source.ts:72-74, 125-130`
**Issue:** `package.json read failed` now covers every `refused` read. `bounded-read.ts:29-30, 84-90` reports a directory, a FIFO, and EACCES as `refused`, the same as a temporary EMFILE or EIO. Those three do not go away on their own, but the result is never cached. So every `agentTool` ask walks up from the source and reads the file again, and each read writes `agent-tool-source: ... is foreign: package.json read failed`. That happens on each `subagent` call, update, and result, and each PreToolUse rewrite check.

The cost is small, and the line is debug-only (OBS-01 gate). But the module's earlier contract was one debug line per path. The unit rows for the directory and the FIFO now pin the uncached verdict, so they do not show the repeat.
**Fix:** Do either of these:
- Have `readFileHead` tell "not a regular file" apart from an open or read error, and cache the first. EACCES can stay uncached.
- Keep the re-read, and write the debug line only on the first failure for a path, with a `Set` of logged paths.

#### R2-IN-03: The compatibility page says every child of a rewritten workflow, tasks, or chain call passes `subagent_launch`

**File:** `docs/hooks-compatibility.md:346`
**Issue:** The new sentence ends "A rewrite into a workflow, `tasks`, or `chain` call applies, and each child of it still passes `subagent_launch`." Under a tool allowlist without `subagent_launch` (SAGAP-07), a child does not pass it, so a `*` hook can still rewrite a management call into a one-element `tasks` call that starts a child no `Agent` hook saw. The same is true in a background runner (SAGAP-03).

The model can make that call itself under the same allowlist, and the page records both gaps at lines 408-409. So this is a wording issue, not a new hole. The fix report names the exceptions, but the page sentence does not.
**Fix:** End the sentence with "except where [Guards that cannot see a child](#guards-that-cannot-see-a-child) applies (SAGAP-03, SAGAP-07)."

#### R2-IN-04: The threat IDs in this phase's comments and test titles are reused across milestones

**File:** `extensions/pi-claude-marketplace/bridges/hooks/subagent-lifecycle.ts:123, 139`; `extensions/pi-claude-marketplace/platform/subagent-bus.ts:10-11`; `test/bridges/hooks/subagent-lifecycle.test.ts:634, 1701, 1753` (the `T-04-27:` titles; 859f93fd retitled one and added one)
**Issue:** `T-04-NN` is the threat ID of a plan's `<threat_model>`, and it contains the phase number. Phase numbers restart with each milestone, so the IDs collide.
- `T-04-34` means the bus's 256-id bound in `subagent-bus.ts:11`, and the marketplace value that reaches git in `platform/git-process.ts:697`.
- `T-04-06` already has three meanings in `bridges/agents/convert.ts`, `orchestrators/github-transport.ts`, and `shared/errors.ts`.

The repository already uses this pattern, and the comments rule allows durable spec IDs. These IDs are neither unique nor durable, but I am reporting them only because the second-pass test titles add more of them.
**Fix:** Cite the requirement each threat entry protects instead (HEVT-05 or HEVT-07 for the cap, OBS-01 for the error class, D-RG4-04 for the bus). Or record a project rule that threat IDs carry the milestone slug.

---

_Reviewed: 2026-12-16_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
