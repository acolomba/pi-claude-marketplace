---
phase: "9"
slug: "idle-notification-hook"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-19"
---

# Phase 9 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (unit, architecture, integration), `@cucumber/cucumber` (behavioral, profiles `adapter` and `builtin`) |
| **Config file** | `package.json` scripts; cucumber profiles in the repo config |
| **Quick run command** | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test path>` (the preload gives every unit run a hermetic Pi home) |
| **Direct coverage of one pair** | `npm run test:coverage:direct -- <test path>` |
| **One scenario** | `npx cucumber-js --profile adapter --format-options '{"colorsEnabled":false}' --name '^<title>$'`, read as passed only when it prints the line `1 scenario (1 passed)` |
| **Scenarios of one feature** | `npm run test:cucumber:profile -- --profile adapter features/hook/idle-notification.feature` |
| **Feature lint** | `npm run check:features` |
| **Full suite command** | `npm run check` |
| **Estimated runtime** | one unit test file: under 30 seconds; one terminal scenario: about 10 seconds or less once Pi's compile cache is warm; the idle notification feature (eleven scenarios): a few minutes; `npm run check`: about 25 minutes on a quiet machine |

---

## Sampling Rate

- **After every task commit:** the task's `<verify>`: the owner test of each changed source file with the quick run command, then its direct coverage; for a task with scenarios, each new scenario by its anchored title; for a docs task, its grep gates, the citation loop, and `pre-commit`
- **After every plan:** `npm run check` on the combined tree (the orchestrator runs it; a task never does). Plan 09-07 changes no build input, so a passing result of the same inputs can stand
- **Before `/gsd-verify-work`:** `npm run check` must be green
- **Max feedback latency:** about 30 seconds for a task whose `<verify>` runs unit tests only; a task with scenarios takes minutes
- **Behavioral shard time (D-CF1-16):** the phase adds five terminal scenarios (about 90 seconds on a local run), one RPC scenario, one print scenario, and four install or info scenarios; the timeout of the components shard is reviewed at the pull request

---

## Per-Task Verification Map

Each row below is one task or one review-fix item. A Task ID is `<plan>-T<task number>`, `FIX<pass>-<finding>`, or `NYQ-G<n>` for a gap that the audit filled. "unit" means `node:test` cases only; "unit + cucumber" names the scenarios by title. Every scenario named below is in `features/hook/idle-notification.feature`. Status at HEAD `cecd4562`.

| Task ID | Requirement | Secure Behavior | Test Type | Automated Command | Status |
|---------|-------------|-----------------|-----------|-------------------|--------|
| 09-01-T1 | HEVT-09 | `Notification` is admitted last with the matcher rule `notification-type`; the payload holds exactly the six keys; a child runs no `Notification` hook; a plugin whose hook matches `idle_prompt` installs with no reason; the tests that used `Notification` as the unsupported event use `PermissionRequest` (D-RG9-02, D-RG9-03) | unit + cucumber | Unit: `test/bridges/hooks/payloads/notification.test.ts` ("sends the common fields, the message, and the notification type", "copies no title, permission mode, effort, model, or prompt id"), `test/domain/components/hook-events.test.ts`, `test/architecture/closed-set-enrollment.test.ts`, `test/architecture/hooks-translators.test.ts`, `test/bridges/hooks/event-router.test.ts` ("child routes Notification by the fifteen-event policy"); scenario "A plugin whose Notification hook matches idle_prompt installs with no reason" | ✅ green |
| 09-01-T2 | HEVT-09 | Info names the plugin available; a `prompt` hook on `Notification` records a type mismatch; the unsupported-event scenarios hold with another event (D-RG9-03) | unit + cucumber | Unit: `test/domain/hooks-resolution.test.ts`, `test/domain/plugin-resolver.test.ts`; scenarios "Info on a plugin whose Notification hook matches idle_prompt names the plugin available", the Outline "Info on a plugin with a hook on an event pi does not support names the event unsupported", "A plugin with an unsupported hook event still runs its supported hooks after a partial install" | ✅ green |
| 09-02-T1 | HEVT-09 | A background run that starts and ends wakes an idle listener once; the factory's bus subscribes to `subagent:async-complete` (D-RG9-01) | unit | `test/platform/subagent-bus.test.ts` ("a background run that starts and ends runs each idle listener once", the completion cases), `test/index.test.ts`, `test/orchestrators/fork/run-fork.test.ts`, `test/edge/command-tool.test.ts` | ✅ green |
| 09-02-T2 | HEVT-09 | The running list dedupes ids, ignores an unknown end and a malformed payload, keeps at most 256 runs and reads as running after a drop, survives a throwing listener (D-RG9-01) | unit | `test/platform/subagent-bus.test.ts` ("after 257 starts drop a run, the end of every run still reads as running and runs no idle listener", "256 starts drop no run", "a run announced twice ends with one completion", "an idle listener that throws writes one debug line") | ✅ green |
| 09-03-T1 | HEVT-09 | A `Notification` matcher that cannot match `idle_prompt` gets `{hook matcher mismatch}` and installs without `--partial`; one vm run with a 500 ms limit judges the name matchers; no matcher, `*`, and a mixed list get no reason (D-RG9-03, D-RG3-02) | unit + cucumber | Unit: `test/domain/components/hooks/name-verdicts.test.ts` ("lists each matcher that can select no name of its list, and no other", "a pattern that never ends leaves the later patterns of every list without a verdict"), `test/domain/components/hooks/partition.test.ts`, `test/orchestrators/plugin/shared.test.ts`; scenario "A plugin whose Notification matcher cannot match idle_prompt installs and reports a hook matcher mismatch" | ✅ green |
| 09-03-T2 | HEVT-09 | `plugin info` shows one note for each distinct event and matcher (D-RG9-03) | unit + cucumber | Unit: `test/orchestrators/plugin/info.test.ts`; scenario "Info on a plugin whose Notification matcher cannot match idle_prompt shows one note for the matcher" | ✅ green |
| 09-03-T3 | HEVT-09 | The answer of a background `Notification` hook reaches no later call, and its exit 2 wakes no model (D-RG9-02) | unit | `test/bridges/hooks/async-rewake/registry.test.ts` ("a plain async Notification hook's answer after ... reaches no call", "an asyncRewake Notification hook that exits 2 shows nothing and wakes nothing") | ✅ green |
| 09-04-T1 | HEVT-09 | A run that ends in the terminal runs the routed `idle_prompt` hook once after the delay; an aborted run, another mode, a child, a stale context, a running background run, `agent_start`, `input`, and `session_shutdown` hold or cancel it; the delay reader gives 60000 outside 1 to 2147483647; the timer is unref'd (D-RG9-01, D-RG9-04) | unit + integration | `test/bridges/hooks/idle-clock.test.ts`, `test/bridges/hooks/idle-notification.test.ts`, `test/bridges/hooks/event-router.test.ts`, `test/index.test.ts`, `test/architecture/hooks-lifecycle.test.ts`, `test/integration/hooks-dispatch-end-to-end.test.ts`, `test/platform/subagent-bus.test.ts`; the user-visible runs are proved by the scenarios of 09-05 | ✅ green |
| 09-04-T2 | HEVT-09 | The first user key cancels; a focus report, mouse report, terminal reply, and key release do not; a paste does; the listener is removed at each stop; no key data is logged (D-RG9-01) | unit + cucumber | `test/bridges/hooks/terminal-key.test.ts`, `test/bridges/hooks/idle-notification.test.ts` ("the first user key cancels the timer, removes the listener, and passes the key on", "a user key writes none of its data to the debug log"); scenario "The first key after a run ends cancels the Notification hook for idle_prompt" | ✅ green |
| 09-05-T1 | HEVT-09 | In Pi's terminal, a run that ends runs the hook once with Claude Code's input, and the witness finds no second run (D-RG9-01, D-RG9-02) | cucumber | scenario "A Notification hook for idle_prompt runs once after a run ends and the terminal stays idle" | ✅ green |
| 09-05-T2 | HEVT-09 | A run that ends in an error runs the hook once; a run stopped with Escape runs none; the first key cancels (D-RG9-01) | cucumber | scenarios "A Notification hook for idle_prompt runs once after a run that ends in an error", "A run that the user stops with Escape runs no Notification hook for idle_prompt", "The first key after a run ends cancels the Notification hook for idle_prompt" | ✅ green |
| 09-05-T3 | HEVT-09 | A background run holds the hook until it ends; RPC mode runs none; a print run exits after its reply (D-RG9-01) | cucumber | scenarios "A Notification hook for idle_prompt waits while a background run runs and runs once after it ends", "A run in pi's RPC mode runs no Notification hook for idle_prompt", "A print run with an idle_prompt Notification hook prints its reply and exits" (renamed after the first fix pass) | ✅ green |
| 09-06-T1 | HEVT-09 | The evidence page holds no machine path; the compatibility page states the behavior, the differences, and the Not-verified points; the env-vars page names the variable (D-RG9-01 to D-RG9-04) | doc gates | grep gates, the citation loop, `pre-commit`; `docs/research/claude-idle-notification.md` and the `PI_CLAUDE_MARKETPLACE_IDLE_NOTIFICATION_DELAY_MS` row of `docs/env-vars.md` exist at HEAD | ✅ green |
| 09-06-T2 | HEVT-09 | The catalog names the `Notification` note in prose; the events and parity research cite D-RG9 (D-RG9-03) | doc gates + unit | grep gates; `test/architecture/catalog-uat/catalog-contract.test.ts`, `catalog-parser.test.ts`, `catalog-wire.test.ts` | ✅ green |
| 09-06-T3 | HEVT-09 | The four comparisons say that the extension runs `idle_prompt` (D-RG9-01) | doc gates | grep gates on the four pages, `pre-commit` | ✅ green |
| 09-07-T1 | HEVT-09 | Four D-RG9 rows in the required form; D-RG9-04 names D-PL8-14 | record gates | grep gates on `.planning/PROJECT.md` and `.planning/ROADMAP.md`, `pre-commit` | ✅ green |
| 09-07-T2 | HEVT-09 | The codebase maps name the events, the new modules, the bus members, and the variable | record gates | grep gates on the three maps, `pre-commit` | ✅ green |
| FIX1-WR-01 | HEVT-09 | An awaited or unawaited workflow child holds the idle notice until its end (D-RG9-01) | unit + cucumber | `test/platform/subagent-bus.test.ts` ("a workflow child that its workflow does not await holds the running list until its end" and its awaited sibling); scenario "A Notification hook for idle_prompt waits while a workflow's child outlives its workflow and runs once after the child ends" | ✅ green |
| FIX1-IN-01 | HEVT-09 | A read of the running runs that throws counts as running, at the run's end and at the fire (NFR-2) | unit | `test/bridges/hooks/idle-notification.test.ts` ("a background run read that throws at a run's end holds the clock", "... at the fire runs no hook") | ✅ green |
| FIX1-IN-02 | HEVT-09 | The no-run proofs of the scenarios are strict: a hook that was due had time to show before the witness line | cucumber | `features/step_definitions/hook/idle-notification.steps.ts` (`assertHookRunWouldShow`, `assertReadBeforeNextDue`), used by every terminal scenario of the feature | ✅ green |
| FIX1-IN-05 | HEVT-09 | A pi-subagents background child gets no idle clock (D-RG9-01) | unit | `test/index.test.ts` ("a factory in a pi-subagents child registers none of the idle clock's four listeners beside the bridge's own"), `test/bridges/hooks/idle-notification.test.ts` ("a run that ends in a pi-subagents child starts no timer") | ✅ green |
| FIX2-WR-03 | HEVT-09 | A background run from before a `/reload` does not hold the notice: a recorded limit, no code (D-RG9-01 as amended) | unit | `test/platform/subagent-bus.test.ts` ("no background run is running before a start": a new bus holds no run); `09-CONTEXT.md` and `docs/hooks-compatibility.md` name the limit | ✅ green |
| FIX2-IN-06 | HEVT-09 | The background scenarios keep wide load margins (a 2000 ms delay, release after 6000 ms) | cucumber | the two background scenarios above; five runs in a row passed in the fix pass | ✅ green |
| NYQ-G1 | HEVT-09 | A `Notification` hook whose matcher names another type (`permission_prompt`) never runs, and a hook for `idle_prompt` of the same plugin runs once (D-RG9-03; roadmap criterion 4) | cucumber | scenario "A Notification hook whose matcher names another notification type does not run beside one for idle_prompt" (filled by this audit) | ✅ green |
| NYQ-G2 | HEVT-09 | What an `idle_prompt` hook prints and exits with (exit 2, a block, a system message, additional context, stderr) starts no model call and shows no text on the terminal (D-RG9-02) | cucumber + unit | scenario "What an idle_prompt Notification hook prints and exits with changes nothing the user or the model sees" (filled by this audit); unit: `test/bridges/hooks/idle-notification.test.ts` ("a hook's block, context, and message reach neither the model nor the user") | ✅ green |

Commands: a unit file runs with `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <file>`; a scenario runs with `npx cucumber-js --profile adapter --format-options '{"colorsEnabled":false}' --name '^<title>$'` and counts as passed only on `1 scenario (1 passed)`; the whole feature with `npm run test:cucumber:profile -- --profile adapter features/hook/idle-notification.feature`.

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Behaviors with no scenario

Each behavior below has unit tests only, or a docs line only. The reason is a limit of Pi or of the harness, a scenario of this phase that already runs the same user-visible path, or an item of the probe's "Not verified" list. Checked against the test files at HEAD `cecd4562`.

| Behavior | Task | Why no scenario | Unit tests |
|----------|------|-----------------|------------|
| The timer is unref'd, so a print run exits on time | 09-04-T1 | The print scenario is a guard: it passes with and without the mode check, because print mode never arms the clock | `test/bridges/hooks/idle-notification.test.ts` ("starts an unref'd timer that fires at the delay and not one millisecond before") |
| JSON mode runs none (proved by this unit case only; no scenario exists for it) | 09-04-T1 | The one-shot json runner of the harness runs a command and exits; the RPC scenario proves the mode check | `test/bridges/hooks/idle-notification.test.ts` ("a run that ends in <mode> mode starts no timer and adds no key listener", each mode other than `tui`) |
| A focus report, a mouse report, a terminal reply, and a key release are not keys; a paste and an unknown sequence are | 09-04-T2 | The key scenario proves one key; each byte class is one branch of a pure filter | `test/bridges/hooks/terminal-key.test.ts` |
| A stale context fires nothing; a fire after the generation went stale, while the session is busy, or on a context whose getter throws after a reload runs no hook | 09-04-T1 | A session switch cancels the clock before a context can go stale, so no scenario can reach it | `test/bridges/hooks/idle-notification.test.ts` ("a fire after the generation went stale runs no hook", "a fire while the session is busy runs no hook", "a fire on a replaced context runs no hook, throws nothing, and writes one debug line") |
| No bus, or no option, arms nothing that waits | 09-04-T1 | The real factory always passes the option and the bus, except in a pi-subagents child | `test/bridges/hooks/idle-notification.test.ts` ("with no idleNotification option the glue registers nothing"), `test/bridges/hooks/event-router.test.ts` |
| A pi-subagents child runs none | 09-04-T1 | The harness types no line in a background child | `test/index.test.ts` ("a factory in a pi-subagents child registers none of the idle clock's four listeners"), `test/bridges/hooks/idle-notification.test.ts` ("a run that ends in a pi-subagents child starts no timer") |
| A background run that never reports its end holds the clock | 09-04-T1 | A scenario would wait for nothing (rule 15); the docs state it | `test/bridges/hooks/idle-clock.test.ts`, `test/bridges/hooks/idle-notification.test.ts` ("a background run that never ends holds the clock and runs no hook") |
| A read of the running runs that throws counts as running | FIX1-IN-01 | The harness stand-in cannot make the bus throw | `test/bridges/hooks/idle-notification.test.ts` (the two NFR-2 cases) |
| The running list keeps 256 runs; the 257th drops one and the bus reads as running for the rest of the load | 09-02-T2 | A scenario would need 257 launches | `test/platform/subagent-bus.test.ts` ("after 257 starts drop a run ...", "256 starts drop no run ...") |
| The delay values other than 1000 and 2000 (empty, `0`, signs, decimals, spaces, over 2147483647) give 60000 | 09-04-T1 | The scenarios set one valid value; the reader is pure | `test/bridges/hooks/idle-notification.test.ts` (`idleNotificationDelayMs`, 12 value rows) |
| An async or asyncRewake `Notification` hook's answer and exit-2 wake are dropped | 09-03-T3 | Not verified in Claude Code (research A3); the harness has no scenario that observes a background hook's wake on this event | `test/bridges/hooks/async-rewake/registry.test.ts` |
| The matcher verdicts run in one `node:vm` context with a 500 ms limit; a pattern that never ends leaves the later patterns without a verdict | 09-03-T1 | A pattern that never ends cannot be published through a scenario without stalling it for the limit | `test/domain/components/hooks/name-verdicts.test.ts` |
| A refused typed line cancels | 09-04-T2 | The typed keys cancel first; the refusal returns `handled` (research A8) | `test/bridges/hooks/idle-notification.test.ts` ("a typed line that the typed refusal handles cancels through its keys, so no hook runs") |
| A submitted line, a new run, `/reload`, a session switch, and quitting cancel | 09-04-T1 | Each is one listener with the same stop as the key, which the key scenario proves | `test/bridges/hooks/idle-notification.test.ts` ("a submitted line from <source> cancels ...", "a session shutdown for <reason> stops the clock ...", "a new run cancels the timer") |
| A background run that started before a `/reload` is not seen | FIX2-WR-03 | A documented limit (D-RG9-01 as amended); a new load starts with an empty running list | `test/platform/subagent-bus.test.ts` ("no background run is running before a start") |
| The clock arms at `agent_settled` before the `StopFailure` hooks | 09-04-T1 | The error scenario proves the run; the order is a fact of the registration | `test/bridges/hooks/event-router.test.ts`, `test/index.test.ts` (the order of the `agent_settled` subscriptions) |
| A key typed while the run is open does not cancel | 09-04-T2 | Not verified in Claude Code; the listener is added only at the arm, so no key listener exists during the run | `test/bridges/hooks/idle-notification.test.ts` ("a terminal run's end adds one key listener", "a new run cancels the timer ...", "<event> removes the key listener") |
| "Exactly once" beyond four delays | 09-05-T1 | Not verified in Claude Code past 18 seconds; the clock fires once by its state machine | `test/bridges/hooks/idle-clock.test.ts` ("a second run end cancels the first timer and starts a new one", "the timer's fire with no background run calls onFire once and leaves the clock idle") |
| No notice before the first prompt | 09-04-T1 | It holds by structure: the clock arms from `agent_settled` only; a scenario would wait for nothing (rule 15) | `test/bridges/hooks/idle-notification.test.ts` ("before the first prompt, session_start and a background run's end start no timer"), `test/bridges/hooks/idle-clock.test.ts` |
| A key, a submitted line, or a new run while a background child holds the clock cancels for that run | 09-04-T1, 09-04-T2 | A held clock has no timer to observe | `test/bridges/hooks/idle-clock.test.ts` ("a cancel while a background run holds the clock ends that run's wait ..."), `test/bridges/hooks/idle-notification.test.ts` |
| The fire checks `backgroundRunning()` again | 09-04-T1 | A run that starts in the last moment of the delay cannot be timed in a scenario | `test/bridges/hooks/idle-clock.test.ts` ("the timer's fire while a background run is announced holds the clock and calls no onFire") |

A workflow child no longer sits in this table: it holds the notice, and the scenario "A Notification hook for idle_prompt waits while a workflow's child outlives its workflow and runs once after the child ends" proves it (FIX1-WR-01). A key that another terminal listener consumes does not cancel: recorded in `docs/hooks-compatibility.md`, not a gap.

---

## Wave 0 Requirements

No task installs a framework. Each item landed with the task that first needed it, and each exists at HEAD:

- [x] `test/bridges/hooks/payloads/notification.test.ts` and `features/hook/idle-notification.feature` (09-01-T1)
- [x] `test/domain/components/hooks/name-verdicts.test.ts` (09-03-T1)
- [x] `test/bridges/hooks/idle-clock.test.ts` and `test/bridges/hooks/idle-notification.test.ts` (09-04-T1)
- [x] `test/bridges/hooks/terminal-key.test.ts` (09-04-T2)
- [x] `features/support/world.ts` `addTuiExtension`, `features/lib/idle-witness.ts`, and `features/step_definitions/hook/idle-notification.steps.ts` (09-05-T1)
- [x] `features/lib/subagent-background-run-stand-in.ts` and the print-mode Then of `features/step_definitions/command.steps.ts` (09-05-T3)
- [x] `docs/research/claude-idle-notification.md`, the evidence page (09-06-T1)

---

## Manual-Only Verifications

None. Every behavior has an automated test, a docs line, or both.

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| (none) | | | |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 30s for unit-only tasks
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** validated 2026-12-20

---

## Validation Audit 2026-12-20

| Metric | Count |
|--------|-------|
| Rows (map) | 25 |
| Covered | 23 (the other two are the rows the audit filled) |
| Partial or missing at the start | 2 |
| Filled by the audit | 2 |
| Escalated | 0 |

Commit audited: `71cd901a`. Tests added: `fbc58418` (NYQ-G1) and `cecd4562` (NYQ-G2). The 446 unit cases of the eight owner files of the phase pass at HEAD. Every named test was checked at HEAD against its title and assertion, after the two fix passes renamed the print scenario and changed the bus, the glue, the factory, the witness, and the steps.

- NYQ-G1 (PARTIAL): a mismatched matcher "never runs" was proved only by a unit case through the glue, and the install and info scenarios show the reason and the note, not the absence of a run. The new scenario installs a `permission_prompt` hook beside an `idle_prompt` hook and finds only the second run. Red: the fire's matcher filter in `bridges/hooks/idle-notification.ts` replaced by `() => true` fails the run table (two runs); source restored (`git diff --quiet -- extensions`). Green on five runs in a row.
- NYQ-G2 (PARTIAL): "the hook's output changes nothing the user or the model sees" was proved only by a unit case. The new scenario uses a script hook that exits 2 with a block, a system message, additional context, and stderr, and two new steps count the scripted model's calls and read the terminal's screen. Red: a `.then` that sends a user message after the run failed the wait (the wake starts a run), and a `.then` that calls `ctx.ui.notify("idle-message-text", "info")` failed "pi's terminal shows none of these texts"; source restored each time. Green on five runs in a row. The screen is read when the witness line comes, which is four delays after the fire.
- Not scenario-covered, by reason: every row of "Behaviors with no scenario" has a named reason and a unit case that exists at HEAD. A hook's answer through `async` or `asyncRewake` is pinned in unit cases only (not verified in Claude Code).
- Caveat (WARNING): the builtin profile was not run for the two new scenarios; the adapter profile ran them. The terminal scenarios load no MCP companion, so the profile does not change their path.
