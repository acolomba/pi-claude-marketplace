---
phase: 09-idle-notification-hook
plan: 05
subsystem: hooks
tags: [hooks, notification, idle_prompt, cucumber, terminal, rpc, print-mode, harness]
status: complete
requires:
  - phase: 09-idle-notification-hook
    provides: "09-04: the idle clock, the first-key filter, the delay variable, and the wiring that runs the idle_prompt hooks once after a run ends; 09-02: the bus's background-run list"
provides:
  - "`features/support/world.ts`: `addTuiExtension`, a second terminal extension list loaded after the real extension"
  - "`features/lib/idle-witness.ts`: `IDLE_WITNESS_EXTENSION`, `IDLE_WITNESS_LOG`; a settle line at each `agent_settled` and a witness line four delays after the last chance to run"
  - "`features/lib/subagent-background-run-stand-in.ts`: `SUBAGENT_BACKGROUND_RUN_STAND_IN_EXTENSION`, `BACKGROUND_RUN_LOG`; the tool `start_background_run`"
  - "`features/lib/running-tool-marker.ts`: `awaitMarker` exported"
  - "`features/step_definitions/hook/idle-notification.steps.ts`: the idle steps, with `IdleScenarioWorld.idleLogLengths`"
  - "`features/step_definitions/command.steps.ts`: `pi's print mode exits with code {int} and prints the reply {string}`"
  - "`features/hook/idle-notification.feature`: seven run scenarios (eleven in all)"
affects: [09-06, 09-07]
tech-stack:
  added: []
  patterns:
    - "A harness extension that writes one line a fixed number of delays after the last chance for the behavior, so a scenario that proves 'once' or 'never' ends on a log line instead of a fixed wait"
key-files:
  created:
    - features/lib/idle-witness.ts
    - features/lib/subagent-background-run-stand-in.ts
    - features/step_definitions/hook/idle-notification.steps.ts
  modified:
    - features/support/world.ts
    - features/lib/running-tool-marker.ts
    - features/step_definitions/command.steps.ts
    - features/hook/idle-notification.feature
    - .agents/skills/cucumber/rules/world-and-stand-ins.md
key-decisions:
  - "The idle scenarios end on the idle witness line, four delays after the last chance for the hook to run, and never wait a fixed time (rule 15)"
  - "The background-run red run breaks the bus's backgroundRunning, because the plan's mutation of the clock's runEnded is covered by the fire's own check (9.32)"
  - "The RPC Pi gets the delay through the launch environment loaded as a leading extension, because the extension reads the delay at load (9.33)"
  - "The key scenario uses a delay of 2000 ms, so the key lands well inside the wait (9.34)"
requirements-completed: []
duration: 50min (Tasks 2 and 3 and this summary; Task 1 was run by an earlier executor, about 34 s per anchored run)
completed: 2026-12-19
actuals:
  tokens: 7200
  tasks: 3
  commits: 3
plan_head_before: eb9a24fb4b663c439baec2655a470c4e026baa25
plan_head_after: 62543ac2209af140f6f21e26838d0019bc4866a1
---

# Phase 9 Plan 05: Idle Notification Scenarios Summary

Seven scenarios now prove in a real Pi when the plugin's `Notification` hook for `idle_prompt` runs and when it must not. In Pi's terminal, with the delay set to 1000 ms, a run that ends, or ends in an error, runs the hook once with `message` `Claude is waiting for your input` and `notification type` `idle_prompt`. A run that the user stops with Escape runs none, and the first key after a run ends cancels it. While a background run of the pi-subagents stand-in runs, no hook runs; after the stand-in reports the run's end, the hook runs once. A run in RPC mode runs none, and a print run exits with code 0 after its reply. Every scenario ends on a log line of the idle witness, a harness extension, never on a fixed wait. `features/hook/idle-notification.feature` holds eleven scenarios, and all pass under the adapter profile.

HEVT-09 stays open; `requirements.mark-complete` was not run.

## Commits

| Task | Commit | Title |
|------|--------|-------|
| 1 | decfb02d | test(hooks): run the idle_prompt hook once after a terminal run |
| 2 | 97c5284b | test(hooks): prove when the idle_prompt hook stays silent |
| 3 | 62543ac2 | test(hooks): hold the idle hook for background runs and other modes |

Base `eb9a24fb`. Task 1 was run by an earlier executor; Tasks 2 and 3 and this SUMMARY by a second one. Each commit hook (`npm run check:commit`, first pass) passed on the first try; the Task 3 commit stages `features/lib/`, so it ran every source-test pair. No commit deletes a file. `git diff --quiet -- extensions` exited 0 before each commit: no production line changed in this plan.

## Task 1: the witness and the once scenario (decfb02d)

Files (5, +173 -2): `features/support/world.ts`, `features/lib/idle-witness.ts` (new), `features/step_definitions/hook/idle-notification.steps.ts` (new), `features/hook/idle-notification.feature` (two description lines, scenario 5), `.agents/skills/cucumber/rules/world-and-stand-ins.md` (one bullet after the `setTuiVariable` bullet).

- World: a private `addedTuiExtensions: string[]` and the public `addTuiExtension(file: string): void`, which throws `the TUI session already started in this scenario` once the session started, as `setTuiVariable` does. `startTuiSession` loads `[...this.tuiExtensions, ...this.addedTuiExtensions, ...(scripted.extensions ?? [])]`, and `piArguments("tui", extensions)` puts the real extension first, so the witness's `agent_settled` handler runs after the idle clock's arm. `keepTerminalSessionLocal` still assigns `tuiExtensions` only, so it never drops an added extension. `oneShotPiLaunch()` does not read the added list.
- Idle witness: writes to `<HOME>/harness/idle-witness.jsonl` only. It logs `{"kind":"settled","aborted":<event.aborted>}` at each `agent_settled`. A chance to run is each `agent_settled` and each `subagent:async-complete` on `pi.events`; each chance replaces one unref'd timer of four delays that logs `{"kind":"witness"}`. It reads `PI_CLAUDE_MARKETPLACE_IDLE_NOTIFICATION_DELAY_MS` at each chance and schedules nothing unless the text is `^\d+$` with a value of at least 1, so a scenario that forgot the variable fails at its wait. `agent_start` and `session_shutdown` clear the timer.
- Steps: `Given the idle witness watches pi's terminal` and `When the user types {string} in pi's terminal and waits for {int} hook run(s) and the idle witness` (20 s deadline, 30 s step timeout), which records the turn as `interactive`.
- Scenario 5, `A Notification hook for idle_prompt runs once after a run ends and the terminal stays idle`: one run row with the environment cells of the terminal row of `features/hook/model-switch.feature`. It matched on the first run.

Red run: in `extensions/pi-claude-marketplace/index.ts` line 291, `idleNotification: {` renamed to `idleNotificationRemoved: {` (the option spans five lines; the rename is the one-line form of "remove the option"). Failing step: the When, `AssertionError: 1 hook runs and the idle witness line did not come after "hello"` at its 20 s deadline (the witness line came; the hook run did not). Restored, `git diff --quiet -- extensions` exit 0.

Runs: six green in a row (34.3, 33.8, 34.2, 34.2, 33.8, 33.9 s process wall time; scenario time about 25 s, of which 17.3 s is the cold first profile Pi start, and the terminal start plus the When about 7 s). Focused checks passed: `check:features`, `typecheck`, `lint` (after `eslint --fix` added two blank lines in the witness), `fallow`, the greps, the anchored run, the citation loop (no stale citation).

## Task 2: the error run, Escape, and the first key (97c5284b)

Files (3): `features/lib/running-tool-marker.ts` (`awaitMarker` exported with a one-line JSDoc), the step module, the feature.

- Steps: the module gained helpers `witnessLines`, `settled`, `awaitSettle` (waits for the witness's settle line and asserts the settle lines gained are exactly one, with the expected `aborted`), `awaitWitness`, `typeLine`, and `recordInteractiveTurn`. `When the user types {string} in pi's terminal, presses escape once the running tool has created {string}, and waits for the idle witness` registers the marker's removal as a release first, types the line, waits for the marker with `awaitMarker`, sends `ESC`, asserts the settle line says `aborted` true, and waits for the witness line. `When the user types {string} in pi's terminal, presses a key once the run has ended, and waits for the idle witness` types the line, waits for the settle line (`aborted` false), types `x` with no carriage return, and waits for the witness line. Task 1's failure message now reads `1 hook run` for a count of 1.
- T2 `A Notification hook for idle_prompt runs once after a run that ends in an error`: script `| reply | error |` with an empty reply and `Authentication failed (401)`; the Task 1 When; the same run row.
- T3 `A run that the user stops with Escape runs no Notification hook for idle_prompt`: the bash loop of `features/hook/tool-failure.feature` line 109 that creates `tool-running`; the Escape When; `Then the hooks record no runs`.
- T4 `The first key after a run ends cancels the Notification hook for idle_prompt`: delay `2000`, reply `Done.`, the key When, `Then the hooks record no runs`. Why 2000: the key is sent once the step reads the settle line, which the witness writes after the clock armed; the step polls the log every 50 ms, so on a loaded runner the key could come late. 2000 ms gives a full second more than the other scenarios, at a cost of 4 s more of witness wait (9.34).

Red runs (each with the task's changes staged; each mutation restored by copying the saved file back, `git diff --quiet -- extensions` exit 0):

| Scenario | One-line mutation | Failing step |
|----------|-------------------|--------------|
| T2 | `index.ts` line 291: `idleNotification: {` to `idleNotificationRemoved: {` (Task 1's) | When `the user types "hello" ... waits for 1 hook run and the idle witness`: `AssertionError: 1 hook run and the idle witness line did not come after "hello"` |
| T3 | `bridges/hooks/idle-notification.ts` line 108: `!event.aborted &&` to `true &&` | `Then the hooks record no runs`: one `Notification` run recorded |
| T4 | `bridges/hooks/idle-notification.ts` line 137: `onKey();` deleted from the key listener | `Then the hooks record no runs`: one `Notification` run recorded |

Runs: each scenario green six times in a row (one before its red run, five after), one cucumber command at a time. Process wall time: T2 35.6, 34.4, 33.9, 33.9, 33.6, 33.4 s; T3 35.8, 34.2, 33.6, 34.2, 33.9, 33.7 s; T4 39.3, 37.7, 37.8, 38.1, 37.6, 39.1 s. Focused checks of the task's `<verify>`: `check:features` 0 (after the step text's `Escape` was lower-cased to `escape`), `typecheck` 0, `lint` 0, `fallow` 0, the `awaitMarker` grep, and the three anchored runs. The citation loop printed no stale citation. `SKIP=npm-check pre-commit run --files` on the three files passed.

## Task 3: the background run, RPC mode, and print mode (62543ac2)

Files (5): `features/lib/subagent-background-run-stand-in.ts` (new), the step module, `features/step_definitions/command.steps.ts`, the feature, and the cucumber rules (one sentence). `docs/hooks-compatibility.md` is unchanged: the citation loop printed no stale citation.

- Stand-in: registers `start_background_run` with `id` (string) and `releaseAfterMs` (number). The tool logs `{"kind":"started","id":...}` to `background-run.jsonl`, emits `subagent:async-started` with `{ id }`, and returns `started the background run <id>` at once. An unref'd timer later logs `{"kind":"completed","id":...}` first, then emits `subagent:async-complete` with `{ id, runId: id, agent: "worker", success: true, triggerTurn: false }`. It emits no other channel. The payload fields match pi-subagents 0.89.2 (`async-execution.js` emits `id` on start; `result-watcher.js` emits `runId` on end), and the bus reads only `id`, `runId`, and `parentWorkflowRunId`.
- Steps: `IdleScenarioWorld extends ScenarioWorld` with `idleLogLengths?: ReadonlyMap<string, number>`. `Given a stand-in for pi-subagents runs background runs in pi's terminal` (`addTuiExtension`). `Given pi runs with the scripted model, the idle witness, and the environment variable {string} set to {string}` writes the launch environment, starts the profile Pi with `leadingExtensions: [PI_LAUNCH_ENVIRONMENT_EXTENSION]` and `extraExtensions: [IDLE_WITNESS_EXTENSION]`, and asserts the applied launch environment. `When the user types {string} in pi's terminal and waits until the background run completes` keeps the lengths in `idleLogLengths` and waits for the stand-in's `completed` line. `When the idle witness writes its line after {int} hook run(s)` waits from `idleLogLengths` and fails when no When kept them. `When the user prompts {string} and waits for the idle witness` sends the prompt over RPC, asserts the disposition `started`, waits for the witness line, then keeps the turn through `finishPromptTurn` (settle not aborted, no fault record, no call past the script).
- Print Then: `pi's print mode exits with code {int} and prints the reply {string}` compares the exit code, stdout as the reply and one newline, and an empty stderr. That is Pi 1.9.1's form: the first run printed exactly `Done.\n` (9.35).
- Rule sentence, beside the launch-environment bullet: when the real extension reads a variable at load, the step loads the launch-environment extension through `leadingExtensions`.
- T7 `A Notification hook for idle_prompt waits while a background run runs and runs once after it ends`: delay 1000, the witness, the stand-in, the script `start_background_run` with `{"id": "run-1", "releaseAfterMs": 3000}` then `Started.`, the background When, `Then the hooks record no runs`, `When the idle witness writes its line after 1 hook run`, and the Task 1 run row.
- R1 `A run in pi's RPC mode runs no Notification hook for idle_prompt`: the RPC Given with `1000`, the plugin and install through the same Pi (no reload: the install fills the hook routing table), reply `Done.`, the RPC When, `Then the hooks record no runs`.
- P1 `A print run with an idle_prompt Notification hook exits after its reply, because the idle clock never keeps pi alive`: no delay variable (60 s default), the plugin and install, reply `Done.`, `When the user runs "hello" in pi's print mode`, the print Then.

Red runs (restored by copying the saved file back; `git diff --quiet -- extensions` exit 0 after each):

| Scenario | One-line mutation | Outcome |
|----------|-------------------|---------|
| T7, plan's mutation | `bridges/hooks/idle-clock.ts` line 83, in `runEnded`: `if (options.backgroundRunning()) {` to `if (false) {` | **survived** (1 passed): the timer fires after 1 s, the fire's own `backgroundRunning()` check holds the clock, and the run's end starts it again (9.32) |
| T7 | `platform/subagent-bus.ts` line 191: `backgroundRunning: () => lostRunningRun \|\| running.length > 0,` to `backgroundRunning: () => false,` | **red**: `Then the hooks record no runs` (the first Then) fails with one `Notification` run, recorded one delay after the prompt's end while the background run still ran |
| R1 | `bridges/hooks/idle-notification.ts` line 109: `ctx.mode === "tui" &&` to `true &&` | **red**: `Then the hooks record no runs` fails with one `Notification` run (Pi's RPC `onTerminalInput` is a no-op, so the clock runs to its end) |

P1 guard runs (not red, as the plan says):

- Mode check removed (line 109 to `true &&`): green, 29.1 s.
- Mode check and `handle.unref();` (line 73) both removed: green, 29.4 s. Pi's print mode disposes its runtime after the reply (`print-mode.js` line 148), which raises `session_shutdown`, and the clock's stop clears the timer, so Pi exits at once either way. The scenario holds both ways; it guards against a clock that survives the shutdown with a timer that holds Pi, and the unref alone is proven by the glue's unit case (9.37).

Runs: each scenario green six times in a row (one before its red run, five after), one cucumber command at a time. Process wall time: T7 37.1, 37.3, 37.5, 36.7, 36.8, 36.6 s; R1 30.6, 30.3, 31.1, 30.6, 30.6, 30.9 s; P1 28.9, 29.1, 28.6, 29.1, 28.9, 29.5 s. The task's whole `<verify>` block passed in one run: `check:features`, `typecheck`, `lint`, `fallow`, the stand-in and print-Then greps, the three anchored runs, the count of eleven `Scenario:` lines, the citation loop, and `npm run test:cucumber:profile -- --profile adapter features/hook/idle-notification.feature` (11 scenarios, 140 steps passed; 42 s wall time in parallel, 3 min 28 s of executing time). `SKIP=npm-check pre-commit run --files` on the five files passed.

## D-CF1-16: the five terminal scenarios

This plan adds five terminal scenarios (T1, T2, T3, T4, T7) and two RPC-driven ones (R1, P1) to the adapter components shard. Run together in one cucumber process: 5 scenarios passed, 72.8 s of scenario time, 77.5 s process wall time. Per scenario (hooks and steps): T1 25.5 s, of which 17.9 s is the cold first profile Pi start; T2 9.2 s; T3 9.1 s; T4 13.3 s; T7 12.6 s. Once the profile Pi start is warm, each takes 9 to 13 s: T4 waits eight seconds for its witness (delay 2000 ms), and T7 waits three seconds for the background run and then four delays. R1 and P1 take about 7 s each after their profile Pi start. The shard's timeout is reviewed at the pull request.

## Deviations from Plan

1. [Rule 1 - Bug in the plan's red run] T7's named mutation (the clock's `runEnded` ignores `backgroundRunning()`) survives: the fire also checks `backgroundRunning()` and holds the clock. The red run uses the bus's `backgroundRunning` instead, which the scenario catches. The survived mutation is recorded above. Commit 62543ac2.
2. Task 2: the Escape step's text is `presses escape`, not `presses Escape`: `check:features` requires step text in lower case outside quoted values. Commit 97c5284b.
3. Task 2: Task 1's failure message now reads `1 hook run` for a count of 1 (the first executor's note). Commit 97c5284b.
4. Task 2: `awaitSettle` asserts the run's settle line in both Whens, with `aborted` false in the key When too, so the key scenario fails at once if the run ended aborted.
5. Task 3: the RPC When keeps its turn through the existing `finishPromptTurn`, after the witness wait, so it makes the same settle, fault, and script checks as `the user prompts {string}`.
6. Task 3: the R1 scenario has no `Given the user has reloaded pi`: the install through the profile Pi fills the hook routing table, and the red run proves the hook is routed.
7. Task 1 (from the first executor's notes): the red mutation renames the option key instead of deleting a line; the cucumber rule bullet also names the witness file and its witness line; commit type `test(hooks)`.
8. The count gate of eleven scenarios matched the file (4 earlier + 7 here), so no gate number changed.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. The witness and the stand-in each write only their own log in the sandbox harness directory and emit only the two bus channels the bus reads; their timers are unref'd (T-09-18). Every wait ends on a log line or the marker within a 20 s deadline and fails with a message naming what did not come; the delays are 1000 and 2000 ms (T-09-19). The launch environment file lies in the sandbox home, which the next scenario's `Before()` empties.

## Questionable decisions

The decisions D-RG9-01 to D-RG9-04 were settled without the maintainer and wait for the maintainer's review. Each item below is also in `tmp/runtime-gaps-questionable-decisions.md`.

- 9.30: the terminal session gets a second extension list (`addTuiExtension`), loaded after `tuiExtensions` and before the scripted model; the one-shot Pi does not read it.
- 9.31: the witness proves "ran once" over four delays only; a second run later than four delays after the run's end would not show.
- 9.32: the background-run scenario's red run breaks the bus, not the clock's run end, because the scenario proves the clock's two background checks together.
- 9.33: the RPC scenario loads the launch environment as a leading extension, so the variable is set before the extension reads the delay at load.
- 9.34: the key scenario uses a delay of 2000 ms, for margin on a loaded runner, at 4 s more per run.
- 9.35: the print Then states the reply with exactly one newline on stdout, Pi 1.9.1's form.
- 9.36: the witness restarts its four delays at each background run's end.
- 9.37: the print scenario stays green with the unref removed, because Pi's print mode raises `session_shutdown`, which stops the clock.

## Where an idle hook could run when it must not

- While the user types: the key scenario proves that a key after the run's end cancels the hook in a real terminal. The openings named in 09-04 remain (a key during the run, a key another listener consumes, 9.29); no scenario pins them (the probe's "Not verified" list).
- In a child: not covered by a scenario here; the unit cases of 09-04 cover it.
- Twice: the once scenarios (T1, T2, T7) find exactly one run four delays after the last chance.
- As a wake loop: no scenario saw a second run or a second turn; the hook's outputs are discarded (D-RG9-02).
- In RPC mode and print mode: R1 proves no run in RPC mode. Print mode cannot run one in practice: Pi disposes the runtime right after the reply.
- Found nothing new. The terminal harness writes only the line and its `\r`, `ESC`, or `x` to Pi's stdin, and `stop()` writes Ctrl-C twice at release, after the scenario's Thens.

## What the next plans must know

- 09-06 (docs): the scenarios to cite are lines 109 (once), 131 (error), 153 (Escape), 173 (key), 193 (background), 219 (RPC), and 236 (print) of `features/hook/idle-notification.feature`. The print scenario is a guard (9.37). A background run's end restarts the delay (9.24) and the witness (9.36).
- 09-07 (records): D-CF1-16 count above; the shard's timeout is reviewed at the pull request.
- HEVT-09 stays open; `requirements.mark-complete` was not run.

## Self-Check: PASSED

- FOUND: features/lib/idle-witness.ts, features/lib/subagent-background-run-stand-in.ts, features/step_definitions/hook/idle-notification.steps.ts
- FOUND: decfb02d, 97c5284b, 62543ac2 (ancestors of HEAD)
