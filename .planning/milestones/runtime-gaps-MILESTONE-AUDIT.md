---
milestone: runtime-gaps
audited: 2026-12-24T12:00:00Z
status: tech_debt
scores:
  requirements: 45/45
  phases: 17/17
  integration: 7/7
  flows: 9/9
gaps:
  requirements: []
  integration: []
  flows: []
pending_human:
  - "Review every decision D-RG1-01 to D-RG17-12. Each was settled in an autonomous run."
  - "Review the accepted risks in the SECURITY file of each phase."
  - "Judge the flagged prohibitions: 7 in phase 15, 3 in phase 16, 19 in phase 17."
  - "Decide whether import and reinstall must show the hook type mismatch (IMPORTHOOKREASON-01, phase 1 criterion 1)."
  - "Choose the wording of the MCP sentence in AGENTS.md: it says `a connected MCP server`, and PROJECT.md says that the hook connects the server when needed."
tech_debt:
  - phase: 01-hook-runtime-foundation
    items:
      - "The install rows of import and reinstall carry no hook type or matcher mismatch (IMPORTHOOKREASON-01)."
      - "IN-06 of the phase review and the clause of threat T-01-22 are open."
  - phase: 02-hook-sources
    items:
      - "02-VALIDATION.md contradicts itself: the frontmatter says `nyquist_compliant: false`, and its text says that all four gaps are resolved and ticks the box."
  - phase: 04-subagent-hooks
    items:
      - "A foreground child gets no start context, and a SubagentStop block cannot keep it running (SAGAP-01)."
  - phase: 05-skill-effort-and-tool-limits
    items:
      - "A child that the run starts does not get the skill's effort (SKEFFCHILD-01), and an in-process child does not get its limits (SAGAP-01)."
      - "A limit on one of the user's own MCP servers misses some calls (OWNSERVERLIMIT-01)."
  - phase: 06-forked-skills
    items:
      - "A YAML alias of the `name` line can change `context`, `model`, `effort`, `user-invocable` or `disable-model-invocation` (RUNFIELDALIAS-01, D-RG17-11). The passes of phases 6 and 8 rest on that decision."
      - "The staged skill parser changed twice after the phase review. One reviewer read the first change. The commit 3dea803b had no review agent; the orchestrator read its diff, and the phase 10 verifier judged it."
  - phase: 16-hooks-for-a-typed-shell-line
    items:
      - "The phase has no VALIDATION.md. Its one scenario is in features/hook/shell-line.feature."
  - phase: 17-close
    items:
      - "The first wave has no passing combined check, so one box of 17-VALIDATION.md stays open on purpose. Its evidence section names no commit after 6303b5e1 except the added scenario; this audit holds the last check."
      - "docs/skills-commands-compatibility.md line 290 cites D-RG7-05 where D-RG7-04 records the rule."
      - "docs/hooks-compatibility.md line 730 says more than `info` does: its `hooks:` line does not list a skill hook that has only a type mismatch."
nyquist:
  compliant_phases: ["01", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12", "13", "14", "15", "17"]
  partial_phases: ["02"]
  not_validated_phases: []
  missing_phases: ["16"]
  overall: partial
---

# Milestone runtime-gaps: audit

**Status: tech_debt.** Nothing blocks the close. Each of the 45 requirements has a closing state with evidence. The decisions and accepted risks wait for the maintainer.

At `cc5382c3`, the last commit that the full check covers, every part of `npm run check` exited 0 on its first run: static checks, unpaired tests, integration tests, direct coverage, 3,464 adapter scenarios and 271 builtin scenarios. The commits after it change planning records only.

One earlier run, at `5b4ab53c`, had one integration failure of 313: Pi did not start within 30 seconds in `test/integration/subagent-hook-ownership.test.ts`. The file passed three repeats. Load on the machine is the likely cause, but it is not proven.

## Requirements

| Closing state | Count |
| --- | --- |
| 1: shipped with a scenario or a file | 25 |
| 1 with a recorded decision or a named gap | 15 |
| only a recorded decision or a named gap | 5 |

The table "Closing states" in the requirements file names the evidence of each one. No requirement is orphaned: each is in at least one phase report.

Eleven requirements are in no `requirements-completed` list of a summary: AGFD-01, AGFD-02, FMRUN-07, HEVT-09, HSRC-06, HTYP-07 and GAPS-01 to GAPS-05. Their executors left the list empty and left the tick to the verifier. By the audit's matrix such a requirement needs a manual check. The reports of phases 8, 9, 14, 15 and 17 give the evidence for each, so all eleven count as satisfied. GAPS-01 gets its tick when the milestone summary takes over the closing rows.

## Phases

| Phase | Truths | Validation |
| --- | --- | --- |
| 1 Hook Runtime Foundation | 5/5 | compliant |
| 2 Hook Sources | 5/5 | partial, by its frontmatter only |
| 3 Model Switch Hooks | 5/5 | compliant |
| 4 Subagent Hooks | 5/5 | compliant |
| 5 Skill Effort and Tool Limits | 4/4 | compliant |
| 6 Forked Skills | 8/8, one by override | compliant |
| 7 Skill and Command Model | 11/11 | compliant |
| 8 Typed Command Refusal | 15/15 | compliant |
| 9 Idle Notification Hook | 15/15 | compliant |
| 10 Skill Frontmatter Hooks | 16/16 | compliant |
| 11 HTTP Hooks | 20/20 | compliant |
| 12 Prompt Hooks | 17/17 | compliant |
| 13 Agent Hooks | 21/21 | compliant |
| 14 MCP Tool Hooks | 20/20 | compliant |
| 15 Agent Memory, Turns, and Isolation | 21/21 | compliant |
| 16 Hooks for a Typed Shell Line | 7/7 | no file |
| 17 Close | 77/77 | compliant |

Every phase has a SECURITY file with `threats_open: 0`. That count includes risks that an autonomous run accepted. Every critical review finding has a recorded fix.

## Integration

The integration checker traced seven seams and nine flows in the source at `5b4ab53c`. It ran no test. It did not trace import, apply and load line by line, or each deadline and `onFailure` rule by handler type.

| Seam | Result |
| --- | --- |
| Registration order in the factory, and what a child leaves out | wired |
| The five handler types in every lane | wired |
| A skill or command that sets several fields | wired |
| Subagent identity across events, forks and agent hooks | wired |
| The idle notification beside forks, background runs and agent hooks | wired |
| Hook sources and their markers | wired, after the fix below |
| Modules or state that nothing reads | none seen |

It found two reports that left out a skill's hooks: `{hook matcher mismatch}` (HEVT-02) and `{requires pi-subagents}` (HMAT-01, HMAT-02). `3dea803b` fixes both (D-RG17-12). Three new scenarios fail on the source before it and pass now. The refresh of phase 10 judged the fix. The integration checker did not run again.
