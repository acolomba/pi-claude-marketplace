---
phase: 01-hook-runtime-foundation
reviewed: 2026-12-14T21:52:36Z
depth: standard
files_reviewed: 47
files_reviewed_list:
  - extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-env.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-payload.ts
  - extensions/pi-claude-marketplace/bridges/hooks/settle.ts
  - extensions/pi-claude-marketplace/bridges/hooks/timeout.ts
  - extensions/pi-claude-marketplace/domain/components/hooks.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/partition.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/schema.ts
  - extensions/pi-claude-marketplace/domain/hooks-resolution.ts
  - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
  - extensions/pi-claude-marketplace/domain/resolver-types.ts
  - extensions/pi-claude-marketplace/orchestrators/import/execute.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-dependency-ledger.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-row.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/notify.ts
  - extensions/pi-claude-marketplace/orchestrators/types.ts
  - extensions/pi-claude-marketplace/shared/notification-types.ts
  - extensions/pi-claude-marketplace/shared/notification-wire.ts
  - extensions/pi-claude-marketplace/shared/notify-reasons.ts
  - features/lib/hook-files.ts
  - features/lib/hook-run-tokens.ts
  - features/lib/pi-one-shot.ts
  - features/lib/pi-process.ts
  - features/lib/pi-tui.ts
  - features/lib/subagent-hook-session.ts
  - features/step_definitions/hook/runs.steps.ts
  - features/step_definitions/hook/tool-use.steps.ts
  - features/step_definitions/model.steps.ts
  - features/step_definitions/plugin/subagent-hooks.steps.ts
  - features/support/world.ts
  - features/hook/handler-types.feature
  - features/hook/process.feature
findings:
  critical: 0
  warning: 1
  info: 6
  total: 7
  necessity: 0
status: issues_found
---

# Phase 1: Code Review Report

**Reviewed:** 2026-12-14T21:52:36Z
**Depth:** standard
**Files Reviewed:** 47
**Status:** issues_found

## Structural Findings (fallow)

The fallow pre-pass (`FALLOW-normalized.json`) reports verdict `warn` with 0 dead-code issues, 0 clone groups, and 69 complexity findings. All 69 come from `--max-crap 30`. This project switches CRAP off on purpose (`maxCrap: 0` in `.fallowrc.json`), and `npm run fallow` passes on this tree. No structural finding is carried into this review.

## Summary

I reviewed the phase's change in each of the 47 files (`git diff 45baef43 HEAD`) and the code it touches.

The core of the phase holds up:

- The (event, handler type) table in `handler-types.ts` matches the evidence file cell by cell, including `http` on `SessionStart` (mismatch) and `mcp_tool` on `SessionStart` (not yet).
- Command-hook behavior does not change. `routeHookHandler` passes the same five arguments to `dispatchHookExec`. The async branch stays inside that executor. `hookDedupeKey` gives the old `hookIdentity` key byte for byte, and `resolveTimeoutSeconds` gives 600 s again for `command`.
- `buildPayload` is the old sync-lane function moved unchanged, and the async lane now calls the same translator table. The stdin bytes are the same, and the only addition on the async lane is the WR-03 debug probe.
- `prepareHookEnv` sets the three variables after the session env and after `extra`, and removes an inherited `CLAUDE_EFFORT` when there is no level. `process.env` is not touched.
- `resolutionFor` and `materializableViewFor` spread the resolution, so `hookTypeMismatches` survives the MCP-implementation view.

One finding is a real loss of the new signal: on `apply`'s dependency install, each cascade member already carries its own `hookTypeMismatch`, but the row reads only the root's. The other findings are Info. They cover two documented carrier gaps, an upstream claim in a code comment that the evidence does not support, an ordering corner in the partition, a helper whose doc comment is false, and test-harness strength.

## Warnings

### WR-01: `apply`'s dependency install drops each non-root member's `{hook type mismatch}` (and `{orphan rewake}`)

**File:** `extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts:864-873`
**Issue:** `installMissingDependency` returns `result.members`, and each member is a `CascadeMemberOutcome` that already holds its own `hookTypeMismatch`, `orphanRewake`, and `degradedKinds` (`install-cascade.ts:1267` spreads `ledgerDegradationSignals(summary)` per member). The row builder ignores those member fields. It spreads `installedRowDegradation(result)`, which is the root's run, and only when `member.key === rootKey`. So when `apply` installs a missing dependency whose closure has a second plugin with a `prompt` hook on `SessionStart`, that plugin's row is a clean `(installed)`. The same plugin installed by `/claude:plugin install` gets `{hook type mismatch}` on its cascade member row (`install-cascade.messaging.ts:254`). The CONTEXT names `apply` rows as carriers. The 01-06 and 01-07 summaries record this as "root row only" and leave it because `{orphan rewake}` behaves the same way. That old behavior is the same defect, and the data to fix both is already on the member.
**Fix:** Read each member's own signals. The root member's signals are the root run's signals, so the root row does not change:

```ts
// apply.ts, inside the `for (const member of result.members)` push
...installedRowDegradation(member),
// and drop the root-gated `...(member.key === rootKey && installedRowDegradation(result))`
```

Add a unit case in `test/orchestrators/reconcile/apply.test.ts` with a two-member closure where only the non-root member has a mismatch.

## Info

### IN-01: The reinstall row and import's install row never show `{hook type mismatch}`

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/reinstall.messaging.ts:199-226`, `extensions/pi-claude-marketplace/orchestrators/import/execute.ts:765-780`
**Issue:** `reinstalledRowFromOutcome` builds its reasons from current copy, malformed, dropped, and stale only. The non-enable branch of import's `installedRow` carries no ledger signal. A reinstall re-stages the hooks through `commitUpdateHooks`, which writes the debug line (`update-swap.ts:1155`), but the user-visible row stays clean. Both gaps are recorded (01-07 summary, Questionable decision 4; 01-09 summary, item 5) and the documents name them. They are listed here because the phase's intent is that a mismatch is reported on the row of the command that stages the plugin.
**Fix:** When the maintainer takes it up, carry `hookTypeMismatch` on `ReinstallReinstalledOutcome` from the re-resolved candidate, as `swapPluginUpdate` does (`update-swap.ts:1747`), and push `ledgerHookReasons(outcome)` ahead of `malformed`. Carry `ledgerDegradationSignals` on import's install outcome the same way.

### IN-02: A code comment states an upstream refusal that the evidence does not show

**File:** `extensions/pi-claude-marketplace/domain/components/hooks/schema.ts:38-40`
**Issue:** The comment says "Claude Code rejects a hooks file whose entry of a known handler type lacks the type's required field." The evidence file says the opposite is not ruled out. Line 84 says "A string does not show whether a field is required, so the required list rests on the document", and the document lists required fields but does not say the file is refused. Line 103 cites a changelog entry where a malformed hooks entry no longer invalidates the whole `settings.json`. The 01-09 summary (item 4) says "the refusal is documented, not observed." The effect is real. An `http`, `mcp_tool`, `prompt`, or `agent` handler that lacks its field used to be dropped (`partially-available`, installable with `--partial`). It now makes the plugin `unavailable`, and an update to such a version fails (see `handler-types.feature:36-61`). The behavior is a recorded decision (CONTEXT, "Settled after the phase research"). Only the comment's wording is wrong.
**Fix:** Reword the comment to state the project's decision rather than an upstream fact. For example: "HTYP-01: a handler of a known type without its documented required field makes the hooks file malformed (the plugin is `unavailable`), as a `command` handler without `command` already does."

### IN-03: A mismatched-only group under an unusable matcher still makes the plugin `partially-available`

**File:** `extensions/pi-claude-marketplace/domain/components/hooks/partition.ts:119-129`
**Issue:** `partitionGroups` checks the matcher before it classifies the handlers. A group whose only handlers are type mismatches, under a matcher that the bridge cannot use, is recorded as a dropped `group`. That adds `{unsupported hooks}` and requires `--partial`, although Claude Code never runs the hook (D-RG1-02: such a hook "does not make the plugin partially available"). I confirmed this with a direct call. `{"PreCompact":[{"matcher":"nightly","hooks":[{"type":"prompt","prompt":"x"}]}]}` gives `dropped: [{kind:"group",cond:"closed-set"}]` and `mismatched: []`. The same `prompt` handler under `"manual"` gives a mismatch only. This is a corner case, because the pre-existing closed-set rule already asks `--partial` for command hooks that Claude Code would never fire.
**Fix:** If the maintainer wants D-RG1-02 to win here, drop the group only when it has at least one handler that is not a type mismatch. Record the mismatched handlers either way.

### IN-04: `ledgerHookReasons` says the update row uses it, but the update row does not; the reason order is spelled in six places

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts:213-224`
**Issue:** The doc comment says "The enable and update rows read them here so the order cannot drift between the verbs." `update-row.ts:148-149` does not import it. It spells the two tokens inline, as `install-flow-ledger.ts:483-491`, `install-cascade.messaging.ts:250-256`, and `reconcile/notify.ts:999-1000` and `1127-1128` do. Only the two enable rows (`enable-disable.ts`, `reconcile/notify.ts` `enabledRowFromOutcome`) use the helper. The 01-07 summary explains why `update-row.ts` was skipped (its leaf-import rule), so the comment is simply out of date. So the helper does not guarantee the order its comment promises.
**Fix:** Change the comment to "The two enable rows read them here", or use the helper at the other sites that already import from `shared.ts` (`install-cascade.messaging.ts`, `reconcile/notify.ts`).

### IN-05: `routeHookHandler`'s test seam is typed as the command executor, and its runnable check repeats the one in `handler-types.ts`

**File:** `extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts:61-63, 80`
**Issue:** The `executors` parameter is `Record<RunnableHandlerType, typeof dispatchHookExec>`. That type includes the command lane's sixth `deps: SpawnDeps` parameter, so the first non-command type (Phases 11 to 14) has to change this type, and `HandlerSpec.execute` already declares the right one (`HandlerExecutor`). `isRunnable` repeats `RUNNABLE_HANDLER_TYPES.some(...)` from `handler-types.ts:70`.
**Fix:** Type the seam as `Readonly<Record<RunnableHandlerType, HandlerExecutor>>`. Optionally make `handler-types.ts` the one owner of the runnable check. This adds an export, so it should land with its first second caller.

### IN-06: The `{pi pid}` token accepts any Pi the scenario started, so no scenario pins which Pi's pid a hook gets

**File:** `features/lib/hook-run-tokens.ts:66-69`, `features/support/world.ts:477`
**Issue:** `projectPiPid` maps `CLAUDE_PID` to `{pi pid}` when the value is any pid in `startedPis()`. That set includes the run's shared Pi and every one-shot and subagent-session Pi. In `subagent-child.feature`, a hook that got the launching Pi's pid instead of the child's own pid would still read `{pi pid}`. So the HVAR-01 rule "in a pi-subagents child, `CLAUDE_PID` is the child's own pid" has no behavioral pin. The unit test `hook-env.test.ts` asserts `String(process.pid)`, which covers today's one-expression implementation.
**Fix:** No change is needed for this phase. If the child rule ever stops being one expression, record which Pi ran each turn and compare against that pid.

---

_Reviewed: 2026-12-14T21:52:36Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
