---
phase: 06-forked-skills
plan: 01
subsystem: skills
tags: [fork, pi-subagents, event-bus, skills]
status: complete
requires: []
provides:
  - "createForkRunner: one runner per extension load (orchestrators/fork/run-fork.ts)"
  - "registerRuntimeAgent and delegate: the pi-subagents bus client (platform/subagent-bus.ts)"
  - "runTypedFork and registerForkOutput: the shared fork branch of a typed skill or command (edge/fork-output.ts)"
  - "forkFrontmatterOf, forkLane, skillForkTask (domain/fork-plan.ts); forkAgentName, generalPurposeAgent (domain/fork-agent.ts)"
  - "createSubagentBusFake (test/platform/subagent-bus-fake.ts)"
affects: [06-02, 06-03, 06-04, 06-05, 06-06]
tech-stack:
  added: []
  patterns:
    - "A pi-subagents service is detected inside the synchronous emit: no answer during the emit means not loaded"
    - "A wait races the response against a per-wait AbortController that session_shutdown aborts; no timer"
key-files:
  created:
    - extensions/pi-claude-marketplace/domain/fork-plan.ts
    - extensions/pi-claude-marketplace/domain/fork-agent.ts
    - extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts
    - extensions/pi-claude-marketplace/edge/fork-output.ts
    - test/platform/subagent-bus-fake.ts
    - features/skill/fork.feature
    - features/step_definitions/skill/fork.steps.ts
  modified:
    - extensions/pi-claude-marketplace/platform/pi-api.ts
    - extensions/pi-claude-marketplace/platform/subagent-bus.ts
    - extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts
    - extensions/pi-claude-marketplace/edge/skill-aliases.ts
    - extensions/pi-claude-marketplace/index.ts
key-decisions:
  - "A typed fork waits in a pi-subagents child only for the general-purpose agent, the wait lane, and no tool limits; every other fork runs in the session with its settings until a later plan of this phase widens the path"
  - "A malformed registration result, or an emit that throws, reads as no owner, so the fork runs in the session with the not-loaded notice"
  - "The result renderer shows text only for a string content with a details object, through terminalSafeHookNotice"
requirements-completed: [FMRUN-04, HTYP-08]
duration: 75min
completed: 2026-12-17
actuals:
  tokens: 31000
  tasks: 2
  commits: 2
plan_head_before: 286db2472ab58391716caf6c157eca62d74c5ec5
plan_head_after: c78e6f8b70775f179f84f78c3f58cc66fd13f2d5
---

# Phase 06 Plan 01: Forked Skills tracer Summary

A typed skill with `context: fork` now registers a runtime agent with pi-subagents, delegates its filled body to a fresh child, waits for the child, and puts the result into the conversation under the typed line as a message that starts no turn. Without pi-subagents, or inside a pi-subagents child, the skill runs in the session with one warning notice.

## Commits

| Task | Commit | Title |
|------|--------|-------|
| 1 (tracer) | 3d19118a | feat(skills): run a typed context fork skill in a pi-subagents child |
| 2 | c78e6f8b | fix(skills): give every end of a waiting fork Claude Code's text |

## What was built

- `domain/fork-plan.ts` reads `context: fork`, `background`, and `agent` from the skill's own frontmatter keys. It also picks the lane: print and json always wait. It builds the child's task as `Base directory for this skill: <dir>`, a blank line, and the filled body.
- `domain/fork-agent.ts` holds the general-purpose agent definition, which uses pi-subagents' delegate tools with `systemPromptMode: append`. It also builds a per-fork agent name of at most 128 code units.
- `platform/subagent-bus.ts` is the client of the registration and delegation services.
  - It checks every `started` and `response` against a compiled schema and against the request's three ids. A throwing getter counts as no match.
  - It removes its listeners at the first terminal response, at `close`, and when nothing answers.
  - When an emit throws, it ends the registration as `no-owner` (a held registration is disposed first) and the delegation as `unanswered` (after a cancel). A cancel that throws writes one debug line.
- `orchestrators/fork/run-fork.ts` does the run itself, in this order:
  1. It checks for a pi-subagents child.
  2. It decides whether this fork can run in a child now.
  3. It registers the agent and delegates.
  4. It waits, and disposes the registration in a `finally`.
  5. It maps each of the 11 statuses to Claude Code's text: `Command completed`, `[Request interrupted by user]`, or the first paragraph of the error.
  - `endAll` cancels every open delegation and ends each wait with a shutdown.
- `edge/fork-output.ts`:
  - `runTypedFork` posts a result through `sendMessage` with `triggerTurn: false`.
  - It runs an inline end in the session, with a notice for `not-loaded` and `child`.
  - It registers the `claude-fork-result` renderer and a `session_shutdown` handler that calls `endAll` (R9).
- `edge/skill-aliases.ts` and `index.ts` connect the runner to the typed skill path. The runner gets the run record's `limits` as `openLimits`.

## pi-subagents 0.89.2 sources for each bus event used

These are the files under `node_modules/.cache/optional-peers/node_modules/pi-subagents`.

| Event | Answered by |
|-------|-------------|
| `pi-subagents:runtime-agent-register:v1` (result written on the request during the emit, `{ok, registration:{dispose}}` or `{ok:false, error}`) | `src/agents/runtime-agent-events.js`, `src/agents/runtime-agent-registry.js` |
| `prompt-template:subagent:request`, `:started`, `:response`, `:cancel` (started or a terminal answer before the handler's first await; the cancel takes exactly requestId, ownerRunId, nodeId; `cancelAll`/`dispose` drop attempts without a response) | `src/slash/prompt-template-bridge.js` |
| Request and response shapes (11 statuses, `result` text or structured) | `src/api/delegation.d.ts` |
| `Subagent produced no output ...` (the error of a child with no text) | `src/shared/utils.js` (`formatEmptyTerminalAssistantResponseError`) and `src/runs/foreground/execution.js` (the missing-output check) |

A listener that never gets an answer cannot hang the session in either case:

- When nothing answers during the emit, the fork runs in the session.
- When an answered wait has no end, it ends at `session_shutdown`.

## Red evidence

Every scenario was seen red before its source change. All red outputs are in `/tmp/claude-1000/s/146450685420/scratchpad/`.

- `06-01-red-task1.txt` holds the Task 1 scenarios before the change:
  - "with background false runs its body in a pi-subagents child": `Then the model receives these calls:` got the inline `<skill name="demo-fork" ...>` block, not the child task.
  - "runs in the session with a notice when pi-subagents is not loaded": `Then the turn reports this warning diagnostic:` got `[]`.
  - "waits in pi's json mode": `Then the json output holds one fork result message with this content:` got `[]`.
- `06-01-red-task2.txt` holds the Task 2 scenarios before the change:
  - "shows Command completed when its child gives no text": `Then the model receives these calls:` got `/skill:demo-fork\n\nSubagent produced no output (possible model cold-start or empty response).`
  - "shows the first line of its child's error when the child fails": `Then the model receives these calls:` got pi-subagents' second paragraph after `The provider refused the request.` (`Agent 'general-purpose-fork-…' ran as a foreground child, …`).
- `06-01-red-task2-child-mutation.txt` holds the guard scenario "inside a pi-subagents child runs in the child's own session with a notice".
  - Task 1 had already added the child check, so this scenario passed before Task 2.
  - The mutation turned off `isSubagentChild(env)` in `run-fork.ts`. Under it, `Then the turn reports this warning diagnostic:` got the line `pi-subagents did not answer.` and not the child line. The mutation was then reverted.
- `06-01-red-task2-units.txt` holds the 25 new unit cases of Task 2. They fail on the Task 1 source: the 11-status mapping, each throwing emit, the hostile getters, and the malformed renderer inputs.

## Verification

- Task 1 `<verify>` passed: `06-01-verify-task1-output.txt` (before the commit) and `06-01-tracer-gate.txt` (the tracer gate rerun on 3d19118a). The run covered:
  - node tests over the 9 test files;
  - direct coverage for the 9 pairs;
  - the 4 grep counts;
  - `check:features`;
  - the 3 anchored scenarios;
  - `fork`, `invocation`, and `run-effort` under the adapter profile: 38 scenarios passed.
- Task 2 `<verify>` passed: `06-01-verify-task2-output.txt`. The run covered:
  - node tests;
  - 4 direct coverage pairs;
  - each of the two texts exactly once, and no `setTimeout` in `run-fork.test.ts`;
  - `check:features`;
  - the 3 anchored scenarios;
  - `fork` and `subagent-child` under the adapter profile: 35 scenarios passed.
- `npm run fallow` exited 0 after each task. ESLint had no warnings on every changed file.
- The final run of `features/skill` and `features/slash-command` under the adapter profile passed 266 scenarios and 3462 steps (`06-01-final-dirs.txt`).
- The commit hook (`check:commit`) passed on both commits.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Removed `test/platform/subagent-bus-fake.test.ts`**
- **Found during:** the Task 1 commit
- **Issue:** the source-test pairing gate (`test:corresponding`) accepts a `*-fake.test.ts` only next to a `*-contract.ts` that it imports. It refused the file as `unexpected-test`.
- **Fix:** the file was taken out of the commit. Every behavior of the fake is still used by `subagent-bus.test.ts` and `run-fork.test.ts`, and fallow reports no unused export. A copy of the removed file is at `/tmp/claude-1000/s/146450685420/scratchpad/06-01-subagent-bus-fake.test.ts.removed`.
- **Commit:** 3d19118a

**2. [Rule 3 - Blocking] The json step names pi-subagents**
- **Issue:** `oneShotPiLaunch()` carries only `tuiExtensions` and not the companions of the profile Pi.
- **Fix:** the step is `the user types {string} in pi's json mode with pi-subagents`, not the planned `the user types {string} in pi's json mode`. It adds the pi-subagents entry itself.

**3. [Rule 3 - Blocking] The empty-reply scenario scripts `\n`**
- **Issue:** the scripted model refuses a row whose reply cell is empty.
- **Fix:** the child's reply is the Gherkin escape `\n`, a reply that holds only whitespace. pi-subagents reads it as no output (`!finalText.trim()`) and fails it with `Subagent produced no output …`. This is the same path that an empty reply takes.

**4. [Rule 1 - Bug] Module-private helpers**
- **Issue:** fallow reported `postForkMessage`, `notifyForkInline`, `FORK_RESULT_CUSTOM_TYPE`, and `forkEndOf` as unused exports.
- **Fix:** they are now module-private, and their tests run through `runTypedFork`, `registerForkOutput`, and `runner.run`.

**5. [Rule 1 - Bug] `openLimits` passes the run record's `limits` directly**
- **Issue:** the closure `hasOpenLimits` was one function that `index.test.ts` never called, so direct coverage of `index.ts` was short (functions 12 of 13).
- **Fix:** the runner takes `openLimits: runRecord.limits` and checks the length itself.

**6. [Rule 1 - Bug] Removed an unreachable `state.settled` check in the response listener**
- **Issue:** the first answer removes the listener, so the check could never hold, and branch coverage was 68 of 69.
- **Fix:** removed. A doubled response still changes nothing, and a unit case proves it.

## Questionable decisions

- **Not loaded is decided during the emit.** pi-subagents answers a delegation with `started` or a terminal response before its handler's first await. So no answer during the emit is read as "not loaded", and the fork runs in the session. The other option was a time limit, which R9 rules out. If a later pi-subagents release answers after an await, every fork would run in the session with the notice.
- **A malformed registration result, or a registration emit that throws, counts as no owner.** The fork then runs in the session with "pi-subagents did not answer." The other option was to fail the fork with a result message. The no-owner reading is closer to Claude Code, whose skill always runs.
- **A fork with an effort still runs in a child in this tree.** Its effort is not passed to the child yet; plan 06-02 passes it. A fork with an agent, the background lane, or tool limits runs in the session with its own settings, and shows no notice.
- **The general-purpose agent's system prompt is our own wording.** Claude Code's prompt was not copied.
- **The renderer requires a `details` object, as the plan says.** A message with string content but no `details` shows no text. That cannot happen for a message this extension posts.
- **The status of a "no output" failure.** A `failed` response whose error starts with `Subagent produced no output` is posted with `details.status: "completed"` and the text `Command completed`, because Claude Code treats an agent with no text as a finished command. The other option was to keep `failed` as the status with the same text.
- **`notifyForkInline` and `runTypedFork` take an injected `createInvocationId`**, so the tests can pin the invocation id of the notice. `skill-aliases` reads `ctx.cwd` and `ctx.mode` once into locals.
- **No WINDOWS.md entry was added for the deviations above.** None is an open defect: no stub, no skipped test, and no unrun verify.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- All 7 created files are on disk and all 5 modified files are in the two commits.
- Commits 3d19118a and c78e6f8b are ancestors of HEAD. `git rev-list --count 286db247..HEAD` is 2.
- The working tree was clean after the Task 2 commit.
