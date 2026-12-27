---
phase: 02-every-row-and-the-corrected-documents
plan: "12"
subsystem: docs
tags: [parity-ledger, workflows, pi-dynamic-workflows, cucumber]

requires:
  - phase: 01-the-ledger-and-its-gate
    provides: "The ledger, its pages, the gate, and the renderer"
  - phase: 02-every-row-and-the-corrected-documents
    provides: "The method of the rows, the seed, and the helper 02-area.mjs"
provides:
  - "The 58 rows of the workflow scripts, their agents, and the workflow tool, with their page and their map"
  - "Eight scenarios about the functions, the agents, the models, and the refusals of a workflow script"
affects: [the correction of the documents, the workflow requirements PWFL-01 to PWFL-05, the milestone audit]

actuals:
  tokens: 21958
  tasks: 2
  commits: 2
  plan_head_before: d194b634185bf8ce967ff5debecd6c8efdd7ec0d
  plan_head_after: 4fd601396314a6b8217b950748f775f1988bd293

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - parity/workflows.json
    - docs/parity/workflows.md
    - .planning/phases/02-every-row-and-the-corrected-documents/02-map/workflows.json
  modified:
    - docs/parity/README.md
    - features/workflow/agent-steps.feature
    - features/workflow/listing.feature
    - features/workflow/run.feature

key-decisions:
  - "MCP tools in the agents of a workflow are open under PWFL-02, because an agent gets none until the user changes the engine's settings"
  - "meta.title and meta.model have a row each, both open under PLDG-09"
  - "Six rows that work and that no practical scenario proves are open under PLDG-10"

patterns-established: []

requirements-completed: []

metrics:
  duration: "about 35 min"
  completed: 2026-12-26

coverage:
  - id: D1
    description: "The 58 functions, options, and limits of a workflow stand on their page, each with one state, its evidence, and its source"
    requirement: PLDG-03
    verification:
      - kind: other
        ref: "node 02-area.mjs check workflows, and CI=1 npm run check:parity"
        status: pass
    human_judgment: true
    rationale: "A script checks the form, the citations, and the states. A reader must judge if a scenario proves its sentence. Start with the rows of thin evidence."
  - id: D2
    description: "The new scenarios pass, and each was seen failing"
    verification:
      - kind: e2e
        ref: "node 02-area.mjs run workflows: 8 new scenarios, 12 runs passed"
        status: pass
    human_judgment: false

status: complete
---

# Phase 2 Plan 12: Workflows Summary

The ledger now has the 58 rows about the workflow scripts of a plugin: 14 work, 14 work with a limit, and 30 are open. The seed said 24, 13, and 21.

## Commits

| Task | Commit | Subject |
| --- | --- | --- |
| 1 | `78f9840` | docs: add the parity rows of the workflow scripts |
| 2 | `4fd6013` | docs: add the parity rows of the workflow options that wait |

## The rows

The output of `node $A check workflows`:

```text
workflows: 58 rows: open 30, shipped 14, shipped-with-limit 14
the seed: 58 rows: open 21, shipped 24, shipped-with-limit 13
Departures from the seed: 15
- workflow.agent.schema: shipped -> shipped-with-limit PLDG-09. The page says that Claude Code ends the call after five answers that do not fit. A trial of the review showed that the engine lets a model send wrong objects again and again. The variable for the number of tries waits for the same decision.
- workflow.behavior.agents-at-once: shipped -> open PLDG-10. A scenario that holds more than 16 agents open at once is not practical. The engine's code holds the limit, and it never lowers it for a small computer.
- workflow.behavior.agents-in-a-run: shipped -> open PLDG-10. A scenario that answers 1,000 agents is not practical. The engine's code holds the limit.
- workflow.behavior.context-file-in-agents: shipped -> open PLDG-10. A trial showed the text of a CLAUDE.md of the project in the system prompt of a workflow's agent. No step can state it: the one that reads a system prompt is about the memory of an agent.
- workflow.behavior.long-script: shipped -> open PLDG-10. No step makes a file of more than 524,288 bytes, and a feature file cannot hold the text. The bridge's code leaves the file out and names its size.
- workflow.behavior.mcp-tools-in-agents: shipped-with-limit PWFL-02 -> open PWFL-02. By default an agent of a workflow gets no MCP tool, so nothing works until the user changes the engine's settings. That is an open row and no limit. The requirement is the same.
- workflow.behavior.no-import-and-no-files: shipped -> shipped-with-limit PLDG-07. The page says that a script with import() fails before the run starts. The new scenario shows that here the run starts and then fails.
- workflow.behavior.wait-at-a-usage-limit: shipped-with-limit PLDG-09 -> open PLDG-10. No scenario exists, and one would have to wait at least a minute. The engine's code pauses the run, arms a timer, and starts the run again.
- workflow.global.console: shipped-with-limit PWFL-05 -> shipped-with-limit PLDG-07 PWFL-05. The seed has only the missing console.debug, which a trial confirmed. The lines of the other calls go to the log file only, which is a second difference.
- workflow.global.log: shipped -> shipped-with-limit PLDG-07. The new scenario finds the message in the log file of the run. No view of the engine reads the list of the messages, and Claude Code shows them above the phases.
- workflow.meta.model: shipped-with-limit PLDG-09 -> open PLDG-09. Split from the title. Claude Code has no such key: a reading of its program found a closed list of keys without it, and the program of this version names a model only for an entry of the phases.
- workflow.meta.phases: shipped -> shipped-with-limit PLDG-07. The engine keeps the title of a phase and never reads its detail.
- workflow.meta.title: shipped-with-limit PLDG-09 -> open PLDG-09. Split from the model. The engine does not read the title, so it has no effect at all and does not work in part.
- workflow.tool.args: shipped -> shipped-with-limit PLDG-07. A trial called the tool with a list for args, and no run started. The engine declares args as an object.
- workflow.tool.resumeFromRunId: shipped -> open PLDG-10. The id of a run is new each time, and the steps of the scripted model are fixed before the run. The engine's code refuses a run that was stopped.
Ids of the seed with no row of their own: 0
Rows that work and that no scenario proves: 6
- workflow.behavior.agents-at-once
- workflow.behavior.agents-in-a-run
- workflow.behavior.context-file-in-agents
- workflow.behavior.long-script
- workflow.behavior.wait-at-a-usage-limit
- workflow.tool.resumeFromRunId
Thin evidence: 10
- workflow.agent.label: The scenario shows the label in the prompt of the agent. The progress view itself is read in the engine's code, and shown by no scenario.
- workflow.agent.phase: As the label: the scenario shows the phase in the prompt, not in the progress view.
- workflow.behavior.nested-workflows: That Claude Code stops at one level comes from a reading of version 2.1.322. The page does not say it.
- workflow.behavior.no-import-and-no-files: The scenario tries the three plain ways: import(), require(), and process. It does not try to break out of the engine's sandbox.
- workflow.behavior.two-scripts-with-one-name: That the last script wins in Claude Code comes from a reading of version 2.1.322. The page does not say it.
- workflow.behavior.unknown-agent-type: The scenario shows the opposite of the sentence: the call does not fail. The state is that of the seed.
- workflow.global.budget: The scenario reads the three values with no target. That tokenBudget in the call of the tool sets one is read in the engine's code.
- workflow.global.phase: As the label: the scenario shows the phase in the prompt, not in the progress view.
- workflow.global.pipeline: That Claude Code leaves out the next stages after null comes from a reading of version 2.1.322. The page does not say it.
- workflow.meta.phases: The scenario shows that the first listed phase holds the first agent. The list in the progress view is read in the engine's code.
```

## New scenarios

Eight, the whole budget. Two are outlines with three examples each, so `node $A run workflows` reports 12 runs. I saw each one fail with a wrong expected value first.

| Scenario | File | Row | Wrong value that failed |
| --- | --- | --- | --- |
| The `<global>` of a workflow script gives the script the same value as in Claude Code | `features/workflow/run.feature` | `workflow.global.parallel`, `.pipeline`, `.budget` | `"x"` for the `null` of a failed item, `9` for the index of a stage, and `0 Infinity` for the budget |
| A workflow script that reaches for `<something outside the script>` ends failed | `features/workflow/run.feature` | `workflow.behavior.no-import-and-no-files` | `X` as the error |
| A workflow that a workflow calls cannot call a third one | `features/workflow/run.feature` | `workflow.behavior.nested-workflows` | `X` as the error |
| The model starts a workflow from the script text it writes, and the script calls a workflow of the plugin | `features/workflow/run.feature` | `workflow.tool.script` | `X` at the end of the result |
| A workflow's agents run under the phase and the label that the script gives them | `features/workflow/agent-steps.feature` | `workflow.agent.label`, `workflow.agent.phase`, `workflow.global.phase`, `workflow.meta.phases` | A prompt with the phase and without the label |
| A workflow's agent that fails gives its script null | `features/workflow/agent-steps.feature` | `workflow.behavior.failed-agent-gives-null` | `first: X` in place of `first: null` |
| The record of a workflow run keeps the lines that its script logs | `features/workflow/agent-steps.feature` | `workflow.global.log`, `workflow.global.console` | `X` in place of the lines |
| A workflow's agent runs on the model of its phase, or on the model that its own call names | `features/workflow/listing.feature` | `workflow.agent.model`, `workflow.meta.phases.model` | `X` as the model |

The first example for Node's own file functions was `process.cwd()`. It did not fail: the script ended with its result. So the example now calls `process.getBuiltinModule("node:fs")`, which fails, because the engine gives the script a reduced `process`.

## Trials

I ran these once in the harness of the suite, with the scripted model and no network, and then removed the scenarios. No commit holds them.

- The text of a `CLAUDE.md` of the project stands in the system prompt of a workflow's agent.
- A call of the tool with a list for `args` started no run within 20 seconds.
- `console.debug` fails with `console.debug is not a function`.
- `typeof setTimeout` and `typeof clearTimeout` are `undefined` in a script.

I started neither Claude Code nor Pi by hand. The `binary:` sources come from reading the text of the installed program file.

## Acceptance criteria

Task 1:

- 37 rows with `check workflows --only works`: met before the first commit. That command now counts all 58 rows of the file.
- `CI=1 npm run --silent check:parity` prints `Parity gate passed.`: met.
- Each shipped row `workflow.global.NAME` cites a scenario whose script calls or reads the name: met.
- `workflow.meta.model` and `workflow.meta.title` share no limit text: met. Both are open.
- `run workflows` and `check:features` pass: met.
- The commit holds only the ledger file, both pages, the map, and three feature files: met.

Task 2:

- `check workflows` prints `workflows: 58 rows`: met.
- The counts hold no `gap` and no `not-applicable`: met.
- The output of `check` stands above, with the PLDG-10 rows and the rows of thin evidence: met.
- `git status --porcelain -- parity docs/parity features` prints nothing after the last commit: met.

The plan as a whole:

- `CI=1 npm run --silent check:static` exits 0: met.
- A second `parity:render` changes nothing: met.

I did not run the whole behavioral suite, as `02-METHOD.md` asks.

## Decisions Made

A maintainer could see these differently:

- `workflow.behavior.mcp-tools-in-agents` is open and not a limit. By default no agent of a workflow gets an MCP tool.
- `workflow.global.log` and `workflow.global.console` have a limit that the seed does not have: the lines go to the log file of the run, and no view shows them.
- `workflow.behavior.no-import-and-no-files` has a limit: the run starts and then fails, where Claude Code refuses the script before the run.
- `workflow.agent.schema` has a limit under PLDG-09, because the engine does not stop after five wrong answers.
- `workflow.tool.args` has a limit, because a list as `args` starts no run. The limit comes from one trial and the schema of the engine.
- `workflow.meta.model` is open with the advice "not applicable", because Claude Code has no such key. `workflow.meta.title` is open with the advice "deferred".
- `workflow.behavior.unknown-agent-type` keeps the state of the seed, `shipped-with-limit`, although its scenario shows the opposite of the sentence. "Open" is a fair reading too.
- The scenario about the models stands in `listing.feature`. The background of `agent-steps.feature` starts Pi with one model, and the plan names no new feature file.
- Four statements about Claude Code come from the research about version 2.1.322, not from the page of today: the closed list of `meta` keys, the stages that `pipeline()` skips after `null`, the one level of nested workflows, and the last script that wins.

## Deviations from Plan

None in scope. The first commit needed three tries. The kernel killed the linter for lack of memory in the hook of the first try, and a restart of Claude Code ended the second. Before the third I ran `npm run lint` alone, which filled its cache. Then the hook passed with `check:commit` included.

## For the maintainer

- Six rows work with no scenario, and wait under PLDG-10: `agents-at-once`, `agents-in-a-run`, `context-file-in-agents`, `long-script`, `wait-at-a-usage-limit`, and `tool.resumeFromRunId`. `context-file-in-agents` and `long-script` each need one new step. For the other four I know no practical scenario.
- Does not work, or works less than the seed says: MCP tools in the agents, `meta.title`, `meta.model`, the `detail` of a phase, a list as `args`, the view of the log lines, and the stop after five wrong answers.
- No requirement names these limits, so they stand under PLDG-07: the log lines, the `detail` of a phase, a list as `args`, and the late refusal of `import()`.

## Wrong sentences

`02-DOC-CLAIMS.md` and `02-DOC-CLAIMS-MORE.md` do not list these:

- `docs/workflows-compatibility.md:119`: `meta.phases`, `meta.model`, `meta.title`, and `meta.whenToUse` work on both sides. The engine reads neither `title` nor `whenToUse`, and it never shows the `detail` of a phase. Claude Code has no key `meta.model`.
- `docs/workflows-compatibility.md:120`: the rule about `Date.now()` and random numbers is the same on both sides. In Claude Code the script loads and fails when it gets to the call. Here the script is not installed.
- `docs/workflows-compatibility.md:224`: the context file of an agent on Pi is `AGENTS.md`. The trial shows that a `CLAUDE.md` of the project gets there too.
- `features/workflow/run.feature:5`: "Pi asks no approval first, unlike Claude Code in its manual permission mode (a Pi gap)". PWFL-01 has a route for it. Row 71 of the list has the claim, but not this line.
- `features/workflow/agent-types.feature:5`: "(PG-WF-02, a Pi capability gap)". The description calls the unknown agent type a gap of Pi. PWFL-05 has a route for it.
- `features/workflow/agent-restrictions.feature:5`: "(PG-SEC-01, a Pi capability gap)". The tool lists wait for PWFL-05. Row 69 has the claim, but not this line.

In `02-METHOD.md` nothing proved wrong. Section 11 does not say that `check --only works` counts the whole file once the other rows exist.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The three files that this plan created exist, and both commits are on the branch.
