---
phase: 19-plugin-options
plan: "03"
subsystem: plugin-options
tags: [terminal, configuration, secrets]
requires: []
provides:
  - "Browser and command access"
requirements-completed: [POPT-01, POPT-02]
completed: 2026-12-30
---

# Browser and command access

The picker edits its selected installation. The config spelling shares configure routing, redaction and completions. The existing overview remains available without a plugin reference.

## Verification

The alias and completion scenarios passed. JSON help timed out on a busy host, then passed with the original timeout in the six-scenario terminal rerun. Picker coverage verifies that an uninstalled plugin has no edit action.

## Task commits

The four plans share implementation commit `6c496195b`, including `edge/browser/plugin-browser.ts`. All commit hooks passed. The first attempt failed on test formatting and the second on mock expectations. Both were fixed before the successful commit. See 19-VALIDATION.md for the phase gates.

## Deviations

The form, lifecycle and picker share types and the public behavior tests. The executors worked in the designated checkout and committed together to keep the intermediate tree buildable.

## Threat Flags

The command alias can carry secrets. It routes through the same argument handling and refusal messages as configure.
