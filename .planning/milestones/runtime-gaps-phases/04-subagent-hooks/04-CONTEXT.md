# Phase 4: Subagent Hooks - Context

**Gathered:** 2026-12-15 (amended the same day, after the research)
**Status:** Ready for planning

<domain>
## Phase Boundary

Hooks see a pi-subagents run as Claude Code hooks see an `Agent` run. `PreToolUse`, `PostToolUse`, and `PostToolUseFailure` hooks whose matcher names `Agent` or `Task` run on the pi-subagents tool, with Claude Code's tool name, input, and response. `SubagentStart` and `SubagentStop` hooks run exactly once for each child, in each run kind that gives a signal.

The phase also builds `platform/subagent-bus.ts` as far as it needs it. Phases 6, 9, and 13 reuse it. A name that no code of this phase uses does not go in.

Out of this phase:

- Any change or request to Pi (D-RG-02). A gap in pi-subagents is named, with a drafted request text in the records. Nothing is sent.
- A higher pi-subagents floor. The floor stays 0.89.2.
- The `http`, `prompt`, `agent`, and `mcp_tool` executors (Phases 11 to 14). The (event, type) table admits them now.
- Names of built-in agents: a Pi agent such as `scout` keeps its Pi name. Phase 6 decides the mapping of Claude Code's built-in names.
- `PostToolBatch` and frontmatter hooks of a user's agent.

</domain>

<decisions>
## Implementation Decisions

The maintainer asked for an autonomous run. No question of this phase went to the maintainer. Each decision that a user can see is also in `tmp/runtime-gaps-questionable-decisions.md`.

### Upstream evidence

- `04-UPSTREAM-PROBE.md` holds the probe of Claude Code 2.1.347 (the installed version moved from 2.1.346 during the milestone) and of pi-subagents 0.89.2. One plan task copies it to `docs/research/claude-subagent-hooks.md`, with the version and the date.
- The probe ends with a "Not verified" list. No scenario pins an item of that list.
- One correction to the probe, read by the orchestrator in pi-subagents 0.89.2: the parent does get a live signal from a foreground child. `execution.js` calls `onUpdate` with `details: { mode: "single", results: [snapshot], progress }` while the child runs, and once more when it ends, a failed child included (its snapshot holds `error`). Pi gives each update to extensions as `tool_execution_update`.

### The names `Agent` and `Task` (D-RG4-01; HMAT-01, HMAT-02)

- The exact matcher members `Agent` and `Task` both select an `Agent` call. A regular expression is tested against both names. `tool_name` in the stdin is always `Agent`. Claude Code 2.1.347 does this, so HMAT-02 closes as "a live alias".
- In an `if` rule, a bare `Agent` or `Task` and `Agent(*)` or `Task(*)` select every `Agent` call. Any other argument selects none, the agent's own name included, as upstream. Today such a rule matches every call.
- The mapping holds only for the tool that pi-subagents itself registered, proved by the tool's source and not by its name (ruling R1 below). Another extension's tool with the name `subagent` keeps its name, its raw input, and its raw content.
- A hook whose matcher names only `Agent` or `Task` is supported. It is staged and the plugin is not partial for it, whether pi-subagents is installed or not, because the companion can be installed later without a plugin command. While pi-subagents is absent, the hook has no call to run on. The row then names the missing companion the way a plugin with agents does, if the existing soft-dependency marker fits without a new status; the research says how.

### Which calls are `Agent` calls (D-RG4-02; HMAT-03)

- The rule: a call that starts exactly one child is an `Agent` call. Two calls qualify:
  - a `subagent` call with an `agent` and with no `action` and no `workflow`;
  - the nested `subagent_launch` call that pi-subagents makes before it starts each child of a workflow. It gives `PreToolUse` only.
- The second one matters for guards. Claude Code has no workflow call of this shape: each child there passes `PreToolUse` with `Agent`. If a workflow child did not, a plugin that blocks or rewrites `Agent` calls would be bypassed by a workflow. A refusal of `subagent_launch` stops that child, and a new task text reaches it.
- The result of `subagent_launch` is a record of an approval and not a child's result. It runs no `PostToolUse` hook. The missing `PostToolUse` for a workflow child is a named pi-subagents gap.
- A `subagent` call that starts a workflow, a chain, or a parallel run, and a management call (`action`), keep the tool name `subagent`, as today. Claude Code has no tool of that shape.
- With pi-subagents' workflow scripts disabled, one call can hold `tasks` or `chain`. The research says whether each such child passes `subagent_launch`. If it does not, the same rule of one `PreToolUse` for each child is kept if one block can refuse the whole call; otherwise it closes as a named gap.

### Tool input and response (D-RG4-03; HMAT-01)

- `tool_input`: `task` becomes `prompt`, `agent` becomes `subagent_type`, `async` becomes `run_in_background`, and `model` stays `model`. `description` is left out, because pi-subagents has no such value. The rule is D-RG3-03: a field with no source is left out and never sent as `null`. Every other field of the Pi input stays out of the Claude form, and it survives an `updatedInput`.
- `updatedInput` is decoded back by the same table and applied. A rewrite that pi-subagents cannot take, such as another agent for a `subagent_launch` child, follows the rule that the bridge has today for a rewrite it cannot apply.
- `tool_response` of a foreground success and of a background launch holds Claude Code's documented fields that `details` can supply (`status`, `agentId`, `agentType`, `prompt`, `content`, the totals, `isAsync`, `outputFile`), and leaves out the rest. `agentId` is sent only when it equals the `agent_id` of the same child's `SubagentStart` and `SubagentStop`.
- A failed call runs `PostToolUseFailure` with the error text.

### Who runs the two events (D-RG4-04; HEVT-05, HEVT-06, HEVT-07)

- **Background child.** The child runs both, in its own Pi process. `SubagentStart` runs at the child's first agent start, and its `additionalContext` is in the child's first request. `SubagentStop` runs where `Stop` runs in a main session, with the same outputs: a block, exit code 2, or `additionalContext` makes the child go on, `continue: false` ends it, `stop_hook_active` is true after a block, and the cap of 8 holds. The parent runs neither for it.
- **Foreground child.** The parent runs both, because the child loads no extension. `SubagentStart` runs at the first `tool_execution_update` of that child at which its session header can be read, about one second after the call. If none comes before the result, it runs at the result. `SubagentStop` runs at the result, after `SubagentStart` and before `PostToolUse`.
- In the foreground lane the two events observe only. The child has already started, and at the result it has already ended. So `additionalContext` and a block have no effect there. The bridge writes a debug line, and `docs/hooks-compatibility.md` names the gap. The bridge does not put start context into the task text: at `tool_call` the parent cannot know the lane unless the call says it, so a background child would get the text twice, and the child's id is not known yet.
- **A failed child** runs `StopFailure` with its `agent_id` and `agent_type`, and no `SubagentStop`, as upstream: in the background child itself, and in the parent for a foreground child when an update gave the facts. **A stopped child** runs nothing.
- **Exactly once.** The parent stands aside for a launch whose details hold an `asyncId`. The child runs its events only with pi-subagents' child marker and a known identity. A retry or a model fallback inside one child is one child. A steer starts no child.
- **Workflow, chain, and parallel children** follow the lane of each child. Where the parent gets no signal for one foreground child of a workflow, the gap is named.
- **A resumed child** is a new Pi session, so `SubagentStart` runs again with a new `agent_id`. Claude Code keeps the id. This is a recorded difference.
- A delegation (`prompt-template:subagent:request`) makes no tool call. Its background children run their own events. A foreground delegation gives no event unless the research finds a signal for it on the bus that also names the child.

### Names and fields (D-RG4-05; HEVT-08)

- `agent_type` and the matcher use the name that pi-subagents has for the agent. For a plugin agent that is `<plugin>:<agent>` already, so nothing is mapped back.
- The matcher follows `parseNameMatcher`: an exact list compares the whole name, and any other character, the colon included, makes an unanchored regular expression. So `demo:runner` matches as a regular expression, and `runner` alone does not match `demo:runner`.
- Stdin of both events: the common fields name the main session. `SubagentStop` adds `stop_hook_active`, `agent_transcript_path`, and `last_assistant_message` where a source exists. Fields that Claude Code sends and Pi cannot supply are left out.
- `agent_id` is the id of the child's Pi session in both lanes (D-PG6-01).
- `SubagentStart` ignores plain stdout, and exit code 2 does not stop the child.

### Resolutions after the research

`04-RESEARCH.md` answers the twelve questions with nine runs of the real companion. Its patterns 1 to 7 are the starting point for the plans. These rulings settle its open questions and correct it where they differ.

- **R1, the source proof.** The research compares the source path of `subagent` with that of `subagent_launch`. That check alone is not safe. Pi leaves a tool out of `getAllTools()` when a tool allowlist does not name it (`_refreshToolRegistry` in Pi 1.9.1), so `--tools read,subagent` would hide `subagent_launch`, and every `Agent` guard would stop without a word. The rule is instead: a tool is pi-subagents' own when the nearest `package.json` above its `sourceInfo.path` has the name `pi-subagents`, or when the path is exactly `<inline:pi-subagents:fanout-child>`. The answer is kept for each path, so a path is read once. A path with no readable answer is foreign, with one debug line. A scenario or an integration test runs with an allowlist that leaves `subagent_launch` out.
- **R2, the classifier** reads the input as pi-subagents reads it: the text `"null"` counts as absent at the top level and inside `options`, and `workflow: "false"` counts as absent. When the classifier cannot tell, the call counts as an `Agent` call, so that a guard runs.
- **R3, the start of a foreground child** waits for the session header, because `agent_id` comes from it. The claim is set before the first `await`, since updates can overlap.
- **R4, totals.** `tool_response` holds `totalDurationMs` and `totalToolUseCount` when the last update of the child has them (`progress[0].durationMs`, `progress[0].toolCount`), and `resolvedModel` from the result's model. `totalTokens` and `usage` are left out, because the way Claude Code adds them up is not verified. `outputFile` is left out.
- **R5, the role of the start context.** It reaches the child as a user message after the task, with Claude Code's label. Claude Code sends a system message. `SessionStart` context has the same Pi gap, and the same row names both.
- **R6, nested children.** A child that a background child starts names that child as its main session (D-PG6-02, which the maintainer confirmed). This is a recorded difference. A nested foreground child is observed by the background child that started it, so the observer is not under `CHILD_EVENT_POLICY`.
- **R7, `if` on another tool.** `Agent` and `Task` in an `if` select no call of any other tool. Claude Code's documents say this for the tools they name; the `Agent` case was not probed, so no scenario pins it.
- **R8, an invalid regular expression** as a matcher of the two events drops the group with the reason that `UserPromptExpansion` uses. Claude Code's behavior here was not probed.
- **R9, how a foreground child ends.** An error, a time limit included, runs `StopFailure`. A child that was stopped, aborted, or moved to the background runs nothing.
- **R10, `subagent_launch`.** Only a changed `prompt` of a fresh child is applied. Any other rewrite takes the existing notice of an ignored rewrite. A launch that resumes a child is still an `Agent` call for `PreToolUse`.
- **R11, `model`** passes through unchanged in both directions. Phase 6 owns the names of Claude models for agents.
- **R12, the companion marker.** A plugin row says `{requires pi-subagents}` when a staged hook can run only with pi-subagents: a hook on one of the two events, or a tool hook whose matcher names nothing but `Agent` and `Task`. A matcher that names another tool too does not count. One predicate replaces the copies that the plans touch.
- **R13, the failure of a guard.** In a background child, pi-subagents asks for no approval before it starts a workflow child. A guard cannot see that child. This is a named pi-subagents gap with a drafted request, and `docs/hooks-compatibility.md` says it in plain words, because a plugin author may rely on the guard.
- **R14, the six drafted requests** of the research (G1 to G6) go to `docs/hooks-compatibility.md` as named gaps and to BACKLOG as drafts. Nothing is sent.
- **R15, `HOOKMATCHRUN-01`** stays in the backlog. The research shows that it changes the match path of every event.
- **R16, the requirement text.** HMAT-01 named `description` as a field of `tool_input`. pi-subagents has no source for it, so the text now says "the documented fields that pi-subagents can supply" for both sides (D-RG4-03). HMAT-02 was settled on 2.1.347.
- **R17 (after the plan check): a tool allowlist without `subagent_launch` hides workflow children.** Pi then does not register the tool, and `approveWorkflowChildLaunch` in pi-subagents 0.89.2 approves the child with no `tool_call` (`src/extension/subagent-launch-tool.js`, its own comment says so). No extension can see that child. It is a named pi-subagents gap, SAGAP-07, with a drafted request that is not sent. The hook document says it in plain words, with the remedy: list `subagent_launch` in the allowlist too. One workflow scenario runs under an allowlist that lists both tools, so the remedy is proved. No document says that a guard holds for workflow children under an allowlist without it. The single call still holds (R1).
- **R18: `tasks` and `chain` are proved, not assumed.** The workflow guard scenarios cover a child of `tasks` and a child of `chain` beside a workflow child. If a `chain` child makes no `subagent_launch` call, the executor stops and reports; the form then becomes a named gap.
- **R19: R9 also applies to an in-process workflow child.** A child ends at the first live update that shows its end state, as probe R8a of `04-RESEARCH.md` proved (follow-up, 2026-12-16): `completed` runs `SubagentStop`, `failed` runs `StopFailure` and not `SubagentStop`, and the other end states run nothing. The update holds neither the final text nor the error, so both come from the last assistant message of the child's session file. The matching `results` entry ends only a child that no update ended. The document names under SAGAP-02 the text and the error missing from the update, and any end that pi-subagents does not report. Amended 2026-12-16: pi-subagents sends an update at most every 100 ms, so a short child can end before any update shows it running, and a chain child then ran no event. The bridge now records, per workflow call, the agent of each `subagent_launch` call that passed, by the child's key, which is the row's `childId` and the result's `workflowKey`. Such a child starts at its first end row, or at its `results` entry, just before its end event, when the row or entry names a run that pi-subagents did not announce as a background run: a runner's child is announced when its runner starts, before it can end. A running row without `activity` still starts nothing, because a runner child's first rows can come before that announcement. A child with no passed launch call keeps the old rule (SAGAP-07).
- **R20: plan size.** The first task of 04-01 is split in two, and the enable, reinstall, update, and promotion sites of the R12 marker get a plan of their own.

### Decisions with an ID

All five are settled autonomously and wait for the maintainer's review.

- **D-RG4-01:** `Agent` and `Task` both name the pi-subagents tool in a matcher and in `if`, proved by the tool's source. An `if` argument other than `*` selects no `Agent` call.
- **D-RG4-02:** A call that starts exactly one child is an `Agent` call. Each child of a workflow passes `PreToolUse`.
- **D-RG4-03:** Input and response take Claude Code's field names, and a field with no source is left out.
- **D-RG4-04:** A background child runs its own two events with full effect. The parent runs them for a foreground child, as observation only.
- **D-RG4-05:** The agent name is pi-subagents' own name, which for a plugin agent is `<plugin>:<agent>`.

### Decided autonomously

- [Names] "Does `Task` work?" → yes, as upstream; the probe proved it.
- [Calls] "Do workflow children count?" → yes, for `PreToolUse`; a guard on `Agent` must not be bypassed by a workflow.
- [Lanes] "Run nothing for a foreground child, or observe?" → observe; the count, the order, and the payload are then as upstream, and only the two outputs are lost.
- [Lanes] "When does the foreground start run?" → at the first live update, because a start hook that runs after the end is of no use.
- [Failure] "Is `StopFailure` in scope?" → yes; without it a failed child would show a start and no end.

### Claude's Discretion

- Module names, the split into files, and the shape of the companion tool table, within the fallow zones and the complexity limits.
- How the parent keeps its record of live foreground children, as long as a reload, an aborted turn, and two children at once cannot give a second or a wrong event.

</decisions>

<canonical_refs>
## Canonical References

**Read these before planning or implementing.**

### This phase

- `.planning/phases/04-subagent-hooks/04-UPSTREAM-PROBE.md`: the contract, the lane table, and the places in this codebase
- `.planning/ROADMAP.md`, "#### Phase 4: Subagent Hooks", and `.planning/REQUIREMENTS.md`, HMAT-01 to HMAT-03 and HEVT-05 to HEVT-08

### Earlier decisions that bind this phase

- `.planning/PROJECT.md`: D-RG-01, D-RG-02, D-RG1-01 to D-RG1-03, D-RG3-01 to D-RG3-05, D-PG3-06, D-PG5-01, D-PG6-01 to D-PG6-03, D-PG7-08, D-MB-12, D-CPR-01, D-BG-301
- `.planning/phases/03-model-switch-hooks/03-CONTEXT.md` ("Admission") and `03-REVIEW.md`: the admission path, and the faults that its review found

### Documents that change

- `docs/hooks-compatibility.md`: "Hooks in pi-subagents children", the event table, the matcher and `if` passages
- `docs/research/claude-hooks-vs-pi-events.md`, BACKLOG `SAEVT-01` (stale: it plans observation only), and the PRD row `PG-HOOK-07b`

</canonical_refs>

<code_context>
## Existing Code

- `CHILD_EVENT_POLICY` (`bridges/hooks/event-router.ts`) already names `SessionStart` as `SubagentStart` and `Stop` as `SubagentStop`, and suppresses both.
- `beforeSettleHandlerFor` (`bridges/hooks/settle.ts`) is the `Stop` path with the block, the cap, and the continuation.
- `captureChildIdentity` (`bridges/hooks/runtime.ts`) and `child-root-session.ts` give the child's name, id, and main session.
- `HookToolView` (`bridges/hooks/mcp-tool-view.ts`) identifies a tool by its source for MCP tools. The same read serves pi-subagents' tool.
- `tool-input.ts` holds the input codecs and the decoding of `updatedInput`.
- `MATCHER_RULES`, `EVENT_HANDLER_TYPES`, `PLAIN_STDOUT_IS_CONTEXT`, and the translator table make the compiler list what a new event must touch.
- `features/lib/real-subagent-child.ts` starts real pi-subagents children, foreground and background. Scenarios of this phase use it, because success criterion 5 asks for a real background child.

</code_context>

<deferred>
## Deferred Ideas

- Control of a foreground child (start context, a block at its end): a pi-subagents gap with a drafted request.
- One time limit and one failure rule for every matcher test at dispatch (BACKLOG `HOOKMATCHRUN-01`). The phase changes code near it. It is taken here only if the research shows that it is small; otherwise it stays in the backlog.

</deferred>

---

_Phase: 04-subagent-hooks_
_Context gathered: 2026-12-15_
