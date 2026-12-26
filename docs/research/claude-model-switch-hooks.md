# Claude Code model switch hooks -- evidence

This report is from 2026-12-15. The parity ledger under `docs/parity/` holds the current state.

This file records what Claude Code does when the session model changes: the input of the `PostModelSwitch` and `PreModelSwitch` hooks, the sources of a switch, the matcher, the output, and when the output reaches the model. It also records what Pi 1.9.1 gives an extension when the model changes. The bridge in `extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts` and the table of model names in `extensions/pi-claude-marketplace/domain/components/hooks/claude-model-names.ts` follow it (HEVT-01 to HEVT-04, D-RG3-01 to D-RG3-05).

## Source

- Claude Code version: 2.1.346, the installed command-line tool.
- Pi version: `@earendil-works/pi-coding-agent` 1.9.1 and `@earendil-works/pi-ai` 1.9.1, the installed packages.
- Date probed: 2026-12-15. A second probe ran the same day, after the first research. It read the canonical name of 289 model ids and a matcher that is not a valid regular expression.
- The method of `.agents/skills/claude-code-compat-research`. The binary holds its code as bytecode, so only its strings can be read.
- Each fact carries a tag:
  - `[binary-read]` is a string constant in the binary.
  - `[probe]` is a run of the binary in a sandbox. The sandbox had only a loopback network, a throwaway home directory and `CLAUDE_CONFIG_DIR`, and a local stub server in place of the model API. The stub logged each request and answered with a fixed text. The binary ran in its stream-json mode, and the probe changed the model with SDK `set_model` requests, so the probe saw the source `sdk`, and `resume` for a resumed session. Each hook was a `command` hook that added its stdin to a log and printed a tagged line. No request left the machine.
  - `[docs]` is a public page under `code.claude.com/docs`: the hooks reference, the hooks guide, the changelog, and the prompt caching page.
  - `[Pi]` is a read of the installed Pi packages, with the file and the lines.
- The probe ran in numbered sessions. This file keeps their numbers, such as "probe 7".
- Where Claude Code printed a path or an id of the probe machine, this file shows a placeholder: `<tmp>` for the probe tree, `<project>`, and `<uuid>`.

## 1. The input

| Field                                                     | Type             | Value in Claude Code                                                                                                                                                                                        | Evidence                                                                                        |
| --------------------------------------------------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `session_id`, `transcript_path`, `cwd`, `hook_event_name` | string           | always                                                                                                                                                                                                      | `[probe]`                                                                                       |
| `prompt_id`                                               | string           | absent before the first user input, present after it                                                                                                                                                        | `[probe]` (absent on the first switch of probe 4), `[docs]` "Absent until the first user input" |
| `from_model`                                              | string           | the model id before the switch, such as `claude-sonnet-4-6`. On a resume, the model that the session started on                                                                                             | `[probe]`, `[docs]` "Model ID the switch changes from"                                          |
| `to_model`                                                | string           | the id as given, not the canonical name: `us.anthropic.claude-opus-4-6-v1`, `anthropic/claude-opus-4.6`, `claude-opus-4-6[1m]`, `my-gateway-model`. An alias resolves first: `opus` gives `claude-opus-5-5` | `[probe]`                                                                                       |
| `requested_model`                                         | string or `null` | what the request named: `"opus"` for the alias, the full id for a full id, `null` for `set_model "default"`. On a resume, the saved model. The docs also give `null` when `source` is `auto`                | `[probe]`, `[docs]`                                                                             |
| `source`                                                  | string           | see section 2                                                                                                                                                                                               | `[probe]`, `[docs]`                                                                             |
| `context_tokens`                                          | number           | `0` before the first response. After a response, its input, cache read, cache write, and output tokens: `13` after a stub response of 10 input and 3 output tokens                                          | `[probe]`, `[docs]`                                                                             |
| `prompt_cache_warm`                                       | boolean          | `false` before the first response, `true` right after one                                                                                                                                                   | `[probe]`                                                                                       |
| `cache_ttl`                                               | string           | `"5m"` in every probe. The docs give `"5m"` or `"1h"`                                                                                                                                                       | `[probe]`, `[docs]`                                                                             |
| `estimated_cache_write_usd`                               | number           | `0` in every probe, because the stub reported 13 tokens at most                                                                                                                                             | `[probe]`                                                                                       |
| `pricing`                                                 | string           | `"catalog"` in every probe. The binary gives three values: "configured: priced at the managed modelPricing setting; catalog: list price; default: to_model unknown, the default tier was assumed"           | `[probe]`, `[docs]`, `[binary-read]`                                                            |
| `permission_mode`, `effort`, `agent_id`, `agent_type`     | --               | in no input of either event                                                                                                                                                                                 | `[probe]`                                                                                       |

The stdin of the first switch of probe 1, a `set_model "claude-opus-4-6"` from a session started with `--model claude-sonnet-4-6`, before any prompt `[probe]`:

```json
{"session_id":"<uuid>","transcript_path":"<tmp>/config/projects/<project>/<uuid>.jsonl","cwd":"<tmp>/proj","hook_event_name":"PostModelSwitch","from_model":"claude-sonnet-4-6","to_model":"claude-opus-4-6","requested_model":"claude-opus-4-6","source":"sdk","context_tokens":0,"prompt_cache_warm":false,"cache_ttl":"5m","estimated_cache_write_usd":0,"pricing":"catalog"}
```

`PreModelSwitch` got the same fields, with `hook_event_name: "PreModelSwitch"` `[probe]`.

The binary's own help for each event `[binary-read]`:

- `PostModelSwitch`: "After the session model changes (any cause)" ... "Input to command is JSON with from_model, to_model, requested_model, source, context_tokens and the estimated re-cache cost. Exit code 0 - stdout shown to Claude on the next request. Other exit codes - show stderr to user only".
- `PreModelSwitch`: "Before a requested model switch (/model, model picker, set_model)" ... "Exit code 0 - switch proceeds; JSON permissionDecision allow/deny/ask as for PreToolUse. Exit code 2 - block the switch and show stderr to user. Other exit codes - show stderr to user only and continue".

## 2. The source of a switch

| Value     | `PreModelSwitch` | `PostModelSwitch` | What starts it                                                                                                                 | Evidence                       |
| --------- | ---------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------ |
| `command` | yes              | yes               | `/model <name>`, the Model setting in `/config`, and turning on fast mode                                                      | `[docs]`                       |
| `picker`  | yes              | yes               | the `/model` picker and the `Option+P` or `Alt+P` picker                                                                       | `[docs]`                       |
| `sdk`     | yes              | yes               | `set_model`, or a model change in `apply_flag_settings`, from an Agent SDK host or Remote Control                              | `[docs]`, `[probe]`            |
| `auto`    | no               | yes               | an automatic model fallback, or another change that Claude Code makes itself, such as `opusplan` entering or leaving plan mode | `[docs]`, changelog of 2.1.345 |
| `resume`  | no               | yes               | the model that a session restores when it resumes                                                                              | `[docs]`, `[probe]`            |

The resume `[probe]`: in probe 7, session A started on the default model, `claude-opus-5-5`, and switched to `claude-haiku-4-5`. `claude -p --resume <uuid>` with no `--model` ran `SessionStart` with `source: "resume"`, then `PostModelSwitch` with `source: "resume"`, `from_model: "claude-opus-5-5"`, `to_model: "claude-haiku-4-5"`, `requested_model: "claude-haiku-4-5"`, `context_tokens: 13`, and `prompt_cache_warm: true`. No `PreModelSwitch` ran. In probe 6, the saved model was the default model, and the resume ran no `PostModelSwitch`. So a resume runs the event only when the restored model differs from the model that the session starts on.

A model of a fallback chain that serves one turn runs no event `[docs]`: "that substitution lasts one turn and leaves the session's model unchanged".

## 3. The matcher

A `PostModelSwitch` matcher is tested against the canonical name that Claude Code derives from `to_model`, never against `to_model` itself `[docs]` `[probe]`. In probe 2, regular expressions on the id as written (`us\.anthropic`, `anthropic/`, `1m`, `4\.6`) never fired on the ids that hold these strings. `claude-opus-4-6` and `^claude-opus-4-6$` fired on all of them.

The matcher rules `[docs]`, each run in probes 2 and 9 `[probe]`:

- `""`, `"*"`, or no matcher matches every switch.
- A matcher made only of letters, digits, `_`, `-`, spaces, `,`, and `|` is an exact name or a list of exact names, split on `|` or `,`, with the spaces around each name trimmed. It is case-sensitive: `Claude-Haiku-4-5` did not match `claude-haiku-4-5`. It is exact: `claude-haiku` did not match `claude-haiku-4-5`. `claude-opus-4-6, claude-haiku-4-5` matched `claude-haiku-4-5`.
- Any other matcher is an unanchored JavaScript regular expression: `^claude-haiku` matched.
- An alias is never a name: an exact `opus` or `haiku` matched no switch, because the canonical name of `opus` is `claude-opus-5-5`.

A target with no canonical name runs every hook of the event, whatever its matcher. The docs say so for `PreModelSwitch` ("it runs every PreModelSwitch hook regardless of matcher") and say that `PostModelSwitch` "follows the same rules". `[probe]` For `my-gateway-model`, `gpt-5`, `claude-opus-9-9`, `claude-foo-1-2`, `~anthropic/claude-opus-latest`, and an inference profile ARN, every `PostModelSwitch` hook ran, also under the exact matchers `zzz-never` and `claude-opus-4-6`.

A matcher that is not a valid regular expression `[probe]`: Claude Code admits a matcher `claude-(opus` and writes `Invalid regex pattern in hook matcher: claude-(opus` to its debug log. The hook did not run for `claude-opus-4-6` or `claude-3-opus-20240229`, which have names. It ran for `my-gateway-model`, which has none. So Claude Code treats it as a matcher that matches no name.

The hook's label holds the canonical name `[probe]`. The debug log names the hook `PostModelSwitch:<canonical name>`, for example `PostModelSwitch:claude-opus-4-5` for `to_model: "claude-opus-4-5-20251101"`. A target with no canonical name gives the label `PostModelSwitch` alone. A `systemMessage` notice reads `PostModelSwitch:claude-opus-4-6 says: <text>`.

### The canonical names

The probes read the canonical name of 289 model ids `[probe]`. The ids are all 163 Claude ids of Pi 1.9.1's model registry, plus ids that the research wrote to test each rule of the fold. The appendix lists every id with its name. The binary also states the rule for settings keys: "the canonical model name also matches its dated, [1m], Bedrock and Vertex spellings" `[binary-read]`.

The 289 ids give 28 names:

| Kind      | Names                                                                                                                                                                                                                                                                                                     |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| versioned | `claude-fable-5-2`, `claude-fable-5-1`, `claude-mythos-5-2`, `claude-mythos-5-1`, `claude-opus-5-5`, `claude-opus-4-8`, `claude-opus-4-7`, `claude-opus-4-6`, `claude-opus-4-5`, `claude-opus-4-1`, `claude-sonnet-5-5`, `claude-sonnet-4-6`, `claude-sonnet-4-5`, `claude-haiku-5-5`, `claude-haiku-4-5` |
| bare      | `claude-fable-5`, `claude-mythos-preview`, `claude-mythos-5`, `claude-opus-5`, `claude-opus-4-0` (spelled `claude-opus-4` in an id), `claude-sonnet-5`, `claude-sonnet-4-0` (spelled `claude-sonnet-4` in an id)                                                                                          |
| legacy    | `claude-3-7-sonnet`, `claude-3-5-sonnet`, `claude-3-5-haiku`, `claude-3-opus`, `claude-3-sonnet`, `claude-3-haiku`                                                                                                                                                                                        |

The code is compiled, so the rule below comes from the 289 ids and was not read in the binary. It gives the name of each id in the appendix:

1. Letter case does not count, and `.` between two digits reads as `-`. So `anthropic/claude-opus-4.6` gives `claude-opus-4-6`, and `CLAUDE.OPUS.4.6` gives no name.
2. `claude-opus-4-0` and `claude-sonnet-4-0`, written out whole, give their name when they end the id. Before them, the id has nothing, a `.`, or a `/`. After them, it has nothing, a date (`-` or `@` and 8 digits), a version (`-v1` or `-v1:0`), or `[1m]` or `[2m]`.
3. Otherwise a name must occur in the id with nothing after it that refuses it. A digit refuses a versioned name, so `claude-opus-4-60` has no name. A digit, or `-` and one or two digits that end the number, refuses a bare name, so `claude-opus-5-9` has no name. A letter or a digit refuses a legacy name, so `claude-3-opusx` has no name.
4. When an id holds two names, the first name in the order of the table above wins. That is a family order, not the order in the id: `claude-opus-5-5-claude-fable-5-2` gives `claude-fable-5-2`. A versioned name wins wherever it occurs, once some name occurs with nothing that refuses it.

A table pinned to one release goes stale. A Claude model that a later Claude Code adds has no name here, so a switch to it runs every `PostModelSwitch` hook.

## 4. The output

| Output                                         | Result                                                                                                                                         | Evidence                      |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| Plain stdout, exit 0                           | sent to the model with the next request                                                                                                        | `[probe]` (probe 1), `[docs]` |
| `hookSpecificOutput.additionalContext`, exit 0 | sent to the model with the next request                                                                                                        | `[probe]` (probe 4), `[docs]` |
| A top-level `additionalContext`                | not sent                                                                                                                                       | `[probe]` (probe 4)           |
| `systemMessage`                                | shown to the user as `PostModelSwitch:<canonical name> says: <text>`, and not sent to the model                                                | `[probe]`                     |
| Exit 2 with stderr                             | stderr is not sent to the model. The docs say that the user sees it under a `<hook name> hook failed` notice, and "the model already switched" | `[probe]`, `[docs]`           |
| `continue: false`                              | the debug log records `requested preventContinuation`, and the next prompt ran and got its answer                                              | `[probe]`                     |
| `decision: "block"`                            | not probed. The docs say "Context only ... No blocking or decision control"                                                                    | `[docs]`                      |
| Stdout that does not parse                     | not added. The docs say "It doesn't add stdout it failed to parse"                                                                             | `[docs]`                      |
| Output over 10,000 characters                  | saved to a file, and replaced by the path and a preview of 2,000 characters                                                                    | `[docs]`                      |

The text reaches the model as one part of the next user message, before the prompt's own text. The part holds every value of the switch, joined by a line break `[probe]`:

```text
<system-reminder>
PostModelSwitch hook additional context: PMSCTX[post-exact-opus46] to=claude-opus-4-6 src=sdk
PMSCTX[post-all] to=claude-opus-4-6 src=sdk
</system-reminder>
```

The two values came from two hooks of one switch. They were not in the order of declaration: the hook declared first came second.

## 5. When the output reaches the model

Each rule is `[probe]`:

- The text goes with the next model request after the switch, and only once. The request of the prompt after that did not repeat it (probe 3).
- The check request that Claude Code sends for each `set_model`, with `max_tokens: 1` and the text `Hi`, did not carry it.
- The five-second rule (probe 3): a hook that sleeps 9 seconds started at time 0. The prompt was sent about 0.3 seconds after the switch. Its request left at about 5.3 seconds, without the text. The hook ended at 9 seconds, and the request of the next prompt, at about 11.3 seconds, carried the text. The docs say: "If the hook hasn't finished within five seconds after you send the next prompt, Claude Code sends that request without the output and attaches it to the following request instead."
- The last target wins (probe 2): ten switches in a row, each with a hook that printed a text, then one prompt. The request carried only the text of the last switch, to `claude-haiku-4-5-20251001`. The docs say: "If the model changes several times before the next request, Claude Code delivers only the output for the last switch's target model." No string of the binary states this rule.
- On a resume, the transcript replays the text of earlier switches, and the text of the resume's own `PostModelSwitch` run goes with the first prompt (probe 7).

## 6. Handler types, timeout, and subagents

- Types `[docs]`: `command`, `http`, and `mcp_tool`, not `prompt` or `agent`. `[probe]`: an `http` hook got a POST with the `PostModelSwitch` input. A `prompt` hook did not run, with the message `Hook failed to run (PostModelSwitch:claude-opus-4-8): prompt-type hooks are not supported for PostModelSwitch events (no conversation context is available). Use a command-type hook instead.`
- Timeout `[docs]`: 30 seconds by default for `PreModelSwitch` and `PostModelSwitch`, for `command`, `http`, and `mcp_tool` hooks ("Claude Code lowers this default to 30 seconds for `UserPromptSubmit`, `Interrupt`, `PreModelSwitch`, and `PostModelSwitch` hooks").
- The switch does not wait for the hooks. The docs call `PostModelSwitch` "a standalone async event". `[probe]`: the switch was confirmed while a 9-second hook still ran, so the hook holds only the next request, for at most 5 seconds.
- Subagents `[probe]` (probe 8): the main session ran `claude-sonnet-4-6`, and the stub made it start a subagent with `model: "haiku"`. The subagent ran on `claude-haiku-5-5`. `SubagentStart` ran, and neither model switch event ran. The docs define the event on "the session's model".
- The `model` of a skill or a command `[probe]` (probe 5): a project skill with `model: claude-opus-4-6` and a project command with `model: claude-haiku-4-5`, both typed in a `claude-sonnet-4-6` session. Each turn ran on its own model, and the next plain prompt ran on `claude-sonnet-4-6` again. Neither model switch event ran for either switch or for the return. The binary calls this a turn-scoped override `[binary-read]`.

## 7. `PreModelSwitch`

What the docs give it `[docs]`:

- It can block the switch: with exit 2, which shows stderr to the user, or with a top-level `decision: "block"`.
- `hookSpecificOutput.permissionDecision` can be `allow` (the switch goes on and skips the warm-cache confirmation), `deny` (the switch is cancelled, and `permissionDecisionReason` is shown or returned as the `set_model` error), or `ask` (the user confirms). `ask` shows a prompt only in an interactive `/model`, and refuses elsewhere. `deny` wins over `ask`, and `ask` wins over `allow`.
- A timeout blocks the switch. The default timeout is 30 seconds. A `systemMessage` always shows.
- It runs for `command`, `picker`, and `sdk`, never for `auto` or `resume`.

Strings of the binary `[binary-read]`: "Model switch to", then the model, then "was blocked by a PreModelSwitch hook", "model switch blocked by a PreModelSwitch hook", "A PreModelSwitch hook asked you to confirm. Switching to", "the session model changed while a PreModelSwitch hook was running; pick again", and "PreModelSwitch hooks did not complete: a PreModelSwitch hook failed before answering". No probe blocked a switch.

## 8. Pi's `model_select` event

The type `[Pi 1.9.1 dist/core/extensions/types.d.ts:912-919]`:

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

A handler has no result type `[Pi 1.9.1 dist/core/extensions/types.d.ts:1273]`. Pi emits the event only when the model changes: `_emitModelSelect` returns early when the two models are equal, and otherwise awaits every handler `[Pi 1.9.1 dist/core/agent-session.js:2145-2154]`. So a handler that awaited a 30-second hook would hold `/model` for 30 seconds.

What emits it `[Pi]`:

| Pi action                                | Call                                                                      | `source` |
| ---------------------------------------- | ------------------------------------------------------------------------- | -------- |
| `/model <term>`, with an exact match     | `setModel(model, { persist: false })` (`interactive-mode.js:4558-4566`)   | `set`    |
| a choice in the model selector           | `setModel(model, { persist })` (`interactive-mode.js:4696`)               | `set`    |
| a default model chosen after a login     | `setModel(selectedModel, { persist: true })` (`interactive-mode.js:5351`) | `set`    |
| the cycle keys (Ctrl+P)                  | `cycleModel` (`interactive-mode.js:2631-2632, 3953-3955`)                 | `cycle`  |
| RPC `set_model`                          | `session.setModel(model)` (`rpc-mode.js:385-392`)                         | `set`    |
| RPC `cycle_model`                        | `session.cycleModel()` (`rpc-mode.js:395`)                                | `cycle`  |
| another extension's `pi.setModel(model)` | `this.setModel(model)` (`agent-session.js:2957-2961`)                     | `set`    |

`restore` appears only in the type declarations and in an example extension. A resume, a fork, a `/reload`, `--continue`, and `--model` at startup emit no `model_select` with any source. On a session with data, `createAgentSession` restores the model as a constructor option and calls no `setModel` `[Pi 1.9.1 dist/core/sdk.js:83-101]`. It restores the branch's selection: the last `model_change` entry, else the model of the last assistant message, when no `--model` was given and the provider has auth `[Pi 1.9.1 dist/core/virtual-models.js:29-43]`.

`session_start` carries `reason: "startup" | "reload" | "new" | "resume" | "fork"` `[Pi 1.9.1 dist/core/extensions/types.d.ts:601-607]`. A launch with `--continue`, `--resume`, or `--session` reports `startup`. An in-process `/resume` reports `resume` `[Pi 1.9.1 dist/main.js:663-786, dist/core/agent-session-runtime.js:146-330]`. Pi loads every extension again at a session switch and at `/reload`, so an extension cannot keep the model of the session before `[Pi 1.9.1 dist/core/agent-session-runtime.js:146-330]`.

A fresh start picks its model this way `[Pi 1.9.1 dist/main.js:393-450, dist/core/sdk.js:103-120]`: with scoped models, the scoped model that the settings name, else the first scoped model. Without them, the settings default, when Pi has auth for it. Else a default of the provider, which Pi does not show to an extension.

The model data `[Pi 1.9.1 @earendil-works/pi-ai dist/types.d.ts:671-715]`: a model has `id`, `provider`, `cost` (`input`, `output`, `cacheRead`, `cacheWrite`, and optional `tiers`), and an optional `promptCache` with `short` and `long` lifetimes. The rates are "USD per million tokens" `[Pi 1.9.1 docs/models-configuration.md:41-44]`, and the lifetimes are seconds `[Pi 1.9.1 docs/models.md:106-112]`. Pi's cost calculation charges twice the input rate for a one-hour cache write, and picks the tier with the highest threshold that the input tokens exceed `[Pi 1.9.1 @earendil-works/pi-ai dist/models.js:691-714]`. Pi's cache warming uses the long lifetime only when `PI_CACHE_RETENTION` is `long` `[Pi 1.9.1 @earendil-works/pi-ai dist/cache-warming.js:27-31]`. In Pi 1.9.1's registry, only the `anthropic` and `github-copilot` Claude models and 9 of the 10 `radius` Claude models have a `promptCache`, with 300 and 3600 seconds.

## 9. No cancellable event before a model change in Pi

`PreModelSwitch` needs an event that Pi emits before it applies a model change, with the target model, the current model, and the source, whose handler result Pi reads and which can stop the change. Pi 1.9.1 has none `[Pi]`:

- The `on(...)` overloads list `model_select` and `thinking_level_select`, and no other model event `[Pi 1.9.1 dist/core/extensions/types.d.ts:1238-1278]`.
- `ExtensionRunner.emit` reads a handler's result only for the `session_before_*` events. For every other event it drops the result `[Pi 1.9.1 dist/core/extensions/runner.js:828-855]`.
- `setModel` changes the model, appends `model_change`, and sets the thinking level before it emits `model_select` `[Pi 1.9.1 dist/core/agent-session.js:2161-2178]`. So the event reports a change that is already made.

This project proposes no change to Pi (D-RG-02). `PreModelSwitch` stays a named Pi gap.

## 10. The install-time reports

- Claude Code admits a `PostModelSwitch` matcher that matches no name, such as an exact `opus`, and reports nothing. The hook still runs for a target with no canonical name (section 3).
- Claude Code loads a `prompt` or `agent` hook on the event and does not run it (section 6).

## What this extension does

The bridge subscribes to Pi's `model_select` event. Its handler starts the hooks and returns before they finish, and no error leaves it.

- The source: in RPC mode every switch reads `sdk`. In the other modes `set` reads `command` and `cycle` reads `picker`. `restore` runs nothing (D-RG3-04).
- A resumed session: after the `SessionStart` hooks of a session whose `SessionStart` source is `resume`, the bridge compares the branch's selection, the current model, and the model that a fresh start picks (section 8). It runs the hooks with source `resume` when the current model is the branch's selection and differs from the fresh model. `from_model` is the fresh model (D-RG3-04).
- The matcher: tested against the canonical name, from the table and the fold of section 3, pinned to 2.1.346. A target with no name runs every hook. A matcher that does not compile runs only for a target with no name (D-RG3-01).
- The input: `to_model` and `requested_model` are the Pi model id. `from_model` is the previous model's id. `context_tokens` comes from Pi's context usage. `cache_ttl`, `estimated_cache_write_usd`, and `prompt_cache_warm` are estimates from Pi's model data (section 8). Each field that Pi cannot give is left out, never `null`. `pricing` and `prompt_id` are always left out (D-RG3-03).
- The output: plain stdout and `hookSpecificOutput.additionalContext` reach the next request once, as `PostModelSwitch hook additional context: <values>`. The text waits in a slot of its own. Each switch replaces the slot, and the next run start waits at most 5 seconds for it (D-RG3-05).
- The install report: a matcher that matches none of the 28 names, or that does not compile, gets `{hook matcher mismatch}` at severity info, and `info` shows one note for the matcher. The hook is staged and runs by the rule above (D-RG3-02).
- `PreModelSwitch` is not admitted. A plugin that declares it reads `(partially-available) {unsupported hooks}` (HEVT-04).

## Where this extension departs

| Case                                                              | Claude Code                                 | This extension                                                                                                  | Reason                      |
| ----------------------------------------------------------------- | ------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | --------------------------- |
| `PreModelSwitch` (section 7)                                      | runs before a switch and can block it       | not run. A plugin that declares it is `(partially-available) {unsupported hooks}`                               | Pi gap (section 9), HEVT-04 |
| A choice in Pi's model selector                                   | `picker`                                    | `command`, because Pi reports `set` for it, as for `/model`                                                     | Pi gap, D-RG3-04            |
| An automatic switch                                               | `auto`                                      | never sent, because Pi has no automatic switch                                                                  | Pi gap, D-RG3-04            |
| Another extension's `pi.setModel`, in the terminal                | no counterpart                              | `command`, because Pi reports `set`                                                                             | Pi gap, D-RG3-04            |
| A resume when the settings name no default and no model is scoped | `resume` when the restored model differs    | no run, because Pi does not show the default that it picks                                                      | Pi gap, D-RG3-04            |
| A resume with a `--model` flag equal to the saved selection       | not probed                                  | `resume` when the settings default differs, because Pi does not show the flag to an extension                   | Pi gap, D-RG3-04            |
| A fork                                                            | not probed                                  | no run                                                                                                          | D-RG3-04                    |
| `requested_model` for an alias or a search term                   | the alias, such as `"opus"`                 | the Pi model id, because Pi passes the resolved model                                                           | Pi gap, D-RG3-03            |
| `context_tokens`                                                  | the four token counts of the last response  | Pi's context usage, which adds an estimate of the messages after the last response. Left out after a compaction | D-RG3-03                    |
| `pricing`, `prompt_id`                                            | sent                                        | left out                                                                                                        | D-RG3-03                    |
| The cost fields                                                   | Claude Code's price list                    | estimates from Pi's model data, left out when Pi lacks an input                                                 | D-RG3-03                    |
| A matcher that matches no name                                    | admitted with no report                     | `{hook matcher mismatch}` at severity info, and an `info` note                                                  | D-RG3-02                    |
| The place of the text                                             | before the prompt, in the same user message | first in the hidden hook-context message after the prompt                                                       | D-CF5-13, D-RG3-05          |
| The five seconds                                                  | counted from the prompt                     | counted from the run start, after the `UserPromptSubmit` hooks                                                  | D-RG3-05                    |
| A switch in a pi-subagents child                                  | the event runs for the session's model only | no run in a child                                                                                               | D-RG3-05                    |

## Not verified

No scenario of this extension pins an item of this list.

- The sources `command`, `picker`, and `auto`, fast mode, and the `opusplan` switches. The probes produced only `sdk` and `resume`.
- A switch while a turn runs: whether its text joins the next model call of that turn or waits for the next prompt. This extension waits for the next prompt.
- Whether Claude Code waits again, for the request after the one that went without the text. This extension does not wait again: only the first run start after a switch waits, at most 5 seconds, and the text goes with the first run that starts after the hooks end (research assumption A4).
- The order of the `PostModelSwitch` text and the `UserPromptSubmit` context in one request. This extension puts the `PostModelSwitch` part first (research assumption A2).
- Whether a request that an `asyncRewake` hook starts carries a waiting `PostModelSwitch` text. In this extension it does not, and the text waits for the next prompt (research assumption A3).
- Which model's cache data the cost fields read. This extension reads `cache_ttl` and the write estimate from `to_model`, and `prompt_cache_warm` from `from_model` (research assumption A8). Probe 7 sent `prompt_cache_warm: true` on a resume, but the probe did not record which model answered last, so which model's cache that field means is not settled.
- The full canonical-name algorithm and the full table of names in 2.1.346. The rule of section 3 is inferred from 289 ids, and the fold of an id outside them is a guess.
- The order of several values from one switch. Observed: not the order of declaration. Not proven: the order in which the hooks end.
- `agent` and `mcp_tool` hooks on the event, and a hook's own `async: true`.
- `decision: "block"` on `PostModelSwitch`, and the exact exit-2 notice in an interactive terminal.
- Any effect of `continue: false` beyond the debug line.
- A skill that the model starts through the Skill tool with a frontmatter `model`.
- How `[1m]` reaches `to_model`. It was kept in probe 2 (`claude-opus-4-6[1m]`) and dropped in probe 10 (`claude-sonnet-5[1m]` gave `claude-sonnet-5`).
- Whether the 5 seconds count from the prompt or from the hook's start. Observed: the request left about 5.3 seconds after the hook started and about 5 seconds after the prompt.
- `estimated_cache_write_usd` above 0, `cache_ttl: "1h"`, and a `pricing` other than `catalog`.
- `PreModelSwitch` blocking, `ask`, and timeout.
- Claude Code on a resume with an explicit `--model`, and on a fork.
- Whether a pi-subagents child ever emits `model_select`.

## Appendix: observed canonical names

Each line gives a canonical name, then every `to_model` that gave it in Claude Code 2.1.346 `[probe]`. Each id is a unit case of the fold in `test/domain/components/hooks/claude-model-names.test.ts`.

- `claude-3-5-haiku`: `claude-3-5-haiku-20241022`, `claude-3.5-haiku`, `claude-3-5-haiku-claude-3-haiku`, `claude-3-5-haiku-latest`, `claude-3-haiku-claude-3-5-haiku`
- `claude-3-5-sonnet`: `anthropic/claude-3.5-sonnet`, `claude-3-5-sonnet-20240620`, `claude-3-5-sonnet-20241022`, `claude-3-5-sonnet-20241022-v2:0`, `claude-3-5-sonnet-latest`, `claude-3-5-sonnet-v2`
- `claude-3-7-sonnet`: `anthropic/claude-3.7-sonnet`, `claude-3-7-sonnet-20250219`, `claude-3-7-sonnet-latest`
- `claude-3-haiku`: `claude-3-haiku-20240307`
- `claude-3-opus`: `claude-3-opus-latest`
- `claude-3-sonnet`: `claude-3-sonnet-20240229`
- `claude-fable-5-1`: `anthropic/claude-fable-5.1-batch`, `anthropic/claude-fable-5.1:batch`, `anthropic.claude-fable-5-1`, `anthropic/claude-fable-5.1`, `claude-fable-5-1`, `claude-fable-5.1`, `global.anthropic.claude-fable-5-1`, `us.anthropic.claude-fable-5-1`
- `claude-fable-5-2`: `anthropic/claude-fable-5.2-batch`, `anthropic/claude-fable-5.2:batch`, `anthropic.claude-fable-5-2`, `anthropic/claude-fable-5.2`, `anthropic/claude-fable-5.2-fast`, `claude-fable-5-2`, `claude-fable-5.2`, `claude-fable-5-2-claude-mythos-5-2`, `claude-fable-5-2-claude-opus-5-5`, `claude-mythos-5-2-claude-fable-5-2`, `claude-opus-5-5-claude-fable-5-2`, `global.anthropic.claude-fable-5-2`, `us.anthropic.claude-fable-5-2`
- `claude-fable-5`: `anthropic/claude-fable-5-batch`, `anthropic/claude-fable-5:batch`, `anthropic.claude-fable-5`, `anthropic/claude-fable-5`, `claude-fable-5`, `global.anthropic.claude-fable-5`, `us.anthropic.claude-fable-5`
- `claude-haiku-4-5`: `anthropic.claude-haiku-4-5-20251001-v1:0`, `anthropic/claude-haiku-4.5-batch`, `anthropic/claude-haiku-4.5:batch`, `anthropic/claude-haiku-4.5`, `au.anthropic.claude-haiku-4-5-20251001-v1:0`, `claude-haiku-4-5[1m]`, `claude-haiku-4-5-20251001`, `claude-haiku-4-5`, `claude-haiku-4.5`, `claude-opus-4-9-claude-haiku-4-5`, `eu.anthropic.claude-haiku-4-5-20251001-v1:0`, `global.anthropic.claude-haiku-4-5-20251001-v1:0`, `in.anthropic.claude-haiku-4-5-20251001-v1:0`, `jp.anthropic.claude-haiku-4-5-20251001-v1:0`, `us.anthropic.claude-haiku-4-5-20251001-v1:0`
- `claude-haiku-5-5`: `anthropic/claude-haiku-5.5-batch`, `anthropic/claude-haiku-5.5:batch`, `anthropic.claude-haiku-5-5`, `anthropic/claude-haiku-5.5`, `au.anthropic.claude-haiku-5-5`, `ca.anthropic.claude-haiku-5-5`, `claude-haiku-5-5`, `claude-haiku-5.5`, `eu.anthropic.claude-haiku-5-5`, `global.anthropic.claude-haiku-5-5`, `jp.anthropic.claude-haiku-5-5`, `us.anthropic.claude-haiku-5-5`
- `claude-mythos-5-1`: `anthropic/claude-mythos-5.1`, `claude-mythos-5-1`
- `claude-mythos-5-2`: `anthropic/claude-mythos-5.2`, `claude-mythos-5-2`, `claude-mythos-5-2-claude-opus-5-5`, `claude-opus-5-5-claude-mythos-5-2`
- `claude-mythos-5`: `anthropic/claude-mythos-5`, `claude-mythos-5`
- `claude-mythos-preview`: `claude-mythos-preview`
- `claude-opus-4-0`: `claude-opus-4-0-20250514`, `claude-opus-4@20250514`, `claude-opus-4-20250514-v1:0`, `claude-opus-4--6`, `claude-opus-4`, `claude-opus-4-claude-sonnet-4`, `claude-opus-4x`, `claude-sonnet-4-claude-opus-4`
- `claude-opus-4-1`: `anthropic.claude-opus-4-1-20250805-v1:0`, `anthropic/claude-opus-4.1:batch`, `anthropic/claude-opus-4.1`, `claude-opus-4-0-claude-opus-4-1`, `claude-opus-4-1234`, `claude-opus-4-1-claude-opus-4-0`, `claude-opus-4-1x`, `us.anthropic.claude-opus-4-1-20250805-v1:0`
- `claude-opus-4-5`: `anthropic.claude-opus-4-5-20251101-v1:0`, `anthropic/claude-opus-4.5-batch`, `anthropic/claude-opus-4.5:batch`, `anthropic/claude-opus-4.5`, `claude-opus-4-5-20251101`, `claude-opus-4-5@20251101`, `claude-opus-4-5-claude`, `claude-opus-4-5`, `eu.anthropic.claude-opus-4-5-20251101-v1:0`, `global.anthropic.claude-opus-4-5-20251101-v1:0`, `us.anthropic.claude-opus-4-5-20251101-v1:0`
- `claude-opus-4-6`: `9claude-opus-4-6`, `a/claude-opus-4-6`, `a_claude-opus-4-6`, `anthropic/claude-opus-4.6-batch`, `anthropic/claude-opus-4.6:batch`, `anthropic/claude-opus-4.6`, `anthropic.claude-opus-4-6-v1`, `arn:aws:bedrock:us-east-1:123:inference-profile/us.anthropic.claude-opus-4-6-v1`, `au.anthropic.claude-opus-4-6-v1`, `claude-3-5-haiku-claude-opus-4-6`, `claude-3-7-sonnet-claude-opus-4-6`, `claude-haiku-4-5-claude-opus-4-60`, `claude-haiku-4-5-claude-opus-4-6`, `claude-opus-4-5-claude-opus-4-6`, `claude-opus-4-60-claude-haiku-4-5`, `claude-opus-4-6.0`, `claude-opus-4-6-123456789`, `claude-opus-4-6-12345678`, `claude-opus-4-6-1234567`, `claude-opus-4-6 1`, `claude-opus-4-6:1`, `claude-opus-4-6@1`, `claude-opus-4-6_1`, `claude-opus-4.6.1`, `claude-opus-4-6[1m]`, `claude-opus-4-6a`, `claude-opus-4-6-claude-haiku-4-5`, `claude-opus-4-6-claude-opus-4-5`, `claude-opus-4-6`, `claude-opus-4.6`, `Claude-Opus-4.6`, `CLAUDE-OPUS-4-6`, `claude-opus-4-6-claude-sonnet-4-6`, `claude-opus-4-6-v1`, `claude-opus-4-6.x`, `claude-opus-4-6@x`, `claude-opus-4-6x`, `claude-sonnet-4-6-claude-opus-4-6`, `eu.anthropic.claude-opus-4-6-v1`, `global.anthropic.claude-opus-4-6-v1`, `my-claude-opus-4-6`, `us.anthropic.claude-opus-4-6-v1`, `xclaude-opus-4-6`
- `claude-opus-4-7`: `anthropic/claude-opus-4.7-batch`, `anthropic/claude-opus-4.7:batch`, `anthropic.claude-opus-4-7`, `anthropic/claude-opus-4.7`, `au.anthropic.claude-opus-4-7`, `claude-opus-4-7`, `eu.anthropic.claude-opus-4-7`, `global.anthropic.claude-opus-4-7`, `jp.anthropic.claude-opus-4-7`, `us.anthropic.claude-opus-4-7`
- `claude-opus-4-8`: `anthropic/claude-opus-4.8-batch`, `anthropic/claude-opus-4.8:batch`, `anthropic.claude-opus-4-8`, `anthropic/claude-opus-4.8`, `anthropic/claude-opus-4.8-fast`, `au.anthropic.claude-opus-4-8`, `claude-opus-4-8`, `claude-opus-4.8`, `eu.anthropic.claude-opus-4-8`, `global.anthropic.claude-opus-4-8`, `jp.anthropic.claude-opus-4-8`, `us.anthropic.claude-opus-4-8`
- `claude-opus-5-5`: `anthropic/claude-opus-5.5-batch`, `anthropic/claude-opus-5.5:batch`, `anthropic.claude-opus-5-5`, `anthropic/claude-opus-5.5`, `anthropic/claude-opus-5.5-fast`, `au.anthropic.claude-opus-5-5`, `claude-opus-5-5-2`, `claude-opus-5-5`, `claude-opus-5.5`, `claude-opus-5-claude-opus-5-5`, `eu.anthropic.claude-opus-5-5`, `global.anthropic.claude-opus-5-5`, `jp.anthropic.claude-opus-5-5`, `us.anthropic.claude-opus-5-5`
- `claude-opus-5`: `anthropic/claude-opus-5-batch`, `anthropic/claude-opus-5:batch`, `anthropic/claude-opus-5`, `anthropic/claude-opus-5-fast`, `au.anthropic.claude-opus-5`, `claude-opus-5-2025`, `claude-opus-5-20260101`, `claude-opus-5`, `eu.anthropic.claude-opus-5`, `global.anthropic.claude-opus-5`, `in.anthropic.claude-opus-5`, `us.anthropic.claude-opus-5`
- `claude-sonnet-4-0`: `claude-sonnet-4-0`, `claude-sonnet-4-20250514`, `claude-sonnet-4@20250514`, `claude-sonnet-4`, `us.anthropic.claude-sonnet-4-20250514-v1:0`
- `claude-sonnet-4-5`: `anthropic.claude-sonnet-4-5-20250929-v1:0`, `anthropic/claude-sonnet-4.5`, `au.anthropic.claude-sonnet-4-5-20250929-v1:0`, `claude-haiku-4-5-claude-sonnet-4-5`, `claude-sonnet-4-5[1m]`, `claude-sonnet-4-5@20250929`, `claude-sonnet-4-5-claude-haiku-4-5`, `claude-sonnet-4-5`, `eu.anthropic.claude-sonnet-4-5-20250929-v1:0`, `global.anthropic.claude-sonnet-4-5-20250929-v1:0`, `jp.anthropic.claude-sonnet-4-5-20250929-v1:0`, `us.anthropic.claude-sonnet-4-5-20250929-v1:0`
- `claude-sonnet-4-6`: `anthropic/claude-sonnet-4.6-batch`, `anthropic/claude-sonnet-4.6:batch`, `anthropic.claude-sonnet-4-6`, `anthropic/claude-sonnet-4.6`, `au.anthropic.claude-sonnet-4-6`, `claude-sonnet-4-6`, `claude-sonnet-4.6`, `eu.anthropic.claude-sonnet-4-6`, `global.anthropic.claude-sonnet-4-6`, `jp.anthropic.claude-sonnet-4-6`, `us.anthropic.claude-sonnet-4-6`
- `claude-sonnet-5-5`: `anthropic/claude-sonnet-5.5-batch`, `anthropic/claude-sonnet-5.5:batch`, `anthropic.claude-sonnet-5-5`, `anthropic/claude-sonnet-5.5`, `au.anthropic.claude-sonnet-5-5`, `ca.anthropic.claude-sonnet-5-5`, `claude-haiku-5-5-claude-sonnet-5-5`, `claude-sonnet-5-5`, `claude-sonnet-5.5`, `claude-sonnet-5-claude-sonnet-5-5`, `eu.anthropic.claude-sonnet-5-5`, `global.anthropic.claude-sonnet-5-5`, `jp.anthropic.claude-sonnet-5-5`, `us.anthropic.claude-sonnet-5-5`
- `claude-sonnet-5`: `anthropic/claude-sonnet-5-batch`, `anthropic/claude-sonnet-5:batch`, `anthropic.claude-sonnet-5`, `anthropic/claude-sonnet-5`, `au.anthropic.claude-sonnet-5`, `claude-sonnet-5`, `eu.anthropic.claude-sonnet-5`, `global.anthropic.claude-sonnet-5`, `in.anthropic.claude-sonnet-5`, `us.anthropic.claude-sonnet-5`
- no name: `~anthropic/claude-fable-latest`, `~anthropic/claude-haiku-latest`, `~anthropic/claude-opus-latest`, `~anthropic/claude-sonnet-latest`, `arn:aws:bedrock:us-east-1:123:application-inference-profile/abc`, `claude-2.0`, `claude-2.1`, `claude-3-opusx`, `claude-fable-5-3`, `claude-foo-1-2`, `claude-haiku-3-5`, `claude-haiku-4-6`, `claude-haiku-4`, `claude-haiku-5`, `claude-instant-1.2`, `claude-mythos-5-3`, `claude-mythos-preview-1`, `claude-mythos-preview2`, `claude-opus-40`, `claude-opus-4-0x`, `claude-opus-4-60`, `claude-opus-4-61`, `claude-opus4-6`, `claude_opus_4_6`, `CLAUDE.OPUS.4.6`, `claude-opus-4-9`, `claude-opus-5-1`, `claude-opus-5-55`, `claude-opus-5-9`, `claude-opus-9-9`, `claude-sonnet-3-7`, `claude-sonnet-4-9`, `claude-sonnet-5-1`, `claude-sonnet-5-55`, `claude-sonnet-5-6`, `gpt-5`, `my-gateway-model`, `opus-4-6`
