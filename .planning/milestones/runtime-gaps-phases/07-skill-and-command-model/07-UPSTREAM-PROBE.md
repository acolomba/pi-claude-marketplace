# Phase 7: Skill and Command Model - Upstream Probe

**Probed:** 2026-12-16, Claude Code 2.1.348 (the installed CLI), Pi `@earendil-works/pi-coding-agent` 1.9.1 (the installed package), pi-subagents 0.89.2 (the copy in `node_modules/.cache/optional-peers/node_modules/pi-subagents`, the declared floor).
**Method:** `.agents/skills/claude-code-compat-research`. Tags:

- `[docs]`: `code.claude.com/docs/en/skills.md`, `model-config.md`, and `hooks.md`, downloaded 2026-12-16. Line numbers are those of the downloaded `.md` files.
- `[binary-read]`: a string constant in the 2.1.348 binary (`strings -n 6 <claude-binary>`). No code is quoted.
- `[probe]`: a sandboxed run of the 2.1.348 binary, the rig of the 06 probe: `unshare -rnm` (loopback only, a namespace-local tmpfs over the operator's home), `env -i` with a throwaway `HOME` and `CLAUDE_CONFIG_DIR`, a dummy API key, and `ANTHROPIC_BASE_URL` at a local stub that logs every request whole. The stub answers a user message with one `Bash` call (`echo ran-tool`, or `sleep 3; echo ran-tool` where a run needs time), then `Done.`; a message holding `[NO-TOOL]` gets `Done.` at once, and `[SKILL <name>]` gets a `Skill` call. It can answer a named model with 404 `not_found_error`, 403 `permission_error`, or a usage of 995,000 input tokens once. Driver: `claude -p --input-format stream-json --output-format stream-json --verbose --model claude-opus-4-6 --plugin-dir <tmp>/plugin`, with `control_request`s for `set_model` and `interrupt`, a `SIGKILL`, and a second process with `--resume <id>` (same `--model`). One interactive run in a pseudo-terminal (50 x 160, run u2). The settings held `command` hooks that log their stdin on `SessionStart`, `UserPromptSubmit`, `UserPromptExpansion`, `PreToolUse`, `PostToolUse`, `Stop`, `StopFailure`, `SubagentStart`, `SubagentStop`, `PreCompact`, `PreModelSwitch`, `PostModelSwitch`, and `Interrupt`. The fixture plugin `probeplug` held one skill per `model` value (body: `Skill <n> body. Args=$ARGUMENTS. Effort=${CLAUDE_EFFORT}.`), two with `effort`, three with `context: fork`, and the legacy command `commands/mcmd.md` (`model: haiku`). Runs m1 to m7, m4b, and a1. No request left the machine, and no model request reached any account.
- `[pi-probe]`: a sandboxed run of Pi 1.9.1 (`unshare -rnm`, tmpfs over `~/.pi` and `~/.claude`, `env -i`, a temp `HOME` and `PI_CODING_AGENT_DIR`), as `pi --offline --no-skills --no-context-files -e <tmp>/model-ext.ts --mode rpc --model faux/faux-a`, then `--continue`. `<agent-dir>/settings.json` held `defaultThinkingLevel: "low"` and `modelThinkingLevels: {"faux/faux-b": "minimal"}`. The probe extension registers a faux provider `faux` (models `faux-a`, `faux-b`, `faux-c` without reasoning, `claude-sonnet-5-5`, `claude-haiku-5-5`) and a provider `noauth` whose key names an unset variable, logs each provider call with its model and reasoning level, `model_select`, `thinking_level_select`, and the session file's `model_change` and `thinking_level_change` entries, and calls `pi.setModel` in `input`, at the user `message_start`, in `tool_result`, and at `agent_settled`. Runs pm1, pm2.
- `[Pi 1.9.1 <file>:<lines>]`: read in `node_modules/@earendil-works/pi-coding-agent/dist/` this session (`pi-agent-core` files in `node_modules/@earendil-works/pi-agent-core/dist/`).
- `[pi-subagents 0.89.2 <file>:<lines>]`: read in the optional-peers copy this session.
- `[repo <file>:<lines>]`: read with `git show e98ca305:<path>` this session, or `c667e777` where named. `<file>` is relative to `extensions/pi-claude-marketplace/` unless it starts with `features/`, `docs/`, or `.planning/`.

Paths: `<tmp>` is a probe tree, `<claude-binary>` the installed CLI, `<agent-dir>` the probe's `PI_CODING_AGENT_DIR`, `<id>` a session id.

## 1. `model` in Claude Code

### Start paths

| Start | Model of the turn | Evidence |
|---|---|---|
| Typed skill `/probeplug:mhaiku go` (`model: haiku`) | every request of the turn on `claude-haiku-5-5`; the next turn on the session's `claude-opus-4-6` | `[probe]` m1, m5 |
| Typed legacy command `/probeplug:mcmd go` (`model: haiku`) | the same: the turn on `claude-haiku-5-5` | `[probe]` m2 |
| `Skill` tool call by the model, of a skill (`msonnet`) or of a legacy command (`mcmd`) | the session model; the field is ignored | `[probe]` m2 |
| Typed `mhaiku`, whose turn then makes a `Skill` call of `msonnet` | the whole turn on haiku; the inner skill's model is ignored | `[probe]` m2 |
| Typed fork `mfork` (`context: fork`, `model: sonnet`) | the child on `claude-sonnet-5-5`; the main session stays on `claude-opus-4-6` | `[probe]` m3 |

`[docs]` skills.md:430: "Model for the turn when you run this skill with `/name`. Accepts `/model` values, or `inherit` for the active model. When Claude runs the skill, the session keeps its model. The same can happen in plan mode, in auto mode, or under model restrictions. With `context: fork`, the value is the forked subagent's per-invocation model." The 06 probe found the same for a fork whose agent sets another model: the skill's `model: haiku` beat the agent's `sonnet` (06-UPSTREAM-PROBE.md, section 1).

### Values (typed skill, session `claude-opus-4-6`)

| `model` | Request model of the turn | Evidence |
|---|---|---|
| `sonnet` | `claude-sonnet-5-5` | `[probe]` m1 |
| `opus` | `claude-opus-5-5` | `[probe]` m1 |
| `haiku` | `claude-haiku-5-5` | `[probe]` m1 |
| `fable` | `claude-fable-5-2` | `[probe]` m1 |
| `best` | `claude-opus-5-5` | `[probe]` m1 |
| `opusplan` | `claude-sonnet-5-5` (not in plan mode) | `[probe]` m1 |
| `sonnet[1m]` | `claude-sonnet-5-5` | `[probe]` m1 |
| `Opus` | `claude-opus-5-5` (case ignored) | `[probe]` m1 |
| `inherit` | the session's `claude-opus-4-6` | `[probe]` m1 |
| `""` (empty) | the session model | `[probe]` m1 |
| `claude-sonnet-4-5` | `claude-sonnet-4-5` as written | `[probe]` m1 |
| `claude-opus-5-5[1m]` | `claude-opus-5-5` (the suffix is stripped from a full id) | `[probe]` m1 |
| `claude-3-5-haiku-20241022` | as written | `[probe]` m1 |
| `default` | the literal `default` (the system note said "You are powered by the model default.") | `[probe]` m1 |
| `gpt-5`, `banana`, `sonet`, `claude-sonnet-9-9` | each sent literally | `[probe]` m1 |

No value was refused at the start, and no warning reached the stream. The debug log showed only the dispatch line with the model `[probe]` m1. `[docs]` model-config.md:174 says a mistyped `--model` or `model` setting is "not rejected up front"; the "isn't recognized · did you mean" warnings of model-config.md:228-238 did not appear for any skill value. `default` reaching the API literally may be an artifact of the sandbox (an API key with no subscription tier); it is reported as observed.

### What the user and the model see

- The stream's `system init` of each turn names the turn's model, and the `result` lists every model used under `modelUsage` `[probe]` m1.
- The interactive screen showed no switch line, no model label, and no status change for a typed `mhaiku`; the banner kept `Opus 4.6` `[probe]` u2.
- On a request of the skill's model, Claude Code adds a system-role note "You are powered by the model named Haiku 5.5. The exact model ID is claude-haiku-5-5. ..."; the next session turn carries a `<system-reminder>` naming the session model again `[probe]` m1, m5.
- `${CLAUDE_EFFORT}` in the body reads the skill model's level (`medium` for the 5.5 models) `[probe]` m1, a1.

### `model` with `effort`

- With no `effort` field, the skill's turn ran at the skill model's own default level (`medium` on `claude-sonnet-5-5`, `claude-haiku-5-5`, and `claude-fable-5-2`), while the session ran at `high` on `claude-opus-4-6`; `claude-sonnet-4-5` got no `output_config` and a thinking budget of 31,999 `[probe]` m1.
- `meff` (`sonnet`, `effort: low`): `claude-sonnet-5-5` at `low`. `mhaikueff` (`haiku`, `effort: high`): `claude-haiku-5-5` at `high` `[probe]` m1.

### Inside and around the turn

| Event during a model skill's turn | Result | Evidence |
|---|---|---|
| The model's `Skill` call of another model skill | ignored; the turn stays on the typed skill's model | `[probe]` m2 |
| Plain text sent while the turn runs (a steer) | joins the running turn, which stays on the skill's model; the next turn is on the session model | `[probe]` m5b |
| A second typed model skill sent while the turn runs | queued as its own turn after the first ends: `msonnet` ran its own turn on `claude-sonnet-5-5`; a queued `minherit` ran on the session model | `[probe]` m7 |
| `set_model claude-sonnet-4-5` (the SDK's `/model`) at 1.2 s | the rest of the running turn and every later turn on `claude-sonnet-4-5`; the skill's model is gone | `[probe]` m5, m5b |
| `interrupt` | the turn ends (`error_during_execution`); the next turn is on the session model | `[probe]` m5b |
| An API error on the skill's model (404) | one retry, then a synthetic assistant text "There's an issue with the selected model (banana). It may not exist or you may not have access to it." (`error: model_not_found`, `is_error: true`); a 403 gave "API Error: 403 probe stub error" (`authentication_failed`); no fallback to the session model; the next turn is on the session model | `[probe]` m4 |
| The same with `--fallback-model claude-sonnet-5-5` | a 404 falls back for that turn, with a `system` message `model_fallback` ("Switched to Sonnet 5.5 because banana is not available"); a 403 does not fall back; the next turn is on the session model | `[probe]` m4b |
| Auto-compaction during the turn | the compaction request and the rest of the turn on the skill's model; the next turn on the session model | `[probe]` m6 |
| `SIGKILL` during the turn, then `--resume <id>` | the resumed session ran on `claude-opus-4-6`; the resume passed the same `--model`, so this does not show what a resume without `--model` restores | `[probe]` m5 |
| `availableModels: ["opus", "sonnet"]` and `mhaiku`, `mfable`, `mbanana` | the turn ran on the session model; the only trace is a debug-log line `Skill/command model "<id>" is not in the availableModels allowlist; keeping the session model`; `msonnet` and `mfull` (`claude-sonnet-4-5`) ran on their models | `[probe]` a1; `[docs]` model-config.md:290-311 ("Claude Code ignores the override ... and the skill or command runs on the session model") |

`[docs]` model-config.md:216-226: a resumed session "keeps the model it was saved on", with exceptions. A skill's model is per turn and never the session's model (the `set_model` hook input above names the session model as `from_model` while the skill's turn ran on haiku, m5b), so the saved model is the session model.

## 2. Hooks during a model skill (Claude Code)

- `PreModelSwitch` and `PostModelSwitch` never ran for a skill's or a command's model, at its start or at its end, in any run `[probe]` m1 to m7. `[docs]` hooks.md:3662-3670 lists the requests that run PreModelSwitch (`/model`, the picker, `/config`, fast mode, `set_model`); hooks.md:3826-3836 runs PostModelSwitch after "the session's model changes" and not when a fallback-chain model serves one turn.
- A `set_model` during the skill's turn ran both, with `from_model: claude-opus-4-6` (the session model, not the turn's haiku), `to_model` and `requested_model` `claude-sonnet-4-5`, `source: sdk` `[probe]` m5b.
- `PreToolUse`, `PostToolUse`, `Stop`, `StopFailure`, `SubagentStop`, and `Interrupt` carry `model` equal to the turn's model (`claude-haiku-5-5` in a haiku skill's turn) and `effort.level` `[probe]` m1, m4, m5b. `StopFailure` of a 404 had `model: banana`, `error: model_not_found` `[probe]` m4.
- `UserPromptSubmit` and `UserPromptExpansion` carry no `model`. `SessionStart` with `source: compact` during a haiku turn carried `model: claude-haiku-5-5`; at `startup` and `resume` it carried none in these runs `[probe]` m5, m6.

## 3. Pi 1.9.1

### `pi.setModel`

- Contract: "Set the model for the current session without changing the configured default for new sessions. Returns false if authentication is not configured for the model's provider." `setModel(model: Model<any>): Promise<boolean>` `[Pi 1.9.1 core/extensions/types.d.ts:1353-1357]`.
- The extension binding returns `false` when `hasConfiguredAuth(model.provider)` fails, else awaits the session's `setModel(model)` with no options and returns `true` `[Pi 1.9.1 core/agent-session.js:2957-2962]`. The session's `setModel` throws `No API key for <provider>/<id>` when `checkAuth` fails, sets `agent.state.model`, appends a `model_change` entry, writes the settings default only with `options.persist`, applies a thinking level, and awaits `model_select` with source `set` `[Pi 1.9.1 core/agent-session.js:2155-2178]`. `_emitModelSelect` skips a switch to an equal model `[core/agent-session.js:2145-2154]`.
- The thinking level after a switch: the target's `modelThinkingLevels` entry, else `defaultThinkingLevel` from the settings, else the current level `[Pi 1.9.1 core/agent-session.js:2310-2321]`. Probe: a session at `high` (set in the session, not persisted) went to `minimal` on `setModel(faux-b)` (its per-model entry) and to `low` (the settings default) on `setModel(claude-haiku-5-5)`; the switch back did not bring `high` back `[pi-probe]` pm1. So every switch of a skill's model replaces the session's level.
- Settings: `settings.json` was byte-identical before and after every switch `[pi-probe]` pm1, pm2.
- Session file: each call appends `model_change`, even a call to the current model (two `faux-b` entries in a row), and each changed level appends `thinking_level_change` `[pi-probe]` pm1.
- Events: `model_select` (`source: set`, `previousModel`) and `thinking_level_select`; the RPC client received `thinking_level_changed` and no model event `[pi-probe]` pm1. `model_select` handlers run in the switch and are awaited one after another `[Pi 1.9.1 core/extensions/runner.js:828-853]`.
- No auth: `setModel(noauth/na-1)` returned `false`, threw nothing, and changed nothing; `ctx.modelRegistry.getAvailable()` left the provider out `[pi-probe]` pm1.
- Source: the user's `/model <name>` calls `setModel(model, { persist: false })` `[Pi 1.9.1 modes/interactive/interactive-mode.js:4558-4570]`, the model selector `setModel(model, { persist })` with `persist` only on its save key `[interactive-mode.js:4692-4714]`, RPC `set_model` `setModel(model)` `[modes/rpc/rpc-mode.js:385-392]`. All emit `set`. `ModelSelectSource` is `"set" | "cycle" | "restore"` `[core/extensions/types.d.ts:912-918]`. Nothing tells an extension's own `setModel` from the user's `/model`.

### When it works

| Called in | Effect | Evidence |
|---|---|---|
| `input` | the run's first request uses the new model (`model_select` with `isIdle() === true`) | `[pi-probe]` pm1 |
| `message_start` of the user message | the run's first request uses the new model (`isIdle() === false`) | `[pi-probe]` pm1 |
| `tool_result` during the run | the next request of the same run uses the new model | `[pi-probe]` pm2 |
| `agent_settled` | the next run uses it; a later `--continue` starts on it | `[pi-probe]` pm1, pm2 |

Why the mid-run switch works: every request re-reads `agent.state.model` (`prepareRequest` returns `model: previous?.model ?? this.agent.state.model`) `[Pi 1.9.1 core/agent-session.js:506-528]`, and each next turn takes `model: this.agent.state.model` `[core/agent-session.js:606-636]`; the loop applies both `[pi-agent-core agent-loop.js:97-141]`.

### A crash

Pi restores a session's model from the last `model_change` entry or assistant message on the branch, whichever comes last `[Pi 1.9.1 core/session-manager.js:146-161]`. A switch left in place started the `--continue` process on `faux/claude-haiku-5-5` at `low` `[pi-probe]` pm1; after a restore at `agent_settled`, `--continue` started on the session's model `[pi-probe]` pm2. So a Pi killed during a skill's run resumes on the skill's model, as Phase 5 found for the level. Phase 5's heal appends a `claude-run-settings` custom entry `{ state: "open", restore, set }` before it sets a level and `{ state: "closed" }` at the end, and heals from the last such entry at `session_start` `[repo c667e777 orchestrators/run-settings/run-entry.ts:1-64]`, `[repo c667e777 edge/run-settings.ts]` (`registerRunSettingsEarly`).

### Finding a model by name

- `ctx.modelRegistry.find(provider, id)` is an exact lookup; `find("faux", "sonnet")` gave nothing `[pi-probe]` pm1. `getAll()`, `getAvailable()`, and `hasConfiguredAuth(model)` exist `[Pi 1.9.1 core/model-registry.d.ts]`.
- The registry holds the same Claude model under many providers and id forms. Matches for `sonnet-5-5` among 56 sonnet ids: `anthropic/claude-sonnet-5-5`, `amazon-bedrock/anthropic.claude-sonnet-5-5` and region forms (`us.`, `eu.`, `global.`, ...), `cloudflare-ai-gateway/claude-sonnet-5-5`, `github-copilot/claude-sonnet-5.5`, `opencode/claude-sonnet-5-5`, `openrouter/anthropic/claude-sonnet-5.5` and `...:batch`, `radius/claude-sonnet-5-5`, `vercel-ai-gateway/anthropic/claude-sonnet-5.5` and `...-batch` `[pi-probe]` pm1.
- Pi's own resolver `resolveModelReference({ text, provider, thinkingSuffix, fuzzy }, models, usable)` matches an exact id (case-insensitive) or `provider/id`, then, with `fuzzy`, a substring of the id or name, preferring a usable provider and an alias over a dated id; it returns `resolved`, `ambiguous`, or `not-found` `[Pi 1.9.1 core/model-resolver.js:82-107,113-189,207-216]`. It does not know Claude Code's aliases (`sonnet` would match every sonnet id by substring).

### A model per request without `setModel`

- `before_provider_request` gets the provider payload and can replace it; the event's payload type is `unknown` `[Pi 1.9.1 core/extensions/types.d.ts:718-721]`. Changing the payload's model would send another model to the same provider while Pi records, prices, and clamps for the selected one. Not probed (the faux provider builds no payload).
- A virtual model (`pi.registerVirtualModel`) routes each request to a physical model, but only while the session's selection is the virtual model: "The selection (`ctx.model`, `model_change` entries) names the virtual model" `[Pi 1.9.1 core/extensions/types.d.ts:1452-1463]`, `[core/agent-session.js:529-540]`. Using it for a skill still needs a `setModel` to the virtual model and back.
- So the only supported way to run a request on another model is `setModel` (a Pi fact; D-RG-02).

## 4. pi-subagents 0.89.2 and an agent's `model`

- A delegation request carries `model?: string` and `thinking?` `[pi-subagents 0.89.2 src/api/delegation.d.ts:20-36]`; `model` must be a non-empty string under 1 KiB `[src/slash/delegation-request.js:66-67,115-116]`.
- Resolution: the request's model, else the agent's; `inherit` or empty means the parent's model `[src/runs/shared/model-resolution.js:326-356]`. An exact `provider/id` wins, then an exact id with the preferred provider, then a fuzzy match (case, `.` vs `-`, a date stamp) `[model-resolution.js:138-196]`. The preferred provider is the agent's `modelProvider`, else the session's `[src/runs/foreground/subagent-executor.js:3212]`. An explicit model the registry does not know throws `Unknown subagent model '<m>' in the active Pi model registry. Did you mean ...` `[model-resolution.js:273-280]`; an agent's own unknown model passes through unchecked `[model-resolution.js:341-344]`.

## 5. Claude names to Pi models in this codebase

- `MODEL_MAP`: `sonnet` and `opusplan` to `claude-sonnet-5-5`, `opus` and `best` to `claude-opus-5-5`, `haiku` to `claude-haiku-5-5`, `fable` to `claude-fable-5-2`; keys lower-case; one `[1m]` stripped from an alias; any `claude-` id with no whitespace and no `:` passes through; anything else gives `unknown model "<raw>" -- omitted from generated frontmatter`; `inherit` in any case writes `model: ""`; every value but `inherit` maps only with `--map-model` `[repo bridges/agents/convert.ts:57-88,330-391]`. It is used for plugin agents only (`mapModel(raw.model, mapModelFlag)` `[repo bridges/agents/convert.ts:1009]`). D-PG1-04: the ids are bare, and pi-subagents resolves a bare id with the session's provider preferred.
- Difference from section 1: `fullModelId` keeps a `[1m]` on a full id (`claude-opus-5-5[1m]` passes through as written), where Claude Code strips it.
- `claude-model-names.ts`: the reverse direction, a Pi model id to Claude Code's canonical name (28 names of 2.1.346; `.` read as `-` between digits; a bare, versioned, or legacy name found inside the id), for PostModelSwitch matchers `[repo domain/components/hooks/claude-model-names.ts:1-12,45-75,118-131]`. It folds `anthropic.claude-sonnet-5-5`, `anthropic/claude-sonnet-5.5`, and `claude-sonnet-5.5` to `claude-sonnet-5-5`.
- No user setting maps names today; `--map-model` is a per-install flag.

## 6. This codebase (commit `e98ca305`)

- Phase 5's run record: a typed skill or command leaves a pending start keyed on the text the `input` handler returns (`record.expect`); the user `message_start` of that text opens the record (`messageStarted(text, ctx.model)`), and `agent_settled` closes it `[repo orchestrators/run-settings/run-record.ts:1-94]`, `[repo edge/run-settings.ts:31-51]`. `RunSettings` holds `effort` only `[repo domain/run-settings.ts:12]`; `runSettingsOf` reads the frontmatter's own keys `[domain/run-settings.ts:40-48]`. Both typed paths fill it: skills `[repo orchestrators/skill-invocation.ts:242]`, commands `[repo orchestrators/command-invocation.ts:258]`. `settle` restores the level only while `pi.getThinkingLevel() === record.set` `[run-record.ts:85-92]`.
- The model's paths: `expandStagedCommand` also returns `settings` `[repo orchestrators/command-invocation.ts:372]`, but the command tool uses only the text `[repo edge/command-tool.ts:80-92]`; a skill the model starts is a `read` of its `SKILL.md`, which no record sees. So today nothing the model starts reaches the record, which is what Claude Code does for `model`.
- The fork (Phase 6): the delegation request's `model` field is the place for a fork's model (section 4); Phase 6 deferred it to this phase (06-CONTEXT).
- Install today: `model` is in `UNHONORED_FIELDS` with "Runs the invocation on another model; Pi keeps the session's model." `[repo domain/invocation-frontmatter.ts:7-24]`, so install warns `[<source>] dropped fields: model, effort` (pinned by `features/skill/frontmatter.feature:29` and `features/slash-command/frontmatter.feature:26`). At `e98ca305` the list still names `effort` too.
- `bridges/hooks/model-switch.ts` maps `set` to `command` and `cycle` to `picker`, reads every switch in RPC mode as `sdk`, and skips `restore`; its header says another extension's `pi.setModel` reads `command` too `[repo bridges/hooks/model-switch.ts:8-16,55-60]`. It has no way to tell the extension's own switch from the user's. Each dispatched switch fills the model-switch slot that the next run start waits for (up to 5 s) `[model-switch.ts:26-28]`. `model-resume.ts` runs PostModelSwitch with `resume` when the restored model differs from a fresh start's `[repo bridges/hooks/model-resume.ts:1-20,55-77]`.

## Decision inputs

### (a) The rule from a `model` value to a Pi model

- Options: A. `MODEL_MAP` for aliases (case-insensitive, `[1m]` stripped, also on full ids) and pass a `claude-` id through; then find a Pi model whose `canonicalModelName(id)` equals that name, preferring the session's provider, then a provider with auth, then an exact id over a suffixed one (`:batch`, `-batch`); B. the same names, then `ctx.modelRegistry.find(session provider, id)` only (exact); C. Pi's `resolveModelReference` with `fuzzy` on the mapped id.
- Claude Code: section 1 (aliases, case, `[1m]`, full ids as written, `inherit`, empty).
- Pi: ids differ per provider (section 3); `find` is exact; Pi's fuzzy resolver does not know aliases and would pick by substring.
- Recommendation: A. It reuses the two tables the project already keeps (`MODEL_MAP`, lifted out of `convert.ts` as Phase 5's R14 planned, and `claude-model-names.ts`), handles Bedrock, OpenRouter, Copilot, and gateway ids, and keeps the session's provider when it has the model. `inherit` and empty mean no switch. Honor the field without `--map-model`: Claude Code always honors a skill's `model`, and the flag exists because an agent file pins a model at install time, which a run-time lookup does not.

### (b) A value with no runnable Pi model

- Cases: a value that maps to no Claude name (`gpt-5`, `banana`, `default`, a typo); a Claude name with no Pi model; a Pi model whose provider has no auth (`setModel` returns `false`).
- Claude Code: an unknown value is sent and the turn fails with "There's an issue with the selected model (...)" (section 1); an allowlist block runs the session model with a debug line only.
- Options: A. run on the session model and show one warning naming the value (Claude Code's allowlist case, with a visible notice); B. refuse the typed start; C. pass a non-Claude value to `resolveModelReference` (a user may name a Pi model such as `openai/gpt-5`).
- Recommendation: A, plus C for a value that names a Pi model exactly as `provider/id` (Claude Code passes a full id through, so a Pi id is the nearest equivalent). Never let the run fail: a failed `setModel` is `false`, not a throw, but the session's own `setModel` throws, so guard the call (ROADMAP note). The notice text is for discuss.

### (c) May a skill's switch write the user's default model?

- Facts: `pi.setModel` never writes `settings.json` (section 3); it writes `model_change` into the session file, so the session's model after a crash is the skill's.
- Claude Code: the skill's model is never the session's model.
- Recommendation: never persist (the API cannot), and extend Phase 5's `claude-run-settings` entry with the model to restore and the model set, so `session_start` heals a killed run's model as it heals the level. Heal the model before the level.

### (d) Does the extension's own switch run PostModelSwitch?

- Claude Code: no, neither at the start nor at the end (section 2).
- Pi: both the switch and the return emit `model_select` `set`, which the bridge reads as `command` and dispatches, and the bridge's slot makes the next run wait for those hooks (section 6).
- Options: A. mark the extension's own switch: set a flag before `await pi.setModel(...)` and clear it after; Pi awaits the `model_select` handlers inside that call, so the bridge can skip a switch made while the flag is set; B. compare `model_select` with the record's set model; C. let the hooks run.
- Recommendation: A, through a shared leaf module that the run record and `model-switch.ts` both import (the `routing-state.ts` pattern), because it does not depend on the models differing. FMRUN-05 leaves this to discuss; A is the Claude Code behavior.

### (e) The model of a fork

- Claude Code: the skill's `model` is the child's model and beats the agent's; `inherit` runs the child on the session model; an unknown value is sent literally (section 1, m3).
- pi-subagents: an explicit request `model` beats the agent's; an unknown explicit model throws (section 4).
- Recommendation: map the value with (a) and pass the resolved `provider/id` as the delegation request's `model` (and in an RPC spawn's params); `inherit` and empty pass nothing; a value with no Pi model passes nothing and shows (b)'s warning, so the throw of section 4 never happens. The main session's model does not change.

### (f) When to switch and when to switch back

- Pi: a switch in `input` or at the user `message_start` both reach the first request (section 3). Phase 5 sets the level at `message_start` because a prompt that Pi refuses gives no run and no end (05 R1).
- Recommendation: switch at `message_start` in the run record's `start`, model first, then effort (setModel replaces the level, section 3); return at `agent_settled`, model first, then the level. Record the session's level before the switch even when the skill sets no effort, because the switch itself changes the level. Phase 5's `settle` test (`current level === record.set`) must read the level before the model returns, since the return changes it again.

### (g) The user's `/model` during the run

- Claude Code: the user's choice wins for the rest of the turn and stays (section 1).
- Recommendation: as Phase 5 does for the level: at the end, return the session's model only while the current model is still the one the record set. Note that the user's `/model` also resets the level (section 3).

### (h) A typed model skill sent while a run is open

- Claude Code: a typed slash command waits for the running turn and then runs as its own turn on its own model (m7); plain text joins the running turn (m5b).
- Pi: a line typed during a run is a steer or follow-up that Phase 5's record treats as a later start in the same run ("the last effort wins").
- Options: A. a later start in the run switches the model for the rest of the run, like the level; B. keep the first start's model for the whole run.
- Recommendation: A, the Phase 5 rule, with the return model kept from the first start. Pi gives no way to run a steered line as its own turn; if the discuss prefers parity, it is a named difference.

### (i) What the model starts

- Claude Code: the session model (section 1).
- Recommendation: keep the typed-only path (Phase 5's `expect` from the `input` handlers). `expandStagedCommand`'s `settings` stay unused by the command tool.

### (j) Install and `info`

- Recommendation: drop `model` from `UNHONORED_FIELDS` and update the two scenarios that pin `dropped fields: model, effort`. Whether install warns when no Pi model maps the value is for discuss; Claude Code says nothing.

## Not verified

- What Claude Code restores on `--resume` without `--model` after a crash during a skill's turn (m5 passed `--model`).
- `default` in a session with a subscription account; the probe's API key may explain the literal `default`.
- A user-facing message in the interactive UI for an unknown skill model or an allowlist block (only `-p` and the debug log were read for those).
- `before_provider_request` changing the model (the faux provider builds no payload).
- Whether `opusplan` switches to opus in plan mode for a skill's turn.
- Plan mode and auto mode, which skills.md:430 says can also keep the session model.
- A fork's model with RPC `spawn` (background); only delegation's request type was read.
- Interactive Pi (`/model` while a skill's run is open); only RPC was probed.
