---
phase: 04-current-models
verified: 2026-12-27T17:32:38Z
status: human_needed
score: 19/19 must-haves verified
behavior_unverified: 0
overrides_applied: 0
covered_files:
  - ".agents/skills/claude-tui-alignment/references/pi-differences.md"
  - ".fallowrc.json"
  - ".github/workflows/ci.yml"
  - ".planning/codebase/ARCHITECTURE.md"
  - ".planning/codebase/STACK.md"
  - ".planning/codebase/STRUCTURE.md"
  - ".planning/phases/04-current-models/04-01-PLAN.md"
  - ".planning/phases/04-current-models/04-01-SUMMARY.md"
  - ".planning/phases/04-current-models/04-02-PLAN.md"
  - ".planning/phases/04-current-models/04-02-SUMMARY.md"
  - ".planning/phases/04-current-models/04-03-PLAN.md"
  - ".planning/phases/04-current-models/04-03-SUMMARY.md"
  - ".planning/phases/04-current-models/04-04-PLAN.md"
  - ".planning/phases/04-current-models/04-04-SUMMARY.md"
  - ".planning/phases/04-current-models/04-05-PLAN.md"
  - ".planning/phases/04-current-models/04-05-SUMMARY.md"
  - ".planning/phases/04-current-models/04-06-PLAN.md"
  - ".planning/phases/04-current-models/04-06-SUMMARY.md"
  - ".planning/phases/04-current-models/04-07-PLAN.md"
  - ".planning/phases/04-current-models/04-07-SUMMARY.md"
  - ".planning/phases/04-current-models/04-08-PLAN.md"
  - ".planning/phases/04-current-models/04-08-SUMMARY.md"
  - ".planning/phases/04-current-models/04-09-PLAN.md"
  - ".planning/phases/04-current-models/04-09-SUMMARY.md"
  - ".planning/phases/04-current-models/04-10-PLAN.md"
  - ".planning/phases/04-current-models/04-10-REVIEW-DISPOSITION.md"
  - ".planning/phases/04-current-models/04-10-REVIEW.md"
  - ".planning/phases/04-current-models/04-10-SUMMARY.md"
  - ".planning/phases/04-current-models/04-CONTEXT.md"
  - ".planning/phases/04-current-models/04-RESEARCH.md"
  - ".planning/phases/04-current-models/04-REVIEW-DISPOSITION.md"
  - ".planning/phases/04-current-models/04-REVIEW.md"
  - "CHANGELOG.md"
  - "README.es.md"
  - "README.md"
  - "docs/agents-compatibility.md"
  - "docs/dependency-resolution.md"
  - "docs/env-vars.md"
  - "docs/hooks-compatibility.md"
  - "docs/mcp-compatibility.md"
  - "docs/output-catalog.md"
  - "docs/parity/README.md"
  - "docs/parity/agents.md"
  - "docs/parity/hook-handlers.md"
  - "docs/parity/hook-input.md"
  - "docs/parity/hook-matchers.md"
  - "docs/parity/marketplaces.md"
  - "docs/parity/mcp-servers.md"
  - "docs/parity/settings-and-variables.md"
  - "docs/parity/skill-and-command-fields.md"
  - "docs/parity/workflows.md"
  - "docs/prd/pi-claude-marketplace-prd.md"
  - "docs/skills-commands-compatibility.md"
  - "docs/workflows-compatibility.md"
  - "extensions/pi-claude-marketplace/bridges/agents/convert.ts"
  - "extensions/pi-claude-marketplace/bridges/agents/frontmatter.ts"
  - "extensions/pi-claude-marketplace/bridges/agents/stage.ts"
  - "extensions/pi-claude-marketplace/bridges/agents/types.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/hook-env.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/hook-model.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/if-field/glob.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/model-resume.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/payloads/tool-event-facts.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/subagent-lifecycle.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/tool-input-agent.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/tool-result-agent.ts"
  - "extensions/pi-claude-marketplace/bridges/hooks/translation-context.ts"
  - "extensions/pi-claude-marketplace/bridges/mcp/builtin-overrides.ts"
  - "extensions/pi-claude-marketplace/child-hooks.ts"
  - "extensions/pi-claude-marketplace/domain/agent-model.ts"
  - "extensions/pi-claude-marketplace/domain/claude-credential-denylist.ts"
  - "extensions/pi-claude-marketplace/domain/claude-model.ts"
  - "extensions/pi-claude-marketplace/domain/components/hook-if-targets.ts"
  - "extensions/pi-claude-marketplace/domain/components/hooks/claude-model-names.ts"
  - "extensions/pi-claude-marketplace/domain/fork-agent.ts"
  - "extensions/pi-claude-marketplace/domain/fork-plan.ts"
  - "extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts"
  - "extensions/pi-claude-marketplace/domain/manifest-containment.ts"
  - "extensions/pi-claude-marketplace/domain/model-scope.ts"
  - "extensions/pi-claude-marketplace/domain/plugin-resolver.ts"
  - "extensions/pi-claude-marketplace/domain/source.ts"
  - "extensions/pi-claude-marketplace/edge/agent-model.ts"
  - "extensions/pi-claude-marketplace/edge/flag-catalog.ts"
  - "extensions/pi-claude-marketplace/edge/handlers/plugin/install.ts"
  - "extensions/pi-claude-marketplace/edge/handlers/plugin/shared.ts"
  - "extensions/pi-claude-marketplace/edge/handlers/plugin/update.ts"
  - "extensions/pi-claude-marketplace/edge/run-model.ts"
  - "extensions/pi-claude-marketplace/fork-child.ts"
  - "extensions/pi-claude-marketplace/index.ts"
  - "extensions/pi-claude-marketplace/orchestrators/agent-models/agent-file.ts"
  - "extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts"
  - "extensions/pi-claude-marketplace/orchestrators/agent-models/changed-calls.ts"
  - "extensions/pi-claude-marketplace/orchestrators/agent-models/installed-agent.ts"
  - "extensions/pi-claude-marketplace/orchestrators/agent-models/scope-settings.ts"
  - "extensions/pi-claude-marketplace/orchestrators/fork/plugin-agent.ts"
  - "extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/clone-cache.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/dependency-bindings.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/dependency-declaration-read.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/dependency-move.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/fetch.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/info.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-cascade-context.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-dependency-ledger.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/list-candidate-version.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/list-installed-row.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/update-constraint-gate.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts"
  - "extensions/pi-claude-marketplace/orchestrators/reconcile/convergence.ts"
  - "extensions/pi-claude-marketplace/orchestrators/run-settings/limit-rules.ts"
  - "extensions/pi-claude-marketplace/orchestrators/run-settings/start-limits.ts"
  - "extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts"
  - "extensions/pi-claude-marketplace/platform/pi-api.ts"
  - "extensions/pi-claude-marketplace/platform/prompt-shell.ts"
  - "extensions/pi-claude-marketplace/shared/agent-model-slot.ts"
  - "extensions/pi-claude-marketplace/shared/subprocess-env.ts"
  - "features/agent/frontmatter.feature"
  - "features/agent/invocation.feature"
  - "features/agent/options.feature"
  - "features/hook/agent-tool.feature"
  - "features/hook/configuration.feature"
  - "features/hook/http-settings.feature"
  - "features/hook/model-switch.feature"
  - "features/hook/process.feature"
  - "features/hook/prompt-hooks.feature"
  - "features/lib/hook-files.ts"
  - "features/lib/hook-recorder.ts"
  - "features/lib/real-subagent-child.ts"
  - "features/lib/scripted-model/extension.ts"
  - "features/mcp-server/agent-grants.feature"
  - "features/plugin/git-source.feature"
  - "features/plugin/install.feature"
  - "features/plugin/update.feature"
  - "features/skill/fork.feature"
  - "features/skill/frontmatter.feature"
  - "features/skill/invocation.feature"
  - "features/skill/root-source-entries.feature"
  - "features/skill/run-model.feature"
  - "features/skill/run-tool-limits.feature"
  - "features/slash-command/manifest-forms.feature"
  - "features/slash-command/run-tool-limits.feature"
  - "features/step_definitions/agent/listing.steps.ts"
  - "features/step_definitions/companion.steps.ts"
  - "features/step_definitions/hook/foreground-children.steps.ts"
  - "features/step_definitions/hook/prompt-offline.steps.ts"
  - "features/step_definitions/mcp-server/agent-grants.steps.ts"
  - "features/step_definitions/model.steps.ts"
  - "features/step_definitions/plugin/installation.steps.ts"
  - "features/step_definitions/skill/fork.steps.ts"
  - "features/support/world.ts"
  - "features/workflow/agent-steps.feature"
  - "parity/agents.json"
  - "parity/hook-handlers.json"
  - "parity/hook-input.json"
  - "parity/hook-matchers.json"
  - "parity/marketplaces.json"
  - "parity/mcp-servers.json"
  - "parity/settings-and-variables.json"
  - "parity/skill-and-command-fields.json"
  - "parity/workflows.json"
  - "scripts/check-parity-ledger.mjs"
  - "test/architecture/flag-catalog-drift.test.ts"
  - "test/bridges/agents/convert.test.ts"
  - "test/bridges/agents/frontmatter.test.ts"
  - "test/bridges/agents/grant-forms.test.ts"
  - "test/bridges/agents/stage.test.ts"
  - "test/bridges/agents/types.test.ts"
  - "test/bridges/hooks/async-rewake/registry.test.ts"
  - "test/bridges/hooks/hook-env.test.ts"
  - "test/bridges/hooks/hook-model.test.ts"
  - "test/bridges/hooks/http-headers.test.ts"
  - "test/bridges/hooks/if-field/glob.test.ts"
  - "test/bridges/hooks/if-field/index.test.ts"
  - "test/bridges/hooks/model-switch.test.ts"
  - "test/bridges/hooks/subagent-lifecycle.test.ts"
  - "test/bridges/hooks/tool-input-agent.test.ts"
  - "test/bridges/hooks/tool-result-agent.test.ts"
  - "test/bridges/hooks/translation-context.test.ts"
  - "test/child-hooks.test.ts"
  - "test/domain/agent-model.test.ts"
  - "test/domain/claude-credential-denylist.test.ts"
  - "test/domain/claude-model.test.ts"
  - "test/domain/components/hook-if-targets.test.ts"
  - "test/domain/components/hooks/claude-model-names.test.ts"
  - "test/domain/fork-agent.test.ts"
  - "test/domain/fork-plan.test.ts"
  - "test/domain/invocation-frontmatter.test.ts"
  - "test/domain/manifest-containment.test.ts"
  - "test/domain/model-scope.test.ts"
  - "test/domain/plugin-resolver.test.ts"
  - "test/domain/source.test.ts"
  - "test/edge/agent-model.test.ts"
  - "test/edge/completions/provider.test.ts"
  - "test/edge/handlers/plugin/info.test.ts"
  - "test/edge/handlers/plugin/install.test.ts"
  - "test/edge/handlers/plugin/list.test.ts"
  - "test/edge/handlers/plugin/pending.test.ts"
  - "test/edge/handlers/plugin/reinstall.test.ts"
  - "test/edge/handlers/plugin/shared.test.ts"
  - "test/edge/handlers/plugin/update.test.ts"
  - "test/edge/handlers/tools.test.ts"
  - "test/edge/run-model.test.ts"
  - "test/edge/run-settings.test.ts"
  - "test/fork-child.test.ts"
  - "test/index.test.ts"
  - "test/integration/agent-file-conformance.test.ts"
  - "test/integration/agent-model-conformance.test.ts"
  - "test/integration/agents-adapter-grant-conformance.test.ts"
  - "test/integration/agents-builtin-grant-conformance.test.ts"
  - "test/integration/pi-subagents-child-launch-conformance.test.ts"
  - "test/integration/workflow-engine-agent-registry.test.ts"
  - "test/orchestrators/agent-models/agent-file.test.ts"
  - "test/orchestrators/agent-models/agent-start.test.ts"
  - "test/orchestrators/agent-models/changed-calls.test.ts"
  - "test/orchestrators/agent-models/installed-agent.test.ts"
  - "test/orchestrators/agent-models/scope-settings.test.ts"
  - "test/orchestrators/edge-deps.test.ts"
  - "test/orchestrators/fork/plugin-agent.test.ts"
  - "test/orchestrators/fork/run-fork.test.ts"
  - "test/orchestrators/plugin/candidate-facts.test.ts"
  - "test/orchestrators/plugin/clone-cache.test.ts"
  - "test/orchestrators/plugin/dependency-bindings.test.ts"
  - "test/orchestrators/plugin/dependency-declaration-read.test.ts"
  - "test/orchestrators/plugin/dependency-move.test.ts"
  - "test/orchestrators/plugin/fetch.test.ts"
  - "test/orchestrators/plugin/info.test.ts"
  - "test/orchestrators/plugin/install-cascade.test.ts"
  - "test/orchestrators/plugin/install-flow-cascade-context.test.ts"
  - "test/orchestrators/plugin/install-flow-ledger.test.ts"
  - "test/orchestrators/plugin/install-flow-planning.test.ts"
  - "test/orchestrators/plugin/list-candidate-row.test.ts"
  - "test/orchestrators/plugin/list-candidate-version.test.ts"
  - "test/orchestrators/plugin/list-flow.test.ts"
  - "test/orchestrators/plugin/list-installed-row.test.ts"
  - "test/orchestrators/plugin/reinstall-flow.test.ts"
  - "test/orchestrators/plugin/update-constraint-gate.test.ts"
  - "test/orchestrators/plugin/update-swap.test.ts"
  - "test/orchestrators/run-settings/limit-rules.test.ts"
  - "test/orchestrators/run-settings/run-record.test.ts"
  - "test/orchestrators/run-settings/start-limits.test.ts"
  - "test/orchestrators/run-settings/tool-limits.test.ts"
  - "test/platform/prompt-shell.test.ts"
  - "test/shared/agent-model-slot.test.ts"
  - "test/shared/subprocess-env.test.ts"
covered_digest: "v4:sha256:9b9eea2f663f4bfde8bb7f4ed240e95210f66256c3b6a3c49b2503eba713d9c8"
re_verification:
  previous_status: human_needed
  previous_score: 18/19
  gaps_closed:
    - "The smaller promise of criteria 1, 2, and 5: accepted by the maintainer on 2026-12-27 (D-CPL-10)"
    - "The texts of ROADMAP.md and REQUIREMENTS.md promise what the code gives"
    - "W1, W2, W3, and I1 of the last report"
  gaps_remaining: []
  regressions: []
human_verification:
  - test: "Accept the verdicts on the 18 judgment prohibitions in this report. unverified-prohibition -- human review recommended"
    expected: "A yes, or the ones to read again"
    why_human: "Autonomous verdicts on judgment prohibitions are not authoritative. I read all of them as held or without an object. The question was put to the maintainer and has no answer yet"
---

# Phase 4: Current Models Verification Report

**Phase Goal:** A skill, a command, an agent, and a hook matcher that name a Claude model mean the same model as in Claude Code 2.1.358.
**Verified:** 2026-12-27 at commit `5172f32`
**Status:** human_needed
**Re-verification:** Yes, after the maintainer accepted the smaller promise (D-CPL-10)

No gap is left, and every truth holds. One confirmation waits for the maintainer: the verdicts on the judgment prohibitions.

The full verification ran on `279197a`. The five commits after it change no file under `extensions/`, `test/`, or `scripts/`. They correct one reason in the ledger and the documents, the title of one scenario, and the planning records, and they raise the version to 0.25.0. So the results of `279197a` still hold for the code, and this run checked the changes.

## Goal Achievement

### Observable Truths

Truths 1 to 5 are the success criteria of ROADMAP.md as they stand now. The truths of plans 04-01 to 04-09 are read as D-CPL-08, D-CPL-09, and D-CPL-10 amend them. Truths 16 to 19 come from plan 04-10 and its review.

| #  | Truth | Status | Evidence |
| -- | ----- | ------ | -------- |
| 1  | A skill or a command with `opus` or `sonnet` runs on 5.6 when the session's provider has it, or when that provider has no model of the family and another one with a key has it. An agent that a `subagent` call or a fork starts does the same, but keeps the session's model of that family. `subagents.defaultProvider` takes the place of the session's provider (criterion 1) | VERIFIED | Skill, command, and agent scenarios pass. With Pi's own catalog, `anthropic` gives Opus 5.6 and Sonnet 5.6. My probes cover `defaultProvider` |
| 2  | An agent that a `subagent` call or a fork starts runs on a model of its family that is available at that moment, else on the session's model with one warning. A workflow, `/run`, and another extension give it no model from its file (criterion 2) | VERIFIED | Scenarios and real children pass for a single call, `tasks`, a chain, a call that a child makes, and a fork. The conformance test shows that the other starts get no model. The maintainer accepted that limit (D-CPL-10) |
| 3  | A `PostModelSwitch` matcher with `claude-opus-5-6` or `claude-sonnet-5-6` runs for that model only, with no matcher mismatch at install (criterion 3) | VERIFIED | Both scenarios pass |
| 4  | With `CLAUDE_CODE_SUBAGENT_MODEL` set, a fork and a plugin's agent that a `subagent` call starts run on that model wherever Claude Code lets the variable decide. It reaches no other start and no agent that no plugin installed (criterion 4) | VERIFIED | Scenarios and real children pass. The criterion now names both limits of D-CPL-09, so the override of the last report is gone |
| 5  | An agent that a `subagent` call or a fork starts runs on the model of its frontmatter with no flag, when Pi has that model and a key for it (criterion 5) | VERIFIED | The scenarios install with no flag |
| 6  | A step to another version stays in the family and writes a debug line. A full id takes a newer version only on the session's provider, after the older ones (04-01, amended) | VERIFIED | Scenarios and the tests of `claude-model.ts` pass |
| 7  | A text source without `./` is refused, and no git host is asked (04-02) | VERIFIED | Code unchanged since the last report |
| 8  | A hook and a `!` command get no token and no `OTEL_` variable, and keep the others (04-02) | VERIFIED | Code unchanged since the last report |
| 9  | Path rules of `if` and `disallowed-tools` match as planned (04-03) | VERIFIED | Code unchanged since the last report |
| 10 | Each `subagent` call that starts a plugin agent on a Claude model carries the real `provider/id`, from the main session and from a child, and stays inside an enforced scope (04-04 and 04-07, as 04-10 replaces them) | VERIFIED | 11 of 11 conformance tests with real children pass. My 6,000 random cases have no fault |
| 11 | Hooks see each call as the model wrote it, and `resolvedModel` is the real model (04-05, 04-09, 04-10) | VERIFIED | Five scenarios of `agent-tool.feature` pass |
| 12 | A fork runs on the agent's model, a workflow step on a plugin agent still starts, and a load changes no agent file (04-06, amended) | VERIFIED | Fork scenarios, three workflow scenarios, and "Reloading pi keeps the file of an agent of an earlier release" pass |
| 13 | A model that cannot run gives the conversation's model with one warning (04-07) | VERIFIED | Scenarios pass for an agent, a fork, and the variable |
| 14 | `--map-model` is accepted and has no effect (04-08) | VERIFIED | Scenario passes |
| 15 | The variable stands after the call, the user's settings, and the agent file (04-09) | VERIFIED | Scenarios and unit tests pass |
| 16 | The extension registers no model in Pi, and no agent file names one of ours (04-10) | VERIFIED | No `registerVirtualModel` or `registerProvider` call and no `claude-plugins/` id in the code. A scenario with pi-subagents and the workflow engine reads Pi's list and finds only the user's models |
| 17 | No Claude name selects a model of another maker. A user with only OpenAI models gets the session's model with one warning (04-10) | VERIFIED | Scenario passes. My probe tried nine names against four OpenAI models |
| 18 | The user's settings and own agents win: `agentOverrides`, `defaultProvider`, `modelScope`, and an own agent file of the same name (04-10, CR-01, CR-02) | VERIFIED | Two scenarios, 56 comparisons with pi-subagents 0.91.0, one test with real children, and my probes |
| 19 | An agent of an earlier release behaves as the pages say, also with `gpt-5` (04-10, WR-02) | VERIFIED | The real code of 0.24.0 (`3752b06`) wrote the agents, and the code of this commit read them. See below |

**Score:** 19/19 truths verified (0 present, behavior-unverified)

### The fixes of the review

| Finding | What I tried | Result |
| ------- | ------------ | ------ |
| CR-01 | `defaultProvider: corp` with a session on `openai`, with a session on another Opus, in other letter case, `false` in an override, project against user, and a provider with no model of the family | The preferred provider wins. `false` brings the session's provider back. With no model of the family there, the choice goes on by the usual order |
| CR-02 | An own file `demo:reviewer` in the project and in `~/.agents`, in a trusted and an untrusted project, with `agentScope: user`, and with the variable set | The call stays as it is when pi-subagents runs the user's file, also with the variable. In an untrusted project the plugin's agent runs and gets its model |
| WR-02 | Agents that 0.24.0 installed with `--map-model` and without | `opus` gets the newest Opus at the next call, although its file says `claude-opus-5-5`. `gpt-5`, `openai/gpt-5.5`, and every agent without the flag stay as they were, with no warning. The text on which the fix depends is the same as in 0.24.0 |
| WR-03 | Two entries for one agent on one real model, with different and with equal tasks | Different tasks: each launch gets its own text back, also "no model". Equal or changed tasks: the real model stays, as the page about hooks says |

### Is a check with a real key still needed?

No. The model id reaches the provider's request in the conformance tests, where real children talk to a server on this machine. With the catalog that Pi 1.11.0 ships, `opus` on `anthropic` is `anthropic/claude-opus-5-6`. What is left is Pi's own request to Anthropic. The look of `/model` needs no check either, because the extension adds nothing to it.

### Starts that get no model

A pi-subagents workflow, a step of the workflow engine, `/run`, and a request of another extension give an agent no model from its file. The agent then runs on the session's model or on `subagents.defaultModel`, and an engine step runs on the engine's `medium` model or on Pi's default model. This follows from the removal of our entries in `/model`.

The maintainer accepted it on 2026-12-27 and chose to wait until pi-subagents or the workflow engine supports it. D-CPL-10 records the decision. BACKLOG AGENTSTARTMODEL-01 holds the trigger and says which ledger rows and documents to change then.

### Required Artifacts and Key Links

Plans 04-01, 04-02, 04-03, 04-07, and 04-08 pass every declared check. In 04-04, 04-05, 04-06, and 04-09, seven artifacts and six links fail. Each names something that plan 04-10 removed on purpose: `virtual-models.ts`, `subagent-default.ts`, `agentModelOf`, `physicalModels`, `PI_CLAUDE_MARKETPLACE_AGENT_MODELS`, the old name of the slot, or an id of `claude-plugins`. Plan 04-10 declares no artifacts or links, so I checked its wiring by hand:

| From | To | Status | Details |
| ---- | -- | ------ | ------- |
| `index.ts` | `edge/agent-model.ts` | WIRED | Two handlers before the hooks, and one after the hooks and the limits |
| `child-hooks.ts` | `shared/agent-model-slot.ts` | WIRED | A nested start gets its model in the conformance test |
| `agent-start.ts` | `agent-file.ts`, `installed-agent.ts`, `model-scope.ts` | WIRED | The probes reach each of them |
| `run-fork.ts` | `agent-start.ts` | WIRED | Fork scenarios pass |

### Behavioral Spot-Checks

My runs had no `AWS_*`, `ANTHROPIC_*`, or `OPENAI_*` variable.

| Behavior | Command | Result | Status |
| -------- | ------- | ------ | ------ |
| Unit tests of the model code | `node --test` on 11 files | 464 of 464 | PASS |
| Real children, and the choice of the agent file | `node --test` on `agent-model-conformance` and `agent-file-conformance` | 67 of 67 | PASS |
| Agents, workflow steps, agent files | 28 focused scenarios, `adapter` profile | 28 of 28 | PASS |
| Skills, commands, forks, hooks | 39 focused scenarios, `adapter` profile | 39 of 39 | PASS |
| The choice against its rules | own probe, 6,000 random cases of models, provider, scope, and session | 0 faults | PASS |
| Upgrade from 0.24.0 | own probe, 12 agents | as documented | PASS |
| The renamed scenario of `agent-steps.feature`, on `5172f32` | one focused scenario, `adapter` profile | 1 of 1 | PASS |
| Ledger and feature gates, on `5172f32` | `npm run check:parity`, `npm run check:features` | exit 0 | PASS |

The full check ran beside this one, and I read its logs. On `279197a`, ESLint crashed with a segmentation fault in the first run and passed in the second.

| Part of `npm run check` | Result | Log |
| ----------------------- | ------ | --- |
| Type check, workflow lint, fallow, format, pairing, feature, and parity gates | passed | `m11.log`, on `279197a` |
| ESLint, `test:unpaired`, `test:integration`, `test:coverage:direct:all` | exit 0 each | `r11.log`. It names the trees of `extensions/` and `test/`, which are the ones of `279197a` and of `5172f32` |
| Behavioral suite | 3,750 scenarios with `adapter` and 285 with `builtin`, all passed | `c11.log`, on `279197a` |

I saw no full run on `5172f32` itself. Its difference to `279197a` is text, one scenario title, and the version number.

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
| ----------- | ----------- | ----------- | ------ | -------- |
| PMDL-01 | 04-01, 04-04 to 04-07, 04-10 | Aliases select Claude Code's models, and an agent's family is chosen when a `subagent` call or a fork starts it | SATISFIED | Truths 1, 2, 10. Limit: D-CPL-10 |
| PMDL-02 | 04-01 | A matcher knows every model name of 2.1.358 | SATISFIED | Truth 3 |
| PMDL-03 | 04-09, 04-10 | The variable selects the model of forks and of plugin agents as in Claude Code | SATISFIED | Truth 4. Limits: D-CPL-09 |
| PMDL-04 | 04-06, 04-08, 04-10 | An agent that a `subagent` call or a fork starts runs on the model of its file with no flag | SATISFIED | Truth 5. Limit: D-CPL-10 |

The replacement texts of the last report stand in ROADMAP.md and REQUIREMENTS.md. They now also cite D-CPL-10. The four boxes in REQUIREMENTS.md are still open, which fits the open item below.

### Judgment Prohibitions

These verdicts are mine and not authoritative. The maintainer has not answered them yet. Each is flagged `unverified-prohibition -- human review recommended`.

| Plan | Prohibition (short) | Verdict | Evidence |
| ---- | ------------------- | ------- | -------- |
| 04-01 | No skill on another family without the warning | Held | The versions to try come from one family |
| 04-01 | A switch to a model with no Claude Code name still runs a hook with no matcher | Held | The recorded exception is gone with our models |
| 04-02 | No git, ssh, or download for a refused source | Held | Unchanged |
| 04-02 | No change of `process.env` | Held | Unchanged |
| 04-03 | No call let through that the same rule refused before | Held, one recorded exception | A rule that starts with `!` or `#` matches nothing (D-CPL4-09) |
| 04-03 | No plugin pattern turned into a regular expression | Held | Unchanged |
| 04-04 | No virtual model in the factory of a main Pi | No object any more | No virtual model exists |
| 04-04 | No agent file changed by that plan | Held | History |
| 04-05 | No `claude-plugins` id shown to a hook, and none started on | Held, now without the narrowing | No such id exists |
| 04-06 | No agent file or index row changed at a load | Held | Scenario passes |
| 04-07 | A call is never refused, and only its model changes | Held | The handler catches each failure and sets one field |
| 04-07 | No model written over a real model of the call or of the user's override | Held | Probes: such a call gets nothing from us |
| 04-08 | The flag is not refused and prints nothing | Held | Scenario passes |
| 04-08 | The flag stays in the usage lines | Held | `install.ts` and `update.ts` |
| 04-09 | No file written because of the variable, and no win over the user's override | Held | The override is read first |
| 04-09 | No raw text of the variable in a call | Held | Only a real model or `inherit` is written |
| 04-10 | No virtual model, and no `claude-plugins/` in a file, a call, a variable, or a slot | Held | Search of the code, and the scenario of truth 16 |
| 04-10 | No Claude name selects a model of another maker | Held | Truth 17, and the random cases |

### Agreement of the documents

The ledger rows, their pages, README.md, README.es.md, CHANGELOG.md, the requirements document, and the codebase documents agree with the code about the models. The points of the last report:

| ID | State | What I checked |
| -- | ----- | -------------- |
| W1 | Fixed | The ledger, its pages, `docs/env-vars.md`, and D-CPL4-09 now say that pi-subagents and the workflow engine offer no documented way to set the model of such a start. The old sentence stands only in the plan and the summary of 04-09, which are history |
| W2 | Fixed | `04-VALIDATION.md` says that plan 04-10 removed the virtual models, and names the tests that hold the behavior now. All of them exist. Both manual checks are gone |
| W3 | Closed | See the logs above |
| I1 | Fixed | The title now says "Pi's default model" |
| I2 | Info, open | `04-CONTEXT.md` still gives virtual models as the route. D-CPL-08 replaces it |
| I3 | Info, open | The backlog entry SLOTTRUST-01 holds IN-01 of the review. It affects only a program with several open Pi sessions |
| I4 | Info, new | The two limits in `parity/agents.json` (lines 302 and 747) give D-CPL-08 as their reason. D-CPL-10 is now the closer one. Both are locked decisions, so nothing is wrong |

### Anti-Patterns Found

None. No `TBD`, `FIXME`, or `XXX` stands in a file that the phase changed, and the rework adds no skipped or focused test.

### Advisory (New Scope, Unevidenced)

None.

### Human Verification Required

1. **The judgment prohibitions.** Accept the 18 verdicts above, or name the ones to read again. With a yes, no item is left and the phase passes.

### Gaps Summary

No gaps.

---

_Verified: 2026-12-27T17:32:38Z_
_Verifier: Claude (gsd-verifier)_

`04-SECURITY.md` and `04-VALIDATION.md` are not in `covered_files`, because they are records about the phase and not evidence for a truth.
