---
phase: "07"
slug: pending-and-autoapply
status: draft
nyquist_compliant: false
wave_0_complete: false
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
| PBN-03 | navigation.feature and shared replay | Six tabs via keyboard and pointer, resize, back and retained routes | Pending |
| PBS-01 | pending.feature and paired report tests | Real scope differences independent of Browse marks. Failures remain visible | Pending |
| PBS-02 | pending.feature and real file assertions | Only actionable scopes run. Expanded destructive work returns to review. Check failures, retry and reload | Pending |
| PBS-03 | Matrix scenarios and paired view tests | Four cells, effective value, trust, default and source | Pending |
| PBS-04 | Command and matrix scenarios plus handler coverage | Same writes, unchanged absent files, unrelated keys preserved, refusals, completion, help and all output modes | Pending |

## Wave 0 Requirements

Existing tools cover the phase. Add feature fixtures, case records and fault controls with their owning tasks.

## Manual-Only Verifications

Review any unresolved compact layout or interaction differences using paired frames and the steps in 07-RESEARCH.md.

## Validation Sign-Off

- [ ] Every task has automated coverage and runs without watch mode.
- [ ] Both profiles, independent effects, negative controls and replay evidence pass.
- [ ] Record any remaining review items and validate the map before phase verification.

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
