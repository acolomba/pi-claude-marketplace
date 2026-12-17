# Phase 10: Skill Frontmatter Hooks - Research

**Researched:** 2026-12-16
**Domain:** Pi extension hooks runtime (session overlay of the routing table), skill start signals, session entries, install resolver
**Confidence:** HIGH for the code paths and Pi behavior (read this session); MEDIUM for the Claude Code rules that the probe did not run (limits, `once` on exit 2, exec form)

Paths: `<EXT>` is `extensions/pi-claude-marketplace/` read with `git show 9433a36e:<path>` (another agent edits the working tree). `<PI>` is `node_modules/@earendil-works/pi-coding-agent/dist/` (Pi 1.9.1). `<AGENT-CORE>` is `node_modules/@earendil-works/pi-agent-core/dist/`. `<claude-binary>` is the installed Claude Code 2.1.348 CLI; `<docs>` is the copy of `code.claude.com/docs/en/hooks.md` downloaded 2026-12-16 into the session scratch tree. `10-UPSTREAM-PROBE.md` is cited as `[probe §N]` and is not repeated here.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

The maintainer asked for an autonomous run, so the decision that the roadmap leaves to the maintainer is settled here and waits for their review.

#### Upstream evidence

- `10-UPSTREAM-PROBE.md`, Claude Code 2.1.348. One plan task adds it to `docs/research/`. No scenario pins an item of its "Not verified" list.

#### What starts them (D-RG10-01; FMRUN-06, amended)

- A typed skill: after the `UserPromptSubmit` and `UserPromptExpansion` hooks of the starting line, which do not see them.
- The model's read of the skill's staged `SKILL.md`. It is Pi's form of Claude Code's `Skill` call, as in D-RG5-05.
- **A command never registers hooks**, typed or started by the model. Claude Code ignores `hooks` in a command file. FMRUN-06 and the roadmap name `run_plugin_command`: both get an amendment, and install keeps naming `hooks` as a dropped field for a command.
- A fork registers none, in the child and in the main session. Nor does a skill that an agent preloads, nor any start inside a child. The active hooks do not run for a child's events.

#### How long (D-RG10-02)

- They stay for later prompts, over a compaction, and over `/reload`. A new session, a resume, a fork of the session, and the end of Pi remove them.
- `/reload` builds a new hooks runtime, so each start is written to the session file, and only a `session_start` with the reason `reload` reads it back. The skill's file is read again then. A plugin that is gone or disabled gives nothing back.
- A disable, an uninstall, or an update takes effect at `/reload`, as for the plugin's other hooks.

#### Which hooks (D-RG10-03)

- Every event that the extension admits, except those that Claude Code registers from a skill and never runs: `SessionStart`, `SubagentStart`, `SubagentStop`, and `Notification`. The hook types are those that the plugin's own hooks support at that time.
- `once: true` removes a hook after its first run that succeeds (the research settles what counts as success). A second start of the skill arms it again. `once` in a plugin's `hooks.json` does nothing, as today.
- The same skill started twice gives one copy. A command that also stands in the plugin's `hooks.json` runs once, by the existing rule of D-CF5-10. The plugin's own hooks come first.
- A command of a skill's hook gets `CLAUDE_PLUGIN_ROOT` and `CLAUDE_PROJECT_DIR`, and not `CLAUDE_PLUGIN_DATA`. One that names `${CLAUDE_PLUGIN_DATA}` is refused with Claude Code's text.
- Claude Code's limits: 1,024 hooks and 16,384 characters, as the research confirms them.
- The trust gate and the off switch of the plugin's other hooks apply unchanged.

#### Bad values (D-RG10-04)

- A `hooks` value that is not a mapping gives no hooks, and the skill still runs. An unknown event drops that entry. Install names both, in the words of the existing hook reasons.

#### Install (D-RG10-05; FMRUN-08 in part, amends D-CF1-05)

- `hooks` leaves the dropped list for a skill and stays for a command. A hook in a skill that this extension cannot run degrades the plugin as the same hook in `hooks.json` does (`--partial`, the `info` breakdown). The research checks that this fits the resolver.

### Claude's Discretion

None listed in CONTEXT.md. The four "Questions for the research" are answered below.

### Deferred Ideas (OUT OF SCOPE)

From the phase boundary: skills that no plugin owns; `PreSkillShellCommand` (backlog); any change to Pi (D-RG-02).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| FMRUN-06 | The `hooks` of a skill's frontmatter become active when the skill is invoked on a path the extension owns (typed, and the `run_plugin_command` tool) and stay active until the session ends or is replaced. `once: true` removes a hook after its first successful run. Claude Code's limits apply. **[decision]** | Start points (typed: `edge/skill-aliases.ts` input handler; model: `edge/skill-read.ts` tool_result), the overlay design, the session entry and `/reload` replay, the `once` outcome, the limits, and the install and resolver changes below. `run_plugin_command` runs commands only `[VERIFIED: <EXT>/edge/command-tool.ts:38 "const RUN_PLUGIN_COMMAND_TOOL = \"run_plugin_command\";"; <EXT>/orchestrators/command-invocation.ts:16]`, so the amendment of D-RG10-01 replaces it with the model's read of `SKILL.md`. |
</phase_requirements>

## Project Constraints (from CLAUDE.md / AGENTS.md)

- Upstream parity is the default; a divergence needs a decision ID or a Pi capability gap. Research upstream with `.agents/skills/claude-code-compat-research`.
- No change to Pi (D-RG-02). No new npm package.
- TypeScript strict, `exactOptionalPropertyTypes`; explicit return types on exports; cognitive complexity 15 in both ESLint and fallow; `maxCyclomatic` 20.
- Architecture zones (`.fallowrc.json`): `edge` may import `orchestrators`, `domain`, `shared`, `platform`; `orchestrators` may import every bridge, `domain`, `transaction`, `persistence`, `platform`, `shared`; `bridges-hooks` and `bridges-skills` may import only `domain`, `persistence`, `shared`, `platform`; `domain` only `shared`, `platform` `[VERIFIED: 9433a36e:.fallowrc.json boundaries]`. So a bridge never imports another bridge: skill-hook registration that reads a staged skill record (bridges-skills) and writes the routing overlay (bridges-hooks) belongs in `orchestrators/`.
- All disk writes atomic; containment through `assertPathInside` (NFR-10). Phase 10 writes no file at a start; it appends a Pi session entry.
- NFR-2: a throw never escapes a Pi event handler; NFR-5: no network in a start or a load.
- Output only through `shared/notification-dispatch.ts`; debug lines through `hookDebugLog` (OBS-01), which redacts paths.
- Every user-visible behavior ships with a cucumber scenario that fails without the change; unit tests pair one source file with one test file (100% direct coverage).
- Comments cite decision and requirement IDs, never phase or plan numbers.
- Decision rows go to `.planning/PROJECT.md`; an amended constraint gets the ID added.
- GSD records: `## Threat Flags` in every SUMMARY.md.
- Gates: `npm run check` at wave merges and the phase gate; `npm run check:commit` is the hook only.

## Summary

The phase adds one new thing to the hooks bridge: a per-session overlay of skill hooks that lives beside the plugin cache in `HooksRuntime` and is merged into the routing buckets on every rebuild. Every load fill (factory hydrate, project hydrate, install, uninstall, update, reconcile) ends with `rebuildRoutingTablesWith`, which today builds the buckets only from the plugin cache `[VERIFIED: <EXT>/bridges/hooks/event-router.ts:596-616]`. If the overlay is a second map that the same function flattens after the plugin entries, no fill can lose it, the epoch guard is untouched (the overlay changes no generation), and the existing D-CF5-10 dedupe (`hookDedupeKey` includes the plugin root) collapses a skill copy of a `hooks.json` command into one run.

Two findings change the plan beyond CONTEXT. First, install's SK-4 substitution runs over the whole staged `SKILL.md`, frontmatter included `[VERIFIED: <EXT>/bridges/skills/stage.ts:357 "content = substituteClaudeContent(content, skillVars, context.options);"]`, so the staged `hooks` node already has `${CLAUDE_PLUGIN_ROOT}`, `${CLAUDE_PLUGIN_DATA}`, `${CLAUDE_SKILL_DIR}`, `${CLAUDE_PROJECT_DIR}` (project scope), and `${user_config.*}` replaced. Claude Code puts no value into a skill hook's command `[probe §1]` and refuses `${CLAUDE_PLUGIN_DATA}`; neither is possible from the staged node. The start must read a raw copy that install stores in the skill record (a new optional record field). Second, a timed-out command hook settles as a plain `noop` with its failure dropped (`withoutTimeoutFailure`, `<EXT>/bridges/hooks/dispatch-exec.ts:263`), so "success" for `once` cannot be read from `HookExecResult`; the executor must report how the run ended.

D-RG10-05 (a skill hook the extension cannot run degrades the plugin) does fit the resolver, but only with a new resolver step that reads every skill's frontmatter: today the resolver reads `hooks/hooks.json` and the manifests, never a skill file, and skill discovery lives in `bridges/skills/discover.ts`, which `domain/` may not import. `list` and `info` classify every catalog plugin through the same resolver, so the step adds one file read per skill to each of those commands.

**Primary recommendation:** Build a tracer slice first: install writes the raw supported `hooks` of each skill into its record; a typed skill start resolves the plugin from `state.json`, flattens the record's hooks into the runtime overlay, and a `PreToolUse` hook of the skill runs on the next tool call. Then add the model's read, environment and dedupe origin, `once`, limits, the session entry with `/reload` replay, and the resolver and install changes, in that order.

## Answers to the research questions

### Q1. `once` success, the limits, and `/clear` beside `/new`

- **Success** = the hook ran to its end and did not block: a command hook that started, did not time out, exited 0, and returned no block decision `[CITED: <docs> hooks.md:453 "removes the hook after its first successful run. A run that fails, blocks with exit code 2, or times out leaves the hook in place"]`. The probe saw the removal line `Removing one-shot hook for event PreToolUse in skill 'probeplug:hsk'` after a run that exited 0 `[probe §1]`. Not settled: a JSON `decision: "block"` with exit 0, and `continue: false` (exit 0). The docs name only exit 2 for blocks. Recommendation: treat any `block` result and any `stop` result as "not success" (the hook stays), because each is a block in effect `[ASSUMED]`. An `async` or `asyncRewake` hook returns `noop` before the process ends `[VERIFIED: <EXT>/bridges/hooks/dispatch-exec.ts:165-183]`; recommendation: remove it once the spawn succeeded `[ASSUMED]`.
- **Where the result lies:** `HookExecResult` kinds are `noop` (optional `failure`), `block`, `mutate`, `stop` `[VERIFIED: <EXT>/bridges/hooks/exec-result.ts:83-119]`. A timeout yields `noop` without `failure` (`withoutTimeoutFailure`, dispatch-exec.ts:263-267, D-PG5-10), so the executor must add how the run ended (for example `ended: "succeeded" | "failed" | "timed-out"`) for `once` to read. Without that, a timed-out `once` hook would be removed.
- **Limits** `[CITED: <docs> hooks.md:742]`: "each source of skills has its own limit per session ... each plugin count as separate sources. The skills from one source can register at most 1,024 hooks. Those hooks' matchers can total at most 16,384 characters. A matcher with several hooks under it counts once for each hook." Totals "build up skill by skill". Past the limit the skill registers none and the debug log says `registers none of its hooks` `[CITED: hooks.md:747]`. The binary holds `' registers none of its hooks and grants no tools` and `the skills of one source hold at most` `[VERIFIED: <claude-binary> string constants]`. The numbers are not string constants, so they rest on the docs. Not probed. Count per plugin (scope, marketplace, plugin) per hooks runtime; replay at `/reload` recounts in entry order. A second start of the same skill replaces that skill's own share `[ASSUMED]` (the probe shows one copy after a second start, not the count).
- **`/clear` vs `/new`:** Claude Code removes skill hooks at `/clear` and `/resume` `[CITED: hooks.md:712]`. Pi's `/new`, `/resume`, and `/fork` tear the runtime down and build a new one, which reloads every extension with `moduleCache: false` `[VERIFIED: <PI>/core/agent-session-runtime.js:121-200; <PI>/main.js:663-700; <PI>/core/extensions/loader.js:509]`. So the in-memory overlay is gone after each of them with no code. `/new` is Pi's `/clear`. The one case that needs code is a later `/reload` in a resumed, forked, or `--continue`d session file that holds start entries from before: hence the boundary entry (Q3).

### Q2. The overlay

- **Where it joins:** add to `HooksRuntime` a second map, keyed `<scope>\0<marketplace>\0<plugin>\0<skill>`, whose values extend `CacheEntry` (scope, marketplace, pluginId, resolvedSource, config, ifPredicates, options) with the skill's identity and a start order `[VERIFIED: <EXT>/bridges/hooks/routing-state.ts:96-121]`. `rebuildRoutingTablesWith` flattens the plugin cache as now, then the overlay values in start order, with the same `flattenPluginIntoBuckets` (`event-router.ts:746-773`). That puts the plugin's own hooks first, as D-RG10-03 asks.
- **Apart from load fills:** the fills call `setParsedConfig` / `deleteParsedConfig` and then `rebuildRoutingTables`; `hydrateProjectScopeForCwdWith` deletes every key that starts with `project\0` from the plugin cache `[VERIFIED: event-router.ts:1275-1331]`. None of them touches a second map, so the overlay survives every fill and every rebuild. Only the routing ops that end a plugin (`removePluginConfigFromCache`, called by uninstall, disable, update, reset, install-disable-cascade `[VERIFIED: grep of <EXT>/orchestrators at 9433a36e]`) should also drop that plugin's overlay values; see the questionable decision on D-RG10-02.
- **Epoch guard:** `registerHooksBridgeWith` captures `advanceGeneration()` once per load, and `runHooks` drops outcomes when the generation changed during a run `[VERIFIED: event-router.ts:1742; dispatch.ts:262-272]`. The overlay advances no generation. A `once` removal after a run must use the same captured generation check (drop nothing for an outcome from an old generation).
- **Dedupe:** `dedupeHooks` keeps the first copy and replaces only `handlerDecl` from later copies: `hooks.set(key, first === undefined ? entry : { ...first, handlerDecl: entry.handlerDecl })` `[VERIFIED: dispatch.ts:228-237]`. The probe shows the deduped run has the skill's environment `[probe §1]`, so the merged entry must also take the later copy's origin field. For `once`, the merged entry must keep the list of every collapsed skill copy that set `once: true`, so a success removes those copies only (Claude Code's changelog: a skill's `once` hook no longer removes another skill's identical hook `[probe §1]`).
- **Environment:** `prepareHookEnv` spreads `process.env` and sets `CLAUDE_PROJECT_DIR`, `CLAUDE_PLUGIN_ROOT`, `CLAUDE_PLUGIN_DATA`, the option variables, and the session variables `[VERIFIED: <EXT>/bridges/hooks/hook-env.ts:101-141]`. For a skill entry, leave `CLAUDE_PLUGIN_DATA` out and also `delete` it, since an inherited `process.env` value would leak through. `planSpawn` fills `${CLAUDE_PLUGIN_ROOT}`, `${CLAUDE_PLUGIN_DATA}`, `${CLAUDE_PROJECT_DIR}` in an exec-form command and its `args` `[VERIFIED: <EXT>/bridges/hooks/spawn-helpers.ts:39-90]`; for a skill entry it throws Claude Code's refusal when the shell-form `command` or an exec-form field names `${CLAUDE_PLUGIN_DATA}`. The throw reaches `dispatchHookExec`'s catch and becomes `{ kind: "noop", failure: { kind: "run", error } }` with a debug line `[VERIFIED: dispatch-exec.ts:186-204]`, so it is a failed run (the `once` hook stays).

### Q3. The session entry

- **Shape** beside Phase 5's `claude-run-settings` entry (`RUN_SETTINGS_ENTRY_TYPE = "claude-run-settings"` `[VERIFIED: <EXT>/orchestrators/run-settings/run-entry.ts:20]`): a new `customType` such as `claude-skill-hooks` with a typebox union:
  - `{ state: "started", scope, marketplace, plugin, skill }`, where `skill` is the generated Pi skill name (the staged folder);
  - `{ state: "spent", scope, marketplace, plugin, skill, event, group, handler }` for a removed `once` hook, so a replay does not arm it again (the probe left this open; recommended);
  - `{ state: "boundary" }`.
  It holds no command, no path, and no hooks value.
- **Boundary:** at every `session_start` whose reason is not `reload` (`startup`, `new`, `resume`, `fork`), append a boundary only when the branch holds a `started` entry after the last boundary, so a fresh session writes nothing. Pi holds custom entries in memory until the session has a user or assistant message, then writes them all `[VERIFIED: <PI>/core/session-manager.js:823-843, 942-953]`. Replay at `reason: "reload"` reads `ctx.sessionManager.getBranch()` after the last boundary, validates each entry, re-reads each skill's staged record, applies the trust gate and the enabled check, applies the `spent` entries, and recounts the limits in order. Compaction keeps custom entries on the branch, as Phase 5 relies on.
- **A forged entry:** the session file is the user's own file. An entry that parses can only name a skill of a plugin that `state.json` records as installed, enabled, and owning that generated skill name; the hooks come from the staged record that install wrote, never from the entry. So a forged entry can at most turn on hooks of an installed plugin's skill without a start, which is code the user already installed and whose `hooks.json` already runs. A project skill in a project Pi does not trust registers nothing. Names go through `assertSafeName`, the staged path through `assertPathInside`. An entry that does not parse is skipped with a debug line.

### Q4. Order in a run

- Pi's parallel mode (the default) runs `prepareToolCall` (which raises `tool_call`, so `PreToolUse`) for every call of one assistant message in turn, then runs the calls, then emits the results `[VERIFIED: <AGENT-CORE>/agent-loop.js:370-450]`. A skill read and a `bash` call in the same message: the `bash` call's `PreToolUse` runs before the read's `tool_result`, so the skill's `PreToolUse` hook does not see it. In sequential mode (`config.toolExecution === "sequential"` or a tool with `executionMode: "sequential"`), the read finishes before the next call is prepared, and the hook does see it. This matches Phase 5's R13 for tool limits.
- The read's own `PostToolUse` runs before registration, because the hooks bridge's `tool_result` handler is registered before `registerSkillReadFill` `[VERIFIED: <EXT>/index.ts:228-232, 444]`. Claude Code starts skill hooks after the `Skill` result `[probe §2]`, so that matches.
- A typed start registers in the skill-aliases `input` handler, which `index.ts` registers after the hooks bridge (`index.ts:437`), so the starting line's `UserPromptSubmit` and `UserPromptExpansion` hooks have run and do not see the skill's hooks, as D-RG10-01 asks. A blocked prompt never reaches the alias handler, so nothing registers.

## Answers to the prompt's other questions

### Reading the field

- Pi's frontmatter reader is `yaml`'s `parse` over the block between `---` lines `[VERIFIED: <PI>/utils/frontmatter.js:1-25]`. Pi's skill loader reads only `description`, `name`, and `disable-model-invocation` `[VERIFIED: <PI>/core/skills.js:231-262]`, so a `hooks` key in a staged skill is ignored by Pi.
- The extension reads skill frontmatter once through `parseSkillSourceFrontmatter` (Pi's parser plus the SKFM-01 colon repair) `[VERIFIED: <EXT>/bridges/skills/source-frontmatter.ts:31-47]`. A nested `hooks` map parses as a nested object.
- Staging keeps every frontmatter key except a rewritten `name` (`rewrite-frontmatter.ts`), substitutes the whole file, then writes the record as one frontmatter line under the key `pi-claude-marketplace`: `RECORD_SCHEMA = Type.Object({ names: Type.Array(Type.String()), pluginRoot: Type.String(), pluginData: Type.String() })` `[VERIFIED: <EXT>/bridges/skills/skill-names.ts:41-47]`. The record holds no scope, marketplace, or plugin id; those come from `state.json` (`resources.skills` lists the generated names, read by `loadPluginNames` in `orchestrators/skill-alias-state.ts`).
- Keep the parsed value in the record: add an optional `hooks` field holding the supported subset of the source value (parsed from `parsed.frontmatter.hooks` before substitution), as the staged `hooks.json` holds the supported subset of the plugin's hooks (HSRC-05). A record without the field (an earlier install) registers nothing until `update` or `reinstall`; Phase 17's heal (HSRC-06) covers it.
- Validation: `parseHooksValue(value, "inline")` validates the event map without unwrapping; its reason reads `.<path>: <message>` and the caller puts the value's own name in front `[VERIFIED: <EXT>/domain/components/hooks.ts:186-206, 328-350]`. `partitionHooks` drops events outside the admitted list as `{ kind: "event", event }`, unsupported groups and handlers, and separates type mismatches `[VERIFIED: <EXT>/domain/components/hooks/partition.ts:190-209]`. The schema already lists `once` on a handler (`once: {}`) and notes "Claude Code honors `once` only for hooks in skill frontmatter, so a plugin hook keeps the field and the bridge ignores it" `[VERIFIED: <EXT>/domain/components/hooks/schema.ts:14-16, 53]`.

### The start points

| Start | Where | When hooks are live |
|-------|-------|---------------------|
| Typed `/skill:<name>` or alias | `edge/skill-aliases.ts` input handler, after `invokeBridgedSkill` succeeds `[VERIFIED: <EXT>/edge/skill-aliases.ts:226-264]` | From the first tool call of that prompt's run; after the line's `UserPromptSubmit`/`UserPromptExpansion` |
| Model reads the staged `SKILL.md` | `edge/skill-read.ts` `tool_result` → `fillSkillRead` `[VERIFIED: <EXT>/edge/skill-read.ts:50-89; <EXT>/orchestrators/skill-invocation.ts:398-446]` | From the next tool call prepared after that result (Q4) |
| A fork (Phase 6) | none | never |
| Any start in a pi-subagents child | none: check `isSubagentChild(process.env)` `[VERIFIED: <EXT>/platform/subagent-child.ts]` | never |

A foreground pi-subagents child runs in the parent's process "without the parent's extensions" `[VERIFIED: <EXT>/bridges/hooks/subagent-lifecycle.ts:3-7]`, so its events never reach the overlay. A background child is a separate process with `PI_SUBAGENT_CHILD=1`; its own load has no overlay, and its reads must register nothing. Phase 5's 05-05 plan adds `stagedSkillName`, `stagedSkillSettings`, and `skillReadPath` to `orchestrators/skill-invocation.ts`; the model-read start should reuse them once that plan lands.

### Life against Pi events

| Pi event | Overlay | Mechanism |
|----------|---------|-----------|
| Later prompts | stays | in-memory map |
| Compaction | stays | in-memory map; entries stay on the branch |
| `/reload` | rebuilt from entries | `session_shutdown reload`, new extension instance, `session_start reload` `[VERIFIED: <PI>/core/agent-session.js:3150-3186]` |
| `/new`, `/resume`, `/fork`, `--continue`, `--session`, `--fork` at startup | gone | new runtime; boundary entry for later reloads |
| End of Pi | gone | process end |
| Background child | none | separate process; no registration |

### Trust and substitution

- Trust: `hydrateProjectScopeForCwdWith` records trust from `ctx.isProjectTrusted()` and skips an untrusted project; `fillSkillRead` and `invokeBridgedSkill` already skip an untrusted project skill. The start reads `ctx.isProjectTrusted()` for a project skill and registers nothing without it.
- The off switch: a disabled plugin (`isRecordedButDisabled`) gives nothing, as hydrate skips it (`event-router.ts:1123-1170`).
- Variables: no text substitution in a shell-form command; `CLAUDE_PLUGIN_ROOT` and `CLAUDE_PROJECT_DIR` in the environment; `CLAUDE_SKILL_DIR` not set (`hookPathVars` leaves it unset already, `hook-env.ts:44-54`); exec form fills `${CLAUDE_PLUGIN_ROOT}` and `${CLAUDE_PROJECT_DIR}` only `[probe decision input g]`. `${user_config.KEY}` handling and `CLAUDE_PLUGIN_OPTION_*` for a skill hook were not probed; keep the plugin hook's behavior `[ASSUMED]`.
- Labels: notices name the event (`<event> hook error: ...`), and a failure names the hook's command and plugin `[VERIFIED: <EXT>/bridges/hooks/hook-labels.ts:170-250]`. A skill hook needs no new notice form. The `${CLAUDE_PLUGIN_DATA}` refusal text, from the probe's debug log: `Hook command references ${CLAUDE_PLUGIN_DATA} but only ${CLAUDE_PLUGIN_ROOT} is available for skill hooks (${CLAUDE_PLUGIN_DATA} is plugin-only).` `[probe §1; VERIFIED: <claude-binary> holds "} but only ${CLAUDE_PLUGIN_ROOT} is available for skill hooks (${CLAUDE_PLUGIN_DATA} is plugin-only)."]`.
- Debug lines: use category `hooks` (or a new `skill-hooks`) with the skill's Claude-form name and the reason, never the command (Phase 5's run-settings lines name only the event and error class).

### Install, info, docs

- `UNHONORED_FIELDS` is one list shared by skills and commands: `"disallowed-tools"`, `"model"`, `"effort"`, `"agent"`, `"context"`, `"background"`, `"hooks"`, `"paths"` `[VERIFIED: <EXT>/domain/invocation-frontmatter.ts:7-24]`, used by `bridges/skills/stage.ts:332` and `bridges/commands/staged-command.ts:306`. Phases 5, 6, and 7 also remove fields from it; split it by kind (skill list, command list) so `hooks` leaves only the skill list.
- Pins to change: `features/skill/frontmatter.feature:57` (`[audit] dropped fields: paths, hooks, background, context, agent, effort, model, disallowed-tools`); `test/domain/invocation-frontmatter.test.ts:22,37`; `docs/skills-commands-compatibility.md:92`; `docs/research/parity-gaps/skills-commands.md:161`. `features/slash-command/frontmatter.feature:57` keeps `hooks`. The docs row for `once` (D-CF5-17) in `docs/hooks-compatibility.md` (~595) and the dedupe row (~839) need a skill-hook note.
- Resolver fit (D-RG10-05): see Architecture Pattern 4.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Detect a typed or model start | edge (`skill-aliases.ts`, `skill-read.ts`) | orchestrators (`skill-invocation.ts`) | Edge already owns both Pi event handlers |
| Resolve the plugin and read the record's hooks | orchestrators (new `skill-hooks.ts`) | bridges-skills (record reader), persistence (`loadState`) | Crosses bridges-skills and bridges-hooks, which only orchestrators may join |
| Parse, filter, count limits | domain (new `skill-hooks.ts`) | domain/components/hooks | Pure rules over the parsed value |
| Hold and merge the overlay; dedupe; `once` removal | bridges-hooks (`runtime.ts`, `event-router.ts`, `dispatch.ts`) | — | Owner of the routing table |
| Skill hook environment and `${CLAUDE_PLUGIN_DATA}` refusal | bridges-hooks (`hook-env.ts`, `spawn-helpers.ts`) | — | Owner of spawn |
| Session entry and `/reload` replay | orchestrators (new entry module beside `run-settings/run-entry.ts`) | edge (session_start handler), index.ts wiring | Same pattern as Phase 5 |
| Degrade at install, `info` breakdown | domain (resolver step) | orchestrators/plugin/info.ts | The resolver is the one verdict for install, list, info |
| Store raw hooks at stage | bridges-skills (`stage.ts`, `skill-names.ts`) | — | Writer of the record |

## Standard Stack

No new dependency. Everything uses code in the repository.

| Component | Where | Use |
|-----------|-------|-----|
| `parseHooksValue(value, "inline")` | `<EXT>/domain/components/hooks.ts:328` | Validate a skill's `hooks` map |
| `partitionHooks` | `<EXT>/domain/components/hooks/partition.ts:190` | Drop unsupported events, groups, handlers |
| `compileIfPredicate` path of `parseHooksConfig` | `<EXT>/domain/components/hooks.ts:387-439` | Build `ifPredicates` (needs a variant over an already parsed value) |
| `flattenPluginIntoBuckets`, `rebuildRoutingTablesWith` | `<EXT>/bridges/hooks/event-router.ts:596-773` | Flatten overlay values into buckets |
| `dedupeHooks`, `hookDedupeKey` | `<EXT>/bridges/hooks/dispatch.ts:228`, `handler-router.ts:100` | One run per handler and plugin root |
| `pi.appendEntry`, `sessionManager.getBranch()` | Pi 1.9.1 | Session entries |
| `typebox` `Compile` | existing | Entry and record schemas |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Raw hooks in the record | Skip the `hooks` node during SK-4 substitution | No marker tells an old staged file from a new one, so an old install would register substituted values silently |
| Raw hooks in the record | Read the plugin's own `SKILL.md` at start | Breaks HSRC-05 (the load reads only staged copies) and needs the source skill path, which the record does not hold |
| Separate overlay map | Insert skill entries into the plugin cache | Every fill and hydrate would delete them |
| Session entries | `globalThis` keyed by session file | Survives `/reload` only within one process; not the Phase 5 pattern |

## Architecture Patterns

### System Architecture Diagram

```
typed line ──input──> [hooks bridge: UPS, UPE] ──> [skill-aliases: invokeBridgedSkill] ─┐
model read ──tool_result──> [hooks bridge: PostToolUse] ──> [skill-read: fillSkillRead] ─┤
                                                                                       v
                                          [orchestrators/skill-hooks: registerSkillHooks]
                                            | child? fork? untrusted? -> stop
                                            | state.json -> plugin (scope, mp, id, root, options, enabled)
                                            | staged record.hooks -> domain filter + limits
                                            v
              pi.appendEntry("claude-skill-hooks", started) + runtime overlay.set(key, value)
                                            v
                         rebuildRoutingTablesWith: plugin cache, then overlay (start order)
                                            v
 tool_call / input / settle ... -> compositeHandlerFor -> dedupeHooks (origin from last copy)
                                            v
              dispatchHookExec -> env without CLAUDE_PLUGIN_DATA, refusal -> result + ended
                                            v
                  once && succeeded -> overlay mark spent + appendEntry(spent) + rebuild

session_start(reload) -> replay entries after last boundary -> registerSkillHooks(each)
session_start(other)  -> append boundary if needed
removePluginConfigFromCache(plugin) -> also drop that plugin's overlay values
```

### Recommended Project Structure

```
extensions/pi-claude-marketplace/
├── domain/skill-hooks.ts                  # filter never-run events, count limits (pure)
├── domain/skill-hooks-resolution.ts       # resolver step: read skills' hooks, degrade
├── orchestrators/skill-hooks.ts           # registerSkillHooks: identity, record, overlay, entry
├── orchestrators/skill-hooks-entry.ts     # entry type, schema, boundary and replay reading
├── bridges/hooks/runtime.ts               # + overlay map, spent set
├── bridges/hooks/event-router.ts          # rebuild merges overlay; HooksRouting drops overlay
├── bridges/hooks/dispatch.ts              # dedupe origin; once removal after runHooks
├── bridges/hooks/hook-env.ts, spawn-helpers.ts  # skill env; refusal
├── bridges/skills/skill-names.ts, stage.ts      # record.hooks
└── edge/skill-aliases.ts, skill-read.ts, index.ts  # call sites, session_start wiring
```

### Pattern 1: Overlay value = CacheEntry plus origin

**What:** `SkillHooksValue extends CacheEntry { readonly skill: string; readonly order: number }`. `RoutingEntry` gets a field naming its skill origin (absent for a plugin hook). `pushGroupHandlers` copies it.
**Why a field:** the environment, the refusal, and `once` all branch on it. Note the project memory "optional-field silent-omission class": 190 test literals spell `declarationIndex:` across about 20 test files, so a required field is costly; an optional `skill?` whose absence means "plugin hook" keeps the old meaning, but every reader must handle both arms explicitly.

### Pattern 2: `once` after `runHooks`

**What:** after `runHooks` returns outcomes for the captured generation, for each outcome whose entry carries skill `once` copies and whose run `ended === "succeeded"` and kind is `noop` (no failure) or `mutate`: add each copy's spent key to the runtime's spent set, append a `spent` entry, and rebuild. `flattenPluginIntoBuckets` skips spent keys for overlay values. A new `started` for the skill clears its spent keys (re-arm).
**Where:** `runHooks` is the one chokepoint used by `collectBucketOutcomes` and `runAndFold` `[VERIFIED: dispatch.ts:262-330, 476-489]`; the settle Stop path uses `collectBucketOutcomes`.

### Pattern 3: Session entry beside Phase 5

**What:** a new module with `SKILL_HOOKS_ENTRY_TYPE`, a typebox union, and `skillStartsSinceBoundary(branch)`. Unlike `lastRunSettingsEntry`, which reads only the last entry, replay reads every entry after the last boundary in order.
**When:** `session_start`: reason `reload` → replay; any other reason → boundary if a `started` follows the last boundary. Register the handler after the hooks bridge in `index.ts`, so project trust and hydrate have run.

### Pattern 4: Resolver step for D-RG10-05

**What:** in `runStructuralStages` (`<EXT>/domain/plugin-resolver.ts:940-970`), after the hooks stage, a domain step enumerates the plugin's skill folders from `componentPaths.skills` (a `SKILL.md` at the element, or in each direct subfolder, no symlinks), reads each frontmatter with Pi's parser (move `parseSkillSourceFrontmatter` from `bridges/skills/` to `domain/` so both use one reader), runs `parseHooksValue(..., "inline")` and `partitionHooks`, ignores the four never-run events, and:
- adds each dropped entry to `droppedHooks` and `hooks` to `unsupported` → `partially-available`, `{unsupported hooks}`, `--partial` `[VERIFIED: <EXT>/domain/hooks-resolution.ts:79-109]`;
- adds a note or warning for a value that is not a map (no degrade; the skill still runs).
`info` shows dropped entries through `projectDroppedHookEntries` (`orchestrators/plugin/info.ts:745-770`), which reads `droppedHooks`.
**Caveats:** `discoverPluginSkills` (`bridges/skills/discover.ts:315`) also applies first-wins dedupe and D-CF2-03 shadowing; a light domain enumeration may read a skill that discovery drops. And `list`/`info` resolve every catalog plugin, so the step costs one read per skill per command.

### Anti-Patterns to Avoid

- **Reading hooks from the staged frontmatter node:** it is already substituted (Summary). Read `record.hooks`.
- **Inserting skill entries into `parsedConfigCache`:** a project hydrate deletes `project\0*` keys and a plugin fill replaces the key.
- **Using the skill record's `pluginRoot` as `resolvedSource`:** dedupe compares the root; take it from `state.json` exactly as hydrate does (`asAbsolutePluginRoot` of the record's resolved source), so a skill copy and a `hooks.json` copy produce the same key.
- **Taking `once` success from `result.kind === "noop"`:** a timeout looks the same.
- **Registering in a child:** check `isSubagentChild(process.env)` at the start; a Phase 6 fork's typed start goes elsewhere first.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Validate a hooks map | New schema | `parseHooksValue(value, "inline")` + `partitionHooks` | Same reasons and partition as `hooks.json` (D-RG2-01) |
| Flatten to routing entries | New flattener | `flattenPluginIntoBuckets` | Keeps `declarationIndex`, `if` keys, matcher rules |
| One run per handler | New dedupe | `dedupeHooks` / `hookDedupeKey` | D-CF5-10 already keys on plugin root |
| Session state across `/reload` | Files or globals | `pi.appendEntry` + `getBranch()` | Phase 5 pattern, Pi-owned persistence |
| Plugin identity of a staged skill | Parse paths | `loadState` `resources.skills` (as `loadPluginNames`) | One source of truth |

## Common Pitfalls

### Pitfall 1: Substituted hooks in the staged file
**What goes wrong:** the start reads `${CLAUDE_PLUGIN_DATA}` already replaced, so no refusal; `${user_config.*}` already filled (a sensitive option becomes the placeholder text).
**How to avoid:** store the raw supported value in `record.hooks` at stage time, from `parsed.frontmatter` before line 357.
**Warning signs:** a scenario with `${CLAUDE_PLUGIN_DATA}` in a skill hook runs the hook.

### Pitfall 2: Timeout looks like success
**What goes wrong:** a `once` hook that timed out is removed.
**How to avoid:** carry how the run ended from `dispatchHookExec` (and the other handler types) to `runHooks`.

### Pitfall 3: Dedupe keeps the plugin copy's origin
**What goes wrong:** a command in both `hooks.json` and the skill runs with `CLAUDE_PLUGIN_DATA`, contrary to the probe.
**How to avoid:** take the origin (and the `once` copy list) from the later copy in `dedupeHooks`.

### Pitfall 4: `/reload` arms spent `once` hooks again, or restores pre-resume starts
**How to avoid:** `spent` entries and the boundary entry.

### Pitfall 5: Plugin hooks change immediately, overlay does not
**What goes wrong:** after `uninstall` or `disable`, the plugin's own hooks stop at once (`removePluginConfigFromCache` + rebuild, `uninstall.ts:1181-1195`, `enable-disable.ts:1970-1985`), but its skill hooks keep running until `/reload`, possibly from a deleted plugin root.
**How to avoid:** `removePluginConfigFromCache` also drops the plugin's overlay values.

### Pitfall 6: Parallel batch
**What goes wrong:** a test expects the skill's `PreToolUse` on a call in the same message as the read.
**How to avoid:** scenarios put the guarded call in the next model message.

### Pitfall 7: Limits double count on a second start
**How to avoid:** key counts by skill within the plugin; a re-start replaces that skill's share.

### Pitfall 8: Two `input` handlers and the skill-aliases order
**What goes wrong:** registering the overlay before the bridge's UPS/UPE handlers would let the skill see its own starting line.
**How to avoid:** keep registration in `skill-aliases.ts`, which `index.ts` registers after the bridge; a unit test pins the order in `index.ts`.

## Code Examples

### Dedupe that keeps the later copy's origin (shape only)

```typescript
// Source: <EXT>/bridges/hooks/dispatch.ts:228-237 (current), adapted
const merged: RoutingEntry =
  first === undefined
    ? entry
    : { ...first, handlerDecl: entry.handlerDecl, skill: entry.skill /* + once copies */ };
```

### Entry union (shape only, names are proposals)

```typescript
// Pattern of <EXT>/orchestrators/run-settings/run-entry.ts
const STARTED = Type.Object({
  state: Type.Literal("started"),
  scope: Type.Union([Type.Literal("user"), Type.Literal("project")]),
  marketplace: Type.String(),
  plugin: Type.String(),
  skill: Type.String(),
});
```

## Recommended Plan Split

Plans that edit `runtime.ts`, `event-router.ts`, or `dispatch.ts` run in sequence; the rest may run beside them.

| Plan | Wave | Content | Main files |
|------|------|---------|-----------|
| 01 tracer | 1 | `record.hooks` written at stage (raw supported subset); overlay map + rebuild merge; `registerSkillHooks` for a typed start (state lookup, trust, child check); one scenario: a typed skill's `PreToolUse` hook runs on the next call and not on the starting line | `skill-names.ts`, `stage.ts`, `runtime.ts`, `event-router.ts`, `orchestrators/skill-hooks.ts`, `skill-aliases.ts` |
| 02 model start | 2 | Read start through `fillSkillRead`; fork and child skip; same-message call not covered; command never registers | `skill-read.ts`, `skill-invocation.ts`, `orchestrators/skill-hooks.ts` |
| 03 install and resolver | 2 | Split `UNHONORED_FIELDS`; resolver step; `--partial`; `info`; non-map warning; feature pins | `invocation-frontmatter.ts`, `domain/skill-hooks-resolution.ts`, `plugin-resolver.ts`, `info.ts`, features |
| 04 env and dedupe | 3 | No `CLAUDE_PLUGIN_DATA`; refusal; exec form; dedupe origin from the later copy; plugin first | `hook-env.ts`, `spawn-helpers.ts`, `dispatch.ts` |
| 05 `once` and limits | 4 | Run end outcome; spent set; re-arm; limits with the debug line | `exec-result.ts`, `dispatch-exec.ts`, `dispatch.ts`, `domain/skill-hooks.ts` |
| 06 lifetime | 5 | Session entry, boundary, `/reload` replay, `spent` entries, overlay drop in `removePluginConfigFromCache`; compaction, reload, new, fork scenarios | `orchestrators/skill-hooks-entry.ts`, `index.ts`, `event-router.ts` |
| 07 records | 6 | `docs/research/` copy of the probe; D-RG10-01..05 rows and the D-CF1-05 amendment in PROJECT.md; FMRUN-06 and ROADMAP amendment; `docs/hooks-compatibility.md`, `docs/skills-commands-compatibility.md`; codebase maps | docs, `.planning/` |

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `hooks` listed as dropped for skills and commands (D-CF1-05) | Dropped for commands only | This phase (D-RG10-05) | Feature and unit pins change |
| `once` ignored everywhere (D-CF5-17) | Honored for skill hooks only | This phase | Docs row changes |
| ROADMAP "typed + `run_plugin_command`" | Typed + model read of `SKILL.md` | D-RG10-01 | FMRUN-06 and ROADMAP amendment |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | A JSON block or `continue: false` with exit 0 is not a success for `once` | Q1 | A `once` hook stays one run longer or is removed early |
| A2 | An async `once` hook is removed once spawned | Q1 | It runs again |
| A3 | A second start of a skill replaces its share of the limits | Q1, Pitfall 7 | A plugin hits the limit sooner than in Claude Code |
| A4 | Limits count every handler of the admitted events in the value, the four never-run events included | Q1 | Counts differ from Claude Code at the edge |
| A5 | `${user_config.KEY}` and `CLAUDE_PLUGIN_OPTION_*` behave for skill hooks as for plugin hooks | Trust and substitution | An option leaks or is missing in a skill hook |
| A6 | The `${CLAUDE_PLUGIN_DATA}` refusal shows as the normal run-failure notice; Claude Code showed it only in the debug log under `-p` | Q2 | A notice Claude Code would not show |
| A7 | Pi runs one extension's handlers of one event in registration order and awaits each | Q4 | UPS could see the skill's hooks |

## Open Questions

1. **Disable, uninstall, update during a session (D-RG10-02 wording).**
   - Known: plugin hooks change immediately at those commands, not at `/reload` (Pitfall 5).
   - Recommendation: drop the plugin's overlay values in `removePluginConfigFromCache`, so skill hooks follow the plugin's hooks; `/reload` replays from entries and re-reads the new staged file. Record the reading of "as for the plugin's other hooks" in the decision row.
2. **Records written before this phase** have no `hooks` field. Recommendation: register nothing for them (debug line) and leave the heal to Phase 17 (HSRC-06).
3. **`once` across `/reload`.** Recommendation: the `spent` entry (cheap); otherwise record the gap.
4. **Resolver enumeration vs discovery.** Recommendation: move the pure part of skill enumeration and `parseSkillSourceFrontmatter` to `domain/`, so the resolver and discovery agree; if too large, accept that a shadowed or duplicate skill may degrade the plugin and record it.
5. **What install says for a non-map `hooks`.** Recommendation: a warning line in the `[<skill>]` form with the `parseHooksValue` reason prefixed `hooks` (`[review] hooks: Invalid ...` style), no degrade.
6. **A skill with a non-map `hooks` keeps Phase 5's limits?** Claude Code also drops `allowed-tools` then ("no hooks and no allowed-tools"); Phase 5's limits are other fields. Recommendation: keep them; no change.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | build, tests | ✓ | v26.15.0 (CI uses 24) | — |
| Pi | runtime | ✓ | 1.9.1 | — |
| pi-subagents (floor copy) | child scenarios | ✓ | in `node_modules/.cache/optional-peers` | — |
| Claude Code CLI | upstream probe | ✓ | 2.1.348 | docs |

No blocking gap.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | `node:test` (unit), cucumber-js (behavior) |
| Config file | `package.json` scripts; cucumber profiles `adapter`, `builtin` |
| Quick run command | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test-path>` |
| Focused coverage | `npm run test:coverage:direct -- <source-or-test>` |
| One scenario | `npx cucumber-js --profile adapter --name '<scenario title>'` |
| Full suite command | `npm run check` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| FMRUN-06 | Typed skill's `PreToolUse` hook runs on the next tool call; not on the starting line's UPS | cucumber | `npx cucumber-js --profile adapter --name '<title>'` | ❌ new `features/skill/hooks.feature` (or `features/hook/skill-hooks.feature`) |
| FMRUN-06 | Model read starts them; same-message call not covered | cucumber | as above | ❌ |
| FMRUN-06 | Command `hooks` never register | cucumber | as above | ❌ |
| FMRUN-06 | Survive compaction and `/reload`; gone after a new session and a fork | cucumber (terminal reload, restart kinds) | as above | ❌ |
| FMRUN-06 | `once` removed after success, kept after failure; re-armed by a second start | cucumber + unit (`dispatch.test.ts`) | as above | ❌ |
| FMRUN-06 | No `CLAUDE_PLUGIN_DATA`; refusal; dedupe with `hooks.json` gives one run with skill env | cucumber + unit (`hook-env`, `spawn-helpers`) | as above | ❌ |
| FMRUN-06 | Limits: past 1,024 or 16,384 the skill registers none | unit (`domain/skill-hooks.test.ts`) | quick run | ❌ |
| D-RG10-05 | Install drops no `hooks` for a skill; keeps it for a command; unsupported skill hook needs `--partial`; info lists it | cucumber (`features/skill/frontmatter.feature`) + unit | as above | ✅ edit |
| D-RG10-04 | Non-map value: warning, skill runs; unknown event dropped | cucumber + unit | as above | ❌ |

### Sampling Rate
- **Per task commit:** the owner test and its direct coverage; the pre-commit hook runs `npm run check:commit`.
- **Per wave merge:** `npm run check`.
- **Phase gate:** `npm run check` green before `/gsd-verify-work`.

### Wave 0 Gaps
- New test files pair with each new source: `test/domain/skill-hooks.test.ts`, `test/domain/skill-hooks-resolution.test.ts`, `test/orchestrators/skill-hooks.test.ts`, `test/orchestrators/skill-hooks-entry.test.ts`.
- Step definitions for a skill hook script that records its environment (the hook steps in `features/step_definitions/hook/` already record runs; reuse them).

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | — |
| V3 Session Management | no (Pi session file is local state, not an auth session) | — |
| V4 Access Control | yes | Project trust gate (`ctx.isProjectTrusted()`), plugin enabled check |
| V5 Input Validation | yes | typebox schemas for the entry and record; `parseHooksValue`; `assertSafeName` |
| V6 Cryptography | no | — |
| V12 Files and Resources | yes | `assertPathInside` for the staged skill path; no write at a start |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Forged `started` entry in the session file | Tampering | Hooks come from the staged record, not the entry; plugin must be installed, enabled, and own the skill; trust re-checked |
| Path traversal through the entry's skill name | Tampering | `assertSafeName`, `stagedSkillPath` under the scope root, `assertPathInside` |
| Data folder exposure to skill hooks | Information disclosure | Remove `CLAUDE_PLUGIN_DATA` from the env (also the inherited one); refuse `${CLAUDE_PLUGIN_DATA}` |
| Untrusted project's skill hooks | Elevation of privilege | Same trust gate as plugin hooks (D-LOC-01) |
| Routing-table flood | Denial of service | 1,024 hooks / 16,384 matcher characters per plugin per session |
| Secrets in debug lines | Information disclosure | `hookDebugLog` redaction; never log a command |

## Sources

### Primary (HIGH confidence)
- `<EXT>` at 9433a36e: `bridges/hooks/{routing-state,runtime,event-router,dispatch,dispatch-exec,exec-result,hook-env,spawn-helpers,hook-labels,subagent-lifecycle}.ts`, `bridges/skills/{stage,skill-names,source-frontmatter,discover}.ts`, `domain/{hooks-resolution,invocation-frontmatter,plugin-resolver}.ts`, `domain/components/hooks.ts`, `domain/components/hooks/{schema,partition}.ts`, `edge/{skill-aliases,skill-read,command-tool}.ts`, `orchestrators/skill-invocation.ts`, `orchestrators/run-settings/{run-record,run-entry}.ts`, `orchestrators/plugin/{info,update-swap,uninstall,enable-disable}.ts`, `index.ts`, `shared/vars.ts`, `platform/subagent-child.ts`, `.fallowrc.json`.
- Pi 1.9.1: `core/skills.js`, `utils/frontmatter.js`, `core/session-manager.js`, `core/agent-session.js`, `core/agent-session-runtime.js`, `main.js`, `core/extensions/loader.js`; pi-agent-core `agent-loop.js`.
- `10-UPSTREAM-PROBE.md` (Claude Code 2.1.348 probe).

### Secondary (MEDIUM confidence)
- `code.claude.com/docs/en/hooks.md` (copy of 2026-12-16): lines 435, 437, 453, 707-749.
- `<claude-binary>` string constants listed above.

### Tertiary (LOW confidence)
- None used for a recommendation without a tag.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH, no new dependency; all reused code read.
- Architecture: HIGH for overlay, start points, Pi lifecycle; MEDIUM for the resolver step (cost and enumeration are design choices).
- Pitfalls: HIGH for substitution, timeout, dedupe, immediate plugin changes (read in code); MEDIUM for limits (docs only).

**Research date:** 2026-12-16
**Valid until:** 2027-01-15, or until Phase 5's 05-05 and 05-06 plans land, whichever is first (they add the start helpers this phase reuses).
