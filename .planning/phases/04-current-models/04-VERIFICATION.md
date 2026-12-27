---
phase: 04-current-models
verified: 2026-12-27T10:44:32Z
status: gaps_found
score: 13/15 must-haves verified
behavior_unverified: 0
overrides_applied: 0
covered_files:
  - ".agents/skills/claude-tui-alignment/references/pi-differences.md"
  - ".fallowrc.json"
  - ".github/workflows/ci.yml"
  - ".planning/codebase/ARCHITECTURE.md"
  - ".planning/codebase/STACK.md"
  - ".planning/codebase/STRUCTURE.md"
  - ".planning/phases/02-every-row-and-the-corrected-documents/02-MAINTAINER-LIST.md"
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
  - ".planning/phases/04-current-models/04-CONTEXT.md"
  - ".planning/phases/04-current-models/04-RESEARCH.md"
  - ".planning/phases/04-current-models/04-REVIEW-DISPOSITION.md"
  - ".planning/phases/04-current-models/04-REVIEW.md"
  - ".planning/phases/04-current-models/04-SECURITY.md"
  - ".planning/phases/04-current-models/04-VALIDATION.md"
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
  - "extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts"
  - "extensions/pi-claude-marketplace/orchestrators/agent-models/changed-calls.ts"
  - "extensions/pi-claude-marketplace/orchestrators/agent-models/child-models.ts"
  - "extensions/pi-claude-marketplace/orchestrators/agent-models/installed-agent.ts"
  - "extensions/pi-claude-marketplace/orchestrators/agent-models/installed-models.ts"
  - "extensions/pi-claude-marketplace/orchestrators/agent-models/scope-settings.ts"
  - "extensions/pi-claude-marketplace/orchestrators/agent-models/subagent-default.ts"
  - "extensions/pi-claude-marketplace/orchestrators/agent-models/virtual-models.ts"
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
  - "features/step_definitions/skill/fork.steps.ts"
  - "features/support/world.ts"
  - "features/workflow/agent-steps.feature"
  - "parity/agents.json"
  - "parity/hook-handlers.json"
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
  - "test/integration/agent-model-conformance.test.ts"
  - "test/integration/agents-adapter-grant-conformance.test.ts"
  - "test/integration/agents-builtin-grant-conformance.test.ts"
  - "test/integration/pi-subagents-child-launch-conformance.test.ts"
  - "test/integration/workflow-engine-agent-registry.test.ts"
  - "test/orchestrators/agent-models/agent-start.test.ts"
  - "test/orchestrators/agent-models/changed-calls.test.ts"
  - "test/orchestrators/agent-models/child-models.test.ts"
  - "test/orchestrators/agent-models/installed-agent.test.ts"
  - "test/orchestrators/agent-models/installed-models.test.ts"
  - "test/orchestrators/agent-models/scope-settings.test.ts"
  - "test/orchestrators/agent-models/subagent-default.test.ts"
  - "test/orchestrators/agent-models/virtual-models.test.ts"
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
covered_digest: "v4:sha256:db4b5febc297687b09f14ee47cb35a02ab332e718ceb5b7ed1d5a79725377fc7"
gaps:
  - truth: "A hook input names a real model, and no hook sees an id of claude-plugins (plan 04-05 truth and prohibition, D-CPL4-09)"
    status: failed
    reason: "A PostToolUse hook on an Agent call gets tool_response.resolvedModel \"claude-plugins/opus\" when a plugin agent runs on the model of its own file. This is the default path: no modelScope, and children that know the models of agents."
    artifacts:
      - path: "extensions/pi-claude-marketplace/bridges/hooks/tool-result-agent.ts"
        issue: "resolvedModel is the result's `model` field as pi-subagents reports it (line 42), with no step to the real model"
      - path: "features/hook/agent-tool.feature"
        issue: "Its two resolvedModel cases use an agent with no model and the CLAUDE_CODE_SUBAGENT_MODEL path, which writes a real model into the call. No scenario covers an agent whose file names a model"
      - path: "docs/hooks-compatibility.md"
        issue: "The table of the Agent response lists resolvedModel as sent, and no limit names the virtual id"
    missing:
      - "resolvedModel holds the real provider/id that ran the child, or the field is left out when the id is one of claude-plugins (D-RG4-03 leaves out a field with no source)"
      - "A scenario with a plugin agent that names a model and a PostToolUse hook, which fails today"
human_verification:
  - test: "Install a plugin with an agent, open /model in a real terminal, and read the entries of claude-plugins"
    expected: "Each entry has a name that a user understands, such as `Agent model opus`, as docs/agents-compatibility.md describes"
    why_human: "A scenario checks the model of a call and not how a list looks (04-VALIDATION.md)"
  - test: "With an Anthropic key, start Pi, run a plugin agent with `model: opus` from a session that is not on an Opus model, and read the model in the usage that pi-subagents shows. Then ask the provider's console or the answer's model field which model ran"
    expected: "Claude Opus 5.6 ran. The usage row of pi-subagents shows claude-plugins/opus, so the real model must be read from the session file or the console"
    why_human: "The tests use a scripted provider. No real model call was made"
  - test: "Accept or reject D-CPL4-02 and the reworded success criterion 1: the session's provider comes first, also with an older version"
    expected: "A yes, or `newest version wins again`. Note the full-id case of finding W1, which the decision row and two pages do not say"
    why_human: "The criterion was reworded after the security audit without the maintainer. It decides which provider gets a prompt"
  - test: "Accept or reject limit 1 of success criterion 4: a child of a pi-subagents workflow, /run, a request of another extension, and a step of the workflow engine do not take CLAUDE_CODE_SUBAGENT_MODEL"
    expected: "A yes, or the alternative: agent files that name no model get a virtual model that reads the variable, which switches off subagents.defaultModel for them"
    why_human: "In Claude Code the variable decides for a workflow agent. The alternative has a price that only the maintainer can weigh"
  - test: "Accept or reject limit 2 of success criterion 4: the user's own agents and those that pi-subagents brings do not take the variable"
    expected: "A yes, or the variable also written into a `subagent` call for those agents"
    why_human: "This is a choice and no gap of Pi. In Claude Code the variable changes every subagent"
  - test: "Accept the verdicts on the 15 judgment prohibitions that held. unverified-prohibition -- human review recommended"
    expected: "A yes, or the prohibitions to look at again. Look first at the two that held with a recorded exception (04-01 second, 04-03 first)"
    why_human: "Autonomous verdicts on judgment prohibitions are not authoritative"
---

# Phase 4: Current Models Verification Report

**Phase Goal:** A skill, a command, an agent, and a hook matcher that name a Claude model mean the same model as in Claude Code 2.1.358.
**Verified:** 2026-12-27T10:44:32Z at commit `7fef193`
**Status:** gaps_found
**Re-verification:** No, initial verification

The choice of a model works: the roadmap criteria hold in code, in scenarios, and with real subagents, apart from the two limits of criterion 4. One must-have of plan 04-05 does not hold. A hook is told that an agent ran on `claude-plugins/opus`, which is no Claude model. The phase introduced this: before it, an agent file named no virtual model. The fix is small. No requirement text (PMDL-01 to PMDL-04) is broken by it.

## Goal Achievement

### Observable Truths

| #  | Truth | Status | Evidence |
| -- | ----- | ------ | -------- |
| 1  | A skill, a command, or an agent with `opus` or `sonnet` runs on 5.6 when the session's provider has it, or when that provider has no model of the family and another one with a key has it (criterion 1, as reworded) | VERIFIED | `resolveClaudeModel` tries every version on the session's provider first. Skill, command, and agent scenarios pass. With the table put back to 5.5, 6 of 7 scenarios fail. See "Criterion 1" below |
| 2  | An agent whose model names a family runs on a model of that family that is available when the run starts, without a new install (criterion 2) | VERIFIED | The agent file holds `claude-plugins/<word>`. The scenario adds the 5.6 models after the install and passes. With the model line taken out of the converter, both agent scenarios fail. 14 of 14 tests with real children pass |
| 3  | A `PostModelSwitch` matcher with `claude-opus-5-6` or `claude-sonnet-5-6` runs for that model only, with no matcher mismatch at install (criterion 3) | VERIFIED | The table holds 30 names. 4 scenarios pass, and all 4 fail without the two names |
| 4  | With `CLAUDE_CODE_SUBAGENT_MODEL` set, a subagent runs on that model wherever Claude Code lets the variable decide (criterion 4) | ? UNCERTAIN | Holds for a `subagent` call, `tasks`, a chain, a call of a child, and a fork of a plugin agent: with the variable ignored, 8 of 11 scenarios fail. It does not hold for workflow children, `/run`, RPC, the workflow engine, and agents that no plugin installed. Needs the maintainer, see "Criterion 4" |
| 5  | An agent runs on the model of its frontmatter with no flag (criterion 5) | VERIFIED | The install of the agent scenario has no flag, and the flag scenario shows no change. D-CPL4-01 waits for the maintainer's review, which the first branch of the criterion does not need |
| 6  | A step to an older version stays in the family, never goes up for a full id (Opus 4.0 and 4.1 apart), and writes a debug line (04-01) | VERIFIED | `domain/claude-model.ts`, unit tests pass |
| 7  | A text source without `./` is refused, and no git host is asked (04-02) | VERIFIED | `parseEntrySource` and its readers, unit tests, the full scenario run of `8717e73`, and the audit's trials (T-04-05, T-04-06) |
| 8  | A hook and a `!` command get no token and no `OTEL_` variable, and keep the others (04-02) | VERIFIED | `withoutRemovedVariables` returns a copy. Unit tests pass, scenarios in the full run |
| 9  | Path rules of `if` and `disallowed-tools` match as planned (04-03) | VERIFIED | Unit table passes. My comparison of the old and the new matcher over 63 patterns found no lost refusal except rules that start with `!` or `#` |
| 10 | Every way to start a subagent reaches the router, the router stays inside an enforced scope, and Pi never starts on one of our models by itself (04-04) | VERIFIED | `test/integration/agent-model-conformance.test.ts`, 14 of 14, run by me |
| 11 | Skills, commands, and hooks choose among real models only, and a hook input names a real model (04-05) | FAILED | The choice is right. A hook input is not: `resolvedModel` of an `Agent` response is `claude-plugins/opus`. See Gaps |
| 12 | A fork and a workflow step run on the agent's model, and a load changes no agent file (04-06) | VERIFIED | Scenarios in the full run, the workflow step also in the conformance tests |
| 13 | A model that cannot run gives the conversation's model with one warning, and a call under a scope holds an allowed real model (04-07) | VERIFIED | The warning scenarios pass in my run. Conformance test "a call starts an agent on the real model that the user's subagents.modelScope allows" |
| 14 | `--map-model` is accepted and has no effect (04-08) | VERIFIED | `edge/flag-catalog.ts`, scenario passes |
| 15 | The variable stands after the call, the user's settings, and the agent file, and hooks see the call as written (04-09) | VERIFIED | `subagent-default.ts`, `agent-start.ts` (`isOpen`), scenarios |

**Score:** 13/15 truths verified (0 present, behavior-unverified)

### The Gap

I added one scenario to a scratch copy: the plugin agent `reviewer` has `model: opus`, Pi offers `claude-opus-5-6`, and a `PostToolUse` hook records its input. The child ran, and the hook got:

```json
{"status":"completed", "agentType":"demo:reviewer", "resolvedModel":"claude-plugins/opus"}
```

(shortened). Claude Code sends the id of the model that ran. A hook that logs cost or guards a model reads a name that stands for nothing. `04-SECURITY.md` closed T-04-37 ("a guard hook that sees `claude-plugins/opus`") from the session's model and the model switch only. The same holds for a `provider/id` or a full id in an agent file, because each gets a `claude-plugins` id. A background launch sends no `resolvedModel`, so it is not affected. I did not check the raw response of a call with several agents. The scenario is at `/tmp/claude-0/s/516178347256/scratchpad/ph4/verify/probe-resolved-model.feature`.

No later phase covers it. PHIO-02 (Phase 8) names `resolvedModel` of a background launch only.

### Criterion 1

The roadmap was reworded in `cd0b29e`. The first words were "when Pi has that model and a key for it". The difference: a session on Bedrock or Copilot with an Anthropic key now gets Opus 5.5 of its own provider and not Opus 5.6 elsewhere. This agrees with the goal, because Claude Code works with one provider and steps down inside it. It still needs the maintainer's yes.

A second difference from both wordings: an agent with `model: opus` in a session on Opus 5.5 runs on Opus 5.5, also when the provider has 5.6 (D-CPL4-03). I reproduced it with `resolveAgentModel`. `04-RESEARCH.md` Q1 records that Claude Code does the same, so the goal holds and the criterion's words are too broad. A skill and a command get 5.6.

### Criterion 4

Both limits are named in the ledger row `env.var.CLAUDE_CODE_SUBAGENT_MODEL`, in D-CPL4-09, and in the documents. Both need the maintainer:

- **Limit 1 (starts that no call makes).** The reason given is that no extension can set the model of such a start. I did not test that claim. The plan chose not to take the other route, which writes a model into each agent file that names none. So part of this limit is a choice.
- **Limit 2 (agents that no plugin installed).** This is a choice only. `agent-start.ts` skips the variable when the agent is not installed by a plugin.

To accept both as they stand, add to the frontmatter:

```yaml
overrides:
  - must_have: "With CLAUDE_CODE_SUBAGENT_MODEL set, a subagent runs on that model wherever Claude Code lets the variable decide"
    reason: "Workflow children, /run, RPC, the workflow engine, and agents that no plugin installed keep their model (D-CPL4-09)"
    accepted_by: "{name}"
    accepted_at: "{ISO timestamp}"
```

### Required Artifacts and Key Links

`verify.artifacts` passes 31 of 31 and `verify.key-links` 25 of 25 over the nine plans. The models are wired from the agent file to the router: `bridges/agents/convert.ts` writes the id, `virtual-models.ts` registers and routes it, `child-hooks.ts` and `index.ts` register it in each process.

### Behavioral Spot-Checks

`npm run check:merge` and `npm run test:cucumber` (3,745 and 285 scenarios) passed on `8717e73`, as their logs say. `git diff 8717e73 HEAD` changes files under `.planning/` only. My own runs used no `AWS_*` or `ANTHROPIC_*` variable.

| Behavior | Command | Result | Status |
| -------- | ------- | ------ | ------ |
| Model, agent, path rule, source, and environment units | `node --test` on 17 test files | exit 0 | PASS |
| Real subagents on the loopback provider | `node --test test/integration/agent-model-conformance.test.ts` | 14 of 14 | PASS |
| Criteria scenarios | `scripts/cucumber.mjs --profile adapter --name ...` | 34 of 34 | PASS |
| Table back to 5.5 | planted fault in a scratch copy | 6 of 7 red | PASS |
| The two new names removed | planted fault | 4 of 4 red | PASS |
| The variable ignored | planted fault | 8 of 11 red | PASS |
| No model line in the agent file | planted fault | 2 of 2 red | PASS |
| Old order of the providers | planted fault | 2 of 2 red | PASS |
| Hook input of an agent on its own model | added scenario in a scratch copy | `resolvedModel: claude-plugins/opus` | FAIL |
| Parity gate | `npm run check:parity` | exit 0 | PASS |

No probe scripts are declared for this phase.

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
| ----------- | ----------- | ----------- | ------ | -------- |
| PMDL-01 | 04-01, 04-04 to 04-07 | Aliases select Claude Code's models, a family is chosen at the run, a call takes the aliases | SATISFIED | Truths 1, 2, 10, 13 |
| PMDL-02 | 04-01 | A matcher knows every model name of 2.1.358 | SATISFIED | Truth 3 |
| PMDL-03 | 04-09 | The variable selects the model of subagents as in Claude Code | NEEDS HUMAN | Truth 4. The row is shipped with two limits that name PLDG-09 |
| PMDL-04 | 04-06, 04-08 | An agent runs on the model of its file with no flag | SATISFIED | Truth 5. D-CPL4-01 waits for review |

`BAREPLUGINSRC-01` and `PATHRULE-01` of the backlog (plans 04-02 and 04-03) are done: truths 7 and 9. No requirement of Phase 4 is without a plan.

### Test Quality Audit

No change of the phase adds a skipped or focused test. The one skip in the changed test files (`FIFO_SKIP` in `reinstall-flow.test.ts`) depends on the platform and holds no requirement of this phase. The path rule table takes its expected values from runs of Claude Code that `04-RESEARCH.md` records, which I did not repeat.

### Judgment Prohibitions

These verdicts are mine and not authoritative. Each is flagged `unverified-prohibition -- human review recommended`.

| Plan | Prohibition (short) | Verdict | Evidence |
| ---- | ------------------- | ------- | -------- |
| 04-01 | No skill on another family without the warning | Held | `otherVersions` filters on the family |
| 04-01 | A switch to a model with no Claude Code name still runs a hook with no matcher | Held, one recorded exception | Scenario in the full run. A switch to a `claude-plugins` model that no model can run starts no hook (D-CPL4-09, `model-switch.ts`) |
| 04-02 | No git, ssh, or download for a refused source | Held | Audit trials and scenario |
| 04-02 | No change of `process.env` | Held | The filter returns a new object |
| 04-03 | No call let through that the same rule refused before | Held, one exception | A rule `!x.ts` or `#x` refused the file of that literal name before and refuses nothing now. D-CPL4-09 records that such a rule matches nothing |
| 04-03 | No plugin pattern turned into a regular expression | Held | The token matcher in `glob.ts` |
| 04-04 | No virtual model in the factory of a main Pi | Held | `follow` registers only with another key, audit T-04-20 |
| 04-04 | No agent file changed by this plan | Held | `convert.ts` first changes in the commit of plan 04-06 |
| 04-05 | No `claude-plugins` id shown to a hook, and none started on | **Violated** | See The Gap. The second half holds |
| 04-06 | No agent file or index row changed at a load | Held | Scenario "Reloading pi keeps the file of an agent of an earlier release" |
| 04-07 | A call is never refused, and only its model changes | Held | `guarded` handlers, one field written |
| 04-07 | No model written over another model or a user override | Held | `wantedModel` and `configuredModel` return `real` |
| 04-08 | The flag is not refused and prints nothing | Held | Scenario |
| 04-08 | The flag stays in the usage lines | Held | `install.ts` and `update.ts` |
| 04-09 | No file written because of the variable, and no win over the user's override | Held | `isOpen` asks the override first |
| 04-09 | No raw text of the variable in a call | Held | Only a registry model or `inherit` is returned |

### Decision Coverage

All 9 trackable decisions of `04-CONTEXT.md` appear in the shipped artifacts (9/9).

### Findings That Are Not Gaps

| ID | Severity | Finding |
| -- | -------- | ------- |
| W1 | Warning | A full id goes to another provider when the session's provider has only newer versions of the family. D-CPL4-02, `docs/skills-commands-compatibility.md` (the names), `docs/hooks-compatibility.md`, and the note of the skill alias row say that another provider counts only with no model of the family. `docs/agents-compatibility.md` names the case. With the catalog of Pi 1.11.0, a session on `anthropic` with an `OPENROUTER_API_KEY` in the shell runs `model: claude-sonnet-4-5` on OpenRouter with no notice. With the Anthropic key only, the same value gives `no-key` |
| I1 | Info | `ROADMAP.md` still shows `0/9 plans executed`, and PMDL-01 to PMDL-04 are Pending in `REQUIREMENTS.md`. Closing the phase updates them |

### Anti-Patterns Found

None. No `TBD`, `FIXME`, or `XXX` stands in a file that the phase changed.

### Human Verification Required

1. **The `/model` list.** Install a plugin with an agent and read the `claude-plugins` entries. Expected: names a user understands.
2. **A real key.** Run an agent with `model: opus` from a session that is not on an Opus model. Expected: Claude Opus 5.6 ran.
3. **The order of the providers** (D-CPL4-02, reworded criterion 1), with finding W1. Expected: a yes, or the newest version wins again.
4. **Limit 1 of criterion 4** (workflow children, `/run`, RPC, the engine). Expected: a yes, or the other route.
5. **Limit 2 of criterion 4** (agents that no plugin installed). Expected: a yes, or the variable also for them.
6. **The 15 judgment prohibitions that held.** Expected: a yes, or the ones to read again.

Items 1 and 2 are the manual checks of `04-VALIDATION.md`. Items 3 to 5 are decisions that can wait for the maintainer's collected review.

### Gaps Summary

One gap: `tool_response.resolvedModel` of an `Agent` call carries the virtual id of this extension. It needs the real model or no field, and a scenario.

---

_Verified: 2026-12-27T10:44:32Z_
_Verifier: Claude (gsd-verifier)_
