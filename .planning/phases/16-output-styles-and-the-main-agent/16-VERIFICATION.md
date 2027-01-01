---
phase: 16-output-styles-and-the-main-agent
verified: 2027-01-01T02:29:41Z
status: passed
score: 2/2 must-haves verified
covered_files: [".planning/phases/16-output-styles-and-the-main-agent/16-01-PLAN.md",".planning/phases/16-output-styles-and-the-main-agent/16-01-SUMMARY.md",".planning/phases/16-output-styles-and-the-main-agent/16-02-PLAN.md",".planning/phases/16-output-styles-and-the-main-agent/16-02-SUMMARY.md",".planning/phases/16-output-styles-and-the-main-agent/16-03-PLAN.md",".planning/phases/16-output-styles-and-the-main-agent/16-03-SUMMARY.md","CHANGELOG.md","README.es.md","README.md","docs/parity/README.md","docs/parity/agents.md","docs/parity/commands.md","docs/parity/hook-input.md","docs/parity/manifest.md","docs/parity/plugin-components.md","docs/parity/settings-and-variables.md","docs/parity/skills.md","extensions/pi-claude-marketplace/bridges/agents/stage.ts","extensions/pi-claude-marketplace/bridges/skills/stage.ts","extensions/pi-claude-marketplace/domain/mcp-implementation.ts","extensions/pi-claude-marketplace/domain/plugin-resolver.ts","extensions/pi-claude-marketplace/domain/unsupported-components.ts","extensions/pi-claude-marketplace/index.ts","extensions/pi-claude-marketplace/orchestrators/run-settings/mcp-limits.ts","extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts","extensions/pi-claude-marketplace/orchestrators/skill-listing.ts","extensions/pi-claude-marketplace/persistence/agents-index-schema.ts","extensions/pi-claude-marketplace/persistence/config-io.ts","extensions/pi-claude-marketplace/persistence/config-merge.ts","extensions/pi-claude-marketplace/platform/pi-api.ts","features/agent/main-session.feature","features/hook/agent-tool.feature","features/lib/upstream/subagents.ts","features/plugin/partial-install.feature","features/skill/listing-budget.feature","features/step_definitions/hook/async.steps.ts","parity/agents.json","parity/commands.json","parity/hook-input.json","parity/manifest.json","parity/plugin-components.json","parity/settings-and-variables.json","parity/skills.json","scripts/check-parity-ledger.mjs","test/bridges/agents/stage.test.ts","test/bridges/skills/stage.test.ts","test/domain/plugin-resolver.test.ts","test/edge/run-settings.test.ts","test/index.test.ts","test/orchestrators/plugin/install-outcome.test.ts","test/orchestrators/plugin/update-swap.test.ts","test/orchestrators/run-settings/mcp-limits.test.ts","test/orchestrators/run-settings/run-record.test.ts","test/orchestrators/skill-listing.test.ts","test/persistence/config-io.test.ts","test/persistence/config-merge.test.ts","test/platform/pi-api.test.ts"]
covered_digest: "v5:sha256:905240439074af4a0c86d6586241c3b863e139093638c7a0b03ead526f3e8cba"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: passed
  previous_score: 4/4
  gaps_closed: []
  gaps_remaining: []
  regressions: []
decision_coverage: {honored: 0, total: 0, not_honored: []}
---

# Phase 16 verification — Plugin agents and skill listings

Both retained requirements passed. The maintainer deferred PKND-01 and PKND-02 to OUTSTYLE-01 under D-CPL16-02. This supersedes the original 16-01 plan and the four-criterion verification.

## Requirements and evidence

| Requirement | Evidence | Result |
| --- | --- | --- |
| PAGT-07 | The resolver ignores the deprecated agent key in plugin settings and the manifest. Both examples in `features/agent/main-session.feature` check the model, role and tools in actual provider requests. Child delegation remains covered in `features/agent/invocation.feature`. | Pass |
| PSKL-07 | The before_agent_start handler uses the projected model and prompt settings in `orchestrators/skill-listing.ts`. Four examples in `features/skill/listing-budget.feature` check the cap, budget, fixed override and preference for used skills. Names and paths survive. Marketplace skills are exempt from individual overrides. | Pass |
| OUTSTYLE-01 | `domain/unsupported-components.ts` classifies output styles as unsupported. Mixed plugins require partial installation. The command, installed style data, settings and prompt handler are absent. Six parity rows reference D-CPL16-02. | Deferred |

## Verification evidence

The clean tree at `326fe9b9d61f85da9a997e6a5387937659f3938b` passed the serialized `TEST_CONCURRENCY=8 npm run check` on Node v26.15.1 (exit 0, `tmp/defer-full.log`). Static checks, parity, unit and integration tests passed. Direct coverage produced 587 records. The adapter profile passed 4,567 scenarios and 62,386 steps (seed 38292). The built-in MCP profile passed 362 scenarios and 5,183 steps (seed 826313).

Four unsupported-component tests failed before the change. All 496 focused unit tests and all 15 partial-install and help scenarios passed after it. The full run covered the remaining command and lifecycle scenarios. An earlier preflight put temporary files inside the repository, which the sandbox tests reject. The commit hooks and full run passed with the default temporary directory.

## Decision coverage

The GSD parser did not recognize the local decision format. Manual review matched D-CPL16-01 and D-CPL16-02 to the maintainer's decisions. D-CPL16-03 matches the implementation and awaits maintainer review. Integration remains pending.

### Retained agent index metadata

Automatic approval review rejected removal of the optional `agentTypes` and `mcpDenials` fields. Staging still writes these values in `bridges/agents/stage.ts:152–155,278–279` and `persistence/agents-index-schema.ts:107–108` accepts them. No session code reads these fields to select an agent or impose its tools. Comments describing the former main-agent policy are historical.

### Advisory (New Scope, Unevidenced)

None.
