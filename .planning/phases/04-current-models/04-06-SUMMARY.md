---
phase: 04-current-models
plan: "06"
subsystem: agents
tags: [claude-models, virtual-models, agent-frontmatter, map-model, parity-ledger]

requires:
  - phase: 04-current-models
    provides: "agentModelOf and the virtual models of the provider claude-plugins with their router (04-04), and the step for extra models and companions (04-05)"
provides:
  - "Each generated agent file names the virtual model of the author's `model`, with no flag"
  - "Scenarios for an agent that a call, a typed fork, and a workflow step start"
  - "The step `the provider of the scripted model now offers these extra models:`"
  - "Generated agent files without `advertise`"
affects: [04-07, 04-08, 04-09]

actuals:
  tokens: 43102
  tasks: 2
  commits: 4
  plan_head_before: ce03e0f6e84d3895f28b36e8fce8b9bdc8a9d351
  plan_head_after: cfdeb46d3117cd255a0ef48a84fd88a9f4d3a39a

tech-stack:
  added: []
  patterns:
    - "The install writes the name of a virtual model, and the router chooses the real one at each start"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/bridges/agents/convert.ts
    - extensions/pi-claude-marketplace/bridges/agents/frontmatter.ts
    - extensions/pi-claude-marketplace/bridges/agents/stage.ts
    - extensions/pi-claude-marketplace/bridges/agents/types.ts
    - extensions/pi-claude-marketplace/domain/claude-model.ts
    - extensions/pi-claude-marketplace/domain/fork-agent.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
    - features/agent/frontmatter.feature
    - features/agent/invocation.feature
    - features/skill/fork.feature
    - features/workflow/agent-steps.feature
    - features/step_definitions/model.steps.ts
    - features/lib/real-subagent-child.ts
    - test/integration/agent-model-conformance.test.ts
    - parity/agents.json
    - .planning/phases/02-every-row-and-the-corrected-documents/02-MAINTAINER-LIST.md

key-decisions:
  - "A value that names no model gives the empty model and no warning at install"
  - "A model gives no warning at install, and until 04-07 the start gives none either"
  - "The mapModel options above the bridge stay until 04-08, which removes the flag there"

patterns-established:
  - "A test of an agent's model asserts the model of the child's own request, never only the generated file"

# PMDL-01 and PMDL-04 also need plans 04-07 to 04-09. The query returns no ready id.
requirements-completed: []

coverage:
  - id: D1
    description: "An agent runs on the newest model of its family, also when pi gets that model after the install"
    requirement: PMDL-01
    verification:
      - kind: e2e
        ref: "features/agent/invocation.feature#An agent runs on the newest model of the family that its file names, also when pi gets it after the install"
        status: pass
    human_judgment: false
  - id: D2
    description: "An agent of the family of the conversation keeps its model, and a named version and an id with a colon run as named"
    requirement: PMDL-01
    verification:
      - kind: e2e
        ref: "features/agent/invocation.feature#An agent of the family of the conversation runs on its model, and an agent that names a version runs on that version"
        status: pass
      - kind: e2e
        ref: "features/agent/invocation.feature#An agent whose model id holds a colon runs on that model"
        status: pass
    human_judgment: false
  - id: D3
    description: "A typed fork and a workflow step run on the model of the agent that they name"
    requirement: PMDL-04
    verification:
      - kind: e2e
        ref: "features/skill/fork.feature#A typed skill that forks to a plugin agent with a model runs its child on that model"
        status: pass
      - kind: e2e
        ref: "features/workflow/agent-steps.feature#A workflow step that names a plugin agent runs on the model of that agent"
        status: pass
    human_judgment: false
  - id: D4
    description: "The flag --map-model changes nothing about an installed agent"
    requirement: PMDL-04
    verification:
      - kind: e2e
        ref: "features/agent/frontmatter.feature#The flag --map-model changes nothing about an installed agent"
        status: pass
    human_judgment: false
  - id: D5
    description: "An agent of an earlier release keeps its file over a load, and a reinstall gives it its model"
    requirement: PMDL-04
    verification:
      - kind: e2e
        ref: "features/agent/frontmatter.feature#Reloading pi keeps the file of an agent of an earlier release"
        status: pass
      - kind: e2e
        ref: "features/agent/frontmatter.feature#Reinstalling a plugin gives an agent of an earlier release its model"
        status: pass
    human_judgment: true
    rationale: "The prohibition of PMDL-04 has no wired check for the index row. The scenario shows the file only"
  - id: D6
    description: "Two rows of the ledger say which model an agent gets, with one limit each"
    requirement: PMDL-01
    verification:
      - kind: other
        ref: "npm run check:parity, and list-fits.mjs of plan 03-02"
        status: pass
    human_judgment: true
    rationale: "A maintainer must judge whether the fallback to the model of the conversation may stay (PLDG-09)"

duration: 45 min
completed: 2026-12-27
status: complete
---

# Phase 4 Plan 06: The Model Line of an Agent File Summary

**Each generated agent file now names a virtual model such as `claude-plugins/opus` with no flag, so an agent, a fork, and a workflow step run on the model that the author chose**

## Performance

- **Duration:** 45 min
- **Tasks:** 2 of 2
- **Commits:** 4 before this file

## Task Commits

1. **Task 1: an agent runs on the model of its file** - `1091946` (feat)
2. **Task 2: the bridge without the list field** - `39e3609` (feat)
3. **Task 2: the ledger with its pages and the numbers of the list** - `2834a33` (docs)
4. **Task 2: a corrected decision id in the list** - `cfdeb46` (docs)

## What the trace found

| Function or field | Who uses it |
| --- | --- |
| `convertAgent` | `bridges/agents/grant-forms.ts`, and four conformance tests: `agents-adapter-grant`, `agents-builtin-grant`, `pi-subagents-child-launch`, and `workflow-engine-agent-registry` |
| `prepareStagePluginAgents` | The agents phase of `orchestrators/plugin/install-outcome.ts`, and `prepareUpdateAgents` in `orchestrators/plugin/update-swap.ts` |
| `originalModel` | `orchestrators/agent-models/installed-models.ts` for the router, the provenance in `bridges/agents/frontmatter.ts`, the index row in `bridges/agents/stage.ts`, and `persistence/agents-index-schema.ts` |
| `aliasModel`, `fullModelId` | Only `domain/claude-model.ts` after this change. Both lost their `export`. Their unit cases that `resolveClaudeModel` did not cover moved to it |

A fork reads the `model` of the generated file through `pluginAgentCopy` in `domain/fork-agent.ts`, so it needed no change of its own.

## How each scenario failed before the change

| Scenario | What happened before |
| --- | --- |
| An agent runs on the newest model of the family... | Both children asked `faux/faux-1`, not `faux/claude-opus-5-6` and `faux/claude-sonnet-5-6` |
| An agent of the family of the conversation... | The agent that names `claude-opus-5-5` ran on `faux/claude-opus-4-8`. The half about `opus` passed already, because the agent inherited that model |
| An agent whose model id holds a colon... | The child asked `faux/faux-1`, not `faux/helper:free` |
| A typed skill that forks to a plugin agent... | The child asked `faux/faux-1`, not `faux/claude-haiku-5-5` |
| A workflow step that names a plugin agent... | The child asked `faux/faux-1`, not `faux/claude-haiku-5-5` |
| An agent's model is listed as... | It failed. The text of that run was cut off, so it was seen again later with the model line taken out of `convert.ts`: all eight `model claude-plugins/...` lines were missing |
| The quoted values | The line `model claude-plugins/sonnet` was missing |
| The flag --map-model changes nothing... | The list showed `model claude-opus-5-6`, not `claude-plugins/opus` |
| Reinstalling a plugin gives an agent of an earlier release its model | The new file had no `model` and no `originalModel` |

Two scenarios are guards that passed before the change too: the renamed one about `inherit`, and `Reloading pi keeps the file of an agent of an earlier release`. The second was written after the change, and nobody saw it fail.

For Task 2, 17 scenarios failed on the line `advertise: true` before `frontmatter.ts` lost it. Of the 437 unit tests of the five files, 249 failed in that run.

## The ledger

| Number | Before | After |
| --- | ---: | ---: |
| Rows of the area agents that work | 31 | 33 |
| Rows of the whole ledger that work | 572 | 574 |
| Rows that wait | 720 | 718 |
| Limits that wait | 306 | 308 |
| Rows and limits that the closed gate refuses | 1026 | 1026 |

`frontmatter.agent.model` and `agent.behavior.model-by-family` are `shipped-with-limit`. `AREAS` stays. The list has one more line for the maintainer: with no provider for its model, an agent runs on the model of the conversation (81 limits in 64 rows).

## Checks

All of these ran on `cfdeb46`, the last commit before this file.

| Check | Result |
| --- | --- |
| Direct coverage of both verify commands | 100% |
| `npm run --silent test:integration`, the whole suite | Pass |
| Adapter profile: the features of both verify commands, all of `features/workflow`, and `features/plugin/subagent-child.feature` | Pass, 321 scenarios |
| Builtin profile: `features/mcp-server/agent-grants.feature` | Pass, 11 scenarios |
| `features/hook/agent-usage.feature` and `features/skill/run-model.feature`, both unchanged | Pass, 41 scenarios |
| `CI=1 npm run --silent check:parity` | Pass |
| `npm run lint` after `node_modules/.cache/eslint` was deleted | Pass, no finding |
| `npm run --silent check:static` | Pass |
| `package-lock.json` | Unchanged |

The whole behavioral suite did not run. It belongs to the end of the phase.

| Acceptance criterion | Result |
| --- | --- |
| The seven scenario titles of Task 1, at least 1 each | 1 each |
| `mapModel` under `bridges/`, 0 | 0 |
| No file under `features/lib/` writes a model into an installed agent file | Yes. `installedModel` is gone |
| `advertise: true` in `frontmatter.ts`, 0 | 0 |
| `Today only an install with` in `parity/agents.json`, 0 | 0 |
| The second helper of plan 03-02 | `the list fits the ledger` |

## Decisions Made

- **The options above the bridge stay.** `mapModel` still reaches the options of the orchestrators and the command handlers, and nothing reads it below them. Plan 04-08 removes it with its comments.
- **The conversion function is now `modelMappingOf`.** Its old name was that of the removed option, and the criterion of the plan counts the word.
- **The files of an earlier release keep `advertise: true` in the scenarios**, up to the `update` or `reinstall` that writes them again.
- **`test/bridges/agents/agent-grant-seeds.ts` keeps the field**, as the brief says. Its rows stand for files that are already installed.
- **The row `frontmatter.agent.model` also cites the scenario of the list**, because it is the only one that names `fable`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Two test files that the plan does not name expected no model without the flag**

- **Found during:** Task 1
- **Issue:** `test/edge/handlers/plugin/install.test.ts` and `update.test.ts` told `--map-model` apart by the `model:` line of the generated agent. That line is now the same with and without it.
- **Fix:** Every case expects `claude-plugins/sonnet`, and the comments say why. The parse of the flag keeps its own proof in `shared.test.ts`.
- **Commit:** `1091946`

**2. [Rule 2 - Missing proof] A scenario for a load that keeps an old agent file**

- **Issue:** The plan states that a load changes no agent file, and none of its scenarios shows it for an agent with a `model`.
- **Fix:** `Reloading pi keeps the file of an agent of an earlier release`.
- **Commit:** `1091946`

### Differences without effect

- `install-flow-ledger.test.ts`, `update-swap.test.ts`, and `reinstall-flow.test.ts` needed no edit. None of their expected texts holds a `model` line or the list field.
- The maintainer's list got a new line and a new sum for the limits that need an answer, and not only the numbers of its last tables.
- `package-lock.json` was changed in the worktree before this work began. It was put back to the committed text.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-04-24 is mitigated: unit cases hold a value with a line break and one of 207 characters. Both give the empty model, and no line of the file is forged. T-04-22: a load changes no file, and the text about the cost comes with plan 04-07.

## Next Phase Readiness

- **For plan 04-07, not yet done:** no notice says that a model cannot run. The agent then runs on the model of the conversation in silence. Under a strict `subagents.modelScope`, and in a session whose children load no extension, an agent with a `model` can fail to start.
- **For plan 04-08:** the flag stands in the usage texts, the completion, the README, and `docs/prd/pi-claude-marketplace-prd.md`. Its line about `advertise: true` in the same section is wrong now too.
- **For the changelog:** an installed agent can cost more after the next install, update, or reinstall of its plugin. No entry says so yet.

## Self-Check: PASSED

The four commits are ancestors of `HEAD`, and each scenario title stands in its file.
