---
phase: 19-plugin-options
plan: "06"
subsystem: plugin-options
requires: ["19-04"]
provides: ["Word wrapping and terminal paging"]
requirements-completed: [POPT-01, POPT-02]
completed: 2026-12-30
---

# Responsive terminal form

The form reads terminal height on each render. Pi wraps labels and values into columns and preserves line endings in descriptions. The right edge shows scroll arrows. Page Up and Page Down scroll independently of the selection, as observed in section I of docs/research/claude-plugin-options-form.md. A selected field can be outside the visible area.

## Verification

The real terminal lost the last words of the region description on the old renderer. The six scenarios in features/plugin/option-form.feature passed all 107 steps with the new renderer. The paired tests exercise short and tall screens, wide characters, long input, description breaks and pages. Direct coverage passed.

## Task commits

Commit `44ea5e7ec` includes the paired changes in the form and its Pi handler, the terminal scenario and the instructions in docs/env-vars.md. The first hook failed on the other plan's compatibility, complexity and feature title checks. The next hook passed.

## Threat Flags

The renderer masks secrets before wrapping and sanitizes each line of plugin descriptions. The existing paste and save rules remain in force.
