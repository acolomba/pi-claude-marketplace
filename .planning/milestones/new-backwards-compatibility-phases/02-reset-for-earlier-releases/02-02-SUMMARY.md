---
phase: 02-reset-for-earlier-releases
plan: 02
subsystem: reset
status: complete
tags: [reset, mcp, legacy, RST-05]
requires:
  - bridges/mcp/adapter-doc.ts (readMcpConfigDoc, PI_MCP_SERVER_KEYS)
  - bridges/mcp/marker.ts (markerOwnerOf)
  - shared/atomic-json.ts (atomicWriteJson)
provides:
  - readLegacyMcpJson(filePath): Promise<McpConfigDoc | undefined>
  - removeLegacyMcpJsonEntries(filePath, config, scope): Promise<readonly McpConfigNotice[]>
affects:
  - the reset sweep wiring, which calls both functions
tech-stack:
  added: []
  patterns:
    - Object.fromEntries filter over the server map, so key order and the other top-level members are kept
    - isDeepStrictEqual(kept, { mcpServers: {} }) decides deletion of an emptied file
key-files:
  created:
    - extensions/pi-claude-marketplace/orchestrators/reset/legacy/mcp-json.ts
    - test/orchestrators/reset/legacy/mcp-json.test.ts
  modified: []
decisions:
  - "A non-object mcp.json top level reads as no document (undefined), as the AMIG-01 reader decides today; invalid JSONC and a non-object mcpServers reject with McpConfigFileError."
  - "The read uses a promise .catch rather than a try/catch, and the removal maps the top level through a Map of server keys, so no clone group with bridges/mcp/legacy.ts forms and no branch is uncoverable."
  - "An emptied file is deleted only when the result is exactly { mcpServers: {} }; any other remaining member keeps the file, written back with an empty server map."
metrics:
  duration: ~25min
  completed: 2026-12-06
requirements: [RST-05]
actuals:
  tokens: 4000
  tasks: 2
  commits: 2
plan_head_before: 0c2d47848632ed5d2730c2a707f34cc5c69ffd29
plan_head_after: cf9025cdd1f71b2c27ad9bd4046e1c90bc4ba5e1
---

# Phase 2 Plan 02: Legacy mcp.json reader and removal for reset Summary

Reset now owns its own reader and remover for the marked server entries that releases 0.1.0 to 0.19.x wrote into a scope's `mcp.json`. It recognizes an entry only through a well-formed `_piClaudeMarketplace` marker (`markerOwnerOf`), refuses corrupt files before any write, keeps the user's entries and other top-level members in order, deletes a file that ends up empty, and reports dropped comments once.

## Tasks

| Task | Name | Commit | Files |
| ---- | ---- | ------ | ----- |
| 1 | Find the marked entries of a release 0.19.2 mcp.json and remove them, keeping the user's | 5656dbc3 | `orchestrators/reset/legacy/mcp-json.ts`, `test/orchestrators/reset/legacy/mcp-json.test.ts` |
| 2 | Delete an emptied mcp.json and report dropped comments | cf9025cd | same two files |

## What was built

- `readLegacyMcpJson(filePath)`: reads with `readMcpConfigDoc(filePath, PI_MCP_SERVER_KEYS)`. A `top-level-not-object` defect gives `undefined`. Every other error, such as invalid JSONC, a non-object `mcpServers`, or EISDIR, propagates unchanged. It returns the document only when at least one `mcpServers` entry has an owner.
- `removeLegacyMcpJsonEntries(filePath, config, scope)`: builds the new top level from `config.doc` in order and filters each server map to its unmarked entries. If the result is exactly `{ mcpServers: {} }`, it runs `rm(filePath, { force: true })`. Otherwise it writes the result with `atomicWriteJson`. It returns `[{ kind: "comments-dropped", scope, file: "mcp.json" }]` when `config.hadComments` is true, else `[]`. Write and delete errors propagate.
- The module imports nothing from `bridges/mcp/legacy.ts` or `orchestrators/reconcile/mcp-migration.ts`.
- 22 owner tests. The fixtures are the exact text 0.19.2 wrote, plus JSONC variants. The tests cover key order and values by comparing bytes, malformed markers, the five no-document shapes plus the missing file, the two defects with the bytes kept, EISDIR, deletion, an emptied map with another member, the comment notice on a rewrite and on a deletion, trailing commas only, the user scope, and EACCES on a read-only directory (guarded by `chmodDeniesThisProcess`). Direct coverage is 100%.

## Verification

- `node --import scripts/isolated-pi-home.mjs --test test/orchestrators/reset/legacy/mcp-json.test.ts`: 22 pass.
- `npm run test:coverage:direct -- test/orchestrators/reset/legacy/mcp-json.test.ts`: exit 0 (100%).
- ESLint, `tsc --noEmit`, and `npx fallow dead-code` are clean. `npx fallow dupes` reports no group that names `mcp-json.ts`.
- The commit hook (`npm run check:commit`) passed for both commits.
- The tracer gate ran `<verify>` again end to end after Task 1, and it passed before Task 2 started.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Test cleanup order for the read-only case**
- **Found during:** Task 2
- **Issue:** node:test runs `t.after` hooks in the order they were registered. The directory removal ran before the mode restore, so the EACCES case failed in cleanup and left a temporary directory behind.
- **Fix:** `mcpJsonPath` now registers one hook that restores mode 0o700 and then removes the directory. `makeReadOnly` only checks the guard and runs chmod.
- **Files modified:** `test/orchestrators/reset/legacy/mcp-json.test.ts`
- **Commit:** cf9025cd

Note: the plan's executor protocol describes one worktree that all wave-1 plans share. This run had its own worktree, so commits used pathspecs with a message file in the scratch folder, as the dispatch instructed.

## Fallow markers

- `extensions/pi-claude-marketplace/orchestrators/reset/legacy/mcp-json.ts:1`: `// fallow-ignore-file unused-file -- consumed once the reset sweep calls it (RST-05)`. `fallow dead-code` asked for this one. It asked for no `unused-export` marker, and no `code-duplication` marker was needed.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/orchestrators/reset/legacy/mcp-json.ts
- FOUND: test/orchestrators/reset/legacy/mcp-json.test.ts
- FOUND: 5656dbc3
- FOUND: cf9025cd
