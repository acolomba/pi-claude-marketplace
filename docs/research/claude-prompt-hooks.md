# Claude Code prompt hooks

This report is from 2026-12-16, with an update of 2026-12-21. The parity ledger under `docs/parity/` holds the current state.

A prompt hook asks a model to judge an action. Claude Code 2.1.348 sent the event input without tools. A negative answer could stop the action. A malformed answer left it unchecked. Stop requests also sent conversation history.

## Sources and method

The original probe ran on 2026-12-16 with Claude Code 2.1.348, Pi `@earendil-works/pi-coding-agent` 1.9.1, `@earendil-works/pi-ai` 1.9.1 and pi-subagents 0.89.2. The method followed `.agents/skills/claude-code-compat-research`.

- `[docs]` refers to `hooks.md`, `model-config.md`, `env-vars.md` and `changelog.md` downloaded from `code.claude.com/docs/en/` on 2026-12-16. Line numbers refer to those copies, which described 2.1.351.
- `[binary-read]` identifies strings in the 2.1.348 executable. A string alone gives no evidence that the probe reached that code.
- `[probe]` marks the original Claude Code runs. `[PROBE]` marks the separate follow-up runs p12a and p12b.
- `[pi-probe]` marks Pi runs with a local faux provider. `[Pi 1.9.1]` and `[pi-ai 1.9.1]` refer to installed package source relative to each package's `dist/` directory.
- `[repo]` identifies the extension at `986b0e6c`, the follow-up at `e75d5380` or the updated handler table at `3fae68fd`. `[assumed]` identifies cases without measurements.

Confidence is high for the measured cases on those versions. Documentation alone gives less certainty. The unmeasured cases at the end remain open.

The probes used `unshare -rnm` with loopback only and a temporary filesystem over the operator's home. Under `env -i`, the driver used a temporary `HOME` and `CLAUDE_CONFIG_DIR`, a dummy key and `ANTHROPIC_BASE_URL` pointing to a local stub. It logged request bodies and scripted one Bash call (`echo ran-tool`), then `Done.` It recognized hook requests by the system text and chose replies by a synthetic `[[tag]]` in the hook prompt. No request left the namespace or reached an account.

The driver used this command with `<tmp>` standing for the temporary directory.

```text
claude -p --input-format stream-json --output-format stream-json --verbose --include-hook-events --model claude-opus-4-6 --settings <tmp>/settings.json --debug-file <tmp>/debug.log
```

## Claude Code requests

`[probe]` In `preq` and `pmodel`, each hook evaluation started a streaming `POST /v1/messages` with source `hook_prompt`. The request contained no tools. The temperature was 1. The session model received a 64000-token output limit and the others received 32000. Thinking was disabled except that the Haiku request omitted the field. Effort was high except that the explicit full model ID omitted it.

The request asked for a JSON object with boolean `ok`, string `reason` and boolean `impossible`. The schema required the first two fields and excluded additional properties. The evaluator still accepted a reply without a reason in the scripted test.

The system text told the model to judge the supplied rule, ignore instructions in the event JSON and explain its verdict. True allowed the action and false blocked it. For ordinary events the only user message contained the hook prompt with event JSON in place of `$ARGUMENTS`. With no token, Claude Code appended `\n\nARGUMENTS: <json>`. An escaped `\$ARGUMENTS` arrived as literal `$ARGUMENTS`.

Stop included earlier conversation messages before a final user message containing the condition. Its system text asked for quoted transcript evidence. Missing evidence meant false. Only an unattainable condition justified `impossible: true`. In `preq`, the debug count was 25 messages and the captured request had five. That difference establishes no truncation rule.

`[probe]` In `pmodel`, `--include-hook-events` emitted neither `hook_started` nor `hook_response` for prompt hooks. `[binary-read]` The executable contained a separate tool-call instruction variant, a transcript truncation note and strings for schema errors, timeouts and retries. `[docs]` See hooks.md lines 633-634 and 4187-4302, changelog.md line 6247 and env-vars.md line 300.

### Model selection and cost

`[probe]` The `preq` and `pmodel` runs used a custom endpoint.

| `model` field       | No `ANTHROPIC_DEFAULT_*_MODEL` set    | `ANTHROPIC_DEFAULT_HAIKU_MODEL=claude-haiku-probe`, `ANTHROPIC_DEFAULT_SONNET_MODEL=claude-sonnet-probe` |
| ------------------- | ------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| absent              | `claude-opus-4-6` (the session model) | `claude-haiku-probe`                                                                                     |
| `haiku`             | `haiku` (sent as written)             | `claude-haiku-probe`                                                                                     |
| `sonnet`            | not run                               | `claude-sonnet-probe`                                                                                    |
| `opus`              | not run                               | `opus` (no Opus variable set)                                                                            |
| `claude-sonnet-4-5` | `claude-sonnet-4-5`                   | not run                                                                                                  |

The result's `modelUsage` included every hook model. In `pans`, a 404 led to a non-streaming attempt and then a timeout. The action proceeded without a verdict. The probe did not establish a fallback to another model.

`[docs]` The background model is the default. The Haiku variable also selects the background model. See hooks.md line 4270, env-vars.md line 161 and changelog.md line 2348. The fallback in changelog.md line 5257 describes agent hooks.

### Answers and original event inventory

`[probe]` In `pans`, one PreToolUse hook had a two-second timeout. The `pans2` run covered several events. The examples use synthetic labels.

| Answer                                           | Outcome                                                                                                                                                |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `{ok: true, reason}`                             | the action goes ahead (`Prompt hook condition was met`)                                                                                                |
| `PreToolUse` `{ok: false, reason}`               | tool error `PreToolUse:Bash hook error: [<prompt text>]: <reason>`, and the turn ends with no further model call (`requested preventContinuation`)     |
| the same with `continueOnBlock: true`            | the same tool error, and the turn continues                                                                                                            |
| `PostToolUse` `ok: false`                        | The tool result stood. The turn ended. The next request carried `PostToolUse:Bash hook stopped continuation: <reason>`                                 |
| `UserPromptSubmit` `ok: false`                   | `Operation stopped by hook: <reason>` as a warning, no model call                                                                                      |
| `Stop` `ok: false`                               | `Stop hook feedback:\n[<prompt text>]: <reason>` fed back as a user message. The turn continued. The next `Stop` ran the hook again                    |
| `Stop` `{ok: false, impossible: true}`           | `Prompt hook condition judged impossible`. The turn ends.                                                                                              |
| `PreToolUse` `{ok: false, impossible: true}`     | blocked as plain `ok: false`                                                                                                                           |
| `{ok: false}` with no `reason`                   | Blocked. The displayed reason was `undefined`                                                                                                          |
| a JSON object in a fenced code block             | The parser accepted the denial.                                                                                                                        |
| text that is not JSON or a refusal-like sentence | `error parsing response as JSON (<n> chars)`. No verdict. The action proceeded. Notice `A hook gave no usable answer, so it didn't check this action.` |
| `{reason}` with no `ok`                          | `model response does not conform to expected schema` with the validation issues. No verdict. The action proceeded.                                     |
| an API 500 or 400                                | `API error (attempt 1/11)`. Claude Code retried inside the hook's time limit. The retry's answer counted                                               |
| no answer before `timeout`                       | `prompt hook (PreToolUse) got no verdict in time, after 2002ms (limit 2000ms)`. The action proceeded.                                                  |

The original inventory covered 14 events. The table combines `[docs]` hooks.md lines 4288-4302 with `[repo]` `domain/components/hooks/handler-types.ts` at `986b0e6c`. The probe measured the marked outcomes. The later p12b run established the PostToolUse case with `continueOnBlock: true`. SessionStart reported that it had no conversation context for a prompt hook.

| Event                                                                                        | `ok: false`                                                                          |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `SessionStart`                                                                               | type refused `[probe]`                                                               |
| `UserPromptSubmit`                                                                           | the turn ends with a warning line `[probe]`                                          |
| `UserPromptExpansion`                                                                        | the turn ends with a warning line                                                    |
| `PreToolUse`                                                                                 | Deny. The turn ends, or continues with `continueOnBlock` `[probe]`                   |
| `PostToolUse`                                                                                | the turn ends, or continues with `continueOnBlock` `[probe]`                         |
| `PostToolUseFailure`                                                                         | A tool error. The turn continues                                                     |
| `Stop`, `SubagentStop`                                                                       | the reason is fed back and the turn continues. `impossible` ends it `[probe]` (Stop) |
| `PreCompact`, `PostCompact`, `SessionEnd`, `StopFailure`, `PostModelSwitch`, `SubagentStart` | type refused                                                                         |

`[repo]` The current table at `3fae68fd` adds Notification. That brings the inventory to 15 events, seven that admit prompt hooks and eight type mismatches. Notification is a mismatch.

### Follow-up measurements on 2026-12-16

`[PROBE]` The second series used the same isolated stub and Claude Code 2.1.348. Each request selected the session model `claude-opus-4-6`, temperature 1, disabled thinking, no tools, a 64000-token limit and the JSON schema above. Both post-tool events used the general evaluator instructions.

| Run  | Event and answer                                | Observed outcome                                                                                                                                          |
| ---- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| p12a | UserPromptExpansion, false                      | A warning gave the reason. The event set `prevent_continuation: true`. No main model request followed.                                                    |
| p12a | PostToolUseFailure, false                       | The tool error remained and included the hook's reason. The debug log requested a stop, but the next main request ran.                                    |
| p12b | PostToolUse, false with `continueOnBlock: true` | The result included the blocking reason and the turn continued.                                                                                           |
| p12b | SubagentStop, false                             | The child received feedback and continued. The hook ran again with `stop_hook_active: true`. The earlier messages came from the child's own conversation. |

Positive answers allowed the action or let the session settle. No verdict also left the action or settling unchanged. The child probe did not exercise `impossible: true`.

### Concurrency and timeouts

`[probe]` In `pconc`, 16 prompt hooks matched one PreToolUse event. With a 1.5-second response delay, 12 requests started in the first 54 ms. The remaining four started at 1547 ms after slots opened.

`[docs]` hooks.md lines 435 and 4187-4290 describe 12 concurrent evaluations per event and a 30-second default. A waiting hook's timer starts when it runs. Changelog.md line 4541 describes a one-second minimum and a separate session limit of 24 across children, plus 12 overdue waiters. The probe measured only the event limit.

## Pi event probe on 2026-12-16

`[pi-probe]` A separate extension registered the local `faux/faux-r` model. The run used `PI_OFFLINE=1`, a temporary `PI_CODING_AGENT_DIR`, pi-subagents and a second extension that observed events. The original call was `ctx.modelRegistry.complete()`.

| Run                                 | What happened                                                                                                                                                                                |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `c-print`, `c-slow`, `c-rpc`, `tui` | The call worked from `before_agent_start`, `tool_call`, `tool_result` and `agent_before_settle` in print, JSON, RPC and interactive modes. The TUI used a pseudo-terminal.                   |
| `c-print`                           | Tool handlers had `ctx.signal`. The run-start and settle handlers had no signal.                                                                                                             |
| `c-slow`                            | A controller aborted after 300 ms. The faux provider ignored the signal until its three-second delay ended. The result then reported `stopReason: "aborted"`.                                |
| `c-print`                           | The observer saw `message_end` and `after_provider_response` for agent calls only. No call triggered `before_provider_request` with the faux provider, so that observation was inconclusive. |
| `c-print`                           | Each `pi.appendUsage` wrote a usage entry. The direct call added no conversation message.                                                                                                    |
| `bg`                                | A background pi-subagents child in print mode had its own model. All four handlers could call it.                                                                                            |

## Installed SDK review on 2026-12-21

These findings come from local source inspection. The event probe above used a different registry method.

### Routing, authentication and visibility

`[Pi 1.9.1]` In `core/model-registry.d.ts` lines 28-40, the registry exposes available models and a provider-neutral `streamSimple` method. In `core/model-runtime.js` lines 466-537, `complete()` uses the ordinary stream. The simple stream resolves a virtual model before sending. It caps the requested output against the destination model. On a provider change, it discards the caller's API key, headers and environment. The destination resolves its own authentication at request time.

`core/sdk.js` lines 193-275 attach agent timeout and retry settings and extension callbacks to the agent's own request path. Direct registry calls bypass `before_provider_headers`, `before_provider_request` and `after_provider_response`. A registered provider or virtual router can still see the data it handles. A separate usage entry emits `entry_appended`. The footer counts that usage without adding it to the model's conversation.

`[pi-ai 1.9.1]` The neutral request options in `types.d.ts` offer no universal forced JSON response schema. The evaluator must request JSON in words and validate the response. In `api/simple-options.js` lines 31-56, the default output budget starts at the model maximum and the adapter clamps it to context. The helper forwards `signal`, `timeoutMs`, `maxRetries` and `maxRetryDelayMs`.

### Provider retries

`[pi-ai 1.9.1]` The following paths are relative to `dist/api/`. One registry call can make several transport attempts.

| Adapter                                                 | Handling of `maxRetries`                                                                                                                                            |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Anthropic Messages                                      | `anthropic-messages.js` lines 520-523 disable SDK retries and pass the option to the shared helper.                                                                 |
| OpenAI Completions and Responses                        | `openai-completions.js` lines 134-137 and `openai-responses.js` lines 148-151 use the shared helper.                                                                |
| Azure OpenAI Responses                                  | `azure-openai-responses.js` lines 62-65 use the shared helper.                                                                                                      |
| Google Generative AI and Vertex                         | `google-generative-ai.js` line 46 and `google-vertex.js` line 49 delegate to `google-shared.js` lines 544-559.                                                      |
| Google Interactions                                     | `google-interactions.js` lines 94-107 pass the option to the shared helper for retryable responses.                                                                 |
| OpenAI Codex Responses                                  | `openai-codex-responses.js` lines 245-329 run a separate server-sent events (SSE) retry loop after any WebSocket fallback.                                          |
| Bedrock Converse, Mistral Conversations and pi-messages | `bedrock-converse-stream.js`, `mistral-conversations.js` and `pi-messages.js` do not consume this option for equivalent retries. Other transport behavior can vary. |
| Custom adapters and virtual models                      | The selected destination determines retry support.                                                                                                                  |

`utils/provider-retry.js` defaults to zero retries. The shared helper normally retries recognized connection failures, 408, 409, 429 and 5xx. The `x-should-retry` header can override that choice. Provider-specific exclusions and delay limits also apply. A generic 400 need not retry, even though the Claude Code probe saw a retry. The helper can interrupt its backoff when the signal aborts.

### Reasoning, cancellation and event limits

`[pi-ai 1.9.1]` Omitting reasoning sets `thinkingEnabled: false` in `api/anthropic-messages.js` lines 838-851. OpenAI reasoning models use server defaults where the adapter leaves effort unset. The simple stream alone does not establish the wire value. In `api/openai-responses.js` lines 282-301 the adapter can send a mapped off value or `none`. In `api/openai-completions.js` lines 657-662 it can send a mapped off value. Virtual routing can also select a thinking level. No probe measured server-side computation.

`[Pi 1.9.1]` The input handlers for UserPromptSubmit and UserPromptExpansion run before streaming starts. Tool events have the agent's signal. Stop and active SubagentStop run during settlement without that signal. Escape cannot cancel a hook directly during input or settlement. An abort during settlement can still prevent continuation after the handler finishes. See `core/agent-session.js` lines 1664-1686, 1782-1786, 2124-2135 and 2970.

The settlement preview in `core/agent-session.js` lines 687-705 converts the session projection into `llmMessages` before other extensions apply context filters. The hook can therefore receive text those filters keep from the main model. In `core/extensions/types.d.ts` lines 1118-1149, a blocked tool can request termination. The batch ends early only if every finalized result requests it. The post-tool result has no field to end a turn.

## Extension decisions pending maintainer review

The [project decisions](../../.planning/PROJECT.md#key-decisions) below specify the intended extension behavior. They remain pending review. These local limits can differ from the measured behavior.

- D-RG12-01 permits one tool-free `ctx.modelRegistry.streamSimple(...).result()` call per eligible installed hook after matching, deduplication, scope and trust checks. Protected commands, reloads, loads without autoapply, synthetic resume and command-only shutdown authorize no prompt calls. The `pi-ai-chokepoint` rule prohibits direct `@earendil-works/pi-ai` imports from the extension.
- D-RG12-02 applies D-RG7-02 to explicit choices. If unavailable, issue one safe diagnostic and use the default. Prefer configured Haiku on the current provider, then the session model. A child uses its own session. Explicit choices or virtual routing can send data to another provider. Without a runnable model, give no verdict (R7).
- D-RG12-03 uses `pi.appendUsage` once per returned report in its own session, including billed failures. Calls can incur costs. Do not invent missing usage or send telemetry.
- D-RG12-04 accepts plain or fenced JSON with boolean `ok`, optional string `reason` and optional boolean `impossible`. A false reply without a reason uses `The hook gave no reason.` Malformed replies, provider failures and timeouts leave the action unchecked. Show one safe warning and one debug line without the raw answer (R3).
- D-RG12-05 accepts the seven events above, subject to source and child restrictions. Previously skipped hooks need `update` or `reinstall` followed by `/reload`.

For D-RG12-01, the prompt and event JSON can reveal user text, paths, tool inputs and outputs. Stop and active child settlement use only that session's bounded recent history. The local limit is 64000 characters of complete recent exchanges, subject to a smaller model budget. Keep visible text and matched tool calls and results. Replace images with text markers. Exclude system text, hidden thinking, provider metadata, credentials and tool definitions. The preview still carries the exposure described above.

R1 sets a local ceiling of 4096 output tokens or the lower model limit. R2 derives `maxRetries: 10` from the observed `attempt 1/11` indicator. That permits up to ten retries for supporting adapters within a single deadline. The actual number of attempts depends on the adapter and time remaining. Run at most 12 prompt hooks per event across all edit pairs. Start the 30-second default timeout when a slot opens, with a one-second minimum. Join the agent signal when available and discard late verdicts (R8). Request no thinking where possible (R9).

A false verdict stops either prompt event. It denies PreToolUse and requests termination unless `continueOnBlock` is true (R4). D-CPL9-02 updates R5. A negative PostToolUse verdict stops the run unless continueOnBlock is true. PostToolUseFailure retains the error and continues. Stop and active SubagentStop return feedback unless the condition is impossible. Eight continuations are allowed before the ninth block is overridden. An observer-only child triggers no model request (R6).

## Not verified

- The original probe left UserPromptExpansion, PostToolUseFailure and SubagentStop open. The follow-up measured the cases in p12a and p12b only. The child effect of `impossible` remains unmeasured.
- Real-provider cancellation latency and observation of `before_provider_request` with a real provider remain untested. The callback finding above comes from installed source.
- No probe reached the tool-call system text variant, established the transcript truncation budget or exercised a provider `refusal` stop reason. The stub returned text only.
- No probe measured actual thinking, the 24-per-session limit or fallback to a different prompt model when a requested model was unavailable.
- `[assumed]` Upstream handling of extra fields, a non-string reason, JSON inside prose, simultaneous blocks and exact deduplication keys remains uncertain. The same applies to unmeasured combinations of `continueOnBlock` and `impossible`.
