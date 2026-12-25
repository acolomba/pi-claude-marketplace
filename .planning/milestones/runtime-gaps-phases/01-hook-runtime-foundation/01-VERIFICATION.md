---
phase: 01-hook-runtime-foundation
verified: 2026-12-24T11:40:14Z
status: passed
score: 5/5 must-haves verified
covered_files:
  - ".planning/phases/01-hook-runtime-foundation/01-01-PLAN.md"
  - ".planning/phases/01-hook-runtime-foundation/01-01-SUMMARY.md"
  - ".planning/phases/01-hook-runtime-foundation/01-02-PLAN.md"
  - ".planning/phases/01-hook-runtime-foundation/01-02-SUMMARY.md"
  - ".planning/phases/01-hook-runtime-foundation/01-03-PLAN.md"
  - ".planning/phases/01-hook-runtime-foundation/01-03-SUMMARY.md"
  - ".planning/phases/01-hook-runtime-foundation/01-04-PLAN.md"
  - ".planning/phases/01-hook-runtime-foundation/01-04-SUMMARY.md"
  - ".planning/phases/01-hook-runtime-foundation/01-05-PLAN.md"
  - ".planning/phases/01-hook-runtime-foundation/01-05-SUMMARY.md"
  - ".planning/phases/01-hook-runtime-foundation/01-06-PLAN.md"
  - ".planning/phases/01-hook-runtime-foundation/01-06-SUMMARY.md"
  - ".planning/phases/01-hook-runtime-foundation/01-07-PLAN.md"
  - ".planning/phases/01-hook-runtime-foundation/01-07-SUMMARY.md"
  - ".planning/phases/01-hook-runtime-foundation/01-08-PLAN.md"
  - ".planning/phases/01-hook-runtime-foundation/01-08-SUMMARY.md"
  - ".planning/phases/01-hook-runtime-foundation/01-09-PLAN.md"
  - ".planning/phases/01-hook-runtime-foundation/01-09-SUMMARY.md"
  - ".planning/phases/01-hook-runtime-foundation/01-10-PLAN.md"
  - ".planning/phases/01-hook-runtime-foundation/01-10-SUMMARY.md"
  - ".planning/phases/01-hook-runtime-foundation/01-11-PLAN.md"
  - ".planning/phases/01-hook-runtime-foundation/01-11-SUMMARY.md"
  - "docs/env-vars.md"
  - "docs/hooks-compatibility.md"
  - "docs/research/claude-hook-handler-types.md"
  - "extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/dispatch-agent.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/dispatch-prompt.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/hook-env.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/hook-payload.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-exec.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/settle.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/timeout.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/translation-context.ts"
  - "extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts"
  - "extensions/pi-claude-marketplace/domain/components/hooks/partition.ts"
  - "extensions/pi-claude-marketplace/domain/components/hooks/schema.ts"
  - "extensions/pi-claude-marketplace/domain/hooks-resolution.ts"
  - "extensions/pi-claude-marketplace/domain/skill-hooks-resolution.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/info.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.messaging.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts"
  - "extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts"
  - "features/hook/agent-install.feature"
  - "features/hook/async.feature"
  - "features/hook/handler-types.feature"
  - "features/hook/mcp-tool-install.feature"
  - "features/hook/process.feature"
  - "features/lib/hook-run-tokens.ts"
covered_digest: "v4:sha256:02e4c7b8523a08b7efdd7d24f003bb415f132bf0a612684cb9e50f72f6438f9c"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: passed
  previous_score: 5/5
  gaps_closed: []
  gaps_remaining: []
  regressions: []
---

# Phase 1: Hook Runtime Foundation Verification Report

**Phase Goal:** Every plugin hook runs through one router. The router admits a handler type only on the events where Claude Code 2.1.346 runs it, gives each type Claude Code's default timeout, and returns one decision model for every type. Every hook command also gets the Claude Code variables that have a documented contract.
**Verified:** 2026-12-24 at HEAD cc5382c3
**Status:** passed
**Re-verification:** Yes. The covered files changed after the report of 2026-12-14. There were no earlier gaps.

## Re-verification

**What changed.** Later phases of the milestone edited 18 covered source, document, and feature files since 7d2f0e50 (the commit that wrote the last report). All five handler types now have an executor. The closed table grew from 11 to 15 events. `dispatch.ts`, `info.ts`, `partition.ts`, and `hooks-resolution.ts` changed much, and skill hooks now go through the same resolver and router.

**Traced again.** All five truths and the three goal checks, on the current code.

**Run.**

- Unit tests, under `scripts/isolated-pi-home.mjs`: 1,595 pass, 0 fail (423 for the table, partition, schema, router, timeouts, env, payload, and command lane; 1,107 for the async, HTTP, MCP tool, prompt, agent, dispatch, and settle modules; 65 for skill hooks and the closed reason set).
- Cucumber, adapter profile: 93 scenarios pass (`handler-types`, `process`, and `async` 50; `agent-install` and `mcp-tool-install` 34; 9 named timeout and decision scenarios).
- Two mutations in a copy (`/var/tmp/rg/reverify/1/copy`). Both made the scenarios fail.

**Not run.** No full suite. The logs of the run at 222c0896 show exit 0 for integration, static checks, unpaired tests, and direct coverage, and a passing second cucumber run. `git diff 222c0896 HEAD` for files other than Markdown is empty.

**Note on decisions.** The decisions of this milestone, D-RG1-01 to D-RG1-03 included, were settled autonomously. Most await the maintainer's review. This report does not approve them.

### Second refresh (HEAD 0a9bfbaf)

`git diff bed8b0a9 HEAD` over the covered files shows one change: `docs/research/claude-hook-handler-types.md` now lists three events with their own default timeout, `PostModelSwitch` included. This matches `timeout.ts` and closes the one warning. The source fixes f4480939 and 6303b5e1 change skill and command staging and no covered file.

**Traced again:** the timeout evidence of truth 2. All other truths and results are carried over from the run at bed8b0a9, which the notes above describe. No test was run again. The logs of the full check at ed2064a1 show exit 0 for integration, static checks, unpaired tests, direct coverage, and cucumber (3,460 adapter and 271 builtin scenarios pass). No file other than Markdown changed after ed2064a1.

### Third refresh (HEAD cc5382c3)

`git diff 0a9bfbaf HEAD` over the covered files shows three changes, all from 3dea803b (D-RG17-12). `skill-hooks-resolution.ts` now also reports a skill's `PostModelSwitch` matcher that matches no Claude Code model name, `hooks-resolution.ts` changes one comment, and `docs/hooks-compatibility.md` says the same. The fix only adds to `hookMatcherMismatches`. It does not touch the drop or type-mismatch paths, and the hook stays staged, so truth 1 holds.

**Traced again:** the install reports for skill hooks in truth 1. All other truths and results are carried over. No test was run here. The logs of the full check at cc5382c3 show exit 0 for integration, static checks, unpaired tests, direct coverage, and cucumber (3,464 adapter and 271 builtin scenarios pass).

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | A hook whose type its event does not take installs with that hook named in the install report and in `info`, without `--partial`. A hook whose type this extension does not run installs only with `--partial`, and the plugin reports `{unsupported hooks}`. Neither runs, and no hook disappears without a report (HTYP-01). | VERIFIED | `handler-types.ts` holds `EVENT_HANDLER_TYPES: Record<BucketAEvent, ...>` for 15 events. It matches the table in `docs/research/claude-hook-handler-types.md`. `partition.ts` sends a mismatch to `mismatched` and the rest to `dropped`. `ledgerHookReasons` (`shared.ts:271`) puts the reason on the install, cascade, enable, and apply rows, and `info.ts:1201` writes one note for each mismatched hook, skill hooks included (`skill-hooks-resolution.ts`). The not-yet type now means an `agent` hook on `SubagentStop` or an `mcp_tool` hook under Pi's built-in MCP; both have scenarios that pass. Mutation: with `classifyHandler` answering `not-yet` for a mismatch, 4 of 4 "names the hook type mismatch" scenarios fail. |
| 2 | A `command` hook blocks, adds context, changes tool input, and fails as before. A hook that hangs ends at its own `timeout`, or at Claude Code's default for its type, and the turn goes on (HTYP-02). | VERIFIED | Every executor returns `HookExecResult` through `HandlerExecutor` (`handler-router.ts`). The type defaults in `timeout.ts` are unchanged: 600, 600, 600, 30, 60. Each executor now passes its own type to `resolveTimeoutSeconds` (`dispatch-exec.ts`, `async-rewake/registry.ts`, `http-exec.ts`, `mcp-tool-exec.ts`, `dispatch-prompt.ts`, `dispatch-agent.ts`), which closes the limit that the last report recorded. `timeout.test.ts` passes. The timeout scenarios for HTTP, prompt, agent, and MCP tool hooks and the command timeout row of `failures.feature` pass. |
| 3 | Every hook command sees `CLAUDE_CODE_CHILD_SESSION=1` and `CLAUDE_PID` in the synchronous and the async-rewake lane. Pi's own `process.env` gains neither (HVAR-01). | VERIFIED | `prepareHookEnv` builds a fresh object and sets both after the spreads. `dispatch-exec.ts:193` and `async-rewake/registry.ts` (`prepareAsyncEnv`) are its only callers. No other source file names either variable. Mutation: without the `CLAUDE_CODE_CHILD_SESSION` line, 11 of 11 scenarios of `process.feature` fail. |
| 4 | When the session has a Claude-named effort level, a hook command sees `CLAUDE_EFFORT` equal to the `effort.level` of its stdin. The extension sets `CLAUDE_CODE_SESSION_ATTENDED` for no hook command (D-RG1-01), and `docs/env-vars.md` lists each of the four variables (HVAR-02, HVAR-03). | VERIFIED | Both lanes use one `transCtx` for `buildPayload` and `prepareHookEnv`. With no level, `prepareHookEnv` deletes an inherited `CLAUDE_EFFORT`. No source file sets or removes `CLAUDE_CODE_SESSION_ATTENDED`. `docs/env-vars.md` lines 28-31 and 145-148 list the four variables. The scenarios of `process.feature` pass. D-RG1-01 to D-RG1-03 are in `.planning/PROJECT.md`. |
| 5 | Each user-visible behavior of this phase has a cucumber scenario that fails without the change. | VERIFIED | The scenarios of `handler-types.feature`, `process.feature`, and `async.feature` pass, and the two mutations above fail them. |
| G1 | Goal: every dispatch site reaches the router, and no path spawns a hook process around it. | VERIFIED | `collectBucketOutcomes` and the composite handlers default to `routeHookHandler` (`dispatch.ts:531, 1341, 1636`; `settle.ts:586`). The new callers (model switch, subagent start, observed subagent, idle notification) go through `collectBucketOutcomes`. `index.ts` passes no executor. Only `dispatch-exec.ts` and `async-rewake/registry.ts` spawn a hook process. |
| G2 | Goal: both process lanes build the environment with `prepareHookEnv` and the payload with `buildPayload`. | VERIFIED | One `TRANSLATORS` table, in `hook-payload.ts`, now total over 15 events. The HTTP, MCP tool, prompt, and agent executors call `buildPayload` too. |
| G3 | Goal: the closed table and the per-type records are total at compile time. | VERIFIED | `EVENT_HANDLER_TYPES`, `HANDLER_TYPE_DEFAULT_SECONDS`, `BLOCKING_EVENT_DEFAULT_SECONDS`, `SERVER_CALLS`, `HANDLER_SPECS`, and `TRANSLATORS` are total records. |

**Score:** 5/5 roadmap truths verified (plus 3/3 goal checks). 0 present-but-behavior-unverified.

### Truths that a later decision changed

| Old statement | Current statement | Decision |
| --- | --- | --- |
| This extension runs `command` hooks only. | It runs all five types. `agent` needs pi-subagents and `mcp_tool` needs pi-mcp-adapter. | D-RG11-01, D-RG12-05, D-RG13-01, D-RG14-01 |
| A type that is "not yet" run needs `--partial`. | Only an `agent` hook on `SubagentStop`, an `mcp_tool` hook under Pi's built-in MCP, and an unknown type do. | D-RG13-04, D-RG14-04 |
| A hook that does not run is named at install and in `info`. | Some skips happen at run time and write only a debug line: an agent hook in a background child, and an `mcp_tool` hook on `SessionStart` at launch. A missing companion shows as `{requires pi-subagents}` or `{requires pi-mcp-adapter}` on the row. | D-RG13-04, D-RG14-04, D-RG14-05 |
| Only `UserPromptSubmit` and `SessionEnd` lower the default timeout. | `PostModelSwitch` also defaults to 30 seconds. An `agent` hook keeps 60 seconds on `UserPromptSubmit`. A `prompt` or `agent` hook gets at least 1 second. | D-RG11-04, D-RG12-01, D-RG13-02 |

### Required Artifacts

`verify.artifacts` passes for 9 of 11 plans. It reports "Missing pattern: hook type mismatch" for two files. Both are a refactor and not a loss.

| Artifact | Status | Details |
| --- | --- | --- |
| `orchestrators/plugin/install-flow-ledger.ts` | VERIFIED | The literal moved into `ledgerHookReasons`, which line 496 calls. The install scenarios pass. |
| `orchestrators/plugin/install-cascade.messaging.ts` | VERIFIED | Line 252 calls `ledgerHookReasons(member)`. The dependency scenario passes. |
| All other declared artifacts | VERIFIED | Exist, pass the substance check, and are wired (see truths). |

### Key Link Verification

| From | To | Status | Details |
| --- | --- | --- | --- |
| `dispatch.ts`, `settle.ts` | `handler-router.ts` | WIRED | Default executor and dedupe key. |
| `handler-router.ts` | the five executors | WIRED | `HANDLER_SPECS`. |
| `dispatch-exec.ts`, `async-rewake/registry.ts` | `hook-env.ts`, `hook-payload.ts` | WIRED | Calls traced. |
| `partition.ts` | `handler-types.ts` | WIRED | `classifyHandler`. |
| `hooks-resolution.ts`, `skill-hooks-resolution.ts` | `hookTypeMismatches` | WIRED | Read by the rows and `info`. |
| `apply.ts` | each member row | WIRED | `installedRowDegradation(member)` at line 922. |

### Data-Flow Trace (Level 4)

| Data | Source | Status |
| --- | --- | --- |
| `CLAUDE_EFFORT` | `buildTranslationContext` from Pi's thinking level, the same object as the stdin `effort` | FLOWING |
| `CLAUDE_PID` | `process.pid` | FLOWING |
| `{hook type mismatch}` on rows and in `info` | the partition, through the resolver | FLOWING |

### Probe Execution

SKIPPED. The phase declares no probe.

### Requirements Coverage

| Requirement | Status | Evidence | "Closing states" row |
| --- | --- | --- | --- |
| HTYP-01 | SATISFIED | Truth 1, G1, G3 | State 1 holds. The row cites the mismatch scenarios only. The "does not run" half is proven by `agent-install.feature` and `mcp-tool-install.feature`. |
| HTYP-02 | SATISFIED | Truth 2 | State 1 holds for the decision model and for a hang that ends at its timeout. The default values are pinned by `timeout.test.ts`, not by a scenario. |
| HVAR-01 | SATISFIED | Truth 3 | State 1 holds. |
| HVAR-02 | SATISFIED | Truth 4 | State 1 holds. |
| HVAR-03 | SATISFIED | Truth 4 | State 2 holds (D-RG1-01). |

### Open leftovers from review and security

None of the three blocks the phase goal.

| ID | Still holds? | Evidence | Blocks? |
| --- | --- | --- | --- |
| IN-01 (reinstall row and import's install row show no `{hook type mismatch}`) | Yes | `reinstalledRowFromOutcome` (`reinstall.messaging.ts`) builds its reasons from the current-copy, malformed, dropped, and stale signals only. The non-enable branch of `installedRow` (`import/execute.ts:748`) carries only the promoted reason. | No. `info` names the hook, the hook never runs, and `docs/hooks-compatibility.md:726` names both rows. Import's row is the one install report that lacks the name, so success criterion 1 has this recorded exception. It waits for the maintainer. |
| IN-06 (no scenario pins which Pi's pid a hook gets) | Yes | `projectPiPid` (`features/lib/hook-run-tokens.ts:104`) accepts any pid in `startedPis()`, which includes the run's Pi. | No. `prepareHookEnv` sets `String(process.pid)`, and `hook-env.test.ts` asserts that value. |
| T-01-22 (info note, low severity) | Yes, as written | `dropUnusableGroup` (`partition.ts`) records a mismatch under a matcher that failed the matcher rules, so the clause "the matcher passed the matcher rules" is false. The matcher can now also come from a skill's hooks. The note still holds no path or command of the user: `hookTypeMismatchText` quotes the plugin's own matcher and escapes control characters. | No. It is below the `high` gate. The maintainer can accept it or drop the clause. |

### Anti-Patterns Found

None. The stale sentence about default timeouts in `docs/research/claude-hook-handler-types.md` is corrected. No `TBD`, `FIXME`, `XXX`, `TODO`, or `HACK` is in the covered source files.

### Human Verification Required

None.

### Gaps Summary

No gaps. The goal holds at HEAD cc5382c3.

---

_Verified: 2026-12-24_
_Verifier: Claude (gsd-verifier)_
