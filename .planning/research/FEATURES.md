# Feature Research: runtime-gaps (Claude Code run-time parity gaps)

**Domain:** Pi extension that runs Claude Code plugins (hooks, skills, commands, agents) at run time
**Researched:** 2026-12-14
**Upstream version checked:** Claude Code 2.1.346 (installed binary `/home/linuxbrew/.linuxbrew/Caskroom/claude-code@latest/2.1.346/claude`, docs at code.claude.com fetched 2026-12-14, `CHANGELOG.md` top entry 2.1.346)
**Pi versions checked:** `@earendil-works/pi-coding-agent` 1.9.1 (the peer floor, `node_modules`, `dist/core/extensions/types.d.ts`)
**Earlier research re-checked:** `docs/research/parity-gaps/{hooks,skills-commands,subagents}.md` (Claude Code 2.1.322)
**Confidence:** MEDIUM overall. HIGH for every row that the 2.1.346 documents state outright. LOW where only a binary string fragment or nothing supports a claim; those rows name the point as unverified.

## How to read this file

Each capability row gives:

- **Contract**: inputs, outputs, defaults, timing, limits, and error behavior in 2.1.346.
- **Evidence**: how each statement is known. The tags are:
  - `[docs:<page>]`: read in the Claude Code documents at `https://code.claude.com/docs/en/<page>.md` (fetched 2026-12-14).
  - `[changelog]`: read in the Claude Code `CHANGELOG.md` (top entry 2.1.346).
  - `[bin]`: read as a string in the installed 2.1.346 binary.
  - `[probe]`: seen in a sandboxed run of the 2.1.346 binary (`unshare -rn`, `env -i`, a temporary `HOME` and `CLAUDE_CONFIG_DIR`, a fresh `mktemp` tree; only `claude plugin validate|marketplace add|install|details|list` ran, offline).
  - `[pkg:<file>@<version>]`: read in a package's type or source file.
  - `[2.1.322]`: carried from the earlier research only, not re-checked.
  - `[not verified]`: no evidence found.
- **Since 2.1.322**: what the earlier research said and whether it still holds.
- **Unverified**: the points that the evidence does not settle.
- **Complexity** and **Depends on**: for the roadmap.
- **Pi side**: the Pi or companion capability the row needs. A project rule (NFR-5, a rule-pack chokepoint, the runner choice) is named as a **maintainer decision**. Only a missing Pi or companion capability is a **blocker**, with the exact missing API.

### A method change since 2.1.322

The 2.1.346 binary ships its application code as Bun bytecode. Only interned string constants (messages, schema descriptions, property names) are readable. The minified function bodies that the 2.1.322 research quoted (for example the matcher and merge functions) are no longer readable as text. So in this file a `[bin]` claim is always a string, never a code path. Where the earlier research relied on reading a function, this file falls back to the documents, the changelog, or a `[probe]`, and says so.

---

## Category 1: Hook matchers and sources

### A1. The `Agent` tool (formerly `Task`) in hook payloads and matchers

**Contract (2.1.346)**

- The tool that starts a subagent is named `Agent`. "In version 2.1.63, the Task tool was renamed to Agent. Existing `Task(...)` references in settings and agent definitions still work as aliases." `[docs:sub-agents]` (line 536 of the fetched page).
- Hook matchers use exact tool names; "tool names are exact strings for hook matchers" `[docs:tools-reference]`.
- `PreToolUse` `tool_input` for `Agent`: `prompt`, `description`, `subagent_type`, `model` (an alias) `[docs:hooks]`. The binary's tool schema also holds `name` ("Name for the spawned agent. Makes it addressable via ..."), `isolation` ("\"worktree\" creates a temporary git worktree ... \"remote\" launches the agent in a remote cloud environment (always runs in background; availability is gated)"), `cwd` ("Absolute path to run the agent in ... Mutually exclusive with isolation: \"worktree\"."), `mode` ("Deprecated; ignored."), and the strings "If omitted, the general-purpose agent is used", "A short (3-5 word) description of the task", "The task for the agent to perform" `[bin]`. The changelog records "Deprecated the Task tool's `mode` parameter (now ignored)" `[changelog]`.
- `PostToolUse` `tool_response` for a foreground run: `status: "completed"`, `agentId`, `content`, `resolvedModel`, `modelsUsed`, `totalTokens`, `totalDurationMs`, `totalToolUseCount`, `usage`. For a background run: `status: "async_launched"`, `agentId`, `description`, `prompt`, `outputFile`, `resolvedModel` `[docs:hooks]`. The binary also holds `tool_response.agentType` and `tool_calls.tool_input.subagent_type` `[bin]`.
- "To add context to the parent session after a foreground subagent returns, use a PostToolUse hook on the Agent tool." `[docs:hooks]`.

**Since 2.1.322:** HOOK-16 said map `Agent`/`Task` to the pi-subagents `subagent` tool. Still holds. New since then: the `name`, `cwd`, and `isolation: "remote"` inputs and the richer `PostToolUse` response fields.

**Unverified**

- Whether a hook **matcher** written `Task` matches the `Agent` tool. The documents name the alias for settings permission rules and agent definitions only; no document or changelog line covers hook matchers, and the bytecode hides the matcher code `[not verified]`. A run-time probe needs a signed-in model session; the offline probe showed only that `claude plugin validate` accepts the matchers `Task` and `Taskx` without a warning `[probe]`, which proves nothing about matching.
- Which value `tool_name` carries in the stdin (`Agent` is the documented name; no example shows `Task`).

**Pi side:** the hooks tool-name table `domain/components/hook-tool-names.ts` maps only the eight core tools (`bash` to `Bash` and so on); it has no `subagent` to `Agent` row. The agents bridge already maps `Agent` and `Task` to `subagent` in `bridges/agents/convert.ts` lines 105-106. The `tool_input` and `tool_response` need a field translation from pi-subagents' `subagent` parameters (`agent`, `task`, ...) to the Claude shape. No blocker for `PreToolUse`/`PostToolUse` in the main session.

**Complexity:** MEDIUM (name map plus two payload translators; the background response shape needs pi-subagents' async result fields).
**Depends on:** the tool-event payload translators (D-PG2-01..09), the tool view (`createHookToolView`).

### A2. `hooks` declared in `plugin.json` and in a marketplace entry

**Contract (2.1.346)**

- `plugin.json` `hooks` is a path, an inline object, or an array of either. It is "loaded together with hooks/hooks.json". A file it names must hold the `"hooks"` wrapper: "A file that contains only the event map, without that wrapper, fails to load." An inline object is a bare event map. "Merges: hooks, mcpServers, lspServers. The default file loads first, and what the manifest declares merges into it." `[docs:plugins-reference]`.
- The validator words the wrapper rule as `root: hooks.json must have \`hooks\` (the hook matchers) or \`modules\` (hooks modules), or both` `[probe]`.
- Order: `claude plugin validate` listed `hooks/hooks.json` entries first, then the manifest's array elements in order, concatenated per event (PreToolUse `Task` from `hooks.json`, then PreToolUse `Taskx` from the inline element) `[probe]`.
- A manifest string that names `./hooks/hooks.json` loads that file once, not twice `[probe]` (D-CF5-27 still holds).
- Marketplace entry, with a `plugin.json` and `strict` unset or `true` (the default): "the entry's matchers for an event replace the manifest's matchers for that same event; events only the manifest declares keep theirs" `[docs:plugins-reference]`. A probe installed such a plugin and `claude plugin details` listed `Hooks (4) PreToolUse, Notification, SubagentStart, Stop`, the union of the event keys `[probe]`. The `details` count is a count of events, so it cannot show replace versus concatenate within an event.
- Marketplace entry with `strict: false` and a component key in both places: install appears to succeed, then `claude plugin list` shows `failed to load` with `Plugin probe has conflicting manifests: both plugin.json and marketplace entry specify components. Set strict: true in marketplace entry or remove component specs from one location.` `[probe]`.
- Marketplace entry with no `plugin.json`: the entry is the manifest whatever `strict` says, and its `hooks` must be an inline object. A path or array gives `partly loaded` with `Hook load failed: hooks: the file-path and array forms are not yet supported in a marketplace entry. Define hooks in the plugin's own hooks/hooks.json (or its plugin.json), or inline them here as an object mapping hook event names to matcher arrays.` `[probe]` `[docs:plugins-reference]`.
- No `plugin.json`, a `hooks/hooks.json` with PreToolUse, Notification, and SubagentStart, and entry inline hooks PreToolUse and Stop: `details` showed `Hooks (2) PreToolUse, Stop`. With entry inline hooks `Stop` only: `Hooks (1) Stop`. With no entry hooks: `Hooks (3) PreToolUse, Notification, SubagentStart` `[probe]`. So when the entry is the manifest and declares hooks, `hooks/hooks.json` does not load at all. This differs from the documented `plugin.json` rule ("loaded together with hooks/hooks.json").
- `validate` does not reject a handler type that an event refuses (a `prompt` hook on `Notification`, an `http` hook on `SessionStart`); that check is run time only `[probe]`. `validate` lists the hosts of `http` hooks and warns `PRIVACY_URL_MISSING` when a plugin "connects to a remote MCP server or HTTP hook" `[probe]`.

**Since 2.1.322:** HOOK-05 and backlog HOOKMERGE-01 say: merge `plugin.json` `hooks` with `hooks/hooks.json` per event; an entry event replaces that event; without `plugin.json` the entry replaces the whole config. All three still hold in 2.1.346, the third now confirmed by `[probe]`. New: the exact error texts above, and that the documents call the entry path and array forms "not yet supported".

**Unverified:** that the per-event replace with `plugin.json` present happens at run time (the `details` output counts events only); the order in which concatenated handlers of one event run (hooks run in parallel, so order matters only for output merging) `[not verified]`.

**Pi side:** none. Today D-CF5-20 (amended by D-NSC-01) makes these fields an `{unsupported hooks}` partial install. Closing the row reverses that decision: a maintainer decision, not a blocker.

**Complexity:** MEDIUM (resolver merge rules, three error shapes, `info` wording, the partial-install reason removed).
**Depends on:** `domain/hooks-resolution.ts`, the marketplace entry parser, the `--partial` reason vocabulary.

---

## Category 2: Hook events

### A3. `PreModelSwitch` and `PostModelSwitch`

**Contract (2.1.346)** `[docs:hooks]` unless noted

- Added in 2.1.251. Matcher: the canonical name of the **target** model; a `[1m]` suffix is ignored; aliases, dated ids, and provider ids fold to the canonical name. When the target has no canonical name, every `PreModelSwitch` hook runs whatever its matcher says.
- `PreModelSwitch` runs for `/model`, the model picker (Option+P), `/config` Model, fast mode, and the SDK `set_model`/`apply_flag_settings`. It does not run for an automatic fallback or the restore on resume.
- Input (both): `from_model`, `to_model`, `requested_model` (the alias or full id typed, or `null` for the default), `source` (`command`, `picker`, `sdk`; `PostModelSwitch` adds `auto` and `resume`), `context_tokens`, `prompt_cache_warm`, `cache_ttl` (`"5m"` or `"1h"`), `estimated_cache_write_usd`, `pricing` (`configured`, `catalog`, or `default`).
- `PreModelSwitch` decisions: exit 2 or `decision: "block"`; or `permissionDecision` `allow`/`deny`/`ask` (no `defer`, `updatedInput`, or `additionalContext`). `ask` works only in the interactive `/model`; elsewhere it refuses. Precedence deny > ask > allow. `systemMessage` always shows. A timeout **blocks** the switch. Default timeout 30 s.
- `PostModelSwitch` runs after a requested switch, an automatic fallback, opusplan plan-mode transitions, and a resume restore; not for a one-turn substitution in a fallback chain. `requested_model` is `null` when `source` is `auto`. Output: plain stdout on exit 0, or `additionalContext`, is delivered with the next request; if the hook has not finished within 5 s after the next prompt, it is attached to the request after that. After several switches only the last target's output is delivered. Exit 2 shows stderr to the user only. Default timeout 30 s.
- Handler types: `command`, `http`, `mcp_tool` only.
- Binary strings: `PostModelSwitch hooks failed: PostModelSwitch hooks cancelled (control stream closed)`, `PreModelSwitch hooks did not complete` `[bin]`.

**Since 2.1.322:** HOOK-09 mapped Pi `model_select` sources `set` to `command`, `cycle` to `picker`, `restore` to `resume`, with `requested_model: null`, cost fields omitted, timeout 30. Still a sound map. New in the 2.1.346 documents: the 5-second delivery rule, "only the last target's output", the `auto` source, opusplan transitions, and the `ask` restriction. The backlog note HKMS-01 described `PostModelSwitch` output as ignored apart from `systemMessage`/`terminalSequence`; that is **out of date**: stdout and `additionalContext` now reach the next request.

**Unverified:** the exact values of `context_tokens`, `prompt_cache_warm`, `cache_ttl`, and `estimated_cache_write_usd` that Pi could compute; Claude Code's handling of a hook that prints JSON with both `additionalContext` and plain text `[not verified]`.

**Pi side:**
- `PostModelSwitch`: Pi 1.9.1 has `pi.on("model_select")` with `model`, `previousModel`, and `source: "set" | "cycle" | "restore"` `[pkg:dist/core/extensions/types.d.ts@1.9.1]` lines 912-919. No blocker. Delivering `additionalContext` with the next request reuses the buffered prompt-context path (`PendingPromptContext`).
- `PreModelSwitch`: **blocker.** `model_select` fires after the change and its handler returns nothing (`ExtensionHandler<ModelSelectEvent>`, no result type). The missing API is a cancellable pre-selection event, for example `pi.on("model_before_select", handler)` returning `{ cancel: true, reason }`, with the requested and current model and the source. Upstream request: a Pi issue asking for that event, matching the existing `session_before_*` pattern.

**Complexity:** LOW for `PostModelSwitch`; `PreModelSwitch` is blocked.
**Depends on:** `BUCKET_A_EVENTS` admission, the matcher compiler (model names), the prompt-context buffer.

### A4. `SubagentStart` and `SubagentStop`

**Contract (2.1.346)** `[docs:hooks]` `[docs:sub-agents]` unless noted

- Matcher: the agent type: `general-purpose`, `Explore`, `Plan`, a custom agent's `name`, or a plugin agent's scoped name such as `my-plugin:db-agent`. A scoped name contains `:` and is therefore an unanchored regex; anchor it as `^my-plugin:db-agent$`.
- `SubagentStart` fires when the `Agent` tool spawns a subagent, when a subagent resumes, and each time an in-process teammate handles a new message. Input adds `agent_id`, `agent_type`. It cannot block. Output `additionalContext` is added to the subagent's context at start, before its first prompt; a re-run for the same subagent injects only text not already present (so it re-injects after auto-compaction). Exit 2 shows stderr to the user only. The web-fetch subagent runs `SubagentStart`/`SubagentStop` hooks from managed settings only.
- `SubagentStop` fires when a subagent has "finished responding". Input adds `stop_hook_active`, `agent_id`, `agent_type`, `agent_transcript_path` (in a nested `subagents/` folder), `last_assistant_message`; the example also shows `background_tasks`, `session_crons`, `permission_mode`. Internal agents (prompt suggestions, `/btw`) fire it with `agent_type` set to the session's `--agent` name or the empty string; a named matcher does not match an empty `agent_type`, while an omitted matcher, `""`, `"*"`, or a regex that matches the empty string does (fixed per `[changelog]`: "Fixed SubagentStop hooks with a specific matcher firing for every stopping subagent whose agent type was empty").
- To keep a subagent running: `decision: "block"` with `reason`, or `hookSpecificOutput.additionalContext` (with `hookEventName: "SubagentStop"`), or exit 2.
- A `Stop` hook in an agent's own frontmatter becomes `SubagentStop` (does not apply to plugin agents, which ignore `hooks`; see C2).
- Handler types: `SubagentStart` takes `command`, `http`, `mcp_tool`; `SubagentStop` takes all five types.

**Since 2.1.322:** HOOK-07 said decision control for `SubagentStop` needs a pi-subagents hook. Still true for a foreground child. New: the resume and teammate firings of `SubagentStart`, the "inject only if not present" rule, the empty-`agent_type` matcher rule.

**Unverified:** whether pi-subagents 0.89.2 (the floor) publishes a start or stop event for a foreground run. The 0.90.0 release notes mention a `task:subagent:lifecycle` event for a single foreground run only `[not verified]` against the package source; the globally installed copy here is 0.47.1 and is not the floor, so it was not used. SAEVT-01 records that `subagent:async-started` and `subagent:async-complete` exist for background runs (as of 0.56.0) `[2.1.322]`.

**Pi side:**
- A background pi-subagents child loads this extension (D-PG3-04..06 run the tool hooks there today). In that child, the bridge could run `SubagentStart` at the child's first `before_agent_start` (it already reads `agent_type` there) and inject `additionalContext` through the existing prompt-context path, and run `SubagentStop` on the child's `agent_before_settle`, where `continue: true` keeps the child running (the D-PG5-01 mechanism). This needs no new Pi API. It is a design idea, not tested.
- A foreground child loads no ambient extension (capability gap in pi-subagents, `docs/hooks-compatibility.md` line 79). For a foreground run, **blocker**: the missing API is either a pi-subagents option to load this extension into a foreground child, or a parent-side pi-subagents event with a veto/continue result (`subagent:before-stop` returning `{ continue, message }`) and a start event with an injectable context field.
- Mapping the generated Pi agent name back to Claude's scoped name (`<plugin>:<agent>`) for the matcher and `agent_type` needs the agents index.

**Complexity:** HIGH (two children shapes, matcher on scoped names, transcript path).
**Depends on:** child identity (D-PG6-01..03), `agent_before_settle` continuation (D-PG5-01), the agents index.

### B6. `Notification`

**Contract (2.1.346)** `[docs:hooks]`

- Matcher: `notification_type`, one of `permission_prompt`, `idle_prompt`, `auth_success`, `auth_storage_failure`, `elicitation_dialog`, `elicitation_url_dialog`, `elicitation_complete`, `elicitation_response`, `agent_needs_input`, `agent_completed`, `quota_auto_resume_fired`, `quota_auto_resume_stale`, `quota_auto_resume_disabled`, `plugin_notification`.
- `idle_prompt`: "about 60 seconds after Claude finishes responding, and only if you haven't typed since and no background agent ... is still running"; not sent while waiting for a usage-limit reset. `permission_prompt`: about 6 s, deferred by keystrokes. Timing is shared with desktop notifications; the hook fires even with notifications turned off.
- Input: `message`, optional `title`, `notification_type`, plus the common fields.
- It cannot block or change anything. `systemMessage` and `continue` are discarded; `terminalSequence` is emitted. Exit 2 is ignored.
- Handler types: `command`, `http`, `mcp_tool`.

**Since 2.1.322:** the earlier research said only `idle_prompt` is approximable, with a 60 s timer after `agent_settled`. Still holds. New: the type list grew (`agent_needs_input`, `agent_completed`, the three `quota_auto_resume_*`, `plugin_notification`, the `elicitation_*` set).

**Unverified:** the exact `message` and `title` strings Claude Code sends for `idle_prompt` `[not verified]` (needs a signed-in interactive session).

**Pi side:** `idle_prompt` maps to a timer started on `agent_settled`, cancelled on `input`, and suppressed while a pi-subagents background run is active. `ctx.isIdle()` and `ctx.hasPendingMessages()` exist `[pkg:dist/core/extensions/types.d.ts@1.9.1]` lines 262, 270. `agent_completed` could map to the pi-subagents async-complete event. `permission_prompt` and the auth/elicitation/quota types have no Pi source: Pi has no permission prompt and the extension runs no MCP client (Group D). No blocker for `idle_prompt`.

**Complexity:** LOW for `idle_prompt` alone.
**Depends on:** run-phase tracker (`createRunPhaseTracker`).

### C3. Hooks on a user-typed `!` shell line

**Contract (2.1.346)**

- Shell mode runs a command "directly without going through Claude"; it "doesn't require Claude to interpret or approve the command", adds the command and output to context, and Claude then responds unless `respondToBashCommands` is `false` `[docs:interactive-mode]` `[docs:settings-reference]`. With the sandbox on, these commands run outside it in most sessions `[docs:settings-reference]`.
- No document, changelog line, or binary string found says that `PreToolUse` or `PostToolUse` (matcher `Bash`) runs for a `!` line `[not verified]`. The `UserPromptSubmit` and `UserPromptExpansion` descriptions do not mention shell mode either. `hooks.md` mentions `!` only for `Ctrl+Enter` queue handling.

**Since 2.1.322:** not covered by the earlier research.

**Unverified:** the whole answer. The reading of the documents is that a `!` line is not a tool call and so fires no tool hooks, but nothing states it. Settling it needs a signed-in interactive probe with a `PreToolUse` `Bash` hook that logs to a file.

**Pi side:** Pi 1.9.1 has `pi.on("user_bash")` with `command`, `excludeFromContext` (`!!`), `cwd`, and a result that can replace the execution `[pkg:dist/core/extensions/types.d.ts@1.9.1]` lines 927-934, 1129-1136. So either answer is buildable. Recommendation: do nothing until the probe settles the contract; parity with "no hook" is the current behavior.

**Complexity:** LOW either way.
**Depends on:** the probe.

### Noted, not in scope: two new events

2.1.346 lists 35 events. Two were not in the 2.1.322 list of 33: `PreSkillShellCommand` (before a skill's injected shell command; matcher `Bash`/`PowerShell`; can block; `if` is evaluated) and `Interrupt` (matcher `user`/`session`/`system`; output ignored apart from `terminalSequence`; 30 s default) `[docs:hooks]`. The brief's scope does not list them. Recorded so the requirements step can decide whether to file them.

---

## Category 3: Hook environment

### A5. `CLAUDE_CODE_CHILD_SESSION`, `CLAUDE_PID`, `CLAUDE_CODE_SESSION_ATTENDED`, `CLAUDE_EFFORT`

**Contract (2.1.346)**

| Variable | Contract | Evidence |
| --- | --- | --- |
| `CLAUDE_CODE_CHILD_SESSION` | `1` in subprocesses started by the Bash, PowerShell, and Monitor tools, hook commands, and status line commands; **not** set for stdio MCP server subprocesses. Since 2.1.172. (`CLAUDECODE=1` is the broader flag that stdio MCP servers also get.) | `[docs:env-vars]`; `[bin]` names it in four places, including runner messages that refuse to run "from a Claude Code session's shell (CLAUDE_CODE_CHILD_SESSION is set in its environment)" |
| `CLAUDE_PID` | Claude Code's own process id, in Bash and PowerShell tool commands and hook commands. On Linux the Bash shell integration uses it to refuse a `pkill` pattern that would match Claude Code. Since 2.1.214. | `[docs:env-vars]`; `[bin]` shell integration text `if [ -n "${CLAUDE_PID:-}" ] && [ -r "/proc/${CLAUDE_PID}/comm" ]` |
| `CLAUDE_EFFORT` | The effort level when the subprocess starts: `low`, `medium`, `high`, `xhigh`, or `max`. Bash tool subprocesses and hook commands. Matches the hook stdin `effort.level`. "Only set when the current model supports the effort parameter." Skills also get a `${CLAUDE_EFFORT}` substitution. | `[docs:env-vars]` `[docs:hooks]` `[docs:skills]`; `[bin]` "Also exposed to hook commands and Bash as the CLAUDE_EFFORT env var." |
| `CLAUDE_CODE_SESSION_ATTENDED` | Not documented on the env-vars page or in `hooks.md`. The binary holds the name once, inside the alphabetical list of known `CLAUDE_CODE_*` variables, with no text around it. | `[bin]` only; meaning, values, and whether hooks receive it are `[not verified]` |

Related, already delivered by the bridge or documented: `CLAUDE_CODE_SESSION_ID` (matches stdin `session_id`, updated on `/clear`) `[docs:env-vars]`; `CLAUDE_ENV_FILE` for `SessionStart`, `Setup`, `CwdChanged`, `FileChanged` only `[docs:hooks]`.

**Since 2.1.322:** HOOK-15 verified `CLAUDE_EFFORT` in the binary and left the other three as "from D-CF5-16, not re-verified". Now `CLAUDE_CODE_CHILD_SESSION` and `CLAUDE_PID` have documented contracts. `CLAUDE_CODE_SESSION_ATTENDED` still has none: the requirement should not invent one.

**Unverified:** `CLAUDE_CODE_SESSION_ATTENDED` entirely; whether `CLAUDE_EFFORT` is absent or empty when the model has no effort parameter (the documents say "only set").

**Pi side:** no blocker. `CLAUDE_PID` is Pi's `process.pid` (the hook's parent process, which a hook script uses to signal the host). `CLAUDE_EFFORT` comes from `pi.getThinkingLevel()`; Pi's `ThinkingLevel` is `"off" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max"` `[pkg:pi-agent-core/dist/types.d.ts@1.9.1]` line 300, so `off` and `minimal` map to "not set" and the other five pass through. The stdin `effort` field already ships (D-PG6-10), so both must read the same value. `CLAUDE_CODE_CHILD_SESSION=1` is set on every hook command. Recommendation: deliver three variables; keep `CLAUDE_CODE_SESSION_ATTENDED` out and record why.

**Complexity:** LOW.
**Depends on:** `bridges/hooks/dispatch-exec.ts` env building, HOOKENV-01 backlog row, `docs/env-vars.md` "Not delivered" list.

---

## Category 4: Hook handler types

### B1. `http` hooks

**Contract (2.1.346)**

- Fields: `url` (required), `headers` (values interpolate `$VAR` and `${VAR}` only for variables in `allowedEnvVars`; an unlisted variable becomes an empty string), `allowedEnvVars`, `timeout`, `onFailure` (`continue` or `block`, since 2.1.295) `[docs:hooks]`.
- Request: `POST`, body is the hook's JSON input, `Content-Type: application/json` `[docs:hooks]`.
- Response: 2xx with an empty body is success; 2xx with a JSON object uses the normal JSON output schema (a schema failure is a non-blocking error); 2xx with any other body is a non-blocking error and its text is not added to context; non-2xx is non-blocking; a connection failure is non-blocking; a timeout cancels `[docs:hooks]`. Binary messages: `HTTP hook must return JSON, but got non-JSON response body:`, `HTTP hook must return valid JSON, but parsing failed:`, `HTTP hook returned empty body, treating as empty JSON object` `[bin]`.
- `onFailure: "block"` turns a failure (connection failure, non-2xx, timeout, invalid body) into exit-2 behavior on events that can block; it has no effect on `Stop`, `SubagentStop`, `TaskCompleted`, `TeammateIdle`, or async hooks `[docs:hooks]`. The binary adds: "Left unset, an HTTP hook whose request fails with the Bash sandbox on also blocks a tool call, a skill's inline command, a permission request, a prompt, a model switch, a settings change or an elicitation" `[bin]`.
- Default timeout 600 s, as for `command` and `mcp_tool` `[docs:hooks]`.
- Settings `[docs:settings-reference]`: `allowedHttpHookUrls` (any settings file, arrays merge, `*` wildcard; **default unset means any URL is allowed**; hostname match is case-insensitive and a trailing dot is ignored). `httpHookAllowedEnvVars` (any file, arrays merge; default unset means each hook's own `allowedEnvVars` applies; when set, a variable must be in both lists). An empty list's effect is described on the claude-apps-gateway page (not fetched); the binary holds `no HTTP hooks may run` and `no environment variables may be interpolated into HTTP hook headers` next to other "present but invalid/empty" settings texts `[bin]`, which suggests an empty list allows none.
- Address guard (binary only): `HTTP hook blocked: an address that HTTP hooks may not reach`, `not a public address (private/link-local address)`, `ERR_HTTP_HOOK_BLOCKED_ADDRESS`, "Loopback (127.0.0.1, ::1) is allowed for local dev.", and a message naming "cloud metadata or reserved address" and the `HTTPS_PROXY`/`HTTP_PROXY`/`NO_PROXY` variables `[bin]`. No document describes this guard.
- With the Bash sandbox on, the hook's host must be in `sandbox.network.allowedDomains` `[docs:hooks]`.
- Event coverage: every event except `Setup` (command only) and `SessionStart` (command and `mcp_tool`) `[docs:hooks]`.
- Non-interactive (`-p`) runs: no document says HTTP hooks behave differently `[not verified]`.

**Since 2.1.322:** the earlier research said `http` "needs an NFR-5 decision". Still the case. New: `onFailure`, the binary's address guard, and the sandbox-blocking default.

**Unverified:** the address guard's full rules (which ranges, whether redirects are followed, whether DNS results are re-checked); the empty-list semantics; non-interactive behavior.

**Pi side:** no Pi capability is missing; Node's `fetch` suffices. Two **maintainer decisions**: (1) NFR-5 has no network use for a hook request, so it needs a decision row; (2) the `fetch-chokepoint` rule admits only `platform/hosted-manifest-fetch.ts`, so either a second sanctioned file or a shared fetch module. Also a decision: whether `allowedHttpHookUrls`/`httpHookAllowedEnvVars` are read from Claude settings files (the extension reads none today) or from the extension's own config.

**Complexity:** MEDIUM (request, response mapping, allowlists, address guard, decisions).
**Depends on:** the wire-protocol output parser (shared with `command`), the `if`/matcher stack, a network decision row.

### B2. `prompt` hooks

**Contract (2.1.346)** `[docs:hooks]` unless noted

- Fields: `prompt` (required; `$ARGUMENTS` is replaced by the hook input JSON; with no placeholder the input JSON is appended; `\$` escapes), `model` (default: the background-functionality model; accepts aliases such as `haiku` or `sonnet` per `[changelog]`), `timeout` (default 30 s), `continueOnBlock` (default `false`).
- The model must answer `{"ok": boolean, "reason": string (required when ok is false), "impossible": boolean (optional)}`.
- `ok: false` by event: `Stop`/`SubagentStop`: the reason is fed back and the turn continues (`impossible: true` lets it stop). `PreToolUse`: the call is denied and by default the turn ends with a warning line; with `continueOnBlock` the reason becomes the tool error and the turn continues. `PostToolUse`: the turn ends by default; `continueOnBlock` feeds the reason back. `PostToolBatch`, `UserPromptSubmit`, `UserPromptExpansion`: the turn ends with a warning line. `PostToolUseFailure`, `TaskCreated`: reason as tool error, turn continues. `PermissionRequest`: `ok: false` does not deny. `PermissionDenied`: no effect.
- Allowed on: `PermissionDenied`, `PermissionRequest`, `PostToolBatch`, `PostToolUse`, `PostToolUseFailure`, `PreToolUse`, `Stop`, `SubagentStop`, `TaskCompleted`, `TaskCreated`, `TeammateIdle`, `UserPromptExpansion`, `UserPromptSubmit`. More than 12 prompt/agent hooks on one event run 12 at a time; each timeout starts when the hook starts.
- Binary schema text: "Prompt describing what to verify (e.g. \"Verify that unit tests ran and passed.\"). Use $ARGUMENTS placeholder for hook input JSON." `[bin]`.

**Since 2.1.322:** new since then: `continueOnBlock`, `impossible`, the per-event table, model aliases, the 12-at-a-time limit.

**Unverified:** the exact system prompt Claude Code wraps around `prompt`, and how a reply that is not valid JSON is treated `[not verified]`.

**Pi side:** no blocker. `ctx.modelRegistry` (`getApiKeyAndHeaders`, `find`, `getAvailable`) and `ctx.model` exist `[pkg:dist/core/extensions/types.d.ts@1.9.1]` line 251, `[pkg:dist/core/model-registry.d.ts@1.9.1]`, so the extension can make one completion call through `@earendil-works/pi-ai`. **Maintainer decisions:** a model request is network use under NFR-5; `@earendil-works/pi-ai` is a dev dependency only today; the mapping of Claude's default "background-functionality model" and its aliases to a Pi model.

**Complexity:** MEDIUM.
**Depends on:** the per-event decision appliers already used by `command` hooks; a model-selection rule.

### B3. `agent` hooks

**Contract (2.1.346)** `[docs:hooks]`

- Marked experimental. Spawns a subagent with the `prompt` plus the hook input JSON, tools such as Read, Grep, Glob, "after up to 50 turns" it must answer the same `{ok, reason}` schema. `ok: false` is handled like a prompt hook with `continueOnBlock: true`; there is no `continueOnBlock` field. It runs in `dontAsk` mode (a command that needs approval is denied). Default timeout 60 s. Not allowed on `PermissionRequest`; otherwise the same event list as `prompt`.
- `model` resolves aliases; a subagent's model no longer overrides it; an unavailable model falls back to the caller's model `[changelog]`.

**Since 2.1.322:** the earlier research judged agent hooks "not worth building". The contract is now clearer (50 turns, `dontAsk`, 60 s).

**Unverified:** the exact tool set beyond "such as Read, Grep, Glob" `[not verified]`.

**Pi side:** an agent loop with tools is a subagent runner. Building one in the extension is Group D (out of scope). Through pi-subagents, an RPC spawn exists `[2.1.322]`, but a read-only tool set, a 50-turn cap (pi-subagents has no turn budget, removed in 0.59.0 `[2.1.322]`), and a structured final answer are missing. **Blocker** for parity: pi-subagents needs a turn limit option and a structured-output (JSON schema) return on its spawn API. Recommendation: defer.

**Complexity:** HIGH.
**Depends on:** B2's response appliers; pi-subagents spawn.

### C1. `mcp_tool` hooks

**Contract (2.1.346)** `[docs:hooks]` unless noted

- Fields: `server` (required; a plugin's server is named `plugin:<plugin>:<server>`), `tool` (required), `input` (string values take `${path}` substitution from the hook JSON, for example `${tool_input.file_path}`), `onFailure` (since 2.1.328), `timeout` (600 s default).
- Result: one text content item holding a JSON output object. `isError: true` is a non-blocking error (blocking with `onFailure: "block"`). With `block` on `PreToolUse`/`UserPromptSubmit`, a non-empty answer counts unless it is `{}` or JSON setting a hook output field other than `reason`.
- Unreadable answer messages (verbatim): `MCP tool "security_scan" on server "my_server" gave no answer that could be read, because a message from the server was too large, so this hook gave no verdict. If this keeps happening, the tool must send a smaller answer.` and the variant `... answered without its text, which happens when a result is too large, ...`. On `PreToolUse` the call is refused; elsewhere non-blocking.
- A connecting server: on blocking-capable events the hook waits up to `MCP_TIMEOUT` within its own timeout; observational events do not wait; a server that is not connected fails the hook; no OAuth flow starts.
- `SessionStart` at launch (including `--continue`/`--resume`) and `Setup` skip `mcp_tool` hooks, with the debug line `mcp_tool hooks are not available for the 'SessionStart' hook event (no MCP client context)` (also found in the binary `[bin]`). A later `SessionStart` (clear, compact) runs them.
- Allowed on every event except `Setup`; `PermissionRequest` allows it.

**Since 2.1.322:** new since then: `onFailure`, the unreadable-answer texts, the launch-time `SessionStart` skip.

**Unverified:** whether calling the tool fires `PreToolUse`/`PostToolUse` hooks for that MCP call `[not verified]`.

**Pi side:** **blocker.** An event handler cannot call a tool. Pi 1.9.1 offers `executeTool(name, args)` only on `ExtensionToolContext`, the context of a tool's own `execute()` `[pkg:dist/core/extensions/types.d.ts@1.9.1]` lines 288-306; `pi.getAllTools()` returns `ToolInfo` without an execute function (line 1590). The missing API is `executeTool` on the event-handler `ExtensionContext` (or a `pi.executeTool`), with a flag to skip `tool_call` hooks for that call. The alternative, a call API on pi-mcp-adapter, was not checked `[not verified]`. An own MCP client is Group D.

**Complexity:** MEDIUM once the API exists.
**Depends on:** server-name mapping for plugin servers (`plugin:<plugin>:<server>` to the adapter's or built-in name), `mcp_server` table (D-PG6-07).

---

## Category 5: Skill and command frontmatter

All rows: a command file accepts the same fields as a skill except `name` and `paths`; an unknown field is ignored silently; booleans accept `yes`/`no`/`on`/`off`/`1`/`0` in any case; YAML that does not parse loads the skill with no fields `[docs:skills]`.

### A6a. `effort`

**Contract:** effort level "for the rest of the current turn"; overrides the session level but not `CLAUDE_CODE_EFFORT_LEVEL`; with `context: fork` it sets the forked subagent's level instead; values `low`, `medium`, `high`, `xhigh`, `max`, depending on the model `[docs:skills]`. A subagent with no `effort` of its own inherits "a level set only for the current turn, such as a skill's `effort`" `[docs:sub-agents]`. The hook stdin `effort.level` and `$CLAUDE_EFFORT` include a skill's level `[docs:hooks]`.
**Since 2.1.322:** same, except the earlier research also found an integer form in the binary; the 2.1.346 documents list only the five names. Treat integers as `[not verified]`.
**Pi side:** `pi.setThinkingLevel()` / `getThinkingLevel()` `[pkg:types.d.ts@1.9.1]` lines 1359-1364; restore on `agent_end`. No blocker. "Turn" here is Claude's glossary turn (one user message and the response), which maps to Pi's agent run, not Pi's `turn_start`.
**Complexity:** LOW. **Depends on:** the command/skill invocation path (typed `/name` and `run_plugin_command`, D-CF3-01).

### A6b. `disallowed-tools`

**Contract:** tools removed from the available pool while the skill is active; space- or comma-separated string or YAML list; "In the main conversation, the restriction applies during the turn in which you or Claude invoke the skill"; it cannot remove `EndConversation` while any other tool remains `[docs:skills]`.
**Since 2.1.322:** the earlier wording was "until the next user message"; the 2.1.346 wording is "during the turn". Same window.
**Unverified:** whether a specifier entry such as `Bash(git push *)` removes the whole tool for skills, as it does for agents `[docs:sub-agents]` `[not verified]` for skills.
**Pi side:** `pi.getActiveTools()`/`setActiveTools()` `[pkg:types.d.ts@1.9.1]` line 1350; restore at run end; tool names need the Claude-to-Pi map (`CLAUDE_TO_PI_TOOL_NAMES`). No blocker.
**Complexity:** LOW. **Depends on:** the tool-name map, run-end restore shared with A6a and B4.

### A6c. `context: fork`, `agent`, `background`

**Contract** `[docs:skills]`: `context: fork` starts a new subagent of the type in `agent` (default `general-purpose`; built-ins `Explore`, `Plan`, `general-purpose`, or a custom agent) with the skill content as its prompt; it does not see the conversation. It runs in the background by default; `background: false` waits for the result in the invoking turn. It also waits, whatever `background` says, in the VS Code panel, with `-p`, with the Agent SDK, with `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1`, when the same skill is already running, and when a session-scoped scheduled task fires it. A backgrounded fork gets the narrower background tool set. `model` and `effort` apply to the forked subagent.
**Built-in agent types** `[docs:sub-agents]`: `Explore` (no Edit/Write/NotebookEdit; parent's model; starts without CLAUDE.md and git status), `Plan` (same tool limits; plan mode), `general-purpose` (all subagent tools), and helpers `claude`, `statusline-setup`, `claude-code-guide`, `web-fetch`. An `Agent` call without `subagent_type` fails with `subagent_type is required` when there is no `general-purpose` agent. A user or project agent named `Explore` overrides the built-in.
**Since 2.1.322:** same contract; `background` default `true` still holds. New: the list of cases that wait anyway, and the `claude` and `web-fetch` helpers.
**Pi side:** pi-subagents has no `Explore`, `Plan`, or `general-purpose` (its built-ins are `scout`, `researcher`, `evidence-auditor`, `worker`, `reviewer`, `oracle`, `delegate`) `[2.1.322]` against 0.88.0. A built-in name needs a mapping decision (for example `Explore` to `scout`, `general-purpose` to `worker`): a **maintainer decision**. Spawning goes through pi-subagents' RPC spawn; a foreground (`background: false`) run needs a way to wait for the result inside the invoking turn.
**Complexity:** HIGH. **Depends on:** pi-subagents spawn API, the agents bridge names, A6a/B4 for the fork's model and effort.

### B4. `model`

**Contract** `[docs:skills]`: the model for the turn when the **user** runs the skill with `/name`; `/model` values or `inherit`. "When Claude runs the skill, the session keeps its model." The same can happen (model kept) in plan mode, auto mode, or under model restrictions. With `context: fork` the value is the forked subagent's per-invocation model.
**Since 2.1.322:** the earlier research said "rest of turn; inherit". New and important: **the model-invoked path does not switch the model**. A requirement must not switch on `run_plugin_command` or the model's skill path.
**Unverified:** whether the switch fires `PreModelSwitch`/`PostModelSwitch` `[not verified]`; the `source` value it would carry.
**Pi side:** `pi.setModel(model)` `[pkg:types.d.ts@1.9.1]` line 1357 and `ctx.modelRegistry.find` for alias resolution; restore at run end. It fires Pi's `model_select`, which a `PostModelSwitch` bridge (A3) would see: the requirement must decide whether that counts.
**Complexity:** MEDIUM (alias mapping to Pi models). **Depends on:** A3 interplay, the typed-expansion resolver.

### B5. Skill frontmatter `hooks`

**Contract** `[docs:hooks]` `[docs:skills]`

- Same format as settings hooks, keyed by event. All events are accepted (no restriction is documented).
- Lifetime: "these don't run before you or Claude invoke the skill. They're removed when you exit or leave the conversation with a command such as `/clear` or `/resume`."
- `once: true`: removed after its first **successful** run; a failed, exit-2, or timed-out run leaves it. Honored only in skill frontmatter; ignored in settings files and agent frontmatter.
- Project-skill frontmatter hooks follow the settings-file workspace trust rule (they can run under `-p` in an untrusted folder).
- Limits (2.1.304+): per source of skills (project, personal folder, each plugin) per session, at most 1,024 hooks and 16,384 matcher characters; a matcher with several hooks counts once per hook; past the limit the skill registers none of its hooks and the debug log says `registers none of its hooks`. Under `strictPluginOnlyCustomization` with `hooks`, plugin skills keep their frontmatter hooks.
- Typed versus model path: the documents say "you or Claude invoke", so both paths register.

**Since 2.1.322:** the earlier research said "registered on invoke for the rest of the session". **Changed**: the documents now say they are removed at exit, `/clear`, or `/resume`. D-CF5-17 (plugin `hooks.json` ignores `once`) still matches upstream (once is skill-frontmatter only).

**Unverified:** whether `/compact` or `/fork` keeps them `[not verified]`; whether the limit counts `once` hooks after removal.

**Pi side:** registration at invocation needs a hook on both invocation paths. The typed path and `run_plugin_command` are the extension's own code. The model's own skill read (Pi reads the file itself) gives no extension hook: SKILLMODEL-01 records that gap and the D-CF2-10 upstream report asks Pi for one. **Blocker** for the model path only: the missing API is a Pi event when the model loads a skill (for example `skill_invoke` with the skill path and source). `/clear` and `/resume` map to Pi's `session_start` reasons (`new`, `resume`); the routing table is per session already.
**Complexity:** MEDIUM. **Depends on:** the hooks runtime's routing table (`createHooksRuntime`), a per-session dynamic source, the limits counter.

### B7. `user-invocable: false` and `disable-model-invocation: true`

**Contract**

| Field | `/` menu | Typed `/name` | Model invocation | Description in model context |
| --- | --- | --- | --- | --- |
| default | listed | runs | allowed | yes |
| `disable-model-invocation: true` | listed | runs | blocked | no; also not preloaded into subagents and not run by a session-scoped scheduled task |
| `user-invocable: false` | hidden | refused | allowed | yes |

`[docs:skills]`. Typed in mid-message after plain text, `/deploy` does not run; it gives Claude permission to run the skill for that message, including a `disable-model-invocation` skill ("If Claude tries when your message doesn't include `/deploy` as a separate word with no punctuation attached, Claude Code blocks the call") `[docs:skills]` `[changelog]`.

Refusal texts:
- Typed `/name` for `user-invocable: false`: `This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "<name>" skill...` (the binary holds `This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "` followed by a template break, and the event code `cmd_not_user_invocable`) `[bin]`. The text after the name is not recoverable from bytecode `[not verified]`.
- Model call of a `disable-model-invocation` skill: the binary holds the fragment ` tool due to disable-model-invocation.` and a separate fragment `/<name> directly in the main conversation. The skill "` `[bin]`. The changelog says "Claude is now told to ask you to run the skill instead of replicating its workflow" `[changelog]`. The whole sentence is not recoverable `[not verified]`.
- `skillOverrides` settings: `user-invocable-only` hides from the model but keeps `/name`; `name-only` lists without description; `off` hides from both `[bin]` `[changelog]`.

**Since 2.1.322:** same contract. The project keeps `user-invocable: false` skills listed and runnable (D-CF1-09, D-CF3-02, D-CF2-09); closing this row reverses those decisions (maintainer decision). New: the mid-message permission rule, the scheduled-task rule, and the partial refusal texts.

**Pi side:** hiding from the `/` menu and refusing the typed call are the extension's own commands (prompt templates and the alias handler). Hiding the description from the model for `disable-model-invocation` and blocking the model's read: Pi decides what the model sees about skills; the extension can omit the skill from `resources_discover` but then the typed `/name` also disappears. **Blocker** for an exact split: the missing API is a per-skill Pi flag for "not in the model's list" (Pi skill frontmatter `disable-model-invocation`, if Pi honors it, was not checked `[not verified]`).
**Complexity:** MEDIUM. **Depends on:** D-CF1-09/D-CF3-02 reversal, the typed-expansion resolver, `run_plugin_command`.

---

## Category 6: Agent fields

### C2. Plugin agent `maxTurns`, `isolation`, `memory`, and ignored fields

**Contract (2.1.346)**

- Plugin agents support: `name`, `description`, `model`, `effort`, `maxTurns`, `autoCompactWindow`, `tools`, `disallowedTools`, `skills`, `memory`, `background`, `omitClaudeMd`, `isolation`, `color`, `experimental.cacheTtl`. They ignore `permissionMode`, `hooks`, `mcpServers`, `initialPrompt` `[docs:plugins_components]` (`plugins/components`). The binary holds `, which is ignored for plugin agents. Define the agent in .claude/agents/ to use` `[bin]`. An unknown top-level field is logged as `does not recognize or apply` (2.1.296+) `[docs:sub-agents]`.
- A plugin agent whose frontmatter has no `name` or does not parse still loads, under its file name `[docs:sub-agents]`.
- `maxTurns`: maximum agentic turns; "When the subagent reaches the limit, Claude Code returns its output marked as partial, and Claude can resume it" (partial marking since 2.1.246) `[docs:sub-agents]`. An invalid value gives `has invalid maxTurns '<v>'. Must be a positive integer.` `[bin]`.
- `isolation`: only `worktree`. The copy branches from the default branch, not the parent's `HEAD`; Claude Code can remove the worktree if the subagent made no changes `[docs:sub-agents]`. (The `Agent` tool's own `isolation` input also takes `remote`; A1.)
- `memory`: `user` (`~/.claude/agent-memory/<name-of-agent>/`), `project` (`.claude/agent-memory/<name-of-agent>/`), `local` (`.claude/agent-memory-local/<name-of-agent>/`). With memory on, the system prompt holds read/write instructions and the first 200 lines or 25 KB of `MEMORY.md`, and Read, Write, Edit are added to the tools (remove one with `disallowedTools`). Turning auto memory off (`autoMemoryEnabled`, `CLAUDE_CODE_DISABLE_AUTO_MEMORY`) makes the field do nothing `[docs:sub-agents]`. The binary's scope description uses `<agentType>` for the folder name `[bin]`.

**Since 2.1.322:** field lists unchanged. New: the partial-output-and-resume behavior of `maxTurns`; worktree base branch and cleanup; the auto-memory switch.

**Unverified:** the folder name for a plugin agent (`<plugin>:<agent>` contains `:`, which is not a valid folder character on Windows) `[not verified]`.

**Pi side:** pi-subagents (0.88.0 per `[2.1.322]`, not re-read at the 0.89.2 floor): no turn budget (removed in 0.59.0), worktree only as a per-call option, `memory` as `{scope: project | user, path}` since 0.33.0, no `local` scope. So: `maxTurns` is a **blocker** (missing API: a per-agent `maxTurns` frontmatter field in pi-subagents that ends the run with a partial marker); `isolation` needs a per-agent default (missing API: a frontmatter `isolation: worktree` in pi-subagents, or the bridge injects it per call if the spawn path allows); `memory` maps `user` and `project` with an explicit `path`, `local` is a **blocker** (missing scope) unless `path` alone gives the same result, which is a maintainer decision (AGTMEM-01). The ignored fields are already dropped by the agents bridge; the requirement is to confirm that `permissionMode`, `hooks`, `mcpServers`, `initialPrompt` are dropped with the same report.
**Complexity:** MEDIUM. **Depends on:** `bridges/agents/frontmatter.ts`, pi-subagents frontmatter support.

---

## Feature Landscape (for the roadmap)

### Table stakes (a plugin author expects these to work)

| Feature | Why expected | Complexity | Notes |
| --- | --- | --- | --- |
| A2 manifest and entry `hooks` merge | Real plugins declare hooks in `plugin.json`; today they install as partial | MEDIUM | Contract fully known; reverses D-CF5-20 |
| A1 `Agent` tool hooks | `PreToolUse`/`PostToolUse` on `Agent` is the documented way to see subagent results | MEDIUM | Matcher alias `Task` unverified |
| A5 hook env (three of four) | Hook scripts read `CLAUDE_PID`, `CLAUDE_EFFORT`, `CLAUDE_CODE_CHILD_SESSION` | LOW | Leave `CLAUDE_CODE_SESSION_ATTENDED` out |
| A6a/A6b `effort`, `disallowed-tools` | Common frontmatter in skills | LOW | Pi API exists |
| B4 `model` (typed path only) | Common frontmatter | MEDIUM | Model path must not switch |
| B7 invocation flags | Upstream semantics that users learned | MEDIUM | Reverses D-CF1-09 et al.; one Pi gap |
| C2 agent fields | Plugin agents use `maxTurns`, `memory` | MEDIUM | Two pi-subagents gaps |

### Differentiators

| Feature | Value | Complexity | Notes |
| --- | --- | --- | --- |
| A3 `PostModelSwitch` | Observes `/model` changes; cheap on `model_select` | LOW | `PreModelSwitch` blocked on Pi |
| B6 `Notification` `idle_prompt` | Desktop-notify scripts work | LOW | Other types have no Pi source |
| B2 `prompt` hooks | Model-judged gates without a script | MEDIUM | NFR-5 decision, model choice |
| B1 `http` hooks | Webhook-style plugins | MEDIUM | NFR-5 and fetch-chokepoint decisions |
| A4 `SubagentStart`/`SubagentStop` in a background child | Subagent lifecycle hooks | HIGH | Foreground blocked on pi-subagents |
| B5 skill frontmatter `hooks` (typed path) | Skill-scoped guards | MEDIUM | Model path blocked on Pi |

### Anti-features

| Feature | Why requested | Why problematic | Alternative |
| --- | --- | --- | --- |
| Inventing a `CLAUDE_CODE_SESSION_ATTENDED` value | Completes the HOOKENV-01 list | No upstream contract exists; any value is a guess users would rely on | Leave it unset and record the reason |
| `agent` hooks through an own agent loop | Completes the handler types | That loop is a subagent runner (Group D, out of scope) | Wait for pi-subagents turn limit and structured output |
| `mcp_tool` hooks through an own MCP client | Avoids the Pi gap | Group D, out of scope | Ask Pi for `executeTool` in event handlers |
| Switching the model when the model invokes a `model:` skill | Seems consistent | Upstream keeps the session model on that path | Switch on typed `/name` only |
| Firing tool hooks for a `!` line before the probe | Seems safe | Upstream behavior unknown | Probe first |

## Feature Dependencies

```
A2 manifest/entry hooks merge (resolver)
    └──enables──> every event row reaching plugins that declare hooks in plugin.json

A1 Agent tool name map
    └──required by──> A4 matcher on agent types (scoped names via agents index)

A3 PostModelSwitch ──interacts──> B4 skill `model` (setModel fires model_select)

A6a effort ──shares run-end restore──> A6b disallowed-tools ──shares──> B4 model
A6a effort ──must agree with──> A5 CLAUDE_EFFORT and stdin `effort` (D-PG6-10)

B2 prompt hooks ──response appliers reused by──> B3 agent hooks
B1 http hooks ──shares JSON output parser with──> command hooks

A6c context: fork ──requires──> pi-subagents spawn + built-in name mapping
C2 agent fields ──requires──> pi-subagents frontmatter support
```

- A2 first: until the merge lands, a plugin that declares hooks in `plugin.json` installs as partial, and every new event row is invisible for it.
- A6a, A6b, B4 share one "apply for this run, restore at run end" mechanism; build it once.
- B2 before B3: B3 reuses B2's `{ok, reason}` appliers.

## MVP Definition

### Launch with
- [ ] A2 manifest and entry `hooks` merge, with the three upstream error texts.
- [ ] A5 `CLAUDE_PID`, `CLAUDE_EFFORT`, `CLAUDE_CODE_CHILD_SESSION`.
- [ ] A6a `effort`, A6b `disallowed-tools`, B4 `model` (typed path), with one restore mechanism.
- [ ] A3 `PostModelSwitch` on `model_select`.
- [ ] A1 `Agent` tool name and payload map (matcher `Agent`; `Task` only after a probe).

### Add after
- [ ] B6 `idle_prompt`.
- [ ] B7 invocation flags (needs the D-CF1-09 reversal decision).
- [ ] B5 skill hooks on the typed and `run_plugin_command` paths.
- [ ] B1 `http`, B2 `prompt` (each after its NFR-5 decision row).
- [ ] A4 in background children.
- [ ] C2 `memory` (`user`, `project`), `isolation`.

### Blocked (file upstream requests)
- [ ] A3 `PreModelSwitch`: Pi cancellable `model_before_select`.
- [ ] C1 `mcp_tool`: Pi `executeTool` on the event-handler context.
- [ ] B3 `agent`: pi-subagents turn limit and structured output.
- [ ] A4 foreground: pi-subagents start/stop events with continue result, or extension load in foreground children.
- [ ] C2 `maxTurns` and `memory: local`: pi-subagents fields.
- [ ] B5 and B7 on the model's own skill read: Pi skill-invocation event or per-skill model-visibility flag.

## Feature Prioritization Matrix

| Feature | User value | Implementation cost | Priority |
| --- | --- | --- | --- |
| A2 hooks merge | HIGH | MEDIUM | P1 |
| A5 env vars | MEDIUM | LOW | P1 |
| A6a/A6b/B4 frontmatter | HIGH | MEDIUM | P1 |
| A3 PostModelSwitch | MEDIUM | LOW | P1 |
| A1 Agent tool hooks | HIGH | MEDIUM | P1 |
| B6 idle_prompt | MEDIUM | LOW | P2 |
| B7 invocation flags | MEDIUM | MEDIUM | P2 |
| B5 skill hooks | MEDIUM | MEDIUM | P2 |
| B2 prompt hooks | MEDIUM | MEDIUM | P2 |
| B1 http hooks | MEDIUM | MEDIUM | P2 |
| A4 subagent events | MEDIUM | HIGH | P2 |
| C2 agent fields | MEDIUM | MEDIUM | P2 |
| A6c context: fork | MEDIUM | HIGH | P3 |
| C3 `!` line hooks | LOW | LOW | P3 (probe first) |
| B3 agent hooks, C1 mcp_tool hooks | LOW | HIGH | P3 (blocked) |

## Peer feature analysis

| Feature | pi-code | @anthara/pi-claude | This project's plan |
| --- | --- | --- | --- |
| `PostModelSwitch` | runs it on Pi's `model_select` (README, per the 2026-12-13 HKMS-01 note) `[not verified]` here | same (README, per the same note) `[not verified]` here | same event; add the 5 s delivery and last-target rules |
| Other rows | not read for this pass | not read for this pass | see rows above |

## Sources

- Claude Code documents (fetched 2026-12-14): `https://code.claude.com/docs/en/hooks.md`, `plugins-reference.md`, `plugins/components.md`, `skills.md`, `sub-agents.md`, `settings-reference.md`, `env-vars.md`, `interactive-mode.md`, `tools-reference.md`, `plugin-marketplaces.md`, `commands.md`, `hooks-guide.md`. HIGH.
- Claude Code `CHANGELOG.md` (top entry 2.1.346). HIGH for what it states.
- Claude Code 2.1.346 binary strings (ASCII and UTF-16 extraction). MEDIUM: strings only, no code paths (Bun bytecode).
- Sandboxed probes of 2.1.346 `claude plugin validate|marketplace add|install|details|list`, offline, temporary config. HIGH for what `details`/`list`/`validate` print; not run-time hook firing.
- `@earendil-works/pi-coding-agent` 1.9.1 `dist/core/extensions/types.d.ts`, `dist/core/model-registry.d.ts`; `@earendil-works/pi-agent-core` `dist/types.d.ts`. HIGH.
- `docs/research/parity-gaps/{hooks,skills-commands,subagents}.md` (2.1.322), `.planning/BACKLOG.md` (HOOKENV-01, HOOKMERGE-01, HKMS-01, SAEVT-01, AGTMEM-01, SKILLMODEL-01), `.planning/PROJECT.md` decision rows, `docs/hooks-compatibility.md`, `extensions/pi-claude-marketplace/domain/components/hook-tool-names.ts`, `bridges/agents/convert.ts`.

---
*Feature research for: Claude Code run-time parity gaps (runtime-gaps)*
*Researched: 2026-12-14*
