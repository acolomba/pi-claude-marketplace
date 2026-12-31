---
phase: 04-current-models
plan: "09"
subsystem: agents
tags: [claude-models, environment-variables, forks, hooks, parity-ledger]

requires:
  - phase: 04-current-models
    provides: "createAgentStarts, forkAgentModel, the warning, and the slot of the children (04-07)"
provides:
  - "subagentDefaultOf: what CLAUDE_CODE_SUBAGENT_MODEL gives, a model with a key, or the reason why it cannot run"
  - "The variable as the third source of the model of a call and of a fork"
  - "createChangedCalls: the hooks see a call as the model wrote it"
  - "agentScope and cwd of a call count when the extension looks for the installed agent"
  - "The row D-CPL4-04, the section on the variable in docs/env-vars.md, and five ledger rows"
affects: [04-verification]

actuals:
  tokens: 87499
  tasks: 3
  commits: 4
  plan_head_before: a3489c44a7b1134bca565ccc17c18112f3553d94
  plan_head_after: 27ab83e859bd15758c5af7fbd92e74c1ae539921
commits: 4
plan_head_before: a3489c44a7b1134bca565ccc17c18112f3553d94
plan_head_after: 27ab83e859bd15758c5af7fbd92e74c1ae539921

tech-stack:
  added: []
  patterns:
    - "A handler that must stand on both sides of the hooks registers its first part and returns the function that registers its last part"
    - "The event of a tool call gets a new input object, because a tool in the background still reads the old one"

key-files:
  created:
    - extensions/pi-claude-marketplace/orchestrators/agent-models/changed-calls.ts
    - extensions/pi-claude-marketplace/orchestrators/agent-models/subagent-default.ts
    - test/orchestrators/agent-models/changed-calls.test.ts
    - test/orchestrators/agent-models/subagent-default.test.ts
  modified:
    - .planning/PROJECT.md
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/STACK.md
    - .planning/codebase/STRUCTURE.md
    - .planning/phases/02-every-row-and-the-corrected-documents/02-MAINTAINER-LIST.md
    - CHANGELOG.md
    - docs/agents-compatibility.md
    - docs/env-vars.md
    - docs/parity/README.md
    - docs/parity/settings-and-variables.md
    - docs/skills-commands-compatibility.md
    - docs/workflows-compatibility.md
    - extensions/pi-claude-marketplace/child-hooks.ts
    - extensions/pi-claude-marketplace/domain/agent-model.ts
    - extensions/pi-claude-marketplace/domain/fork-plan.ts
    - extensions/pi-claude-marketplace/edge/agent-model.ts
    - extensions/pi-claude-marketplace/fork-child.ts
    - extensions/pi-claude-marketplace/index.ts
    - extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts
    - extensions/pi-claude-marketplace/orchestrators/agent-models/installed-agent.ts
    - extensions/pi-claude-marketplace/orchestrators/agent-models/scope-settings.ts
    - extensions/pi-claude-marketplace/orchestrators/fork/plugin-agent.ts
    - extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts
    - extensions/pi-claude-marketplace/shared/agent-model-slot.ts
    - features/agent/invocation.feature
    - features/hook/agent-tool.feature
    - features/lib/real-subagent-child.ts
    - features/skill/fork.feature
    - features/step_definitions/companion.steps.ts
    - parity/settings-and-variables.json
    - scripts/check-parity-ledger.mjs
    - test/child-hooks.test.ts
    - test/domain/agent-model.test.ts
    - test/domain/fork-plan.test.ts
    - test/edge/agent-model.test.ts
    - test/fork-child.test.ts
    - test/index.test.ts
    - test/integration/agent-model-conformance.test.ts
    - test/orchestrators/agent-models/agent-start.test.ts
    - test/orchestrators/agent-models/installed-agent.test.ts
    - test/orchestrators/agent-models/scope-settings.test.ts
    - test/orchestrators/fork/plugin-agent.test.ts
    - test/orchestrators/fork/run-fork.test.ts
    - test/shared/agent-model-slot.test.ts

key-decisions:
  - "The hooks get a launch and a result with the model that the call asked for, and a launch that cannot be told apart stays as it is"
  - "A fork knows from its frontmatter whether its skill has a model key, so an empty model keeps the variable out too"
  - "A fork warns about its model only once pi-subagents took its agent, so a fork that runs in the session is quiet"
  - "The agentScope and the cwd of a call count when the extension looks for the installed agent"

patterns-established:
  - "An outline whose rows pass before the change gets one trial for each condition, with that condition taken out"

requirements-completed: [PMDL-03]

coverage:
  - id: D1
    description: "The variable gives a plugin agent its model when neither its file nor the call names one, for each entry of tasks and each step of a chain"
    requirement: PMDL-03
    verification:
      - kind: e2e
        ref: "features/agent/invocation.feature#CLAUDE_CODE_SUBAGENT_MODEL selects the model of an agent only when neither its file nor the call names one"
        status: pass
      - kind: e2e
        ref: "features/agent/invocation.feature#CLAUDE_CODE_SUBAGENT_MODEL selects the model of each agent of a call with several tasks and of a chain"
        status: pass
      - kind: integration
        ref: "test/integration/agent-model-conformance.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "A value that cannot run gives the conversation's model and one warning that names the variable"
    requirement: PMDL-03
    verification:
      - kind: e2e
        ref: "features/agent/invocation.feature#A value of CLAUDE_CODE_SUBAGENT_MODEL that cannot run gives the conversation's model, with one warning"
        status: pass
    human_judgment: false
  - id: D3
    description: "The hooks see each call and each launch as the model wrote it"
    requirement: PMDL-03
    verification:
      - kind: e2e
        ref: "features/hook/agent-tool.feature#A PostToolUse hook sees an Agent call as the model wrote it when CLAUDE_CODE_SUBAGENT_MODEL selects the model"
        status: pass
      - kind: e2e
        ref: "features/hook/agent-tool.feature#A PreToolUse hook sees each child of a tasks call as the model wrote it when CLAUDE_CODE_SUBAGENT_MODEL selects the model"
        status: pass
    human_judgment: false
  - id: D4
    description: "A fork takes the variable only when neither its skill nor its agent names a model"
    requirement: PMDL-03
    verification:
      - kind: e2e
        ref: "features/skill/fork.feature#A typed skill that forks runs its child on the model of CLAUDE_CODE_SUBAGENT_MODEL only when neither the skill nor its agent names one"
        status: pass
    human_judgment: false
  - id: D5
    description: "Nothing writes the text of the variable into a call or an agent file, and the user's overrides win over it"
    requirement: PMDL-03
    verification:
      - kind: unit
        ref: "test/orchestrators/agent-models/agent-start.test.ts"
        status: pass
      - kind: unit
        ref: "test/orchestrators/agent-models/subagent-default.test.ts"
        status: pass
    human_judgment: true
    rationale: "The two prohibitions of the plan ask for a reader's judgment"
  - id: D6
    description: "The ledger, the documents, the decisions, and the changelog say how far the variable reaches"
    requirement: PMDL-03
    verification:
      - kind: other
        ref: "npm run check:parity, and list-fits.mjs of plan 03-02"
        status: pass
    human_judgment: true
    rationale: "A maintainer must judge the two limits and the five proposals"

duration: 60 min
completed: 2026-12-27
status: complete
---

# Phase 4 Plan 09: CLAUDE_CODE_SUBAGENT_MODEL Summary

**`CLAUDE_CODE_SUBAGENT_MODEL` gives plugin agents and forks their model when neither the start nor the agent names one, and the hooks still see each call as the model wrote it**

## Task commits

1. **Task 1: the variable for calls, and clean input for the hooks** - `4f5a10b` (feat)
2. **Task 2: the variable for forks** - `6c42749` (feat)
3. **Task 3: the ledger, its script and pages, and the maintainer's list** - `022584b` (docs)
4. **Task 3: the documents, the decisions, and the changelog** - `27ab83e` (docs)

## Callers and handlers traced

| Changed | Called by | Effect |
| --- | --- | --- |
| `createAgentStarts` of `agent-start.ts` | `edge/agent-model.ts` | One more source behind the agent's file. An entry with a model of its own keeps its path |
| `forkAgentModel` of `agent-start.ts` | `run-fork.ts` | Takes a missing file model too, and leaves the definition as it is. `forkVariableModel` stands beside it |
| `agentEntries`, `requestedAgent` of `run-settings/start-limits.ts` | `judgeAgentCall`, `judgeSkillCall`, `agent-start.ts`, and now `changed-calls.ts` | Not changed. The containers of a call count as entries too |
| `registerAgentStarts` and its two siblings of `edge/agent-model.ts` | `index.ts`, `child-hooks.ts`, `fork-child.ts` | Each registers the handlers before the hooks and returns the function that registers the last one |
| The state of `shared/agent-model-slot.ts` | `edge/agent-model.ts`, `child-hooks.ts`, `fork-child.ts` | Its member for the starts returns that function |
| `resolveForkAgent` of `fork/plugin-agent.ts` | `run-fork.ts` | One more field, `takesVariable` |
| `forkFrontmatterOf` of `domain/fork-plan.ts` | The typed start, the read of a skill, and the command tool | One more optional field, `namesModel` |
| `ForkRunnerOptions.env` | `index.ts` leaves it out, so it is `process.env` | Its type is wider |

The handlers of a call, in the order of a main session: the early tool limits, the launch that gets its old model back, the hooks, the late tool limits, and last the handler that writes the model. At the result of a call, our handler comes before the hooks and gives the event a copy of the input. Pi passes one event through all handlers, so the hooks and every later extension see that copy.

## How each proof failed before the change

**The three scenarios about calls and the two about hooks** ran before any source changed: `5 scenarios (5 failed)`, `72 steps (64 passed, 3 skipped, 5 failed)`.

| Scenario | How it failed |
| --- | --- |
| Neither its file nor the call names one | Call 2 ran on `faux/faux-1` and not on `faux/claude-haiku-5-5`. The other calls were right |
| Several tasks and a chain | Calls 2, 3, 5, and 6 ran on `faux/faux-1` |
| A value that cannot run | The step with the warning found `[]` |
| `PostToolUse` sees the call as written | Call 2 ran on `faux/faux-1` |
| `PreToolUse` sees each child as written | Call 2 ran on `faux/faux-1` |

The two hook scenarios need a second trial, because the model alone made them fail. With the two early handlers switched off, both failed at `the hooks record these runs:`. The input held `"model":"faux/claude-haiku-5-5"`, which the model never wrote.

**The user's agent and `agentScope`.** With the check of `agentScope` taken out, call 2 ran on `faux/faux-1`, because the extension found the project's agent, whose file names a model.

**The conformance case.** With the branch of the variable taken out, the children of a session, of a child in the foreground, and of a child in the background ran on the model of the parent. Now they run on Haiku. `/run` stays on the parent's model, which is the first limit.

**The outline about forks**, before the change: `5 scenarios (2 failed, 3 passed)`.

| Row | Before | With its condition taken out |
| --- | --- | --- |
| No `model`, no `agent` | failed: `faux/faux-1`, not `faux/claude-haiku-5-5` | |
| `agent: demo:reviewer`, which names no model | failed in the same way | |
| `agent: demo:editor`, which names `sonnet` | passed | failed: `faux/claude-haiku-5-5`, not `faux/claude-sonnet-5-6` (every plugin agent took the variable) |
| `model: inherit` in the skill | passed | failed: `faux/claude-haiku-5-5`, not `faux/faux-1` (`namesModel` was not read) |
| `agent: Explore` | passed | failed: `faux/claude-haiku-5-5`, not `faux/faux-1` (the built-in agents took the variable) |

That trial gave `5 scenarios (2 passed, 3 failed)`. Unit cases hold the same rows, and `Plan`, an agent that does not exist, an empty `model`, a fork in the background, a value that cannot run, and a fork that runs in the session.

## Limits, with their reasons

Both stand in the row `env.var.CLAUDE_CODE_SUBAGENT_MODEL`, with PLDG-09. Success criterion 4 of the phase holds with both limits of D-CPL4-09.

| Limit | Why |
| --- | --- |
| An agent that a workflow, `/run`, or another extension starts does not get the value | No extension can set the model of such a start. The other way would write a model into each agent file that names none. That would switch off `subagents.defaultModel` |
| An agent that no plugin installed does not get the value | This extension serves plugins and leaves the user's own agents alone |

The second limit also names the agents that an earlier release installed with no model in their file. They take the variable, also when their plugin names a model, until a reinstall.

A small gap that no row names: the `subagent_launch` call of pi-subagents holds no `agentScope`, so the warning for a launch can look at the agent of the other scope with the same name.

## Numbers of the ledger

| Number | Before | After |
| --- | ---: | ---: |
| Rows, whole ledger | 1,379 | 1,384 |
| Rows of settings-and-variables (`AREAS`) | 113 | 118 |
| Rows that work, whole ledger | 574 | 575 |
| Limits that need a yes or a no (PLDG-09) | 81 | 83 |
| Rows and limits that the closed gate refuses | 1031 | 1037 |

`list-fits.mjs` prints `the list fits the ledger`.

## Checks

| Check | Result |
| --- | --- |
| Direct coverage of all 14 changed source files | 100% |
| The whole conformance test, on the last commit before this file | Pass |
| `agent/invocation`, `hook/agent-tool`, `hook/foreground-children`, `hook/agent-usage` (adapter profile) | 80 scenarios passed. The last two files are unchanged |
| `skill/fork`, `skill/run-model` (adapter profile) | 80 scenarios passed. `run-model.feature` is unchanged |
| The verify command of Task 3 | Exit 0 |
| `npm run lint` after `node_modules/.cache/eslint` was deleted | Pass |
| `npm run --silent check:static` | Pass |
| `test/architecture/no-factory-time-probe.test.ts` | Pass |
| `package-lock.json` | Unchanged |

`npm run check:merge` and the whole behavioral suite did not run here. The first belongs to the orchestrator, and the second to the end of the phase.

| Acceptance criterion | Result |
| --- | --- |
| The titles of the five scenarios of Task 1, and `subagent-default.ts` | 1 each |
| The title of the outline of Task 2 | 1 |
| No scenario of `features/skill/run-model.feature` changed | Yes |
| `env.var.ANTHROPIC_DEFAULT_OPUS_MODEL`, `env.var.CLAUDE_CODE_DISABLE_LEGACY_MODEL_REMAP` | 1 each |
| `CLAUDE_CODE_SUBAGENT_MODEL` in `docs/env-vars.md` | 3 |
| `D-CPL4-04 (parity-ledger` in `PROJECT.md` | 1 |
| `which has no effect here yet` in the ledger | 0 |

## Decisions Made

- **A launch that cannot be told apart stays as it is.** When two entries of one call name the same agent, got the same model, and asked for different ones, the handler does not guess.
- **The memory of changed calls holds 64 calls** and is empty after each `session_start`. A result does not end it, because the children of a call in the background ask after the result.
- **An empty `model` in a skill keeps the variable out**, as the plan says. `RunSettings` turns a blank value into none, so the fork reads the key itself.
- **A fork warns only when pi-subagents took its agent.** Before, a fork that then ran in the session had already warned about the model of a child that never started. This also holds for the warning of plan 04-07.
- **The second limit names the agents of earlier releases**, as the orchestrator asked, and not a third limit.
- **A step of the workflow engine counts to the first limit**, because the engine chooses its model and no tool call of `subagent` starts it.

## Deviations from Plan

### Auto-fixed issues

**1. [Rule 1 - Bug] The `agentScope` and the `cwd` of a call did not count**

- **Found during:** Task 1, from "Small gaps" in the summary of plan 04-07
- **Issue:** The handler could look at the project's agent although the call asked for the user's, and the other way around.
- **Fix:** `scope-settings.ts` finds the project of a folder as pi-subagents does, `installed-agent.ts` can look at the user scope only, and `agent-start.ts` reads both fields. One scenario and unit cases fail without it.
- **Commit:** `4f5a10b`

**2. [Rule 3 - Blocking] More files than the plan lists in Task 1**

- **Issue:** The clean input needs a memory of the calls and a handler on each side of the hooks, also in the children.
- **Fix:** The new module `changed-calls.ts`, and changes in `shared/agent-model-slot.ts`, `child-hooks.ts`, and `fork-child.ts`. `allowedModel` moved to `domain/agent-model.ts`, so that the variable and the agent's file share it. The test harness `real-subagent-child.ts` can pass variables.
- **Commit:** `4f5a10b`

**3. [Rule 1 - Bug] A fork that runs in the session warned about its child**

- **Found during:** Task 2, by a unit case
- **Issue:** The fork chose the model before it asked pi-subagents, so it warned also when no child ran.
- **Fix:** The warning comes after the registration of the agent.
- **Commit:** `6c42749`

### Differences without effect

- `domain/fork-plan.ts` changed, and `index.ts` did not in Task 2: the runner already reads `process.env`.
- The conformance case also starts `/run`, so the first limit has a test.
- `docs/workflows-compatibility.md` shows more changed lines than one, because the formatter set the width of its table again.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next steps

- The maintainer reads D-CPL4-04 and D-CPL4-09, answers the two limits, and says whether the five variables may wait.
- The orchestrator marks PMDL-03. `requirements.ready-ids` names it as ready.

## Self-Check: PASSED

The created files exist, the four commits are ancestors of `HEAD`, and no commit deletes a file.
