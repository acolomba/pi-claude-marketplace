---
milestone: plugin-options
audited: 2026-12-28T16:00:00Z
status: tech_debt
scores:
  requirements: 27/27
  phases: 6/6
  integration: 28/30
  flows: 23/24
gaps:
  requirements: []
  integration: []
  flows: []
pending_human:
  - "Review the decisions of phases 1 to 4 and 6 and their accepted risks. The autonomous run settled them. Phase 5 is accepted (2026-12-28)."
  - "Run the command that hands a secret to a server on Windows and macOS (D-PO5-02)."
  - "Have a native speaker read the new Spanish text of README.es.md."
tech_debt:
  - phase: 05-secrets-in-mcp-servers
    items:
      - "OPTCHILD-01: a child in Pi's own process uses a new value before /reload"
      - "HOOKNOTICEMIX-01, HOOKDIRECTENV-01, HOOKLONGNAME-01, HOOKDASHKEY-01: rare calls that a hook can miss"
      - "OPTENABLE-01: /mcp-adapter enable can start a server that is held back"
      - "TESTWAITTURNS-01: one unit test can fail on a busy machine"
  - phase: 04-secrets-file-and-lifecycle
    items:
      - "SECRETSCMD-01: no command deletes saved options and secrets"
      - "OPTFORM-01: no form in the terminal (D-PO-08, planned for the TUI work)"
  - phase: 01-saved-values-in-hooks-and-mcp-servers
    items:
      - "OPTFLOWTEST-01: six flows work in probes and have no scenario"
      - "SHAREDROOTPROJ-01: shared scope roots with project records run no hooks (older than the milestone)"
      - "MCPOPTFALLBACK-01, HOOKOPTFAIL-01 (older than the milestone)"
nyquist:
  compliant_phases: ["01", "02", "03", "04", "05", "06"]
  partial_phases: []
  not_validated_phases: []
  missing_phases: []
  overall: compliant
---

# Milestone plugin-options: audit

**Status: tech_debt.** Nothing blocks the close. All 27 requirements are satisfied, and each known rest has a backlog entry.

All six verification reports say `passed` for `110f2d6b`. Phases 1 to 4 were verified again there, because later phases changed their files, and phases 5 and 6 were refreshed. `npm run check` passed on `b43dbb35`, with 4,031 and 337 scenarios and 548 source-test pairs. After that commit, only `.planning` and two lines of a PRD changed.

`main` has moved on since the milestone began (a5e2ca23). It is not merged yet, and this audit does not cover the merged tree.

## Requirements

| Requirement | Phase | Verification | SUMMARY | REQUIREMENTS | Result |
|---|---|---|---|---|---|
| OPTST-01 | 1 | satisfied | listed | `[x]` | satisfied |
| OPTST-02 | 4 | satisfied | not listed | `[x]` | satisfied |
| OPTST-03 | 1 | satisfied | listed | `[x]` | satisfied |
| OPTST-04 | 4 | satisfied | not listed | `[x]` | satisfied |
| OPTST-05 | 1 | satisfied | listed | `[x]` | satisfied |
| OPTST-06 | 5 | satisfied | listed | `[x]` | satisfied |
| OPTUSE-01 | 1 | satisfied | listed | `[x]` | satisfied |
| OPTUSE-02 | 2 | satisfied | not listed | `[x]` | satisfied |
| OPTUSE-03 | 2 | satisfied | not listed | `[x]` | satisfied |
| OPTUSE-04 | 1 | satisfied | listed | `[x]` | satisfied |
| OPTUSE-05 | 2 | satisfied | not listed | `[x]` | satisfied |
| OPTSEC-01 | 5 | satisfied | not listed | `[x]` | satisfied |
| OPTSEC-02 | 5 | satisfied | not listed | `[x]` | satisfied |
| OPTSEC-03 | 5 | satisfied | not listed | `[x]` | satisfied |
| OPTSEC-04 | 5 | satisfied | not listed | `[x]` | satisfied |
| OPTCMD-01 | 3 | satisfied | not listed | `[x]` | satisfied |
| OPTCMD-02 | 3 | satisfied | not listed | `[x]` | satisfied |
| OPTCMD-03 | 1 | satisfied | listed | `[x]` | satisfied |
| OPTCMD-04 | 3 | satisfied | not listed | `[x]` | satisfied |
| OPTCMD-05 | 3 | satisfied | not listed | `[x]` | satisfied |
| OPTCMD-06 | 4 | satisfied | not listed | `[x]` | satisfied |
| OPTREQ-01 | 3 | satisfied | not listed | `[x]` | satisfied |
| OPTREQ-02 | 3 | satisfied | not listed | `[x]` | satisfied |
| OPTREQ-03 | 3 | satisfied | not listed | `[x]` | satisfied |
| OPTLIFE-01 | 4 | satisfied | not listed | `[x]` | satisfied |
| OPTLIFE-02 | 4 | satisfied | not listed | `[x]` | satisfied |
| OPTDOC-01 | 6 | satisfied | not listed | `[x]` | satisfied |

20 requirements are in no `requirements-completed` list of a SUMMARY. By the rule of the audit, such a row needs a check by hand. The verification reports and the integration check each name the code and the proof for them, so they count as satisfied. No requirement is orphaned.

## Integration and flows

The gsd-integration-checker traced 30 seams: 16 readers and writers of the store key, 9 places that get or must not get a secret, and 5 for sessions, children, and trust. 28 are wired, and 2 are partial:

- A child in Pi's own process reads the values again and so can use a new value before `/reload` (OPTCHILD-01). OPTUSE-05 asks for the new value after `/reload`, and that holds.
- With shared scope roots, a plugin that is recorded as project scope runs no hooks (SHAREDROOTPROJ-01). This is older than the milestone.

23 of 24 flows are complete, and the one that is left is the first point above. Six of the complete flows have no scenario, and probes in Pi gave the right result (OPTFLOWTEST-01).

## Security

Each phase has a security record with `threats_open: 0`.
