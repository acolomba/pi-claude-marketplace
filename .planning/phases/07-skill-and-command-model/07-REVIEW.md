---
phase: 07-skill-and-command-model
reviewed: 2026-12-19T07:14:02Z
depth: standard
iteration: 2
diff_base: 25cc7f7d
files_reviewed: 14
files_reviewed_list:
  - docs/hooks-compatibility.md
  - docs/skills-commands-compatibility.md
  - extensions/pi-claude-marketplace/edge/run-model.ts
  - extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts
  - extensions/pi-claude-marketplace/shared/own-model-switch.ts
  - features/skill/run-model.feature
  - features/step_definitions/model.steps.ts
  - features/support/world.ts
  - test/bridges/hooks/model-switch.test.ts
  - test/edge/command-invocation.test.ts
  - test/edge/run-model.test.ts
  - test/edge/skill-aliases.test.ts
  - test/orchestrators/run-settings/run-record.test.ts
  - test/shared/own-model-switch.test.ts
findings:
  critical: 0
  warning: 1
  info: 5
  total: 6
  necessity: 0
status: issues_found
---

# Phase 7: Code Review Report (iteration 2)

**Reviewed:** 2026-12-19T07:14:02Z
**Depth:** standard
**Files Reviewed:** 14
**Status:** issues_found

## Summary

I reviewed the ten fix commits `cff8f723..9bc5e15e` (`git diff 25cc7f7d..HEAD`). I read `run-record.ts`, `own-model-switch.ts`, and `run-model.ts` in full, and the edge handlers in `edge/run-settings.ts` that receive a rejection from the record. I checked the race claims against Pi 1.9.1 `agent-session.js:2145-2178`. In `setModel`, Pi awaits `checkAuth` before it reads `previousModel` and sets the model. `cycleModel` has no await before it sets the model. `_emitModelSelect` returns early for the same model, but `setModel` still appends a `model_change` and sets the level again. Pi 1.9.1 emits `model_select` only with the sources `set` and `cycle`. I ran no npm script, test, or scenario. A full `npm run check` was running in the worktree at the time.

Ten of the eleven first-review findings are fixed. Their new tests fail without the fix: I read each test against the code at `25cc7f7d`. What is still wrong:

- **WR-06.** At the start of the run, the WR-01 fix lets the record's switch win over a user's pick, so the pick does not survive the run. Amended R4 says that it does.
- **IN-06.** The WR-02 wait makes `runStarting` take on the failure and the session of an earlier close that is still under way. Both paths are latent.
- **IN-07.** The new second switch in `switchBack`, to the user's pick, is not watched.
- **IN-08, IN-09.** Doc follow-ups.
- **IN-04** is still open. Its skip reason covers only one of the two fixes that the first review offered.

The CR-01 ruling holds. The level code is unchanged. 07-CONTEXT R4, the D-RG7-04 row of `.planning/PROJECT.md`, `docs/skills-commands-compatibility.md:117`, and `:218` now agree with each other and with the code. Only `07-RESEARCH.md` still has the old rule (IN-08). The scenario now proves that the level comes back. All 19 citations of `features/skill/run-model.feature` in the `model` status row point at `Scenario` lines: 7, 36, 66, 99, 128, 168, 205, 237, 267, 293, 321, 349, 376, 410, 440, 472, 504, 534, and 551. No other doc cites that file.

The structural findings block was not provided. Necessity: no new guard in the fix commits meets the evidence rule. The `modelLeft(record)` helper exists so that TypeScript reads the field again after the await, which the compiler forces. It is not dead code.

## State of the first-review findings

| ID | State | Evidence |
|----|-------|----------|
| CR-01 | Fixed and verified, by the ruling | The level code in `closeRecord` and `modelSelected` is unchanged. R4 (07-CONTEXT.md:74), D-RG7-04 (PROJECT.md:2892), and docs `:117` and `:218` say that the session's level comes back while the level is still Pi's level for the pick. The scenario `run-model.feature:168` checks call levels `low`, `high` and the end level `low`, so it fails under the alternative rule (the fixer's red record matches). `07-RESEARCH.md` still says "neither changes" (IN-08). |
| WR-01 | Fixed, with a defect | The end side is correct: `switchBack` watches picks while the switch back runs, and the pick wins. The start side writes a debug line but keeps the record's switch, so the user's pick is lost against R4 (WR-06). The record's second switch, to the pick, is not watched (IN-07). The three new unit cases fail without the fix: `overwritten` forced to false, and the watch ignored. |
| WR-02 | Fixed and verified, with a latent regression | The mark holds a list of targets, and `end(model)` removes one entry, in `finally`, so a switch that throws leaves no entry. `close` with no record returns the close still under way. The four mark tests and the two wait tests fail against `25cc7f7d`. Regression: IN-06. |
| WR-03 | Fixed and verified | `run-model.ts:70-80` wraps `notifyDiagnostic` and `noticeRunOf`. `unavailableLine` is an argument inside the `try`. The handler tests make `ctx.mode` throw, which rejected the handler at `25cc7f7d`. |
| WR-04 | Fixed and verified | The docs line now matches `modelSelectHandlerFor`. The new unit case pins the skip (`source: "cycle"`, from opus to haiku). |
| WR-05 | Fixed and verified | `docs/hooks-compatibility.md:279` cites only `:286`. The unit case named there exists at `test/bridges/hooks/model-switch.test.ts:868`. |
| IN-01 | Fixed and verified | The case now sends `record.modelSelected(OPUS)` with Pi's level `medium`. As the fixer notes, the away-and-back case still catches an implementation that ignores `modelLeft`. |
| IN-02 | Fixed and verified | `healModel` catches the lookup (`run-record.ts:347-354`). The level heal and the closed entry follow. The two data rows fail at `25cc7f7d`. |
| IN-03 | Fixed and verified | `switchBack` skips the switch when `sameModel(current, restoreModel)` (`:447`). The new case fails at `25cc7f7d` with a third `model faux-1`. |
| IN-04 | Skipped, reason only partly holds; still open | See IN-04 below. |
| IN-05 | Fixed and verified | The only lines over 100 characters are the two `eslint-disable` lines at `:244` and `:551`. |

## Warnings

### WR-06: A user's pick during the switch at the start of the run is lost, against amended R4

**File:** `extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts:388-405`
**Issue:** `typedStart` clears `modelLeft` (`:388`) before it awaits `switchModel(target)`. A pick that the user makes during that await sets `modelLeft` again through `modelSelected`. When the record's switch then succeeds, `overwritten` holds (`:393`). The record clears `modelLeft`, writes the debug line, and appends the open entry with `restoreModel`, which is still the model from before the run. At the end, `closeRecord` sees the session on the skill's model and calls `switchBack` to that model. So the user's pick is gone.

Failing sequence (Pi 1.9.1, OAuth provider whose `checkAuth` refreshes):
1. The session is on R. The user types `/skill:demo-review` with `model: haiku`. `typedStart` calls `pi.setModel(S)`, which waits in `checkAuth`.
2. The user presses Ctrl+P to U. `cycleModel` sets U at once and emits `model_select(U)`. The mark holds only S, so the hooks run for U, and `modelLeft` becomes true.
3. `checkAuth` resolves. Pi sets S, and the run runs on S.
4. At `agent_settled`, the session is on S, which is in `models`, and `modelLeft` is false. The record switches to R.

The session ends on R. 07-CONTEXT R4 (amended) says: "A model that the user picks during the run stays after the run". The D-RG7-04 row says the same and names no exception. The record clears `modelLeft` at `:388`, so this pick is not a "pick of the user before that start" (D-RG7-04). Only `docs/skills-commands-compatibility.md:277` describes this end. The end side does the opposite: there, the pick wins (`switchBack`), so the two sides disagree.

A second path: Pi can run the user's pick after it set S but before the handlers of the record's own `model_select(S)` finish, for example while another extension's handler awaits. The session then ends the switch on U, but the record still clears `modelLeft` and re-appends an entry that names S. When U is also in `models` (an earlier typed start's model in the same run), the end switches the session to R and drops the pick. The fixer records this path as a questionable decision.

**Fix:** Keep the pick as the model to give back, so that the end of the run lands on it, as the end side does. `modelSelected` keeps the picked model on the record (for example `record.lastPick = model`). Then, in `typedStart`:
```ts
const overwritten = switched && modelLeft(record);
if (overwritten && record.lastPick !== undefined && record.switched !== undefined) {
  record.switched = { ...record.switched, restoreModel: record.lastPick };
  record.modelLeft = false;
  hookDebugLog("the switch to the start's model overwrote a model pick", "run-settings");
}
```
The run then uses S, which matches the docs line. At the end the session goes to U, with the level of D-RG5-02, and a crash heal also goes to U. Change the unit case "a switch to the start's model that ends after a pick of the user ..." to expect `model claude-opus-5-5` at the end. Change `:277` to say that the session ends on your pick. If the maintainer prefers the current behavior, amend R4 and the D-RG7-04 row to name this race as an exception, and record the new own switch to the pick in the D-RG7-05 row ("the switch at the start, the return at the end, and the return after a crash run no hook" leaves it out).

## Info

### IN-04 (still open): The waiting-fork scenarios check that the session keeps its model only after the run

**File:** `features/skill/run-model.feature:440-470`; `features/slash-command/run-model.feature:92-121`
**Issue:** The fixer skipped this finding because reading the waiting lane's definition needs a new passive harness extension. That is true. But the first review also offered a second fix, a check that the main session made no switch during the turn, and the skip reason does not address it. That check is cheap:
- The step `the session holds no entry of the type {string}` already exists (`features/step_definitions/session.steps.ts:188`, used at `run-effort.feature:64`). Any typed switch through the run record appends a `claude-run-settings` open entry before it switches (`typedStart`, `:389`), and the fork skill has no `effort` and no limits. So `Then the session holds no entry of the type "claude-run-settings"` fails for the likely regression, a fork path that opens a typed start with its model.
- A step `the session holds no model change` reads `get_entries` and filters on `type === "model_change"`, as `readCustomEntries` (`features/lib/pi-commands.ts:128`) does for custom entries. It is about 10 lines and also catches a direct `pi.setModel`.

**Fix:** Add one of the two Thens to both waiting-fork scenarios.

### IN-06: `runStarting` now takes on the failure and the session of a close that is still under way

**File:** `extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts:478-480, 537-553`
**Issue:** When there is no record, `close` returns `[...closing].at(-1) ?? current`. Two latent paths follow (Pi 1.9.1 defers a prompt during `agent_settled`):
1. Suppose the close under way rejects, for example because `setThinkingLevel` or `appendEntry` throws. Then `runStarting` rejects before its loop. The edge logs `before_agent_start failed` (`edge/run-settings.ts:180-186`), and the unmatched typed starts never open. That start's effort, its model, and its `disallowed-tools` limits do not apply to the run. At `25cc7f7d`, the same call returned `current` and opened them. The fixer records the rejection, but not the lost limits (FMRUN-02).
2. `sessionStarted` clears `open` but not `closing`. A `runStarting` in a new session, while the old session's close still runs, takes the old session's model as `current`. A typed start that it opens then makes that model the new session's model to give back.

**Fix:** In the no-record branch, fall back to `current` on a rejection, because the first caller already logs it. Also keep a session generation, or clear the pending close at `sessionStarted`:
```ts
if (record === undefined) {
  const latest = [...closing].at(-1);
  return latest === undefined ? current : latest.catch(() => current);
}
```

### IN-07: The record's second switch in `switchBack`, to the user's pick, is not watched

**File:** `extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts:446-464`
**Issue:** `pickWatches.delete(watch)` runs before `await switchModel(watch.pick)`. If the user picks another model V while that second switch waits in `checkAuth`, the record's switch to U can land after V. The session then ends on U, which was not the user's last pick, and no debug line says so. This is the same race that WR-01 fixed, one switch later. `docs/skills-commands-compatibility.md:277` says that "the bridge then switches to your pick again", which is not true for this case. Also, when the user's pick landed after the record's switch to R, so that Pi already holds U, the second switch appends a redundant `model_change` and makes Pi set the level again (R3). The level is set right after, so nothing breaks.
**Fix:** Keep the watch registered and loop while a newer pick arrives:
```ts
let target = watch.pick;
while (target !== undefined) {
  watch.pick = undefined;
  if (await switchModel(target)) model = target;
  target = watch.pick;
}
pickWatches.delete(watch);
```
Or write the case in the docs line.

### IN-08: `07-RESEARCH.md` still says that neither the model nor the level comes back after a pick

**File:** `.planning/phases/07-skill-and-command-model/07-RESEARCH.md:123, 259, 436`
**Issue:** `:123` keeps the old R4 ("When the user picked another model, neither changes"). `:259` says "When M differs from T (the user picked a model), change neither". `:436` says "At settle the model differs from T, so neither comes back". The fixer kept the file as history. 07-CONTEXT carries the amendment, but a reader of the research sees the rule that CR-01 overruled, with no pointer to it. No other doc, decision row, or source comment says that the level stays after a pick.
**Fix:** Add one line under R4 in `07-RESEARCH.md`: "Superseded by the amended R4 in 07-CONTEXT.md (CR-01): the level follows D-RG5-02."

### IN-09: The compatibility page's list of behaviors that only unit tests prove leaves out the two switch races

**File:** `docs/skills-commands-compatibility.md:277, 462-475`
**Issue:** The new Differences bullet (`:277`) describes a pick during the switch at the start and a pick during the switch back. 07-REVIEW-FIX.md says that only unit cases prove them, because a race shows them. The list "The skill's model, which only unit tests prove" names neither, so the page does not say what proves `:277`.
**Fix:** Add one sub-bullet to that list: "A pick of a model while the bridge's switch at the start or at the end of the run is still under way."

---

_Reviewed: 2026-12-19T07:14:02Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
_Iteration: 2_
