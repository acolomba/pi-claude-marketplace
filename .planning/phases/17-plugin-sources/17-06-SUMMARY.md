---
phase: 17-plugin-sources
plan: "06"
subsystem: plugin-sources
tags: [npm, archive, consent]
provides: ["Share one candidate across preview and installation"]
plan_head_before: 3c2ecf1d92ff320c685f1de18eeb5d9744063581
plan_head_after: 79dc78464704d985598c0307af35023a7612fb98
key-files:
  modified: ["extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-cascade-context.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts", "extensions/pi-claude-marketplace/orchestrators/plugin/source-snapshot.ts"]
requirements-completed: [PSRK-01, PSRK-02, PSRK-03]
coverage:
  - id: sources-06-1
    description: "Read the prepared package manifest."
    requirement: PSRK-01
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/install-flow-cascade-context.test.ts"
        status: pass
    human_judgment: false
  - id: sources-06-2
    description: "Save the promoted root with the installed record."
    requirement: PSRK-02
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/install-outcome.test.ts"
        status: pass
    human_judgment: false
  - id: sources-06-3
    description: "Reuse a prepared copy without authorizing a second launch."
    requirement: PSRK-03
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/source-snapshot.test.ts"
        status: pass
    human_judgment: false
completed: 2026-12-30
status: complete
---

# Share one candidate across preview and installation

The installation ledger scopes a map of pending copies to one operation. The dependency walk reads the prepared manifest when the catalog omits declarations. A dependency cannot borrow the root plugin’s approval. The final state write retains the promoted candidate. Deferred collection removes copies that did not reach a live record.

## Verification

The cascade, outcome and snapshot pairs cover preview reuse, stale entries, mixed Git and snapshot records, refused requests, and ownership checks. Disk reads of a matching installed copy bypass the acquisition path.

## Deviations from Plan

The source adapters, their callers and the tests share one implementation commit. The repository checks unused exports and direct coverage together. The combined tree exercises all providers through the production resolver.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The combined implementation is in `79dc78464704d985598c0307af35023a7612fb98`. See [review corrections](17-REVIEW-FIX.md) for the regressions added after the initial checks.
