---
phase: 06-forked-skills
plan: 05
subsystem: fork
status: complete
tags: [fork, skills, hooks, pi-subagents, run-settings, FMRUN-04, HTYP-08]
requires: [06-04]
provides:
  - a pi-subagents child reads its fork binding once at load (ForkBinding, readForkBinding, withForkRules)
  - the binding's rules join the inherited tool limits, and bindings that cannot be read refuse every tool call
  - the hooks of a fork's child name its agent by Claude Code's name (the claudeAgent input of createHooksRuntime)
  - a start of the binding's own skill inside the child ends refused with Claude Code's text
  - a forked read that cannot run its fork fails instead of returning the skill body
affects: [06-06, 06-07, 06-09]
tech-stack:
  added: []
  patterns:
    - a child reads PI_SUBAGENT_EXTENSION_BINDINGS once in the factory, under PI_SUBAGENT_CHILD=1 only
    - the runner compares the binding's skill with the start's generated name and counts no depth
    - the em dash of Claude Code's text is a six-character escape in source and the token {em dash} in a feature file
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/fork/fork-launch.ts
    - extensions/pi-claude-marketplace/index.ts
    - extensions/pi-claude-marketplace/bridges/hooks/runtime.ts
    - extensions/pi-claude-marketplace/domain/fork-plan.ts
    - extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts
    - extensions/pi-claude-marketplace/edge/fork-output.ts
    - extensions/pi-claude-marketplace/edge/skill-read.ts
    - features/lib/pi-rpc.ts
    - features/support/world.ts
    - features/step_definitions/companion.steps.ts
    - features/step_definitions/model.steps.ts
    - features/skill/fork.feature
decisions:
  - "A fork binding's namespace entry must have exactly claudeAgent, skill, and rules; any other shape reads as unreadable, so the child refuses every tool call."
  - "A typed start that ends refused runs the body inline with the child notice, because a typed line has no tool call to fail."
  - "A forked read whose fork check or run throws fails the read with the error; it never returns the skill body without its tool limits."
metrics:
  duration: 25m (this continuation; the time of Tasks 1 and 2 was not recorded)
  completed: 2026-12-18
actuals:
  tokens: 13827
  tasks: 3
  commits: 6
plan_head_before: 4062f12d166a728abd740ca60daa908ae40f181a
plan_head_after: eef1f9fb14e90173fc6bbdc1e552b16a9d78348b
---

# Phase 06 Plan 05: A fork's data in its pi-subagents child Summary

A pi-subagents child now reads its fork's extension binding. The binding's rules join the tool limits that the child inherits, and the child refuses every tool call when it cannot read the binding. Its hooks name the fork's agent by Claude Code's name. When the model starts the fork's own skill again, it gets Claude Code's refusal (FMRUN-04, HTYP-08, D-RG6-03, D-RG6-04, D-RG6-06).

## Commits

| Task | Commit   | Title                                                     |
| ---- | -------- | --------------------------------------------------------- |
| fix  | 59b993bb | fix(skills): fail a forked read that cannot run its fork  |
| 1    | f185e7e2 | feat(skills): limit a fork's background child by its bindings |
| 2    | ee492b26 | feat(hooks): name a fork child's agent by its Claude name |
| 3    | eef1f9fb | feat(skills): refuse a fork's own skill inside its child  |

The range also holds two orchestrator commits, `8a1b980c` (the pause handoff) and `f6ece823` (the resume record). The measured count of 6 includes them.

## What changed

- `orchestrators/fork/fork-launch.ts`: `ForkBinding`, `readForkBinding`, and `withForkRules`. The reader measures the value in UTF-8 bytes first (65,536 at most), parses it inside a `try`, reads the namespace `pi-claude-marketplace/1` with `Object.hasOwn`, and checks the entry with a compiled schema. `withForkRules` puts the inherited rules first and adds each binding rule once. An unreadable side makes the whole value unreadable.
- `index.ts`: under `PI_SUBAGENT_CHILD=1` only, the factory reads the binding once. It passes the merged limits to the tool limit judge, the binding's `claudeAgent` to `createHooksRuntime`, and the binding to `createForkRunner`. The main session reads no binding.
- `bridges/hooks/runtime.ts`: `createHooksRuntime` takes an optional `claudeAgent`. When a child's prompt tag names an agent, the identity records the Claude agent in its place.
- `domain/fork-plan.ts`: `ForkToolEnd` gains `{ kind: "refused" }`. `forkToolText` maps it to Claude Code's text as an error: `Skill <name> is already executing in this forked context`, an em dash, and `you are the subagent running it. Execute the instructions in the skill body directly instead of re-invoking the Skill tool.` The read handler and `run_plugin_command` needed no change.
- `orchestrators/fork/run-fork.ts`: in a child, a start whose generated name equals the binding's `skill` ends `refused` and emits nothing. Every other start in a child ends inline with the reason `child`, as before.
- `edge/fork-output.ts`: `runTypedFork` runs a refused end inline once, with the child notice.
- `edge/skill-read.ts` (fix `59b993bb`): a throw of the fork check gives the read the fill and the start of the skill's settings, as a read that does not fork. A throw once the fork is known gives the model the error as a failed tool result, with no skill body.
- Harness: `PI_SUBAGENT_EXTENSION_BINDINGS` in `RpcProfileEnvironment` and `OPTIONAL_PROFILE_VARIABLES`, the world's `extensionBindings` launch option, the hermetic shell variable, the step `pi runs with the scripted model as a pi-subagents background child with these extension bindings:`, and the `{em dash}` token of the step `the last model call receives this failed tool result:`.
- Four stand-in scenarios in `features/skill/fork.feature`.

## Red records

Tasks 1 and 2 were re-observed by the orchestrator on 2026-12-18, Node v26.15.1:

- Task 1, "A fork's background child refuses a tool that its extension bindings limit": with `withForkRules(...)` replaced by `readChildLimits(process.env)` in `index.ts`, it failed at `Then the model receives these calls:` (`features/step_definitions/model.steps.ts:532`). The `write` call ran, so the tool result of call 2 was not `write failed: Error: No such tool available: write. write is disabled for this session, in subagents as well as here.`
- Task 1, "A fork's background child whose extension bindings cannot be read refuses every tool call": the same change, the same step. The tool result of call 2 was `read returned: kept`, where `read failed: The inherited tool limits cannot be read, so every tool call is refused.` was expected.
- Task 2, "The hooks of a fork's background child name its agent by its Claude agent name": with `agentType: claudeAgent ?? agentType` replaced by `agentType` in `bridges/hooks/runtime.ts`, it failed at `Then the hooks record these runs:`. The agent type was `Explore-fork-1a2b3c4d` where `Explore` was expected.

Task 3, observed by this executor on 2026-12-18, Node v26.15.1, before any source change:

- "Inside a fork's background child, the model's read of the fork's own skill gets Claude Code's refusal" failed at `Then the last model call receives this failed tool result:` (`features/step_definitions/model.steps.ts:585`). The model got the skill file as a returned read: `returned: ---\nname: demo-fork\ndescription: Summarizes the notes.\ncontext: fork\npi-claude-marketplace: {...}\n---\n\nSummarize the notes.`, where `failed: Skill demo:fork is already executing in this forked context {em dash} you are the subagent running it. ...` was expected.

## Verification

Task 3's whole `<verify>` block passed at the staged tree:

- `node --test` of `test/domain/fork-plan.test.ts`, `test/orchestrators/fork/run-fork.test.ts`, `test/edge/fork-output.test.ts`, and `test/index.test.ts`: 199 passed, 0 failed.
- Direct coverage of the four pairs: each at 100 percent.
- The refusal text appears once in `domain/fork-plan.ts` and `{em dash}` once in `model.steps.ts`, outside comments.
- `npm run check:features`: passed.
- The anchored scenario: `1 scenario (1 passed)`.
- `features/skill/fork.feature` and `features/skill/model-reads.feature` under the adapter profile: 24 scenarios passed (324 steps). `model-reads.feature` is unchanged.
- The commit hook (`npm run check:commit`) passed on the second commit attempt.

Task 2's `<verify>` block passed on 2026-12-18 at its staged tree (the orchestrator ran it), and its commit hook passed. Task 1's commit hook passed. The full `npm run check` of this wave has not run; the orchestrator runs it.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] A forked read that could not run its fork returned the skill body with no tool limits**
- **Found during:** before Task 1, at the orchestrator's request (a fix of 06-04 inside this plan)
- **Issue:** one catch wrapped both the fork check and the fork run of a staged `SKILL.md` read. A throw of either kept the read's content, so the model got the skill body while its `disallowed-tools` never started.
- **Fix:** a throw of the fork check gives the read the fill and the settings start, as a read that does not fork. A throw once the fork is known fails the read with the error through `forkToolText`, plus one debug line (D-RG6-04, NFR-2).
- **Files modified:** `extensions/pi-claude-marketplace/edge/skill-read.ts`, `test/edge/skill-read.test.ts`
- **Commit:** 59b993bb

**2. [Rule 3 - Blocking] `sameForkRefusal` is module-private**
- **Found during:** Task 3, at the first commit attempt
- **Issue:** the plan names `sameForkRefusal` as an export, but only its own module and its test used it, so `fallow dead-code` failed the commit hook with an unused export.
- **Fix:** the function lost its `export` keyword, as `.planning/codebase/CONVENTIONS.md` requires for an export with no consumer. Its separate test case went too. The refused-end case of `forkToolText` asserts the whole refusal text, built on its own in the test.
- **Files modified:** `extensions/pi-claude-marketplace/domain/fork-plan.ts`, `test/domain/fork-plan.test.ts`
- **Commit:** eef1f9fb

**3. [Rule 3 - Blocking] The em dash escape**
- **Found during:** Task 3
- **Issue:** the edit tool wrote the em dash of the refusal as a literal character, and the pre-commit fixer `fix-unicode-dashes` rewrote it to `--`.
- **Fix:** the source holds the six-character escape, as `MISSING_SCRIPT_DASH` does. The bytes were checked in the source, the test, and the step.
- **Files modified:** `extensions/pi-claude-marketplace/domain/fork-plan.ts`
- **Commit:** eef1f9fb

### Not done as written

- Task 3 adds no case to `test/index.test.ts` for the binding that the factory passes to `createForkRunner`. The plan's action for this wiring does not ask for one. The anchored scenario fails without it: with no binding, the read runs inline and returns the file, which is the red record above.

## Known Stubs

None. Nothing in this tree writes a binding yet; 06-06 launches the background run that carries it. The scenarios start the stand-in child with the bindings that their step states.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

The section below describes a path that 06-06's background lane opens. It is not reachable in this tree, because nothing writes a binding yet.

## Workflow start from a limited background fork

**Question:** can a background fork whose skill has tool limits start a workflow whose agents have no limits?

**Answer: yes, in 06-06's background lane, when two conditions hold.** The fork's agent must have no `tools` list (or list `workflow`), and the user must have pi-dynamic-workflows installed. Then the child's model can call `workflow`, and the workflow's agents run with the full coding tools and no judge of this extension. So the skill's body reaches the child's model with its limits in force, but the child's model can hand that work to agents for which the limits are not in force. This is a fail-open path. It was not fixed here: the files are outside this plan, and the fix is a decision for the maintainer.

How the path works, and where the source shows it:

1. A background child loads the ambient extensions; a foreground child does not. pi-subagents 0.89.2, `src/runs/shared/child-launch.js:206`: `const ambientExtensions = input.host === "runner" && !toolPlan.disableAmbientExtensions;`. Line 111 says that foreground children load no ambient extensions. So a waiting fork's child (06-03, foreground) has no `workflow` tool. A background fork's child (06-06, runner) loads pi-dynamic-workflows when the user installed it.
2. A `tools` list limits the child to the names it gives. `src/runs/shared/child-tool-plan.js:247-257`: with `tools` given, the allowlist holds the declared built-in tools, the MCP tools, and the internal ones. Pi 1.9.1's `createAgentSession` enables only matching tools (`dist/core/sdk.d.ts:40-49`). The general-purpose fork agent lists `read, grep, find, ls, bash, edit, write, contact_supervisor` (`domain/fork-agent.ts:84`), and Explore and Plan list the read-only tools. None of them reaches `workflow`. A plugin agent whose frontmatter has no `tools` key gets no list (`domain/fork-agent.ts:164`), so its child has every tool, `workflow` included.
3. The child's judge does not refuse `workflow` unless a `Workflow` rule is in force. The launch rules are the skill's limits, then the open run's limits, then the whole rule `Agent` (`orchestrators/fork/run-fork.ts:205-209`, `launchRules`). `judgeWorkflowCall` refuses a call only for a `Workflow` limit, and its comment states that an `Agent` limit does not refuse the call, as in Claude Code (`orchestrators/run-settings/start-limits.ts:349-360`). The inherited-rule path is the same (`tool-limits.ts`, `inheritedStartRefusal`).
4. The workflow's agents run without this extension and with the coding tools. pi-dynamic-workflows 3.15.0, `dist/agent.js:194`: child sessions load no host extensions unless the user opts in. Line 657 builds the loader with `noExtensions: true`. Line 543 sets the tools to `createCodingTools(cwd)`, which holds `write`, `edit`, and `bash`. Line 476 removes only `workflow` and `workflow_control`. No tool judge of this extension runs in those sessions, and they do not read `PI_CLAUDE_MARKETPLACE_RUN_SETTINGS` or the binding. Only the script's own `agentType` tool policy can narrow them.

So a fork whose skill has `disallowed-tools: Write`, run in the background on a plugin agent with no `tools` key, refuses `write` in its child. But the child's model can call `workflow` with a script whose `agent()` writes files. The same reasoning made 06-03 append `Agent` to the launch rules: no child of the child loads the entry. A workflow's agent does not load it either.

The same class exists outside forks. In the main session, an open run whose skill limits `Write` does not refuse `workflow` either, and the workflow's agents get `write`. That follows D-RG5-04 ("An `Agent` limit does not refuse the call, as in Claude Code"). This plan did not check whether Claude Code applies a skill's `disallowed-tools` to the agents of its own `Workflow` tool.

**For 06-06 (the maintainer decides):**
- Option A: append the whole rule `Workflow` beside `Agent` in `launchRules` when the list is not empty. A limited fork's child then refuses `workflow` and the resuming `workflow_control` actions through the existing `mayBeWorkflowTool` proof. This is the same Pi capability gap that licenses the `Agent` rule (D-RG6-04), and it needs a line in that decision row.
- Option B: launch a background fork with an explicit `tools` list even for a plugin agent that has none. This changes which tools such an agent gets, a larger difference from Claude Code.
- In both cases, a scenario in 06-06 should start a limited background fork on an agent with no `tools` key, with the engine loaded, and show the `workflow` call refused.

## Questionable decisions

- **Task 1, the strict shape of the namespace entry.** The entry of `pi-claude-marketplace/1` must have exactly `claudeAgent`, `skill`, and `rules` (a compiled schema with `additionalProperties: false` and a minimum length of 1 for both names, `fork-launch.ts:157-165`). Any other shape, an extra key included, reads as unreadable, so the child refuses every tool call. This fails closed, but a later release of this extension that adds a key would make an older child refuse everything. 06-06 writes the binding and the child reads it in the same release, so the two cannot differ in one install today.
- **Task 2, a source match in `test/index.test.ts`.** The factory bullet (the factory passes the `claudeAgent` of a binding that was read, and nothing for no binding or an unreadable one) is proven by a match on the source text of the one `createHooksRuntime(...)` construction, not by three behavior cases. The scenario also proves the read case end to end. Task 2's code and tests were left as they are.
- **Task 3, a typed refused start runs inline.** Claude Code refuses only a call of its `Skill` tool, so a typed line has no tool call to fail. The refusal asks the model to run the skill body directly, and the inline run does that, with the child notice that every typed fork in a child shows.
- **Task 3, `sameForkRefusal` is module-private** (Deviation 2). The plan's artifact table lists it as an export; fallow allows no export without a consumer.
- **Task 3, no factory unit case for the runner's binding.** The scenario is the only proof that `index.ts` passes the binding to `createForkRunner`.
- **Task 3, the runner compares `ForkStart.name` as each path gives it.** A read gives the skill's generated name, such as `demo-fork`. `run_plugin_command` and a typed command give Pi's command name, such as `demo:greet` (`CommandInvocationRequest.name`), and the command path also names the refusal with it, as 06-04 named its forked-execution text. 06-06 must write the binding's `skill` in the same form as the start that it launches, or the refusal never fires for a command. No scenario covers the command path's refusal.

## Self-Check: PASSED
