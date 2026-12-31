---
phase: 02-every-row-and-the-corrected-documents
plan: "19"
subsystem: docs
tags: [parity-ledger, skills, commands, agents, cucumber]

requires:
  - phase: 02-every-row-and-the-corrected-documents
    provides: "The method of the documents, the claim lists, the helper 02-docs.mjs, and the finished rows of skills, commands, and agents"
provides:
  - "The page about skills and commands and the page about agents, whose reasons are project decisions or rows of the ledger"
  - "A refusal of an agent with no tools that names this extension's own rule, with a scenario"
  - "Nine limits in the ledger for differences that only the pages named"
affects: [the empty tool list of agents, the run settings of skills, the milestone audit]

actuals:
  tokens: 126544
  tasks: 3
  commits: 5
  plan_head_before: 2b9aaec68b8f6dcc776eb5c76cac4c5e35a6aeb6
  plan_head_after: 7b80d792ff19a8e8a5b43e63451e2e0761792495

tech-stack:
  added: []
  patterns: []

key-files:
  created: []
  modified:
    - docs/skills-commands-compatibility.md
    - docs/agents-compatibility.md
    - docs/prd/pi-claude-marketplace-prd.md
    - extensions/pi-claude-marketplace/bridges/agents/convert.ts
    - features/agent/frontmatter.feature
    - parity/agents.json
    - parity/skills.json
    - parity/skill-and-command-fields.json

key-decisions:
  - "The refusal of an agent with no tools names this extension's rule and no longer pi-subagents. The set of refused agents is the same"
  - "A skill typed during a run, a refusal in print mode, and the variable that turns agent memory off are limits under PLDG-09, because the decisions behind them wait for the maintainer"
  - "A limited call beside the start of a skill or command is a limit under PHRN-09, although no run shows what Claude Code does there"

patterns-established: []

requirements-completed: [PLDG-06]

metrics:
  duration: "about 45 min"
  completed: 2026-12-26

coverage:
  - id: D1
    description: "The two pages, the comments, and one test title name no gap of Pi or of a companion, and each reason stands in the ledger or in a decision"
    requirement: PLDG-06
    verification:
      - kind: other
        ref: "node 02-docs.mjs check on the files of the plan, CI=1 npm run check:parity, and 02-area.mjs check for agents, skills, and skill-and-command-fields"
        status: pass
    human_judgment: true
    rationale: "A script finds old words and unknown ids. A reader must judge if each new sentence is true and if no warning became weaker."
  - id: D2
    description: "The install refuses an agent with no tools with the new sentence"
    requirement: PLDG-06
    verification:
      - kind: e2e
        ref: "features/agent/frontmatter.feature, scenario 'An install refuses an agent whose tools have no Pi form, where Claude Code runs it with those tools (AG-11)', seen failing on the old sentence"
        status: pass
      - kind: unit
        ref: "test/bridges/agents/convert.test.ts and test/bridges/agents/grant-forms.test.ts, 290 tests"
        status: pass
    human_judgment: false

status: complete
---

# Phase 2 Plan 19: What the project says about skills, commands, and agents Summary

**Two pages, the comments beside them, and the refusal of an agent with no tools now give a project decision or a ledger row as the reason, and nine differences that only the pages named are limits in the ledger.**

## Commits

| Commit | What it holds |
| ------ | ------------- |
| ecee8f3 | The page about skills and commands, with the ledger rows, their maps, and the rendered pages |
| a109e80 | Three comments about skills and the effort of a hook |
| ba6c8b3 | The page about agents, with the ledger row of an agent's memory |
| f585a50 | Two comments and one test title about agents |
| 7b80d79 | The refusal, its scenario, its unit tests, the comments, and AG-11 and PR-3 of the requirements document |

## What `check` prints

`02-docs.mjs check` on every file of the plan prints `69 file(s): nothing is left`. No claim was kept, so `02-kept/02-19.json` does not exist. Claim 18 (the effort of a hook at `off` and `minimal`) was right about the function, and the comment now also says what Claude Code names there.

The description of `features/agent/project-trust.feature` was already corrected before this plan started, by the commit d194b63. It is unchanged here.

## Limits that the ledger got

| Row | Limit | Reason |
| --- | ----- | ------ |
| `skill.behavior.typed-start` | A skill or command typed during a run joins that run | PLDG-09. D-RG7-04 lists it and waits for a review |
| `skill.behavior.agent-rules-in-disallowed-tools` | A rule misses the `aliases` of the user's agents, and `name` alone when the file sets `package` | PLDG-07. The extension can read the same files, and no requirement names it |
| `skill.behavior.agent-rules-in-disallowed-tools` | No hook runs after a refused `Agent(<type>)` start | PLDG-07. Pi sends `tool_execution_end` for a refused call |
| `frontmatter.skill.disallowed-tools` | A call in the same message as the read of the skill is not refused | PHRN-09, whose text names the start inside one message |
| `frontmatter.command.disallowed-tools` | The same for a command that the model starts | PHRN-09 |
| `frontmatter.skill.user-invocable`, `frontmatter.command.user-invocable` | Print mode prints nothing for the refusal | PLDG-09. D-RG8-01 waits for a review |
| `frontmatter.agent.memory` | Project notes need a folder with `.pi`, `.agents`, or `.git` | PLDG-07 |
| `frontmatter.agent.memory` | `CLAUDE_CODE_DISABLE_AUTO_MEMORY` has no effect | PLDG-09. D-RG15-01 waits for a review |

The two older limits of `frontmatter.agent.memory` were rewritten: one for the folder and the files, one for the size. Nine new limits on seven rows in total. No row got a note.

States now, against the seed: skills 62 rows (28 open, 23 shipped, 8 shipped with a limit, 1 declined, 2 deferred; the seed had 27, 31, 1, 1, 2); fields of skills and commands 66 rows (24, 30, 12; the seed had 24, 41, 1); agents 76 rows (41, 21, 10, 4 deferred; the seed had 38, 28, 6, 4). Most departures are from earlier plans.

## New scenario

`features/agent/frontmatter.feature`: "An install refuses an agent whose tools have no Pi form, where Claude Code runs it with those tools (AG-11)". It failed on the old sentence, with the old cause in the diff, and passes with the new one. It is the last scenario of its file. The row `agent.behavior.empty-tool-list` stays open and does not cite it, because the scenario shows a difference.

## Acceptance criteria

| Criterion | Result |
| --------- | ------ |
| The check of the skills page and its three source files says that nothing is left | pass |
| `(parity/README.md)` in the skills page | 1 |
| `cannot protect that call` in the skills page | 1, word for word |
| `02-area.mjs check` for each changed area | exit 0 for `skills`, `skill-and-command-fields`, and `agents` |
| The check of the agents page and its files says that nothing is left | pass |
| `omitClaudeMd` and `(parity/README.md)` in the agents page | 2 and 1 lines |
| `does not install an agent with no tools` in `convert.ts` | 1 or more |
| The new scenario is the last one of its file | yes |
| Direct coverage of `convert.ts` | exit 0 |
| The renamed integration test | 1 test, passed |
| `CI=1 npm run --silent check:static` | all eight checks passed |
| `parity:render` and `git status --porcelain` after the last commit | no change |

## Decisions Made

A maintainer could see these differently:

- The typed skill during a run is PLDG-09 and not PLDG-07. The extension could hold the line back, but somebody must choose between that and Pi's own steering.
- The limited call beside a start stands under PHRN-09, although no run shows what Claude Code does with a call beside its `Skill` call. The page says so.
- The pages cite D-PG11-02, D-SKN-01, and D-CPL-03 as project decisions. For decisions that still wait for a review, they say "Not decided yet" or "Not built yet" with the row.
- `isolation: worktree` reads "Not built yet" and no longer "Project decision". D-RG15-04 was confirmed, but the row is open under PAGT-08, which amends that decision.
- `memory: [project]` keeps "Project decision" (D-PG7-05) and has no row. Pi accepts more than Claude Code there.
- Two details have no limit and no reason on the page: when the memory folder appears, and that a workflow step gets no notes. No run showed what Claude Code does for a step.
- The table of fields with no effect got four rows: `omitClaudeMd`, `autoCompactWindow`, `experimental.cacheTtl`, and `color`.
- Three sentences of the agents page about MCP denies and the empty tool list also got their row ids. The list of claims did not ask for it.

## Deviations from Plan

**1. [Rule 1 - Bug] A fourth comment in `convert.ts` gave the old reason.** The doc comment of `convertAgent` was not in the plan's list. It is corrected in 7b80d79.

**2. [Rule 1 - Bug] The skills page named a wrong short name of an agent.** The page said "the name before the `.`". pi-subagents builds `package.name`, so the text now says "its `name` alone when it sets `package`". Corrected in ecee8f3.

**3. [Rule 3 - Blocking] The commit hook ran out of memory twice in its lint step.** Other worktrees linted at the same time. ESLint ran in smaller parts with the same rules and the same content cache, each part passed, and the hook then passed in full. No hook was skipped.

`package-lock.json` had an unstaged change at the start, made by the setup of the worktree. It was restored, and no commit touches it.

## For the maintainer

The changed text of the program:

- Old: `Cannot convert agent "reader" in plugin "demo": the mapped tool list is empty (pi-subagents has no safe representation of "no tools"). Source tools: WebFetch; disallowedTools: (none).`
- New: `Cannot convert agent "reader" in plugin "demo": the mapped tool list is empty, and this extension does not install an agent with no tools. Source tools: WebFetch; disallowedTools: (none).`

The note about the Skill tool still follows it. The condition of the refusal is unchanged.

No difference was found that nobody can build. These need a choice from you: a skill typed during a run, the refusal in print mode, `CLAUDE_CODE_DISABLE_AUTO_MEMORY`, and `color`.

## Wrong sentences

Outside the files of this plan:

- `docs/research/claude-user-invocable.md`, under "Where this extension departs": two bullets give "Reason: Pi gap" for print mode and for the menu rows. The menu code of the extension can take the rows out.
- `docs/research/claude-skill-run-settings.md` and `docs/research/claude-forked-skills.md`: the tables of departures give "Pi gap" for differences that the ledger holds as not built or not decided.
- `docs/workflows-compatibility.md`, the row about the tool restriction of an agent type: "a divergence licensed by a Pi capability gap". The row is `workflow.behavior.tool-list-of-the-agent-type`.
- `.planning/phases/02-every-row-and-the-corrected-documents/02-19-PLAN.md` says that `project-trust.feature` still names a gap. It did not at the base of this plan.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The five commits are ancestors of HEAD, each changed file exists, and no commit deletes a file.
