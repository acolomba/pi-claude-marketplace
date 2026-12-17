# Phase 7: Skill and Command Model - Research

**Researched:** 2026-12-16
**Domain:** Pi 1.9.1 model switching from an extension; the Phase 5 run record; Claude model names in Pi's model catalog
**Confidence:** HIGH for the Pi mechanics and the name rule (read in Pi's source and run in a sandbox). MEDIUM for the plan split, because Phase 5 plans 05-05 to 05-08 and all of Phase 6 are not built yet.

Path placeholders used below:

- `<REPO>`: the repository root.
- `<EXT>`: `<REPO>/extensions/pi-claude-marketplace`.
- `<PI>`: `<REPO>/node_modules/@earendil-works/pi-coding-agent/dist`.
- `<PI-AI>`: `<REPO>/node_modules/@earendil-works/pi-ai/dist`.
- `<SCRATCH>`: the session scratchpad. It holds the probes of this research under `07-research/`.

The repository source was read at commit `bcd469e5` (`git show bcd469e5:<path>`), because another agent was editing the working tree at the same time. Every `[VERIFIED: <EXT>/...]` tag refers to that commit.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

The maintainer asked for an autonomous run, so the decision that the roadmap leaves to the maintainer is settled here and waits for their review. Each decision that a user can see is also in `tmp/runtime-gaps-questionable-decisions.md`.

#### Upstream evidence

- `07-UPSTREAM-PROBE.md` holds the sandboxed runs of Claude Code 2.1.348 and Pi 1.9.1. One plan task copies it to `docs/research/claude-skill-model.md`. No scenario pins an item of its "Not verified" list.

#### The field ships (D-RG7-01; FMRUN-05)

- Claude Code honors `model` for a typed skill and a typed command, with no question and no switch line. So does this extension, without `--map-model`. The docs say that a skill can change the cost of a run.
- A skill or command that the model starts in the main session keeps the session model.

#### From a name to a Pi model (D-RG7-02)

- The words are those of `MODEL_MAP`, which moves to `domain/`: any case, `[1m]` stripped, also from a full id. `inherit` and an empty value mean no switch.
- Of the Pi models whose canonical Claude name (`claude-model-names.ts`) is the mapped name, the first of these wins: the session's provider, then a provider with a key, then a plain id over a batch id. A fixed rule, no fuzzy search.
- A value that names a Pi model exactly as `provider/id` is that model.

#### A model that this user cannot run (D-RG7-03)

- The run goes on with the session's model, and one warning names the skill and the value. This covers a name that no Pi model has, a provider with no key, and a word that is no model.
- Claude Code fails the turn for a word that it does not know. Here, a missing model is normal: a Pi user may have no Anthropic model at all. The skill's `effort` still applies.

#### The switch and the return (D-RG7-04)

- The switch is part of the Phase 5 run record: at the user message that starts the run, the model first, then the level. Pi resets the level at each model switch, so the record keeps the session's level also when the skill sets no effort.
- With no `effort` in the skill, the level of the run is the one Pi gives that model. Claude Code uses the model's own default too.
- At the end of the run, the session's model comes back, then its level, but only while the current model is still the one that the record set. A user who picks a model during the run keeps it.
- A later typed start in the same run switches the model for the rest of the run. The return model stays the one from before the run. Claude Code runs such a line as a turn of its own, which Pi cannot do: a named difference.
- The model to restore goes into the session entry of Phase 5, so a crash heals at the next `session_start`, the model before the level. `pi.setModel` writes no user setting.

#### Hooks (D-RG7-05)

- The switches of this extension run no `PostModelSwitch` hook, as in Claude Code. A flag in a small shared module marks them, because Pi awaits its `model_select` handlers inside `setModel`.

#### A fork (D-RG7-06)

- The definition of the fork's own agent (Phase 6, R2) gets the resolved `provider/id`. The skill's model beats the agent's. `inherit`, an empty value, and a model that cannot run set nothing, the last with the warning of D-RG7-03. The main session's model does not change. This holds for a fork that the model starts too.

#### Install (D-RG7-07; FMRUN-08 in part, amends D-CF1-05)

- `model` leaves the list of dropped fields. Install says nothing about a value that this user cannot run, because the models of a user change. The warning comes at the run.

#### Questions for the research

- The order of the level and the model at each point of the Phase 5 code as built, and what `settle` must read first.
- The registry calls: the list of models with a key, at what cost, and what a model's id looks like in each provider that Pi ships.
- The harness: two scripted models under two providers, one with no key, and how a scenario reads the model of each call.
- Whether `model_select` reaches the hooks bridge inside `await pi.setModel` at every point that switches.

### Claude's Discretion

07-CONTEXT.md has no "Claude's Discretion" section. The research makes recommendations only where a decision leaves a detail open: the module names, the entry field names, the warning text, the marker shape, and the plan split.

### Deferred Ideas (OUT OF SCOPE)

- Agents keep `[1m]` on a full id, and Claude Code strips it. A one-line fix in the moved table, if the planner finds that it needs no other change.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| FMRUN-05 | A typed skill or command whose frontmatter sets `model` runs on that model, and the session gets its model and level back when the run ends (D-RG7-01 to D-RG7-06) | The name rule and its table (section "The name rule"); the record change and the session entry (section "The record"); the switch facts from Pi's source and the sandbox probes (section "The switch"); the hooks marker (Pattern 3); the warning (Pattern 4); the harness changes (Validation Architecture) |
| FMRUN-08 (part) | Install stops reporting `model` as a dropped field (D-RG7-07, amends D-CF1-05) | Every pin of `dropped fields: ... model` listed in section "Install, info, docs"; the command map's `model` that staging does not write today (Pitfall 9) |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

These come from `<REPO>/AGENTS.md` and the files it includes (STACK.md, CONVENTIONS.md, ARCHITECTURE.md). They bind the planner as locked decisions do.

- **Upstream parity:** Claude Code's behavior is the default. A divergence needs a recorded decision ID or a Pi capability gap. D-RG7-03 (warn, not fail) and D-RG7-04 (a later typed start switches for the rest of the run) are such recorded divergences.
- **No Pi change** (D-RG-02, from the prompt) and **no new npm package**.
- **Layering (fallow zones and ESLint BLOCK C):** `domain/` imports `shared/` only. `orchestrators/` may import `bridges/`, `domain/`, `persistence/`, `platform/`, and `shared/`. One bridge kind may not import another kind. Pi types come only through `platform/pi-api.ts` (`pi-peer-chokepoint`).
- **Output:** user-visible text goes only through `shared/notification-dispatch.ts` (`notify-chokepoint`, IL-2). There is no `console.*` call. The run-settings session entry uses `pi.appendEntry` with the existing `// eslint-disable-next-line no-restricted-syntax -- D-RG5-02 ...` line.
- **NFR-2:** no throw leaves a Pi event handler. Every new `await pi.setModel` call is wrapped in try/catch and logs through `hookDebugLog`.
- **NFR-5:** the new code uses no network. `ctx.modelRegistry` reads are in-memory snapshot reads (see "Registry calls").
- **Quality bar:** `npm run check` is green. Every source file has a test pair with 100% direct coverage. Cognitive complexity is at most 15 in both ESLint (`sonarjs`) and fallow. Exported functions declare return types. Imports are ordered and type imports come last.
- **Behavioral tests:** a change to `/claude:plugin` behavior that a user can see ships with a cucumber scenario that fails without the change. Tests use a hermetic home and never touch the real `~/.pi/agent`.
- **Comments:** cite decision and requirement IDs (D-RG7-0x, FMRUN-05), never phase or plan numbers. Add no comment on trivial code.
- **GSD records:** every plan SUMMARY.md has a `## Threat Flags` section. When a decision amends a PROJECT.md constraint, add the ID to the constraint (D-RG7-07 amends D-CF1-05).
- **Git:** do not commit to `main`; use a merge, never a rebase.
- **Debug log:** `hookDebugLog` redacts its lines itself. Log the error class, not the plugin's text.

## Summary

Pi 1.9.1 gives an extension everything this phase needs, and no Pi change is required. `pi.setModel(model)` switches the session model for the next model request, even from inside a run. It writes a `model_change` entry to the session file and never writes the user's settings. It returns `false` when the provider has no configured key, and it can still throw `No API key for <provider>/<id>` when the key does not resolve at request time. Inside the call, Pi sets a new thinking level for the target model (the per-model setting, else the settings default, else the current level), then awaits every `model_select` handler in turn. So the extension's own switches reach the hooks bridge synchronously inside the `await`. A marker that the record sets before the call and clears after it is enough to keep `PostModelSwitch` quiet. Sandbox runs confirmed a switch at `message_start` (the request of that run uses the new model), the behavior of `/new` during a switched run, and a crash heal from `session_start` [VERIFIED: sandbox probe, see "The switch"].

The name rule is a pure function. It belongs in a new domain module, recommended as `domain/claude-model.ts`, beside `domain/components/hooks/claude-model-names.ts`, and it takes a registry snapshot as input. Pi's catalog (1,703 models) holds each current Claude model under 13 to 17 provider and id forms. Examples are `anthropic/claude-sonnet-5-5`, `openrouter/anthropic/claude-sonnet-5.5`, `amazon-bedrock/us.anthropic.claude-sonnet-5-5`, and `github-copilot/claude-sonnet-5.5`. `canonicalModelName` folds all of them to one name. A ranked filter over `ctx.modelRegistry.getAvailable()` gives a deterministic answer in about 5 to 13 ms [VERIFIED: `<SCRATCH>/07-research/perf.ts`, `rule.ts`]. Two details need rules that D-RG7-02 does not spell out: Bedrock's region prefixes (prefer the session model's prefix) and dated ids such as `claude-haiku-4-5-20251001` (an exact id match comes first).

The record change is the main work, and it depends on Phase 5 code that is still being built. Today `start` is synchronous and sets only the level. With a model, it becomes async: (1) read the current model and level, (2) append an open entry that holds the model to restore and the target, (3) mark the switch as our own, (4) await `pi.setModel`, (5) set the effort, or keep the level Pi chose as `set`. At the end of the run, `settle` must read the current model and level before it changes anything. Pi's model return resets the level, so the level comes back after the model. Only the typed path (`expect` → `messageStarted`/`runStarting`) may switch the model. Plan 05-05 makes the model's own start paths call `record.start(settings, ctx.model)` directly, and those paths must keep the session model (D-RG7-01).

**Primary recommendation:** Build a tracer slice first: the domain name rule, `model` in `RunSettings`, a typed switch at `message_start` with a return at `agent_settled`, and a harness log of each call's model. Prove it with one scenario: a typed skill with `model: haiku` runs on `faux/claude-haiku-5-5`, and the next prompt runs on the session model. Then add the crash heal, the hooks marker, the warning, the fork, and the install change as separate plans.

## Architectural Responsibility Map

The project is a Pi extension, not a web application. Its tiers are its source layers.

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Claude alias table and the `[1m]` strip (`MODEL_MAP`) | `domain/` (new `domain/claude-model.ts`) | `bridges/agents/convert.ts` keeps `--map-model` and imports the table | Pure data that skills, agents, Phase 12 (Haiku for prompt hooks), and Phase 13 share. Domain is the only zone that every one of them may import |
| From a value and a registry snapshot to a Pi model or a reason | `domain/claude-model.ts` | none | Pure, no I/O, easy to test against a fixed table. The snapshot is passed in, so domain does not need Pi |
| Reading the registry (`getAvailable`, `getAll`, `ctx.model`) | `edge/` (skill aliases, command invocation) | `orchestrators/` through an injected function | Only the edge holds `ctx`. It builds the snapshot when a typed start is kept |
| Switch, return, and heal of the model | `orchestrators/run-settings/run-record.ts` | `orchestrators/run-settings/run-entry.ts` (entry schema) | The record already owns the level with the same lifecycle (D-RG7-04) |
| Marking our own switches | `shared/own-model-switch.ts` (new) | created in `index.ts` and passed to the record and to the hooks bridge | Both an orchestrator and a bridge read it, and only `shared/` is open to both |
| Keeping `PostModelSwitch` quiet | `bridges/hooks/model-switch.ts` | none | The bridge owns the `model_select` handler |
| Warning for a model that cannot run | `shared/notification-dispatch.ts` (new `notify*` helper) | `edge/` calls it | IL-2 chokepoint |
| Fork model | Phase 6's fork code (`orchestrators/` or `edge/`, not built yet) | `domain/claude-model.ts` | D-RG7-06. It depends on where Phase 6 puts the runtime agent definition |
| `model` no longer a dropped field | `domain/invocation-frontmatter.ts` (after 05-07's change) | `bridges/commands/staged-command.ts` (the map entry's `model`) | D-RG7-07 |

## Standard Stack

No new library. Everything is in the current dependency set.

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@earendil-works/pi-coding-agent` | 1.9.1 installed (peer `>=1.9.1`) | `pi.setModel`, `ctx.model`, `ctx.modelRegistry`, the `model_select` and `session_start` events | The host API [VERIFIED: `node -p require(...).version` printed `1.9.1 1.9.1`] |
| `@earendil-works/pi-ai` | 1.9.1 (dev, exact) | The built-in catalog `MODELS` (probes only) and the faux provider (`createFauxCore({provider})`) for the harness | Already the harness's model provider [VERIFIED: `<PI-AI>/providers/faux.d.ts:38,42`] |
| `typebox` | existing | The schema of the session entry with its new optional fields | `run-entry.ts` already uses it |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| none | | | |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| A ranked filter over `getAvailable()` | Pi's own model resolver (`resolveModelScope`, the `--model` pattern matcher) | Pi's resolver is fuzzy and does not know Claude Code's aliases (`find("faux","sonnet")` found nothing, 07-UPSTREAM-PROBE). D-RG7-02 asks for a fixed rule with no fuzzy search |
| A marker object passed in from `index.ts` | A module-level boolean | Module-level business state goes against the "no global state" constraint. A boolean also cannot tell our switch from a user's switch that lands during the `checkAuth` await (Pitfall 5) |

**Installation:** none.

## Package Legitimacy Audit

No external package is installed by this phase. The `package-legitimacy check` seam was not run, because there is nothing to check.

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| none | | | | | | |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## The four questions of 07-CONTEXT

### Q1. The order of the level and the model, and what `settle` reads first

What is built today [VERIFIED: `<EXT>/orchestrators/run-settings/run-record.ts:123-148, 152-166, 206-217, 219-232`]:

- `start(settings, model)`: `const current = pi.getThinkingLevel();` then `openRecord(current)`. With an effort, it calls `append({ state: "open", restore: record.restore, set: level });` before `pi.setThinkingLevel(level);`, then reads `const kept = pi.getThinkingLevel();` and appends again if `kept !== level`.
- `close()`: `if (record.set !== undefined && pi.getThinkingLevel() === record.set) { pi.setThinkingLevel(record.restore); }` then `if (record.entered) { append({ state: "closed" }); }`.
- `modelSelected()`: `const level = pi.getThinkingLevel(); if (level !== record.set) { append({ state: "open", restore: record.restore, set: level }); record.set = level; }`.
- `sessionStarted(branch)`: `if (pi.getThinkingLevel() === entry.set) { pi.setThinkingLevel(entry.restore); }` then `append({ state: "closed" });`.
- Everything is synchronous. `createRunRecord(pi: Pick<ExtensionAPI, "appendEntry" | "getThinkingLevel" | "setThinkingLevel">)`.

The event order is set in `edge/run-settings.ts` [VERIFIED: `<EXT>/edge/run-settings.ts:89-113, 131-157`]:

- `registerRunSettingsEarly` registers `session_start` (heal) and `input`. It is registered before the hooks bridge: "Register this before the hooks bridge, so its SessionStart hooks read the healed level."
- `registerRunSettings` registers `message_start` (`record.messageStarted(messageText(event.message.content), ctx.model)`), `agent_settled` (`record.settle()`), `before_agent_start` (`runStarting`), and `model_select`. It is registered after the hooks bridge: "Register this after the hooks bridge, so a StopFailure hook still reads the run's level."

Pi's order inside a switch [VERIFIED: `<PI>/core/agent-session.js:2157-2178`]:

```js
async setModel(model, options = {}) {
    if (!(await this._modelRuntime.checkAuth(model.provider))) {
        throw new Error(`No API key for ${model.provider}/${model.id}`);
    }
    const previousModel = this.model;
    const thinkingLevel = this._getThinkingLevelForModelSwitch(model);
    this.agent.state.model = model;
    this.sessionManager.appendModelChange(model.provider, model.id);
    if (options.persist) { ... }
    this.setThinkingLevel(thinkingLevel);
    await this._emitModelSelect(model, previousModel, "set");
}
```

and the level rule [VERIFIED: `<PI>/core/agent-session.js:2310-2321`]: `const perModel = this.settingsManager.getModelThinkingLevel(targetModel.provider, targetModel.id); if (perModel !== undefined) { return perModel; } ... return this.settingsManager.getDefaultThinkingLevel() ?? this.thinkingLevel ?? DEFAULT_THINKING_LEVEL;`

Answer: the new order at each point.

| Point | Today | With a model |
|-------|-------|--------------|
| Typed start (`messageStarted`, or `runStarting` for an unmatched pending start) | read the level; append open; set the level | read the model AND the level; append open (with the model to restore and the target model); mark our switch; `await pi.setModel(target)` in try/catch; unmark; then the effort as today, measured against the level Pi set. With no effort, `set` = the level Pi chose, and `restore` = the level from before the switch |
| Model's start paths (05-05: `run_plugin_command`, the skill-read fill) | `record.start(settings, ctx.model)` | unchanged. They must ignore `settings.model` (D-RG7-01 "A skill or command that the model starts in the main session keeps the session model") |
| `settle` / `runStarting`'s `close()` | read the level; restore it if it is still `set` | **First read both `currentModel` and `currentLevel`, before any change.** If the record switched the model and `currentModel` is still the target: mark, `await pi.setModel(restoreModel)`, unmark. Pi then sets a level of its own. Next: if `currentLevel === record.set`, set `record.restore`; else set `currentLevel` again (the user's choice during the run, which the model return replaced). If the model is no longer the target (the user picked one), change neither the model nor the level. Then append closed |
| `modelSelected` | takes Pi's level as `set` | return at once while our marker is set, because our own switch handles its own level. A user's switch keeps today's behavior and also marks the record as "model left", so `settle` will not switch back |
| `sessionStarted` (heal) | level only | read the model and the level first. If the entry has a target model and the current model equals it, `await pi.setModel(restoreModel)` (looked up by `ctx.modelRegistry.find` and `hasConfiguredAuth`). Then the level as in `settle`. Append closed |

`settle` must read the model first, because `pi.setModel` changes the level. If `settle` read the level after the model return, it would compare Pi's new default level with `set` and would get the user's choice wrong.

### Q2. Registry calls, their cost, and the id form in each provider

The registry facade is synchronous [VERIFIED: `<PI>/core/model-registry.d.ts:27-32`]: `getAll(): Model<Api>[];`, `getAvailable(): Model<Api>[];`, `find(provider: string, modelId: string): Model<Api> | undefined;`, `hasConfiguredAuth(model: Model<Api>): boolean;`. The pre-compaction research read `model-runtime.js` and `agent-session-services.js` and found that the snapshot is filled before `session_start` by a refresh with `allowNetwork:false`. `getAvailable()` filters by the configured providers. The sandbox run printed `avail: 5` at `session_start` [VERIFIED: sandbox probe `newsess`, `session_start` line].

Cost: filtering all 1,703 catalog models with `canonicalModelName` took 13.3 ms on the first run, then 8.2 ms, then 4.7 ms [VERIFIED: `<SCRATCH>/07-research/perf.ts` output `ms 13.30 16 1703` / `ms 8.18` / `ms 4.71`]. `getAvailable()` is a subset, so the real cost is lower. This runs once per typed start with a `model` field. No caching is needed.

Providers that ship Claude ids: `amazon-bedrock anthropic cloudflare-ai-gateway github-copilot opencode opencode-go openrouter radius vercel-ai-gateway` [VERIFIED: perf.ts output]. The id forms for the current models (from the pre-compaction catalog probe, `<SCRATCH>/07-research/catalog.ts`):

| Provider | Id form | Example |
|----------|---------|---------|
| `anthropic` | dashed, sometimes dated | `claude-sonnet-5-5`, `claude-haiku-4-5-20251001` |
| `amazon-bedrock` | `anthropic.` with an optional region prefix (`au.`, `ca.`, `eu.`, `global.`, `jp.`, `us.`), older ones dated with `-v1:0` or `-v1` | `us.anthropic.claude-sonnet-5-5`, `us.anthropic.claude-sonnet-4-5-20250929-v1:0`, `global.anthropic.claude-opus-4-6-v1` |
| `openrouter` | `anthropic/` with a dotted version, plus `:batch` | `anthropic/claude-sonnet-5.5`, `anthropic/claude-sonnet-5.5:batch` |
| `vercel-ai-gateway` | `anthropic/` with a dot, plus `-batch` and `-fast` | `anthropic/claude-opus-5.5-fast` |
| `github-copilot` | dotted | `claude-sonnet-5.5` |
| `cloudflare-ai-gateway`, `opencode`, `opencode-go`, `radius` | dashed | `claude-sonnet-5-5` |

Candidate counts: `claude-sonnet-5-5` 16, `claude-opus-5-5` 16, `claude-haiku-5-5` 17, `claude-fable-5-2` 13, `claude-sonnet-4-5` 9 (no `anthropic/claude-sonnet-4-5` exists), `claude-opus-4-6` 12, `claude-3-5-haiku` 0. No catalog id contains `[1m]`. All 74 candidates of the 5-5 family, `fable-5-2`, and `opus-4-6` have `contextWindow` 1000000 [VERIFIED: `<SCRATCH>/07-research/win.ts` output `74 1000000`].

### Q3. The harness: two providers, one with no key, and the model of each call

What exists [VERIFIED: `<REPO>/features/lib/scripted-model/extension.ts:381-397, 427-468`]:

- One faux core: `createFauxCore(models === undefined ? {} : { models: [...models.definitions] })`, registered with `apiKey: "scripted-model"`.
- `playNextStep(messages, thinkingLevel)` writes a `ModelCall` of `{ index, overflow, systemPrompt, tools, thinkingLevel, messages }`. It does not write the model.
- The player is `const player: FauxResponseFactory = (context, options) => { ... return playNextStep(context.messages, options?.reasoning ?? "off"); };`.

What the faux API offers: `export type FauxResponseFactory = (context: TranscriptContext, options: SimpleStreamOptions | undefined, state: FauxProviderState, model: Model<string>) => ...` and an option `provider?: string;` [VERIFIED: `<PI-AI>/providers/faux.d.ts:38, 42`].

Recommended changes:

1. The player takes the fourth argument and logs `model: \`${model.provider}/${model.id}\`` in `ModelCall`. A new step reads the log: "the model calls run on these models:" with columns `call | model`. Existing steps ignore the field.
2. A second provider file, for example `second-provider.json` beside `extra-models.json`, holds `{ provider, models, key: "literal" | "unset" }`. The extension then registers a second faux core `createFauxCore({ provider, models })`. With `key: "unset"`, it uses an `apiKey` that names an unset variable, as the probe did (`apiKey:"$PROBE_NO_SUCH_KEY_VAR"`, 07-UPSTREAM-PROBE pm1). Pi then leaves that provider out of `getAvailable()`, and `pi.setModel` returns `false`.
   - The provider names must not be real ones (`faux`, `faux-two`). Then the scenario needs models named `claude-haiku-5-5` and so on, through the existing `extra-models.json` ids.
3. A step "pi's model is {string}" reads RPC `get_state` (`data.model.provider/id`), as "pi's thinking level is {string}" already does. It covers the heal and `/new`.

The existing steps "the user switches the model to {string} and prompts {string}" and "the user prompts {string} and switches the model to {string} once the running tool has created {string}" (`features/step_definitions/model.steps.ts`) already cover a user's switch before and during a run.

### Q4. Does `model_select` reach the hooks bridge inside `await pi.setModel`?

Yes, at every switch point. `_emitModelSelect` runs last inside `setModel` and is awaited. The runner's `emit` awaits each handler in turn (pre-compaction read of `<PI>/core/extensions/runner.js:828-853`). One exception: `_emitModelSelect` begins with `if (modelsAreEqual(previousModel, nextModel))` and then returns [VERIFIED: `<PI>/core/agent-session.js:2145-2146`]. A switch to the current model therefore fires no `model_select`, but Pi still appends `model_change` and still resets the level (Pitfall 2).

The sandbox shows `model_select` firing in the same millisecond as the `setModel` call at each point: `message_start` (`"idle":false`), `agent_settled` (`"idle":true`), and `session_start` [VERIFIED: sandbox probes `newsess` and `crash`, lines `model_select ... source:"set"` followed by `setModel where:<point>`].

So the hooks bridge handler (`modelSelectHandlerFor` → `startModelSwitchHooks` → `startSwitchRun`, whose first line is `runtime.clearModelSwitch();` [VERIFIED: `<EXT>/bridges/hooks/model-switch.ts:192-199`]) runs while our marker is still set. The skip must come before `clearModelSwitch()`. Otherwise our switch would erase the slot of a user's switch whose hooks are still pending.

## The name rule

### Every use of `MODEL_MAP` and `--map-model`

The table and its two helpers [VERIFIED: `<EXT>/bridges/agents/convert.ts:69-76, 79, 89, 304-310, 319-321`]:

```ts
const MODEL_MAP: ReadonlyMap<string, string> = new Map([
  ["sonnet", "claude-sonnet-5-5"],
  ["opusplan", "claude-sonnet-5-5"],
  ["opus", "claude-opus-5-5"],
  ["haiku", "claude-haiku-5-5"],
  ["fable", "claude-fable-5-2"],
  ["best", "claude-opus-5-5"],
]);
const LONG_CONTEXT_SUFFIX = "[1m]";
const INHERIT_MODEL_VALUE = '""';
function aliasModel(value: string): string | undefined { ... return MODEL_MAP.get(alias); }
function fullModelId(value: string): string | undefined {
  return value.startsWith("claude-") && !/[\s:]/.test(value) ? value : undefined;
}
```

`mapModel(raw, mapModelFlag)` is the one caller (convert.ts:275-298). Its warning is `unknown model "${raw}" -- omitted from generated frontmatter`.

Files that name `MODEL_MAP` or thread the `--map-model` flag (git grep at `bcd469e5`, from the pre-compaction pass):

- **Table:** `bridges/agents/convert.ts`.
- **Flag threading, unchanged by this phase:** `edge/handlers/plugin/{shared,update,install}.ts`, `edge/flag-catalog.ts`, `bridges/agents/{stage,types}.ts`, `orchestrators/plugin/{install-flow-cascade-context,update-swap,dependency-bindings,install-outcome,dependency-move,update-flow,install-flow-results,install-flow-ledger,update-preflight,install-flow-dependency-ledger}.ts`.
- **Tests:** `test/bridges/agents/convert.test.ts`, `test/edge/handlers/plugin/{install,shared,update}.test.ts`, `test/architecture/flag-catalog-drift.test.ts`, `test/edge/handlers/shared.test.ts`, `test/edge/completions/provider.test.ts`, `test/edge/register.test.ts`, `test/edge/flag-catalog.test.ts`, `test/orchestrators/plugin/install-flow-ledger.test.ts`.
- **Features:** `features/plugin/usage-errors.feature`, `features/agent/frontmatter.feature`.
- **Docs:** the PRD, `docs/research/parity-gaps/{subagents,skills-commands,workflows}.md`, `docs/output-catalog.md`, `docs/mcp-compatibility.md`, `docs/dependency-resolution.md`.

What moves to `domain/claude-model.ts`: `MODEL_MAP`, `LONG_CONTEXT_SUFFIX`, `aliasModel`, and `fullModelId`, exported as `claudeAliasModel(value)` and `claudeModelId(value)` (or one `mappedClaudeModel(value)` that tries both). `INHERIT_MODEL_VALUE` and `mapModel` stay in convert.ts, because they are the agents' frontmatter form. convert.ts imports the moved functions. Its behavior and tests do not change, except for the deferred `[1m]` fix, which stays out of scope.

The new resolver lives in the same module, so Phases 6, 12, and 13 can import it from `domain/`:

```ts
// domain/claude-model.ts (recommended shape; names are suggestions)
export interface ModelRef { readonly provider: string; readonly id: string }
export interface ModelSnapshot {
  readonly session: ModelRef | undefined;     // ctx.model
  readonly all: readonly ModelRef[];          // ctx.modelRegistry.getAll()
  readonly available: readonly ModelRef[];    // ctx.modelRegistry.getAvailable()
}
export type ModelChoice =
  | { readonly kind: "none" }                         // inherit, empty, not a string
  | { readonly kind: "model"; readonly model: ModelRef }
  | { readonly kind: "unavailable"; readonly reason: "unknown" | "no-key" };
export function resolveClaudeModel(raw: unknown, snapshot: ModelSnapshot): ModelChoice;
```

Rule (each step in order):

1. If the value is not a string, or is empty or `inherit` (any case) after trimming, return `none`.
2. If the value contains `/`, split it at the first `/`. If `all` has that exact `provider` and `id`, return it when `available` has it, else `unavailable/no-key`. If no model matches, go on, because `anthropic/claude-sonnet-5.5` is also an openrouter id form.
3. Strip one trailing `[1m]`, in any case.
4. Map the value: `MODEL_MAP` (lower case), else a `claude-` id that passes `fullModelId`. With neither, return `unavailable/unknown`.
5. The candidates are the models in `all` whose `canonicalModelName(id)` equals `canonicalModelName(mapped)`. When `canonicalModelName(mapped)` is undefined (an unknown future id), use the models whose id, with dots between digits read as dashes, equals the mapped id.
6. With no candidate, return `unavailable/unknown`. If no candidate is in `available`, return `unavailable/no-key`.
7. Rank the available candidates by these keys, in order: (a) the session's provider; (b) an id that equals the mapped id exactly, so a dated value picks the dated model; (c) an id that ends with the canonical name, which ranks a plain id over `:batch`, `-batch`, `-fast`, `-v1`, and dated forms; (d) the same id prefix as the session model, which keeps Bedrock's region; (e) registry order. The first one wins.

The "provider with a key" of D-RG7-02 becomes a filter (step 6), not a rank key. A model without a key cannot run, and D-RG7-03 says a run with such a model must not happen. See Open Question 1.

Results of the rule against Pi's real catalog [VERIFIED: `<SCRATCH>/07-research/rule.ts` output]:

| Value | A: only `anthropic` has a key; session `anthropic/claude-opus-4-6` | B: `openrouter` and `anthropic`; session on openrouter | C: only `openai`; session `openai/gpt-5` | D: `openai` and `vercel-ai-gateway`; session openai | E: only `amazon-bedrock`; session `us.anthropic.claude-opus-4-6-v1` |
|-------|------|------|------|------|------|
| `sonnet` | anthropic/claude-sonnet-5-5 | openrouter/anthropic/claude-sonnet-5.5 | warn | vercel-ai-gateway/anthropic/claude-sonnet-5.5 | amazon-bedrock/us.anthropic.claude-sonnet-5-5 |
| `Opus`, `best` | anthropic/claude-opus-5-5 | openrouter/anthropic/claude-opus-5.5 | warn | vercel …/claude-opus-5.5 | bedrock us.anthropic.claude-opus-5-5 |
| `haiku` | anthropic/claude-haiku-5-5 | openrouter …/claude-haiku-5.5 | warn | vercel …/claude-haiku-5.5 | bedrock us.anthropic.claude-haiku-5-5 |
| `fable` | anthropic/claude-fable-5-2 | openrouter …/claude-fable-5.2 | warn | vercel …/claude-fable-5.2 | bedrock us.anthropic.claude-fable-5-2 |
| `opusplan` | anthropic/claude-sonnet-5-5 | openrouter …/claude-sonnet-5.5 | warn | vercel …/claude-sonnet-5.5 | bedrock us.anthropic.claude-sonnet-5-5 |
| `sonnet[1m]`, `claude-opus-5-5[1m]` | as without `[1m]` | as without | warn | as without | as without |
| `inherit`, `""` | no switch | no switch | no switch | no switch | no switch |
| `default` | warn (unknown) | warn | warn | warn | warn |
| `claude-haiku-4-5` | anthropic/claude-haiku-4-5 | openrouter …/claude-haiku-4.5 | warn | vercel …/claude-haiku-4.5 | bedrock us.anthropic.claude-haiku-4-5-20251001-v1:0 |
| `claude-haiku-4-5-20251001` | anthropic/claude-haiku-4-5-20251001 | openrouter …/claude-haiku-4.5 | warn | vercel …/claude-haiku-4.5 | bedrock us.…-20251001-v1:0 |
| `claude-sonnet-4-5` | warn (no anthropic id) | openrouter …/claude-sonnet-4.5 | warn | vercel …/claude-sonnet-4.5 | bedrock us.anthropic.claude-sonnet-4-5-20250929-v1:0 |
| `claude-3-5-haiku-20241022` | warn (no model in the catalog) | warn | warn | warn | warn |
| `claude-sonnet-9-9`, `gpt-5`, `banana`, `sonet` | warn (unknown) | warn | warn | warn | warn |
| `openai/gpt-5` | warn (no key) | warn (no key) | openai/gpt-5 | openai/gpt-5 | warn (no key) |
| `anthropic/claude-sonnet-5-5` | itself | itself | warn (no key) | warn (no key) | warn (no key) |

How many providers match changes only which provider wins:

- **No provider:** the result is the warning (columns C and E for non-Claude values).
- **One provider:** that provider wins.
- **Two or more:** the session's provider wins (column B), else the first key-holding provider in registry order (column D).

The last case depends on Pi's provider order, which is the catalog order (`anthropic` before `openrouter` before `vercel-ai-gateway` in Pi 1.9.1). It is stable for one Pi version [ASSUMED for later versions].

`canonicalModelName` facts that the rule relies on [VERIFIED: perf.ts output]: `claude-3-5-haiku-20241022=>claude-3-5-haiku`, `claude-haiku-4-5-20251001=>claude-haiku-4-5`, `default=>undefined`, `opus-5-5=>undefined`, `gpt-5=>undefined`, `claude-sonnet-9-9=>undefined`. Its 28-name table is pinned to Claude Code 2.1.346 (ARCHITECTURE.md, D-RG3-01). A Claude id newer than the table falls back to step 5's dot fold.

## The record

### The change to `RunSettings`

`domain/run-settings.ts` today: `export interface RunSettings { readonly effort: ClaudeEffort | undefined; readonly limits: readonly string[]; }`. `runSettingsOf` returns `effort === undefined && limits.length === 0 ? undefined : { effort, limits }` [VERIFIED: `<EXT>/domain/run-settings.ts:14-18, 44-54`].

Change: add `readonly model: string | undefined` (the raw, trimmed frontmatter value, or `undefined` when the key is absent or not a string). `runSettingsOf` returns settings when any of the three is set. `inherit` and the empty string can stay as `undefined` here, so the record never sees them. The edge resolves the string to a Pi model, because only the edge holds `ctx`. It passes the result to `record.expect(text, settings, choice)`, or makes the choice part of the pending start. The record then holds a `PiModel | undefined` to switch to, and never touches the registry except `find` in the heal.

Callers of `runSettingsOf` that need the new field: `orchestrators/command-invocation.ts` (`settings: runSettingsOf(file.frontmatter)`) and `orchestrators/skill-invocation.ts` (`settings: runSettingsOf(parsed.frontmatter)`) [VERIFIED: `git show bcd469e5:<EXT>/orchestrators/command-invocation.ts` lines 255-258; `skill-invocation.ts` lines 238-242]. 05-05 adds more callers on the model's paths, and those must drop `model`.

### The session entry

Today [VERIFIED: `<EXT>/orchestrators/run-settings/run-entry.ts:20, 32-38, 56-63`]:

```ts
export const RUN_SETTINGS_ENTRY_TYPE = "claude-run-settings";
const RUN_SETTINGS_ENTRY = Type.Union([
  Type.Object(
    { state: Type.Literal("open"), restore: LEVEL, set: LEVEL },
    { additionalProperties: false },
  ),
  Type.Object({ state: Type.Literal("closed") }, { additionalProperties: false }),
]);
// lastRunSettingsEntry: only the LAST entry of the type counts; one that does not parse counts as none.
```

Recommended open entry: `{ state: "open", restore: LEVEL, set: LEVEL, restoreModel?: MODEL, model?: MODEL }` with `MODEL = Type.Object({ provider: Type.String(), id: Type.String() }, { additionalProperties: false })`. Both new fields are `Type.Optional`, so:

- An older entry without them still parses and heals only the level, as today.
- An entry with them, read by an older version of the extension (for example after a downgrade), does not parse because of `additionalProperties: false`, so it heals nothing. That is the safe direction: it leaves the user on the skill's model, as Pi restores it, and the next run starts clean.

The JSON output mode prints every appended entry (run-entry.ts header). Model ids are not secret.

When the record appends:

- **Typed start with a model:** before `pi.setModel`, append `{ state:"open", restore, set: <the current level>, restoreModel: <current>, model: <target> }`. After the switch, if Pi's level differs from `set` (it usually does), append again with `set` = Pi's level. This is today's "append again if Pi kept another level" pattern. If Pi dies between the two appends, the heal sees the current level ≠ `set` and keeps it, which is the level Pi gave the skill model. The model heal still returns the session model, and Pi then sets its default level for that model. Small, and the same class as today.
- **A second typed start in the run with another model:** the record keeps `restoreModel` from the first start (D-RG7-04 "The return model stays the one from before the run"). It appends with the new `model` target. If the user picked a model between the two starts, the record's "model left" state is cleared, `restoreModel` stays the pre-run model, and the new target is current again. See Open Question 4.
- **A typed start with effort only, in a run whose record switched the model:** append as today, keeping `restoreModel` and `model`, so the entry stays complete.
- **Close:** append `{ state: "closed" }` as today.

### The cases

| Case | What happens | Evidence |
|------|--------------|----------|
| Typed skill with `model: haiku`, no effort | The record switches at `message_start`, and the first request of the run uses haiku. At `agent_settled` the model comes back, then the level | Probe `newsess`: `setModel where:"message_start" ... after:"faux/faux-b"`, then `CALL model:"faux/faux-b"`, then at `agent_settled` `setModel ... after:"faux/faux-a"` [VERIFIED: sandbox] |
| Second typed skill with another model in the same run | Switches again. The return model stays the first one (D-RG7-04) | Design; Phase 5 already updates an open record |
| User's `/model` or `set_model` during the run | `model_select` arrives with no marker. The record notes that the model left its target and takes Pi's level as `set` (today's `modelSelected`). At settle the current model ≠ target, so neither the model nor the level comes back | D-RG7-04; `modelSelected` today [VERIFIED: run-record.ts:206-217] |
| User changes only the level during the run | At settle the model is still the target: return the model, then set the user's level again, because the model return replaced it | Pi's level rule [VERIFIED: agent-session.js:2310-2321] |
| Killed Pi during a switched run | The session file ends with `model_change` to the skill model. `--continue` starts on it. The early `session_start` heal switches back | Probe `crash`: phase C `session_start ... model:"faux/faux-b"`, then `setModel where:"session_start-heal" ... after:"faux/faux-a"`, then `CALL model:"faux/faux-a"` [VERIFIED: sandbox] |
| Resume of a session whose skill run closed normally | Pi restores the last `model_change`, which the return wrote, so it starts on the session model. Nothing to heal | Probe `newsess`: the old session file ends with `model_change faux-a` [VERIFIED: sandbox] |
| `/new` during a switched run | Pi aborts the run. `agent_settled` fires in the old session and the record returns the model there. Then `session_shutdown`, then a new session on the startup model (settings default or `--model`) | Probe `newsess`: `new_session` at t=…0533, `agent_settled` at …0574, `setModel where:"agent_settled"`, `session_shutdown reason:"new"`, `session_start reason:"new" model:"faux/faux-a"` [VERIFIED: sandbox]. The new runtime runs `createRuntime` again, and its `buildSessionOptions` reads the CLI and settings, not the old session [VERIFIED: `<PI>/main.js:742, 756-767`] |
| Older entry without the model fields | Parses. Level heal only | Optional fields |
| Pi's resume check of the hooks bridge (`model-resume.ts`) after a crash heal | The heal runs first (`registerRunSettingsEarly` is registered before the bridge). The resume check compares "the branch's selection … only when it is the current model" with the fresh model. After the heal, the branch's last `model_change` is the session model, which our heal just appended, so the check sees the healed state | [VERIFIED: `<EXT>/bridges/hooks/model-resume.ts` header lines 12-19: "The restored model is the branch's selection ... It counts only when it is the current model"]. Our heal's own `model_select` must be marked so that it runs no `PostModelSwitch` |
| Heal when the restore model is gone or has no key | `find` returns undefined or `hasConfiguredAuth` is false: debug line, no switch, level heal as today, append closed | NFR-2 |

### What `pi.setModel` does (question 4 of the prompt)

- **Session file:** one `model_change` entry per call, even to the current model, and one `thinking_level_change` when the level changes [VERIFIED: probe sessions: `model_change faux-b`, `thinking_level_change minimal`, …, `model_change faux-a`, `thinking_level_change low`]. Our heal and return each add a pair. JSON mode shows them.
- **Settings:** none. `persist` is never passed by the extension binding, so `settings.json` stays byte-identical (07-UPSTREAM-PROBE pm1, pm2) [VERIFIED: `<PI>/core/agent-session.js:2957-2961` `setModel: async (model) => { if (!this._modelRuntime.hasConfiguredAuth(model.provider)) return false; await this.setModel(model); return true; }`].
- **Thinking level:** reset at every switch (Q1). That is why the record handles the level even when the skill sets no effort (D-RG7-04).
- **Missing key:** `false`, with no change, when the provider has no configured auth. A throw of `No API key for <provider>/<id>` when `hasConfiguredAuth` is true but `checkAuth` fails (for example an expired OAuth token or a key command that fails). The record must treat both as "the switch did not happen": no target, a debug line, and the warning of D-RG7-03 with reason `no-key`. The `false` case should never happen in practice, because the resolver already filtered on `getAvailable()`.
- **Prompt cache:** Pi's cache warmer stops warming when the current model differs from the request's model (`cacheContextIsCurrent(model)`, pre-compaction read of `<PI>/core/sdk.js:213-223`). Each switch starts a cold prompt cache on the new model, and the return starts cold again on the session model. This is the cost that D-RG7-01's docs line should name. Claude Code pays the same cost.
- **Context window and compaction:** `_exceedsCompactionThreshold(this.model, …)` is checked before the next assistant response (pre-compaction read of `<PI>/core/agent-session.js:489-503`). All Claude models in the catalog have a 1,000,000-token window, so a switch between Claude models does not change the threshold. A switch to a smaller model (for example a non-Claude `provider/id` value, or a provider whose model has a smaller window) can compact the session before the first request of the skill run, on the skill's model. The compaction stays after the return. See Pitfall 6.
- **Equal model:** a switch to the current model still appends `model_change` and still resets the level, but fires no `model_select` [VERIFIED: agent-session.js:2145-2146]. The record must skip `setModel` when the target equals the current model.
- **Switch in `before_agent_start`:** used by `runStarting` for an unmatched pending start. Pi says it supports model selection there: "Normalize images after before_agent_start so extension-driven model selection determines the resize profile used for the request and history." [CITED: `<PI>/core/agent-session.js:1599-1600`]. This path was not probed.

## The warning (question 5 of the prompt)

- **Where:** at the typed start, in the edge, where the resolver runs. That is `edge/skill-aliases.ts` (`inputResult` → `record.expect(result.text, outcome.settings)`) and `edge/command-invocation.ts:125-126` (pre-compaction read). The edge already opens a notification run for a skill abort, with origin `openNotificationRun(pi, { kind: "command", commandId: "skill", invocationId })` and `notifyUsageError`.
- **How often:** once per typed start whose value resolves to `unavailable`. A run with two such starts shows two warnings. The once-per-typed-start rule matches Claude Code, which reports per turn. No per-session latch, because the user may add a key between runs.
- **Severity:** `warning`. The run still happens (the "carried out but short" rule of the severity model).
- **Recommended text,** following the out-of-band pattern of `docs/output-catalog.md` ("Stop hook override cap reached.": a summary line, a blank line, a detail line [VERIFIED: `docs/output-catalog.md:5699-5707`]):

  ```text
  Skill model not available.

  Skill "demo:review" sets model "opus", which no provider with a key offers; the run uses the session's model.
  ```

  Variants of the detail, one per reason: `… which names no model that Pi knows; …` (unknown) and `… which no provider with a key offers; …` (no-key). For a command, use `Command "demo:deploy"`. The value is the plugin author's text: print it JSON-quoted and cut to a fixed length (Security).
- **Catalog:** a new "Out-of-band notifications" section, `### Skill model not available (FMRUN-05 / D-RG7-03)`, with `<!-- catalog-state: skill-model-unavailable -->`, and a lock test of its byte form in the style of `test/architecture/hooks-cap-notify.test.ts`. The JSON mode needs a schema entry for the new kind if the JSON strategy uses a closed kind set. Check `shared/notification-types.ts` when planning.
- **Print mode:** the warning still goes through `notify`, which in print mode follows 06 R7. Nothing is special here.

## Install, `info`, docs (question 6 of the prompt)

Every pin of `model` as a dropped field [VERIFIED: `git grep "dropped fields" bcd469e5`]:

| Kind | File | Line(s) | What it pins |
|------|------|---------|--------------|
| Source | `<EXT>/domain/invocation-frontmatter.ts` | 10-11 | `// Runs the invocation on another model; Pi keeps the session's model.` / `"model",`. Plan 05-07 rewrites this file (`invocationFieldWarnings`). Phase 7 edits whatever 05-07 leaves |
| Source | `<EXT>/bridges/commands/staged-command.ts` | 203-213, 308 | `frontmatterWithManifestModel` adds a map entry's `model` to the frontmatter that the dropped-fields line reads. After D-RG7-07 it has no purpose and is removed |
| Unit test | `test/domain/invocation-frontmatter.test.ts` | 22, 37 | `"[greet] dropped fields: model, hooks"` and the full list |
| Unit test | `test/bridges/commands/stage.test.ts` | 293, 875 | `[deploy] dropped fields: model`, `[acme-tools/lint] dropped fields: model, effort` |
| Unit test | `test/bridges/commands/staged-command.test.ts` | 146, 386, 702, 722 | `droppedFields: "[deploy] dropped fields: model"` and others |
| Unit test | `test/bridges/skills/stage.test.ts` | 1465, 1477 | `[review] dropped fields: model, effort`, `[helper] dropped fields: model` |
| Scenario | `features/skill/frontmatter.feature` | 29, 57 | `[review] dropped fields: model, effort`, the full list |
| Scenario | `features/slash-command/frontmatter.feature` | 26, 57 | `[deploy] dropped fields: model, effort`, the full list |
| Scenario | `features/slash-command/manifest-forms.feature` | 698-725 | "A command map entry's model is reported as a dropped field": `[alpha] dropped fields: model`. It must become a scenario where the map's `model` runs the command on that model |
| Doc | `docs/skills-commands-compatibility.md` | 92 | "`disallowed-tools`, `model`, `effort`, … are dropped" |
| Doc | `docs/research/parity-gaps/skills-commands.md` | 161, 267-276 | the dropped row and SKILL-08 / CMD-05 |

Phase 5 plans 05-07 (frontmatter) and 05-08 (docs) already change several of these rows for `effort` and `disallowed-tools`. Phase 7's install plan runs after them and edits the result.

`info`: no line of `info` names skill frontmatter fields. Nothing changes there [ASSUMED: from the absence of a `model` pin in `features/plugin/info*.feature`; not searched line by line].

## Architecture Patterns

### System Architecture Diagram

```text
 user types "/demo:review x"
        |
        v
 [input] edge/skill-aliases.ts or edge/command-invocation.ts
        |  orchestrators/{skill,command}-invocation: runSettingsOf(frontmatter) -> {effort, limits, model:"haiku"}
        |  edge builds ModelSnapshot from ctx.model + ctx.modelRegistry.getAll()/getAvailable()
        |  domain/claude-model.ts resolveClaudeModel("haiku", snapshot)
        |        |-- none ---------------> no model switch
        |        |-- unavailable --------> notify warning (D-RG7-03); effort still applies
        |        '-- model faux/claude-haiku-5-5
        v
 record.expect(text, settings, target)          (pending start, keyed on text)
        |
        v
 [message_start of the user message]  edge/run-settings.ts (async handler)
        |  record.messageStarted -> typedStart:
        |     read model M0 + level L0 -> append open {restore:L0, set:L0, restoreModel:M0, model:T}
        |     own.mark(T) -> await pi.setModel(T) -------------------+
        |                                                            | Pi: appendModelChange, setThinkingLevel(Pi rule),
        |                                                            | await model_select handlers in order:
        |                                                            |   hooks bridge: own.is(T) -> skip (before clearModelSwitch)
        |                                                            |   record.modelSelected: own -> skip
        |     own.clear() <------------------------------------------+
        |     effort? set it : set := Pi's level -> append open again if changed
        v
 Pi's requests of the run use T
        |
        |   (user /model during the run -> model_select unmarked -> record: "model left")
        v
 [agent_settled]  record.settle:
        read model M1 + level L1 FIRST
        M1 == T ? own.mark(M0); await pi.setModel(M0); own.clear(); set level (L1 == set ? L0 : L1)
                : leave model and level
        append closed
        |
 [crash instead] --> next session_start (early handler): same steps from the last open entry (find + hasConfiguredAuth)
```

### Recommended Project Structure

```text
extensions/pi-claude-marketplace/
├── domain/claude-model.ts              # MODEL_MAP (moved), aliasModel/fullModelId, resolveClaudeModel
├── domain/run-settings.ts              # + model
├── shared/own-model-switch.ts          # createOwnModelSwitches(): mark/clear/isOwn(model)
├── orchestrators/run-settings/
│   ├── run-record.ts                   # async typed start, settle, heal; model fields
│   └── run-entry.ts                    # optional restoreModel/model in the open entry
├── edge/run-settings.ts                # handlers become async and return the promise
├── edge/skill-aliases.ts, edge/command-invocation.ts   # resolve + warn at the typed start
├── bridges/hooks/model-switch.ts       # skip own switches before clearModelSwitch
├── bridges/agents/convert.ts           # imports the moved table
└── shared/notification-dispatch.ts     # notifySkillModelUnavailable (name a suggestion)
features/
├── skill/run-model.feature             # new
├── slash-command/run-model.feature     # new, or scenarios in an existing command file
├── hook/model-switch.feature           # + "a skill's switch runs no PostModelSwitch hook"
└── lib/scripted-model/extension.ts     # model in the call log; second provider
```

### Pattern 1: Read everything, then change

**What:** every place that may undo a switch reads the current model and level into locals before any `await`. It then decides from those locals only.
**When to use:** `settle`, `close` in `runStarting`, and `sessionStarted`.
**Example:**

```ts
// Pattern only; field names are suggestions.
async function close(): Promise<void> {
  const record = open;
  open = undefined;
  if (record === undefined) return;
  const model = currentModel();          // ctx.model passed in, or a getter
  const level = pi.getThinkingLevel();
  if (record.target !== undefined && sameModel(model, record.target) && record.restoreModel !== undefined) {
    await switchOwn(record.restoreModel); // mark, await pi.setModel, clear, try/catch
    pi.setThinkingLevel(level === record.set ? record.restore : level);
  } else if (record.set !== undefined && level === record.set) {
    pi.setThinkingLevel(record.restore);
  }
  if (record.entered) append({ state: "closed" });
}
```

The `currentModel` getter needs a source. `ExtensionAPI` has no `getModel`. The handlers receive `ctx.model`, so the edge passes it as an argument (`settle(ctx.model)`), as `messageStarted` already does.

### Pattern 2: Only the typed path switches

`RunRecord.start(settings, model)` is the model's entry point (05-05) and keeps ignoring the model. The typed path gets its own internal function (`typedStart(settings, target, current)`), called by `messageStarted` and by `runStarting` for an unmatched pending start. One test pins that `start` with `settings.model` set calls no `setModel`.

### Pattern 3: Own-switch marker, dependency-injected

```ts
// shared/own-model-switch.ts (suggested)
export interface OwnModelSwitches {
  readonly begin: (model: { provider: string; id: string }) => void;
  readonly end: () => void;
  readonly isOwn: (model: { provider: string; id: string }) => boolean;
}
export function createOwnModelSwitches(): OwnModelSwitches { /* one slot */ }
```

`index.ts` creates one per extension load and passes it to `createRunRecord` and to the hooks bridge (a new option of `registerHooksBridgeWith`, or of `ModelSwitchOptions`). The bridge checks `own.isOwn(event.model)` first in `modelSelectHandlerFor`, before `startModelSwitchHooks`. `isOwn` compares the target, so a user's switch to another model during our `checkAuth` await is not hidden (Pitfall 5).

### Pattern 4: Warning through the chokepoint

The edge receives `{ kind: "unavailable", reason }` and calls one new helper in `shared/notification-dispatch.ts`. The record never notifies.

### Anti-Patterns to Avoid

- **Switching inside `start`:** it would switch the model on the model's own start paths after 05-05 and break D-RG7-01.
- **Calling `setModel` for the current model:** it appends `model_change` and resets the level with no `model_select` (Pitfall 2).
- **Fire-and-forget `setModel` in a sync handler:** the first request could go out before the switch. Pi awaits async handlers, so make the handler `async` and return the promise.
- **Reading the level after the model return:** Pi has already replaced it.
- **A global boolean marker:** see Alternatives.
- **Writing the user's default model:** never pass `persist`. The extension binding cannot anyway.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Folding `claude-sonnet-5.5`, `us.anthropic.claude-sonnet-5-5`, dated and `-v1` ids to one name | A new regex | `canonicalModelName` in `domain/components/hooks/claude-model-names.ts` | Already pinned to Claude Code's table and used by `PostModelSwitch` matchers |
| Knowing which providers have a key | Reading env vars or `auth.json` | `ctx.modelRegistry.getAvailable()` and `hasConfiguredAuth` | Pi owns auth resolution: OAuth, key commands, and env names |
| The model to restore after a crash | A side file under the extension root | The Phase 5 session entry | It already heals the level, and it lives with the session |
| The level Pi gives a model | Copying `_getThinkingLevelForModelSwitch` | Read `pi.getThinkingLevel()` after `setModel` | Pi's settings can change; read the result |
| A fork's model | A second resolver | `resolveClaudeModel` with the same snapshot | One rule for skill, fork, Phase 12, and Phase 13 |

**Key insight:** Pi already does the hard parts: auth, the level per model, session restore, and cache handling. The extension decides only which model and when, and it must read Pi's state before every change.

## Common Pitfalls

### Pitfall 1: The model's start paths switch the model
**What goes wrong:** after 05-05, `run_plugin_command` and the skill-read fill call `record.start(settings, ctx.model)`. If `start` switches, a skill that the model starts changes the session model.
**Why it happens:** `start` is the shared entry of both paths today.
**How to avoid:** Pattern 2, plus a unit test and a scenario ("a skill that the model reads keeps the session model").
**Warning signs:** the call log shows the skill model after a `read` of a staged `SKILL.md`.

### Pitfall 2: A switch to the current model
**What goes wrong:** the level resets, a `model_change` is written, and no `model_select` fires, so the record's `set` is wrong.
**How to avoid:** compare provider and id with the current model and skip.

### Pitfall 3: Sync handlers
**What goes wrong:** `edge/run-settings.ts` handlers are synchronous today. An un-awaited `setModel` at `message_start` races the first request. At `session_start` it races the hooks bridge's SessionStart and resume check.
**How to avoid:** make `message_start`, `before_agent_start`, `agent_settled`, and `session_start` handlers `async` and await the record. Pi awaits handlers in order.

### Pitfall 4: Level restore after the model return
**What goes wrong:** `setModel(restore)` sets the settings default level. If the record then compares that with `set`, it gets the user's choice wrong.
**How to avoid:** Pattern 1. Read both values before the return.

### Pitfall 5: The marker and a user's switch
**What goes wrong:** inside `setModel`, `checkAuth` is awaited before `model_select`. A user's `/model` that lands in that gap runs its own `setModel`, whose `model_select` would see our marker set.
**How to avoid:** the marker holds our target. `isOwn(event.model)` is true only for our target. The remaining window (the user picks exactly our target in that gap) loses one PostModelSwitch run, which is harmless.
**Warning signs:** a `PostModelSwitch` scenario with a user switch during a skill run fails.

### Pitfall 6: Compaction on a smaller-window skill model
**What goes wrong:** a skill with `model: some-provider/small-model` in a long session triggers compaction before its first request. The compacted history stays after the return.
**How to avoid:** nothing to build. Pi's behavior is correct for the model it runs. Document it beside the cost note (D-RG7-01 docs line). All Claude models in Pi 1.9.1 have a 1M window, so the common case is not affected [VERIFIED: win.ts].

### Pitfall 7: Prompt cache cold start
**What goes wrong:** every switch, and every return, misses the prompt cache, so the first request after a long skill run is a full-price write.
**How to avoid:** document it. Claude Code has the same cost. Do not try to keep warming.

### Pitfall 8: The heal and the hooks bridge's resume check
**What goes wrong:** the heal's `setModel` fires `model_select` (source `set`), which would run `PostModelSwitch` at startup.
**How to avoid:** the heal uses the same marker. Keep `registerRunSettingsEarly` before the bridge, so the resume check reads the healed branch.

### Pitfall 9: The command map's `model` never reaches the staged command
**What goes wrong:** `stagedFrontmatter` writes `...source`, `description`, and `argument-hint`. The map entry's `model` goes only to the dropped-fields line (`frontmatterWithManifestModel`) [VERIFIED: `<EXT>/bridges/commands/staged-command.ts:183-199, 203-213, 293, 308`]. After D-RG7-07, `command-invocation.ts` reads the staged file and never sees it.
**How to avoid:** write `model` from the map over the source's `model` in `stagedFrontmatter`, as D-CF3-03 merges the other map fields. Turn `manifest-forms.feature`'s "A command map entry's model is reported as a dropped field" into a run scenario.

### Pitfall 10: Bedrock region and dated ids
**What goes wrong:** without rank keys (b) and (d), a Bedrock user in `us.` gets `anthropic.` or `au.` (another region), and `claude-haiku-4-5-20251001` could pick the undated id.
**How to avoid:** the two rank keys. Unit test them with a fixed table taken from the catalog.

### Pitfall 11: The entry no longer parses after a downgrade
**What goes wrong:** an older extension reading a newer open entry heals nothing.
**How to avoid:** accepted (safe direction). Mention it in the SUMMARY.

## Code Examples

### Harness: log the model of each call

```ts
// features/lib/scripted-model/extension.ts (sketch). FauxResponseFactory's 4th argument is the model.
const player: FauxResponseFactory = (context, options, _state, model) => {
  faux.appendResponses([player]);
  return playNextStep(context.messages, options?.reasoning ?? "off", `${model.provider}/${model.id}`);
};
```

Source: `<PI-AI>/providers/faux.d.ts:38` [VERIFIED].

### The guarded switch

```ts
// orchestrators/run-settings (sketch)
async function switchOwn(pi: Pick<ExtensionAPI, "setModel">, own: OwnModelSwitches, model: PiModel): Promise<boolean> {
  own.begin(model);
  try {
    return await pi.setModel(model);   // false: no configured auth; throws: key did not resolve
  } catch (err) {
    hookDebugLog(`model switch failed: ${err instanceof Error ? err.name : typeof err}`, "run-settings");
    return false;
  } finally {
    own.end();
  }
}
```

`createRunRecord`'s `Pick<ExtensionAPI, ...>` gains `"setModel"`. The heal also needs `find` and `hasConfiguredAuth`, so pass a narrow `ModelLookup` like the one in `model-resume.ts` (`find(provider, id)`, `hasConfiguredAuth(model)` [VERIFIED: `<EXT>/bridges/hooks/model-resume.ts:31-34`]), or have the edge pass `ctx.modelRegistry` per call.

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `model` dropped with an install warning (D-CF1-05) | `model` honored for a typed start (D-RG7-01) | this phase | The warning line disappears from many install outputs |
| `MODEL_MAP` private to the agents bridge | `domain/claude-model.ts` shared | this phase | Phases 6, 12, and 13 reuse it |
| The run record restores the level only | The model, then the level | this phase | The session entry gains two optional fields |

**Deprecated/outdated:** `frontmatterWithManifestModel` in `staged-command.ts` (Pitfall 9).

## Recommended plan split

All of these plans start after Phase 5 plans 05-05, 05-06, and 05-07 are built, because they change the same files (run-record.ts, edge/run-settings.ts, index.ts, invocation-frontmatter.ts). Each plan ships its scenario.

| Plan | Wave | Content | Scenario that fails without it |
|------|------|---------|-------------------------------|
| **07-01 tracer** | 1 | `domain/claude-model.ts` (moved table plus the resolver, with unit tests from the table above); `model` in `RunSettings`; harness logs the model per call; step "the model calls run on these models:"; edge resolves at the typed start; record's typed start switches at `message_start` and `settle` returns it (model then level); async handlers; `shared/own-model-switch.ts` wired, but only the record reads it | A typed skill with `model: haiku` (harness extra model `claude-haiku-5-5`) runs its call on `faux/claude-haiku-5-5`, and the next prompt runs on `faux/faux-1` |
| 07-02 | 2 | Session entry fields; crash heal (model first); a user's model pick during the run; a user's level during the run; a second typed start with another model; skip the equal model; `runStarting` path; step "pi's model is {string}" | Kill Pi in a switched run, `--continue`, and the next call runs on the session model (uses `continue-after-crash`); `/model` during the run keeps the user's model |
| 07-03 | 2 | The hooks bridge skips own switches (before `clearModelSwitch`); `modelSelected` skips them | `features/hook/model-switch.feature`: a typed skill with a model runs no `PostModelSwitch` hook, and a user's `/model` still does |
| 07-04 | 2 | The warning: `notify*` helper, catalog section, byte lock test; the harness second provider (`faux-two`) with no key | A skill with `model: banana` warns and runs on the session model; a skill whose model only `faux-two` (no key) has warns; `effort` still applies |
| 07-05 | 3, after Phase 6's fork code | The fork's runtime agent definition gets the resolved `provider/id` (D-RG7-06), including a fork that the model starts | A `context: fork` skill with `model: haiku` runs its child call on haiku while the parent stays on the session model |
| 07-06 | 3 | Install: `model` leaves the dropped list (after 05-07's form); the command map's `model` is staged (Pitfall 9); update every pin in the table above; copy 07-UPSTREAM-PROBE to `docs/research/claude-skill-model.md`; `docs/skills-commands-compatibility.md` gets the cost, cache, and compaction lines; PROJECT.md rows D-RG7-01 to D-RG7-07 (D-RG7-07 on D-CF1-05); BACKLOG SKILLMODEL-01 closed | `frontmatter.feature` scenarios no longer show `model` in the dropped line; the manifest-map command runs on the map's model |

07-02, 07-03, and 07-04 all touch `run-record.ts` or `edge/`. If plans in one wave share a worktree, run them in sequence (memory: parallel executors in one worktree are risky).

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Pi's provider order in `getAll()`/`getAvailable()` stays the catalog order in later Pi versions | Name rule | With no session provider and two keyed providers, another provider wins. Low: the result is still a runnable model |
| A2 | A switch at `before_agent_start` reaches the first request (Pi's comment says so; not probed) | The switch | The `runStarting` path would run its first request on the session model. Low: a rare path. Add a scenario in 07-02 |
| A3 | `info` shows no skill frontmatter fields, so it needs no change | Install | A missed pin fails in CI, not in production |
| A4 | The JSON output mode accepts a new out-of-band kind without a schema change, or the planner finds the closed set in `shared/notification-types.ts` | Warning | One more file in 07-04 |
| A5 | Phase 6 puts the fork's runtime agent definition where an edge or orchestrator can set `model` from a `ModelSnapshot` | Plan 07-05 | 07-05 changes shape. It is gated on Phase 6 anyway |
| A6 | The warning text and kind name in this file are acceptable to the maintainer | Warning | Text changes only |

## Open Questions

1. **D-RG7-02's order says "the session's provider, then a provider with a key, then a plain id".**
   - What we know: a model without a key cannot run, and D-RG7-03 turns such a model into a warning.
   - What's unclear: whether "the session's provider" should win even when it has no key. It always has a key in practice, because the session runs on it.
   - Recommendation: read "a provider with a key" as a filter applied first (step 6). The result is the same in every real case, and the rule never picks a model that cannot run.
2. **Exact id before the canonical name.**
   - What we know: `claude-haiku-4-5-20251001` and `claude-haiku-4-5` share a canonical name.
   - Recommendation: rank an exact id first (key b). It respects an author who pinned a date.
3. **Bedrock region.**
   - Recommendation: rank key (d) (same id prefix as the session model), else registry order, which puts `anthropic.` (no region) before the regional ids. Ask the maintainer only if a Bedrock user reports a wrong region.
4. **A user's pick, then a second typed start.**
   - What we know: D-RG7-04 says the return model stays the one from before the run.
   - What's unclear: whether the return model should become the user's pick.
   - Recommendation: keep the pre-run model, as D-RG7-04 says. A user who picks a model mid-run and then types another model skill gets the pre-run model back at the end. Record it as a named case in the docs.
5. **The fork plan depends on code that does not exist yet.**
   - Recommendation: plan 07-05 as a stub gated on Phase 6, or move it into Phase 6's last plan if Phase 6 is planned first.
6. **`default` as a value.**
   - What we know: Claude Code's `/model default` means the account default, but `canonicalModelName("default")` is undefined and `MODEL_MAP` has no entry.
   - Recommendation: warn, as for any word that is no model (D-RG7-03). Listed under Questionable decisions.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | everything | ✓ | v26.15.0 locally; CI runs Node 24 | none needed |
| Pi (`@earendil-works/pi-coding-agent`) | runtime, cucumber | ✓ | 1.9.1 | none |
| `@earendil-works/pi-ai` faux provider | harness | ✓ | 1.9.1 | none |
| `unshare` (user and network namespaces) | research probes only | ✓ (used) | | not needed by the phase |

**Missing dependencies with no fallback:** none.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | `node:test` (unit), cucumber-js through `scripts/cucumber.mjs` (behavioral) |
| Config file | `package.json` scripts; cucumber profiles `adapter` and `builtin` |
| Quick run command | `node --test test/domain/claude-model.test.ts` (one pair); `npm run test:coverage:direct:commit` through the commit hook |
| Full suite command | `npm run check` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| FMRUN-05 | The name rule per value and provider set | unit | `node --test test/domain/claude-model.test.ts` | ❌ Wave 1 |
| FMRUN-05 | `runSettingsOf` reads `model` | unit | `node --test test/domain/run-settings.test.ts` | ✅ (extend) |
| FMRUN-05 | Typed start switches; `start` does not; settle model-then-level; user pick kept; equal model skipped; heal | unit | `node --test test/orchestrators/run-settings/run-record.test.ts` | ✅ (extend) |
| FMRUN-05 | Entry with and without the model fields parses | unit | `node --test test/orchestrators/run-settings/run-entry.test.ts` | ✅ (extend) |
| FMRUN-05 | Own-switch marker | unit | `node --test test/shared/own-model-switch.test.ts` | ❌ Wave 1 |
| FMRUN-05 | Hooks skip own switch before `clearModelSwitch` | unit | `node --test test/bridges/hooks/model-switch.test.ts` | ✅ (extend) |
| FMRUN-05 | Typed skill and command run on the model and return | behavioral | `node scripts/cucumber.mjs --profile builtin features/skill/run-model.feature` [ASSUMED: exact CLI form; see the cucumber skill] | ❌ Wave 1 |
| FMRUN-05 | Crash heal, `/model` during the run | behavioral | same, `features/skill/run-model.feature` | ❌ Wave 2 |
| FMRUN-05 | No `PostModelSwitch` for own switches | behavioral | `features/hook/model-switch.feature` | ✅ (extend) |
| FMRUN-05 | Warning text and once per typed start | unit + behavioral + byte lock | `test/architecture/<new>-notify.test.ts`, scenario | ❌ Wave 2 |
| FMRUN-08 (part) | `model` not in the dropped list; map model staged | unit + behavioral | `test/domain/invocation-frontmatter.test.ts`, `features/skill/frontmatter.feature`, `features/slash-command/manifest-forms.feature` | ✅ (update) |

### Sampling Rate
- **Per task commit:** the touched pairs with `node --test`, plus the commit hook (`check:commit`).
- **Per wave merge:** `npm run check`.
- **Phase gate:** `npm run check` green before `/gsd-verify-work`.

### Wave 0 Gaps
- [ ] `features/lib/scripted-model/extension.ts`: the model in `ModelCall` and an optional second provider (part of 07-01 and 07-04, not a separate wave).
- [ ] `features/step_definitions/model.steps.ts`: "the model calls run on these models:" and "pi's model is {string}".
- [ ] `test/domain/claude-model.test.ts` and `test/shared/own-model-switch.test.ts` (new pairs).

## Security Domain

ASVS level 1; block on high.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no (Pi owns provider auth) | `getAvailable` / `hasConfiguredAuth` only; never read keys |
| V3 Session Management | no | |
| V4 Access Control | yes, lightly | Only a typed start switches. A plugin's skill that the model starts cannot switch (D-RG7-01) |
| V5 Input Validation | yes | Frontmatter `model` must be a string; no regex built from it; exact `find`. The session entry is validated by typebox, and only the last entry counts |
| V6 Cryptography | no | |
| V7 Error Handling and Logging | yes | `hookDebugLog` with the error class only; no plugin text in debug lines |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| A plugin skill picks an expensive model the user has a key for | Elevation (cost) | Accepted by D-RG7-01: the user typed the skill, and the docs name the cost. Only typed starts switch |
| A forged `claude-run-settings` entry makes the heal switch to another keyed model | Tampering | Same trust as the session file, which Pi already reads to restore the model. Validate with typebox, `find` exactly, require `hasConfiguredAuth`, and heal only when the current model equals the entry's target |
| Control characters or a very long value in the warning text | Spoofing (terminal output) | JSON-quote the value and cut it to a fixed length before it reaches `notify` |
| A model value that makes Pi call a network endpoint at resolve time | Information disclosure | The resolver reads the in-memory snapshot only (NFR-5). `pi.setModel`'s `checkAuth` may run a configured key command, which is the user's own setup and happens only for a model that is already available |

## Questionable decisions

These are items a reviewer may want to change. Each one is also listed in the final report.

1. D-RG7-02's "provider with a key" is applied as a filter, not as a rank key (Open Question 1).
2. Rank keys that the decision does not name: an exact id first, and the session's id prefix (Bedrock region). See Open Questions 2 and 3.
3. After the model return, the user's mid-run level is set again (Pi would otherwise replace it with the settings default). This goes beyond the D-RG7-04 text, but it follows its intent.
4. The marker holds the target model, not a boolean as D-RG7-05 says ("A flag"). Same purpose, narrower race.
5. The warning kind `skill-model-unavailable` and its text are a proposal.
6. `default` gets the warning (Open Question 6).
7. A compaction caused by a smaller-window skill model stays after the return, and a cache cold start follows each switch. Both are documented, not prevented.
8. The model's start paths of 05-05 must never switch. This constrains a plan of another phase that is not built yet.
9. An entry written by this version, read by an older version, heals nothing (safe direction).

## Sources

### Primary (HIGH confidence)
- `<PI>/core/agent-session.js` lines 1595-1604, 1799-1812, 2145-2178, 2310-2321, 2957-2961 (read this session); 489-560, 730-830 (read before compaction)
- `<PI>/core/model-registry.d.ts:27-44`; `<PI>/main.js:663-767`; `<PI-AI>/providers/faux.d.ts:38-79`
- Repository at `bcd469e5`: `orchestrators/run-settings/run-record.ts`, `run-entry.ts`, `domain/run-settings.ts`, `edge/run-settings.ts`, `bridges/agents/convert.ts`, `bridges/hooks/model-switch.ts`, `bridges/hooks/model-resume.ts`, `bridges/commands/staged-command.ts`, `domain/invocation-frontmatter.ts`, `domain/component-paths.ts`, `features/lib/scripted-model/extension.ts`, `docs/output-catalog.md`
- Sandbox probes (network namespace, tmpfs over `~/.pi` and `~/.claude`, `env -i`): `<SCRATCH>/07-research/rig/{ext.ts,drv.mjs,run.sh}`, runs `newsess` (switch at `message_start`, `/new` during the run) and `crash` (SIGKILL, `--continue`, heal at `session_start`)
- Catalog probes: `<SCRATCH>/07-research/{catalog.ts,perf.ts,win.ts,rule.ts,names.ts}` over `<PI-AI>` `MODELS`
- `07-UPSTREAM-PROBE.md` (Claude Code 2.1.348 and Pi 1.9.1 probes, taken as given)

### Secondary (MEDIUM confidence)
- `05-CONTEXT.md`, `05-05-PLAN.md` to `05-08-PLAN.md`, `06-CONTEXT.md`, `06-RESEARCH.md` (plans, not built code)

### Tertiary (LOW confidence)
- None.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH. No new package; versions read from `node_modules`.
- Architecture: MEDIUM-HIGH. Pi's mechanics are verified. The record design depends on Phase 5 code that is still changing.
- Pitfalls: HIGH for Pitfalls 1-5, 8, and 9 (read in source or probed). MEDIUM for Pitfall 6 (read in source, not probed).

**Research date:** 2026-12-16
**Valid until:** 2027-01-15, or until the Pi peer floor moves past 1.9.1.
