---
status: complete
phase: 05-plugin-names-manifest-and-catalog
source: [05-VERIFICATION.md]
started: 2026-12-29T17:28:25.173Z
updated: 2026-12-30T03:10:04.621Z
---

## Current Test

[testing complete]

## Tests

See the [68 current judgments and their evidence](05-VERIFICATION.md#judgment-prohibitions) for checks 1–5.

### 1. Review current judgments for 05-01 through 05-05, 05-15.1 and 05-17.1 with the cited fixtures and readers.
expected: Confirm that invalid input leaves installed records intact, diagnostics carry the failed rule without raw input, and escaped paths cannot supply manifest or settings data.
result: pass
source: automated
evidence: The component, catalog and boundary tests passed. Invalid updates kept installed records. The invalid-name and syntax cases reported only the failing rule. Info ignored an escaping manifest, and the settings tests excluded links and non-regular files.

### 2. Review current judgments for 05-06 through 05-09 and 05-14 through 05-17 with the picker, prefix, MCP and settings evidence.
expected: Confirm that display values remain separate from install keys, user preferences stay within their owning scope, and supported settings and info output match the agreed field rules.
result: pass
source: automated
evidence: The duplicate-name picker retained distinct install keys. The agent memory, colon-prefixed tool limits, skill aliases and command references matched the recorded prefix. Both MCP profiles passed. Display tests rejected credentials and control sequences, and partial install tests distinguished honored settings.

### 3. Review current judgments for 05-10 through 05-13 and the surviving parts of 05-18 through 05-21 with the version and hook conflict tests.
expected: Confirm version-based holds and dependency bounds still work and startup emits one warning for each new or changed hook conflict. The accepted engine-ignore policy is already reflected in the test evidence.
result: pass
source: automated
evidence: The same-version and pinned Git checks, dependency limits, offline previews, prefix migration and engine-ignore scenarios passed. The hook tests covered unchanged and changed pairs, recurrence after resolution, simultaneous starts and autoapply. The new notice has no effect on which hooks run.

### 4. Review current judgments for 05-22 and 05-23 with the cold Git, scope state and reset evidence.
expected: Confirm independent failure, separated disabled and declined choices, and the retention and explicit-install clearing of removals.
result: pass
source: automated
evidence: The optional dependency scenarios covered cold Git installs, disabled declarations, explicit removals, reset and reinstallation by name. Removed optional plugins stayed absent across reset and disabled ones returned disabled. Failure of a separate optional install preserved its parent.

### 5. Review judgments for 05-24 through 05-27 against the preflight refusals, default-off replacement retry, and second reset evidence.
expected: Confirm that an ordinary orphan survives, authorized removals retain data on apply, and rename retries preserve enablement.
result: pass
source: automated
evidence: The ordinary delisting test kept the orphan working after reload. Explicit removal kept data on apply. The catalog and preflight cases passed for invalid or omitted entries, refused replacements, enabled and disabled retries, and recovery after the second config write fails.

### 6. Review the recorded fixture negative control in 05-01 and the archived field, name and binary observations in Research A and B for 05-02, 05-03 and 05-17.
expected: Record whether the evidence supports the remaining historical claims within the accepted product scope.
result: pass
source: automated
evidence: The historical negative control reproduced the exact expected failures. Research A Q3 and Research B sections 1a and 6 support the recorded name, field and binary decisions for the examples observed in 2.1.358. Current tests agree within the documented Pi exceptions. This review makes no claim about untested characters, later releases or continued availability of a private binary service.

### 7. Open browse for two plugins sharing a display name, with author details and public links, and switch between their action screens.
expected: Confirm the active plugin's details and distinct install key are legible and that wrapping leaves the actions clear.
result: pass
source: automated
evidence: In an isolated Pi terminal, opened alpha@acme, returned to the list and opened beta@acme. Both displayed Tools. Each showed its own version, author, description, homepage, repository and Install and Info targets. The 80-column descriptions wrapped to two lines. The 120-column descriptions fit one. Both action rows and the back hint stayed visible in all four 24-row captures.

## Verification evidence

The maintainer requested automation. The checks above record agent review and test evidence on `becdf925e`, with no manual sign-off attributed to the maintainer. These results resolve the seven prompts in the [execution report](05-VERIFICATION.md#human-verification-required). Of 73 original judgments, 68 apply and five were retired by D-CPL5-06.

- **Runtime and contracts.** Node v26.15.1 passed 1,697 tests from 17 modules, with no skips. They covered manifest agreement and containment, fields and names, settings and unsupported kinds, the picker, display text, updates, hook ownership and conflicts, optional dependencies, catalog renames and apply.
- **Behavior.** The adapter runs passed 169 scenarios with seed 94199 and 16 with seed 694807. Built-in MCP passed 35 with seed 644170. These 220 scenarios ran 3,437 steps. The full run on the same build inputs is in [validation](05-VALIDATION.md#final-checks-after-maintainer-review).
- **Fixture history.** The diff from `564919be` to `d415e614` touched 108 test files and three feature files. No assertion, test or scenario header changed. Repeated the [Plan 01](05-01-PLAN.md) stricter-reader check using a complete archive of `d415e614` with the two schema edits in a temporary directory. The 195 files produced 13,495 tests, 13,465 passes and exactly 30 expected failures under the two manifest suites and the invalid-schema retry test. The three top-level names matched the original proof exactly. An initial incomplete copy omitted documentation and was discarded as evidence.
- **Visual check.** An additional temporary 17-step scenario drove the real picker with Enter, Escape and Down. The screen assertions passed at 80×24 and 120×24. Headless Chromium replay matched each terminal snapshot, and the four images were inspected for clipping, wrapping and selection. The local probe and captures are in `tmp/uat05-picker/`. The permanent scenarios are in `features/plugin/browse.feature` at lines 8 and 52.

## Summary

total: 7
passed: 7
issues: 0
pending: 0
skipped: 0
blocked: 0

## Gaps
