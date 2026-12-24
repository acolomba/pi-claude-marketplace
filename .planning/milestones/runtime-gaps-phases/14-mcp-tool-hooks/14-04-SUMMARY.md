---
phase: 14-mcp-tool-hooks
plan: "04"
subsystem: hooks
tags: [mcp-tool, network-policy, pi-mcp-adapter, server-names]
requires:
  - phase: "11"
    provides: The offline rule of HTTP hooks in a session without a turn
provides:
  - usesNetwork, the one answer to whether a hook type calls a server
  - hookMcpServerKey and HooksRuntime.mcpServerKeyFor, from a declared server name to the adapter's key
affects: [14-07, 14-09, 14-12, HTYP-07]
tech-stack:
  added: []
  patterns: [Exact lookup in the table of enabled records]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts
    - extensions/pi-claude-marketplace/bridges/hooks/runtime.ts
    - extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts
    - extensions/pi-claude-marketplace/bridges/hooks/mcp-server-table.ts
    - extensions/pi-claude-marketplace/bridges/hooks/timeout.ts
key-decisions:
  - "D-RG14-05 (awaits maintainer review): usesNetwork reads a record keyed by every Claude Code hook type, so the compiler asks for an answer when a type joins."
  - "D-RG14-05 (awaits maintainer review): whole names are compared. The adapter's key, an unknown plugin: name and an empty name give no server."
requirements-completed: []
coverage:
  - id: D1
    description: "A session without a turn, a reload and a restored model leave out HTTP and MCP tool hooks"
    requirement: HTYP-07
    verification:
      - kind: unit
        ref: "test/bridges/hooks/runtime.test.ts, test/bridges/hooks/model-switch.test.ts"
        status: pass
      - kind: other
        ref: "features/hook/http-sessions.feature under the adapter profile, unchanged"
        status: pass
    human_judgment: false
  - id: D2
    description: "A declared server name gives the adapter's key, and the refused names give nothing"
    requirement: HTYP-07
    verification:
      - kind: unit
        ref: "test/bridges/hooks/mcp-server-table.test.ts#hookMcpServerKey"
        status: pass
    human_judgment: false
actuals:
  tokens: 4322
  tasks: 2
  commits: 2
plan_head_before: f13abee6a5e9145c1609e9c0c0ed19dd1b004bd8
plan_head_after: 8ca1e90930ab99c08147769c7da9d4ba63f04a30
duration: 30min
completed: 2026-12-23
status: complete
---

# Phase 14 Plan 04: Offline moments and server names Summary

An MCP tool hook now stays offline at the same moments as an HTTP hook, and the name of its server is looked up in the table of enabled records. The type itself does not run yet.

## Task commits

1. `c7d686a1` `fix(hooks): keep MCP tool hooks offline in an unused session`
2. `8ca1e909` `feat(hooks): find the MCP server that a hook names`

## What was built

`usesNetwork(type)` in `handler-types.ts` is true for `http` and `mcp_tool`. It replaces the two comparisons with `"http"`: the `SessionEnd` filter in `runtime.ts` and the filter for a restored model in `model-switch.ts`.

`hookMcpServerKey(entries, server)` in `mcp-server-table.ts` returns the adapter's key for a declared name. It returns nothing for any other name that starts with `plugin:`, for an adapter key in the table, and for an empty name. Every other name comes back as written. `HooksRuntime.mcpServerKeyFor` asks it over the servers of both scopes. Only its test calls that member until the type runs, and fallow accepts it because it is a member and not an export. No suppression or `ignoreExports` entry was needed.

The unit cases check each offline moment with an HTTP hook and an MCP tool hook side by side:

| Moment | Result |
| --- | --- |
| A session with no turn, and one that only a rewake started | neither hook |
| A new session after one with a turn | neither hook |
| A reload of another session, a second reload, or a resume | neither hook |
| A reload of the same live session that had a turn | both hooks at its end, in their order |
| A model that a resume restores | neither hook |
| A switch by the user | both hooks |

## First failures

Before the first change, the three cases failed because the MCP tool hook came back. The reload case:

```text
✖ only the same live session can claim a turn once after reload
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + [
  +   {
  +     claudeEvent: 'SessionEnd',
  +     handlerDecl: { server: 'guard', tool: 'end', type: 'mcp_tool' },
  ...
  - []
```

The `SessionEnd` case failed with the same extra entry between the two command hooks. In the restored model case, the switch slot held a run where `undefined` was expected. The table of `usesNetwork` failed on the missing export.

Before the second change, the table module failed with `does not provide an export named 'hookMcpServerKey'`, and both runtime cases with `TypeError: runtime.mcpServerKeyFor is not a function`. A missing export says little about the rows, so I also ran the table with the refusal switched off in the working tree. All nine rows with no server failed, and so did both runtime cases. The file was then restored.

## Verification

Node 26.15.1. The logs are in `/var/tmp/rg/p14-exec/14-04/`.

| Command | Exit |
| --- | --- |
| Task 1: unit tests of the four modules (212 passed) | 0 |
| Task 1: `test:coverage:direct` for the three pairs | 0 |
| Task 1: `typecheck`, `fallow` | 0, 0 |
| Task 1: `test:cucumber:profile` with `features/hook/http-sessions.feature`, adapter profile (16 scenarios passed) | 0 |
| Task 2: unit tests of the two modules (107 passed) | 0 |
| Task 2: `test:coverage:direct` for the two pairs | 0 |
| Task 2: `typecheck`, `lint`, `fallow` | 0, 0, 0 |
| The commit hook's `check:commit`, on both commits | passed |

`rg '!== "http"'` finds nothing in `runtime.ts` and `model-switch.ts`. No feature file changed.

## Deviations from Plan

- `usesNetwork` reads a `Record` over every Claude Code type instead of comparing with two names. The plan forbids a list that a new network type can miss, and with the record a new type does not compile until it has an answer.
- The table of names has seven rows more than the plan lists: a declared name with another letter case, one with a space at its end, one cut at the `:` of its server name, and one with folded characters, then `plugin:` alone, a user's name in spaces, and `plugin_demo_guard`.

No other file changed.

## Limits for the later plans

- The refusal of an adapter key covers the keys in the table. An enabled plugin whose stored servers cannot be read has no entry there. If its server is still in `mcp-adapter.json`, that key passes as a user's name and reaches the server. D-RG14-05 defines the rule over this table, so I kept it. A pattern on `plugin_..._` would close the gap, but it could also refuse a user's own server, and the plan forbids a pattern.
- The two filters do not cover `SessionStart`. Once the type runs, a `SessionStart` MCP tool hook can try its call at launch until plan 14-12 leaves it out. Plan 14-07 says so too. Nothing can be released between the two.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-14-11 and T-14-42 are mitigated by the two rules above, and the first limit is a remainder of T-14-11.

## Self-Check: PASSED

Both commits are ancestors of HEAD, each changed file exists, and the worktree was clean after the second commit.
