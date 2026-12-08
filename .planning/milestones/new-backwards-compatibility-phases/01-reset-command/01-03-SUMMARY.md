---
phase: 01-reset-command
plan: 03
subsystem: orchestrators/reset
tags: [reset, sweep, proper-lockfile, mcp-adapter, workflows, agents]

requires:
  - phase: none
    provides: "existing collaborators only: withExistingScopeLock, loadState, loadMergedScopeConfig, unstagePluginWorkflows, isOwnedAgentFile, the MCP adapter-doc helpers"
provides:
  - "sweepScope(locations, { keepData, outcomes, mcpConfigNotices }): one scope's fail-closed removal sweep under its lock, state.json last"
  - "clearExtensionRoot, removeRecordedWorkflows, removeOwnedAgents (orchestrators/reset/sweep-removals.ts)"
  - "unstageAllOwnedMcpServers(locations): every marked mcp-adapter.json entry of every owner, validated before the first write"
affects: [reset orchestrator (createResetScopes), index.ts composition of the reset command, legacy leftovers sweep (RST-05), RMV-07 fence]

actuals:
  tokens: 15700
  tasks: 3
  commits: 3
plan_head_before: 6b865f1cdd0f1cbe2a1f3b3a2f31af04907a2ff3
plan_head_after: 84afedcf9bf8fe672c5b3ed7fbe25815f81b1c2a

tech-stack:
  added: []
  patterns:
    - "Removal steps return a RemovalFailure instead of throwing; the sweep turns the first one into one invalid-block row and stops, leaving state.json"
    - "A listed-directory removal walks readdir Dirents in name order; a symbolic-link entry is removed as a link, every other entry passes assertPathInside first"

key-files:
  created:
    - extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts
    - test/orchestrators/reset/sweep.test.ts
    - test/orchestrators/reset/sweep-removals.test.ts
  modified:
    - extensions/pi-claude-marketplace/bridges/mcp/unstage.ts
    - test/bridges/mcp/unstage.test.ts

key-decisions:
  - "A root or data child that is a symbolic link skips the leaf containment check and is removed as a link, because assertPathInside refuses every symlink, the leaf included; the listed directory itself still passes assertPathInside, so a data tree that links out of the root is refused (NFR-10)"
  - "The missing-config refusal row uses the literal reason `not found`; every other row reason comes from classifyReadPassThrow through one failureRow helper"
  - "readUnstageTarget's top-level-not-object tolerance moved into a private readToleratedDoc that the all-owners read shares, so the tolerance is written once"

patterns-established:
  - "Reset sweep order: MCP entries, recorded workflows, marked agents, extension-root children, state.json last (D-NBC-05)"

requirements-completed: [RST-02, RST-04, RST-08]

coverage:
  - id: D1
    description: "sweepScope locks the scope first; a held lock or an unreadable state.json refuses with one row and changes no byte"
    requirement: RST-08
    verification:
      - kind: unit
        ref: "test/orchestrators/reset/sweep.test.ts#RST-08: a held lock refuses the scope with one lock-held row and changes no byte"
        status: pass
      - kind: unit
        ref: "test/orchestrators/reset/sweep.test.ts#D-NBC-05: an unparseable state.json refuses the scope with one row and changes no byte"
        status: pass
    human_judgment: false
  - id: D2
    description: "A successful sweep clears the extension root but the lock, git-neutral, and data/_shared, removes state.json last, and returns the pre-sweep state; a stopped sweep completes on the next run"
    requirement: RST-02
    verification:
      - kind: unit
        ref: "test/orchestrators/reset/sweep.test.ts#RST-02: clears the extension root, keeps the neutral directory and the shared data, and returns the swept state"
        status: pass
      - kind: unit
        ref: "test/orchestrators/reset/sweep.test.ts#D-NBC-05: a failed removal stops the sweep with one row and keeps state.json, and the next sweep completes"
        status: pass
    human_judgment: false
  - id: D3
    description: "keepData keeps the whole data tree; without it only data/_shared stays"
    requirement: RST-04
    verification:
      - kind: unit
        ref: "test/orchestrators/reset/sweep.test.ts#RST-04: keepData keeps every byte of the data tree, the data of a plugin no record names included"
        status: pass
      - kind: unit
        ref: "test/orchestrators/reset/sweep-removals.test.ts#D-NBC-02: with keepData false, keeps the lock, the neutral directory, state.json, and the shared data"
        status: pass
    human_judgment: false
  - id: D4
    description: "Config validated before the first deletion: missing claude-plugins.json with records refuses with an apply remedy; an invalid layer or a layer gap removes nothing; no config file is written"
    requirement: RST-02
    verification:
      - kind: unit
        ref: "test/orchestrators/reset/sweep.test.ts#D-NBC-05: records with no claude-plugins.json refuse the scope, name apply, and create no config"
        status: pass
      - kind: unit
        ref: "test/orchestrators/reset/sweep.test.ts#an unparseable claude-plugins.json removes nothing and leaves the config to the rebuild's read pass"
        status: pass
    human_judgment: false
  - id: D5
    description: "Only owned files go: recorded workflows by name, agent files with prefix and marker, marked mcp-adapter.json entries; user entries, members, and serverChoices keep their values"
    requirement: RST-02
    verification:
      - kind: unit
        ref: "test/orchestrators/reset/sweep.test.ts#AG-5: removes only the generated agent files that carry the marker"
        status: pass
      - kind: unit
        ref: "test/orchestrators/reset/sweep.test.ts#WLIF-01: removes each recorded workflow once and keeps a workflow no record names"
        status: pass
      - kind: unit
        ref: "test/bridges/mcp/unstage.test.ts#RST-02: removes every owner's marked entries and keeps the user's entries, members, and server choices"
        status: pass
    human_judgment: false

duration: 45min
completed: 2026-12-05
status: complete
---

# Phase 1 Plan 03: Reset Sweep Summary

**`sweepScope` removes every artifact the current build writes for one scope under its `retries: 0` lock: config and MCP markers are validated before the first deletion, marked MCP entries, recorded workflows, and marked agents go first, the extension root is cleared except the lock, `git-neutral`, and `data/_shared`, and `state.json` goes last so a stopped sweep runs again.**

## Performance

- **Duration:** about 45 min
- **Started:** 2026-12-05T23:02:00Z
- **Completed:** 2026-12-05T23:47:00Z
- **Tasks:** 3
- **Files modified:** 6

## Accomplishments

- `sweepScope` (orchestrators/reset/sweep.ts): takes the lock with `withExistingScopeLock` and creates no root; reads `state.json` with `persistMigration: false` and the config only through `loadMergedScopeConfig`; refuses a held lock, an unreadable state, records with no `claude-plugins.json` (reason `not found`, remedy names `/claude:plugin apply`), or an unreadable or malformed `mcp-adapter.json` with one row and no change; returns an empty state with no removal for an invalid layer or a layer gap. The ordered steps are MCP entries, workflows, agents, root children, and `state.json` last.
- `sweep-removals.ts`: `clearExtensionRoot` keeps `.state-lock`, `git-neutral`, `state.json`, and `data` in the root, then clears `data/` except `_shared` unless `keepData` is set. `removeRecordedWorkflows` removes the deduplicated recorded names through `unstagePluginWorkflows`. `removeOwnedAgents` removes only the regular files that `isOwnedAgentFile` accepts.
- `unstageAllOwnedMcpServers` (bridges/mcp/unstage.ts): collects the distinct marker owners in file order, checks every owner's markers before the first write, and then reuses the per-plugin read and write for each owner. Kept overrides are restored without a marker, `serverChoices` stays, and the legacy `mcp.json` is not read.

## Task Commits

1. **Task 1: Sweep one scope end to end** - `3c7f4432` (feat)
2. **Task 2: Validate the config before the first deletion; workflows and agents** - `262df871` (feat)
3. **Task 3: Remove every marked mcp-adapter.json entry first** - `84afedcf` (feat)

## Files Created/Modified

- `extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts`: `sweepScope`, the lock, validation, step order, and the single row helper
- `extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts`: `RemovalFailure`, `clearExtensionRoot`, `removeRecordedWorkflows`, `removeOwnedAgents`
- `extensions/pi-claude-marketplace/bridges/mcp/unstage.ts`: `unstageAllOwnedMcpServers`, plus the private `readToleratedDoc`, `markedOwnersOf`, `readCheckedOwners`
- `test/orchestrators/reset/sweep.test.ts`: 16 cases
- `test/orchestrators/reset/sweep-removals.test.ts`: 12 cases
- `test/bridges/mcp/unstage.test.ts`: 8 new cases in `describe("unstageAllOwnedMcpServers")`

## Fallow markers added

Plan 01-05 deletes every marker with this text once `index.ts` composes the reset command.

- `extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts:1`: `// fallow-ignore-file unused-file -- consumed once index.ts composes the reset command (D-NBC-01)`
- `extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts:1`: `// fallow-ignore-file unused-file -- consumed once index.ts composes the reset command (D-NBC-01)`

`npx fallow dead-code` did not ask for an `unused-export` marker on `sweepScope` or `unstageAllOwnedMcpServers`, so none was added.

## Decisions Made

See `key-decisions` in the frontmatter.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] A symbolic-link root child could never be removed**
- **Found during:** Task 1
- **Issue:** The plan has the sweep run `assertPathInside(extensionRoot, target)` for each child and then `rm`. `assertPathInside` refuses every symlink, the leaf included. So a link child would fail the sweep every time, and Test 7 (remove the link, keep the target) could not pass.
- **Fix:** Entries come from `readdir` with `withFileTypes`. A symbolic-link entry skips the leaf check, and `rm` removes only the link. Every other entry still passes `assertPathInside`. The listed directory itself also passes `assertPathInside` before it is listed, so a `data` tree that links out of the root is refused (`SymlinkRefusedError`, row `data`) and nothing outside the root is touched.
- **Files modified:** `orchestrators/reset/sweep-removals.ts`
- **Verification:** sweep-removals tests "removes a root child that links outside the root as a link" and "refuses a data tree that links outside the root"
- **Committed in:** `3c7f4432`

**2. [Rule 3 - Blocking] The tolerance read was shared instead of copied**
- **Found during:** Task 3
- **Issue:** The new owner read needs the same tolerance of a non-object top level as `readUnstageTarget`. A second copy would trip `fallow dupes`.
- **Fix:** The tolerance moved into a private `readToleratedDoc` that both reads call. The behavior of `unstageMcpServers` is unchanged, and its existing tests pass.
- **Files modified:** `bridges/mcp/unstage.ts`
- **Committed in:** `84afedcf`

**3. [Test mechanics] Equivalent helpers in place of the ones the plan named**
- Hermetic home: `createHermeticEnvironment` (`test/platform/hermetic-environment.ts`) sets a temporary `HOME` and `PI_CODING_AGENT_DIR` for each case. This is the plan's "or a temporary `PI_CODING_AGENT_DIR`" option. The `withHermeticHome` install fixture was not needed.
- Lock-held case: the case holds the lock with the existing `whileStateLockHeld` helper (`test/orchestrators/state-lock.ts`). It uses the same proper-lockfile lock as `withExistingScopeLock`.
- Agent type check: the check reads `Dirent.isFile()` from `readdir` with `withFileTypes` instead of calling `lstat` again. Both use lstat semantics, so a link is not a regular file.
- The EACCES text of a workflow failure is read back from the runtime (`unlinkDenial`), because fs errno messages differ across Node majors. Both test files also pass under the system Node 22.22.2.

---

**Total deviations:** 2 auto-fixed (1 bug, 1 blocking) plus test-mechanics substitutions.
**Impact on plan:** Every behavior in the plan holds. The symlink fix is needed for NFR-10 and for convergence.

## Issues Encountered

- The machine was heavily loaded by parallel agents, so `npm run check:commit` took up to 10 minutes. On one run, `test/architecture/ssh-git-host.test.ts` ("fails a reset, naming the pid, while a held probe still runs") failed on timing. This plan does not touch that file. It passed 44/44 when run alone, and the commit was retried.
- The scratchpad directory is shared with sibling agents: one sibling overwrote a generic commit message file. Message files now carry the `reset-01-03-` prefix.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Plan 01-04 can call `sweepScope` through its port with the exact signature in the plan's `<interfaces>`.
- Plan 01-05 must remove the two `fallow-ignore-file unused-file` markers listed above when `index.ts` composes the reset command.

## Self-Check: PASSED

- Commits `3c7f4432`, `262df871`, and `84afedcf` are on HEAD (`git log 6b865f1c..HEAD`). No file was deleted.
- All four created files exist, and so does this SUMMARY.
- Owner tests: 16 sweep, 12 sweep-removals, and 48 unstage cases pass. Direct coverage is 100% lines, branches, and functions for `sweep.ts`, `sweep-removals.ts`, and `unstage.ts`.
- `npx fallow dead-code`, `fallow dupes`, and `fallow health` report no issues. ESLint and `tsc --noEmit` are clean. `npm run check:commit` passed for each task commit.
- No stub, skipped test, or unrun verify was left, so no WINDOWS.md entry was needed.

---
*Phase: 01-reset-command*
*Completed: 2026-12-05*
