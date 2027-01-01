---
phase: 21-mcp-servers
plan: "02"
subsystem: mcp
requirements-completed: [PMCP-01, PMCP-02, PMCP-05, PMCP-11]
---

# Server forms and discovery

8db197583 runs header helpers in memory at registration. D-CPL21-05 permits refresh on reload. D-CPL21-11 keeps the native launch and connection limits. D-CPL21-12 accepts --config for both bundle forms. af17e663b combines declarations within one plugin. PMCP-03 remains open across sources.

## Verification

Both header scenarios passed. Direct coverage passed for mcp-resolution.ts. The duplicate and related fixtures passed six adapter scenarios and three built-in scenarios. Commit hooks passed. See 21-VERIFICATION.md for the combined gate.

## Threat Flags

A helper can run before first use. Credentials can remain stale until reload. The child environment can include shell secrets. Comparison keys stay in memory.
