# Phase 13: Agent Hooks - Upstream Probe

**Probed:** 2026-12-16, Claude Code 2.1.348 (the installed CLI, `claude --version`), Pi `@earendil-works/pi-coding-agent` 1.9.1 (the installed package), pi-subagents 0.89.2 (the copy in `node_modules/.cache/optional-peers/node_modules/pi-subagents`, the declared floor).
**Method:** `.agents/skills/claude-code-compat-research`. Tags:

- `[docs]`: `code.claude.com/docs/en/hooks.md` and `changelog.md`, downloaded 2026-12-16 (they describe 2.1.351). Line numbers are those of the downloaded `.md` files.
- `[binary-read]`: a string constant in the 2.1.348 binary (`strings` over `<claude-binary>`). No code is quoted.
- `[probe]`: a sandboxed run of the 2.1.348 binary, the rig of the 11 and 12 probes (`unshare -rnm`, `env -i`, a throwaway `HOME` and `CLAUDE_CONFIG_DIR`, a dummy API key, `ANTHROPIC_BASE_URL` at a local stub that logs every request body). The stub answers the main lane with one `Bash` call (`echo ran-tool`), then `Done.`, and answers a hook agent (found by its system prompt and tools) from a scripted list indexed by the agent's turn. The settings held the `agent` hook and a logging `command` hook on `PreToolUse`, `PostToolUse`, and `SubagentStart`. Runs: `areq` (the request), `aans1` (a `Bash` step then `ok: false`), `aans2` (text, no structured output), `aans3` (a `Bash` call every turn), `aans4` (`timeout: 2` and a 4 s answer), `aans5` (a `Write`, then a `Bash` command outside the allow rules). No request left the namespace, and no model request reached any account.
- `[pi-probe]`: a sandboxed Pi 1.9.1 run (the same namespace, `PI_OFFLINE=1`, a throwaway `PI_CODING_AGENT_DIR`, `--model faux/faux-r` from pi-ai's faux provider registered by the probe extension `<rig>/ext12.ts`, pi-subagents 0.89.2 by `-e`). At `session_start` the extension registers the runtime agent `pcm-hook-judge` (tools `read`, `grep`, `find`, `ls`); from `before_agent_start`, `tool_call`, `tool_result`, and `agent_before_settle` it emits a structured delegation request (`result: {kind: "structured", schema: {ok, reason}}`) and awaits the response. Runs: `d-print`, `d-json`, `d-rpc` (the child passed the object itself to `structured_output`), `d2-print` and `tui` (the child passed `{value: ...}`), `d3` (the child tries `bash`), `d-loop-t` (a child that calls `read` forever, `timeoutMs: 1500`), `d-loop-b` (the same, `toolBudget: {hard: 3}`), `bg` (a pi-subagents background child).
- `[pi-subagents 0.89.2 <file>:<lines>]`: read in the pi-subagents copy this session.
- `[repo <file>:<lines>]`: read with `git show 986b0e6c:<path>` this session, relative to `extensions/pi-claude-marketplace/` unless it starts with `.planning/`.

Paths: `<tmp>` is a probe tree, `<rig>` the probe rig, `<claude-binary>` the installed CLI, `<uuid>` an id.

## 1. Claude Code's child

`[probe]` areq, aans1 to aans5:

- One request per agent turn, `source=hook_agent` in the debug log, `Hooks: Starting agent query with 1 messages`.
- Model: as for prompt hooks; here the session model `claude-opus-4-6` (no `ANTHROPIC_DEFAULT_HAIKU_MODEL` set). `max_tokens: 64000`, `thinking: {type: "disabled"}`, no `output_config.format`.
- Tools: `Bash`, `Edit`, `ListAgents`, `Read`, `ReportFindings`, `Skill`, `ToolSearch`, `Write`, `DeferredToolPlaceholder`, and `StructuredOutput`. The main session's `Agent`, `ScheduleWakeup`, and `Workflow` are removed, so a hook agent cannot start another agent.
- `StructuredOutput`: input `{ok: boolean (required), reason: string}`, "You MUST call this tool exactly once at the end of your response."
- System prompt, in my words: after the SDK preamble, it says it evaluates a `<event>` hook (or, on `Stop`, verifies that the agent completed the plan), gives the transcript path and says the file may be read, asks it to use the tools to inspect the codebase in as few steps as possible and to answer with `StructuredOutput` and a reason, then the same `ok` paragraph as a prompt hook's. The user message holds the session reminders and the prompt with `$ARGUMENTS` replaced, or with `ARGUMENTS: <json>` appended.
- Permissions: `dontAsk`. A `Write` and a `Bash` command outside the allow rules got `Permission to use Write has been denied because Claude Code is running in don't ask mode ...`; neither file was created `[probe]` aans5. `[docs]` hooks.md:4371.
- Hooks during the child: the session's `command` hooks ran for the child's `Bash` (`PreToolUse` and `PostToolUse`, `agent_id: hook-agent-<uuid>`); the `agent` hook did not run again for its own child's calls; `SubagentStart` did not fire `[probe]` aans1, aans3.
- `SessionStart`: `agent-type hooks are not supported for SessionStart events (no conversation context is available)` `[probe]` areq.

The answers:

| Child behavior | Outcome |
|---|---|
| `ok: false` on `PreToolUse` | tool error `PreToolUse:Bash hook error: Agent hook condition was not met: agent-deny-1`; the turn continued (the `continueOnBlock: true` behavior) `[probe]` aans1 |
| `ok: true` | goes ahead (`Agent hook condition was met`) `[probe]` areq, aans5 |
| text, no `StructuredOutput` | one enforcement message (`[structured-output-enforce] You MUST call the StructuredOutput tool ...`), then `Agent hook did not return structured output`; no verdict, goes ahead, notice `A hook didn't answer in time, so it didn't check this action.` `[probe]` aans2 |
| a tool call every turn | `Agent turn 50 hit max turns, aborting`, `Agent hook did not complete within 50 turns`; 50 agent requests; no verdict, goes ahead; 3.4 s with the stub `[probe]` aans3 |
| past `timeout` | `Agent hook did not return structured output`; no verdict, goes ahead, in 2.7 s with `timeout: 2` `[probe]` aans4 |

- `[docs]` hooks.md:4328-4371 (experimental; "After up to 50 turns"; `ok: false` acts as a prompt hook with `continueOnBlock: true`; no `continueOnBlock` field; `impossible` ignored; `dontAsk`), hooks.md:935-949 (default `timeout` 60 s), changelog.md:5257 (2.1.300: `model` aliases resolve, a subagent's model no longer overrides it, an unavailable model falls back to the caller's), changelog.md:4541 (2.1.312: the per-session limit).
- `[binary-read]`: ` hit max turns, aborting`, `tengu_agent_stop_hook_max_turns`, `Error executing agent hook: `, `A hook agent can't use `, `Hooks: safeguards stopped a PreToolUse agent hook and the refusal fallback is off; blocking the call`.

## 2. pi-subagents 0.89.2 as the runner

- Delegation from inside the four handlers: `prompt-template:subagent:request` was answered from `before_agent_start`, `tool_call`, `tool_result`, and `agent_before_settle` in `print`, `json`, `rpc`, and `tui`; each child took 108 to 560 ms with the faux model (the first of a run was the slowest) `[pi-probe]` d-print, d-json, d-rpc, tui. `[pi-subagents 0.89.2 docs/extension-api.md:424]` asks callers to emit from "a supported event callback ... not by recursively invoking the `subagent` tool inside another tool's `tool_call` hook"; emitting the event from a `tool_call` handler is not that case, and it worked.
- A read-only agent: `pi-subagents:runtime-agent-register:v1` with `tools: ["read", "grep", "find", "ls"]` returned `ok: true`; the child's tools were `read`, `grep`, `find`, `ls`, `structured_output`, and `contact_supervisor`; a `bash` call got `Tool bash not found` `[pi-probe]` d3.
- The child runs in Pi's process and loads no ambient extension, so the extension's own `tool_call` handler did not see the child's calls `[pi-probe]` d3 (the Phase 6 finding).
- A structured result: the response held `status: "completed"` and `result: {kind: "structured", value: {ok: false, reason: "child says no"}}`, with `usage` (`turns`, `toolCalls`, `durationMs`, `cost`) `[pi-probe]` d2-print, tui. The child's `structured_output` call takes `{value: <object>}`; called with the object itself it ended `status: "structured_output_failed"` and a validation text (`value: missing`, `ok: unknown field`) `[pi-probe]` d-print, d-json, d-rpc.
- `timeoutMs: 1500` on a child that never stops: `status: "timed_out"`, `error: "Subagent timed out after 1500ms."`, 129 turns in 1.5 s `[pi-probe]` d-loop-t.
- `toolBudget: {hard: 3}` on the same child: the fourth `read` got `Tool budget hard limit reached after 4 tool calls (hard 3). The 'read' tool is blocked so you can finalize from the context you already have.`; the child then called `structured_output`, and the response was `status: "tool_budget_exhausted"` with no `result` `[pi-probe]` d-loop-b.
- No turn limit: `[pi-subagents 0.89.2 CHANGELOG.md:1420]` ("Remove assistant turn budgets, including hard termination, wrap-up prompt injection, and launch configuration"). `[pi-subagents 0.89.2 docs/tool-reference.md:109-113]` (`timeoutMs`, default the config value, else 30 min foreground; `toolBudget {soft?, hard, block?}`, `block` default `read`, `grep`, `find`, `ls`, or `"*"`; `usageBudget`), `docs/extension-api.md:417-418` (schemas up to 64 KiB, `timeoutMs` up to 2,147,483,647, `toolBudget: {hard: 0, block: "*"}` for a zero-tool leaf).
- A background child (`PI_SUBAGENT_CHILD=1`): the delegation request got no `started` event and no response; the probe's own 3 s timer ended each wait, so four handlers cost 12 s `[pi-probe]` bg. pi-subagents' entry registers no listener in a child (the Phase 6 finding). `[repo platform/subagent-child.ts:14-20]` reads the marker.
- A pending delegation is dropped with no answer when the session shuts down (the Phase 6 finding, 06-UPSTREAM-PROBE.md section 5).

## 3. This codebase (commit `986b0e6c`)

- `[repo domain/components/hooks/handler-types.ts:28-43]`: `agent` is a Claude type on `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `Stop`, `UserPromptExpansion`, and `SubagentStop`, and refused on the other seven admitted events.
- `[repo .planning/ROADMAP.md:468-480]`: Phase 13 reuses Phase 6's delegation client and depth marker and the `{ok, reason}` reader, uses foreground children only, and names the turn limit as the pi-subagents gap shared with `maxTurns` in Phase 15.

## Decision inputs

### (a) The bound that replaces 50 turns

- Claude Code: 50 agent turns, then no verdict and the action goes ahead; past `timeout` (default 60 s), the same (section 1).
- pi-subagents: no turn limit; `timeoutMs` ends a child with `timed_out`; `toolBudget.hard` ends it with `tool_budget_exhausted` and no result (section 2).
- Options: A. `timeoutMs` = the hook's `timeout` (default 60 s) only; B. A plus `toolBudget: {hard: 50, block: "*"}`, since each looping turn of a verifier is one tool call; C. A plus `usageBudget`.
- Recommendation: B, recorded as a divergence (a tool-call count stands for a turn count; a turn with several calls counts more than once). Both `timed_out` and `tool_budget_exhausted` map to no verdict, which is Claude Code's outcome at 50 turns and at a timeout. Draft request to pi-subagents (D-RG-02, a drafted request, no Pi change): "Add an optional `maxTurns` to the structured delegation request that ends the child after that many assistant turns with a distinct status such as `turn_limit_reached`." The same request serves Phase 15's `maxTurns`.

### (b) The child's tools and permissions

- Claude Code: `Read`-class tools plus `Bash`, `Edit`, and `Write` under `dontAsk`, so only allow-listed commands run; no `Agent` (section 1).
- Pi: no permission layer and no `dontAsk`; a runtime agent's tool list is the limit.
- Recommendation: a runtime agent with `read`, `grep`, `find`, `ls`, registered once per session under a namespaced name (Phase 6: a name that collides with a user agent breaks every launch). A named divergence: no `bash`, because Pi cannot apply the user's allow rules to it.

### (c) The answer

- Recommendation: a structured result with the schema `{ok: boolean, reason?: string}` (the extension's child must call `structured_output` with `{value: ...}`, which pi-subagents' own instruction handles); `ok: false` acts as a prompt hook's with `continueOnBlock: true` on every event; `impossible` is ignored; `structured_output_failed`, `timed_out`, `tool_budget_exhausted`, `failed`, `cancelled`, and `unavailable_context` give no verdict and the action goes ahead. The `{ok, reason}` reader is shared with Phase 12.

### (d) Hooks inside the child

- Claude Code runs the session's command hooks for the hook agent's tool calls, with `agent_id: hook-agent-<id>` (section 1). A pi-subagents foreground child loads no ambient extension, so the extension's hooks do not run there (section 2).
- Recommendation: record it as a named gap; the child is read-only, so the guarding hooks that matter (`PreToolUse` on `Bash`, `Write`) have nothing to guard.

### (e) A background child and the depth marker

- pi-subagents answers no delegation in a background child (section 2).
- Recommendation: in a process with `PI_SUBAGENT_CHILD=1`, do not emit the request; report the hook as not run with one debug line (no verdict, the action goes ahead). This costs nothing, where waiting costs the full timeout per hook.

### (f) Without pi-subagents

- Recommendation: as HTYP-06 says, the hook is unsupported: install reports it and the runtime gives no verdict. Detect pi-subagents with the Phase 6 client before emitting.

## Not verified

- An agent hook on `Stop` with `ok: false` and the 500-character repeat label; on `PostToolUseFailure`, `UserPromptExpansion`, and `SubagentStop`.
- The agent reading the transcript file; the `model` field of an agent hook and its fallback.
- A delegation's `cancel` from a hook's own abort; the first-child latency with a real model.
- `toolBudget` with `block: "*"` and `hard: 0` (the probe run hung on a faux model that called tools in a tight loop with no I/O, which starves timers; it was killed and is not evidence).
