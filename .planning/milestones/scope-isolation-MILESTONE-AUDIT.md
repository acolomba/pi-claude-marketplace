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
pending_human: []
resolved_human:
  - id: "CR2-02"
    decision: "Confirmed by the maintainer 2026-12-19: the removals refuse while the other scope's records cannot be read."
  - id: "CR2-19"
    decision: "Confirmed by the maintainer 2026-12-19: reset refuses in the same case."
  - id: "P2-SEC-01"
    decision: "Accepted by the maintainer 2026-12-19: AR-01-01 to AR-01-04 and AR-02-01 to AR-02-14."
  - id: "01-human, 02-human"
    decision: "The maintainer chose to close with an override 2026-12-19. Letter case on macOS or Windows, and hard-link refusal on Android or AFS, were not tested."
  - id: "CR2-30 (IN-10)"
    decision: "Fixed in 7583380a at the maintainer's request: a project reset refuses while the user scope's record does not load."
tech_debt:
  - phase: 01-identical-scope-roots
    items:
      - "No committed test runs two real reset sweeps with a relation that changes between them. The verifier ran one in a scratch copy, and it passed."
      - "A relative agent folder with a leading `..` passes the gate and then fails inside install (IN-07). It has no backlog entry."
      - "The reset loop sweeps the next scope after a sweep refused with roots-changed (IN-08). Six more info findings are open."
  - phase: 02-shared-workflow-directories
    items:
      - "Five info findings are open: IN-04, IN-05, IN-06, IN-08, IN-09."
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

## Decisions of the maintainer (2026-12-19)

The maintainer confirmed CR2-02 and CR2-19, accepted the logged risks, and chose to close with an override for the systems that were not tested. The maintainer also asked for the fix of IN-10 (CR2-30) in this milestone: 7583380a. That commit edits files that both phase reports cover. It is checked by its own unit tests and three scenarios and by the full check of the combined tree. No review agent or verifier read it.

The parts of `npm run check` all pass on the build inputs of 7583380a: static checks, unpaired tests, integration tests, direct coverage, 2,782 adapter scenarios and 249 builtin scenarios. The first run had the parts side by side, and one integration test and one bootstrap scenario timed out under that load. Both suites passed in full when each ran alone.
