---
phase: 07-skill-and-command-model
reviewed: 2026-12-19T06:17:35Z
depth: standard
files_reviewed: 62
files_reviewed_list:
  - extensions/pi-claude-marketplace/bridges/agents/convert.ts
  - extensions/pi-claude-marketplace/bridges/commands/staged-command.ts
  - extensions/pi-claude-marketplace/bridges/commands/types.ts
  - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts
  - extensions/pi-claude-marketplace/domain/claude-model.ts
  - extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts
  - extensions/pi-claude-marketplace/domain/run-settings.ts
  - extensions/pi-claude-marketplace/edge/command-invocation.ts
  - extensions/pi-claude-marketplace/edge/command-tool.ts
  - extensions/pi-claude-marketplace/edge/fork-output.ts
  - extensions/pi-claude-marketplace/edge/run-model.ts
  - extensions/pi-claude-marketplace/edge/run-settings.ts
  - extensions/pi-claude-marketplace/edge/skill-aliases.ts
  - extensions/pi-claude-marketplace/edge/skill-read.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts
  - extensions/pi-claude-marketplace/orchestrators/run-settings/run-entry.ts
  - extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts
  - extensions/pi-claude-marketplace/shared/own-model-switch.ts
  - features/hook/model-switch.feature
  - features/lib/input-rewriter.ts
  - features/lib/real-subagent-child.ts
  - features/lib/scripted-model/extension.ts
  - features/lib/scripted-model/script.ts
  - features/lib/subagent-launch-stand-in.ts
  - features/skill/frontmatter.feature
  - features/skill/run-model.feature
  - features/slash-command/frontmatter.feature
  - features/slash-command/manifest-forms.feature
  - features/slash-command/run-model.feature
  - features/step_definitions/companion.steps.ts
  - features/step_definitions/model.steps.ts
  - features/step_definitions/session.steps.ts
  - features/step_definitions/skill/fork.steps.ts
  - features/support/world.ts
  - test/bridges/commands/stage.test.ts
  - test/bridges/commands/staged-command.test.ts
  - test/bridges/hooks/event-router.test.ts
  - test/bridges/hooks/model-switch.test.ts
  - test/bridges/skills/stage.test.ts
  - test/domain/claude-model.test.ts
  - test/domain/invocation-frontmatter.test.ts
  - test/domain/run-settings.test.ts
  - test/edge/command-invocation.test.ts
  - test/edge/command-tool.test.ts
  - test/edge/run-model.test.ts
  - test/edge/run-settings.test.ts
  - test/edge/skill-aliases.test.ts
  - test/edge/skill-read.test.ts
  - test/index.test.ts
  - test/orchestrators/fork/run-fork.test.ts
  - test/orchestrators/run-settings/run-entry.test.ts
  - test/orchestrators/run-settings/run-record.test.ts
  - test/shared/own-model-switch.test.ts
  - docs/competitive-analysis/README.md
  - docs/competitive-analysis/pi-code-areas.md
  - docs/competitive-analysis/pi-code.md
  - docs/hooks-compatibility.md
  - docs/prd/parity-gaps-prd.md
  - docs/research/claude-skill-model.md
  - docs/research/parity-gaps/skills-commands.md
  - docs/skills-commands-compatibility.md
findings:
  critical: 1
  warning: 5
  info: 5
  total: 11
  necessity: 0
status: issues_found
---

# Phase 7: Code Review Report

**Reviewed:** 2026-12-19T06:17:35Z
**Depth:** standard
**Files Reviewed:** 62
**Status:** issues_found

## Summary

I reviewed the phase 7 changes (`git diff c5469dc9..HEAD`). I read the run record, the own-switch mark, the hooks skip, the five edge start sites, the resolver, the session entry and heal, the fork definition, and the command staging in full. I checked the timing claims against Pi 1.9.1 (`node_modules/@earendil-works/pi-coding-agent/dist/core/agent-session.js`). Pi awaits its agent listeners and `agent_settled`, and it defers a prompt sent during `agent_settled`. `setModel` awaits `checkAuth` before it changes anything, and Pi does not serialize two `setModel` calls.

The resolver (`domain/claude-model.ts`), the run entry schema (an entry of the earlier shape still parses), the heal's registry lookup with key (T-07-07), the fork definition (T-07-18: only a registry `provider/id` is written), and the command map staging (JSON-quoted and checked by read-back) hold up. No start by the model reaches `typedStart`.

What is wrong:

- **Level after a user's pick (CR-01).** When the user picks another model during a run with a model, the code restores the session's level at the end of the run. 07-CONTEXT R4 says that neither the model nor the level changes, and the compatibility page tells users the same. The page also contradicts itself.
- **User pick during the bridge's own switch (WR-01).** Pi's `checkAuth` await lets a user's pick land inside the bridge's own switch. The session can then stay on the skill's model with no debug line, a path that no SUMMARY lists.
- **Single-slot mark (WR-02).** The mark is one slot that `end()` clears without a check, so any overlap of two own switches breaks D-RG7-05.
- **Notify outside the try (WR-03).** A notify that throws in two `input` handlers rejects the handler after the skill's `!` commands ran.
- **Docs (WR-04, WR-05).** Two hooks statements claim behavior or proof that the code and the scenarios do not give.

The structural findings block was not provided. Necessity review: `.claude/gsd-core/references/necessity-review.md` was read, and no finding met its evidence rule.

## Critical Issues

### CR-01: A user's model pick during a run with a model still gets the session's level back, against R4 and the docs

**File:** `extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts:491-495, 421-429`
**Issue:** `modelSelected` takes the level that Pi sets for the user's pick as the level the record set (`record.set = level`, lines 491-495). At the end of the run, the first branch of `close` is skipped because `modelLeft` holds. The `else if (record.set !== undefined && level === record.set)` branch (line 427) then calls `pi.setThinkingLevel(record.restore)`. So the user keeps the picked model, but the level goes back to the level from before the run.

Failing sequence:
1. The session runs on `faux-1` at `low`, and Pi's default level is `medium`.
2. The user types `/skill:demo-review` with `model: haiku`.
3. During the run, the user picks `claude-opus-5-5`. Pi sets `medium`, and `record.set` becomes `medium`.
4. At `agent_settled`, the level is `medium`, which equals `record.set`, so the record sets `low`.
5. The session ends on opus at `low`.

This contradicts the locked intent and the documentation:
- 07-CONTEXT R4: "When the user picked another model, neither changes."
- `docs/skills-commands-compatibility.md:218`: "A model that you pick during the run stays after the run ... The session's level does not come back either."
- The same page says the opposite at `:117`: "If you switch the model during the run, the bridge takes the level that Pi sets for the new model as its own, so the session's level still comes back at the end."

The unit tests encode the code's behavior, not R4: `run-record.test.ts:1286-1302` and `:1431-1456` both expect `"set low"` after the pick. The scenario `features/skill/run-model.feature:168` checks only the model, so nothing at the scenario level proves the statement at `:218`, which the page's Status row cites.
**Fix:** Decide which rule holds and make the code, the tests, and both doc lines agree. If R4 holds, the record leaves the level alone once the user picked a model after a typed switch:
```ts
} else if (record.switched === undefined && record.set !== undefined && level === record.set) {
  pi.setThinkingLevel(record.restore);
}
```
If R4 holds, also add `Then pi's thinking level is "<Pi's level for opus>"` to the scenario at `run-model.feature:168`, with a session level that differs from Pi's default. Change the tests at `:1286` and `:1431`, and qualify `:117` for runs with a model. If the Phase 5 rule should win instead, amend R4 in 07-CONTEXT and fix `:218`.

## Warnings

### WR-01: A user's pick during the bridge's own switch is overwritten, and the session stays on the skill's model with no debug line

**File:** `extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts:305-321, 366-375, 411-424`
**Issue:** `switchModel` holds the mark across `await pi.setModel(target)`. Pi's `setModel` first awaits `this._modelRuntime.checkAuth(provider)` (`agent-session.js:2162`), and Pi has no lock between two `setModel` calls. A user's pick (RPC `set_model` or Ctrl+P) can therefore change the model while the record's switch waits:
1. `typedStart` sets `record.switched`, then calls `switchModel(S)`.
2. While `checkAuth` for the record's switch is pending, the user's `setModel(U)` completes and emits `model_select(U)`. The mark holds S, so the event is taken as the user's pick, and `modelLeft` becomes true.
3. The record's `setModel(S)` then resumes and puts the session on S.
4. At the end of the run, `modelLeft` holds, so `close` switches nothing back.

The session stays on the skill's model S, which the user did not pick, with no debug line. Neither the SUMMARY lists nor the docs' "session can stay on the skill's model" list (`docs/skills-commands-compatibility.md:276`) name this path.

The same window exists in `close`. A pick during the switch back is overwritten by the record's `setModel(restoreModel)`, so the user's pick is lost. The window is short for a provider whose key is an API key, but an OAuth refresh in `checkAuth` can make it long.
**Fix:** After `switchModel` resolves, check what Pi holds, not what the record asked for. For example, in `typedStart`, if `modelLeft` became true during the switch, switch back to the user's pick or at least write a debug line. In `close`, read the model before the switch (`current`) and, after it, skip the level restore when a `model_select` that the mark does not hold arrived during the await. At minimum, add the path to the documented list.

### WR-02: The own-switch mark is one slot that `end()` clears without a check, so overlapping own switches break D-RG7-05

**File:** `extensions/pi-claude-marketplace/shared/own-model-switch.ts:24-29`; `extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts:305-318, 459-475`
**Issue:** `begin` replaces the held target, and `end` sets it to `undefined` whatever it holds. If two `switchModel` calls overlap, the inner `end()` clears the outer target while the outer `setModel` is still pending. The outer switch's `model_select` then reaches both the hooks bridge (a `PostModelSwitch` run for the extension's own switch) and `modelSelected` (taken as a user pick, so `modelLeft` is set).

The record's own test `run-record.test.ts:1492` ("a run start while the end of the run still switches back") treats `runStarting` during an in-flight `close` as reachable. If that `runStarting` opens an unmatched typed start (`runStarting` → `startPending` → `typedStart`), there are two problems:
- `current` is the stale `ctx.model` (still the skill's model S1), because `close()` returns its argument when it finds no record. So the new record's `restoreModel` is S1.
- `begin(S2)` replaces the in-flight `R`. The switch to `R` then runs the hooks and sets `modelLeft` on the new record, so the run ends on S2 with no return.

Pi 1.9.1 defers prompts during `agent_settled`, so this is latent. But the code and its test assume the overlap can happen, and the mark does not.
**Fix:** Make the mark re-entrant. For example, `begin` returns a token and `end(token)` clears only its own entry, or keep a multiset of targets. In `runStarting`, wait for any close that is in flight (keep the pending close promise) before it opens a start, so `current` is the model the close left.

### WR-03: A notify that throws in `resolveRunModel` rejects the typed `input` handlers after the skill's `!` commands ran

**File:** `extensions/pi-claude-marketplace/edge/skill-aliases.ts:250-254`; `extensions/pi-claude-marketplace/edge/command-invocation.ts:146-147`; `extensions/pi-claude-marketplace/edge/run-model.ts:66-73`
**Issue:** `resolveRunModel` guards only the registry read. `noticeRunOf` (`softDepStatus` over `pi.getAllTools()`) and `notifyDiagnostic` (`requireNotificationMode`, `appendEntry` in RPC/JSON) run unguarded. Both typed handlers call `resolveRunModel` outside their `try`, after `invokeSkill` or `invoke` already ran the body's `!` commands. A throw there rejects the `input` handler. Pi then sends its own expansion, which is what the handler's comment says must not happen ("An unexpected failure is reported and the prompt handled: Pi would otherwise send its own expansion, with the `!` commands not run"). The docstring of `resolveRunModel` claims NFR-2 only for the registry.
**Fix:** Wrap the warning in `resolveRunModel` in its own `try` with one `hookDebugLog`, so the function never throws:
```ts
if (choice.kind === "unavailable") {
  try {
    notifyDiagnostic(ctx, noticeRunOf(pi, subject, createInvocationId), header, [line]);
  } catch (err) {
    hookDebugLog(`model warning not shown: ${err instanceof Error ? err.name : typeof err}`, "run-settings");
  }
}
```
Add one NFR-2 unit case per handler.

### WR-04: The docs say that a pick of the skill's own model during the bridge's switch still runs the hooks; the code skips it

**File:** `docs/skills-commands-compatibility.md:467`
**Issue:** The page lists, among the behaviors that "only unit tests prove": "A pick of the skill's own model by you while the bridge's own switch runs still runs the `PostModelSwitch` hooks."

The code does the opposite:
- `modelSelectHandlerFor` returns when `ownSwitches.isOwn(event.model)` holds (`bridges/hooks/model-switch.ts:276-280`).
- The mark matches by provider and id (`shared/own-model-switch.ts:30`), so a user's pick of the same model while the mark holds it is skipped.
- When Pi already holds the model, Pi emits no `model_select` at all (`agent-session.js:2146`).

07-03-SUMMARY records this as a known skip. No unit test has this behavior: `test/bridges/hooks/model-switch.test.ts` tests only picks of another provider or id.
**Fix:** Change the line to say that a pick of another model during the bridge's own switch still runs the hooks, and that a pick of the same model is skipped (Pi gap / D-RG7-05). Or remove the line.

### WR-05: `docs/hooks-compatibility.md` says that two scenarios prove the kept hook context; neither does

**File:** `docs/hooks-compatibility.md:279`
**Issue:** The page says: "A switch of this extension does not drop the hook context of your earlier switch, which still waits for the next request. The scenarios `features/hook/model-switch.feature:253` and `features/hook/model-switch.feature:286` prove both cases."
- `:253` has no user switch.
- `:286` has a user switch during the run, but no own switch after it, because `modelLeft` suppresses the return, and no next request reads the context.

Only the unit case "an own switch after a user's switch keeps the slot of the user's switch" (`test/bridges/hooks/model-switch.test.ts`) proves the second claim.
**Fix:** Cite only `:286` for the first claim, and name the unit test for the slot claim. Or add a scenario: a user switch during the run, the bridge's return switch after it, and a next prompt whose model call holds the user switch's hook context.

## Info

### IN-01: The test "the end of the run on a model the user picked" never sends the pick event

**File:** `test/orchestrators/run-settings/run-record.test.ts:1286-1302`
**Issue:** The case calls `level.pick(OPUS)` but never `record.modelSelected(OPUS)`, which Pi always emits for a pick of another model. So the case tests an impossible state. It passes because `onSwitchedModel` is false, not because of `modelLeft`. A wrong implementation that ignores `modelLeft` still passes this case; only `:1431` and the scenario at `run-model.feature:230` catch it.
**Fix:** Call `record.modelSelected(OPUS)` after the pick, as `:1381` does, and set Pi's level for the pick in the double.

### IN-02: A lookup that throws during the heal also skips the level heal and the closed entry

**File:** `extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts:512-519`; `extensions/pi-claude-marketplace/edge/run-settings.ts:40-46`
**Issue:** `healModel` calls `lookup` (`ctx.modelRegistry.find` and `hasConfiguredAuth`) without a guard. A throw leaves `sessionStarted` before it heals the level and appends `{ state: "closed" }`. The edge catch logs only `session_start failed`. The record is already cleared, and the next session start retries the same entry.
**Fix:** Catch around `lookup` in `healModel`, treat a throw as no model to restore (one debug line), and go on to the level heal.

### IN-03: `close` switches to the model to restore when the session is already on it

**File:** `extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts:421-424`
**Issue:** A second typed start whose target is the model from before the run puts that model in `models`. At the end of the run, `onSwitchedModel` holds, and `switchModel(restoreModel)` runs on the current model. Pi appends a redundant `model_change` and resets the level, which R3 says to avoid. The level is set again right after, so nothing breaks.
**Fix:** Skip the switch when `sameModel(current, record.switched.restoreModel)`.

### IN-04: The waiting-fork scenarios check that the session keeps its model only after the run

**File:** `features/skill/run-model.feature:433-463`; `features/slash-command/run-model.feature:92-121`
**Issue:** pi-subagents gives a child whose definition names no model the parent's current model. So an implementation that switched the main session to the skill's model for the fork and switched it back afterwards would still pass: the child's call runs on haiku, and `pi's model is "faux/faux-1"` holds at the end. Only the stand-in background scenario and the real-child scenario (`:527`) check the definition or the main Pi's requests.
**Fix:** In these scenarios, also assert the model the definition names (as `the stand-in received one background launch on the model ...` does). Or check that the main session emitted no `model_change` during the turn.

### IN-05: A comment line in `close` is mis-wrapped past the 100-character width

**File:** `extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts:409`
**Issue:** The line `// else the level the user chose (D-RG7-04). Otherwise the level comes back while the level the record set` is about 110 characters. Prettier does not reflow comments.
**Fix:** Rewrap the comment block to the project width.

---

_Reviewed: 2026-12-19T06:17:35Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
