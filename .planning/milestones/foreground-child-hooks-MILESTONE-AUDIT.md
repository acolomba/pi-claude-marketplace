---
milestone: foreground-child-hooks
audited: 2026-12-25T18:00:00Z
status: tech_debt
scores:
  requirements: 10/10
  phases: 1/1
  integration: 5/5
  flows: 5/5
gaps:
  requirements: []
  integration: []
  flows: []
pending_human:
  - "Review the decisions D-FCH-01 to D-FCH-05. Each was settled in an autonomous run."
  - "Decide whether a hook can change the agent of a workflow child, which pi-subagents 0.91 now allows (D-RG4-02)."
tech_debt:
  - phase: 01-hooks-in-foreground-children
    items:
      - "Threat T-01-06 (medium) stays open: some launches never reach the check for a capability ceiling, so pi-subagents can refuse them until the next check."
      - "SubagentStart runs twice when pi-subagents restarts a child after a compaction abort (FGCHILDRETRY-01)."
      - "A skill's tool limits do not reach a foreground child that is no fork (FGCHILDLIMIT-01)."
      - "A child whose agent file lists this extension loads a second copy of it (FGCHILDCOPY-01)."
      - "The cost of a foreground child's prompt hooks shows in no total that the user sees (FGCHILDCOST-01)."
      - "Agent(<type>) lets through a workflow script when the model cannot call subagent_launch (SAGAP-07), and a run of a stored schedule (D-RG5-04)."
nyquist:
  compliant_phases: ["01"]
  partial_phases: []
  not_validated_phases: []
  missing_phases: []
  overall: compliant
---

# Milestone foreground-child-hooks: audit

**Status: tech_debt.** Nothing blocks the close. The milestone ships in PR [#391](https://github.com/acolomba/pi-claude-marketplace/pull/391), together with runtime-gaps.

The verification report covers `ef4134a3`, with Pi 1.11.0 and pi-subagents 0.91.0. All jobs of CI run 51818067092 passed on that commit: static checks, unpaired and integration tests, direct coverage, both cucumber profiles and the pinned e2e tests.

## Requirements

FCH-01 to FCH-10 are satisfied. The verification report names the code and the proof of each one, and the plans of phase 1 claim all ten. FCH-05 has one named exception, FGCHILDRETRY-01.

## Integration and flows

The verifier traced these seams in the source and ran the matching scenarios, 96 of 96 passed. No separate integration checker ran, because the milestone has one phase.

| Seam | Result |
| --- | --- |
| The offer in `index.ts`, the slot, and the registry of pi-subagents 0.91 | wired |
| `child-hooks.ts` and the lane that opens or stays closed | wired |
| `fork-child.ts`: first judge, launch, hooks, last judge | wired |
| Marks of the child and the observer in the main session | wired |
| The split tools of pi-subagents 0.91 in the offer, the limits and the lifecycle | wired |

The five flows are the five success criteria of phase 1. Four mutations on this commit each made the matching scenarios fail.

## After the verification of the phase

Three rounds of pull request review changed the code after the phase closed. The merge of `main` raised the floors to Pi 1.11.0 and pi-subagents 0.91.0 (D-PFL-02, D-CPR-03). The code then followed the split tools of that release. A review of that change found a `Skill` limit that a look-alike file name avoided. It is fixed and has a scenario.
