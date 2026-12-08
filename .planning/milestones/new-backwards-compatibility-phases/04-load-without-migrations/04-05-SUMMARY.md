---
phase: 04-load-without-migrations
plan: 05
subsystem: mcp
status: complete
tags: [mcp, stage, notify, wire, rmv-03, nfr-3]
requires:
  - "04-02: the unstage, update swap, and prune rollback write mcp-adapter.json alone"
  - "04-03: the load's MCP move is gone"
  - "04-04: the mcp-migration notice kind is gone"
provides:
  - "an MCP stage, commit, replace, and rollback that read and write only the scope's mcp-adapter.json"
  - "the RMV-03 install scenario in features/mcp-server/legacy-entries.feature"
  - "a notification vocabulary, JSON/RPC wire, and committed schema with no leftover-removed kind (schemaVersion 1)"
affects:
  - "install, reinstall, enable, the install cascades, the reconcile install, and import (no mcp.json write, no mcp.json notice)"
  - "JSON and RPC consumers (one mcp config notice kind fewer)"
  - "DOC-03 (the stale mcp.json and leftover passages of docs/output-catalog.md and docs/mcp-compatibility.md)"
tech-stack:
  added: []
  patterns: []
key-files:
  created:
    - .planning/phases/04-load-without-migrations/04-05-SUMMARY.md
  modified:
    - extensions/pi-claude-marketplace/bridges/mcp/stage.ts
    - extensions/pi-claude-marketplace/bridges/mcp/types.ts
    - extensions/pi-claude-marketplace/bridges/mcp/adapter-doc.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - extensions/pi-claude-marketplace/shared/notification-types.ts
    - extensions/pi-claude-marketplace/shared/notification-resolve.ts
    - extensions/pi-claude-marketplace/shared/notification-mcp.ts
    - extensions/pi-claude-marketplace/shared/notification-json.ts
    - extensions/pi-claude-marketplace/shared/notification-wire.ts
    - extensions/pi-claude-marketplace/shared/notification-dispatch.ts
    - schema/claude-plugin.schema.json
    - docs/json-output.md
    - features/mcp-server/legacy-entries.feature
    - test/bridges/mcp/stage.test.ts
    - test/bridges/mcp/types.test.ts
    - test/bridges/mcp/adapter-doc.test.ts
    - test/bridges/mcp/index.test.ts
    - test/orchestrators/plugin/install-outcome.test.ts
    - test/architecture/mcp-config-notices.test.ts
    - test/shared/notification-resolve.test.ts
    - test/shared/notification-mcp.test.ts
    - test/shared/notification-json.test.ts
    - test/shared/notification-dispatch.test.ts
  deleted:
    - extensions/pi-claude-marketplace/bridges/mcp/legacy.ts
    - test/bridges/mcp/legacy.test.ts
decisions:
  - "The AFILE-05 / MC-4 collision walk keeps reading mcp.json and exempts the plugin's own marked entries (orchestrator decision, locked)."
  - "The leftover-removed kind leaves the wire under schemaVersion 1, as the kinds of the retired migrations did."
  - "AMIG-01 leaves the union-level ID lists of the shared notification modules, because the kind it cited there is gone."
metrics:
  duration: "about 1 h 40 min"
  completed: 2026-12-06
actuals:
  tokens: 28500
  tasks: 2
  commits: 2
plan_head_before: ecccd03e16482d2b49b8a86d974b1710b8127c41
plan_head_after: 5af9dbd9
---

# Phase 4 Plan 05: Stage MCP servers into mcp-adapter.json alone Summary

An install, reinstall, enable, or install cascade now stages a plugin's MCP servers into the scope's `mcp-adapter.json` and nothing else: a release 0.19.2 `mcp.json` and the plugin's marked entries in it stay byte for byte until `/claude:plugin reset` removes them, and the `leftover-removed` notice kind is gone from the code, the wire, the schema, and `docs/json-output.md` (RMV-03).

## Commits

| Task | Commit | Title |
|------|--------|-------|
| 1 | `2ee1a647` | fix(mcp): stage plugin servers into mcp-adapter.json alone |
| 2 | `5af9dbd9` | refactor(notify): remove the leftover-removed mcp notice kind |

## What changed

- `bridges/mcp/stage.ts`: prepare no longer reads the plugin's marked entries in `mcp.json`, computes no leftovers or stubs, and emits no leftover notices. The AS-8 noop holds when the plugin declares no server and owns no entry in the target. Past it, the next document is `withPluginServersKeepingChoices(...)` with no filter, the comments notice depends on `config.hadComments` alone, and the result always carries `_nextDoc`. `PriorFile.legacy`, `NOTHING_REMOVED`, and `removeLegacy` are gone; `restoreFiles` keeps its reverse-order loop with no early stop; `replacePreparedMcp` returns `{ kind: "replaced", prepared }`. The header and the docs of prepare, commit, replace, and rollback say the stage never reads or writes `mcp.json` (RMV-03, RST-05) and that the collision check still walks every source (AFILE-05, MC-4). The collision check (`otherDeclarers`, `assertNoMcpCollisions`) is unchanged.
- `bridges/mcp/types.ts`: `_nextDoc` is required; `_legacy`, `McpReplacementReplaced.legacy`, `McpLeftoverPlace`, `RemoveLegacyMcpInput`, and `RemoveLegacyMcpResult` are gone.
- `bridges/mcp/adapter-doc.ts`: `withPluginServers` is no longer exported; the `restoredOverrideNames` doc names `withPluginServersKeepingChoices`.
- `orchestrators/plugin/install-outcome.ts`: `mcpPhase` pushes no legacy notices; its undo comment says a failed install restores `mcp-adapter.json` to its prior bytes, comments included (AFILE-04, NFR-3).
- The shared notification modules, the wire, the regenerated schema, and `docs/json-output.md` lose the `leftover-removed` kind. `schemaVersion` stays 1.

## Wire and schema changes

- `schema/claude-plugin.schema.json`: the `leftover-removed` member of the MCP config notice union is gone (12 lines). `schemaVersion` is still the constant 1.
- `docs/json-output.md`: the section order (`mcp-config-notices`) and `McpConfigNoticeKind` drop `leftover-removed`.

## Failing without the change

`features/mcp-server/legacy-entries.feature`, "An install leaves the plugin's entries in a release 0.19.2 mcp.json (RMV-03)". With the four production files of Task 1 put back to their `ecccd03e` content (and `legacy.ts` restored), the adapter profile ran 4 scenarios, 3 passed and 1 failed: the step `Then the mcp configuration file "mcp.json" of the project scope holds this text:` failed, because the install had rewritten the file to `{"mcpServers": {}}`. The command-results and results-list steps passed before and after, so the reported tally (`cascade`, `info`, needs reload `true`, row `installed`) is the one the plan derived. After the change the scenario passes under both the adapter and the builtin profiles.

## Deleted tests

- `test/bridges/mcp/legacy.test.ts` (whole file): it tested `bridges/mcp/legacy.ts`, which is deleted.
- `test/bridges/mcp/stage.test.ts`, prepare cases that tested the leftover and legacy-name computation the stage no longer does: "drops a same-scope leftover from the next doc and reports it after the tool-rules notices", "keeps a same-scope stub whose old name a project .mcp.json still defines and reports nothing", "removes a same-scope panel copy even when a project .mcp.json defines its old name", "keeps a same-scope marker-less full definition without directTools under an old name and reports nothing", "a user-scope stage leaves the project mcp-adapter.json stubs to the reload move", "a plugin with no servers but legacy names stages with no target doc and keeps a commented file's comments", "a plugin with no servers drops its leftovers from a commented file and reports both" (all AMIG-01).
- `test/bridges/mcp/stage.test.ts`, replace and rollback cases that tested the `mcp.json` removal and its restore: "a plugin with no servers removes its legacy entries and creates no mcp-adapter.json" (AMIG-01), "a legacy step that fails restores the target and rethrows", "a legacy removal whose mcp.json restore leaks leaves the adapter file as written", "restores mcp.json and the target to their exact prior bytes", "when mcp.json cannot be restored the adapter file keeps the new entries and the leak names mcp.json" (AMIG-02). The helpers only they used went with them: `lockedLink`, `ACME_ENTRY`, `EMPTIED_LEGACY_ACME_TEXT`, and the imports `chmod`, `symlink`, `ManualRecoveryError`, `CHMOD_DENIAL_HINT`, `chmodDeniesThisProcess`.
- `test/bridges/mcp/types.test.ts`: `preparedMcpLegacyOnly`, the `_legacy` owner check, "replaced handles always report the legacy removal", the `RemoveLegacyMcpInput` and `RemoveLegacyMcpResult` literals, and the removal-result check: the types are gone. "exact optional properties reject an explicit undefined pending document" became "a staged preparation requires its pending document".
- `test/shared/notification-mcp.test.ts`: "control characters in a leftover's old name render as \u escapes", "line separators and format characters in a leftover's old name render as \u escapes" (AMIG-01), and "line separators and format characters in a leftover's plugin name render as \u escapes" (AMIG-03): they rendered the deleted line. `printable` keeps 100% direct coverage through the other cases.
- `test/shared/notification-resolve.test.ts`: the AMIG-01 row of the per-kind redaction table and "leftover-removed notices group after the tool-rules section, with a notice each".
- `test/architecture/mcp-config-notices.test.ts`: the `mcp-leftover-removed` row.

Converted, not deleted: `stage.test.ts` "RMV-03: replaces the target and leaves the scope's mcp.json byte for byte" (was the AMIG-02 replace case), "RMV-03: writes only the target and never touches mcp.json or the project file", "MC-6 / NFR-3: skips a rewrite whose bytes equal the file's ..."; `install-outcome.test.ts` "RMV-03: an install over a commented mcp.json reports only the adapter file's notice and leaves mcp.json byte for byte" and "RMV-03 / NFR-3: a later-phase failure leaves mcp.json and restores mcp-adapter.json byte for byte"; `adapter-doc.test.ts` the 15 `withPluginServers` cases now run on `withPluginServersKeepingChoices` under "withPluginServersKeepingChoices over a document with no choice store", every expectation unchanged; `notification-resolve.test.ts` "D-PG9-14: ca-file-removed notices group after the tool-rules-unenforced section" (was "... after the leftover-removed section", now with a tool-rules notice in place of the leftover); the multi-kind cases of `notification-json.test.ts` and `notification-dispatch.test.ts` drop the leftover element.

## Orphans

`npx fallow dead-code` reported no issue after Task 1 and after Task 2. The one export the plan named, `withPluginServers` (`adapter-doc.ts`), lost its `export` as planned: only `withPluginServersKeepingChoices` in its own module calls it. Of what `legacy.ts` imported, every name still has a production consumer (`isFullDefinition`, `PI_MCP_SERVER_KEYS`, `McpServerKey`, `walkMcpSources`, `McpSourceDeclaration`, `CLAUDE_MARKETPLACE_MARKER_KEY`, `isOwnedBy`, `isPlainObject`, `safeSet`), and `test/chmod-denial.ts` keeps other importers.

## Stragglers

None. Every touched file is in `files_modified`.

## Left for DOC-03

- `docs/output-catalog.md` 1743: the sentence that counts `mcp.json` among the independent writers.
- `docs/output-catalog.md` 5443: "The commands that stage a plugin's MCP servers also rewrite the scope's `mcp.json` to remove the plugin's old entries there, so the file can be `mcp.json` for them too."
- `docs/output-catalog.md` 5455: "When a staging command removes a plugin's old entries from the scope's `mcp.json` and that file is not a valid MCP config, the file is left unchanged with this notice for `mcp.json` ..."
- `docs/output-catalog.md` 5509-5520: the "Old MCP server settings removed (AMIG-01)" block (`catalog-state: mcp-leftover-removed`).
- `docs/mcp-compatibility.md` 13, 153, 262, 603, 675, 693-709, 738, 806: passages that describe the `/reload` move of `mcp.json` entries into `mcp-adapter.json` (AMIG-01, AMIG-04), which no longer runs.
- Outside the plan's files, `bridges/mcp/marker.ts` 196 and 202, `domain/mcp-server-features.ts` 424 and 548, and `orchestrators/reset/legacy/mcp-json.ts` 8 still cite AMIG-01; the plan keeps them.

## Baselines

The plan's baselines were taken at `c55c144d`. At `ecccd03e` (after waves 1-3):

| Check | Plan HEAD | At ecccd03e | After |
|-------|-----------|-------------|-------|
| `mcpJsonPath` in `stage.ts` | 5 | 5 | 0 |
| files naming `mcpJsonPath` outside reset, info, locations | 5 (2 after 04-02/04-03) | 2 | 0 |
| legacy symbol grep | 70 | 61 | 0 |
| `_legacy` | 10 | 10 | 0 |
| `mcpReplacement.legacy` | 1 | 1 | 0 |
| `readonly _nextDoc?: RawMcpDoc` | 1 | 1 | 0 |
| `export function withPluginServers(` | 1 | 1 | 0 |
| `legacy-entries.feature` scenarios | 3 after 04-03 | 3 | 4 |
| `AMIG-0[1-4]` in the eight Task 1 files | 42 | 40 | 0 |
| leftover kind grep | 86 | 69 | 0 |
| `"leftover-removed"` in the schema | 2 (1 after 04-04) | 1 | 0 |

## Deviations from Plan

### Judgement calls

**1. AMIG-01 left the union-level ID lists of the shared notification modules**

- **Found during:** Task 2
- **Issue:** The plan said those lists (`notification-types.ts` `McpConfigNotice`, `notification-resolve.ts` section order, `notification-mcp.ts` `mcpConfigNoticeLine`, `notification-wire.ts` `MCP_CONFIG_NOTICE`, `notifyMcpConfigNotices`) cite none of the retired move's IDs after 04-04. They each still cited AMIG-01, which stood for the `leftover-removed` kind.
- **Fix:** AMIG-01 left each list with the kind; the other IDs stay. The `McpToolRulesUnenforcedNotice` doc keeps ANAME-07 only, as Task 1 does for `toolRuleNotices`. The header ID list of `test/architecture/mcp-config-notices.test.ts` also drops AMIG-01.
- **Commit:** `5af9dbd9`

**2. A resolver test converted instead of deleted**

- "D-PG9-14: ca-file-removed notices group after the leftover-removed section" pinned the ca-file section's place against the deleted section. It now uses a `tool-rules-unenforced` notice, the section before `ca-file-removed`, so it still proves the order.

**3. The plan-commit ledger file was not written**

- The sandbox refused writes under the worktree's git directory, so `plan_head_before` is the dispatch base `ecccd03e`, which `git merge-base --is-ancestor` confirmed, and `commits: 2` is `git rev-list --count ecccd03e..HEAD`.

### Auto-fixed Issues

None.

The known `test/architecture/ssh-git-host.test.ts` flake ("fails a reset, naming the pid, while a held probe still runs") failed the first `npm run check` run. It passed alone (44 of 44), and the check was run again.

## Verification

- Task 1, before its commit: `npm run typecheck`; the five owner test files (313 pass); direct coverage of `stage.ts`, `adapter-doc.ts`, `install-outcome.ts` (exit 0); `npm run lint`, `npm run fallow`, `npm run check:features` (exit 0); `legacy-entries.feature` under the adapter and builtin profiles (4 of 4 each); `npm run test:integration` (exit 0); `npm run test:cucumber` (adapter 2567, builtin 249, all passed). The commit hook (`check:commit`) passed.
- Task 2, before its commit: `npm run typecheck`; `npm run schema:generate`; the nine named test files (901 pass); direct coverage of the five shared modules (exit 0); `npx fallow dead-code` (no issue). The commit hook passed.
- `npm run check` on the combined tree at `5af9dbd9`: exit 0 on the second run (static checks passed; cucumber adapter 2567 and builtin 249 scenarios passed; integration, unpaired tests, and direct coverage of every pair passed). The first run failed only on the known flake below.
- `git diff --stat ecccd03e..HEAD -- docs/output-catalog.md` is empty.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- `extensions/pi-claude-marketplace/bridges/mcp/legacy.ts` and `test/bridges/mcp/legacy.test.ts` are absent.
- Commits `2ee1a647` and `5af9dbd9` are ancestors of HEAD.
