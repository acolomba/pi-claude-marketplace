---
phase: 19-plugin-options
plan: "07"
subsystem: plugin-options
requires: ["19-06"]
provides: ["Visible keyboard selection"]
requirements-completed: [POPT-01, POPT-02]
completed: 2026-12-30
---

# Keep the selected option visible

D-CPL19-02 records the maintainer's decision to follow the selection. Navigation reveals the field or Save. The page keys let the user read other parts of the form without changing selection. Editing returns to the selected field.

## Task commits

- `451685c0f` added selection tracking, the 40-column terminal regression, the decision and parity evidence. The first hook flagged two index loops. The corrected loops passed.
- `0618c0a2f` uses a full-width overlay to avoid clipping by footer widgets. The form shows the entire selected block when it fits and its first line when it exceeds the viewport. The commit hook passed.

## Verification

The old code failed to show the token label after Enter. The seven terminal scenarios passed all 123 steps on the revised layout. The reviewer reproduced and then verified fixes for wrapped sensitive labels and extra footer widgets. See 19-VALIDATION.md for both phase gates.

## Threat Flags

Untrusted labels cannot change the selected index. The overlay captures keyboard input and the renderer masks secrets before wrapping. Manual scrolling leaves the selected field unchanged.
