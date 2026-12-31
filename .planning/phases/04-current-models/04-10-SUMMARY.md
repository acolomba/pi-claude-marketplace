---
phase: 04-current-models
plan: "10"
subsystem: agents
status: complete
tags: [claude-models, pi-subagents, forks, workflows, parity-ledger]

requires:
  - phase: 04-current-models
    provides: "createAgentStarts, createChangedCalls, and the warning for an agent that falls back (04-07, 04-09)"
provides:
  - "The real `provider/id` in every `subagent` call that starts a plugin agent on a Claude model, from the main session and from a child"
  - "No model of the extension in Pi, and no `model` line in a generated agent file except the empty one for `inherit`"
  - "resolveAgentModel and resolveSubagentModel over one registry snapshot, and namesClaudeModel"
affects: [04-verification]

actuals:
  tokens: 171835
  tasks: 3
  commits: 2
commits: 2
plan_head_before: 92dbf702a2979c29f1465514d7f94b19bd6b1f4d
plan_head_after: 0a2c602945faa2324ded5167b854b5f61ea80bdd

tech-stack:
  added: []
  patterns:
    - "The model of an agent has one route: the last `tool_call` handler writes it into the call, or the fork's definition names it"

key-files:
  created:
    - .planning/phases/04-current-models/04-10-SUMMARY.md
  modified:
    - extensions/pi-claude-marketplace/domain/agent-model.ts
    - extensions/pi-claude-marketplace/domain/claude-model.ts
    - extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts
    - extensions/pi-claude-marketplace/orchestrators/agent-models/installed-agent.ts
    - extensions/pi-claude-marketplace/orchestrators/agent-models/scope-settings.ts
    - extensions/pi-claude-marketplace/edge/agent-model.ts
    - extensions/pi-claude-marketplace/shared/agent-model-slot.ts
    - extensions/pi-claude-marketplace/bridges/agents/convert.ts
    - extensions/pi-claude-marketplace/child-hooks.ts
    - extensions/pi-claude-marketplace/index.ts
    - features/agent/invocation.feature
    - test/integration/agent-model-conformance.test.ts
    - parity/agents.json
    - parity/workflows.json
    - docs/agents-compatibility.md
    - .planning/PROJECT.md
  deleted:
    - extensions/pi-claude-marketplace/orchestrators/agent-models/virtual-models.ts
    - extensions/pi-claude-marketplace/orchestrators/agent-models/child-models.ts
    - extensions/pi-claude-marketplace/orchestrators/agent-models/installed-models.ts
    - extensions/pi-claude-marketplace/orchestrators/agent-models/subagent-default.ts

key-decisions:
  - "The file of an agent names no model, and the call that starts the agent carries the real one (D-CPL-08)"
  - "No OpenAI equivalents: without a Claude model of the family, the session's model runs with one warning"
  - "A user's override or default with a bare Claude word counts for a call, and pi-subagents alone reads it for every other start"
---

# Phase 4 Plan 10: the real model in the call Summary

A `subagent` call that starts a plugin agent now carries the real `provider/id`, chosen when the call runs, and the extension registers no model in Pi.

## What runs on which model

| Start | Model |
| --- | --- |
| `subagent` call of the main session or of a child: single, `tasks`, `options.chain` | The Claude model that the call, the user's override, the agent's plugin, or `CLAUDE_CODE_SUBAGENT_MODEL` names, by D-CPL4-02. A family word keeps the caller's model when that is of the family |
| The same call, with no model of the family that has a key | The session's model, with one warning in the main session |
| Waiting or background fork | The model of the skill, then of the agent, then of the variable, in the definition of the fork |
| `/run`, a child of a pi-subagents workflow, a request of another extension | The session's model, or `subagents.defaultModel`, or a real model in `subagents.agentOverrides` |
| A step of the workflow engine on a plugin agent | The engine's rule for a step without a model, by default Pi's default model |
| A `prompt` or `agent` hook | Unchanged (D-RG12-02) |

## What went

The router, the model ids, the slot for the models of a session, `PI_CLAUDE_MARKETPLACE_AGENT_MODELS`, the real model behind a session in hooks and skills, and the exemption for the offline check are gone. The code of the extension lost 1,858 lines and gained 378. Tests lost 3,758 and gained 410.

These behaviors of the phase went with them. None of them is in a release:

- `/run`, a workflow child, a request of another extension, and an engine step gave a plugin agent its own model.
- An engine step that names a Claude family with no key ran on the session's model. It now fails by the engine's rule, as before the phase. The limit is back in `workflow.agent.model`.
- `subagents.agentOverrides` or `subagents.defaultModel` with a bare word such as `opus` worked for starts without a call and for the user's own agents. So did a user's own agent file with `model: opus`.
- A user message inside a running child chose the model again.
- A child in the background that does not load this extension gave its own agents a model.

## Tracer

The two scenarios ran on the unchanged source first. "An agent that names a Claude family runs on the user's model of that family, and pi offers only the user's own models" failed there, because Pi listed seven models of ours. "An agent that names a Claude family runs on the conversation's model when pi has only OpenAI models, with one warning" passed there, so it guards a behavior that stays.

## Task Commits

1. Tasks 1 and 2: `80cd2c9` (feat), the written model, and the removal of the models of ours
2. Task 3: `0a2c602` (docs), pages, changelog, decision rows, and codebase documents

## Deviations from Plan

- **Scope change of the maintainer (2026-12-27):** no OpenAI equivalents. None of their code was ever committed.
- **Tasks 1 and 2 are one commit.** The tracer asserts an empty model list, so it passes only with the removal.
- **[Rule 1 - Bug] The model of an installed agent came from its `model` line.** With no line, an `inherit` agent would have shown a warning. The reader now takes `originalModel` of the index row only.
- **Two scenarios of workflow steps, one of hooks, and one of skills were removed.** They showed only the behavior of the removed models.
- The ledger pages under `docs/parity/` and the rows that a scenario title changed are in the first commit, because the gate compares them.

## Decisions for the maintainer

1. **An agent that an earlier release installed with `--map-model`** gets its model from a call at once, by the new rule, without a reinstall. Its row holds the word of its plugin. `/run` keeps the id of its file.
2. **A user's override with a bare word** (`subagents.agentOverrides` with `opus`) still gives a plugin agent the newest Opus in a call. For every other start, pi-subagents reads the word by itself and finds no model of that id.
3. **An agent of no plugin** gets a model only when the call itself names a Claude word.
4. **`fast: true` of pi-subagents** is not described any more, because no model of ours stands in the way. Nobody tried it with a written model.
5. **An agent file from an unreleased build of this milestone** can still name `claude-plugins/...`. `/run` cannot start it until `/claude:plugin reinstall --keep-data`. A `subagent` call names a real model and does not need that line.
6. `--map-model` is as it was: accepted, without effect, and open.

## Checks

| Check | Result |
| --- | --- |
| `npm run typecheck`, `npm run lint` with an empty cache, `npm run fallow`, `npm run format:check` | pass |
| `npm run check:features`, `npm run check:parity` | pass |
| Direct coverage of all 23 changed source-test pairs | pass at 100% |
| Commit hook (`check:commit`) on the code commit | pass |
| Focused features, `adapter` | 437 scenarios passed |
| Focused features, `builtin` | 5 scenarios passed |
| `agent-model-conformance`, `provenance-invisibility`, `required-child-extension-conformance` | 10, 11, and 3 passed |
| `no-factory-time-probe` | pass |
| `rg "claude-plugins/\|registerVirtualModel\|virtual model"` | only texts about virtual models of Pi or of others, in `docs/hooks-compatibility.md`, `docs/research/`, and `docs/prd/parity-gaps-prd.md` |

Not run, for the orchestrator: `npm run check`, with the whole behavioral and integration suites.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-04-10-01 holds: the session's provider comes first, only a model with a key counts, and `subagents.modelScope` limits what the handler writes. T-04-10-02 has no object, because no OpenAI id is chosen. T-04-10-03 holds: the handler registers last, and the hooks get the call as the model wrote it.

## Self-Check: PASSED

Both commits are ancestors of HEAD, and the four deleted modules are gone.
