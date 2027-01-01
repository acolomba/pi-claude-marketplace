---
phase: 06-hook-matching-and-sources
plan: "03"
subsystem: hooks
requirements-completed: [PHRN-10]
completed: 2026-12-30
key-files:
  created: ["features/hook/disable-all-hooks.feature"]
  modified: ["docs/parity/settings-and-variables.md", "extensions/pi-claude-marketplace/bridges/hooks/event-router.ts", "extensions/pi-claude-marketplace/bridges/hooks/runtime.ts", "extensions/pi-claude-marketplace/persistence/config-io.ts", "extensions/pi-claude-marketplace/persistence/config-merge.ts", "parity/settings-and-variables.json", "test/bridges/hooks/event-router.test.ts", "test/bridges/hooks/runtime.test.ts", "test/persistence/config-io.test.ts", "test/persistence/config-merge.test.ts"]
actuals:
  tasks: 1
  commits: 1
  plan_head_before: ec2ecd409
  plan_head_after: 90832d77258f041f8615cd577ffcc7b715c4b11e
---

# Disable plugin hooks

At session start and reload, the runtime takes the first valid boolean from trusted project local, project base, user local and user base. A disabled runtime returns empty routing buckets without removing installations, changing ownership or disabling tools. The project must be trusted and distinct. An invalid layer is skipped under D-18.

The original run recorded both plugin and skill hooks with the setting on. All four switch examples passed after the fix. A transient import error during parallel changes invalidated two wider runs. The final run with a fresh temporary directory passed 201 scenarios and 2,687 steps across hook and plugin configuration, reconciliation, apply, pending and autoapply.

## Execution

The user required one checkout. The four plans share dispatch, tests and ledger evidence and landed together in 90832d772 after the commit hook passed on Node v26.15.1. Focused runs covered the closest features. The full gate covers the remaining hook and plugin suites. See 06-VALIDATION.md.

## Threat Flags

No new boundary beyond the plan. A malformed layer cannot supply a disable setting.

## Self-Check: PASSED
