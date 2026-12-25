---
phase: 01-hooks-in-foreground-children
plan: "06"
subsystem: hooks
tags: [hooks, foreground-child, forks, cucumber]
requires:
  - phase: 01-hooks-in-foreground-children
    provides: "the slot and the registry client (01-02), the start, the end and the notices of a child (01-03), createChildHooks and childReports (01-04), offersHooks and the entry of a fork (01-05)"
provides:
  - Plugin hooks in every foreground child, forks included
  - The offer of the main session at each load and before each launch it can see, and its withdrawal at shutdown
  - Scenarios that state what each in-process child runs for itself
affects: [01-07, 01-08, 01-09]
tech-stack:
  added: []
  patterns:
    - "One object in index.ts holds a load's offer, and each launch calls it first."
    - "The withdrawal registers last, so the hooks of a session's end still find the children's reports."
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/index.ts
    - extensions/pi-claude-marketplace/bridges/hooks/index.ts
    - extensions/pi-claude-marketplace/bridges/hooks/runtime.ts
    - extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts
    - extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts
    - .fallowrc.json
    - test/index.test.ts
    - features/plugin/subagent-child.feature
    - features/agent/frontmatter.feature
    - features/hook/mcp-tool-sessions.feature
    - features/skill/fork.feature
    - features/lib/real-subagent-child.ts
    - features/lib/saved-sessions.ts
    - features/step_definitions/hook/runs.steps.ts
    - features/step_definitions/plugin/subagent-hooks.steps.ts
key-decisions: []
requirements-completed: []
coverage:
  - id: D1
    description: "A real foreground child runs the tool hooks for its own calls, between its SubagentStart and its SubagentStop, and each event runs once"
    requirement: FCH-01
    verification:
      - kind: e2e
        ref: "features/plugin/subagent-child.feature#A real foreground child of an ordinary agent hooks its tools with its own identity, between its SubagentStart and its SubagentStop"
        status: pass
    human_judgment: false
  - id: D2
    description: "The offer is made at each load and before a subagent call, a fork and an agent check, and it ends with the session"
    requirement: FCH-01
    verification:
      - kind: unit
        ref: "test/index.test.ts#D-FCH-01"
        status: pass
      - kind: unit
        ref: "test/index.test.ts#D-FCH-02: the end of the session takes the offer back, and no later launch of that load repeats it"
        status: pass
    human_judgment: false
  - id: D3
    description: "A second load in the process changes nothing of the open session's offer"
    requirement: FCH-05
    verification:
      - kind: unit
        ref: "test/index.test.ts#FCH-05"
        status: pass
    human_judgment: false
  - id: D4
    description: "Forks, agent checks and MCP tool hooks work with the hooks of a child switched on"
    requirement: FCH-06
    verification:
      - kind: e2e
        ref: "features/skill/fork.feature, features/hook/agent-isolation.feature, features/hook/mcp-tool-sessions.feature"
        status: pass
    human_judgment: false
actuals:
  tokens: 15943
  tasks: 3
  commits: 3
plan_head_before: 99e3fdbe64255c0b307cd448dfdd9004a5b5d232
plan_head_after: 0ab5d60c9d3018ea056f04f609e30c7f0b6b9f78
duration: 50min
completed: 2026-12-24
status: complete
---

# Phase 01 Plan 06: Switch the hooks on Summary

A child that pi-subagents runs in Pi's own process now runs the plugin hooks for its own tool calls, with its own identity. This includes the child of a waiting fork. Background children did not change.

The requirements FCH-01 to FCH-09 stay open, because the next plan carries them too.

## What was built

- `index.ts`: the main session offers its hooks at the end of each load, and again before a `subagent` call, a fork and an agent check. The offer ends at `session_shutdown`. A background child offers nothing.
- A failing offer writes one debug line. The call, the fork or the check goes on, and the main session observes the child as before.
- A load inside a child has its offer refused while the main session is open. Its runtime reads the main session's reports, so a child that it starts is not reported twice.
- `.fallowrc.json`: the `ignoreExports` entries of this phase are gone, because the exports have callers now.
- The scenarios of the in-process children state the events that each child runs for itself.

## Task commits

1. Switch the hooks on: `f986d808`
2. State the hooks of each in-process child: `817abedd`
3. State a foreground child's own hook values: `0ab5d60c`

## Checks

Node v26.15.1, pi-subagents 0.89.2 from the optional peer cache.

| Command | Scope | Result |
| --- | --- | --- |
| `npm run test:coverage:direct --` | `index`, `bridges/hooks/index`, `bridges/hooks/runtime`, `orchestrators/fork/run-fork`, `handler-types` | exit 0, 100% for each pair |
| `npm run typecheck`, `npm run fallow`, `npm run check:features` | the repository | exit 0 |
| cucumber, `adapter` | `features/plugin/subagent-child.feature` | 34 scenarios passed |
| cucumber, `adapter` | `agent-tool`, `agent-isolation`, `mcp-tool-sessions`, `fork` | 64 scenarios passed |
| cucumber, `adapter` | 15 more files about agent hooks, async hooks, skills and commands | 229 scenarios passed |
| cucumber, `adapter` | 16 files about agents, workflows, HTTP hooks and skill hooks | 193 of 194 passed, see deviation 1. `frontmatter.feature` then passed whole, 43 scenarios |
| cucumber, `builtin` | the 36 files above | 44 of 45 passed, the same one failed. `frontmatter.feature` then passed |
| integration tests about subagents | 13 files | 12 files passed at once. `subagent-hook-ownership.test.ts` hit a 30-second limit, see below |
| pre-commit hooks, `check:commit` included | each commit | exit 0 |

`subagent-hook-ownership.test.ts` failed once: `set_model` took more than 30 seconds while two cucumber runs used the machine (load average 24). It then passed twice, once with that load and once without cucumber beside it.

The scenario of task 1 failed on the old code, with the four rows of the child missing. For the wiring I changed `index.ts` in 16 ways, one at a time, such as no refresh before a fork or no withdrawal of the slot. Each change failed at least one of the new unit cases.

`npm run check`, the other features and all coverage did not run here. The orchestrator runs them.

## Deviations from Plan

1. **A scenario that the plan did not name changed.** "Explicit background and MCP grants keep a child in the background" in `features/agent/frontmatter.feature` starts one foreground child beside three background ones. Its table gained the two Bash rows of that child. The other rows did not change.
2. **`features/skill/fork.feature`: the table of the start and the stop hooks gained the column `agent transcript path`.** The row of SubagentStop now holds `{child session file}`, and the row of SubagentStart is empty there. The child runs its own SubagentStop and knows its session file, which the main session did not. The token stands only for a file whose first line names the child's session. It needed a small change in `features/lib/saved-sessions.ts` and `features/step_definitions/hook/runs.steps.ts`.
3. The step "the child and its prompt hook make these calls" expected one stop of a foreground child. It now expects two for both kinds of child.
4. The option types of `childReports` in `runtime.ts` and `offersHooks` in `run-fork.ts` accept `undefined`, because the factory passes it in a background child.
5. The ledger file for the first commit was left over from an earlier milestone with the same plan number. I set it to the HEAD of this plan's start.
6. `state.advance-plan` cannot read `STATE.md`, so I wrote the position by hand.

No locked decision changed, no tool limit became weaker, and no package was installed.

## For the later plans

- A scenario can state a child's session file as `{child session file}` in the table of `the hooks record these runs:`.
- A child whose offer was refused or failed is observed by the main session, as before this phase. The debug line starts with `this session does not offer its hooks to its children`.
- If the session shuts down after a fork's child ran its SubagentStart hooks and before it showed work, the reports are gone with the offer. The main session can then report that start again. The withdrawal runs last at shutdown to keep this time short. I found this by reading the code and did not reproduce it.
- `.planning/codebase/STACK.md`, `CONVENTIONS.md` and `ARCHITECTURE.md` still name two entry modules. `child-hooks.ts` is the third.
- `CONVENTIONS.md` says that `.fallowrc.json` has no `ignoreExports` key. That is true again.

## Pending decisions

None.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The fifteen files exist, and the three commits are ancestors of HEAD.
