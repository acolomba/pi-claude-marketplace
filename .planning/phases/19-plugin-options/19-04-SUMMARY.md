---
phase: 19-plugin-options
plan: "04"
subsystem: plugin-options
tags: [terminal, configuration, secrets]
requires: []
provides:
  - "Acceptance and parity"
requirements-completed: [POPT-01, POPT-02]
completed: 2026-12-30
---

# Acceptance and parity

Terminal scenarios exercise install, enable, typed configuration, the browser, clearing and Escape. The ledger cites one-shot JSON results. A trial recorded in 19-RESEARCH.md rules out a private stdin stream for a Pi command. Both READMEs and the option reference describe the form.

## Verification

The first three PTY scenarios failed before integration. The focused configure run passed 54 scenarios. The final five form scenarios and JSON help passed 98 steps. npm run check:parity passed after rendering the ledger.

## Task commits

The four plans share implementation commit `6c496195b`, including `features/plugin/option-form.feature`. All commit hooks passed. The first attempt failed on test formatting and the second on mock expectations. Both were fixed before the successful commit. See 19-VALIDATION.md for the phase gates.

## Deviations

The form, lifecycle and picker share types and the public behavior tests. The executors worked in the designated checkout and committed together to keep the intermediate tree buildable.

## Threat Flags

The stdin trial used dummy input with Pi's initial-message function. No prompt or network request was sent.
