---
phase: 06-forked-skills
plan: 06
subsystem: fork
status: complete
tags: [fork, skills, pi-subagents, background, run-settings, FMRUN-04, HTYP-08]
requires: [06-05]
provides:
  - a background fork launches a pi-subagents background run of its own agent through the RPC spawn, with the fork binding in its extension bindings
  - the bindings are measured before anything registers; a fork over pi-subagents' 16384-byte cap fails and starts nothing
  - the typed line posts `Running in the background as <async id>`, and the model's read or run_plugin_command gets Claude Code's launch text
  - each background registration is disposed exactly once (run end through an injected defer, shutdown, or a failed launch)
  - a second start of a skill whose background run is open waits for its child
  - a limited fork's launch rules end with the whole rules Agent and Workflow
affects: [06-07, 06-09]
tech-stack:
  added: []
  patterns:
    - spawnBackground subscribes to the reply channel of its own request id before it emits, and takes the async id from that reply only
    - watchAsyncRun subscribes at once, so a completion that comes before the reply is kept
    - the reply wait and the delegation wait share one private race of the stop and the shutdown
    - a stand-in Pi extension answers registrations, spawns, and delegations in pi-subagents' place and logs each launch's bindings
key-files:
  created:
    - features/lib/subagent-launch-stand-in.ts
  modified:
    - extensions/pi-claude-marketplace/platform/subagent-bus.ts
    - extensions/pi-claude-marketplace/orchestrators/fork/fork-launch.ts
    - extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts
    - extensions/pi-claude-marketplace/domain/fork-plan.ts
    - extensions/pi-claude-marketplace/edge/fork-output.ts
    - extensions/pi-claude-marketplace/edge/skill-read.ts
    - extensions/pi-claude-marketplace/edge/command-tool.ts
    - features/lib/real-subagent-child.ts
    - features/lib/upstream/subagents.ts
    - features/lib/upstream/workflows.ts
    - features/step_definitions/skill/fork.steps.ts
    - features/step_definitions/companion.steps.ts
    - features/skill/fork.feature
    - test/platform/subagent-bus-fake.ts
decisions:
  - "A limited fork's launch rules end with the whole rules Agent and Workflow: neither a child of the child nor an agent of a workflow loads this extension's judge (D-RG6-04 amendment)."
  - "A background fork's launch text names pi-subagents' async id, which has no @, in place of Claude Code's agent id."
  - "A background fork's agent registration is disposed once, at the run's end through a deferred task, at the shutdown, or at once when the launch fails; the shutdown stops no background run."
  - "While a skill's background run is open, a second start of that skill waits for its child; the open runs are one entry per launch, emptied at the shutdown."
metrics:
  duration: 68m (from the plan's base commit at 09:23 to the last task commit at 10:31, local time)
  completed: 2026-12-18
actuals:
  tokens: 28739
  tasks: 4
  commits: 4
plan_head_before: 7b5b764e65ce8fcf9a9c749e8fee95a5192408dd
plan_head_after: 6d90e3b68a20038ed0134824e9e8cf01ef31e661
---

# Phase 06 Plan 06: Background forks in a real pi-subagents child Summary

A typed skill or command whose fork runs in the background now asks pi-subagents for a background run of its own agent. The child reads the fork's binding from its extension bindings, names its Claude agent in its hooks, and refuses the tools that the skill's limits name. The typed line posts the run's id, and pi-subagents' own completion notice wakes the model with the child's result. Without pi-subagents, the body runs in the session with the notice (FMRUN-04, HTYP-08, D-RG6-02, D-RG6-04, D-RG6-05).

## Commits

| Task | Commit   | Title                                                            |
| ---- | -------- | ---------------------------------------------------------------- |
| 0    | 6ac3b4b2 | feat(skills): limit Workflow in a limited fork's child           |
| 1    | 3e92092e | feat(skills): run a background fork in a pi-subagents child      |
| 2    | af2c5369 | feat(skills): wait for a skill whose background fork still runs  |
| 3    | 6d90e3b6 | test(skills): pin the launch text of a background fork           |

## What changed

- `platform/subagent-bus.ts`: `spawnBackground(events, request)` subscribes to `subagents:rpc:v1:reply:<requestId>`, then emits one `spawn` request with `async: true`, `context: "fresh"`, and the extension bindings. The first reply that passes a compiled schema and repeats the request id settles it: `launched` with `data.details.asyncId`, `refused` with `error.message`, or `refused` with `pi-subagents started no background run.` when the id is missing or empty. An emit that throws is refused with the thrown message and one debug line. `watchAsyncRun(events, agent)` subscribes to `subagent:async-complete` at once and calls the followed run's end once, also when the completion came first.
- `orchestrators/fork/fork-launch.ts`: `forkBindings(binding)` and `canonicalBindingsBytes(bindings)`.
- `domain/fork-plan.ts`: `ForkToolEnd` gains `{ kind: "launched", asyncId }`; `forkToolText` maps it to `Skill "<name>" launched (forked execution, running in the background).`, a blank line, and `Running in the background as <id>`, with no error flag. `forkBackgroundLine(asyncId)` is the shared last line. `forkLane` takes `running`, and a running skill waits in every mode.
- `orchestrators/fork/run-fork.ts`: the background lane replaces the inline reason `pending`. It builds the binding `{ claudeAgent, skill: ForkStart.name, rules }`, fails when the bindings take more than 16384 bytes, registers the resolved definition without `subagentOnlyExtensions`, opens the completion watch, and races the spawn against the stop and the shutdown through the race that the wait lane now shares. `launchRules` ends with `Agent` and `Workflow` (Task 0). `endAll` disposes every background registration and empties the open runs.
- `edge/fork-output.ts`: a launched end posts the typed line, a blank line, and the run's line with `details.status: "launched"`, calls no `inline`, and so starts no run setting.
- `edge/skill-read.ts`, `edge/command-tool.ts`: the `pending` check went with the reason.
- Harness: `runRealFork` and the `subagent-notify` projector, the launch stand-in, the steps, and six scenarios in `features/skill/fork.feature`.

## Red records

All observed by this executor on 2026-12-18, Node v26.15.1.

- **Task 0, unit:** before the change, three launch-rules cases in `test/orchestrators/fork/run-fork.test.ts` failed: `'Workflow'` was missing from the rules.
- **Task 0, guard scenario** "A fork's background child refuses pi-dynamic-workflows' workflow tool when its extension bindings limit Workflow": with `limit.kind === "workflow"` replaced by `limit.kind === ("none" as string)` in `orchestrators/run-settings/tool-limits.ts`, it failed at `Then the model receives these calls:`, because the `workflow` call reached the engine. The file was restored, and `git diff` was empty.
- **Task 1, real child** (`@mcp`, adapter): before the change it failed at the When step with `Error: no matching record within 90000 ms`: no `subagent-notify` message came, because the skill ran inline.
- **Task 1, default fork without pi-subagents:** before the change it failed at `Then the turn reports this warning diagnostic:`. The turn reported nothing (`[]`), because the background lane ran inline with no notice.
- **Task 2, second start:** before the change it failed at the second `Then the turn calls no model and posts one fork result message with this content:`. The message was `Running in the background as stand-in-run-1`, where `Stand-in answer.` was expected: the second start launched again.
- **Task 2, amendment scenario** "A background fork of a skill that limits a tool also limits Agent and Workflow in its child": with `WHOLE_START_RULES` set back to `["Agent"]`, it failed at `Then the stand-in received one background launch with these extension bindings:`. The rules lacked `Workflow`. The file was restored from a copy, and `git diff` was empty.
- **Task 3, guard scenario** "The model's read of a skill that forks in the background gets Claude Code's launch text": it passed at once. With the launched branch of `forkToolText` returning `Skill "<name>" completed (forked execution).\n\nResult:\n<background line>`, it failed at `Then the model receives these calls:`, on the tool result row. The file was restored, and `git diff` was empty.

## Verification

- Unit tests of every changed pair passed; direct coverage was at 100 percent for `subagent-bus`, `fork-launch`, `fork-plan`, `run-fork`, `fork-output`, `skill-read`, `command-tool`, and `command-invocation`.
- The plan's greps: the spawn channel, the completion channel, the launch line, `runRealFork`, `"subagent-notify"`, the named spawn-emit case, and `"stand-in-run-1"` each appear once outside comments. `grep -c setTimeout test/orchestrators/fork/run-fork.test.ts` prints 0.
- `npm run check:features` passed.
- The real-child scenario passed under adapter (about 35 s) and builtin (about 29 s). The default-fork scenario, both stand-in scenarios, and the guard scenario passed under adapter.
- `features/skill/frontmatter.feature`, `features/skill/fork.feature`, `features/slash-command/frontmatter.feature`, `features/slash-command/fork.feature`, and `features/skill/model-reads.feature` under adapter after Task 1: 62 scenarios passed.
- Task 3's `npm run test:cucumber:profile -- --profile adapter features/skill/fork.feature features/skill/model-reads.feature features/plugin/subagent-child.feature`: 59 scenarios passed (730 steps).
- The commit hook (`npm run check:commit`) passed on every task commit. The full `npm run check` has not run; the orchestrator runs it.

## Deviations from Plan

### Auto-fixed Issues

**1. [Orchestrator amendment] The Workflow rule (Task 0)**
- **Found during:** the 06-05 review of the background lane
- **Issue:** a limited background fork's child could call `workflow`, whose agents load no judge of this extension.
- **Fix:** `launchRules` ends with the whole rules `Agent` and `Workflow`, each one the list lacks. A child-side guard scenario with pi-dynamic-workflows proves the refusal, which needed the child's refusal text in the harness projector (`LIMIT_REFUSALS` in `features/lib/upstream/workflows.ts`) and a companion step.
- **Files modified:** `orchestrators/fork/run-fork.ts`, `test/orchestrators/fork/run-fork.test.ts`, `features/step_definitions/companion.steps.ts`, `features/skill/fork.feature`, `features/lib/upstream/workflows.ts`
- **Commit:** 6ac3b4b2

**2. [Rule 3 - Blocking] Removing the reason `pending` reached files outside Task 1's list**
- **Issue:** `edge/skill-read.ts` and `edge/command-tool.ts` compared the inline reason with `pending`, which no longer type-checks. Their tests and `test/edge/command-invocation.test.ts` held `pending` cases.
- **Fix:** the checks went, so every inline end gets its notice. The `pending` cases became `not-loaded` cases with the notice. The `command-invocation` case still proves the pending start of an inline command.
- **Commit:** 3e92092e

**3. [Rule 3 - Blocking] No fake test for the bus fake**
- **Issue:** the plan names `test/platform/subagent-bus-fake.test.ts`. The corresponding-test gate accepts a `*-fake.test.ts` only beside a `*-contract.ts` module, and pi-subagents has no participant that a contract could run, so the first commit attempt failed with `unexpected-test`.
- **Fix:** the file was dropped. `test/platform/subagent-bus.test.ts` drives every new answer of the fake.
- **Commit:** 3e92092e

**4. [Rule 3 - Blocking] `forkLaunchText` is module-private**
- **Issue:** only its own module would use it, which fallow rejects as an unused export.
- **Fix:** the exported `forkBackgroundLine` holds the shared last line, which `fork-output.ts` also posts. The launch text is proven through `forkToolText`.
- **Commit:** 3e92092e

**5. [Simplification] `canonicalBindingsBytes` does not sort keys**
- **Issue:** the plan asks for the keys sorted at every depth, as pi-subagents' `normalizeExtensionBindings` does.
- **Fix:** sorting keys changes no byte count, so the function measures `JSON.stringify` of the bindings in UTF-8. The 16384 and 16385 cases, with a multi-byte rule, pass in `fork-launch.test.ts` and `run-fork.test.ts`.
- **Commit:** 3e92092e

**6. [Rule 1 - Harness] The completion notice names its agent before the text**
- **Issue:** pi-subagents' notice body is `<agent>:` and then the child's text, so the first projector returned `Explore-fork-388bcde8:\nDone.`.
- **Fix:** `projectSubagentNotice` drops the line that names the header's agent.
- **Commit:** 3e92092e

**7. [Code shape] The real-child scenario's hook table and async id**
- The child's hooks record `PreToolUse` for `Bash` between `SubagentStart` and `SubagentStop`: the late judge refuses the call after the `PreToolUse` hooks run (D-RG5-03), so the table states that run too.
- The step fills `{async id}` from the run id of the completion notice (`details.runs[].runId`), not from the spawn reply: the reply travels on `pi.events` and is not an RPC record. In pi-subagents the run id and the async id are the same id.
- The fixture appends a marker line to the fork skill's body, so the provider knows the child by its task.

**8. [Code shape] The open runs are a set of per-launch entries**
- **Issue:** the plan names a `Map` of counts. Lowering a count had a branch that no path reaches, which failed direct coverage.
- **Fix:** a `Set` of `{ name }` entries, one per launch, removed at the run's end and cleared at the shutdown. Two launches of one skill count as two entries. That happens only when two starts both begin before either launch is answered, and a unit case drives it that way.
- **Commit:** af2c5369

**9. [Rule 3 - Blocking] A clone between the stand-in and the bus fake**
- **Issue:** `fallow dupes` failed the Task 2 commit hook on the shared `isRecord` and `idsOf` shapes.
- **Fix:** the stand-in reads its payloads in its own shape.
- **Commit:** af2c5369

## Fail-open paths

**A background child that does not load this extension runs the skill body with no tool limits.** The child reads its binding only when it loads the whole extension as an ambient extension. pi-subagents loads ambient extensions in a runner child unless the agent names an `extensions` list or a capability ceiling denies extensions (`src/runs/shared/child-tool-plan.js:289`, `child-launch.js:206`). The fork's definition names no `extensions` list. But a user who loads this extension only with Pi's `--extension` flag, and not through settings, gets a child without it. There the binding is never read, the limits are not in force, and the background lane has no mark to check, because the child is another process. This plan's files cannot close it. Options for 06-07 or later: make `fork-child.ts` refuse every tool call under `PI_SUBAGENT_CHILD=1` when a binding is set and the whole extension did not load, or name the extension's entry as a required child extension if pi-subagents offers that for runtime agents.

No other new path lets the body reach a model without its limits: the size check runs before anything registers, a refused, failed, or throwing spawn disposes and fails, and no path falls back to an inline run except a registration with no owner, which runs inline with the skill's settings in force in the main session (D-RG6-05).

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Questionable decisions

- **The async id has no `@`.** Claude Code's launch text names an agent id; this one names pi-subagents' async id, the only id that the user can pass to pi-subagents' own commands.
- **The Workflow rule.** A limited fork's child refuses `workflow` and the resuming `workflow_control` actions even when the skill limits only `Write`. Claude Code's skill limits do not refuse its `Workflow` tool; the Pi capability gap (no judge in a workflow's agents) licenses it, and D-RG6-04's row needs that line.
- **No time limit on the spawn reply.** A registration owner that never answers the spawn holds the typed line until the stop or the shutdown, as T-06-21 rules for the wait lane.
- **A stop during the spawn wait disposes the registration.** If pi-subagents already launched the run, the run goes on with its limits (they travel in the bindings), and its notice still arrives later with no launch message before it.
- **The binding's `skill` is `ForkStart.name` as each path gives it:** the generated name for a read or a typed skill (`demo-fork`), and Pi's command name for a typed command or `run_plugin_command` (`demo:greet`). Inside the child each path compares the same form, so a refusal can match on every path. A unit case proves that a command start writes `demo:greet`. The doc comments of `ForkBinding.skill` and `ForkStart.name` still say "generated name" only.

## For 06-07

- The fail-open path above.
- `ForkBinding.skill` and `ForkStart.name` doc comments are imprecise for commands.
- `features/lib/subagent-launch-stand-in.ts` holds a background run open and logs each launch's bindings; its Given step is `pi runs with the scripted model and a stand-in for pi-subagents' launches`.

## Self-Check: PASSED
