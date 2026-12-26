---
phase: 02-every-row-and-the-corrected-documents
plan: "10"
subsystem: docs
tags: [parity-ledger, agents, pi-subagents, cucumber]

requires:
  - phase: 01-the-ledger-and-its-gate
    provides: "The ledger, its pages, the gate, and the renderer"
  - phase: 02-every-row-and-the-corrected-documents
    provides: "The method of the rows, the seed, and the helper 02-area.mjs"
provides:
  - "The 76 rows of the agent fields, the tools of an agent, and the runs of an agent, with their page and their map"
  - "Five scenarios about the tools of an agent, the settings of a call, and a false background field"
affects: [the correction of the documents, the agent requirements PAGT-01 to PAGT-08, the milestone audit]

actuals:
  tokens: 24960
  tasks: 2
  commits: 2
  plan_head_before: 1ebc1480ea4f55a11ba27c6121f0cf5406b1293c
  plan_head_after: 23d001fefa98117f1d9da6d765a73d4379dbc4ac

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - parity/agents.json
    - docs/parity/agents.md
    - .planning/phases/02-every-row-and-the-corrected-documents/02-map/agents.json
  modified:
    - docs/parity/README.md
    - features/agent/frontmatter.feature
    - features/agent/invocation.feature

key-decisions:
  - "background: true works with a limit under PLDG-07, because a call can still wait for the agent"
  - "MCP tools of an agent that work only in the background are a limit under PLDG-07, not under PSKL-10"
  - "A fork of the conversation, a finished agent that goes on, and the project's context files are open under PLDG-10"

patterns-established: []

requirements-completed: []

metrics:
  duration: "about 30 min"
  completed: 2026-12-26

coverage:
  - id: D1
    description: "The 76 fields, tools, and runs of an agent stand on their page, each with one state, its evidence, and its source"
    requirement: PLDG-03
    verification:
      - kind: other
        ref: "node 02-area.mjs check agents, and CI=1 npm run check:parity"
        status: pass
    human_judgment: true
    rationale: "A script checks the form, the citations, and the states. A reader must judge if a scenario proves its sentence. Start with the rows of thin evidence."
  - id: D2
    description: "The new scenarios pass, and each was seen failing"
    verification:
      - kind: e2e
        ref: "node 02-area.mjs run agents: 5 new scenarios, 11 runs passed"
        status: pass
    human_judgment: false

status: complete
---

# Phase 2 Plan 10: Agents Summary

The ledger now has the 76 rows about the agents of a plugin: 24 work, 7 work with a limit, 41 are open, and 4 are deferred. The seed said 28, 6, 38, and 4.

## Commits

| Task | Commit | Subject |
| --- | --- | --- |
| 1 | `a46aabe` | docs: add the parity rows of the agent fields that work |
| 2 | `23d001f` | docs: add the parity rows of the agent fields that wait |

## The rows

The output of `node $A check agents`:

```text
agents: 76 rows: deferred 4, open 41, shipped 24, shipped-with-limit 7
the seed: 76 rows: deferred 4, open 38, shipped 28, shipped-with-limit 6
Departures from the seed: 6
- agent.behavior.agent-that-inherits-the-conversation: shipped -> open PLDG-10. No scenario runs such a call. A trial with a saved session worked: the child got the earlier messages, then pages of instructions of pi-subagents with the text of the agent. The step that compares messages would state those pages. The trial also showed the limit that the note names: the child follows the called agent and has only its tools.
- agent.behavior.background-false: shipped-with-limit PSKL-10 -> shipped-with-limit PLDG-07. The text of PSKL-10 is about forks only, so it does not cover an agent that a call starts. A row of the research says that a child extension can bring MCP servers to a waiting child, so the limit can perhaps be closed, and no requirement names it.
- agent.behavior.continue-a-finished-agent: shipped-with-limit PAGT-06 -> open PLDG-10. No scenario continues an agent of a plugin. A trial with `subagent_resume` and the id of the run worked: pi-subagents answered that it revived the run of the agent. A scripted step cannot name an id that is new in each run.
- agent.behavior.mcp-tools-in-the-tool-list: shipped -> shipped-with-limit PLDG-07. Two scenarios of features/mcp-server/agent-grants.feature show that a call that waits for such an agent fails: under pi-mcp-adapter the tool is unknown, and under Pi's built-in MCP the call is refused. The same limit as for `background: false`, so the same reason.
- agent.behavior.project-context-files: shipped -> open PLDG-10. No scenario puts a context file into the project. A trial with an `AGENTS.md` worked: the step that finds a context file in the call of an agent's model passed. The budget of five new scenarios went to other rows, and one scenario with the steps that exist can prove this one.
- frontmatter.agent.background: shipped -> shipped-with-limit PLDG-07. A trial showed that a call with `async: false` runs such an agent in the foreground, where Claude Code keeps it in the background. The comment at isTrueBackground in convert.ts names this too. The extension could change such a call, and no requirement names it.
Ids of the seed with no row of their own: 0
Rows that work and that no scenario proves: 3
- agent.behavior.agent-that-inherits-the-conversation
- agent.behavior.continue-a-finished-agent
- agent.behavior.project-context-files
Thin evidence: 12
- agent.behavior.agents-start-agents: The scenarios show the second level. That a third level is refused is read in pi-subagents, and shown by no scenario.
- agent.behavior.background-false: The scenario shows that the agent carries no launch mode. No scenario starts an agent with the field and waits for it.
- agent.behavior.built-in-names-in-a-fork: `Explore` is shown by its name. `general-purpose` is shown only as the agent that takes the place of an unknown one, and `Plan` in no scenario.
- agent.behavior.call-sets-isolation: The refusal of a project with changes is read in the records of the project and shown by no scenario.
- agent.behavior.call-sets-model-effort-and-folder: The call names the full id of a model of Pi. An alias of Claude Code, such as `haiku`, is not shown.
- agent.behavior.deny-every-mcp-tool: For an agent without a `tools` list, the run of the child is shown with pi-mcp-adapter only.
- agent.behavior.mcp-tools-in-the-tool-list: The whole server is granted as `mcp__plugin_demo_stub`, and the documented spelling with `__*` at the end is not shown for `tools`.
- frontmatter.agent.background: The limit was seen in a trial and stands in no scenario.
- frontmatter.agent.disallowedTools: Shown as one text. The spelling as a YAML list is not shown in the cited scenarios.
- frontmatter.agent.effort: Shown in the list of the agents for `max`, `med`, and `HIGH`. `low` and `xhigh` are not shown, and no run compares the level.
- frontmatter.agent.memory: The size of 16 KB is read in the code of pi-subagents and shown by no scenario.
- frontmatter.agent.tools: Shown as one text. The spelling as a YAML list is not shown in the cited scenarios.
```

## New scenarios

Five, the whole budget. The outline runs seven examples, so `node $A run agents` reports 11 runs. I saw each one fail with a wrong value first, or with a value that I had guessed wrong.

| Scenario | File | Row | Wrong value that failed |
| --- | --- | --- | --- |
| A foreground run of an agent whose tools list names only `<claude tool>` offers the child only `<pi tool>` | `features/agent/invocation.feature` | `agent.tool.Read`, `Bash`, `Edit`, `Write`, `Grep`, `Glob`, `LS` | `bash` for `Read`, and `find` for `LS` |
| A call that names a model and a folder runs the agent on that model in that folder | `features/agent/invocation.feature` | `agent.behavior.call-sets-model-effort-and-folder` | The project folder in place of its `docs` folder. The table of the models had no wrong value of its own |
| A call that names an effort runs the agent at that thinking level | `features/agent/invocation.feature` | `agent.behavior.call-sets-model-effort-and-folder` | `low` as the level of the main conversation. The level of the agent, `high`, was right from the start |
| A call that asks for worktree isolation runs the agent in a git worktree of the project | `features/agent/invocation.feature` | `agent.behavior.call-sets-isolation` | `main worktree` in place of `linked worktree` |
| An agent whose background field is false leaves the launch mode to pi-subagents, as Claude Code reads it | `features/agent/frontmatter.feature` | `agent.behavior.background-false` | The line `async true` in the detail of the agent |

## Trials

Four behaviors have no scenario, so I ran each once in the harness of the suite, with the scripted model and no network. For two of them I changed files under `features/lib/` and `features/step_definitions/` for the time of the trial, and then put my copies back. No commit holds such a change.

- A call with `context: "fork"` starts an agent of a plugin with the conversation so far, when Pi saves the session.
- `subagent_resume` with the id of a finished run answers that it revived the run of the agent. I did not see what the revived agent read.
- An agent gets the text of an `AGENTS.md` of the project.
- A call with `async: false` runs an agent with `background: true` in the foreground.

## Acceptance criteria

Task 1:

- 34 rows with `check agents --only works`: met.
- `CI=1 npm run --silent check:parity` prints `Parity gate passed.`: met.
- A `settled` text for `frontmatter.agent.memory`: met.
- Each row about a capability that pi-subagents carries cites a scenario with an agent of a plugin, or is open with PLDG-10: met. `background-call`, `call-sets-isolation`, and `call-sets-model-effort-and-folder` cite one. `continue-a-finished-agent` and `agent-that-inherits-the-conversation` are open.
- `run agents` and `check:features` pass: met.
- The commit holds only the ledger file, both pages, the map, and the two feature files: met.

Task 2:

- `check agents` prints `agents: 76 rows`: met.
- The counts hold no `gap` and no `not-applicable`: met.
- The output of `check` stands above, with the PLDG-10 rows and the rows of thin evidence: met.
- `git status --porcelain -- parity docs/parity features` prints nothing after the last commit: met.

The plan as a whole:

- `CI=1 npm run --silent check:static` exits 0: met.
- A second `parity:render` changes nothing: met.
- No row says that an agent runs on the model that it names, and no row calls a limit of pi-subagents a gap: met.

I did not run the whole behavioral suite, as `02-METHOD.md` asks.

## Decisions Made

A maintainer could see these differently:

- `frontmatter.agent.background` has a limit that the seed does not have. The documentation says that `true` keeps the agent in the background even when Claude asks to wait. Here the call wins.
- `agent.behavior.background-false` and `agent.behavior.mcp-tools-in-the-tool-list` share one limit under PLDG-07. The seed names PSKL-10, whose text is about forks only. D-CF6-10, which the user accepted, says that the limit comes from the design of pi-subagents. The research says that a child extension can bring the servers of Pi's built-in MCP to a waiting child, so I did not cite the decision.
- `frontmatter.agent.memory` has two limits under PLDG-07: the folders, and the size with the instructions. D-RG15-01 waits for the maintainer, so it cannot be the reason.
- `agent.behavior.call-sets-model-effort-and-folder` is `shipped`, although Pi takes the effort as the end of the model and not as a parameter of its own. The note of the row says so.
- `agent.behavior.project-context-files` stayed without a scenario, because the budget was spent. One more scenario with the steps that exist can close it.
- The four undocumented fields about one agent that watches another cite the text of the program as their source.
- `agent.behavior.lone-carriage-returns` cites the general section about agent files, because the documentation does not name this case.

## Deviations from Plan

None in scope. The kernel killed the linter twice for lack of memory in the hook of the first commit, while another agent ran the same checks. I ran `eslint` alone and in parts, with the options of the script except its number of threads, which filled its cache. Then the hook passed with nothing skipped. One `run agents` ended with no result, and passed at the next try.

## For the maintainer

- Three rows work with no scenario: `agent-that-inherits-the-conversation`, `continue-a-finished-agent`, and `project-context-files`. Only the last one is cheap. The other two need a new step: one that reads the start of a fork without the text of pi-subagents, and one that gives a later call the id of an earlier run.
- No requirement names these: a call that waits for an agent with `background: true`, MCP tools in an agent that a call waits for, and the folders, the size, and the instructions of an agent's notes.
- D-CF6-10 calls the refusal in the foreground a design of pi-subagents. If a child extension can carry the servers, that decision needs a second look.
- Works, but less than the seed says: `frontmatter.agent.background`, and MCP tools in the tool list.

## Wrong sentences

- `features/agent/project-trust.feature:5`: "refusing one is a Pi gap". The refusal follows the trust decision of Pi for the project. It is a description in a feature file, and `02-DOC-CLAIMS.md` does not list it. I did not look for a way around it, so somebody should check the word "gap".
- `FEATURES-SKILLS-AGENTS.md`, AF-22, calls `background: true` shipped with no limit. The comment at `isTrueBackground` in `extensions/pi-claude-marketplace/bridges/agents/convert.ts` names the limit, and the trial confirmed it.

In `02-METHOD.md` nothing proved wrong. Two things about the helper: a `run` that the kernel kills prints `0 runs passed` and no reason, and the budget of five scenarios was one short for this area.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The three files that this plan created exist, and both commits are on the branch.
