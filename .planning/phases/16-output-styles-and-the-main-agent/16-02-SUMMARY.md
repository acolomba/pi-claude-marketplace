---
phase: 16-output-styles-and-the-main-agent
plan: "02"
requirements-completed: [PAGT-07]
---

# Main agent

Resolve the explicitly named agent or an enabled plugin default after reconciliation. Read the staged agent only when its frontmatter matches the index. Filter selected tools and check calls after hooks. Keep child type lists in the index.

Real RPC smoke checked the selected model, read-only tool list, prompt, startup override and both allowed and denied child calls. The main-session feature checks these outcomes.

The shared implementation commit `736a51827` passed the commit hook on Node v26.15.1. This includes static checks, unpaired tests and direct coverage. The phase verification records the combined gate separately.

## Threat Flags

A plugin default changes session instructions, tools and potentially the model. Only enabled records from loaded scopes contribute. Unknown selections leave the session unchanged.
