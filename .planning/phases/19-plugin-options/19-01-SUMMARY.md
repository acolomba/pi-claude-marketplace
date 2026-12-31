---
phase: 19-plugin-options
plan: "01"
subsystem: plugin-options
tags: [terminal, configuration, secrets]
requires: []
provides:
  - "Masked terminal form"
requirements-completed: [POPT-01, POPT-02]
completed: 2026-12-30
---

# Masked terminal form

The terminal shows fields in declaration order, scrolls with the focus and checks values with typedOptionValue. The form labels sensitive values before the plugin title and never renders their contents. Enter advances or saves and Escape discards the draft.

## Verification

The paired suite covers masked input, paste, hidden saved secrets, marker impersonation, untouched lists, boolean spelling, choices, invalid fields and clearing optional text. All 18 tests passed with direct coverage.

## Task commits

The four plans share implementation commit `6c496195b`, including `edge/browser/option-form.ts`. All commit hooks passed. The first attempt failed on test formatting and the second on mock expectations. Both were fixed before the successful commit. See 19-VALIDATION.md for the phase gates.

## Deviations

The form, lifecycle and picker share types and the public behavior tests. The executors worked in the designated checkout and committed together to keep the intermediate tree buildable.

## Threat Flags

Untrusted titles and keyboard input reach a terminal. The renderer filters control characters and keeps secrets out of the input renderer.
