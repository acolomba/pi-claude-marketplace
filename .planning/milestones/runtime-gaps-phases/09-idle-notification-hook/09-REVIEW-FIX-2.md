---
phase: 09-idle-notification-hook
fixed_at: 2026-12-20T01:21:51Z
review_path: .planning/phases/09-idle-notification-hook/09-REVIEW-2.md
iteration: 2
findings_in_scope: 7
fixed: 7
skipped: 0
status: all_fixed
---

# Phase 09: Code Review Fix Report, second pass

**Fixed at:** 2026-12-20T01:21:51Z
**Source review:** .planning/phases/09-idle-notification-hook/09-REVIEW-2.md
**Iteration:** 2

**Summary:**
- Findings in scope: 7 (WR-03, WR-04, IN-06 to IN-10)
- Fixed: 7 (WR-03 by outcome B: the limit is recorded, no code changed)
- Skipped: 0

**Where verification ran:** every check ran in the main checkout of the `features/runtime-gaps` worktree, sequentially. No agent worktree was used. The commit hook ran `npm run check:commit` for the two commits that stage build inputs (WR-04, IN-06). The full `npm run check` did not run (the orchestrator runs it).

Commits, in order, from base 1e1ac92d:

| Commit | Finding | Title |
| --- | --- | --- |
| 93449ddb | WR-03 docs and records | docs(hooks): record why a run from before a reload does not hold |
| 1eadd618 | WR-04 | test(index): put the factory helper's JSDoc back above it |
| 15464068 | IN-06 | test(hooks): widen the load margins of the idle background scenarios |
| d8b0dbb7 | IN-07 to IN-10 | docs(hooks): correct four idle notification sentences |

## Fixed Issues

### WR-03: A background run started before a `/reload` does not hold the clock

**Disposition:** fixed by outcome B (the limit is recorded as an amendment of D-RG9-01; no code changed)
**Commit:** 93449ddb
**Files modified:** `.planning/phases/09-idle-notification-hook/09-CONTEXT.md`, `docs/hooks-compatibility.md`, `docs/research/claude-idle-notification.md`

**Evidence (read only; pi-subagents 0.89.2 in `node_modules/.cache/optional-peers/node_modules/pi-subagents/src`, Pi 1.9.1 in `node_modules/@earendil-works/pi-coding-agent/dist`):**

- Q1, does the new load know the earlier load's running runs? Yes, for a reload and for a start that resumes the session. pi-subagents' `session_start` handler (`extension/index.js:1190-1196`) calls `resetSessionState`, which clears its list (`resetJobs`, `index.js:943`) and then calls `restoreActiveJobs` (`index.js:951`). That reads the `queued` and `running` runs of the current session id from the run folder (`runs/background/async-job-tracker.js:959-971`) and puts each one in `state.asyncJobs` under `run.id`, the run folder's name, which is the async id of the start and the end (`async-job-tracker.js:980`). It sets `statusProjectionSessionId` (`:1002`), so the RPC `status` request with no target answers from memory (`extension/rpc.js:604-621`, `canUseInMemoryStatus` at `:292-299`) with `fleet` and `asyncSnapshot`. It sends no `subagent:async-started` for a restored run: the only start emit sites stay the three that the review names. For a session switch, the run belongs to the earlier session id, so the new session's restore and its `status` answer leave it out, and its end is not delivered there (`result-watcher.js:130-134`, the owner check on the session id).
  The answer's ids are not a full list. The snapshot holds at most 20 top-level runs (`runs/shared/async-status-projection.js:9`) in at most 32 KiB (`:13`, `enforceByteLimit` at `:384-403`). A child of a running workflow is not a top-level run: it is shown as a step of the workflow, whose `id` is the step's `workflowKey` when it has one, else its run id (`stepIdentity`, `:125-129`; `projectMaterializedStep`, `:301-308`). So the child that outlives its workflow (the WR-01 case) can reach the seed under a key that its end never names.
- Q2, does a background child survive the reload, and does its end reach the new load's bus? Yes. The runner is a detached process (`runs/background/control-channel.js:4`). The completion owner id lives on `globalThis` for the whole process (`shared/completion-owner.js:9-12`), so the new load's result watcher owns the result (`result-watcher.js:130-134`). The watcher looks for the result of every run in `state.asyncJobs` (`:635`) and emits `subagent:async-complete` with `runId` (`:327-329, 555`).
- Q3, what does `status` cost without pi-subagents, and how does the existing client bound its wait? Nothing answers. Pi's bus is a plain `EventEmitter` (`core/event-bus.js`), and pi-subagents answers after its emit returns, on `subagents:rpc:v1:reply:<id>` (`rpc.js:700-716`, `await handleRequest`). The existing RPC client, `spawnBackground` (`platform/subagent-bus.ts`), has no time bound: its reply promise settles only on a reply, or never, and its caller ends the wait only on a stop or a shutdown (`orchestrators/fork/run-fork.ts:574`, `race(spawn.close, start.stop, spawn.reply, noHooks)`). The caller sends it only after `registerRuntimeAgent` proved, inside the emit, that pi-subagents is loaded (`run-fork.ts:553-558`).

**Why outcome B, in plain words:** pi-subagents does know the runs after a reload, so Q1 is yes. But outcome A cannot be built inside the rulings. Rule (b) says that the wait for the answer ends at "the client's existing bound", and the client has none. A `status` request sent at `session_start` with no pi-subagents installed would never get an answer, and the bus would read as running for the whole load. That holds the idle notice for every user without pi-subagents, which the rulings forbid. Ending the wait needs a new choice that the rulings do not give: a new timer, a new presence check, or a send at another moment. Also, the answer does not carry every running run's id (20 runs at most, a workflow's child under its step key), so a seed could miss the child of WR-01, and failing closed for those cases needs more choices. So I recorded the limit.

**What changed:** `09-CONTEXT.md` has one new amendment line under D-RG9-01. The compatibility page's limit now names a `/reload`, a session switch, and a restart of Pi, with "Reason: pi-subagents gap" and D-RG9-01. The evidence page cites Q1 and Q2 in its pi-subagents section, states the reason with D-RG9-01 in its departures list, and drops the "Not verified" item that assumed no report (the peer's source now answers it).

**Proof:** docs and records only. No scenario or unit case: the behavior did not change. The citation loop over `docs/skills-commands-compatibility.md`, `docs/hooks-compatibility.md`, and `docs/research/*.md` printed no stale citation (302 citations).

### WR-04: The JSDoc of `loadExtension` documented `expectIdleClockListeners`

**Disposition:** fixed
**Commit:** 1eadd618
**Files modified:** `test/index.test.ts`
**Applied fix:** the helper and its own `//` comment moved above the JSDoc block, which now stands directly above `async function loadExtension(`. No code changed.
**Proof:** the commit hook passed. `npm run test:coverage:direct -- test/index.test.ts` exits 0. No red: the change is a comment placement.

### IN-06: The two background scenarios had two windows of about 1 s

**Disposition:** fixed
**Commit:** 15464068
**Files modified:** `features/hook/idle-notification.feature`
**Applied fix:** the background scenario (`features/hook/idle-notification.feature:194`) and the workflow child scenario (`:220`) set the delay to 2000 ms and release the run after 6000 ms. Before the end, the gap from tool start to settle may now reach about 2000 ms. After the end, the test process has about 2000 ms to read twice. The feature description now says that the key scenario and the two background scenarios set 2000 ms, the other terminal and RPC scenarios 1000 ms, and the print scenario the default. It stays four lines long, so no scenario line moved and no citation needed a change. The citation loop printed no stale citation.
**Reruns (adapter profile, one cucumber command at a time, both scenarios by `--name '^A Notification hook for idle_prompt waits while'`):** 5 runs in a row, each `2 scenarios (2 passed)`, about 57 s each. The builtin profile was not run.
**Red runs (once each, the source restored by copy, checked with `cmp` and `git diff --quiet -- extensions`):**

| Scenario | Mutation | Failing step |
| --- | --- | --- |
| Background run (`:194`) | `subagent-bus.ts`: `backgroundRunning: () => false,` | first `Then the hooks record no runs` (one `Notification idle_prompt` run) |
| Workflow child (`:220`) | `subagent-bus.ts`: the start listener skips a start with `parentWorkflowRunId` | first `Then the hooks record no runs` (one `Notification idle_prompt` run) |

### IN-07: The variable's section said that a new value takes effect at `/reload`

**Disposition:** fixed
**Commit:** d8b0dbb7
**Files modified:** `docs/env-vars.md`
**Evidence:** the factory reads `idleNotificationDelayMs(process.env)` once per load (`index.ts:296`). Pi 1.9.1's `reload` (`core/agent-session.js:3150-3185`) emits `session_shutdown`, reloads the settings and the resources, and emits `session_start` in the same process. It does not change `process.env`. So the review is right.
**Applied fix:** "The extension reads the variable from Pi's environment when it loads. `/reload` keeps that environment, so set the variable before you start Pi." No other page under `docs/` said that `/reload` applies a new value: the compatibility page and the evidence page say only that the extension reads it when it loads, which stays true.

### IN-08: The evidence page stated pi-subagents' await rule too narrowly

**Disposition:** fixed
**Commit:** d8b0dbb7
**Files modified:** `docs/research/claude-idle-notification.md`
**Applied fix:** the bullet now says that a workflow waits for a runner child only when neither the child's script nor the workflow's defaults set `async`, that `async: true` from either gives no wait, and that a child with `async: false` runs in the foreground. Citation `subagent-executor.js:4650-4657,3129-3131,7391-7395`.

### IN-09: The compatibility page said that a print run exits because the clock never keeps Pi running

**Disposition:** fixed
**Commit:** d8b0dbb7
**Files modified:** `docs/hooks-compatibility.md`
**Applied fix:** "The clock's timer never keeps Pi running. In print mode no clock starts, and the run exits after its reply as usual." The evidence page has no such sentence: it says only "The timer never keeps Pi running." and that print mode runs no hook.

### IN-10: The pi-code comparison said that the clock waits for the first key

**Disposition:** fixed
**Commit:** d8b0dbb7
**Files modified:** `docs/competitive-analysis/pi-code-areas.md`
**Applied fix:** the row now reads "The first key also cancels it, as in Claude Code", and the note reads "with Claude Code's rule: the first key also cancels our clock, and so does a `/reload`."

## Questionable decisions

1. WR-03: outcome B, although Q1 is yes for a reload. The deciding facts are that the RPC client has no bound and that the snapshot is not a full id list. One design would meet the "no hold without pi-subagents" rule with no timer: send the `status` request when pi-subagents emits `subagents:rpc:v1:ready`, which it does at the end of its own `session_start`, after its restore (`extension/index.js:1218`). Without pi-subagents no ready comes, so nothing is sent and nothing holds. It departs from ruling (a) (send at `session_start`) and still needs a fail-closed rule for a snapshot with omitted runs or a running workflow with steps. The maintainer may want it.
2. WR-03: the amendment does not use the ruling's reason word for word ("pi-subagents does not report it to the new load"), because the peer's source shows that the new load does know the run. It says that pi-subagents does not report the run to the new load's bus, and why its `status` answer is not used.
3. WR-03: the docs say "a restart of Pi" for the ruling's "resume", because the compatibility page already counts `/resume` as a session switch. The amendment in `09-CONTEXT.md` keeps "a resume".
4. WR-03: the evidence page lost its "Not verified" item about a report after a reload. The answer comes from reading the peer's source, not from a run.
5. IN-06: the feature description keeps four lines by letting its last line run to 126 characters, so that no scenario line and no citation moved.
6. IN-06: the reruns and reds used the adapter profile only.
7. IN-07: the new sentence differs from the review's proposal ("Pi reads the variable when the extension loads"), because the extension, not Pi, reads it.
8. IN-08: the foreground rule cites `subagent-executor.js:7391-7395`, the review's `:7393`, which is the async choice of a `subagent` call.
9. WR-04: the commit scope is `test(index)`, the file's own area, not `test(hooks)`.

## Paths on which an idle hook could run when it must not

1. A background run that started before a `/reload`, a session switch, or a restart of Pi. The new load's bus starts empty, and pi-subagents does not announce the run again. The next run end arms the clock, and the hook can run while that run still works. Recorded as an amendment of D-RG9-01 (WR-03).
2. A background run that pi-subagents does not announce on `subagent:async-started`: a run of another extension, or a future pi-subagents release that changes the channel or the `id` field.
3. Two background runs that share one id: the first end removes the shared entry. This needs a foreign emitter.
4. A key that another extension's terminal listener consumes does not cancel the wait, so the hook can run after the user typed (a documented Pi gap). A key typed while the run is still open does not cancel either (D-RG9-01; Claude Code's behavior here was not verified).
5. A test path only: a machine so loaded that a hook process takes longer than the 2000 ms window. The scenarios fail with a load message there; they do not pass.

No path remains for a workflow's child, for a background child of pi-subagents, for an end that never arrives (it holds), for a failed bus read (it holds), or for RPC, JSON, or print mode (the mode check).

---

_Fixed: 2026-12-20T01:21:51Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 2_
