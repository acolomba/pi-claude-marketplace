---
phase: 14-agent-fields-and-context
plan: "02"
subsystem: agents
tags: [pi-subagents, mcp, tools]
requires:
  - phase: 14-01
    provides: Trials of empty and unrecognized agent grants
provides:
  - Empty allow lists and named refusals for unknown tools
  - Server exclusions for both MCP implementations
  - PowerShell grants
affects: [14-03, 14-05]
tech-stack:
  added: []
  patterns: [Generated agent frontmatter, Pi tool_call handlers]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/bridges/agents/convert.ts
    - extensions/pi-claude-marketplace/bridges/agents/frontmatter.ts
    - extensions/pi-claude-marketplace/bridges/agents/grant-forms.ts
    - extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts
    - extensions/pi-claude-marketplace/edge/agent-model.ts
    - features/agent/frontmatter.feature
    - features/mcp-server/agent-grants.feature
    - features/lib/upstream/subagents.ts
    - features/step_definitions/agent/runs.steps.ts
key-decisions:
  - "When a whole server is denied, the adapter gateway requires an explicit allowed server for a tool call."
requirements-completed: [PAGT-04]
coverage:
  - id: AF-11
    description: Empty and fully denied lists offer no nameable tools to the child.
    requirement: PAGT-04
    verification:
      - kind: e2e
        ref: "features/agent/frontmatter.feature :: An agent starts without tools when its list is <list>"
        status: pass
    human_judgment: false
  - id: AF-12
    description: Unknown tools leave the plugin installed and the launch names the tools it cannot provide.
    requirement: PAGT-04
    verification:
      - kind: e2e
        ref: "features/agent/frontmatter.feature :: An agent with only unknown tools installs and names those tools when asked to run"
        status: pass
    human_judgment: false
  - id: AF-15
    description: Both MCP implementations exclude denied servers and the adapter checks shared gateway calls.
    requirement: PAGT-04
    verification:
      - kind: e2e
        ref: "features/mcp-server/agent-grants.feature :: An agent without a tools list excludes a whole denied server under <implementation>"
        status: pass
      - kind: unit
        ref: test/orchestrators/agent-models/agent-start.test.ts
        status: pass
    human_judgment: false
  - id: AT-04
    description: PowerShell grants Pi's powershell tool.
    requirement: PAGT-04
    verification:
      - kind: e2e
        ref: "features/agent/frontmatter.feature :: An agent that grants PowerShell gets the PowerShell tool"
        status: pass
    human_judgment: false
duration: 25min
completed: 2026-12-30
status: complete
---

# Phase 14 Plan 02: Agent tool grants

An agent can install with an empty list of tools. If every name is unknown, the launch reports those names.

## Accomplishments

- Explicit empty lists and fully denied grants write `tools: ""`. Pi-subagents reads this as an empty list. A PowerShell entry grants `powershell`.
- Both stored MCP forms preserve the grant result. The launch checks the installed copy that pi-subagents would run. It refuses a call with unknown tools before it rewrites any model.
- Each MCP implementation excludes the direct tool names of denied servers. The adapter form also excludes the server proxy. A shared gateway call that names no server could reach a denied one, so the child refuses it. A call naming another server can proceed.

## Verification

On Node v26.15.1 the initial trials showed failed installs and missing exclusions. The seven focused adapter examples passed with 100 steps. The built-in profile passed all 18 scenarios and 249 steps in the frontmatter and grant files. The scenarios inspect the exclusions that pi-subagents reports. Unit tests exercise the shared gateway and verify that a numeric server name survives YAML parsing as text. All five source and test pairs reached 100% direct coverage. The integrated wave owns the commit, state updates and wider checks.

## Deviations from Plan

The launch refusal needs the existing model handler to identify which copy of an agent a call will run. The shared gateway needs the child runtime to inspect the requested server. The fork reader uses the same refusal text.

## Limits

Pi-subagents excludes direct tools by name. A long generated prefix can match multiple servers after truncation. A user's server can also share a prefix with another tool. A second `__` in an unknown server token starts a tool name. The converter warns about an unmapped individual tool.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All listed files exist. The GSD coverage classifier accepted all four entries.
