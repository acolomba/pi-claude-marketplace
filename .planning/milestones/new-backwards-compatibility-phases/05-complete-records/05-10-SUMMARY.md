---
phase: 05-complete-records
plan: 10
subsystem: testing
tags: [state, records, gen-05, fixtures]
status: complete

requires:
  - 05-01 (complete record writers and shared seeds)
provides:
  - complete plugin records in the edge handler, extension entry, edge resolver, persistence, and integration test fixtures
affects: [05-11, 05-12]

actuals:
  tokens: 4200
  tasks: 3
  commits: 3
plan_head_before: dded4cfb29a4a60208b220d4f2ac96647567b22d
plan_head_after: f71e513d

tech-stack:
  added: []
  patterns:
    - "A fixture that pins a record without a GEN-05 field keeps it absent through an explicit opt-out (earlierRecordOmits) or an undefined value that JSON drops"

key-files:
  created: []
  modified:
    - test/edge/handlers/tools.test.ts
    - test/orchestrators/edge-deps.test.ts
    - test/edge/handlers/marketplace/update.test.ts
    - test/edge/handlers/plugin/update.test.ts
    - test/edge/register.test.ts
    - test/index.test.ts
    - test/persistence/state-io.test.ts
    - test/integration/hooks-dispatch-end-to-end.test.ts
    - test/integration/standalone-prune.test.ts

key-decisions:
  - "edge-deps.test.ts builds complete records and opts the legacy-record table out of mcpServerConfigs with earlierRecordOmits, the 05-01 pattern"
  - "state-io.test.ts row 'a legacy record with no consequence-disable marker' keeps the marker absent with { dependencyDisabled: undefined }; it is an unlisted left case"
  - "mcp-server-records.test.ts and mcp-verdict-update.test.ts needed no change: their records come from the writers, which 05-01 completed"

requirements-completed: []

duration: 45min
completed: 2026-12-06
---

# Phase 5 Plan 10: Complete records in edge, entry, persistence, and integration tests Summary

The record builders and literals of nine test files now write the six GEN-05 fields (`hookEntries: []`, `mcpServerConfigs: []`, `mcpBundle: false`, `dependencyDisabled: false`, `userConfig: null`, `compatibilityBasis: "neutral"`), so under the schema flip only the cases that pin a record without a field fail.

## Task Commits

1. Task 1, the LLM tool cases: `4daf795e` (`test(tools): build complete plugin records in the tool cases`)
2. Task 2, the edge, entry, resolver, and persistence cases: `0e352845` (`test(state): build complete records in edge and persistence cases`)
3. Task 3, the integration cases: `f71e513d` (`test(integration): build complete records in the seeded cases`)

## What changed

- `tools.test.ts`: `installedRecord` writes the six fields.
- `edge-deps.test.ts`: `pluginRecord` writes the six fields; `mcpServerConfigs` defaults to `[]`. New `InstalledFixture.earlierRecordOmits` (`"mcpServerConfigs"` only) keeps the field out for the two rows of the legacy-record table, which gained that option and nothing else.
- `edge/handlers/marketplace/update.test.ts` (`seedMarketplace` cascades) and `edge/handlers/plugin/update.test.ts` (`seededRecord`): the six fields in each literal.
- `register.test.ts`: the two record literals. `index.test.ts`: the four record literals; in `seedEnabledPlugin` the fields sit before `...extra`, so a case's `userConfig` still wins.
- `state-io.test.ts`: 17 literals, among them the `satisfies PluginInstallRecord` compile proof, `storedStateWithPluginKeys` (the table's base record), the toDisabledRecord pair, and the six "rejects ... before saving state" rows. A literal that already held `hookEntries` gained the other five. The "GEN-05: saves and loads back null options and a false bundle flag" expectation lists all six fields, because the base record now holds them. The row "a legacy record with no consequence-disable marker" changed its `extra` from `{}` to `{ dependencyDisabled: undefined }`, which `JSON.stringify` drops, so the stored record still has no marker.
- `hooks-dispatch-end-to-end.test.ts`: the six fields in `buildStateWithHooksPlugin`. `standalone-prune.test.ts`: the six fields in `pluginRecord`, with `"neutral" as const` because the builder has no return type (as its `true as const` does).
- `mcp-server-records.test.ts` and `mcp-verdict-update.test.ts`: no change. Both install their records through the writers. The only `tsc` error in each is the `delete` in `dropRecordedServers` or `dropBasis`, which only left cases use.

## Flip check

Run on a scratch copy with the six `Type.Optional` wrappers removed from `state-io.ts` (the schema diff showed exactly those six lines).

Baseline before this plan, on `dded4cfb` (Task 1 and Task 2 files): 143 failures of 655: tools 26, edge-deps 25, plugin update 24, state-io 25, index 17, marketplace update 15, register 11. `tsc` errors: state-io 12, register 2, standalone-prune 2, and one each in tools, edge-deps, hooks-dispatch, mcp-server-records, mcp-verdict-update. These match the plan's probe except state-io (25 failures, not 24; 12 `tsc` errors, not 13), because 05-01 changed that file.

- Task 1 (`tools.test.ts`): no `tsc` error in the file; 56 of 56 pass.
- Task 2 (six files): 596 of 599 pass. Failing: the two rows of the edge-deps legacy-record table, and the state-io row "validates a legacy record with no consequence-disable marker". `tsc` errors only in left cases: state-io lines 154, 175, 193 (the two MREC-01 replaceCompatibility cases), 944 and 994 (`recordedOptionsOf({})`, `unreadableUserConfigOf({})` in the two "no stored options" cases), and edge-deps line 134, the `earlierRecordOmits` branch of `pluginRecord` that only the legacy table uses.
- Task 3 (four integration files): 8 of 13 pass. Failing: the two mcp-server-records "lacked them" cases, and three mcp-verdict-update cases (see Deviations). Each fails at `saveState` inside `dropRecordedServers` or `dropBasis`. `tsc` errors only at the two `delete` lines. The two standalone-prune cases and the hooks-dispatch case pass.

## Left for the flip

Each fails only under the flip. None was completed or changed, apart from the opt-outs noted.

- `test/orchestrators/edge-deps.test.ts`: `classifies ${recordLabel} legacy record as ${status} with ${logged.length} verdict read(s)` (both rows: "an enabled ... partially-installed with 1", "a disabled ... installed with 0"). Each row gained `earlierRecordOmits: ["mcpServerConfigs"]`.
- `test/persistence/state-io.test.ts`:
  - "MREC-01: replacing a record's compatibility removes the neutral basis beside it" (compile only)
  - "MREC-01: replacing a record's compatibility with the neutral basis writes the basis beside it" (compile only)
  - "D-PG10-15: reads a record with no stored options as a plugin that declares none" (compile only)
  - "D-PG10-25: reads a record with no stored options as readable" (compile only)
  - **Not in the plan's list:** "validates a legacy record with no consequence-disable marker", a row of the `validates ${name}` table that expects a record without `dependencyDisabled` to load.
- `test/integration/mcp-server-records.test.ts`: "MREC-01: enabling a disabled plugin records its servers on a record that lacked them"; "MREC-01: a reinstall records the servers on a record that lacked them".
- `test/integration/mcp-verdict-update.test.ts`:
  - "D-P3-02: a reinstall of a legacy record stores the neutral verdict with its basis"
  - **Not in the plan's list:** "D-P3-02: an update to a version that adds a bare-elicitation server stores the neutral verdict with its basis" (uses `dropBasis`)
  - **Not in the plan's list:** "D-P3-02: a disabled update stores the neutral verdict with its basis, and repeating it leaves the bytes of state.json as they were" (uses `dropBasis`)
  - The plan lists "D-P3-02: a failed update keeps the basis of the record its intent mark carries", but it **passes** under the flip.

## Stragglers

None. Every touched file is in `files_modified`.

## Deviations from Plan

### Left-case list differs from the flip

**1. Three cases the plan does not list fail only under the flip**
- **Found during:** Task 2 and Task 3 flip checks.
- **Issue:** The state-io row "validates a legacy record with no consequence-disable marker" pins that a record without `dependencyDisabled` loads. The two mcp-verdict-update cases above arrange a record without `compatibilityBasis` through `dropBasis`, whose `saveState` the flipped schema refuses. All three pin a fallback the flip removes, like the listed cases. The listed "a failed update keeps the basis ..." case does not use `dropBasis` and passes.
- **Action:** None of the three was completed or converted, because completing them would change their subject. The state-io row's `extra` became `{ dependencyDisabled: undefined }`, so the record it stores is unchanged once the base record is complete. 05-11 and 05-12 should add the three cases to their lists and drop the failed-update case from them.

**2. mcp-server-records and mcp-verdict-update needed no fixture change**
- The plan lists both files under `files_modified`. They build no record literal; 05-01's writer change already fixed their install-path failures.

## Judgement calls

- edge-deps uses the 05-01 opt-out name `earlierRecordOmits` rather than a hidden coupling (such as omitting servers when `unsupported` names `mcpServers`). Under the flip, its branch in `pluginRecord` is a `tsc` error, which goes with the legacy table and the option in 05-11.
- The hooks-dispatch record keeps `hookEntries: []`, although its plugin declares hooks. The case routes through the staged hooks file, and `hookEntries` feeds only `info`.
- `npm run test:integration` was not run separately: `npm run check` runs it.

## Verification

- Task 1 and Task 2 verify commands: the files pass on the real tree (56, then 599 tests), typecheck exits 0, and the commit hooks (`check:commit`, lint included) passed.
- Task 3: the commit hook first failed only on the known flake `test/architecture/ssh-git-host.test.ts` "fails a reset, naming the pid, while a held probe still runs". It passed when run alone, and the retried commit passed.
- `npx fallow dupes` exited 0 before each commit.
- `git diff --name-only dded4cfb..HEAD -- extensions` prints nothing: no production file changed.
- `npm run check` exited 1, on one case outside this plan. `check:static` and `test:unpaired` passed. `test:integration` passed 229 of 230. The failing case was `test/integration/subagent-hook-ownership.test.ts` "a main load stops the waiting hook of a child whose Pi died and keeps a live sibling's", which failed with `set_model did not finish within 30000 ms`. It imports none of the changed files. It also fails the same way on a clean copy of the base commit `dded4cfb`, at a load average of 71 on 28 cores while the sibling wave agents ran their checks. The rerun failed again, because the load never dropped below 45. Because `npm run check` stops at the first failing stage, the remaining stages were run by hand on this tree: `test:coverage:direct:all` exited 0 (403 records), and `test:cucumber` exited 0 (adapter: 2570 of 2570 scenarios; builtin: 249 of 249). **Debt:** rerun `npm run check`, or just that integration file, on a quiet machine at the wave's post-merge gate.

## Self-Check: PASSED

- Commits `4daf795e`, `0e352845`, and `f71e513d` are on the branch.
- The nine modified files exist. No file under `extensions/` changed.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.
