---
phase: 21-mcp-servers
plan: "04"
subsystem: mcp
requirements-completed: [PHEV-14, PMCP-04, PMCP-12]
---

# Protocol features and hooks

3e11506c6 and 13910eebd document adapter hook limits, resource tools, native prompts and opt-in task negotiation. No relay, elicitation interception or server skill installation was added.

## Verification

Reviewed client APIs in 21-RESEARCH.md. The focused resource run ended with SIGTERM. Both complete profiles then passed, including resources.feature. Prompt and task limitations rely on client source and documentation. Commit hooks passed. See 21-VERIFICATION.md for the combined gate.

## Threat Flags

A hook timeout can stop waiting while the server keeps working. The extension does not start another negotiation process.
