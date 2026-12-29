---
phase: 05-secrets-in-mcp-servers
plan: 11
subsystem: plugin-options
tags: [secrets, MCP, agents, pi-subagents, grants, notifications]
requires:
  - "memoryServerKeys, runsFromMemory and directOptionKeys from plans 05-06 and 05-09"
  - "The holder of the servers in memory from plans 05-07, 05-09 and 05-10"
provides:
  - "memoryGrantForm: the form of an agent file while a server that it grants runs without an entry"
  - "The optional member memoryForm of a row in agents-index.json"
  - "RuntimeServers.memoryServersOf: which servers of a plugin have no entry, by scope"
  - "The notice agent-grant-left-out from install, update, reinstall, enable, configure, and install --config, and the note in info"
affects: [documentation, closing checks of the phase]
actuals:
  tokens: 75143
  tasks: 4
  commits: 5
plan_head_before: c0deba70adc8024f763cdc0166b5537dbbb53609
plan_head_after: 3b99892d691a210e20f7bc576c99cbe637220cc3
tech-stack:
  added: []
  patterns:
    - "The third form of an agent file is derived from the stored adapter form, so a swap back needs no second read of the plugin"
    - "One pure function derives the form for the stage, the session start, and the notices after a save"
key-files:
  created:
    - extensions/pi-claude-marketplace/bridges/mcp/memory-route.ts
    - extensions/pi-claude-marketplace/bridges/agents/memory-grants.ts
    - test/bridges/mcp/memory-route.test.ts
    - test/bridges/agents/memory-grants.test.ts
  modified:
    - extensions/pi-claude-marketplace/bridges/agents/frontmatter.ts
    - extensions/pi-claude-marketplace/bridges/agents/grant-forms.ts
    - extensions/pi-claude-marketplace/bridges/agents/grant-rewrite.ts
    - extensions/pi-claude-marketplace/bridges/agents/stage.ts
    - extensions/pi-claude-marketplace/persistence/agents-index-schema.ts
    - extensions/pi-claude-marketplace/orchestrators/mcp/runtime-servers.ts
    - extensions/pi-claude-marketplace/orchestrators/mcp/agent-grants-step.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/option-withhold.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - features/mcp-server/agent-grants.feature
    - features/plugin/subagent-child.feature
    - docs/mcp-compatibility.md
    - docs/output-catalog.md
key-decisions:
  - "Under pi-mcp-adapter, a grant of a whole server without an entry becomes the server's own tool, and a grant that this tool would widen is left out and named (D-PO5-04)"
  - "The servers without an entry are judged for each scope alone, so a user's agent file does not change from project to project (D-PO5-04)"
requirements-completed: []
duration: 65min
completed: 2026-12-28
status: complete
---

# Phase 5 Plan 11: Agent Grants of a Server Without an Entry Summary

**An agent that grants a whole server gets its tools also when a secret keeps the server out of `mcp-adapter.json`. A grant that pi-subagents cannot limit is left out, and the command that caused it, and `info`, name the agent.**

## What was built

| Step | Commit | What changed |
| --- | --- | --- |
| 1. The stage | `af45e200` | `memoryServerKeys`, `memoryGrantForm`, the reader and writer of a generated block, the member `memoryForm` of an index row |
| Cleanup | `e7fe4791` | Removes an ESLint cache file that the first commit held by mistake |
| 2. The notices | `eb7cea60` | `agent-grant-left-out` from every command that stages agents, the note in `info`, and a proof with a real child that a denied tool is not there |
| 3. The session start | `102875b1` | `RuntimeServers.memoryServersOf`, and the agent grants step that swaps a file to or from the memory form |
| 4. A save | `3b99892d` | `grantNoticesAfterSave` in the sync that follows `configure` and `install --config` |

`session-materialize.ts`, `install-flow-results.ts`, `option-save.ts`, and `configure.ts` did not change.

## Checks

| Check | Result |
| --- | --- |
| Commit hook (`check:commit`) on each code commit | passed |
| New scenarios without the change | Each one failed, except the one under Pi's built-in MCP, which is a guard |
| `agent-grants.feature`, `configure.feature`, `install-options.feature`, adapter profile | 116 scenarios passed |
| `agent-grants.feature`, builtin profile (after task 3; task 4 adds only `@adapter-only` scenarios) | 12 scenarios passed |
| `subagent-child.feature`, adapter profile (after task 2) | passed |
| Direct coverage of every changed source | complete |
| `test/architecture/**` | 1159 passed |
| The three conformance files of the plan | 17 passed |
| `tsc`, `fallow`, `check:features`, ESLint, document hooks | passed |

Not run here, as the dispatch says: the whole cucumber suite, `npm run check`, and `npm run check:merge`.

## Deviations from Plan

**1. [Rule 3 - Blocking] The reader of a generated block reads lines.** Pi's `parseFrontmatter` would need the whole file and gives no place to write back. `readGeneratedAgentGrants` reads only blocks that this extension wrote. A block without the expected lines gives no tools, and it never throws.

**2. [Rule 1 - Bug] The first commit held `.eslintcache`.** I removed it in a commit of its own, because history is not rewritten. Between the base and the last commit it does not appear.

**3. [Rule 1 - Bug] A running server comes before a blocked one of the same folded name.** The plan takes the first server of the walk. With a blocked first one, its agent would have named the own tool of another plugin's running server. Now a server that runs has the name first. Files: `runtime-servers.ts` and its test. Commit `102875b1`.

**4. [Rule 3 - Blocking] The harness of the real child got one member.** `ScriptedToolCall.unoffered` in `features/lib/real-subagent-child.ts` marks a call of a tool that the child was not offered. The harness otherwise fails a scenario that proves a denied tool is missing.

**5. `test/index.test.ts` did not change.** It is in the plan's list. The scenario on a saved secret proves the wiring in `index.ts`, and it failed without it.

## Questionable decisions

**An agent whose only tools are left out keeps its grant and cannot start.**

- What the user sees: the notice and `info` say that pi-subagents does not start the agent.
- Why: an empty list would give the agent every default tool (AG-11).
- Alternative: write no agent file at all.
- Cost of a change: the stage and the row need a state for an agent without a file.

**A save names the agent at once, and its file follows at the next `/reload`.**

- What the user sees: the notice beside the result of `configure`. Until the reload, pi-subagents refuses to start the agent.
- Why: every saved value reaches the files at the next reload (D-PO1-07).
- Alternative: write the agent files in the save.
- Cost of a change: `configure` must take the write path of the agents, with its lock and rollback.

**An agent whose server is off, or did not answer, gets the report of pi-subagents on a missing tool.**

- What the user sees: the text under Notes for later plans.
- Why: the file cannot follow the state of a server in one session.
- Alternative: leave the grant out while the server is off.
- Cost of a change: agent files change with every short failure of a server.

**The grant of a user's agent does not look at the project.**

- What the user sees: in a trusted project whose own server or entry has the same name, the user's agent reaches that one. An entry behaves in the same way today.
- Why: the file is one for all projects, and two sessions would write it in turn (T-05-61).
- Alternative: judge both scopes.
- Cost of a change: the file changes at each change of the project.

**A call of the server's own tool from an agent runs no plugin hook.**

- What the user sees: a `PreToolUse` hook that denies a tool of the server does not see such a call in a child. pi-mcp-adapter runs the call inside its own tool, with no nested Pi call.
- Why: it is the gap that `docs/hooks-compatibility.md` states for calls inside the proxy (D-CF5-12). pi-subagents gives the agent no other tool of such a server.
- Alternative: leave out whole-server grants too, while a hook of a plugin matches the server.
- Cost of a change: agents lose their server because of a hook of another plugin.
- Please review this one. It affects a user who relies on a hook as a guard.

**A second server that loses its entry names the first one again.** The notice after a save holds every left-out grant of the agent, not only the new one. The alternative is a comparison for each server, a change of a few lines in `grantNoticesAfterSave`.

## Known Stubs

None.

## Threat Flags

| Flag | File | Description |
|------|------|-------------|
| threat_flag: hook-bypass | extensions/pi-claude-marketplace/bridges/agents/memory-grants.ts | An agent with the server's own tool reaches the tools of the server with no plugin hook on the call. The threat register of the plan does not name this. See Questionable decisions |

The mitigations of T-05-35, T-05-36, T-05-37, T-05-58, T-05-59, T-05-60, and T-05-61 are in place, each with a test row.

## Notes for later plans

**For plan 05-13, texts to correct or complete:**

- `.planning/PROJECT.md`, row D-PO5-04, says "The agent's row warns in both cases." In fact a separate MCP notice, `agent-grant-left-out`, names the agent, and `info` has a note. The plugin's row does not change.
- `docs/mcp-compatibility.md`, after the three rules on grants: "The command that writes the agent names each grant that it left out" is true, but a save does it too. `docs/output-catalog.md` says so already.
- `docs/hooks-compatibility.md`, the paragraph on calls through the proxy: name the own tool of a server without an entry in an agent as a case of the gap.
- The limit on a hand edit of the secrets file that meets a field of the user on the server's entry: the agent file names the server's key until the next `/reload`, and nothing names the agent.

**Text of pi-subagents 0.91.0 for an agent whose server's own tool is missing:** "Agent '<name>' requested unavailable child tools: <tools>. The `tools` field is a strict allowlist; it does not load extension code." Two hints follow, one for extension tools and one for MCP tools. An agent that calls only missing tools stops after three turns.

**A rare state that no start settles.** A start can stop between the rename of an agent file and the save of the index. When the next start wants the form that the index still records, it does not read the file, so the file keeps the other form. A reinstall repairs it. The swap between the two MCP implementations has the same limit.

**Files of plan 05-12:** no text there states the opposite of the new behavior.

**Harness:** a stub server named `stub` below `mcpServers` is read as the marker itself, so the scenarios call it `tagged`.

## Self-Check: PASSED

The created files exist, and the five commits are in the history of the branch.
