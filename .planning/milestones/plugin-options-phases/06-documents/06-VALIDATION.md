---
phase: "6"
slug: "documents"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-28"
---

# Phase 6 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | The `<automated>` commands of the plans, which read the documents, and the commit hooks |
| **Quick run command** | The `<automated>` commands of the task |
| **Full suite command** | `npm run check` at the end of the phase, or a passing result for the same build inputs |
| **Estimated runtime** | Under 5 seconds for each command |

## Sampling Rate

- **After every task commit:** the commands of the task and the commit hooks
- **After the wave:** `npm run check:merge`, because two documents are build inputs
- **Max feedback latency:** 60 seconds

## Per-Requirement Verification Map

| Requirement | Behavior | Test Type | Automated Command |
|-------------|----------|-----------|-------------------|
| OPTDOC-01 | the documents say how to set options, where values stand, and each difference from Claude Code | text checks | the `<automated>` commands of 06-01 and 06-02 |

## Manual-Only Verifications

| Behavior | Why |
|----------|-----|
| The Spanish text reads well | No native speaker reads it in this run |

## Validation Sign-Off

- [x] All tasks have `<automated>` verify
- [x] No watch-mode flags
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** validated 2026-12-28. `npm run check` passed on `b43dbb35`, with the behavioral suite under both profiles (4,031 and 337 scenarios) and 548 source-test pairs.

## Validation Audit 2026-12-28

| Metric | Count |
|---|---|
| Gaps found | 0 |
| Resolved | 0 |
| Escalated | 0 |
