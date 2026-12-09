---
phase: 04-load-without-migrations
plan: 02
subsystem: mcp
tags: [mcp, unstage, update, prune, rollback, rmv-03, nfr-3]
requires:
  - "the MCP bridge's adapter-file writer `withPluginServersKeepingChoices` (D-08-02)"
provides:
  - "an MCP unstage (uninstall, disable, prune) that reads and writes mcp-adapter.json alone"
  - "an update and reinstall swap whose one MCP write is mcp-adapter.json"
  - "a prune rollback snapshot without mcp.json"
  - "features/mcp-server/legacy-entries.feature with the uninstall and update RMV-03 scenarios"
affects: [the load's AMIG-01 removal, the stage's legacy branch removal, which adds the install scenario to legacy-entries.feature]
actuals:
  tokens: 26400
  tasks: 2
  commits: 3
plan_head_before: 0ed9ca54eaaeae8482f635eb18e717c549f7a7bb
plan_head_after: 9f38a48a2525dd243ec649509eabd47a3ae55ddb
tech-stack:
  added: []
  patterns: []
key-files:
  created:
    - features/mcp-server/legacy-entries.feature
    - .planning/phases/04-load-without-migrations/04-02-SUMMARY.md
  modified:
    - extensions/pi-claude-marketplace/bridges/mcp/unstage.ts
    - extensions/pi-claude-marketplace/bridges/mcp/types.ts
    - extensions/pi-claude-marketplace/shared/errors-bridges.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/prune-rollback.ts
    - test/bridges/mcp/unstage.test.ts
    - test/shared/errors-bridges.test.ts
    - test/orchestrators/marketplace/shared.test.ts
    - test/orchestrators/plugin/uninstall.test.ts
    - test/orchestrators/plugin/install-flow-ledger.test.ts
    - test/orchestrators/plugin/update-swap.test.ts
    - test/orchestrators/plugin/prune-rollback.test.ts
    - test/orchestrators/plugin/prune.test.ts
    - features/mcp-server/legacy-move.feature
key-decisions:
  - "RMV-03: the unstage keeps one shared write step, `unstageTarget(target | undefined, owner)`, that both `unstageMcpServers` and `unstageAllOwnedMcpServers` call, so the no-entry branch that reset's loop cannot reach stays covered through the per-plugin unstage"
  - "RMV-03: the two landed-disabled install cases in install-flow-ledger.test.ts seed no mcp.json, because the install stage's legacy branch, which the stage plan removes, still rewrites it"
  - "NFR-3: with the mcp.json snapshot gone, the prune rollback's backup slots are agents index, mcp adapter, state, config, and local config, consecutive after the artifacts"
patterns-established: []
requirements-completed: []
duration: about 2 h 15 min
completed: 2026-12-06
status: complete
---

# Phase 4 Plan 02: Uninstall, Update, and Prune Leave mcp.json Alone Summary

**`uninstall`, `disable`, `prune`, `update`, and `reinstall` now write a plugin's MCP servers to `mcp-adapter.json` alone, and two `@mcp` scenarios prove that an uninstall and an update keep a release 0.19.2 `mcp.json` byte for byte under both MCP implementations.**

RMV-03 is advanced, not completed: the install stage's legacy branch and the load's move still write `mcp.json` until their own plans land.

## Performance

- **Duration:** about 2 h 15 min, most of it the commit hooks (the first lint ran from an empty ESLint cache) and the cucumber and integration runs
- **Completed:** 2026-12-06
- **Tasks:** 2 of 2
- **Files:** 16 files changed, 387 insertions, 1147 deletions

## Accomplishments

- `unstageMcpServers` reads one target, `mcp-adapter.json`, with `ADAPTER_SERVER_KEYS`, and writes it with `withPluginServersKeepingChoices`. It never opens `mcp.json`, so an unparseable `mcp.json` no longer stops an uninstall. Every notice names `mcp-adapter.json`, and the `ca-file-removed` notices follow unconditionally (D-PG9-14). `checkOwnedMcpServers` and `unstageAllOwnedMcpServers`, which `reset` calls, behave as before.
- `McpUnstagePartialError`, its AFILE-04 doc, and the matching catch arm of `cascadeUnstagePlugin` are gone: with one target file, a partial write cannot happen. A failure of the MCP write is now the plugin's cause unchanged.
- `commitUpdatePhase3a` no longer calls `removeLegacyMcpEntries` after `commitPreparedMcp`; its notices are the stage's alone. Reinstall runs the same swap.
- `preparePruneRollback` no longer snapshots `mcp.json`; the manifest and the metadata restore loop no longer name it.
- `features/mcp-server/legacy-entries.feature` (2 scenarios) and `legacy-move.feature` without its reinstall scenario (22 scenarios).

## Task Commits

1. **Task 1: An uninstall, a disable, or a prune removes a plugin's servers from mcp-adapter.json alone** - `93f0d28c` (fix)
2. **Task 2: An update or a reinstall writes mcp-adapter.json alone, and a prune stops snapshotting mcp.json** - `9a5ce22b` (fix)
3. **Task 2 straggler: the prune owner test reads the adapter file's new backup slot** - `9f38a48a` (test)

## Failing without the change

- **An uninstall leaves the plugin's entries in a release 0.19.2 mcp.json (RMV-03):** with `unstage.ts`, `errors-bridges.ts`, and `marketplace/shared.ts` put back to `0ed9ca54`, the adapter profile fails the last step, `the mcp configuration file "mcp.json" of the project scope holds this text:`, because the unstage rewrote `mcp.json` to `{"mcpServers": {}}`. With the change it passes under both profiles.
- **An update leaves the plugin's entries in a release 0.19.2 mcp.json (RMV-03):** with `update-swap.ts` put back to `93f0d28c` (Task 1 applied), the adapter profile fails the same `mcp.json` step for the same reason: the swap's legacy removal emptied it. With the change it passes under both profiles.

## Deleted tests and scenarios

Unit cases whose subject was a write to the legacy `mcp.json`:

- `test/bridges/mcp/unstage.test.ts`
  - "AFILE-01: lists adapter names first, then legacy names not already listed" (the unstage reads one file, so there is no cross-file order)
  - "AFILE-01: leaves a legacy mcp.json with no owned entry unwritten" (the unstage never opens `mcp.json`)
  - "AFILE-04: reports dropped comments for a commented legacy mcp.json it rewrites" (no `mcp.json` rewrite exists)
  - "AFILE-04: reports the adapter file before the legacy file when both held comments" (same)
  - "AFILE-04: a failed legacy write after the adapter rewrite reports the adapter file's names and notice" (the partial error is gone)
  - "AFILE-06: a failed legacy write reports the override the adapter file already wrote back" (same)
  - "TR-03: a failed legacy write does not report a name the legacy file still holds as removed" (same)
- `test/shared/errors-bridges.test.ts`: `describe("McpUnstagePartialError")` and its case (the class is gone)
- `test/orchestrators/marketplace/shared.test.ts` (and the helper `lockLegacyMcpJson` with the `chmod` and `chmod-denial.ts` imports only it used)
  - "AFILE-04: cascadeUnstagePlugin reports the adapter file's servers and notice when the legacy write fails" (the partial arm is gone)
  - "TR-03: cascadeUnstagePlugin keeps a server the unwritten legacy mcp.json still holds" (same)
  - "TR-03 / ANAME-01: cascadeUnstagePlugin reports the declared name of a legacy mcp.json entry under that name" (the unstage never reads `mcp.json`)
  - "TR-03 / ANAME-01: cascadeUnstagePlugin maps the keys a failed legacy write still removed to declared names" (the partial arm is gone)
- `test/orchestrators/plugin/update-swap.test.ts`: "AMIG-02: a legacy removal that fails records an mcp phase failure and keeps both entries" (the swap makes no legacy removal), with the `chmod`, `symlink`, and `chmod-denial.ts` imports only it used
- `test/orchestrators/plugin/prune-rollback.test.ts`: "MCP edit before unstage observation stays current and retains its backup". Retargeted to `mcp-adapter.json`, it is the same case as "AFILE-01: an adapter edit during rollback stays current with its original in the backup": the same seed bytes, one independent write after the snapshot, the `mcp adapter` failure, the live edit kept, and the original in backup slot 5.

Scenario:

- `features/mcp-server/legacy-move.feature`: "The reinstall that the move notice names moves a git plugin's entries out of mcp.json (AMIG-02)" (the reinstall no longer moves entries), and "or a reinstall" left the description.

## Converted tests

- `test/bridges/mcp/unstage.test.ts`
  - "AFILE-01: removes the plugin's legacy mcp.json entries and keeps foreign entries" -> "RMV-03: removes the plugin's entries from mcp-adapter.json and leaves the scope's mcp.json unchanged" (bytes, inode, and mtime of `mcp.json` unchanged)
  - "D-08-02: the adapter file stores a removed entry's user choices and the legacy mcp.json never gains the member" -> "D-08-02: the adapter file stores a removed entry's user choices" (legacy half stripped)
  - "AFILE-01: an unparseable legacy mcp.json refuses before the adapter file is written" -> "RMV-03: an unparseable mcp.json does not stop the unstage of mcp-adapter.json"
  - "AFILE-01: creates no legacy mcp.json when none exists" -> "RMV-03: creates no mcp.json when none exists"
  - "AFILE-06: each rewritten file reports its comments notice, then one override-restored fact per override it writes back" -> "AFILE-06: a rewrite reports its comments notice, then one override-restored fact per override it writes back" (legacy half stripped)
  - "D-PG9-14: an unstage reports each adapter entry it removes with a user caFile, after its override-restored facts" keeps its title; its `mcp.json` seed, which the unstage no longer reads, is gone
  - "rethrows a failed adapter write unchanged when no file was rewritten" -> "rethrows a failed adapter write unchanged" (only the errno assertion)
- `test/orchestrators/plugin/uninstall.test.ts`
  - "AFILE-01: uninstall also removes the plugin's legacy mcp.json entries" -> "RMV-03: uninstall leaves the plugin's marked entries in the scope's mcp.json" (`mcp.json` byte for byte, the adapter file ends `{"mcpServers": {}}`)
  - "AFILE-04: uninstall --prune reports the notice once for the primary and its pruned dependencies" keeps its title: both plugins' entries sit in one commented `mcp-adapter.json`, the run shows one comments notice naming that file, a commented `mcp.json` stays byte for byte, and the adapter file ends `{"mcpServers": {}}`
- `test/orchestrators/plugin/install-flow-ledger.test.ts`: "AFILE-04: an install that lands disabled reports the notices of both its stage and its disable cascade" and "AFILE-04: an install that lands disabled and whose state save fails reports both rewrites' notices" keep their titles. Each seeds a commented `mcp-adapter.json` holding a marker-less user override under `plugin_hello_server1_` (new helper `writeCommentedProjectOverrideFile`) and no `mcp.json`; the run shows the stage's comments notice alone, because the disable cascade's `override-restored` notice cancels the stage's `override-kept` notice, and the adapter file ends with the override written back (`RESTORED_OVERRIDE_BYTES`). See Deviation 1.
- `test/orchestrators/plugin/update-swap.test.ts`: "AMIG-02: a swap removes the plugin's marked mcp.json entries after the MCP commit and reports them after the stage notices" -> "RMV-03: a swap leaves the plugin's marked mcp.json entries unchanged and reports the stage notices alone"
- `test/orchestrators/plugin/prune-rollback.test.ts`: every `mcpJsonPath` use and every `["mcp"]` phase expectation now names `mcpAdapterJsonPath` and `mcp adapter`, the seed writes the adapter file, and the backup slots shift down by one (adapter 5, state 6, config 7). Further edits:
  - "NFR-3: MCP config files holding the recorded unstage bytes restore from their backups" -> "NFR-3: an adapter file holding the recorded unstage bytes restores from its backup" (legacy half stripped)
  - "AFILE-01: a missing adapter file stays absent after rollback" removes the adapter file the seed now writes before the snapshot
  - "PRUNECFG-01: the recovery manifest lists both config layers after the state entry, and an absent layer stays absent" pins the new slots
  - "NFR-3: a failed restore write leaves the adapter file in place and keeps its backup" and "NFR-3: an adapter removed after the rollback reads the recorded unstage write stays absent with its backup" list the scope directory without `mcp.json`, which the seed no longer writes

## Stragglers

- `test/orchestrators/plugin/prune.test.ts`: "a concurrent MCP edit survives failed save with its original in recovery backup" pinned the adapter file's backup at slot 4. With the `mcp.json` snapshot gone, the adapter file takes slot 3, after the agents index. The case now pins slot 3 in the manifest and reads the original from it. The Task 2 commit hook did not run this pair, because only the staged pairs get direct coverage, so `npm run check` found it; it landed in its own commit, `9f38a48a`, because the task commit was already made. The file is not in 04-01's list.

## Decisions Made

- The unstage's shared write step takes an optional target, so `unstageAllOwnedMcpServers` keeps the no-entry case without a branch that only a concurrent edit could reach (100% direct coverage).
- The `droppedMcpServers` doc in `marketplace/shared.ts` no longer cites the legacy `mcp.json` as a place an entry sits under its declared name.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug in the plan's expectation] The landed-disabled install cases cannot keep a seeded mcp.json byte for byte, and they show no override notices**

- **Found during:** Task 1
- **Issue:** The plan asked these two cases to keep a seeded legacy `mcp.json` byte for byte and to pin an `override-kept` and an `override-restored` notice. The run shows two different facts. First, the install stage's own legacy branch (`bridges/mcp/stage.ts`, which the stage plan owns) still rewrites `mcp.json` during the install, so its bytes cannot stay while that branch lives. Second, `mcpConfigNoticeSurfaces` drops an `override-kept` notice that a later `override-restored` notice for the same server cancels, and renders no `override-restored` notice. So the user-visible result is the stage's comments notice alone, as the existing case "AFILE-06: an install that lands disabled writes the override back and shows no override notice" already shows.
- **Fix:** The two cases seed no `mcp.json`. They pin what the run shows: the one comments notice. They also check that the adapter file ends with the override written back, so the disable cascade's write is proven. If the cascade's notices were lost, the `override-kept` notice would show, so the pinned notice list still covers the cascade.
- **Files modified:** `test/orchestrators/plugin/install-flow-ledger.test.ts`
- **Commit:** `93f0d28c`

**2. [Rule 1 - Bug in the plan's expectation] The uninstall scenario's results table has no notices column**

- **Found during:** Task 1
- **Issue:** The `command reports these results` step takes its columns from the fields the results carry (`recordTable` in `features/lib/field-rows.ts`). No result of the uninstall carries a `notices` field, so the stated `notices` column failed the table comparison.
- **Fix:** Both scenarios use the table `kind | severity | needs reload`, as `legacy-move.feature` does for a row with no notices.
- **Files modified:** `features/mcp-server/legacy-entries.feature`
- **Commit:** `93f0d28c`

**3. [Rule 3 - Blocking] Prune-rollback directory listings named mcp.json**

- **Found during:** Task 2
- **Issue:** Two cases list the scope directory, and the old seed wrote `mcp.json` there. After the seed moved to the adapter file, the listings still expected `mcp.json`.
- **Fix:** The listings drop `mcp.json`.
- **Files modified:** `test/orchestrators/plugin/prune-rollback.test.ts`
- **Commit:** `9a5ce22b`

**4. [Rule 3 - Blocking] The prune owner test pinned the old backup slot**

- **Found during:** the `npm run check` gate after Task 2
- **Issue:** see Stragglers.
- **Fix:** slot 4 -> 3 in the manifest expectation and the backup read.
- **Files modified:** `test/orchestrators/plugin/prune.test.ts`
- **Commit:** `9f38a48a`

The known `ssh-git-host.test.ts` flake ("fails a reset, naming the pid, while a held probe still runs") failed the first Task 1 commit hook. It passed when run alone, and the retried commit passed.

## Verification

- Task 1: `npm run typecheck`, the five owner tests, direct coverage of `unstage.ts`, `errors-bridges.ts`, and `marketplace/shared.ts`, `npm run fallow`, `npm run check:features`, ESLint on the changed files, and the uninstall scenario under both profiles all passed. `npm run test:modules` passed on the Task 1 tree.
- Task 2: `npm run typecheck`, the two owner tests, direct coverage of `update-swap.ts` and `prune-rollback.ts`, `npm run check:features`, `legacy-entries.feature` and `legacy-move.feature` under both profiles (24 scenarios each), and `npm run test:integration` passed before the commit. `npm run check` on the committed tree at `9a5ce22b`: `check:static`, `test:unpaired`, `test:integration`, and `test:cucumber` passed (2589 adapter and 269 builtin scenarios); `test:coverage:direct:all` failed on the straggler in `prune.test.ts`. After its fix at `9f38a48a`, whose commit hook ran `check:static`, `test:unpaired`, and the pair's direct coverage, `test:coverage:direct:all` passed (406 records merged). The other steps read no changed input, so their results carry over.
- Acceptance greps: `McpUnstagePartialError` 0; `mcpJsonPath` in `unstage.ts` 0 and in `prune-rollback.ts` 0; `withPluginServers[^K]|PI_MCP_SERVER_KEYS` in `unstage.ts` 0; `removeLegacyMcpEntries` in `update-swap.ts` 0; `legacy-move.feature` scenarios 22; `legacy-entries.feature` scenarios 2.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- `features/mcp-server/legacy-entries.feature` exists.
- `93f0d28c`, `9a5ce22b`, and `9f38a48a` are ancestors of HEAD.
