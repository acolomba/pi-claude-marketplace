---
phase: 06-hook-matching-and-sources
plan: "04"
subsystem: hooks
requirements-completed: [PHRN-01, PHRN-03, PHRN-04]
completed: 2026-12-30
key-files:
  created: []
  modified: [".planning/PROJECT.md", "CHANGELOG.md", "docs/hooks-compatibility.md", "docs/parity/README.md", "docs/parity/hook-matchers.md", "docs/parity/hook-running.md", "extensions/pi-claude-marketplace/domain/components/hook-events.ts", "extensions/pi-claude-marketplace/domain/components/hooks/partition.ts", "features/hook/handler-types.feature", "features/hook/matchers.feature", "features/hook/session.feature", "features/hook/sources.feature", "parity/hook-matchers.json", "parity/hook-running.json", "test/domain/components/hook-events.test.ts", "test/domain/components/hooks/partition.test.ts"]
actuals:
  tasks: 1
  commits: 1
  plan_head_before: ec2ecd409
  plan_head_after: 90832d77258f041f8615cd577ffcc7b715c4b11e
---

# Event patterns and installation rules

Closed event patterns select from each event vocabulary with a fixed script and a 500 ms limit per pattern. The baseline rejected start.* as unsupported. After the change all 121 session, failure, source and matcher scenarios passed. The startup regression passed again after the time bound. Info reports the valid sibling hook and still marks the plugin unavailable when the named file is invalid.

D-CPL6-01 preserves partial consent for missing-only tool matches. D-CPL6-02 preserves schema refusal and the default bare map. Named files still require a wrapper for events. D-CPL6-03 confirms that an unknown event in a plugin hook file requires partial consent. An unknown skill event leaves the plugin eligible for a full install. All 25 open rows and the related limits were reviewed against the committed evidence. The ledger and generated pages pass npm run check:parity.

## Execution

The user required one checkout. The four plans share dispatch, tests and ledger evidence and landed together in 90832d772 after the commit hook passed on Node v26.15.1. Focused runs covered the closest features. The full gate covers the remaining hook and plugin suites. See 06-VALIDATION.md.

## Threat Flags

Plugin patterns now run at admission and hydration. A fixed VM script receives pattern text as data and limits each test to 500 ms. Invalid and timed-out patterns select nothing.

## Self-Check: PASSED
