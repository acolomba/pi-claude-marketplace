---
phase: "1"
slug: "the-ledger-and-its-gate"
status: draft
nyquist_compliant: false
wave_0_complete: true
created: "2026-12-26"
---

# Phase 1 -- Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
| --- | --- |
| **Framework** | The gate itself, over the real tree. The project forbids a committed planted fault for a gate |
| **Config file** | none |
| **Quick run command** | `npm run check:parity` |
| **Full suite command** | `npm run check` |
| **Estimated runtime** | 1 second for the gate |

---

## Sampling Rate

- **After every task commit:** `npm run check:parity`, `npx eslint scripts --max-warnings 0`, `npm run fallow`
- **After every plan wave:** `npm run check:merge`
- **Before `/gsd-verify-work`:** `npm run check`
- **Max feedback latency:** 60 seconds

A container with no IPv6 fails two cases of `test/platform/http-hook-request.test.ts` (`[::1]` and `[::ffff:127.0.0.1]`), on the unchanged code too. There, run the parts of the check one by one and confirm that only these two cases fail. CI has IPv6.

---

## Per-Task Verification Map

| Requirement | Behavior | Test Type | Automated Command | Status |
| --- | --- | --- | --- | --- |
| PLDG-01 | 35 rows, each with an id, one state, evidence, and a version | gate | `npm run check:parity` | pending |
| PLDG-01 | The pages are the ledger's pages | gate | `npm run parity:render && git diff --exit-code docs/parity` | pending |
| PLDG-02 | Each rule refuses its fault and names the row and the reason | trials in a scratch copy | `node scripts/check-parity-ledger.mjs --root <copy>` | pending |
| PLDG-02 | `npm run check` runs the gate | static | `CI=1 npm run check:static` prints "Parity gate passed." | pending |
| PLDG-02 | A commit of only PROJECT.md or REQUIREMENTS.md runs only this gate | hook | `pre-commit run parity --files .planning/PROJECT.md` | pending |

---

## Wave 0 Requirements

Existing infrastructure covers all phase requirements.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
| --- | --- | --- | --- |
| A pull request that changes only the ledger runs CI | PLDG-02 | It needs a pull request | Read the `build_inputs` list in `ci.yml` |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify
- [ ] No 3 consecutive tasks without automated verify
- [ ] No watch-mode flags
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
