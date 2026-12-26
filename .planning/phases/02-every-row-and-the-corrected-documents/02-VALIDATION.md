---
phase: "2"
slug: "every-row-and-the-corrected-documents"
status: draft
nyquist_compliant: false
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

## What a gate cannot prove

- That a cited scenario tests its capability (D-CPL1-05). The executor reads each cited scenario (D-CPL2-19), and after each wave a second reader, whom the orchestrator starts, opens at least ten shipped rows of each area, the rows with thin evidence first. For the document plans the same reader opens each entry of `02-kept/`. A row that fails the reading is corrected before the next wave merges.
- That each research id has its ledger rows. A script of the last plan compares the map with `parity/*.json`. It is not committed as a gate (D-CPL2-09).

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
| --- | --- | --- | --- |
| A cited scenario proves its row | PLDG-03 | The gate matches names, not meaning | Read the scenario and ask whether it fails when the capability breaks |
