---
phase: 06-forked-skills
reviewed: 2026-12-18T19:24:36Z
re_reviewed: 2026-12-18T19:24:36Z
iteration: 2
re_review_range: df10aa73..185f3c4a
depth: standard
files_reviewed: 9
files_reviewed_list:
  - docs/skills-commands-compatibility.md
  - extensions/pi-claude-marketplace/edge/skill-read.ts
  - extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
  - extensions/pi-claude-marketplace/platform/subagent-bus.ts
  - test/edge/skill-read.test.ts
  - test/orchestrators/fork/run-fork.test.ts
  - test/orchestrators/plugin/update-swap.test.ts
  - test/platform/subagent-bus.test.ts
findings:
  critical: 0
  warning: 1
  info: 1
  total: 2
  necessity: 0
status: issues_found
---

# Phase 06: Code Review Report (round two)

**Reviewed:** 2026-12-18T19:24:36Z
**Depth:** standard
**Files Reviewed:** 9
**Status:** issues_found

## Summary

This round re-reviews the six fix commits of round one (`df10aa73..185f3c4a`). I read the full diff. I read each changed production file at HEAD, with the callers of each changed function. I also read every reader of `forkCount`, the fake bus at `df10aa73`, and the project's unit-test review rules. I verified everything by reading. I ran no npm script, test, or linter, because a full `npm run check` was running in this tree.

All six fixes close their findings, and none of them adds a code defect. The skip of IN-04 is correct.

Two items are open. Neither is a code bug:

- **WR-04.** The WR-01 fix changes what `/claude:plugin list` and `info` show after an update that partly failed. It ships with no cucumber scenario. AGENTS.md requires one for each change to `/claude:plugin` output that a user can see.
- **IN-05.** Two of the new WR-01 unit tests do not check that the commit they name really failed. If the blocking file stopped blocking, those two tests would still pass.

I read the necessity rubric. None of the changed lines guards against a state that cannot occur.

## Round one findings

| ID    | Verdict | Fix commit | Evidence |
| ----- | ------- | ---------- | -------- |
| WR-01 | closed  | 7ec262cf   | See "WR-01" below. The count can no longer read as "no fork" while a live file forks, and the only side effect of the higher count is one marker too many. |
| WR-02 | closed  | 65ceaacd   | See "WR-02" below. Every path removes the reply listener. A reply after `close` cannot reach `running` or the watch. The behavior of `delegate` did not change. |
| WR-03 | closed  | 185f3c4a   | `docs/skills-commands-compatibility.md:217` and the `context: fork` row at `:323` now limit `run_plugin_command` to commands. The other mentions of the tool in the file (`:80`, `:98`, `:133`, `:179`, `:284`, `:334`, `:366`, `:398`) are correct. |
| IN-01 | closed  | c6833972   | `registrationOf` (`platform/subagent-bus.ts:135-156`) now wraps its whole body, including `isRecord`, in a try. `Array.isArray` throws on a revoked proxy, so this matters. The catch arm of `registerRuntimeAgent` (`:175`) no longer throws either. A throw reads as `no-owner`, as an emit that throws already did (`:181`). |
| IN-02 | closed  | 592a21e7   | See "IN-02" below. The new order changes a result only when a shutdown actually happened. |
| IN-03 | closed  | c9eb3f9c   | See "IN-03" below. The fallback changes only the name that is shown. The fork still runs the skill named by `read.name`. |
| IN-04 | skipped, correctly | none | At `df10aa73`, `test/platform/subagent-bus-fake.ts:41` already had `spawn?: "launched" \| "refused" \| "later" \| "never"`, and `replySpawn` at `:189`. The T-06-21 stop test (`run-fork.test.ts:510` at that commit) used `spawn: "never"`. So round one's main claim was wrong. The real gap was the missing reply-listener assertion, and 65ceaacd adds it. I withdraw the side point about `throwOn` too: other tests need it, and it hides no defect. |

### WR-01 (`update-swap.ts:899-914`)

- **Can the count read as "no fork" while a live file forks?** No, on every path that saves the record.
  - **Both commits succeed.** The count is the new staging's count, as before.
  - **One or both commits fail.** The count is the record's old count plus the new staging's count. A live forking file is either an old file or a new file. The old count covers the old files. The new count covers the new files, whether a commit moved them fully or partly. This includes a cleanup leak, which records a failure after every file moved (`:1318-1331`, `:1337-1350`). The old count was itself never too low, because every earlier update used the same rule.
- **What does not reach this code.**
  - An intent-mark or target-refusal failure (`:1598-1608`) throws before any commit, so the old count stays right.
  - A throw inside finalize (`:1639-1654`) saves nothing. Then every field of the record is stale, and the intent mark already shows `installable: false` with the reinstall hint. That is the general contract of the intent mark, not part of this fix.
  - After phase 3a, the update has no rollback of the whole update that puts the old files back. So no restore path needs the old count.
- **Unbounded growth.** Repeated failed updates add the new count each time. No reader cares:
  - Every reader only tests for a count above zero: `list-installed-row.ts:67`, `info.ts:2153`, which feeds `needsPiSubagents` through `:3719`, and `install-flow-results.ts:389` and `:1092`.
  - No notification or JSON wire module names `forkCount`.
  - The schema has no maximum (`state-io.ts:115`).
  - The next update in which both commits succeed sets the exact count again.

### WR-02 (`subagent-bus.ts:482-534`, `run-fork.ts:552-565`)

- **Listener paths.**
  - The executor of the `new Promise` runs synchronously. So the listener is in `unsubscribes` before `spawnBackground` returns, and before any reply during the emit.
  - A valid reply closes the channel itself (`:509`). So does an emit that throws (`:529`).
  - A stop closes it through `stopped` → `cancel` (`run-fork.ts:345`).
  - A shutdown closes it through `endAll` → `entry.cancel()` (`:640`).
  - Nothing awaits between `spawnBackground` (`:555`) and the synchronous `open.add(entry)` inside `race`. Nothing awaits between the stop check (`:593`) and the stop listener. So no shutdown or stop can fall into a gap.
- **When `close` runs.** `closerOf` empties the list with `splice(0)`, so it is safe before a reply, during one (a stop after the reply's own close finds the list empty), and after one.
- **A reply after `close`.** It finds no listener, so `reply` never settles. `race` has already returned STOPPED or SHUTDOWN, and `launched` returns before `running.add` and `watch.follow` (`:560-565`). So no `running` entry and no watch can come from that reply.
- **`delegate`.** The shared helper does the same thing as the old local `close`. `close` is a `const`, but it is used only inside listener callbacks and after line 362, so it is never read before it is set.

### IN-02 (`run-fork.ts:409`)

The order of the promises matters only for promises that had already settled when `Promise.race` was called, so it matters only for what settles while `opened()` runs. `shutdown` settles only in `endAll`, and `stopEnd.ended` only when the stop signal aborts. So a real answer is now dropped only when a shutdown or a stop came in that window.

- **Stop and answer.** The stop already won before this change, so nothing changed here.
- **Shutdown and answer.** The shutdown now wins. That is the fix: nothing is posted after `session_shutdown`.
- **Shutdown and stop.** The result is now SHUTDOWN, not STOPPED. Both callers handle SHUTDOWN, and after a shutdown it is the right result.
- **Background lane.** `opened` is `noHooks`, so the window is only microtasks. A shutdown in it now returns SHUTDOWN instead of adding a stale `running` entry after `endAll` cleared the set. That is an improvement.

### IN-03 (`skill-read.ts:118-135`)

- **No wrong skill.** `claudeName` is used only for display: the inline notice at `:155` and the tool text from `forkToolText` at `:165`. `forks.run` gets `name: read.name` (`:138`), and `run-fork.ts` resolves its own agent name from that. So the fallback cannot start a fork of another skill.
- **The fallback name.** It is the generated Pi name, the same one the name table gives for a skill it lacks. An earlier test, "a fork whose skill the name table lacks is named by its generated name", already accepts that name. No decision depends on the shown name.
- **Matches the other readers.** The fallback matches the other readers of the name table, which also degrade when the table cannot be read: `skill-aliases.ts:105-111`, `:283-286`, and `typed-expansion.ts:101-110`.

### The new and changed tests

Each new assertion fails on the old code:

- **update-swap.** The "skills commit fails" and "commands commit fails" cases got `undefined` from the old code, because neither bridge wrote a count. The "both fail adds" case got `1` instead of `3`. The "both fail keeps the old count" case is a guard that passes on both the old and the new code. It still fails on an implementation that ignores the failures, because it would delete the count.
- **run-fork.**
  - The T-06-21 stop case and the new endAll case with `spawn: "never"` assert `listenerCount(SPAWN_REPLY) === 0`. The old code left 1.
  - The new IN-02 case (endAll, then a `failed` response, inside SubagentStart) got the `failed` result and a StopFailure call from the old code. The fake does not answer a cancel by itself, so the response really is the later `failed` one.
- **subagent-bus.**
  - The three new rows of the "reads as no owner" table threw on the old code.
  - The "closed before its reply" case uses `spawn.close`, which did not exist before. Its `settled(...) === false` check fails if `close` leaves the listener.
- **skill-read.** The NFR-2 case got `isError: true` from the old code, and it checks the exact debug line.

No assertion is unable to fail. IN-05 is about the precondition of two update-swap cases.

## Warnings

### WR-04: The WR-01 fix changes the `list` and `info` output after a partly failed update, with no cucumber scenario

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts:899-914` (commit 7ec262cf)
**Issue:** After an update in which the skills or commands commit fails, `/claude:plugin list` now shows `{requires pi-subagents}` for a plugin whose new version adds a forking skill or command. `/claude:plugin info` changes in the same way. Before the fix, both showed no marker (`list-installed-row.ts:67`, `info.ts:2153`). That is a change to `/claude:plugin` output that a user can see. AGENTS.md ("Behavioral tests") says such a change "ships with a cucumber scenario under `features/` that fails without the change. Unit tests and direct coverage do not replace it." Commit 7ec262cf adds only unit tests, and no file under `features/` changed in the range.
**Fix:** Add a scenario next to `features/plugin/update-rollback.feature`, which already sets up a failed update by blocking a target ("a directory blocks the mcp-adapter.json file of the project scope"). For example:

```gherkin
Scenario: The plugin list keeps the pi-subagents marker after an update whose skills commit failed
  Given the marketplace "fixtures" offers version 1.1.0 of demo with a command that forks
  Given a file blocks the skill target of demo in the project scope
  Given the user has run "/claude:plugin update demo@fixtures --scope project", which failed
  When the user runs "/claude:plugin list --scope project"
  Then the result lists these plugins:
    | ... | requires pi-subagents | ... |
```

Check that the scenario fails on `df10aa73`. If a step to block the skill target does not exist, add it in the steps file that holds the `mcp-adapter.json` blocker.

## Info

### IN-05: Two new WR-01 tests do not check that the commit they name failed

**File:** `test/orchestrators/plugin/update-swap.test.ts:880-910`, helper at `:792-833`
**Issue:** The cases "a swap whose skills commit fails counts the new forking command" and "... commands commit fails counts the new forking skill" expect `forkCount: 1`. If both commits succeed, the expected count is also 1: `stagedForkCount` is 1 and the old count is 0. So these two cases depend on the blocking file to send the code down the path they name, but they never check that the block worked. Today the block works, as the fixer's red-first run shows (the old code gave `undefined`). But suppose a later change to the skills or commands commit replaces a taken target instead of failing. Then these two cases would quietly test the path where both commits succeed and still pass. The two "both fail" cases do not have this gap, because their expected values (2 with no new forks, 3 with old plus new) differ from what success would give.
**Fix:** Make `swapForkUpdate` also return the outcome's failed phases (or its outcome kind), and assert in each blocked case that the named bridge failed and the other one committed. Then the test proves the precondition it names.

---

_Reviewed: 2026-12-18T19:24:36Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
