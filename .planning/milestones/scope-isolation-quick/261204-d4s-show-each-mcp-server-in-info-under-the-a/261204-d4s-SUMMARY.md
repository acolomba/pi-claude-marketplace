---
quick_id: 261204-d4s
phase: quick-261204-d4s
plan: 01
subsystem: orchestrators/plugin (info), shared (notification)
tags: [mcp, info, D-MSN-01, ANAME-01]
status: complete
requires: []
provides:
  - "`/claude:plugin info` names each MCP server as the active MCP implementation does"
  - "`plugin.components.mcp[].registeredName` in the JSON and RPC output"
affects:
  - the `mcp:` line of `/claude:plugin info`, and its JSON and RPC payload
tech-stack:
  added: []
  patterns: []
key-files:
  created:
    - features/mcp-server/info-names.feature
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - extensions/pi-claude-marketplace/shared/notification-types.ts
    - extensions/pi-claude-marketplace/shared/notification-grammar.ts
    - extensions/pi-claude-marketplace/shared/notification-json.ts
    - extensions/pi-claude-marketplace/shared/notification-wire.ts
    - extensions/pi-claude-marketplace/domain/name.ts
    - schema/claude-plugin.schema.json
    - test/orchestrators/plugin/info.test.ts
    - test/shared/notification-grammar.test.ts
    - test/shared/notification-json.test.ts
    - test/shared/notification-wire.test.ts
    - test/architecture/catalog-uat/fixtures/plugin-info.ts
    - test/architecture/catalog-uat/catalog-contract.test.ts
    - features/mcp-server/builtin-status.feature
    - features/mcp-server/companion-missing.feature
    - features/mcp-server/project-scope.feature
    - features/mcp-server/verdict-info.feature
    - features/step_definitions/mcp-server/builtin-status.steps.ts
    - docs/output-catalog.md
    - docs/json-output.md
    - docs/mcp-compatibility.md
    - CHANGELOG.md
    - .planning/PROJECT.md
decisions: [D-MSN-01]
metrics:
  completed: 2026-12-04
actuals:
  tasks: 2
  commits: 1
plan_head_before: acc2461c2
plan_head_after: 4f276c5a9
---

# Quick Task 261204-d4s: Show each MCP server in info under the active backend's name Summary

`/claude:plugin info` now shows each MCP server of a plugin under the name that the run's active MCP implementation registers it under: the key `plugin_<plugin>_<server>_` under pi-mcp-adapter, and `plugin_<plugin>_<server>` under Pi's built-in MCP. With no active implementation the line keeps `plugin:<plugin>:<server>`.

## Decisions

The user decided both points on 2026-12-04. They are recorded as D-MSN-01 in `.planning/PROJECT.md`, which amends ANAME-01.

1. The text row shows the implementation's name alone, for every server on the line.
2. In the JSON and RPC output, `name` keeps `plugin:<plugin>:<server>`, and the new optional field `registeredName` holds the implementation's name. It is absent with no active implementation. `schemaVersion` stays 1.

## What changed

- `composeMcpEntries` (`orchestrators/plugin/info.ts`) takes the run's `ActiveMcpImplementation`, which the row builders now pass down, and sets `registeredName` from `profileFor(implementation).serverName(plugin, server)`. The entries stay sorted by `name`, so the order is the same under every implementation.
- `mcpEntryText` (`shared/notification-grammar.ts`) prints `registeredName` when the entry has one. `wireMcpServer` and the `MCP_SERVER` schema carry the field, and `schema/claude-plugin.schema.json` is generated again.
- `info-mcp-status.ts` does not change: it finds a recorded server by `name`, which is the same as before.
- The hook stdin `mcp_server` name, tool names, and stored keys do not change.

## Tests

- Unit: the info cases state the `mcp:` line of each implementation, and the renderer, JSON, and wire tests state `registeredName`. Direct coverage of `info.ts`, `notification-grammar.ts`, `notification-json.ts`, and `notification-wire.ts` passed.
- Cucumber: every `info` scenario with an `mcp` field states `registeredName` for its implementation. The `@mcp` scenario of `verdict-info.feature` became an `@adapter-only` and `@builtin-only` pair. The new `info-names.feature` reads the line in Pi's terminal under Pi's built-in MCP and with no implementation, and reads the adapter key from the info fields.
- `test/edge/handlers/plugin/info.test.ts` states the built-in name of its project server. The commit hook found that case, because the staged catalog fixture made it run every pair.
- With the old naming put back in `mcpServerNames`, 8 of the 17 changed adapter-profile scenarios and all 18 changed builtin-profile scenarios failed. The scenario with no implementation passes on the old code, because that line does not change.

## Verification

The change is commit `ef18c0eda`. On request of the session that proposed the task, `features/subagents-floor` (`b48ce9260`, D-SKN-01) was merged into the branch as `4f276c5a9`, with both sides kept in `CHANGELOG.md` and `.planning/PROJECT.md`. Measured on macOS on the merged tree: `npm run check` exited 0. The `adapter` cucumber profile passed (2508 scenarios, 7 skipped by the Linux-only step), and the `builtin` profile passed (263 scenarios).

## Deviations

- The plan was written inline, with no planner or executor subagent, on the branch `features/info-mcp-backend-name`, which starts from the local `features/subagents-floor`.
- No scenario reads the adapter's text row in Pi's terminal. The harness's terminal Pi loads no companion, so a terminal Pi under the adapter profile runs Pi's built-in MCP. The adapter name is proven by the info fields over RPC and by the renderer's unit test and the catalog fixtures.
- `README.md` and `README.es.md` are not touched, as the task requires. Their name-mapping section still says that `info` shows `plugin:<plugin>:<server>`.
- The `CHANGELOG.md` entry has no pull request number, because the task forbids opening one.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.
