---
phase: 14-mcp-tool-hooks
plan: "06"
subsystem: domain
tags: [mcp, hooks, verdict, state]
requires: []
provides:
  - The rule that reads an MCP tool hook as unsupported under Pi's built-in MCP
  - The optional facts mcpToolHook and skillMcpToolHook of a record and of a resolution
  - The copy of both facts from a fresh resolution to the verdict
affects: [14-mcp-tool-hooks, HTYP-07]
tech-stack:
  added: []
  patterns: [Verdict derived at each read from a neutral record]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/mcp-implementation.ts
    - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
    - extensions/pi-claude-marketplace/domain/resolver-types.ts
    - extensions/pi-claude-marketplace/persistence/state-io.ts
key-decisions:
  - "D-RG14-04 is built as written. It is settled autonomously and awaits maintainer review."
requirements-completed: []
actuals:
  tokens: 4503
  tasks: 2
  commits: 2
plan_head_before: f13abee6a5e9145c1609e9c0c0ed19dd1b004bd8
plan_head_after: 911e3f96f1cdbf1c6d29c21063f40f9aebbb9079
duration: 30min
completed: 2026-12-23
status: complete
---

# Phase 14 Plan 06: Verdict of an MCP tool hook Summary

`effectiveMcpCompatibility` now makes a record or a resolution with an MCP tool hook partially available under Pi's built-in MCP, with the kind `hooks`. Two optional facts, `mcpToolHook` and `skillMcpToolHook`, say that such a hook exists. Nothing sets a fact yet, so no user sees a change. HTYP-07 stays open.

## Task commits

1. `05476373` added the rule to `domain/mcp-implementation.ts`.
2. `911e3f96` added the two facts to the record and to the resolution, and copied them in `materializableViewFor`.

## What was built

- One function, `withMcpToolHooks`, takes the result of both branches: the recomputed verdict, and the early return for servers that are unreadable or malformed. Under `builtin` with a fact, `installable` is false and `hooks` comes last, unless the list already holds it. `blocked` stays as computed.
- Under `adapter` and `none`, the result is returned unchanged.
- The record schema and both materializable arms of the resolution accept `true` or no field. `STATE_SCHEMA_VERSION` stays 4.
- `materializableViewFor` builds its argument by hand, so it copies each fact by name.

## Red output

Node v26.15.1.

**Task 1**, `test/domain/mcp-implementation.test.ts`, exit 1, 7 of 62 failed: each new row of the built-in MCP. The first one:

```text
✖ D-RG14-04: the built-in MCP cannot run a plugin's own MCP tool hook
  +   installable: true,
  +   unsupported: []
  -   installable: false,
  -   unsupported: [
  -     'hooks'
  -   ]
```

The four rows for the adapter and for no implementation passed before the change. They guard against a rule that is too wide.

**Task 2**, exit 1, 8 of 401 failed: six validation rows and the two view rows.

```text
✖ D-RG14-04: only the builtin view drops the MCP tool hook of a plugin
✖ D-RG14-04: only the builtin view drops the MCP tool hook of a skill
✖ validates D-RG14-04 a false plugin MCP tool hook flag
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  true !== false
```

The typecheck failed too, with exit 2 and six errors. Among them:

```text
test/architecture/compat-01-no-expansion.test.ts(684,12): error TS1360: Type 'true' does not satisfy the expected type 'false'.
test/domain/resolver-types.test.ts(125,32): error TS2353: Object literal may only specify known properties, and 'mcpToolHook' does not exist in type ...
```

The three new round-trip rows passed before the change, because the schema keeps an unknown key. The validation rows and the pinned key set prove the schema change.

**Each copy in `materializableViewFor`**: with only the `mcpToolHook` line removed, only the plugin case failed. With only the `skillMcpToolHook` line removed, only the skill case failed.

## Verification

| Command | Exit |
| --- | --- |
| Task 1: `node --test` on `mcp-implementation`, `plugin-resolver` and `mcp-verdict-read` (333 pass) | 0 |
| Task 1: `test:coverage:direct` on `mcp-implementation` | 0 |
| Task 1: `typecheck`, then `fallow` | 0 |
| Task 2: `node --test` on `state-io`, `compat-01-no-expansion`, `resolver-types` and `plugin-resolver` (401 pass) | 0 |
| Task 2: `test:coverage:direct` on `state-io`, and on `plugin-resolver` | 0 |
| Task 2: `typecheck`, `lint`, `fallow` | 0 |

The hook ran `npm run check:commit` for both task commits and passed. The full `npm run check` and the cucumber suite were not run here. The coordinator runs them after the merge.

## Deviations from Plan

1. **Files outside the plan's list.** The dispatch asked for the copy of both facts in `materializableViewFor`. The plan's list leaves out `domain/plugin-resolver.ts` and `test/domain/plugin-resolver.test.ts`, and gives that line to plan 14-10. The copy and its two tests are here, in the second commit. No other plan of this wave names either file. So:
   - The acceptance search for the two names finds four files under `extensions`, not three.
   - Plan 14-10 finds the line and its comment already there. It still has to spread its flags in `materializableFields`. Its own cases with a real plugin folder still fail before its change.
2. **One title widened.** The title of the round-trip loop in `state-io.test.ts` now says "hook requirements", because its rows cover both kinds of fact.

## Notes for later plans

The header of `orchestrators/plugin/mcp-verdict-read.ts` says that the stored verdict stands when the servers cannot be read. That is now true only for the servers, not for an MCP tool hook. The file is outside this plan, so the comment is unchanged.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-14-27 has a row for unreadable and one for malformed servers. T-14-29 has a refused row for `false`, a number and a text of each fact.

## Self-Check: PASSED

Every modified file exists, and both task commits are ancestors of HEAD. A search for stubs in the changed files found none.
