---
phase: 09-idle-notification-hook
reviewed: 2026-12-20T00:53:06Z
depth: standard
iteration: 2
files_reviewed: 21
files_reviewed_list:
  - .agents/skills/cucumber/rules/world-and-stand-ins.md
  - docs/competitive-analysis/README.md
  - docs/competitive-analysis/anthara-pi-claude.md
  - docs/competitive-analysis/pi-code-areas.md
  - docs/competitive-analysis/pi-code.md
  - docs/env-vars.md
  - docs/hooks-compatibility.md
  - docs/output-catalog.md
  - docs/research/claude-hooks-vs-pi-events.md
  - docs/research/claude-idle-notification.md
  - docs/research/parity-gaps/hooks.md
  - extensions/pi-claude-marketplace/bridges/hooks/idle-notification.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/platform/subagent-bus.ts
  - features/hook/idle-notification.feature
  - features/lib/idle-witness.ts
  - features/lib/subagent-background-run-stand-in.ts
  - features/step_definitions/hook/idle-notification.steps.ts
  - test/bridges/hooks/idle-notification.test.ts
  - test/index.test.ts
  - test/platform/subagent-bus.test.ts
findings:
  critical: 0
  warning: 2
  info: 5
  total: 7
  necessity: 0
status: issues_found
---

# Phase 9: Code Review Report, second pass

**Reviewed:** 2026-12-20T00:53:06Z
**Depth:** standard
**Files Reviewed:** 21
**Status:** issues_found

## Summary

Scope A is `git diff 56271a6c..491ad33e` (the seven fix commits). Scope B is `git diff eb11483b..491ad33e -- docs README.md` (README.md did not change). No npm script, test, linter, or fallow run was made. pi-subagents 0.89.2 was read in `node_modules/.cache/optional-peers/node_modules/pi-subagents`, and Pi 1.9.1 in `node_modules/@earendil-works/pi-coding-agent/dist`.

The fixes close all seven findings of the first review and break nothing near them. Two new Warnings: a background run started before a `/reload` does not hold the clock, so the idle hook can run while it works (WR-03, the fixer's path 2); and the JSDoc of `loadExtension` in `test/index.test.ts` now documents the new helper (WR-04). The Info findings are a load margin in the two background scenarios and four doc sentences.

What was checked and holds:

- **Bus id rule (item 1).** pi-subagents 0.89.2 has three `subagent:async-started` emit sites: `async-execution.js:1546` (chain and parallel), `:2157` (single), and `subagent-executor.js:5440` (an async workflow's own run, `pid: process.pid`, no `parentWorkflowRunId`, held before the fix too). A workflow's child always ends under the id of its start. An awaited child is launched with `executeAsyncSingle(id, ...)` and waited with `{ runId: id }` (`subagent-executor.js:3221, 3291`). `emitWorkflowAwaitedChildComplete` sends `{ id: runId, runId }` (`:3045-3048`). An awaited child writes to `workflowAwaitedAsyncResultPath` (`async-execution.js:2031-2032`), so the result watcher never sends a second end for it, and a second end would be ignored anyway. A child that its workflow does not await writes `id` and no `runId` (`subagent-runner.js:4740-4742`), and the watcher sends `runId = data.runId || data.id` (`result-watcher.js:327-329`). The notifier does not filter workflow children (`notify.js:751-800`, `result-delivery-ownership.js:18-30`).
- **Awaited child ordering (item 1).** The start is sent in `finishSpawnResult`, before `executeAsyncSingle` returns. The end is sent in `importWorkflowAwaitedChildResult`, which `waitForWorkflowAsyncSingleResult` awaits before the script's call returns. So both come before the workflow's tool call returns, and the list is empty by then. The idle listeners then run while the clock is `idle` (`agent_start` cancelled it), and `backgroundIdle` from `idle` does nothing (`idle-clock.ts:91-95`).
- **How often the hold lasts until `/reload` (item 1).** Only on failure paths: an import or wait that throws, a result that `ownsCompletion` gives to another owner, the `alreadyDelivered` path (`result-watcher.js:465-481`, which sends no end), or an abort with a replaced runtime, which is itself a reload. In ordinary use the hold releases. A child whose script leaves `async` out runs in the foreground and sends no start at all, unless `asyncByDefault` or an external or launcher agent sends it to the runner as an awaited child (`subagent-executor.js:7391-7395, 4650-4657`). The fixer's open point 3, a child under an inherited nested route, is moot in a main session. `inheritedNestedRouteOf(ctx.childRuntime)` (`async-execution.js:1275, 1704`) is set only in a child runtime, and a child now has no idle clock (IN-05).
- **`isBackgroundRun` and `runIds` (item 1).** These are unchanged: `remember(runIds, runIdOf(payload))` for every start, as before. Only the `running` list now uses `runIdOf` in place of `heldRunIdOf`. The 256 cap and `lostRunningRun` behave as before, and workflow children now count toward the cap.
- **Read wrapper (item 2).** `readsBackgroundRunning` catches the throw, writes one debug line, and returns `true`. `runEnded` then goes to `held` with no timer. `fire` then goes to `held` and calls no `onFire`. `onFire` cannot throw (`keys.stop` and the run are each in `attempt`), so the timer callback cannot reach Node.
- **Empty bucket (item 2).** `collectBucketOutcomes` (`dispatch.ts:296-307`) calls `matchingHooks`, which filters an empty array, so no `ifFires` call is made. `runHooks` reads `currentGeneration()` twice and awaits `Promise.all([])`. The fire adds no translator call, debug line, timer, or write. `IDLE_EVENT` is a constant. The arm still requires a non-empty bucket (`armsOn`, line 111).
- **Factory (item 3).** In a main session, `registerHooksBridge` gets the same `idleNotification` object as before. `event-router.ts` did not change, so the four idle sites and their place before the bridge's settle handler stay as they were. The new two-row case fails in both wrong directions. An option passed in a child makes the four `pi.on` calls without expectations, and strong-mock rejects them (the fixer saw the red). An option left out in a main session leaves four `times(1)` expectations unmet, and `verifyBoundary()` fails. A waiting fork's child loads only `fork-child.ts` (fixer, `child-launch.js:206`, `child-session.js:460`), so it is not affected.
- **Clocks (item 4).** Every `at` value that a step compares comes from `Date.now()` in Pi's process: the witness's `due` and `witness` lines, and the stand-in's `completed` line. No step compares Pi's clock with the test process's clock. The `due` timer is created after the idle clock's timer in the same tick, with the same delay. Node puts both in one timer list in creation order and fires them in that order, so `due` marks the fire point.
- **Load (item 4).** `hookShowTime` measures two callbacks of one event loop. It falls below 2000 ms only when Pi's loop stalls at the `due` point by more than 3 × delay − 2000 ms: 1 s at a delay of 1000 ms and 4 s at 2000 ms. Pi is idle at that point, so a CI runner rarely meets this. The two background scenarios have two tighter windows, about 1 s each (IN-06).
- **Wrong builds (item 4).** A wrong arm or a missing hold makes the hook run at the `due` point. The hook log is read at least 2000 ms later. A hook run takes about 200 ms to write its line, so the scenario fails. The margin does not measure the hook process's own start time. On a machine where starting a Node process takes more than 2 s, a wrong build could pass the "no runs" proofs. This is a residual risk, not a defect. The positive "once" proofs also see an early run in their final exact table, which reads the log from the typed line on.
- **Order proof of the background scenarios (item 4).** It is sound. `awaitSettle` sees the `settled` line. A later read must show no `completed` line, and the logs only grow, so the end came after the settle. The read after the end must show exactly one `due` line before the end, at least 2000 ms before it, and none after it. So the first read came before the next possible fire, at the end plus the delay. The read for the turn holds every hook run before the end and none after it.
- **Questionable decisions 1 to 11 (item 5).** None is wrong against 09-CONTEXT.md, and none lets a hook run. Decision 7 (equal-delay timers fire in creation order) holds for `setTimeout` calls made in one tick.
- **The fixer's paths (item 5).** Path 2 is WR-03. Path 1 (a run another extension starts) is outside D-RG9-01, which names pi-subagents. Path 3 needs a foreign emitter. Path 4 is a test path.
- **Docs (scope B).** These were read against the code at 491ad33e and hold: the delay and its bounds; the modes; every cancel rule; the hold and its restart; a workflow's child; the 256 limit; the async and asyncRewake drop; the matcher rule (`SAFE_MATCHER_CHARS`, `matcherFiresOnCommandName`); `{hook matcher mismatch}` at severity info; the `info` note text (`orchestrators/plugin/shared.ts:242`) and its order, PostModelSwitch first (`partition.ts:239-243`); the 600-second default (`timeout.ts:40, 89`); `if` on a tool-less event; and the upgrade sentence. All eleven `features/hook/idle-notification.feature:<line>` citations point at `Scenario` title lines (10, 54, 73, 110, 132, 154, 174, 194, 220, 246, 263), and each scenario proves its sentence. Every statement about Claude Code is tagged to the probe, the downloaded page, or the binary, and the "Not verified" lists name what was not probed. The changed lines hold no home, temp, or user path, no planning file, no phase or plan number, and no assumption or questionable-decision number. The comparison wording is neutral. The cross-mapping counts add up: 10 + 7 + 13 = 30, and the handler-type sentence gives 12 + 2 + 1 = 15. One note on `docs/hooks-compatibility.md:487`: a refused typed skill or command never reaches the idle clock's `input` handler. The typed refusal is the first `input` handler (`index.ts:209`), and Pi stops at `handled` (`runner.js:1231-1232`). But a typed line needs keys after the run ends, and the first of them cancels, so the sentence holds in effect.

## First review's findings

- **WR-01** (a workflow child that its workflow does not await never holds the clock): closed. `subagent-bus.ts:156-160` keeps every announced run. The end id rule matches pi-subagents for both kinds of child (see above). The unit case and the new scenario at `idle-notification.feature:220` fail on the old rule. Nothing near it broke.
- **WR-02** (empty-bucket return): closed. The removed return changes no observable behavior (see above).
- **IN-01** (unguarded timer callback): closed. `readsBackgroundRunning` covers both reads, and the two unit cases discriminate.
- **IN-02** ("no runs" proofs read too early; T7 ordering): closed. The hook log is read after the line that ends the window, the 2000 ms margin is checked against times from Pi's own process, and the background When proves settle before end. Residual load windows: IN-06.
- **IN-03** (print scenario title): closed. The title is now "prints its reply and exits". A related cause sentence remains in the docs (IN-09).
- **IN-04** (feature description delay): closed. Lines 5-8 match the scenarios (2000, 1000, and the default).
- **IN-05** (idle option in a child): closed. `index.ts:292-300` passes no option in a child, and `test/index.test.ts:3359-3378` fails in both directions. The JSDoc placement is WR-04.

## Warnings

### WR-03: A background run started before a `/reload` does not hold the clock, so the idle hook runs while it still works

**File:** `extensions/pi-claude-marketplace/index.ts:180`, `extensions/pi-claude-marketplace/platform/subagent-bus.ts:151-160`
**Issue:** Each load creates a new bus with an empty `running` list (`index.ts:180`, `subagent-bus.ts:152-155`). pi-subagents sends `subagent:async-started` only when it launches a run (the three emit sites above). Its new load does not announce a run of the earlier load again. The steps that fail:

1. The model starts a background agent (`subagent` with `async: true`), and the run ends. The clock holds.
2. The user runs `/reload`, as this extension asks after every install. `session_shutdown` stops the old clock, and the new load's bus is empty.
3. The user prompts again, and that run ends. `runEnded` reads `backgroundRunning() === false` and arms.
4. 60 s later the idle hook runs, while the background agent still works.

The end of the earlier run then reaches the new bus with an id it does not know, and the bus ignores it (`subagent-bus.ts:163-166`). D-RG9-01 says "While a background child runs, it waits". 09-CONTEXT.md records no exception for a reload. `docs/hooks-compatibility.md:499` and the evidence page (`claude-idle-notification.md:102, 120`) name this as a limit, but no decision stands behind it. The fixer lists it as path 2. Users of this extension run `/reload` after each plugin install, so a reload while a background agent runs is an ordinary sequence.
**Fix:** Seed the new load's list from pi-subagents' own state. At `session_start`, send the existing RPC `status` request on the bus (`subagents:rpc:v1:request`, method `status`, no target). pi-subagents answers it from `state.asyncJobs` of the current session, with `fleet` and `asyncSnapshot` (`extension/rpc.js:604-631`). Add the ids of its running runs to `running`. Until the reply arrives, or when it never arrives, read as running for the first run end, which is the safe side. Before building this, check that pi-subagents' new load rebuilds `asyncJobs` with the earlier load's runs. If it does not, or if the extra request is not wanted, record the reload case in 09-CONTEXT.md as an accepted divergence (an amendment of D-RG9-01), so that the limit in the docs has a decision behind it.

### WR-04: The JSDoc of `loadExtension` now documents `expectIdleClockListeners`

**File:** `test/index.test.ts:376-404`
**Issue:** Commit a4bb2206 inserted `expectIdleClockListeners` between the `/** ... */` block (lines 376-401: "Run the factory against a strict Pi mock ... `probes` counts ... `trustReads` counts ...") and `async function loadExtension` (line 435). TypeScript attaches a JSDoc block to the next declaration. So that block now documents the helper, which takes none of those parameters, and `loadExtension` has no documentation. The helper's own `//` comment (lines 402-404) sits between the JSDoc and the helper. The typescript-style skill classifies a misleading comment as a Warning.
**Fix:** Move the helper and its `//` comment above line 376, so that the JSDoc block sits directly above `async function loadExtension(`.

## Info

### IN-06: The two background scenarios have two windows of about 1 s that machine load can close on a correct build

**File:** `features/hook/idle-notification.feature:205-209, 231-235`; `features/step_definitions/hook/idle-notification.steps.ts:206-229, 308-333`
**Issue:** With a delay of 1000 ms and a release after 4000 ms:
- Before the end. `assertReadBeforeNextDue` needs `endAt − due ≥ 2000`. The `due` point is settle + 1000, and the end is tool start + 4000. So the gap from tool start to settle must stay under about 1000 ms. The fixer measured a gap of 2967 ms, so the slack was about 967 ms. A slow second model turn or settle under load fails the step: "it ended … ms after a hook was due".
- After the end. The second read must show no `due` line after the end, and the next one comes at end + 1000. So the test process must poll (every 50 ms), see the `completed` line, and read twice within about 950 ms. A test process stalled for about 1 s fails the step: "a hook was due again before the hook log was read".

Both failures name the load, so they fail loudly and never pass a wrong build. A loaded runner, not the usual case, would meet them. The other scenarios have at least 1 s of loop stall to spare (3 × delay − 2000).
**Fix:** In the two background scenarios, set the delay to 2000 and `releaseAfterMs` to 6000. The pre-end slack becomes about 2 s and the post-end window 2 s, at a cost of about 4 s per scenario. Alternatively, keep 1000 and raise `releaseAfterMs` to 5000, which helps only the pre-end window.

### IN-07: The variable's section says that a new value takes effect at `/reload`

**File:** `docs/env-vars.md:344`
**Issue:** "A new value takes effect at the next start or `/reload`." The factory reads `process.env` once per load (`index.ts:296`). A `/reload` runs in the same process, whose environment a user cannot change from the shell, so a value set after Pi started takes effect only at the next start. The sentence also follows one about Claude Code's key, so its subject is unclear.
**Fix:** "Pi reads the variable when the extension loads. Set it before you start Pi."

### IN-08: The evidence page states pi-subagents' await rule too narrowly

**File:** `docs/research/claude-idle-notification.md:78`
**Issue:** "A workflow waits for a child only when the child's script leaves `async` out." In 0.89.2, `workflowAwaitAsync` is set only when both the child's `async` and the workflow's default `async` are unset (`subagent-executor.js:4650-4657`). A child with `async: false` runs in the foreground, so the workflow's call returns after it anyway (`:7393`). The extension does not depend on the rule, because every announced child holds the clock, but the page is cited as the ground truth.
**Fix:** "A runner child is awaited only when neither the child's script nor the workflow's defaults set `async`. A child or a workflow default with `async: true` is not awaited, so the workflow's tool call can return while the child still runs. A child with `async: false` runs in the foreground."

### IN-09: The compatibility page still says that a print run exits because the clock never keeps Pi running

**File:** `docs/hooks-compatibility.md:501`
**Issue:** "The clock never keeps Pi running, so a print run exits after its reply." In print mode the clock never arms (`armsOn`, `ctx.mode === "tui"`), and print mode ends the session after the reply. The page itself says so at its `:263` citation: "Print mode ends the session after the reply, which stops the clock, so this scenario guards the exit only." This is the same cause that IN-03 removed from the scenario title.
**Fix:** "The clock's timer never keeps Pi running. A print run arms no clock and exits after its reply."

### IN-10: The pi-code comparison says that our clock "waits for the first key"

**File:** `docs/competitive-analysis/pi-code-areas.md:148, 157`
**Issue:** "The clock also waits for the first key, as in Claude Code" (row) and "our clock also waits for the first key" (note). The first key cancels the clock. It does not wait for it. Read literally, the sentence says that the hook runs only after a key, which is the opposite of the code (`idle-notification.ts:236`, `keys.listen(ctx, cancel)`).
**Fix:** "The first key also cancels it, as in Claude Code." Use the same wording in the note on line 157.

---

_Reviewed: 2026-12-20T00:53:06Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
