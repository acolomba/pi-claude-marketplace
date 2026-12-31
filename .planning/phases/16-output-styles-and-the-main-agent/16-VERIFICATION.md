---
phase: 16-output-styles-and-the-main-agent
verified: 2026-12-31T17:50:09Z
status: passed
score: 4/4 must-haves verified
covered_files: [".planning/phases/16-output-styles-and-the-main-agent/16-01-PLAN.md",".planning/phases/16-output-styles-and-the-main-agent/16-01-SUMMARY.md",".planning/phases/16-output-styles-and-the-main-agent/16-02-PLAN.md",".planning/phases/16-output-styles-and-the-main-agent/16-02-SUMMARY.md",".planning/phases/16-output-styles-and-the-main-agent/16-03-PLAN.md",".planning/phases/16-output-styles-and-the-main-agent/16-03-SUMMARY.md","CHANGELOG.md","README.es.md","README.md","docs/parity/README.md","docs/parity/agents.md","docs/parity/commands.md","docs/parity/hook-input.md","docs/parity/manifest.md","docs/parity/plugin-components.md","docs/parity/settings-and-variables.md","docs/parity/skills.md","extensions/pi-claude-marketplace/bridges/agents/stage.ts","extensions/pi-claude-marketplace/bridges/skills/stage.ts","extensions/pi-claude-marketplace/domain/manifest-fields.ts","extensions/pi-claude-marketplace/domain/mcp-implementation.ts","extensions/pi-claude-marketplace/domain/output-styles.ts","extensions/pi-claude-marketplace/domain/plugin-resolver.ts","extensions/pi-claude-marketplace/domain/resolver-types.ts","extensions/pi-claude-marketplace/domain/unsupported-components.ts","extensions/pi-claude-marketplace/edge/completions/provider.ts","extensions/pi-claude-marketplace/edge/flag-catalog.ts","extensions/pi-claude-marketplace/edge/handlers/plugin/style.ts","extensions/pi-claude-marketplace/edge/main-agent.ts","extensions/pi-claude-marketplace/edge/output-styles.ts","extensions/pi-claude-marketplace/edge/register.ts","extensions/pi-claude-marketplace/edge/router.ts","extensions/pi-claude-marketplace/edge/scope-roots-gate.ts","extensions/pi-claude-marketplace/index.ts","extensions/pi-claude-marketplace/orchestrators/installed-plugins.ts","extensions/pi-claude-marketplace/orchestrators/main-agent.ts","extensions/pi-claude-marketplace/orchestrators/output-styles.ts","extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts","extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts","extensions/pi-claude-marketplace/orchestrators/reconcile/style-setting.ts","extensions/pi-claude-marketplace/orchestrators/run-settings/mcp-limits.ts","extensions/pi-claude-marketplace/orchestrators/run-settings/run-record.ts","extensions/pi-claude-marketplace/orchestrators/skill-listing.ts","extensions/pi-claude-marketplace/persistence/agents-index-schema.ts","extensions/pi-claude-marketplace/persistence/config-io.ts","extensions/pi-claude-marketplace/persistence/config-merge.ts","extensions/pi-claude-marketplace/persistence/state-io.ts","extensions/pi-claude-marketplace/platform/pi-api.ts","features/agent/main-session.feature","features/hook/agent-tool.feature","features/lib/published-marketplace.ts","features/lib/upstream/subagents.ts","features/plugin/apply.feature","features/plugin/help.feature","features/plugin/import.feature","features/plugin/info.feature","features/plugin/install-dependencies.feature","features/plugin/list-filters.feature","features/plugin/list.feature","features/plugin/model-tools.feature","features/plugin/output-styles.feature","features/plugin/partial-install.feature","features/plugin/pending.feature","features/plugin/search.feature","features/plugin/state-generation-refusal.feature","features/plugin/update-dependencies.feature","features/plugin/update.feature","features/skill/listing-budget.feature","features/step_definitions/agent/main-session.steps.ts","features/step_definitions/hook/async.steps.ts","features/step_definitions/plugin/publishing.steps.ts","parity/agents.json","parity/commands.json","parity/hook-input.json","parity/manifest.json","parity/plugin-components.json","parity/settings-and-variables.json","parity/skills.json","scripts/check-parity-ledger.mjs","test/architecture/compat-01-no-expansion.test.ts","test/architecture/flag-catalog-drift.test.ts","test/bridges/agents/stage.test.ts","test/bridges/skills/stage.test.ts","test/domain/output-styles.test.ts","test/domain/plugin-resolver.test.ts","test/domain/unsupported-components.test.ts","test/edge/completions/provider.test.ts","test/edge/flag-catalog.test.ts","test/edge/handlers/plugin/style.test.ts","test/edge/main-agent.test.ts","test/edge/output-styles.test.ts","test/edge/register.test.ts","test/edge/router.test.ts","test/edge/run-settings.test.ts","test/edge/scope-roots-gate.test.ts","test/edge/state-generation-gate.test.ts","test/index.test.ts","test/orchestrators/installed-plugins.test.ts","test/orchestrators/main-agent.test.ts","test/orchestrators/output-styles.test.ts","test/orchestrators/plugin/install-flow-ledger.test.ts","test/orchestrators/plugin/install-outcome.test.ts","test/orchestrators/plugin/update-swap.test.ts","test/orchestrators/reconcile/convergence.test.ts","test/orchestrators/reconcile/pending.test.ts","test/orchestrators/reconcile/style-setting.test.ts","test/orchestrators/run-settings/mcp-limits.test.ts","test/orchestrators/run-settings/run-record.test.ts","test/orchestrators/skill-listing.test.ts","test/persistence/config-io.test.ts","test/persistence/config-merge.test.ts","test/platform/pi-api.test.ts"]
covered_digest: "v5:sha256:a60035a8edf760526c73ee1beb39058225defe0ce13b9c23a9dbf4fd83b46489"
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

# Phase 16 verification — Output Styles and the Main Agent

**Goal** — An output style or an agent of a plugin can shape the whole session, and the user stays in control of it.

Reverified on `features/gaps10` at `f6252378f`, 2026-12-31T17:50:09Z, after the maintainer amended PAGT-07. **Passed 4/4** with no overrides. The evidence covers what Pi sends to the model and permits at dispatch. It does not evaluate the prose a live model would generate.

## Goal achievement

### Observable truths

| # | Roadmap criterion | Status | Evidence |
|---|---|---|---|
| 1 | After installation the user lists, chooses, sees and clears a style. Its field controls the coding instructions. | VERIFIED | `features/plugin/output-styles.feature:15,43,86` checks the name and description, the change to off, and prompt counts with the coding role kept or replaced. `test/edge/output-styles.test.ts` checks preservation of project context and custom prompts. |
| 2 | Installation reports a forced style. It applies while enabled and stops on disable. | VERIFIED | `features/plugin/output-styles.feature:69,86` checks the exact warning and two successive model prompts. After disable the style count drops from one to zero and the coding role returns. `test/orchestrators/output-styles.test.ts` checks the first forced match and retention of the saved preference. |
| 3 | The main session uses the enabled plugin's agent instructions, model and tool limits. Only listed child types may start. | VERIFIED | `features/agent/main-session.feature:6,40` exercises both sources. The settings file selects Haiku, the review role and only `read`. The manifest default blocks the writer and runs the helper. The extension registers and reads no agent flag. |
| 4 | The model gets a budgeted skill list without losing names, and a user setting hides or shortens a skill. | VERIFIED | `features/skill/listing-budget.feature:16,41,59,77` shows a cap of 22 shortening just the longer of two descriptions. A tiny fraction or fixed limit removes descriptions while both names and locations remain. A typed invocation protects the more used skill. See the minimum size and marketplace exception below. |

### Required artifacts and key links

Each plan declares requirements and tasks. The GSD artifact and key-link queries returned 66 for each plan because there are no frontmatter lists. The following checks trace the implementation directly. Paths are relative to `extensions/pi-claude-marketplace/`.

| Artifact | Link and data flow | Status |
|---|---|---|
| `domain/output-styles.ts:23–125` and `domain/plugin-resolver.ts:809–819,889–900` | The resolver reads contained Markdown and plugin settings. It passes parsed styles and agent defaults to the installed record via `orchestrators/plugin/install-outcome.ts:1983` and `update-swap.ts:1088–1090`. The install notice comes from `install-outcome.ts:1568`. | VERIFIED · WIRED · FLOWING |
| `edge/router.ts:359`, `edge/register.ts:231`, `edge/handlers/plugin/style.ts:12–50` | The handler reads enabled records, saves or clears the user choice under lock in `orchestrators/reconcile/style-setting.ts:23–32`, then reads the effective setting back to render the list and active name. | VERIFIED · WIRED · FLOWING |
| `orchestrators/installed-plugins.ts:8–27`, `orchestrators/output-styles.ts:10–39`, `edge/output-styles.ts:6–30` | Each turn reads enabled plugin state and trusted settings. The first forced style takes precedence over the choice. The handler replaces Pi's recognized coding preamble or appends to a retained or custom role. | VERIFIED · WIRED · FLOWING |
| `bridges/agents/stage.ts:60–79,278`, `orchestrators/main-agent.ts:109–242`, `edge/main-agent.ts:43–87` | The index carries child types and grants. Startup reads the last enabled default, looks up the agent in loaded scopes with project priority, and checks the staged path and frontmatter. The handler switches models, sets the role, filters tools and checks the actual calls, including parallel children and live MCP registrations. | VERIFIED · WIRED · FLOWING |
| `persistence/config-merge.ts:336–364`, `orchestrators/skill-listing.ts:26–133` | The formatted listing uses the projected model, configured fraction or environment override, staged paths and branch usage. Only visible plugin descriptions change. The typed-turn test checks that the next turn gets its description back. | VERIFIED · WIRED · FLOWING |
| `index.ts:331–345,498–505,726,944–946` | Pi registers listing, main agent and style handlers in order. The main agent loads after reconciliation. The final tool check follows the hooks that can edit arguments. Independent children keep their role. | VERIFIED · WIRED · FLOWING |

### Requirements coverage

| Requirement | Plan | Status | Evidence |
|---|---|---|---|
| PKND-01 | 16-01 | SATISFIED | Criterion 1, manifest paths, style metadata and outputStyle preference |
| PKND-02 | 16-01 | SATISFIED | Criterion 2, force-for-plugin notice and disable transition |
| PAGT-07 | 16-02 | SATISFIED | Criterion 3, enabled plugin settings or manifest and child policy under the amended D-CPL16-01 |
| PSKL-07 | 16-03 | SATISFIED | Criterion 4, cap, fraction, fixed override and least-used descriptions |

All four IDs match the Phase 16 rows in REQUIREMENTS.md. No orphaned requirements or plan prohibitions were found.

### Decision Coverage

Decision coverage verify (warning): could not parse decisions — possible format mismatch. Check the formatting of the CONTEXT.md decisions block (accepted forms: `- **D-NN:** text`, `- **D4-NN:** text` (phase-prefixed), `- **D-NN — title** body`).

The machine counts above reflect that parser warning. Direct comparison of CONTEXT.md, PROJECT.md, the parity rows and the code accounts for all three decisions. The maintainer locked D-CPL16-01 on 2026-12-31. D-CPL16-02 and D-CPL16-03 still await review.

- **D-CPL16-01** retains plugin defaults and declines `--agent` (AR-16). This supersedes the explicit selection in the original 16-02 plan. `docs/parity/commands.md:90` and `docs/parity/hook-input.md:78` reflect the decision. Missing or disabled defaults leave the ordinary session active. Older records missing child policy can restrict delegation until the plugin is updated or reinstalled.
- **D-CPL16-02** keeps the preference in the user base layer. Higher-priority config layers or a forced style can still determine the active style after clearing that preference.
- **D-CPL16-03** satisfies the shortening option in criterion 4 through the shared description cap. Marketplace skills ignore individual `skillOverrides`. Pi retains names and file paths even if those alone exceed the budget. The implementation estimates four characters per token and counts typed invocations on the active branch. Exact upstream arithmetic and tie order remain assumptions.

### Behavioral spot-checks and probe execution

The repository permits reuse of this session's full gate for unchanged inputs. [16-UAT.md](16-UAT.md) records exit 0 for serialized `TEST_CONCURRENCY=8 npm run check` at clean `f6252378f` on Node v26.15.1. The verifier read the run log and checked inputs without starting another test job.

| Check | Evidence | Result |
|---|---|---|
| Input identity | `git diff --exit-code f6252378f -- . ':(exclude,glob).planning/**/*.md'` returned 0. Only planning Markdown changed, including one untracked quick-task summary. No build or parity inputs changed. Node v26.15.1. | PASS |
| Static and parity checks | `tmp/remove-retry.log:5–12` includes check:features and check:parity. The run reached both profiles after check:merge. | PASS |
| Direct coverage | `coverage/direct.lcov` contains all nine new source modules with every line, branch and function covered. The log reports 595 records overall. | PASS |
| Focused checks | `tmp/remove-red.log:21` shows the old registration failing the strict mock. `tmp/remove-green.log` reports 143 tests passed, including scope priority, disabled and missing defaults and child checks at lines 127–134. `tmp/remove-focus.log` reports 243 adapter and 16 built-in scenarios passed. | PASS |
| Behavioral suite | `tmp/remove-retry.log:107–118` reports adapter seed 57135 with 4,571 scenarios and 62,439 steps, built-in seed 867353 with 362 scenarios and 5,183 steps. All 4,933 scenarios passed. The 10 untagged scenarios below run in the adapter profile per cucumber.json. | PASS |

The first full run failed in the D-CPL-08 background child integration test when the agent was still processing a request. The named test passed in isolation in `tmp/remove-isolated.log` and the full retry passed without code changes. No phase or conventional shell probe was declared or found.

### Test quality audit

| Feature | Requirement | Active | Skipped | Circular | Strongest assertion |
|---|---|---:|---:|---|---|
| plugin/output-styles.feature | PKND-01, PKND-02 | 4 | 0 | No | Command results and actual prompt contents before and after disable |
| agent/main-session.feature | PAGT-07 | 2 | 0 | No | Model identity, exact tool set and child call transcript |
| skill/listing-budget.feature | PSKL-07 | 4 | 0 | No | Every name, description and path in the recorded model request |

`features/step_definitions/agent/main-session.steps.ts:11–18` compares every tool in the recorded model request. Assertions read the scripted provider's call log and compare it to scenario literals in the agent, model and skill step definitions. Fixture writes supply inputs. No disabled requirement tests, generated expected outputs or insufficient assertions were found.

### Anti-patterns and remaining checks

No unresolved debt markers, disconnected output or blocking stubs were found. The repeated X characters in PROJECT.md line 2925 are a temporary directory template. Empty discovery and state results handle missing, invalid or unreadable input. No deferred human checks, unexercised transitions or blocking gaps remain. The two pending decisions concern style and listing behavior.

### Advisory (New Scope, Unevidenced)

None.
