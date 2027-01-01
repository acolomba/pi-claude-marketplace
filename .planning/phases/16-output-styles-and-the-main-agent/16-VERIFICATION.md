---
phase: 16-output-styles-and-the-main-agent
verified: 2027-01-01T14:25:02Z
status: passed
score: 2/2 must-haves verified
covered_files: [".planning/phases/16-output-styles-and-the-main-agent/16-01-PLAN.md",".planning/phases/16-output-styles-and-the-main-agent/16-01-SUMMARY.md",".planning/phases/16-output-styles-and-the-main-agent/16-02-PLAN.md",".planning/phases/16-output-styles-and-the-main-agent/16-02-SUMMARY.md",".planning/phases/16-output-styles-and-the-main-agent/16-03-PLAN.md",".planning/phases/16-output-styles-and-the-main-agent/16-03-SUMMARY.md","CHANGELOG.md","README.es.md","README.md","docs/parity/README.md","docs/parity/agents.md","docs/parity/commands.md","docs/parity/hook-input.md","docs/parity/manifest.md","docs/parity/plugin-components.md","docs/parity/settings-and-variables.md","docs/parity/skills.md","docs/skills-commands-compatibility.md","extensions/pi-claude-marketplace/bridges/skills/frontmatter-degrade.ts","extensions/pi-claude-marketplace/bridges/skills/stage.ts","extensions/pi-claude-marketplace/domain/mcp-implementation.ts","extensions/pi-claude-marketplace/domain/plugin-resolver.ts","extensions/pi-claude-marketplace/domain/unsupported-components.ts","extensions/pi-claude-marketplace/orchestrators/run-settings/mcp-limits.ts","features/agent/main-session.feature","features/hook/agent-tool.feature","features/lib/upstream/subagents.ts","features/plugin/partial-install.feature","features/skill/listing.feature","features/skill/run-tool-limits.feature","features/step_definitions/hook/async.steps.ts","parity/agents.json","parity/commands.json","parity/hook-input.json","parity/manifest.json","parity/plugin-components.json","parity/settings-and-variables.json","parity/skills.json","scripts/check-parity-ledger.mjs","test/bridges/skills/stage.test.ts","test/domain/plugin-resolver.test.ts","test/orchestrators/plugin/install-outcome.test.ts","test/orchestrators/plugin/update-swap.test.ts","test/orchestrators/run-settings/mcp-limits.test.ts"]
covered_digest: "v5:sha256:123d9c3f0b005488679eba177b9486568c1772f5fa93539dbfde014246348e62"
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
| PSKL-07 | Pi lists complete descriptions in the menu and actual model request despite Claude Code budgets and overrides in `features/skill/listing.feature`. Staging tests retain more than 1,536 characters including when_to_use. There is no per-turn listing handler. | Pass |
| OUTSTYLE-01 | `domain/unsupported-components.ts` classifies output styles as unsupported. Mixed plugins require partial installation. The command, installed style data, settings and prompt handler are absent. Six parity rows reference D-CPL16-02. | Deferred |

## Verification evidence

Four of five new gateway scenarios failed before D-CPL16-04. Two calls reached the stub and two were refused later under their expanded names. All five now report the refusal using the name the model supplied. The focused skill and command limit suites passed 78 adapter and two built-in scenarios. The proxy checker matched the observed Claude Code skill tool lists across five rules and five server/tool combinations with explicit keys. Three additional isolated probes and the paired tests distinguish a bare private tool from a private__* prefix.

The clean tree at `c6e19a7c23228b4e51bef70df61f2951fdf0c2ef` passed serialized `TEST_CONCURRENCY=8 npm run check` on Node v26.15.1 (exit 0, `tmp/52-full.log`). Static checks, parity, unit and integration tests passed. Direct coverage produced 586 records. The adapter profile passed 4,569 scenarios and 62,413 steps (seed 999112). The built-in MCP profile passed 362 scenarios and 5,183 steps (seed 991077).

The one-character budget scenario failed before removal (`tmp/native-red.log`). Both descriptions reached Pi afterward. All 194 focused unit tests and 50 listing and frontmatter scenarios passed. Adapter seed 630869 exposed separate background notices in the workflow test. Its script now arms a fourth reply only when the notices arrive separately. The focused scenario and full suite passed with both notice checks and strict script accounting.

## Decision coverage

The GSD parser did not recognize the local decision format. Manual review matched D-CPL16-01 and D-CPL16-02 to the maintainer's decisions. The maintainer selected native Pi skill listings under D-CPL16-03. The maintainer chose A for 5.2 under D-CPL16-04. All five review groups are closed.

### Final review

The maintainer approved removing the unused agent index fields and keeping the workflow test fix. Agent staging and the index schema match the pre-phase implementation. The agent staging, index schema and MCP limit tests passed (205 tests). All 117 focused adapter scenarios passed (seed 990717). The [MCP compatibility findings](16-CONTEXT.md) distinguish exact-name denials from wildcard and bare server behavior. The maintainer approved aligning all three cases.

### Advisory (New Scope, Unevidenced)

None.
