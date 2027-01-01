---
phase: 21-mcp-servers
plan: "01"
subsystem: mcp
requirements-completed: []
---

# Bundle materialization

Commits 8f19d12ef and 21c54d343 load local and HTTPS bundles through the shared archive safeguards and store settings as `server.key`. A missing required field prevents startup. A bare option name works when unambiguous. PMCP-02 still has work in the server forms plan.

## Verification

Four focused scenarios passed under each client (56 steps each). The commit hooks passed. The first combined check passed. A later combined check missed two lines of agent-context.ts. Its focused coverage passed on retry and the following combined run passed with 593 direct coverage records. Header development overlapped that run, so the phase still needs its final check.

## Threat Flags

D-CPL21-01 permits HTTPS materialization. Guarded archive extraction, containment and atomic promotion apply to both forms. Sensitive settings use the existing secrets store under D-CPL21-03. The content-addressed cache can retain older extracted bundles.
