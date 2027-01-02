---
phase: 15-agent-starts-forks-and-worktrees
plan: "09"
requirements-completed: []
---

# Adapter tool and namespace identity

The judge verifies the adapter owner, the server description, the matching proxy name and the self-only tool declaration before treating a namespace as a known server. It uses the adapter's short and encoded spellings and preserves ambiguous Claude name splits under D-CPL16-04. Unknown server keys keep conservative checks.

Four of six focused cases failed before the change (seed 61476). The direct short name reached the server, and three unrelated calls were denied. The revised owner pair passed 209 cases with direct coverage. The locked adapter run (seed 507043) passed all 88 skill and command limit scenarios.

## Threat Flags

Some eager direct tools expose no namespace or server prefix. A bare server rule cannot identify those tools. A description by itself cannot relax a refusal.
