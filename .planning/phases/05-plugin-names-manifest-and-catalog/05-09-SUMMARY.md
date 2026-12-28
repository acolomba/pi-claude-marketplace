---
phase: 05-plugin-names-manifest-and-catalog
plan: "09"
subsystem: mcp
tags: [plugin.json, pi-mcp-adapter, builtin, hooks, grants]
requires:
  - phase: 05-08
    provides: Agent conversion with component prefixes
provides:
  - Manifest names for MCP servers and tools in both implementations
  - Consistent hook lookup and plugin info
  - Migration of adapter choices on rename
affects: [05-10, 05-11]
actuals:
  tokens: 105713
  tasks: 3
  commits: 3
  plan_head_before: 64d6456c3cab8abce00ac1da0cf2865b1434c6dd
  plan_head_after: 876277676430cb9adc90f5491e7bf30f88018b00
tech-stack:
  added: []
  patterns: [Separate entry ownership from component naming]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/bridges/mcp/adapter-doc.ts
    - extensions/pi-claude-marketplace/bridges/mcp/stage.ts
    - extensions/pi-claude-marketplace/bridges/mcp/types.ts
    - extensions/pi-claude-marketplace/bridges/agents/convert.ts
    - extensions/pi-claude-marketplace/bridges/hooks/mcp-server-table.ts
    - extensions/pi-claude-marketplace/orchestrators/mcp/builtin-registration-step.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info-mcp-status.ts
    - features/mcp-server/lifecycle.feature
    - parity/manifest.json
    - .planning/PROJECT.md
key-decisions:
  - D-CPL5-01 extends the manifest prefix to MCP servers and tools
  - D-CPL5-03 moves choices in the adapter file of the install scope
patterns-established:
  - Check collisions before moving entries and stored choices together
requirements-completed: []
coverage:
  - id: D1
    description: Both implementations expose manifest-prefixed tools and grants
    requirement: PMNF-02
    verification:
      - kind: integration
        ref: features/mcp-server/listing.feature and features/mcp-server/agent-grants.feature under adapter and builtin
        status: pass
    human_judgment: false
  - id: D2
    description: Hooks, removal notices and info use registration keys
    requirement: PMNF-02
    verification:
      - kind: integration
        ref: features/hook/mcp-tool-names.feature, features/hook/mcp-tool-hooks.feature and features/mcp-server/builtin-status.feature
        status: pass
      - kind: unit
        ref: test/orchestrators/marketplace/shared.test.ts
        status: pass
    human_judgment: false
  - id: D3
    description: Adapter choices follow renamed servers and the ledger records support
    requirement: PMNF-02
    verification:
      - kind: integration
        ref: features/mcp-server/lifecycle.feature under adapter
        status: pass
      - kind: unit
        ref: test/bridges/mcp/adapter-doc.test.ts and test/bridges/mcp/stage.test.ts
        status: pass
      - kind: other
        ref: npm run --silent check:parity
        status: pass
    human_judgment: false
duration: 45 min
completed: 2026-12-28
status: complete
---

# Phase 05 Plan 09: MCP server names and user choices Summary

**A plugin installed as demo with manifest name tools exposes plugin:tools:srv on both MCP implementations and keeps the user's disabled setting when the name changes.**

## Performance

- Duration 45 min
- Started 2026-12-28T09:05:52Z
- Completed 2026-12-28T09:51:16Z
- Tasks 3
- Files modified 47

## Verification

Node v26.15.1. All task commits passed the normal commit hooks. On 876277676 the hook ran `npm run --silent check:static` including Fallow with exit 0. The worktree was clean after commit. All acceptance checks passed.

- All three `npm run --silent test:coverage:direct` invocations passed on 876277676 with 100% direct coverage across 14 distinct source pairs. Both integration-materialization-gate and json-output-docs architecture tests passed.
- The parity and feature checks exited 0 with 3,962 scenarios and 850 step definitions.
- Grouped the plan's focused Cucumber files by profile on 876277676. Adapter passed 151 scenarios and 2,275 steps including info-names, implementation-switch, project-scope, options and reset. Built-in passed 44 scenarios and 608 steps. Both exited 0.

## Accomplishments

- Both MCP implementations use the manifest name for servers, tool names, grants and limits. The marketplace entry still identifies the owner.
- Hook lookup, removal notices and plugin info use the same server keys as registration.
- The adapter preserves a disabled server through a rename on update, uninstall followed by install, and enable. The parity ledger marks `manifest.plugin.name` shipped with four scenario references.

## Task Commits

1. `d82608df2` - Name MCP servers after the plugin.json name.
2. `87a5305aa` - Use manifest names for MCP hooks, removals and plugin info.
3. `876277676` - Move user choices when a plugin MCP server changes name.

## Files Created/Modified

The 14 production files and their test pairs cover the bridges and orchestrators below. The architecture test checks materialization. Six feature files add nine scenarios. The READMEs, compatibility guides, JSON output reference, PRD, changelog, architecture notes, decisions and parity ledger document the change.

## Decisions Made

- Traced install and enable through `mcpPhase`, and update and reinstall through `prepareUpdateHandles`, to `prepareStageMcpServers` and `keyedServers`. The required `StageMcpInput.prefix: string` comes from the resolved component prefix. The optional `previousPrefix?: string | undefined` defaults to that prefix. Update uses the installed record. On install or enable, `previousPrefixOf` reads the disabled record or falls back to the entry name. Ownership, plugin data and option diagnostics retain the entry name.
- Traced `recordRegistrations` to `serverRegistrations` and `convertAgentOrEmpty` to `buildMcpGrants` and `excludeNameFor`. The record supplies the built-in prefix. The agent uses the same component prefix.
- Traced the event router through `mcpServerEntries` to `hookMcpServerKey` and `findMcpServer`. Traced `cascadeUnstagePlugin` to `droppedMcpServers`. Disabled install, cascade rollback and enable rollback pass the prefix to `foldUnstageNotices` in the install ledger, install cascade and enable/disable paths respectively.
- Traced `composeResolvedComponents` and `recordMcpEntries` through `composeMcpEntries` and `mcpServerNames`. `withMcpServerStatus` matches adapter and built-in entries by generated key, including project overrides.
- Extended D-CPL5-01 and recorded D-CPL5-03 for maintainer review. `movedServerKeys` includes servers waiting for options. Staging checks collisions against the original document. `withMovedServerKeys(config, moved)` takes a `MovedServers` with pluginName, marketplaceName, a read-only map from old to new keys and a definedElsewhere predicate. It removes sources before filling destinations, preserving overlapping moves. No move returns the same document.
- Only owned definitions and stored choices move. A stub moves only if no other source defines its server. Destination fields and same-owner stored choices win. Foreign definitions stay put. A moving stored choice replaces a foreign choice at its destination. The normal stage merges the result and writes only the install scope's `mcp-adapter.json`. Pi's `mcp.json` and project overrides of user installs remain unchanged.

## Failures before implementation

1. Listing timed out waiting for the manifest-prefixed stub tool under both implementations.
2. The adapter grant test lost `mcp__plugin_tools_stub__echo` during install and produced an empty tool list.
3. The built-in grant test also produced an empty tool list at install.
4. The hook reading the server got no `mcp_server` field under either profile.
5. The MCP tool hook let Bash run and return no output instead of denying it.
6. Built-in info reported `plugin:demo:stub` and `plugin_demo_stub` as not loaded instead of the connected manifest server.
7. Update started the disabled server and returned `echo:ping`.
8. Uninstall followed by install also returned `echo:ping`.
9. Enable after an update while disabled returned `echo:ping` too.

## Deviations from Plan

**[Rule 2 - Missing critical functionality]** During task 3, joining a carried CA file to a destination stub could lose its origin. The adapter document keeps the previous URL for the origin check until the stage materializes the new declaration. A rename also stops on unreadable config even when all servers await options, so the record cannot lose the old prefix. The adapter document and stage tests cover these safeguards in `876277676`.

**Total deviations** 1 covering two related migration safeguards. No new command, storage location or dependency.

## Issues Encountered

The draft archive had no 05-09 patch. The implementation follows the current plan and tree. Task 2 simplified the info fixture after a complexity finding. Task 3 exported the migration argument type and corrected spacing after hook feedback. All retries passed with hooks enabled.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None. Users who set project overrides for a user install or named a server in Pi's own file must update those keys themselves. Sign-ins, approvals and adapter disable commands tied to old names may need repeating.

## Next Phase Readiness

Ready for 05-10. A disabled refresh must leave `manifestName` unchanged so enable can recover the old prefix. D-CPL5-03 has three limits. A dropped server keeps its choice under the old key. A second name change while uninstalled can strand a choice. A partial update may already have moved the values, leaving nothing under the old keys on retry. PMNF-02 stays open through 05-11. The orchestrator owns shared progress and post-merge checks.

## Self-Check: PASSED

All three task commits are ancestors of HEAD. GSD classified all three deliverables as covered with no errors.
