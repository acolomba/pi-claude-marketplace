---
phase: "2"
slug: "every-row-and-the-corrected-documents"
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-26"
---

# Phase 2 -- Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

## Test Infrastructure

| Property | Value |
| --- | --- |
| **Framework** | The parity gate over the real tree, and cucumber-js for scenarios |
| **Config file** | `cucumber.json` |
| **Quick run command** | `npm run check:parity` |
| **Full suite command** | `npm run check` |
| **Estimated runtime** | 1 second for the gate, 20 minutes for the behavioral suite |

## Sampling Rate

- **After every task commit:** `npm run check:parity`, and the file of each new scenario
- **After every plan wave:** render the pages, then `npm run check:merge`
- **Before `/gsd-verify-work`:** `npm run check`
- **Max feedback latency:** 60 seconds

## Per-Requirement Verification Map

| Requirement | Behavior | Test Type | Automated Command | Status |
| --- | --- | --- | --- | --- |
| PLDG-03 | Each research id has its ledger rows, and each row one state | script of the phase | `node .planning/phases/02-every-row-and-the-corrected-documents/02-area.mjs join` leaves `02-MAP.json` as it is | green |
| PLDG-03 | Rows, citations, decisions, requirements, and code tables agree, and no area lost a row | gate | `npm run check:parity` | green |
| PLDG-03 | A row that works cites scenarios that show each part of it, or its note says what is not shown | reading of all 563 rows, then the scenarios | `npm run test:cucumber` | green |
| PLDG-06 | No wrong claim of the research is left in the documents | script of the phase | `node .planning/phases/02-every-row-and-the-corrected-documents/02-docs.mjs check docs` | green |
| PLDG-06 | The pages are the ledger's pages | gate | `npm run parity:render && git diff --exit-code docs/parity` | green |

## Wave 0 Requirements

Existing infrastructure covers all phase requirements.

## What a gate cannot prove

- That a cited scenario tests its capability (D-CPL1-05). The executor reads each cited scenario (D-CPL2-19), and after each wave a second reader, whom the orchestrator starts, opens at least ten shipped rows of each area, the rows with thin evidence first. For the document plans the same reader opens each entry of `02-kept/`. A row that fails the reading is corrected before the next wave merges.
- That each research id has its ledger rows. A script of the last plan compares the map with `parity/*.json`. It is not committed as a gate (D-CPL2-09).

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
| --- | --- | --- | --- |
| A cited scenario proves its row | PLDG-03 | The gate matches names, not meaning | Read the scenario and ask whether it fails when the capability breaks |

All 563 rows that work were read against their scenarios on 2026-12-26: 478 held, and 85 were corrected (`02-FIX-A.md`, `02-FIX-B.md`, and `02-FIX-C.md`).

## Validation Sign-Off

- [x] Every task has an automated check
- [x] No 3 consecutive tasks without an automated check
- [x] No watch-mode flags
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** validated 2026-12-26

The full check ran in two parts on the final tree. `npm run check:merge` passed under gVisor, which gives the container an IPv6 loopback, on `151847b`, with 502 coverage records. Only the ledger, its loader, and documents changed after it, and `check:static` passed on them in the commit hook. `npm run test:cucumber` passed outside gVisor on `78454bf`: 3674 scenarios and 285 scenarios.
