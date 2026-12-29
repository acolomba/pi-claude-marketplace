---
milestone: plugin-options
audited: 2026-12-29T03:15:12Z
status: tech_debt
scores:
  requirements: 27/27
  phases: 7/7
  integration: 30/30
  flows: 24/24
gaps:
  requirements: []
  integration: []
  flows: []
pending_human:
  - "Run the command that hands a secret to a server on Windows and macOS (D-PO5-02)."
  - "Have a native speaker read the new Spanish text of README.es.md."
tech_debt:
  - phase: 05-secrets-in-mcp-servers
    items:
      - "OPTENABLE-01: /mcp-adapter enable can start a server that is held back"
  - phase: 04-secrets-file-and-lifecycle
    items:
      - "SECRETSCMD-01: no command deletes saved options and secrets"
      - "OPTFORM-01: no form in the terminal (D-PO-08, planned for the TUI work)"
  - phase: 01-saved-values-in-hooks-and-mcp-servers
    items:
      - "SHAREDROOTEMPTY-01: a shared store can start an enabled server with an empty option"
      - "MCPOPTFALLBACK-01, HOOKOPTFAIL-01 (older than the milestone)"
nyquist:
  compliant_phases: ["01", "02", "03", "04", "05", "06", "07"]
  partial_phases: []
  not_validated_phases: []
  missing_phases: []
  overall: compliant
---

# Milestone plugin-options: audit

**Status: tech_debt.** Nothing blocks the close. All 27 requirements are satisfied, and each known rest has a backlog entry.

The original six phases passed re-verification at `a6875744e`. The handoff records a passing `npm run check` at `37f59de8`. Only Markdown changed between those commits.

The original audit preceded the merge of `main` (`a5e2ca23`) into the branch at `e833a01fb`.

## Follow-up on [PR #399](https://github.com/acolomba/pi-claude-marketplace/pull/399)

The maintainer accepted phase 5 and reviewed the decisions that needed attention. The remaining implementation choices stand without individual sign-off.

- Users can type secrets into commands (0.1). [The environment guide](../../docs/env-vars.md) explains where the text can remain.
- Keep the project’s server override when the plugin belongs to the user scope (1.42, OPTENABLE-01).
- If another extension edits tool arguments after the first hook pass, honor a denial on the second pass and ignore a second argument edit (5.101).
- For entries left by an earlier release, run `/claude:plugin reinstall <plugin>@<marketplace> --keep-data`, then `/reload` (1.47). To rebuild a scope, use `/claude:plugin reset --keep-data`, then `/reload`.

All 16 GitHub checks passed. SonarCloud passed on `fb78f08a8` with zero open issues, 100% coverage on new code and no duplicated new lines.

## Phase 7 follow-up

[Phase 7 verification](plugin-options-phases/07-list-installed-plugin-options/07-VERIFICATION.md) extends OPTCMD-04. The overview uses the existing read path for each installed plugin with options. The original 30 connections and 24 flows remain the baseline. The local full check passed on `b560d279d`. The GitHub and SonarCloud results above predate this change.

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
| OPTCMD-04 | 3, 7 | satisfied | listed in 7 | `[x]` | satisfied |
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

The integration checker confirmed all 30 connections and 24 flows. A waiting child keeps the session's values for an unchanged install. A shared store loads project hooks and servers with the recorded scope. Scenarios now cover the six flows that previously had only manual probes. See 05-GAP-A and D.

The review of `438289bf..48003058` found no new blocker. See 05-GAP-B and C for renamed tools, exact server keys, proxy calls and late edits. AR-05-13 records when a second edit has no effect. AR-05-21 covers missed checks.

## Security

Each phase has a security record with `threats_open: 0`.
