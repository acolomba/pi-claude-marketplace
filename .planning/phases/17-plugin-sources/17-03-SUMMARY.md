---
phase: 17-plugin-sources
plan: "03"
subsystem: install
tags: [plugin-sources, consent, snapshots]
requires: []
provides:
  - Bounded producer and header helper processes
  - Private copies with checked paths and file limits
  - User-owned approval records bound to the source and target
  - Exact producer approval reuse and fresh helper consent with redacted URLs
  - A confirmation callback for one terminal install
affects: [17-04, 17-07, 17-08, 17-09]
actuals:
  tokens: 293526
  tasks: 3
  commits: 1
plan_head_before: 3c2ecf1d92ff320c685f1de18eeb5d9744063581
plan_head_after: 79dc78464704d985598c0307af35023a7612fb98
tech-stack:
  added: []
  patterns: [invocation-local confirmation, operation-scoped snapshots]
key-files:
  created: [extensions/pi-claude-marketplace/platform/source-command.ts, extensions/pi-claude-marketplace/platform/source-directory.ts, extensions/pi-claude-marketplace/persistence/source-approvals.ts, extensions/pi-claude-marketplace/orchestrators/plugin/source-consent.ts]
  modified:
    - extensions/pi-claude-marketplace/edge/register.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/install.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
key-decisions:
  - "D-CPL17-03 allows an individual terminal request to reuse an exact producer approval. Helpers always ask."
  - "D-CPL17-02 requires strict false and separate consent for each header helper."
requirements-completed: [PSRK-02, PSRK-03]
coverage:
  - id: shell
    description: "Bounded producer and header helper processes"
    requirement: PSRK-02
    verification:
      - kind: unit
        ref: "test/platform/source-command.test.ts"
        status: pass
    human_judgment: false
  - id: directory
    description: "Private copies with checked paths and file limits"
    requirement: PSRK-03
    verification:
      - kind: unit
        ref: "test/platform/source-directory.test.ts"
        status: pass
    human_judgment: false
  - id: approval
    description: "User-owned approval records bound to the source and target"
    requirement: PSRK-03
    verification:
      - kind: unit
        ref: "test/persistence/source-approvals.test.ts"
        status: pass
    human_judgment: false
  - id: confirmation
    description: "Exact producer approval reuse and fresh helper consent with redacted URLs"
    requirement: PSRK-02
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/source-consent.test.ts"
        status: pass
    human_judgment: false
  - id: direct-install
    description: "A confirmation callback for one terminal install"
    requirement: PSRK-03
    verification:
      - kind: unit
        ref: "test/edge/register.test.ts"
        status: pass
    human_judgment: false
duration: 27min
completed: 2026-12-30
status: complete
---

# Phase 17 Plan 03: Consent for plugin sources

**An individual terminal install can run a producer or archive header helper after showing the exact command and its permissions.**

## Accomplishments

- The bounded process runner closes stdin, enforces deadlines and discards unsafe output. A producer returns a single absolute directory. The copier checks links and rejects cycles, escapes, special files and empty sources.
- On review the maintainer chose to reuse a matching producer approval. Only a direct individual install or update with a terminal UI can use it. The catalog entry is rechecked even when the prompt is skipped. A helper requires strict false, a validated destination and a fresh answer.
- The registered terminal command passes confirmation only to its parsed target. Browser, background, model and noninteractive paths receive no such authority. The install ledger shares a prepared copy across preview and installation.

## Verification

Node 26.15.1 on features/gaps5, working tree based on 3c2ecf1d9.

- GSD accepted RED evidence for the producer path, missing prompt and direct registration. All three passed after implementation.
- All seven changed pairs reached 100% direct coverage. Focused registration, handler, ledger and no-shell-out tests passed. ESLint passed.
- Review reproduced a helper inheriting database URLs, passfile paths and personal access tokens. The regression now verifies their removal, including URLs containing embedded credentials. Direct coverage passed again.
- The initial adapter run passed 216 of 222 scenarios. The rerun passed 13 affected scenarios after updating obsolete unsupported npm fixtures and retrying the timed-out case. All eight selected builtin scenarios passed.

## Deviations from Plan

The ledger test also checks snapshot preview and uses an unknown source for unsupported-source cases. The coordinator owns shared acceptance tests and commits.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The combined implementation is in `79dc78464704d985598c0307af35023a7612fb98`. See [review corrections](17-REVIEW-FIX.md) for the regressions added after the initial checks.
