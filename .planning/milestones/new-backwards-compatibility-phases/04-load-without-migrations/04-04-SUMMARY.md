---
phase: 04-load-without-migrations
plan: 04
subsystem: reconcile
status: complete
tags: [reconcile, mcp, notify, wire, rmv-03, nfr-2]
requires:
  - "04-01: the load without the config migration"
  - "04-03: the per-scope MCP step is the D-PG10-25 option hold-back alone"
provides:
  - "a throw out of the MCP load step becomes a failed mcp-adapter.json row in the scope's cascade (NFR-2)"
  - "the MCP load step seam: McpLoadStepInput, McpLoadStep, mcpLoadStep, NO_MCP_LOAD_STEP, runMcpLoadStep"
  - "a notification vocabulary, JSON/RPC wire, and committed schema with no mcp-migration kind (schemaVersion 1)"
affects:
  - "load, autoapply load, apply, reset (accumulator shape)"
  - "JSON and RPC consumers (one payload member fewer)"
  - "04-05 (removes the stage's legacy branch and the leftover-removed notice)"
  - "DOC-03 (the mcp-migration blocks of docs/output-catalog.md)"
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/types.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/load.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/option-withhold.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/README.md
    - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
    - extensions/pi-claude-marketplace/shared/notification-types.ts
    - extensions/pi-claude-marketplace/shared/notification-resolve.ts
    - extensions/pi-claude-marketplace/shared/notification-mcp.ts
    - extensions/pi-claude-marketplace/shared/notification-json.ts
    - extensions/pi-claude-marketplace/shared/notification-wire.ts
    - extensions/pi-claude-marketplace/shared/notification-grammar.ts
    - extensions/pi-claude-marketplace/shared/notification-dispatch.ts
    - schema/claude-plugin.schema.json
    - docs/json-output.md
    - features/mcp-server/options.feature
    - features/step_definitions/mcp-configuration.steps.ts
    - features/lib/run-tokens.ts
    - test/architecture/run-tokens.test.ts
    - test/architecture/catalog-uat/catalog-wire.test.ts
    - test/architecture/wire-schema.test.ts
    - test/orchestrators/reconcile/read-pass.test.ts
    - test/orchestrators/reconcile/load.test.ts
    - test/orchestrators/reconcile/apply.test.ts
    - test/orchestrators/reconcile/types.test.ts
    - test/orchestrators/reset/reset.test.ts
    - test/shared/notification-dispatch.test.ts
    - test/shared/notification-grammar.test.ts
    - test/shared/notification-json.test.ts
    - test/shared/notification-mcp.test.ts
    - test/shared/notification-resolve.test.ts
    - test/shared/notification-wire.test.ts
  deleted:
    - test/architecture/mcp-migration-notice.test.ts
decisions:
  - "NFR-2 / D-PG10-25: a throw out of the MCP load step goes through runScopeIsolated with the basename mcp-adapter.json, so it becomes one failed invalid-block row in the scope's cascade, never a config error, and the scope stays readable"
  - "RMV-03: the mcp-migration notification kind is gone from the code, the JSON and RPC wire, and the committed schema; the wire schemaVersion stays 1; the MCP load step's notices go out through notifyMcpConfigNotices"
metrics:
  duration: "about 3 h"
  completed: 2026-12-06
estimate_ref:
  tokens: 230000
  tasks: 2
actuals:
  tokens: 53700
  tasks: 2
  commits: 2
plan_head_before: f1338cf687bd0f6d022bda87e6fb3521b56d0a03
plan_head_after: 432432416ea16231d19b27f15ec1fa8dbb28bb64
---

# Phase 04 Plan 04: MCP load step isolation and the mcp-migration kind removal Summary

A throw out of the MCP load step (the D-PG10-25 option hold-back) now becomes one failed `mcp-adapter.json` row in the scope's reconcile cascade, with the reason `classifyReadPassThrow` gives and a path-redacted cause, and the load and `apply` go on (NFR-2). The step's seam is renamed for what it is now, its notices go out through `notifyMcpConfigNotices`, and the `mcp-migration` notification kind is gone from the code, the JSON and RPC wire, the committed schema, `docs/json-output.md`, and the catalog tests.

## Commits

| Commit | Message |
| --- | --- |
| ef9bb3ff | fix(reconcile): report a failed MCP load step as an mcp-adapter.json row |
| 43243241 | refactor(notify): remove the mcp-migration notification kind |

`commits: 2` counts these two. The SUMMARY commit follows them.

## What changed

- Task 1: `readPassFailureOutcome` and `runScopeIsolated` take a trailing `basename` (default `state.json`). The new `runMcpLoadStep` runs the injected step, or `withholdUnreadableOptionServers`, through `runScopeIsolated(scope, outcomes, ..., "mcp-adapter.json")`; `openScopePass` hands it `input.outcomes`. `defaultMcpStep`, `mcpStepIsolated`, and `migrateScopeIsolated` are deleted. `types.ts` and the module README say a throw becomes a failed `mcp-adapter.json` row.
- Task 2, seam: `McpLoadStepInput` (`scope`, `cwd`, `notices`), `McpLoadStep`, the `mcpLoadStep` option, `NO_MCP_LOAD_STEP`, and the `mcpLoadStepNotices` accumulator (`ScopePassAccumulators` is `{ outcomes, mcpLoadStepNotices }`). `notifyScopePasses` and the load's `readOnlyPass` send the notices through `notifyMcpConfigNotices`. `reset.ts` builds the new accumulators. `option-withhold.ts` takes `McpLoadStepInput`.
- Task 2, kind: removed the migration row types, `McpMigrationReport`, `McpMigrationSurface`, and its `LoadSurface` member (`notification-types.ts`); the resolver, its redact and severity helpers, and its case (`notification-resolve.ts`, where `RAW_SURFACE_SEVERITY` now `satisfies` the full `RawSurface["kind"]` record); the migration text builders (`notification-mcp.ts`); the special case, `wireMigrationRow`, and `wireRowOwner` (`notification-json.ts`); the tables, enums, `MCP_ROW_OWNER_FIELDS`, the row, and the payload member (`notification-wire.ts`, where `MCP_CONFIG_FILES` now `satisfies` a record over `McpConfigFileNotice["file"]`); `mcpMigrationArguments` and its case (`notification-grammar.ts`); `notifyMcpMigration` and its case (`notification-dispatch.ts`).

## Scenario added

`features/mcp-server/options.feature` (now 15 scenarios), `@adapter-only`: "A reload that cannot write mcp-adapter.json to hold back a server reports the file as failed beside the plugin's row (D-PG10-25, NFR-2)". The new Given "the {word} scope directory that holds the mcp-adapter.json the install wrote is read-only" chmods the directory to 0555 (restored to 0755 on release), checks the mode, and proves a write beside the file fails with EACCES on `open` before the reload.

### Failing without the change

With the pre-change `read-pass.ts` put back in place (and restored afterwards), the scenario failed at `Then the session reports these results:`. The run reported a load-origin `mcp-migration` warning with the row `[{"kind":"stopped","scope":"project","detail":"{mcp-adapter.json write error}"}]`, then a cascade at warning, "A plugin operation needs attention.", with 0 failures and 1 warning. With the change it reports one `reconcile-applied-cascade` at error, "Some operations have failed.", Reconcile 2 failures, 1 success.

### Observed values

The tally, severity, and row order match the plan's derived expectation: the failed `mcp-adapter.json [project]` block (reason `permission denied`) and its failed child count two failures, the plugin's row counts one success, and the blocks go in name order. The `apply.test.ts` case expects exactly:

```
Some operations have failed.

⊘ mcp-adapter.json [project] (failed) {permission denied}
  ⊘ mcp-adapter.json (failed) {permission denied}
    cause: EACCES: permission denied, open 'mcp-adapter.json'

● mp [project]
  ○ gone v1.0.0 (uninstalled)

Reconcile: 2 failures, 1 success

/reload to pick up changes
```

The uid of the run is 1000, not root, so the chmod scenario is meaningful.

## Wire and schema changes

- `schema/claude-plugin.schema.json` regenerated with `npm run schema:generate`: the `mcp-migration` payload member is gone, 25 members remain. `schemaVersion` stays 1.
- `docs/json-output.md`: the `#### mcp-migration` section, the `### MCP migration row` section, `McpMigrationRowKind`, and `McpRemovalCause` are gone.
- `test/architecture/wire-schema.test.ts`: "the committed schema has exactly 25 payload members", `assert.strictEqual(memberCount, 25)`.
- `test/architecture/catalog-uat/catalog-wire.test.ts`: the kind is gone from the imports, `RAW_ORIGINS`, `RAW_SAMPLES`, the driver, and the kind list; `PRESENTED.length` is 350.

## Deleted tests

- `test/architecture/mcp-migration-notice.test.ts` (whole file, `git rm`): it locked the five catalog blocks of the removed kind.
- `test/shared/notification-resolve.test.ts`: the 12 AMIG-03 resolver cases, 2 for-loops over migration rows, and the PMOD-04 migration redaction case.
- `test/shared/notification-mcp.test.ts`: `describe("composeMcpMigrationText")`, the RELOADCMD-D1 migration-row for-loop, and the `MCP_MIGRATION_COST_LINE` constant.
- `test/shared/notification-dispatch.test.ts`: 3 AMIG-03 cases, the json/rpc migration for-loop, the PMOD-04 migration detail case, and the kind's entry in the dispatch kind table.
- `test/shared/notification-grammar.test.ts`: the kind's record entry and the reload-tail for-loop case.
- `test/shared/notification-json.test.ts`: the kind's record entry and "AMIG-03: converts a migration surface ...".
- `test/shared/notification-wire.test.ts`: the removed-cause for-loop.
- Reconcile tests (`read-pass`, `load`, `apply`, `types`, `reset`): converted to the new names and titles, none deleted.

## Added

- `test/orchestrators/reconcile/read-pass.test.ts`: "NFR-2 / D-PG10-25: a throwing MCP step becomes a failed mcp-adapter.json row and the scope still opens" (converted) and "NFR-2: a named basename is the subject of the failed row".
- `test/orchestrators/reconcile/apply.test.ts`: the NFR-2 / D-PG10-25 cascade case above (converted).
- `test/shared/notification-resolve.test.ts`: "PMOD-04 keeps a comments-dropped notice as it is, because it names nothing from a file". The deleted migration redaction case was the only one that reached the `comments-dropped` / `left-unchanged` arm of `redactNotice`; without it the direct coverage of `notification-resolve.ts` was 167/168 branches.
- `test/architecture/run-tokens.test.ts`: "D-PG10-25: projects a refused mcp-adapter.json write cut to its file with any temporary number".

## Orphans

`npm run fallow` (both dead-code runs, health, dupes) passed after the removal; no export became unused, so none lost its `export` keyword.

## Stragglers

Files outside `files_modified`:

- `features/lib/run-tokens.ts`: the new `MCP_ADAPTER_WRITE_ERROR_TOKEN` (`{mcp-adapter.json write error}`), matched with `anyTemporaryNumberPattern` (Task 1, see Deviations).
- `test/architecture/run-tokens.test.ts`: its case (Task 1).

## Left for DOC-03

- `docs/output-catalog.md`: the `mcp-migration-moved`, `-stopped`, `-left-in-place`, `-removed`, and `-unfinished` blocks (about lines 5577-5656), and the sentences at lines 105, 4045, and 5507 that mention the MCP move rows.
- `docs/mcp-compatibility.md` lines 673-687 (the migration notice).
- The CHANGELOG entry.

## Baselines

The plan's figures were taken at `c55c144d`; at this plan's base `f1338cf6` (after waves 1-2):

| Grep | Plan HEAD | At f1338cf6 | After |
| --- | --- | --- | --- |
| `function (mcpStepIsolated\|defaultMcpStep)\(` in read-pass.ts | 2 | 2 | 0 |
| `kind: "stopped"` in read-pass.ts | 1 | 1 | 0 |
| `"mcp-adapter.json"` in read-pass.ts | 0 | 0 | 1 |
| `^  Scenario` in options.feature | 14 | 14 | 15 |
| `mcp-migration\|McpMigration\|mcpMigration` | 326 | 252 | 0 |
| old seam names | 100 | 76 | 0 |
| migration accumulator forms | 15 | 15 | 0 |
| `migration notice\|MCP move` | 66 | 48 | 0 |
| `AMIG-0[1-4]` in the ten reconcile files | 36 | 18 | 0 |
| new seam names | 0 | 0 | 84 |
| `memberCount, 25` / `PRESENTED.length, 350` / README `notifyMcpConfigNotices` | 0 / 0 / 0 | 0 / 0 / 0 | 1 / 1 / 1 |

The lower base counts come from 04-03, which deleted the move module, its tests, and the legacy-move feature. Every EXPECT holds.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The results table cannot leave out the cause chain**
- **Found during:** Task 1, writing the scenario.
- **Issue:** `the results list these marketplaces and plugins:` requires every column the records have, so the table had to hold the failed row's cause chain, whose temporary file number changes per run.
- **Fix:** a run token `{mcp-adapter.json write error}` in `features/lib/run-tokens.ts`, matched with any temporary number; the Given records it from its own refused write; a `run-tokens.test.ts` case pins the projection.
- **Commit:** ef9bb3ff

**2. [Rule 3 - Blocking] Wire test member indexes shifted**
- **Found during:** Task 2 unit run (8 failures in `notification-wire.test.ts`).
- **Issue:** the hook-notice, reload-started, and two state-generation member constants index `NOTIFICATION_PAYLOAD_SCHEMA.anyOf` by position; removing the migration member moved them down by one.
- **Fix:** indexes 21-24 became 20-23.
- **Commit:** 43243241

**3. [Rule 3 - Blocking] Direct coverage of `notification-resolve.ts`**
- **Found during:** Task 2 direct coverage (branches 167/168).
- **Fix:** the `comments-dropped` case listed under Added.
- **Commit:** 43243241

### Judgement calls

- The MCP step helper is named `runMcpLoadStep` from Task 1 on, so Task 2 only renamed its option from `migrateMcpEntries` to `mcpLoadStep`.
- The README sentence for Task 2: "The hold-back's notices go out through `notification-dispatch.ts::notifyMcpConfigNotices` before the pending block.", added to the load paragraph after the Task 1 sentence.
- The `load.test.ts` IL-2 case uses a step that pushes a `comments-dropped` notice, as the plan says; the blank line after the step's closing brace was added for `@stylistic/padding-line-between-statements`.
- The `apply.test.ts` APPLYTHROW and D-08 cases use a shared `COMMENTS_REMOVED_NOTICE` constant for the step's notice.
- The test titles of the `printable` cases in `notification-mcp.test.ts` keep their AMIG-03 / D-PL3-14 IDs: `printable` is still used by the config notices, and the AMIG grep covers only the reconcile files.

## Verification

- Task 1: typecheck, the reconcile unit tests, direct coverage of `read-pass.ts`, lint, `npm run fallow`, `npm run check:features`, and the adapter run of `options.feature` all passed; the commit hook passed on the first try.
- Task 2: typecheck; `npm run schema:generate`; the reconcile, reset, shared notification, catalog-wire, wire-schema, and run-tokens tests (2558 cases, all pass after the index fix); direct coverage of the 13 changed sources (100%); ESLint on the changed files; `npm run fallow`; the acceptance greps; the commit hook passed on the first try.
- `npm run check` on the combined tree passed on the first run (exit 0): static checks, unpaired tests, integration, cucumber (adapter 2566 scenarios, builtin 248, all passed), and direct coverage of every pair.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: features/mcp-server/options.feature, features/step_definitions/mcp-configuration.steps.ts, features/lib/run-tokens.ts, schema/claude-plugin.schema.json
- MISSING (deleted on purpose): test/architecture/mcp-migration-notice.test.ts
- FOUND: ef9bb3ff, 43243241
