---
phase: 06-hook-matching-and-sources
plan: "01"
subsystem: hooks
requirements-completed: [PHRN-01]
completed: 2026-12-30
key-files:
  created: []
  modified: ["docs/parity/hook-matchers.md", "extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts", "extensions/pi-claude-marketplace/bridges/hooks/if-field/glob.ts", "extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts", "extensions/pi-claude-marketplace/bridges/hooks/unchecked-calls.ts", "extensions/pi-claude-marketplace/domain/components/hook-if-targets.ts", "extensions/pi-claude-marketplace/domain/components/hooks.ts", "extensions/pi-claude-marketplace/domain/components/hooks/matcher.ts", "features/hook/configuration.feature", "features/hook/mcp-tool-names.feature", "parity/hook-matchers.json", "test/bridges/hooks/dispatch.test.ts", "test/bridges/hooks/if-field/glob.test.ts", "test/bridges/hooks/if-field/index.test.ts", "test/bridges/hooks/unchecked-calls.test.ts", "test/domain/components/hooks/matcher.test.ts"]
actuals:
  tasks: 1
  commits: 1
  plan_head_before: ec2ecd409
  plan_head_after: 90832d77258f041f8615cd577ffcc7b715c4b11e
---

# Hook conditions

A missing condition lets the matcher decide. A present rule can select a tool, a search pattern, a path, a command or an exact MCP tool. Incomplete rules, whitespace, MCP server and wildcard conditions, named Skill rules and recognized input-field conditions select no calls. Deny rules keep their own semantics.

The original adapter examples failed on extra hook runs. The additional shell case showed that expansion used to let an input-field rule fire. The adapter configuration and MCP name features passed 62 scenarios. The built-in MCP name feature passed 12. The Bash expansion and whitespace pair passed separately. Direct coverage checks exercised both matching and nonmatching inputs.

## Execution

The user required one checkout. The four plans share dispatch, tests and ledger evidence and landed together in 90832d772 after the commit hook passed on Node v26.15.1. Focused runs covered the closest features. The full gate covers the remaining hook and plugin suites. See 06-VALIDATION.md.

## Threat Flags

No new boundary beyond the plan. Permission limits remain independent of hook selection.

## Self-Check: PASSED
