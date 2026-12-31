---
phase: 19-plugin-options
plan: "02"
subsystem: plugin-options
tags: [terminal, configuration, secrets]
requires: []
provides:
  - "Configure, install and enable"
requirements-completed: [POPT-01, POPT-02]
completed: 2026-12-30
---

# Configure, install and enable

Named configure edits installed declarations. Install and enable offer unset fields after the operation finishes. Shared stores and ambiguous owners retain the read-only view. Saves compare source, scope and declarations under the user lock before using the existing two stores.

## Verification

The option-edit, edit-options and option-save pairs cover invalid files, mode selection, owner changes, changed sensitivity, empty values and cancel. The PTY exercises a real save and the mode-0600 secret file.

## Task commits

The four plans share implementation commit `6c496195b`, including `orchestrators/plugin/option-edit.ts`. All commit hooks passed. The first attempt failed on test formatting and the second on mock expectations. Both were fixed before the successful commit. See 19-VALIDATION.md for the phase gates.

## Deviations

The form, lifecycle and picker share types and the public behavior tests. The executors worked in the designated checkout and committed together to keep the intermediate tree buildable.

## Threat Flags

The form outlives a state read. A changed source or schema refuses the draft. No lock is held while waiting for input.
