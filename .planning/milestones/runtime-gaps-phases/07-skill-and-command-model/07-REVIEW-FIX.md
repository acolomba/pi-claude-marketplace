---
phase: 07-skill-and-command-model
fixed_at: 2026-12-19T08:32:09Z
review_path: /home/acolomba/src/pi-claude-marketplace-runtime-gaps/.planning/phases/07-skill-and-command-model/07-REVIEW.md
iteration: 3
findings_in_scope: 9
fixed: 9
skipped: 0
status: all_fixed
---

# Phase 7: Code Review Fix Report (iteration 3)

**Fixed at:** 2026-12-19T08:32:09Z
**Source review:** `.planning/phases/07-skill-and-command-model/07-REVIEW.md` (iteration 3)
**Iteration:** 3

**Summary:**

- Findings in scope: 9 (1 Warning, 8 Info, 2 of them necessity), plus one note of the security audit
- Fixed: 9 (IN-16 in its small part only, as ruled; its other part is recorded below as not done)
- Skipped: 0

All work ran in the main checkout of the worktree `/home/acolomba/src/pi-claude-marketplace-runtime-gaps` on `features/runtime-gaps`, with no extra worktree. Six commits, one per group, in the order of the rulings. Each commit passed the pre-commit hooks on its first try, and each code commit passed `npm run check:commit` (direct coverage of the changed pairs included). Nothing was amended. The full `npm run check` was not run; the orchestrator runs it.

## Earlier passes

| ID | Commit | Disposition |
|----|--------|-------------|
| CR-01 | cff8f723 | iteration 1: fixed, by the orchestrator's ruling (the level follows D-RG5-02); pending the maintainer's review |
| WR-02 | d5e1764e | iteration 1: fixed (requires human verification) |
| WR-01 | c437b0d0 | iteration 1: fixed (requires human verification); its start side changed again by WR-06 |
| WR-03 | 7a493a93 | iteration 1: fixed |
| WR-04 | e775158a | iteration 1: fixed |
| WR-05 | 35d4db11 | iteration 1: fixed |
| IN-01 | 70c0ab48 | iteration 1: fixed |
| IN-02 | 1a67d03d | iteration 1: fixed |
| IN-03 | 02c527b0 | iteration 1: fixed (requires human verification) |
| IN-05 | 9bc5e15e | iteration 1: fixed |
| IN-04 | 0ab315e1 | iteration 1: skipped; iteration 2: fixed |
| WR-06 | 27985d40 | iteration 2: fixed (requires human verification); the rule is the orchestrator's ruling, pending the maintainer's review |
| IN-07 | 09d769d9 | iteration 2: fixed (requires human verification) |
| IN-06 | f95ea7c9 | iteration 2: fixed (requires human verification); its `closing.clear()` half is removed in this pass (IN-11) |
| IN-08 | 34c00ac2 | iteration 2: fixed |
| IN-09 | 5c382f81 | iteration 2: fixed |

## This pass

### WR-07: Two unit cases check a model change that Pi cannot produce

**Disposition:** fixed
**Commit:** 43d2a983 (group 1, with IN-15)
**Files:** `test/orchestrators/run-settings/run-record.test.ts`, `extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts`
**Applied fix:** both cases removed. "a typed start in a run that an effort opened gives back the model the run opened on" moved the session with no `modelSelected`; the state that Pi produces (a pick with its `model_select`) is the existing case "a typed start after the user picked a model in a run that an effort opened gives back the picked model". "a user who picks the start's own model keeps it at the end" sent a `modelSelected` for the model the session was already on, which Pi does not send; a pick away and back is the existing case "a user who picks another model and then the start's model again keeps the start's model at the end".
**Proof:** the remaining 115 cases pass unchanged. No red record applies: the change removes cases.

### IN-15: `record.opened` in the restore chain (necessity)

**Disposition:** fixed (requires human verification: logic change in a path Pi 1.9.1 cannot reach)
**Commit:** 43d2a983
**Files:** `extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts`
**Applied fix:** `OpenRecord.opened` and the model parameter of `openRecord` are gone. A typed start gives back `record.lastPick ?? record.switched?.restoreModel ?? current`. The comment of `typedStart` says "else the one that the first typed start of the run switched from".
**Proof:** the only case that told `opened` apart from `current` was the first WR-07 case, which expected the model the run opened on and would now fail. Every other unit case passed with no change to its expectation (115 of 115), direct coverage of the `run-record.ts` pair stayed at 100%, and the 59 scenarios of `features/skill/run-model.feature`, `features/slash-command/run-model.feature`, and `features/hook/model-switch.feature` passed under the adapter profile (see Verification).

### IN-12: A run start whose own close fails drops the starts that no user message matched

**Disposition:** fixed (requires human verification: logic change)
**Commit:** c545e530 (group 2)
**Files:** `extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts`, `test/orchestrators/run-settings/run-record.test.ts`
**Applied fix:** `runStarting` closes through a new `closeAtRunStart`, which catches the failure of the close, writes one debug line (`the close at the run start failed: <kind>`), and gives the model that `runStarting` got. The unmatched starts then open, so their `disallowed-tools` limits and effort apply. The failure is not rethrown, as ruled, so the edge's `before_agent_start failed` line no longer follows it.
**Proof and red record:** "FMRUN-02: a close of the old record that throws an error at the run start still opens a start that no user message matched, with one debug line", and the same case for a thrown text (it covers the `typeof err` branch, for 100% branch coverage). Both fail against the source of 43d2a983, the commit before the fix (swapped in from `git show`, restored from a saved copy and checked with `cmp`): the run start rejects with `session file`. Every Phase 5 case of `runStarting` and of the background child variable still passes.

### IN-11: `closing.clear()` at session start (necessity)

**Disposition:** fixed: the guard and its case are removed; the `catch` of IN-06 and its case stay, as ruled.
**Commit:** 1379d8d4 (group 3)
**Files:** `extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts`, `test/orchestrators/run-settings/run-record.test.ts`
**Check in Pi 1.9.1** (`node_modules/@earendil-works/pi-coding-agent/dist`): `session_start` is emitted only by `AgentSession.bindExtensions` (`core/agent-session.js:2828`, the startup, new, resume, and fork events that `AgentSessionRuntime` passes to a newly built runtime, `core/agent-session-runtime.js:160-319`) and by `AgentSession.reload` (`:3183`). Each path builds a new `ExtensionRunner` from a fresh load: `reload` calls `this._resourceLoader.reload()`, which clears the module cache (`core/resource-loader.js:372-375`), and `initializeExtension` calls the factory for every load (`core/extensions/loader.js:541-545`; the cache holds only the module's factory). `bindExtensions` runs once per session object (interactive mode at startup and through `setRebindSession` after a replacement; print and RPC mode once). So a run record sees one `session_start`, and no close of an earlier session can be under way in it.
**Applied fix:** `closing.clear()` and its comment removed from `sessionStarted`; the doc of `sessionStarted` no longer says it drops every close under way; the case "a run start of a new session does not take the model that a close of the old session leaves" removed. The case "a run start after a close under way that fails still opens a start that no user message matched" stays: it covers `latest.catch(() => current)`, which the ruling keeps, and without it that arrow is uncovered.
**Proof:** 116 of 116 cases pass; direct coverage 100%.

### IN-16: The model to give back is spread over three fields, and `switchBack` is hard to follow

**Disposition:** fixed in its small part. Not done: folding `lastPick`, `switched.restoreModel`, and (before this pass) `opened` into one `giveBack` field. Reason: no review follows this pass.
**Commit:** e9f63894 (group 4)
**Files:** `extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts`
**Applied fix:** the loop that follows newer picks moved from `switchBack` into `followPicks(watch, model)`, which gives `{ model, picked }`. `switchBack` now reads: register the watch, switch back, follow picks, drop the watch, set the level. The loop's comment moved with it. No behavior change: `followPicks` takes the first pick in the same tick as before; a pick that lands after the last take is not followed, as before.
**Proof:** no test expectation changed; 116 of 116 cases pass; direct coverage 100%; the scenario run below.

### IN-13: A JSDoc line is over 100 characters again

**Disposition:** fixed
**Commit:** e4ef21dc (group 5)
**Files:** `extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts`, `extensions/pi-claude-marketplace/bridges/commands/staged-command.ts`, `extensions/pi-claude-marketplace/bridges/hooks/event-router.ts`
**Applied fix:** the doc of `sessionStarted` is rewrapped. The grep over the files of `git diff --name-only c5469dc9..HEAD -- extensions` found three more comment lines over 100 characters, in `staged-command.ts` (`:64`, `:96`) and `event-router.ts` (`:1734`); they are rewrapped as the ruling asks. None of the three came from this phase. The lines that hold an `eslint-disable-next-line` directive with its reason stay as they are (the directive and its reason share one line).
**Proof:** the same grep, with `eslint-disable` lines left out, now prints nothing.

### IN-10: The docs lists of own switches leave out the switch to the user's pick at the end

**Disposition:** fixed
**Commit:** c4dd73bc (group 6)
**Files:** `docs/skills-commands-compatibility.md`, `docs/hooks-compatibility.md`
**Applied fix:** both lists name "the switch to a model that you pick while the return at the end runs". mdformat realigned the table of `docs/hooks-compatibility.md`; no line was added, so no citation moved.

### IN-14: `07-RESEARCH.md` still states the return model that WR-06 replaced

**Disposition:** fixed
**Commit:** c4dd73bc
**Files:** `.planning/phases/07-skill-and-command-model/07-RESEARCH.md`
**Applied fix:** `:94`, `:426`, and `:855` each carry "(superseded by the amended D-RG7-04 in 07-CONTEXT.md (WR-06): the model to give back is the user's last pick during the run)". No other text of the research changed.

### IN-17: A crash in the start window ends on the skill's model

**Disposition:** fixed in the docs, as ruled (no code change)
**Commit:** c4dd73bc
**Files:** `docs/skills-commands-compatibility.md`
**Applied fix:** the list of ends on which the session can stay on the skill's model names the case: you pick a model while the bridge's switch at the start is still under way, and Pi crashes after it took the skill's model and before the bridge writes its session entry again. The D-RG7-04 row of PROJECT.md is not changed; the ruling names only the docs list.

### Security audit note: a heal whose own switch fails

**Disposition:** fixed in the docs
**Commit:** c4dd73bc
**Files:** `docs/skills-commands-compatibility.md`
**Applied fix:** the same list now says that when the switch back at a start after a crash fails, because Pi refuses it or throws, the session stays on the skill's model, the bridge closes the session entry so no later start tries again, and you pick your model yourself.

## Verification

- All runs were in the main checkout of the worktree; no isolated worktree.
- Unit tests: `node --import "$PWD/scripts/isolated-pi-home.mjs" --test` on `run-record.test.ts` after each change (116 cases at the end), and once at the end on every test that uses the run record (`test/edge/command-invocation.test.ts`, `command-tool.test.ts`, `skill-aliases.test.ts`, `skill-read.test.ts`, `run-settings.test.ts`, `test/orchestrators/run-settings/run-record.test.ts`, `test/index.test.ts`): 355 of 355 passed.
- Before each code commit: `npm run test:coverage:direct` for the `run-record.ts` pair (100%), `npm run lint`, and `npm run fallow` passed; the commit hook's `check:commit` passed on each code commit.
- Scenarios, adapter profile, on HEAD e9f63894 (after group 4), with no source edit during the run: `features/skill/run-model.feature`, `features/slash-command/run-model.feature`, and `features/hook/model-switch.feature` passed 59 of 59 scenarios (799 steps). Groups 5 and 6 change only comments and documents.

## Questionable decisions

- IN-12: the run start swallows the failure of its own close with one debug line and does not rethrow, as ruled; the edge no longer logs `before_agent_start failed` for it.
- IN-12: the debug line is new wording (`the close at the run start failed: <kind>`), and a second case with a thrown text exists only to cover the `typeof err` branch.
- IN-11: the case of the `catch` (a run start while `settle` still closes) stays, although the review reads it as a state that Pi 1.9.1 does not build either; the ruling keeps that half of IN-06, and the case is its only coverage. No comment about Pi 1.9.1 was added to it.
- IN-11: the check rests on Pi 1.9.1's runtime shape; a later Pi that sends a second `session_start` to one load would need the guard again.
- IN-15: removing `opened` changes the result only in a state that Pi 1.9.1 cannot produce (the session moved with no `model_select`); there the end now gives back the model the session was on at the first typed start.
- IN-13: three pre-existing comment lines in files the phase changed were rewrapped, because the ruling names "any other comment line of the files this phase changed"; none of them was written in this phase.
- IN-16: the one-field `giveBack` refactor was not done (no review follows this pass).
- IN-17: documented only; the code alternative (an entry with models while a typed start's switch is under way) was not taken, and the D-RG7-04 row of PROJECT.md was not extended.

---

_Fixed: 2026-12-19T08:32:09Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 3_
