---
phase: "12"
slug: "prompt-hooks"
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-22"
---

# Prompt hook security verification

The level 1 audit covered 39 numbered threats and T-12-SC across 13 plans.
All 40 have mitigations. The threshold is high. The audit rechecked the
changed controls after the first fixes. Subsequent regression checks cover
the update window, invalid fence indentation and the winning prompt owner.
The final combined check at `2c70fb3c` closes T-12-50.

| T-12 IDs | Check |
|---|---|
| 01–02 | Policy at ee102ebc precedes execution. The evidence page distinguishes Pi limits. |
| 05–06 | pi-ai-chokepoint and its TypeScript test check static and dynamic literal imports. |
| 09–11 | Hook labels and adapters preserve results, redact failures and prioritize turn termination. |
| 13–15 | Scripted models use independent replies. Partition checks preserve unsupported handlers. |
| 17–19 | Dispatch tests check queued ownership, live trust, capacity and observer exclusion. |
| 21–24 | Model and verdict tests cover selection, cancellation, session accounting and stale getters. |
| 25–28 | Request and settle tests check interpolation, bounded history and feedback limits. |
| 29–31 | Handler type and router tests check admission, restaging and owner selection. |
| 33–36 | Installed fixtures check exact evaluator calls, usage, Bash outcomes and concurrency. |
| 37–38 | Prompt outcomes preserve tool errors and feedback. |
| 41–43 | Stop and real child fixtures verify identity, history isolation and cleanup. |
| 45–48 | Prompt failures and offline scenarios verify canaries, trust and zero request paths. |
| 49–50 | Public guide records costs and data exposure. Final verification passed all 3,353 scenarios. |
| SC | Dependency manifest and lockfile unchanged. |

Visible text and tool results can contain secrets. Pi supplies the Stop
preview before other extensions filter context. Explicit model choices
can send that material to another configured provider. D-RG12-01 through
D-RG12-05 await maintainer review.
