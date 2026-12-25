---
phase: 08-typed-command-refusal
fixed_at: 2026-12-19T14:42:21Z
review_path: .planning/phases/08-typed-command-refusal/08-REVIEW.md
iteration: 2
findings_in_scope: 2
fixed: 2
skipped: 0
status: all_fixed
---

# Phase 08: Code Review Fix Report (iteration 2)

**Fixed at:** 2026-12-19
**Source review:** .planning/phases/08-typed-command-refusal/08-REVIEW.md (iteration 2)
**Iteration:** 2

**Summary:**

- Findings in scope: 2 (WR-04, IN-05, the two new findings of the iteration 2 review)
- Fixed: 2
- Skipped: 0

The iteration 1 report (WR-01 to WR-03 and IN-01 to IN-04) is in git history at `e11e7dc5`. The fixer worked in the main checkout of the worktree on `features/runtime-gaps`, as the brief directs. It made no nested git worktree and no recovery sentinel. Every check below ran in that checkout. The orchestrator runs `npm run check` after the fixer returns.

## Fixed Issues

### WR-04: On Windows, a skill or template on another drive counts as inside the staged directory, so the user's own item with a refusing `user-invocable` value is refused

**Disposition:** fixed.
**Commit:** `2a8e6a42`.
**Files:** `extensions/pi-claude-marketplace/orchestrators/typed-expansion.ts`, `extensions/pi-claude-marketplace/shared/path-containment.ts`, `test/orchestrators/typed-expansion.test.ts`, `test/shared/path-containment.test.ts`.
**Applied fix:** `stagedFileRefuses` now tests containment with `isPathInside` of `shared/path-containment.ts` in place of `liesUnder`. `isPathInside` rejects a relative path that is absolute, which is what Windows' `path.relative` returns from a root on one drive to a file on another. The function was private; it is now exported, and the refusal is its new production reader. The fallow boundaries allow `orchestrators` to import `shared`, and the signature `(parent, child)` fits the call as written. `liesUnder` and its clone GC callers are unchanged. The doc comments of `isPathInside` and `stagedFileRefuses` now name the other-drive case.
**Proof:** a new unit case in `test/orchestrators/typed-expansion.test.ts` (title: "a skill whose path from the staged directory is absolute, as on another Windows drive, is not refused and its file is not read"). The code cannot take a `path.win32` module without a test-only seam: it uses the platform `path` for `path.resolve`, `path.join`, and `path.relative`. So the case stubs `path.relative` with `t.mock.method` to return the target unchanged, which is what `path.win32.relative` returns across drives (checked: `path.win32.relative("C:\\Users\\u\\.pi\\agent\\pi-claude-marketplace\\resources\\skills", "D:\\work\\.pi\\skills\\notes\\SKILL.md")` gives `D:\work\.pi\skills\notes\SKILL.md`, and `path.win32.isAbsolute` of it is true). The same stub pattern is used in `test/orchestrators/marketplace/add.test.ts`. The user's skill must not be refused and its file must not be read.
**What the case proves and does not prove:** it proves the rule "a relative result that is absolute counts as outside" through the resolver's public export, on the POSIX path code. It does not run Windows path parsing: not `path.resolve` of a `D:\` path, not drive-letter case, not UNC paths, and not a real Windows `getAgentDir()`. Those follow from Node's `path.win32`, which the case does not exercise.
**Red record:** with the import temporarily switched back to `liesUnder` (then restored), the case failed: actual `{ refusal: { typedName: 'skill:notes' }, reads: [ '/work/.pi/skills/notes/SKILL.md' ] }`, expected `{ refusal: undefined, reads: [] }`.
**Owner test of the new export:** `test/shared/path-containment.test.ts` gained two direct cases for `isPathInside`: the parent and a path below it are inside, and a climb, the parent's parent, and a prefix sibling are outside; and a child whose relative path is absolute (same stub) is outside. They pass on the existing function, which already had the `isAbsolute` test.
**Checks:** `typed-expansion.test.ts` 47 pass, `path-containment.test.ts` 18 pass. Direct coverage of both pairs is 100% (`npm run test:coverage:direct` printed no shortfall). The commit hook (`npm run check:commit`) passed on the first pass.
**Scenario:** none, by the ruling: cucumber does not run on Windows here. The user-visible change is covered by unit cases only.

### IN-05: A second window lets a refused line run: the staged file changes between the refusal's read and the start's read

**Disposition:** fixed (docs and records only, by the ruling).
**Commit:** `b0766297`.
**Files:** `docs/skills-commands-compatibility.md`, `docs/research/claude-user-invocable.md`, `.planning/PROJECT.md` (D-RG8-02 row).
**Applied fix:** The three places no longer say "one state that we know of" or "one known state". They say that a refused line still runs in two states, both narrow races between two reads of one file. The refusal reads the file when the line is typed. The start reads it again after the `UserPromptSubmit` and `UserPromptExpansion` hooks. The first race: the refusal cannot read the file, and the start reads it. The second race: the file is rewritten between the two reads to say that the user may not type the item (an update in another Pi process, or a hook), and the start runs the item as the new file says; the guide adds that this window lasts as long as the hooks run. The guide's sentence on the user's own skill or template now says that a file on another Windows drive is not inside the staged folder, so the user's own item is never refused, and the D-RG8-02 row names `isPathInside` and the other-drive rule. The row's header records the second amendment.
**Proof:** documentation only. No code change, so no test. The citation `features/skill/typed-refusal.feature:228` in the guide is unchanged; no feature file changed.

## Questionable decisions

- WR-04's unit case stubs `path.relative` (`t.mock.method(path, "relative", (_from, to) => to)`) for the length of the case. It ties the case to the resolver calling `path.relative`, and it proves the rule, not Windows path parsing (see WR-04).
- `isPathInside` counts the staged directory itself as inside (`relative === ""`), where `liesUnder` did not. A `sourceInfo.path` equal to the directory would be read, fail, write one debug line, and refuse nothing, so the refusal is the same. Pi never lists a directory as the path of a skill or template.
- `isPathInside` is now exported from `shared/path-containment.ts` with one production reader, and its owner test gained two direct cases.
- IN-05 is closed by naming the race, not by removing it. The other option: the start takes the frontmatter that the refusal read, or applies `isUserInvocable` to the text it reads for a typed request (`invokeBridgedSkill`, `invokeStagedCommand`). That is a larger change and needs its own decision. It would still not reach a file that the start reports as not bridged and that Pi expands itself.
- The D-RG8-02 row was amended a second time in place, with a note in its header, rather than given a new decision row.
- From the iteration 1 list, the item on `liesUnder` (a file on another drive reads as inside, "fails closed") is resolved by WR-04. The other iteration 1 items stand as recorded there.

## Paths on which a refused line still runs

- The refusal's read of the staged file fails when the line is typed (the file is missing or cannot be read), and the start's own read a moment later succeeds. The refusal writes one `skills` debug line in that case.
- The staged file is rewritten between the refusal's read and the start's read so that it says the user may not type the item, for example by `/claude:plugin update` in another Pi process or by a hook. The start's read comes after the `UserPromptSubmit` and `UserPromptExpansion` hooks, so the window lasts as long as those hooks run. The start runs the item as the new file says.
- No other path is known. Two related states refuse the line but show it: an alias whose file changed to not user-invocable still shows in the alias menu until `/reload` (the menu follows the table), and print mode shows no refusal text (a Pi gap), though the line is still refused.

---

_Fixed: 2026-12-19T14:42:21Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 2_
