---
phase: 04-current-models
plan: "04"
subsystem: agents
tags: [claude-models, virtual-models, pi-subagents, model-scope, conformance]

requires:
  - phase: 04-current-models
    provides: "resolveClaudeModel with the 5.6 models and its step to an older version (04-01)"
provides:
  - "The virtual models of the provider claude-plugins, and the router that chooses the real model at each message"
  - "agentModelOf, agentModelValue, resolveAgentModel, and physicalModels in domain/agent-model.ts"
  - "modelScopeOf in domain/model-scope.ts: the user's subagents.modelScope by the rules of pi-subagents"
  - "PI_CLAUDE_MARKETPLACE_AGENT_MODELS: the hand-over to a background child"
  - "test/integration/agent-model-conformance.test.ts: which model a real child asks for, for each way to start it"
affects: [04-05, 04-06, 04-07, 04-08, 04-09]

actuals:
  tokens: 45222
  tasks: 2
  commits: 2
  plan_head_before: f2f7bc370d083c163e0a0032db749db60d00adb6
  plan_head_after: 94016c02c163be6aef2b1d4f4b0ab7eede4b921a

tech-stack:
  added: []
  patterns:
    - "A router of Pi's virtual models decides in the process that sends the request"
    - "One slot on globalThis holds what the sessions of one process share, and one variable holds what a background child inherits"
    - "One real Pi of a conformance test makes many starts, and the provider's requests tell which child asked which model"

key-files:
  created:
    - extensions/pi-claude-marketplace/domain/agent-model.ts
    - extensions/pi-claude-marketplace/domain/model-scope.ts
    - extensions/pi-claude-marketplace/shared/agent-model-slot.ts
    - extensions/pi-claude-marketplace/orchestrators/agent-models/virtual-models.ts
    - extensions/pi-claude-marketplace/orchestrators/agent-models/child-models.ts
    - extensions/pi-claude-marketplace/orchestrators/agent-models/installed-models.ts
    - test/integration/agent-model-conformance.test.ts
  modified:
    - extensions/pi-claude-marketplace/child-hooks.ts
    - extensions/pi-claude-marketplace/index.ts
    - extensions/pi-claude-marketplace/platform/pi-api.ts
    - extensions/pi-claude-marketplace/bridges/hooks/hook-model.ts
    - features/lib/real-subagent-child.ts
    - features/agent/invocation.feature
    - features/workflow/agent-steps.feature
    - .fallowrc.json
    - .github/workflows/ci.yml

key-decisions:
  - "Every child, not only a background one, writes its own real model into the variable around a call that starts agents, and puts the model of the main session back after it"
  - "The variable leaves the six words out, because each child registers them without it"
  - "The integration job of CI gets 15 minutes, although 10 would still pass the rule of 1.5 times"

patterns-established:
  - "A new way to start a subagent gets a row in the conformance test before an agent file relies on it"

# PMDL-01 also needs the plans that change the agent files.
requirements-completed: []

coverage:
  - id: D1
    description: "A subagent on claude-plugins/opus runs on the newest Opus with a key, or on the model of its session when that is an Opus"
    requirement: PMDL-01
    verification:
      - kind: integration
        ref: "test/integration/agent-model-conformance.test.ts#D-CPL4-09: a child in the foreground runs on the model that its agent's name selects"
        status: pass
      - kind: integration
        ref: "test/integration/agent-model-conformance.test.ts#D-CPL4-03: a child of the family of its session's model runs on the session's model"
        status: pass
    human_judgment: false
  - id: D2
    description: "The same holds for every way to start a subagent, a background child and a nested child included"
    requirement: PMDL-01
    verification:
      - kind: integration
        ref: "test/integration/agent-model-conformance.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "One of our models never selects a real model that the user's subagents.modelScope leaves out"
    requirement: PMDL-01
    verification:
      - kind: integration
        ref: "test/integration/agent-model-conformance.test.ts#T-04-34: a subagent on one of our models stays inside the user's subagents.modelScope"
        status: pass
      - kind: unit
        ref: "test/domain/model-scope.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "A call and a workflow step that name a Claude family run on a model with a key"
    requirement: PMDL-01
    verification:
      - kind: e2e
        ref: "features/agent/invocation.feature#A call that names a Claude family runs the agent on a model of that family"
        status: pass
      - kind: e2e
        ref: "features/workflow/agent-steps.feature#A workflow step that names a Claude family runs on the session's model when no provider has a key for that family"
        status: pass
    human_judgment: false
  - id: D5
    description: "Pi never starts on one of the new models by itself, and a failed registration never stops a child"
    requirement: PMDL-01
    verification:
      - kind: unit
        ref: "test/orchestrators/agent-models/virtual-models.test.ts, test/child-hooks.test.ts, test/index.test.ts"
        status: pass
    human_judgment: false

duration: 85 min
completed: 2026-12-27
status: complete
---

# Phase 4 Plan 04: The Models of Agents Summary

**Pi knows one virtual model of the provider `claude-plugins` for each Claude name that an agent can hold, its router chooses the real model when the subagent sends its request, and a conformance test with real children holds that for every way to start a subagent**

## Performance

- **Duration:** 85 min, with two restarts of the container
- **Tasks:** 2 of 2
- **Files:** 24 changed, 13 of them new
- **Time of the conformance test:** 166 s in the last run and 217 s in the slowest one, with seven Pis

## Accomplishments

- A main Pi registers the six words and the models of the installed agents at the start of a session, at a change of the model, and before each call of `subagent`, `subagent_workflow`, or `workflow`. It does so only beside another model with a key, and only with pi-subagents or the workflow engine.
- A child in Pi's own process gets the models through the slot on `globalThis`. A background child gets them through `PI_CLAUDE_MARKETPLACE_AGENT_MODELS`, also when it does not load this extension.
- An agent of the family of its session's model runs on the model of the session. Any other family gives its newest version with a key, and a family without a key gives the model of the session.
- While `subagents.modelScope` is enforced, a child on one of our models runs only on a model that the list for all agents holds.
- No generated agent file changed, and no commit names a file under `bridges/agents/`.

## Task Commits

1. **Task 1: the route for a child in the foreground** - `31b4eed` (feat)
2. **Task 2: every other start, the background child, and the scope** - `94016c0` (feat)

## The callers

| Function | Caller | Effect |
| --- | --- | --- |
| `childHooks` (`child-hooks.ts`) | pi-subagents, in each child of a session | It registers the models first, in every process. The hooks still attach only in Pi's own process |
| `resolveClaudeModel` | `edge/run-model.ts`, `bridges/hooks/hook-model.ts`, and now `domain/agent-model.ts` | The function did not change |
| `selectPromptModel` (`bridges/hooks/hook-model.ts`) | `dispatch-prompt.ts` and `dispatch-agent.ts` | Only its type changed (see the deviations) |
| `THINKING_LEVELS` (`platform/pi-api.ts`) | The file itself, and now the router | It is exported |
| `withMainRun`, `installPlugin`, `writePiConfiguration`, `startProvider`, `assertCallsAnswered` (harness) | The runs of `features/lib/real-subagent-child.ts` | The runs of before keep their options. The scenarios with real children pass |

## The starts, and the case that proves each

Each case is in `test/integration/agent-model-conformance.test.ts`. "Every way" is `every way of one Pi to start a subagent gives it the model that its agent's name selects`, and "Nested" is `an agent that a subagent starts gets the model that its name selects`.

| Start | The child asked | Case |
| --- | --- | --- |
| One call in the background, session on another family | `claude-opus-5-5` | Every way |
| One call in the background, after a switch of the session to `claude-opus-4-8` | `claude-opus-4-8` | Every way |
| One call in the background, a full id | `claude-opus-5-5` | Every way |
| One call in the foreground, a full id one step down | `claude-sonnet-5` | Every way |
| One call in the foreground and one in the background, an id with a colon | `helper:free` | Every way |
| One call that names a real model | `claude-haiku-5-5` | Every way |
| `tasks` with two agents | `claude-opus-4-8`, `claude-haiku-5-5` | Every way |
| `subagent_workflow` in the foreground and in the background, each with a child in Pi's own process and one in a runner | the same two | Every way |
| A step of the workflow engine with `agentType` | `claude-haiku-5-5` | Every way |
| A background fork over the event bus, and a waiting fork | `claude-haiku-5-5` | Every way |
| `/run`, typed | `claude-haiku-5-5` | Every way |
| `options.chain`, workflow scripts off | `claude-opus-4-8`, `claude-haiku-5-5` | `each step of options.chain runs on the model that its agent's name selects` |
| One call in the background, only the main Pi loads this extension | `claude-haiku-5-5`, and `claude-opus-5-5` for a full id | `a child in the background that does not load this extension …` |
| Three agents of a child in the foreground, and of one in the background | `claude-haiku-5-5` twice, and the second provider's for the user's own agent | Nested |
| A background child of the family of a foreground child on `claude-opus-5-5` | `claude-opus-5-5` | Nested |
| A background fork of the main session after that | `claude-opus-4-8` | Nested |
| `/run` with `enforce`, and with `strict` and `claude-plugins/*` | Haiku, and `claude-opus-4-8` for the agent on Sonnet | `a subagent on one of our models stays inside the user's subagents.modelScope` |

Every start of the plan's table works. None had to become a limit.

## The assumed points

- **A1, `options.chain` and a start over RPC:** proven by the case of `options.chain` and by the row `a background fork, over the event bus`.
- **A2, the provider id `claude-plugins` is free:** proven by `Pi's own catalog has no provider with the id of the agent models`.
- **A3, a full id reaches each child in time:** proven by the rows `a full id` and `an id with a colon` of "Every way", and by the full id in the case where only the main Pi loads this extension.
- **A6, a background child inherits the variable of its parent:** proven by the row `after a switch of the session`, and by the two background rows of "Nested".

## Limits, for the decision row

- **`strict` without `claude-plugins/*` in the list:** pi-subagents refuses the start itself, because it compares the name of our model: `Model 'claude-plugins/haiku' is outside the configured subagent model scope (modelScope). Allowed patterns: …`.
- **`strict` with the session's model outside the list, and no allowed model for the agent:** the request fails with `The setting subagents.modelScope allows no model that can run claude-plugins/opus. Add one to its allow list.` (unit case).
- **The list of a single agent:** the router knows the list for all agents only, and not `subagents.modelScope.agents.<name>`. It reads `scoped` as `inherit`.
- **A `modelScope` in both settings files:** Pi gives an extension the two files merged, while pi-subagents takes the project's `modelScope` whole. So when a project sets only a part of the list, the router also sees the user's other parts. This can hold a choice back that pi-subagents allows, or the reverse for a key that the project overrides. No case covers it.
- **An agent that a child on one of our models starts:** pi-subagents counts that child as a session of the provider `claude-plugins`. An agent file with a bare id of two providers is refused: `Unknown subagent model 'claude-haiku-5-5' in the active Pi model registry. Closest registry models: …`. `subagents.agentOverridesByProvider` of the real provider does not reach the agent, without any message. From the main session both work, and one case holds all four.
- **Right after an install:** `/run`, a typed workflow command, and another extension's request make no call that reads the installed agents again. There, a full id or `provider/id` fails with `Unknown subagent model '…' in the active Pi model registry.` until `/reload`.
- **No model at all:** `No model with a key can run claude-plugins/<id>. Choose a model with /model, or sign in to a provider.`
- **Two children that start background agents at the same moment** share one environment, so one of these agents can follow the model of the other child. The plan names this edge for a runner process. It also holds for two children in Pi's own process.

## How each new case failed before the change

- **The three cases of Task 1**, on the tree before the plan: `the child of demo:newest sent the results of its 1 tool calls; its launch gave: … Unknown subagent model 'claude-plugins/opus' in the active Pi model registry.`, and the same assertion for `missing` and `follower`. The case about Pi's catalog passed. It guards an assumption and proves no change.
- **`A call that names a Claude family …`:** the step `the model calls run on these models` found only calls 1 and 2 on `faux/faux-1`, and no call on `faux/claude-haiku-5-5`.
- **`A workflow step that names a Claude family …`:** `no agent step of the workflow called the model`.
- **The cases of Task 2**, on the tree of the first commit:
  - "Every way": no request came from the child of one call in the background (a word, a full id, a colon), of the full ids in the foreground, of both `tasks`, of the runner child of each `subagent_workflow`, of the background fork, and of `/run`. The background child ended with `… not found. Use --list-models to see available models.`, and the full id with `Unknown subagent model 'claude-plugins/claude-opus-5-5-or-older' in the active Pi model registry.`
  - "Nested": no request came from the two parents and their three agents each, from the background child of the foreground child, and from the fork after it.
  - The case about the provider `claude-plugins`: no request came from the child and its agents.
  - Only the main Pi loads this extension: no request came from either child.
  - The scope: no request came from the four children that must run.
  - Rows that passed there already: a real model in the call, the workflow engine, the waiting fork, the in-process child of a workflow, and `options.chain`, all of which run in Pi's own process. They hold the first commit.
- **Two trials with the finished code changed:** without the step that puts the main session's model back, the fork after the nested start asked `claude-opus-5-5` and not `claude-opus-4-8`. With no scope in the router, both agents on Sonnet asked `claude-sonnet-5` and not `claude-opus-4-8`.

## Checks

| Check | Result |
| --- | --- |
| Verify command of Task 1: direct coverage, conformance test, three features | Pass, 78 scenarios, again on the last commit |
| Verify command of Task 2: direct coverage, `build:package`, two conformance tests | Pass, 12 cases on the last commit |
| Direct coverage of `agent-model`, `model-scope`, `agent-model-slot`, `child-models`, `installed-models`, `virtual-models`, `child-hooks`, `index`, `hook-model` | 100% each |
| `check:static` and `test:unpaired`, `no-factory-time-probe.test.ts` included | Pass, in the hook of the last commit |
| `features/hook/model-switch.feature` | Unchanged, and it passes |
| `fork.feature`, `run-model.feature`, `foreground-children.feature` | Pass, 86 scenarios. They use the changed harness and entry |
| Acceptance criteria of both tasks | Each met. `installedModel` stands 5 times in the harness |
| `package-lock.json` | Unchanged |

**The integration job of CI.** In its six newest runs, the job took between 1.55 and 2.1 minutes, with at most 61 s for the integration tests. The longest one and the slowest run of the conformance test here (3.6 minutes) make 5.7 minutes, and 1.5 times that is 8.6. The limit of 10 would still hold. It is now 15, because later plans add cases.

## Decisions Made

- **Every child writes its own model around a call that starts agents.** The plan asks this of a background child only. Without it, a background agent of a child in Pi's own process would follow the main session and not the child that starts it, against D-CPL4-03. The child puts the main session's model back when its call ends.
- **The variable leaves the six words out**, so the 200 ids and 16,384 bytes hold only the others. An id that does not fit stays out by the order of the names, with one debug line.
- **`installedModel` cases 1 and 3 of Task 1 share one Pi**, so both see `claude-opus-4-8` beside `claude-opus-5-5`. This saves a start of the fixture, and the newest of two is a stronger check.
- **The harness exports one object `realStarts`** with a reasoned `fallow-ignore` marker, because only a test uses it and a helper under `test/` would make the commit hook run every pair.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The type of a prompt hook's model failed the lint rules with an empty cache**

- **Found during:** Task 1
- **Issue:** `npm run lint` failed at two lines of `bridges/hooks/dispatch-prompt.ts`, which this plan does not touch. The base commit fails the same way. The change that gave `selectPromptModel` the type `PiModel` caused it, and the cache of ESLint hid it, because `dispatch-prompt.ts` itself did not change. CI lints with an empty cache, so it would fail there.
- **Fix:** `hook-model.ts` names the type of Pi's registry again.
- **Commit:** `31b4eed`

**2. [Rule 1 - Bug] A main session on one of our models lost its real model before each start**

- **Found during:** Task 2, in the review of the finished router
- **Issue:** The read before a call of the three tools recorded "no model" for a session on a virtual one, so its agents took the newest version.
- **Fix:** Only a change of the session's model drops the real one. A unit case holds it.
- **Commit:** `94016c0`

### Differences

- The plan expected `Model "claude-plugins/opus" not found` from the first cases. The main Pi refuses earlier, with `Unknown subagent model …`. The background child gives the expected text.
- The installed ids are read in a file of their own, `installed-models.ts`, so that `child-hooks.ts` does not load the index reader (step 4 of the plan asks for that).
- pi-subagents loads `child-hooks.ts` before the user's extensions, so in a background child the entry usually finds an empty slot and loads the router. The factory of the extension then registers the same models again, which replaces them.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

- Plan 04-05 can write the decision row from the limits above, and `docs/env-vars.md` needs `PI_CLAUDE_MARKETPLACE_AGENT_MODELS`.
- Plan 04-06 can let the agent files name these models, and then removes `installedModel` from the harness.
- `modelScopeOf` already takes the scoped models and the name of an agent, which plan 04-07 needs for the direct call. No production code passes them yet.

## Self-Check: PASSED

Every created file named above exists, and both commits are ancestors of `HEAD`.
