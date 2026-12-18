---
phase: 06-forked-skills
fixed_at: 2026-12-18T19:18:54Z
review_path: .planning/phases/06-forked-skills/06-REVIEW.md
iteration: 1
findings_in_scope: 7
fixed: 6
skipped: 1
status: partial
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

---

_Fixed: 2026-12-18T19:18:54Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
