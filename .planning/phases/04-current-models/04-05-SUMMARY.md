---
phase: 04-current-models
plan: "05"
subsystem: agents
tags: [claude-models, virtual-models, hooks, model-scope, parity-ledger, decision]

requires:
  - phase: 04-current-models
    provides: "The virtual models of the provider claude-plugins with their router, and the list of its limits (04-04)"
provides:
  - "realModel in domain/agent-model.ts: the real model behind a session on one of our models"
  - "Hook inputs, matchers, and the model choice of a skill, a command, and a prompt or agent hook never see a claude-plugins model"
  - "readScopeSettings in orchestrators/agent-models/scope-settings.ts: subagents.modelScope from the files that pi-subagents reads"
  - "The step `pi runs with the scripted model, these extra models, and these companions:`"
  - "The route in the row D-CPL4-09, with its limits and their reasons"
affects: [04-06, 04-07, 04-09]

actuals:
  tokens: 71486
  tasks: 2
  commits: 5
  plan_head_before: 8d8241193b29a758d9c7f4108c08b07d911a8cd0
  plan_head_after: 404d9b38c4e8bbe6584755e1a7f7d3e4df58ea4c

tech-stack:
  added: []
  patterns:
    - "A reader outside the router takes the model of a session through realModel, and looks a name up among physicalModels only"

key-files:
  created:
    - extensions/pi-claude-marketplace/orchestrators/agent-models/scope-settings.ts
    - test/orchestrators/agent-models/scope-settings.test.ts
  modified:
    - extensions/pi-claude-marketplace/domain/agent-model.ts
    - extensions/pi-claude-marketplace/domain/model-scope.ts
    - extensions/pi-claude-marketplace/edge/run-model.ts
    - extensions/pi-claude-marketplace/bridges/hooks/hook-model.ts
    - extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts
    - extensions/pi-claude-marketplace/bridges/hooks/model-resume.ts
    - extensions/pi-claude-marketplace/bridges/hooks/translation-context.ts
    - extensions/pi-claude-marketplace/orchestrators/agent-models/virtual-models.ts
    - extensions/pi-claude-marketplace/shared/agent-model-slot.ts
    - extensions/pi-claude-marketplace/index.ts
    - features/hook/model-switch.feature
    - features/skill/run-model.feature
    - features/lib/real-subagent-child.ts
    - parity/agents.json
    - parity/workflows.json
    - docs/env-vars.md
    - docs/workflows-compatibility.md
    - docs/hooks-compatibility.md
    - .planning/PROJECT.md
    - CHANGELOG.md

key-decisions:
  - "An answer from before the last change of the session's model does not name the real model"
  - "A switch to one of our models that no model can run starts no PostModelSwitch hook"
  - "The router reads the two settings files itself, because Pi gives an extension only the merged settings"

patterns-established:
  - "A new reader of ctx.model decides first whether it holds the model (raw) or names it to someone (realModel)"

# PMDL-01 also needs the plans that change the agent files. The query returns no ready id.
requirements-completed: []

coverage:
  - id: D1
    description: "A PostModelSwitch hook gets and matches the real Claude model behind claude-plugins/opus"
    requirement: PMDL-01
    verification:
      - kind: e2e
        ref: "features/hook/model-switch.feature#A switch to a model of the plugin agents names the Claude model behind it in the hook input"
        status: pass
    human_judgment: false
  - id: D2
    description: "A session on one of our models gets that model back after pi was killed in a skill's run"
    requirement: PMDL-01
    verification:
      - kind: e2e
        ref: "features/skill/run-model.feature#A session on a model of the plugin agents is back on it after pi was killed during the run of a skill with a model"
        status: pass
    human_judgment: false
  - id: D3
    description: "The project's subagents.modelScope replaces the user's whole, as in pi-subagents"
    requirement: PMDL-01
    verification:
      - kind: integration
        ref: "test/integration/agent-model-conformance.test.ts#D-CPL4-09: the subagents.modelScope of the project replaces the user's for our models too"
        status: pass
      - kind: unit
        ref: "test/orchestrators/agent-models/scope-settings.test.ts, test/domain/model-scope.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "One row of the decisions says how a subagent gets its model and what the route cannot do"
    requirement: PMDL-01
    verification: []
    human_judgment: true
    rationale: "A maintainer must judge whether the row reads well and whether each limit is acceptable"

duration: 36 min
completed: 2026-12-27
status: complete
---

# Phase 4 Plan 05: The Name Behind an Agent Model Summary

**Hooks, skills, and hook models now see the real Claude model of a session that runs on a `claude-plugins` model, the router reads `subagents.modelScope` as pi-subagents does, and the row D-CPL4-09 holds the route with its limits**

## Performance

- **Duration:** 36 min
- **Tasks:** 2 of 2
- **Commits:** 5 before this file
- `actuals.tokens` counts the whole diff. Padded tables and the long lines of `PROJECT.md` make up a large part of it: without the Markdown files it is 23,744.

## Task Commits

1. **Task 1: the real model for every reader** - `185f7ea` (fix)
2. **Added by the orchestrator: the project's model list** - `4d90b4c` (fix)
3. **Task 2: the ledger with its pages and the numbers of the list** - `fb0951a` (docs)
4. **Task 2: the documents, the decision, and the changelog** - `3af8931` (docs)
5. **Task 2: a correction of limit (d) in the decision** - `404d9b3` (docs)

## The readers of Pi's model and of its lists

| Reader | What it reads | What it does with one of our models |
| --- | --- | --- |
| `edge/run-model.ts` | `ctx.model`, `getAll()`, `getAvailable()` | It takes the real model of the session and looks among `physicalModels` of both lists |
| `edge/command-tool.ts`, `edge/command-invocation.ts`, `edge/skill-read.ts`, `edge/skill-aliases.ts` | `ctx.model` | They go through `resolveRunModel`, or pass the model to the run record, which must hold the raw one |
| `orchestrators/run-settings/run-record.ts`, `edge/run-settings.ts` | `ctx.model`, `find()` | They keep the raw model and give it back, so a session on `claude-plugins/opus` returns to it |
| `bridges/hooks/hook-model.ts`, for `dispatch-prompt.ts` and `dispatch-agent.ts` | `ctx.model`, both lists | It takes the real model of the session and looks among `physicalModels` |
| `bridges/hooks/model-switch.ts` | `event.model`, `event.previousModel` | Target, source, matcher, and costs come from the real models |
| `bridges/hooks/model-resume.ts` | The branch and `ctx.model` | It compares the raw models, and `model-switch.ts` turns both into real ones |
| `bridges/hooks/model-switch-cost.ts` | The models it is given, and the names in the answers | Both are real already |
| `bridges/hooks/translation-context.ts`, for the `SessionStart` input | `ctx.model` | It gives the id of the real model |
| The own-switch mark (`shared/own-model-switch.ts`) | `event.model` | Raw is right, because it compares a switch with its own target |
| `index.ts` (`follow`) and `virtual-models.ts` | `ctx.model`, both lists | They handle our models themselves, and the router uses `physicalModels` |
| `orchestrators/fork/run-fork.ts` | The model of the start | It gets the answer of `resolveRunModel`, which is real |

## How each new case failed before the change

- **The switch.** `features/hook/model-switch.feature:131` ended with 11 passed steps and 1 failed one. `to_model` and `requested_model` were `opus`, and both hooks ran, `newer` and `older`. Expected were `claude-opus-5-6` and only `newer`.
- **The killed run.** pi's model was `faux/claude-haiku-5-5`, the model of the skill, and not `claude-plugins/opus`. The heal ran before our models were registered.
- **The project's model list.** The child asked `pg3-loopback/claude-opus-4-8`. Expected was `pg3-loopback/claude-opus-5-5`, because the project has a `modelScope` without `enforce`, and pi-subagents then enforces nothing. The router had taken `enforce` from the user's part.

## The ledger

| Number | Before | After |
| --- | ---: | ---: |
| Rows and limits that the closed gate refuses | 1028 | 1026 |
| Limits that wait | 308 | 306 |
| Limits that wait for a requirement of an area | 105 | 103 |
| Rows of the area agents that work, and that work with a limit | 21 and 10 | 22 and 9 |

`agent.behavior.call-sets-model-effort-and-folder` has no limit left and works. `workflow.agent.model` keeps its first limit (PWFL-05). Both cite the scenario that failed before plan 04-04.

## Checks

All of these ran on `3af8931`. Only one sentence of `PROJECT.md` changed after it, in `404d9b3`, whose hook ran the parity gate.

| Check | Result |
| --- | --- |
| Verify command of Task 1 | Pass: direct coverage 100%, and the four features |
| Verify command of Task 2 | Pass: `the list fits the ledger` |
| Direct coverage of every pair that changed since the base | 100% |
| `npm run lint` after `node_modules/.cache/eslint` was deleted | Pass, no finding |
| `npm run --silent check:static` | Pass |
| The whole `agent-model-conformance.test.ts` | Pass |
| `features/workflow/agent-steps.feature`, `features/plugin/subagent-child.feature` | Pass, 47 scenarios |
| `package-lock.json` | Unchanged |

| Acceptance criterion | Result |
| --- | --- |
| The scenario title in `model-switch.feature`, at least 1 | 1 |
| `these extra models, and these companions:` in `companion.steps.ts`, at least 1 | 1 |
| `physicalModels` in `run-model.ts` and in `hook-model.ts` | 3 and 3 |
| `The workflow engine looks for a Claude name such as` in `parity/workflows.json`, 0 | 0 |
| `refuses an alias of Claude Code` in `parity/agents.json`, 0 | 0 |
| `PI_CLAUDE_MARKETPLACE_AGENT_MODELS` in `docs/env-vars.md`, at least 1 | 3 |
| `amended by D-CPL4-09` in `PROJECT.md`, at least 1 | 2 |
| The row names each limit of `04-04-SUMMARY.md` with its reason | Yes, limits (a) to (k). The limit about both settings files is gone |

## Decisions Made

- **An answer counts only when it is newer than the last change of the model.** The plan says "the last assistant message of the branch". After a switch to `claude-plugins/opus`, that message still names the model before the switch.
- **A switch to one of our models that no model can run starts no hook**, with one debug line. The hook would otherwise get our id. A source that nobody can name is left out of the input.
- **A switch between two names of the same real model still runs the hooks**, because a guard must not miss a switch. A resume with the same real model runs none.
- **A child before its first answer is named without the session above it**, which only the router knows. No hook input with a model is sent there.
- **The router reads the settings files on each choice, without a cache.** pi-subagents reads them for each start too.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] A session on one of our models kept a skill's model after pi was killed**

- **Found during:** Task 1, in the trace of the run record
- **Issue:** The heal at `session_start` looked up `claude-plugins/opus` before our models were registered, so it did not find it.
- **Fix:** `index.ts` registers the models before the run settings. A child still registers them after the hooks bridge.
- **Files:** `index.ts`, `test/index.test.ts`, `features/skill/run-model.feature`, and the steps for a saved session
- **Commit:** `185f7ea`

### Added by the orchestrator

**2. The router read the model list of the user and of the project merged**

- **Fix:** `scope-settings.ts` reads the two files and finds the project as pi-subagents 0.91.0 does, `subagents.projectRootResolution` included. The project counts only while Pi trusts it.
- **For plan 04-07:** `modelScopeOf` now takes `{ user, project }` and no longer one settings object. `readScopeSettings(cwd, projectTrusted)` gives that value. `AgentModelsPi` no longer has `getSettings`.
- **What remains:** the router starts from the folder in which the child works. pi-subagents starts from the folder that the call names, and else from that of the session. A child whose folder is another one, as in a git worktree without the settings file, can get other settings from the router. The row names this as limit (d).
- **Commit:** `4d90b4c`

## Known Stubs

None.

## Threat Flags

| Flag | File | Description |
| --- | --- | --- |
| threat_flag: file read at a trust boundary | `extensions/pi-claude-marketplace/orchestrators/agent-models/scope-settings.ts` | The process of a child now reads `settings.json` of the agent folder and of a trusted project itself. It writes nothing, and it reads nothing of a project that Pi does not trust. A file that cannot be read holds no choice back, and pi-subagents starts nothing with such a file. A trusted project can replace the user's list, as it can in pi-subagents |

T-04-37 and T-04-38 of the plan are mitigated: one scenario holds a hook that runs and one that does not, and unit cases hold both lists.

## Next Phase Readiness

- Plans 04-06 and 04-07 can use the step with extra models and companions.
- Plan 04-07 writes about agents with a `model`. The documents say nothing about them yet.
- Plan 04-09 can extend the row D-CPL4-09.

## Self-Check: PASSED

Both created files exist, and the five commits are ancestors of `HEAD`.
