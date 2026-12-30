---
phase: 06-hook-matching-and-sources
plan: "02"
subsystem: hooks
requirements-completed: [PHRN-02]
completed: 2026-12-30
key-files:
  created: ["extensions/pi-claude-marketplace/bridges/hooks/equivalent-tool.ts", "features/hook/equivalent-tools.feature", "features/hook/rewrite-identity.feature", "test/bridges/hooks/equivalent-tool.test.ts"]
  modified: ["docs/parity/hook-tool-names.md", "extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts", "extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts", "extensions/pi-claude-marketplace/bridges/hooks/event-router.ts", "extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts", "extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-view.ts", "extensions/pi-claude-marketplace/domain/components/hook-tool-names.ts", "extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts", "extensions/pi-claude-marketplace/domain/components/hooks/matcher.ts", "extensions/pi-claude-marketplace/index.ts", "features/hook/agent-tool.feature", "parity/hook-tool-names.json", "test/bridges/hooks/dispatch.test.ts", "test/bridges/hooks/event-adapters.test.ts", "test/bridges/hooks/event-router.test.ts", "test/domain/components/hooks/matcher.test.ts", "test/domain/plugin-resolver.test.ts", "test/index.test.ts"]
actuals:
  tasks: 1
  commits: 1
  plan_head_before: ec2ecd409
  plan_head_after: 90832d77258f041f8615cd577ffcc7b715c4b11e
---

# Equivalent tool calls
The complete built-in profile also exposed two old hook names in features/hook/tool-use.feature. Follow-up da0ba9ae3 corrected the hook expectations while keeping the native model call.

Eleven selectors reach an existing Pi or companion operation. Tool provenance and schedule operation are checked before dispatch. A staged skill read also matches Read. Custom tools keep Pi input fields. The tools reference distinguishes ListAgents from a run status query, so D-CPL-06 applies.

All six equivalent-tool scenarios failed at installation before the change. The adapter ran 35 scenarios across agent-tool, matchers and equivalent-tools, and built-in MCP passed the discovery and resource scenario. Review reproduced two guard errors. Two rewrite scenarios and an extra regex case failed before the corrections and passed afterward. See 06-REVIEW-FIX.md.

## Execution

The user required one checkout. The four plans share dispatch, tests and ledger evidence and landed together in 90832d772 after the commit hook passed on Node v26.15.1. Focused runs covered the closest features. The full gate covers the remaining hook and plugin suites. See 06-VALIDATION.md.

## Threat Flags

Review found operation changes during rewrites and regex fallback to hidden names. Both have regression tests and corrections.

## Self-Check: PASSED
