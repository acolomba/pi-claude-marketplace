---
phase: 08-typed-command-refusal
reviewed: 2026-12-19T00:00:00Z
iteration: 2
depth: standard
diff_base: 6e6f6a36
files_reviewed: 12
files_reviewed_list:
  - .planning/PROJECT.md
  - docs/research/claude-user-invocable.md
  - docs/skills-commands-compatibility.md
  - extensions/pi-claude-marketplace/orchestrators/skill-alias-state.ts
  - extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts
  - extensions/pi-claude-marketplace/orchestrators/typed-expansion.ts
  - features/skill/model-reads.feature
  - features/skill/typed-refusal.feature
  - features/step_definitions/skill/typed-refusal.steps.ts
  - test/index.test.ts
  - test/orchestrators/skill-invocation.test.ts
  - test/orchestrators/typed-expansion.test.ts
findings:
  critical: 0
  warning: 1
  info: 1
  total: 2
  necessity: 0
status: issues_found
---

# Phase 8: Code Review Report (iteration 2)

**Reviewed:** 2026-12-19
**Depth:** standard
**Files Reviewed:** 12
**Status:** issues_found

## Summary

Scope: the six fix commits `b633ae99` to `d7cc18b1` (`git diff 6e6f6a36..HEAD`) over the 12 listed files, plus `.planning/codebase/ARCHITECTURE.md` and `08-CONTEXT.md` for the record text. To check the call sites, I also read these modules whole or in part: `edge/typed-refusal.ts`, `edge/skill-aliases.ts`, `edge/command-invocation.ts`, `edge/skill-read.ts`, `orchestrators/command-invocation.ts` (`locateStagedCommand`), `orchestrators/run-settings/start-limits.ts`, `orchestrators/plugin/dependency-declaration-read.ts` (`liesUnder`), `shared/path-containment.ts`, and `persistence/locations.ts`. In Pi 1.9.1 I read `_preparePrompt`, `_queueUserInput`, `_runInputHandlers`, `_expandSkillCommand`, `createSourceInfo`, and the skill loader's `disable-model-invocation` test. I ran no npm script, test, linter, or type check.

What holds:

- The refusal and the start find the same command and read the same file. A `/skill:` token, the start through `findBridgedSkill`, and Pi's `_expandSkillCommand` all take the first `skill` command of that name. A template token and `locateStagedCommand` take the first `prompt` command. A skill alias and `invoke(target.generatedName)` find `skill:<generatedName>`. A command alias and the transformed `/<target.name>` line find the `prompt` command of that name. Each start reads `sourceInfo.path`, and so does the refusal.
- The refusal's containment is broader than the start's exact-path test (`liesUnder` over the kind's whole staged directory, against `stagedSkillPath` and the `<name>.md` equality). So a staged file that the start reports as not bridged, and that Pi then expands itself, is still refused. On POSIX, `..` segments, a sibling directory that only shares a prefix, and a relative `sourceInfo.path` all resolve correctly: `path.relative` resolves both sides, and the start resolves against the same `process.cwd()`. Pi keeps `sourceInfo.path` as discovery gave it (`createSourceInfo`), and discovery builds it from `locationsFor`, the same `getAgentDir()` and `<cwd>/.pi`. So a symlinked root reads the same on both sides. Windows is the exception: see WR-04.
- NFR-2: everything that can throw in the new code is the read, the parse, and `isUserInvocable`, inside the `try` of `stagedFileRefuses`. The table load is inside the `try` of `loadNames`. `getAgentDir()`, `path.join`, and `path.resolve` cannot throw on string input. Any rejection still reaches only the `try` in `edge/typed-refusal.ts:40-45`, which writes one debug line and returns `continue`.
- The model's read (D-RG8-06): `edge/skill-read.ts` has three ports, and all three are guarded. `forkOf` and `fill` share `filledRead`, whose guard comes before `readToolReturns`. `settingsOf` applies `modelMayStart` to the frontmatter it reads. So a read of a `disable-model-invocation: true` skill gives `undefined` for the fork, the text, and the settings. The handler then returns `undefined` and never calls `record.start` or `forks.run`. The typed start (`invokeBridgedSkill` → `fillSkill`) never passes through `modelMayStart`. The unit case at `test/orchestrators/skill-invocation.test.ts:197` pins its fill, its settings, and its fork. `=== true` matches Pi's skill loader, `command-invocation.ts:380,431`, and `skill-preload.ts:89`. The string `"true"` is filled (pinned at `test/orchestrators/skill-invocation.test.ts:990`). The only other reader of such a read is `judgeSkillCall` through `stagedSkillName`, which the fix report records.
- IN-01's case cannot pass with the refusal registered later. Every `pi.on("input", ...)` expectation in `loadExtension` captures any function, and the `"typed refusal input"` capture is defined first (`test/index.test.ts:465`). So the case runs whichever listener registers first. The next registration in `index.ts:212` is `registerRunSettingsEarly`, whose listener does not call `pi.getCommands()`, so `getCommands().times(1)` stays unmet and `verifyBoundary` fails. The fixer's red record confirms this.
- IN-02's step cannot pass on an empty or missing record: it compares `messages` with exactly one refusal, so the turn's records must exist. Its notice shape (`entry_appended`, `entry.type: "custom"`, `customType: "claude-plugin"`) is the shape that `features/lib/pi-process.ts:411` and `features/step_definitions/hook/messages.steps.ts:47-50` already read.
- Every scenario citation in the changed docs and rows points at a `Scenario` title line: `features/skill/model-reads.feature:176`, `features/skill/typed-refusal.feature:228`, and `features/skill/frontmatter.feature:278`. Both feature files grew only at the end, so their earlier citations still hold. The changed text has no home, temp, or user path.

New concerns: on Windows, the containment test reads a file on another drive as inside, so a user's own skill or template can be refused (WR-04). The "one state" claim leaves out a second, narrow window (IN-05).

## State of the first review's findings

| ID | State | Evidence |
| -- | ----- | -------- |
| WR-01 | Fixed, with a defect (WR-04) | `typed-expansion.ts:287-338` judges the staged file that Pi lists, read when the line is typed. The table is needed only for an alias. The unit cases cover each typed form, a rewritten file (both ways), an unlisted staged skill, a table that cannot be loaded (`/skill:`, template, alias), the user's own skill, a prefix sibling, an unreadable file, and the real disk read (`test/orchestrators/typed-expansion.test.ts:284-653`). Each would fail on the old table-based code, where `REFUSING_NAMES.notUserInvocable` is now empty. The scenario `features/skill/typed-refusal.feature:228` holds the GEN-02 state, and its red record is plausible: nothing loads the table between the reload and the rewrite. The defect: the reused `liesUnder` has no `isAbsolute` check (WR-04). |
| WR-02 | Fixed and verified | The docs and the D-RG8-02 and D-RG8-03 rows now describe the read when the line is typed, the alias's need for the table, and the alias menu that follows the table until `/reload`. "Cannot fail closed" and "still aborts" are gone. Two sentences are now inexact: "your own skill or template is never refused" (WR-04) and "one state that we know of" (IN-05). |
| WR-03 | Fixed and verified | `modelMayStart` guards all three read ports (see Summary). The scenario at `features/skill/model-reads.feature:176` fails on the old code on both the fill and the `disallowed-tools` limit. A typed start with only the field still runs (`features/skill/frontmatter.feature:278` and the unit case). D-RG8-06 is recorded in `PROJECT.md` and in `08-CONTEXT.md`. |
| IN-01 | Fixed and verified | `test/index.test.ts:3120-3142`. It discriminates by behavior and needs no seam (see Summary). |
| IN-02 | Fixed and verified | `features/step_definitions/skill/typed-refusal.steps.ts:32-71`. |
| IN-03 | Skipped, reason accepted | Orchestrator ruling: the debug tag is recorded (scratchpad 8.13). |
| IN-04 | Skipped, reason accepted | Orchestrator ruling: a post that throws means the session is gone, so handling the line silently is the fail-closed answer. |

## Warnings

### WR-04: On Windows, a skill or template on another drive counts as inside the staged directory, so the user's own item with a refusing `user-invocable` value is refused

**File:** `extensions/pi-claude-marketplace/orchestrators/typed-expansion.ts:292-295`, using `extensions/pi-claude-marketplace/orchestrators/plugin/dependency-declaration-read.ts:397-400`
**Issue:** `stagedFileRefuses` decides "a plugin's file" with `liesUnder(stagedResourcesDir(root, source), file)`. `liesUnder` returns true unless `path.relative` gives `""`, `".."`, or a path that starts with `..\`. On Windows, `path.relative("C:\\Users\\u\\.pi\\agent\\pi-claude-marketplace\\resources\\skills", "D:\\work\\.pi\\skills\\notes\\SKILL.md")` returns the absolute `D:\work\.pi\skills\notes\SKILL.md`, which passes every test. The resolver checks two roots, the agent directory and `<cwd>/.pi`. When they sit on two drives (home on `C:`, project on `D:`, a common setup), every listed skill and template on either drive counts as inside the other root's staged directory. That includes the project's own `.pi/skills`, Pi packages, and the user's global skills.

Sequence: on Windows, the agent directory is on `C:` and the project is on `D:`. The user has their own `D:\work\.pi\skills\notes\SKILL.md` with `user-invocable: false`, a Claude-style skill that Pi loads as its own. They type `/skill:notes`. The resolver reads the file and refuses it with "This skill can only be invoked by Claude...". Pi would have run it. This breaks orchestrator ruling b ("A skill or template of the user's own (any other path) is never refused, whatever its frontmatter says"). It also makes these claims false: `docs/skills-commands-compatibility.md` ("Your own skill or template is never refused"), the D-RG8-02 row ("so a skill or template of the user's own is never refused"), and the `stagedFileRefuses` doc comment. The fix report lists this as "can only add a refusal (fails closed)", but the ruling forbids exactly this refusal. The project already has the right test: `isPathInside` in `shared/path-containment.ts:71-77` adds `!path.isAbsolute(relative)`. The project supports Windows (`platform/process-run.ts:24,339`; the Windows ssh plan of D-SG-18).
**Fix:** Reject an absolute relative path in the test that the refusal uses. Either change `liesUnder` (its clone GC callers compare paths under one scope root, so they are not affected):
```ts
export function liesUnder(root: string, target: string): boolean {
  const relative = path.relative(root, target);
  return (
    relative !== "" &&
    relative !== ".." &&
    !relative.startsWith(".." + path.sep) &&
    !path.isAbsolute(relative)
  );
}
```
or export and reuse the pure `isPathInside` of `shared/path-containment.ts` (and keep its `relative === ""` case out). Add a unit case that runs the rule under `path.win32` (for example, pass the path flavor to a small pure helper) with a root on `C:` and a file on `D:`, which must not count as inside. Then the docs' "never refused" sentence is true again.

## Info

### IN-05: A second window lets a refused line run: the staged file changes between the refusal's read and the start's read, and the window lasts as long as the `UserPromptSubmit` hooks

**File:** `extensions/pi-claude-marketplace/orchestrators/typed-expansion.ts:297-298`; `extensions/pi-claude-marketplace/index.ts:207-212` and the hooks bridge `input` registrations after it; docs `docs/skills-commands-compatibility.md:387`, `docs/research/claude-user-invocable.md:120`, D-RG8-02 row ("A refused line still runs in one known state")
**Issue:** The refusal reads the staged file in the first `input` handler. The start reads it again in the alias handler or the command handler, which Pi runs only after the run settings handler and the hooks bridge's `UserPromptSubmit` and `UserPromptExpansion` dispatches. Those dispatches await the plugin's hook commands, which can run for seconds. If the file changes from user-invocable to not user-invocable in that window, the refusal judged the old text and the start runs the new one. For example, another Pi process runs `/claude:plugin update` and its atomic rename lands during the hooks, or a hook rewrites the file. Example sequence: the user types `/skill:demo-quiet` while a slow `UserPromptSubmit` hook runs. A second Pi session updates `demo` to a version whose `SKILL.md` sets `user-invocable: false`. The refusal read the old file and passed the line. `invokeBridgedSkill` reads the new file and sends its body. The docs list only the case "the refusal cannot read the file" (the fix report says "No other path was found"). This case is just as narrow and has the same cause (two reads), so it is Info.
**Fix:** Name it beside the known state in the three places: "or the file changes between the refusal's read and the start's read, a window that includes the `UserPromptSubmit` and `UserPromptExpansion` hooks." To close it instead, the start would have to apply `isUserInvocable` to the text it reads (`invokeBridgedSkill` and `invokeStagedCommand`, for a typed request). That is a larger change and needs its own decision.

---

_Reviewed: 2026-12-19_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
_Iteration: 2_
