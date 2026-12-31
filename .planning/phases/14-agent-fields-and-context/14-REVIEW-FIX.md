---
phase: 14-agent-fields-and-context
fixed_at: 2026-12-30T16:32:32Z
review_path: .planning/phases/14-agent-fields-and-context/14-REVIEW.md
iteration: 1
findings_in_scope: 6
fixed: 6
skipped: 0
status: all_fixed
---

# Phase 14 review fixes

The reviewer rechecked all six findings in `f9a8eaa44`. The fixes share the launch path, converter, and behavioral harness, so the commit keeps the changes and the tests together on the assigned branch.

## Fixed Issues

### CR-01: Child settings can belong to a different agent

- Commit `f9a8eaa44`
- Status `fixed`

The generated file identifies its scope and name. The child checks project roots, scope and file precedence and removes the comment before the provider request. Tests cover colliding user and project names, subdirectories, generated aliases and a shadowing file. All eight prompt examples passed again.

### CR-02: A retry can disable the turn limit

- Commit `f9a8eaa44`
- Status `fixed`

The runtime skips error and abort attempts and stops a continuing tool loop at or past its limit. The owner tests cover a retry at the boundary and a waiting fork. The real turn test still observed two requests per launch.

### CR-03: The adapter gateway accepts a denied server from another plugin

- Commit `f9a8eaa44`
- Status `fixed`

The deny includes both the literal and generated key. The regression example initially reached both servers. With the fix only the allowed server received the tool call.

### CR-04: Adding a wildcard can restore an explicitly denied direct tool

- Commit `f9a8eaa44`
- Status `fixed`

The explicit unprefixed exclusion survives the wildcard in either order. All nine focused examples across both MCP implementations passed, including the gateway control.

### WR-01: Mixed skill lists lose their declared order

- Commit `f9a8eaa44`
- Status `fixed`

The stage records positions of local sections. The child inserts the current external skills at those positions. The mixed-order example failed before the change and passed all 20 steps afterward, including missing and duplicate names.

### WR-02: Runtime parity evidence stops at the generated file

- Commit `f9a8eaa44`
- Status `fixed`

The loopback Messages provider observed the one-hour marker and compaction in the limited child. Its control received the default marker and did not compact during the same task. The parity ledger links the runtime scenario and the generated-file check.

## Verification

The integrated commit passed all hooks. The security auditor confirmed the three affected controls. The phase verification records the clean-tree regression and behavioral results.
