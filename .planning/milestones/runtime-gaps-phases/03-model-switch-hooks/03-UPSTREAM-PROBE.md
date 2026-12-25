# Phase 3: Model Switch Hooks - Upstream Probe

**Probed:** 2026-12-15, Claude Code 2.1.346 (the installed CLI, `claude --version` prints `2.1.346 (Claude Code)`), Pi `@earendil-works/pi-coding-agent` 1.9.1 and `@earendil-works/pi-ai` 1.9.1 (the installed packages).
**Method:** `.agents/skills/claude-code-compat-research`. Tags:

- `[docs]`: `code.claude.com/docs/en/hooks.md` (and `hooks-guide.md`, `changelog.md`), read 2026-12-15.
- `[binary-read]`: a string constant in the 2.1.346 binary. The binary holds compiled bytecode, so no code is quoted.
- `[probe]`: a sandboxed run of the 2.1.346 binary. Setup: `unshare -rnm` (loopback only, and a namespace-local tmpfs mounted over the operator's home, so the probe could not read `~/.claude` or `~/.pi`), `env -i` with a throwaway `HOME` and `CLAUDE_CONFIG_DIR` in a temp tree, `ANTHROPIC_BASE_URL` pointed at a local stub (`http://127.0.0.1:<port>`) that logs every request and answers with a fixed text, and a dummy `ANTHROPIC_API_KEY`. The binary ran as `claude -p --input-format stream-json --output-format stream-json --verbose --settings <tmp>/settings.json --debug-file <tmp>/debug.log`. Model switches were sent as SDK `set_model` control requests, so their `source` is `sdk`. Hooks were `command` hooks of a small Node script that appends its stdin to a log and prints a tagged line. No request left the machine, and no model request reached any account.
- `[Pi 1.9.1 <file>:<lines>]`: read in `node_modules/@earendil-works/...` this session.
- `[repo <file>:<lines>]`: read in this worktree this session.

Paths: `<tmp>` is the probe tree, `<claude-binary>` the installed CLI.

## 1. Input of `PostModelSwitch` and `PreModelSwitch`

### Fields

| Field | Type | When | Evidence |
|---|---|---|---|
| `session_id`, `transcript_path`, `cwd`, `hook_event_name` | string | always | `[probe]` |
| `prompt_id` | string | absent before the first user input, present after it | `[probe]` (absent on the first switch of probe 4, present on the next ones), `[docs]` "Absent until the first user input" |
| `permission_mode`, `effort`, `agent_id`, `agent_type`, `scratchpad_dir` | -- | not present in any `PostModelSwitch` or `PreModelSwitch` input seen | `[probe]` |
| `from_model` | string | always seen; the model before the switch, as a model id (`claude-sonnet-4-6`), the startup default on a resume (`claude-opus-5-5`) | `[probe]`, `[docs]` "Model ID the switch changes from" |
| `to_model` | string | always; the id as given, not the canonical name: `us.anthropic.claude-opus-4-6-v1`, `anthropic/claude-opus-4.6`, `claude-opus-4-6[1m]`, `my-gateway-model`. An alias is resolved first: `opus` gives `claude-opus-5-5`, `sonnet` gives `claude-sonnet-5-5` | `[probe]` |
| `requested_model` | string or `null` | what the request named: `"opus"` for the alias, the full id for a full id, `null` for `set_model "default"`. On `resume` it is the saved model setting (`"claude-haiku-4-5"`). Docs: `null` when `source` is `auto` | `[probe]`, `[docs]` |
| `source` | string | `sdk` for a `set_model` request, `resume` for the restore on resume | `[probe]` |
| `context_tokens` | number | `0` before the first response; `13` after a stub response of 10 input and 3 output tokens (input + cache read + cache creation + output of the last response) | `[probe]`, `[docs]` |
| `prompt_cache_warm` | boolean | `false` before the first response, `true` right after one | `[probe]` |
| `cache_ttl` | string | `"5m"` in every probe; docs: `"5m"` or `"1h"` | `[probe]`, `[docs]` |
| `estimated_cache_write_usd` | number | `0` in every probe (the stub reported 13 tokens at most) | `[probe]` |
| `pricing` | string | `"catalog"` in every probe; docs: `"configured"`, `"catalog"`, or `"default"` (`to_model` has no known price) | `[probe]`, `[docs]`, `[binary-read]` "configured: priced at the managed modelPricing setting; catalog: list price; default: to_model unknown, the default tier was assumed" |

Observed stdin of the first switch (`set_model "claude-opus-4-6"` from `--model claude-sonnet-4-6`, before any prompt) `[probe]`:

```json
{"session_id":"<uuid>","transcript_path":"<tmp>/config/projects/<project>/<uuid>.jsonl","cwd":"<tmp>/proj","hook_event_name":"PostModelSwitch","from_model":"claude-sonnet-4-6","to_model":"claude-opus-4-6","requested_model":"claude-opus-4-6","source":"sdk","context_tokens":0,"prompt_cache_warm":false,"cache_ttl":"5m","estimated_cache_write_usd":0,"pricing":"catalog"}
```

`PreModelSwitch` received the same fields with `hook_event_name: "PreModelSwitch"` `[probe]`.

The binary's own event help `[binary-read]`:

- `PostModelSwitch`: "After the session model changes (any cause)" ... "Input to command is JSON with from_model, to_model, requested_model, source, context_tokens and the estimated re-cache cost. Exit code 0 - stdout shown to Claude on the next request. Other exit codes - show stderr to user only".
- `PreModelSwitch`: "Before a requested model switch (/model, model picker, set_model)" ... "Exit code 0 - switch proceeds; JSON permissionDecision allow/deny/ask as for PreToolUse. Exit code 2 - block the switch and show stderr to user. Other exit codes - show stderr to user only and continue".

### `source` values and their triggers

| Value | `PreModelSwitch` | `PostModelSwitch` | Trigger | Evidence |
|---|---|---|---|---|
| `command` | yes | yes | `/model <name>`, the Model setting in `/config`, turning on fast mode | `[docs]` |
| `picker` | yes | yes | the `/model` picker, the `Option+P` / `Alt+P` picker | `[docs]` |
| `sdk` | yes | yes | `set_model`, or a model change in `apply_flag_settings`, from an Agent SDK host or Remote Control | `[docs]`, `[probe]` |
| `auto` | no | yes | an automatic model fallback, or another change Claude Code makes on its own (docs list `opusplan` entering or leaving plan mode; 2.1.345 added an automatic switch after a safeguards flag) | `[docs]`, changelog 2.1.345 |
| `resume` | no | yes | the model restored when a session resumes | `[docs]`, `[probe]` |

The resume restore, `[probe]` (probe 7): session A started on the default (`claude-opus-5-5`) and switched to `claude-haiku-4-5`. `claude -p --resume <id>` with no `--model` ran `SessionStart` (`source: "resume"`), then `PostModelSwitch` with `source: "resume"`, `from_model: "claude-opus-5-5"`, `to_model: "claude-haiku-4-5"`, `requested_model: "claude-haiku-4-5"`, `context_tokens: 13`, `prompt_cache_warm: true`. No `PreModelSwitch` ran. In probe 6 the saved model was `claude-opus-5-5`, the same as the startup default, and the resume ran no `PostModelSwitch`. So the event fires on resume only when the restored model differs from the model the session started on.

Not run upstream `[docs]`: a model from a fallback model chain that serves one turn ("that substitution lasts one turn and leaves the session's model unchanged").

## 2. The matcher

**What it is tested against:** the canonical name that Claude Code derives from `to_model`, never `to_model` itself `[docs]` `[probe]`. In probe 2, regex matchers on the raw id (`us\.anthropic`, `anthropic/`, `1m`, `4\.6`) never fired on the ids that contain those strings, while `claude-opus-4-6` and `^claude-opus-4-6$` fired on all of them.

**Semantics** `[docs]` (hooks.md "Matcher value" table), each row confirmed `[probe]` (probes 2, 9):

- `""`, `"*"`, or no matcher: match all.
- Only letters, digits, `_`, `-`, spaces, `,`, and `|`: an exact string, or a list split on `|` or `,` with surrounding spaces trimmed. Case-sensitive: `Claude-Haiku-4-5` did not match `claude-haiku-4-5`. Exact: `claude-haiku` did not match `claude-haiku-4-5`. `claude-opus-4-6, claude-haiku-4-5` matched `claude-haiku-4-5`.
- Any other character: a JavaScript regular expression, unanchored (`RegExp.prototype.test`): `^claude-haiku` matched.
- An alias is never a matcher value: an exact `opus` or `haiku` matcher fired on no switch, because the canonical name is `claude-opus-5-5`, not `opus`.

**No canonical name:** every hook of the event runs, whatever its matcher. Docs state this for `PreModelSwitch` ("it runs every PreModelSwitch hook regardless of matcher") and say `PostModelSwitch` "follows the same rules". `[probe]` confirmed it for `PostModelSwitch`: for `my-gateway-model`, `gpt-5`, `claude-opus-9-9`, `claude-foo-1-2`, `~anthropic/claude-opus-latest`, and `arn:aws:bedrock:us-east-1:123:application-inference-profile/abc`, every hook ran, including exact matchers such as `zzz-never` and `claude-opus-4-6`.

**The hook label** shows the canonical name: the debug log names the hook `PostModelSwitch:<canonical>` (`PostModelSwitch:claude-opus-4-5` for `to_model: "claude-opus-4-5-20251101"`), and `PostModelSwitch` alone when there is no canonical name. A `systemMessage` notice reads `PostModelSwitch:claude-opus-4-6 says: <text>` `[probe]`.

**Canonical names observed** `[probe]` (probes 2 and 10, the label paired with `to_model`):

| `to_model` | canonical name |
|---|---|
| `claude-opus-4-6`, `CLAUDE-OPUS-4-6`, `claude-opus-4-6-v1`, `claude-opus-4-6[1m]` | `claude-opus-4-6` |
| `us.anthropic.claude-opus-4-6-v1`, `anthropic.claude-opus-4-6-v1` (Bedrock) | `claude-opus-4-6` |
| `claude-opus-4-5@20251101` (Vertex spelling), `claude-opus-4-5-20251101` (dated), `claude-opus-4-5` | `claude-opus-4-5` |
| `anthropic/claude-opus-4.6` (OpenRouter spelling), `claude-opus-4.6` (dotted), `anthropic/claude-opus-4.6:batch` | `claude-opus-4-6` |
| `anthropic/claude-opus-5-fast` | `claude-opus-5` |
| `anthropic/claude-opus-5.5-batch`, `global.anthropic.claude-opus-5-5` | `claude-opus-5-5` |
| `eu.anthropic.claude-sonnet-4-5-20250929-v1:0` | `claude-sonnet-4-5` |
| `claude-3-5-haiku-20241022` | `claude-3-5-haiku` |
| `claude-haiku-4-5-20251001` | `claude-haiku-4-5` |
| `claude-mythos-5-2`, `claude-fable-5-1`, `claude-fable-5-2`, `claude-sonnet-5`, `claude-sonnet-5-5`, `claude-haiku-5-5` | the same name |
| `claude-opus-9-9`, `claude-foo-1-2`, `~anthropic/claude-opus-latest`, `gpt-5`, `my-gateway-model`, an inference profile ARN | none |

**How the name is derived.** The code is compiled, so the rule is inferred from the table above, not read:

- It is table-driven, not a pattern fold: `claude-opus-9-9` has the shape of a Claude id and gets no name.
- It is case-insensitive and treats `.` like `-` (`claude-opus-4.6` gives `claude-opus-4-6`).
- It finds a known name inside a longer id (prefixes `us.`, `global.`, `anthropic.`, `anthropic/`; suffixes `-v1`, `-v1:0`, `@<date>`, `-<date>`, `[1m]`, `:batch`, `-batch`, `-fast`), and the longest known name wins (`claude-opus-5.5-batch` gives `claude-opus-5-5`, not `claude-opus-5`).
- The binary also states the folding for settings keys: "the canonical model name also matches its dated, [1m], Bedrock and Vertex spellings" `[binary-read]`.
- The table of known names is not readable as one list. The binary holds sets such as `claude-opus-4-0`, `claude-opus-4-1`, `claude-opus-4-5`, `claude-opus-4-6`, `claude-opus-4-7`, `claude-opus-4-8`, `claude-opus-5`, `claude-opus-5-5`, `claude-sonnet-4-0`, `claude-sonnet-4-5`, `claude-sonnet-4-6`, `claude-sonnet-5`, `claude-haiku-4-5`, `claude-fable-5-2`, `claude-mythos-5-2` `[binary-read]`; the probe table above adds the rest it observed.

## 3. Output of `PostModelSwitch`

| Output | Result | Evidence |
|---|---|---|
| Plain stdout, exit 0 | sent to the model with the next request | `[probe]` (probe 1), `[docs]` |
| `hookSpecificOutput.additionalContext`, exit 0 | sent to the model with the next request | `[probe]` (probe 4), `[docs]` |
| Top-level `additionalContext` (no `hookSpecificOutput`) | not sent | `[probe]` (probe 4) |
| `systemMessage` | shown to the user as a notice, `PostModelSwitch:<canonical> says: <text>` (stream-json: `{"type":"system","subtype":"informational",...,"level":"notice"}`); not sent to the model | `[probe]` |
| Exit 2 with stderr | stderr not sent to the model; the debug log records `error: status code 2`. Docs: the user sees the stderr under a `<hook name> hook failed` notice, "the model already switched" | `[probe]`, `[docs]` |
| `continue: false` | the debug log records `requested preventContinuation`, and nothing visible followed: the next prompt's turn ran and was answered | `[probe]` |
| `decision: "block"` | not probed. Docs: "Context only ... No blocking or decision control" | `[docs]` |
| Stdout that fails to parse | not added (docs: "It doesn't add stdout it failed to parse") | `[docs]` |
| Over 10,000 characters | saved to a file, replaced by the path and a 2,000-character preview | `[docs]` |

**The wrapper** `[probe]`: one text part in the next user message, before the prompt's own text, holding every value of that switch joined by `\n`:

```text
<system-reminder>
PostModelSwitch hook additional context: PMSCTX[post-exact-opus46] to=claude-opus-4-6 src=sdk
PMSCTX[post-all] to=claude-opus-4-6 src=sdk
</system-reminder>
```

The two values came from two hooks of one switch. The order was not the order of declaration (the hook declared first came second).

**When it is sent** `[probe]`:

- The text goes with the next model request after the switch, and only once: the request of the following prompt did not repeat it (probe 3, prompt C).
- The per-switch model check (a `max_tokens: 1` request with the text `Hi`, sent for each `set_model`) did not carry it.
- **The 5-second rule** (probe 3): a hook that sleeps 9 s started at t0. The prompt was sent about t0 + 0.3 s after the switch was confirmed. Its request left at t0 + 5.3 s without the text. The hook ended at t0 + 9 s, and the request of the next prompt (t0 + 11.3 s) carried the text. Docs: "If the hook hasn't finished within five seconds after you send the next prompt, Claude Code sends that request without the output and attaches it to the following request instead."
- **Last target wins** (probe 2): ten switches in a row (`opus`, `claude-opus-4-6[1m]`, the two Bedrock ids, the Vertex and dated `claude-opus-4-5` ids, `anthropic/claude-opus-4.6`, `claude-opus-4.6`, `my-gateway-model`, `claude-haiku-4-5-20251001`), each running a hook that printed text, then one prompt. The request carried only the text for `claude-haiku-4-5-20251001`. Docs: "If the model changes several times before the next request, Claude Code delivers only the output for the last switch's target model." No binary string states this rule; the docs sentence and the probe are the evidence.
- On resume the transcript replays the text of earlier switches, and the resume's own `PostModelSwitch` text goes with the first resumed prompt (probe 7).

## 4. Handler types, timeout, subagents, and frontmatter models

- **Types** `[docs]`: `command`, `http`, `mcp_tool`; not `prompt` or `agent`. `[probe]`: an `http` hook was called (its POST body held the `PostModelSwitch` input); a `prompt` hook did not run, with `Hook failed to run (PostModelSwitch:claude-opus-4-8): prompt-type hooks are not supported for PostModelSwitch events (no conversation context is available). Use a command-type hook instead.` `agent` and `mcp_tool` were not probed.
- **Timeout** `[docs]`: 30 s by default for `PreModelSwitch` and `PostModelSwitch`, for `command`, `http`, and `mcp_tool` ("Claude Code lowers this default to 30 seconds for `UserPromptSubmit`, `Interrupt`, `PreModelSwitch`, and `PostModelSwitch` hooks").
- **Async** `[docs]`: the lifecycle diagram calls `PostModelSwitch` "a standalone async event" and `PreModelSwitch` "a standalone sequential event". `[probe]`: the switch was confirmed while a 9 s hook still ran, so the hook does not hold the switch; it holds the next request for at most 5 s. Whether a hook's own `async: true` changes anything was not probed.
- **Subagent** `[probe]` (probe 8): the main session ran `claude-sonnet-4-6`, and the stub made it start a subagent with `model: "haiku"`. The subagent's request ran on `claude-haiku-5-5`. `SubagentStart` ran, and no `PostModelSwitch` or `PreModelSwitch` ran. The docs define the event on "the session's model".
- **Skill and command frontmatter `model`** `[probe]` (probe 5): a project skill `/deep` with `model: claude-opus-4-6` and a project command `/quick` with `model: claude-haiku-4-5`, both typed in a `claude-sonnet-4-6` session. Each turn ran on its frontmatter model (requests on `claude-opus-4-6` and `claude-haiku-4-5`), and the next plain prompt ran on `claude-sonnet-4-6` again. No `PreModelSwitch` or `PostModelSwitch` ran for either switch or for the return. The binary calls this a turn-scoped override: "a turn running under a skill/command frontmatter model override compacts against that model's window while the frame keeps the resting model's" `[binary-read]`. For FMRUN-05: Claude Code does not fire `PostModelSwitch` for a typed skill's or command's own model, with no `source`. A skill that the model starts through the Skill tool was not probed.

## 5. `PreModelSwitch`

What it can do `[docs]`:

- Block the switch: exit 2 (stderr shown to the user), or a top-level `decision: "block"`.
- `hookSpecificOutput.permissionDecision`: `allow` (proceed and skip the warm-cache confirmation), `deny` (cancel; `permissionDecisionReason` is shown, or returned as the `set_model` error), or `ask` (confirm). No `defer`, `updatedInput`, or `additionalContext`. `ask` shows a prompt only in an interactive `/model`; elsewhere it refuses. Precedence `deny` > `ask` > `allow`.
- A timeout blocks the switch, with a 30 s default. `systemMessage` is always shown.
- It runs for `command`, `picker`, and `sdk` requests, never for `auto` or `resume`.

Binary strings `[binary-read]`: "Model switch to  was blocked by a PreModelSwitch hook", "model switch blocked by a PreModelSwitch hook", "A PreModelSwitch hook asked you to confirm. Switching to", "the session model changed while a PreModelSwitch hook was running; pick again", "PreModelSwitch hooks did not complete: a PreModelSwitch hook failed before answering", "The SDK host that registered this PreModelSwitch hook re-initialized before answering; the model was not switched. Retry the switch.", "Couldn't turn on fast mode: the model changed while PreModelSwitch hooks ran; try again". Blocking was not probed.

The missing Pi capability, stated for the gap: an event that Pi emits before it applies a model change, with the target model, the current model, and the source, whose handler result Pi reads and which can stop the change. Pi 1.9.1 has none (section 7).

## 6. Pi `model_select`

**Type** `[Pi 1.9.1 dist/core/extensions/types.d.ts:912-919]`, verbatim:

```ts
export type ModelSelectSource = "set" | "cycle" | "restore";
/** Fired when a new model is selected */
export interface ModelSelectEvent {
    type: "model_select";
    model: Model<any>;
    previousModel: Model<any> | undefined;
    source: ModelSelectSource;
}
```

Registration: `on(event: "model_select", handler: ExtensionHandler<ModelSelectEvent>): () => void;` `[Pi 1.9.1 dist/core/extensions/types.d.ts:1273]`. The handler has no result type.

**Every emitter.** A grep of `dist/` for `model_select` and `_emitModelSelect` finds exactly these. `"restore"` appears only in the type declarations (`types.d.ts`, `index.d.ts`) and in `examples/extensions/model-status.ts`.

- `_emitModelSelect` returns early when `modelsAreEqual(previousModel, nextModel)`, and otherwise awaits `this._extensionRunner.emit({ type: "model_select", model: nextModel, previousModel, source })` `[Pi 1.9.1 dist/core/agent-session.js:2145-2154]`.
- `setModel(model, options)` emits `"set"` `[Pi 1.9.1 dist/core/agent-session.js:2161-2178]`. It first throws `No API key for ${model.provider}/${model.id}` when auth is missing, appends a `model_change` entry, and applies a thinking level.
- `_cycleScopedModel` and `_cycleAvailableModel` emit `"cycle"` `[Pi 1.9.1 dist/core/agent-session.js:2228, 2249]`.

The callers of these, and their source:

| Pi action | Call | `source` |
|---|---|---|
| `/model <term>` (an exact match) | `handleModelCommand` -> `setModel(model, { persist: false })` `[Pi 1.9.1 dist/modes/interactive/interactive-mode.js:4558-4566]` | `set` |
| The model selector | `setModel(model, { persist })` `[interactive-mode.js:4696]` | `set` |
| A default model chosen after a login, when the previous model was unknown | `setModel(selectedModel, { persist: true })` `[interactive-mode.js:5351]` | `set` |
| The cycle keys (`app.model.cycleForward` / `cycleBackward`, Ctrl+P) | `cycleModel` `[interactive-mode.js:2631-2632, 3953-3955]` | `cycle` |
| RPC `set_model` | `session.setModel(model)` `[Pi 1.9.1 dist/modes/rpc/rpc-mode.js:385-392]` | `set` |
| RPC `cycle_model` | `session.cycleModel()` `[rpc-mode.js:395]` | `cycle` |
| An extension's `pi.setModel(model)` | returns `false` when the provider has no configured auth, else awaits `this.setModel(model)` `[Pi 1.9.1 dist/core/agent-session.js:2957-2961]` | `set` |

**Resume and `/reload` emit nothing.** On a session with data, `createAgentSession` restores the model as a constructor option: `if (!model && hasExistingSession && sessionModel) { const restoredModel = modelRuntime.getModel(...) ... model = restoredModel; }` `[Pi 1.9.1 dist/core/sdk.js:83-101]`. This sets the session's first model and calls no `setModel`. The CLI comment says the same path runs on `/resume` and `/fork`: "'Could not restore model x/y. Using a/b.' is set again on /resume and /fork" `[Pi 1.9.1 dist/main.js:772-774]`. No `model_select` is emitted with `restore`, or with any source, on a resume, a fork, a `/reload`, `--continue`, or `--model` at startup. `_refreshCurrentModelFromRegistry` also assigns `this.agent.state.model` with no event `[Pi 1.9.1 dist/core/agent-session.js:2879-2889]`. The example `model-status.ts` says the event fires "via /model command, Ctrl+P cycling, or session restore"; the code does not do the last.

`session_start` carries `reason: "startup" | "reload" | "new" | "resume" | "fork"` and `previousSessionFile?` `[Pi 1.9.1 dist/core/extensions/types.d.ts:601-607]`, so an extension can tell a resume from other starts.

**Model fields** `[Pi 1.9.1 @earendil-works/pi-ai dist/types.d.ts:671-715]`: `BaseModel` has `id: string`, `name: string`, `api`, `provider: ProviderId`, `baseUrl: string`, `input`, `inputLimits?`, `cost: ModelCost`, `headers?`, `rank?`, `label?`. `Model` adds `type?: "chat"`, `reasoning: boolean`, `thinkingLevelMap?`, `promptCache?: ModelPromptCache`, `contextWindow: number`, `maxTokens: number`, `samplingParams?`, `samplingParamsByThinkingLevel?`, `compat?`. `ModelCostRates` holds `input`, `output`, `cacheRead`, `cacheWrite`; `ModelPromptCache` holds `short?` and `long?`; `CacheRetention` is `"long" | "none" | "short"` `[Pi 1.9.1 @earendil-works/pi-ai dist/providers/model-schema.d.ts:10, 20-29]`.

**Claude ids in Pi's registry** (`MODELS` of `pi-ai/dist/models.generated.js`, 1703 models over 44 providers, read with `node` this session):

| Provider | Examples of `id` (`name`) | Claude Code canonical name, by the rule of section 2 |
|---|---|---|
| `anthropic` (16) | `claude-opus-4-6` (Claude Opus 4.6), `claude-opus-4-5` (Claude Opus 4.5 (latest)), `claude-haiku-4-5-20251001`, `claude-opus-5-5`, `claude-fable-5-2` | the id itself, the date dropped (probed) |
| `amazon-bedrock` (82) | `anthropic.claude-opus-4-6-v1`, `us.anthropic.claude-opus-4-6-v1`, `global.anthropic.claude-opus-5-5`, `eu.anthropic.claude-sonnet-4-5-20250929-v1:0`, `au.`, `ca.`, `in.`, `jp.` prefixes | folds (probed for `us.`, `global.`, `eu.`, no prefix) |
| `openrouter` (38) | `anthropic/claude-opus-4.6`, `anthropic/claude-opus-4.6:batch`, `~anthropic/claude-opus-latest`, `anthropic/claude-mythos-5.2` | folds, except `~anthropic/claude-*-latest`, which has none (probed) |
| `vercel-ai-gateway` (33) | `anthropic/claude-opus-5-fast`, `anthropic/claude-opus-5.5-batch`, `anthropic/claude-fable-5.2-fast` | folds (probed for `-fast` and `-batch`) |
| `github-copilot` (9) | `claude-opus-4.8`, `claude-sonnet-5.5` | folds (the dotted form was probed for `4.6`) |
| `cloudflare-ai-gateway`, `opencode`, `radius` | `claude-opus-4-6`, `claude-sonnet-5-5` | the id itself |
| `google-vertex`, `azure` | no Claude model in the registry | -- |

Non-Claude models (`gpt-5`, Gemini, and others) have no canonical name, so under Claude Code's rule every `PostModelSwitch` hook runs for a switch to one of them, whatever its matcher (probed with `gpt-5`).

## 7. No cancellable event before a model change in Pi

- The `on(...)` overloads `[Pi 1.9.1 dist/core/extensions/types.d.ts:1238-1278]` list `model_select` and `thinking_level_select`, and no other model event. Only `session_before_switch`, `session_before_fork`, `session_before_compact`, and `session_before_tree` take a result with `cancel` (`SessionBefore*Result`, `types.d.ts:1159-1176`).
- `ExtensionRunner.emit` awaits every handler in turn and reads a handler's result only when `this.isSessionBeforeEvent(event)`; for any other event the result is dropped `[Pi 1.9.1 dist/core/extensions/runner.js:828-855]`.
- `setModel` assigns `this.agent.state.model`, appends `model_change`, and sets the thinking level before it emits `model_select` `[agent-session.js:2161-2178]`. So the event reports a change that is already made, and it cannot stop one.
- Consequence for dispatch: `setModel` awaits the `model_select` handlers. A handler that awaited a 30 s hook would hold `/model`, the selector, and an extension's `pi.setModel` for that long. Claude Code does not hold the switch (section 4), so dispatch must not await the hooks inside the handler.

`.planning/ROADMAP.md` disagrees with itself here. Line 238 (Phase 3 Notes) says "The phase drafts the `model_before_select` request for Pi". Line 111 says "No phase proposes a change to Pi itself or drafts a request to Pi" (D-RG-02, and HEVT-04). This file drafts no request. It records `PreModelSwitch` as a named Pi gap only.

## 8. The admission path in this codebase

`UserPromptExpansion` (D-PG6-18 to D-PG6-21) is the nearest example. A new event touches these places. "Forced" means the compiler rejects the tree until the place is updated; "not forced" means a missing branch compiles and silently does the wrong thing.

| Place | What it holds | Forced? |
|---|---|---|
| `shared/concerns/hooks.ts:58-69` `ClaudeHookEvent` | the event union | the root: adding a member forces the rows below that are keyed on `BucketAEvent` |
| `domain/components/hook-events.ts:51-63` `ADMITTED_EVENT_NAMES`, `:78-81` `BUCKET_A_EVENTS` | the admitted tuple, with the two-way proof against `ClaudeHookEvent` (`_BucketAEventsCoverageProof`, `:73-75`) | forced both ways |
| `hook-events.ts:198-207` `NON_TOOL_EVENT_FIELDS` | the matcher field per non-tool event (`UserPromptExpansion: "command_name"`) | forced (`Record<NonToolEvent, string \| null>`) |
| `hook-events.ts:347-372` `NON_TOOL_EVENT_CLOSED_SETS` | closed matcher values, with an `Exclude<NonToolEvent, "UserPromptSubmit" \| "Stop" \| "UserPromptExpansion">` key domain | forced: the event needs a closed set or a place in the `Exclude` list |
| `domain/components/hooks/handler-types.ts:28-40` `EVENT_HANDLER_TYPES` | Claude Code's handler types per event; `NO_MODEL_TYPES` (`command`, `http`, `mcp_tool`) is the upstream row for `PostModelSwitch` | forced |
| `bridges/hooks/timeout.ts:75-87` `BLOCKING_EVENT_DEFAULT_SECONDS` | per-event default (30 for `UserPromptSubmit`; 30 is the upstream value for `PostModelSwitch`) | forced |
| `bridges/hooks/hook-payload.ts:39-51` `TRANSLATORS`, `:64-76` `REQUIRED_EVENT_FIELDS` | the stdin translator per event (`payloads/<event>.ts`) and the debug probe's required fields | forced |
| `bridges/hooks/async-rewake/rewake-text.ts:18-30` `MATCH_FIELDS` | the payload field that names the hook `<Event>:<value>` | forced, but it reads a payload field, and Claude Code's label uses the canonical name, which is not in the payload |
| `bridges/hooks/event-router.ts:177-190` `CHILD_EVENT_POLICY` | what a pi-subagents child does with the event (`UserPromptExpansion: "suppress"`) | forced |
| `bridges/hooks/dispatch.ts:951-954` `CompositeDispatchEvent`, and the exhaustive switches over it: `showsSystemMessages` (`:515`), `blockNotices` (`:562`), `showsFailures` (`:675`), `adaptForEvent` (`:1437`), `matchValue` (`:1530`) | the composite handler's per-event behavior | forced if the event joins `CompositeDispatchEvent`; it can instead be excluded like `Stop` and `StopFailure`, which have their own handlers in `settle.ts` |
| `dispatch.ts:1488-1527` `CompositeEventFor`, `CompositeReturnFor` | conditional types from event to Pi event and result | not forced: an unlisted event falls to `never` or `undefined` |
| `event-router.ts:535-542` `routedMatcher` | which parser reads a matcher: `parseNameMatcher` for `UserPromptExpansion`, `""` for `UserPromptSubmit` and `Stop`, else `parseMatcher` (tool names) | **not forced**: a new event silently gets the tool-name parser |
| `domain/components/hooks/partition.ts:57-75` `nonToolMatcherCondition` | the install-time matcher check (`UserPromptExpansion` drops only an invalid pattern) | **not forced**: a new event with a non-null field and no closed set reaches `NON_TOOL_EVENT_CLOSED_SETS[event as keyof ...]` as `undefined` and throws |
| `dispatch.ts:1640-1660` `entryFires` | the run-time match (`matcherFiresOnCommandName` for `UserPromptExpansion`) | not forced |
| `domain/components/hooks/matcher.ts:15-21` `ParsedMatcher`, `:64-78` `parsePattern`, `:130-132` `parseNameMatcher` | `parseNameMatcher` already gives Claude Code's semantics (`""`/`*` match-all; `[A-Za-z0-9_ ,|-]` exact list split on `\|` or `,`, trimmed, case-sensitive; otherwise an unanchored `RegExp`; `invalid-pattern` for one that does not compile) | -- (reusable as is) |
| `bridges/hooks/wire-protocol.ts:51-55` `PLAIN_CONTEXT_EVENTS` | the events whose plain stdout is context (`SessionStart`, `UserPromptSubmit`, `UserPromptExpansion`) | **not forced**: `PostModelSwitch` must be added, or plain stdout is dropped |
| `wire-protocol.ts:224-246` `hookOutputs` | reads `systemMessage` and `hookSpecificOutput.additionalContext` only | matches upstream (top-level `additionalContext` ignored, section 3) |
| `bridges/hooks/routing-state.ts:127-130` `PROMPT_CONTEXT_EVENTS`, `bridges/hooks/event-adapters.ts:567-577` `hookContextPart` | the prompt-context labels (`"SessionStart" \| PromptContextEvent`) | not forced |
| `event-router.ts` `registerHooksBridgeWith` (the `pi.on` calls at `:1671-1891`) | one subscription per Pi event | not forced: a `pi.on("model_select", ...)` must be added |
| `orchestrators/plugin/info.ts:170` `BUCKET_A_EVENTS_SET` | `info`'s supported/unsupported flag per event | automatic |
| `docs/hooks-compatibility.md:110, 265, 653`; `docs/research/claude-hooks-vs-pi-events.md:118, 191` | the row "not bridged yet (HKMS-01)" and the claim "`model_select`: No analog" | docs, stale |

Phases 4 and 9 will meet the same four not-forced places (`routedMatcher`, `nonToolMatcherCondition`, `entryFires`, `PLAIN_CONTEXT_EVENTS`).

## 9. The buffered prompt-context path

How a prompt hook's text reaches the model today `[repo]`:

1. The `input` composite handler first calls `dropStalePromptContext`, which drains the whole `PendingPromptContext` buffer and logs `dropped N stale UserPromptSubmit context(s)` (`bridges/hooks/dispatch.ts:965-981`).
2. The hooks run. `queuePromptContext` (`event-adapters.ts:725-745`) appends the folded text as a `PendingPromptContext { context, pluginId, marketplace, scope, event }` (`routing-state.ts:142-148`) for a prompt that starts a run. A steer sends it at once, and a follow-up queues it for the turn end.
3. `before_agent_start` runs `startRun` (`event-router.ts:401-415`). It drains the buffer, groups it by event in `PROMPT_CONTEXT_EVENTS` order (`promptContextParts`, `:387-399`), and returns one hidden custom message (`HOOK_CONTEXT_MESSAGE_TYPE`, `display: false`) whose parts read `<Event> hook additional context: <values joined by \n>` (`hookContextPart`). Claude Code's text is the same shape (section 3).
4. A bridge load empties both buffers (`preparePendingContextForRegistration`, `bridges/hooks/runtime.ts:425-428`).

What must change for `PostModelSwitch`:

- **A slot of its own.** Step 1 drains the buffer at each `input`, so a text buffered at `model_select` time would be dropped by the next prompt before it could be sent. The switch context needs its own holder that `dropStalePromptContext` does not clear, or an exemption there.
- **Last target wins.** Each `model_select` replaces the slot, so the earlier switch's text is discarded. That includes a text still being computed by an earlier switch's hooks: a generation counter per switch lets a late result from an older switch be ignored. All hooks of the one latest switch still join, as Claude Code joins several values with `\n`.
- **The 5-second rule.** The hooks run without blocking `model_select` (section 7). At the next prompt, the `input` handler or `before_agent_start` awaits the pending run for at most 5 s. If it finished, its text goes in this request; if not, the request goes without it, and the text stays in the slot for the request after that (`before_agent_start` of the next prompt). Pi awaits `before_agent_start` handlers, so the wait delays that request as it does in Claude Code.
- **Label and order.** `hookContextPart` and the `PromptContextEvent` type need `PostModelSwitch`. Claude Code puts the switch reminder before the prompt in the same user message; this bridge puts prompt contexts in a message after the prompt (D-CF5-13), so the order within the request is already a recorded difference.
- **`/reload`.** A bridge load empties the slot, as it does the other buffers. Claude Code has no `/reload`.
- **A steer or follow-up while a run streams.** Whether a mid-run switch's text joins the next model call of that run was not verified upstream (see Not verified).

## 10. Install-time reports: a hook that never runs, and a matcher that never matches

- **`{hook type mismatch}` (D-RG1-02):** `partitionHooks` records a handler whose type Claude Code does not run on its event as `mismatched` (`partition.ts:89-110`), and the staged file leaves it out. The plugin installs without `--partial`, and the row gets one `{hook type mismatch}` reason at info severity (`install-flow-ledger.ts:488-491`, `install-cascade.messaging.ts:254-255`). `info` adds one note per hook, for example `hook on SessionStart of type "prompt" will not run: Claude Code does not run prompt hooks on SessionStart` (`features/hook/handler-types.feature:30`). Rationale in D-RG1-02: `--partial` "would ask the user to accept a loss that Claude Code has too".
- **D-58-06 (strict supportability):** a non-tool matcher value with no Pi counterpart drops its group as `closed-set` or `no-matcher-support`, and the plugin reads `(partially-available) {unsupported hooks}` (`hook-events.ts:10-19`, `partition.ts:57-75`, `:112-136`). The stance: "Silent never-fires and silent over-fires are both failure modes".
- **D-88-02 (StopFailure types Pi never produces):** "a hook that names only them never runs, while its plugin still installs available, as Claude Code admits the matcher" (`hook-events.ts:217-222`). This is a matcher that never matches here, admitted with no report.
- **No precedent** reports, at install, a matcher that Claude Code admits but that can never match any value. The phrase "never match" appears in no decision row of `PROJECT.md`.

## Decision inputs

### (a) From a Pi model id to the name a matcher is tested against, and what "can never match" means

**Claude Code:** the matcher is tested against a canonical name, which comes from a table of known Claude models. The lookup ignores case, treats `.` as `-`, and finds the known name inside the id (provider prefixes, dates, `-v1`, `[1m]`, `:batch`, `-fast`), with the longest match winning. A target with no canonical name runs every hook regardless of its matcher. Semantics: exact list (case-sensitive), unanchored regex, `""`/`*` match all. Evidence: `[docs]` plus probes 2, 9, 10. Confidence high for the behavior, medium for the exact algorithm (inferred from 30 ids), low for the full table.

Options:

1. **Claude Code's rule (parity).** Fold `model.id` with Claude Code's 2.1.346 table and normalization. Test the matcher with `parseNameMatcher` against the folded name. When nothing folds (every non-Claude Pi model, `~anthropic/claude-opus-latest`, a Claude model newer than the table), run every hook. The table becomes a closed set pinned to 2.1.346. Each upstream release can add names, as `STOP_FAILURE_ERROR_TYPES` grew (D-BG-301). The hook label is `PostModelSwitch:<canonical>`.
2. **Match `model.id` as written** (what pi-code does, per the HKMS-01 note). `claude-opus-4-6` would never fire on the Bedrock, OpenRouter, Vertex-style, or Copilot ids, and `.*opus.*` would. That is the silent under-fire and over-fire pair that D-58-06 refuses, and a divergence with no license.
3. **Match all only** (HKMS-01's old recommendation). Upstream has a full matcher, so this drops a capability with no Pi gap to license it (D-RG-01).

What can count as "never match", for HEVT-02:

- **i. Never matches any name in the pinned table.** Every member of an exact list is outside the table (`claude-opus-6`, `opus`, `Claude-Opus-4-6`, `us.anthropic.claude-opus-4-6-v1`), or a regex matches no table entry. Claude Code admits such a matcher in silence, and it never fires for a known target in Claude Code either. It still runs for a target with no canonical name in both. This is the D-RG1-02 shape: Claude Code has the same loss, so the plugin installs without `--partial`, with an info reason and an `info` note that names the matcher and says that it fires only for a model with no Claude Code name.
- **ii. Never matches a model that Pi's registry holds.** This depends on the user's providers and auth, so it changes with the machine. It is weaker evidence than i.
- **iii. A regex that does not compile.** The `UserPromptExpansion` precedent drops the group as `regex`, which makes the plugin partial (`partition.ts:61-64`). What Claude Code does with an invalid regex on this event was not probed.

**Recommendation:** option 1 with definition i, reported like `{hook type mismatch}` (info, no `--partial`), and with iii kept as the existing `regex` drop. HEVT-02 asks for the report. Claude Code gives none, so the report is an addition and changes no behavior. It needs a decision ID.

### (b) Input fields Pi cannot supply

**Claude Code:** every field of section 1 is present on every switch. `requested_model` is the only nullable one, and its `null` means "the default model" or `source: "auto"`. The cost fields are always numbers or strings.

What Pi gives `model_select`: `model` (full `Model`), `previousModel` (`Model | undefined`), `source` (`set` | `cycle`, never `restore`). The extension can also read the session entries (each assistant message's usage) and the model's `cost`, `promptCache`, and `contextWindow`.

| Field | Pi analogue | Fidelity |
|---|---|---|
| `to_model` | `model.id` | same kind of value: Claude Code sends the id as given |
| `from_model` | `previousModel.id` | `previousModel` is `undefined` only when the session had no model before (for example, the default chosen after a login) |
| `requested_model` | none: Pi passes the resolved `Model`, not what was typed or asked for | `model.id` equals Claude Code's value when the request named a full id. It differs for `/model <search term>`, where Claude Code would send the alias |
| `source` | `set` -> `command`, `cycle` -> `picker` (the HOOK-09 map). `set` also covers the selector (`picker` upstream), RPC `set_model` (`sdk`), an extension's `setModel`, and the default chosen after a login (`auto`-like). Pi does not say which | partial; `sdk`, `auto`, and `resume` are never produced |
| `context_tokens` | input + cacheRead + cacheWrite + output of the last assistant message of the branch; 0 before the first | same definition as Claude Code `[ASSUMED]` that Pi's usage fields hold these four counts |
| `prompt_cache_warm` | time since the last response compared with the cache lifetime | an estimate, as upstream's is |
| `cache_ttl` | Pi's cache retention (`short`/`long`) mapped to `"5m"`/`"1h"` | holds for Anthropic models; for other providers the lifetime differs `[ASSUMED]` |
| `estimated_cache_write_usd` | `context_tokens` times `model.cost.cacheWrite` | `[ASSUMED]` that the unit is dollars per million tokens |
| `pricing` | `"catalog"` when the model has a cost, `"default"` when it has none | `"configured"` has no analogue |
| `prompt_id` | the bridge's own prompt id, if one exists | absent before the first input, as upstream |

Options for the rule:

1. **Omit what Pi cannot supply.** The key is absent. Claude Code never omits these fields, so a hook that reads `.requested_model` gets nothing where it expected a string or `null`. The roadmap's success criterion 1 says "a field that Pi cannot supply is left out".
2. **Send `null`.** This puts a value outside Claude Code's types (`context_tokens` is a number), and it gives `requested_model: null` a false meaning ("the default model").
3. **The nearest Pi analogue for every field that has one, with Claude Code's type and meaning, and omit only a field with none.** Values come from the table above. `requested_model` takes `model.id` (Claude Code's value for a full-id request). `source` follows the `set`/`cycle` map.

**Recommendation:** option 3, with option 1 as the per-field fallback (omit, never `null`). This keeps every field that a hook can use, follows Claude Code's types, and matches the roadmap's "left out" for the rest. Record the `source` granularity (`sdk`, `auto`) and `resume` as named Pi gaps (D-RG-02):

- Pi's `model_select` does not tell a selector from `/model` from RPC.
- Pi never emits `restore`.

**For `resume` specifically**, Pi 1.9.1 has no emitter (section 6), and the roadmap closes it as a named Pi gap. One alternative exists for the discussion: at `session_start` with `reason: "resume"`, compare `ctx.model` with the startup default from `pi.getSettings()` and fire `PostModelSwitch` with `source: "resume"` when they differ. Claude Code fires on exactly that difference (probes 6 and 7). Whether `--continue` at startup reaches `session_start` as `resume` or `startup` was not checked.

**For FMRUN-05 (Phase 7):** Claude Code fires neither event for a typed skill's or command's `model`, either at the switch or at the return (probe 5). Parity needs the extension to tag its own `setModel` calls and skip `PostModelSwitch` for them.

## Not verified

- `source` values `command`, `picker`, and `auto`; fast mode; `opusplan` plan-mode transitions. Only `sdk` and `resume` were produced in probes. The others rest on the docs.
- Whether `PostModelSwitch` fires for a switch made while a turn runs, and whether its text then joins the next model call of that same turn or waits for the next prompt.
- The exact canonical-name algorithm and the full table of known names in 2.1.346. The rule in section 2 is inferred from 30 ids.
- The order of several values from one switch. Observed: not declaration order. Not proven: completion order.
- What Claude Code does with a `PostModelSwitch` matcher that is an invalid regular expression.
- `agent` and `mcp_tool` handlers on these events (docs only), and a hook's own `async: true` on `PostModelSwitch`.
- `decision: "block"` on `PostModelSwitch`, and the exact text of the exit-2 notice in an interactive terminal (the docs say `<hook name> hook failed`).
- Any effect of `continue: false` beyond the debug line `requested preventContinuation`.
- A skill that the model starts through the Skill tool with a frontmatter `model` (only typed skills and commands were probed).
- How `[1m]` reaches `to_model`: kept in probe 2 (`claude-opus-4-6[1m]`), dropped in probe 10 (`claude-sonnet-5[1m]` gave `to_model: "claude-sonnet-5"`). This may depend on 1M availability.
- Whether the 5-second wait counts from the prompt or from the hook start. Observed: the request left about 5.3 s after the hook started and about 5 s after the prompt was sent.
- `estimated_cache_write_usd` above zero, `cache_ttl: "1h"`, and `pricing` other than `catalog`. The stub's token counts were too small.
- `PreModelSwitch` blocking, `ask`, and timeout behavior (docs and binary strings only).
- Pi: which `session_start` reason `pi --continue` produces at startup; the unit of `ModelCost` rates; how Pi's cache retention maps to a lifetime for providers other than Anthropic.
- pi-subagents: whether a child Pi ever emits `model_select`. A child starts with its model set and has no `/model`. Run kinds were not checked.
