---
phase: "14"
slug: "agent-fields-and-context"
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-30"
---

# Phase 14 security

## Trust boundaries

The plugin supplies agent fields and skill names. The selected scope supplies the install records. A Pi child reads only its own prompts and model request. Git supplies local project information. The provider fixtures use dummy credentials on loopback.

## Threat register

The register combines the recurring controls in the narrative plans. Initial ASVS level 1 inspection of `0f29acf41..d2b379791` found all six controls. Code review identified missing selection and exclusion cases under T14-02, T14-04 and T14-05. Those required follow-up before verification.

| ID | STRIDE category and severity | Mitigation | Evidence relative to extensions/pi-claude-marketplace |
| --- | --- | --- | --- |
| T14-01 | Disclosure, high | Isolated configuration, loopback servers, synthetic requests and dummy keys | [Trial record](14-RESEARCH.md), features/lib/real-subagent-child.ts and features/lib/agent-messages.ts |
| T14-02 | Privilege escalation, high | Explicit empty grants, unknown-only refusals and per-server exclusions on direct names and the shared gateway | bridges/agents/convert.ts, bridges/agents/frontmatter.ts, orchestrators/agent-models/agent-start.ts, edge/agent-model.ts, orchestrators/fork/run-fork.ts |
| T14-03 | Tampering, high | Skill names come from the install record. Validate containment and trust before reading. Skip missing and disabled plugins | bridges/agents/discover.ts and orchestrators/agent-models/qualified-skills.ts |
| T14-04 | Disclosure, high | Verify generated memory folder and scope, reject linked and nonregular files, bound reads to 16 KiB and 200 lines. Local notes stay deferred | domain/name.ts and orchestrators/agent-context.ts |
| T14-05 | Tampering, high | Reset child settings on each run. Apply only the selected agent's settings to its provider. Leave tool arguments and schema alone | index.ts, edge/agent-runtime.ts and edge/agent-request.ts |
| T14-06 | Disclosure, high | All three Git reads use the local lane with transport and lazy fetch disabled. Status cannot update the index | platform/git.ts and platform/git-process.ts |

## Accepted risks

None. The user deferred private notes to pi-subagents. This phase creates no local note store.

## Security Audit

On 2026-12-30 the independent reviewer rechecked T14-02, T14-04 and T14-05 in `f9a8eaa44`. The converter now retains explicit direct exclusions alongside the wildcard and recognizes both gateway keys. The generated scope and file identifier plus the file precedence check bind the active child. The runtime clears its fields before each launch. All six mitigations are present. No open threats were reported.
