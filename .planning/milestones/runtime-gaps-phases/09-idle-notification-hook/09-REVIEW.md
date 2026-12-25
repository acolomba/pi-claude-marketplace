---
phase: 09-idle-notification-hook
reviewed: 2026-12-19T23:47:53Z
depth: standard
files_reviewed: 68
files_reviewed_list:
  - .agents/skills/cucumber/rules/world-and-stand-ins.md
  - extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts
  - extensions/pi-claude-marketplace/bridges/hooks/async-rewake/rewake-text.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-payload.ts
  - extensions/pi-claude-marketplace/bridges/hooks/idle-clock.ts
  - extensions/pi-claude-marketplace/bridges/hooks/idle-notification.ts
  - extensions/pi-claude-marketplace/bridges/hooks/index.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/notification.ts
  - extensions/pi-claude-marketplace/bridges/hooks/terminal-key.ts
  - extensions/pi-claude-marketplace/bridges/hooks/timeout.ts
  - extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts
  - extensions/pi-claude-marketplace/domain/components/hook-events.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/claude-model-names.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/name-verdicts.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/partition.ts
  - extensions/pi-claude-marketplace/domain/resolver-types.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts
  - extensions/pi-claude-marketplace/platform/subagent-bus.ts
  - extensions/pi-claude-marketplace/shared/concerns/hooks.ts
  - features/hook/configuration.feature
  - features/hook/idle-notification.feature
  - features/lib/idle-witness.ts
  - features/lib/running-tool-marker.ts
  - features/lib/subagent-background-run-stand-in.ts
  - features/step_definitions/command.steps.ts
  - features/step_definitions/hook/idle-notification.steps.ts
  - features/support/world.ts
  - test/architecture/closed-set-enrollment.test.ts
  - test/architecture/compat-01-no-expansion.test.ts
  - test/architecture/hooks-lifecycle.test.ts
  - test/architecture/hooks-translators.test.ts
  - test/bridges/hooks/async-rewake/registry.test.ts
  - test/bridges/hooks/async-rewake/rewake-text.test.ts
  - test/bridges/hooks/dispatch-exec.test.ts
  - test/bridges/hooks/event-router.test.ts
  - test/bridges/hooks/hook-payload.test.ts
  - test/bridges/hooks/idle-clock.test.ts
  - test/bridges/hooks/idle-notification.test.ts
  - test/bridges/hooks/if-field/index.test.ts
  - test/bridges/hooks/index.test.ts
  - test/bridges/hooks/payloads/notification.test.ts
  - test/bridges/hooks/terminal-key.test.ts
  - test/bridges/hooks/timeout.test.ts
  - test/bridges/hooks/wire-protocol.test.ts
  - test/domain/components/hook-events.test.ts
  - test/domain/components/hooks.test.ts
  - test/domain/components/hooks/claude-model-names.test.ts
  - test/domain/components/hooks/handler-types.test.ts
  - test/domain/components/hooks/name-verdicts.test.ts
  - test/domain/components/hooks/partition.test.ts
  - test/domain/hooks-composition.test.ts
  - test/domain/hooks-resolution.test.ts
  - test/domain/plugin-resolver.test.ts
  - test/fixtures/hooks-permission-request-only.json
  - test/fixtures/hooks-posttooluse-and-permission-request.json
  - test/index.test.ts
  - test/orchestrators/plugin/info.test.ts
  - test/orchestrators/plugin/install-flow-ledger.test.ts
  - test/orchestrators/plugin/shared.test.ts
  - test/platform/subagent-bus-fake.ts
  - test/platform/subagent-bus.test.ts
  - test/shared/concerns/hooks.test.ts
  - test/shared/notification-dispatch.test.ts
findings:
  critical: 0
  warning: 2
  info: 5
  total: 7
  necessity: 1
status: issues_found
---

# Phase 9: Code Review Report

**Reviewed:** 2026-12-19T23:47:53Z
**Depth:** standard
**Files Reviewed:** 68
**Status:** issues_found

## Summary

Scope: `git diff cfa6d553..eb11483b` over the 68 listed files; `docs/` and `.planning/` were not reviewed. No npm script, test, or linter was run. pi-subagents 0.89.2 was read in `node_modules/.cache/optional-peers/node_modules/pi-subagents`, and Pi 1.9.1 and pi-tui 1.9.1 in `node_modules/@earendil-works/`.

The idle clock, the glue, the key filter, the registry guard, the payload, and the admission are sound against D-RG9-01 to D-RG9-04. One path lets an idle hook run while a background child still works (WR-01): the running list leaves out every workflow child, and pi-subagents lets a workflow start an `async: true` child that the workflow does not wait for.

What was checked and holds:

- **Clock transitions** (`idle-clock.ts`), written out from the code: `runEnded` from stopped does nothing; from any other state it goes to held with the timer cleared when `backgroundRunning()` is true, and otherwise to waiting with a new timer. `backgroundIdle` from held or waiting goes to waiting with a fresh timer; from idle or stopped it does nothing. `cancel` from any state but stopped goes to idle and clears the timer. `stop` goes to stopped and clears the timer. A fire from an older timer number, or from any state but waiting, does nothing; from waiting it goes to held when a child runs, and otherwise to idle and calls `onFire`. A stale timer cannot fire, because `clearTimer` moves the number first. `onFire` cannot run twice for one arm, because the fire leaves waiting before it calls `onFire`. A cancel function that throws leaves no timer that can fire. This matches D-RG9-01 and the 9.23 to 9.25 decisions. The one unguarded throw site is IN-01.
- **Glue** (`idle-notification.ts`): the arm runs in one try/catch. Each cancel, stop, and removal runs in `attempt`. The fire's work runs in `attempt`, and the hook run's promise has a `.catch` and is not awaited. Every guard that cannot decide (a stale generation, a mode that is not `tui`, a child, `isIdle()` not `true` or throwing, an empty bucket) arms or runs nothing. The key listener returns `undefined`, never keeps or logs `data`, and is removed at the first key, at `agent_start`, at `input`, at `session_shutdown`, at the fire, at a run end that does not arm, and at the next arm (`listen` calls `stop` first). If a remover throws, two listeners can exist. The old one can only cancel, which is the safe side. The hook's outcomes are dropped. The sync lane (`dispatch-exec.ts`) has no `notify` or `sendMessage` call. A failure or timeout ends as a `noop` with a debug line, so no notice reaches the user or the model.
- **Registry guard** (`registry.ts:662`): it sits after `takeChild`, the PID table write, the no-outcome return, the generation check, and the mode check, and before `EXIT_HANDLERS`, which hold the only delivery paths: `sendAsyncAnswer`, `wakeOnExitTwo`, and `notifyAsyncRewakeSummary`. It tests `claudeEvent === "Notification"` only, so it hides no other event's result.
- **Key filter** (`terminal-key.ts`): a printable key, Enter, Backspace, an arrow key in its legacy, Kitty, and modifier forms, a lone Escape, a Kitty press or repeat, and a bracketed paste all read as a key. No ordinary key matches a report pattern. The patterns are anchored and backtrack only linearly. The only key that reads as a report is SCO-mode F1 `ESC [M` (recorded as 9.28).
- **Questionable decision 9.29**: this extension has one other terminal listener, `edge/fork-wait-ui.ts:54`. It consumes only a lone Escape, and only while a typed waiting fork runs. A typed fork starts from a typed line, whose keys and `input` already cancel the clock, so this listener cannot hide a key from an armed clock. Pi's editor is the focused component, which pi-tui calls after every listener (`pi-tui dist/tui.js:813-874`). Only a third-party extension that consumes keys could hide one. A second guard at the fire through `ctx.ui.getEditorText()` (Pi 1.9.1 has it, `types.d.ts:163`) would cost one call. It would also differ from the evidence: Claude Code's rule is "you haven't typed since" the turn ended (hooks.md:2698), so text typed during the run does not block the notice. The probe left that case unverified. So the guard is not warranted, and 9.29 is not a finding.
- **Bus**: the end id rule follows pi-subagents. A forged or repeated end with an unknown id changes nothing, and an end of a known id ends that run early (T-09-05, accepted). The cap and `lostRunningRun` fail closed. Listeners run once per transition to no running run, from a snapshot.
- **Name verdicts**: one `node:vm` run with one 500 ms limit. The script text is fixed, a pattern is only a `RegExp` source, and a pattern without a verdict gets no reason. The PostModelSwitch verdicts are unchanged: the same names, the same tests, and callers that read `.has` only.
- **Admission and reasons**: no matcher, `""`, `*`, `idle_prompt`, `idle_prompt|permission_prompt`, and `idle_.*` give no reason. `permission_prompt`, `Idle_Prompt`, and `idle_(` give `{hook matcher mismatch}`, and the plugin still installs without `--partial`. `info` keys its note on the event and the matcher. The test is exact and case-sensitive.
- **Wiring**: the idle `agent_settled` registers before the bridge's settle handler (`event-router.ts:1927` before `:2108`). The delay is read once in `index.ts:292` through the pure reader, and a value outside 1 to 2147483647 gives 60000. No new `process.env` read was added outside `index.ts`.
- **Payload**: exactly the common fields, `hook_event_name`, `message`, and `notification_type`.
- **Harness**: `addTuiExtension` adds to a field of the per-scenario `ScenarioWorld`, so no extension reaches another scenario. No step sleeps blindly, and every wait has a 20 s deadline. The stand-in's payloads hold only fields that pi-subagents 0.89.2 itself sends.
- **Tests moved to `PermissionRequest` and `Elicitation`**: the assert counts are equal (09-01-SUMMARY), and the diff removes no assertion.

## Warnings

### WR-01: A workflow child that its workflow does not wait for never holds the idle clock, so the idle hook runs while it still works

**File:** `extensions/pi-claude-marketplace/platform/subagent-bus.ts:23-26, 118-126, 169`
**Issue:** `heldRunIdOf` returns no id for a start that carries `parentWorkflowRunId`. The header gives two reasons: "the workflow's own run or tool call covers it", and "pi-subagents may report the child's end to the workflow alone". pi-subagents 0.89.2 disproves both:
- A workflow child whose script sets `async: true` is not awaited. `prepareWorkflowChildLaunchParams` sets `workflowAwaitAsync: true` only when `async` is omitted (`src/runs/foreground/subagent-executor.js:4650-4657`), and `waitForWorkflowAsyncSingleResult` returns at once without that flag (`:3130`). Such a child is a background run that outlives the workflow's tool call. Its start still carries `parentWorkflowRunId` (`:3284`, emitted at `src/runs/background/async-execution.js:2157-2179`).
- Each child's end reaches the bus. An awaited child's end is announced by `emitWorkflowAwaitedChildComplete` (`subagent-executor.js:3037-3059`, called from `:3065`). An un-awaited child writes its result to the normal result path (`async-execution.js:2031`), so the result watcher emits its `subagent:async-complete` (`result-watcher.js:555`).

Failing sequence: the model calls a foreground workflow whose script starts a child with `async: true`. The workflow's tool call returns, and the run ends while the child still runs. `runEnded` reads `backgroundRunning() === false` and arms. After 60 s the idle hook runs while the background child still works. D-RG9-01 says: "While a background child runs, it waits." Questionable decision 9.16 records this exclusion, but on a premise the code above shows false. It lets a hook run when it must not.
**Fix:** Keep workflow children in the running list. Their ends do reach the bus, so the list empties as before. A child whose end is lost (for example, an awaited child killed when its workflow aborts) holds the clock for the rest of the load. That is the A5 hold, the safe side.
```ts
// The run id of a start that the running list keeps: none for a malformed
// payload or one whose getter throws. A workflow's child is kept: a child that
// its workflow does not await outlives the workflow's call, and pi-subagents
// announces every child's end on `subagent:async-complete`.
function heldRunIdOf(payload: unknown): string | undefined {
  return runIdOf(payload);
}
```
Rewrite the header lines 23-26 to match. Also invert `test/platform/subagent-bus.test.ts:378` ("a workflow's child is not a running run"): a child now holds the bus until its end.

### WR-02: Already-defended-elsewhere — the fire's empty-bucket return repeats what `collectBucketOutcomes` already does

**File:** `extensions/pi-claude-marketplace/bridges/hooks/idle-notification.ts:157-160`
**Category:** necessity
**Issue:** `runIdleHooks` returns when `getRoutingBucket("Notification")` is empty. That state is harmless without the return. On an empty bucket, `collectBucketOutcomes` (`dispatch.ts:289-303`) builds an empty `matchingHooks` list (`dispatch.ts:243-256`), and `runHooks` runs `Promise.all([])` (`dispatch.ts:262-272`), so nothing starts and nothing is read. 09-04-SUMMARY records this as mutant G16, which survived as an equivalent mutant. No test can tell the guard apart from its absence.
**Fix:** Remove lines 157-160 and pass `deps.runtime.getRoutingBucket("Notification")` straight to `collectBucketOutcomes`. Drop the matching unit case `a fire with no routed Notification hook left runs no hook` (`idle-notification.test.ts:758`), or keep it as a behavior case, which passes either way.

## Info

### IN-01: The timer callback has no guard, so a `backgroundRunning` that throws would end Pi

**File:** `extensions/pi-claude-marketplace/bridges/hooks/idle-clock.ts:53-66, 71-73`; `extensions/pi-claude-marketplace/bridges/hooks/idle-notification.ts:71-77`
**Issue:** `fire` calls `options.backgroundRuns.backgroundRunning()` inside the `setTimeout` callback, and no try/catch wraps it. A throw there reaches Node's uncaught-exception path, which goes against NFR-2. The arm (`runEnded`) is guarded by the `agent_settled` catch; this site is not. Today's binding, `() => lostRunningRun || running.length > 0` (`subagent-bus.ts:191`), cannot throw, so this is robustness only. The module header claims that no handler throws past a Pi event, and a timer callback is outside that claim.
**Fix:** Pass a guarded reader in the glue, for example `backgroundRunning: () => { try { return options.backgroundRuns.backgroundRunning(); } catch (error) { hookDebugLog(...); return true; } }`. A throw then reads as "running", which is the safe side.

### IN-02: The "no runs" Thens read the hook log at the witness line, three delays after a wrong fire, and T7 does not check that the run ended before the child

**File:** `features/step_definitions/hook/idle-notification.steps.ts:100-112, 210-225`; `features/step_definitions/hook/runs.steps.ts:197-199`
**Issue:** `Then the hooks record no runs` reads the log snapshot that the When took when the witness line came. That is four delays after the last chance, so three delays after a fire that should not happen: 3 s in T3 and R1, 6 s in T4. A wrongly armed hook whose start takes longer than that on a loaded runner would be missed, and the scenario would pass. In T7, the first When waits only for the stand-in's `completed` line. If the run's `agent_settled` comes after the child's end (a slow model turn under load), the clock never holds. The first `no runs` Then then passes without proving the hold. This only weakens the evidence; no scenario fails because of it.
**Fix:** In the negative Whens, wait for the witness line and then read the hook log once more before the Then (or give the witness more delays). In the background When, also wait for the settle line, and assert that it came before the `completed` line.

### IN-03: The print scenario cannot fail on this phase's code, and its title names a cause it does not prove

**File:** `features/hook/idle-notification.feature:236-251`
**Issue:** 09-05-SUMMARY (9.37) shows that P1 stays green with both the mode check and `unref()` removed, because print mode raises `session_shutdown` and the stop clears the timer. The title says "because the idle clock never keeps pi alive", but the scenario never reaches a state where the timer's `unref()` matters. Only the unit case `startUnrefIdleTimer` proves the unref.
**Fix:** Retitle it as a guard, for example "A print run with an idle_prompt Notification hook exits after its reply". Or note in the feature description that it guards the shutdown path and proves neither the mode check nor the unref.

### IN-04: The feature description says the scenarios set the delay to 1000 ms

**File:** `features/hook/idle-notification.feature:5-6`
**Issue:** "The scenarios set the delay to 1000 ms through its variable" is wrong for the key scenario, which sets 2000 (line 187). It is also wrong for the print scenario, which sets none and runs on the 60000 default (line 236).
**Fix:** "The terminal and RPC scenarios set a short delay through its variable, and the idle witness ..."

### IN-05: The factory passes the idle option in a pi-subagents background child, so only the arm's guard keeps the clock off there

**File:** `extensions/pi-claude-marketplace/index.ts:291-295`
**Issue:** The factory already reads `const child = isSubagentChild(process.env)` (`index.ts:152`), but it passes `idleNotification` in every load. In a background child, the four idle sites and the bus listener register, and only `inCurrentSession()` (`CHILD_EVENT_POLICY.Notification: "suppress"`) and the mode check stop the arm. Behavior is correct (unit cases G7 and G11). Still, the review brief's invariant, "no option where no clock may run", holds only through those guards.
**Fix:** Optional: `...(child ? {} : { idleNotification: { ... } })`. Then a child registers no idle site, and the arm's child guard stays as a second layer.

---

_Reviewed: 2026-12-19T23:47:53Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
