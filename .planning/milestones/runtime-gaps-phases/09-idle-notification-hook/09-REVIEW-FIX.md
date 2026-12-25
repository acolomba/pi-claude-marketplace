---
phase: 09-idle-notification-hook
fixed_at: 2026-12-20T00:42:25Z
review_path: .planning/phases/09-idle-notification-hook/09-REVIEW.md
iteration: 1
findings_in_scope: 7
fixed: 7
skipped: 0
status: all_fixed
---

# Phase 09: Code Review Fix Report

**Fixed at:** 2026-12-20T00:42:25Z
**Source review:** .planning/phases/09-idle-notification-hook/09-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 7 (WR-01, WR-02, IN-01 to IN-05)
- Fixed: 7
- Skipped: 0

**Where verification ran:** every check ran in the main checkout of the `features/runtime-gaps` worktree. No agent worktree was used. Each commit's hook ran `npm run check:commit`. The full `npm run check` did not run (out of scope for this fixer).

Commits, in order, from base 56271a6c:

| Commit | Finding | Title |
| --- | --- | --- |
| 67e518c7 | WR-01 code | fix(hooks): hold the idle notice while a workflow's child runs |
| 35a74bc8 | WR-01 docs | docs(hooks): say that a workflow's child holds the idle notice |
| ae91b798 | WR-02 | refactor(hooks): drop the idle fire's empty-bucket return |
| 7050ef6c | IN-01 | fix(hooks): hold the idle clock when the background runs cannot be read |
| 731238cf | IN-02 | test(hooks): make the idle scenarios' no-run proofs strict |
| 21203454 | IN-03, IN-04 | test(hooks): retitle the idle print scenario and fix the delay text |
| a4bb2206 | IN-05 | fix(hooks): give a pi-subagents child no idle clock |

## Fixed Issues

### WR-01: A workflow child that its workflow does not wait for never holds the idle clock

**Disposition:** fixed: requires human verification (a logic change to which runs hold the clock)
**Commits:** 67e518c7 (code, tests, scenario), 35a74bc8 (docs)
**Files modified:** `extensions/pi-claude-marketplace/platform/subagent-bus.ts`, `test/platform/subagent-bus.test.ts`, `features/lib/subagent-background-run-stand-in.ts`, `features/hook/idle-notification.feature`, `docs/hooks-compatibility.md`, `docs/research/claude-idle-notification.md`
**Applied fix:** `heldRunIdOf` is gone. The start listener keeps every announced run, a workflow's child too, in the running list. `isBackgroundRun` and `runIds` are unchanged. The header comment and the interface comment now say that a workflow's child is kept, and that a child whose end never arrives holds the list for the rest of the load. No timeout was added.

**Peer evidence (pi-subagents 0.89.2, `src/` of the installed optional peer):**
- Start: `runs/background/async-execution.js:1546-1569` (chain and parallel) and `:2157-2179` (single) emit `subagent:async-started` with `id` after every successful spawn. They add `parentWorkflowRunId` at `:1567` and `:2173`.
- Await rule: `runs/foreground/subagent-executor.js:4650-4657`. A child whose script leaves `async` out gets `workflowAwaitAsync: true`. A child with `async: true` gets no wait. `waitForWorkflowAsyncSingleResult` (`:3129-3131`) returns at once without that flag.
- End of an awaited child: `emitWorkflowAwaitedChildComplete` (`subagent-executor.js:3037-3059`) emits `{id: runId, runId, ..., awaitedByWorkflow: true, parentWorkflowRunId}`. It is called from `importWorkflowAwaitedChildResult` (`:3061-3065`), which `waitForWorkflowAsyncSingleResult` (`:3129-3141`) reaches. The call at `:3291` passes `runId: id`, the id of the start.
- End of a child that its workflow does not await: its result path is `resultFilePath(DIRS.results, id)` (`async-execution.js:2031-2033`, `result-files.js:38`), or the nested path under an inherited nested route. The runner writes `id` (`subagent-runner.js:4740-4742`), `parentWorkflowRunId` (`:4812`), and `completionOwnerId` (`:4827-4828`). The result watcher sets `runId = data.runId || data.id || filename` (`result-watcher.js:327-329`) and emits `subagent:async-complete` with `{...data, runId, ...}` (`:555-573`). Ownership: `deliveryOwnerId` (`result-delivery-ownership.js:18-30`) returns the child's `completionOwnerId`, and `ownsCompletion` is at `result-watcher.js:136-142`.
- No end on the bus: an abort of an awaited child emits its end while `stopAwaitedAsyncChildOnAbort` (`subagent-executor.js:3110-3118`) stops it, except when `workflowStopCause` (`workflows/workflow-reuse.js:18-22`) reports a replaced runtime. An import that throws emits no end either. A child under an inherited nested route writes its result to the nested path. Whether this load's watcher reads that path was not checked. In each of these cases the run stays in the list, and the clock holds until `/reload`. This is the accepted safe side (ruling b). The compatibility page and the evidence page name it.

**Proof:**
- Unit (`test/platform/subagent-bus.test.ts`): the case that pinned the exclusion was replaced by a two-row case, `D-RG9-01: ${label} holds the running list until its end`. One row is an awaited child, ended in the `emitWorkflowAwaitedChildComplete` shape. The other is a child that its workflow does not await, ended in the result-watcher shape. 104/104 pass. Red: with HEAD's bus source, exactly these 2 cases fail (102 pass). Bus direct coverage exits 0.
- Scenario: `features/hook/idle-notification.feature:220`, "A Notification hook for idle_prompt waits while a workflow's child outlives its workflow and runs once after the child ends". The stand-in takes an optional `parentWorkflowRunId` and puts it on the start and the end. Red on HEAD's bus code: the first `Then the hooks record no runs` failed with one `Notification idle_prompt` run, recorded before the child completed. After IN-02 the scenario ran red once more (mutation `WC`: the start listener again skips a start with `parentWorkflowRunId`). It failed at the same Then. It was green in 6 sequential runs of the whole feature (see IN-02).
- Docs (35a74bc8): `docs/hooks-compatibility.md` now states the rule from ruling f, and its limits list names the run whose end never reaches the extension. `docs/research/claude-idle-notification.md` cites the evidence above and the rule. The citation loop (over `docs/skills-commands-compatibility.md`, `docs/hooks-compatibility.md`, and `docs/research/claude-idle-notification.md`) printed no stale citation.

### WR-02: The fire's empty-bucket return repeats what `collectBucketOutcomes` already does

**Disposition:** fixed: requires human verification (a necessity finding: code removed)
**Commit:** ae91b798
**Files modified:** `extensions/pi-claude-marketplace/bridges/hooks/idle-notification.ts`
**Applied fix:** I first checked `collectBucketOutcomes` (`dispatch.ts:289-303`) on an empty bucket. `matchingHooks` gives `[]`, and `runHooks` reads `currentGeneration()` twice and awaits `Promise.all([])`. It starts, awaits, and writes nothing. So the fire now passes `deps.runtime.getRoutingBucket("Notification")` straight to `collectBucketOutcomes`. The unit case "D-RG9-01: a fire with no routed Notification hook left runs no hook" stays, and it passes (64/64). Glue direct coverage exits 0. As the review says, no test can tell the removed return apart from its absence, so this commit has no red.

### IN-01: The timer callback has no guard, so a `backgroundRunning` that throws would end Pi

**Disposition:** fixed
**Commit:** 7050ef6c
**Files modified:** `extensions/pi-claude-marketplace/bridges/hooks/idle-notification.ts`, `test/bridges/hooks/idle-notification.test.ts`
**Applied fix:** the glue passes the clock `readsBackgroundRunning(options.backgroundRuns)`. That function catches a throw, writes one debug line, `Notification: background runs not read: <message>`, through `hookDebugLog`, and returns `true`. A throw therefore reads as a running background run: the clock holds, and no hook runs. `idle-clock.ts` is unchanged and imports nothing. This is the smaller change. One wrapper covers both reads, the one at the run end and the one in the timer.
**Proof:** two new unit cases. "NFR-2: a background run read that throws at a run's end holds the clock and writes one debug line" checks that no timer starts while the read throws, and that a later wake starts one. "NFR-2: a background run read that throws at the fire runs no hook, throws nothing, and writes one debug line" checks that the callback returns, no hook runs, and a later wake re-arms. 66/66 pass. Red: with the unguarded binding put back, exactly these 2 cases fail (64 pass). Glue direct coverage exits 0.

### IN-02: The "no runs" Thens read the hook log at the witness line, and T7 does not check that the run ended before the child

**Disposition:** fixed
**Commit:** 731238cf
**Files modified:** `features/lib/idle-witness.ts`, `features/lib/subagent-background-run-stand-in.ts`, `features/step_definitions/hook/idle-notification.steps.ts`, `features/hook/idle-notification.feature`, `.agents/skills/cucumber/rules/world-and-stand-ins.md`
**Applied fix:**
- The witness now starts two timers at each chance. One delay later it writes a `due` line, the point at which the idle clock would run the hook. Four delays later it writes the `witness` line. Both lines carry `at`, the time they were written. The `due` timer has the same delay as the idle clock's timer and starts after it, so Node fires it right after the clock's timer.
- Each witness wait (the three negative Whens, the two "waits for N hook runs" Whens, and the RPC When) checks that the witness line came at least `HOOK_RUN_SHOW_MS` (2000 ms) after the last `due` line. It then reads the logs again, so the hook log is always read after the witness line. The RPC When already read its turn's logs after the witness line. It now also gets the margin check.
- The background When waits for the run's settle line. A new read must then show no background end yet. So the settle line came before the child's end. Otherwise the step fails with "the background run ... ended before the run did, so the scenario cannot prove that the idle hook waits for it". The When then waits for the end line, which now carries `at`. It reads the logs, including the hook log, and then reads them again. The second read must show exactly one `due` line before the end, at least 2000 ms before it, and no `due` line after it. With no `due` line after the end, the clock had not run again after the end when the hook log was read. So the first read holds every hook run before the end and none after it. The Then checks that list.
- Each check that the machine cannot satisfy fails with a message that names the load: "the machine was too loaded to tell whether an idle hook ran ...".
- The two background scenarios now end their run after 4000 ms, not 3000. With 3000 ms the gap from the due point to the end is about 1.8 s, below 2000 ms. With 4000 ms it measured 2967 ms.

**How many delays, and why that is enough under load:** the witness count stays at 4 delays. A hook that wrongly fires does so at the `due` point, so the nominal window for its line is 3 delays: 3000 ms at 1000 ms and 6000 ms at 2000 ms. The steps do not trust the nominal window. They measure it from the `due` and `witness` (or end) times that Pi's own event loop wrote, and require 2000 ms. A hook run needs a Node process that appends one line. That took 191 to 240 ms in 5 local samples (load average 3 to 5 on 28 cores), so 2000 ms is about 10 times the need. A loop stall longer than about 1 s inside the window fails the scenario with the load message. It does not pass it.
**Load message check:** with `HOOK_RUN_SHOW_MS` raised to 3500 for one run (then restored), T3 failed with "the idle witness wrote its line 3000 ms after a hook was due, less than the 3500 ms a hook run needs to show", and T7 failed with "it ended 2967 ms after a hook was due, less than the 3500 ms".
**Reruns (adapter profile, one cucumber command at a time):** the whole feature file ran 6 times in a row, once first and then 5 more times. Each run: 12 scenarios passed, about 1 min 39 s.
**Red runs (once each, each file restored by copy and checked with `cmp`, `git diff --quiet -- extensions` after):**

| Scenario | Mutation | Failing step |
| --- | --- | --- |
| T3 (Escape) | `idle-notification.ts`: `!event.aborted &&` to `true &&` | `Then the hooks record no runs` |
| T4 (key) | `idle-notification.ts`: `onKey();` deleted | `Then the hooks record no runs` |
| T7 (background) | `subagent-bus.ts`: `backgroundRunning: () => false,` | first `Then the hooks record no runs` |
| Workflow child | `subagent-bus.ts`: the start listener skips a start with `parentWorkflowRunId` | first `Then the hooks record no runs` |
| R1 (RPC) | `idle-notification.ts`: `ctx.mode === "tui" &&` to `true &&` | `Then the hooks record no runs` |

### IN-03: The print scenario's title names a cause it does not prove

**Disposition:** fixed
**Commit:** 21203454 (shared with IN-04)
**Files modified:** `features/hook/idle-notification.feature`, `docs/hooks-compatibility.md`
**Applied fix:** the title is now "A print run with an idle_prompt Notification hook prints its reply and exits" (`features/hook/idle-notification.feature:263`). Its Then checks exactly that. No comment in `features/` or `docs/` claimed that the scenario proves `unref`. The docs line already said "guards the exit only". The docs citation now reads "a print run prints its reply and exits". The scenario passes.

### IN-04: The feature description says the scenarios set the delay to 1000 ms

**Disposition:** fixed
**Commit:** 21203454
**Files modified:** `features/hook/idle-notification.feature`, `docs/hooks-compatibility.md`
**Applied fix:** the description now says that the key scenario sets 2000 ms, that the other terminal and RPC scenarios set 1000 ms, and that the print scenario keeps the 60-second default. It also says that the witness ends each terminal and RPC scenario. The description grew by one line, so every scenario line moved by one. The eleven citations in `docs/hooks-compatibility.md` were re-pointed: 10, 54, 73, 110, 132, 154, 174, 194, 220, 246, 263. The citation loop printed no stale citation. `check:features` passed.

### IN-05: The factory passes the idle option in a pi-subagents background child

**Disposition:** fixed
**Commit:** a4bb2206
**Files modified:** `extensions/pi-claude-marketplace/index.ts`, `test/index.test.ts`
**Applied fix:** the factory passes `...(child ? {} : { idleNotification: {...} })`, using the `child` it already reads with `isSubagentChild(process.env)`. The arm's own child guard stays. In `test/index.test.ts`, the four idle-clock expectations moved into `expectIdleClockListeners(pi)`. It states them only outside a child, so `loadExtension` stays at cyclomatic 20. The header now says that a child gets no idle clock, so in a child the background update's listeners are the SIXTH `input` and the SECOND `session_shutdown` expectation. A new two-row case, "D-RG9-01: a factory outside a pi-subagents child registers / in a pi-subagents child registers none of the idle clock's four listeners beside the bridge's own", loads the factory and verifies every registration through strong-mock. Its only check is the mock's `verify`.
**Proof:** 68/68 pass. Red against HEAD's `index.ts`: 5 child cases fail (the new case and the 4 existing child cases), with "Didn't expect extension API.on("agent_start", [Function cancelWait]) to be called". Direct coverage of `index.ts` exits 0.
**Waiting fork's child:** not affected. pi-subagents runs an in-process child with no ambient extensions (`runs/shared/child-launch.js:206` sets `ambientExtensions` only for `host === "runner"`, and `runs/shared/child-session.js:460` sets `noExtensions: !launch.ambientExtensions`). Such a child loads only `fork-child.ts`, through `subagentOnlyExtensions` (`orchestrators/fork/run-fork.ts:276`), never `index.ts`.
**Hook history:** the commit hook failed twice before a4bb2206, and both times no commit was made. First, fallow health flagged `loadExtension` (cyclomatic 21), so the child check moved into the helper. Second, ESLint flagged an unused `sonarjs/assertions-in-tests` disable directive, which I removed. The third attempt passed.

## Questionable decisions

1. WR-01: the workflow child scenario is a separate scenario, not a Scenario Outline with the background scenario. The cucumber rules keep an Outline for three or more variants of one behavior, and these are two.
2. WR-01: the stand-in models a child that its workflow does not await (the end in the result-watcher shape). The awaited child's end shape is proven only by the bus unit case. No scenario covers it.
3. WR-01: a child under an inherited nested route writes its result to a nested path. I did not check whether this load's watcher emits its end. If it does not, the child holds the clock until `/reload` (the safe side).
4. IN-01: each throw writes one debug line. A bus that keeps throwing holds the clock for the rest of the load, and writes one line at each run end and at most one more at a fire.
5. IN-02: the show time is a fixed 2000 ms, not a count of delays. It is based on 5 local samples of the recorder's start (about 200 ms), not on a CI measurement.
6. IN-02: the margin check also runs in the "runs once" waits. On a loaded machine those scenarios fail with the load message too, not only the no-run proofs.
7. IN-02: the background scenarios now run 1 s longer (4000 ms release). The `due` timer's place right after the idle clock's timer relies on Node firing equal-delay timers in creation order.
8. IN-03: I left "runs no idle hook" out of the new title, which the orchestrator's example has. The scenario reads no hook log, and with the 60-second default delay a hook could not run before the exit.
9. IN-03/IN-04: commit 21203454 also re-points the eleven citations in `docs/hooks-compatibility.md`, and its message does not say so.
10. IN-05: the test helper compares `process.env.PI_SUBAGENT_CHILD === "1"` itself and does not import `isSubagentChild`.
11. IN-05: the new index case asserts only through strong-mock's `verify` (no `assert` call). ESLint's Sonar rule did not flag it.

## Paths on which an idle hook could run when it must not

1. A background run that pi-subagents does not announce on `subagent:async-started`: a run of another extension, or a future pi-subagents release that changes the channel or the `id` field. The bus never sees it, so it does not hold the clock.
2. A background run that started before a `/reload` or a session switch. The new load's bus starts with an empty list. Unless pi-subagents announces the run again, the next run end arms the clock and the hook runs while that run still works. Not verified against pi-subagents.
3. Two background runs that share one id: the first end removes the shared entry, and the clock no longer holds for the second. pi-subagents gives each run its own id, so this needs a foreign emitter.
4. A machine so loaded that a hook process takes longer than the window: this is a test path, not a product path. The scenarios now fail with a load message there, so they no longer pass without proof.

No path remains for a workflow's child (WR-01), for a background child of pi-subagents (IN-05, plus the arm's guard), for an end that never arrives (it holds), for a failed bus read (IN-01, it holds), or for RPC, JSON, or print mode (mode check).

---

_Fixed: 2026-12-20T00:42:25Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
