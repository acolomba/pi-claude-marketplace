---
phase: 05-complete-records
reviewed: 2026-12-07T07:17:31Z
depth: standard
files_reviewed: 140
files_reviewed_list:
  - .agents/skills/cucumber/rules/world-and-stand-ins.md
  - docs/hooks-compatibility.md
  - docs/mcp-compatibility.md
  - docs/output-catalog.md
  - docs/prd/pi-claude-marketplace-prd.md
  - docs/research/parity-gaps/subagents.md
  - extensions/pi-claude-marketplace/bridges/agents/grant-forms.ts
  - extensions/pi-claude-marketplace/bridges/agents/grant-rewrite.ts
  - extensions/pi-claude-marketplace/bridges/agents/marker.ts
  - extensions/pi-claude-marketplace/bridges/agents/mcp-async-warning.ts
  - extensions/pi-claude-marketplace/bridges/agents/stage.ts
  - extensions/pi-claude-marketplace/bridges/agents/types.ts
  - extensions/pi-claude-marketplace/bridges/hooks/mcp-server-table.ts
  - extensions/pi-claude-marketplace/domain/mcp-implementation.ts
  - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/mcp/builtin-registration-step.ts
  - extensions/pi-claude-marketplace/orchestrators/mcp/recorded-servers.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/dependency-index.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info-mcp-status.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/list-installed-row.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/mcp-verdict-read.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/mcp-verdict.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/README.md
  - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/convergence.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/dependency-verdict.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/plan.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/legacy/agent-marker.ts
  - extensions/pi-claude-marketplace/orchestrators/skill-alias-state.ts
  - extensions/pi-claude-marketplace/persistence/agents-index-io.ts
  - extensions/pi-claude-marketplace/persistence/agents-index-schema.ts
  - extensions/pi-claude-marketplace/persistence/state-io.ts
  - features/agent/lifecycle.feature
  - features/hook/matchers.feature
  - features/hook/mcp-tool-names.feature
  - features/lib/skill-files.ts
  - features/mcp-server/agent-grants.feature
  - features/mcp-server/builtin-status.feature
  - features/mcp-server/implementation-switch.feature
  - features/plugin/info.feature
  - features/plugin/reset-recovery.feature
  - features/skill/aliases.feature
  - features/step_definitions/mcp-server/agent-grants.steps.ts
  - features/step_definitions/mcp-server/implementation-switch.steps.ts
  - features/step_definitions/plugin/installation.steps.ts
  - features/step_definitions/skill/aliases.steps.ts
  - test/architecture/catalog-uat/catalog-contract.test.ts
  - test/architecture/catalog-uat/catalog-parser.test.ts
  - test/architecture/catalog-uat/catalog-wire.test.ts
  - test/architecture/catalog-uat/fixtures/plugin-info.ts
  - test/architecture/markers-snapshot.test.ts
  - test/bridges/agents/agent-grant-seeds.ts
  - test/bridges/agents/grant-forms.test.ts
  - test/bridges/agents/grant-rewrite.test.ts
  - test/bridges/agents/index-mutation.test.ts
  - test/bridges/agents/index.test.ts
  - test/bridges/agents/marker.test.ts
  - test/bridges/agents/mcp-async-warning.test.ts
  - test/bridges/agents/stage.test.ts
  - test/bridges/agents/target-check.test.ts
  - test/bridges/agents/types.test.ts
  - test/bridges/agents/unstage.test.ts
  - test/bridges/hooks/event-router.test.ts
  - test/bridges/hooks/mcp-server-table.test.ts
  - test/domain/mcp-implementation.test.ts
  - test/edge/handlers/marketplace-seed.ts
  - test/edge/handlers/marketplace/update.test.ts
  - test/edge/handlers/plugin/info.test.ts
  - test/edge/handlers/plugin/update.test.ts
  - test/edge/handlers/tools.test.ts
  - test/edge/register.test.ts
  - test/index.test.ts
  - test/integration/hooks-dispatch-end-to-end.test.ts
  - test/integration/mcp-server-records.test.ts
  - test/integration/mcp-verdict-update.test.ts
  - test/integration/standalone-prune.test.ts
  - test/orchestrators/edge-deps.test.ts
  - test/orchestrators/import/execute.test.ts
  - test/orchestrators/marketplace/add.test.ts
  - test/orchestrators/marketplace/autoupdate.test.ts
  - test/orchestrators/marketplace/background-pass.test.ts
  - test/orchestrators/marketplace/remove.test.ts
  - test/orchestrators/marketplace/shared.test.ts
  - test/orchestrators/marketplace/update.test.ts
  - test/orchestrators/mcp/builtin-registration-step.test.ts
  - test/orchestrators/mcp/recorded-servers.test.ts
  - test/orchestrators/plugin/clone-gc.test.ts
  - test/orchestrators/plugin/constraint-fold.test.ts
  - test/orchestrators/plugin/dependency-bindings.test.ts
  - test/orchestrators/plugin/dependency-index.test.ts
  - test/orchestrators/plugin/dependency-move.test.ts
  - test/orchestrators/plugin/enable-disable.test.ts
  - test/orchestrators/plugin/info-mcp-status.test.ts
  - test/orchestrators/plugin/info.test.ts
  - test/orchestrators/plugin/install-cascade.test.ts
  - test/orchestrators/plugin/install-disable-cascade.test.ts
  - test/orchestrators/plugin/install-flow-cascade-context.test.ts
  - test/orchestrators/plugin/install-flow-ledger.test.ts
  - test/orchestrators/plugin/install-flow-results.test.ts
  - test/orchestrators/plugin/install-outcome.test.ts
  - test/orchestrators/plugin/list-flow.test.ts
  - test/orchestrators/plugin/list-installed-row.test.ts
  - test/orchestrators/plugin/materialize-latest.test.ts
  - test/orchestrators/plugin/mcp-verdict-read.test.ts
  - test/orchestrators/plugin/mcp-verdict.test.ts
  - test/orchestrators/plugin/operations.test.ts
  - test/orchestrators/plugin/prune-rollback.test.ts
  - test/orchestrators/plugin/prune.test.ts
  - test/orchestrators/plugin/reinstall-flow.test.ts
  - test/orchestrators/plugin/reinstall-record.test.ts
  - test/orchestrators/plugin/reinstall-targets.test.ts
  - test/orchestrators/plugin/seed-unconstrained-target.ts
  - test/orchestrators/plugin/shared.test.ts
  - test/orchestrators/plugin/uninstall.test.ts
  - test/orchestrators/plugin/update-constraint-gate.test.ts
  - test/orchestrators/plugin/update-flow.test.ts
  - test/orchestrators/plugin/update-preflight.test.ts
  - test/orchestrators/plugin/update-swap.test.ts
  - test/orchestrators/reconcile/apply.test.ts
  - test/orchestrators/reconcile/convergence.test.ts
  - test/orchestrators/reconcile/delisted-plugins.test.ts
  - test/orchestrators/reconcile/dependency-verdict.test.ts
  - test/orchestrators/reconcile/load.test.ts
  - test/orchestrators/reconcile/notify.test.ts
  - test/orchestrators/reconcile/option-withhold.test.ts
  - test/orchestrators/reconcile/pending.test.ts
  - test/orchestrators/reconcile/plan.test.ts
  - test/orchestrators/reconcile/read-pass.test.ts
  - test/orchestrators/scope-state-seeds.ts
  - test/orchestrators/skill-alias-state.test.ts
  - test/persistence/agents-index-io.test.ts
  - test/persistence/agents-index-schema.test.ts
  - test/persistence/state-io.test.ts
findings:
  critical: 0
  warning: 4
  info: 5
  total: 9
  necessity: 1
status: issues_found
---

# Phase 05: Code Review Report

**Reviewed:** 2026-12-07T07:17:31Z
**Depth:** standard (with cross-file checks for callers of changed exports)
**Files Reviewed:** 140
**Status:** issues_found

## Summary

Scope: the source changes from `9a10c95f` (end of phase 4) to HEAD. Every `extensions/` file in scope was read in full diff and checked against its callers. The `features/` scenarios and step files were read. The docs were read as word diffs. The test files were checked by title against their assertions and by sampling. No leftover reader of an absent field was found, except the one Info item below. `npx fallow dead-code` reports no orphaned export. The UF-1 / NFR-10 containment check stays on the only reader of stored servers (`recordedMcpServers` -> `isPluginRootContained`). No other code reads `mcpServerConfigs` or `mcpBundle` directly, so the check covers the built-in registration, info, list, convergence, the update degrade gate, and the hooks server table.

Main concerns:

1. `userConfig` (and each `mcpServerConfigs[].config`) is required in name only. `Type.Unknown()` gives the static type `unknown`, which accepts `undefined`. The compiled validator in `saveState` also accepts `undefined`, but `JSON.stringify` drops the key, so the next `loadState` makes the whole scope `{unreadable}`. I checked this against the installed typebox 1.x: the compiled check of `{a: undefined}` passes, and the same value after a JSON round trip fails. No current writer does this. The GEN-05 premise that "the compiler lists each writer" does not hold for this field.
2. The `info` installed arm now builds one row from two sources: components from the record, and status and reasons from the plugin's current files. The two can contradict each other, and the probe-failure arm ignores the record's own verdict (unlike the git arm).
3. The output catalog and its contract fixture still describe an `(installed)` row with `components: not resolved`. No code path can produce that row any more, and the catalog's own new text says it never happens.

## Warnings

### WR-01: `userConfig` and stored server `config` are "required" but accept `undefined`, which saves a state that loads as `{unreadable}`

**File:** `extensions/pi-claude-marketplace/persistence/state-io.ts:148` (also `:137`, and `saveState` at `:662-671`)
**Issue:** `userConfig: Type.Unknown()` is required at run time only when the key is absent. Its static type is `unknown`, so `record.userConfig = undefined` or `{ ...fields, userConfig: maybeUndefined }` compiles. `STATE_VALIDATOR.Errors(state)` in `saveState` accepts a present `undefined` value (checked: compiled `Check({a: undefined, ...})` is `true`). `atomicWriteJson` then drops the key, and the next `loadState` fails schema validation for the whole scope (checked: the round-tripped value fails). So one mistake in a writer corrupts the user's own state file, and every command on that scope fails until `reset`. The plan relied on the compiler to find every writer of the newly required fields (05-CONTEXT, "Making the schema fields required lets the compiler list each writer"). That holds for the boolean and array fields. It does not hold for `userConfig`, or for `mcpServerConfigs[].config`, which has the same `Type.Unknown()` shape.
**Fix:** Make the static type exclude `undefined` and keep the run-time value permissive, so the D-PG10-25 per-record reparse still sees a malformed stored value:
```ts
// state-io.ts
// D-PG10-25 keeps the run-time check permissive; the static type rules out undefined.
userConfig: Type.Unsafe<{} | null>(Type.Unknown()),
mcpServerConfigs: Type.Array(
  Type.Object({ name: Type.String(), config: Type.Unsafe<{} | null>(Type.Unknown()) }),
),
```
Also make `saveState` validate what it will actually write, so this class of bug fails at the write and not at the next load:
```ts
const [validationError] = STATE_VALIDATOR.Errors(JSON.parse(JSON.stringify(state)));
```

### WR-02: `info` on an installed path-source plugin reports `(installed)` on a probe failure, even when its record is partially installed

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/info.ts:2836-2838` (`installedPathFacts` catch), compare `:2635` (`buildInstalledGitRow`)
**Issue:** When the resolve or the file read of an installed path-source plugin throws (for example `EACCES` on `hooks/hooks.json`, or an escaping plugin root), `installedPathFacts` returns `{ status: "installed", reasons: [narrowProbeError(err)] }`. This status ignores the record's effective verdict. A record whose `compatibility.unsupported` (or MCP view under the active implementation) makes it partially installed now reads `(installed) {permission denied}` in `info`, while `list` reads `(partially-installed)` from the same record. The git arm in the same file starts from `recordVerdictFacts(installed.verdict.effective.unsupported)` and only appends the failure reason, so the two source kinds disagree on the same failure. The rewrite already passes `installed` (with its verdict) down to `buildInstalledRow`, so the record view is available here.
**Fix:** Thread `installed` into `installedPathFacts` and fold the failure onto the record's facts, as the git arm does:
```ts
} catch (err) {
  const recorded = recordVerdictFacts(opts.installed.verdict.effective.unsupported);
  return { ...recorded, reasons: [...recorded.reasons, narrowProbeError(err)] };
}
```
Then add a test with a partial record (`compatibility.unsupported: ["lspServers"]`) and a read fault, which expects `(partially-installed) {lsp, permission denied}`.

### WR-03: An installed `info` row mixes record components with a status from the current files, so a file edit can make the row contradict itself and `list`

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/info.ts:2734-2799` (`buildInstalledRow` / `installedPathFacts`) with `:2043-2070` (`composeRecordComponents`) and `:2080-2105` (`recordMcpEntries`)
**Issue:** The `mcp:` line, its left-out servers, and the `requires:` line come from the record's verdict (`installed.verdict`). The row's status and reasons come from `resolutionFor(resolveStrict(<current files>), active)`. Example: under Pi's built-in MCP, a path-source record holds an sse server that the built-in MCP leaves out. `list` shows `(partially-installed)`. The author then removes that server from `.mcp.json` without a version change. Now `info` shows `(installed)` with no reason, and the same row still lists the sse server as left out. The reverse case also happens: a file edit that adds `lspServers` turns the row into `(partially-installed) {lsp}` above an inventory the record holds as complete. RESEARCH Open Question 1 (option 1) kept the catalog for "status, the update advisory, and FSTAT-07". But SC 2 says `info` shows the plugin "as the record holds them, even after the plugin's files change on disk". The new RMV-04 scenario (`features/plugin/info.feature:53`) only checks components, so it cannot catch this. Upstream reads the installed copy for the whole detail view (05-UPSTREAM-INFO.md).
**Fix:** Take the status and kind reasons of an installed row from the record (`recordVerdictFacts(installed.verdict.effective.unsupported)`), as `list`, the cold git arm, and the record-only arm already do. Keep the current-file resolve only for the file advisories (WR-09) and for a separate catalog-drift reason if FSTAT-07 must stay visible. If the split is kept on purpose, record it as a decision ID and add a scenario that edits `.mcp.json` and asserts the status, so the behavior is pinned.

### WR-04: The output catalog and its contract fixture still pin an `(installed)` row with `components: not resolved`, which no code path can produce

**File:** `docs/output-catalog.md:3738-3745`; `test/architecture/catalog-uat/fixtures/plugin-info.ts:849-864`
**Issue:** The prose that this phase changed at `docs/output-catalog.md:3736` now says: "An installed plugin never shows the marker, because its installation record lists its components (RMV-04)." Every installed row now goes through `recordInstalledRow`, which sets `componentsResolved: true` (`info.ts:1962-1988`, reached from `buildInstalledRow`, `buildInstalledGitRow`, `buildStateOnlyInstalledRow`, and `invalidManifestBlock`). But the `components-not-resolved` example block still renders `● remote-plugin v1.0.0 (installed)` with `components: not resolved`, and the catalog-contract fixture renders `status: "installed", componentsResolved: false`. So the contract test pins a state the product cannot reach, and the catalog shows users a row they will never see.
**Fix:** Change the example and the fixture to a not-installed row of a non-path, non-git source, for example `status: "available"` and `● remote-plugin v1.0.0 (available)`, so the example agrees with the prose above it.

## Info

### IN-01: The lock-held row of an installed git plugin now carries the record's components, `requires:` line, option note, and MCP status under a `(failed)` status

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/info.ts:2652-2657`
**Issue:** `buildInstalledGitRow` builds the `{lock held}` row with `recordInstalledRow(..., installed.inventory)`. So a `(failed)` row now shows component lines, a `requires:` line (`withCompanionRequirements` only checks `componentsResolved`), the unset-option note, and MCP status stamps. The not-installed lock-held row (`lockHeldRow`, `:2576`) and the comment in `buildBlock` (`:1384-1388`, "a failure row is its own structural signal" with empty components) keep the old shape. No catalog state documents the new one. The test at `test/orchestrators/plugin/info.test.ts:11202` pins it, so the change is deliberate. The two lock-held shapes now differ by install state with no recorded reason.
**Fix:** Either use `lockHeldRow(pluginName, version)` with `mcpDependency: false` again for the installed case, or document the installed lock-held state in `docs/output-catalog.md` and update the `buildBlock` comment.

### IN-02: Generality without instantiation: `compatibilityBasis` is a required single-value literal that no reader uses

**File:** `extensions/pi-claude-marketplace/persistence/state-io.ts:159`, `:377-383`; `extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts:816,834,876`
**Category:** necessity
**Issue:** After the flip, `compatibilityBasis` is `Type.Literal("neutral")`. No code reads it to decide anything (grep: only writers, the schema, and the disabled-pin projection name it). `replaceCompatibility` writes `record.compatibilityBasis = "neutral"` to a record whose type already allows only `"neutral"`, so the write can change nothing. `disabledPinProjection` serializes a constant. The schema check still rejects a hand-edited `"adapter"`, which is the field's only remaining effect. Keeping the field may be meant as a generation marker (05-CONTEXT chose a required literal), so this is judgment, not proof.
**Fix:** If the marker is intended, say so in the schema comment and drop the no-op write and the constant projection element. Otherwise remove the field in a future generation.

### IN-03: One `dependencyDisabled === true` site was missed by the boolean cleanup

**File:** `extensions/pi-claude-marketplace/orchestrators/reconcile/convergence.ts:1117`
**Issue:** The phase changed every `record.dependencyDisabled !== true` / `=== true` to a plain boolean read now that the field is required (`plan.ts`, `dependency-verdict.ts`, `dependency-index.ts`, `builtin-registration-step.ts`, and `convergence.ts:950`). `isDependencyHeld` still reads `record?.dependencyDisabled === true`. The `?.` is needed (the record can be absent), so the behavior is correct, but the comparison is now the only one of its kind.
**Fix:** `return record !== undefined && record.dependencyDisabled && isRecordedButDisabled(record);`

### IN-04: The "old MCP warning" scenario no longer tests what its title claims

**File:** `features/mcp-server/agent-grants.feature:683-696`; `features/step_definitions/mcp-server/agent-grants.steps.ts:41,75-79`
**Issue:** "An old MCP warning still permits a grant implementation switch" was written when `grant-rewrite.ts` recognized warning text through `isMcpAsyncWarning` / `rewriteMcpAsyncWarning`. This phase removed both. A swap now copies the stored warnings of the active form as opaque data, so the warning's wording plays no part in any decision. The scenario is now the same as "A current MCP warning permits the reverse implementation switch" except for the warning text. The `HISTORICAL_LEAD` constant and the `"historical"` arm of `warning()` exist only for it.
**Fix:** Delete the scenario and the `"historical"` helper arm, or retitle it to what it now proves: "a swap carries the stored warnings of the active form unchanged".

### IN-05: The `dependencies:` line of an installed row still comes from the plugin's current `plugin.json`, and the catalog does not say so

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/info.ts:1487-1498`; `docs/output-catalog.md:3201`
**Issue:** For an installed row, `buildBlock` still runs `resolveInfoPluginRootFsOnly` and `readOwnManifestDependencies` against the plugin's current files. The new RMV-04 paragraph lists what comes from the record and what "still comes from the marketplace catalog" (status, reasons, description, file notes), but it does not mention `dependencies:`, which comes from neither: it comes from the plugin's own current manifest. After an edit to `plugin.json`, the dependencies line changes while the components do not.
**Fix:** Name the source of `dependencies:` in the catalog paragraph. Or, for parity with the installed-copy rule, store the dependencies on the record and read them from there.

---

_Reviewed: 2026-12-07T07:17:31Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

## Fixes

_Fixed: 2026-12-07_

| Finding | Status | Commit |
| ------- | ------ | ------ |
| WR-01 | fixed | `181f2922` |
| WR-02 | fixed: requires human verification | `27f8ca14` |
| WR-03 | fixed: requires human verification | `27f8ca14` |
| WR-04 | fixed | `6d90d43a` |
| IN-01 | deferred | -- |
| IN-02 | deferred | -- |
| IN-03 | fixed | `23caa4d1` |
| IN-04 | fixed | `8849dec9` |
| IN-05 | deferred | -- |

### WR-01

`persistence/state-io.ts` types `userConfig` and each `mcpServerConfigs[].config` as `STORED_JSON_VALUE_SCHEMA`, `Type.Unsafe<NonNullable<unknown> | null>(Type.Unknown())`. The run-time check stays permissive (D-PG10-25), and the static type leaves out `undefined`. A reasoned `eslint-disable-next-line @typescript-eslint/no-generated-empty-object-type` sits on the `NonNullable<unknown>` line, because that rule rejects a type that resolves to `{}`. `saveState` now validates `JSON.parse(JSON.stringify(state))`, so a key that the write would drop fails the save. The compiler then named four writers: `mcpServerConfigsOf` (now `structuredClone(config) ?? null`; a declared JSON value is never `undefined`) and three test helpers. Unit tests: two `saveState` cases, each with a `@ts-expect-error` that proves the static type, which fail without the round trip, and one `mcpServerConfigsOf` case for an `undefined` config.

### WR-02 and WR-03

An installed `info` row of every source kind now takes its status and reasons from `recordVerdictFacts(installed.verdict.effective.unsupported)`, as `list` does. The current files give only the file advisories and the dependencies. A read or resolve failure appends its `narrowProbeError` reason to the record's reasons. This also changes the warm git arm: a warm tree that resolves installable no longer turns a partial record into `(installed)`. The RMV-04 scenario in `features/plugin/info.feature` now adds an output style to the published plugin after the install; before the fix the row read `(partially-installed) {unsupported component}`. The RMV-04 paragraph of `docs/output-catalog.md` says that the status and reasons come from the record.

Output changes pinned in `test/orchestrators/plugin/info.test.ts`: an installed path plugin whose current files now resolve `unavailable` or `partially-available` reads `(installed)` with no drift reason, where it read `{unsupported hooks}`, `{unsupported source}`, or `(partially-installed) {lsp}`. The advisory-throw case reads `{unreadable}` instead of `{unsupported source, unreadable}`. Four tests seeded a record that no install writes (an unset required option, `binaries`, `lspServers` with no `compatibility.unsupported` kind); they now seed the kind the install records. A new test pins `(partially-installed) {lsp, permission denied}` for a partial record with a read fault.

### WR-04

The `components-not-resolved` state, its fixture, and its entry in the severity-routing list are removed. Catalog counts: 335 to 334 states, 61,404 to 61,244 example bytes, and 349 to 348 presented tuples.

### IN-03 and IN-04

`isDependencyHeld` reads `record !== undefined && record.dependencyDisabled && ...`. The duplicate historical-warning scenario, `HISTORICAL_LEAD`, and the `generation` parameter chain are removed. The step text reads `holds an mcp warning`, and the remaining scenario is named for what it checks.

### Deferred

- IN-01 (installed lock-held row shape), IN-02 (`compatibilityBasis` necessity), IN-05 (`dependencies:` source on an installed row): left for a later change, as the fix scope set.

Verification ran in the agent's git worktree, with `node_modules` linked from the main checkout: `npm run check` passed at `8849dec9` (cucumber 2571 scenarios under the adapter profile and 249 under the builtin profile, all passed; direct coverage merged 402 records).
