---
phase: 01-hook-runtime-foundation
verified: 2026-12-14T23:59:59Z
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
  - "extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/hook-env.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/hook-payload.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/timeout.ts"
  - "extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts"
  - "extensions/pi-claude-marketplace/domain/components/hooks/partition.ts"
  - "extensions/pi-claude-marketplace/domain/components/hooks/schema.ts"
  - "extensions/pi-claude-marketplace/domain/hooks-resolution.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/info.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts"
  - "extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts"
  - "features/hook/handler-types.feature"
  - "features/hook/process.feature"
covered_digest: "v4:sha256:e1da1c9fd5ba496e0e6db63e7c6c650211cf678ea50beab362c20634efb93621"
behavior_unverified: 0
overrides_applied: 0
---

# Phase 1: Hook Runtime Foundation Verification Report

**Phase Goal:** Every plugin hook runs through one router. The router admits a handler type only on the events where Claude Code 2.1.346 runs it, gives each type Claude Code's default timeout, and returns one decision model for every type. Every hook command also gets the Claude Code variables that have a documented contract.
**Verified:** 2026-12-14
**Status:** passed
**Re-verification:** No -- initial verification (code at HEAD 486a7c8c, after two review passes and two fix passes)

## Goal Achievement

### Observable Truths

The five ROADMAP success criteria are the contract. The goal sentence adds three more checks, which the table folds into the criteria (marked "goal").

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | A hook whose type its event does not take installs with that hook named in the install report and in `info`, without `--partial`. A hook whose type this extension does not run yet installs only with `--partial`, and the plugin reports `{unsupported hooks}`. Neither runs, and no hook disappears without a report (HTYP-01). | VERIFIED | `domain/components/hooks/handler-types.ts` holds the closed table `EVENT_HANDLER_TYPES: Record<BucketAEvent, ...>` and `classifyHandler` with the four results (`runs`, `not-yet`, `type-mismatch`, `unknown-type`). I compared the table cell by cell with `docs/research/claude-hook-handler-types.md`: `SessionStart` takes `command` and `mcp_tool`; `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `Stop`, `UserPromptExpansion` take all five; `PreCompact`, `PostCompact`, `SessionEnd`, `StopFailure` take `command`, `http`, `mcp_tool`. All 11 events match. `partition.ts` sends a mismatch to `mismatched` and a not-yet type to `dropped`. `schema.ts` makes a known type without its required field malformed. A `{hook type mismatch}` reason exists in `shared/notification-types.ts` and is carried by the install, cascade, apply, enable, import-enable, update, and convergence rows (grep of `hookTypeMismatch` in `install-outcome.ts`, `enable-disable.ts`, `update-swap.ts`, `update-row.ts`, `reconcile/notify.ts`, `import/execute.ts`). `info` names each mismatched hook (`info.ts:1136` via `hookTypeMismatchText`). Scenarios in `features/hook/handler-types.feature` pass (7). I also ran a throwaway scenario for an `http` hook on `PreToolUse` (a not-yet type): `info` reported `plugin status partially-available` with `plugin reasons unsupported hooks`. I deleted the file; the tree is clean. |
| 2 | A `command` hook blocks, adds context, changes tool input, and fails as before. A hook that hangs ends at its own `timeout`, or at Claude Code's default for its type, and the turn goes on (HTYP-02). | VERIFIED | One decision model: `routeHookHandler` and `HandlerExecutor` return the existing `HookExecResult`. `command` goes to `dispatchHookExec` unchanged (`HANDLER_SPECS.command`). The default per type in `bridges/hooks/timeout.ts` is `command` 600, `http` 600, `mcp_tool` 600, `prompt` 30, `agent` 60, which matches the evidence file. The order is declared timeout, then the turn-blocking event default (`UserPromptSubmit` 30, `SessionEnd` 1.5 capped), then the type default. Both lanes call `resolveTimeoutSeconds` (`dispatch-exec.ts:285`, `async-rewake/registry.ts:239`). Both pass `handlerType: "command"`, which is right while only `command` runs. 460 unit tests across the router, timeout, env, payload, partition, schema, exec, and registry modules pass (I ran them under the isolated home). The existing command-hook scenarios in `features/hook/` still pass (the full gate was green on 09f3ea18). |
| 3 | Every hook command sees `CLAUDE_CODE_CHILD_SESSION=1` and `CLAUDE_PID` in the synchronous and the async-rewake lane. Pi's own `process.env` gains neither (HVAR-01). | VERIFIED | `hook-env.ts::prepareHookEnv` builds a fresh object and sets `CLAUDE_CODE_CHILD_SESSION: "1"` and `CLAUDE_PID: String(process.pid)` after the `process.env` spread and the session env. No other source file names either variable, so `process.env` is never written. Both lanes call it: `dispatch-exec.ts:192` and `async-rewake/registry.ts:974` (`prepareAsyncEnv` adds only the pi-only marker). Mutation check: I removed the `CLAUDE_CODE_CHILD_SESSION` line, ran `features/hook/process.feature` under the adapter profile, and 11 of 11 scenarios failed. I restored the file with `git checkout`. |
| 4 | When the session has a Claude-named effort level, a hook command sees `CLAUDE_EFFORT` equal to the `effort.level` of its stdin. The extension sets `CLAUDE_CODE_SESSION_ATTENDED` for no hook command (D-RG1-01), and `docs/env-vars.md` lists each of the four variables (HVAR-02, HVAR-03). | VERIFIED | `prepareHookEnv` sets `CLAUDE_EFFORT` from `transCtx.effort.level` and deletes an inherited one when `effort` is absent. The stdin payload translators read `ctx.effort` from the same `TranslationContext` (`payloads/pre-tool-use.ts:59` and the others), so the two values share one source. No extension file names `CLAUDE_CODE_SESSION_ATTENDED`, so it is neither set nor removed. `docs/env-vars.md` has a row for each of the four variables in the hook table (lines 139-142) and in the Claude-Code-parity tables (lines 28-31, 72-74), with D-RG1-01 and D-RG1-03 as the reasons. The scenarios "A hook command gets the session effort level and keeps an inherited attended flag" and "...under the thinking level minimal gets no effort variable" pass. `.planning/PROJECT.md` has rows D-RG1-01, D-RG1-02, and D-RG1-03 (lines 2824-2826). |
| 5 | Each user-visible behavior of this phase has a cucumber scenario that fails without the change. | VERIFIED | `features/hook/handler-types.feature` pins the mismatch on install, `info`, apply's dependency rows, a matcher-unusable group, and a command hook running beside a left-out prompt hook. `features/hook/process.feature` pins the effort and attended-flag rows. The whole-runs tables of 22 hook features carry the two variables through the `{pi pid}` token. Plan-level scenarios exist for the enable, update, import, and apply rows (`features/plugin/enable.feature:144`, `update.feature:37`, `import.feature:602`). I ran 41 scenarios (`handler-types`, `process`, `async` features): 41 passed. The mutation above shows the variables scenarios fail without the change. The full gate (`npm run check`, adapter 2,605 and builtin 249 scenarios) is recorded green on 09f3ea18, and `git diff 09f3ea18 HEAD` for non-Markdown files is empty. |
| G1 | Goal: every dispatch site reaches the router, and no path spawns a hook process around it. | VERIFIED | The three bucket runners and the settle runner in `dispatch.ts` and `settle.ts` default their `executor` to `routeHookHandler` (`dispatch.ts:298, 1017, 1308`; `settle.ts` threads an optional `executor` to the same default). All `runHooks` call sites (`dispatch.ts:301, 489, 1170, 1415`) call that executor. `handler-router.ts` is the only importer of `dispatch-exec.ts`, and `dispatch-exec.ts` is the only importer of `spawnAndRegister` (the async-rewake spawn). The only other `spawn(` in the extension tree are `platform/process-run.ts` and `platform/prompt-shell.ts`, which are not hook runners. A hook of a non-runnable type that reached `routeHookHandler` gives a debug line and `noop`. |
| G2 | Goal: both lanes build the environment with `prepareHookEnv` and the payload with `buildPayload`. | VERIFIED | `dispatch-exec.ts:189,192` and `async-rewake/registry.ts:343,974` call `buildPayload` and `prepareHookEnv`. `TRANSLATORS` exists once, in `hook-payload.ts:39`; the second copy in `registry.ts` is gone (grep returns one hit). A drift-guard test pins whole-env parity (`docs/env-vars.md:121`). |
| G3 | Goal: the closed table and the per-type records are total at compile time. | VERIFIED | `EVENT_HANDLER_TYPES: Record<BucketAEvent, ...>`, `BLOCKING_EVENT_DEFAULT_SECONDS: Record<BucketAEvent, ...>`, `HANDLER_TYPE_DEFAULT_SECONDS: Record<ClaudeHandlerType, ...>`, and `HANDLER_SPECS: Record<RunnableHandlerType, HandlerSpec>` are total records, so a new event or type is a compile error until it has an entry. `RUNNABLE_HANDLER_TYPES = ["command"]`, so a later phase adds one executor and one table entry, as the ROADMAP Notes say. The Notes list what the phase does not build (the `{ok, reason}` reader, an exported JSON-answer reader, the shared abort contract). None of these is in the code, and none is a must-have. |

**Score:** 5/5 roadmap truths verified (plus 3/3 goal checks). 0 present-but-behavior-unverified.

### Required Artifacts

`verify.artifacts` returned `all_passed: true` for all 11 plans (every declared artifact exists and passes its substance check). Wiring (Level 3) is below.

| Artifact | Expected | Status | Details |
| --- | --- | --- | --- |
| `bridges/hooks/handler-router.ts` | One router and dedupe key per type | VERIFIED | Imported by `dispatch.ts`; both `routeHookHandler` and `hookDedupeKey` are used (`dispatch.ts:233, 298`). |
| `domain/components/hooks/handler-types.ts` | Closed (event, type) table | VERIFIED | Used by `partition.ts`, `schema.ts` (types), `timeout.ts`, `handler-router.ts`. |
| `bridges/hooks/timeout.ts` | Per-type default timeouts | VERIFIED | Both lanes call it. |
| `bridges/hooks/hook-env.ts` | One environment builder | VERIFIED | Both lanes call it. |
| `bridges/hooks/hook-payload.ts` | One payload builder | VERIFIED | Both lanes call it. |
| `domain/components/hooks/partition.ts`, `schema.ts` | Three-list partition, required fields | VERIFIED | `hooks-resolution.ts` reads `mismatched`; schema covers `command`, `http`, `mcp_tool`, `prompt`, `agent`. |
| `shared/notification-types.ts` and the catalog | `hook type mismatch` reason | VERIFIED | In the closed set; catalog contract test passes. |
| `docs/env-vars.md`, `docs/hooks-compatibility.md`, `docs/research/claude-hook-handler-types.md`, `.planning/PROJECT.md` D-RG1-01..03, `.planning/BACKLOG.md` HOOKENV-01 | Records | VERIFIED | Content read and cross-checked with the code. |

### Key Link Verification

`verify.key-links` reports `false` for most links with "Target not referenced in source". That is a tool limit: it searches the source for the full target path, and these files import each other by relative specifier (`./hook-env.ts`). I traced each link by hand.

| From | To | Via | Status | Details |
| --- | --- | --- | --- | --- |
| `dispatch.ts` | `handler-router.ts` | default executor, dedupe key | WIRED | `dispatch.ts:81` import; used at 233, 298, 1017, 1308. |
| `handler-router.ts` | `dispatch-exec.ts` | `HANDLER_SPECS.command.execute` | WIRED | `handler-router.ts:20, 58`. |
| `dispatch-exec.ts` | `hook-env.ts`, `hook-payload.ts` | `prepareHookEnv`, `buildPayload` | WIRED | `dispatch-exec.ts:83, 85, 189, 192`. |
| `async-rewake/registry.ts` | `hook-env.ts`, `hook-payload.ts` | same | WIRED | `registry.ts:68, 70, 343, 974`. |
| `partition.ts` | `handler-types.ts` | `classifyHandler` | WIRED | Used in `partitionHandlers` and `dropUnusableGroup`. |
| `hooks-resolution.ts` | `partition.ts` result | `mismatched` to `hookTypeMismatches` | WIRED | `hooks-resolution.ts:67, 227-228`. |
| `install-outcome.ts` | `resolver-types.ts` | `ledgerDegradationSignals` reads `hookTypeMismatches` | WIRED | `install-outcome.ts:1865-1868`. |
| `enable-disable.ts`, `update-swap.ts`, `import/execute.ts`, `reconcile/notify.ts`, `update-row.ts` | the reason on their rows | `hookTypeMismatch` signal | WIRED | Greps above; scenarios pass. |
| `info.ts` | `shared.ts` | `hookTypeMismatchText` | WIRED | `info.ts:148, 1136`. |
| `apply.ts` | each member row | `installedRowDegradation(member)` | WIRED | Fixed by 4f6aa1d9; unit case and scenario cover it. |

### Data-Flow Trace (Level 4)

| Artifact | Data variable | Source | Produces real data | Status |
| --- | --- | --- | --- | --- |
| `prepareHookEnv` | `CLAUDE_EFFORT` | `transCtx.effort` from `ctx.thinkingLevel` through `hookEffortLevel` | Yes, the same value goes to the stdin `effort` | FLOWING |
| `prepareHookEnv` | `CLAUDE_PID` | `process.pid` | Yes | FLOWING |
| Install and `info` rows | `hookTypeMismatch` | `partitionHooks` of the staged hooks file, through the resolver | Yes, shown in scenarios | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Table, router, timeouts, env, payload, partition, schema, exec, rewake registry, run-token architecture test | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <10 test files>` | 460 tests, 460 pass | PASS |
| Handler-type, process, and async scenarios | `npm run test:cucumber:profile -- --profile adapter features/hook/handler-types.feature features/hook/process.feature features/hook/async.feature` | 41 scenarios passed, 599 steps passed | PASS |
| The variables scenarios fail without the change | Remove the `CLAUDE_CODE_CHILD_SESSION` line, run `features/hook/process.feature` | 11 of 11 scenarios failed; file restored | PASS (mutation killed) |
| Not-yet type is reported | Throwaway scenario: `http` hook on `PreToolUse`, then `info` | `partially-available`, `unsupported hooks` | PASS (file deleted) |

### Probe Execution

Step 7c: SKIPPED. The phase declares no probe scripts (`scripts/*/tests/probe-*.sh` does not exist).

### Requirements Coverage

Every ID in the PLAN frontmatter appears in REQUIREMENTS.md and maps to Phase 1 in its traceability table. No requirement mapped to Phase 1 is missing from the plans, so there are no orphans.

| Requirement | Source plans | Description | Status | Evidence |
| --- | --- | --- | --- | --- |
| HTYP-01 | 01-02 to 01-08, 01-11 | A closed (event, type) table follows Claude Code 2.1.346. A mismatched or not-yet hook is reported at install and in `info`, and never runs or vanishes in silence. | SATISFIED | Truth 1, G1, G3. |
| HTYP-02 | 01-05 | Every type returns its result through the `command` decision model, and has Claude Code's default timeout. A hang ends at its timeout. | SATISFIED | Truth 2. The phase leaves the non-command executors to Phases 11 to 14 (ROADMAP Notes). The model is the single `HookExecResult`, and the timeout table covers all five types. |
| HVAR-01 | 01-01 | `CLAUDE_CODE_CHILD_SESSION=1` and `CLAUDE_PID` in both lanes, never on `process.env`. | SATISFIED | Truth 3. |
| HVAR-02 | 01-01, 01-10 | `CLAUDE_EFFORT` equals the stdin `effort.level`. | SATISFIED | Truth 4. |
| HVAR-03 | 01-09, 01-10 | `CLAUDE_CODE_SESSION_ATTENDED` stays unset by a recorded decision. `docs/env-vars.md` lists the four variables. | SATISFIED | Truth 4. D-RG1-01 is in PROJECT.md. |

### Anti-Patterns Found

None. A search of every extension, feature, doc, and test file that the phase changed finds no `TBD`, `FIXME`, `XXX`, `TODO`, or `HACK`. The static gate (`npm run check`: typecheck, ESLint, fallow, Prettier, source/test pairing, unit, integration, cucumber, 100% direct coverage) is recorded green on 09f3ea18, and no non-Markdown file changed after it.

### Known Limits (recorded, not gaps)

Each of these is a recorded limit. None breaks a must-have or a requirement sentence.

- The reinstall row and import's install row carry no `{hook type mismatch}` (review IN-01). `docs/hooks-compatibility.md` names both rows. HTYP-01 requires the report "at install and in `info`", and the install, enable, update, apply, and cascade rows and `info` carry it.
- `info` on an installed git-source plugin whose cached files resolve `partially-available` names no hook, and `info` lists the event of a mismatched hook on its `hooks:` line. Both are recorded.
- Bash tool commands do not get the three variables. This is a Pi gap (D-RG1-03, D-RG-02). HVAR-01 and HVAR-02 say "every hook command", and Bash tool commands are not hook commands.
- No scenario pins `CLAUDE_PID` in a pi-subagents child (IN-06). The unit test pins `process.pid`.
- Both timeout call sites pass `handlerType: "command"`. This is correct while only `command` runs. A later phase that adds an executor must pass the entry's type. The table already holds every type's default.
- No cucumber scenario of this phase uses a not-yet type (such as `http`) on its own. The behavior predates the phase (a non-command handler was dropped before it) and the partition unit tests cover it. My throwaway scenario confirmed the result.
- The log at `/tmp/claude-1000/s/146450685420/scratchpad/phase1-gate-check.log` shows the final cucumber counts and the merged coverage record. Its tail has no explicit exit status line. I relied on the orchestrator's statement of exit 0 and on the log's last step, "Merged LCOV", which runs only after every earlier check passes. I did not re-run the full gate, as instructed.

### Human Verification Required

None. Every must-have has automated evidence. D-RG1-01 to D-RG1-03 and the D-RG1-02 treatment of unknown types are marked "settled autonomously, pending the maintainer's review" in `.planning/PROJECT.md`. That is a review of decisions the maintainer can make at any time. It is not a check this phase needs to pass.

### Gaps Summary

No gaps. The goal holds in the code at HEAD: one router that every dispatch site reaches, a closed (event, type) table that matches the evidence file, Claude Code's default timeouts per type, one decision model, and the three hook variables on both lanes with the attended flag left alone and documented.

---

_Verified: 2026-12-14_
_Verifier: Claude (gsd-verifier)_
