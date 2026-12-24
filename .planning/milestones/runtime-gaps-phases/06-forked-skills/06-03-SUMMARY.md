---
phase: 06-forked-skills
plan: 03
subsystem: skills
tags: [fork, pi-subagents, tool-limits, disallowed-tools, child-entry]
status: complete
requires:
  - "createForkRunner with openLimits, registerRuntimeAgent, delegate (06-01)"
  - "resolveForkAgent, ForkHooks, and the fork hook observer (06-02)"
  - "createToolLimitJudge and its early and late judges (FMRUN-02)"
provides:
  - "fork-child.ts, the second entry that only a waiting fork's child loads"
  - "setForkLaunch, deleteForkLaunch, readForkLaunch, ForkLaunchRead, markForkLaunchLoaded, forkLaunchLoaded (orchestrators/fork/fork-launch.ts)"
  - "activeAgentName and AgentPromptSections (platform/subagent-child.ts)"
  - "judgedToolCall (edge/run-settings.ts)"
  - "the onUpdate listener of delegate, DelegationUpdate, DelegationUpdateListener (platform/subagent-bus.ts)"
  - "the slot and entryExists options of createForkRunner (orchestrators/fork/run-fork.ts)"
  - "the step `the project has no file {string} after the fork` (features/step_definitions/skill/fork.steps.ts)"
affects: [06-04, 06-05, 06-06, 06-09]
tech-stack:
  added: []
  patterns:
    - "A child-only extension entry named in a runtime agent's `subagentOnlyExtensions`, reading its launch from a `globalThis` slot keyed by `Symbol.for`"
    - "A positive mark that only a loaded entry can set, read by the main session at the first update of the child's work and at the end"
key-files:
  created:
    - extensions/pi-claude-marketplace/fork-child.ts
    - extensions/pi-claude-marketplace/orchestrators/fork/fork-launch.ts
    - test/fork-child.test.ts
    - test/orchestrators/fork/fork-launch.test.ts
  modified:
    - extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts
    - extensions/pi-claude-marketplace/platform/subagent-bus.ts
    - extensions/pi-claude-marketplace/platform/subagent-child.ts
    - extensions/pi-claude-marketplace/bridges/hooks/runtime.ts
    - extensions/pi-claude-marketplace/edge/run-settings.ts
    - extensions/pi-claude-marketplace/index.ts
    - .fallowrc.json
    - features/skill/fork.feature
    - features/step_definitions/skill/fork.steps.ts
    - test/orchestrators/fork/run-fork.test.ts
    - test/platform/subagent-bus.test.ts
    - test/platform/subagent-child.test.ts
    - test/bridges/hooks/runtime.test.ts
    - test/edge/run-settings.test.ts
key-decisions:
  - "A waiting fork with tool limits runs in its child, which loads fork-child.ts and judges each tool call against the fork's launch (D-RG6-04)"
  - "A fork's launch rules are the skill's limits, then the open run's, each once, then the whole rule Agent when the list is not empty"
  - "No Workflow rule is added: a waiting child loads no pi-dynamic-workflows tool, so a Workflow call cannot start a grandchild there"
  - "A fork with a rule fails when fork-child.ts is missing or its child left no mark; a fork with no rule runs on with one debug line"
requirements-completed: [FMRUN-04]
duration: 49min
completed: 2026-12-17
actuals:
  tokens: 19300
  tasks: 3
  commits: 3
plan_head_before: 92e42505a68392a66b4f9c4aa7b47e3692b5667e
plan_head_after: 0fe362d163a929872676e8fceca50de4b3ec7981
---

# Phase 06 Plan 03: Tool limits in a waiting fork's child Summary

A typed skill that forks and waits now runs in a pi-subagents child even when its `disallowed-tools` or the open run's limits name a tool. The child loads a second entry of this extension, `fork-child.ts`, which judges each tool call with the FMRUN-02 judge against the fork's launch and refuses with the main session's text, such as `Permission to use Write has been denied.`. The entry refuses every call until it has read a launch. The main session checks a mark that only a loaded entry leaves, and fails a fork with limits whose child entry is missing or did not load.

## Commits

| Task | Commit | Title |
| ---- | ------ | ----- |
| 1 | 30b9ee20 | feat(skills): hold a fork's tool limits in its waiting child |
| 2 | 72a338f6 | test(skills): pin how a fork's child fails closed |
| 3 | 0fe362d1 | feat(skills): fail a limited fork whose child entry did not load |

## What changed

- `fork-child.ts` registers `tool_call` first and `before_agent_start` second, and nothing under `PI_SUBAGENT_CHILD=1`. It reads its agent name from the `<active_agent name="..."/>` tag of the child's prompt, reads its launch under that name, and marks the launch once it read one. `.fallowrc.json` lists it as an entry with a zone of its own. `package.json` `pi.extensions` still names only `index.ts`, and `npm pack` ships the file.
- `orchestrators/fork/fork-launch.ts` keeps the launches in a `Map` and the marks in a `Set`, each in a `globalThis` slot under a `Symbol.for` key. An entry is frozen and checked against a schema on read. A slot or entry of another shape reads as unreadable, and the child refuses every call.
- The runner sets the launch before it registers the agent and deletes it, with its mark, at every end. Each fork's agent names the entry in `subagentOnlyExtensions`. A fork whose agent name already has a launch fails.
- `delegate` passes each update of the delegation to a listener inside pi-subagents' emit. At the first update that shows the child at work, a fork with a rule and no mark cancels the child in the same call. At the end, a fork with a rule and no mark fails with `The child of this fork did not load its tool limits, so the fork failed.` and runs `StopFailure` with that text. Its child's answer is shown nowhere.
- A missing `fork-child.ts` fails a fork with a rule before anything is registered, with `The file fork-child.ts of this extension is missing, so a fork with tool limits cannot run.`. A fork with no rule then runs without the entry and writes the debug line `fork child entry missing`. A fork with no rule whose child left no mark keeps its answer and writes `fork child entry left no mark`.
- `activeAgentName` moved from the hooks runtime to `platform/subagent-child.ts`, so the entry reads the agent name without the hooks runtime. `judgedToolCall` is the exported form of the `tool_call` wrapper that the main session's two handlers use.

## Workflow finding

The prompt asked whether a `Workflow` call in the child could start a grandchild without limits. It cannot at pi-subagents 0.89.2. A foreground child runs with `noExtensions: true` (its `ambientExtensions` is true only for `host === "runner"`), and the fork's agent definition has no `extensions` field, only `subagentOnlyExtensions`. So pi-dynamic-workflows' `workflow` tool is not loaded in a waiting child. No `Workflow` rule was added. The whole rule `Agent` covers pi-subagents' own `subagent` tool.

## Verification

Task 1:

- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test` over `test/fork-child.test.ts`, `test/orchestrators/fork/fork-launch.test.ts`, `test/platform/subagent-child.test.ts`, `test/bridges/hooks/runtime.test.ts`, `test/edge/run-settings.test.ts`, `test/orchestrators/fork/run-fork.test.ts`, and `test/index.test.ts`: 264 pass, 0 fail.
- `npm run test:coverage:direct --` for each of the six source-test pairs: exit 0.
- `npm run fallow`: exit 0 (after the deviations below).
- The two grep checks (`fork-child.ts` at least twice in `.fallowrc.json`; no `ACTIVE_AGENT_PREFIX` in `runtime.ts`): pass.
- `npm run check:features`: exit 0.
- The anchored scenario run printed `1 scenario (1 passed)`.
- `npm run test:cucumber:profile -- --profile adapter features/skill/fork.feature features/skill/run-tool-limits.feature`: 41 scenarios passed.
- Rule 13: `test/edge/fork-output.test.ts`, `test/edge/skill-aliases.test.ts`, and `test/bridges/hooks/*.test.ts`: 2336 pass, 0 fail.

Task 2:

- The node tests of the three test files: 94 pass, 0 fail. Direct coverage of the three pairs: exit 0.
- `npm pack --dry-run --json` lists `fork-child.ts` once. The `pi.extensions` check exits 0.
- The closure check exits 0 for `fork-child.ts`. Control: it exits 1 for `index.ts`.

Task 3:

- The node tests over `test/platform/subagent-bus.test.ts`, `test/orchestrators/fork/fork-launch.test.ts`, `test/fork-child.test.ts`, `test/orchestrators/fork/run-fork.test.ts`, `test/index.test.ts`, and `test/edge/fork-output.test.ts`: 247 pass, 0 fail. Direct coverage of the four pairs: exit 0.
- The four grep counts are 1 each. `grep -c setTimeout` prints 0 for `run-fork.test.ts` and `fork-child.test.ts`.
- `npm run fallow`: exit 0. The fork feature files ran again: 41 scenarios passed, so the real child entry leaves its mark. The closure check still exits 0.

Red evidence, in `/tmp/claude-1000/s/146450685420/scratchpad/`:

- `06-03-red-task1-head.txt`: the new scenario on the base tree failed at `Then the model call 1 receives these messages:`, because the fork ran inline.
- `06-03-red-task1-no-entry.txt`: with `subagentOnlyExtensions` set to `[]`, the scenario failed at `Then the project has no file "out.txt" after the fork`, because the child wrote the file.
- `06-03-green-task1.txt`, `06-03-green-task1-features.txt`, `06-03-green-task3-features.txt`: the green runs.

## Deviations from Plan

1. **[Rule 3 - Blocking] Private symbol key and entry path.** fallow reports an export that only a test imports. `FORK_LAUNCH_KEY` and `FORK_CHILD_ENTRY` are module constants. Tests use `Symbol.for(...)` and compute the entry path from their own URL. Commit 30b9ee20.
2. **[Rule 3 - Blocking] `readForkLaunch` returns a discriminated union.** `sonarjs/function-return-type` refused `ForkLaunch | "unreadable" | undefined`, so it returns `{ kind: "launch" | "missing" | "unreadable" }`. Commit 30b9ee20.
3. **[Rule 1] Launch rules in the tests.** Task 2's behavior list names launches `["Write"]` and `["Bash"]`. With the whole rule `Agent`, they read `["Write", "Agent"]` and `["Bash", "Agent"]`, and the test pins that. Commit 72a338f6.
4. **The throwing-judge case uses no judge double.** `forkChild` takes no judge parameter, and adding one would be a seam only a test uses. The case makes the real judge's early read of `pi.getAllTools()` throw on an MCP rule. Commit 72a338f6.
5. **The mark check is skipped for a fork with no entry.** A fork with no rule and a missing entry writes only `fork child entry missing`, not a second line about the mark. Commit 0fe362d1.
6. **The entry check runs before the agent resolves.** The shutdown check that follows covers both awaits. Commit 0fe362d1.
7. **Comment labels.** The first drafts cited the ruling label R11. Comments and test titles now cite D-RG6-04 and T-06-12, per the rules. Commit 30b9ee20.

The commit hook failed twice and was fixed before the commit: Task 1 on lint (import order, `unbound-method`, `assertions-in-tests`, the return type above), and Task 3 on a type cast in `test/fork-child.test.ts`.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Questionable decisions

- **The whole rule `Agent` is added to every launch with a rule.** A grandchild loads no `fork-child.ts`, so it would run without the limits. I chose to refuse the `subagent` call that starts one. The other option was to pass the entry on to grandchildren, which pi-subagents 0.89.2 gives no way to do for one agent only.
- **No `Workflow` rule.** A waiting child loads no pi-dynamic-workflows tool at pi-subagents 0.89.2, so I added none. If a later pi-subagents loads ambient extensions in a foreground child, this needs a `Workflow` rule too.
- **One text for a taken name and a slot of another shape.** Both end the fork with `The tool limits of this fork cannot be passed to its child, so the fork failed.`. The other option was a separate text for a slot that another extension changed.
- **The window that T-06-18 accepts.** Before the first update that shows work, the child's model reads the task and writes one reply. The tool calls of that reply do not run, and the fork's failure discards its text. The check relies on pi-subagents sending its update at `tool_execution_start` before the tool runs, and Pi awaiting that emit. If a later pi-subagents sends it after a tool starts, one call could run before the cancel lands. If it stops sending updates, only the end check is left, and the fork still fails and shows nothing of its answer.
- **The child refuses every call before `before_agent_start`.** This holds for a fork with no rule too. A tool call cannot come before the run starts, so this costs nothing, and it keeps one rule for every fork.

## Self-Check: PASSED

- FOUND: `extensions/pi-claude-marketplace/fork-child.ts`, `extensions/pi-claude-marketplace/orchestrators/fork/fork-launch.ts`, `test/fork-child.test.ts`, `test/orchestrators/fork/fork-launch.test.ts`
- FOUND: commits 30b9ee20, 72a338f6, 0fe362d1 in `HEAD`
