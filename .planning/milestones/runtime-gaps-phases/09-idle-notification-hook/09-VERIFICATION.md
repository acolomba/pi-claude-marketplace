---
phase: 09-idle-notification-hook
verified: 2026-12-24T11:39:51Z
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
  - extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/name-verdicts.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/partition.ts
  - extensions/pi-claude-marketplace/domain/skill-hooks.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts
  - extensions/pi-claude-marketplace/platform/subagent-bus.ts
  - features/hook/http-sessions.feature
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
covered_digest: "v4:sha256:725954c2534e31a8a6f066623087a50fb1caf78019c422514f395c5a9d8cdedb"
re_verification:
  previous_status: passed
  previous_score: 15/15
  gaps_closed: []
  gaps_remaining: []
  regressions: []
---

# Phase 9: Idle Notification Hook Verification Report

**Phase Goal:** If the maintainer accepts it, a `Notification` hook whose matcher admits `idle_prompt` runs once after a run has ended and the session has stayed idle for Claude Code's delay.
**Verified:** 2026-12-24, HEAD cc5382c3, branch features/runtime-gaps
**Status:** passed
**Re-verification:** Yes. Later phases of the milestone edited covered files after the report of 2026-12-20.

## Re-verification

**What changed** (diff from 30d78b9f, the commit that last wrote the report, to HEAD):

- Unchanged: `idle-notification.ts`, `idle-clock.ts`, `terminal-key.ts`, and the evidence page `claude-idle-notification.md`.
- Handler types: `http` hooks (D-RG11-01) and `mcp_tool` hooks (D-RG14-01, D-RG14-05) now run on `Notification`. Before, they gave `{unsupported hooks}`.
- Skill hooks (D-RG10): a skill's `Notification` hook never runs (D-RG10-03), with a new scenario at `idle-notification.feature:332`.
- `event-router.ts`: skill hook routing, the MCP tool hook start runs, the shared-scope-root guard. `index.ts`: the same wiring, moved lines.
- `subagent-bus.ts`: the structured delegation for agent hooks. The running-run list is not in the diff.
- `registry.ts`: `spawnAndRegister` now reports whether the hook started. The `Notification` guard is as before.
- `wire-protocol.ts`: one function is now exported.

**Traced again:** truth 6 (output ignored) for the new `http` and `mcp_tool` types, truths 9 and 14 (types and scenarios), truth 15 (wiring and registration order), and the skill-hook exclusion. For the other truths, the code and tests are where the report says, with new line numbers.

**Run by this verifier, all exit 0:**

- Nine unit files (`idle-clock`, `idle-notification`, `terminal-key`, `payloads/notification`, `async-rewake/registry`, `subagent-bus`, `name-verdicts`, `partition`, `handler-types`): 502 passed.
- `test/index.test.ts`: 74 passed.
- `http-exec` and `mcp-tool-exec` tests: 211 passed.
- Cucumber, adapter profile: all of `features/hook/idle-notification.feature`, 15 of 15; `features/hook/http-sessions.feature` "The plugin sends the idle notification while its skill stays silent", 1 of 1.

**Not run here:** the full gates. The orchestrator's logs at 222c0896 show exit 0 for integration, static checks, unpaired tests, and direct coverage, and a second cucumber run with 3,459 adapter and 271 builtin scenarios passed. Later commits changed documents only.

Decision status: D-RG9-01 to D-RG9-04 were settled autonomously and wait for the maintainer's review. The roadmap goal starts "If the maintainer accepts it". The autonomous run built the accepting branch. That is a note, not an approval, and not a gap of this phase.

### Refresh at cc5382c3

One fix (3dea803b, `10-REPORTING-FIX.md`) came after the check at bed8b0a9. It reports a skill's `PostModelSwitch` matcher mismatch and a skill's need for pi-subagents. In the covered files, `name-verdicts.ts` changed only in comments, and `hooks-compatibility.md` changed five lines.

- **Traced again:** truth 7 (matcher report) and the `Notification` sentence about the shared time limit. A plugin's own `Notification` and `PostModelSwitch` matchers still go through `matcherMismatchedHooks` in one run (`hooks-composition.ts:422`). The new call in `skill-hooks-resolution.ts` passes only `PostModelSwitch` groups, and `skill-hooks.ts` still excludes `Notification`. So a skill adds no `Notification` reason or note. Truth 7 holds.
- **Carried over:** the other 14 truths, with their evidence and the runs listed above.
- **Full check at cc5382c3** (orchestrator's logs, read, not re-run): integration, unpaired tests, static checks, direct coverage, and cucumber exit 0, with 3,464 adapter and 271 builtin scenarios. This verifier ran no test for this refresh.

No code line of a covered file moved since bed8b0a9, so the line numbers in this report still apply.

## Goal Achievement

### Observable Truths

| #   | Truth | Status | Evidence |
| --- | ----- | ------ | -------- |
| 1   | SC1: the decision is recorded with an ID, and HEVT-09 closes in one of the three states | VERIFIED | `.planning/PROJECT.md` rows D-RG9-01 to D-RG9-04 (lines 3080-3083). REQUIREMENTS.md closing row: HEVT-09 state 1. Its three named scenarios exist and passed here. |
| 2   | (check 1) A hook whose matcher admits `idle_prompt` runs exactly once, a fixed delay after a run ends in the terminal, after a failed run too, with the stdin of D-RG9-02 | VERIFIED | `idle-notification.ts` arms at `agent_settled` (`armsOn`), `idle-clock.ts` starts one timer, `runIdleHooks` calls `collectBucketOutcomes` with the matcher filter for `idle_prompt`. Scenarios `idle-notification.feature:110`, `:132`, `:280` passed. Unit files of the clock, glue, and payload passed. |
| 3   | (check 2, cancels) The first key after the run's end, a submitted line, a new run, `/reload`, a session switch, and shutdown each cancel the wait | VERIFIED | `keyWatch` plus `pi.on("agent_start")`, `pi.on("input")`, and `session_shutdown`. Scenario `:174` passed. `idle-notification.test.ts` and `terminal-key.test.ts` passed, with the typed-refusal case at `:1050`. |
| 4   | (check 2, does not arm) A run the user stopped, a session before its first prompt, RPC, JSON, and print mode, and a pi-subagents child arm nothing | VERIFIED | `armsOn`; `CHILD_EVENT_POLICY.Notification` is `suppress` (`event-router.ts:238`); `index.ts:334-347` passes `idleNotification` only outside a child. Scenarios `:154`, `:246` passed. `test/index.test.ts:3628` (child factory registers none of the four listeners) passed. |
| 5   | (check 3) A background run and a workflow's child hold the clock; the full delay starts after the last one ends; the fail-closed paths hold | VERIFIED | `subagent-bus.ts:149-182` keeps each announced run; `backgroundRunning()` is `lostRunningRun \|\| running.length > 0`; `MAX_RUN_IDS = 256`. Scenarios `:194`, `:220` passed. Bus, clock, and glue unit tests passed. |
| 6   | (check 4) Every output of the hook is ignored on the waiting lane and on the background lane, exit 2 and `asyncRewake` included | VERIFIED | `runIdleHooks` discards the outcomes of every handler type and calls no notice function. Hook notices come only from the settle, event adapter, dispatch fold, and subagent-start paths, none on the idle path. `http-exec.ts` returns `noop` for `Notification` (`observeOnly`), and `ended-result.ts` never blocks it on a failed request. `async-rewake/registry.ts:675-681` drops an async answer and wake. Scenario `:303` passed (a command hook). `registry.test.ts:564`, `:611` passed. |
| 7   | (check 5) Matcher rule of D-RG9-03: which matchers get no reason, which get `{hook matcher mismatch}`, installs without `--partial`, and what `info` shows | VERIFIED | `MATCHER_RULES.Notification = "notification-type"` (`hook-events.ts:208`), `matcherFiresOnCommandName`, `name-verdicts.ts`, `matcherMismatchedHooks` (`partition.ts:239`), `hookMatcherMismatchText` (`shared.ts:233`), `distinctMatchers` (`info.ts:1225`). Scenarios `:10`, `:28`, `:54`, `:73` passed. `partition.test.ts` and `name-verdicts.test.ts` passed. |
| 8   | (check 6) The delay variable: bounds, default, read once at load, its row in `docs/env-vars.md` | VERIFIED | `idleNotificationDelayMs`; read once in the factory (`index.ts`); table cases in `idle-notification.test.ts` passed. `docs/env-vars.md:363-371`. |
| 9   | (check 7) Every other notification type is listed as unsupported with a named gap | VERIFIED | `docs/hooks-compatibility.md`, section "Notification" (line 480 on), lists the 13 other types with "Reason: Pi gap". The event table row (line 113) says the same. The extension raises only `IDLE_NOTIFICATION_TYPE`. |
| 10  | (check 8) Docs state each difference from Claude Code with a reason, list the unverified points, hold no machine path, and cite only `Scenario` lines | VERIFIED | The section lists differences and six unverified points. It now says that `command` and `http` hooks run and that `mcp_tool` runs under pi-mcp-adapter, and it moves the skill case to its own sentence (D-RG10-03). No machine path in the section or the evidence page. The cited lines `:10, :54, :73, :110, :132, :154, :174, :194, :220, :246, :263, :332` are all `Scenario:` lines. |
| 11  | (check 9) The remaining limits are recorded for the user and in a decision row or an accepted risk | VERIFIED | The "limits apply to background runs" list and the key limits are in the section; the D-RG9-01 row and `09-SECURITY.md` (AR-09-01 to AR-09-07) hold them. |
| 12  | (check 10) The roadmap note "every timer is `unref()`ed, so a print run does not exit late" | VERIFIED | The unit case at `idle-notification.test.ts:1097` proves the unref and passed. The print scenario `:263` passed; it guards the exit only, as the docs say. |
| 13  | (check 11) The Phase 10 note in the roadmap about a skill's own `Notification` hook exists | VERIFIED | The Phase 10 Notes line of `.planning/ROADMAP.md` holds it. Phase 10 then built it: `domain/skill-hooks.ts:58` excludes `Notification`, and scenario `:332` passed. |
| 14  | SC4: every other type stays unsupported; each accepted behavior has a cucumber scenario that fails without the change | VERIFIED | 15 scenarios passed. The red runs are those that `09-05-SUMMARY.md` and `09-VALIDATION.md` record; this verifier did not repeat them. The behaviors with no distinguishing scenario keep their unit cases, as `09-VALIDATION.md` explains. |
| 15  | Wiring: the bridge's factory option, the router call, the registration order, and the bus reach production code | VERIFIED | `index.ts:334-347`; `event-router.ts:2091` calls `registerIdleNotification` before the bridge's `session_shutdown` (2101) and `agent_settled` (2273) sites; `test/index.test.ts` passed. |

**Score:** 15/15 truths verified (0 present, behavior-unverified)

### Truths that a later decision changed

| Old statement | Current statement | Decision |
| ------------- | ----------------- | -------- |
| Only `command` hooks run on `Notification`; `http` and `mcp_tool` give `{unsupported hooks}` | `command`, `http`, and (under pi-mcp-adapter) `mcp_tool` hooks run. `prompt` and `agent` still give `{hook type mismatch}` | D-RG11-01, D-RG14-01, D-RG14-05 |
| A skill's `Notification` hook was a note for Phase 10 | A skill's `Notification` hook never runs | D-RG10-03 |

The phase's own contract (every output ignored, one run after the delay) holds for the new types. An `http` hook on the idle path has a terminal scenario. An `mcp_tool` hook on `Notification` has unit cases only (`mcp-tool-exec.test.ts`); no terminal scenario sends one from the idle clock.

### Required Artifacts

| Artifact | Expected | Status | Details |
| -------- | -------- | ------ | ------- |
| `bridges/hooks/idle-clock.ts` | Clock with `idle`, `held`, `waiting`, `stopped` states | VERIFIED | unchanged |
| `bridges/hooks/idle-notification.ts` | Four `pi.on` sites, key watch, delay reader, unref timer | VERIFIED | unchanged; called once by `event-router.ts` |
| `bridges/hooks/terminal-key.ts` | First-key filter | VERIFIED | unchanged |
| `bridges/hooks/payloads/notification.ts` | Six-key stdin | VERIFIED | unit test passed |
| `platform/subagent-bus.ts` | `backgroundRunning`, `onBackgroundIdle` | VERIFIED | 256 limit; fails closed |
| `domain/components/hooks/name-verdicts.ts`, `partition.ts` | Notification mismatch verdict | VERIFIED | unit tests passed |
| `async-rewake/registry.ts` guard | Drops an async Notification answer and wake | VERIFIED | lines 675-681 |
| `features/hook/idle-notification.feature`, steps, witness | Terminal proofs | VERIFIED | 15 scenarios passed |
| Docs (`claude-idle-notification.md`, `hooks-compatibility.md`, `env-vars.md`) | Evidence and rules | VERIFIED | see truths 8 to 11 |

### Key Link Verification

| From | To | Via | Status | Details |
| ---- | -- | --- | ------ | ------- |
| `index.ts` | `registerHooksBridge` | `idleNotification` option, child excluded | WIRED | `index.ts:334-347` |
| `event-router.ts` | `registerIdleNotification` | direct call at 2091 | WIRED | before the settle handler |
| `idle-notification.ts` | `subagentBus` | `backgroundRunning`, `onBackgroundIdle` | WIRED | scenarios `:194`, `:220` |
| `idle-notification.ts` | `collectBucketOutcomes` | matcher filter for `idle_prompt` | WIRED | default executor is `routeHookHandler`; outcomes discarded |
| `registry.ts` | exit lanes | `claudeEvent === "Notification"` returns before `EXIT_HANDLERS` | WIRED | |
| `partition.ts` | install and info rows | `matcherMismatchedHooks` via `hooks-composition.ts:422` | WIRED | |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
| -------- | ------------- | ------ | ------------------ | ------ |
| Idle hook stdin | `IDLE_EVENT`, translation context | the constant and the dispatch context | Yes: the scenario tables show the values from a real hook process and a real HTTP request | FLOWING |
| Running list | `running` | `subagent:async-started` and `subagent:async-complete` on Pi's bus | Yes: the stand-in scenarios drive both channels | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| -------- | ------- | ------ | ------ |
| Clock, glue, keys, payload, registry guard, bus, matcher verdicts, handler table | `node --test` on the nine named files | 502 passed | PASS |
| Factory wiring | `node --test test/index.test.ts` | 74 passed | PASS |
| `http` and `mcp_tool` executors | `node --test` on the two named files | 211 passed | PASS |
| Terminal behavior of the phase | `test:cucumber:profile --profile adapter features/hook/idle-notification.feature` | 15 of 15 | PASS |
| `http` idle notification from a real terminal | same profile, `http-sessions.feature`, one scenario by name | 1 of 1 | PASS |

### Probe Execution

None declared by the plans, and none found for this phase. SKIPPED.

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
| ----------- | ----------- | ----------- | ------ | -------- |
| HEVT-09 | 09-01 to 09-07 | A `Notification` hook whose matcher admits `idle_prompt` runs once after the run has ended and the session has stayed idle for Claude Code's delay; input, a new run, a session switch, and a running background child cancel it; every other type stays unsupported; **[decision]** | SATISFIED | Truths 1 to 15. The evidence supports the closing row (state 1, D-RG9-01 to D-RG9-04). No orphaned requirement is mapped to Phase 9. |

### Anti-Patterns Found

No `TBD`, `FIXME`, or `XXX` finding in the unchanged idle modules that the report of 2026-12-20 scanned. The items below are record defects.

| File | Line | Pattern | Severity | Impact |
| ---- | ---- | ------- | -------- | ------ |
| `.planning/PROJECT.md` | 3081 | The D-RG9-02 row still says that only `command` runs and that `http` and `mcp_tool` give `{unsupported hooks}`; no "amended by" note names D-RG11 or D-RG14 | Info | The user docs are correct; the decision row is out of date |
| `.planning/PROJECT.md`, `09-CONTEXT.md` | 3081 | Cite D-RG1-01 for the handler types; D-RG1-01 is about `CLAUDE_CODE_SESSION_ATTENDED` | Info | Wrong ID in a record |

### Notes for the Maintainer (not gaps)

- Open decisions: D-RG9-01 to D-RG9-04 and their amendments, and the seven accepted risks AR-09-01 to AR-09-07, wait for the maintainer's review. Nothing was marked as accepted by the maintainer. The later decisions D-RG10, D-RG11, and D-RG14 are in the same state.
- Known limit: a background run that started before a `/reload`, a session switch, or a restart does not hold the notice (D-RG9-01, pi-subagents gap).

### Human Verification Required

None. The terminal scenarios drive Pi's real terminal through a pty with a shortened delay and wait on log lines.

### Gaps Summary

No gap. The four roadmap success criteria and HEVT-09 hold at HEAD cc5382c3.

---

_Verified: 2026-12-24T11:39:51Z_
_Verifier: Claude (gsd-verifier)_
