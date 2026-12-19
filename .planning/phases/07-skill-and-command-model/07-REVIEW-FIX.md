---
phase: 07-skill-and-command-model
fixed_at: 2026-12-19T07:06:38Z
review_path: /home/acolomba/src/pi-claude-marketplace-runtime-gaps/.planning/phases/07-skill-and-command-model/07-REVIEW.md
iteration: 1
findings_in_scope: 11
fixed: 10
skipped: 1
status: partial
---

# Phase 7: Code Review Fix Report

**Fixed at:** 2026-12-19T07:06:38Z
**Source review:** `.planning/phases/07-skill-and-command-model/07-REVIEW.md`
**Iteration:** 1

**Summary:**

- Findings in scope: 11 (1 Critical, 5 Warning, 5 Info)
- Fixed: 10
- Skipped: 1 (IN-04)

All work ran in the main checkout of the worktree `/home/acolomba/src/pi-claude-marketplace-runtime-gaps` on `features/runtime-gaps`, with no extra worktree. Each commit passed the hook's `npm run check:commit` on the commit that landed. One try of the WR-01 commit failed in the hook (lint `no-unnecessary-condition` on the narrowed `record.modelLeft`). That try committed nothing, and nothing was amended. The full `npm run check` was not run; the orchestrator runs it.

## Fixed Issues

### CR-01: A user's model pick during a run with a model still gets the session's level back

**Disposition:** fixed, by the orchestrator's ruling. The Phase 5 rule wins, and the code's behavior stays. Requires the maintainer's review, because the ruling is settled autonomously.
**Commit:** cff8f723
**Files:** `.planning/phases/07-skill-and-command-model/07-CONTEXT.md`, `.planning/PROJECT.md`, `docs/skills-commands-compatibility.md`, `features/skill/run-model.feature`, `features/step_definitions/model.steps.ts`, `features/support/world.ts`
**Applied fix:**

- R4 in 07-CONTEXT.md states the ruling, with "(amended 2026-12-19 after the code review, CR-01: the level follows D-RG5-02)". 07-RESEARCH.md is unchanged.
- The D-RG7-04 row in PROJECT.md states the ruling and keeps "settled autonomously, pending the maintainer's review".
- `docs/skills-commands-compatibility.md:218` now agrees with `:117` and with the code. The scenario line numbers in the `model` status row moved by 7 after the scenario grew.
- In the scenario "A model that the user picks during the run of a skill with a model stays after the run, and the session's level comes back", Pi's settings give the picked model `claude-opus-5-5` the level `high`, and the session is at `low`. The scenario now checks the levels of the two model calls (`low`, `high`) and that the session ends at `low`. This needs two new Givens and a world method (`setModelThinkingLevelBeforeStart`, which shares one private settings writer with `nameDefaultModelBeforeStart`). Without a setting, Pi keeps the current level at a switch, so a pick would not change the level.

**Proof and red record:** the scenario passes (adapter profile). With the reviewer's one-line change in `run-record.ts` (`} else if (record.switched === undefined && record.set !== undefined && level === record.set) {`), the step `Then pi's thinking level is "low"` failed: the level was `high`. The file was restored from a saved copy and checked with `cmp` and `git diff --quiet`. The two unit tests keep their expectations.

### WR-02: The own-switch mark is one slot that `end()` clears without a check

**Disposition:** fixed (requires human verification: logic change)
**Commit:** d5e1764e
**Files:** `extensions/pi-claude-marketplace/shared/own-model-switch.ts`, `extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts`, `test/shared/own-model-switch.test.ts`, `test/orchestrators/run-settings/run-record.test.ts`, `test/bridges/hooks/model-switch.test.ts`
**Applied fix:**

- The mark holds a list of targets. `begin(model)` adds one entry and returns nothing. `end(model)` removes one entry for that model. `isOwn` answers for any held entry. `OwnModelSwitches` keeps its name and its three members, and the hooks bridge still uses only `isOwn`. The member types are spelled inline, so no private type leaks.
- `close` keeps a set of the closes still under way. A close that finds no record, which is what `runStarting` hits while `settle` switches back, returns the model that the latest close under way leaves. So `runStarting` waits for that close, and a typed start that it opens reads the model that the close left. The close body moved unchanged to `closeRecord`.
- `.fallowrc.json` is unchanged.

**Proof and red record:**

- `test/shared/own-model-switch.test.ts`: four new cases (a second begun switch keeps the first marked, an end clears only its own model, the end of one of two switches to one model keeps it marked, and the end of a model the mark does not hold changes nothing). All four failed against the mark of 25cc7f7d. The case "a second begun switch replaces the model the mark holds" was replaced.
- `run-record.test.ts`: "a run start waits for the end of the run that still switches back" and "a typed start that a run start opens while the end of the run still switches back starts from the model the close gave back". Both failed when the close with no record returned `current` again. The source was restored from a saved copy and checked with `cmp`.
- The old case "a run start while the end of the run still switches back switches no model again" now releases the held switch before it awaits the run start, because the run start waits.

### WR-01: A user's pick during the bridge's own switch is overwritten

**Disposition:** fixed (requires human verification: logic change). A race can show it, so unit cases prove it, and no scenario does.
**Commit:** c437b0d0
**Files:** `extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts`, `test/orchestrators/run-settings/run-record.test.ts`, `docs/skills-commands-compatibility.md`
**Pi check:** Pi 1.9.1 `agent-session.js:2161-2178`: `setModel` first runs `await this._modelRuntime.checkAuth(model.provider)` (line 2162) and only then sets `this.agent.state.model`. The extension action at lines 2957-2961 adds no lock, so the window exists.
**Applied fix:**

- Start: when the record's switch to the start's model succeeds and `modelLeft` became true during the await, the record clears `modelLeft`, writes the debug line "the switch to the start's model overwrote a model pick", and appends the open entry with the models again through `openEntry`. The model to give back stays the one from before the run. A small helper `modelLeft(record)` reads the field again after the await, because TypeScript kept the narrowing to `false` across it.
- End: `switchBack` holds a watch while Pi runs the switch back. `modelSelected` records each pick that the mark does not hold into every open watch, also with no open record. When a pick arrived, the record writes "a model pick during the switch back wins over the model to restore", switches to the pick through `switchModel` (an own switch, so the hooks do not run twice), and sets the level to restore. Reason: Pi's level for the pick counts as the level the record set (D-RG5-02, the CR-01 ruling). If that switch fails, `switchModel` writes its one debug line.
- The compatibility page lists both paths in a new bullet under Differences. These are the ends on which the session can end on another model than the one the user picked.

**Proof and red record:** three new unit cases. "a switch to the start's model that ends after a pick of the user ..." failed when `overwritten` was forced to `false`. "a pick of the user while the end of the run switches back wins ..." and "a switch to the pick of the user that Pi refuses after the switch back ..." failed when the watch was ignored (`if (true)`). Each mutation was reverted from a saved copy and checked with `cmp`.

### WR-03: A notify that throws in `resolveRunModel` rejects the typed `input` handlers

**Disposition:** fixed
**Commit:** 7a493a93
**Files:** `extensions/pi-claude-marketplace/edge/run-model.ts`, `test/edge/run-model.test.ts`, `test/edge/skill-aliases.test.ts`, `test/edge/command-invocation.test.ts`
**Applied fix:** the warning runs in its own `try`. A throw writes one debug line, `model warning not shown: <kind>`, and the function never throws. The doc comment states NFR-2 for the whole function.
**Proof and red record:** two cases in `run-model.test.ts` (an unsupported mode makes `notifyDiagnostic` throw `UnsupportedModeError`, and an invocation id factory throws a string), one in `skill-aliases.test.ts`, and one in `command-invocation.test.ts`. In the handler cases, the notice's mode read throws, and the handler still returns its transform. All four failed with `run-model.ts` of HEAD. An `appendEntry` that throws does not reach the resolver, because the dispatcher catches it, so the handler cases use the mode read.

### WR-04: The docs say a pick of the skill's own model during the bridge's switch still runs the hooks

**Disposition:** fixed
**Commit:** e775158a
**Files:** `docs/skills-commands-compatibility.md`, `test/bridges/hooks/model-switch.test.ts`
**Applied fix:** the line now says that a pick of another model during the bridge's own switch still runs the hooks, and that a pick of the switch's own target runs none (Pi gap, D-RG7-05). New unit case: "while the mark holds a skill's model, a user's pick of that model from another model starts no hook run". It uses `source: "cycle"` and an earlier model of `claude-opus-5-5`.
**Proof:** the case pins the current skip, so it has no red record of its own. Removing the skip in `modelSelectHandlerFor` fails it, the same way that it fails the earlier case "a switch to the model that the mark holds starts no hook run".

### WR-05: `docs/hooks-compatibility.md` says two scenarios prove the kept hook context

**Disposition:** fixed
**Commit:** 35d4db11
**Files:** `docs/hooks-compatibility.md`
**Applied fix:** the page cites only `features/hook/model-switch.feature:286` for the first claim. It names the unit case "an own switch after a user's switch keeps the slot of the user's switch" in `test/bridges/hooks/model-switch.test.ts` for the second. No scenario was added.

### IN-01: The test "the end of the run on a model the user picked" never sends the pick event

**Disposition:** fixed
**Commit:** 70c0ab48
**Files:** `test/orchestrators/run-settings/run-record.test.ts`
**Applied fix:** the case picks OPUS, sets Pi's level for the pick (`medium`) in the double, and sends `record.modelSelected(OPUS)`. It now also expects the open entry without models that the pick appends. The end still sets `low` (the CR-01 ruling).
**Proof:** the case fails under the CR-01 mutation. It still passes an implementation that ignores `modelLeft`, because OPUS is not a model that the record switched to. Only the away-and-back case catches that.

### IN-02: A lookup that throws during the heal also skips the level heal and the closed entry

**Disposition:** fixed
**Commit:** 1a67d03d
**Files:** `extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts`, `test/orchestrators/run-settings/run-record.test.ts`
**Applied fix:** `healModel` catches around `lookup`. It writes one debug line (`model heal skipped: lookup failed: <kind>`) and finds no model to restore. The heal then heals the level and appends the closed entry.
**Proof and red record:** two data rows ("a heal whose lookup throws an error / a value that is no Error ..."). Both failed with `run-record.ts` of HEAD, and the source was restored from a saved copy (`cmp`).

### IN-03: `close` switches to the model to restore when the session is already on it

**Disposition:** fixed (requires human verification: logic change)
**Commit:** 02c527b0
**Files:** `extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts`, `test/orchestrators/run-settings/run-record.test.ts`
**R3 check:** R3 says that a switch to the current model is left out, because Pi resets the level for it. The fix follows R3.
**Applied fix:** `switchBack` skips the switch when `sameModel(current, restoreModel)`, and the level step runs as before.
**Proof and red record:** "the end of a run whose last typed start switched to the model from before the run switches no model and gives the level back" failed with `run-record.ts` of HEAD (a third `model faux-1` call).

### IN-05: A comment line in `close` is mis-wrapped past the 100-character width

**Disposition:** fixed
**Commit:** 9bc5e15e
**Files:** `extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts`
**Applied fix:** the comment block above `closeRecord` (the old body of `close`) is wrapped to the file's width. The only lines over 100 characters left in the file are two `eslint-disable` lines that were there before.

## Skipped Issues

### IN-04: The waiting-fork scenarios check that the session keeps its model only after the run

**File:** `features/skill/run-model.feature:440`, `features/slash-command/run-model.feature:92`
**Reason:** it needs more than a small step. The waiting-fork scenarios run the real pi-subagents companion, because their proof is the model of the real child's call. The launch stand-in (`features/lib/subagent-launch-stand-in.ts`) is not loaded there, and loading it beside the real pi-subagents would answer the same requests twice. To read the definition in those scenarios, the work needs a new passive harness extension that records `pi-subagents:runtime-agent-register:v1` without answering it. It also needs a launch Given that loads it beside the companion, a new Then, and the architecture test that every `features/lib/` harness module needs. No step for the waiting lane's definition exists.
**Original issue:** an implementation that switched the main session to the skill's model for a waiting fork and back afterwards would still pass those scenarios.

## Verification

- All runs were in the main checkout of the worktree. No isolated worktree was used (the test environment that the dispatch gave).
- Unit tests: `node --import "$PWD/scripts/isolated-pi-home.mjs" --test` on each touched test module. Direct coverage of each changed pair passed inside each commit's `check:commit`, and `npm run test:coverage:direct` was also run by hand for `own-model-switch.ts` and `run-record.ts`.
- Scenarios: the CR-01 scenario, adapter profile, green and red as recorded above. After all the commits, on HEAD 9bc5e15e: `npm run test:cucumber:profile -- --profile adapter features/skill/run-model.feature features/slash-command/run-model.feature features/hook/model-switch.feature` passed 59 of 59 scenarios (797 steps). The same files under `--profile builtin` ran 1 scenario, which passed.
- To get the WR-02 red record, `own-model-switch.ts` was swapped to its 25cc7f7d form for about one second, during a first adapter run of those files. That run passed 59 of 59. The run above was repeated with no swap, so it reads only the committed tree.

## Questionable decisions

- CR-01: the code keeps its behavior, and R4, D-RG7-04, and the docs follow D-RG5-02. This is settled autonomously and needs the maintainer's review.
- CR-01 scenario: it gives the picked model its own level through Pi's `modelThinkingLevels` setting, because without a setting Pi keeps the current level at a switch. This adds two Givens and a world method.
- WR-01 start: when the record's switch succeeds after a pick, the record takes its own switch as the later one, as the ruling says. The user's pick can also land after Pi set the record's target but before the handlers of the record's own `model_select` finish. Then the debug line and the re-written entry are wrong. The end of the run still switches nothing back, because the session is not on a model that the record switched to.
- WR-01 end: after a pick during the switch back, the level becomes the level to restore whatever the user chose before the pick. The record treats Pi's level for the pick as its own (D-RG5-02). If the switch to the pick fails, the level still comes back.
- WR-01 end: a pick of the model to restore during the switch back is not seen, because the mark holds that model. The session ends on it anyway.
- WR-02: a run start now waits for a close under way. If that close throws (for example `setThinkingLevel` throws), the run start rejects with it too, where before it did not.
- IN-01: the case still passes an implementation that ignores `modelLeft`. Only the away-and-back case catches that.
- WR-04: the new case pins existing behavior, so it has no red record of its own.
- 07-03-SUMMARY says that Pi serializes `setModel` calls on one session. It does not (`agent-session.js:2161-2178`). The summary was left as it is, because it is history.
- CR-01 commit type: it is `docs(skills)`, though it also changes a scenario and the harness, because the ruling changes no product code.

---

_Fixed: 2026-12-19T07:06:38Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
