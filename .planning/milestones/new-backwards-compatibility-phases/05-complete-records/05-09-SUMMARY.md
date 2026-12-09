---
phase: 05-complete-records
plan: 09
subsystem: test-fixtures
tags: [state, records, gen-05, fixtures]
status: complete

requires:
  - 05-01 (complete shared seeds)
provides:
  - complete plugin records in the marketplace, import, hook routing, MCP server table, and built-in MCP registration test files
affects: [05-11, 05-12]

actuals:
  tokens: 3300
  tasks: 3
  commits: 3
plan_head_before: dded4cfb29a4a60208b220d4f2ac96647567b22d
plan_head_after: 9208eb36

tech-stack:
  added: []
  patterns:
    - "A record builder writes the six GEN-05 fields; a case that writes its own literal adds them in the literal"
    - "A hook routing record's hookEntries list one entry per staged hook group, with the matcher (\"\" when none) on a tool event only"

key-files:
  created: []
  modified:
    - test/orchestrators/marketplace/update.test.ts
    - test/orchestrators/marketplace/add.test.ts
    - test/orchestrators/marketplace/autoupdate.test.ts
    - test/orchestrators/marketplace/background-pass.test.ts
    - test/orchestrators/marketplace/remove.test.ts
    - test/orchestrators/import/execute.test.ts
    - test/bridges/hooks/event-router.test.ts
    - test/bridges/hooks/mcp-server-table.test.ts
    - test/orchestrators/mcp/builtin-registration-step.test.ts

key-decisions:
  - "event-router.test.ts: makeStoredPlugin takes an optional hookEntries input (default []); a local hookEntry(event, matcher) helper mirrors projectHookSummaryEntries for the two events the file stages"
  - "A staged config that cannot be read or parsed (traversal, invalid root, missing, \"{\") gets hookEntries []; a plugin with two staged slugs gets the entries of both, in slug order"
  - "The helpers that serve only the left-for-the-flip cases (legacyRecord, the undefined arm of storedPlugin) stay as they are; under the flip, tsc reports them"

requirements-completed: []

duration: 150min
completed: 2026-12-06
---

# Phase 5 Plan 09: Complete records in the marketplace, import, routing, and registration tests Summary

Every plugin record that the nine test files build or write now holds the six GEN-05 fields (`hookEntries`, `mcpServerConfigs`, `mcpBundle`, `dependencyDisabled`, `userConfig`, `compatibilityBasis`). Under the probe flip of the schema, the only failing cases are three of the five MREC-02 cases left for 05-11 and 05-12. No production file changed.

## Task Commits

| Task | Name | Commit | Files |
| ---- | ---- | ------ | ----- |
| 1 | The marketplace update cases build complete records | `0cb7066a` | `test/orchestrators/marketplace/update.test.ts` |
| 2 | The other marketplace and import cases build complete records | `d7b65027` | `add.test.ts`, `autoupdate.test.ts`, `background-pass.test.ts`, `remove.test.ts` (marketplace), `import/execute.test.ts` |
| 3 | The hook routing and built-in MCP registration cases build complete records | `9208eb36` | `bridges/hooks/event-router.test.ts`, `bridges/hooks/mcp-server-table.test.ts`, `orchestrators/mcp/builtin-registration-step.test.ts` |

## What changed

- `marketplace/update.test.ts`: `makePluginRecord` writes the six fields. One builder fixed all 54 cases that failed under the flip.
- `marketplace/add.test.ts`: `INSTALLED_HELLO` and `replacedPlugin` write the six fields. `replacedPlugin` keeps its alphabetical key order.
- `marketplace/autoupdate.test.ts`: the `disabledPlugin` literal of the one-row cases (alphabetical order kept).
- `marketplace/background-pass.test.ts`: the inline `one` record.
- `marketplace/remove.test.ts`: `pluginRecord` writes the six fields. The case "keeps exact partial state and silent cleanup residue before retry convergence" compares the saved state with a literal. That literal gained the six fields, because the seed now writes them. Its subject and title are unchanged.
- `import/execute.test.ts`: `recordedPlugin` (alphabetical order kept).
- `bridges/hooks/event-router.test.ts`: `makeStoredPlugin` writes the six fields, with `hookEntries` from a new optional input (default `[]`). The new `StoredHookEntry` type and `hookEntry(event, matcher = "")` helper build one entry per staged group: `{ event: "PreToolUse", matcher }` for the tool event, `{ event }` otherwise, like `projectHookSummaryEntries`. Each call site that stages a config passes its entries (owner fixture, SessionStart fixture, the hydrate matrix's `disabled`, `valid`, and `foreign`, D-PG10-23, the lazy project hydrate's `alpha` and `beta`, D-LOC-01 untrusted, and the child-trust case with matcher `Bash`). The three literal records (user plugin: `SessionStart`, `Stop`; project plugin and `stale-owner`: `PreToolUse` with `""`) carry the six fields.
- `bridges/hooks/mcp-server-table.test.ts`: `storedPlugin` writes `hookEntries`, `mcpBundle`, `dependencyDisabled`, `userConfig`, and `compatibilityBasis`. Its `servers === undefined` arm, which only the left MREC-02 case uses, still leaves out `mcpServerConfigs`.
- `orchestrators/mcp/builtin-registration-step.test.ts`: `installRecord` writes the five other fields beside its `mcpServerConfigs`. `legacyRecord` is unchanged.

## Flip check

The plan's flip check (a temporary copy of the tracked tree with the six `Type.Optional` wrappers removed from `persistence/state-io.ts`), run from the worktree. In every run, `tsc` also reported `persistence/state-io.ts(400,12) TS2790` (the `delete` in a production file, for 05-11 and 05-12) and errors in test files outside this plan.

- Baseline, before any change (on `dded4cfb`): failing cases per file: marketplace update 54, event-router 45, marketplace remove 45, builtin-registration-step 37, marketplace add 18, background-pass 8, autoupdate 2, import execute 0, mcp-server-table 0 (1070 tests, 209 failed). `tsc` errors: event-router 7, add 2, builtin-registration-step 2, update 1, autoupdate 1, background-pass 1, remove 1, execute 1, mcp-server-table 1. These match the plan's probe exactly.
- Task 1: `tsc` reports no error in `marketplace/update.test.ts`; 167 of 167 cases pass.
- Task 2: `tsc` reports no error in the five files; 541 of 541 cases pass.
- Task 3: `tsc` reports two errors in the three files, both in helpers that serve only left cases: `mcp-server-table.test.ts(19,3)` (`storedPlugin`'s `servers === undefined` arm) and `builtin-registration-step.test.ts(82,3)` (`legacyRecord`). 359 of 362 cases pass; the three failures are left cases.
- Final, all nine files: 1067 of 1070 cases pass. The failures are the three left cases below, and `tsc` reports only the two helper errors above in these files.

## Left for the flip

These five cases are unchanged. 05-11 or 05-12 converts or deletes them.

- `builtin-registration-step.test.ts`, failing under the flip (the state no longer loads, because `legacyRecord` leaves out `mcpServerConfigs`):
  - "MREC-02: an unreadable legacy record still unregisters its live servers"
  - "MREC-02: a legacy record registers the servers the legacy reader re-resolves"
  - "MREC-02: a legacy record whose servers are unreadable registers nothing and is logged"
- Passing under the schema flip, because they pin the legacy reader that 05-12 removes, not the schema:
  - `builtin-registration-step.test.ts`: "MREC-02: a record with an empty server list registers nothing and reads no declaration"
  - `mcp-server-table.test.ts`: "MREC-02: names the servers the reader re-resolves for a record written before mcpServerConfigs"
- The helpers that serve only these cases, which `tsc` reports under the flip: `legacyRecord` in `builtin-registration-step.test.ts`, and the `servers === undefined` arm and `readonly string[] | undefined` parameter of `storedPlugin` in `mcp-server-table.test.ts`.

## Stragglers

None. Every changed file is in `files_modified`.

## Deviations from Plan

None in the plan's changes. Judgement calls:

1. `remove.test.ts`: the expected state of "keeps exact partial state and silent cleanup residue before retry convergence" gained the six fields. The case asserts that the saved state equals a literal, and the seed of the same file now writes them. That is the case's expected value, not its subject, and the six values are the empty values the seed writes.
2. `event-router.test.ts`: the record of a plugin whose staged config is missing, unparseable, under a traversal slug, or under a relative root gets `hookEntries: []`, because it stages no hook group. The `valid` plugin has two staged slugs, so it gets the entries of both, in slug order (`PreToolUse ""`, `PreToolUse ""`, `SessionStart`). The router reads the staged configs, not `hookEntries`, so neither choice changes what a case routes.
3. Two left cases pass under the schema-only flip (listed above). The plan lists them as left for the flip, and they were not changed.
4. The `tsc` errors under the flip in `legacyRecord` and `storedPlugin` are in helpers that only left cases use. Removing them would change those cases, which the plan forbids.
5. `marketplace/shared.test.ts(99,3)` still fails `tsc` under the flip. 05-04 owns that file.

## Verification

- Each task's file run on the real tree passed: update 167, the five task 2 files 541, the three task 3 files 362.
- `npx fallow dupes` reported no clone group before each commit.
- Each commit hook (`npm run check:commit`) passed. The task 2 commit first failed on the known flake `test/architecture/ssh-git-host.test.ts` "fails a reset, naming the pid, while a held probe still runs"; it passed alone (44 of 44), and the retried commit passed.
- `git show --name-only --format= 0cb7066a d7b65027 9208eb36 -- extensions` prints nothing.
- `npm run check` ran four times on the tree at `9208eb36`. No run exited 0, but every stage passed in at least one run, and each failure was a timing failure in a file this plan does not touch, which passed when run alone. The machine ran other executors at the same time (load average 36 to 55).
  - Run 1: `check:static`, `test:unpaired`, and `test:integration` passed. The adapter cucumber profile passed 2568 of 2570 scenarios. The two failures, `features/plugin/state-generation.feature:168` (Pi printed its "No models available" warning in place of the reload line) and `features/hook/async.feature:508` ("the hook wake logged no start within 19925 ms"), passed together when run alone under the adapter profile.
  - Run 2 and run 4: `check:static` passed, and `test:unpaired` failed only the known flake `test/architecture/ssh-git-host.test.ts` "fails a reset, naming the pid, while a held probe still runs".
  - Run 3: `check:static` and `test:unpaired` passed. `test:integration` failed only `test/integration/subagent-hook-ownership.test.ts` "a main load stops the waiting hook of a child whose Pi died and keeps a live sibling's" (a 30-second wait), which passed alone.
  - The two stages that no full run reached ran alone: the builtin cucumber profile passed 249 of 249 scenarios, and `test:coverage:direct:all` exited 0 (403 records merged).

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- Commits `0cb7066a`, `d7b65027`, and `9208eb36` are on the branch.
- The nine modified files exist, and the three commits change no file under `extensions/`.
