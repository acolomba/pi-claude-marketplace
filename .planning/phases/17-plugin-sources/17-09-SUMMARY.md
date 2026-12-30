---
phase: 17-plugin-sources
plan: "09"
subsystem: plugin-sources
tags: [npm, archive, consent]
provides: ["Exercise the source lifecycle in Pi"]
plan_head_before: 3c2ecf1d92ff320c685f1de18eeb5d9744063581
plan_head_after: 79dc78464704d985598c0307af35023a7612fb98
key-files:
  modified: ["features/plugin/npm-source.feature", "features/plugin/archive-source.feature", "features/plugin/command-source.feature"]
requirements-completed: [PSRK-01, PSRK-02, PSRK-03]
coverage:
  - id: sources-09-1
    description: "Exercise install, update and removal with package scripts disabled."
    requirement: PSRK-01
    verification:
      - kind: integration
        ref: "features/plugin/npm-source.feature"
        status: pass
    human_judgment: false
  - id: sources-09-2
    description: "Refuse a bad checksum and escaping ZIP member."
    requirement: PSRK-02
    verification:
      - kind: integration
        ref: "features/plugin/archive-source.feature"
        status: pass
    human_judgment: false
  - id: sources-09-3
    description: "Ask before launch and again after a change."
    requirement: PSRK-03
    verification:
      - kind: integration
        ref: "features/plugin/command-source.feature"
        status: pass
    human_judgment: false
completed: 2026-12-30
status: complete
---

# Exercise the source lifecycle in Pi

The loopback registry and HTTPS fixtures serve packages and ZIPs. A terminal fixture produces a local plugin, records launches and checks the staged skill after removing the original. The scenarios exercise refusal, timeout, changed commands and a remembered approval. Header helpers get their own confirmation on each invocation.

## Verification

The terminal scenarios check the exact displayed command, the warning, the destination for a helper and the launch count. Failed installs compare the before and after files. The automated client and live link cases verify refusal.

## Deviations from Plan

The source adapters, their callers and the tests share one implementation commit. The repository checks unused exports and direct coverage together. The combined tree exercises all providers through the production resolver.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The combined implementation is in `79dc78464704d985598c0307af35023a7612fb98`. See [review corrections](17-REVIEW-FIX.md) for the regressions added after the initial checks.
