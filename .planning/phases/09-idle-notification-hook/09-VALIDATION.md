---
phase: "9"
slug: "idle-notification-hook"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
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

Each row below is one task. A Task ID is `<plan>-T<task number>`; each task's `<verify>` holds its exact commands. Plans 09-01 and 09-02 share wave 1, and every other plan runs in its own wave, in sequence, one executor at a time. "unit" means `node:test` cases only; "unit + cucumber" names the scenarios by title.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 09-01-T1 | 09-01 | 1 | HEVT-09 | T-09-01, T-09-02, T-09-03 | `Notification` is admitted last, with the matcher rule `notification-type`; the payload holds exactly `session_id`, `transcript_path`, `cwd`, `hook_event_name`, `message`, and `notification_type`; a child runs no `Notification` hook; a plugin whose hook matches `idle_prompt` installs with no reason; the tests that used `Notification` as the unsupported event use another one, with no weaker assertion (D-RG9-02, D-RG9-03) | unit + cucumber | Unit: `test/bridges/hooks/payloads/notification.test.ts`, `test/bridges/hooks/hook-payload.test.ts`, `test/domain/components/hook-events.test.ts`, `test/architecture/closed-set-enrollment.test.ts`, `test/architecture/hooks-translators.test.ts`, `test/bridges/hooks/event-router.test.ts`, and the other owner tests of the changed rows; scenario "A plugin whose Notification hook matches idle_prompt installs with no reason" | ❌ W0 (`notification.test.ts`, `features/hook/idle-notification.feature`) | ⬜ pending |
| 09-01-T2 | 09-01 | 1 | HEVT-09 | T-09-04 | Info names the plugin available; a `prompt` hook on `Notification` records a type mismatch and stays supported; the unsupported-event scenarios hold with another event (D-RG9-03) | unit + cucumber | Unit: `test/domain/hooks-resolution.test.ts`, `test/domain/plugin-resolver.test.ts`; scenarios "Info on a plugin whose Notification hook matches idle_prompt names the plugin available", the Outline "Info on a plugin with a hook on an event pi does not support names the event unsupported" (three examples), "A plugin with an unsupported hook event still runs its supported hooks after a partial install" | ✅ | ⬜ pending |
| 09-02-T1 | 09-02 | 1 | HEVT-09 | T-09-05, T-09-07 | A background run that starts and ends wakes an idle listener once; the factory's bus subscribes to `subagent:async-complete` (D-RG9-01) | unit | `test/platform/subagent-bus.test.ts`, `test/index.test.ts`, `test/orchestrators/fork/run-fork.test.ts`, `test/edge/command-tool.test.ts` | ✅ | ⬜ pending |
| 09-02-T2 | 09-02 | 1 | HEVT-09 | T-09-05, T-09-06, T-09-07 | The running list dedupes ids, ignores an unknown end and a malformed payload, keeps at most 256 runs and reads as running for the rest of the load after a drop, survives a listener that throws, and leaves out a workflow child (D-RG9-01) | unit | `test/platform/subagent-bus.test.ts` (the `D-RG9-01: ` cases), then its direct coverage | ✅ | ⬜ pending |
| 09-03-T1 | 09-03 | 2 | HEVT-09 | T-09-09, T-09-10 | A `Notification` matcher that cannot match `idle_prompt` gets `{hook matcher mismatch}` and installs without `--partial`; one vm run with a 500 ms limit judges the name matchers of both events; no matcher, `*`, a mixed list, and a selecting pattern get no reason; an invalid pattern gets it (D-RG9-03, D-RG3-02) | unit + cucumber | Unit: `test/domain/components/hooks/name-verdicts.test.ts`, `claude-model-names.test.ts`, `partition.test.ts`, `test/orchestrators/plugin/shared.test.ts`, and the resolver and install owners; scenario "A plugin whose Notification matcher cannot match idle_prompt installs and reports a hook matcher mismatch" | ❌ W0 (`name-verdicts.test.ts`) | ⬜ pending |
| 09-03-T2 | 09-03 | 2 | HEVT-09 | T-09-10 | `plugin info` shows one note for each distinct event and matcher, with the `Notification` text (D-RG9-03) | unit + cucumber | Unit: `test/orchestrators/plugin/info.test.ts`; scenario "Info on a plugin whose Notification matcher cannot match idle_prompt shows one note for the matcher" | ✅ | ⬜ pending |
| 09-03-T3 | 09-03 | 2 | HEVT-09 | T-09-08 | The answer of a background `Notification` hook reaches no later call, and its exit 2 wakes no model (D-RG9-02) | unit | `test/bridges/hooks/async-rewake/registry.test.ts` (two `D-RG9-02: ` cases) | ✅ | ⬜ pending |
| 09-04-T1 | 09-04 | 3 | HEVT-09 | T-09-13 to T-09-17 | A run that ends in the terminal runs the routed `idle_prompt` hook once after the delay; an aborted run, another mode, a child, a stale context, a running background run, `agent_start`, `input`, and `session_shutdown` hold or cancel it; the delay reader gives 60000 for any value outside 1 to 2147483647; the timer is unref'd; the bridge's `pi.on` count stays 17 and the option adds 4 (D-RG9-01, D-RG9-04) | unit + integration | `test/bridges/hooks/idle-clock.test.ts`, `test/bridges/hooks/idle-notification.test.ts`, `test/bridges/hooks/event-router.test.ts`, `test/bridges/hooks/index.test.ts`, `test/index.test.ts`, `test/architecture/hooks-lifecycle.test.ts`, `test/integration/hooks-dispatch-end-to-end.test.ts`, `test/platform/subagent-bus.test.ts` | ❌ W0 (`idle-clock.test.ts`, `idle-notification.test.ts`) | ⬜ pending |
| 09-04-T2 | 09-04 | 3 | HEVT-09 | T-09-11, T-09-12 | The first user key cancels; a focus report, a mouse report, a terminal reply, and a key release do not; a paste does; the listener is removed at the key, at a cancel, and at the fire; no key data is logged; a refused typed line cancels through its keys (D-RG9-01) | unit | `test/bridges/hooks/terminal-key.test.ts`, `test/bridges/hooks/idle-notification.test.ts`, `test/index.test.ts` | ❌ W0 (`terminal-key.test.ts`) | ⬜ pending |
| 09-05-T1 | 09-05 | 4 | HEVT-09 | T-09-18, T-09-19 | In Pi's terminal with a delay of 1000 ms, a run that ends runs the hook once with Claude Code's input, and the witness, four delays after the end, finds no second run (D-RG9-01, D-RG9-02) | cucumber | scenario "A Notification hook for idle_prompt runs once after a run ends and the terminal stays idle"; `check:features`, typecheck, lint, fallow | ❌ W0 (`features/lib/idle-witness.ts`, the step module) | ⬜ pending |
| 09-05-T2 | 09-05 | 4 | HEVT-09 | T-09-19 | A run that ends in an error runs the hook once; a run stopped with Escape runs none; the first key after the run cancels it (D-RG9-01) | cucumber | scenarios "A Notification hook for idle_prompt runs once after a run that ends in an error", "A run that the user stops with Escape runs no Notification hook for idle_prompt", "The first key after a run ends cancels the Notification hook for idle_prompt" | ❌ W0 (the steps) | ⬜ pending |
| 09-05-T3 | 09-05 | 4 | HEVT-09 | T-09-18, T-09-19 | A background run holds the hook until it ends; RPC mode runs none; a print run exits after its reply (a guard) (D-RG9-01) | cucumber | scenarios "A Notification hook for idle_prompt waits while a background run runs and runs once after it ends", "A run in pi's RPC mode runs no Notification hook for idle_prompt", "A print run with an idle_prompt Notification hook exits after its reply, because the idle clock never keeps pi alive"; the profile run of `features/hook/idle-notification.feature`; the citation loop | ❌ W0 (`features/lib/subagent-background-run-stand-in.ts`) | ⬜ pending |
| 09-06-T1 | 09-06 | 5 | HEVT-09 | T-09-20, T-09-21 | The evidence page holds no machine path; the compatibility page states the behavior, the differences, the other types as Pi gaps, and the Not-verified points, with citations that resolve; the env-vars page names the variable (D-RG9-01 to D-RG9-04) | doc gates | grep gates on the three pages, the citation loop, `pre-commit` | ❌ W0 (`docs/research/claude-idle-notification.md`) | ⬜ pending |
| 09-06-T2 | 09-06 | 5 | HEVT-09 | T-09-21 | The catalog names the `Notification` note in prose and no catalog block changes; the events and parity research cite D-RG9 (D-RG9-03) | doc gates + unit | grep gates; `test/architecture/catalog-uat/catalog-contract.test.ts`, `catalog-parser.test.ts`, `catalog-wire.test.ts`; `pre-commit` | ✅ | ⬜ pending |
| 09-06-T3 | 09-06 | 5 | HEVT-09 | T-09-21 | The four comparisons say that the extension runs `idle_prompt` (D-RG9-01) | doc gates | grep gates on the four pages, `pre-commit` | ✅ | ⬜ pending |
| 09-07-T1 | 09-07 | 6 | HEVT-09 | T-09-22 | Four D-RG9 rows in the required form; D-RG9-04 names D-PL8-14; the Phase 10 note names `idle_prompt` (D-RG9-01 to D-RG9-04) | record gates | grep gates on `.planning/PROJECT.md` and `.planning/ROADMAP.md`, `pre-commit` | ✅ | ⬜ pending |
| 09-07-T2 | 09-07 | 6 | HEVT-09 | T-09-22, T-09-23 | The codebase maps name the 15 events, the new modules, the bus members, and the variable, and no longer name the removed verdict function | record gates | grep gates on the three maps, `pre-commit`; after the SUMMARY, the two HEVT-09 counts of `.planning/REQUIREMENTS.md` | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Behaviors with no scenario

Each behavior below has unit tests only, or a docs line only. The reason is a limit of Pi or of the harness, a scenario of this phase that already runs the same user-visible path, or an item of the probe's "Not verified" list.

| Behavior | Task | Why no scenario | Unit tests |
|----------|------|-----------------|------------|
| The timer is unref'd, so a print run exits on time | 09-04-T1 | The print scenario is a guard: it passes with and without the mode check, because the timer never keeps Pi alive | `test/bridges/hooks/idle-notification.test.ts` (the unref case) |
| JSON mode runs none | 09-04-T1 | The one-shot json runner of the harness runs a command and exits; the RPC scenario proves the mode check | `test/bridges/hooks/idle-notification.test.ts` (each mode other than `tui`) |
| A focus report, a mouse report, a terminal reply, and a key release are not keys; a paste is | 09-04-T2 | The key scenario proves one key; each byte class is one branch of a pure filter | `test/bridges/hooks/terminal-key.test.ts` |
| A stale context fires nothing | 09-04-T1 | A session switch cancels the clock before a context can go stale, so no scenario can reach it | `test/bridges/hooks/idle-notification.test.ts` |
| No bus, or no option, arms nothing that waits | 09-04-T1 | The real factory always passes the option and the bus | `test/bridges/hooks/idle-notification.test.ts`, `test/bridges/hooks/event-router.test.ts` |
| A background run that never reports its end holds the clock | 09-04-T1 | A scenario would wait for nothing (rule 15); the docs state it | `test/bridges/hooks/idle-clock.test.ts` |
| The delay values other than 1000 and 2000 (empty, `0`, signs, decimals, spaces, over 2147483647) give 60000 | 09-04-T1 | The scenarios set one valid value; the reader is pure | `test/bridges/hooks/idle-notification.test.ts` (the reader cases) |
| An async or asyncRewake `Notification` hook's answer and exit-2 wake are dropped | 09-03-T3 | Not verified in Claude Code (research A3); pinned in unit cases only | `test/bridges/hooks/async-rewake/registry.test.ts` |
| A refused typed line cancels | 09-04-T2 | The typed keys cancel first; the refusal returns `handled` (research A8) | `test/bridges/hooks/idle-notification.test.ts` |
| A submitted line, a new run, `/reload`, a session switch, and quitting cancel | 09-04-T1 | Each is one listener with the same stop as the key, which the key scenario proves | `test/bridges/hooks/idle-notification.test.ts` |
| A background run that started before a `/reload` is not seen | 09-02-T1 | A documented difference (research A6); a new load starts with an empty running list | `test/platform/subagent-bus.test.ts` (a new bus holds no run) |
| The clock arms at `agent_settled` before the `StopFailure` hooks | 09-04-T1 | The error scenario proves the run; the order is a fact of the registration | `test/bridges/hooks/event-router.test.ts`, `test/index.test.ts` (the order of the `agent_settled` subscriptions) |
| A key typed while the run is open does not cancel | 09-04-T2 | Not verified in Claude Code; the listener is added only at the arm | `test/bridges/hooks/idle-notification.test.ts` |
| "Exactly once" beyond four delays | 09-05-T1 | Not verified in Claude Code past 18 seconds; the clock fires once by its state machine | `test/bridges/hooks/idle-clock.test.ts` |
| A workflow child is left out of the running list | 09-02-T2 | The stand-in emits plain background runs only; pi-subagents may report a workflow child's end to the workflow alone | `test/platform/subagent-bus.test.ts` |
| A pi-subagents child runs none | 09-04-T1 | The harness types no line in a background child | `test/bridges/hooks/idle-notification.test.ts` |
| No notice before the first prompt | 09-04-T1 | It holds by structure: the clock arms from `agent_settled` only, which follows a run; a scenario would wait for nothing (rule 15) | `test/bridges/hooks/idle-notification.test.ts` (no timer before a run ended, also at a background child's end), `test/bridges/hooks/idle-clock.test.ts` (constructing starts no timer; `backgroundIdle()` from idle does nothing) |
| A key, a submitted line, or a new run while a background child holds the clock cancels for that run | 09-04-T1, 09-04-T2 | The key scenario proves the cancel of a waiting clock; a held clock has no timer to observe | `test/bridges/hooks/idle-clock.test.ts` (cancel from held, then `backgroundIdle()`), `test/bridges/hooks/idle-notification.test.ts` |
| The fire checks `backgroundRunning()` again | 09-04-T1 | A run that starts in the last moment of the delay cannot be timed in a scenario | `test/bridges/hooks/idle-notification.test.ts` |

---

## Wave 0 Requirements

No task installs a framework. Each item lands with the task that first needs it, in the same commit as its consumer:

- [ ] `test/bridges/hooks/payloads/notification.test.ts` and `features/hook/idle-notification.feature` (09-01-T1)
- [ ] `test/domain/components/hooks/name-verdicts.test.ts` (09-03-T1)
- [ ] `test/bridges/hooks/idle-clock.test.ts` and `test/bridges/hooks/idle-notification.test.ts` (09-04-T1)
- [ ] `test/bridges/hooks/terminal-key.test.ts` (09-04-T2)
- [ ] `features/support/world.ts` `addTuiExtension`, `features/lib/idle-witness.ts`, and `features/step_definitions/hook/idle-notification.steps.ts` (09-05-T1)
- [ ] `features/lib/subagent-background-run-stand-in.ts` and the print-mode Then of `features/step_definitions/command.steps.ts` (09-05-T3)
- [ ] `docs/research/claude-idle-notification.md`, the evidence page (09-06-T1)

---

## Manual-Only Verifications

None. Every behavior has an automated test, a docs line, or both.

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| (none) | | | |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s for unit-only tasks
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
