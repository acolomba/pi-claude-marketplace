---
status: testing
phase: 05-plugin-names-manifest-and-catalog
source: [05-VERIFICATION.md]
started: 2026-12-29T17:28:25.173Z
updated: 2026-12-29T23:35:48.203Z
---

## Current Test

number: 1
name: Review current judgments for 05-01 through 05-05, 05-15.1 and 05-17.1 with the cited fixtures and readers.
expected: |
  Confirm that invalid input leaves installed records intact, diagnostics carry the failed rule without raw input, and escaped paths cannot supply manifest or settings data.
awaiting: user response

## Tests

See the [68 current judgments and their evidence](05-VERIFICATION.md#judgment-prohibitions) for checks 1–5.

### 1. Review current judgments for 05-01 through 05-05, 05-15.1 and 05-17.1 with the cited fixtures and readers.
expected: Confirm that invalid input leaves installed records intact, diagnostics carry the failed rule without raw input, and escaped paths cannot supply manifest or settings data.
result: [pending]

### 2. Review current judgments for 05-06 through 05-09 and 05-14 through 05-17 with the picker, prefix, MCP and settings evidence.
expected: Confirm that display values remain separate from install keys, user preferences stay within their owning scope, and supported settings and info output match the agreed field rules.
result: [pending]

### 3. Review current judgments for 05-10 through 05-13 and the surviving parts of 05-18 through 05-21 with the version and hook conflict tests.
expected: Confirm version-based holds and dependency bounds still work and startup emits one warning for each new or changed hook conflict. The accepted engine-ignore policy is already reflected in the test evidence.
result: [pending]

### 4. Review current judgments for 05-22 and 05-23 with the cold Git, scope state and reset evidence.
expected: Confirm independent failure, separated disabled and declined choices, and the retention and explicit-install clearing of removals.
result: [pending]

### 5. Review judgments for 05-24 through 05-27 against the preflight refusals, default-off replacement retry, and second reset evidence.
expected: Confirm that an ordinary orphan survives, authorized removals retain data on apply, and rename retries preserve enablement.
result: [pending]

### 6. Review the recorded fixture negative control in 05-01 and the archived field, name and binary observations in Research A and B for 05-02, 05-03 and 05-17.
expected: Record whether the evidence supports the remaining historical claims within the accepted product scope.
result: [pending]

### 7. Open browse for two plugins sharing a display name, with author details and public links, and switch between their action screens.
expected: Confirm the active plugin's details and distinct install key are legible and that wrapping leaves the actions clear.
result: [pending]

## Summary

total: 7
passed: 0
issues: 0
pending: 7
skipped: 0
blocked: 0

## Gaps
