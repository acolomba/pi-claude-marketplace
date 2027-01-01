---
phase: quick-261231-jm0
plan: "01"
requirements-completed: [PAGT-07]
---

# Keep plugin agents as subagents only

In `431cb265b`, remove the session loader and permission overrides and stop saving main-agent defaults. The plugin resolver ignores the agent key in both settings sources. Subagent conversion, shared MCP checks, output styles and skill listing remain active.

## Deviation

Automatic approval rejected removal of the agentTypes and mcpDenials metadata. The existing staging code, schema and tests remain. Those fields cannot select a main agent.

## Checks

The two new behavioral examples failed on the previous implementation and passed on the revised one. All 1,102 focused unit tests, 227 focused scenarios and both commit gates passed. Serialized `TEST_CONCURRENCY=8 npm run check` exited 0 on Node v26.15.1 at clean commit `431cb265b`, with 593 direct coverage records and 4,933 scenarios. See [acceptance evidence](../../phases/16-output-styles-and-the-main-agent/16-UAT.md).

## Threat Flags

None -- the change removes the main-agent startup path and retains existing subagent and MCP controls.
