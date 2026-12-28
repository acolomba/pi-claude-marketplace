---
phase: 05-secrets-in-mcp-servers
plan: 06
subsystem: plugin-options
tags: [secrets, MCP, pi-mcp-adapter, hooks, disallowed-tools, agents]
requires:
  - "The replacement of secrets in the results of MCP tools from plan 05-03"
  - "The route of a secret in env from plan 05-04"
provides:
  - "The set memoryServers in index.ts: the keys of the servers that the session registered in memory, read by the hooks bridge and the tool limits"
  - "The names that pi-mcp-adapter gives the tools of such a server, in the limits, the hooks, and an agent's excludeTools"
  - "The decision rows D-PO5-03 and D-PO5-04, and one sentence in NFR-5"
affects: [registration in memory, grants of agents, documentation]
actuals:
  tokens: 39045
  tasks: 4
  commits: 4
plan_head_before: 312baea65713fb8f9fac1252526738d6e0d46808
plan_head_after: 5c3868a486b76c9d475788fbe812d9f406ca6646
tech-stack:
  added: []
  patterns:
    - "A name in Pi does not show the route of its server, so each reader asks one live set of registered keys"
    - "A name with a hash refuses under a limit when it can be the limited tool, and matches a hook only when it is the whole name"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/mcp-implementation.ts
    - extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts
    - extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-view.ts
    - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
    - extensions/pi-claude-marketplace/orchestrators/run-settings/mcp-limits.ts
    - extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts
    - extensions/pi-claude-marketplace/bridges/agents/convert.ts
    - extensions/pi-claude-marketplace/bridges/agents/grant-forms.ts
    - extensions/pi-claude-marketplace/index.ts
    - test/integration/adapter-tool-name-conformance.test.ts
    - features/mcp-server/agent-grants.feature
    - .planning/PROJECT.md
    - AGENTS.md
key-decisions:
  - "A server with a secret outside env and headers is registered in memory, and its wake call can reach the network at a load (D-PO5-03)"
  - "The key of such a server stays, and hooks, limits, and agents know the other names of its tools (D-PO5-04)"
requirements-completed: []
duration: 46min
completed: 2026-12-27
status: complete
---

# Phase 5 Plan 06: The Tool Names of a Server in Memory Summary

**The tool limits, the hooks, and an agent's denied tools know the names that pi-mcp-adapter gives the tools of a server that is registered in memory, before any code registers one.**

## What was built

| Task | Commit | What changed |
| --- | --- | --- |
| 1. Limits | `5a0d3303` | With a registered key, a limit refuses a direct call, a call through the server's own proxy tool, and a call through `mcp` |
| 2. Hooks | `4c55879f` | The hooks bridge gets the same set of keys, and a hook sees Claude Code's name of the tool |
| 3. Agents | `80e170c9` | An agent's file excludes a denied tool of a server whose text names an option under each name, and the server's own proxy tool |
| 4. Decisions | `5c3868a4` | D-PO5-03, D-PO5-04, and one sentence in NFR-5 in PROJECT.md and AGENTS.md |

The set of keys is empty today, so Tasks 1 and 2 change nothing that a user sees. Task 3 changes the generated agent file under pi-mcp-adapter.

## Checks

- New rows were seen to fail first: the conformance, name, view, judge, limit, event router, conversion, and grant form rows, and the new scenario, which showed only the one name of today. The dispatch rows of Task 2 passed at once, because Task 1 had wired the view. They were seen to fail with the lookup in the view broken on purpose.
- `npm run check:commit` in the hook: green for Tasks 1 to 3. Task 4 has no build input.
- `npx tsc --noEmit`, `npm run fallow`, `npm run check:features`: pass.
- `test/architecture`: 1139 pass. The tests of the agent hooks, the subagent lifecycle, and the child entries: 335 pass.
- Direct coverage of each changed source: complete.
- Cucumber, adapter profile: `agent-grants` 20/20, `run-tool-limits` 47/47, `mcp-tool-names` and `mcp-tool-hooks` 26/26, `hook/tool-use` 72/72. Built-in profile: `agent-grants` 11/11, `mcp-tool-names` and `run-tool-limits` 8/8.
- Not run, as told: `npm run check`, `npm run check:merge`, and a whole cucumber profile.

## Deviations from Plan

**1. [Rule 3 - Blocking] `edge/secret-results.ts` changed**

- The plan gives `isMcpProxyToolName` a required second parameter, and this file calls it. It now asks the name module with the constant `MCP_PROXY_TOOL`. Its behavior and its test did not change. The file is outside `files_modified`. Commit `5a0d3303`.

**2. Two more exports in the name module**

- `memoryProxyKey` and `MCP_PROXY_TOOL`, which the limits, the view, and `edge/secret-results.ts` use.

**3. `findMcpServer` needed no code**

- It already compares the whole key, so the new rows passed from the start. Only its comments changed.

**4. A limit on a server whose key holds `__`**

- The text `mcp__a__b__c` can name more than one pair of server and tool. The limits now try each registered key. This makes a limit stricter only.

## Questionable decisions

**1. A cut name refuses more tools than the limited one.**
What the user sees: under a limit on one long tool, another tool of the same server in memory is refused when the kept parts of both names are equal. When the hash is in the server's part, that is every tool of the server. A tool whose own name is `<limited tool>_<8 hex digits>` is refused too. Why: the hash of a tool that reads a resource holds an address that we do not know. Alternative: let such a tool pass. Cost: `cutNameMayBe` and its rows.

**2. A hook sees a name with a hash as it is.**
A hook whose matcher names the tool in full runs, and its input shows the name with the hash. The plan says that such a name stays "unless a hook's literal names it", and `recoverAdapterToolName` leaves these names alone, so I kept the present rule. A pattern that has text after its `*` does not match a hashed name. Alternative: put Claude Code's name into the input, which needs the tool list of the server. Cost: small, in `mcp-tool-view.ts`.

**3. A denied tool can stay when two tools share a folded name.**
When a server has `get.it` and `get-it`, pi-mcp-adapter adds a hash of the server's own spelling. A deny that writes `get_it` then misses both. A deny with the server's own spelling works. The code names this gap. Why: a pattern in `excludeTools` has only `*`, and `get_it*` would take away other tools. Alternative: that wide pattern. Cost: one line in `memoryToolExcludes`.

**4. A long denied name takes away its neighbors.**
For a name over 64 characters, `excludeTools` holds a pattern on the first 55 characters, so another tool with the same start is gone too. The plan flags this. Alternative: list the hash of the plain tool only, which misses a tool that reads a resource. Cost: small.

**5. Each option counts, and not only a secret.**
A server that names any option gets the further names in an agent's file, also when it never loses its entry. The further names then name nothing. The plan flags this, and plan 05-11 narrows it.

**6. A deny of one tool also takes the server's own proxy tool.**
The proxy reaches each tool of the server. So an agent without `tools` that denies one tool cannot use `mcp__plugin_<p>_<s>_` in Pi. It still calls the other tools directly or through `mcp`. Cost: one name in `memoryToolExcludes`.

**7. The rows D-PO5-03 and D-PO5-04 describe code that later plans bring.**
Their status is `Locked`, and D-PO5-04 says that the rules for grants come later. A hook compares the whole name and a limit is too strict: I wrote that reason into the row.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Known Stubs

None. The set `memoryServers` is empty on purpose until plan 05-07 registers servers.

## Notes for later plans

- The set is `memoryServers` in `extensions/pi-claude-marketplace/index.ts`, one `Set<string>` for each load of the extension. The judge of the limits and the hooks bridge hold it by reference. The code that registers a server adds the server's key (`plugin_<plugin>_<server>_`) and takes it out when the registration ends.
- Register at most one key for each namespace. `adapterProxyName(key)` in `domain/mcp-implementation.ts` gives the namespace: two keys with one answer must not both be in the set.
- `createHookToolView` takes an options object with `memoryServers` as its second parameter. `RegisterHooksBridgeOptions` and `createToolLimitJudge` have an option of the same name.
- `ConvertAgentInput.optionServerNames` names the servers whose text names an option. Plan 05-11 narrows it, and it brings the grants of D-PO5-04.
- An agent file that was installed earlier gets the further names at the next install, update, or reinstall of its plugin. The agent grants step does not add them.
- Documentation to change, in files that plan 05-05 owns: `docs/mcp-compatibility.md`, in the list of agent tools, the entry "A deny of one tool of a plugin MCP server that `tools` grants as a whole server is written to `excludeTools`". It says that the name is the one that the active implementation registers. Under pi-mcp-adapter, a server that names an option now gets several names. No other text in `docs/` or `features/` states the opposite of the new behavior.
- `.planning/codebase/ARCHITECTURE.md` (also owned by plan 05-05) does not name the set `memoryServers` yet.
- Plan 05-13 documents the limits of names with a hash.

## Self-Check: PASSED

The four commits are ancestors of HEAD. They change the files of the plan and `edge/secret-results.ts` only.
