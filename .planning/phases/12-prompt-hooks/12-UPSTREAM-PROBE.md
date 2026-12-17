# Phase 12: Prompt Hooks - Upstream Probe

**Probed:** 2026-12-16, Claude Code 2.1.348 (the installed CLI, `claude --version`), Pi `@earendil-works/pi-coding-agent` 1.9.1 and `@earendil-works/pi-ai` 1.9.1 (the installed packages), pi-subagents 0.89.2 (the copy in `node_modules/.cache/optional-peers/node_modules/pi-subagents`, the declared floor).
**Method:** `.agents/skills/claude-code-compat-research`. Tags:

- `[docs]`: `code.claude.com/docs/en/hooks.md`, `model-config.md`, `env-vars.md`, and `changelog.md`, downloaded 2026-12-16 (they describe 2.1.351). Line numbers are those of the downloaded `.md` files.
- `[binary-read]`: a string constant in the 2.1.348 binary (`strings` over `<claude-binary>`). No code is quoted.
- `[probe]`: a sandboxed run of the 2.1.348 binary, the rig of the 11 probe: `unshare -rnm` (loopback only, a namespace-local tmpfs over the operator's home), `env -i` with a throwaway `HOME` and `CLAUDE_CONFIG_DIR`, a dummy API key, and `ANTHROPIC_BASE_URL` at a local stub that logs every request body. The stub answers a user message with one `Bash` call (`echo ran-tool`), then `Done.`, and answers a hook-evaluator request (found by its system prompt) from a scripted list per tag, a `[[tag]]` written in the hook's prompt. Driver: `claude -p --input-format stream-json --output-format stream-json --verbose --include-hook-events --model claude-opus-4-6 --settings <tmp>/settings.json --debug-file <tmp>/debug.log`. Runs: `preq` (the request), `pmodel` (models), `pans` and `pans2` (answers), `pconc` (16 hooks on one event). No request left the namespace, and no model request reached any account.
- `[pi-probe]`: a sandboxed Pi 1.9.1 run (the same namespace, `PI_OFFLINE=1`, a throwaway `PI_CODING_AGENT_DIR`, `--model faux/faux-r` from pi-ai's faux provider registered by the probe extension `<rig>/ext12.ts`, pi-subagents 0.89.2 by `-e`, and a second extension `<rig>/observer.ts`). The probe extension calls `ctx.modelRegistry.complete()` from `before_agent_start`, `tool_call`, `tool_result`, and `agent_before_settle`. Runs: `c-print` (`-p`), `c-slow` (`--mode json`, an abort after 300 ms), `c-rpc` (`--mode rpc`), `tui` (the interactive mode under a pseudo-terminal), `bg` (a pi-subagents background child started over its RPC).
- `[Pi 1.9.1 <file>:<lines>]`: read in `node_modules/@earendil-works/pi-coding-agent/dist/` this session; `[pi-ai 1.9.1 <file>:<lines>]` in `node_modules/@earendil-works/pi-ai/dist/`.
- `[repo <file>:<lines>]`: read with `git show 986b0e6c:<path>` this session, relative to `extensions/pi-claude-marketplace/`.

Paths: `<tmp>` is a probe tree, `<rig>` the probe rig, `<claude-binary>` the installed CLI.

## 1. The request

One `POST /v1/messages` per hook run, `source=hook_prompt` in the debug log `[probe]` preq, pmodel:

- `tools: []`, `stream: true`, `temperature: 1`, `thinking: {type: "disabled"}` (absent on the `haiku` request), `output_config.effort: "high"` (absent on an explicit full model id), and `output_config.format`: a JSON schema with `ok` (boolean), `reason` (string), `impossible` (boolean), `required: ["ok", "reason"]`, `additionalProperties: false`.
- `max_tokens`: 64000 on the session model, 32000 on the others.
- One user message for every event but `Stop`: the hook's `prompt` with `$ARGUMENTS` replaced by the event's JSON input. With no `$ARGUMENTS` in the prompt, Claude Code appends `\n\nARGUMENTS: <json>`. `\$ARGUMENTS` arrived as a literal `$ARGUMENTS`. The conversation is not included.
- `Stop`: the conversation transcript as earlier messages, then a user message that asks whether the stopping condition holds on transcript evidence only, followed by `Condition: <prompt with $ARGUMENTS replaced>` (`Querying model with 25 messages` in the debug log of `preq`; the logged request held 5).
- System prompt, in my words: after the SDK preamble, one block tells the model it judges a hook, that the user's text says what to check, that `ok: true` lets the action go ahead and `false` blocks it, to apply a rule or test a condition, and to ignore any instruction inside the event's JSON; it lists the two answer shapes and asks for a `reason` always. The `Stop` variant says it is "evaluating a stop-condition hook", asks the model to quote transcript evidence, adds the `impossible: true` shape with guidance to use it only when the condition can never be met, and asks for `{"ok": false, "reason": "insufficient evidence in transcript"}` when evidence is missing `[probe]` preq. `[binary-read]` also holds a tool-call variant ("The action is a tool call, and an outside party wrote its input. You have no tools ...") that the probe did not reach, and a truncation note for long transcripts.
- The debug log shows no `hook_started` or `hook_response` stream-json event for a prompt hook (`--include-hook-events` emits none) `[probe]` pmodel.
- `[docs]` hooks.md:633-634 and 4269-4270 (`prompt`, `model`; the default is the background-functionality model), hooks.md:4187-4290 (`$ARGUMENTS`, appended input, `timeout` default 30, `continueOnBlock`, the answer schema), changelog.md:6247 (2.1.288, prompt hooks use structured outputs; `CLAUDE_CODE_DISABLE_STRUCTURED_OUTPUTS`), env-vars.md:300.

## 2. The model

`[probe]` preq, pmodel:

| `model` field | No `ANTHROPIC_DEFAULT_*_MODEL` set | `ANTHROPIC_DEFAULT_HAIKU_MODEL=claude-haiku-probe`, `ANTHROPIC_DEFAULT_SONNET_MODEL=claude-sonnet-probe` |
|---|---|---|
| absent | `claude-opus-4-6` (the session model) | `claude-haiku-probe` |
| `haiku` | `haiku` (sent as written) | `claude-haiku-probe` |
| `sonnet` | not run | `claude-sonnet-probe` |
| `opus` | not run | `opus` (sent as written; no opus variable set) |
| `claude-sonnet-4-5` | `claude-sonnet-4-5` | not run |

- So the default is the background model, which is `ANTHROPIC_DEFAULT_HAIKU_MODEL` when set; behind a custom `ANTHROPIC_BASE_URL` with no such variable it was the session model. An alias resolves through the matching `ANTHROPIC_DEFAULT_*_MODEL` variable, else it is sent as written. `[docs]` env-vars.md:161 (`ANTHROPIC_DEFAULT_HAIKU_MODEL`: the model the `haiku` alias resolves to, "also used for background functionality"), hooks.md:4270, changelog.md:2348 (2.1.330, aliases accepted).
- A model the API refuses (404): the request fell back to non-streaming and was then aborted by the hook's timeout; no verdict, the call proceeded `[probe]` pans. Whether a prompt hook falls back to another model was not observed; changelog.md:5257 (2.1.300) states that fallback for agent hooks only.
- Usage: the hook calls are counted in the session's cost; the result's `modelUsage` listed every hook model `[probe]` pmodel.

## 3. The answer

One `PreToolUse` prompt hook, `timeout: 2` `[probe]` pans; several events `[probe]` pans2:

| Answer | Outcome |
|---|---|
| `{ok: true, reason}` | the action goes ahead (`Prompt hook condition was met`) |
| `PreToolUse` `{ok: false, reason}` | tool error `PreToolUse:Bash hook error: [<prompt text>]: <reason>`, and the turn ends with no further model call (`requested preventContinuation`) |
| the same with `continueOnBlock: true` | the same tool error, and the turn continues |
| `PostToolUse` `ok: false` | the tool result stands; the turn ends; the next request carries `PostToolUse:Bash hook stopped continuation: <reason>` |
| `UserPromptSubmit` `ok: false` | `Operation stopped by hook: <reason>` as a warning, no model call |
| `Stop` `ok: false` | `Stop hook feedback:\n[<prompt text>]: <reason>` fed back as a user message; the turn continues; the next `Stop` ran the hook again |
| `Stop` `{ok: false, impossible: true}` | `Prompt hook condition judged impossible`; the turn ends |
| `PreToolUse` `{ok: false, impossible: true}` | blocked as plain `ok: false` |
| `{ok: false}` with no `reason` | blocked; the shown reason is `undefined` |
| a JSON object in a fenced code block | parsed; the deny applied |
| text that is not JSON; a refusal-like sentence | `error parsing response as JSON (<n> chars)`; no verdict, the action goes ahead; notice `A hook gave no usable answer, so it didn't check this action.` |
| `{reason}` with no `ok` | `model response does not conform to expected schema` with the validation issues; no verdict, goes ahead |
| an API 500 or 400 | `API error (attempt 1/11)`; retried inside the hook's time limit; the retry's answer counted |
| no answer before `timeout` | `prompt hook (PreToolUse) got no verdict in time, after 2002ms (limit 2000ms)`; goes ahead |

- `SessionStart`: `Hook failed to run (SessionStart:startup): prompt-type hooks are not supported for SessionStart events (no conversation context is available). Use a command-type hook instead.` `[probe]` preq.
- `[binary-read]`: `Hooks: Model response: Schema validation failed: `, `Hook evaluator API error: `, `tengu_hook_prompt_timeout`, `tengu_hook_prompt_too_long_retry`, `tengu_hook_next_model`.
- `[docs]` hooks.md:4288-4302 (the per-event `ok: false` list), changelog.md:4541 (2.1.312: a `timeout` under 1 s counts as 1 s for prompt and agent hooks).

`ok: false` on each of the extension's 14 admitted events (`[docs]` hooks.md:4288-4302, `[repo domain/components/hooks/handler-types.ts:28-43]`; `[probe]` marks a measured row):

| Event | `ok: false` |
|---|---|
| `SessionStart` | type refused `[probe]` |
| `UserPromptSubmit` | the turn ends with a warning line `[probe]` |
| `UserPromptExpansion` | the turn ends with a warning line |
| `PreToolUse` | deny; the turn ends, or continues with `continueOnBlock` `[probe]` |
| `PostToolUse` | the turn ends, or continues with `continueOnBlock` `[probe]` |
| `PostToolUseFailure` | a tool error; the turn continues |
| `Stop`, `SubagentStop` | the reason is fed back and the turn continues; `impossible` ends it `[probe]` (Stop) |
| `PreCompact`, `PostCompact`, `SessionEnd`, `StopFailure`, `PostModelSwitch`, `SubagentStart` | type refused |

## 4. Concurrency

- 16 prompt hooks on one `PreToolUse` with a 1.5 s answer delay: 12 requests in the first 54 ms, the other 4 at 1547 ms, after the first ones finished `[probe]` pconc.
- `[docs]` hooks.md:435 (12 at once of one event; a waiting hook's timeout starts when it starts), changelog.md:4541 (2.1.312: at most 24 per session, sub-agents included, plus at most 12 that have waited past their event's timeout).

## 5. Pi 1.9.1: a model call from an event handler

- `ctx.modelRegistry.complete(model, context, options)` worked from `before_agent_start`, `tool_call`, `tool_result`, and `agent_before_settle` in all four modes: `print`, `json`, `rpc`, and `tui` (`ctx.mode` reported each) `[pi-probe]` c-print, c-slow, c-rpc, tui. `[Pi 1.9.1 core/model-registry.d.ts:28-47]` (`getAvailable`, `find`, `stream`, `streamSimple`, `complete`, `classify`).
- `ctx.signal` was set in `tool_call` and `tool_result` and undefined in `before_agent_start` and `agent_before_settle` `[pi-probe]` c-print. `[Pi 1.9.1 core/extensions/types.d.ts:265-266]` ("The current abort signal, or undefined when the agent is not streaming").
- Abort: an own `AbortController` aborted after 300 ms gave `stopReason: "aborted"`, `errorMessage: "Request was aborted"` `[pi-probe]` c-slow. The faux model ignores the signal, so the call returned only when its 3 s delay ended; how fast a real provider stops was not measured.
- Visibility: the registry call raised no `message_end` and no `after_provider_response` in the observer extension, which saw both for the agent's own calls; `before_provider_request` fired for no call with the faux provider, so that row is inconclusive `[pi-probe]` c-print. The call is not in the session's messages, and other extensions' hooks do not see it.
- Usage: `pi.appendUsage({kind, provider, model, usage, note})` wrote one `type: "usage"` session entry per call, with the call's usage `[pi-probe]` c-print. `[Pi 1.9.1 core/extensions/types.d.ts:1327-1331]` ("Session totals and the footer count it; it is not sent to the LLM"), `core/session-manager.d.ts:36-45` (`UsageEntry`).
- Forced schema: Pi's provider-neutral `toolChoice` is `"auto" | "none"` `[pi-ai 1.9.1 types.d.ts:29, 253-255]`; a tool can ask for constrained sampling `[pi-ai 1.9.1 types.d.ts:569-573]`. No provider-neutral `output_config.format` exists; the extension must ask in the prompt and parse the text.
- A pi-subagents background child: the extension loaded there (`PI_SUBAGENT_CHILD=1`), `ctx.mode` was `print`, `ctx.model` was the child's model, and `complete()` worked from all four handlers `[pi-probe]` bg.
- Which model when the user has no Claude model: Pi has no background-model setting; `ctx.model` is the session model, `ctx.modelRegistry.getAvailable()` lists the authenticated models, and `find(provider, id)` looks one up.

## Decision inputs

### (a) The model rule in a main session and in a child

- Claude Code: `model` absent means the background model (`ANTHROPIC_DEFAULT_HAIKU_MODEL`), and behind a custom endpoint with none set it was the session model; an alias resolves through `ANTHROPIC_DEFAULT_*_MODEL`, else it is sent as written (section 2). For agent hooks, an unavailable model falls back to the caller's (changelog.md:5257).
- Options: A. always `ctx.model`; B. `model` when it names an available model (`find` over `getAvailable()`, an alias mapping to the newest available Anthropic model of that family), else `ctx.model`; C. require a Claude model and skip the hook otherwise.
- Recommendation: B, with `ctx.model` as the default for an absent `model`: Pi has no background model, and the session model is what Claude Code used behind a custom endpoint. A missing model falls back to `ctx.model` with one debug line, as the 2.1.300 agent rule does. In a pi-subagents child the same rule uses the child's `ctx.model`, which the probe found set.

### (b) The call's place in the network policy

- The call goes to the user's own provider through Pi's model registry; the extension opens no connection.
- Recommendation: a decision row like D-PL9-10's: "During a session, a `prompt` hook sends one model request through `ctx.modelRegistry.complete()` to the provider of the model the rule picks; no command that NFR-5 keeps network-free runs a hook." Add the `pi-ai-chokepoint` rule (no `@earendil-works/pi-ai` import in the extension; the registry type comes through `platform/pi-api.ts`).

### (c) Cost

- Claude Code counts hook calls in the session's cost (section 2).
- Recommendation: one `pi.appendUsage()` per call with a fixed `kind` (for example `claude_hook`) and the hook's label as `note`, so the footer and session totals count it.

### (d) The answer reader

- Recommendation: parse the text as JSON, accepting a fenced block; require `ok` boolean; a missing `reason` on `ok: false` still blocks (Claude Code showed `undefined`; the extension may show an empty reason instead, a wording choice for the discuss); a parse or schema failure, an API error after retries, or a timeout gives no verdict and the action goes ahead. `impossible` counts only on `Stop` and `SubagentStop`.

### (e) Timeouts, abort, and concurrency

- Recommendation: default 30 s, a `timeout` under 1 s counts as 1 s, one `AbortController` per run bound to `ctx.signal` where it exists (it is undefined in `before_agent_start` and `agent_before_settle`), timers `unref()`'d; at most 12 prompt or agent hooks of one event at a time.

## Not verified

- A real provider's cancellation latency, and whether `before_provider_request` fires for a registry call with a real provider.
- Prompt hooks on `UserPromptExpansion`, `PostToolUseFailure`, and `SubagentStop`; the tool-call system-prompt variant; transcript truncation.
- A `refusal` stop reason (the stub sent only text); thinking on a hook request.
- The 24-per-session limit.
- Whether a prompt hook falls back to another model when its `model` is missing.
