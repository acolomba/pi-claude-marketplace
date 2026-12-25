---
phase: "01"
slug: "hooks-in-foreground-children"
status: complete
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-24"
---

# Validation of hooks in foreground children

Use isolated homes, synthetic files, the local scripted model and the installed
companions. No network, no real credentials, and never the real `~/.pi`.
Every added scenario needs an observed failure without the code that it guards.

### Test framework and sampling

Unit tests run on `node:test` with an isolated Pi home. Behavior runs on Cucumber with the profiles `adapter` and `builtin`. Contracts of pi-subagents run in `test/integration/`.

| Property | Value |
| --- | --- |
| Quick unit command | `npm run --silent test:coverage:direct -- <test paths>`. It fails on a failing test and on less than 100% coverage of a pair |
| Quick behavior command | `npm run --silent test:cucumber:profile -- --profile adapter --name "<title>" <feature file>`. A name that matches nothing runs 0 scenarios and still exits with 0, so read the count |
| Peer contract command | `node scripts/install-test-peers.mjs`, then `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <integration file>` |
| Full command | `npm run check`, run by the coordinator on the combined tree |
| Time | about 5 seconds for two unit pairs, about 30 seconds for one scenario with a real child |

- After each task: the task's own command, then the commit hook.
- At the end: the coordinator runs `npm run check` once on the combined tree. It runs every feature file under both profiles.

### Phase Requirements → Test Map

"Red today" means that the named title or behavior does not exist at a54718ca, so its command fails there.

| ID | Behavior and scenario titles | Tests | Coverage today |
| --- | --- | --- | --- |
| FCH-01 | A guard sees, blocks and rewrites a child's call, and its input names the child. "A PreToolUse hook blocks a call of the waiting subagent &lt;agent&gt;", "A PreToolUse hook rewrites the command of a waiting subagent", "A real foreground child of an ordinary agent hooks its tools with its own identity, between its SubagentStart and its SubagentStop", "A foreground child's MCP tool hook refuses the child's own call" | `event-router.test.ts`, `child-lane.test.ts`, `mcp-tool-exec.test.ts`; `features/hook/foreground-children.feature`, `features/plugin/subagent-child.feature`, `features/hook/mcp-tool-sessions.feature` | Red today. The title about the child's own identity replaces the scenario that says no hook runs |
| FCH-02 | Feedback after a call reaches the child's next request. "The feedback of PostToolUse and PostToolUseFailure hooks reaches a waiting subagent" | `event-router.test.ts`, `dispatch.test.ts`; `foreground-children.feature` | Red today |
| FCH-03 | Start context is in the child's first request. "A real foreground child runs SubagentStart once, gets its context, and a SubagentStop block runs it once more" | `event-router.test.ts`, `child-lane.test.ts`, `subagent-start.test.ts`; `subagent-child.feature` | Red today. A background child has this scenario |
| FCH-04 | A stop block sends the child back with its reason, at most 8 times. The scenario of FCH-03 proves one block, and "A foreground child receives its own prompt feedback and runs again" proves one of a prompt hook. The unit test proves the ninth | `settle.test.ts`; `subagent-child.feature` | Red today |
| FCH-05 | Each event runs once, on one side: success, failure, chain, workflow, fork, a child without the entry, and a child whose agent lists this extension. "A real foreground child whose model call fails runs SubagentStart, StopFailure, and PostToolUseFailure in order", "Each in-process child of a foreground chain ends before the next step launches, and a failed child runs StopFailure", "Each in-process child of a background workflow runs SubagentStart and then SubagentStop once", "A subagent under a ceiling that denies extensions still starts, and the main session runs its start and stop hooks", "A subagent whose agent lists this extension leaves the hooks of the next subagent alone" | `subagent-lifecycle.test.ts`, `observed-subagent.test.ts`, `run-fork.test.ts`, `child-lane.test.ts`, `child-hooks-slot.test.ts`, `test/index.test.ts` with two loads; both feature files | Observer cases exist. The cases with marks are red today |
| FCH-06 | Hooks run for a plugin's agent, `delegate`, the user's own agent, a workflow child and a waiting fork. "A PreToolUse hook blocks a call of a workflow child in pi's own process", "The hooks of a waiting fork's child name its agent by its Claude agent name", and the outline of FCH-01 | `required-child-extensions.test.ts`, `required-child-extension-conformance.test.ts`; `foreground-children.feature`, `features/skill/fork.feature` | Red today |
| FCH-07 | Limits hold and no failure ends a child. See the table of failures below | `child-hooks.test.ts`, `child-hooks-slot.test.ts`, `fork-child.test.ts`, `required-child-extensions.test.ts`; `fork.feature`, `foreground-children.feature` | Limits without hooks are covered. The rest is red today |
| FCH-08 | The main session's state does not change, and trust decides. "A waiting subagent leaves the main session's background hook running", "A waiting subagent in an untrusted project runs the user's hooks and none of the project's" | `event-router.test.ts` with two runtimes, whose case also compares `process.env` before and after, `child-hooks-slot.test.ts` and `test/index.test.ts` with two loads, `registry.test.ts`, `dispatch-exec.test.ts`; `foreground-children.feature` | Red today |
| FCH-09 | An agent hook's child runs no hook. "The inspection does not start a second check" | `hook-guard.test.ts`, `dispatch.test.ts`, `child-lane.test.ts`, `agent-hook-guard-conformance.test.ts`; `features/hook/agent-isolation.feature` | The scenario exists and must stay green once hooks run in children. Its plugin records every tool call and every SubagentStop, so a hook that ran in the check's child would add a row. The control that opens the lane there is recorded with the added scenarios. The unit cases are red today |
| FCH-10 | Documents, changelog, records and unsent drafts say what runs where and what is missing | The assertions in the last two plans, and a reading by a person | Red today |

### Failures that must not hurt a child, Pi or a limit

| Failure | Expected | Proof |
| --- | --- | --- |
| A hook rewrites an allowed call of a fork into a forbidden one | The late judge refuses it with the limit's text | `fork-child.test.ts`; "A waiting fork refuses a call that a hook rewrote into one its disallowed-tools names" |
| A hook of a fork fails | The notice shows, and the limit still refuses | "A waiting fork still refuses a tool that its disallowed-tools names when a hook fails" |
| The published factory throws or rejects | The entry ends quietly, both judges stay, and the main session observes | `child-hooks.test.ts`, `fork-child.test.ts`, `child-lane.test.ts` |
| The slot is missing, malformed or of another version | The same, with one debug line unless it is missing | `child-hooks-slot.test.ts` |
| The entry itself would throw | It cannot: each way is caught. A throw would fail every subagent launch of the session | `child-hooks.test.ts` |
| A ceiling denies extensions | The entry is withdrawn before the launch, and the main session observes | `required-child-extensions.test.ts`, the conformance test; "A subagent under a ceiling that denies extensions still starts, and the main session runs its start and stop hooks" |
| The entry file is missing | The entry is withdrawn, and comes back with the file | `required-child-extensions.test.ts` |
| The launch of a fork cannot be read | Every call is refused, and no hook runs | `fork-child.test.ts` |
| The refresh before a launch fails | One debug line, and the call goes on | `test/index.test.ts` |
| The child cannot read the state or a hooks file that the main session read | The lane stays closed with one debug line. No hook runs in the child, and the main session observes it | `child-lane.test.ts` |
| An agent loads this whole extension in its child | That load replaces, registers and withdraws nothing of the main session. Its own copy runs the child's tool hooks, and the main session runs the child's start and end | `child-hooks-slot.test.ts`, `test/index.test.ts`, `child-lane.test.ts`; "A subagent whose agent lists this extension leaves the hooks of the next subagent alone" |

### Cases of a child's life that were settled for this work

| Case | Decision | Proof |
| --- | --- | --- |
| The `ended` mark | Set when the child's own SubagentStop or StopFailure begins, also with no hook installed. Cleared when the child starts another turn | `settle.test.ts`, `event-router.test.ts` |
| Lifetime and bound of the marks | In the main session's memory, for the life of that load. Open ones are never dropped, and 256 closed ones stay | `child-lane.test.ts` |
| The main session sees a child that has no mark yet | It asks again at the next update and decides once at the child's end. A child whose lane stayed closed, or one of another session in the same process, gets its start at once | `child-lane.test.ts`, `subagent-lifecycle.test.ts`; `run-fork.test.ts` for a fork, which has no such window |
| A fork while its session offers no hooks | The launch permits none. The start and the end run at the moments of today | `run-fork.test.ts` |
| Detached to the background | The child runs its own end. The main session runs none | `subagent-lifecycle.test.ts` |
| Stopped or aborted | No side runs an end event, as the documents say today (D-RG4-04). An open start is settled once | `settle.test.ts`, `subagent-lifecycle.test.ts` |
| Time limit | The child runs no end event, and the main session runs StopFailure once | `subagent-lifecycle.test.ts` |
| `/reload` or `/new` while a child runs | The old load takes its offer back, makes no other, and its observer runs nothing more. A new load knows no old mark | `subagent-lifecycle.test.ts`, `child-lane.test.ts`, `test/index.test.ts` |
| Orphans of a live child | The child's own journal carries Pi's process id, so a load leaves it alone while Pi lives | `registry.test.ts`; "A waiting subagent leaves the main session's background hook running" |
| Shared mutable module state | A search found none that matters. Two runtimes in one process stay apart | `event-router.test.ts` |
| Notices | They show in the main session with today's texts, and are lost after it closed | `dispatch.test.ts`, `event-adapters.test.ts`, `subagent-start.test.ts`, `settle.test.ts`, `registry.test.ts`; "Failed HTTP hooks report both errors without blocking the subagent" |
| A background child | Runs each hook once, as before, and offers nothing | `runtime.test.ts`, `test/index.test.ts`; "A real background child runs SubagentStart once, gets its context, and a SubagentStop block runs it once more" and the runner children of a workflow |

### Wave 0 gaps

- [x] `test/bridges/hooks/child-lane.test.ts`, `test/shared/child-hooks-slot.test.ts`, `test/platform/required-child-extensions.test.ts` and `test/child-hooks.test.ts` come with their sources. The first case of each is written before the code.
- [x] `test/integration/required-child-extension-conformance.test.ts` reads the registry with the installed pi-subagents. The weekly canary runs it against the newest release.
- [x] `features/step_definitions/hook/foreground-children.steps.ts` and `features/lib/extension-ceiling.ts` hold the only steps and the only harness extension that are missing.
- `test/child-hooks.test.ts` belongs to no npm script. Direct coverage runs it, as it does for `test/fork-child.test.ts`.

## Sign-off

- [ ] Each task has an automated check that failed before the change. Not met for every task: see "Final evidence".
- [ ] Each added scenario has a recorded red control, and nothing of a control stays under `extensions/`. Not met for every scenario: see "Final evidence".
- [x] No scenario of a background child, an agent check or an HTTP hook changed.
- [x] The combined tree passes `npm run check`.
- [x] The documents name every kind of child that runs no hook.

## Task checks

Each link holds the command and the conditions that fail the check. One reader checks FCH-10 by reading, because a command can only find words.

- [The bridge in a foreground child](01-01-PLAN.md) covers tasks 1, 2, 3.
- [Entry, slot and registry](01-02-PLAN.md) covers tasks 1, 2, 3.
- [Start, end and notices](01-03-PLAN.md) covers tasks 1, 2, 3.
- [The child lane and the observer](01-04-PLAN.md) covers tasks 1, 2, 3.
- [Hooks and limits in a waiting fork](01-05-PLAN.md) covers tasks 1, 2, 3.
- [The wiring and the scenarios that change](01-06-PLAN.md) covers tasks 1, 2, 3.
- [Scenarios with real children](01-07-PLAN.md) covers tasks 1, 2, 3.
- [User documents](01-08-PLAN.md) covers tasks 1, 2, 3.
- [Project records](01-09-PLAN.md) covers tasks 1, 2, 3.

## Final evidence

Verified on 2026-12-24. The gate ran at `379ecffb`, in parallel groups. Later commits changed documents, records, one comment and one added scenario.

- The static checks, the unpaired tests and direct coverage (501 records) passed.
- Cucumber passed: 3,488 scenarios under the adapter profile and 272 under the builtin profile.
- Integration: 316 of 317 tests passed. `set_model` reached its 30-second limit in `subagent-hook-ownership.test.ts` while all groups ran at once. The suite passed on its own afterwards.
- The summaries of 01-03 to 01-07 record most red controls. In some tasks the code came before its tests, and single behaviors were then removed to see the tests fail. The verification broke the code in eight ways, the four review fixes included, and the matching scenarios failed.
- "A PreToolUse hook blocks a call of a waiting fork" was added after the gate. It passes, and it fails when `fork-child.ts` attaches no hooks.
- Not run with a real child: an ordinary child that moves to the background, a reload while a child works, and the children of `/run` or of another extension's delegation.
