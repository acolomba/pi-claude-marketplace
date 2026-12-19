---
milestone: scope-isolation
audited: 2026-12-19T20:40:00Z
status: tech_debt
scores:
  requirements: 12/12
  phases: 2/2
  integration: 7/7
  flows: 8/8
gaps:
  requirements: []
  integration: []
  flows: []
pending_human:
  - id: "CR2-02"
    phase: "02-shared-workflow-directories"
    item: "While the other scope's records cannot be read, uninstall, disable, prune, marketplace remove, and the same steps of apply refuse an enabled plugin with workflows (changes D-SI-02). Confirm or reverse."
  - id: "CR2-19"
    phase: "02-shared-workflow-directories"
    item: "In the same case, reset refuses a scope that has an enabled plugin with workflows, when even its tolerant reader cannot read the other record (changes D-SI-02). Confirm or reverse."
  - id: "P2-SEC-01"
    phase: "02-shared-workflow-directories"
    item: "The run accepted the risks AR-01-01 to AR-01-04 and AR-02-01 to AR-02-14. They wait for operator review."
  - id: "01-human"
    phase: "01-identical-scope-roots"
    item: "Letter case of the scope folders on macOS or Windows. The report reads human_needed."
  - id: "02-human"
    phase: "02-shared-workflow-directories"
    item: "Hard-link refusal on Android/Termux or AFS, and letter case of workflow names and folders on macOS or Windows. The report reads human_needed."
tech_debt:
  - phase: 01-identical-scope-roots
    items:
      - "No committed test runs two real reset sweeps with a relation that changes between them. The verifier ran one in a scratch copy, and it passed."
      - "A relative agent folder with a leading `..` passes the gate and then fails inside install (IN-07). It has no backlog entry."
      - "The reset loop sweeps the next scope after a sweep refused with roots-changed (IN-08). Six more info findings are open."
  - phase: 02-shared-workflow-directories
    items:
      - "Six info findings are open: IN-04, IN-05, IN-06, IN-08, IN-09, IN-10."
      - "A project reset drops the project's plugins while the user scope's record is of an earlier release or cannot be read (IN-10). Older than this milestone, documented."
      - "After a reset at home, a dropped project plugin stays declared until the user deletes its entry by hand (CR2-13)."
      - "The last fix round had no review agent. The orchestrator read its diff, and the phase verifier checked it."
  - phase: integration
    items:
      - "updateSinglePluginWith takes process.cwd(), not the working folder of the caller (plugin/update-flow.ts:984). The two are equal in normal use of Pi, and the code comment says so."
      - "No scenario combines shared scope roots with the home project as a third claimant. The scope-roots gate refuses every write there."
      - "No scenario runs the background update pass over a project plugin with workflows at home. The update's own folder check covers it."
nyquist:
  compliant_phases: ["01-identical-scope-roots", "02-shared-workflow-directories"]
  partial_phases: []
  not_validated_phases: []
  missing_phases: []
  overall: compliant
---

# Milestone scope-isolation: audit

**Status: tech_debt.** No blocker. All 12 requirements are delivered. Two policy choices, the accepted risks, and the checks on other systems wait for the maintainer.

`npm run check` exits 0 at `68495726`: 2,779 scenarios under the adapter profile and 249 under the builtin profile. Later commits change planning records only.

## Requirements

Each one is `[x]` in REQUIREMENTS.md, listed in the `requirements-completed` of at least one summary, and SATISFIED in its phase report. None is orphaned.

| Requirements | Phase | Proof | Final |
| --- | --- | --- | --- |
| ISO-01 to ISO-06 | 1 | 01-VERIFICATION, written again after phase 2 | satisfied |
| WISO-01 to WISO-06 | 2 | 02-VERIFICATION | satisfied |

## Phases

| Phase | Truths | Status | Security | Validation |
| --- | --- | --- | --- | --- |
| 1 Identical Scope Roots | 5/5 | human_needed, no gaps | 19/19 closed | compliant |
| 2 Shared Workflow Directories | 10/10 | human_needed, no gaps | 42/42 closed | compliant |

## Integration

All seven seams are wired: the one folder comparison under both phases, the order of the gates, the home folder, the home project as a third claimant, Pi's project trust, the notification kinds and reasons, and the background writers.

All eight flows are wired in both scopes: install, update with reinstall, disable, enable, uninstall with prune and marketplace remove, reset, apply, and import.

## What waits for the maintainer

REQUIREMENTS.md asks for a talk with the operator before a change of policy for ambiguous ownership. CR2-02 and CR2-19 change that policy, so the milestone is not closed yet.
