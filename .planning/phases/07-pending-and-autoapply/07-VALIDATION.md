---
phase: "07"
slug: pending-and-autoapply
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-29"
---

# Phase 7 — Validation Strategy

## Test Infrastructure

Use node:test, paired direct coverage, cucumber.json, both MCP profiles, pinned replay and real Pi. Set TMPDIR=/var/tmp/pbt. A quick check is `npm run test:coverage:direct -- test/edge/handlers/plugin/autoapply.test.ts`. Substitute the changed pair. Allow two minutes for focused feedback and several hours for the complete matrix and full check.

## Sampling Rate

- For each task, demonstrate the new scenario failing before implementation and passing afterwards. Run the changed owner tests and focused scenarios. Run the project hooks on every commit.
- For each merged wave run `npm run check:merge` and focused scenarios. Check shared interactions with `node scripts/tui-scenarios.mjs` and compare the changed cases on the pin and Pi at normal and compact sizes.
- For the final tree run `npm run check`, reusing the last wave plus `npm run test:cucumber` when inputs match. Run `npm run test:modules`, `npm run test:tui`, the comparison and audit self-tests, both profiles with faults and clean, the evidence audit and all comparison journeys including restored sizes. Preserve the command, revision, Node version and artifacts.

## Per-Task Verification Map

Run each named feature with `npm run test:cucumber:profile -- --profile adapter <path>` and repeat for applicable builtin cases. Use the plan tasks for exact paths, threat IDs and focused commands. See 07-RESEARCH.md for example inputs and independent assertions.

| Requirement | Automated check | Required result | Status |
|---|---|---|---|
| PBN-03 | navigation.feature and shared replay | Six tabs via keyboard and pointer, resize, back and retained routes | Passed |
| PBS-01 | pending.feature and paired report tests | Real scope differences independent of Browse marks. Failures remain visible | Passed |
| PBS-02 | pending.feature and real file assertions | Only actionable scopes run. Expanded destructive work returns to review. Check failures, retry and reload | Passed |
| PBS-03 | Matrix scenarios and paired view tests | Four cells, effective value, trust, default and source | Passed |
| PBS-04 | Command and matrix scenarios plus handler coverage | Same writes, unchanged absent files, unrelated keys preserved, refusals, completion, help and all output modes | Passed |

## Wave 0 Requirements

Existing tools cover the phase. Add feature fixtures, case records and fault controls with their owning tasks.

## Manual-Only Verifications

Review any unresolved compact layout or interaction differences using paired frames and the steps in 07-RESEARCH.md.

## Validation Sign-Off

- [x] Every task has automated coverage and runs without watch mode.
- [x] Both profiles, independent effects, negative controls and replay evidence pass.
- [x] Record any remaining review items and validate the map before phase verification.

## Wave 1 on 2026-12-29

At `71912cb89` with Node v26.15.1, `npm run check:merge` exited 0. The adapter profile passed 130 scenarios in autoapply, shared-scope-roots and state-generation-refusal. Logs are in `/var/tmp/pbt/review-07-w1-uDilX4`.

## Wave 2 on 2026-12-29

At `6a247d478` with Node v26.15.1, `npm run check:merge` exited 0. The adapter profile passed 329 scenarios for typed Autoapply, usage, help, generation, completion and the Autoapply, operations, reload-now and search browser features. All 325 shared prototype checks passed. Logs are in `/var/tmp/pbt/review-07-w2-EPfGyC`.

## Wave 3 on 2026-12-29

At `6a28f17f9` with Node v26.15.1, `npm run check:merge` exited 0. The adapter profile passed 147 Autoapply, missing-config, operations, Messages and Retry scenarios. All 332 shared prototype checks passed. Logs are in `/var/tmp/pbt/review-07-w3-4H96Lm`.

## Wave 4 on 2026-12-29

At `6db742e8b` with Node v26.15.1, `npm run check:merge` exited 0. Pending, Apply and 27 migrated browser features passed 513 adapter and 28 builtin scenarios. All 332 shared prototype checks passed. Logs are in `/var/tmp/pbt/review-07-w4-FsY43e`.

## Wave 5 on 2026-12-29

At `27e175f82` with Node v26.15.1, `npm run check:merge` exited 0. Pending, Apply, missing-config and browser Pending passed 99 adapter and 5 builtin scenarios. All three prototype cases matching the Pending title prefix passed. Logs are in `/var/tmp/pbt/review-07-w5-WIToHk`.

## Wave 6 on 2026-12-29

At `6996c5fe6` with Node v26.15.1, `npm run check:merge` exited 0. The first run found RM1 still opened Pending. Commit 6996c5fe6 fixed the route and all 18 frames matched. On rerun, Pending, Apply and 31 browser features passed 580 adapter and 29 builtin scenarios, 356 prototype checks and 40 comparison self-tests. Logs are in `/var/tmp/pbt/review-07-w6b-KJd0WO`.


## Wave 7 and final validation

The combined gate on 72e6a17d9 passed, including all changed owner pairs and all focused and phase scenarios. See [Combined verification](07-CASES.md#combined-verification) for commands, revisions, negative controls and raw output locations. See [Review fixes](07-REVIEW-FIX.md) for the remaining human verification. Every plan task has an automated check and a stated failure condition.

| Task | Requirements | Verification and outcome |
| --- | --- | --- |
| 07-01-1 | PBS-04 | [Guard a real Inherit command when scope roots coincide](07-01-SUMMARY.md) passed |
| 07-01-2 | PBS-04 | [Clear without creating a configuration or changing its neighbors](07-01-SUMMARY.md) passed |
| 07-01-3 | PBS-04 | [Clear from the typed command and report what now wins](07-01-SUMMARY.md) passed |
| 07-02-1 | PBS-04 | [Complete and submit Inherit from a real Pi prompt](07-02-SUMMARY.md) passed |
| 07-02-2 | PBS-04 | [Report the three operands in usage failures](07-02-SUMMARY.md) passed |
| 07-02-3 | PBS-04 | [Keep full and one-shot help in sync](07-02-SUMMARY.md) passed |
| 07-03-1 | PBS-03, PBS-04, PBN-03 | [Prove the first full setting cycle on the pin](07-03-SUMMARY.md) passed |
| 07-03-2 | PBS-03, PBS-04, PBN-03 | [Read and change the four settings in a running browser](07-03-SUMMARY.md) passed |
| 07-03-3 | PBS-03, PBS-04, PBN-03 | [Keep Reload, Busy and search navigation reachable from Settings](07-03-SUMMARY.md) passed |
| 07-04-1 | PBS-03, PBS-04, PBN-03 | [Change the clicked cell and ignore the gutter](07-04-SUMMARY.md) passed |
| 07-04-2 | PBS-03, PBS-04, PBN-03 | [Explain a winning value and preserve one scoped result](07-04-SUMMARY.md) passed |
| 07-04-3 | PBS-03, PBS-04, PBN-03 | [Reject unsafe edits and stale reads without losing recovery](07-04-SUMMARY.md) passed |
| 07-05-1 | PBS-04 | [Check complete results in four modes](07-05-SUMMARY.md) passed |
| 07-05-2 | PBS-04 | [Prove refusal and recovery leave configuration intact](07-05-SUMMARY.md) passed |
| 07-05-3 | PBS-04 | [Publish what Inherit returns](07-05-SUMMARY.md) passed |
| 07-06-1 | PBS-01, PBS-02 | [Compare a real Pending projection to its guarded scope read](07-06-SUMMARY.md) passed |
| 07-06-2 | PBS-01, PBS-02 | [Refuse expansion before a scope starts writing](07-06-SUMMARY.md) passed |
| 07-06-3 | PBS-01, PBS-02 | [Keep the typed route and browser guard on one handler](07-06-SUMMARY.md) passed |
| 07-07-1 | PBN-03 | [Reach install results without relying on the old fourth position](07-07-SUMMARY.md) passed |
| 07-07-2 | PBN-03 | [Keep remote and hostile-text results observable](07-07-SUMMARY.md) passed |
| 07-07-3 | PBN-03 | [Preserve maintenance and destructive recovery routes](07-07-SUMMARY.md) passed |
| 07-08-1 | PBN-03 | [Reopen scoped marketplace results and retained reasons](07-08-SUMMARY.md) passed |
| 07-08-2 | PBN-03 | [Preserve history, configuration privacy and retry choices](07-08-SUMMARY.md) passed |
| 07-08-3 | PBN-03 | [Verify completed operations and activation after reopen](07-08-SUMMARY.md) passed |
| 07-09-1 | PBN-03, PBS-01, PBS-02 | [Prove the scoped Pending journey and remove the hidden tab rule](07-09-SUMMARY.md) passed |
| 07-09-2 | PBN-03, PBS-01, PBS-02 | [Dispatch the reviewed production plan through real browser operations](07-09-SUMMARY.md) passed |
| 07-09-3 | PBN-03, PBS-01, PBS-02 | [Show actionable and empty plans in the six-tab browser](07-09-SUMMARY.md) passed |
| 07-10-1 | PBN-03, PBS-01, PBS-03 | [Traverse the entire strip and return from nested pages](07-10-SUMMARY.md) passed |
| 07-10-2 | PBN-03, PBS-01, PBS-03 | [Hit each tab at compact and wide sizes](07-10-SUMMARY.md) passed |
| 07-10-3 | PBN-03, PBS-01, PBS-03 | [Replay all older journeys against the shipped tab order](07-10-SUMMARY.md) passed |
| 07-11-1 | PBS-01, PBS-02 | [Keep the full read-only report accessible](07-11-SUMMARY.md) passed |
| 07-11-2 | PBS-01, PBS-02 | [Reopen review when risk changes and show the real outcome](07-11-SUMMARY.md) passed |
| 07-11-3 | PBS-01, PBS-02 | [Retry only the remaining work and settle through close](07-11-SUMMARY.md) passed |
| 07-12-1 | PBS-01, PBS-02, PBS-03, PBS-04, PBN-03 | [Catch a wrong scoped result in an actual journey](07-12-SUMMARY.md) passed |
| 07-12-2 | PBS-01, PBS-02, PBS-03, PBS-04, PBN-03 | [Review the migrated evidence and retire stale comparison exceptions](07-12-SUMMARY.md) passed |
| 07-12-3 | PBS-01, PBS-02, PBS-03, PBS-04, PBN-03 | [Walk both guides and prepare the final verification record](07-12-SUMMARY.md) passed |
