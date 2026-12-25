---
phase: 06-forked-skills
reviewed: 2026-12-18T19:24:36Z
re_reviewed: 2026-12-18T19:59:22Z
iteration: 3
re_review_range: ee9aec73..5b5de72c
depth: standard
files_reviewed: 3
files_reviewed_list:
  - docs/skills-commands-compatibility.md
  - features/plugin/update.feature
  - test/orchestrators/plugin/update-swap.test.ts
findings:
  critical: 0
  warning: 1
  info: 4
  total: 5
  necessity: 0
status: issues_found
---

# Phase 06: Code Review Report (round three)

**Reviewed:** 2026-12-18T19:59:22Z
**Depth:** standard
**Files Reviewed:** 3
**Status:** issues_found

## Summary

This round re-reviews the three commits of round two's fixes (`ee9aec73..5b5de72c`: 7c22637d, a5d3a80c, 5b5de72c). I read the full diff. I read the two new scenarios with the Background and the step definitions they use, the changed test helper and cases, and the fork section of the skills guide. I checked the guide against `run-fork.ts`, `fork-child.ts`, `fork-launch.ts`, the end of the factory in `index.ts`, `update-swap.ts`, `list-installed-row.ts`, and `info.ts`. I verified everything by reading. I ran no npm script, test, or linter, because a full `npm run check` was running in this tree.

Both round-two findings are closed. One new warning and four new info items are open:

- **WR-05.** The unit tests of the WR-01 rule do not cover either half of its condition alone. If the code checked only the skills failure, or only the commands failure, every test would still pass.
- **IN-06 to IN-08.** Three sentences of the guide go a little past the code: a lane sentence that holds only for a fork with limits, a mark said to be in reach of code in another process, and a Status row that the new prose now contradicts.
- **IN-09.** A row of the new scenarios' staged table names the user's blocking file as if it were a staged skill.

I read the necessity rubric. None of the changed lines guards against a state that cannot occur.

## Findings of rounds one and two

| ID    | Round | Verdict            | Fix commit |
| ----- | ----- | ------------------ | ---------- |
| WR-01 | one   | closed             | 7ec262cf   |
| WR-02 | one   | closed             | 65ceaacd   |
| WR-03 | one   | closed             | 185f3c4a   |
| IN-01 | one   | closed             | c6833972   |
| IN-02 | one   | closed             | 592a21e7   |
| IN-03 | one   | closed             | c9eb3f9c   |
| IN-04 | one   | skipped, correctly | none       |
| WR-04 | two   | closed             | 7c22637d   |
| IN-05 | two   | closed             | a5d3a80c   |

### WR-04 (`features/plugin/update.feature:819-894`)

- **Do the scenarios fail without 7ec262cf?** Yes. Before that commit, a failed skills commit kept the record's old count (`git show 7ec262cf`, the removed `if (!failedPhases.has("skills") && !failedPhases.has("commands"))`). The Background installs `demo` 1.0.0, which forks nothing, so the record had no count, and the old rule left it with none.
  - `list` reads `record.forkCount ?? 0` (`list-installed-row.ts:67`). So the row had no dependencies, and the `reasons` cell would be empty, not `requires pi-subagents`.
  - `info` on an installed plugin reads the record too, not the plugin's files (`composeRecordComponents`, `info.ts:2153`). So `plugin requires` would be absent.
  - With the new rule, the count is 0 + 1 (the forking command `audit`). Both outputs show the marker.
- **The precondition.** `the user has run "...", which failed` requires every result to be an error (`command.steps.ts:110-115`). So if the block stopped blocking, the update would succeed and the scenario would fail there. The prompts row `demo:audit.md` shows that the commands commit put the forking command in place.
- **Cucumber rules.** Each scenario proves one behavior and has one `When`. Every `Given` comes before the `When`. The steps are lower case and use existing steps. The scenarios mention no MCP, so they carry no tag and run under the adapter profile only, which is right. The only stand-in is the local dir marketplace, as in the rest of the file. See IN-09 for one table row.
- **The step that sets the catalog back to 1.0.0.** It is honest. It states a visible precondition as a fact, and the comment explains it.
  - The comment is correct. The `upgradable` branch of `composeRecordRow` (`list-installed-row.ts:307-316`) returns no `dependencies`, so an upgradable row shows no companion marker. With the catalog at 1.0.0, `isSameVersion` makes the candidate not upgradable (`:157-159`), and the row reads `installed`, with `dependenciesFromRecord`.
  - So right after the failed update, while the catalog still offers 1.1.0, a user sees `upgradable` in `list` and no marker. That was already true before 7ec262cf. It is how every upgradable row works, not a defect of this change. The title of the list scenario does not mention this condition. The comment covers it.

### IN-05 (`test/orchestrators/plugin/update-swap.test.ts:786-963`)

Closed. `swapForkUpdate` now returns `failedPhases` from the outcome's `phaseFailures` and `live`, which checks whether the new skill file and the new command file are regular files.

- The "skills commit fails" case asserts `failedPhases: ["skills"]` and `live: { skill: false, command: true }`. The "commands commit fails" case asserts the mirror.
- `live.skill` is false through `ENOTDIR`, because the block is a file at `hello-tool`. `live.command` is false because the block is a directory at `hello:scan.md`. So if a later change made a commit replace a taken target, these cases would fail on both fields.
- The two cases that compare the whole value now also state `failedPhases: []` and both files live.
- This proves the precondition. It does not make the cases tell the right rule from a one-sided one. That is WR-05.

### The changed sentences of the guide

Checked against the code, for each lane:

- **A waiting fork** (`:265`). A fork with limits has `check: "required"` (`run-fork.ts:619`). At the first update that shows work, `markWatch` finds no mark and cancels the child (`:293-301`). Then `waited` returns `CHILD_NOT_LOADED` as a failed result (`:462-465`). So "stops the child ... and fails" is true for a fork with limits. See IN-06 for a fork without limits.
- **A background child with the whole extension** (`:265`). True. `index.ts:145-150` reads the fork's binding and adds its rules to the inherited limits, whether or not `fork-child.ts` loaded.
- **A background child with neither file** (`:265`). True. Nothing judges there. A background launch with limits names the entry only through `childDefinition(..., rules.length > 0)` (`run-fork.ts:606`), and the main session has no mark check on that lane.
- **What code in Pi's process can reach** (`:268`). The launch registry and the load marks are `Symbol.for` keys on `globalThis` (`fork-launch.ts:42-44`). The delegation and the spawn go on `pi.events`. Both are right. See IN-07 for the `fork-binding-judged` mark.
- **A fork starts no fork** (`:276`). True. `run` returns the in-session result only under `isSubagentChild(env)` (`run-fork.ts:577-579`), which pi-subagents sets in a background child. A waiting fork's child does not load the whole extension (FGCHILDHOOK-01, `:275`), and every fork start is registered by `index.ts`. See IN-08 for the Status row.

### The `disallowed-tools` Status row (`docs/skills-commands-compatibility.md:332`)

I checked all 29 citations at HEAD, not only eight.

- Each of the 26 citations of `features/skill/run-tool-limits.feature` is a `Scenario:` line. Each title is the same as the title at the old citation in 4b084dec. The first five (`:8`, `:39`, `:71`, `:105`, `:148`) did not move. The other 21 moved by 72 lines.
- `:265` is "A PreToolUse hook that allows a limited command does not pass the limit", which was the old `:193`. The new `:193` is the heredoc scenario, which the row does not cite.
- `features/skill/run-effort.feature:425`, `features/slash-command/run-tool-limits.feature:8`, and `features/plugin/subagent-child.feature:838` are each the scenario they named in 4b084dec.
- `git diff -w` shows that only 5 lines of the guide changed in this range. The other changed table lines differ only in spaces, from mdformat's realignment.

## Warnings

### WR-05: No unit test fails if the fork count rule ignores the failure of one of its two commits

**File:** `test/orchestrators/plugin/update-swap.test.ts:913-1001` (rule at `extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts:908-909`)
**Issue:** The rule adds the record's old count when the skills commit *or* the commands commit failed. No case tells either half of that `||` from the whole.

- Both single-failure cases start from a record with no count (`previous` is `{}`, and `seedPathMarketplace` writes no `forkCount`). So the expected count, 1, is also what the success path gives: 0 + the new staging's 1.
- Both "both fail" cases fail both commits. So the skills failure alone, or the commands failure alone, sends them down the old-count path.

So `failedPhases.has("skills")` alone passes all four failure cases:

| Case                   | Right rule | Skills-only rule |
| ---------------------- | ---------- | ---------------- |
| skills fails, old none | 0 + 1 = 1  | 0 + 1 = 1        |
| commands fails, old none | 0 + 1 = 1 | not failed: 1   |
| both fail, old 2, new 0 | 2 + 0 = 2 | 2 + 0 = 2        |
| both fail, old 1, new 2 | 1 + 2 = 3 | 1 + 2 = 3        |

`failedPhases.has("commands")` alone passes them all in the same way. The two scenarios of WR-04 block only skills, and their old count is 0, so they do not catch it either.

That wrong rule is the WR-01 bug again. For example: the old version has a forking command, so the record's count is 1. The update's commands commit fails, so the old command file stays live. The new staging forks nothing. A skills-only rule then deletes the count, and `list` and `info` lose the `{requires pi-subagents}` marker of a live forking command. The typescript-unit-tests review rules list "a case a wrong implementation would pass" first.

**Fix:** Add two single-failure cases whose old count is above zero and whose new staging forks nothing. Then the success path gives no count, and the right rule keeps the old one:

```ts
test("D-RG6-07: a swap whose commands commit alone fails keeps the old count when the new staging forks nothing", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "update-swap-fork-commands-failed-old-");

  // act
  const swapped = await swapForkUpdate(
    cwd,
    { forkCount: 1 },
    { skill: INLINE_SKILL, command: INLINE_COMMAND },
    ["commands"],
  );

  // assert
  assert.deepStrictEqual(
    {
      hasForkCount: swapped.hasForkCount,
      forkCount: swapped.forkCount,
      failedPhases: swapped.failedPhases,
      live: swapped.live,
    },
    {
      hasForkCount: true,
      forkCount: 1,
      failedPhases: ["commands"],
      live: { skill: true, command: false },
    },
  );
});
```

Add the mirror with `["skills"]`. Check that the first case fails when line 908 reads only `failedPhases.has("skills")`, and that the mirror fails when it reads only `failedPhases.has("commands")`.

## Info

### IN-06: The waiting-lane sentence holds only for a fork with limits

**File:** `docs/skills-commands-compatibility.md:265`
**Issue:** "A waiting fork whose child does not load `fork-child.ts` finds no load mark, so it stops the child at the first update of its work and fails." The word "fails" is new in this round. For a waiting fork with no rule, the check is `"noted"` (`run-fork.ts:619`). `markWatch` then never cancels the child (`:293`). At the end, `loaded()` writes one debug line and returns true (`:308-312`). So that fork runs on, as the module header says (`:47-48`). The bullet sits under "In some cases a fork's limits do not hold", so most readers will assume a fork with limits. But the sentence itself says this of any waiting fork.
**Fix:** "A waiting fork with limits whose child does not load `fork-child.ts` finds no load mark, ..."

### IN-07: The guide says that code in the main process can reach a mark in another process

**File:** `docs/skills-commands-compatibility.md:268`
**Issue:** The paragraph begins "Code that runs in Pi's own process can read and change what the main session leaves for a waiting child". The new sentence says "Such code can reach ... and the `fork-binding-judged` mark in a background child's process." That mark is a `Symbol.for` key on the `globalThis` of the child's process (`fork-launch.ts:112-126`, set at `index.ts:502-504`). A background child is a separate Pi process (`run-fork.ts:25-27`). Code in the main session's process cannot reach it. Code that runs in the child's own process can, for example another extension loaded there, and then `fork-child.ts` stops refusing. The risk is real, but the sentence gives it to the wrong code.
**Fix:** Split the sentence: "... the delegation and spawn requests on the event bus that Pi's extensions share. In a background child, code that runs in the child's own process can set the `fork-binding-judged` mark, and then `fork-child.ts` refuses no call."

### IN-08: The "A fork inside a fork" Status row now contradicts the prose

**File:** `docs/skills-commands-compatibility.md:329`
**Issue:** The row says "a child session runs the skill in place with a notice". This round's prose (`:276`) says that only a pi-subagents background child does that, and that a waiting fork's child starts no fork and shows no notice. The code agrees with the prose (`run-fork.ts:577-579` under `isSubagentChild`). The row now says more than the code does.
**Fix:** "`⚠` a background child runs the skill in place with a notice; a waiting fork's child starts no fork; the same skill inside its background child gets Claude Code's refusal".

### IN-09: The staged table of the new scenarios names the user's blocking file as a staged skill

**File:** `features/plugin/update.feature:851-855`, `:890-894`
**Issue:** The row `| skill | demo-extra |` is the user's file `User-owned skill notes.`, which the step `adds the skill "extra" over a file` wrote (`update.steps.ts:38-42`). It is not a staged skill. The step lists only directory entry names (`installation.steps.ts:245-246`, `:503-513`). So a reader can take the row to mean that the new skill `extra` was staged, which is the opposite of what happened. The row also cannot show that the block held, because a staged skill directory would have the same name. The fix report says the table makes "a block that stops blocking" fail the scenario. In fact, `which failed` does that. The scenarios are not weaker for this, so this is a readability item only.
**Fix:** Keep the row, because the table must list every entry. Add a `Then` that states the user's file still holds its text, if a step for it exists or is cheap to add. Otherwise add a one-line comment above the table: `# demo-extra is the user's file, which the update left in place.`

---

_Reviewed: 2026-12-18T19:59:22Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
