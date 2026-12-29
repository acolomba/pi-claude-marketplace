# Claude Code skill model -- evidence

This report is from 2026-12-16. The parity ledger under `docs/parity/` holds the current state.

This file records what Claude Code does with a skill or command whose frontmatter sets `model`: which starts switch the model, which values name which model, what the user and the model see, and which hooks run. It also records what Pi 1.9.1 and pi-subagents 0.89.2 give an extension for the same work. The extension follows it in `extensions/pi-claude-marketplace/domain/claude-model.ts` (the rule from a value to a Pi model), `extensions/pi-claude-marketplace/edge/run-model.ts` (the resolve and its warning), the run record of `extensions/pi-claude-marketplace/orchestrators/run-settings/` (the switch, the return, and the heal after a crash), the hooks bridge, which runs no hook for the extension's own switch, and the fork code, which gives the child the skill's model (FMRUN-05, D-RG7-01 to D-RG7-07). The compatibility rules are in [`docs/skills-commands-compatibility.md`](../skills-commands-compatibility.md#model).

## Source

- Claude Code version: 2.1.348, the installed command-line tool, for the probe, on 2026-12-16.
- Pi version: `@earendil-works/pi-coding-agent` 1.9.1, the installed package.
- pi-subagents version: 0.89.2, the floor of this extension (D-CPR-01), as the integration tests install it.
- The probe ran ten runs of Claude Code (m1 to m7, m4b, a1, and u2) and two runs of Pi (pm1 and pm2), all on 2026-12-16.
- The method of `.agents/skills/claude-code-compat-research`.
- Each fact carries a tag:
  - `[docs]` is a public page under `code.claude.com/docs/en/`: `skills.md`, `model-config.md`, and `hooks.md`, read on 2026-12-16. A line number is a line of the page as it was read.
  - `[binary-read]` is a string constant in the 2.1.348 binary (`strings -n 6 <claude-binary>`).
  - `[probe mN]` is a run of the 2.1.348 binary in a sandbox, in its print mode with stream-json input and output, with `--model claude-opus-4-6`. The driver sent `control_request`s for `set_model` and `interrupt`, killed one process with `SIGKILL`, and started a second process with `--resume <id>` and the same `--model`. `[probe u2]` is one run in an interactive session in a pseudo-terminal (50 by 160). The sandbox had only a loopback network, a throwaway home directory and `CLAUDE_CONFIG_DIR`, a dummy API key, and a local stub server in place of the model API. The stub logged each request whole. It answered a user message with one `Bash` call and then `Done.`, and it could answer a named model with a 404 `not_found_error`, a 403 `permission_error`, or one usage of 995,000 input tokens. Command hooks on `SessionStart`, `UserPromptSubmit`, `UserPromptExpansion`, `PreToolUse`, `PostToolUse`, `Stop`, `StopFailure`, `SubagentStart`, `SubagentStop`, `PreCompact`, `PreModelSwitch`, `PostModelSwitch`, and `Interrupt` logged their input. The fixture plugin `probeplug` held one skill for each `model` value below, two skills that also set `effort`, three skills with `context: fork`, and one command file `commands/mcmd.md` with `model: haiku`. No request left the machine.
  - `[pi-probe pmN]` is a run of Pi 1.9.1 in the same kind of sandbox, in RPC mode, with `--offline`, and then with `--continue`. Pi's settings held `defaultThinkingLevel: "low"` and `modelThinkingLevels: {"faux/faux-b": "minimal"}`. A probe extension registered a faux provider with five models (`faux-a`, `faux-b`, `faux-c` without reasoning, `claude-sonnet-5-5`, and `claude-haiku-5-5`) and a provider `noauth` whose key named a variable that was not set. It logged each model call with its model and level, `model_select`, `thinking_level_select`, and the session file's entries, and it called `pi.setModel` in `input`, at the user `message_start`, in `tool_result`, and at `agent_settled`.
  - `[Pi 1.9.1 <file>:<lines>]` is a read of the installed Pi package, under `dist/`.
  - `[pi-subagents 0.89.2 <file>:<lines>]` is a read of the installed package, with the file inside the package.
- Where a run printed a path or an id of the probe machine, this file shows a placeholder: `<claude-binary>` for the installed command-line tool and `<id>` for a session id.

## 1. `model` in Claude Code

### Which starts switch

| Start                                                                                    | Model of the turn                                                                                 | Evidence         |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ---------------- |
| A typed skill `/probeplug:mhaiku go` (`model: haiku`)                                    | every request of the turn on `claude-haiku-5-5`; the next turn on the session's `claude-opus-4-6` | `[probe m1, m5]` |
| A typed command file `/probeplug:mcmd go` (`model: haiku`)                               | the same: the turn on `claude-haiku-5-5`                                                          | `[probe m2]`     |
| The model's call of the `Skill` tool, for a skill (`msonnet`) or a command file (`mcmd`) | the session's model. The field is ignored                                                         | `[probe m2]`     |
| A typed `mhaiku` whose turn then calls the `Skill` tool for `msonnet`                    | the whole turn on haiku. The inner skill's model is ignored                                       | `[probe m2]`     |
| A typed fork `mfork` (`context: fork`, `model: sonnet`)                                  | the child on `claude-sonnet-5-5`. The main session stays on `claude-opus-4-6`                     | `[probe m3]`     |

`[docs]` skills.md:430 says: "Model for the turn when you run this skill with `/name`. Accepts `/model` values, or `inherit` for the active model. When Claude runs the skill, the session keeps its model. The same can happen in plan mode, in auto mode, or under model restrictions. With `context: fork`, the value is the forked subagent's per-invocation model." The probe of forked skills found the same for a fork whose agent sets another model: the skill's `model: haiku` won over the agent's `sonnet` ([`claude-forked-skills.md`](claude-forked-skills.md), section 1).

### Values

The session ran on `claude-opus-4-6`, and each value was the `model` of a typed skill.

| `model`                                         | Model of the turn's requests                                                            | Evidence     |
| ----------------------------------------------- | --------------------------------------------------------------------------------------- | ------------ |
| `sonnet`                                        | `claude-sonnet-5-5`                                                                     | `[probe m1]` |
| `opus`                                          | `claude-opus-5-5`                                                                       | `[probe m1]` |
| `haiku`                                         | `claude-haiku-5-5`                                                                      | `[probe m1]` |
| `fable`                                         | `claude-fable-5-2`                                                                      | `[probe m1]` |
| `best`                                          | `claude-opus-5-5`                                                                       | `[probe m1]` |
| `opusplan`                                      | `claude-sonnet-5-5`, outside plan mode                                                  | `[probe m1]` |
| `sonnet[1m]`                                    | `claude-sonnet-5-5`                                                                     | `[probe m1]` |
| `Opus`                                          | `claude-opus-5-5`. The letter case does not count                                       | `[probe m1]` |
| `inherit`                                       | the session's `claude-opus-4-6`                                                         | `[probe m1]` |
| `""` (empty)                                    | the session's model                                                                     | `[probe m1]` |
| `claude-sonnet-4-5`                             | `claude-sonnet-4-5`, as written                                                         | `[probe m1]` |
| `claude-opus-5-5[1m]`                           | `claude-opus-5-5`. The suffix goes from a full id too                                   | `[probe m1]` |
| `claude-3-5-haiku-20241022`                     | as written                                                                              | `[probe m1]` |
| `default`                                       | the word `default` itself. The system note said "You are powered by the model default." | `[probe m1]` |
| `gpt-5`, `banana`, `sonet`, `claude-sonnet-9-9` | each one as written                                                                     | `[probe m1]` |

Claude Code refused no value at the start, and no warning reached the stream. The debug log showed only the line that starts the skill, with the model `[probe m1]`. `[docs]` model-config.md:174 says that a mistyped `--model` or `model` setting is "not rejected up front". The warnings "isn't recognized" and "did you mean" of model-config.md:228-238 did not show for any value of a skill. The word `default` can reach the API as written because of the sandbox, whose API key has no subscription tier. This file reports it as the probe saw it.

### What the user and the model see

- The `system init` message of each turn names the turn's model, and the `result` lists each model that the turn used under `modelUsage` `[probe m1]`.
- The interactive screen showed no line about a switch, no model label, and no change of the status line for a typed `mhaiku`. The banner kept `Opus 4.6` `[probe u2]`.
- A request on the skill's model carries a system note: "You are powered by the model named Haiku 5.5. The exact model ID is claude-haiku-5-5. ..." The next turn of the session carries a `<system-reminder>` that names the session's model again `[probe m1, m5]`.
- `${CLAUDE_EFFORT}` in the body reads the level of the skill's model, `medium` for the 5.5 models `[probe m1, a1]`.

### `model` with `effort`

- With no `effort` field, the turn of the skill ran at the default level of the skill's model: `medium` on `claude-sonnet-5-5`, `claude-haiku-5-5`, and `claude-fable-5-2`. The session ran at `high` on `claude-opus-4-6`. `claude-sonnet-4-5` got no `output_config` and a thinking budget of 31,999 `[probe m1]`.
- `meff` (`sonnet`, `effort: low`) ran on `claude-sonnet-5-5` at `low`. `mhaikueff` (`haiku`, `effort: high`) ran on `claude-haiku-5-5` at `high` `[probe m1]`.

### During the turn and after it

| Event during the turn of a skill with a model                            | Result                                                                                                                                                                                                                                                                                                                                                         | Evidence                                       |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| The model calls the `Skill` tool for another skill with a model          | ignored. The turn stays on the typed skill's model                                                                                                                                                                                                                                                                                                             | `[probe m2]`                                   |
| Plain text that you send while the turn runs                             | joins the running turn, which stays on the skill's model. The next turn is on the session's model                                                                                                                                                                                                                                                              | `[probe m5b]`                                  |
| A second typed skill with a model, sent while the turn runs              | waits and runs as its own turn after the first one ends: `msonnet` ran its own turn on `claude-sonnet-5-5`, and a waiting `minherit` ran on the session's model                                                                                                                                                                                                | `[probe m7]`                                   |
| `set_model claude-sonnet-4-5` (the SDK's `/model`) after 1.2 seconds     | the rest of the running turn and every later turn on `claude-sonnet-4-5`. The skill's model does not come back                                                                                                                                                                                                                                                 | `[probe m5, m5b]`                              |
| `interrupt`                                                              | the turn ends (`error_during_execution`). The next turn is on the session's model                                                                                                                                                                                                                                                                              | `[probe m5b]`                                  |
| An API error on the skill's model (404)                                  | one retry, then the assistant text "There's an issue with the selected model (banana). It may not exist or you may not have access to it." (`error: model_not_found`, `is_error: true`). A 403 gave "API Error: 403 probe stub error" (`authentication_failed`). Claude Code did not fall back to the session's model. The next turn is on the session's model | `[probe m4]`                                   |
| The same, with `--fallback-model claude-sonnet-5-5`                      | a 404 falls back for that turn, with the `system` message `model_fallback` ("Switched to Sonnet 5.5 because banana is not available"). A 403 does not fall back. The next turn is on the session's model                                                                                                                                                       | `[probe m4b]`                                  |
| A compaction during the turn                                             | the compaction request and the rest of the turn on the skill's model. The next turn on the session's model                                                                                                                                                                                                                                                     | `[probe m6]`                                   |
| `SIGKILL` during the turn, then `--resume <id>`                          | the resumed session ran on `claude-opus-4-6`. The resume passed the same `--model`, so this run does not show what a resume without `--model` gives back                                                                                                                                                                                                       | `[probe m5]`                                   |
| `availableModels: ["opus", "sonnet"]` with `mhaiku`, `mfable`, `mbanana` | the turn ran on the session's model. The only trace is the debug line `Skill/command model "<id>" is not in the availableModels allowlist; keeping the session model`. `msonnet` and `mfull` (`claude-sonnet-4-5`) ran on their models                                                                                                                         | `[probe a1]`; `[docs]` model-config.md:290-311 |

`[docs]` model-config.md:216-226 says that a resumed session "keeps the model it was saved on", with some exceptions. The model of a skill applies to one turn and never becomes the session's model. The `set_model` hook input names the session's model as `from_model` while the skill's turn ran on haiku `[probe m5b]`. So the saved model is the session's model.

## 2. Hooks

- `PreModelSwitch` and `PostModelSwitch` never ran for the model of a skill or a command, at its start or at its end, in any run `[probe m1 to m7]`. `[docs]` hooks.md:3662-3670 lists the requests that run `PreModelSwitch`: `/model`, the picker, `/config`, fast mode, and `set_model`. hooks.md:3826-3836 runs `PostModelSwitch` after "the session's model changes", and not when a model of the fallback chain serves one turn.
- A `set_model` during the skill's turn ran both hooks, with `from_model: claude-opus-4-6` (the session's model, not the haiku of the turn), `to_model` and `requested_model` `claude-sonnet-4-5`, and `source: sdk` `[probe m5b]`.
- `PreToolUse`, `PostToolUse`, `Stop`, `StopFailure`, `SubagentStop`, and `Interrupt` carry a `model` equal to the turn's model (`claude-haiku-5-5` in the turn of a haiku skill) and `effort.level` `[probe m1, m4, m5b]`. `StopFailure` for a 404 had `model: banana` and `error: model_not_found` `[probe m4]`.
- `UserPromptSubmit` and `UserPromptExpansion` carry no `model`. `SessionStart` with `source: compact` during a haiku turn carried `model: claude-haiku-5-5`. At `startup` and `resume` it carried none in these runs `[probe m5, m6]`.

## 3. Pi 1.9.1

### `pi.setModel`

- The contract: "Set the model for the current session without changing the configured default for new sessions. Returns false if authentication is not configured for the model's provider." The signature is `setModel(model: Model<any>): Promise<boolean>` `[Pi 1.9.1 core/extensions/types.d.ts:1353-1357]`.
- The extension call returns `false` when the provider has no configured key. Otherwise it awaits the session's `setModel(model)` with no options and returns `true` `[Pi 1.9.1 core/agent-session.js:2957-2962]`. The session's `setModel` throws `No API key for <provider>/<id>` when its key check fails. It sets the model, appends a `model_change` entry, writes the default model of the settings only with `options.persist`, sets a thinking level, and awaits `model_select` with the source `set` `[Pi 1.9.1 core/agent-session.js:2155-2178]`. Pi sends no `model_select` for a switch to the same model `[Pi 1.9.1 core/agent-session.js:2145-2154]`.
- The thinking level after a switch is the target's `modelThinkingLevels` entry, else the `defaultThinkingLevel` of the settings, else the current level `[Pi 1.9.1 core/agent-session.js:2310-2321]`. In the probe, a session at `high` (set in the session and not saved) went to `minimal` on a switch to `faux-b` (its own entry) and to `low` (the default of the settings) on a switch to `claude-haiku-5-5`. The switch back did not bring `high` back `[pi-probe pm1]`. So each switch to a skill's model replaces the session's level.
- `settings.json` was the same, byte for byte, before and after each switch `[pi-probe pm1, pm2]`.
- Each call appends a `model_change` entry to the session file, also a call to the current model (two `faux-b` entries in a row). Each changed level appends a `thinking_level_change` entry `[pi-probe pm1]`.
- The events are `model_select` (`source: set`, with `previousModel`) and `thinking_level_select`. The RPC client received `thinking_level_changed` and no model event `[pi-probe pm1]`. Pi runs the `model_select` handlers inside the switch and awaits them one after another `[Pi 1.9.1 core/extensions/runner.js:828-853]`.
- With no key, `setModel(noauth/na-1)` returned `false`, threw nothing, and changed nothing. `ctx.modelRegistry.getAvailable()` left the provider out `[pi-probe pm1]`.
- The user's `/model <name>` calls `setModel(model, { persist: false })` `[Pi 1.9.1 modes/interactive/interactive-mode.js:4558-4570]`. The model selector calls `setModel(model, { persist })`, with `persist` only on its save key `[interactive-mode.js:4692-4714]`. RPC `set_model` calls `setModel(model)` `[modes/rpc/rpc-mode.js:385-392]`. All three send the source `set`. `ModelSelectSource` is `"set" | "cycle" | "restore"` `[core/extensions/types.d.ts:912-918]`. Nothing tells an extension's own `setModel` from the user's `/model`.

### When a switch takes effect

| Called in                           | Effect                                                                                    | Evidence              |
| ----------------------------------- | ----------------------------------------------------------------------------------------- | --------------------- |
| `input`                             | the first request of the run uses the new model (`model_select` with `isIdle() === true`) | `[pi-probe pm1]`      |
| `message_start` of the user message | the first request of the run uses the new model (`isIdle() === false`)                    | `[pi-probe pm1]`      |
| `tool_result` during the run        | the next request of the same run uses the new model                                       | `[pi-probe pm2]`      |
| `agent_settled`                     | the next run uses it, and a later `--continue` starts on it                               | `[pi-probe pm1, pm2]` |

A switch during the run works because each request reads the session's current model again `[Pi 1.9.1 core/agent-session.js:506-528, 606-636]`, `[pi-agent-core agent-loop.js:97-141]`.

### A crash

Pi gives a session back the model of the last `model_change` entry or assistant message on the branch, whichever comes last `[Pi 1.9.1 core/session-manager.js:146-161]`. A switch that stayed in place started the `--continue` process on `faux/claude-haiku-5-5` at `low` `[pi-probe pm1]`. After a switch back at `agent_settled`, `--continue` started on the session's model `[pi-probe pm2]`. So a Pi process killed during the run of a skill starts again on the skill's model unless something switches it back, as the run settings research found for the level ([`claude-skill-run-settings.md`](claude-skill-run-settings.md)).

### Finding a model by name

- `ctx.modelRegistry.find(provider, id)` looks up an exact id. `find("faux", "sonnet")` found nothing `[pi-probe pm1]`. `getAll()`, `getAvailable()`, and `hasConfiguredAuth(model)` exist `[Pi 1.9.1 core/model-registry.d.ts]`.
- Pi's registry holds one Claude model under many providers and id forms. For `sonnet-5-5`, among 56 sonnet ids, the probe found `anthropic/claude-sonnet-5-5`, `amazon-bedrock/anthropic.claude-sonnet-5-5` and its region forms (`us.`, `eu.`, `global.`, and others), `cloudflare-ai-gateway/claude-sonnet-5-5`, `github-copilot/claude-sonnet-5.5`, `opencode/claude-sonnet-5-5`, `openrouter/anthropic/claude-sonnet-5.5` and its `:batch` form, `radius/claude-sonnet-5-5`, and `vercel-ai-gateway/anthropic/claude-sonnet-5.5` and its `-batch` form `[pi-probe pm1]`.
- Pi's own resolver matches an exact id in any letter case, or `provider/id`. With its fuzzy option, it then matches a part of the id or the name. It does not know Claude Code's aliases, so `sonnet` would match every sonnet id `[Pi 1.9.1 core/model-resolver.js:82-107,113-189,207-216]`.

### A model for one request without `setModel`

- `before_provider_request` gets the provider's payload and can replace it `[Pi 1.9.1 core/extensions/types.d.ts:718-721]`. A changed model in the payload would send another model to the same provider, while Pi records, prices, and limits the run for the selected model. The probe did not try it, because the faux provider builds no payload.
- A virtual model (`pi.registerVirtualModel`) sends each request to a real model, but only while the session's selected model is the virtual model `[Pi 1.9.1 core/extensions/types.d.ts:1452-1463]`, `[core/agent-session.js:529-540]`. A skill would still need a `setModel` to the virtual model and back.
- So `setModel` is the only supported way to run a request on another model.

## 4. pi-subagents 0.89.2

- A delegation request carries `model?: string` and `thinking?` `[pi-subagents 0.89.2 src/api/delegation.d.ts:20-36]`. A `model` must be a string that is not empty and is under 1 KiB `[src/slash/delegation-request.js:66-67,115-116]`.
- The child's model is the request's model, else the agent's. `inherit` or an empty value means the parent's model `[src/runs/shared/model-resolution.js:326-356]`. An exact `provider/id` wins, then an exact id with the preferred provider, then a fuzzy match (letter case, `.` or `-`, a date stamp) `[model-resolution.js:138-196]`. The preferred provider is the agent's `modelProvider`, else the session's `[src/runs/foreground/subagent-executor.js:3212]`. A model in the request that the registry does not know throws `Unknown subagent model '<m>' in the active Pi model registry. Did you mean ...` `[model-resolution.js:273-280]`. An agent's own model that the registry does not know passes with no check `[model-resolution.js:341-344]`.
- A runtime agent with no `model` gets the `subagents.defaultModel` of the user's or the project's pi-subagents settings at the launch. An agent with a `model` keeps it. An `agentOverrides` entry applies by the agent's name. This was read in the package's bundle, not in a run.

## What this extension does

- A typed skill or command with `model` switches the session's model for the whole run, without `--map-model` (D-RG7-01). A start by the model keeps the session's model, as in Claude Code.
- A value names a Pi model by this rule (D-RG7-02). The words `sonnet`, `opus`, `haiku`, `fable`, `best`, and `opusplan` map to the models of section 1, in any letter case. One `[1m]` goes from a word and from a full id. A `claude-` id passes as written. Of the Pi models whose Claude Code name is that model's, only a model whose provider has a key counts. The first of these wins: the session's provider, the exact id, an id that ends in the name over a batch or fast id, the id prefix of the session's model (such as a Bedrock region), and Pi's own order. A value that names a Pi model exactly as `provider/id` is that model. `inherit` and an empty value switch nothing. `default` names no model.
- A value that this user cannot run keeps the session's model and shows one warning (D-RG7-03). Claude Code sends such a value to the API, and the turn fails. In Pi, a missing model is normal, because a Pi user can have no Anthropic model at all.
- The switch happens at the user message that starts the run, the model before the level. At every end of the run, the session's model comes back, then the level, while the current model is still the one that the extension set. A crash heals at the next session start. The extension never writes a setting (D-RG7-04).
- The extension's own switches run no `PostModelSwitch` hook, as in Claude Code (D-RG7-05).
- A fork's child runs on the skill's model, which wins over the agent's model, as in Claude Code (D-RG7-06).
- Install no longer names `model` as a dropped field, and a command map's `model` goes into the staged command (D-RG7-07).

## Where this extension departs

- A second typed start in the same run switches the model for the rest of the run. Claude Code runs such a line as a turn of its own. Pi cannot run a line that you send during a run as a turn of its own (D-RG7-04).
- A value that this user cannot run gives a warning and runs on the session's model. Claude Code sends the value and fails the turn (D-RG7-03).
- Pi sends no `model_select` when you pick the model that the session is already on. So the extension does not see a pick of the skill's own model while the skill runs on it, and the session's model still comes back at the end (D-RG7-05).

## Not verified

No scenario of this extension pins an item of this list.

- What Claude Code gives back on `--resume` without `--model` after a crash during the turn of a skill. Run m5 passed `--model`.
- `default` in a session with a subscription account. The probe's API key can explain why `default` reached the API as written.
- A message in the interactive screen for an unknown skill model or for a block by `availableModels`. The probe read only print mode and the debug log for those.
- `before_provider_request` with a changed model. The faux provider builds no payload.
- Whether `opusplan` switches to opus in plan mode for the turn of a skill.
- Plan mode and auto mode, which skills.md:430 says can also keep the session's model.
- Interactive Pi, with a `/model` while the run of a skill is open. The probe ran only RPC mode.

This item of the probe's list was settled later:

- The model of a fork through an RPC `spawn`, the background lane. The probe read only the request type of a delegation. The scenario "A typed skill that forks in the background with a model runs its real child on that model" in `features/skill/run-model.feature` runs a real pi-subagents background child, and the child's requests name the skill's model.
