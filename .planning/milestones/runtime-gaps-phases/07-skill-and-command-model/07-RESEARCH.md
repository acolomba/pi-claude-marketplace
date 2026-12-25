# Phase 7: Skill and Command Model - Research

**Researched:** 2026-12-16
**Refreshed:** 2026-12-18 at `efc43ed0`
**Domain:** Pi 1.9.1 model switching from an extension; the Phase 5 run record as built; the Phase 6 fork runner as built; Claude model names in Pi's model catalog; pi-subagents 0.89.2 model resolution
**Confidence:** HIGH for the Pi mechanics, the name rule, and the code as built (read at `efc43ed0`). MEDIUM for the background fork lane, whose model path was read in pi-subagents' source but not run.

Path placeholders used below:

- `<REPO>`: the repository root.
- `<EXT>`: `<REPO>/extensions/pi-claude-marketplace`.
- `<PI>`: `<REPO>/node_modules/@earendil-works/pi-coding-agent/dist`.
- `<PI-AI>`: `<REPO>/node_modules/@earendil-works/pi-ai/dist`.
- `<PSA>`: `<REPO>/node_modules/.cache/optional-peers/node_modules/pi-subagents` (pi-subagents 0.89.2, the declared floor that the integration tests install).
- `<SCRATCH>`: the session scratchpad. It holds the probes of the first research under `07-research/`. The refresh ran no new probe.

The first research read the repository at `bcd469e5`. The refresh read every cited repository file again at `efc43ed0` (branch `features/runtime-gaps`, clean tree). Every `[VERIFIED: <EXT>/...]` and `[VERIFIED: <REPO>/...]` tag below refers to `efc43ed0`. Tags on `<PI>`, `<PI-AI>`, and the sandbox probes are from the first research; three of them were checked again (see "Refresh 2026-12-18").

## Refresh 2026-12-18

Since `bcd469e5`, Phase 5 plans 05-05 to 05-08, four Phase 5 review rounds, and all of Phase 6 (forked skills) were built. The refresh compared the research with the code at `efc43ed0`.

### What changed

| Section | What was wrong or unknown | What it says now |
|---------|---------------------------|------------------|
| User Constraints | Did not hold the rulings R1 to R8 | Copied again from 07-CONTEXT.md, R1 to R8 included |
| Q1 (order of level and model) | Line numbers of `bcd469e5`; the model's start paths were still a plan | Line numbers at `efc43ed0`. Both model paths call `record.start(settings, ctx.model)` (`edge/skill-read.ts:86-96`, `edge/command-tool.ts:124-135`). The registration order in `index.ts` is listed |
| The record | `start` was described before 05-05 | `start` is shared by the typed path and both model paths. The typed path needs its own entry. The effort clamp reads the model before the switch (new Pitfall 12) |
| Q3 (harness) | No fork harness | The waiting fork's child calls the same scripted player, so one call log shows the child's model. The real background child harness accepts one model only |
| Q4 (`model_select`) | Registration order was assumed | `index.ts` registers the hooks bridge (line 267) before the record's `model_select` handler (line 498). The bridge's `model_select` runs only where `PostModelSwitch` dispatches, so never in a pi-subagents child |
| Every use of `MODEL_MAP` and `--map-model` | File list from `bcd469e5`, `mapModel`'s caller unknown | Full list at `efc43ed0`, with `mapModel(raw.model, mapModelFlag)` at `convert.ts:939` and the fork's use of the mapped agent model |
| Install, info, docs | Pins listed with `effort` still in the lines | Every pin of `model` as a dropped field, with its line, after D-RG5-06 and D-RG6-07 |
| The warning | Proposed a new notification kind | The built code has a precedent: the fork's inline notice uses the existing `diagnostic` kind (`notifyDiagnostic`, severity `warning`). Reusing it needs no wire, schema, or catalog change. The file list for a new kind, as `fork-result` needed it, is kept for the maintainer's choice |
| A fork (new section) | Phase 6 was not built | Where the fork's agent definition is built, what pi-subagents accepts and how it resolves the model in each lane, where the frontmatter `model` is at each fork start point, the inline end, the plugin agent's own model, and how a scenario reads the child's model |
| Pitfalls 1, 8, 9 | Pitfall 1 described a plan; Pitfall 9 cited old lines | Rewritten against the built code. New Pitfalls 12 (effort clamp), 13 (a skill with only `model`), and 14 (a fork's model and pi-subagents' settings) |
| Architecture Patterns, Recommended Project Structure | Fork code unknown; warning helper in `shared/` | Fork files named; the warning is an edge helper over `notifyDiagnostic` |
| Recommended plan split | Gated on Phase 5 and Phase 6 | No gate is left. Six plans, one after another in one working tree, each with its files and the scenario that fails without it |
| Assumptions, Open Questions, Validation, Security, Questionable decisions, Sources, Metadata | Written for `bcd469e5` | Updated |

Spot check of three Pi claims (unchanged): `_emitModelSelect` returns for an equal model (`<PI>/core/agent-session.js:2145-2146`); `setModel` checks auth, then appends `model_change`, then sets the level (`agent-session.js:2161-2176`; the old range 2157-2178 includes its doc comment); the extension binding returns `false` without auth (`agent-session.js:2957-2961`: `setModel: async (model) => { if (!this._modelRuntime.hasConfiguredAuth(model.provider)) return false; await this.setModel(model); return true;`). All three hold at Pi 1.9.1.

### Rulings the built code puts in question

These are not resolved here. Each one needs the maintainer, or a recorded autonomous ruling, before the plan. The rulings R9 (item 1), R10 (item 2), and R11 (item 3) of `07-CONTEXT.md` now settle them, each with the recommended option. R12 settles the kind of the warning, and R13 the proof of a fork's model.

1. **D-RG7-06 "The main session's model does not change" against the inline end of a fork (D-RG6-05, D-RG6-06).** When pi-subagents does not answer, or the session is a pi-subagents child, or a typed start ends `refused`, the fork's body runs in the main session. On a typed start, that inline run goes through `record.expect(text, settings)` (`edge/skill-aliases.ts:230-233` through `inputResult`; `edge/command-invocation.ts:131-139`). Once `settings` carries `model`, a typed inline end would switch the session's model. D-RG6-05 says the inline body runs "like a skill with no `context`, with its D-RG5 settings".
   - Option A: an inline end behaves like the same start without a fork. A typed inline end switches the session model; a model-started inline end does not (R7).
   - Option B: an inline end never switches the model, because the skill asked for a fork.
   - Recommendation: Option A. D-RG6-05 already treats the inline run as a plain start with its settings, and the user typed the skill. D-RG7-06's sentence then covers a run in a child only.
2. **D-RG7-07 "`model` leaves the list of dropped fields" against a command map's `model`.** Staging never writes a map entry's `model` into the staged command: `stagedFrontmatter` returns `...source`, `description`, and `argument-hint` only (`bridges/commands/staged-command.ts:192-209`). Only the install line reads the map's `model`, through `frontmatterWithManifestModel` (`staged-command.ts:216-222, 316-320`). If the plan only removes `model` from the list, a command whose model comes from the map loses its warning and still runs on the session model, with no message.
   - Option A: stage the map's `model` over the source's, as D-CF3-03 merges the other map fields, and delete `frontmatterWithManifestModel`. A command that an earlier release installed runs without the map's model until `/claude:plugin reinstall` or `update`, as D-RG6-07 accepted for `forkCount`.
   - Option B: keep `model` in the dropped list for a map entry only.
   - Recommendation: Option A, with the earlier-install case named in the docs.
3. **D-RG7-05 "A flag in a small shared module" against the project rule of no module-level business state.** R5 already changed the flag into a mark that holds the target model. The wording "in a small shared module" can still be read as a module-level variable, which ARCHITECTURE.md's "Global state: None at the module level" rules out.
   - Option A: a factory in `shared/` (for example `createOwnModelSwitches()`), one object per extension load, made in `index.ts` and passed to the record and to the hooks bridge.
   - Option B: a module-level slot.
   - Recommendation: Option A. It also keeps unit tests independent of each other.

No ruling of D-RG7-01 to D-RG7-04 or R1 to R8 contradicts D-RG5-01 to D-RG5-07 or D-RG6-01 to D-RG6-07 as built. R7 is buildable: it needs a typed entry in the record that the model paths never reach (section "The record").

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
- A later typed start in the same run switches the model for the rest of the run. The return model stays the one from before the run (superseded by the amended D-RG7-04 in 07-CONTEXT.md (WR-06): the model to give back is the user's last pick during the run). Claude Code runs such a line as a turn of its own, which Pi cannot do: a named difference.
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

#### Rulings after the research (R1 to R8)

`07-RESEARCH.md` answers the questions above. Where a ruling and an earlier section differ, the ruling holds.

- **R1, the order of the rule** in D-RG7-02: only models with a key count. Then the session's provider, the exact id that the value gives, a plain id over a batch or fast id, the id prefix of the session's model (it keeps a Bedrock region), and Pi's own order. When only models without a key match, the warning says that the key is missing.
- **R2, the module** is `domain/claude-model.ts`, for the agents bridge and for Phases 6, 7, 12, and 13.
- **R3, a switch to the current model** is left out, because Pi resets the level for it.
- **R4, the level after the run.** The record reads the model and the level before it changes one of them. When the user changed only the level during the run, the session's model comes back and the user's level stays. When the user picked another model, neither changes. (Superseded by the amended R4 in 07-CONTEXT.md (CR-01): the level follows D-RG5-02.)
- **R5, the mark** of our own switch holds the target model and not a yes or no, so that a switch by the user at the same moment still runs its hooks.
- **R6, `default`** as a value names no model and gets the warning.
- **R7, a typed start only.** The paths that the model starts (plan 05-05) ignore `model`, and a test pins that.
- **R8, costs to document:** each switch starts with a cold prompt cache, and a model with a smaller context window can compact a long session. Phase 6 is built before this phase, so the fork's plan needs no gate.

### Claude's Discretion

07-CONTEXT.md has no "Claude's Discretion" section. The research makes recommendations only where a decision leaves a detail open: the module names, the entry field names, the warning text, the mark's shape, and the plan split.

### Deferred Ideas (OUT OF SCOPE)

- Agents keep `[1m]` on a full id, and Claude Code strips it. A one-line fix in the moved table, if the planner finds that it needs no other change.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| FMRUN-05 | A skill or command that the user types and whose frontmatter sets `model` runs on that model, by a recorded rule from Claude Code's model names to Pi models, and the session returns to its own model when the run ends. A skill that the model starts keeps the session model. Whether the extension's own switch fires `PostModelSwitch` is per discuss (D-RG7-01 to D-RG7-06) [VERIFIED: `<REPO>/.planning/REQUIREMENTS.md:79`] | The name rule (section "The name rule"); the record change and the session entry (section "The record"); the switch facts (section "What `pi.setModel` does"); the mark (Pattern 3); the warning (section "The warning"); the fork (section "A fork"); the harness (Q3, Validation Architecture) |
| FMRUN-08 (part) | Install no longer warns that a field is dropped when this milestone makes the extension honor it, and still warns for each field it does not honor (D-RG7-07, amends D-CF1-05) [VERIFIED: `<REPO>/.planning/REQUIREMENTS.md:82`] | Every pin of `dropped fields: ... model` (section "Install, info, docs"); the command map's `model` that staging does not write (Pitfall 9, questioned ruling 2) |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

These come from `<REPO>/AGENTS.md` and the files it includes (STACK.md, CONVENTIONS.md, ARCHITECTURE.md). They bind the planner as locked decisions do.

- **Upstream parity:** Claude Code's behavior is the default. A divergence needs a recorded decision ID or a Pi capability gap. D-RG7-03 (warn, not fail) and D-RG7-04 (a later typed start switches for the rest of the run) are such recorded divergences.
- **No Pi change and no request to pi-subagents** (D-RG-02, from the prompt). A companion gap is a named difference, at most a drafted BACKLOG entry. **No new npm package.**
- **Layering (fallow zones and ESLint BLOCK C):** `domain/` imports `shared/` only. `orchestrators/` may import `bridges/`, `domain/`, `persistence/`, `platform/`, and `shared/`. `edge/` may import orchestrators, domain, shared, and platform. One bridge kind may not import another kind. Pi types come only through `platform/pi-api.ts` (`pi-peer-chokepoint`).
- **Output:** user-visible text goes only through `shared/notification-dispatch.ts` (`notify-chokepoint`, IL-2). No `console.*`. The run-settings session entry uses `pi.appendEntry` with the existing disable line: `// eslint-disable-next-line no-restricted-syntax -- D-RG5-02: a session state entry, not an output; JOUT-01 covers the notification entries` [VERIFIED: `<EXT>/orchestrators/run-settings/run-record.ts:141-144`].
- **NFR-2:** no throw leaves a Pi event handler. Every new `await pi.setModel` call is wrapped in try/catch and logs through `hookDebugLog`.
- **NFR-5:** the new code uses no network. `ctx.modelRegistry` reads are in-memory snapshot reads.
- **Quality bar:** `npm run check` is green. Every source file has a test pair with 100% direct coverage. Cognitive complexity is at most 15 in both ESLint (`sonarjs`) and fallow. Exported functions declare return types. Imports are ordered and type imports come last.
- **Behavioral tests:** a change that a user can see ships with a cucumber scenario that fails without the change. Tests use a hermetic home and never touch the real `~/.pi/agent`.
- **Comments:** cite decision and requirement IDs (D-RG7-0x, FMRUN-05), never phase or plan numbers. No comment on trivial code.
- **GSD records:** every plan SUMMARY.md has a `## Threat Flags` section. When a decision amends a PROJECT.md constraint, add the ID to the constraint (D-RG7-07 amends D-CF1-05, which D-RG5-06 and D-RG6-07 already amend).
- **Git:** no commit to `main`; merge, never rebase. No `git add -A`; the maintainer edits the tree at the same time.
- **Debug log:** `hookDebugLog` redacts its lines itself. Log the error class, not the plugin's text.

## Summary

Pi 1.9.1 gives an extension everything this phase needs, and no Pi change is required. `pi.setModel(model)` switches the session model for the next request, even inside a run. It writes a `model_change` entry and never writes the user's settings. It returns `false` when the provider has no configured key, and it can still throw `No API key for <provider>/<id>`. Inside the call, Pi sets a new thinking level for the target model, then awaits every `model_select` handler in registration order. In `index.ts`, the hooks bridge registers its `model_select` handler before the run record does, so a mark that holds the target model, set before the call and cleared after it, keeps `PostModelSwitch` quiet for our own switches [VERIFIED: `<EXT>/index.ts:267-271, 498`; sandbox probes of the first research].

The name rule is a pure function in a new `domain/claude-model.ts` (R2). It takes a registry snapshot. Pi's catalog holds each current Claude model under 13 to 17 provider and id forms, and `canonicalModelName` folds all of them. A ranked filter over `ctx.modelRegistry.getAvailable()` gives one answer in about 5 to 13 ms.

The record change is the main work. At `efc43ed0`, `start(settings, model)` is synchronous, sets only the level, and is shared by three paths: the typed path (`expect`, then `messageStarted` or `runStarting`) and the two model paths (the skill read and `run_plugin_command`). R7 needs a typed entry that the model paths never reach. The handlers become async, and `settle` must get `ctx.model` and read the model and level before it changes either. The fork needs one more field in `childDefinition` (`orchestrators/fork/run-fork.ts:253-263`); pi-subagents 0.89.2 resolves an exact `provider/id` from the parent's available models in both lanes. The warning can reuse the `diagnostic` notice kind, as the fork's inline notice does.

**Primary recommendation:** Build a tracer first: `domain/claude-model.ts`, `model` in `RunSettings`, a typed switch at `message_start` with a return at `agent_settled`, a typed-only entry pinned by a test (R7), and the model of each call in the harness log. Prove it with one scenario: a typed skill with `model: haiku` runs on `faux/claude-haiku-5-5`, and the next prompt runs on `faux/faux-1`. Then the heal and the user cases, the mark, the warning, the fork, and install, in that order.

## Architectural Responsibility Map

The project is a Pi extension. Its tiers are its source layers.

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Claude alias table and the `[1m]` strip (`MODEL_MAP`) | `domain/claude-model.ts` (new, R2) | `bridges/agents/convert.ts` keeps `--map-model` and imports the table | Pure data that skills, forks, agents, and Phases 12 and 13 share |
| From a value and a registry snapshot to a Pi model or a reason | `domain/claude-model.ts` | none | Pure, no I/O, tested against a fixed table |
| Reading the registry (`ctx.model`, `getAll`, `getAvailable`) and warning | `edge/` (a new helper used by the skill alias, the command invocation, the skill read, and the command tool) | `shared/notification-dispatch.ts` (`notifyDiagnostic`) | Only the edge holds `ctx` at the start, and the edge already emits the fork's inline notice |
| Switch, return, and heal of the session model | `orchestrators/run-settings/run-record.ts` | `orchestrators/run-settings/run-entry.ts` (entry schema) | The record owns the level with the same lifecycle (D-RG7-04) |
| Marking our own switches | `shared/own-model-switch.ts` (new) | created in `index.ts`, passed to the record and the hooks bridge | Both an orchestrator and a bridge read it; only `shared/` is open to both |
| Keeping `PostModelSwitch` quiet | `bridges/hooks/model-switch.ts` | `bridges/hooks/event-router.ts` (the option) | The bridge owns the `model_select` handler |
| Fork model | `orchestrators/fork/run-fork.ts` (`childDefinition`) | `edge/fork-output.ts`, `edge/skill-read.ts`, `edge/command-tool.ts` resolve and warn | The runner builds the definition; it has no notify (orchestrators emit through the edge here) |
| `model` no longer a dropped field; map `model` staged | `domain/invocation-frontmatter.ts` | `bridges/commands/staged-command.ts` | D-RG7-07, questioned ruling 2 |

## Standard Stack

No new library.

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@earendil-works/pi-coding-agent` | 1.9.1 installed (peer `>=1.9.1`) | `pi.setModel`, `ctx.model`, `ctx.modelRegistry`, `model_select`, `session_start` | The host API [VERIFIED: `node -p` printed `1.9.1` for both Pi packages this session] |
| `@earendil-works/pi-ai` | 1.9.1 (dev, exact) | The catalog (probes only) and the faux provider of the harness | Already the harness provider [VERIFIED: `<PI-AI>/providers/faux.d.ts:38, 42`] |
| `pi-subagents` | 0.89.2 (optional peer floor) | Runtime agent `model` field and its resolution in both fork lanes | Already the fork runner's companion (D-RG6-03) [VERIFIED: `<PSA>/src/agents/runtime-agent-registry.js:183`] |
| `typebox` | existing | The session entry's new optional fields | `run-entry.ts` already uses it |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| none | | | |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| A ranked filter over `getAvailable()` | Pi's `resolveCliModel` or pi-subagents' fuzzy resolver | Both are fuzzy and do not know Claude Code's aliases. D-RG7-02 asks for a fixed rule |
| A mark object made in `index.ts` | A module-level variable | No module-level business state (questioned ruling 3); a yes-or-no mark also hides a user's switch (R5) |
| Reusing the `diagnostic` notice kind | A new raw kind such as `skill-model-unavailable` | A new kind touches 9 source and doc files and 9 tests (section "The warning"). The fork's inline notice set the precedent of `diagnostic` |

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

What is built at `efc43ed0` [VERIFIED: `<EXT>/orchestrators/run-settings/run-record.ts:148-163, 165-195, 199-214, 216-283`]:

- `createRunRecord(pi: Pick<ExtensionAPI, "appendEntry" | "getThinkingLevel" | "setThinkingLevel">, { env = process.env, child = false })`. Everything is synchronous.
- `openRecord(current)` (148-163) makes a record `{ restore: current, set: undefined, entered: false, limits: new Set(), agentLimitLost: false }`, or, when the current level differs from `open.set ?? open.restore`, takes the current level as the one to restore.
- `start(settings, model)` (165-195): `const current = pi.getThinkingLevel();`, then `openRecord(current)`, then the limits and `writeChildLimits`. It returns when `settings.effort === undefined || cannotThink(model)`. Then `const level = thinkingLevelAtOrBelow(model, settings.effort) ?? settings.effort;`, returns when `level === current`, appends `{ state: "open", restore: record.restore, set: level }`, sets `entered`, calls `pi.setThinkingLevel(level)`, reads `kept`, and appends again when `kept !== level`.
- `close()` (199-214): `clearChild()`; `if (record.set !== undefined && pi.getThinkingLevel() === record.set) { pi.setThinkingLevel(record.restore); }`; `if (record.entered) { append({ state: "closed" }); }`.
- The returned object (216-283): `expect: (text, settings) => { pending.push({ text, settings }); }`; `messageStarted` matches `text.startsWith(entry.text)` and calls `start(matched.settings, model)`; `start` is exported as is; `settle: () => { pending.length = 0; close(); }`; `runStarting(prompt, model)` calls `close()`, then `start(entry.settings, model)` for each unmatched pending start with the debug line `"before_agent_start opened a start that no user message matched"`; `modelSelected` returns when `record?.set === undefined`, else takes Pi's level as `set` and appends; `sessionStarted(branch)` heals the level of the last open entry and appends closed.

The callers of `start` [VERIFIED]:

| Path | Call | File |
|------|------|------|
| Typed skill | `record.expect(result.text, outcome.settings)` in `inputResult` | `<EXT>/edge/skill-aliases.ts:127-149` |
| Typed command | `record.expect(result.text, settings)` in `inline` | `<EXT>/edge/command-invocation.ts:131-139` |
| Model's skill read (D-RG5-05) | `record.start(settings, ctx.model)` in `started` | `<EXT>/edge/skill-read.ts:86-96` |
| Model's `run_plugin_command` (D-RG5-05) | `record.start(settings, model)` in `startRunSettings` | `<EXT>/edge/command-tool.ts:124-135` |

The handlers [VERIFIED: `<EXT>/edge/run-settings.ts:91-113, 131-180`]: `registerRunSettingsEarly` registers `session_start` (`record.sessionStarted(ctx.sessionManager.getBranch())`), `input`, and the early `tool_call` judge. `registerRunSettings` registers `message_start` (user messages only, `messageStarted(messageText(...), ctx.model)`), `agent_settled` (`settle()`, no `ctx` used), `before_agent_start` (`runStarting(event.messageType === "user" ? event.prompt : undefined, ctx.model)`), `model_select` (`modelSelected()`, lines 164-170), and the late `tool_call` judge. Every handler is synchronous and wrapped in try/catch with `logFailure`.

The registration order in `index.ts` [VERIFIED: `<EXT>/index.ts:178, 185-189, 198, 267-271, 476-504`]: `createRunRecord` (178), `createForkRunner(pi.events, { openLimits: runRecord.limits, hooks, binding })` (185-189), `registerRunSettingsEarly` (198), `await hooksHydration.registerHooksBridge(pi, { cwd, resolveTypedExpansion, isBackgroundRun })` (267-271), then `registerSkillAliases` (476), `registerForkOutput` (479), `registerCommandInvocation` (483), `registerSkillReadFill` (489), `registerCommandTool` (492), `registerRunSettings` (498), and `markForkBindingJudged()` when `child` (502-504).

Pi's order inside a switch [VERIFIED: `<PI>/core/agent-session.js:2157-2178`, spot-checked again]: `checkAuth`, else throw; `previousModel`; `_getThinkingLevelForModelSwitch(model)`; set the model; `appendModelChange`; `persist` only when asked; `setThinkingLevel(thinkingLevel)`; then `await this._emitModelSelect(model, previousModel, "set")`. The level rule [VERIFIED: `agent-session.js:2310-2321`]: the per-model setting, else the settings default, else the current level.

Answer: the new order at each point.

| Point | Today | With a model |
|-------|-------|--------------|
| Typed start (`messageStarted`, or `runStarting` for an unmatched pending start) | `start`: read the level, append open, set the level | A new typed entry (`typedStart`): read model M0 and level L0; when the target T differs from M0 (R3), append open `{restore: L0, set: L0, restoreModel: M0, model: T}`; mark T; `await pi.setModel(T)` in try/catch; clear the mark; read Pi's level L1; then the effort, clamped against T (Pitfall 12), measured against L1. With no effort, `set` = L1 and `entered` = true. Append again when the kept level differs |
| Model's start paths (skill read, `run_plugin_command`) | `start(settings, ctx.model)` | unchanged; `start` never reads `settings.model` (R7, Pitfall 1) |
| `settle`, and `runStarting`'s `close()` | read the level; restore it while it is `set` | `settle(ctx.model)`: first read the current model M and level L. When the record switched and M equals T: mark M0, `await pi.setModel(M0)`, clear; then `pi.setThinkingLevel(L === set ? restore : L)` (R4). When M differs from T (the user picked a model), change neither (superseded by the amended R4 in 07-CONTEXT.md (CR-01): the level follows D-RG5-02). Then append closed |
| `modelSelected` | takes Pi's level as `set` | the hooks bridge and the record both skip a marked switch. A user's switch keeps today's behavior and also marks the record "model left", so `settle` will not switch back |
| `sessionStarted` (heal) | level only | read the model and the level first. When the last open entry has `model` and the current model equals it, look up `restoreModel` with `ctx.modelRegistry.find` and `hasConfiguredAuth`, mark, `await pi.setModel`, clear. Then the level as in `settle`. Append closed |

`settle` must read the model first, because `pi.setModel` replaces the level. The `agent_settled` handler must pass `ctx.model`; `ExtensionAPI` has no `getModel`.

### Q2. Registry calls, their cost, and the id form in each provider

Unchanged from the first research. The registry facade is synchronous [VERIFIED: `<PI>/core/model-registry.d.ts:27-32`]: `getAll()`, `getAvailable()`, `find(provider, modelId)`, `hasConfiguredAuth(model)`. The snapshot is filled before `session_start` with no network. Filtering all 1,703 catalog models with `canonicalModelName` took 13.3, 8.2, then 4.7 ms [VERIFIED: `<SCRATCH>/07-research/perf.ts`]. `getAvailable()` is a subset. No cache is needed.

Providers that ship Claude ids: `amazon-bedrock anthropic cloudflare-ai-gateway github-copilot opencode opencode-go openrouter radius vercel-ai-gateway` [VERIFIED: perf.ts output].

| Provider | Id form | Example |
|----------|---------|---------|
| `anthropic` | dashed, sometimes dated | `claude-sonnet-5-5`, `claude-haiku-4-5-20251001` |
| `amazon-bedrock` | `anthropic.` with an optional region prefix (`au.`, `ca.`, `eu.`, `global.`, `jp.`, `us.`), older ones dated with `-v1:0` or `-v1` | `us.anthropic.claude-sonnet-5-5`, `global.anthropic.claude-opus-4-6-v1` |
| `openrouter` | `anthropic/` with a dotted version, plus `:batch` | `anthropic/claude-sonnet-5.5:batch` |
| `vercel-ai-gateway` | `anthropic/` with a dot, plus `-batch` and `-fast` | `anthropic/claude-opus-5.5-fast` |
| `github-copilot` | dotted | `claude-sonnet-5.5` |
| `cloudflare-ai-gateway`, `opencode`, `opencode-go`, `radius` | dashed | `claude-sonnet-5-5` |

Candidate counts: `claude-sonnet-5-5` 16, `claude-opus-5-5` 16, `claude-haiku-5-5` 17, `claude-fable-5-2` 13, `claude-sonnet-4-5` 9, `claude-opus-4-6` 12, `claude-3-5-haiku` 0. No catalog id contains `[1m]`. All 74 candidates of the 5-5 family, `fable-5-2`, and `opus-4-6` have `contextWindow` 1000000 [VERIFIED: `<SCRATCH>/07-research/win.ts`].

### Q3. The harness: two providers, one with no key, and the model of each call

What exists [VERIFIED: `<REPO>/features/lib/scripted-model/extension.ts:381-425, 430, 435-438, 447-468`]:

- One faux core, `createFauxCore(models === undefined ? {} : { models: [...models.definitions] })` (430), registered with `pi.registerProvider(faux.provider, { baseUrl: "http://localhost:0", apiKey: "scripted-model", api, streamSimple, models })` (447-468). Extra models come from `extra-models.json`.
- `playNextStep(messages, thinkingLevel)` (381-425) writes a `ModelCall` of `{ index, overflow, systemPrompt, tools, thinkingLevel, messages }` (389-396). It does not write the model.
- The player (435-438): `const player: FauxResponseFactory = (context, options) => { faux.appendResponses([player]); return playNextStep(context.messages, options?.reasoning ?? "off"); };`.
- The startup arguments are `SCRIPTED_MODEL_ARGUMENTS = ["--provider", "faux", "--model", "faux-1"]` [VERIFIED: `<REPO>/features/support/world.ts:137`].
- The faux factory's fourth argument is the model: `FauxResponseFactory = (context, options, state, model: Model<string>) => ...`, and the core takes `provider?: string` [VERIFIED: `<PI-AI>/providers/faux.d.ts:38, 42`].
- `model.steps.ts` has "the model calls run at these thinking levels:" (line 608) and "pi's thinking level is {string}", but no step for the model of each call and no "pi's model is" step [VERIFIED: `<REPO>/features/step_definitions/model.steps.ts`].

Recommended changes:

1. The player takes the fourth argument and logs `model: \`${model.provider}/${model.id}\`` in `ModelCall`. A new step "the model calls run on these models:" with columns `call | model`. Existing steps ignore the field.
2. A second provider file (for example `second-provider.json`) holds `{ provider, models, key: "literal" | "unset" }`. The extension registers a second core `createFauxCore({ provider, models })`. With `key: "unset"`, its `apiKey` names an unset variable, as probe pm1 did (`apiKey:"$PROBE_NO_SUCH_KEY_VAR"`). Pi then leaves that provider out of `getAvailable()`. Use names that are not real providers (`faux`, `faux-two`).
3. A step "pi's model is {string}" reads RPC `get_state` (`data.model.provider/id`), as "pi's thinking level is {string}" does.

The fork's child [VERIFIED: `<REPO>/features/skill/fork.feature:313-342`]: "A typed skill that forks with an effort runs its child at that thinking level" uses `pi runs with a scripted model that reasons and these companions: pi-subagents`, `background: false`, and "the model calls run at these thinking levels". The waiting fork's child runs in Pi's own process and calls the same scripted player, so the same log, with a model field, shows the child's model. This scenario is the template of the fork model scenario.

The background lane has two harnesses:

- The stand-in (`features/lib/subagent-launch-stand-in.ts`) answers a registration, a spawn (it logs `{agent, extensionBindings}` to `subagent-launch-stand-in.jsonl`), and a delegation (`Stand-in answer.`). It does not log the registered definition, so it cannot show the model today. Logging the definition's `model` at registration is a small harness change [VERIFIED: file read this session].
- The real background child (`features/lib/real-subagent-child.ts`) runs a scripted OpenAI-compatible provider with one model. It refuses a request for another model (line 508) and asserts that "every provider request named the scripted model" (lines 1150-1155). A model scenario there needs a second model in that harness. Recommendation: use the stand-in's registration log for the background lane, and the waiting lane for the end-to-end proof.

### Q4. Does `model_select` reach the hooks bridge inside `await pi.setModel`?

Yes, at every switch point. `_emitModelSelect` runs last inside `setModel` and is awaited. A switch to the current model fires no `model_select` [VERIFIED: `<PI>/core/agent-session.js:2145-2146`, spot-checked], but Pi still appends `model_change` and still resets the level (Pitfall 2). The sandbox showed `model_select` in the same millisecond as the call at `message_start`, `agent_settled`, and `session_start` [VERIFIED: sandbox probes `newsess` and `crash`].

The bridge's handler is registered before the record's (`index.ts:267` against `498`), so it runs first. The bridge subscribes at `event-router.ts:2078-2088` through `bindWithMode`, and only `dispatchesInCurrentSession("PostModelSwitch")` calls the handler, so a pi-subagents child runs none (D-PG3-08) [VERIFIED: `<EXT>/bridges/hooks/event-router.ts:2078-2088`]. The handler chain is `modelSelectHandlerFor` (`model-switch.ts:254`) → `startModelSwitchHooks` (267) → `startSwitchRun`, whose first statement is `runtime.clearModelSwitch();` (199) [VERIFIED: `<EXT>/bridges/hooks/model-switch.ts:192-199, 254, 267`]. The skip must come before `clearModelSwitch()`, or our switch erases the slot of a user's switch whose hooks are still pending. The only two `model_select` subscribers in the extension are `event-router.ts:2079` and `edge/run-settings.ts:164` [VERIFIED: git grep this session].

## The name rule

### Every use of `MODEL_MAP` and `--map-model`

The table and its helpers [VERIFIED: `<EXT>/bridges/agents/convert.ts:69-76, 79, 89, 275, 304-309, 319, 939`]:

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
```

`mapModel` (275) is called once, as `mapModel(raw.model, mapModelFlag)` (939). `aliasModel` is at 304-309 and `fullModelId` at 319.

Files that name `MODEL_MAP` or thread `--map-model` at `efc43ed0` (git grep this session):

- **Table:** `bridges/agents/convert.ts`; also quoted in `docs/research/parity-gaps/subagents.md`.
- **Flag threading, unchanged by this phase:** `bridges/agents/{convert,stage,types}.ts`, `edge/flag-catalog.ts`, `edge/handlers/plugin/{install,shared,update}.ts`, `orchestrators/plugin/{dependency-bindings,dependency-move,install-flow-cascade-context,install-flow-dependency-ledger,install-flow-ledger,install-flow-results,install-outcome,update-flow,update-preflight,update-swap}.ts`.
- **Tests:** `test/architecture/flag-catalog-drift.test.ts`, `test/bridges/agents/{convert,grant-forms,stage,types}.test.ts`, `test/edge/completions/provider.test.ts`, `test/edge/flag-catalog.test.ts`, `test/edge/handlers/plugin/{install,shared,update}.test.ts`, `test/edge/handlers/shared.test.ts`, `test/edge/register.test.ts`, `test/integration/{agents-adapter-grant-conformance,agents-builtin-grant-conformance,pi-subagents-child-launch-conformance,workflow-engine-agent-registry}.test.ts`, `test/orchestrators/plugin/{dependency-bindings,dependency-move,install-flow-cascade-context,install-flow-ledger,install-flow-planning}.test.ts`.
- **Features:** `features/agent/frontmatter.feature`, `features/plugin/usage-errors.feature`.
- **Docs:** `README.md`, `docs/competitive-analysis/pi-code-areas.md`, `docs/dependency-resolution.md`, `docs/mcp-compatibility.md`, `docs/output-catalog.md`, `docs/prd/parity-gaps-prd.md`, `docs/prd/pi-claude-marketplace-prd.md`, `docs/research/parity-gaps/{skills-commands,subagents,workflows}.md`, and review reports.

The fork also reads the mapped agent model: `resolveForkAgent` copies a plugin agent's generated frontmatter, `model` included, through `settingFields` (`domain/fork-agent.ts:170-181`), so a plugin agent fork runs on the `--map-model` value or `""` (inherit) today.

What moves to `domain/claude-model.ts`: `MODEL_MAP`, `LONG_CONTEXT_SUFFIX`, `aliasModel`, and `fullModelId`. `INHERIT_MODEL_VALUE` and `mapModel` stay in `convert.ts`, which imports the moved functions. Its behavior and tests do not change, except for the deferred `[1m]` fix.

The resolver lives in the same module:

```ts
// domain/claude-model.ts (recommended shape; names are suggestions)
export interface ModelRef { readonly provider: string; readonly id: string }
export interface ModelSnapshot {
  readonly session: ModelRef | undefined;     // ctx.model
  readonly all: readonly ModelRef[];          // ctx.modelRegistry.getAll()
  readonly available: readonly ModelRef[];    // ctx.modelRegistry.getAvailable()
}
export type ModelChoice =
  | { readonly kind: "none" }                         // absent, inherit, empty, not a string
  | { readonly kind: "model"; readonly model: ModelRef }
  | { readonly kind: "unavailable"; readonly reason: "unknown" | "no-key" };
export function resolveClaudeModel(raw: unknown, snapshot: ModelSnapshot): ModelChoice;
```

Rule (R1 order):

1. Not a string, empty, or `inherit` (any case) after trimming: `none`.
2. A value with `/`: split at the first `/`. If `all` has that exact `provider` and `id`, return it when `available` has it, else `unavailable/no-key`. Else go on, because `anthropic/claude-sonnet-5.5` is also an openrouter id.
3. Strip one trailing `[1m]`, any case.
4. Map the value: `MODEL_MAP` (lower case), else a `claude-` id that passes `fullModelId`. With neither (`default` included, R6): `unavailable/unknown`.
5. Candidates: the models in `all` whose `canonicalModelName(id)` equals `canonicalModelName(mapped)`. When that is undefined (a newer id), the models whose id, with dots between digits read as dashes, equals the mapped id.
6. No candidate: `unavailable/unknown`. No candidate in `available`: `unavailable/no-key` (R1: "only models with a key count").
7. Rank the available candidates: (a) the session's provider; (b) the exact mapped id; (c) an id that ends with the canonical name (plain over `:batch`, `-batch`, `-fast`, `-v1`, dated); (d) the session model's id prefix (Bedrock region); (e) registry order.

Results against Pi's real catalog are unchanged from the first research [VERIFIED: `<SCRATCH>/07-research/rule.ts`]:

| Value | A: only `anthropic` keyed; session `anthropic/claude-opus-4-6` | B: `openrouter` and `anthropic`; session on openrouter | C: only `openai` | D: `openai` and `vercel-ai-gateway` | E: only `amazon-bedrock`; session `us.anthropic.claude-opus-4-6-v1` |
|-------|------|------|------|------|------|
| `sonnet` | anthropic/claude-sonnet-5-5 | openrouter/anthropic/claude-sonnet-5.5 | warn | vercel-ai-gateway/anthropic/claude-sonnet-5.5 | amazon-bedrock/us.anthropic.claude-sonnet-5-5 |
| `Opus`, `best` | anthropic/claude-opus-5-5 | openrouter …/claude-opus-5.5 | warn | vercel …/claude-opus-5.5 | bedrock us.anthropic.claude-opus-5-5 |
| `haiku` | anthropic/claude-haiku-5-5 | openrouter …/claude-haiku-5.5 | warn | vercel …/claude-haiku-5.5 | bedrock us.anthropic.claude-haiku-5-5 |
| `sonnet[1m]`, `claude-opus-5-5[1m]` | as without `[1m]` | as without | warn | as without | as without |
| `inherit`, `""` | no switch | no switch | no switch | no switch | no switch |
| `default` | warn (unknown) | warn | warn | warn | warn |
| `claude-haiku-4-5-20251001` | anthropic/claude-haiku-4-5-20251001 | openrouter …/claude-haiku-4.5 | warn | vercel …/claude-haiku-4.5 | bedrock us.…-20251001-v1:0 |
| `claude-sonnet-4-5` | warn (no anthropic id) | openrouter …/claude-sonnet-4.5 | warn | vercel …/claude-sonnet-4.5 | bedrock us.anthropic.claude-sonnet-4-5-20250929-v1:0 |
| `claude-sonnet-9-9`, `gpt-5`, `banana`, `sonet` | warn (unknown) | warn | warn | warn | warn |
| `openai/gpt-5` | warn (no key) | warn (no key) | openai/gpt-5 | openai/gpt-5 | warn (no key) |
| `anthropic/claude-sonnet-5-5` | itself | itself | warn (no key) | warn (no key) | warn (no key) |

With two or more keyed providers and none of them the session's, registry order decides; that order is the catalog order in Pi 1.9.1 [ASSUMED for later versions]. `canonicalModelName` is pinned to Claude Code 2.1.346's 28 names (D-RG3-01).

## The record

### The change to `RunSettings`

`domain/run-settings.ts` at `efc43ed0` [VERIFIED: `<EXT>/domain/run-settings.ts:14-18, 44-54`]: `RunSettings { readonly effort: ClaudeEffort | undefined; readonly limits: readonly string[] }`, and `runSettingsOf` returns `effort === undefined && limits.length === 0 ? undefined : { effort, limits }`.

Change: add `readonly model: string | undefined` (the raw trimmed string, or `undefined` when absent or not a string). `runSettingsOf` returns settings when any of the three is set.

Callers of `runSettingsOf` [VERIFIED: git grep and reads this session]:

| Caller | Start point | What it must do with `model` |
|--------|-------------|------------------------------|
| `orchestrators/skill-invocation.ts:259` | typed skill (`invokeSkill`) | carry it |
| `orchestrators/command-invocation.ts:280` (`sendOutcome`) | typed command, and `run_plugin_command` | carry it; the tool path ignores it unless it forks |
| `orchestrators/skill-invocation.ts:572` (`stagedSkillFork`) | the model's read of a whole forking `SKILL.md` | carry it to the fork (D-RG7-06) |
| `orchestrators/skill-invocation.ts:582-600` (`stagedSkillSettings`) | the model's read of a non-forking `SKILL.md` | ignored by `start` (R7); see Pitfall 13 |

### The record's interface

Recommended:

- `expect(text, settings, target?)`: the edge resolves the model at `input` (only the edge has `ctx` there, and the warning belongs to that moment) and passes the `PiModel` target. A pending entry holds it.
- A private `typedStart(settings, target, current)`, called by `messageStarted` and by `runStarting` for an unmatched pending start. It is the only code that calls `setModel`.
- `start(settings, model)` stays for the model paths and never reads `settings.model` (R7). A unit test pins that `start` with `settings.model` set calls no `setModel`.
- `messageStarted`, `runStarting`, `settle`, and `sessionStarted` return a promise. `settle` takes `ctx.model`; `sessionStarted` takes a `ModelLookup` (`find`, `hasConfiguredAuth`), as `bridges/hooks/model-resume.ts:31-34` defines one [VERIFIED].
- `createRunRecord`'s `Pick<ExtensionAPI, ...>` gains `"setModel"`, and its options gain the mark.

### The session entry

At `efc43ed0` [VERIFIED: `<EXT>/orchestrators/run-settings/run-entry.ts:20, 22-30, 32-38, 56-64`]: `RUN_SETTINGS_ENTRY_TYPE = "claude-run-settings"`; `LEVEL` is the union of `"off"`, `"minimal"`, `"low"`, `"medium"`, `"high"`, `"xhigh"`, `"max"`; the open entry is `{ state: "open", restore: LEVEL, set: LEVEL }` and the closed one `{ state: "closed" }`, both with `additionalProperties: false`; `lastRunSettingsEntry` reads only the last entry of the type, and one that does not parse counts as none.

Recommended open entry: `{ state: "open", restore, set, restoreModel?: MODEL, model?: MODEL }` with `MODEL = Type.Object({ provider: Type.String(), id: Type.String() }, { additionalProperties: false })`, both `Type.Optional`. An older entry parses and heals the level only. A newer entry read by an older extension does not parse and heals nothing (Pitfall 11).

When the record appends:

- **Typed start with a model:** before `setModel`, append `{ state: "open", restore, set: <current level>, restoreModel, model }`. After the switch, append again with `set` = Pi's level (or the effort's level).
- **A second typed start with another model:** keep `restoreModel` from the first start (D-RG7-04) (superseded by the amended D-RG7-04 in 07-CONTEXT.md (WR-06): the model to give back is the user's last pick during the run). Append with the new `model`. A "model left" state from a user's pick is cleared.
- **A typed start with effort only, in a run whose record switched the model:** append as today, keeping both model fields.
- **Close:** `{ state: "closed" }`.

### The cases

| Case | What happens | Evidence |
|------|--------------|----------|
| Typed skill with `model: haiku`, no effort | Switch at `message_start`; the first request uses haiku. At `agent_settled` the model comes back, then the level | Probe `newsess` [VERIFIED: sandbox] |
| Second typed skill with another model in the same run | Switches again; the return model stays the first | D-RG7-04 |
| User's `/model` during the run | `model_select` without the mark; the record notes "model left" and takes Pi's level as `set`. At settle the model differs from T, so neither comes back (superseded by the amended R4 in 07-CONTEXT.md (CR-01): the level follows D-RG5-02) | D-RG7-04, R4; `modelSelected` [VERIFIED: run-record.ts:254-265] |
| User changes only the level during the run | At settle the model is still T: return the model, then set the user's level again (R4) | Pi's level rule [VERIFIED: agent-session.js:2310-2321] |
| Killed Pi during a switched run | The session file ends with `model_change` to T; `--continue` starts on it; the early `session_start` heal switches back | Probe `crash` [VERIFIED: sandbox]; the harness has `continue-after-crash` |
| `/new` during a switched run | `agent_settled` in the old session returns the model; the new session starts on the startup model | Probe `newsess` [VERIFIED: sandbox] |
| Heal and the hooks bridge's resume check | `registerRunSettingsEarly` (198) runs before the bridge (267), so the heal's `model_change` comes first, and its marked `model_select` runs no hook | `<EXT>/bridges/hooks/model-resume.ts` header [VERIFIED] |
| Heal when the restore model is gone or has no key | Debug line, no switch, level heal, append closed | NFR-2 |
| A typed fork that ends inline | Runs as a typed start without a fork: switches (questioned ruling 1, Option A) | `edge/skill-aliases.ts:230-233`, `edge/command-invocation.ts:131-139` [VERIFIED] |

### What `pi.setModel` does

Unchanged from the first research, with the line ranges spot-checked:

- **Session file:** one `model_change` per call and one `thinking_level_change` when the level changes. JSON mode shows them.
- **Settings:** none; the extension binding never passes `persist` [VERIFIED: agent-session.js:2957-2961].
- **Thinking level:** reset at every switch (Q1).
- **Missing key:** `false` with no change when the provider has no configured auth; a throw `No API key for <provider>/<id>` when `checkAuth` fails. Both mean "no switch": a debug line and the warning with reason `no-key`. `false` should not happen, because the resolver filters on `getAvailable()`.
- **Prompt cache:** each switch, and the return, starts cold on the new model (R8). Claude Code pays the same cost.
- **Context window and compaction:** a switch to a smaller window can compact the session before the skill's first request, and the compaction stays after the return (R8, Pitfall 6).
- **Equal model:** appends `model_change` and resets the level, but fires no `model_select` (R3, Pitfall 2).
- **Switch in `before_agent_start`:** Pi's comment says extension-driven model selection there decides the request [CITED: `<PI>/core/agent-session.js:1599-1600`]. Not probed.

## A fork (D-RG7-06)

### Where the fork's agent definition is built

`createForkRunner`'s `run(start, ctx)` (`orchestrators/fork/run-fork.ts:576-633`) resolves the agent with `resolveForkAgent(start.name, start.fork.agent, start)` (586), computes `thinking = forkThinking(start.settings?.effort)` (603), and builds the definition with `childDefinition(definition, thinking, ...)` for the background lane (606) and the waiting lane (627). `childDefinition` (253-263) spreads `thinking` and adds `subagentOnlyExtensions: [FORK_CHILD_ENTRY]` [VERIFIED: `<EXT>/orchestrators/fork/run-fork.ts:253-263, 576-633`]. The model belongs next to `thinking` there, spread last, so it wins over the agent's.

`ForkAgentDefinition` already has `readonly model?: string` (line 23) and `thinking?: string` (30) [VERIFIED: `<EXT>/domain/fork-agent.ts:23, 30`]. The built-in agents (`general-purpose`, `Explore`, `Plan`) set no model. A plugin agent copy takes the generated file's `model` through `settingFields` (170-181), which holds the `--map-model` value or `""`.

`ForkStart` is `{ name, task, fork, settings: RunSettings | undefined, sessionId, cwd, projectTrusted, mode, stop? }` [VERIFIED: run-fork.ts:104-120]. Recommended: add `model?: string`, the resolved `provider/id` from the edge. The runner does not resolve and does not warn: it has no notify, and the edge already notifies for the fork (`notifyForkInline`).

The registration goes over `RUNTIME_AGENT_REGISTER_CHANNEL = "pi-subagents:runtime-agent-register:v1"` with `registerRuntimeAgent(events, name, definition: object)` [VERIFIED: `<EXT>/platform/subagent-bus.ts:43, 162-185`]. `DelegationRequest` is `{ requestId, ownerRunId, nodeId, agent, task, cwd, thinking? }` (197-205), with no `model`, and `SpawnRequest` is `{ requestId, agent, task, extensionBindings }` (430-435). So the model travels only in the registered definition. No bus schema changes.

### What pi-subagents 0.89.2 accepts, and how it resolves the model

- **Registration:** `validateDefinition` accepts `model` as an optional string (`validateOptionalString`, line 183) and refuses `fallbackModels` (184-185). `toAgentConfig` copies `model` (292) [VERIFIED: `<PSA>/src/agents/runtime-agent-registry.js:149-243, 292`].
- **User settings:** `applyRuntimeAgentSettings` applies `subagents.defaultModel`, `defaultProvider`, `defaultThinking`, and `agentOverrides` to runtime agents; its doc says "A definition `model` still wins over `defaultModel`" [VERIFIED: `<PSA>/src/agents/agents.js:1454-1462`; `runtime-agent-registry.js:386-394`]. So today a fork with no model runs on the user's `subagents.defaultModel` when one is set. A per-fork name (`<claude>-fork-<8 chars>`, D-RG6-03) is not one a user's `agentOverrides` can name ahead of time [ASSUMED].
- **Waiting lane:** the structured delegation reaches `executeDelegated` (`<PSA>/src/runs/foreground/subagent-executor.js:8002-8022`, through `registerPromptTemplateDelegationBridge`, `src/extension/index.js:677-686`), which calls the single-run path. There, `availableModels = ctx.modelRegistry.getAvailable()`, `modelOrigin = resolveModelOrigin({ explicitModel: params.model, agentModel: agentConfig.model, parentModel })`, and `resolveEffectiveSubagentModel(params.model, agentConfig.model, parentModel, availableModels, agentConfig.modelProvider ?? currentProvider, { scope, source, knownProviders })` (3656-3673) [VERIFIED]. A definition model has origin `configured` (`model-resolution.js:357-366`) and resolves as source `inherited`. `resolveSubagentModelOverride` (326-349) matches an exact `fullId` first; an inherited model that does not resolve passes through unchecked (340-342). Only an explicit request model throws `Unknown subagent model` (273-280) [VERIFIED: `<PSA>/src/runs/shared/model-resolution.js`]. The in-process child then calls `pi.resolveCliModel({ cliModel: launch.model, modelRuntime })` and `createAgentSession({ model })` (`<PSA>/src/runs/shared/child-session.js:543-553`) [VERIFIED].
- **Background lane:** the single async run resolves `resolveSubagentModelOverride(params.modelOverride ?? agentConfig.model, ...)` and turns an error into `formatAsyncStartError` (`<PSA>/src/runs/background/async-execution.js:1747-1762`) [VERIFIED]. How the child process receives the model was not traced [ASSUMED: the same `provider/id`, which the child's own registry must hold, as it holds the parent's providers through the same settings].
- **Model verification:** the foreground run arms a check when `verifyModel = Boolean(candidate) && !options.modelOverrideFromParent` (`<PSA>/src/runs/foreground/execution.js:1899`), and `modelOverrideFromParent` is true only for origin `inherited`, so a definition model is checked. `formatSubagentModelVerificationError` passes when the reported model equals the expected `fullId`'s `id` (`model-resolution.js:10-32`) [VERIFIED]. The faux provider reports `model.id` (`<PI-AI>/providers/faux.js:198`), so a scripted child passes [VERIFIED: grep of the line this session].
- **Model scopes:** `resolveModelScopesForAgent` may warn or refuse a model outside a user's configured scope [VERIFIED: call at subagent-executor.js:3662; the scope rules were not read, ASSUMED].

### What happens when the model cannot run

Our resolver passes only a model from `getAvailable()`, so pi-subagents never sees a model without a key. An unknown or keyless value sets no `model` (D-RG7-06), and the edge shows the D-RG7-03 warning. The fork then runs on the agent's own model, or on `subagents.defaultModel`, or on the parent's model, as it does today.

### Where the frontmatter `model` is at each fork start point

| Start point | Who starts | Settings source | Where the edge can resolve |
|-------------|------------|-----------------|----------------------------|
| Typed skill | user | `invokeSkill` outcome `settings` (`skill-invocation.ts:259`) | `edge/skill-aliases.ts` before `runTypedFork` (238-257) |
| Typed command | user | `sendOutcome` (`command-invocation.ts:280`) | `edge/command-invocation.ts` before `runTypedFork` (146-163) |
| Whole `SKILL.md` read | model | `stagedSkillFork` (`skill-invocation.ts:572`) | `edge/skill-read.ts` `forkedRead` (130-167) |
| `run_plugin_command` | model | `sendOutcome` | `edge/command-tool.ts` `forked` (149-193) |

All four hold `ctx`. Recommended: one edge helper resolves once per start and warns once, and the result goes both into `ForkStart.model` and, for a typed start, into the inline callback, so an inline end does not resolve or warn a second time.

### The main session's record and an inline end

A fork that runs in a child starts no run setting in the main session: the typed fork path calls `forks.run`, not `record.expect` (D-RG6-04) [VERIFIED: `<EXT>/edge/fork-output.ts:132-178`]. `ForkEnd` has inline reasons `not-loaded` and `child`, and a typed `refused` end also runs inline with the child notice [VERIFIED: run-fork.ts; fork-output.ts:132-178]. The inline callbacks:

- Typed skill: `inline = () => inputResult(outcome, event, record, ...)`, which calls `record.expect` (`skill-aliases.ts:230-233`).
- Typed command: `inline` calls `record.expect(result.text, settings)` (`command-invocation.ts:131-139`).
- Model's read: `inlineRead(request, ctx)` then `notifyForkInline` (`skill-read.ts:150-158`); the read path calls `record.start`.
- Model's tool: `inline()` then `notifyForkInline` (`command-tool.ts:172-181`); the tool path calls `record.start`.

So a typed inline end switches the session model and a model-started one does not, unless the plan adds a special case. See questioned ruling 1.

### The plugin agent's own model against the skill's

Claude Code runs a fork on the skill's model over the agent's (07-UPSTREAM-PROBE). With the model spread last in `childDefinition`, the skill's `provider/id` replaces the plugin agent copy's `model`. With no skill model, the agent's mapped model stays, as today.

### How a scenario reads the model of the child's calls

The waiting fork's child calls the scripted player in the same process, so "the model calls run on these models:" shows it (template: `fork.feature:313-342`). The background lane's registration log of the stand-in, once it logs the definition, shows the registered `model`. Claude Code's fork model under RPC `spawn` is on 07-UPSTREAM-PROBE's "Not verified" list, so no scenario pins an upstream claim about it.

## The warning

### As built

The fork's inline notice is the closest precedent. `notifyForkInline` opens a command-origin run (`forkNoticeRun`, `fork-output.ts:74-84`) and calls `notifyDiagnostic(ctx, run, header, [line])` with the header `` `${what} ${subject.shown} ran in this session, not in a child.` `` (87-99) [VERIFIED: `<EXT>/edge/fork-output.ts:74-99`]. `notifyDiagnostic` emits the raw kind `diagnostic` and does nothing for an empty line list [VERIFIED: `<EXT>/shared/notification-dispatch.ts:392-403`]. Its severity is fixed: `diagnostic: "warning"` [VERIFIED: `<EXT>/shared/notification-resolve.ts:651`]. The notice has no `docs/output-catalog.md` section; `docs/skills-commands-compatibility.md:280` documents it. A scenario step reads it: "the turn reports this warning diagnostic:" with `header` and `line` rows [VERIFIED: `<REPO>/features/skill/fork.feature:70-72`].

### Recommendation

- **Where:** the edge helper of the fork section, at the typed start (at `input`) and at a model-started fork. Never at a model-started start that does not fork (R7: nothing to warn about).
- **How often:** once per start whose value resolves to `unavailable`. No session latch.
- **Kind:** `diagnostic` through `notifyDiagnostic`, run origin as `forkNoticeRun` builds it. No wire, schema, or catalog change. Document the text in `docs/skills-commands-compatibility.md` beside the fork notice.
- **Text (proposal, R1):**
  - header: `The skill /skill:demo-review runs on this session's model.` (`The command ...` for a command; the typed or Claude-form name as `shown` gives it)
  - line, unknown: `pi has no model named "banana".`
  - line, no key: `No provider with a key offers the model "opus".`
  - The value is the plugin author's text: JSON-quote it and cut it to 64 characters, as D-RG5-06 does for an effort value.

### If the maintainer wants a new kind instead

Plan 06-07 added `fork-result`. A new raw kind touches these files [VERIFIED: `git diff bcd469e5..efc43ed0` of the `fork-result` change, read this session]:

- `shared/notification-types.ts` (a surface interface and the `RawSurface` union member)
- `shared/notification-resolve.ts` (`RAW_SURFACE_SEVERITY` and the `resolveRawSurface` case)
- `shared/notification-grammar.ts` (`formatRawSurface` case)
- `shared/notification-json.ts` (`wireRawSurface` case)
- `shared/notification-wire.ts` (the payload and the `NOTIFICATION_PAYLOAD_SCHEMA` union member)
- `shared/notification-dispatch.ts` (`isRawOutcome` case and the `notify*` helper)
- `schema/claude-plugin.schema.json` (one `anyOf` entry)
- `docs/json-output.md` (a `####` section with a `<!-- fields: kind:... -->` block; the file now has 26 such kind sections, grep count)
- `docs/output-catalog.md` (a section with `<!-- catalog-state: ... -->`)
- Tests: `test/shared/notification-{types,resolve,grammar,json,wire,dispatch}.test.ts`, `test/architecture/wire-schema.test.ts`, `test/architecture/json-output-docs.test.ts`, `test/architecture/catalog-uat/catalog-wire.test.ts`.

## Install, `info`, docs

`UNHONORED_FIELDS` at `efc43ed0` holds `"model"`, `"hooks"`, and `"paths"`, with the comment `// Runs the invocation on another model; Pi keeps the session's model.` above `"model"` [VERIFIED: `<EXT>/domain/invocation-frontmatter.ts:14-21`]. `invocationFieldWarnings` builds `` `[${sourceName}] dropped fields: ...` `` at line 76, then the unknown effort line, then the unknown context line [VERIFIED: 69-95].

Every pin of `model` as a dropped field [VERIFIED: `git grep -n "dropped fields"` at `efc43ed0`]:

| Kind | File | Line(s) | What it pins |
|------|------|---------|--------------|
| Source | `<EXT>/domain/invocation-frontmatter.ts` | 15-16 | the comment and `"model",` |
| Source | `<EXT>/bridges/commands/staged-command.ts` | 211-222, 316-320 | `frontmatterWithManifestModel` and its one call; removed with questioned ruling 2, Option A |
| Unit test | `test/domain/invocation-frontmatter.test.ts` | 22, 37, 48, 53, 171, 198, 255 | `[greet] dropped fields: model, hooks`; `paths, hooks, model`; `model, paths`; `model`; `[review] dropped fields: model`; `[s] dropped fields: model` |
| Unit test | `test/bridges/commands/stage.test.ts` | 293, 875 | `[deploy] dropped fields: model`, `[acme-tools/lint] dropped fields: model` |
| Unit test | `test/bridges/commands/staged-command.test.ts` | 150, 398, 419, 445, 745, 765 | `model`, `model, paths`, `[build/web] ...: model`, `paths, model` |
| Unit test | `test/bridges/skills/stage.test.ts` | 1465, 1500, 1516 (titles at 1443, 1492, 1508, 1520, 1570) | `[review] dropped fields: model`, `[helper] dropped fields: model` |
| Scenario | `features/skill/frontmatter.feature` | 29 (scenario at 12), 99 (scenario at 76); check 104 | `[review] dropped fields: model`; `[audit] dropped fields: paths, hooks, model`; "A skill that sets only fields pi honors ..." may gain `model` |
| Scenario | `features/slash-command/frontmatter.feature` | 26, 81 | `[deploy] dropped fields: model`; `[audit] ...: paths, hooks, model` |
| Scenario | `features/slash-command/manifest-forms.feature` | 699-725 | "A command map entry's model is reported as a dropped field": `[alpha] dropped fields: model`. It becomes a run scenario |
| Doc | `docs/skills-commands-compatibility.md` | 92 | "`model`, `hooks`, and `paths` are dropped. ..." |
| Doc | `docs/research/parity-gaps/skills-commands.md` | 161 | the dropped row |
| Doc | `docs/prd/pi-claude-marketplace-prd.md` | 436 | CM-5, the general line format; check only |

`info`: no `info` line names skill frontmatter fields [ASSUMED: no `model` pin under `features/plugin/info*.feature`; not searched line by line].

## Architecture Patterns

### System Architecture Diagram

```text
 user types "/skill:demo-review x"  (or "/demo:deploy x")
        |
        v
 [input] edge/skill-aliases.ts | edge/command-invocation.ts
        |  orchestrators/{skill,command}-invocation -> runSettingsOf -> {effort, limits, model:"haiku"}, fork?
        |  edge helper: snapshot(ctx.model, getAll, getAvailable) -> domain/claude-model.ts resolveClaudeModel
        |        |-- none ---------> no target
        |        |-- unavailable --> notifyDiagnostic warning (D-RG7-03); effort still applies
        |        '-- model T
        |
        |-- fork? --yes--> forks.run({..., model: T}) --> run-fork.ts childDefinition {...agent, thinking, model: T}
        |                      |                              --> pi-subagents: exact provider/id from the parent's
        |                      |                                  getAvailable(); child runs on T; main model unchanged
        |                      '-- inline end --> inline() --> record.expect(...) (questioned ruling 1)
        |
        '-- no fork --> record.expect(text, settings, T)          (pending start)
                              |
                              v
 [message_start] edge/run-settings.ts (async) -> record.messageStarted -> typedStart:
        read M0, L0 -> append open {restore:L0, set:L0, restoreModel:M0, model:T}
        own.begin(T) -> await pi.setModel(T) ------------------------+
                                                                     | Pi: model_change, level by Pi's rule,
                                                                     | await model_select handlers in order:
                                                                     |   hooks bridge (index.ts:267): own(T) -> skip
                                                                     |   record (index.ts:498): own(T) -> skip
        own.end() <--------------------------------------------------+
        effort (clamped for T) ? set it : set := Pi's level -> append open again if changed
        |
 Pi's requests of the run use T   (user /model -> model_select unmarked -> record "model left")
        |
 [agent_settled] record.settle(ctx.model): read M1, L1 FIRST
        M1 == T ? own.begin(M0); await pi.setModel(M0); own.end(); level := (L1 == set ? restore : L1)
                : leave both
        append closed
 [crash instead] -> next session_start (early handler): heal from the last open entry, model first
```

The model paths (skill read, `run_plugin_command`) call `record.start(settings, ctx.model)` and never switch (R7).

### Recommended Project Structure

```text
extensions/pi-claude-marketplace/
├── domain/claude-model.ts                  # new: MODEL_MAP (moved), aliasModel, fullModelId, resolveClaudeModel
├── domain/run-settings.ts                  # + model
├── shared/own-model-switch.ts              # new: createOwnModelSwitches(): begin(model) / end() / isOwn(model)
├── orchestrators/run-settings/
│   ├── run-record.ts                       # typedStart; async messageStarted/runStarting/settle/sessionStarted
│   └── run-entry.ts                        # optional restoreModel/model
├── orchestrators/fork/run-fork.ts          # ForkStart.model; childDefinition spreads model last
├── edge/run-model.ts                       # new: snapshot + resolve + notifyDiagnostic warning (name a suggestion)
├── edge/run-settings.ts                    # async handlers; settle(ctx.model); heal lookup
├── edge/skill-aliases.ts, edge/command-invocation.ts   # resolve at the typed start; pass T to expect and to the fork
├── edge/skill-read.ts, edge/command-tool.ts            # resolve for a model-started fork only
├── bridges/hooks/model-switch.ts, event-router.ts      # skip own switches before clearModelSwitch
├── bridges/agents/convert.ts               # imports the moved table
├── bridges/commands/staged-command.ts      # stage the map's model; drop frontmatterWithManifestModel
├── domain/invocation-frontmatter.ts        # model leaves UNHONORED_FIELDS
└── index.ts                                # create the mark; pass it to the record and the bridge
features/
├── skill/run-model.feature                 # new
├── slash-command/run-model.feature         # new
├── skill/fork.feature, slash-command/fork.feature   # + fork model scenarios
├── hook/model-switch.feature               # + own switch runs no PostModelSwitch
├── skill/frontmatter.feature, slash-command/frontmatter.feature, slash-command/manifest-forms.feature  # updated pins
├── lib/scripted-model/extension.ts         # model in the call log; second provider
├── lib/subagent-launch-stand-in.ts         # log the registered definition's model
└── step_definitions/model.steps.ts         # "the model calls run on these models:", "pi's model is {string}"
```

### Pattern 1: Read everything, then change

Every place that may undo a switch reads the current model and level into locals before any `await`, then decides from those locals only (`settle`, `close` in `runStarting`, `sessionStarted`).

```ts
// Pattern only; field names are suggestions.
async function close(current: PiModel | undefined): Promise<void> {
  const record = open;
  open = undefined;
  clearChild();
  if (record === undefined) return;
  const level = pi.getThinkingLevel();
  if (record.model !== undefined && !record.modelLeft && sameModel(current, record.model) && record.restoreModel !== undefined) {
    await switchOwn(record.restoreModel);
    pi.setThinkingLevel(level === record.set ? record.restore : level);
  } else if (record.set !== undefined && level === record.set) {
    pi.setThinkingLevel(record.restore);
  }
  if (record.entered) append({ state: "closed" });
}
```

### Pattern 2: Only the typed path switches

`start(settings, model)` stays the model paths' entry and never reads `settings.model`. `typedStart` is private and reached only from `messageStarted` and `runStarting`. One unit test pins that `start` with `settings.model` set calls no `setModel` (R7).

### Pattern 3: Own-switch mark, injected

```ts
// shared/own-model-switch.ts (suggested)
export interface OwnModelSwitches {
  readonly begin: (model: { readonly provider: string; readonly id: string }) => void;
  readonly end: () => void;
  readonly isOwn: (model: { readonly provider: string; readonly id: string }) => boolean;
}
export function createOwnModelSwitches(): OwnModelSwitches { /* one slot holding the target */ }
```

`index.ts` makes one per extension load and passes it to `createRunRecord` and to `registerHooksBridge`. The bridge checks `isOwn(event.model)` in `modelSelectHandlerFor` before `startModelSwitchHooks` (R5).

### Pattern 4: Resolve once in the edge, warn through the chokepoint

The edge helper builds the snapshot, calls `resolveClaudeModel`, warns through `notifyDiagnostic`, and returns the target. The record and the fork runner never notify.

### Anti-Patterns to Avoid

- **Switching inside `start`:** it would switch on the model's own start paths (R7).
- **Calling `setModel` for the current model** (R3).
- **Fire-and-forget `setModel` in a sync handler:** the first request could go out before the switch.
- **Reading the level after the model return:** Pi has already replaced it.
- **Resolving the fork's model in the runner:** the runner cannot notify, and an inline end would resolve twice.
- **Passing a model that is not in `getAvailable()` to pi-subagents:** an inherited model that does not resolve passes through unchecked and fails later in the child.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Folding provider id forms to one name | A new regex | `canonicalModelName` (`domain/components/hooks/claude-model-names.ts`) | Pinned to Claude Code's table (D-RG3-01) |
| Knowing which providers have a key | Reading env vars or `auth.json` | `getAvailable()`, `hasConfiguredAuth` | Pi owns auth |
| The model to restore after a crash | A side file | The Phase 5 session entry | It already heals the level |
| The level Pi gives a model | A copy of `_getThinkingLevelForModelSwitch` | `pi.getThinkingLevel()` after `setModel` | Read the result |
| A fork's model | A second resolver, or a bus field | `resolveClaudeModel`, then the definition's `model` | pi-subagents already resolves an exact `provider/id` |
| A run-time warning | A new notification kind | `notifyDiagnostic` | The fork's inline notice uses it |

**Key insight:** Pi and pi-subagents already do the hard parts: auth, the level per model, session restore, cache handling, and child model resolution. The extension decides which model and when, and it reads Pi's state before every change.

## Common Pitfalls

### Pitfall 1: The model's start paths switch the model
**What goes wrong:** `edge/skill-read.ts:86-96` and `edge/command-tool.ts:124-135` call `record.start(settings, ctx.model)`. If `start` switches, a skill that the model starts changes the session model, against D-RG7-01 and R7.
**Why it happens:** `start` is shared by the typed path and both model paths at `efc43ed0`.
**How to avoid:** Pattern 2, a unit test in `test/orchestrators/run-settings/run-record.test.ts`, and a scenario: a skill that the model reads, with `model: haiku`, keeps the session model.
**Warning signs:** the call log shows the skill model after a `read` of a staged `SKILL.md`.

### Pitfall 2: A switch to the current model
**What goes wrong:** the level resets, a `model_change` is written, and no `model_select` fires.
**How to avoid:** compare provider and id with the current model and skip (R3).

### Pitfall 3: Sync handlers
**What goes wrong:** every handler of `edge/run-settings.ts` is synchronous today. An un-awaited `setModel` at `message_start` races the first request; at `session_start` it races the bridge's SessionStart and resume check.
**How to avoid:** make `message_start`, `before_agent_start`, `agent_settled`, and `session_start` async and await the record. Keep the try/catch and `logFailure`.

### Pitfall 4: Level restore after the model return
**How to avoid:** Pattern 1 (R4).

### Pitfall 5: The mark and a user's switch
**What goes wrong:** inside `setModel`, `checkAuth` is awaited before `model_select`. A user's `/model` in that gap runs its own `setModel`.
**How to avoid:** the mark holds our target (R5).

### Pitfall 6: Compaction on a smaller-window model
Nothing to build. Document it (R8). All Claude models in Pi 1.9.1 have a 1M window [VERIFIED: win.ts].

### Pitfall 7: Prompt cache cold start
Document it (R8).

### Pitfall 8: The heal and the hooks bridge's resume check
**What goes wrong:** the heal's `setModel` fires `model_select` (source `set`), which would run `PostModelSwitch` at startup.
**How to avoid:** the heal uses the mark. `registerRunSettingsEarly` stays at `index.ts:198`, before the bridge at 267, so the heal runs before the bridge's `session_start` handler and its resume check (`resumeModelSwitchFor`, `model-switch.ts:281`) reads the healed branch. The heal needs a `ModelLookup` from `ctx.modelRegistry`.

### Pitfall 9: The command map's `model` never reaches the staged command
**What goes wrong:** `stagedFrontmatter` returns `...source`, `description`, and `argument-hint` (`staged-command.ts:192-209`). The map's `model` reaches only the install line, through `frontmatterWithManifestModel` (216-222, called at 316-320). `command-invocation.ts` reads the staged file, so the map's model never runs.
**How to avoid:** stage the map's `model` over the source's (questioned ruling 2, Option A), and turn `manifest-forms.feature:699` into a run scenario.

### Pitfall 10: Bedrock region and dated ids
Rank keys (b) and (d) of R1. Unit test with a fixed table.

### Pitfall 11: The entry after a downgrade
An older extension reading a newer open entry heals nothing. Accepted (safe direction).

### Pitfall 12: The effort clamp reads the model before the switch
**What goes wrong:** `start` clamps with `cannotThink(model)` and `thinkingLevelAtOrBelow(model, settings.effort)`, where `model` is the `ctx.model` that `message_start` passed, which is the session's model before our switch (`run-record.ts:177-181`). It also compares with `current`, read before the switch (182).
**How to avoid:** `typedStart` clamps against the target model and compares with the level Pi set after the switch.
**Warning signs:** a skill with `model:` and `effort:` on a model that cannot think gets a level set anyway, or keeps Pi's reset level.

### Pitfall 13: A skill with only `model` on a model path
**What goes wrong:** once `runSettingsOf` returns settings for `model` alone, `stagedSkillSettings` and `run_plugin_command` pass settings where they passed `undefined`. `start` then opens a record with no limits and no effort.
**How to avoid:** `start` opens nothing for settings with no effort and no limits (or the model paths drop such settings). A unit test pins that a model-only skill read writes no entry and changes nothing.

### Pitfall 14: A fork's model and pi-subagents' own settings
**What goes wrong:** pi-subagents applies `subagents.defaultModel` and model scopes to runtime agents. A definition `model` wins over `defaultModel`, but a model scope may still warn or refuse.
**How to avoid:** set `model` only for a resolved, available `provider/id`. A refusal by a scope reaches the user as the fork's failure (D-RG6-05: a refused launch fails with the reason). Name it in the docs.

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

`PiModel` is `NonNullable<ExtensionContext["model"]>` in `platform/pi-api.ts:99` [VERIFIED].

### The fork definition

```ts
// orchestrators/fork/run-fork.ts (sketch of childDefinition with a model)
function childDefinition(definition: ForkAgentDefinition, thinking: ..., withEntry: boolean, model: string | undefined) {
  return {
    ...definition,
    ...thinking,
    ...(model !== undefined && { model }),        // the skill's provider/id beats the agent's (D-RG7-06)
    ...(withEntry && { subagentOnlyExtensions: [FORK_CHILD_ENTRY] }),
  };
}
```

The exact current body of `childDefinition` is at `run-fork.ts:253-263`; the sketch shows only where the model goes.

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `model` dropped with an install warning (D-CF1-05, D-RG5-06, D-RG6-07) | `model` honored for a typed start and a fork (D-RG7-01, D-RG7-06) | this phase | The warning line leaves many install outputs |
| `MODEL_MAP` private to the agents bridge | `domain/claude-model.ts` | this phase | Phases 12 and 13 reuse it |
| The run record restores the level only | The model, then the level | this phase | The session entry gains two optional fields |
| A fork's child runs on the agent's or the user's default model | On the skill's model when it can run | this phase | `childDefinition` gains `model` |

**Deprecated/outdated:** `frontmatterWithManifestModel` (Pitfall 9).

## Recommended plan split

No gate on Phase 5 or Phase 6 is left. The plans run one after another in one working tree. Each ships the scenario that fails without it. Shared files are named so that no two plans run at the same time.

| Plan | Wave | Files | Scenario that fails without it |
|------|------|-------|-------------------------------|
| **07-01 tracer** | 1 | `domain/claude-model.ts` (+ test, table of the name rule); `bridges/agents/convert.ts` (import the moved table); `domain/run-settings.ts` (+ `model`); `orchestrators/run-settings/run-record.ts` (`typedStart`, async `messageStarted`/`settle`, model then level, R3, R7 test, Pitfalls 12 and 13); `edge/run-settings.ts` (async handlers, `settle(ctx.model)`); `edge/skill-aliases.ts` (resolve at the typed start, pass T to `expect`; no warning yet); `features/lib/scripted-model/extension.ts` (model in `ModelCall`); `features/step_definitions/model.steps.ts` (new step); `features/skill/run-model.feature` (new) | A typed skill with `model: haiku` (extra model `claude-haiku-5-5`) runs its call on `faux/claude-haiku-5-5`, and the next prompt runs on `faux/faux-1`; a skill that the model reads with `model: haiku` keeps `faux/faux-1` |
| 07-02 | 2 | `run-record.ts` (user pick, user level, second typed start, `runStarting`, heal); `run-entry.ts` (optional fields); `edge/run-settings.ts` (heal lookup); `edge/command-invocation.ts` (typed command); `model.steps.ts` ("pi's model is {string}"); `features/skill/run-model.feature`; `features/slash-command/run-model.feature` (new) | Kill Pi in a switched run, `--continue`, and the next call runs on `faux/faux-1`; `/model` during the run keeps the user's model; a typed command with `model: haiku` runs on it |
| 07-03 | 3 | `shared/own-model-switch.ts` (+ test); `bridges/hooks/model-switch.ts`, `bridges/hooks/event-router.ts` (option, skip before `clearModelSwitch`); `run-record.ts` (`modelSelected` skips, switch marks); `index.ts` (make and pass the mark); `features/hook/model-switch.feature` | A typed skill with a model runs no `PostModelSwitch` hook on the switch or the return; a user's `/model` during the run still runs it |
| 07-04 | 4 | `edge/run-model.ts` (new helper + test: snapshot, resolve, `notifyDiagnostic`); `edge/skill-aliases.ts`, `edge/command-invocation.ts` (call it); `features/lib/scripted-model/extension.ts` (second provider, no key); `model.steps.ts`; `features/skill/run-model.feature` | `model: banana` warns and runs on `faux/faux-1` with its effort; a model that only the keyless `faux-two` offers warns that the key is missing |
| 07-05 | 5 | `orchestrators/fork/run-fork.ts` (`ForkStart.model`, `childDefinition`); `edge/fork-output.ts`, `edge/skill-aliases.ts`, `edge/command-invocation.ts`, `edge/skill-read.ts`, `edge/command-tool.ts` (resolve once, pass to the fork and to the inline callback); `features/lib/subagent-launch-stand-in.ts` (log the definition's model); `features/skill/fork.feature`, `features/slash-command/fork.feature` | A waiting typed fork with `model: haiku` and pi-subagents runs its child call on `faux/claude-haiku-5-5` while the next main prompt runs on `faux/faux-1`; a background fork registers its agent with that model (stand-in log); a model-started fork does the same; a typed inline end follows questioned ruling 1 |
| 07-06 | 6 | `domain/invocation-frontmatter.ts`; `bridges/commands/staged-command.ts` (stage the map's model, remove `frontmatterWithManifestModel`); every pin of the install table; `docs/skills-commands-compatibility.md` (line 92, cost, cache, compaction, the warning, the fork, the earlier-install case); `docs/research/claude-skill-model.md` (copy of 07-UPSTREAM-PROBE); `.planning/PROJECT.md` rows D-RG7-01 to D-RG7-07 (D-RG7-07 on D-CF1-05); BACKLOG SKILLMODEL-01 note | `frontmatter.feature` scenarios show no `model` in the dropped line; the manifest-map command runs on the map's model |

Files shared by more than one plan: `run-record.ts` (01, 02, 03), `edge/run-settings.ts` (01, 02), `edge/skill-aliases.ts` (01, 04, 05), `edge/command-invocation.ts` (02, 04, 05), `features/lib/scripted-model/extension.ts` (01, 04), `model.steps.ts` (01, 02, 04), `features/skill/run-model.feature` (01, 02, 04). Run the plans strictly in order.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Pi's provider order stays the catalog order in later Pi versions | Name rule | Another keyed provider wins. Low |
| A2 | A switch at `before_agent_start` reaches the first request (Pi's comment; not probed) | The switch | The `runStarting` path runs its first request on the session model. Add a 07-02 scenario |
| A3 | `info` shows no skill frontmatter fields | Install | A missed pin fails in CI |
| A4 | A background fork's child process receives the definition's `provider/id` and finds it in its own registry | A fork | The background child runs on another model or fails the launch; the stand-in scenario would not see it |
| A5 | A user's `agentOverrides` cannot name a per-fork runtime agent ahead of time | A fork | A user override could replace the skill's model |
| A6 | pi-subagents' model scopes refuse or warn only when a user configured a scope | Pitfall 14 | A default scope could refuse the skill's model |
| A7 | The warning text proposed here is acceptable to the maintainer | Warning | Text changes only |

## Open Questions

1. **Inline end of a typed fork.** See questioned ruling 1. Recommendation: Option A.
2. **The command map's `model`.** See questioned ruling 2. Recommendation: Option A.
3. **A user's pick, then a second typed start.** D-RG7-04 keeps the pre-run model as the return model (superseded by the amended D-RG7-04 in 07-CONTEXT.md (WR-06): the model to give back is the user's last pick during the run). Recommendation: keep it and name the case in the docs.
4. **The background lane's model in a real child.** The real child harness accepts one model. Recommendation: prove the background lane through the stand-in's registration log, and leave a real-child model run to the deferred human check list, not to a scenario.
5. **A fork with no skill model runs on `subagents.defaultModel` when set.** Phase 6 behavior, unchanged here. Recommendation: name it in the docs, no change.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | everything | ✓ | local v26; CI Node 24 | none needed |
| Pi (`@earendil-works/pi-coding-agent`) | runtime, cucumber | ✓ | 1.9.1 | none |
| `@earendil-works/pi-ai` faux provider | harness | ✓ | 1.9.1 | none |
| pi-subagents | fork scenarios | ✓ | 0.89.2 under `node_modules/.cache/optional-peers` (installed by `scripts/install-test-peers.mjs`) | none |

**Missing dependencies with no fallback:** none.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | `node:test` (unit), cucumber-js through `scripts/cucumber.mjs` (behavioral) |
| Config file | `package.json` scripts; cucumber profiles `adapter` and `builtin` |
| Quick run command | `node --test test/domain/claude-model.test.ts` (one pair); one scenario with `node scripts/cucumber.mjs --profile builtin <feature>:<line>` [ASSUMED: exact form; see the cucumber skill] |
| Full suite command | `npm run check` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| FMRUN-05 | The name rule per value and provider set | unit | `node --test test/domain/claude-model.test.ts` | ❌ 07-01 |
| FMRUN-05 | `runSettingsOf` reads `model` | unit | `node --test test/domain/run-settings.test.ts` | ✅ (extend) |
| FMRUN-05 | `typedStart` switches; `start` never does (R7); model-only settings change nothing on a model path; clamp against the target; settle model then level; user pick; equal model; heal | unit | `node --test test/orchestrators/run-settings/run-record.test.ts` | ✅ (extend) |
| FMRUN-05 | Entry with and without the model fields | unit | `node --test test/orchestrators/run-settings/run-entry.test.ts` | ✅ (extend) |
| FMRUN-05 | Async handlers pass `ctx.model` and the lookup | unit | `node --test test/edge/run-settings.test.ts` | ✅ (extend) |
| FMRUN-05 | Own-switch mark | unit | `node --test test/shared/own-model-switch.test.ts` | ❌ 07-03 |
| FMRUN-05 | Hooks skip own switch before `clearModelSwitch` | unit | `node --test test/bridges/hooks/model-switch.test.ts` | ✅ (extend) |
| FMRUN-05 | Edge resolves and warns once | unit | `node --test test/edge/run-model.test.ts`, `test/edge/skill-aliases.test.ts`, `test/edge/command-invocation.test.ts` | ❌ / ✅ (extend) |
| FMRUN-05 | Fork definition carries the model; the skill's beats the agent's | unit | `node --test test/orchestrators/fork/run-fork.test.ts`, `test/edge/skill-read.test.ts`, `test/edge/command-tool.test.ts`, `test/edge/fork-output.test.ts` | ✅ (extend) |
| FMRUN-05 | Typed skill and command run on the model and return; model's read keeps the session model | behavioral | `features/skill/run-model.feature`, `features/slash-command/run-model.feature` | ❌ 07-01, 07-02 |
| FMRUN-05 | Crash heal; `/model` during the run | behavioral | `features/skill/run-model.feature` | ❌ 07-02 |
| FMRUN-05 | No `PostModelSwitch` for own switches | behavioral | `features/hook/model-switch.feature` | ✅ (extend) |
| FMRUN-05 | Warning for an unknown value and a missing key | behavioral | `features/skill/run-model.feature` ("the turn reports this warning diagnostic:") | ❌ 07-04 |
| FMRUN-05 | Fork child on the skill's model | behavioral | `features/skill/fork.feature`, `features/slash-command/fork.feature` | ✅ (extend) |
| FMRUN-08 (part) | `model` not in the dropped list; map model staged and run | unit + behavioral | `test/domain/invocation-frontmatter.test.ts`, `test/bridges/commands/staged-command.test.ts`, `features/skill/frontmatter.feature`, `features/slash-command/manifest-forms.feature` | ✅ (update) |

### Sampling Rate
- **Per task commit:** the touched pairs with `node --test`, plus the commit hook (`check:commit`).
- **Per wave merge:** `npm run check`.
- **Phase gate:** `npm run check` green before `/gsd-verify-work`.

### Wave 0 Gaps
- [ ] `features/lib/scripted-model/extension.ts`: the model in `ModelCall` (07-01) and a second provider without a key (07-04).
- [ ] `features/step_definitions/model.steps.ts`: "the model calls run on these models:" (07-01) and "pi's model is {string}" (07-02).
- [ ] `features/lib/subagent-launch-stand-in.ts`: log the registered definition's `model` (07-05), with a step that reads it.
- [ ] New test pairs: `test/domain/claude-model.test.ts`, `test/shared/own-model-switch.test.ts`, `test/edge/run-model.test.ts`.

## Security Domain

ASVS level 1; block on high.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no (Pi owns provider auth) | `getAvailable` / `hasConfiguredAuth` only; never read keys |
| V3 Session Management | no | |
| V4 Access Control | yes, lightly | Only a typed start switches the session model (R7). A model-started fork sets the child's model only |
| V5 Input Validation | yes | Frontmatter `model` must be a string; no regex built from it; exact matches. The session entry is validated by typebox, and only the last entry counts |
| V6 Cryptography | no | |
| V7 Error Handling and Logging | yes | `hookDebugLog` with the error class only |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| A plugin skill picks an expensive model the user has a key for | Elevation (cost) | Accepted by D-RG7-01: the user typed the skill, and the docs name the cost. A model-started skill does not switch the session (R7). A model-started fork can run its child on that model (D-RG7-06), so the docs name that cost too |
| A forged `claude-run-settings` entry makes the heal switch to another keyed model | Tampering | Same trust as the session file. Validate with typebox, `find` exactly, require `hasConfiguredAuth`, and heal only when the current model equals the entry's target |
| Control characters or a long value in the warning | Spoofing (terminal) | JSON-quote and cut to 64 characters, as D-RG5-06 does |
| A model value that reaches a network endpoint at resolve time | Information disclosure | The resolver reads the in-memory snapshot (NFR-5). `checkAuth` may run a configured key command, which is the user's own setup |
| A fork definition's model text reaches pi-subagents unchecked | Tampering | Only a resolved `provider/id` from `getAvailable()` goes into the definition; a raw value never does |

## Questionable decisions

1. "Provider with a key" is a filter, not a rank key (R1 settled it).
2. Rank keys that D-RG7-02 does not name: the exact id, and the session's id prefix (R1 settled them).
3. After the model return, the user's mid-run level is set again (R4 settled it).
4. The mark holds the target model (R5); it is an injected object, not a module variable (questioned ruling 3).
5. The warning reuses the `diagnostic` notice kind with a proposed text, and has no catalog section, like the fork's inline notice.
6. `default` gets the warning (R6).
7. A compaction caused by a smaller-window model stays after the return, and each switch starts a cold cache; both are documented, not prevented (R8).
8. A typed fork that ends inline switches the session model (questioned ruling 1, Option A).
9. The command map's `model` is staged and runs; an earlier install needs a reinstall or update (questioned ruling 2, Option A).
10. An entry written by this version, read by an older one, heals nothing.
11. A fork with no skill model keeps running on the agent's model or on pi-subagents' `subagents.defaultModel`, as Phase 6 built it.
12. A background fork's model is proven only through the stand-in's registration log, not through a real child.

## Sources

### Primary (HIGH confidence)
- Repository at `efc43ed0`, read this session: `orchestrators/run-settings/run-record.ts`, `run-entry.ts`, `domain/run-settings.ts`, `edge/run-settings.ts`, `index.ts`, `edge/skill-aliases.ts`, `edge/command-invocation.ts`, `edge/skill-read.ts`, `edge/command-tool.ts`, `edge/fork-output.ts`, `orchestrators/fork/run-fork.ts`, `orchestrators/fork/plugin-agent.ts`, `domain/fork-agent.ts`, `domain/fork-plan.ts`, `platform/subagent-bus.ts`, `platform/pi-api.ts`, `orchestrators/skill-invocation.ts`, `orchestrators/command-invocation.ts`, `domain/invocation-frontmatter.ts`, `bridges/commands/staged-command.ts`, `bridges/agents/convert.ts`, `bridges/hooks/model-switch.ts`, `model-resume.ts`, `event-router.ts`, `shared/notification-{dispatch,resolve}.ts`, the `fork-result` diff, `features/lib/scripted-model/extension.ts`, `features/lib/subagent-launch-stand-in.ts`, `features/lib/real-subagent-child.ts`, `features/support/world.ts`, `features/step_definitions/model.steps.ts`, `features/skill/fork.feature`, `features/skill/frontmatter.feature`, `.planning/PROJECT.md` rows D-RG5-01 to D-RG6-07, `.planning/REQUIREMENTS.md`, `.planning/STATE.md`
- pi-subagents 0.89.2 (`<PSA>`): `src/agents/runtime-agent-registry.js`, `src/agents/agents.js`, `src/runs/shared/model-resolution.js`, `src/runs/foreground/subagent-executor.js`, `src/runs/foreground/execution.js`, `src/extension/index.js`, `src/runs/shared/child-session.js`, `src/runs/background/async-execution.js`, `src/runs/background/run-child-session.js`
- `<PI>/core/agent-session.js` lines 1595-1604, 2145-2178, 2310-2321, 2957-2961; `<PI>/core/model-registry.d.ts:27-44`; `<PI>/core/model-resolver.js:311-341`; `<PI-AI>/providers/faux.d.ts:38-79`, `faux.js:198`
- Sandbox probes of the first research: `<SCRATCH>/07-research/rig/{ext.ts,drv.mjs,run.sh}`, runs `newsess` and `crash`; catalog probes `<SCRATCH>/07-research/{catalog.ts,perf.ts,win.ts,rule.ts,names.ts}`
- `07-UPSTREAM-PROBE.md` (taken as given)

### Secondary (MEDIUM confidence)
- `06-CONTEXT.md` R2 and R5; Phase 5 and Phase 6 summaries as summarized in STATE.md

### Tertiary (LOW confidence)
- None.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH. No new package; versions read from `node_modules`.
- Architecture: HIGH for the main session (built code read at `efc43ed0`). MEDIUM for the background fork lane (read, not run).
- Pitfalls: HIGH for 1-5, 8, 9, 12, 13 (read in source or probed). MEDIUM for 6 and 14.

**Research date:** 2026-12-16
**Refreshed:** 2026-12-18 at `efc43ed0`
**Valid until:** 2027-01-15, or until the Pi peer floor moves past 1.9.1 or the pi-subagents floor moves past 0.89.2.
