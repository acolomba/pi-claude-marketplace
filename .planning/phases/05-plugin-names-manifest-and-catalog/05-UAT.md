---
status: testing
phase: 05-plugin-names-manifest-and-catalog
source: [05-VERIFICATION.md]
started: 2026-12-29T17:28:25.173Z
updated: 2026-12-29T17:28:25.173Z
---

## Current Test

number: 1
name: Review manifest validation and containment judgments. Compare the table with the fixture-only history, invalid manifest and entry tests, and the bounded reads.
expected: |
  Confirm that refused inputs leave existing records intact and diagnostics expose only the failing field or rule. Confirm that escaping paths and non-regular settings files cannot supply manifest or settings data.
awaiting: user response

## Tests

See the [73 judgments and their evidence](05-VERIFICATION.md#judgment-prohibitions) for checks 1–5.

### 1. Review manifest validation and containment judgments. Compare the table with the fixture-only history, invalid manifest and entry tests, and the bounded reads.
expected: Confirm that refused inputs leave existing records intact and diagnostics expose only the failing field or rule. Confirm that escaping paths and non-regular settings files cannot supply manifest or settings data.
result: [pending]

### 2. Review judgments on text, names, picker navigation, and settings. Use the duplicate-name picker and colon-name cases, both MCP profiles, and the settings and info cases cited in the table.
expected: Confirm that cleaned text remains a display value, actions still use the install key, scoped user choices survive, and only the honored settings keep the partial marker.
result: [pending]

### 3. Review judgments on rematerialization, hook ownership, held Git offers, and engine selection. Compare the successful and refused update cases and the hook takeover cases in the table.
expected: Confirm that no read-only action rewrites or fetches the plugin for this work, held or incompatible revisions stay installed, and disabling a hook holder exposes the next eligible owner.
result: [pending]

### 4. Review the optional dependency judgments with the disabled-key, declared-alias and missing-library scenarios.
expected: Confirm that refusal leaves the parent working, optional listings never block required convergence, and import or apply cannot silently re-enable a declined plugin.
result: [pending]

### 5. Review catalog mutation judgments against the before-uninstall refusals, the default-off replacement retry and the second reset. Read the historical Plan 24 no-write claim within its recorded scope.
expected: Confirm that authorized renames or removals alone change the keys, that failed preview preserves the old installation, and that retries preserve the declaration and enablement.
result: [pending]

### 6. Review the fixture negative control in 05-01 and the archived 2.1.358 observations in Research A–C against plans 05-02, 05-03, 05-17, and 05-18. Accept the documented scope where the original raw evidence cannot establish an exact boundary.
expected: Record whether the historical fixture claim and the upstream field, name, binary, and engine-range claims can be treated as resolved. The product implementation uses the documented Phase 05 rules.
result: [pending]

### 7. Open browse on a plugin with a display name, a description, author and public links. Open the action screen, then switch to a second plugin with the same display name.
expected: Legible details belong to the selected plugin and its distinct install key is visible. Truncation and wrapping leave the action choices clear.
result: [pending]

## Summary

total: 7
passed: 0
issues: 0
pending: 7
skipped: 0
blocked: 0

## Gaps
