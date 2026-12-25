---
phase: 01-hooks-in-foreground-children
plan: "07"
subsystem: hooks
tags: [hooks, foreground-child, forks, cucumber]
requires:
  - phase: 01-hooks-in-foreground-children
    provides: "plugin hooks in every foreground child, forks included (01-06)"
provides:
  - Scenarios with real waiting children for each user promise of the phase, failures included
  - One recorded red control for each scenario
  - A child's reports that outlive the main session's offer
affects: [01-08, 01-09]
tech-stack:
  added: []
  patterns:
    - "A harness extension under features/lib registers a ceiling of the installed pi-subagents."
    - "An agent that the user wrote is a doc string, with {this extension} for the path of the extension under test."
key-files:
  created:
    - features/hook/foreground-children.feature
    - features/step_definitions/hook/foreground-children.steps.ts
    - features/lib/extension-ceiling.ts
  modified:
    - extensions/pi-claude-marketplace/index.ts
    - test/index.test.ts
    - features/lib/agent-files.ts
    - features/lib/pi-rpc.ts
    - features/skill/fork.feature
    - features/plugin/subagent-child.feature
    - features/hook/mcp-tool-sessions.feature
key-decisions: []
requirements-completed: [FCH-01, FCH-02, FCH-03, FCH-04, FCH-05, FCH-07, FCH-08, FCH-09]
coverage:
  - id: D1
    description: "A plugin hook blocks and rewrites a waiting subagent's own call, and its feedback reaches the subagent"
    requirement: FCH-01
    verification:
      - kind: e2e
        ref: "features/hook/foreground-children.feature"
        status: pass
    human_judgment: false
  - id: D2
    description: "A limited fork refuses a forbidden tool, also after a hook rewrote the call or failed"
    requirement: FCH-07
    verification:
      - kind: e2e
        ref: "features/skill/fork.feature#A waiting fork refuses a call that a hook rewrote into one its disallowed-tools names"
        status: pass
      - kind: e2e
        ref: "features/skill/fork.feature#A waiting fork still refuses a tool that its disallowed-tools names when a hook fails"
        status: pass
    human_judgment: false
  - id: D3
    description: "A subagent leaves the main session's trust, background hooks and offer alone"
    requirement: FCH-08
    verification:
      - kind: e2e
        ref: "features/hook/foreground-children.feature#A waiting subagent leaves the main session's background hook running"
        status: pass
    human_judgment: false
  - id: D4
    description: "A child that ran its start hooks does not start again at an update after the main session ended"
    requirement: FCH-05
    verification:
      - kind: unit
        ref: "test/index.test.ts#D-FCH-04: a subagent that ran its start does not start again at an update after the shutdown"
        status: pass
    human_judgment: false
actuals:
  tokens: 15846
  tasks: 3
  commits: 4
plan_head_before: a392a5e23b7dc07dec1464f9230c7f9a1c76eb95
plan_head_after: 8375464eef8c0694f9193293b28f5ab285db5795
duration: 55min
completed: 2026-12-24
status: complete
---

# Phase 01 Plan 07: Scenarios with real children Summary

Each user promise of this phase now has a scenario that runs the installed pi-subagents with real waiting children. Each scenario was seen to fail when the behavior it names was switched off.

FCH-06 stays open, because plan 08 carries it too. The other requirements of this plan are marked complete.

## What was built

- `features/hook/foreground-children.feature` is new. It covers a blocked call, a rewritten call, the feedback after a call, a workflow's child, a ceiling that denies extensions, an untrusted project, a background hook, and an agent that lists this extension.
- `features/skill/fork.feature` gained three scenarios at its end: the agent's Claude name, a hook that rewrites a call into a forbidden one, and a failed hook on a forbidden tool.
- `features/plugin/subagent-child.feature` gained the start and stop loop of a real foreground child. `features/hook/mcp-tool-sessions.feature` gained an MCP tool hook that refuses a child's call.
- `index.ts`: a load now reads the reports of its own children from its memory first, and then those of the shared slot. They no longer disappear when the session ends.

## Task commits

1. Keep a child's reports after its session ended (the gap that 01-06 found): `9e841a6b`
2. The hooks of a waiting subagent: `dc62cf84`
3. The hooks of a waiting fork and of a denied subagent: `29373894`
4. Trust, background hooks, stops and the MCP tool: `8375464e`

## The possible gap of 01-06

The gap was real, and it was wider than reported. The reports of the children were in the offer, and the offer ends with the main session. After that, any late update of an ordinary `subagent` call made the main session run the child's start hooks a second time. For a fork, it happened when pi-subagents answered the cancel within a few microtasks. Two unit cases in `test/index.test.ts` failed before the fix and pass after it.

A small limit stays. If the session ends before a child ran its start hooks, both sides could still run them. pi-subagents stops such a child at shutdown, and I did not see it happen.

## Checks

Node v26.15.1, pi-subagents 0.89.2 and pi-mcp-adapter from the optional peer cache, at `8375464e` unless the row says otherwise.

| Command | Scope | Result |
| --- | --- | --- |
| `npm run test:coverage:direct -- test/index.test.ts` | `index.ts`, at `9e841a6b` | exit 0, 100% |
| `npm run typecheck`, `npm run check:features`, `npm run fallow` | the repository | exit 0 |
| cucumber, `adapter`, by title | the 5 scenarios of task 2 | 5 passed |
| cucumber, `adapter`, by title | the 5 scenarios of task 3 | 5 passed |
| cucumber, `adapter` | `foreground-children` (10 scenarios), `mcp-tool-sessions` | 21 scenarios passed |
| cucumber, `adapter` | `subagent-child` | 35 scenarios passed |
| cucumber, `adapter` | `fork`, `agent-tool`, `agent-isolation` | 57 scenarios passed |
| cucumber, `builtin` | `foreground-children`, `subagent-child`, `fork`, `mcp-tool-sessions` | 27 scenarios passed |
| pre-commit hooks, `check:commit` included | each commit | exit 0 |

One run of two profiles side by side hit my own limit of 170 seconds while another project used the machine (load average 70). The same files then passed, as the table shows.

After the commit of task 1, the tracer check ran again from end to end: 6 scenarios passed, and expansion went on.

`npm run check`, the other features and all coverage did not run here. The orchestrator runs them.

## Red controls

Each change was made alone, seen to fail, and reversed with the exact opposite edit. `git diff --quiet -- extensions` returned 0 after each one.

| Requirement | Scenario | Change to the source | First difference in the failure |
| --- | --- | --- | --- |
| FCH-01, FCH-06 | A PreToolUse hook blocks a call of the waiting subagent (3 rows) | `index.ts`: the offer returns at once | `the hooks record these runs`: `[]` |
| FCH-01 | A PreToolUse hook rewrites the command of a waiting subagent | the same | `bash returned: (no output)`, not `from-hook` |
| FCH-02 | The feedback of PostToolUse and PostToolUseFailure hooks reaches a waiting subagent | the same | the message `PostToolUse:Bash hook additional context: The command passed.` is missing |
| FCH-06 | A PreToolUse hook blocks a call of a workflow child in pi's own process | the same | `the hooks record these runs`: `[]` |
| FCH-06 | The hooks of a waiting fork's child name its agent by its Claude agent name | the same | `the hooks record these runs`: `[]` |
| FCH-07 | A waiting fork refuses a call that a hook rewrote into one its disallowed-tools names | `fork-child.ts`: no late limit check | `bash returned: (no output)`, not `Permission to use Bash with command rm notes.txt has been denied.` |
| FCH-07 | A waiting fork still refuses a tool that its disallowed-tools names when a hook fails | the same | `write returned: Successfully wrote to out.txt` |
| FCH-05, FCH-06 | A subagent under a ceiling that denies extensions still starts, and the main session runs its start and stop hooks | `required-child-extensions.ts`: the ceiling is not read | `PreToolUse` in place of `SubagentStart`: the launch was refused, and the main session ran the scripted call |
| FCH-09 | The inspection does not start a second check (existing scenario) | `child-lane.ts`: neither the launch nor the agent's prefix keeps the lane closed | a hook run of the agent `pcm-hook-<uuid>` |
| FCH-08 | A waiting subagent in an untrusted project runs the user's hooks and none of the project's | `index.ts`: the offer returns at once | `the hooks record these runs`: `[]` |
| FCH-08 | the same scenario | `event-router.ts`: a foreground child counts as trusted | a run of the project's hook `projects` |
| FCH-08 | A waiting subagent leaves the main session's background hook running | `event-router.ts` and `registry.ts`: a foreground child stops the hook processes of earlier loads | `no run of the hook note took its release` |
| FCH-05 | A subagent whose agent lists this extension leaves the hooks of the next subagent alone | `child-hooks-slot.ts`: a new offer replaces one whose session is open | the PreToolUse and PostToolUse runs of the second subagent are missing |
| FCH-03, FCH-04 | A real foreground child runs SubagentStart once, gets its context, and a SubagentStop block runs it once more | `index.ts`: the offer returns at once | the runs of the child's tool hooks are missing |
| FCH-01 | A foreground child's MCP tool hook refuses the child's own call | the same | `bash returned: (no output)`, not `policy denied` |

Two separate checks keep a child from stopping the background hooks: `cleanUpAfterEarlierLoad` and `reapOrphans`. The scenario fails only when both are off.

## Deviations from Plan

1. **[Rule 1 - Bug] The gap above.** It needed its own commit, `9e841a6b`, which changed `index.ts` and `test/index.test.ts`.
2. The plan does not name `features/lib/agent-files.ts` and `features/lib/pi-rpc.ts`. The first gained the path of an agent that the user wrote. The second now exports the path of the extension entry, so no second copy of that path was needed.
3. The background hook of the main session starts in a prompt of its own, before the prompt that starts the subagent. In my first version both started in one prompt, and the red control could kill the hook before it had logged its start.
4. The real foreground child of the stop loop has `Bash` in its `tools` cell, where the background scenario leaves it empty. With an empty cell, pi-subagents ran the child in the background.
5. The ledger file for the first commit was set to the HEAD of this plan's start.
6. `state.advance-plan` cannot read `STATE.md`, so I wrote the position by hand.

No locked decision changed, no tool limit became weaker, and no package was installed.

## For the later plans

- The scenario titles in the table above are the evidence that the documents can cite.
- `docs/skills-commands-compatibility.md` cites `features/plugin/subagent-child.feature:838`. That line was already old before this plan. The scenario "A real background child started during the run of a skill cannot call a tool the skill limits, and one started after the run can" now starts at line 899.
- That same row says that a foreground child loads none of this extension's code. This is no longer true for hooks. The tool limits still do not reach a foreground child, except the child of a fork.
- `docs/research/parity-gaps/subagents.md` lines 137 and 148 say that hooks fire only in background children.
- `.planning/codebase/STACK.md`, `CONVENTIONS.md` and `ARCHITECTURE.md` still name two entry modules. `child-hooks.ts` is the third.

## Pending decisions

None.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The ten files exist, and the four commits are ancestors of HEAD.
