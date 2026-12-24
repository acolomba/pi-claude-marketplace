---
phase: 04
review: 04-REVIEW.md
titles: json
findings:
  - id: R1-WR-01
    severity: warning
    disposition: fixed
    title: "A PreToolUse rewrite of a non-Agent `subagent` call can turn it into a single-child call that no Agent hook saw"
  - id: R1-WR-02
    severity: warning
    disposition: fixed
    title: "A transient read failure of `package.json` turns the Agent guards off for the rest of the bridge load"
  - id: R1-WR-03
    severity: warning
    disposition: fixed
    title: "Test titles cite ruling number R9"
  - id: R1-WR-04
    severity: warning
    disposition: fixed
    title: "Edited comments state counts and inventories"
  - id: R1-WR-05
    severity: warning
    disposition: fixed
    title: "Ordering tests use fixed 100 ms sleeps across real file I/O"
  - id: R1-IN-01
    severity: info
    disposition: fixed
    title: "The SubagentStart and SubagentStop rows of `MATCHED_NAME_FIELDS` are never read"
  - id: R1-IN-02
    severity: info
    disposition: fixed
    title: "`subagent_launch` literal is defined twice"
  - id: R1-IN-03
    severity: info
    disposition: fixed
    title: "The 64-entry cap can still drop an entry and restart an ended workflow child"
  - id: R1-IN-04
    severity: info
    disposition: fixed
    title: "The `plugin-enabled` comment in reconcile/notify.ts says no dependencies are plumbed"
  - id: R2-IN-01
    severity: info
    disposition: fixed
    title: "A live workflow call that the cap drops comes back as a new call and starts its running children again"
  - id: R2-IN-02
    severity: info
    disposition: fixed
    title: "A `package.json` that can never be read is read again, with a debug line, on every check"
  - id: R2-IN-03
    severity: info
    disposition: fixed
    title: "The compatibility page says every child of a rewritten workflow, tasks, or chain call passes `subagent_launch`"
  - id: R2-IN-04
    severity: info
    disposition: fixed
    title: "The threat IDs in this phase's comments and test titles are reused across milestones"
---

# Phase 4: Review disposition

The review ran two passes. `R1-` names a finding of the first pass and `R2-` one of the second. All 13 findings are fixed, and `04-REVIEW-FIX.md` holds the commits.

No third review pass ran. The second round of fixes also changed how a workflow child is followed (`5c0a27ad`), after a full check lost the hooks of a child that failed at once. The orchestrator read that change. The security audit ran before it.
