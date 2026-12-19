---
phase: 07-skill-and-command-model
fixed_at: 2026-12-19T07:50:48Z
review_path: /home/acolomba/src/pi-claude-marketplace-runtime-gaps/.planning/phases/07-skill-and-command-model/07-REVIEW.md
iteration: 2
findings_in_scope: 6
fixed: 6
skipped: 0
status: all_fixed
---

# Phase 7: Code Review Fix Report (iteration 2)

**Fixed at:** 2026-12-19T07:50:48Z
**Source review:** `.planning/phases/07-skill-and-command-model/07-REVIEW.md` (iteration 2)
**Iteration:** 2

**Summary:**

- Findings in scope: 6 (1 Warning, 5 Info)
- Fixed: 6
- Skipped: 0

All work ran in the main checkout of the worktree `/home/acolomba/src/pi-claude-marketplace-runtime-gaps` on `features/runtime-gaps`, with no extra worktree. Each commit passed the pre-commit hooks and, for build inputs, `npm run check:commit` on its first try. Nothing was amended. The full `npm run check` was not run; the orchestrator runs it.

## First pass (iteration 1)

| ID | Commit | Disposition |
|----|--------|-------------|
| CR-01 | cff8f723 | fixed, by the orchestrator's ruling (the level follows D-RG5-02); pending the maintainer's review |
| WR-02 | d5e1764e | fixed (requires human verification) |
| WR-01 | c437b0d0 | fixed (requires human verification); its start side is changed again by WR-06 below |
| WR-03 | 7a493a93 | fixed |
| WR-04 | e775158a | fixed |
| WR-05 | 35d4db11 | fixed |
| IN-01 | 70c0ab48 | fixed |
| IN-02 | 1a67d03d | fixed |
| IN-03 | 02c527b0 | fixed (requires human verification) |
| IN-05 | 9bc5e15e | fixed |
| IN-04 | none | skipped then; fixed in this pass (0ab315e1) |

## Fixed Issues

### WR-06: A user's pick during the switch at the start of the run is lost, against amended R4

**Disposition:** fixed (requires human verification: logic change). The rule is the orchestrator's ruling, settled autonomously, pending the maintainer's review.
**Commit:** 27985d40
**Files:** `extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts`, `test/orchestrators/run-settings/run-record.test.ts`, `.planning/phases/07-skill-and-command-model/07-CONTEXT.md`, `.planning/PROJECT.md`, `docs/skills-commands-compatibility.md`
**Applied fix:**

- The rule: the model that the end of the run gives back is the session's model as the user last set it, the model from before the run or the model that the user last picked during the run.
- `modelSelected` keeps each pick that the mark does not hold on the open record (`lastPick`), whether or not a typed start switched a model yet.
- A typed start takes `lastPick` as the model to give back when there is one, else as before (`record.switched?.restoreModel ?? record.opened ?? current`). A second typed start with no pick still gives back the model from before the run.
- The start window: when a pick arrived while the start's own switch was under way and the switch then succeeded, the pick becomes the model to give back, `modelLeft` is cleared, one debug line is written ("a model pick during the switch to the start's model becomes the model to give back"; the old wording "overwrote" was wrong for the second path), and the open entry is appended again with the models, so the end of the run and a crash heal go to the pick.
- The second path of the review (Pi runs the user's pick after it set the start's model but before the record's own `model_select` handlers finish): the rule above already gives the right end there, so it is fixed in the same commit and is not an open end. The session is on the pick U. If U is not a model that the record switched to, the end switches nothing. If it is, the end finds the session already on the model to give back (U) and skips the switch (R3). A crash heal finds the session on U, not on the entry's `model`, and switches nothing. A unit case proves the second case.
- Texts: 07-CONTEXT D-RG7-04 bullet amended as ruled; PROJECT.md D-RG7-04 states the new rule and D-RG7-05 names the switch to the user's pick at the end among the switches that run no hook (both keep "settled autonomously, pending the maintainer's review"); the compatibility page (`:218`, `:274`, `:277`) says that the session ends on your pick.
- No scenario of `features/skill/run-model.feature` states the old rule, and none covers "pick, then a later typed start". No scenario was added; unit cases prove it.

**Proof and red record:** four unit cases, all red against the source of 41fe488a (the review's HEAD), with that file swapped in and restored from a saved copy (`cmp`):

- "a typed start after the user picked a model in the run gives back the picked model" (the renamed case of 07-02, now expecting the pick, `model claude-opus-5-5` at the end).
- "a typed start after the user picked a model in a run that an effort opened gives back the picked model" (new).
- "a switch to the start's model that ends after a pick of the user gives the pick back at the end, with one debug line" (the first pass's case, now expecting the pick and the re-written entry with `restoreModel` opus).
- "a pick of the user that Pi runs after it took the start's model stays after the run, with one debug line" (new, the second path; at 41fe488a the session ended on `faux-1`).

Mutations on the fixed source: dropping `record.lastPick ??` from the typed start fails the first two; forcing the start-window pick to `undefined` fails the last two.

### IN-07: The record's second switch in `switchBack`, to the user's pick, is not watched

**Disposition:** fixed (requires human verification: logic change)
**Commit:** 09d769d9
**Files:** `extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts`, `test/orchestrators/run-settings/run-record.test.ts`, `docs/skills-commands-compatibility.md`
**Applied fix:** the watch stays registered while the record switches to the pick, and `switchBack` loops while a newer pick arrives (`takePick` reads and clears the watch). The first pick writes the old debug line; each newer one writes "a newer model pick during the switch to a pick wins over it". The level step is unchanged: the level to restore after any pick. The record does not skip the switch when Pi may already hold the pick, because it cannot know that without a new port that reads Pi's model (see the questionable decisions). The compatibility page line (`:277`) now says the bridge switches to your pick, and again to a newer pick that you make while it does so, and what a failed switch leaves.
**Proof and red record:** "a newer pick of the user while the record switches to an earlier pick at the end of the run wins, with one more debug line" fails against the source of 27985d40 (the session ended on opus, the earlier pick).

### IN-06: `runStarting` takes on the failure and the session of a close that is still under way

**Disposition:** fixed (requires human verification: logic change)
**Commit:** f95ea7c9
**Files:** `extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts`, `test/orchestrators/run-settings/run-record.test.ts`
**Applied fix:** in `close` with no record, a latest close under way that rejects gives `current` (`latest.catch(() => current)`); its own caller (`settle`) still rejects and the edge logs it. `sessionStarted` clears `closing`, so a run start of a new session neither waits for an old session's close nor reads the model it leaves.
**Proof and red record:** two unit cases, both red against the source of 09d769d9: "a run start after a close under way that fails still opens a start that no user message matched" (the run start rejected, so the start's `Write` limit never applied) and "a run start of a new session does not take the model that a close of the old session leaves" (it expects the typed start's entry to name opus, the new session's model, as the model to restore). Reverting only the `catch` fails only the first; removing only `closing.clear()` fails only the second.

### IN-04: The waiting-fork scenarios check that the session keeps its model only after the run

**Disposition:** fixed
**Commit:** 0ab315e1
**Files:** `features/skill/run-model.feature`, `features/slash-command/run-model.feature`, `docs/skills-commands-compatibility.md`
**Applied fix:** both waiting-fork scenarios end with the existing step `Then the session holds no entry of the type "claude-run-settings"`. No new step was needed. The page's citations after the two scenarios moved by one line (`features/skill/run-model.feature:473`, `:505`, `:535`, `:552`; `features/slash-command/run-model.feature:124`); every `run-model.feature` citation in `docs/skills-commands-compatibility.md` and `docs/hooks-compatibility.md` was checked to point at a `Scenario` line.
**Proof and red record:** a mutation in both fork branches (`edge/skill-aliases.ts` and `edge/command-invocation.ts`) opened a typed start with the skill's model through the run record before `runTypedFork` (`inline(model)` then `record.messageStarted`) and settled it after, so the main session switched to haiku and back. Under the adapter profile both scenarios failed only at the new step, with an open entry `{restoreModel: faux-1, model: claude-haiku-5-5}` and a closed entry (28 of 30 steps passed; the model-call and `pi's model is "faux/faux-1"` steps still passed). Both sources were restored from saved copies and checked with `git diff --quiet`; then both scenarios passed (30 of 30 steps). The builtin profile runs neither scenario (0 scenarios).

### IN-08: `07-RESEARCH.md` still says that neither the model nor the level comes back after a pick

**Disposition:** fixed
**Commit:** 34c00ac2
**Files:** `.planning/phases/07-skill-and-command-model/07-RESEARCH.md`
**Applied fix:** each of the three places (R4 near `:123`, the `settle` row near `:259`, the "User's `/model` during the run" row near `:436`) gets the pointer "superseded by the amended R4 in 07-CONTEXT.md (CR-01): the level follows D-RG5-02". No other text of the research changed.

### IN-09: The compatibility page's list of behaviors that only unit tests prove leaves out the two switch races

**Disposition:** fixed
**Commit:** 5c382f81
**Files:** `docs/skills-commands-compatibility.md`, `.planning/codebase/ARCHITECTURE.md`
**Applied fix:** the list "The skill's model, which only unit tests prove" names a pick while the bridge's switch at the start or at the end of the run is still under way, and a newer pick while the bridge switches to your pick at the end. In the same commit, the ARCHITECTURE.md entry for `own-model-switch.ts` says that the mark holds the target of every own model switch that has not ended.

## Verification

- All runs were in the main checkout of the worktree; no isolated worktree.
- Unit tests: `node --import "$PWD/scripts/isolated-pi-home.mjs" --test` on `run-record.test.ts` after each change (117 cases at the end), and once at the end on every test that uses the run record (`test/edge/command-invocation.test.ts`, `command-tool.test.ts`, `skill-aliases.test.ts`, `skill-read.test.ts`, `run-settings.test.ts`, `run-record.test.ts`, `test/index.test.ts`): 356 of 356 passed.
- `npx eslint --max-warnings 0` on the changed TypeScript files and `npm run fallow` passed before each code commit; the hook's `check:commit` (direct coverage of the `run-record.ts` pair included) passed on each commit.
- Scenarios, adapter profile, on HEAD 5c382f81: `features/skill/run-model.feature`, `features/slash-command/run-model.feature`, and `features/hook/model-switch.feature` passed 59 of 59 scenarios (799 steps).
- One slip: a `node --test` call whose file list a zsh glob error left empty ran the whole `node:test` tree once, under `scripts/isolated-pi-home.mjs` (25,520 tests, 18 failed; not looked into, as it is not a gate and not the full `npm run check`). It changed no tracked file.

## Questionable decisions

- WR-06: the rule "the session ends on the user's last pick" is the orchestrator's ruling, settled autonomously; it reverses the 07-02 choice for a pick before a later typed start.
- WR-06: `modelSelected` keeps `lastPick` also while no typed start has switched a model (a run that an effort opened), so a later typed start gives that pick back. The ruling says "record open", which reads this way.
- WR-06: the debug line of the start window changed wording, because "overwrote a model pick" is false on the second path.
- WR-06: the existing case "a typed start in a run that an effort opened gives back the model the run opened on" still expects the model the run opened on. It moves the session to opus with no `modelSelected`, which Pi does not do; it was left as is.
- IN-07: the record always switches to the pick, also when Pi may already hold it (a redundant `model_change` and a level reset that the level step then overrides). Knowing it would need a new port that reads Pi's model.
- IN-07: a failed switch to a newer pick leaves the session on the model of the last successful switch; the level to restore still comes back.
- IN-06: a run start now swallows the failure of the close it waits for. The failure is still reported once, by the caller of that close.
- IN-04: the new Then catches a fork path that switches through the run record. A direct `pi.setModel` in a fork path would not append that entry, so it would still pass; the `model_change` step that the review offered would catch it, but the ruling preferred the existing step once the mutation proved it.

---

_Fixed: 2026-12-19T07:50:48Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 2_
