---
phase: 07-skill-and-command-model
reviewed: 2026-12-19T08:00:30Z
depth: standard
iteration: 3
diff_base: 41fe488a
files_reviewed: 5
files_reviewed_list:
  - docs/skills-commands-compatibility.md
  - extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts
  - features/skill/run-model.feature
  - features/slash-command/run-model.feature
  - test/orchestrators/run-settings/run-record.test.ts
findings:
  critical: 0
  warning: 1
  info: 8
  total: 9
  necessity: 2
status: issues_found
---

# Phase 7: Code Review Report (iteration 3)

**Reviewed:** 2026-12-19T08:00:30Z
**Depth:** standard
**Files Reviewed:** 5
**Status:** issues_found

## Summary

I reviewed the six fix commits 27985d40, 09d769d9, f95ea7c9, 0ab315e1, 34c00ac2, and 5c382f81 (`git diff 41fe488a..HEAD`), and I read `run-record.ts` in full at HEAD. I checked the claims about Pi against Pi 1.9.1 in `node_modules/@earendil-works/pi-coding-agent/dist`. I ran no npm script, test, or scenario, because a full `npm run check` was running in the worktree.

The rule now holds in every sequence I walked: at the end of a run, the session gets back its model as the user last set it, and the level follows D-RG5-02. `lastPick` lives only on the open record, so it cannot outlive its record or its session. All six second-review findings are fixed. Each new unit case fails without its change; I read each one against the code before the fix. The texts agree with the code, except for two lists of own switches in the docs (IN-10) and the research notes (IN-14). Every `run-model.feature` citation still points at a `Scenario` line.

What is still wrong:

- **WR-07.** Two unit cases check states that Pi cannot produce, and each one asserts the opposite of the documented rule.
- **IN-11, IN-15** (necessity). The new `closing.clear()` and the `record.opened` fallback guard against states that Pi 1.9.1 cannot produce.
- **IN-12.** A run start whose own close fails still drops the starts that no user message matched. This is the IN-06 harm through the branch that the fix did not touch.
- **IN-17.** A crash in a narrow window during a start-window pick ends the session on the skill's model.
- **IN-10, IN-13, IN-14, IN-16.** Docs, a comment that is too wide, research notes, and complexity.

No structural findings block was provided.

## State of the second-review findings

| ID | State | Evidence |
|----|-------|----------|
| WR-06 | Fixed and verified | `modelSelected` keeps every pick on the open record (`run-record.ts:600`). `typedStart` gives back `record.lastPick ?? record.switched?.restoreModel ?? record.opened ?? current` (`:404`). In the start window, a pick that lands during a switch that succeeds becomes the model to give back, and the entry is appended again (`:412-424`). Both orders give the pick at the end (walks (f) and (j) below). The four cases at `run-record.test.ts:1432`, `:1453`, `:1703`, and `:1738` fail at 41fe488a: the restore model there was `record.switched?.restoreModel ?? record.opened`, which is faux-1. 07-CONTEXT D-RG7-04, the D-RG7-04 row of PROJECT.md, and docs `:218`, `:274`, and `:277` all state the new rule. |
| IN-04 | Fixed and verified | Both waiting-fork scenarios end with `Then the session holds no entry of the type "claude-run-settings"` (`features/skill/run-model.feature:471`, `features/slash-command/run-model.feature:122`). The step at `features/step_definitions/session.steps.ts:189` reads the custom entries. Any typed switch through the record appends an open entry before it switches (`run-record.ts:408`), and the fork skill has no `effort` and no limits. As the fixer notes, the step does not catch a direct `pi.setModel`. |
| IN-06 | Fixed. Path 1 is verified. The path 2 fix guards a state that Pi cannot produce (IN-11). One gap remains (IN-12). | `close` with no record now gives `latest.catch(() => current)` (`:508`). The case at `:1644` fails without the `catch`, because `await starting` rejects. `sessionStarted` clears `closing` (`:624`). The case at `:1675` fails without the clear, because the restore model becomes faux-1. Both cases test states that Pi 1.9.1 does not build (IN-11). A run start whose own close rejects still loses its unmatched starts (IN-12). The fix also brought back an IN-05 line that is too wide (IN-13). |
| IN-07 | Fixed and verified | The watch stays registered across the loop (`:471-489`), and `takePick` reads and clears it. The case at `:1808` fails at 27985d40: the session ends on opus because the watch was gone. The `NFR-2` case at `:1849` (switch to the pick refused) still holds under the loop. The D-RG7-05 row names the switch to the pick, but the two docs lists of own switches do not (IN-10). |
| IN-08 | Fixed and verified, for CR-01 | `07-RESEARCH.md` carries the pointer at R4, at the `settle` row (`:259`), and at the `/model` row (`:436`). The WR-06 amendment needs the same pointer (IN-14). |
| IN-09 | Fixed and verified | `docs/skills-commands-compatibility.md:470` lists both races and the newer pick. The ARCHITECTURE.md entry for `own-model-switch.ts` ("holds the target of every own model switch of the extension that has not ended") matches `shared/own-model-switch.ts`. |

## Walk of the rule at HEAD

R is the session's model before the run, and L0 is its level. S1 and S2 are skill models, U and V are the user's picks, and L(X) is the level that Pi sets for model X.

| Seq | Path through the code | End model, level |
|-----|-----------------------|------------------|
| (a) S1, no pick | `typedStart`: restore R (`:404`), set L(S1). `closeRecord` → `switchBack(R)`. The level equals `set`, so `restore` | R, L0 |
| (b) S1, then S2 | The second `typedStart` keeps restore R (no `lastPick`), and `models` is [S2, S1]. The end runs `switchBack(R)` | R, L0 |
| (c) S1, pick U, end | `modelSelected(U)` sets `lastPick` U, `modelLeft`, and `set` L(U). `closeRecord` takes the level branch (`:534`) | U, L0 (a level the user chooses later stays) |
| (d) S1, pick U, S2 | S2's `typedStart` gives back `lastPick` U and clears `modelLeft`. The end runs `switchBack(U)`, and the level equals `set`, so `restore` | U, L0 |
| (e) effort-opened run, pick U, S1 | `lastPick` U is kept with no `switched` (`:600`). S1 gives back U | U, L0 |
| (f) pick U during the switch to S1 | When Pi lands S1 last, `pick` is U (`:412`) and the restore becomes U. The end switches S1 to U. When Pi lands U last, the session is on U: the end switches nothing (U not in `models`), or `switchBack` skips the switch (R3) | U, L0 in both orders |
| (g) pick U during the switch back | The watch takes U, and the loop switches to U. `picked`, so `restore` (`:490`) | U, L0 |
| (h) U, then V, during the switch to U | The loop takes V after the switch to U and switches to V | V, L0 |
| (i) S1, pick away, back to S1 | `lastPick` is S1 and `modelLeft` is set. The level branch runs, with no switch | S1, L0 |
| (j) crash after (c) | The last entry has no models (`openEntry`, `:195`), so there is no model heal. The level L(U) equals `set`, so it heals to L0 | U, L0 |
| (j) crash after (d) | The entry holds `restoreModel` U and `model` S2. The session is on S2, so the heal switches to U, then sets L0 | U, L0 |
| (j) crash after (f) | The entry holds `restoreModel` U and `model` S1. On S1, the heal switches to U. On U, it switches nothing. The level heals to L0 | U, L0 |

Notes:

- A crash inside (f), after Pi wrote S1's `model_change` and before the record wrote its entry again, ends on S1 (IN-17).
- When Pi lands U last in (f), `typedStart` returns S1 and clamps the effort against S1 while the session is on U (`:430-431`). The end model is still right. Only a third start in the same `runStarting` loop would read the wrong `current`, so this is not filed as a finding.
- `lastPick` lives only on `OpenRecord`. `close` drops the record before its first await (`:504`), and so does `sessionStarted` (`:620`). No other reader holds it.

Leaks and rejections: the mark is ended in `finally` (`:339-341`). `switchModel` never throws, so the watch at `:472`/`:489` is always deleted. The close promise is removed in `finally` (`:515-517`). `settle` and `sessionStarted` clear their state before their first await. The one gap is IN-12.

Citations: every `features/skill/run-model.feature:<n>` and `features/slash-command/run-model.feature:<n>` that `docs/skills-commands-compatibility.md` cites points at a `Scenario` line, including `:473`, `:505`, `:535`, `:552`, and slash `:124` after the shift. `docs/hooks-compatibility.md` cites neither file. The two research docs that name the files give no line numbers.

## Warnings

### WR-07: Two unit cases check a model change that Pi cannot produce, and each asserts the opposite of the documented rule

**File:** `test/orchestrators/run-settings/run-record.test.ts:1472-1488`, `:1534-1549`
**Issue:**
- `:1472`, "a typed start in a run that an effort opened gives back the model the run opened on", calls `level.pick(OPUS)` with no `record.modelSelected(OPUS)` and expects the end to switch to `faux-1`. Pi 1.9.1 changes the session's model only through `setModel` and `cycleModel`, and both emit `model_select` (`agent-session.js:2167-2177`, `:2216-2228`, `:2240-2249`). The refresh at `:2888` keeps the provider and id. The edge passes every `model_select` to `modelSelected` (`edge/run-settings.ts:188-194`), and the record is the only caller of `ownSwitches.begin` (`run-record.ts:329`). So while a record is open and no typed start has switched, the session cannot move with no pick recorded. In the state that Pi can produce, the case at `:1453` asserts the opposite end (OPUS). The case at `:1472` reads as "a pick before a typed start does not survive", which is the rule that WR-06 removed. Its only effect is to pin `record.opened` (IN-15).
- `:1534`, "a user who picks the start's own model keeps it at the end", calls `record.modelSelected(HAIKU)` while the session is on HAIKU. Pi returns early with no `model_select` for the current model, and `docs/skills-commands-compatibility.md:275` says that in this case "the session's model still comes back at the end". The test name claims the opposite of the docs.

**Fix:** Delete the case at `:1472`, because `:1453` covers the path that Pi can produce. Rewrite `:1534` to match docs `:275`: send no `modelSelected` and expect `faux-1` at the end. Or drop it, because `:1507` already covers a pick away and back.

## Info

### IN-10: The docs lists of own switches leave out the switch to the user's pick at the end

**File:** `docs/skills-commands-compatibility.md:282`; `docs/hooks-compatibility.md:275`
**Issue:** Both lists name "the switch at the start, the return at the end, and the return after a crash". `switchBack` also switches to the user's pick and to each newer pick, as an own switch with no hook (`run-record.ts:478-487`). The D-RG7-05 row of PROJECT.md (`:2893`) names this switch, but the two pages do not.
**Fix:** Add "and the switch to a model that you pick while the return at the end runs" to both lists.

### IN-11: Necessity: impossible-state guard. `closing.clear()` at session start, and the two IN-06 cases

**File:** `run-record.ts:622-624`; `test/orchestrators/run-settings/run-record.test.ts:1644`, `:1675`
**Category:** necessity
**Issue:** A Pi 1.9.1 session replacement (`/new`, `/resume`, fork, and reload) tears down the runtime and builds a new one through `createAgentSessionServices`, which loads the extensions again (`agent-session-runtime.js:166-186`, `main.js:663-673`, `agent-session-services.js:63-71`). So each run record sees one `session_start`. A close of an earlier session cannot be in `closing` when `sessionStarted` runs, and the old `pi` is marked stale (`extensions/runner.js:489`). The case at `:1675` builds that state. The case at `:1644` starts a run while `settle` is still closing, but Pi defers a prompt while it emits `agent_settled` (`agent-session.js:1731-1733`). The earlier review already called both paths latent. This rests on Pi's runtime shape, which is a peer with no upper bound, so it is Info.
**Fix:** Keep the code, which is cheap, but say in each case's comment that Pi 1.9.1 does not build the state and that the case guards a later Pi. Or drop `closing.clear()` and the case at `:1675`.

### IN-12: A run start whose own close fails still drops the starts that no user message matched

**File:** `run-record.ts:566-582`
**Issue:** The IN-06 fix catches the failure of a close that is already under way (`:508`), so the run's unmatched starts still open. When `runStarting` itself closes a record that an earlier run left open (FMRUN-03), and `closeRecord` rejects (for example, `appendEntry` or `setThinkingLevel` throws), `await close(model)` rejects at `:567`. The unmatched typed starts then never open, so their `disallowed-tools` limits (FMRUN-02), their effort, and their model do not apply to the run. That is the harm that IN-06 path 1 described, through the other branch.
**Fix:** Open the unmatched starts whatever the close does, and still report the failure:
```ts
let current: PiModel | undefined;
let failure: unknown;
try {
  current = await close(model);
} catch (err) {
  failure = err;
  current = model;
}
// ... open the unmatched starts ...
if (failure !== undefined) {
  throw failure;
}
```

### IN-13: A JSDoc line is over 100 characters again

**File:** `run-record.ts:126-127`
**Issue:** f95ea7c9 put "without touching the level, then heals the model and the level that the last run settings entry of" on one line of 103 characters. This is the defect class that IN-05 fixed with 9bc5e15e. The other lines over 100 characters (`:259`, `:481`, `:580`) are `eslint-disable` lines.
**Fix:** Rewrap the comment of `sessionStarted` to 100 columns.

### IN-14: `07-RESEARCH.md` still states the return model that WR-06 replaced

**File:** `.planning/phases/07-skill-and-command-model/07-RESEARCH.md:94`, `:426`, `:855`
**Issue:** `:94` says "The return model stays the one from before the run". `:426` says "keep `restoreModel` from the first start". `:855` says "D-RG7-04 keeps the pre-run model as the return model". 34c00ac2 added pointers only for CR-01, the level. These three places state the 07-02 choice that the WR-06 ruling reversed, with no pointer.
**Fix:** Add "(superseded by the amended D-RG7-04 in 07-CONTEXT.md, WR-06: the model to give back is the user's last pick during the run)" at each of the three places.

### IN-15: Necessity: impossible-state guard. `record.opened` in the restore chain

**File:** `run-record.ts:163-164`, `:274`, `:404`
**Category:** necessity
**Issue:** Now that every pick on an open record sets `lastPick`, `record.opened ?? current` differs from `current` at the first typed start only when the session moved with no `model_select` that the record saw. Pi 1.9.1 cannot do that (see WR-07 for the evidence), and the only case that tells the two apart is the case at `:1472`, which checks a state that Pi cannot produce. When `opened` is undefined, the chain already falls back to `current`. This rests on Pi's current model paths, so it is Info.
**Fix:** After WR-07, drop `opened` and use `record.lastPick ?? record.switched?.restoreModel ?? current`, or fold it into IN-16.

### IN-16: The model to give back is spread over three fields, and `switchBack` is hard to follow

**File:** `run-record.ts:391-433`, `:465-492`
**Issue:** The model to give back is computed from `lastPick`, `switched.restoreModel`, `opened`, and `current` (`:404`), and then patched in the start window (`:414`). A reader has to prove that these fields always agree. `switchBack` mixes the switch back, a loop that rewrites a log line through a mutable `line`, the `picked` flag, and the level step in one 28-line function.
**Fix:** Keep one field, `giveBack: PiModel | undefined`. Set it at the first typed start (`record.giveBack ??= current`) and at every pick in `modelSelected` (`record.giveBack = model`), then read `record.switched.restoreModel = record.giveBack`. This replaces `opened` and `lastPick`, and the start-window patch becomes "restore = giveBack". Move the loop into `async function followPicks(watch, model): Promise<{ model; picked }>` with the two log lines as constants, so that `switchBack` reads: switch back, follow picks, set the level.

### IN-17: A crash in the start window, after Pi took the start's model and before the record wrote its entry again, ends on the skill's model

**File:** `run-record.ts:598-615`, `:410-424`; `docs/skills-commands-compatibility.md:276`
**Issue:** In (f), with Pi landing S1 after the pick, `modelSelected(U)` appends an open entry with no models (`openEntry`, `:195`, because `modelLeft` is true). Pi then writes S1's `model_change` and runs the `model_select` handlers of the own switch before `setModel` resolves. The record's corrected entry (`:423`) comes only after that. A crash in between restarts on S1 with an entry that has no models. The heal switches nothing, and the level stays L(S1). The end is S1 and L(S1), against the rule. Docs `:276` lists the crash cases that keep the skill's model, but not this one. It needs a race plus a crash, so it is Info.
**Fix:** Add the case to docs `:276` and to the D-RG7-04 row's list. Or, while a typed start's switch is under way, have `modelSelected` append the entry with `restoreModel` set to the pick and `model` set to the target, not with no models. The heal then gives U whichever model Pi landed last.

---

_Reviewed: 2026-12-19T08:00:30Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
_Iteration: 3_
