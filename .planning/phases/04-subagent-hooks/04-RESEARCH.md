# Phase 4: Subagent Hooks - Research

**Researched:** 2026-12-15
**Domain:** Claude Code hook parity for pi-subagents runs: the `Agent`/`Task` tool names, the Agent tool's input and response, and the `SubagentStart`/`SubagentStop` events, in each pi-subagents lane
**Confidence:** MEDIUM-HIGH (the lanes, timing, and payloads below were run against the real Pi 1.9.1 and pi-subagents 0.89.2; upstream behavior comes from `04-UPSTREAM-PROBE.md`)

Evidence tags:

- `[probe Rn]`: a run of this session. Pi 1.9.1 (`node_modules/@earendil-works/pi-coding-agent/dist/cli.js --mode json --offline -p`) with pi-subagents 0.89.2 from `<peer>` (= `node_modules/.cache/optional-peers/node_modules/pi-subagents`), inside `unshare -rn` (loopback only), `env -i` with a throwaway `HOME`, `PI_CODING_AGENT_DIR`, `TMPDIR`, and session dir under `<tmp>`, a loopback OpenAI-compatible stub that logs every request and scripts the main model's `subagent` call, an agent `prober`, and a probe extension that logs `session_start` (tools and `sourceInfo`), `tool_call`, `tool_execution_update`, `tool_execution_end`, `tool_result`, `before_agent_start`, `agent_before_settle`, `agent_settled`, `session_shutdown`, and the pi-subagents bus channels. In a child (`PI_SUBAGENT_CHILD=1`) its first `before_agent_start` returned a hidden custom message `PROBE-START-CONTEXT`, and its first `agent_before_settle` returned `continue: true` with a hidden custom message `PROBE-STOP-FEEDBACK` (unless the run says "no block"). No request left the machine. The trees and processes were removed afterwards.
- `[pi-subagents 0.89.2 <file>:<lines>]`, `[Pi 1.9.1 <file>:<lines>]`: read this session in the installed copies.
- `[repo <file>:<lines>]`: read this session in this worktree. Paths under `extensions/pi-claude-marketplace/` are shortened to the part after it.
- `[UPSTREAM-PROBE §n]`: `.planning/phases/04-subagent-hooks/04-UPSTREAM-PROBE.md` (Claude Code 2.1.347, probed 2026-12-15).
- `[CITED url]`: public documentation read this session.
- `[ASSUMED]`: not verified this session.

The probe runs:

| Run | What | Main facts |
|---|---|---|
| R1 | foreground single `{agent, task, async:false}`, pi-subagents through `--extension` | updates, header timing, result `details` |
| R2 | background single `{async:true}`, start context, one block | the R child's events, continuation, `subagent:async-complete` |
| R3 | foreground single, child gets HTTP 400 | the failure facts live only in the last update |
| R4 | background single, child gets HTTP 400 | `agent_before_settle` and `agent_settled` in the child on an error ending |
| R5 | R1 with pi-subagents as a `packages` entry (local path) | `sourceInfo` of a package install |
| R6 | `{workflow:"parallel", args:{tasks:[2]}}`, default lane | background workflow, `subagent_launch` after the outer result |
| R7 | R6 with `async:false`, default `asyncByDefault` | a foreground workflow whose children run in runners |
| R8 | R7 with `asyncByDefault:false` | a foreground workflow with in-process children |
| R8a | R8 as a two-step `chain` (`disabledFeatures:["workflow-scripts"]`) and as `parallel`, each once with every child answering and once with the first child getting HTTP 400 (follow-up, 2026-12-16) | each child's end state arrives in a live update, before the next child's launch and before the outer result |
| R9 | `{tasks:[2], async:false}`, `disabledFeatures:["workflow-scripts"]`, `asyncByDefault:false` | `tasks` children pass `subagent_launch` |

R8a in detail. In all four runs, the row of each in-process child turned `completed` or `failed` in a `tool_execution_update` of the outer call. In the chain it came before the `subagent_launch` call of the next step (record 16, then record 17), and in every run it came before the outer `tool_execution_end`. No run gave the outer result first, and Pi awaits the update handlers before `tool_result` (Q3). The end row holds `childId`, `state`, `runId`, and `sessionFile`, but no `agent` and no `activity`, and `details.results` stays `[]` in every update. A later update can show a child that has ended as `running` with `activity` again (the activity timer), so the first end state wins. When a child fails, the workflow fails as a whole: its result has `isError: true` and empty `details`. The chain stopped at the failed step; in `parallel` the other child still ran and its row turned `completed`. The child's session file ends with its last assistant message. For a completed child its text blocks join to `Done.`, which equals the result's `finalOutput`. For the failed child the message has `content: []`, `stopReason: "error"`, and `errorMessage: "400: {\"message\":\"stub model error\"}"`, the text that pi-subagents also puts in the workflow's error `[probe R8a]`.

Two existing real-child scenarios were also timed (one at a time, adapter profile): 38 s and 44 s wall clock `[probe]`.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

The maintainer asked for an autonomous run. No question of this phase went to the maintainer. Each decision that a user can see is also in `tmp/runtime-gaps-questionable-decisions.md`.

#### Upstream evidence

- `04-UPSTREAM-PROBE.md` holds the probe of Claude Code 2.1.347 (the installed version moved from 2.1.346 during the milestone) and of pi-subagents 0.89.2. One plan task copies it to `docs/research/claude-subagent-hooks.md`, with the version and the date.
- The probe ends with a "Not verified" list. No scenario pins an item of that list.
- One correction to the probe, read by the orchestrator in pi-subagents 0.89.2: the parent does get a live signal from a foreground child. `execution.js` calls `onUpdate` with `details: { mode: "single", results: [snapshot], progress }` while the child runs, and once more when it ends, a failed child included (its snapshot holds `error`). Pi gives each update to extensions as `tool_execution_update`.

#### The names `Agent` and `Task` (D-RG4-01; HMAT-01, HMAT-02)

- The exact matcher members `Agent` and `Task` both select an `Agent` call. A regular expression is tested against both names. `tool_name` in the stdin is always `Agent`. Claude Code 2.1.347 does this, so HMAT-02 closes as "a live alias".
- In an `if` rule, a bare `Agent` or `Task` and `Agent(*)` or `Task(*)` select every `Agent` call. Any other argument selects none, the agent's own name included, as upstream. Today such a rule matches every call.
- The mapping holds only for the tool that pi-subagents itself registered, proved by the tool's source and not by its name. Another extension's tool with the name `subagent` keeps its name, its raw input, and its raw content.
- A hook whose matcher names only `Agent` or `Task` is supported. It is staged and the plugin is not partial for it, whether pi-subagents is installed or not, because the companion can be installed later without a plugin command. While pi-subagents is absent, the hook has no call to run on. The row then names the missing companion the way a plugin with agents does, if the existing soft-dependency marker fits without a new status; the research says how.

#### Which calls are `Agent` calls (D-RG4-02; HMAT-03)

- The rule: a call that starts exactly one child is an `Agent` call. Two calls qualify:
  - a `subagent` call with an `agent` and with no `action` and no `workflow`;
  - the nested `subagent_launch` call that pi-subagents makes before it starts each child of a workflow. It gives `PreToolUse` only.
- The second one matters for guards. Claude Code has no workflow call of this shape: each child there passes `PreToolUse` with `Agent`. If a workflow child did not, a plugin that blocks or rewrites `Agent` calls would be bypassed by a workflow. A refusal of `subagent_launch` stops that child, and a new task text reaches it.
- The result of `subagent_launch` is a record of an approval and not a child's result. It runs no `PostToolUse` hook. The missing `PostToolUse` for a workflow child is a named pi-subagents gap.
- A `subagent` call that starts a workflow, a chain, or a parallel run, and a management call (`action`), keep the tool name `subagent`, as today. Claude Code has no tool of that shape.
- With pi-subagents' workflow scripts disabled, one call can hold `tasks` or `chain`. The research says whether each such child passes `subagent_launch`. If it does not, the same rule of one `PreToolUse` for each child is kept if one block can refuse the whole call; otherwise it closes as a named gap.

#### Tool input and response (D-RG4-03; HMAT-01)

- `tool_input`: `task` becomes `prompt`, `agent` becomes `subagent_type`, `async` becomes `run_in_background`, and `model` stays `model`. `description` is left out, because pi-subagents has no such value. The rule is D-RG3-03: a field with no source is left out and never sent as `null`. Every other field of the Pi input stays out of the Claude form, and it survives an `updatedInput`.
- `updatedInput` is decoded back by the same table and applied. A rewrite that pi-subagents cannot take, such as another agent for a `subagent_launch` child, follows the rule that the bridge has today for a rewrite it cannot apply.
- `tool_response` of a foreground success and of a background launch holds Claude Code's documented fields that `details` can supply (`status`, `agentId`, `agentType`, `prompt`, `content`, the totals, `isAsync`, `outputFile`), and leaves out the rest. `agentId` is sent only when it equals the `agent_id` of the same child's `SubagentStart` and `SubagentStop`.
- A failed call runs `PostToolUseFailure` with the error text.

#### Who runs the two events (D-RG4-04; HEVT-05, HEVT-06, HEVT-07)

- **Background child.** The child runs both, in its own Pi process. `SubagentStart` runs at the child's first agent start, and its `additionalContext` is in the child's first request. `SubagentStop` runs where `Stop` runs in a main session, with the same outputs: a block, exit code 2, or `additionalContext` makes the child go on, `continue: false` ends it, `stop_hook_active` is true after a block, and the cap of 8 holds. The parent runs neither for it.
- **Foreground child.** The parent runs both, because the child loads no extension. `SubagentStart` runs at the first signal that proves a live foreground child: the first `tool_execution_update` whose details hold that child. If none comes before the result, it runs at the result. `SubagentStop` runs at the result, after `SubagentStart` and before `PostToolUse`.
- In the foreground lane the two events observe only. The child has already started, and at the result it has already ended. So `additionalContext` and a block have no effect there. The bridge writes a debug line, and `docs/hooks-compatibility.md` names the gap. The bridge does not put start context into the task text: at `tool_call` the parent cannot know the lane unless the call says it, so a background child would get the text twice, and the child's id is not known yet.
- **A failed child** runs `StopFailure` with its `agent_id` and `agent_type`, and no `SubagentStop`, as upstream: in the background child itself, and in the parent for a foreground child when an update gave the facts. **A stopped child** runs nothing.
- **Exactly once.** The parent stands aside for a launch whose details hold an `asyncId`. The child runs its events only with pi-subagents' child marker and a known identity. A retry or a model fallback inside one child is one child. A steer starts no child.
- **Workflow, chain, and parallel children** follow the lane of each child. Where the parent gets no signal for one foreground child of a workflow, the gap is named.
- **A resumed child** is a new Pi session, so `SubagentStart` runs again with a new `agent_id`. Claude Code keeps the id. This is a recorded difference.
- A delegation (`prompt-template:subagent:request`) makes no tool call. Its background children run their own events. A foreground delegation gives no event unless the research finds a signal for it on the bus that also names the child.

#### Names and fields (D-RG4-05; HEVT-08)

- `agent_type` and the matcher use the name that pi-subagents has for the agent. For a plugin agent that is `<plugin>:<agent>` already, so nothing is mapped back.
- The matcher follows `parseNameMatcher`: an exact list compares the whole name, and any other character, the colon included, makes an unanchored regular expression. So `demo:runner` matches as a regular expression, and `runner` alone does not match `demo:runner`.
- Stdin of both events: the common fields name the main session. `SubagentStop` adds `stop_hook_active`, `agent_transcript_path`, and `last_assistant_message` where a source exists. Fields that Claude Code sends and Pi cannot supply are left out.
- `agent_id` is the id of the child's Pi session in both lanes (D-PG6-01).
- `SubagentStart` ignores plain stdout, and exit code 2 does not stop the child.

#### Decisions with an ID

All five are settled autonomously and wait for the maintainer's review.

- **D-RG4-01:** `Agent` and `Task` both name the pi-subagents tool in a matcher and in `if`, proved by the tool's source. An `if` argument other than `*` selects no `Agent` call.
- **D-RG4-02:** A call that starts exactly one child is an `Agent` call. Each child of a workflow passes `PreToolUse`.
- **D-RG4-03:** Input and response take Claude Code's field names, and a field with no source is left out.
- **D-RG4-04:** A background child runs its own two events with full effect. The parent runs them for a foreground child, as observation only.
- **D-RG4-05:** The agent name is pi-subagents' own name, which for a plugin agent is `<plugin>:<agent>`.

#### Decided autonomously

- [Names] "Does `Task` work?" → yes, as upstream; the probe proved it.
- [Calls] "Do workflow children count?" → yes, for `PreToolUse`; a guard on `Agent` must not be bypassed by a workflow.
- [Lanes] "Run nothing for a foreground child, or observe?" → observe; the count, the order, and the payload are then as upstream, and only the two outputs are lost.
- [Lanes] "When does the foreground start run?" → at the first live update, because a start hook that runs after the end is of no use.
- [Failure] "Is `StopFailure` in scope?" → yes; without it a failed child would show a start and no end.

### Claude's Discretion

- Module names, the split into files, and the shape of the companion tool table, within the fallow zones and the complexity limits.
- How the parent keeps its record of live foreground children, as long as a reload, an aborted turn, and two children at once cannot give a second or a wrong event.

### Deferred Ideas (OUT OF SCOPE)

- Control of a foreground child (start context, a block at its end): a pi-subagents gap with a drafted request.
- One time limit and one failure rule for every matcher test at dispatch (BACKLOG `HOOKMATCHRUN-01`). The phase changes code near it. It is taken here only if the research shows that it is small; otherwise it stays in the backlog.

Also out of the phase (CONTEXT "Phase Boundary"): any change or request to Pi (D-RG-02); a higher pi-subagents floor (stays 0.89.2); the `http`, `prompt`, `agent`, and `mcp_tool` executors; names of built-in agents (Phase 6); `PostToolBatch` and frontmatter hooks of a user's agent.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description (REQUIREMENTS.md) | Research support |
|----|-------------|------------------|
| HMAT-01 | `Pre`/`PostToolUse`/`PostToolUseFailure` hooks whose matcher names `Agent` run on the pi-subagents tool, with `tool_name: "Agent"` and Claude Code's `tool_input`/`tool_response` | Source proof (Q1), classifier (Q2), codec and response table (Q8), result facts (R1, R3) |
| HMAT-02 | A `Task` matcher behaves as Claude Code does | `[UPSTREAM-PROBE §2]`: a live alias; matcher and `if` changes (Q9) |
| HMAT-03 | Which calls count is a recorded rule; a `PreToolUse` block stops the call in every form that counts | Classifier normalization (Q2), `subagent_launch` per workflow and `tasks` child (R6-R9), nested-spelling guard (Q2) |
| HEVT-05 | `SubagentStart` runs when a child starts, with `agent_id`, `agent_type`; context reaches the child where the lane allows | Background: `before_agent_start` once per child session (R2); foreground: update timing and header timing (R1, R8) |
| HEVT-06 | `SubagentStop` runs when a child finishes, with `stop_hook_active`, `last_assistant_message`, `agent_transcript_path` where a source exists; a block continues the child where allowed | Background: `agent_before_settle` continuation proven (R2); foreground: result facts (R1) |
| HEVT-07 | Exactly once per child, whichever process dispatches; gaps named with drafted requests | Stand-aside rules (Q5), concurrency pitfall (Pitfall 1), gap drafts (Q7, Open questions) |
| HEVT-08 | `agent_type` and matcher use `<plugin>:<agent>` | `[UPSTREAM-PROBE §10]`; `results[i].agent` and the `<active_agent>` tag hold pi-subagents' name |
</phase_requirements>

## Project Constraints (from AGENTS.md)

- **Upstream parity** is the default for every user-visible decision. A divergence needs a recorded decision ID or a Pi capability gap. A divergence that CONTEXT.md does not record goes to the maintainer as a question (listed under Open questions here, not decided).
- **D-RG-02:** no change or request to Pi. A pi-subagents gap may be named with a drafted request; nothing is sent.
- **NFR-2:** no throw may propagate past a Pi event handler; every new handler body catches and debug-logs.
- **IL-2 / OBS-01:** user-visible output only through `shared/notification-dispatch.ts`; debug output only through `hookDebugLog` (`shared/debug-log.ts`). No `console.*`, no `process.stdout`/`stderr`.
- **NFR-10 (containment)** governs writes. This phase writes nothing new; it reads one header line of a child session file (read-only), as D-PG6-02 already does.
- **NFR-5:** the phase adds no network use.
- **Quality bar:** `npm run check` green: typecheck, ESLint (`sonarjs/cognitive-complexity` 15), fallow (dead code, `maxCyclomatic` 20, `maxCognitive` 15, dupes fail on any clone group, boundary zones, rule packs), Prettier, source/test pairing, 100% direct coverage per source-test pair, unit and integration tests, cucumber under both profiles.
- **Fallow zones:** `platform/` depends on `shared/` only; `domain/` on `shared/` only; `bridges-hooks` may not import another bridge kind. A new `platform/subagent-bus.ts` therefore may import only `shared/` and the Pi types through `platform/pi-api.ts`.
- **Behavioral tests:** each user-visible change ships a cucumber scenario that fails without it (`.agents/skills/cucumber`); unit tests do not replace it.
- **Tests:** hermetic home for every test that runs Pi (`scripts/isolated-pi-home.mjs`); test fakes named by role; no test-only seams in production modules (dependency injection instead).
- **Comments** cite durable IDs (`D-RG4-0n`, `HMAT-0n`, `HEVT-0n`), never phase or plan numbers.
- **Git:** no `--no-verify`, no history rewrite, Conventional Commits.
- **GSD:** every plan `SUMMARY.md` carries `## Threat Flags`.

## Summary

The phase has two halves that share little code. The tool half (HMAT-01..03) teaches the hook dispatch to see pi-subagents' own `subagent` tool, proved by `sourceInfo`, as Claude Code's `Agent`, for one-child calls and for the `subagent_launch` approval call that precedes every workflow child. The event half (HEVT-05..08) admits `SubagentStart` and `SubagentStop`, dispatches them inside a background child where `SessionStart` and `Stop` are suppressed today, and synthesizes them in the parent for an in-process foreground child from `tool_execution_update` and `tool_result`.

The runs settled the open mechanics. A background child takes start context in its first request (as a hidden user-role message after the task) and continues on an `agent_before_settle` block, and the runner waits for the continuation before it reports the post-continuation text (R2). `before_agent_start` runs once per child across a block continuation (R2). A foreground single child gives its first update about 170 ms after `tool_call`, before the child's first model request, but the child session file header (the source of `agent_id`) exists only from about 1 s later, at the next activity update (R1); the last update before `tool_result` carries the failure facts, and the failed `tool_result` has empty `details` (R3). Update handlers can run concurrently, and Pi waits for all of them before `tool_result` `[Pi 1.9.1 pi-agent-core/dist/agent-loop.js:568-587]`. Workflow children follow `asyncByDefault`, not the outer call's `async`: a foreground workflow with the default setting runs its children in runners, which run their own events (R7), so the parent must tell its in-process children from its background ones (`activity` key, and the bus id of `subagent:async-started`). Every workflow child and every `tasks` child passes `subagent_launch` with `parentToolCallId` (R6-R9), and for a background workflow that approval call comes after the outer `tool_result` (R6).

**Primary recommendation:** Build a tracer slice first (source-proved `Agent` naming of a single foreground `subagent` call through `PreToolUse`/`PostToolUse`), then admit the two events and wire the background child (the lane with full effect, proved with a real background child), then the parent's foreground observer with the bus, then `if`, `subagent_launch`, the companion marker, and the docs. Keep `HOOKMATCHRUN-01` in the backlog.

## Architectural Responsibility Map

The tiers here are the extension's layers and the two Pi processes.

| Capability | Primary tier | Secondary tier | Rationale |
|------------|-------------|----------------|-----------|
| Prove a tool is pi-subagents' own | `bridges/hooks` (extend `HookToolView`, `mcp-tool-view.ts`) | `platform/pi-api.ts` (`getAllTools` types) | The view already reads `pi.getAllTools()` once per event by source for MCP tools `[repo bridges/hooks/mcp-tool-view.ts:20-49,138]` |
| Classify a `subagent` input as an Agent call | `domain/components/hooks/` (pure function on the input) | -- | Pure, no I/O; `domain` may import `shared` only |
| Agent input codec and `updatedInput` decode | `bridges/hooks/tool-input*.ts` | -- | Where every other codec lives `[repo bridges/hooks/tool-input.ts:72-95,221-257]` |
| Agent `tool_response` | `bridges/hooks/payloads/post-tool-use.ts` (beside `fileToolResponse`) | the parent observer's record (agent id) | The translator builds `tool_response` today `[repo bridges/hooks/payloads/post-tool-use.ts:52-80]` |
| Matcher names `Agent`/`Task`, regex on both names | `domain/components/hooks/matcher.ts`, `hook-tool-names.ts` | `bridges/hooks/dispatch.ts` (`matcherFiresOnToolEvent`) | Parse at admission, test at dispatch |
| `if` on Agent calls | `bridges/hooks/if-field/` | `domain/components/hook-if-targets.ts` | The compiler and its prefix table |
| Admission of `SubagentStart`/`SubagentStop` | `domain/components/hook-events.ts`, `shared/concerns/hooks.ts`, `domain/components/hooks/handler-types.ts`, `partition.ts` | the compiler-forced bridge tables | Single source for the event set |
| Background child events | R process: `bridges/hooks/event-router.ts` (`before_agent_start`, policy), `settle.ts` (`agent_before_settle`, `agent_settled`) | `runtime.ts` (once-per-session flag) | The child loads the extension; the Stop machinery already gives block, cap, continuation |
| Foreground child events | P process: a new `bridges/hooks` observer on `tool_execution_update` and `tool_result` | `platform/subagent-bus.ts` (stand-aside ids) | Only the parent sees a foreground child |
| Bus subscription | `platform/subagent-bus.ts` | `index.ts` passes `pi.events` | The existing bus consumer pattern is `platform/mcp-status.ts` over `PiEventSource` `[repo platform/pi-api.ts:220-260]` |
| Companion marker for Agent-only hooks | `orchestrators/plugin/*` rows, `shared/concerns/soft-dep.ts` | `domain` predicate over staged hooks | The `agents` dependency derives `{requires pi-subagents}` today |
| Docs and gap records | `docs/hooks-compatibility.md`, `docs/research/` | `.planning/BACKLOG.md` | Named gaps with drafted requests |

## Standard Stack

No new package. Everything runs on what the repo already pins.

### Core

| Library | Version | Purpose | Why standard |
|---------|---------|---------|--------------|
| `@earendil-works/pi-coding-agent` | 1.9.1 installed (peer `>=1.9.1`) | events `tool_call`, `tool_execution_update`, `tool_result`, `before_agent_start`, `agent_before_settle`, `agent_settled`; `pi.getAllTools()` with `sourceInfo`; `pi.events` | The host API; no floor change `[VERIFIED: node_modules/@earendil-works/pi-coding-agent/package.json]` |
| `pi-subagents` | 0.89.2 floor (optional peer `>=0.89.2`), cached in `<peer>` | the `subagent` and `subagent_launch` tools, `details`, the bus channels | The floor stays (CONTEXT) `[VERIFIED: test/integration/optional-peer-suite-versions.json]` |
| `node:test`, `@cucumber/cucumber` | repo pins | unit and behavioral tests | Existing |

### Package Legitimacy Audit

Not applicable: the phase installs no external package.

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| (none) | -- | -- | -- | -- | -- | -- |

**Packages removed due to [SLOP] verdict:** none. **Packages flagged as suspicious [SUS]:** none.

## Architecture Patterns

### System Architecture Diagram

```
                          MAIN Pi process (P)                                  RUNNER process (R), PI_SUBAGENT_CHILD=1
model --tool_call subagent{agent,task,...}--> tool_call handler
                     | HookToolView.agentTool(toolName)? (sourceInfo proof)
                     | classifyAgentCall(input) -> single | workflow/management (keep "subagent")
                     v
            PreToolUse(tool_name "Agent", Claude input) --block--> call refused, no child
                     | updatedInput -> decode -> native input
                     v
       pi-subagents execute -------------------- async? -----------------------> spawn R --> child session
          | foreground (in-process child)                                          before_agent_start (1st, identity known)
          |  tool_execution_update (concurrent handlers)                             -> SubagentStart (agent_id = own session id)
          |    first update whose child header is readable                           -> additionalContext -> child's 1st request
          |      -> claim(toolCallId[,childId]) -> SubagentStart (observe only)      agent_before_settle (Stop path, event SubagentStop)
          |    last update: finalOutput | error                                      -> block/exit 2/context: continue (cap 8)
          |  tool_result                                                              agent_settled on error/length -> StopFailure
          |    details.asyncId? -> stand aside (child runs its own)                 runner waits; async-complete -> P bus
          |    success -> SubagentStop (observe only) -> PostToolUse(Agent response)
          |    failure -> StopFailure (from last update) -> PostToolUseFailure
          | workflow (outer call keeps tool_name "subagent")
          |   per child: nested tool_call subagent_launch (parentToolCallId) -> PreToolUse(Agent) -> refuse / new task
          |   per child: lane = child's own async ?? asyncByDefault
          |      in-process: workflowChildren[i] with `activity` -> parent observer (start, stop)
          |      runner:     bus subagent:async-started id == workflowChildren[i].runId -> stand aside
          v
       pi.events bus (subagent:async-started) --> platform/subagent-bus.ts --> observer's stand-aside set
```

### Recommended Project Structure

New or changed modules (names are a recommendation within the Discretion):

```
extensions/pi-claude-marketplace/
├── platform/subagent-bus.ts                    # NEW: typed, defensive subscription to subagent:async-started (only)
├── domain/components/hooks/agent-call.ts       # NEW: pure classifier of a subagent / subagent_launch input
├── domain/components/hook-tool-names.ts        # Agent/Task companion names (separate table, PiToolName untouched)
├── domain/components/hook-events.ts            # admit SubagentStart, SubagentStop; MATCHER_RULES "name"
├── domain/components/hooks/{matcher,partition,handler-types}.ts
├── bridges/hooks/mcp-tool-view.ts              # agentToolOf(name): source proof, one read per event
├── bridges/hooks/tool-input-agent.ts           # NEW: Agent codec (to Claude form, decode updatedInput)
├── bridges/hooks/subagent-observer.ts          # NEW: parent observer of foreground children (P and R)
├── bridges/hooks/payloads/subagent-start.ts    # NEW translator
├── bridges/hooks/payloads/subagent-stop.ts     # NEW translator
├── bridges/hooks/{event-router,settle,dispatch,hook-payload,wire-protocol,timeout,runtime}.ts
├── bridges/hooks/child-root-session.ts         # export the bounded header reader for reuse
└── bridges/hooks/if-field/index.ts
```

### Pattern 1: Source-proved Agent tool

**What:** The view answers "is `toolName` pi-subagents' own `subagent` (or `subagent_launch`)?" from `pi.getAllTools()` `sourceInfo`, with no name-only shortcut.

**Facts:**
- Pi assigns an extension's `sourceInfo` to every tool it registers `[Pi 1.9.1 dist/core/resource-loader.js:720-800]`, keeps the first registration of a name `[UPSTREAM-PROBE §9]`, and `getAllTools()` returns `sourceInfo` per tool `[Pi 1.9.1 dist/core/agent-session.js:1181-1194]`.
- `--extension <path>`: `{path:"<peer>/bundle/index.js", source:"cli", scope:"temporary", origin:"top-level"}` for `subagent`, `subagent_launch`, `subagents_enable`, `subagent_supervisor` `[probe R1]`.
- A settings `packages` entry (local path): `{path:"<peer>/bundle/index.js", source:"<peer>", scope:"user", origin:"package", baseDir:"<peer>"}` for the same tools `[probe R5]`. npm and git packages carry `origin:"package"` with the package source string (`npm:…`, `git:…`) `[Pi 1.9.1 dist/core/package-manager.js:1127]`; the path is `<package root>/bundle/index.js`, the `pi.extensions` entry of pi-subagents `[ASSUMED for npm and git; run for local only]`.
- A settings `extensions` entry gives `source:"local"` `[Pi 1.9.1 dist/core/resource-loader.js:413-419,720-800]`.
- In an R child with fan-out authorized, the nested `subagent` tool comes from the factory `{ name: "pi-subagents:fanout-child", ... }` `[pi-subagents 0.89.2 src/runs/shared/child-hooks.js:174]`, whose path is `<inline:pi-subagents:fanout-child>` (Pi names a named factory `` `<inline:${input.name}>` `` `[Pi 1.9.1 dist/core/resource-loader.js:898]`). That runtime does not register `subagent_launch` `[UPSTREAM-PROBE §7]`. Fan-out needs `subagent` in the child's tool list or `allowNestedSubagents` `[pi-subagents 0.89.2 src/runs/shared/child-tool-plan.js:216-218]`. Not run.
- An SDK host may override any tool with a custom tool whose `sourceInfo` is `<sdk:name>` / `source:"sdk"` `[Pi 1.9.1 dist/core/agent-session.js:3022-3050]`.

**Recommended rule:** a tool named `subagent` is pi-subagents' own when (a) a tool named `subagent_launch` exists and both have the same `sourceInfo.path`, or (b) its `sourceInfo.path` is exactly `<inline:pi-subagents:fanout-child>`. A tool named `subagent_launch` is pi-subagents' own when (a) holds. Anything else, including a `subagent` registered by a foreign extension first (pi-subagents' `subagent_launch` then has a different path) and an SDK override, is foreign and keeps `tool_name: "subagent"`, its raw input, and its raw content. Rule (a) is independent of install kind (cli, local, package) because it compares two tools of one extension. `[ASSUMED: rule shape; facts above are probe/source]`

**When to read:** once per tool event, inside `identify`'s existing read (the view already reads `getAllTools()` once per event for MCP names `[repo bridges/hooks/mcp-tool-view.ts:138]`); extend it to also read for `subagent` and `subagent_launch` only, so other tool events read nothing new. Keep HOOKTOOLREAD-01: a failed read is logged once and the event treats the tool as foreign.

`hasLoadedPiSubagents` (`[repo platform/pi-api.ts:236-245]`, any tool named `subagent`) stays as it is for the soft-dependency probe; the hook mapping needs the stricter rule.

### Pattern 2: Agent call classifier (mirror pi-subagents' normalization)

pi-subagents flattens `options` and normalizes before it executes `[pi-subagents 0.89.2 src/extension/subagent-options.js]`, but `tool_call` sees the raw input. The classifier must apply the same reading, or a guard is bypassable:

- A value equal to the string `"null"` counts as absent; `workflow === "false"` counts as absent `[pi-subagents 0.89.2 src/extension/subagent-options.js]`.
- `options` may only hold keys of `SUBAGENT_OPTION_KEYS`; a top-level field inside `options` fails the call with "'x' is a top-level field, not an option." `[pi-subagents 0.89.2 src/extension/subagent-options.js]`. The option keys (printed with node this session) hold no `action`, `workflow`, `async`, `agent`, `task`, `tasks`, or `chain`. So nesting those fields cannot start a child, and the classifier need not read them inside `options`.
- `options.script` becomes `workflowScript`, a workflow `[pi-subagents 0.89.2 src/extension/subagent-options.js]`.
- `tasks` and `chain` are structured workflows (`resolveStructuredWorkflowResource`) `[pi-subagents 0.89.2 src/runs/foreground/subagent-executor.js:7878-7946]`.

**Rule:** an Agent call is a call to pi-subagents' own `subagent` whose `agent` is a non-empty string after the `"null"` rule, and whose `action`, `workflow` (after the `"null"` and `"false"` rules), `tasks`, `chain`, and `options.script` are absent. Every pi-subagents-proved `subagent_launch` call is an Agent call for `PreToolUse` only.

### Pattern 3: The Agent codec

`tool_input` (Claude form, D-RG3-03: no-source fields left out):

| Claude field | `subagent` source | `subagent_launch` source |
|---|---|---|
| `prompt` | `task` | `task` |
| `subagent_type` | `agent` | `agent` |
| `run_in_background` | `async` (when a boolean) | `async` |
| `model` | `model` | `model` |
| `description` | none: left out | none: left out |

`subagent_launch` input: `{ workflowRunId, key, agent?, task?, cwd?, model?, async?, worktree?, resume?, commands?, output? }` `[pi-subagents 0.89.2 docs/workflows.md:152]`, seen as `{workflowRunId:"call_1", key:"task-1", agent:"prober", task:"[child] wf one", cwd:"<tmp>/cwd"}` `[probe R8]`.

`updatedInput` decode: accept only the keys `prompt`, `subagent_type`, `run_in_background`, `model`, `description` (dropped: pi-subagents has no field for it); `UNSAFE_KEYS` refused as today; build the native input from the original with the four mapped fields replaced, every other original field (cwd, worktree, output, options, `workflowRunId`, `key`, `commands`, ...) carried over. An absent `run_in_background` or `model` removes `async` or `model`; an absent or non-string `prompt`/`subagent_type` on a `subagent` call is `value`. For `subagent_launch`, pi-subagents honours only a changed `task` for a freshly launched child: "Changes to any other field, and to a resumed child's message, are ignored." `[pi-subagents 0.89.2 docs/workflows.md:154]`; only `task` is read back `[pi-subagents 0.89.2 src/extension/subagent-launch-tool.js]`. So a rewrite of `subagent_type`, `run_in_background`, or `model` on `subagent_launch`, or of `prompt` on a `resume` launch, is reported through the existing `notifyIgnoredToolInputRewrite(event, context, category)` with category `field` and not applied `[repo bridges/hooks/event-adapters.ts:343-388]`.

### Pattern 4: The foreground observer (parent)

State: one map per bridge generation, keyed by `toolCallId` (single) or `toolCallId + childId` (workflow child, `childId` is `workflowChildren.children[i].childId`, such as `"task-1"` `[probe R8]`). Entry: `{ claimed: "none" | "starting" | "started", agentId?, agentType, sessionFile?, ended }`.

- `tool_call`: for an Agent call (Pattern 2) on pi-subagents' tool, record `{ toolCallId, prompt }` only (no lane known yet).
- `tool_execution_update` (`toolName` `subagent`, entry recorded or `details.mode === "workflow"`):
  - single: `details.results[0].agent` and `details.progress[0].sessionFile` exist from the first update `[probe R1]`; the header of that file exists from the update about 1 s later `[probe R1]`. Claim synchronously (`claimed = "starting"` before any `await`), read the header id with the D-PG6-02 bounded reader, then run `SubagentStart`; a failed read releases the claim to `"none"` for the next update.
  - workflow: each `workflowChildren.children[i]` with key `activity` is an in-process child that is running `[probe R8, R9]`; a runner child never shows `activity` and carries a `runId` equal to the id of a `subagent:async-started` bus event `[probe R7]`. Start only children seen with `activity` whose header reads.
  - the last update before the result carries `results[0].finalOutput` or `results[0].error`, `exitCode`, and `progress[0].status` `completed`/`failed` `[probe R1, R3]`; keep it on the entry.
- `tool_result`:
  - `details.asyncId` set: stand aside; drop the entry `[probe R2]`.
  - success (single): if not started, read the header from `results[0].sessionFile` and run `SubagentStart`; then `SubagentStop` with `agent_transcript_path` = `results[0].sessionFile`, `last_assistant_message` = `results[0].finalOutput`, `stop_hook_active: false`; then `PostToolUse` with the Agent response. All before the `PostToolUse` dispatch, in the same handler, so the order is fixed.
  - failure (`isError`, `details` empty `{}` `[probe R3]`): from the entry's last update, run `StopFailure` with the child's `agent_id`/`agent_type` (when the update gave them), then `PostToolUseFailure`.
  - workflow (outer call stays `subagent`): for each started in-process child not yet ended, run its `SubagentStop` from `results[i]` matched by `workflowKey` (`results[i]` carries `workflowKey`, `sessionFile`, `finalOutput`, `agent` `[probe R7]`); runner children are skipped.
- Generation: entries carry the bridge generation; a stale entry runs nothing. `session_shutdown` clears the map.

Pi delivers each update through a promise it does not await at once; two update handlers for one call can overlap, and Pi awaits all of them before `tool_result` and drops updates after `execute` returns `[Pi 1.9.1 pi-agent-core/dist/agent-loop.js:568-587]`. Listeners of one event run in sequence `[Pi 1.9.1 pi-agent-core/dist/agent.js:399-439]`. So a hook run in an update handler finishes before `tool_result` handlers start, and the synchronous claim is what keeps two overlapping updates from both starting the child.

### Pattern 5: The background child (R)

- `SubagentStart`: in `createBeforeAgentStartHandler` `[repo bridges/hooks/event-router.ts:359-397]`, after `captureChildIdentity` and the root resolution, when the identity is `known` and a per-session flag in the hooks runtime says it has not run, set the flag, run the `SubagentStart` bucket with `agent_id` = own session id, `agent_type` = identity name, common fields from the root session (D-PG6-01), and put its `additionalContext` parts first in the returned hidden message. The hook is awaited, so the child's first request waits for it, as upstream `[UPSTREAM-PROBE §4]`.
- `SubagentStop`: the `agent_before_settle` handler `[repo bridges/hooks/settle.ts:183-226]` runs today only when `dispatchesInCurrentSession("Stop")` `[repo bridges/hooks/event-router.ts:1926]`. Parameterize the Stop bucket run (`getRoutingBucket("Stop")` at `[repo bridges/hooks/settle.ts:491]`) by event, so a known child runs the `SubagentStop` bucket with the same block, exit 2, `additionalContext`, `continue: false`, `stop_hook_active`, and cap logic, and a main session runs `Stop`.
- `StopFailure`: the `agent_settled` gate `[repo bridges/hooks/event-router.ts:1934]` lets a known child run `StopFailure` with its identity.
- `CHILD_EVENT_POLICY` today `[VERIFIED: repo bridges/hooks/event-router.ts:183-199]`, quoted:

  ```ts
  SessionStart: "SubagentStart",
  UserPromptSubmit: "suppress",
  PreToolUse: "dispatch",
  PostToolUse: "dispatch",
  PostToolUseFailure: "dispatch",
  PreCompact: "suppress",
  PostCompact: "suppress",
  SessionEnd: "suppress",
  Stop: "SubagentStop",
  StopFailure: "suppress",
  UserPromptExpansion: "suppress",
  PostModelSwitch: "suppress",
  ```

  with `dispatchesInCurrentSession(event)` = `!isSubagentChild(process.env) || CHILD_EVENT_POLICY[event] === "dispatch"` `[repo bridges/hooks/event-router.ts:208-210]`. With the two new events in `BucketAEvent`, the record needs two more rows (the `satisfies Record<BucketAEvent, ChildEventOutcome>` forces them). Recommended outcomes: `SessionStart` stays suppressed in a child (Claude Code runs no `SessionStart` for a child), `Stop` maps to the `SubagentStop` run, `StopFailure` becomes `dispatch`, `SubagentStart` and `SubagentStop` are child-only events; and the parent observer must not be gated by this policy, because an R child is the parent of its own nested foreground children `[pi-subagents 0.89.2 src/runs/shared/child-launch.js:206]`.

Facts from R2/R4: the child's first request holds `user: "Task: [child] bg task"`, then `user: "PROBE-START-CONTEXT"` (the hidden message reaches the model as a user-role message after the task); the block gave a second request ending in `user: "PROBE-STOP-FEEDBACK"` and the reply "Child final text B"; `before_agent_start` ran once (`n=1`) and `agent_before_settle` twice; the runner reported `summary: "prober:\nChild final text B"` on `subagent:async-complete`, so it waited for the continuation `[probe R2]`. On an HTTP 400 the child's `agent_before_settle` ran with outcome `error`, then `agent_settled`; `subagent:async-complete` carried `success:false`, `state:"failed"`, `results[0].error` `[probe R4]`.

### Pattern 6: The bus, as small as this phase needs

`platform/subagent-bus.ts` subscribes once to `subagent:async-started` through `PiEventSource.on(channel, handler)` `[repo platform/pi-api.ts:220-260]` (the pattern of `platform/mcp-status.ts:166`), parses defensively (`id` string required; `toolCallId`, `workflowKey`, `parentWorkflowRunId` optional strings), and exposes `isBackgroundRun(runId)`. Payload keys seen: single launch `lifecycleArtifactVersion, id, pid, sessionId, completionOwnerId, mode, toolCallId, agent, task, goal, cwd, asyncDir, sessionRoot, launchContractDigest, launchResolvedExtensions, timeoutMs, deadlineAt, nestedRoute`; a workflow child adds `parentWorkflowRunId, workflowKey` `[probe R2, R6]`. Note `sessionId` is the parent's session file path, not a child id `[probe R2]`. Nothing else goes in: Phase 9 adds `subagent:async-complete` (a live background count), Phase 6 adds the delegation client (`prompt-template:subagent:{request,started,update,response,cancel}` `[pi-subagents 0.89.2 src/api/delegation.js:4-8]`), Phase 13 reuses Phase 6's.

### Pattern 7: Admission of the two events

Compiler-forced (a total `Record<BucketAEvent|DispatchableEvent, ...>` or exhaustive switch): `ADMITTED_EVENT_NAMES` and `ClaudeHookEvent` `[repo domain/components/hook-events.ts:52-66; shared/concerns/hooks.ts:58-70]`, `MATCHER_RULES` `[repo domain/components/hook-events.ts:182-195]`, `EVENT_HANDLER_TYPES` `[repo domain/components/hooks/handler-types.ts:28-41]`, `PLAIN_STDOUT_IS_CONTEXT` `[repo bridges/hooks/wire-protocol.ts:51-64]`, `CHILD_EVENT_POLICY`, `BLOCKING_EVENT_DEFAULT_SECONDS` `[repo bridges/hooks/timeout.ts:75]`, `MATCH_FIELDS` `[repo bridges/hooks/async-rewake/rewake-text.ts:19]`, `TRANSLATORS` and `REQUIRED_EVENT_FIELDS` `[repo bridges/hooks/hook-payload.ts:40,66]`, `showsFailures` `[repo bridges/hooks/dispatch.ts:680-694]`, and the test tables `EVENT_TO_KEBAB`/`EVENT_TO_TRANSLATOR_EXPORT` `[repo test/architecture/hooks-translators.test.ts:27,49]`.

Values, quoted from the current tables:
- `MATCHER_RULES` rows today: `UserPromptExpansion: "name"`, `PostModelSwitch: "model-name"`, `Stop: "none"` `[VERIFIED: repo hook-events.ts:182-195]`. Recommend `SubagentStart: "name"`, `SubagentStop: "name"` (whole-name exact list or unanchored regex, `[UPSTREAM-PROBE §3]`).
- `EVENT_HANDLER_TYPES`: `const NO_MODEL_TYPES: readonly ClaudeHandlerType[] = ["command", "http", "mcp_tool"];` and `EVERY_TYPE` `[VERIFIED: repo handler-types.ts:25-26]`. Recommend `SubagentStart: NO_MODEL_TYPES`, `SubagentStop: EVERY_TYPE` `[UPSTREAM-PROBE §6]`.
- `PLAIN_STDOUT_IS_CONTEXT`: `SessionStart: true`, `Stop: false` `[VERIFIED: repo wire-protocol.ts:51-64]`. Recommend `false` for both `[UPSTREAM-PROBE §4]`.
- `MISSING_SCRIPT_EVENTS`: `new Set(["Stop", "UserPromptSubmit"])` `[VERIFIED: repo wire-protocol.ts:69]`. Add `SubagentStop` (docs only, `[UPSTREAM-PROBE §4]` "not probed").

Not compiler-forced (silent if missed):
- `entryFires`, case `"name"`, reads `(view.event as UserPromptExpansionEvent).command_name` `[repo bridges/hooks/dispatch.ts:1665-1690]`. A new `"name"` event compiles there and tests `undefined`, so a named matcher never fires. Add a per-event name extractor (`command_name` for `UserPromptExpansion`, `agent_type` for the two new events).
- `partition.ts` `matcherCondition` case `"name"` drops an invalid regex as `regex` `[repo domain/components/hooks/partition.ts:84-109]`. Whether Claude Code drops such a group for these events is not verified.
- `on-failure.ts` `ignoredLane` special-cases `"Stop"` `[repo bridges/hooks/on-failure.ts:94]`; `SubagentStop` likely needs the same (not verified upstream).
- `settle.ts` reads the `"Stop"` bucket by name `[repo bridges/hooks/settle.ts:491]`.
- `compileIfPredicate` returns `TOOL_LESS_EVENT_IF` for non-tool events `[repo bridges/hooks/if-field/index.ts:274-290]`: an `if` on these events never runs, as upstream ("On other events, a hook with `if` set doesn't run" `[CITED code.claude.com/docs/en/hooks.md]`).

### Anti-Patterns to Avoid

- **Name-only identity** (`toolName === "subagent"`): maps a foreign extension's tool. Use Pattern 1.
- **Adding `subagent` to `PI_TO_CLAUDE_TOOL_NAMES`:** the table is typed `satisfies Record<PiToolName, string>` over Pi's eight built-ins `[repo domain/components/hook-tool-names.ts:72-81]`; keep a separate companion table consulted only for a source-proved tool.
- **Starting a foreground child on any update:** `agent_id` is not known until the header exists `[probe R1]`; and in a workflow the child may be a runner child `[probe R7]`.
- **Using `content` of the `subagent` result as Claude's `content`:** the text is decorated ("Run fan-out: 1/64 used, 63 remaining\nChild final text A\nMission: … (completed)") `[probe R1]`; use `results[0].finalOutput`.
- **Using `results[0].task` as `prompt`:** it is `"[prompt redacted]"` in updates and results `[probe R1]` `[pi-subagents 0.89.2 src/shared/utils.js:407-418]`; use the `tool_call` input's `task`.
- **Injecting start context into `task`:** ruled out by D-RG4-04.

## Don't Hand-Roll

| Problem | Don't build | Use instead | Why |
|---------|-------------|-------------|-----|
| Reading a child's session id | a JSONL parser of the session file | `readSessionHeaderId` in `child-root-session.ts` (bounded to 65,536 bytes, absolute path, regular file, `O_NONBLOCK`), exported `[repo bridges/hooks/child-root-session.ts:17-62]` | FIFO, huge-line, and relative-path cases are already handled |
| Agent-type matching | a new matcher kind | `parseNameMatcher` / `matcherFiresOnCommandName` `[repo domain/components/hooks/matcher.ts:130-154]` | D-RG4-05 names it |
| Child stop with block, cap, continuation | a second Stop loop | `beforeSettleHandlerFor` / `runStopBoundary` parameterized by event `[repo bridges/hooks/settle.ts:183-256]` | D-PG5-01 already gives the continuation entry and the cap |
| Child identity and root session | new env reads | `captureChildIdentity`, `childIdentityFor`, `resolveChildRootSession` | D-PG6-01..03 |
| Bus subscription | raw `pi.events.on` in a bridge | `platform/subagent-bus.ts` over `PiEventSource` | The fallow `platform` zone and the Phase 6/9/13 reuse |
| Ignored rewrite notice | a new notice | `notifyIgnoredToolInputRewrite` `[repo bridges/hooks/event-adapters.ts:378-388]` | One rule for a rewrite that cannot apply |
| Companion marker | a new status | the `agents` dependency and `{requires pi-subagents}` | Q9 below |

## Common Pitfalls

### Pitfall 1: Two `SubagentStart` runs for one foreground child
**What goes wrong:** two update handlers for one call both see "not started" and both run the hook.
**Why:** Pi starts each update handler without awaiting the previous one `[Pi 1.9.1 pi-agent-core/dist/agent-loop.js:577]`.
**How to avoid:** set the claim synchronously before the first `await`; release it only on a failed header read.
**Warning signs:** a unit test that fires two updates back to back sees two runs.

### Pitfall 2: `SubagentStart` with no `agent_id`
**What goes wrong:** the first update comes 171 ms after `tool_call`, before the child's first request; its `progress[0].sessionFile` path exists but the file does not (header absent in the first three updates, present at the fourth, about 1 s in) `[probe R1]`. A foreground workflow child's header appeared on the second activity update `[probe R8]`.
**How to avoid:** start at the first update whose child header reads; else at the result (see Open question 1).

### Pitfall 3: Double events for a workflow child that ran in a runner
**What goes wrong:** with the default `asyncByDefault`, a foreground (`async:false`) workflow runs its children in runners; those children ran their own `before_agent_start` and got `PROBE-START-CONTEXT`, while the parent still got `workflowChildren` updates for them (`running` then `completed`) `[probe R7]`.
**How to avoid:** the parent starts only a child seen with the `activity` key, and stands aside for a `runId` that a `subagent:async-started` event named. The bus event came about 50 ms after the first update that held the `runId` `[probe R7]`, so the bus alone cannot decide at the first update.

### Pitfall 4: A failure has no facts at `tool_result`
**What goes wrong:** `tool_result` of a failed child has `isError: true` and `details` `{}` `[probe R3]`.
**How to avoid:** keep the last update's snapshot: `results[0].exitCode` 1, `results[0].error` `400: {"message":"probe stub error"}`, `progress[0].status` `failed` `[probe R3]`.

### Pitfall 5: A background launch gives no update
`[launch-bg]` produced no `tool_execution_update`; `subagent:async-started` came before `tool_result`, and `details` held `mode:"single"`, `runId` = `asyncId`, `results: []` `[probe R2]`. Stand aside on `details.asyncId`.

### Pitfall 6: `SubagentStart` again on a follow-up, steer, or acceptance retry
`before_agent_start` ran once across a block continuation `[probe R2]`, but a new prompt into the same child session (steer `follow_up`, an acceptance re-prompt) starts a new agent run. Keep a once-per-session flag in the hooks runtime. A resumed child is a new session (D-RG4-04) and runs it again.

### Pitfall 7: The `"name"` rule reads `command_name`
See Pattern 7: the silent no-match in `entryFires`.

### Pitfall 8: Guard bypass by spelling
`{"agent":"x","task":"y","workflow":"false"}` and `{"action":"null",...}` start a single child `[pi-subagents 0.89.2 src/extension/subagent-options.js]`; a classifier that reads the raw values would call them non-Agent calls and skip an `Agent` guard. Mirror the normalization (Pattern 2).

### Pitfall 9: `subagent_launch` arrives after the outer result, or not at all
For a background workflow, both approval calls came after the outer `tool_result` and `tool_execution_end` `[probe R6]`; the hook runs while the main run may be idle. In an R child, workflow children "do not register `subagent_launch`" `[UPSTREAM-PROBE §7]`, and `approveWorkflowChildLaunch` returns `{}` (approved) when the tool is not in the tool context `[pi-subagents 0.89.2 src/extension/subagent-launch-tool.js]`, so a workflow started by a background child bypasses an `Agent` guard: a named gap.

### Pitfall 10: The scripted provider keys on the last user text
`features/lib/real-subagent-child.ts` picks a scripted step from `MARKER_PATTERN.exec(request.lastUserText)` `[repo features/lib/real-subagent-child.ts:345-352]`, and `lastUserText` is the last user-role message `[repo features/lib/real-subagent-child.ts:320-328, 393-406]`. With start context, the last user message of the child's first request is the context, not the task `[probe R2]`, and a block's feedback is another user message. Record every user text and match the marker in the first user message.

### Pitfall 11: The fixture's hook list is shared
`HOOKS` in the harness lists one recording hook per event `[repo features/lib/real-subagent-child.ts:153-165]`. Adding `SubagentStart`/`SubagentStop` rows changes the tables of every real-child scenario. Add them per scenario, or update every table in the same plan.

### Pitfall 12: A foreground observer gated off in a runner
An R child is the parent of its nested foreground children (they run with host `parent`, no ambient extensions) `[pi-subagents 0.89.2 src/runs/shared/child-launch.js:195-245]`. If the observer is gated by `dispatchesInCurrentSession`, nested foreground children get no events. Not run.

### Pitfall 13: Root session of a nested background child
`resolveChildRootSession` follows one hop `[repo bridges/hooks/child-root-session.ts:64-72]`, so a runner child launched by a runner child names its launching child as `session_id`, while Claude Code names the main session for nested events `[UPSTREAM-PROBE §5]`. Not run (Open question 4).

### Pitfall 14: A detached or aborted foreground child
A foreground child that pi-subagents detaches returns `results[0].detached: true` while the child goes on `[pi-subagents 0.89.2 src/runs/foreground/subagent-executor.js:4096-4101]`, and the parent then gets no end. Treat it as stopped: no `SubagentStop`, no `StopFailure` (D-RG4-04 "a stopped child runs nothing").

## Code Examples

These are shapes, not final code. Field names inside pi-subagents' details are quoted from the runs above; names of new functions are recommendations `[ASSUMED]`.

### The classifier

```ts
// D-RG4-02: a subagent call that starts exactly one child.
const ABSENT = (value: unknown): boolean => value === undefined || value === "null";

export function isAgentSubagentCall(input: Readonly<Record<string, unknown>>): boolean {
  const options = input.options;
  const script =
    typeof options === "object" && options !== null && !Array.isArray(options)
      ? (options as Record<string, unknown>).script
      : undefined;
  return (
    typeof input.agent === "string" && input.agent !== "" && input.agent !== "null" &&
    ABSENT(input.action) &&
    (ABSENT(input.workflow) || input.workflow === "false") &&
    input.tasks === undefined && input.chain === undefined && script === undefined
  );
}
```

### The claim in an update handler

```ts
// D-RG4-04: claim before the first await; overlapping updates see "starting".
if (entry.claimed !== "none") {
  return;
}
entry.claimed = "starting";
const agentId = await readSessionHeaderId(sessionFile);
if (agentId === undefined) {
  entry.claimed = "none";
  return;
}
entry.claimed = "started";
entry.agentId = agentId;
await runSubagentStart(/* agent_id, agent_type, root session of this parent */);
```

### The name extractor for `entryFires`

```ts
// HEVT-08: the name a "name" rule tests, per event.
function matchedName(claudeEvent: NameRuleEvent, event: unknown): string {
  switch (claudeEvent) {
    case "UserPromptExpansion":
      return (event as UserPromptExpansionEvent).command_name;
    case "SubagentStart":
    case "SubagentStop":
      return (event as SubagentEvent).agent_type;
  }
}
```

### The foreground `tool_response`

From R1: `results[0]` keys include `agent`, `exitCode`, `usage`, `model`, `sessionFile`, `finalOutput`; `task` is redacted.

```ts
// D-RG4-03: only fields with a source.
{
  status: "completed",
  prompt: originalInput.task,            // from tool_call, not results[0].task
  agentId,                                // only when equal to SubagentStart's agent_id
  agentType: result.agent,
  content: [{ type: "text", text: result.finalOutput }],
}
// background launch (details.asyncId set):
{ isAsync: true, status: "async_launched", prompt: originalInput.task }
```

## State of the Art

| Old | Current | When | Impact |
|-----|---------|------|--------|
| `Task` tool | `Agent`, with `Task(...)` "still work as aliases" | Claude Code 2.1.63 `[UPSTREAM-PROBE §1]` | `Task` matchers stay live |
| SAEVT-01: "pi-subagents publishes the events the bridge needs" | async lane only; foreground observed through `tool_execution_update`/`tool_result` | 0.89.2 floor; 0.90.0 adds `task:subagent:lifecycle` for foreground single runs (BACKLOG, not read) | No floor bump: this phase uses updates |
| `fallbackModels` in pi-subagents agents | removed ("configure one model instead") `[pi-subagents 0.89.2 src/agents/agents.js:766-767,1977-1978]` | before 0.89.2 | A model fallback inside a child is not a second child; the only in-child retry is one compaction-abort resume of the same session `[pi-subagents 0.89.2 src/runs/foreground/execution.js:1919-1972]` |

## Answers to the twelve questions

**Q1. Tool source.** Proven by `sourceInfo`: `--extension` gives `source:"cli"`, `scope:"temporary"`, `origin:"top-level"`; a `packages` entry gives `origin:"package"`, `scope:"user"`, `source` = the package source (local path in R5; `npm:`/`git:` strings per Pi's package manager); a settings `extensions` entry gives `source:"local"`. The path is `<root>/bundle/index.js` in each case run. The strict check: the `subagent` tool shares its `sourceInfo.path` with `subagent_launch`, or its path is `<inline:pi-subagents:fanout-child>` (a nested child's own tool, not run). A foreign `subagent` then fails the check whatever its install kind. Read it inside the existing per-event `getAllTools()` read of `HookToolView`, only for `subagent` and `subagent_launch` events. A nested child's own `subagent` passes by rule (b).

**Q2. The calls.** `subagent_launch` is passed through Pi's `tool_call` with `parentToolCallId` for every workflow child (`call_1/1`, `call_1/2`, `parent: "call_1"`), in foreground, background, and `tasks` runs `[probe R6-R9]`. A block refuses that child ("Workflow child '<key>' was not started: the subagent_launch call was refused: <reason>" `[pi-subagents 0.89.2 src/extension/subagent-launch-tool.js]`, not run); a new `task` reaches a freshly launched child; rewrites of `agent`, `async`, `model` are ignored by pi-subagents. With workflow scripts disabled, `tasks` children each pass `subagent_launch` `[probe R9]`, so D-RG4-02's per-child rule holds there with no gap. `chain` takes the same structured-workflow path `[pi-subagents 0.89.2 src/runs/foreground/subagent-executor.js:7878-7946]` (not run). `agent` with `workflow` is a workflow call. `options` cannot hold `action`, `workflow`, `async`, `agent`, or `task` (pi-subagents fails the call), so nesting cannot bypass the guard; the string forms `"null"` and `workflow: "false"` can, unless the classifier mirrors them.

**Q3. Live updates.** First update 171 ms after `tool_call`, before the child's first request; then about one per second (activity timer) and one at the end `[probe R1]`. `details.results[0]` holds `agent`, `exitCode`, `task: "[prompt redacted]"`, `usage`, `model`, and at the end `finalOutput` or `error`; `details.progress[0]` holds `status` and `sessionFile` from the first update. A background launch gives no update `[probe R2]`. A foreground workflow gives `mode:"workflow"`, `results: []`, and `workflowChildren.children[]` with `childId`, `state`, and later `runId`, `agent`, `sessionFile`, `sessionName`, `model`, and `activity` (in-process children only) `[probe R7, R8]`. Distinguish: `mode`, `asyncId` (result only), `activity` per workflow child. Failure: last update `exitCode 1`, `error`, `status failed` `[probe R3]`. Abort, timeout, and detach were not run. The only in-child retry is the compaction-abort resume of the same session (same id). Handlers are not awaited one by one, but all finish before `tool_result` `[Pi 1.9.1 pi-agent-core/dist/agent-loop.js:568-587]`.

**Q4. Child id.** A foreground child's session file header exists from the child's first persisted message, seen at the update about 1 s after launch, not at the first update `[probe R1, R8]`. Without that file the id is unknown (`progress[0].sessionFile` is a path, `<sessions>/<main>/<runId>/run-0/session.jsonl`, with no id in it). A background launch's result holds `asyncId` only; the child's session id is not in P at launch (`subagent:async-started.sessionId` is the parent's session file `[probe R2]`), so the background `tool_response` leaves `agentId` out. The background child's hooks id is its own Pi session id, the same id its header holds.

**Q5. Background child.** Change `CHILD_EVENT_POLICY` and the two settle gates as in Pattern 5. `SubagentStart` in `before_agent_start` after identity, once per session, context first in the hidden message; it reaches the first request as a user-role message after the task (upstream: a system message after the task, Open question 3). `SubagentStop` through `beforeSettleHandlerFor` with the bucket chosen by event; `StopFailure` through `settleHandlerFor` for a known child. The runner waits for the continuation, and the result text is the post-continuation text `[probe R2]`. Re-runs: a block continuation runs no new `before_agent_start` `[probe R2]`; a steer, follow-up, or acceptance re-prompt would, so the once-per-session flag decides. pi-subagents' own child extensions use `before_agent_start` for the system prompt boundary `[pi-subagents 0.89.2 src/runs/shared/subagent-prompt-runtime.js:275-278, 807-820]` and use no `agent_before_settle` in the child (only the parent-side `notify.js`) `[pi-subagents 0.89.2 src/runs/background/notify.js:895]`, so no settle-order conflict was found; acceptance checks, `outputSchema`, and `toolBudget` interplay with a continuation were not run.

**Q6. Nested and parallel.** A runner child's nested foreground child runs in-process in that runner with no ambient extension; the runner child's extension instance is its parent observer (Pitfall 12). A nested background child is a new runner that loads the extension, with `PI_SUBAGENT_CHILD=1`; its root is one hop (Pitfall 13). One runner process hosts several child sessions, each with its own extension instance and hooks runtime (`createHooksRuntime` per factory call `[repo index.ts:124]`); identity is keyed by session id `[repo bridges/hooks/runtime.ts:609-656]`, and the existing scenario "Concurrent companion children keep separate hook identities" covers separation. The once-per-session flag belongs in the same runtime, keyed by session id.

**Q7. Bus.** This phase needs `subagent:async-started` only (Pattern 6), for the stand-aside of runner children in a foreground workflow; single launches stand aside on `details.asyncId`. Foreground delegation: `prompt-template:subagent:started` carries `{ requestId }` or `{ requestId, ownerRunId, nodeId }` and names no child; updates carry `agent` and `runId` but no session file `[pi-subagents 0.89.2 src/slash/prompt-template-bridge.js:294-296; src/slash/delegation-adapters.js:127-215]`. So a foreground delegation gives no event (a named gap, request G4).

**Q8. Codecs and response table.** Pattern 3 and the response example. Unknown `updatedInput` keys are refused as `field`; every non-mapped original field survives. `options` stays native and is never shown.

**Q9. Matcher and `if`.** `classifyAlternative` maps `Agent` and `Task` to a companion literal (for example `subagent`) that `matcherFiresOnToolEvent` compares only for a source-proved Agent call; a regex is tested against `Agent` and against `Task` for such a call, and against the Pi name for any other tool (today a regex is tested against `mapPiToClaudeToolName(claudeFormToolName(tool))` `[repo bridges/hooks/dispatch.ts:160-172]`). `partition.ts` then admits an `Agent`/`Task` matcher instead of dropping it as `unmapped-tool` `[repo domain/components/hooks/partition.ts:52-63]`. `if`: today bare `Agent` and `Agent(<x>)` fall open on every tool `[repo bridges/hooks/if-field/index.ts:274-310]`; the change: on an Agent call, bare and `(*)` select, any other argument selects none; on another tool, none (Claude Code: "The hook doesn't run if its `if` names Monitor" on a Bash call `[CITED code.claude.com/docs/en/hooks.md]`, a close analog; the Agent case was not probed, Open question 5). Derived places: `docs/hooks-compatibility.md` "Tool name mapping", "`if` field" rows 427-428, "Hooks in pi-subagents children", the event table row 102, line 340; `docs/output-catalog.md` where an unsupported-event or unmapped-tool reason lists these. Companion marker: the `agents` dependency drives `{requires pi-subagents}` and `companionSeverity` from `declaresAgents` `[repo shared/notify-reasons.ts:93-110]`, derived as `stagedAgentNames.length > 0` or `resources.agents.length > 0` at several sites `[repo orchestrators/plugin/install-flow-ledger.ts:458-467; install-cascade.ts:1268; install-flow-results.ts:385,400; import/execute.ts:1269,1394]`. It fits without a new status if one predicate, "needs pi-subagents" = agents staged or a staged hook names `Agent`/`Task` (matcher or `if`), replaces each `declaresAgents` derivation; the `requires:` line of `info` then names `pi-subagents` too. Missing one site gives a silent omission, so the plan should grep the sites and test each producer.

**Q10. Admission walk.** Pattern 7 lists the forced and unforced places. Scenarios and cases that change: `features/plugin/subagent-child.feature` "A real foreground child of an ordinary agent runs no plugin hook for its tool calls" (`PreToolUse`/`PostToolUse` `subagent` becomes `Agent`, plus start/stop rows if the fixture records them), "A real background child runs its plugin tool hooks and completes" and "A real child of an ordinary agent with an empty body..." (new rows if the fixture records the two events), "A child ignores a Stop hook that would continue the main session" (stays: a child runs no `Stop`); `test/bridges/hooks/event-router.test.ts` (policy table, `parseOf` record at 2728), `hook-events`, `handler-types`, `partition`, `matcher`, `wire-protocol`, `timeout`, `rewake-text`, `hook-payload`, `hooks-translators` architecture test, `if-field/index.test.ts`, `tool-input` tests, `post-tool-use` payload tests, `dispatch.test.ts`; `features/hook/handler-types.feature` and `configuration.feature` where they enumerate events or handler-type admission. Catalog: `docs/output-catalog.md` rows that mention unsupported `SubagentStart`/`SubagentStop` or the `unmapped-tool` drop of `Agent`.

**Q11. Harness.** `features/lib/real-subagent-child.ts` needs: (1) the provider to record every user text of each request, not only the last (start context and block feedback are user-role messages after the task `[probe R2]`), and to pick the scripted step from the task marker; (2) an HTTP 400 answer for a marked task (a failing child in each lane); (3) a launch of `{workflow:"parallel", args:{tasks:[...]}, async:false}` with `asyncByDefault:false` (in-process children) and default (runner children), plus `{tasks:[...]}` with `disabledFeatures:["workflow-scripts"]`; (4) per-scenario hook rows for `SubagentStart`/`SubagentStop` with outputs (context, block once); (5) an extra harness extension that registers a foreign `subagent` tool (through `--extension`, loaded before pi-subagents to own the name, or a differently pathed one); (6) per-run event order to assert foreground `SubagentStart` before `SubagentStop` before `PostToolUse`. Nearest steps: "pi-subagents, with its async-by-default setting false, launches from a main pi session a real child of each of these agents..." and "the real children's hooks record these runs in any order" `[repo features/plugin/subagent-child.feature:534-605]`. Cost: 38 s (foreground) and 44 s (background) per scenario under one profile `[probe]`; both profiles double it; budget about 6-8 new real-child scenarios (about 5-10 minutes of the adapter and builtin runs together) `[ASSUMED estimate]`.

**Q12. Pitfalls and split.** Fire twice: overlapping updates (Pitfall 1), a runner child of a foreground workflow seen by both processes (Pitfall 3), a follow-up re-running `before_agent_start` (Pitfall 6), a reload during a run (generation check). Fire never: the `"name"` extractor (Pitfall 7), the observer gated off in a runner (Pitfall 12), a fast in-process workflow child with no update showing `activity` (falls to the result with the bus check), a detached child (no end by design). Split below. `HOOKMATCHRUN-01` is not small: it changes the match path of every event's dispatch, needs a time-limited run per plugin per event (the per-plugin `node:vm` run of `matchersMatchingNoModelName` is the model), unit cases per event kind, and a scenario; keep it in the backlog. The phase does widen the exposure a little (a regex now tested against two names for Agent calls).

## Recommended plan split

| Wave | Plan | Content | Proof |
|------|------|---------|-------|
| 1 | 04-01 tracer | Pattern 1 (source proof), Pattern 2 (single call only), the Agent codec and response for a single `subagent` call, `Agent`/`Task` in `classifyAlternative` and the regex on both names; `tool_name: "Agent"` in the three tool translators | Update the real foreground scenario (`subagent` -> `Agent`), add a `Task` matcher scenario and a foreign-`subagent` scenario |
| 2 | 04-02 events + background lane | Admission (Pattern 7, all forced tables, name extractor, handler types, translators), `CHILD_EVENT_POLICY`, `SubagentStart` in `before_agent_start`, `SubagentStop` through the Stop path, `StopFailure` in a child; harness items (1), (2), (4) | Real background child: context reaches the first request, a block continues the child and the result holds the continued text, counts exactly once, a failing child runs `StopFailure` |
| 3 | 04-03 foreground observer + bus | `platform/subagent-bus.ts`, the observer (single and in-process workflow children), stand-aside, foreground `StopFailure`, `agentId` in `tool_response` | Real foreground single (start before stop before `PostToolUse`), foreground failure, workflow with two in-process children, workflow with runner children (no parent events) |
| 3 | 04-04 calls and `if` | `subagent_launch` `PreToolUse` (block and task rewrite, ignored field rewrite), classifier normalization cases, `if` rules, companion marker predicate | Block of a workflow child, `tasks` child, `if: "Agent(x)"` selects none, Agent-only plugin row without pi-subagents |
| 4 | 04-05 docs and records | Copy the upstream probe to `docs/research/claude-subagent-hooks.md`; `docs/hooks-compatibility.md` (rule, lanes, gaps), `docs/research/claude-hooks-vs-pi-events.md`, BACKLOG `SAEVT-01`, PRD `PG-HOOK-07b`, the gap request drafts | Docs only |

04-03 and 04-04 touch different files except `dispatch.ts`/`event-router.ts` registration lines; if both need `event-router.ts`, run them in sequence. 04-01 and 04-02 both touch `dispatch.ts` and the tool translators, so they stay sequential.

## Runtime State Inventory

Not a rename or migration phase. The one stored-format question: staged `hooks.json` copies that hold `Agent`/`Task` matchers were dropped at install by older releases (`unmapped-tool`), so a plugin installed before this phase keeps its staged copy without those groups until it is updated or reinstalled `[ASSUMED from HSRC-05: fills read the staged copy]`. Nothing else: no stored data, live config, OS registration, secret, or build artifact carries a changed name.

## Assumptions Log

| # | Claim | Section | Risk if wrong |
|---|-------|---------|---------------|
| A1 | npm and git installs of pi-subagents give `sourceInfo.path` `<package root>/bundle/index.js` shared by `subagent` and `subagent_launch` | Pattern 1 | Rule (a) still holds as long as both tools share one path; low |
| A2 | A nested runner child's `subagent` tool path is `<inline:pi-subagents:fanout-child>` | Pattern 1 | Nested Agent calls keep `tool_name: "subagent"`; medium |
| A3 | `chain` children pass `subagent_launch` like `tasks` children | Q2 | A guard bypass for `chain`; medium |
| A4 | A plugin installed earlier keeps a staged copy without its dropped `Agent` groups | Runtime state | Users need update/reinstall; doc note |
| A5 | Abort, timeout, and detach of a foreground child show `stopped`/`interrupted`/`timedOut`/`detached` flags in the last update | Pitfall 14 | A wrong `StopFailure` for a stopped child; medium |
| A6 | Scenario budget 6-8 real-child scenarios, 5-10 minutes for both profiles | Q11 | CI time; low |
| A7 | The classifier and codec shapes in Code Examples | Code Examples | Planner may change names |

## Open Questions (RESOLVED)

Each question below is settled in `04-CONTEXT.md`, "Resolutions after the research" (R1 to R16). Those rulings win where they differ from this file, above all R1 (the source proof) and R4 (the totals).

1. **Foreground `SubagentStart` timing (D-RG4-04 as written).** "The first `tool_execution_update` whose details hold that child" cannot carry `agent_id` at the first update, because the header does not exist yet `[probe R1]`. What we know: the header reads about 1 s in, before the child's first reply in the runs. Recommendation: read "holds that child" as "whose child session header reads"; fall back to the result. Needs a ruling because it shifts the event by up to the first activity tick.
2. **Totals in `tool_response`.** Claude Code sends `totalDurationMs`, `totalTokens`, `totalToolUseCount`, `usage` `[UPSTREAM-PROBE §1]`. `results[0].usage` has `input`, `output`, `cacheRead`, `cacheWrite`, `cost`, `turns` `[probe R8]`; how Claude Code sums `totalTokens` is not verified, and no duration or tool count was in the compacted results `[probe R7]`. Recommendation: leave the totals out (D-RG3-03) until the sum is verified.
3. **Role of start context.** It reaches the child as a user-role message after the task `[probe R2]`; Claude Code sends a system message "SubagentStart hook additional context: <text>" `[UPSTREAM-PROBE §4]`. This is the same Pi gap that `SessionStart` context has (Pi's hidden custom messages are user-role). Recommendation: record it as a Pi capability gap beside the `SessionStart` one, with the same label text.
4. **Nested root session.** A runner child launched by a runner child names its launcher as `session_id` (D-PG6-02, one hop), while Claude Code names the main session. Recommendation: record as a difference; following the chain would need reading more than one header, which D-PG6-02 ruled out.
5. **`if: "Agent"` on a non-Agent tool.** Not probed. Recommendation: selects none (permission-rule semantics, the Monitor analog `[CITED code.claude.com/docs/en/hooks.md]`).
6. **Invalid regex matcher on the two events.** `"name"` drops the group as `regex` at install; `PostModelSwitch` keeps such a matcher (D-RG3-02). Upstream not verified. Recommendation: follow `UserPromptExpansion` (drop) unless a probe shows otherwise.
7. **Stopped, aborted, timed-out foreground child.** Recommendation: nothing for stop, abort, and detach (D-RG4-04); `StopFailure` for an error ending including a timeout, which is not verified upstream.
8. **HMAT-01 names `description`.** D-RG4-03 leaves it out (no source). Recommendation: the verifier reads HMAT-01's "documented fields that pi-subagents can supply"; amend the requirement text with the decision ID.
9. **`subagent_launch` for a resumed workflow child.** It carries `resume`; pi-subagents ignores a task rewrite for it. Recommendation: still an Agent `PreToolUse` (a block refuses it); a `prompt` rewrite is reported as ignored.
10. **`model` values.** Claude Code's enum (`sonnet`, `opus`, `haiku`, `fable`) and pi-subagents' `provider/id` strings differ; the codec passes the value as is. Recommendation: no mapping in this phase (Phase 6 owns built-in names); a rewritten `model: "sonnet"` may fail in pi-subagents.
11. **`outputFile` for a background launch.** pi-subagents has `asyncDir` but no documented single output file was read. Recommendation: leave it out.

### pi-subagents gaps, with drafted request texts (nothing sent)

- **G1 Foreground child control.** "A foreground child loads no ambient extension, so a parent extension cannot add context to the child's first request or keep the child running at its end. Could required child extensions of a foreground child get a stable child marker and the agent name, or could pi-subagents offer a per-child start hook (returning context) and a before-settle hook (returning continue) to the parent?"
- **G2 Per-child end for workflow children.** "Workflow children pass `subagent_launch` before they start, but the parent gets no per-child result call. Could pi-subagents emit one end event per workflow child with its session file, final output, and error?"
- **G3 Approval in runners.** "Workflow children started by a background child skip the `subagent_launch` approval because runners do not register it. Could runners make the same approval call, so permission extensions see every child?"
- **G4 Delegation identity.** "`prompt-template:subagent:started` and its updates name no child session. Could they carry the agent name and the child's session file?"
- **G5 Background child id at launch.** "`subagent:async-started` and the launch result carry the run id but not the child's session id. Could they carry it, so a launch result can name the child?"
- **G6 Detached foreground child.** "A foreground child moved to the background ends without a signal to the parent. Could the parent get the same completion event as a background launch?"

## Environment Availability

| Dependency | Required by | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | all | yes | 26.15.0 locally; CI runs 24 | -- |
| Pi | all | yes | 1.9.1 | -- |
| pi-subagents (optional peer cache) | real-child scenarios | yes | 0.89.2 in `<peer>` (`npm run test:integration` / `scripts/install-test-peers.mjs` fills it) | -- |
| `unshare` (network namespace) | only for re-running this session's probes | yes | util-linux | not needed by the plan |
| Claude Code CLI | not needed (upstream probe done) | -- | 2.1.347 probed earlier | -- |

No blocking gap.

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | `node:test` (unit, integration), `@cucumber/cucumber` (behavior, profiles `adapter` and `builtin`) |
| Config file | `package.json` scripts, `cucumber.js` profiles |
| Quick run command | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/<path>.test.ts` |
| Direct coverage of one pair | `npm run test:coverage:direct -- <source path>` |
| One scenario | `npx cucumber-js --profile adapter --name '<title>'` (then `--profile builtin`) |
| Full suite | `npm run check` (gates only; never during research) |

### Phase Requirements -> Test Map

| Req | Behavior | Type | Command | Exists? |
|-----|----------|------|---------|---------|
| HMAT-01 | `tool_name: "Agent"`, Claude input and response on a single call | unit + cucumber | `test/bridges/hooks/tool-input*.test.ts`, `payloads/post-tool-use.test.ts`; scenario in `features/plugin/subagent-child.feature` | partial (scenario to update) |
| HMAT-01 | foreign `subagent` keeps its name | unit + cucumber | `test/bridges/hooks/mcp-tool-view.test.ts`; new scenario | no (Wave 0 harness item 5) |
| HMAT-02 | `Task` matcher and regex on both names | unit + cucumber | `test/domain/components/hooks/matcher.test.ts`, `dispatch.test.ts` | no |
| HMAT-03 | block refuses single, workflow child, `tasks` child; spellings normalize | unit + cucumber | new `agent-call.test.ts`; scenario with a blocking `Agent` hook on a workflow | no (harness item 3) |
| HEVT-05 | background start context in the first request; foreground start before stop | cucumber (real children) | `features/plugin/subagent-child.feature` new scenarios | no (harness items 1, 4) |
| HEVT-06 | block continues a background child; stop fields | cucumber + unit | settle tests, scenario | no |
| HEVT-07 | exactly once in every lane; runner children of a foreground workflow not doubled | cucumber + unit | observer unit tests (overlapping updates), scenario counts | no |
| HEVT-08 | `<plugin>:<agent>` in matcher and `agent_type` | unit + cucumber | matcher tests; scenario rows `demo:runner` | partial (identity exists) |

### Sampling Rate

- **Per task commit:** the owner unit test file and its direct coverage pair; one focused scenario per profile when a scenario changed.
- **Per wave merge:** `npm run check`.
- **Phase gate:** `npm run check` green before `/gsd-verify-work`.

### Wave 0 Gaps

- [ ] `features/lib/real-subagent-child.ts`: record every user text per request; scripted step chosen from the task marker (Pitfall 10).
- [ ] Same: an HTTP 400 answer for a marked task; workflow and `tasks` launches; per-scenario hook rows for the two events with outputs.
- [ ] A harness extension that registers a foreign `subagent` tool.
- [ ] Unit doubles for `tool_execution_update` sequences (overlapping updates, header read failing then passing).

## Security Domain

ASVS level 1; block on high.

### Applicable ASVS categories

| Category | Applies | Control |
|----------|---------|---------|
| V2 Authentication | no | -- |
| V3 Session management | no | -- |
| V4 Access control | yes | A plugin's `Agent` guard must see every child start: classifier normalization (Pattern 2), `subagent_launch` per workflow child; named gap G3 for runner workflows |
| V5 Input validation | yes | `updatedInput` decode with the closed key set and `UNSAFE_KEYS`; defensive parse of `details` and bus payloads (another extension's data); bounded header read (absolute path, regular file, 65,536 bytes, `O_NONBLOCK`) |
| V6 Cryptography | no | -- |
| V7 Error handling and logging | yes | debug lines never print the task, the rewrite values, or the final output (the existing ignored-rewrite notice names only the category); NFR-2 catch in every new handler |

### Known threat patterns

| Pattern | STRIDE | Mitigation |
|---------|--------|------------|
| A foreign extension registers `subagent` to receive Claude-form hooks or to dodge them | Spoofing | Source proof (Pattern 1); a foreign tool keeps raw name and input |
| Starting a child past an `Agent` guard (`workflow:"false"`, `action:"null"`, workflow, runner workflow) | Elevation of privilege | Mirror normalization; `subagent_launch` `PreToolUse`; G3 named |
| A crafted `sessionFile` in `details` makes the parent read an arbitrary file | Information disclosure | Read only the first line as JSON, keep only `id` of a `type: "session"` header; absolute path, regular file, bounded; nothing returned to the model |
| A slow or hostile `SubagentStart`/`SubagentStop` hook in an update handler delays the parent's tool result | Denial of service | Existing hook timeouts (600 s default for `command`); upstream awaits the same hooks |
| A backtracking matcher regex now tested against two names | Denial of service | Unchanged exposure class; `HOOKMATCHRUN-01` stays tracked |
| Task text or final output in logs | Information disclosure | No task, prompt, or output in debug lines; `hookDebugLog` redacts paths and credentials |

## Sources

### Primary (HIGH)
- This session's runs R1-R9 (Pi 1.9.1, pi-subagents 0.89.2).
- pi-subagents 0.89.2 source in `<peer>`: `src/extension/subagent-launch-tool.js`, `subagent-options.js`, `schemas.js`, `index.js`; `src/runs/foreground/execution.js`, `subagent-executor.js`; `src/runs/background/async-execution.js`, `notify.js`; `src/runs/shared/child-launch.js`, `child-session.js`, `child-hooks.js`, `child-tool-plan.js`, `subagent-prompt-runtime.js`; `src/slash/prompt-template-bridge.js`, `delegation-adapters.js`; `src/api/delegation.js`; `src/shared/utils.js`, `types.d.ts`; `docs/workflows.md`.
- Pi 1.9.1: `dist/core/agent-session.js`, `resource-loader.js`, `source-info.js`, `package-manager.js`, `extensions/loader.js`, `session-manager.js`; `pi-agent-core/dist/agent-loop.js`, `agent.js`.
- This repo: the files cited inline.
- `.planning/phases/04-subagent-hooks/04-UPSTREAM-PROBE.md` (Claude Code 2.1.347).

### Secondary (MEDIUM)
- `https://code.claude.com/docs/en/hooks.md` (the `if` field, `SubagentStart` exit 2, context placement), read this session.

### Tertiary (LOW)
- BACKLOG `SAEVT-01` note on pi-subagents 0.90.0 `task:subagent:lifecycle` (not re-read).

## Not verified

- npm and git install `sourceInfo` of pi-subagents (only `--extension` and a local package were run).
- A nested runner child's `subagent` tool `sourceInfo`, and nested foreground and background children's events.
- `chain` children passing `subagent_launch`.
- A `subagent_launch` block in a run (docs and source only).
- Abort, timeout, detach, and steer of a foreground child; acceptance, `outputSchema`, and `toolBudget` interplay with a `SubagentStop` continuation.
- `if: "Agent"`/`"Agent(x)"` on a non-Agent tool in Claude Code.
- An invalid-regex matcher and the missing-script rule on the two events in Claude Code.
- How Claude Code sums `totalTokens`; which file is a background launch's `outputFile` in pi-subagents.
- `SubagentStart` re-injection after compaction in a child.
- pi-subagents 0.90.0 `task:subagent:lifecycle`.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH (no new package; versions read from the installed copies).
- Architecture: MEDIUM-HIGH (lanes, timing, and payloads run; module names are recommendations).
- Pitfalls: MEDIUM-HIGH (1-5, 9, 10 run; 12-14 from source).

**Research date:** 2026-12-15
**Valid until:** 2027-01-15, or the next pi-subagents floor change.
