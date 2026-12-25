---
phase: 06-forked-skills
plan: 02
subsystem: skills
tags: [fork, pi-subagents, agents, hooks, effort]
status: complete
requires:
  - "createForkRunner, registerRuntimeAgent, delegate, generalPurposeAgent (06-01)"
provides:
  - "exploreAgent, planAgent, pluginAgentCopy, forkThinking, cutAtCodePoint (domain/fork-agent.ts)"
  - "resolveForkAgent and the fallback debug line (orchestrators/fork/plugin-agent.ts)"
  - "ForkHooks, ForkChild, the hooks option of createForkRunner, and run(start, ctx) (orchestrators/fork/run-fork.ts)"
  - "runObservedSubagentStop and createForkHookObserver (bridges/hooks/observed-subagent.ts), the observer exported through bridges/hooks/index.ts"
  - "the runId of DelegationResponse (platform/subagent-bus.ts)"
  - "the step `pi runs with a scripted model that reasons and these companions:` (features/step_definitions/companion.steps.ts)"
affects: [06-03, 06-04, 06-05, 06-06, 06-09]
tech-stack:
  added: []
  patterns:
    - "A fork resolves its agent before it registers, and a shutdown that comes during the resolution ends the fork before it delegates"
    - "A foreground child and a fork share one SubagentStop runner; the caller names the child in the debug line through `origin`"
key-files:
  created:
    - extensions/pi-claude-marketplace/orchestrators/fork/plugin-agent.ts
    - test/orchestrators/fork/plugin-agent.test.ts
    - extensions/pi-claude-marketplace/bridges/hooks/observed-subagent.ts
    - test/bridges/hooks/observed-subagent.test.ts
  modified:
    - extensions/pi-claude-marketplace/domain/fork-agent.ts
    - extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts
    - extensions/pi-claude-marketplace/bridges/hooks/subagent-lifecycle.ts
    - extensions/pi-claude-marketplace/bridges/hooks/index.ts
    - extensions/pi-claude-marketplace/platform/subagent-bus.ts
    - extensions/pi-claude-marketplace/edge/skill-aliases.ts
    - extensions/pi-claude-marketplace/edge/fork-output.ts
    - extensions/pi-claude-marketplace/index.ts
    - features/skill/fork.feature
    - features/step_definitions/companion.steps.ts
    - .agents/skills/cucumber/rules/world-and-stand-ins.md
key-decisions:
  - "A plugin agent's fork copy takes the generated file's `mcp:` tool entries as `mcpDirectTools`, as pi-subagents reads the same file"
  - "A shutdown during the agent resolution ends the fork as a shutdown before anything goes on the bus (T-06-02)"
  - "A fork's SubagentStart context cannot reach the child, which has started, so it writes one debug line, as for a foreground child"
  - "A fork's child session file is named only for a run id of one path segment (letters, digits, `_`, `-`)"
requirements-completed: [FMRUN-04]
duration: 66min
completed: 2026-12-17
actuals:
  tokens: 32000
  tasks: 2
  commits: 2
plan_head_before: 8c24a34438ce996e16b864f34c4666db2e542862
plan_head_after: c09c80fcc973a9dc4a85cbd54e434c57f6232a71
---

# Phase 06 Plan 02: Fork agents and fork subagent hooks Summary

A typed skill that forks now runs on the agent its frontmatter names: `general-purpose`, Claude Code's read-only `Explore` and `Plan`, or a copy of an installed plugin agent. Any other name falls back to `general-purpose` with one debug line. The child thinks at the skill's effort. The main session runs `SubagentStart`, then `SubagentStop` or `StopFailure`, for each waiting fork, with Claude Code's name of the fork's agent.

## Commits

| Task | Commit | Title |
|------|--------|-------|
| 1 (tracer) | e869b37e | feat(skills): fork to Explore, Plan, or a plugin agent |
| 2 | c09c80fc | feat(skills): run subagent hooks for a waiting fork |

## What was built

- `domain/fork-agent.ts`:
  - `exploreAgent()` and `planAgent()` have the tools `read`, `grep`, `find`, `ls`, and `bash`, and a prompt of their own that tells the child not to change files.
  - `pluginAgentCopy(frontmatter, body, agentFileDir)` copies a generated agent file into a runtime definition. It leaves out `name`, `aliases`, `advertise`, `async`, and `provenance` (T-06-09). It resolves each relative `skillPath` entry against the file's directory and keeps an absolute entry. A field the file leaves out takes pi-subagents' default for a custom agent's file.
  - `forkThinking(effort)` gives the Pi thinking level of the same name. `cutAtCodePoint` cuts a text at a code point boundary.
- `orchestrators/fork/plugin-agent.ts`: `resolveForkAgent` matches the `agent` value exactly. A built-in name gives its definition. A plugin agent's name is looked up in the agents index of the project scope (only in a trusted project), then the user scope, with the nested namespace of D-CF4-01. The file is read only when `assertPathInside` places it in the scope's agents directory (NFR-10, T-06-08). An unknown name writes `Forked command <skill>: agent '<value>' is not available as a fork base, running on 'general-purpose'`. A read or parse failure writes a line that names only the failure class. The value is made one line and cut to 128 code units (T-06-10).
- `orchestrators/fork/run-fork.ts`:
  - The runner registers the resolved definition under `forkAgentName(<Claude name>, requestId)`. Its `thinking` is the skill's effort when the skill has one, and the agent's own level otherwise (D-RG6-04).
  - A named agent no longer runs inline.
  - `run(start, ctx)` runs the `ForkHooks` in this order: `started` after pi-subagents answers the delegation (awaited while the wait is open, so a shutdown cancels the delegation), then the response, then `stopped` for a completed end or `failed` for a failed end. A cancelled, inline, or shut-down end runs no end hook. A hook run that rejects writes one debug line and keeps the end (NFR-2).
- `bridges/hooks/observed-subagent.ts`:
  - `runObservedSubagentStop` is the `stop` closure that moved out of `createSubagentLifecycle`. The foreground observer now calls it through a thin arrow function, and its tests pass unchanged.
  - `createForkHookObserver` runs SubagentStart, SubagentStop, and StopFailure for a fork, with the request id as `agent_id` and the Claude name as `agent_type`. `agent_transcript_path` names `<session dir>/<session stem>/<runId>/run-0/session.jsonl` only when that file exists as the hooks run (T-06-11).
- `platform/subagent-bus.ts`: `DelegationResponse.runId` comes from the terminal response. A value of another type gives `undefined` and keeps the response.
- `index.ts` passes `createForkHookObserver(hooksRuntime, pi)` to `createForkRunner`. It adds no `pi.on`.

## Red evidence

Every new scenario failed before its source change. The outputs are in `/tmp/claude-1000/s/146450685420/scratchpad/`.

- `06-02-red-task1.txt` holds the 4 Task 1 scenarios on the 06-01 source:
  - "forks to Explore", "forks to a plugin agent", and "forks to an agent that does not exist": `Then the model receives these calls:` got the inline `<skill name="demo-fork" ...>` block, not the child's `task Base directory for this skill: ...` text.
  - "forks with an effort" (first form, on the scripted model that does not reason): `Then the model calls run at these thinking levels:` got `off`, expected `high`.
- `06-02-red-task1-effort.txt` holds the effort scenario after it moved to the model that reasons, run on the 06-01 runner: `Then the model calls run at these thinking levels:` got `medium` (the session level), expected `high`.
- `06-02-red-task2.txt` holds the 2 Task 2 scenarios before the change: in each, `Then the hooks record these runs:` got no run at all.

## Verification

- Task 1: node tests over `fork-agent`, `plugin-agent`, `run-fork`, `skill-aliases`, and `fork-output` (94 passed, plus 46 in `run-fork`); direct coverage at 100 percent for `domain/fork-agent.ts`, `orchestrators/fork/plugin-agent.ts`, `orchestrators/fork/run-fork.ts`, `edge/skill-aliases.ts`, and `edge/fork-output.ts`; the fallback text once in `plugin-agent.ts` and `export function pluginAgentCopy(` once; `check:features`; `fallow dead-code`, `fallow health`, and `fallow dupes` exit 0; `features/skill/fork.feature` under the adapter profile: 10 scenarios passed (`06-02-green-task1.txt`).
- Task 2: node tests over `observed-subagent`, `subagent-lifecycle`, `bridges/hooks/index`, `subagent-bus`, `run-fork`, `skill-aliases`, `fork-output`, `index`, `plugin-agent`, and `fork-agent`: 422 passed. Direct coverage at 100 percent for `observed-subagent.ts`, `subagent-lifecycle.ts`, `bridges/hooks/index.ts`, `subagent-bus.ts`, `run-fork.ts`, `skill-aliases.ts`, `fork-output.ts`, and `index.ts`. `async function stop(` is gone from `subagent-lifecycle.ts`, and `createForkHookObserver` appears once in the barrel. `check:features` passed. The two anchored scenarios each printed `1 scenario (1 passed)`. `npx fallow dupes --fail-on-issues --format human --quiet`, `fallow dead-code`, and `fallow health` exit 0.
- `features/skill/fork.feature` and the whole `features/plugin/subagent-child.feature` under the adapter profile: 41 scenarios and 509 steps passed (`06-02-green-task2-features.txt`).
- One fork gives one SubagentStart and one SubagentStop: the scenario "A typed skill that forks runs the subagent start and stop hooks with Claude Code's agent name" states every recorded run, and the table holds exactly those two rows, so the foreground observer runs no second pair.
- The commit hook (`check:commit`) passed on both commits.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] A step for a model that reasons with companions**
- **Found during:** Task 1
- **Issue:** the scripted model of `pi runs with the scripted model and these companions:` does not reason, so Pi holds every call at `off`, and the effort scenario could not show a level.
- **Fix:** the new step `pi runs with a scripted model that reasons and these companions:` passes `reasoningModel: true` to the same companion start. `world-and-stand-ins.md` names it.
- **Files modified:** `features/step_definitions/companion.steps.ts`, `.agents/skills/cucumber/rules/world-and-stand-ins.md`
- **Commit:** e869b37e

**2. [Rule 1 - Bug] A shutdown during the agent resolution**
- **Found during:** Task 1
- **Issue:** the resolution is asynchronous (it may read the agents index and an agent file), so a `session_shutdown` could come before any delegation was open to cancel. The fork would then delegate after the shutdown.
- **Fix:** `endAll` counts shutdowns, and `run` ends as a shutdown when one came during the resolution. The unit tests that call `endAll` now wait for the delegation to open, and a new case covers the shutdown during the resolution.
- **Files modified:** `orchestrators/fork/run-fork.ts`, `test/orchestrators/fork/run-fork.test.ts`
- **Commit:** e869b37e

**3. [Rule 2 - Missing critical] A run id that is not one path segment names no file**
- **Found during:** Task 2
- **Issue:** the child session path is built from pi-subagents' `runId`. A value such as `../..` would point the path outside the run directory.
- **Fix:** the path is built only for a run id of letters, digits, `_`, and `-`. Otherwise the key is left out (T-06-11).
- **Files modified:** `bridges/hooks/observed-subagent.ts`
- **Commit:** c09c80fc

**4. [Rule 3 - Blocking] `forkTranscriptPath` is module-private**
- **Found during:** Task 2
- **Issue:** `fallow dead-code` reports an export that only a test uses.
- **Fix:** the function is private. Its cases run through `createForkHookObserver`, whose file check receives the built path.
- **Commit:** c09c80fc

### Other differences from the plan text

- `resolveForkAgent(skillName, agent, place, reads?)` takes one optional port, `readText`, for the agent file, in place of a wider dependency bag. The tests use real files under `createHermeticEnvironment`. The port serves only the case of a rejection that is not an `Error`.
- A result `ForkEnd` does not carry `runId`. No consumer reads it there: the runner passes the run id from the response straight to `stopped`. The `runId` of `DelegationResponse` is in place.
- `edge/fork-output.ts` and its test changed (`forks.run(start, ctx)`), which the plan's file list leaves out. `edge/skill-aliases.ts` needed no Task 2 change, because `runTypedFork` already receives the context. Its test now expects the context in the runner mock.
- `features/step_definitions/skill/fork.steps.ts` did not change: the existing steps cover both new scenarios.
- `test/bridges/hooks/subagent-lifecycle.test.ts`, `test/bridges/hooks/index.test.ts`, and `test/index.test.ts` did not change. They pass as they were.
- The skill's effort reaches pi-subagents only as the runtime definition's `thinking`. A probe showed that the definition alone sets the child's level, so the delegation request carries no `thinking`.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Questionable decisions

- A generated agent file's `mcp:` tool entries go to the copy's `mcpDirectTools`, and the other entries go to `tools`. This mirrors how pi-subagents reads the same file. A maintainer may prefer to drop MCP tools from a fork copy.
- `forkThinking` maps each effort to the level of the same name, `xhigh` and `max` included, as the plan's behavior list asks. pi-subagents 0.89.2 accepts both names (`THINKING_LEVELS` in `src/shared/model-info.js`). A model that lacks a level then decides what the child runs at, and no scenario covers that case.
- A fork's SubagentStart runs after pi-subagents answers the delegation, so its `additionalContext` cannot reach the child. It writes one debug line, as the foreground observer does, and no notice.
- A fork's StopFailure gets the first paragraph of pi-subagents' error, as its result text does. With no error, `last_assistant_message` is left out, and the error type is `unknown`.
- A fork whose child gives no text runs SubagentStop with `last_assistant_message: ""`. This includes pi-subagents' `Subagent produced no output` failure, which the fork already reads as a completed command.

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/orchestrators/fork/plugin-agent.ts
- FOUND: test/orchestrators/fork/plugin-agent.test.ts
- FOUND: extensions/pi-claude-marketplace/bridges/hooks/observed-subagent.ts
- FOUND: test/bridges/hooks/observed-subagent.test.ts
- FOUND: e869b37e
- FOUND: c09c80fc
