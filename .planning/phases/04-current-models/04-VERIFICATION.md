---
phase: 04-current-models
verified: 2026-12-27T12:17:30Z
status: human_needed
score: 14/15 must-haves verified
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
covered_digest: "v4:sha256:d51710c522c9f8daa0f85a12494eb879358a3bb3cf293deae5dcb7aebf1e7ed7"
re_verification:
  previous_status: gaps_found
  previous_score: 13/15
  gaps_closed:
    - "A hook input names a real model (plan 04-05): tool_response.resolvedModel and tool_input.model of an Agent call hold no model of claude-plugins (8fb300b)"
  gaps_remaining: []
  regressions: []
human_verification:
  - test: "Install a plugin with an agent, open /model in a real terminal, and read the entries of claude-plugins"
    expected: "Each entry has a name that a user understands, such as `Agent model opus`, as docs/agents-compatibility.md describes"
    why_human: "A scenario checks the model of a call and not how a list looks (04-VALIDATION.md)"
  - test: "With an Anthropic key, run a plugin agent with `model: opus` from a session that is not on an Opus model, and find the model that ran"
    expected: "Claude Opus 5.6 ran. 04-RESEARCH.md says that the usage of pi-subagents names claude-plugins/opus. If it does, read the model from the child's session file or the provider's console"
    why_human: "The tests use a scripted provider. No real model call was made"
  - test: "Accept or reject D-CPL4-02 and the reworded success criterion 1: the session's provider comes first, also with an older version, and for a full id also with a newer one"
    expected: "A yes, or `the named or newest version at another provider wins again`"
    why_human: "Both were settled after the security audit and the first verification without the maintainer. They decide which provider gets a prompt and which version runs"
  - test: "Accept or reject limit 1 of success criterion 4: a child of a pi-subagents workflow, /run, a request of another extension, and a step of the workflow engine do not take CLAUDE_CODE_SUBAGENT_MODEL"
    expected: "A yes, or the alternative: agent files that name no model get a virtual model that reads the variable, which switches off subagents.defaultModel for them"
    why_human: "In Claude Code the variable decides for a workflow agent. The alternative has a price that only the maintainer can weigh"
  - test: "Accept or reject limit 2 of success criterion 4: the user's own agents and those that pi-subagents brings do not take the variable"
    expected: "A yes, or the variable also written into a `subagent` call for those agents"
    why_human: "This is a choice and no gap of Pi. In Claude Code the variable changes every subagent"
  - test: "Accept the verdicts on the 16 judgment prohibitions, first the narrowed one of plan 04-05: a hook on another tool of pi-subagents still reads `claude-plugins/...`. unverified-prohibition -- human review recommended"
    expected: "A yes, or the prohibitions to look at again. Then 04-01 second and 04-03 first, which hold with a recorded exception"
    why_human: "Autonomous verdicts on judgment prohibitions are not authoritative. D-CPL4-09 narrowed the 04-05 prohibition after the first verification"
---

# Phase 4: Current Models Verification Report

**Phase Goal:** A skill, a command, an agent, and a hook matcher that name a Claude model mean the same model as in Claude Code 2.1.358.
**Verified:** 2026-12-27T12:17:30Z at commit `a2c97c9`
**Status:** human_needed
**Re-verification:** Yes, after gap closure

The gap of the first run is closed. No gap is left, and nothing that I checked again regressed. What remains needs a person: two manual checks, three decisions, and the verdicts on the judgment prohibitions.

## Goal Achievement

### Observable Truths

| #  | Truth | Status | Evidence |
| -- | ----- | ------ | -------- |
| 1  | A skill, a command, or an agent with `opus` or `sonnet` runs on 5.6 when the session's provider has it, or when that provider has no model of the family and another one with a key has it (criterion 1, as reworded) | VERIFIED | Words take no newer step, so `b94ddd9` does not change this. Skill, command, and agent scenarios pass. See "Criterion 1" |
| 2  | An agent whose model names a family runs on a model of that family that is available when the run starts, without a new install (criterion 2) | VERIFIED | The agent file holds `claude-plugins/<word>`. The scenario passes, and 14 of 14 tests with real children pass |
| 3  | A `PostModelSwitch` matcher with `claude-opus-5-6` or `claude-sonnet-5-6` runs for that model only, with no matcher mismatch at install (criterion 3) | VERIFIED | The table is unchanged, and its scenarios pass |
| 4  | With `CLAUDE_CODE_SUBAGENT_MODEL` set, a subagent runs on that model wherever Claude Code lets the variable decide (criterion 4) | ? UNCERTAIN | Holds for a `subagent` call, `tasks`, a chain, a call of a child, and a fork of a plugin agent. It does not hold for workflow children, `/run`, RPC, the workflow engine, and agents that no plugin installed. Needs the maintainer, see "Criterion 4" |
| 5  | An agent runs on the model of its frontmatter with no flag (criterion 5) | VERIFIED | The install of the agent scenario has no flag, and the flag scenario shows no change. D-CPL4-01 waits for the maintainer's review, which the first branch of the criterion does not need |
| 6  | A step to another version stays in the family and writes a debug line. A full id goes to a newer one only on the session's provider, after the older ones, and Opus 4.0 and 4.1 excepted (04-01, superseded in part) | VERIFIED | The plan said "never up to a newer one". `b94ddd9` and D-CPL4-02 changed that. See "The full id" |
| 7  | A text source without `./` is refused, and no git host is asked (04-02) | VERIFIED | Unit tests pass, scenarios in the full run, the audit's trials (T-04-05, T-04-06) |
| 8  | A hook and a `!` command get no token and no `OTEL_` variable, and keep the others (04-02) | VERIFIED | Unit tests pass, scenarios in the full run |
| 9  | Path rules of `if` and `disallowed-tools` match as planned (04-03) | VERIFIED | Code unchanged since the first run, where the old and new matcher differed in no lost refusal except rules that start with `!` or `#` |
| 10 | Every way to start a subagent reaches the router, the router stays inside an enforced scope, and Pi never starts on one of our models by itself (04-04) | VERIFIED | `test/integration/agent-model-conformance.test.ts`, 14 of 14, run again |
| 11 | Skills, commands, and hooks choose among real models only, and a hook input names a real model (04-05) | VERIFIED | Was FAILED. My probe now gets `resolvedModel: "faux/claude-opus-5-6"`. See "The closed gap" |
| 12 | A fork and a workflow step run on the agent's model, and a load changes no agent file (04-06) | VERIFIED | Scenarios in the full run, the workflow step also in the conformance tests |
| 13 | A model that cannot run gives the conversation's model with one warning, and a call under a scope holds an allowed real model (04-07) | VERIFIED | Warning scenarios pass in my run, and the conformance test of `subagents.modelScope` |
| 14 | `--map-model` is accepted and has no effect (04-08) | VERIFIED | Scenario passes |
| 15 | The variable stands after the call, the user's settings, and the agent file, and hooks see the call as written (04-09) | VERIFIED | Scenarios pass. "As written" now means that a model of ours in the call reads as its value, such as `opus` |

**Score:** 14/15 truths verified (0 present, behavior-unverified)

### The Closed Gap

I ran my own scenarios in a scratch copy, with a plugin agent `model: opus` and hooks on every tool.

| Call | `tool_input.model` | `tool_response.resolvedModel` |
| ---- | ------------------ | ----------------------------- |
| No model in the call | absent | `faux/claude-opus-5-6` |
| `"model": "claude-plugins/opus"` | `opus` | `faux/claude-opus-5-6` |
| Background launch | absent | absent, as for every background launch |

The three scenarios that the fixes added fail without them. With the old `tool-result-agent.ts`, the two hook scenarios are red. With the old `tool-input-agent.ts`, one is red. With the old `claude-model.ts`, the full-id scenario is red. A failed `tasks` call gave `PostToolUseFailure` the sentence of the router with the value (`can run opus`), and no id of ours.

**Other ways in which a hook reads one of our models.** Three remain, and D-CPL4-09 names them: the text of other errors, the input and output of a tool that hooks do not see as `Agent`, and the session file at `transcript_path`. I reproduced the second: a `PostToolUse` hook on `subagent_agents` with `{"agent":"demo:reviewer"}` got the text `Model: claude-plugins/opus`. These are the words of pi-subagents, so the goal holds. Hook inputs that the extension builds itself (`SessionStart`, `PostModelSwitch`, the `Agent` fields) name real models.

### The full id

With the catalog of Pi 1.11.0 and the code of this commit, no family word and no full id that I tried leaves a provider that has a model of the family. A session on `anthropic` runs `claude-sonnet-4-5` on `anthropic/claude-sonnet-4-6`, also with an OpenRouter key. The first warning (W1) is closed. The code, D-CPL4-02, the pages about skills, agents, and hooks, the ledger note, and the CHANGELOG say the same.

The price: the version is then not the one that the author named, although another provider may offer it. Claude Code steps down only. D-CPL4-02 records this, and it is part of human item 3.

`-or-older` is now `-or-nearest` in code and documents. The old suffix stands in plans and summaries only, which record what was built then. No release holds an agent file with it.

### Criterion 1

The roadmap was reworded in `cd0b29e`. The first words were "when Pi has that model and a key for it". The difference: a session on Bedrock or Copilot with an Anthropic key now gets Opus 5.5 of its own provider and not Opus 5.6 elsewhere. This agrees with the goal, because Claude Code works with one provider and steps down inside it. It still needs the maintainer's yes.

A second difference from both wordings: an agent with `model: opus` in a session on Opus 5.5 runs on Opus 5.5, also when the provider has 5.6 (D-CPL4-03). `04-RESEARCH.md` Q1 records that Claude Code does the same, so the goal holds and the criterion's words are too broad. A skill and a command get 5.6.

### Criterion 4

Both limits are named in the ledger row `env.var.CLAUDE_CODE_SUBAGENT_MODEL`, in D-CPL4-09, and in the documents. Both need the maintainer:

- **Limit 1 (starts that no call makes).** The reason given is that no extension can set the model of such a start. I did not test that claim. The plan chose not to take the other route, which writes a model into each agent file that names none. So part of this limit is a choice.
- **Limit 2 (agents that no plugin installed).** This is a choice only.

To accept both as they stand, add to the frontmatter:

```yaml
overrides:
  - must_have: "With CLAUDE_CODE_SUBAGENT_MODEL set, a subagent runs on that model wherever Claude Code lets the variable decide"
    reason: "Workflow children, /run, RPC, the workflow engine, and agents that no plugin installed keep their model (D-CPL4-09)"
    accepted_by: "{name}"
    accepted_at: "{ISO timestamp}"
```

### Advisory (New Scope, Unevidenced)

None.

### Required Artifacts and Key Links

`verify.artifacts` passes 31 of 31 and `verify.key-links` 25 of 25 over the nine plans. The new data path is wired: `subagent-lifecycle.ts` keeps the model of the child's last answer, and `tool-result-agent.ts` sends it. In the probe it holds the model that answered.

### Behavioral Spot-Checks

`npm run check:merge` passed on `7577e71`, as its log says. `npm run test:cucumber` passed with 3,748 and 285 scenarios. Its log was written after that commit and does not name it. `git diff 7577e71 HEAD` changes `04-VALIDATION.md` only. My own runs used no `AWS_*` or `ANTHROPIC_*` variable.

| Behavior | Command | Result | Status |
| -------- | ------- | ------ | ------ |
| Unit tests that the phase changed | `node --test` on the 80 changed unit test files | exit 0 | PASS |
| Real subagents on the loopback provider | `node --test test/integration/agent-model-conformance.test.ts` | 14 of 14 | PASS |
| Criteria and fix scenarios | `scripts/cucumber.mjs --profile adapter --name ...` | 37 of 37 | PASS |
| Old `tool-result-agent.ts` | planted fault in a scratch copy | 2 of 3 red | PASS |
| Old `tool-input-agent.ts` | planted fault | 1 of 3 red | PASS |
| Old `claude-model.ts` | planted fault | 1 of 3 red | PASS |
| Hook input of an agent on its own model | added scenarios in a scratch copy | real model or no field | PASS |
| Parity gate | `npm run check:parity` | exit 0 | PASS |

The first run planted five more faults on `7fef193` (the table back to 5.5, the two new names removed, the variable ignored, no model line in the agent file, the old order of providers). Each turned its scenarios red.

My `tasks` probes failed in the cucumber harness, also with an agent that names no model (`Model "faux/faux-1" not found`). So the failure comes from the harness. The conformance test runs a `tasks` call with real children, and it passes. No probe scripts are declared for this phase.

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
| 04-01 | No skill on another family without the warning | Held | `otherVersions` filters newer and older on the family |
| 04-01 | A switch to a model with no Claude Code name still runs a hook with no matcher | Held, one recorded exception | A switch to a `claude-plugins` model that no model can run starts no hook (D-CPL4-09) |
| 04-02 | No git, ssh, or download for a refused source | Held | Audit trials and scenario |
| 04-02 | No change of `process.env` | Held | The filter returns a new object |
| 04-03 | No call let through that the same rule refused before | Held, one exception | A rule `!x.ts` or `#x` refused the file of that literal name before and refuses nothing now. D-CPL4-09 records that such a rule matches nothing |
| 04-03 | No plugin pattern turned into a regular expression | Held | The token matcher in `glob.ts` |
| 04-04 | No virtual model in the factory of a main Pi | Held | `follow` registers only with another key, audit T-04-20 |
| 04-04 | No agent file changed by this plan | Held | `convert.ts` first changes in the commit of plan 04-06 |
| 04-05 | No `claude-plugins` id shown to a hook, and none started on | Held as D-CPL4-09 narrows it, not as first worded | See "Other ways" under The Closed Gap. The second half holds |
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
| I1 | Info | `docs/hooks-compatibility.md` says that a hook gets no model of ours "in these fields". It does not say that the output of `subagent_agents` still names one. D-CPL4-09 says it |
| I2 | Info | `ROADMAP.md` still shows `0/9 plans executed`, and PMDL-01 to PMDL-04 are Pending in `REQUIREMENTS.md`. Closing the phase updates them |

### Anti-Patterns Found

None. No `TBD`, `FIXME`, or `XXX` stands in a file that the phase changed.

### Human Verification Required

1. **The `/model` list.** Install a plugin with an agent and read the `claude-plugins` entries. Expected: names a user understands.
2. **A real key.** Run an agent with `model: opus` from a session that is not on an Opus model. Expected: Claude Opus 5.6 ran. The usage of pi-subagents may name `claude-plugins/opus`, so it may not answer this.
3. **The order of the providers** (D-CPL4-02, reworded criterion 1), with the newer version for a full id. Expected: a yes, or another order.
4. **Limit 1 of criterion 4** (workflow children, `/run`, RPC, the engine). Expected: a yes, or the other route.
5. **Limit 2 of criterion 4** (agents that no plugin installed). Expected: a yes, or the variable also for them.
6. **The judgment prohibitions,** first the narrowed one of plan 04-05. Expected: a yes, or the ones to read again.

Items 1 and 2 are the manual checks of `04-VALIDATION.md`. Items 3 to 5 are decisions that can wait for the maintainer's collected review.

### Gaps Summary

No gaps.

---

_Verified: 2026-12-27T12:17:30Z_
_Verifier: Claude (gsd-verifier)_
