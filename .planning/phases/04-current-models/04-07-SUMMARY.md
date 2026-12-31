---
phase: 04-current-models
plan: "07"
subsystem: agents
tags: [claude-models, virtual-models, model-scope, forks, parity-ledger]

requires:
  - phase: 04-current-models
    provides: "The router and resolveAgentModel (04-04), realModel, modelScopeOf and readScopeSettings (04-05), and agent files that name a virtual model (04-06)"
provides:
  - "createAgentStarts and forkAgentModel: the model of each agent of a call or a fork, and the fallback"
  - "The handler of the calls that start agents, with its one warning and the real model that it writes"
  - "offerAgentStarts and registerOfferedStarts in the slot of the children"
  - "The section Model of docs/agents-compatibility.md, and the rows D-CPL4-01, D-CPL4-03, D-CPL4-05, and D-CPL4-07"
affects: [04-08, 04-09]

actuals:
  tokens: 88626
  tasks: 3
  commits: 4
  plan_head_before: b0d1860ebb3e19b00da179fd33aaf51df5e79f4d
  plan_head_after: 295af11a82ac2b99933d5eba77d1f9de8e541c8d
commits: 4
plan_head_before: b0d1860ebb3e19b00da179fd33aaf51df5e79f4d
plan_head_after: 295af11a82ac2b99933d5eba77d1f9de8e541c8d

tech-stack:
  added: []
  patterns:
    - "A tool_call handler that changes a call comes after the hooks and the tool limits, and writes one field of the entry"
    - "A handler that a child also needs goes through the slot on globalThis, with the folder and the trust of the main session as values"

key-files:
  created:
    - extensions/pi-claude-marketplace/edge/agent-model.ts
    - extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts
    - extensions/pi-claude-marketplace/orchestrators/agent-models/installed-agent.ts
    - test/edge/agent-model.test.ts
    - test/orchestrators/agent-models/agent-start.test.ts
    - test/orchestrators/agent-models/installed-agent.test.ts
  modified:
    - .planning/BACKLOG.md
    - .planning/PROJECT.md
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/STRUCTURE.md
    - .planning/phases/02-every-row-and-the-corrected-documents/02-MAINTAINER-LIST.md
    - CHANGELOG.md
    - docs/agents-compatibility.md
    - docs/parity/agents.md
    - docs/skills-commands-compatibility.md
    - docs/workflows-compatibility.md
    - extensions/pi-claude-marketplace/child-hooks.ts
    - extensions/pi-claude-marketplace/domain/model-scope.ts
    - extensions/pi-claude-marketplace/edge/run-model.ts
    - extensions/pi-claude-marketplace/index.ts
    - extensions/pi-claude-marketplace/orchestrators/agent-models/virtual-models.ts
    - extensions/pi-claude-marketplace/orchestrators/fork/plugin-agent.ts
    - extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts
    - extensions/pi-claude-marketplace/orchestrators/run-settings/start-limits.ts
    - extensions/pi-claude-marketplace/shared/agent-model-slot.ts
    - features/agent/invocation.feature
    - features/skill/fork.feature
    - features/step_definitions/agent/listing.steps.ts
    - features/step_definitions/hook/foreground-children.steps.ts
    - parity/agents.json
    - test/child-hooks.test.ts
    - test/domain/model-scope.test.ts
    - test/index.test.ts
    - test/integration/agent-model-conformance.test.ts
    - test/orchestrators/agent-models/virtual-models.test.ts
    - test/orchestrators/fork/plugin-agent.test.ts
    - test/orchestrators/fork/run-fork.test.ts
    - test/orchestrators/run-settings/start-limits.test.ts
    - test/shared/agent-model-slot.test.ts

key-decisions:
  - "The override settings of pi-subagents are read from the files at each call, and not from pi.getSettings()"
  - "A third warning line names subagents.modelScope as the reason"
  - "A thinking level stays with a fallback: the call gets the real model of the session, because inherit takes no level"
  - "A fork whose scope leaves no model gets inherit, so pi-subagents refuses it and says why"

patterns-established:
  - "A test of a model scope runs the check of pi-subagents itself behind the handler"

# The query names PMDL-04 as blocked by the plans 04-08 and 04-09.
requirements-completed: [PMDL-01]

coverage:
  - id: D1
    description: "An agent whose model cannot run runs on the conversation's model, with one warning for each agent and value"
    requirement: PMDL-01
    verification:
      - kind: e2e
        ref: "features/agent/invocation.feature#An agent whose model cannot run runs on the conversation's model, with one warning for its value"
        status: pass
      - kind: unit
        ref: "test/edge/agent-model.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "A fork runs on the real model of its agent, or on the conversation's model with the warning"
    requirement: PMDL-01
    verification:
      - kind: e2e
        ref: "features/skill/fork.feature#A typed skill that forks to an agent whose model pi does not know warns and runs its child on the conversation's model"
        status: pass
    human_judgment: false
  - id: D3
    description: "An agent with a model starts in a session that denies extensions to its subagents"
    requirement: PMDL-01
    verification:
      - kind: e2e
        ref: "features/agent/invocation.feature#An agent with a model starts in a session that denies extensions to its subagents"
        status: pass
    human_judgment: false
  - id: D4
    description: "A call names a real model that both lists of the user's scope allow, or inherit"
    requirement: PMDL-01
    verification:
      - kind: e2e
        ref: "features/agent/invocation.feature#An agent with a model runs on it while the user's settings allow subagents only some models"
        status: pass
      - kind: integration
        ref: "test/integration/agent-model-conformance.test.ts#a call starts an agent on the real model that the user's subagents.modelScope allows"
        status: pass
    human_judgment: false
  - id: D5
    description: "The handler refuses no call and changes no field but the model"
    requirement: PMDL-01
    verification:
      - kind: unit
        ref: "test/edge/agent-model.test.ts#a call gets the model in its fields, and every other field stays"
        status: pass
    human_judgment: true
    rationale: "The two prohibitions of the plan ask for a reader's judgment"
  - id: D6
    description: "The ledger, the documents, the decisions, and the changelog say how the model of an agent works"
    requirement: PMDL-04
    verification:
      - kind: other
        ref: "npm run check:parity, and list-fits.mjs of plan 03-02"
        status: pass
    human_judgment: true
    rationale: "A maintainer must judge the four decisions and whether the section reads well"

duration: 51 min
completed: 2026-12-27
status: complete
---

# Phase 4 Plan 07: The model of an agent at its start Summary

**An agent whose model cannot run says so once, forks name the real model of their agent, and a `subagent` call holds a real model where the name of one of ours would stop the agent or hide what runs**

## Task commits

1. **Task 1: the warning, and forks on the real model** - `3c1b746` (feat)
2. **Task 2: the real model in the call** - `c726780` (feat)
3. **Task 3: the ledger with its page and the maintainer's list** - `80e2323` (docs)
4. **Task 3: the documents, the decisions, and the changelog** - `295af11` (docs). It also names a nested agent in the ledger's limit about the ceiling

## Callers traced

| Changed | Called by | Effect |
| --- | --- | --- |
| `agentEntries`, `requestedAgent` of `run-settings/start-limits.ts` | `judgeAgentCall`, `judgeSkillCall`, and now `agent-start.ts` | Exported, not copied. The limits judge as before |
| The row lookup of `fork/plugin-agent.ts` | `run-fork.ts` | It moved to `agent-models/installed-agent.ts`, and both use it. It takes the declared name and the generated name |
| `unavailableLine` of `edge/run-model.ts` | The warning of a skill, and now that of an agent | Exported |
| `modelScopeOf` of `domain/model-scope.ts` | The router and `agent-start.ts` | The names in `agents` count without spaces around them, as in pi-subagents. The router asks for no agent |
| The state of `shared/agent-model-slot.ts` | `edge/agent-model.ts`, `agent-models/virtual-models.ts`, `child-hooks.ts` | One more optional member. A state without it still counts |
| `childHooks` of `child-hooks.ts` | pi-subagents, in each child | A child in Pi's own process gets the handler after the hooks. A background child gets it from `index.ts` |
| `createForkRunner` | `index.ts` | One more option, `warnFallback` |

## How each proof failed before the change

**The warning, and the fork (Task 1).** The three rows of the outline and the fork scenario failed at the step with the warning: it found `[]`. With that step taken out for a trial, the child of the fork ran on `faux/claude-haiku-5-5`, the `subagents.defaultModel`, and not on `faux/faux-1`.

**The two scenarios of Task 2.** `2 scenarios (2 failed)`, both at `the model calls run on these models:`. Only calls 1 and 2 existed, both on `faux/faux-1`, because the child never started.

**The conformance rows.** No child ran, except in the last row, and pi-subagents answered:

| Scope | The agent, or the call | Before |
| --- | --- | --- |
| strict | the file names `haiku`: foreground, background, `tasks` | `Model 'claude-plugins/haiku' is outside the configured subagent model scope (modelScope). Allowed patterns: pg3-loopback/claude-opus-4-8, pg3-loopback/claude-haiku-5-5.` |
| strict | the call names `haiku` | The same text |
| strict | the file names Sonnet by its id | The same text with `claude-plugins/claude-sonnet-5-5-or-older` |
| strict | a child in the foreground, and one in the background, starts the agent | The start of the parent failed with `claude-plugins/claude-haiku-5-5-or-older` |
| enforced, not strict | the call names `sonnet` | The same text with `claude-plugins/sonnet` |
| only the agent's own list, with `claude-opus-4-8` | the file names `haiku` | The child ran on `pg3-loopback/claude-haiku-5-5`, outside the list |

Now each row runs on the model that the plan names.

## What the handler writes

| Situation | The `model` of the entry |
| --- | --- |
| The value names a real model, the tool is not that of pi-subagents, or the tool is `subagent_launch` | stays |
| The children know our models, and no scope is enforced for the agent | stays |
| The entry of the children is not registered, or a scope is enforced | the real model that the three rules choose, with the thinking level of the call |
| The same, and the rules fall back | `inherit`. With a thinking level, or in a session on one of ours, the real model of the session, if the scope allows it |
| The same, for an agent that follows a session on a real model | stays |

## Limits, with their rows

All of them name PLDG-07, except the first, which names PLDG-09.

| Row | Limit |
| --- | --- |
| `frontmatter.agent.model` | An agent whose model cannot run runs on the conversation's model with a warning, and in Claude Code it fails |
| `frontmatter.agent.model` | A start with no tool call of the model shows no warning |
| `frontmatter.agent.model` | Under a ceiling that denies extensions, `/run`, a workflow of pi-subagents, and another agent cannot start an agent with a model. In a second open session of one Pi, a workflow with `async: false` cannot |
| `frontmatter.agent.model` | A strict scope needs `claude-plugins/*` for `/run`, a workflow of pi-subagents, and a request of another extension |
| `frontmatter.agent.model` | A start with no tool call can take a model that `subagents.modelScope.agents.<name>` leaves out |
| `agent.behavior.agents-start-agents` | An agent on its own model cannot start an agent whose file names a bare id of two providers, and `agentOverridesByProvider` does not count there |

Small gaps that no row names: the handler does not read the `agentScope` or `cwd` of a call when it looks for the agent. An agent that no plugin installed and that names no model stays as it is when the session is on one of ours under a ceiling or a scope.

## Numbers of the ledger

| Number | Before | After |
| --- | ---: | ---: |
| Rows that work, whole ledger | 574 of 1,379 | 574 of 1,379 |
| Limits with PLDG-07 | 124 | 129 |
| Limits that wait | 308 | 313 |
| Rows and limits that the closed gate refuses | 1026 | 1031 |

`AREAS` stays. `list-fits.mjs` prints `the list fits the ledger`.

## Checks

| Check | Result |
| --- | --- |
| Direct coverage of both verify commands | 100% |
| The whole conformance test, on the last commit before this file | 11 of 11 |
| Adapter profile: `agent/invocation`, `skill/fork`, `skill/run-model`, `hook/foreground-children`, `hook/agent-usage`, `workflow/agent-steps` | 144 scenarios passed. The last two files are unchanged |
| `CI=1 npm run --silent check:parity` | Pass |
| `npm run lint` after `node_modules/.cache/eslint` was deleted | Pass |
| `npm run --silent check:static` | Pass |
| `package-lock.json` | Unchanged |

`npm run check:merge` and the whole behavioral suite did not run here. The first belongs to the orchestrator, and the second to the end of the phase.

| Acceptance criterion | Result |
| --- | --- |
| `edge/agent-model.ts` exists | 1 |
| The titles of the four scenarios, at least 1 each | 1 each |
| `strict` in the conformance test | 1 |
| No copy of the walk over the entries or of the row lookup | Yes, both are shared |
| A unit case holds that no other field changes and no call is refused | Yes, in `test/edge/agent-model.test.ts` |
| `## Model`, `modelScope`, `D-CPL4-07 (parity-ledger`, `## ~~AGTADVERT-01`, `claude-plugins/*` | 1, 3, 1, 1, 1 |
| The rows D-CPL4-01, D-CPL4-03, and D-CPL4-05, and each older row names them | Yes. AG-7 stands in the requirements document, which plan 04-08 changes |

## Decisions Made

- **The override settings are read from the files at each call**, through `readScopeSettings`. The plan asked for `pi.getSettings()`, which holds the values of the last load. pi-subagents reads the files at each start, so a change now counts at once, and the documents do not ask for `/reload`.
- **A third warning line**, `The setting subagents.modelScope allows no model for "...".`, because "no key" would be wrong there.
- **A thinking level stays with a fallback.** `inherit:high` is no name for pi-subagents, so the call gets the real model of the session with the level.
- **`subagent_launch` only warns.** pi-subagents takes no other model from that call.
- **A fork under a strict scope that leaves no model names `inherit`**, so that pi-subagents refuses it and says why.
- **The warning has the origin `hook`** in the JSON output. No other origin fits a tool call.
- **The warning cuts the name of an agent at 200 characters**, because a call can hold any text there (T-04-39).
- **`D-CPL4-01` also amends D-CF4-14**, because the field `advertise` went with the new agent file.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] A module that the plan does not list**

- **Found during:** Task 1
- **Issue:** The lookup of a row serves a fork and a call, and `edge/` may not import a bridge.
- **Fix:** `orchestrators/agent-models/installed-agent.ts` holds the lookup, `agent-start.ts` asks for the proof of the tool, and `domain/model-scope.ts` reads the overrides and the default model.
- **Commit:** `3c1b746`

**2. [Rule 1 - Bug] The names in `modelScope.agents` counted with their spaces**

- **Found during:** Task 2
- **Issue:** pi-subagents trims these names, and `modelScopeOf` did not, so an agent's own list could be missed.
- **Fix:** `modelScopeOf` trims them, with a unit case.
- **Commit:** `c726780`

**3. [Rule 3 - Blocking] The first commit of Task 2 was refused**

- **Issue:** The factory in `index.ts` was over the complexity limit of `fallow`.
- **Fix:** The registration has its own function, `registerAgentCalls`.
- **Commit:** `c726780`

### Differences without effect

- The outline has a third row, `openai/gpt-5`, a name that Pi could hold and does not know.
- `test/edge/run-model.test.ts` needed no edit. Its cases cover the exported function.
- `docs/workflows-compatibility.md` shows more changed lines than one, because the formatter set the width of its table again.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next steps

- Plan 04-08 takes the flag out of the layers above the bridge and changes AG-7 in the requirements document.
- Plan 04-09 adds the variable to `agent-start.ts`, behind the agent's file, for calls and forks.
- The maintainer reads D-CPL4-01, D-CPL4-03, D-CPL4-05, and D-CPL4-07.

## Self-Check: PASSED

The created files exist, the four commits are ancestors of `HEAD`, and no commit deletes a file.
