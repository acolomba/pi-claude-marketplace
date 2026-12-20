---
phase: 09-idle-notification-hook
verified: 2026-12-20T00:00:00Z
status: passed
score: 15/15 must-haves verified
behavior_unverified: 0
overrides_applied: 0
covered_files:
  - .planning/phases/09-idle-notification-hook/09-01-PLAN.md
  - .planning/phases/09-idle-notification-hook/09-01-SUMMARY.md
  - .planning/phases/09-idle-notification-hook/09-02-PLAN.md
  - .planning/phases/09-idle-notification-hook/09-02-SUMMARY.md
  - .planning/phases/09-idle-notification-hook/09-03-PLAN.md
  - .planning/phases/09-idle-notification-hook/09-03-SUMMARY.md
  - .planning/phases/09-idle-notification-hook/09-04-PLAN.md
  - .planning/phases/09-idle-notification-hook/09-04-SUMMARY.md
  - .planning/phases/09-idle-notification-hook/09-05-PLAN.md
  - .planning/phases/09-idle-notification-hook/09-05-SUMMARY.md
  - .planning/phases/09-idle-notification-hook/09-06-PLAN.md
  - .planning/phases/09-idle-notification-hook/09-06-SUMMARY.md
  - .planning/phases/09-idle-notification-hook/09-07-PLAN.md
  - .planning/phases/09-idle-notification-hook/09-07-SUMMARY.md
  - docs/env-vars.md
  - docs/hooks-compatibility.md
  - docs/research/claude-idle-notification.md
  - extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts
  - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/idle-clock.ts
  - extensions/pi-claude-marketplace/bridges/hooks/idle-notification.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/notification.ts
  - extensions/pi-claude-marketplace/bridges/hooks/terminal-key.ts
  - extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts
  - extensions/pi-claude-marketplace/domain/components/hook-events.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/name-verdicts.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/partition.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts
  - extensions/pi-claude-marketplace/platform/subagent-bus.ts
  - features/hook/idle-notification.feature
  - features/lib/idle-witness.ts
  - features/lib/subagent-background-run-stand-in.ts
  - features/step_definitions/hook/idle-notification.steps.ts
  - test/bridges/hooks/async-rewake/registry.test.ts
  - test/bridges/hooks/idle-clock.test.ts
  - test/bridges/hooks/idle-notification.test.ts
  - test/bridges/hooks/payloads/notification.test.ts
  - test/bridges/hooks/terminal-key.test.ts
  - test/domain/components/hooks/name-verdicts.test.ts
  - test/domain/components/hooks/partition.test.ts
  - test/index.test.ts
  - test/platform/subagent-bus.test.ts
covered_digest: "v4:sha256:569e372331a9171fb8dc045be9cb704f4d1ce3926b4e3e88ead9f8ac9e6a716f"
---

# Phase 9: Idle Notification Hook Verification Report

**Phase Goal:** If the maintainer accepts it, a `Notification` hook whose matcher admits `idle_prompt` runs once after a run has ended and the session has stayed idle for Claude Code's delay.
**Verified:** 2026-12-20, HEAD a8ac946c, branch features/runtime-gaps
**Status:** passed
**Re-verification:** No, initial verification

Method: reading only. No npm script, test, cucumber, eslint, tsc, or fallow ran, because the orchestrator's full `npm run check` was running in the worktree. The one command run besides reads was the read-only fingerprint query that produced `covered_digest`. For each truth below I read the production code, then the unit case or scenario that pins it, and for scenarios the steps and not only the title. "Passes" means the orchestrator's `npm run check` result (rc 0 after each plan, after both fix passes, and on the tree of the second fix pass and the records plan: 2,877 adapter and 257 builtin scenarios). The orchestrator adds the result for the two scenarios of the validation audit (commits fbc58418 and cecd4562; no production change). This verifier did not re-run anything and does not claim that result.

Amendments read and applied. The plans left a workflow's child out of the running list and let the list drop runs past its limit on the open side. The code at HEAD holds every announced run, a workflow's child included (`platform/subagent-bus.ts:156-160`), and fails closed after a drop (`lostRunningRun`, line 181). Plan 09-02's must-have wording ("the running list leaves it out") and 09-05's "print scenario green with and without the mode check" differ from HEAD only because of those amendments and the first review fixes. D-RG9-01 as amended on 2026-12-20 (a background run from before a `/reload` does not hold the notice) is read as the contract. Truths are judged against `09-CONTEXT.md` and the `PROJECT.md` rows D-RG9-01 to D-RG9-04 as amended.

Decision status: D-RG9-01 to D-RG9-04 were settled autonomously and wait for the maintainer's review. The roadmap goal starts "If the maintainer accepts it". The autonomous run built the accepting branch and recorded that the maintainer's confirmation is open. That is not a gap of this phase. Success criterion 1 ("the decision is recorded with an ID before the plan") is met by the four rows; the maintainer's review is open.

## Goal Achievement

### Observable Truths

| #   | Truth                                                                                                                                                                              | Status     | Evidence |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | -------- |
| 1   | SC1: the decision is recorded with an ID, and HEVT-09 can close in one of the three states                                                                                         | VERIFIED   | `.planning/PROJECT.md` rows D-RG9-01 to D-RG9-04 (lines 2919-2922), each "settled autonomously, pending the maintainer's review", with evidence and reversibility. HEVT-09 is open in REQUIREMENTS.md on purpose; the orchestrator closes it (state 1, shipped) after this report. Maintainer review: open. |
| 2   | (check 1) A hook whose matcher admits `idle_prompt` runs exactly once, a fixed delay after a run ends in the terminal, after a failed run too, with the stdin of D-RG9-02           | VERIFIED   | Code: `idle-notification.ts:224-242` arms at `agent_settled` when `!event.aborted`, `ctx.mode === "tui"`, `inCurrentSession()`, and a routed bucket (`armsOn`, 102-113); `idle-clock.ts:68-75` starts one timer; `fire` (53-66) sets the state to `idle` before `onFire`, so nothing re-arms until the next run end. `runIdleHooks` (164-184) runs `collectBucketOutcomes` with the matcher filter `matcherFiresOnCommandName(entry.matcher, "idle_prompt")` and `IDLE_EVENT` (message `Claude is waiting for your input`, type `idle_prompt`). `payloads/notification.ts` builds exactly the six keys. Pins: scenarios `idle-notification.feature:110` (one run, input fields and environment in the table, witness waits four delays so a second run would show) and `:132` (run ends with an error `Authentication failed (401)`, still one run); `idle-notification.test.ts:314,430` and `idle-clock.test.ts:81,105,259`; `payloads/notification.test.ts` ("copies no title, permission mode, effort, model, or prompt id"). The registration sits before the bridge's settle handler (`event-router.ts:1927` vs `2109`), so the clock starts before the `StopFailure` hooks. The `Scenario` at `:280` adds that a `permission_prompt` hook beside an `idle_prompt` hook does not run. |
| 3   | (check 2, cancels) The first key after the run's end, a submitted line, a new run, `/reload`, a session switch, and shutdown each cancel the wait                                   | VERIFIED   | Code: `keyWatch` adds `ctx.ui.onTerminalInput` at the arm only, so a key typed during the run does not cancel (a recorded limit); `isUserKey` (`terminal-key.ts:53-65`) reads focus, mouse, terminal-reply, and key-release chunks as no key, and a paste or an unknown sequence as a key; the listener returns `undefined`, so it consumes nothing. `pi.on("agent_start", cancelWait)`, `pi.on("input", cancelWait)`, and `session_shutdown` (stops the clock and removes the bus listener, 245-250). Pins: scenario `:174` (a printable key after the run ends, delay 2000 ms, no run; the step waits for the witness's `settled` line, which is written after the arm); unit `idle-notification.test.ts:574` (new run), `:589-607` (`input` from `interactive`, `rpc`, `extension`), `:609-627` (`quit`, `reload`, `new`, `resume`, `fork`), `:883`, `:919`, `:1048` (a line the typed refusal handles), `terminal-key.test.ts`. `session_shutdown` for reload and switch cannot be told from a key cancel in a terminal scenario (a typed `/reload` types keys first); `09-VALIDATION.md` records this, and the unit cases carry it. |
| 4   | (check 2, does not arm) A run the user stopped, a session before its first prompt, RPC, JSON, and print mode, and a pi-subagents child arm nothing                                  | VERIFIED   | Code: `armsOn` (`!event.aborted`, `mode === "tui"`, `dispatchesInCurrentSession("Notification")`, routed bucket); `CHILD_EVENT_POLICY.Notification` is `suppress` (`event-router.ts:215`); `index.ts:287-301` passes `idleNotification` only when not a child. Nothing arms before the first prompt because the arm lives on `agent_settled` only. Pins: scenario `:154` (Escape during a running tool: the step asserts the witness's `settled` line has `aborted: true`, then no run after the witness line); `:246` (RPC, delay 1000 ms, no run, witness required); unit `idle-notification.test.ts:357,473,502,513,525,540` (one case per mode other than `tui`, per `09-VALIDATION.md`), `test/index.test.ts:3363` (a child factory registers none of the four listeners). JSON mode has a unit case only (the harness's JSON runner exits after one command); recorded in `09-VALIDATION.md`. |
| 5   | (check 3) A background run and a workflow's child hold the clock; the full delay starts after the last one ends; the fail-closed paths hold                                         | VERIFIED   | Code: `subagent-bus.ts:151-189` keeps every announced run (a workflow's child too) until `subagent:async-complete`, ending by `runId`, else `id`; `backgroundRunning()` is `lostRunningRun \|\| running.length > 0`; `MAX_RUN_IDS = 256`, a drop sets `lostRunningRun` for the load and the idle listeners then never wake. `idle-clock.ts`: `runEnded` with a running child goes to `held` with no timer; `backgroundIdle` starts a full timer; a fire with a child running goes back to `held`. `idle-notification.ts:150-161` makes a throwing read count as running (one debug line). A run whose end never arrives holds until `/reload` (unit `:677`, `idle-clock`). Pins: scenarios `:194` and `:220` (stand-in announces a run, 6000 ms release, delay 2000 ms; steps assert the run ended after the clock was due, `assertReadBeforeNextDue`, no run before the end, one run after); unit `subagent-bus.test.ts:257-492` (completion payload forms, unknown ends, two runs, duplicates, both workflow-child ends, 257 starts drop and read as running, 256 starts do not), `idle-notification.test.ts:645-750`, `idle-clock.test.ts:93-212`. |
| 6   | (check 4) Every output of the hook is ignored on the waiting lane and on the background lane, exit 2 and `asyncRewake` included                                                      | VERIFIED   | Waiting lane: `runIdleHooks` discards the outcomes of `collectBucketOutcomes` and calls no notice function; `wire-protocol.ts:66` `PLAIN_STDOUT_IS_CONTEXT.Notification` is `false`. Background lane: `async-rewake/registry.ts:657-668` returns before `EXIT_HANDLERS[exit.lane]` for `claudeEvent === "Notification"`, after any exit code, with one debug line. Pins: scenario `:303` (a script hook exits 2 with stderr, a block, a system message, and additional context; the step `the scripted model was called 1 time` shows no wake, and `pi's terminal shows none of these texts` shows nothing on the screen); unit `registry.test.ts:563` (plain async answer after each ending) and `:610` (`asyncRewake` exit 2 wakes nothing); `idle-notification.test.ts:445`. |
| 7   | (check 5) Matcher rule of D-RG9-03: which matchers get no reason, which get `{hook matcher mismatch}`, installs without `--partial`, and what `info` shows                           | VERIFIED   | Code: `hook-events.ts:208` `MATCHER_RULES.Notification = "notification-type"`; `parseNameMatcher` then `matcherFiresOnCommandName` (`matcher.ts:151-164`: `match-all` true, name set exact and case-sensitive, regex unanchored); `matchersMatchingNoName` (`name-verdicts.ts`) tests the regex matchers of `PostModelSwitch` and `Notification` together in one `node:vm` run of 500 ms, lists a regex that does not compile, never lists a match-all; `partition.ts:239-252` `matcherMismatchedHooks`; `shared.ts:233-245` `hookMatcherMismatchText`; `info.ts` `distinctMatchers` gives one note for each event and matcher. No group drops for its matcher. Pins: scenarios `:10` (install, no reason), `:28` (info `available`, no reasons), `:54` (`permission_prompt`: status `installed`, reason `hook matcher mismatch`, no `--partial`, severity info), `:73` (info shows the single `note:` text for a group of two hooks); unit `partition.test.ts:345-382` (none, empty, `idle_prompt`, `idle_prompt\|permission_prompt`, an invalid pattern all kept and dropped nothing) and `:872-925`, `name-verdicts.test.ts:20-76`. |
| 8   | (check 6) The delay variable: bounds, default, read once at load, its row in `docs/env-vars.md`                                                                                      | VERIFIED   | `idle-notification.ts:60-68`: `^\d+$`, then 1 to 2147483647, else 60000; `index.ts:296` reads `process.env` once in the factory. Pins: `idle-notification.test.ts:1066-1092`: 12 rows (unset, empty, `0`, leading space, `1e3`, `-5`, `100.5`, 2147483648, a 400-digit value, `1`, 2147483647, `0100`). Docs: `docs/env-vars.md` section "Variable that sets the idle notification delay" with the bounds, the default, the read-once rule, `/reload` keeps Pi's environment, and the precedent D-PL8-14. The scenarios use the variable (1000 and 2000 ms; the print scenario keeps 60000). |
| 9   | (check 7) Every other notification type is listed as unsupported with a named gap                                                                                                   | VERIFIED   | `docs/hooks-compatibility.md` section "Notification" lists the 13 other types and gives "Reason: Pi gap. Pi has no source for them: no permission prompt, no elicitation, no event when a sign-in completes, no agent view, no wait for a usage limit, and no mods". The type list matches `docs/research/claude-idle-notification.md` section 2. The event table row (line 107) and the status block (line 572) say the same; the catalog, the events research, the parity research, and the four comparisons name `idle_prompt` as run and the rest as Pi gaps. The extension raises no other type in code (`IDLE_NOTIFICATION_TYPE` is the only notice). |
| 10  | (check 8) Docs state each difference from Claude Code with a reason, list the unverified points, hold no machine path, and cite only `Scenario` lines                                | VERIFIED   | Differences with reasons: `terminalSequence` (IL-2); `prompt_id` (Pi has none); async and `asyncRewake` (D-RG9-02, "not verified in Claude Code"); the delay variable (D-RG9-04); a run from before a reload (pi-subagents gap, D-RG9-01); a key another listener consumes (Pi gap); a run whose end never comes and the 256 limit (fail closed, AR-09-02). Not verified lists: 10 points on the evidence page and 7 on the compatibility page, including skill `Notification` hooks, a key typed during a turn, a dialog, the default delay, a long wait, an invalid regex, and the 600-second timeout. Paths: a grep of the added lines of every phase-9 doc change (`git diff c86bbb84..HEAD -- docs`) for `/home/`, `/tmp/`, `~/.`, `.planning`, `/Users/`, `/var/`, and drive letters finds none in this phase's text (the evidence page uses `<tmp>`, `<claude-binary>`, `<id>`). The `docs/hooks-compatibility.md` hits for `~/.pi/agent`, `~/.claude`, and the BACKLOG link (lines 31, 845, 917) predate the phase. Citations: `hooks-compatibility.md:546-556` cite `:10, :54, :73, :110, :132, :154, :174, :194, :220, :246, :263`, and `PROJECT.md` cites `:10, :28, :54, :73, :110, :132, :154, :174, :194, :220, :246, :263`; all are `Scenario:` lines of `features/hook/idle-notification.feature` (grep `Scenario` returns exactly these). The two audit scenarios (`:280`, `:303`) are not cited in the docs, which is complete enough. |
| 11  | (check 9) The remaining limits are recorded for the user and in a decision row or an accepted risk                                                                                  | VERIFIED   | A key typed during the run: `hooks-compatibility.md`, evidence page, D-RG9-01 row, AR-09-04. A key another listener consumes: same pages, D-RG9-01 row, AR-09-05. A background run from before a `/reload`: `hooks-compatibility.md`, evidence page, D-RG9-01 row as amended, AR-09-03. Forged bus reports: `hooks-compatibility.md` ("Another extension can send the same start and end reports... Reason: Pi gap") and AR-09-01 of `09-SECURITY.md` (also AR-09-02 to AR-09-07). The forged-report limit is in the security record and the user page, not in a D-RG9 row; an accepted risk is enough for this check. All seven accepted risks wait for the maintainer. |
| 12  | (check 10) The roadmap note "every timer is `unref()`ed, so a print run does not exit late": what proves the unref and what the print scenario proves                              | VERIFIED   | The unref is proven by the unit case `idle-notification.test.ts:1095` ("starts an unref'd timer that fires at the delay and not one millisecond before"), which spies on `handle.unref` through a mocked `setTimeout` and asserts `[1000]`, and by `startUnrefIdleTimer` (`idle-notification.ts:71-77`). The print scenario (`:263`, run through `runOneShotPi` with a 25 s limit and the 60 s default delay, asserts exit 0, stdout `Done.\n`, empty stderr) proves only that a print run with the extension and an installed hook exits on time. `09-05-SUMMARY.md` records that it stays green with the mode check and the unref both removed, because print mode raises `session_shutdown` and the stop clears the timer, and `hooks-compatibility.md:556` says "this scenario guards the exit only". So the print scenario does not discriminate the unref; the unit case does. Stated plainly in the docs and the validation record, so no gap. |
| 13  | (check 11) The Phase 10 note in the roadmap about a skill's own `Notification` hook exists                                                                                          | VERIFIED   | `.planning/ROADMAP.md`, Phase 10 **Notes** (line 468): "In one probe run of Claude Code 2.1.348, a skill's own `Notification` hook was registered and did not run for `idle_prompt` (`docs/research/claude-idle-notification.md`): this phase does not run a skill's `Notification` hooks for that type, or records the point as not verified." |
| 14  | SC4: every other type stays unsupported; each accepted behavior has a cucumber scenario that fails without the change                                                               | VERIFIED   | Fourteen scenarios in `features/hook/idle-notification.feature`. Each user-visible behavior that a terminal scenario can tell from another has one: install and info with and without a mismatch, one run, a failed run, Escape, a first key, a background run, a workflow's child, RPC, print, another type beside `idle_prompt`, and ignored output. Red runs are recorded in `09-05-SUMMARY.md` (R1: mode check to `true &&`, red; T7: bus `backgroundRunning` to `false`, red) and `09-VALIDATION.md` (NYQ-G1: matcher filter to `() => true`, red; NYQ-G2: a wake and a notify, both red). Not covered by a scenario, with a reason each in `09-VALIDATION.md` "Behaviors with no scenario": a submitted line, a new run, `/reload`, a session switch, and quitting (a typed key cancels first, so a terminal scenario cannot tell the handler from the key), JSON mode, the unref, a stale context, the 256 limit, a throw of the read, a run that never ends, the byte classes of the key filter, and the `async` lane (not verified in Claude Code). Each has a unit case at HEAD. I judge that sufficient: AGENTS.md asks for a scenario that fails without the change for a user-visible behavior, and the listed gaps cannot be reached by a distinguishing scenario. The print scenario is a guard, not a red-without-change scenario (truth 12). |
| 15  | Wiring: the bridge's factory option, the router call, the registration order, and the bus reach production code                                                                      | VERIFIED   | `index.ts:287-301` passes `{ delayMs: idleNotificationDelayMs(process.env), timer: startUnrefIdleTimer, backgroundRuns: subagentBus }` to `registerHooksBridge`, only when not a child; `bridges/hooks/index.ts:24` re-exports the two functions; `event-router.ts:1927-1936` calls `registerIdleNotification` after the `session_start` registration and before `session_shutdown` and the settle handler; the typed refusal stays the first `input` listener (`test/index.test.ts:545` `expectIdleClockListeners`, and unit `:1048`). `subagentBus` is the single `createSubagentBus(events)` instance that the HEVT-07 observer and the fork code also use. The artifact files of all seven plans exist (payload, name-verdicts, clock, key filter, glue, witness, stand-in, steps, evidence page). |

**Score:** 15/15 truths verified (0 present, behavior-unverified)

### Required Artifacts

| Artifact | Expected | Status | Details |
| -------- | -------- | ------ | ------- |
| `bridges/hooks/idle-clock.ts` | Clock with `idle`, `held`, `waiting`, `stopped` states | VERIFIED | 108 lines, wired through `idle-notification.ts`; paired with `idle-clock.test.ts` (15 cases) |
| `bridges/hooks/idle-notification.ts` | Four `pi.on` sites, key watch, delay reader, unref timer | VERIFIED | 251 lines; called once by `event-router.ts`; `index.ts` supplies its options |
| `bridges/hooks/terminal-key.ts` | First-key filter | VERIFIED | 65 lines; used by the key watch; `terminal-key.test.ts` |
| `bridges/hooks/payloads/notification.ts` | Six-key stdin | VERIFIED | in the `hook-payload.ts` translator table (line 58) |
| `platform/subagent-bus.ts` | `backgroundRunning`, `onBackgroundIdle` | VERIFIED | 678 lines; 256 limit; fails closed |
| `domain/components/hooks/name-verdicts.ts`, `partition.ts` | Notification mismatch verdict | VERIFIED | one `vm` run, 500 ms |
| `async-rewake/registry.ts` guard | Drops an async Notification answer and wake | VERIFIED | lines 657-668 |
| `features/hook/idle-notification.feature` and steps and witness | 14 scenarios | VERIFIED | steps read in full; each wait ends on a log line, none on a fixed time |
| `docs/research/claude-idle-notification.md`, `docs/hooks-compatibility.md` Notification, `docs/env-vars.md` | Evidence and rules | VERIFIED | see truths 8 to 11 |

### Key Link Verification

| From | To | Via | Status | Details |
| ---- | -- | --- | ------ | ------- |
| `index.ts` | `registerHooksBridge` | `idleNotification` option, child excluded | WIRED | `index.ts:292-300` |
| `event-router.ts` | `registerIdleNotification` | direct call at 1927 | WIRED | before the settle handler |
| `idle-notification.ts` | `subagentBus` | `backgroundRuns.backgroundRunning`, `onBackgroundIdle(clock.backgroundIdle)` | WIRED | bus is the same instance as HEVT-07's |
| `idle-notification.ts` | `collectBucketOutcomes` | `matcherFiresOnCommandName(entry.matcher, "idle_prompt")` | WIRED | outcomes discarded |
| `registry.ts` | exit lanes | `claudeEvent === "Notification"` return before `EXIT_HANDLERS` | WIRED | |
| `partition.ts` | install and info rows | `matcherMismatchedHooks` via `hooks-composition.ts:422`, `ledgerHookReasons`, `distinctMatchers` | WIRED | |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
| -------- | ------------- | ------ | ------------------ | ------ |
| Idle hook stdin | `IDLE_EVENT`, `TranslationContext` | the constant above, the dispatch context's session id, transcript path, and cwd | Yes: the scenario tables show `session`, `cwd`, `CLAUDE_PLUGIN_ROOT`, `CLAUDE_PLUGIN_DATA`, and `CLAUDE_PID` from a real hook process | FLOWING |
| Running list | `running` | `subagent:async-started` and `subagent:async-complete` on Pi's bus | Yes: the stand-in scenarios drive both channels through Pi's real bus | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| -------- | ------- | ------ | ------ |
| Every behavior proof | none run by this verifier | Evidence is the orchestrator's `npm run check` (rc 0, after the second fix pass and the records plan) and the red runs that the summaries record | SKIPPED (a check was running in the worktree) |
| The full check of the final tree | `npm run check` (run by the orchestrator at `a8ac946c`, after this report was written) | rc 0; 2,879 adapter and 257 builtin scenarios passed | PASS |

### Probe Execution

None declared by the plans, and none found for this phase. SKIPPED.

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
| ----------- | ----------- | ----------- | ------ | -------- |
| HEVT-09 | 09-01 to 09-07 | A `Notification` hook whose matcher admits `idle_prompt` runs once after the run has ended and the session has stayed idle for Claude Code's delay; input, a new run, a session switch, and a running background child cancel it; every other type stays unsupported; **[decision]** | SATISFIED (by the accepting branch) | Truths 1 to 15. The checkbox in REQUIREMENTS.md stays open until the orchestrator closes it. The maintainer's review of D-RG9-01 to D-RG9-04 is open. No orphaned requirement is mapped to Phase 9. |

### Anti-Patterns Found

Scanned the nine production files this phase changed or added (`idle-clock.ts`, `idle-notification.ts`, `terminal-key.ts`, `payloads/notification.ts`, `subagent-bus.ts`, `name-verdicts.ts`, `partition.ts`, `registry.ts` guard, `event-router.ts` glue). No `TBD`, `FIXME`, `XXX`, `TODO`, stub return, console call, or direct terminal write. The one `return undefined` in the key listener is the contract (it consumes nothing). `.catch` handlers write one debug line each (NFR-2).

| File | Line | Pattern | Severity | Impact |
| ---- | ---- | ------- | -------- | ------ |
| `.planning/phases/09-idle-notification-hook/09-06-SUMMARY.md` | 103 | cites `idle-notification.feature:27` where the Scenario is at `:28` | Info | A record only; no doc cites `:27` |
| `features/hook/idle-notification.feature` | 263 | The print scenario is a guard, green with and without the mode check and the unref | Info | Recorded in the docs and in `09-VALIDATION.md`; the unit case proves the unref |

### Notes for the Maintainer (not gaps)

- Open decisions: D-RG9-01 to D-RG9-04 and their amendments of 2026-12-19 and 2026-12-20, and the seven accepted risks AR-09-01 to AR-09-07, wait for the maintainer's review. Nothing was marked as accepted by the maintainer.
- Known limit of the amendment: a background run that started before a `/reload`, a session switch, or a restart does not hold the notice, so one notice can run while that run still works (every output is ignored, so the effect is a hook process that starts early). pi-subagents does not announce such a run again, and a `status` request has no reply when pi-subagents is absent. Recorded in the D-RG9-01 row, the compatibility page, and the evidence page, with the reason named as a pi-subagents gap.
- The builtin profile did not run the two audit scenarios by themselves; the orchestrator's full check covers it.

### Human Verification Required

None. The terminal scenarios drive Pi's real terminal through a pty with a shortened delay, read their steps, and wait on log lines, not on time. No judgment needs a person at a real Pi.

### Gaps Summary

No gap. All four roadmap success criteria and the eleven points to check hold at HEAD a8ac946c. The remaining items are the maintainer's review of the autonomous decisions and the seven accepted risks, the recorded limits, and the unit-only proofs that `09-VALIDATION.md` explains.

### Deferrals

None. The one forward link, the skill `Notification` hook note, is already on the Phase 10 Notes line of `.planning/ROADMAP.md`.

---

_Verified: 2026-12-20_
_Verifier: Claude (gsd-verifier)_
