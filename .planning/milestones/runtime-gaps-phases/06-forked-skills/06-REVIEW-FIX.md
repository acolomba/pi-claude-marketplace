---
phase: 06-forked-skills
fixed_at: 2026-12-18T20:21:59Z
review_path: .planning/phases/06-forked-skills/06-REVIEW.md
iteration: 3
findings_in_scope: 14
fixed: 13
skipped: 1
status: all_fixed
---

# Phase 06: Code Review Fix Report

**Fixed at:** 2026-12-18T19:18:54Z
**Source review:** .planning/phases/06-forked-skills/06-REVIEW.md
**Iteration:** 1

**Summary:**

- Findings in scope: 7 (fix scope `all`)
- Fixed: 6
- Skipped: 1 (IN-04: its claim about the fake is wrong; its intent is covered by the WR-02 tests)

All edits and commits ran in the main checkout on `features/runtime-gaps` (no agent worktree). Each commit passed the commit hook (`npm run check:commit`: static checks, fallow, and 100% direct coverage of the staged pairs). Focused tests and per-pair direct coverage ran in the same checkout. `npm run check` was not run; the orchestrator runs it.

## Fixed Issues

### WR-01: A partial skills/commands commit keeps a stale fork count

**Files modified:** `extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts`, `test/orchestrators/plugin/update-swap.test.ts`
**Commit:** 7ec262cf
**Status:** fixed: requires human verification (logic change)
**Applied fix:** `applyPerBridgeResources` now always writes the count. When both commits succeed it is the new staging's count, as before. When either commit failed it is the record's previous count plus the new staging's count of both bridges. No new field, no schema change. The comment says why the count may be too high: a commit that threw can leave part of its new staging live, and a cleanup leak fails a commit after every file moved, so the failed bridge's live files can be old, new, or a mix. Only `forkCount > 0` is read (`needsPiSubagents`), so a high count shows at most one marker too many, and the next update whose two commits succeed makes it exact.
**Choice to review:** the fix notes asked for "both failed: the old count stays". I kept that for a new staging that forks nothing (old count 2 stays 2), but when both fail and the new staging forks, the count is old plus new (1 + 2 = 3). Keeping only the old count there breaks the rule "never reads as no fork while a live file forks": with an old count of 0 and a cleanup leak on both bridges, all new forking files are live.
**Red-first evidence:** the new cases "skills commit fails ... new forking command on a record with no count", the mirror for commands, and "both fail adds the new forks to the old count" failed before the change (`forkCount: undefined` vs `1`; `1` vs `3`). The case "both fail keeps the old count when the new staging forks nothing" passed before and after (guard). The blocks are a file at the skill target dir and a non-empty directory at the command target file, so the red results also prove that each commit really failed. All 384 cases of the file pass.

### WR-02: A background spawn ended by a stop or a shutdown leaves its reply listener

**Files modified:** `extensions/pi-claude-marketplace/platform/subagent-bus.ts`, `extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts`, `test/platform/subagent-bus.test.ts`, `test/orchestrators/fork/run-fork.test.ts`
**Commit:** 65ceaacd
**Applied fix:** `spawnBackground` returns `Spawn { reply, close }` instead of a bare promise. `close` removes the reply listener. A valid reply and an emit that throws still close it themselves. `launched` passes `spawn.close` as the race's cancel, so a stop (through `stopped`) and a shutdown (through `endAll`) close the channel at once. The unused `noCancel` is gone. To satisfy `sonarjs/no-identical-functions`, the listener closer of `delegate` and `spawnBackground` is one module-local helper, `closerOf`. I checked pi-subagents 0.89.2 `src/extension/rpc.js`: a spawn runs under its own `AbortController` that nothing aborts, and no RPC method cancels a pending request, so I sent no cancel. The `Spawn.close` doc and the comment in `launched` say that a run launched after the close still runs. The limit in `docs/skills-commands-compatibility.md` stays true and unchanged.
**Red-first evidence:** the stop case (`spawn: "never"`) and a new shutdown case with a reply that never comes both failed on `listenerCount(reply channel)` (`1` vs `0`) before the change. A new bus case "a spawn closed before its reply removes its reply listener and settles on no later reply" covers `close` directly. Direct coverage of `subagent-bus.ts` and `run-fork.ts` is 100%.

### IN-01: `registrationOf` reads the answer with no guard against a throwing getter

**Files modified:** `extensions/pi-claude-marketplace/platform/subagent-bus.ts`, `test/platform/subagent-bus.test.ts`
**Commit:** c6833972
**Applied fix:** the body of `registrationOf` is in a try/catch that reads a throw as `no-owner`, as the other payload readers do, and as an emit that throws already does.
**Red-first evidence:** three new rows of the "reads as no owner" table (a registration getter that throws, a refusal whose `error` getter throws, a revoked proxy) failed before the change with `Error: hostile result` and `TypeError ... proxy that has been revoked`.

### IN-02: A shutdown during the start hooks can lose to an answer that settled meanwhile

**Files modified:** `extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts`, `test/orchestrators/fork/run-fork.test.ts`
**Commit:** 592a21e7
**Status:** fixed: requires human verification (ordering logic)
**Applied fix:** `race` now runs `Promise.race([shutdown, stopEnd.ended, answer])`, and its comment says that a shutdown or a stop wins over an answer that settled in the same window, because `Promise.race` takes the first settled promise in array order.
**Red-first evidence:** the new case "endAll while the start hooks run wins over a response that comes before the hooks end" (endAll, then a `failed` response, both inside SubagentStart) returned `{ kind: "result", status: "failed", text: "boom" }` before the change. It now returns `{ kind: "shutdown" }` and runs no stop hooks.

### IN-03: A failed name table read fails a skill read that could still fork

**Files modified:** `extensions/pi-claude-marketplace/edge/skill-read.ts`, `test/edge/skill-read.test.ts`
**Commit:** c9eb3f9c
**Applied fix:** a new local `claudeNameOf` reads the name table in a try/catch. When the read fails, it returns the generated name and writes one debug line (`[fork] a skill read name lookup failed: ...`). The fork runs.
**Red-first evidence:** the new case "a fork whose name table read fails still runs, named by its generated name, with one debug line" returned `isError: true` before the change. Direct coverage of `skill-read.ts` is 100%.

### WR-03: The skills doc says the model can fork a skill with `run_plugin_command`

**Files modified:** `docs/skills-commands-compatibility.md`
**Commit:** 185f3c4a
**Applied fix:** the bullet now reads "The model runs the command with `run_plugin_command`. The tool runs no skill, so the model forks a skill only through a whole read of its staged `SKILL.md`." I checked the nearby sentences and every other mention of `run_plugin_command` in the file. One more had the same mistake: the `context: fork` table row now says "or, for a command, through `run_plugin_command`". The others (the `Skill` limit row, the effort row, the attachment lines) name the tool for commands and the read for skills, and are correct.
**Red-first evidence:** none needed; this is a docs fix.

## Skipped Issues

### IN-04: The spawn fake answers during the emit, so no unit test covers a reply that never comes

**File:** `test/platform/subagent-bus-fake.ts`
**Reason:** the finding's main claim is wrong. At the reviewed commit df10aa73, the fake already had `spawn: "later"` (holds the reply until `replySpawn`) and `spawn: "never"` (sends no reply) (`subagent-bus-fake.ts:41`). Existing tests used both (the stop-during-spawn test at `run-fork.test.ts:510` used `never`). So the fake needed no change. The real gap was the missing reply-listener assertion. The WR-02 commit (65ceaacd) fills it: the stop case and a new shutdown case use `never` and assert that the reply channel has no listener. The point about `throwOn` (Pi's real bus never throws from `emit`) stays as it is, because other tests use it.
**Original issue:** the fake answers a spawn inside the emit and has no default way to hold a spawn open with no reply, so the WR-02 leak was not caught.

## Round two

**Fixed at:** 2026-12-18T19:53:23Z
**Source review:** .planning/phases/06-forked-skills/06-REVIEW.md (round two: WR-04, IN-05)

- Findings in scope: 2. Fixed: 2. Skipped: 0.
- The counts in the frontmatter cover both rounds: 9 in scope, 8 fixed, 1 skipped (IN-04 of round one).
- `status: all_fixed` follows the dispatch rule for this round (WR-04 and IN-05 both fixed). IN-04 stays skipped as round one records.

All edits and commits ran in the main checkout on `features/runtime-gaps` (no agent worktree). Each commit passed its pre-commit hooks, and the two commits with build inputs (`features/`, `test/`) passed `npm run check:commit`. The new scenarios ran under the adapter profile in the same checkout. `npm run check` was not run; the orchestrator runs it.

### WR-04: The WR-01 fix changes the `list` and `info` output after a partly failed update, with no cucumber scenario

**Files modified:** `features/plugin/update.feature`
**Commit:** 7c22637d
**Applied fix:** two scenarios at the end of `features/plugin/update.feature`, whose Background installs `demo` 1.0.0 in the project scope through the run's Pi, which has no pi-subagents. Each scenario publishes `demo` 1.1.0 with the forking slash command `audit` and blocks a new skill with a user's file, through the existing step `the published plugin "demo" of the marketplace "fixtures" adds the skill "extra" over a file in the project scope` (`features/step_definitions/plugin/update.steps.ts`). The update then fails in its skills commit while its commands commit puts `demo:audit.md` in place (`the user has run ..., which failed`). No new step was needed.

- "The plugin list names the missing pi-subagents for a forking command that an update left live when its skills failed": after the failed update, the marketplace offers 1.0.0 again, and `list` shows `demo` as `installed` with `requires pi-subagents`.
- "Info on the plugin names the missing pi-subagents for a forking command that an update left live when its skills failed": `info` shows `plugin requires` `[{"companion":"pi-subagents","missing":true}]`.
- Both scenarios also state the staged skills and prompts (`demo-extra`, the user's file; `demo-skill`; `demo:audit.md`), so a block that stops blocking, or a commands commit that stops committing, fails them.

**Choice to review:** the `list` scenario puts the marketplace back to 1.0.0 before `list`, with a comment in the feature. Right after the failed update, the record stays at 1.0.0 and the catalog offers 1.1.0, so the row is `upgradable`, and an upgradable row carries no companion marker at all (`list-installed-row.ts`, the `upgradable` branch). So the review's claim that `list` changes right after the failed update holds only once the row reads `installed`. `info` shows the marker right after the failed update, so its scenario needs no such step. The scenarios are not MCP scenarios, so they carry no implementation tag and run only under the adapter profile. The builtin profile selects neither of them (`0 scenarios`).
**Red-first evidence:** with the earlier rule put back in the working copy of `update-swap.ts` (the reverse of the `update-swap.ts` hunk of 7ec262cf), both scenarios failed. The list scenario failed at `Then the result lists these plugins:` with reasons `''` where `requires pi-subagents` was expected. The info scenario failed at `Then the result has these fields:` with no `plugin requires` row. Then `git checkout -- extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts` restored the file, `git diff --stat` showed no change to it, and both scenarios passed again.

### IN-05: Two new WR-01 tests do not check that the commit they name failed

**Files modified:** `test/orchestrators/plugin/update-swap.test.ts`
**Commit:** a5d3a80c
**Applied fix:** `swapForkUpdate` also returns `failedPhases` (the phases of the outcome's `phaseFailures`, or `[]`) and `live`, which says whether the new skill file (`hello-tool/SKILL.md`) and the new command file (`hello:scan.md`) are regular files in their targets, through a local `isRegularFile` that reads `ENOENT` and `ENOTDIR` as false. The "skills commit fails" case now asserts `failedPhases: ["skills"]` and `live: { skill: false, command: true }`. The "commands commit fails" case asserts `failedPhases: ["commands"]` and `live: { skill: true, command: false }`. The two cases that compare the whole returned value now also state `failedPhases: []` and both files live. The two "both fail" cases are unchanged. All six D-RG6-07 cases pass.

### Docs: fork limits per lane, the child notice, and code in Pi's process (security audit)

**Files modified:** `docs/skills-commands-compatibility.md`
**Commit:** 5b5de72c

- The entry about the child entry that pi-subagents skips now covers each lane: a waiting fork finds no load mark, stops the child at the first update of its work, and fails (`markWatch` in `run-fork.ts`). A background child that loads the whole extension still judges every call, because `index.ts` reads the fork's binding into its inherited limits. A background child that loads neither file runs the body with no limits (the guard of `fork-child.ts` is the only other judge there).
- The "a fork starts no fork" bullet now says that a pi-subagents background child runs a forking skill in place with the notice, and that a waiting fork's child loads only `fork-child.ts`, so nothing in it starts a fork and it shows no notice (D-RG6-06).
- The sentence about code in Pi's own process now names what it can reach: the launch registry and the load marks in `globalThis`, the delegation and spawn requests on the shared event bus, and the `fork-binding-judged` mark in a background child's process.

### Docs: the citations of the `disallowed-tools` Status row

**Files modified:** `docs/skills-commands-compatibility.md`
**Commit:** 5b5de72c
**Applied fix:** commit 4b084dec wrote the row's 26 citations of `features/skill/run-tool-limits.feature`. For each, the title at the cited line in 4b084dec was found at its current line. The first five did not move. The others moved by 72 lines, because a scenario was added at line 193 ("A command rule refuses its command after a comment line or a heredoc that holds an apostrophe"). The citation `:193` pointed at a title line but at that new scenario, not the one it meant, so it now cites `:265` ("A PreToolUse hook that allows a limited command does not pass the limit"). A script checked that every `file:line` citation of the row, the three in other files included, points at a line that starts with `Scenario:` or `Scenario Outline:`. No citation was removed. mdformat realigned the whole table around the longer row, so the diff shows about 50 changed table lines.
**Not done:** the heredoc scenario at line 193 has no citation in the row. Adding one was outside the task.

## Round three

**Fixed at:** 2026-12-18T20:21:59Z
**Source review:** .planning/phases/06-forked-skills/06-REVIEW.md (round three: WR-05, IN-06, IN-07, IN-08, IN-09)

- Findings in scope: 5. Fixed: 5. Skipped: 0.
- The counts in the frontmatter cover all three rounds: 14 in scope, 13 fixed, 1 skipped (IN-04 of round one).
- `status: all_fixed` follows the dispatch rule for this round (all five fixed). IN-04 stays skipped as round one records.

All edits and commits ran in the main checkout on `features/runtime-gaps` (no agent worktree). Each commit passed its pre-commit hooks. The two commits with build inputs (`test/`, `features/`) passed `npm run check:commit`. The two scenarios ran under the adapter profile in the same checkout, and `npm run check:features` passed. `npm run check` was not run; the orchestrator runs it.

### WR-05: No unit test fails if the fork count rule ignores the failure of one of its two commits

**Files modified:** `test/orchestrators/plugin/update-swap.test.ts`
**Commit:** 986e8ba1
**Applied fix:** two new cases, "a swap whose skills commit alone fails keeps the old count when the new staging forks nothing" and the mirror for the commands commit. Each starts from a record with `forkCount: 1`, stages an inline skill and an inline command (so the new staging forks nothing), and blocks one commit. Each asserts `forkCount: 1`, the one failed phase, and which new file is live (`{ skill: false, command: true }` for the skills case, the mirror for the commands case). No production change.
**Red-first evidence:** in the working copy of `update-swap.ts`, the rule `failedPhases.has("skills") || failedPhases.has("commands")` was changed by hand.

- Rule reads only `failedPhases.has("skills")`: only the new commands case failed (`hasForkCount: false, forkCount: undefined` where `true, 1` was expected). The other seven D-RG6-07 cases passed.
- Rule reads only `failedPhases.has("commands")`: only the new skills case failed. The other seven passed.
- Then `git checkout -- extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts` restored the file. `git diff --stat` on it showed nothing, and all eight D-RG6-07 cases passed.

### IN-06: The waiting-lane sentence holds only for a fork with limits

**Files modified:** `docs/skills-commands-compatibility.md`
**Commit:** dcab8309
**Applied fix:** the sentence now reads "A waiting fork with limits whose child does not load `fork-child.ts` finds no load mark, so it stops the child at the first update of its work and fails." A new sentence follows the one about the child's first reply: "A waiting fork with no limits runs on, because its child has no limit to judge." Checked against `run-fork.ts`: `check` is `"required"` only when `rules.length > 0`, `markWatch` cancels only under `"required"`, and `loaded()` returns true for `"noted"` after one debug line.
**Not changed:** the bullet at about line 258 ("If the child has not loaded the file at the first update of its work, or at its end, the fork fails with ...") also says this of every waiting fork. It sits under "Tool limits in a fork", so a reader takes it for a fork with limits, and the review did not name it. The maintainer may want the same two words there.

### IN-07: The guide says that code in the main process can reach a mark in another process

**Files modified:** `docs/skills-commands-compatibility.md`
**Commit:** dcab8309
**Applied fix:** the sentence now names only what code in Pi's own process can reach: the launch registry and the load marks in `globalThis`, and the delegation and spawn requests on the shared event bus. Then: "A background child is a separate Pi process. Code that runs in that process, such as another extension that loads there, can set the `fork-binding-judged` mark, and then `fork-child.ts` refuses no call." Checked against `fork-launch.ts` (`markForkBindingJudged` sets a `Symbol.for` key on `globalThis`), `index.ts` (sets it last in a child's factory), and `fork-child.ts` (its `tool_call` handler refuses nothing once `forkBindingJudged` is true).

### IN-08: The "A fork inside a fork" Status row now contradicts the prose

**Files modified:** `docs/skills-commands-compatibility.md`
**Commit:** dcab8309
**Applied fix:** the Status cell now reads "`⚠` a background child runs the skill in place with a notice; a waiting fork's child starts no fork; the same skill inside its background child gets Claude Code's refusal". It matches the prose of "Hooks and children" and `run-fork.ts` (`IN_CHILD` only under `isSubagentChild(env)`). The row's two citations, `features/skill/fork.feature:181` and `:570`, still point at `Scenario:` lines. mdformat did not realign the table, because the cell still fits its column. No scenario covers "a waiting fork's child starts no fork", so the row cites none for it.

### IN-09: The staged table of the new scenarios names the user's blocking file as a staged skill

**Files modified:** `features/plugin/update.feature`
**Commit:** c78b2564
**Applied fix:** one comment above each `Then the project scope stages these skills and prompts:` step of the two scenarios: `# demo-extra is the user's file, which the update left in place.` The row stays, because the step compares the whole set of entries (`installation.steps.ts:503-513`) and does not allow a subset. No step reads the text of the user's file, so I added none; the comment is the smaller change the review offers.
**Verification:** both scenarios passed under the adapter profile (`npm run test:cucumber:profile -- --profile adapter features/plugin/update.feature --name "names the missing pi-subagents for a forking command that an update left live"`: 2 scenarios, 30 steps passed). `npm run check:features` passed.

---

_Fixed: 2026-12-18T20:21:59Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 3_
