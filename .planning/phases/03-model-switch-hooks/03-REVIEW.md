---
phase: 03-model-switch-hooks
reviewed: 2026-12-15T21:33:07Z
depth: standard
iteration: 1
files_reviewed: 120
files_reviewed_list:
  - docs/competitive-analysis/README.md
  - docs/competitive-analysis/anthara-pi-claude.md
  - docs/competitive-analysis/pi-code-areas.md
  - docs/competitive-analysis/pi-code.md
  - docs/hooks-compatibility.md
  - docs/json-output.md
  - docs/output-catalog.md
  - docs/prd/parity-gaps-prd.md
  - docs/research/claude-hooks-vs-pi-events.md
  - docs/research/claude-model-switch-hooks.md
  - docs/research/parity-gaps/hooks.md
  - extensions/pi-claude-marketplace/bridges/hooks/async-rewake/rewake-text.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts
  - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-payload.ts
  - extensions/pi-claude-marketplace/bridges/hooks/model-resume.ts
  - extensions/pi-claude-marketplace/bridges/hooks/model-switch-cost.ts
  - extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/post-model-switch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/runtime.ts
  - extensions/pi-claude-marketplace/bridges/hooks/timeout.ts
  - extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts
  - extensions/pi-claude-marketplace/domain/components/hook-events.ts
  - extensions/pi-claude-marketplace/domain/components/hooks.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/claude-model-names.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/matcher.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/partition.ts
  - extensions/pi-claude-marketplace/domain/hooks-composition.ts
  - extensions/pi-claude-marketplace/domain/hooks-resolution.ts
  - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
  - extensions/pi-claude-marketplace/domain/resolver-types.ts
  - extensions/pi-claude-marketplace/orchestrators/import/execute.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-row.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/notify.ts
  - extensions/pi-claude-marketplace/orchestrators/types.ts
  - extensions/pi-claude-marketplace/platform/pi-api.ts
  - extensions/pi-claude-marketplace/shared/concerns/hooks.ts
  - extensions/pi-claude-marketplace/shared/notification-types.ts
  - extensions/pi-claude-marketplace/shared/notification-wire.ts
  - extensions/pi-claude-marketplace/shared/notify-reasons.ts
  - features/hook/configuration.feature
  - features/hook/handler-types.feature
  - features/hook/model-switch.feature
  - features/lib/scripted-model/extension.ts
  - features/lib/scripted-model/rpc-turn.ts
  - features/lib/turn-records.ts
  - features/plugin/apply.feature
  - features/plugin/enable.feature
  - features/plugin/import.feature
  - features/plugin/install-dependencies.feature
  - features/plugin/update.feature
  - features/step_definitions/hook/async.steps.ts
  - features/step_definitions/model.steps.ts
  - features/step_definitions/session.steps.ts
  - features/support/world.ts
  - test/architecture/catalog-uat/catalog-contract.test.ts
  - test/architecture/catalog-uat/catalog-parser.test.ts
  - test/architecture/catalog-uat/catalog-wire.test.ts
  - test/architecture/catalog-uat/fixtures/plugin-info.ts
  - test/architecture/catalog-uat/fixtures/plugin-install.ts
  - test/architecture/closed-set-enrollment.test.ts
  - test/architecture/compat-01-no-expansion.test.ts
  - test/architecture/hooks-foundation.test.ts
  - test/architecture/hooks-lifecycle.test.ts
  - test/architecture/hooks-translators.test.ts
  - test/architecture/notify-closed-set-locks.test.ts
  - test/bridges/hooks/async-rewake/rewake-text.test.ts
  - test/bridges/hooks/dispatch-exec.test.ts
  - test/bridges/hooks/dispatch.test.ts
  - test/bridges/hooks/event-adapters.test.ts
  - test/bridges/hooks/event-router.test.ts
  - test/bridges/hooks/hook-payload.test.ts
  - test/bridges/hooks/if-field/index.test.ts
  - test/bridges/hooks/model-resume.test.ts
  - test/bridges/hooks/model-switch-cost.test.ts
  - test/bridges/hooks/model-switch.test.ts
  - test/bridges/hooks/payloads/post-model-switch.test.ts
  - test/bridges/hooks/runtime.test.ts
  - test/bridges/hooks/timeout.test.ts
  - test/bridges/hooks/wire-protocol.test.ts
  - test/domain/components/hook-events.test.ts
  - test/domain/components/hooks.test.ts
  - test/domain/components/hooks/claude-model-names.test.ts
  - test/domain/components/hooks/handler-types.test.ts
  - test/domain/components/hooks/matcher.test.ts
  - test/domain/components/hooks/partition.test.ts
  - test/domain/hooks-composition.test.ts
  - test/domain/hooks-resolution.test.ts
  - test/domain/plugin-resolver.test.ts
  - test/domain/resolver-types.test.ts
  - test/index.test.ts
  - test/orchestrators/import/execute.test.ts
  - test/orchestrators/plugin/enable-disable.test.ts
  - test/orchestrators/plugin/info.test.ts
  - test/orchestrators/plugin/install-cascade.messaging.test.ts
  - test/orchestrators/plugin/install-cascade.test.ts
  - test/orchestrators/plugin/install-flow-dependency-ledger.test.ts
  - test/orchestrators/plugin/install-flow-ledger.test.ts
  - test/orchestrators/plugin/install-outcome.test.ts
  - test/orchestrators/plugin/shared.test.ts
  - test/orchestrators/plugin/update-row.test.ts
  - test/orchestrators/plugin/update-swap.test.ts
  - test/orchestrators/reconcile/apply.test.ts
  - test/orchestrators/reconcile/notify.test.ts
  - test/shared/concerns/hooks.test.ts
  - test/shared/notification-types.test.ts
  - test/shared/notification-wire.test.ts
  - test/shared/notify-reasons.test.ts
findings:
  critical: 1
  warning: 4
  info: 9
  total: 14
  necessity: 1
status: issues_found
---

# Phase 3: Code Review Report

**Reviewed:** 2026-12-15T21:33:07Z
**Depth:** standard
**Files Reviewed:** 120
**Status:** issues_found

## Summary

I reviewed the change `git diff b457e05e..HEAD` on `features/runtime-gaps`. It adds `PostModelSwitch` on Pi's `model_select` and on a resume, the canonical-name fold, the cost fields, the model-switch slot with its 5-second wait, the `{hook matcher mismatch}` reason on every surface, and the `MATCHER_RULES` refactor. I read every changed source file in full and read the changed tests, scenarios, and documents against them. I also read the Pi 1.9.1 code that the wait depends on (`agent-session.js`, `_startRun`, `prompt`, `isStreaming`).

What holds:

- The fold reproduces all 289 rows of the research appendix. I ran every row through `canonicalModelName` with a probe script: 0 mismatches, and every id is a literal case in the test file. An empty id, a 100,000-character id, an id that repeats a name 2,000 times, fullwidth letters, and `constructor` / `__proto__` all return quickly and correctly. The fold never indexes an object by the id.
- NFR-2 holds on the `model_select` and resume paths. Every context getter is read inside the builder that `startSwitchRun` calls inside a `try`, and the run carries a `.catch`.
- Child suppression covers both paths. A `/reload` after a resume returns before the resume check. The stale-generation guards are in place. The matcher text passes `forMessage` in the note and the debug line. The new reason reaches the same 16 files as `hook type mismatch`, in the same order and at severity info. `STATE_SCHEMA_VERSION` stays 4, and no persisted field was added. The cost fields never emit `null`, `NaN`, or a negative value.
- `MATCHER_RULES` gives the same results as before for the eleven existing events in `routedMatcher`, `matcherCondition`, `entryFires`, and the plain-stdout table.

The main problem is the 5-second wait. It runs before `before_agent_start` drains the prompt-context buffer. While it runs, Pi already counts the session as busy, so a message that the user types during the wait is a steer. That steer's `input` empties the buffer, and the hook context of the prompt being started is lost (CR-01). The slot has three more weaknesses:

- A switch that starts no run leaves the previous switch's text in the slot (WR-01).
- A hook that does not end makes every later prompt wait 5 seconds again, and only the hook's own timeout limits this (WR-02).
- The contract that a slot run never rejects is not stated, and nothing enforces it (WR-03).

The D-RG3-02 report also adds a new place where a regular expression from a plugin is run: at every hooks parse, which includes each bridge load. A catastrophic pattern hangs the Pi process there (WR-04).

## Critical Issues

### CR-01: A message typed during the 5-second wait drops the current prompt's UserPromptSubmit context

**File:** `extensions/pi-claude-marketplace/bridges/hooks/event-router.ts:383-391`, `:448-462`; `extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts:990-1004`, `:1058-1060`
**Issue:** `createBeforeAgentStartHandler` now awaits `takeModelSwitchPart` (at most 5 s), and only then calls `startRun`, which drains `pendingPromptContext`. Pi marks the run active before it emits `before_agent_start`. `_startRun` sets `_isAgentRunActive = true`, `isStreaming` returns `_isAgentRunActive`, and the Pi comment says "messages sent while before_agent_start handlers run are queued into this run" (`node_modules/@earendil-works/pi-coding-agent/dist/core/agent-session.js:1144-1146, 1515-1523, 1786`). Such a queued message still runs the extension `input` handlers. The bridge's UserPromptSubmit composite handler calls `dropStalePromptContext` for every `input` before anything else (`dispatch.ts:1058-1060`). That function drains `pendingPromptContext` without any condition (`dispatch.ts:991`). So if a switch's hooks are still running and the user types a steer within the 5-second wait, the UserPromptSubmit `additionalContext` that the starting run's own prompt buffered is dropped. The only trace is the debug line "dropped 1 stale UserPromptSubmit context(s)". The model never sees that context. Before this phase, the drain ran without an `await` in the main session, so this window did not exist. The wait creates it, and it can last up to 5 s. The unit case "a registration that went stale during the wait sends nothing and drains nothing" (`test/bridges/hooks/event-router.test.ts:2158`) pins that the buffer stays undrained during the wait, which is the condition that allows the loss.
**Fix:** Take the prompt contexts and record the run start before the wait. Only the switch part should wait:

```ts
const startedByRewake =
  event.messageType === "custom" && event.message.customType === REWAKE_CUSTOM_TYPE;
runtime.recordRunStart(startedByRewake);
const promptParts = promptContextParts(runtime.drainPendingPromptContext());
const switchPart = startedByRewake ? undefined : await takeModelSwitchPart(runtime);
if (runtime.currentGeneration() !== capturedGeneration) {
  return undefined;
}
const content = [switchPart, ...promptParts].filter((part) => part !== undefined);
return content.length === 0
  ? undefined
  : { message: { customType: HOOK_CONTEXT_MESSAGE_TYPE, content, display: false } };
```

Add a unit case: begin an unsettled switch, append a prompt context, start the handler, call the UserPromptSubmit `input` handler with `streamingBehavior: "steer"` during the wait, then settle the switch. The run's message must still hold the prompt context. Change the stale-generation case to match.

## Warnings

### WR-01: A switch that starts no run keeps the previous switch's text in the slot

**File:** `extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts:168-176`, `:235-239`
**Issue:** `startSwitchRun` replaces the slot only when the bucket is not empty and the input builder returns an event. Two paths leave the slot of an earlier switch in place:

- The bucket is empty at the second switch. The routing table changes without a reload: `uninstall` and `disable` call `rebuildRoutingTables` (`orchestrators/plugin/uninstall.ts:259-261`, `enable-disable.ts`).
- The builder throws, for example on a stale `getContextUsage` or `getBranch`. The throw is caught at `:237` after the slot was left as it was.

In both cases the next prompt carries the text of the hooks of switch N-1, about a model that is no longer the session's model. That breaks "last switch wins" (D-RG3-05). The unit case "a switch with an empty bucket leaves the slot empty" (`test/bridges/hooks/model-switch.test.ts:703`) starts from an empty slot, so it cannot see this.
**Fix:** Every dispatched (non-`restore`) switch must replace the slot first, for example by calling `runtime.beginModelSwitch(Promise.resolve([]))` (or a `clearModelSwitch()`) before the bucket check and before the builder runs. Add cases for "earlier slot, then empty bucket" and "earlier slot, then throwing builder".

### WR-02: A hook that does not end makes every later prompt wait 5 seconds, for as long as the hook's own timeout

**File:** `extensions/pi-claude-marketplace/bridges/hooks/event-router.ts:397-415`
**Issue:** `takeModelSwitchPart` leaves an unsettled run in the slot and waits the full `MODEL_SWITCH_WAIT_MS` again at every run start. Nothing records that a slot was already waited for, so the code does not limit the number of waits to the "one more wait" that the plan accepted. The only limit is the hook's timeout. That is 30 s by default (`timeout.ts:87`), but a plugin's own `timeout` wins (`resolveTimeoutSeconds`: "A positive, finite `raw` ... wins over every default"). A PostModelSwitch hook with `timeout: 600` that hangs adds 5 s to every prompt for 10 minutes. A hook that ignores SIGTERM adds 5 s more. Research Pitfall 5 names the hazard, and `docs/hooks-compatibility.md:309` does not say that the delay repeats.
**Fix:** Give the slot a `waited` flag. The first run start waits up to 5 s and sets it. Later run starts take the run only if it has already settled (`settlesWithin(slot.run, 0)` or a settled flag that the run's `.then` sets) and never wait again. If the "wait again" behavior is wanted, cap it at one extra wait and document the cap.

### WR-03: The rule that a slot run never rejects is not stated and not enforced, and a rejection would throw in `before_agent_start` and leave an unhandled rejection

**File:** `extensions/pi-claude-marketplace/bridges/hooks/runtime.ts:156-161`; `extensions/pi-claude-marketplace/bridges/hooks/event-router.ts:404, :414, :1393-1405`
**Issue:** `beginModelSwitch(run: Promise<readonly string[]>)` accepts any promise, and its doc comment does not say that the run must not reject. Only a comment inside `model-switch.ts:159-160` says so. If a run ever rejects, `settlesWithin` re-throws through `Promise.race`, so `before_agent_start` throws (NFR-2). `await slot.run` at `:414` throws too. When the 5-second timer wins first, the derived promise `promise.then(() => true)` in `settlesWithin` is left with no handler. Its later rejection is then an unhandled rejection that can reach the process. The 03-03 summary (Questionable decision 4) admits that nothing guards this. The one producer catches today, but the API invites a second producer, and the Phase 4 and 9 events are said to follow this path.
**Fix:** Enforce the rule where the run is stored: `modelSwitchSlot = { run: run.catch(() => []) }` in `beginModelSwitch`. Then the rule holds for any caller. Also state it in the doc comment. Add a runtime unit case with a rejecting run.

### WR-04: A plugin's PostModelSwitch regular expression is run at every hooks parse and inside `model_select`, so a catastrophic pattern hangs Pi

**File:** `extensions/pi-claude-marketplace/domain/components/hooks/claude-model-names.ts:136-139`; `extensions/pi-claude-marketplace/domain/components/hooks/partition.ts:161-173, :190-193`; `extensions/pi-claude-marketplace/bridges/hooks/event-router.ts:300, :1127`; `extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts:186`
**Issue:** `recordMatcherMismatches` runs `matcherMatchesNoModelName` on every PostModelSwitch group, at every `partitionHooks` call. That covers install, update, enable, `info`, and the bridge's own parse of each staged `hooks.json` at every load (`event-router.ts:300`, `:1127`). The function tests the plugin's pattern against all 28 names, on the main thread. Before this phase, no plugin pattern ran at parse time. With a probe script, `matcherMatchesNoModelName("(.*.*)*X")` did not return within 30 s (`timeout` exit 124), and `^(.*)*X$` took about 95 ms. Such a plugin hangs every Pi start, and `/claude:plugin uninstall` cannot be reached to remove it. The same test also runs inside the `model_select` handler: `collectBucketOutcomes` runs `matchingHooks` before its first `await`, so it blocks Pi's `setModel`. Claude Code tests the pattern only at switch time, so the load-time hang is new with this phase.
**Fix:** Do not run plugin patterns at bridge load. The bridge does not use `matcherMismatched`, so compute it only on the resolver path (install, update, enable, `info`), for example with a flag to `partitionHooks` or a separate call from `hooks-composition.ts`. Also limit the work there. Either refuse to evaluate, and report as `{hook matcher mismatch}`, a pattern longer than a small limit or one with nested quantifiers, or run the 28 tests under a time budget and treat a pattern that exceeds it as matching nothing. Record the run-time exposure in `docs/hooks-compatibility.md` as parity with Claude Code.

## Info

### IN-01: Comments that no longer match the code

**File:** `extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts:123-124`; `extensions/pi-claude-marketplace/bridges/hooks/event-router.ts:575-579`; `extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts:259-264`; `extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts:978-992`
**Issue:**

- `plainStdoutResult` still says that plain stdout is context "on SessionStart and UserPromptSubmit, and is ignored on every other event". `PLAIN_STDOUT_IS_CONTEXT` makes it context on UserPromptExpansion and PostModelSwitch too.
- The `routedMatcher` doc says "a tool name for the rest", but PostModelSwitch now gets `parseNameMatcher`.
- `ledgerHookReasons` says "Every row that a ledger run materializes reads them here so their order cannot drift apart". The install row (`install-flow-ledger.ts:481-498`) and the update row (`update-row.ts:146-151`) still write the three tokens inline.
- In `apply.ts`, the doc block for `installedRowDegradation` now sits above the new `type InstalledRowDegradation` alias, not above the function.

**Fix:** Update the four comments. Better still, make `composeInstalledRow` and `updatedRowFromOutcome` call `ledgerHookReasons`, so that the claim holds.

### IN-02: Test titles cite the wrong requirement

**File:** `test/bridges/hooks/model-switch.test.ts:230`, `:250`
**Issue:** "HEVT-02: a switch with no previous model and no token count leaves both fields out" and "HEVT-02: a session with no context usage leaves context_tokens out" test the input fields (HEVT-01 / D-RG3-03). HEVT-02 is the never-match report.
**Fix:** Change the titles to cite `D-RG3-03`.

### IN-03: `docs/hooks-compatibility.md` says the second run "carries the text" without a condition

**File:** `docs/hooks-compatibility.md:309`
**Issue:** "the run after it waits again and carries the text" is true only if the hooks end within that second wait. Otherwise that run also goes without the text, and every later run waits again (WR-02).
**Fix:** Write: "the next run waits again, up to 5 seconds, and carries the text if the hooks have ended by then". Or describe the bound that WR-02 adds.

### IN-04: `claude-hooks-vs-pi-events.md` contradicts itself about `model_select`

**File:** `docs/research/claude-hooks-vs-pi-events.md:118`, `:175-191`
**Issue:** Row 25 still says that the event fires on "session restore", with `source` `restore`. The probe and `docs/research/claude-model-switch-hooks.md` establish that Pi 1.9.1 never emits `restore`. The new `model_select` text, which names its Claude analog `PostModelSwitch`, stays under the heading "Pi events with no Claude analog" (03-09 Questionable decision 6).
**Fix:** Say on row 25 that `restore` is declared but never emitted. Move the `model_select` row to the cross-mapping table, or rename the section.

### IN-05: `promptCacheWarm` gives a definite answer from a timestamp it cannot read

**File:** `extensions/pi-claude-marketplace/bridges/hooks/model-switch-cost.ts:133-134`
**Issue:** `now - Date.parse(touch.timestamp) < seconds * 1000`. A timestamp that does not parse gives `NaN`, so the field reads `false` (cold). By D-RG3-03, an unknown value should leave the field out. A timestamp in the future, for example after a clock change, reads `true` for any time span.
**Fix:** If `Date.parse` is not finite, return `undefined`. Decide whether a negative age counts as warm, and pin the choice with a unit case.

### IN-06: On a resume, `prompt_cache_warm` reads the startup-default model, which the project's own probe contradicts

**File:** `extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts:132-137`
**Issue:** On a resume, `measuredFields` gets `from` = the fresh (startup-default) model. That model is the one the resumed branch moved away from, so its last cache touch is usually old or absent, and the field reads `false` or is left out. In probe 7 (`docs/research/claude-model-switch-hooks.md:59`), Claude Code sent `prompt_cache_warm: true` on a resume from `claude-opus-5-5` to `claude-haiku-4-5` after one stub answer. The session had switched to haiku before that answer, so opus most likely never answered. Assumption A8 records this choice as not verified upstream. It is not a defect, but the evidence on file points the other way.
**Fix:** Either note probe 7 next to A8 in the evidence file, or, for `source: "resume"`, compute the field from the restored model's (or the session's) last touch.

### IN-07: The `closed-set` rule and the key set of `NON_TOOL_EVENT_CLOSED_SETS` are still linked only by a cast

**File:** `extensions/pi-claude-marketplace/domain/components/hooks/partition.ts:98-102`; `extensions/pi-claude-marketplace/domain/components/hook-events.ts:386-390`
**Issue:** `closedSetMatcherCondition(event as keyof typeof NON_TOOL_EVENT_CLOSED_SETS, ...)`. A future event whose rule is `closed-set` but which is added to the `Exclude<...>` list of the closed-set table compiles, and then throws at `closedSet.has` at install. This is the kind of unforced place that this phase set out to remove for Phases 4 and 9.
**Fix:** Derive the key type of the closed-set table from `MATCHER_RULES`, for example `{ [E in BucketAEvent]: (typeof MATCHER_RULES)[E] extends "closed-set" ? E : never }[BucketAEvent]`. Then the `satisfies` forces a set for exactly the `closed-set` events, and the cast can go.

### IN-08: Generality without instantiation: `MatcherMismatchedHook["event"]` is a mapped type over one event, and its only consumer ignores the event

**File:** `extensions/pi-claude-marketplace/domain/components/hooks/partition.ts:36-41, :155-157`; `extensions/pi-claude-marketplace/orchestrators/plugin/info.ts:1143-1151`
**Category:** necessity
**Issue:** The `event` field is computed from `MATCHER_RULES` and has a type guard `isModelNameEvent`. Today it can only be `"PostModelSwitch"`. Yet `distinctMatchers` removes duplicates by matcher text alone (03-05 Questionable decision 2). The generality is not honored where it would matter: if a second event ever got the `model-name` rule, `info` would merge its notes with PostModelSwitch's. This judgment rests on future intent, so it is Info.
**Fix:** Either type the field as `"PostModelSwitch"` and drop the guard, or keep the mapped type and key `distinctMatchers` on `${event}\u0000${matcher}`.

### IN-09: The model-switch module reads `process.env` directly, so the tests change the global environment

**File:** `extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts:80`; `test/bridges/hooks/model-switch.test.ts:59-73`
**Issue:** `measuredFields` calls `cacheRetention(process.env)`. The handlers take `clock` as a parameter (03-08), but not the environment. So the tests set and restore `process.env.PI_CACHE_RETENTION`, which is shared state between test files that run in one process. The project rule is that a dependency a test must replace is a parameter.
**Fix:** Add an `env` parameter, defaulted to `process.env`, next to `clock` on `modelSelectHandlerFor` and `resumeModelSwitchFor`, and pass it to `measuredFields`.

---

_Reviewed: 2026-12-15T21:33:07Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
