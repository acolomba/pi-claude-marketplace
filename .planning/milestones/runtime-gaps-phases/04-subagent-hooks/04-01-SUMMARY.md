---
phase: 04-subagent-hooks
plan: 01
subsystem: hooks
status: complete
tags: [hooks, pi-subagents, agent, tool-hooks, cucumber]
requires: []
provides:
  - source proof of pi-subagents' own subagent tool (agent-tool-source.ts)
  - one-child classifier isAgentSubagentCall and AGENT_TOOL_NAME, SUBAGENT_TOOL_NAME (agent-call.ts)
  - HookToolView.agentTool and the hookAgentCall fact on the dispatch view
  - Claude Code's Agent tool_input (hookToolInputOf), tool_response (agentToolResponse), and rewrite decode (decodeAgentToolInput)
  - bounded file head read (bounded-read.ts), shared with child-root-session.ts
  - cucumber tool allowlist launch, foreign subagent tool harness, hook error tokens
affects: [04-02, 04-06, 04-07]
tech-stack:
  added: []
  patterns:
    - "Agent view chosen by a source proof plus an input classifier, never by the tool name"
    - "codec chosen by the hookAgentCall fact on the view event"
key-files:
  created:
    - extensions/pi-claude-marketplace/domain/components/hooks/agent-call.ts
    - extensions/pi-claude-marketplace/bridges/hooks/bounded-read.ts
    - extensions/pi-claude-marketplace/bridges/hooks/agent-tool-source.ts
    - extensions/pi-claude-marketplace/bridges/hooks/tool-input-agent.ts
    - extensions/pi-claude-marketplace/bridges/hooks/tool-result-agent.ts
    - features/hook/agent-tool.feature
    - features/lib/foreign-subagent-tool.ts
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
    - extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-view.ts
    - extensions/pi-claude-marketplace/bridges/hooks/child-root-session.ts
    - extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts
    - extensions/pi-claude-marketplace/bridges/hooks/tool-input.ts
    - extensions/pi-claude-marketplace/bridges/hooks/payloads/pre-tool-use.ts
    - extensions/pi-claude-marketplace/bridges/hooks/payloads/post-tool-use.ts
    - extensions/pi-claude-marketplace/bridges/hooks/payloads/post-tool-use-failure.ts
    - extensions/pi-claude-marketplace/bridges/hooks/payloads/tool-event-facts.ts
    - extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts
    - features/support/world.ts
    - features/lib/pi-rpc.ts
    - features/lib/hook-run-tokens.ts
    - features/step_definitions/companion.steps.ts
    - features/step_definitions/hook/runs.steps.ts
    - features/step_definitions/hook/tool-use.steps.ts
    - features/plugin/subagent-child.feature
key-decisions:
  - "Dispatch asks the view's source proof only for a call named subagent whose input starts one child; every other tool event keeps its synchronous path, so the hooks of other tools start with no added wait (HMAT-01)"
  - "An Agent rewrite replaces only task, agent, async, and model, and copies every other key from the original call (D-RG4-03)"
  - "The cucumber hook runs table reads lowercase UUIDs and the suite user's uid in an error as {uuid} and uid-{uid} (D-RG4-03)"
requirements-completed: [HMAT-01, HMAT-03]
duration: 80min
completed: 2026-12-16
actuals:
  tokens: 29500
  tasks: 4
  commits: 5
plan_head_before: 3fa593155577c1139d8499ee67ebba887966cc0f
plan_head_after: 71cdb6b52d233341bec2432deba8379d80e245ce
---

# Phase 4 Plan 01: Agent View of pi-subagents' Single Call Summary

A single call of pi-subagents' own `subagent` tool now reaches PreToolUse, PostToolUse, and PostToolUseFailure hooks as Claude Code's `Agent`, with Claude Code's `tool_input` and `tool_response`. A hook can rewrite it in Claude Code's form, and a foreign tool that borrows the name `subagent` keeps its own name, input, and result.

## What was built

- **Source proof (D-RG4-01).** `agent-tool-source.ts` walks up from the tool's `sourceInfo.path` to the nearest `package.json` and accepts the tool only when that file names `pi-subagents`, or when the path is exactly `<inline:pi-subagents:fanout-child>`. The answer is cached per path, and two concurrent asks share one read. A relative path, no `package.json`, or one that cannot be read (bad JSON, more than 65,536 bytes, a directory, a FIFO) makes the tool foreign and writes one debug line that names only the redacted path and the class. The read uses the new `bounded-read.ts` (`readFileHead`: absolute path only, `O_NONBLOCK`, regular file only, bounded size). `child-root-session.ts` now uses the same read.
- **Classifier (D-RG4-02, HMAT-03).** `isAgentSubagentCall` counts a call as a one-child call unless the input shows for certain that it starts none: no agent, a management `action`, a named `workflow` (`"false"` counts as no workflow), a non-empty `tasks` or `chain`, or a non-blank `options.script`. Absent means undefined, null, `""`, or `"null"`. Every comparison is exact. Only `options.script` is trimmed. An input of an unknown type counts as an Agent call, so a guard still runs.
- **Dispatch (HMAT-01).** `HookToolView.agentTool(piName)` reads Pi's tool list once for a tool named `subagent` and asks the source proof. When the classifier and the proof both hold, the view event is a shallow copy named `Agent` that shares Pi's `input` and `content`, carries the `hookAgentCall: "single"` fact, and the identity carries `agentCall: true`. Notices and block messages read `PreToolUse:Agent`.
- **Input and response (D-RG4-03).** `hookToolInputOf` gives `{prompt, subagent_type, run_in_background, model}` for an event with the fact, and the old codec for every other event. `agentToolResponse` gives `{status: "completed", prompt, agentType, content, resolvedModel}` for a foreground result, and `{isAsync: true, status: "async_launched", prompt}` when `details.asyncId` is a string. `prompt` comes from the call's own `task`, never from the redacted `results[0].task`. A field whose source is missing is left out. `agentId` and the totals are left for 04-06.
- **Rewrite (D-RG4-03).** `decodeAgentToolInput` accepts only `prompt`, `subagent_type`, `run_in_background`, `model`, and `description`. It refuses unsafe keys and wrong types, and builds pi-subagents' input from a copy of the original call. The adapter uses it for an event with the fact.
- **Harness.** The profile Pi can start with a `--tools` allowlist, and the new Given step checks that Pi lists exactly those tools. A harness extension registers a foreign `subagent` tool. The hook runs table reads the random ids and the uid in an `error` as tokens.

## Commits

| Task | Commit | Title |
| ---- | ------ | ----- |
| start | 239f7166 | docs(state): start the subagent hooks phase |
| 1 (tracer) | fd6f8bdd | feat(hooks): show pi-subagents' single call to tool hooks as Agent |
| 2 | c93c63d3 | feat(hooks): give Agent calls Claude Code's tool input and response |
| 3 | 3d9de6b4 | feat(hooks): let a PreToolUse hook rewrite an Agent call |
| 4 | 71cdb6b5 | test(hooks): keep a foreign subagent tool out of the Agent view |

## Red evidence

Each output is in the scratch directory `/tmp/claude-1000/s/146450685420/scratchpad/`.

- **Task 1** (`04-01-red-task1.txt`, run with `dispatch.ts` at the base commit): the step `Then the hooks record these runs:` of "A single Agent call under a tool allowlist without subagent_launch reaches the tool hooks as Agent" failed. The tool name was `subagent`, and the scenario expected `Agent`.
- **Task 2** (`04-01-red-task2.txt`, at the Task 1 commit): `Then the hooks record these runs:` failed in both the extended scenario and "A failed Agent call reaches PostToolUseFailure as Agent". The tool input was pi-subagents' own `{"agent":"demo:reviewer","task":"Review the README.","async":false}`, and the scenarios expected `{"prompt":"Review the README.","subagent_type":"demo:reviewer","run_in_background":false}`. The PostToolUse response was the raw content.
- **Task 3** (`04-01-red-task3.txt`, at the Task 2 commit): `Then the model receives these calls:` of "A PreToolUse hook rewrites the task of an Agent call" failed. No child call got `task Review the LICENSE.`, and the tool result read `subagent failed: error`.
- **Task 4** (`04-01-red-task4.txt`, under the name-only mutation in `04-01-task4-mutation.diff`, where `agentTool` answers true for every tool named `subagent`): `Then the hooks record these runs:` of "A foreign subagent tool keeps its own name, input, and result in the tool hooks" failed. Both rows showed `Agent` with the Agent input, and the PostToolUse response was `{"status":"completed","prompt":"Review the README."}`. The file was restored with `git checkout --`, and no commit changes `mcp-tool-view.ts` after Task 1.

## Verification

- Task 1 `<verify>`: passed, all of it. That covers the unit tests and the 7 direct-coverage pairs at 100%, the greps, `check:features`, the peer install, the anchored adapter and builtin runs, and `test:cucumber:profile --profile adapter features/hook features/plugin/subagent-child.feature` (426 scenarios passed). After the commit, the tracer gate re-ran the whole block, and it passed again.
- Task 2 `<verify>`: passed, including 5 coverage pairs, both anchored scenarios, the builtin anchor, and the adapter run of `agent-tool.feature`, `tool-use.feature`, and `subagent-child.feature` (92 scenarios passed).
- Task 3 `<verify>`: passed, including 2 coverage pairs, the anchored scenario, and the adapter run of `agent-tool.feature` and `tool-use.feature` (72 scenarios passed).
- Task 4 `<verify>`: passed, including the clean `mcp-tool-view.ts`, the anchored scenario, and the adapter run of `agent-tool.feature` (4 scenarios passed).
- Plan `<verification>`: the four unit files passed (75 tests), and `test:cucumber:profile --profile adapter features/hook features/plugin/subagent-child.feature` passed 429 scenarios.
- Rule 13: `test/index.test.ts` passed, as did the tests of every module that imports a changed module. Those modules are `event-router`, `if-field/index`, `mcp-server-table`, `model-switch`, the three tool payloads, `runtime`, `settle`, `translation-context`, `dispatch`, `tool-batch`, `hook-payload`, `tool-result-files`, and `tool-result-search-shell`. The last run was 750 tests, all passing.
- `npm run fallow` passed after Task 1, and every commit hook (`npm run check:commit`) passed. The full `npm run check` is left to the orchestrator.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Tool allowlist through the RPC launcher**
- **Found during:** Task 1
- **Issue:** The plan lists `world.ts` and `companion.steps.ts`, but Pi's argv is built in `features/lib/pi-rpc.ts`.
- **Fix:** Added a `tools` option to `RpcProfile` and `PiArgumentOptions`, which emits `--tools a,b,c`. The Given step also checks, through the registry probe, that Pi lists exactly the allowlisted tools.
- **Files modified:** features/lib/pi-rpc.ts
- **Commit:** fd6f8bdd

**2. [Rule 1 - Bug] Dispatch timing kept for every other tool event**
- **Found during:** Task 1
- **Issue:** Making `toolEventView` async for every event, as the plan's action describes, added an await to every tool event. Four dispatch tests failed: three stale-executor cases and "reversed hook completion still commits pair rewrites in native order". They pin the synchronous start of a hook run.
- **Fix:** `toolEventView` and `hookEventView` stay synchronous and take an `agentCall` flag. A new `agentToolCheck` awaits the view only for a call named `subagent` that the classifier reads as one child. The behavior is the plan's, and the timing of every other event is unchanged. `SUBAGENT_TOOL_NAME` moved to `agent-call.ts`, which the view and dispatch now share.
- **Files modified:** dispatch.ts, mcp-tool-view.ts, agent-call.ts
- **Commit:** fd6f8bdd

**3. [Rule 3 - Blocking] Hook error tokens in the cucumber harness**
- **Found during:** Task 2
- **Issue:** The `error` of a failed foreground child names a random mission id, a random artifact id, and the suite user's uid (`pi-subagents-uid-<n>`). So a full-row table could not state it.
- **Fix:** Added `projectHookError` to `features/lib/hook-run-tokens.ts`, which `runs.steps.ts` applies to the `error` cell, with unit cases in `test/architecture/hook-run-tokens.test.ts`.
- **Files modified:** features/lib/hook-run-tokens.ts, features/step_definitions/hook/runs.steps.ts, test/architecture/hook-run-tokens.test.ts
- **Commit:** c93c63d3

**4. [Rule 1 - Bug] fallow private-type-leak on the exported `accepted`**
- **Found during:** Task 3 (the first commit attempt failed in the hook)
- **Issue:** Exporting `accepted` from `tool-input.ts` exposed the file-private `Input` type.
- **Fix:** The parameter type is now `Record<string, unknown>`, and the commit was made again.
- **Files modified:** extensions/pi-claude-marketplace/bridges/hooks/tool-input.ts
- **Commit:** 3d9de6b4

### Other notes

- `test/bridges/hooks/child-root-session.test.ts` is in the plan's file list but did not change. Its cases pass with the shared read, which `bounded-read.test.ts` covers directly.
- In the rewrite scenario, the assistant message of call 3 keeps the model's own arguments (`Review the README.`). Pi records the model's call as made, and only the executed input changes. The expected row was corrected after the first green run showed this.
- The first draft of the rewrite scenario used the matcher `Agent`, which today's matcher rule marks as unsupported (the `Agent` matcher comes in 04-02). It was changed to `*`, as the plan says, before the red run that this summary quotes.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Questionable decisions

- **`""` and JSON `null` count as absent.** pi-subagents strips only the string `"null"`. The plan's rule (absent means undefined, null, `""`, or `"null"`) is followed, so a call with `agent: ""` is not an Agent call, although pi-subagents would read `""` as a given agent.
- **The source proof's debug line shows only the last path segment.** `hookDebugLog` redacts absolute paths, so the line reads, for example, `the tool source index.js is foreign: no package.json`. That is enough to see the case, but not to find the file.
- **Dispatch shape.** As described in deviation 2, the source proof is awaited only for a one-child `subagent` call, and `toolEventView` stays synchronous. A maintainer may prefer the plan's literal async view. That form would add one microtask to every tool event, and four timing tests show that this changes the order.
- **The allowlist step checks Pi's full tool list.** Under `--tools`, Pi also leaves out this extension's own tools, so the step fails if a later Pi lists anything beyond the allowlist.
- **The failure scenario states pi-subagents' error text verbatim**, including its hint about the `faux` provider. A pi-subagents release that rewords the text breaks the scenario. The canary workflow would show this first.
- **The background launch response has only `isAsync`, `status`, and `prompt`**, as the plan says. Claude Code also sends `agentId`, `description`, `resolvedModel`, `outputFile`, and the continue flags. `agentId` is planned for 04-06, and the rest is left out.
- **The `error` token for the uid** matches `uid-<n>` only for the uid of the process that runs the suite. A path that names another user's uid stays raw.

## Self-Check: PASSED

- Created files exist: agent-call.ts, bounded-read.ts, agent-tool-source.ts, tool-input-agent.ts, tool-result-agent.ts, foreign-subagent-tool.ts, agent-tool.feature, and their tests.
- Commits exist on the branch: 239f7166, fd6f8bdd, c93c63d3, 3d9de6b4, 71cdb6b5.
- Red outputs exist: 04-01-red-task1.txt, 04-01-red-task2.txt, 04-01-red-task3.txt, 04-01-red-task4.txt, 04-01-task4-mutation.diff.
