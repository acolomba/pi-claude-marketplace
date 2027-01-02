---
phase: 15-agent-starts-forks-and-worktrees
plan: "12"
requirements-completed: []
---

# Explicit agent parameter limits

The existing launch checker matches Agent and Task parameter rules on explicit model strings and worktree requests. It reuses the text glob matcher and the companion ownership checks. Agent defaults are applied later, matching the isolated trial. The named-agent guard stays in place. The Cucumber projection preserves the new refusal text.

Two behavioral cases failed on the previous implementation. All eight focused scenarios and the source pair's direct coverage passed. See 15-VALIDATION.md and 15-RESEARCH.md. Provider-specific model names and the other PSKL-02 gaps remain open.

## Threat Flags

None outside the plan's threat model. The checker does not infer tiers from provider-specific IDs. A literal tier rule cannot guarantee coverage of those alternate spellings.
