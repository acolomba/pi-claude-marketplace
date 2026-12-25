# Phase 10: Skill Frontmatter Hooks - Research

**Researched:** 2026-12-16 (commit 9433a36e). **Refreshed:** 2026-12-20 against HEAD 30d78b9f (branch `features/runtime-gaps`, after Phases 5 to 9).
**Domain:** Pi extension hooks runtime (a session overlay of the routing table), skill start signals, session entries, install resolver
**Confidence:** HIGH for the code paths and Pi behavior (read this session at HEAD); MEDIUM for the Claude Code rules that the probe did not run (limits, `once` on exit 2, exec form, events not exercised from a skill)

Paths: `<EXT>` is `extensions/pi-claude-marketplace/` at HEAD 30d78b9f, read with `Read` this session. `<PI>` is `node_modules/@earendil-works/pi-coding-agent/dist/` (Pi 1.9.1, version read from its `package.json`). `<docs>` is `code.claude.com/docs/en/hooks` (fetched 2026-12-19 for the event list; the 2026-12-16 copy for line numbers). `10-UPSTREAM-PROBE.md` is cited as `[probe §N]` and is not repeated here.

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

#### Rulings after the research (R1 to R9)

`10-RESEARCH.md` answers the questions above. Where a ruling and an earlier section differ, the ruling holds.

- **R1, the source of the hooks** is a new optional field of the staged skill record, written at install from the raw frontmatter. The staged `SKILL.md` has its variables replaced already, so the refusal of `${CLAUDE_PLUGIN_DATA}` could not work from it. A start reads the record again. A skill that an earlier release installed gets its hooks at the next update or reinstall (HSRC-06, Phase 17).
- **R2, a disable, an uninstall, or an update** removes the plugin's skill hooks at once, as it does for the plugin's other hooks. D-RG10-02 described that wrongly. After an update, the next start of the skill arms the new hooks.
- **R3, success for `once`:** the hook started, ended within its time, exited with 0, and did not block. The executor must report a timeout apart from a success. A `once` hook that ran stays removed over `/reload`.
- **R4, what makes the plugin need `--partial`:** only a hook that Claude Code would run from a skill and this extension cannot. An event that Claude Code ignores there, or does not know, and a value that is not a mapping give a warning at install and no degrade.
- **R5, the reading at resolve time.** The resolver gets the hooks of each skill through one small reader in `domain/`, which the skills bridge uses too, so that both see the same skills. A skill file that cannot be read gives no hook reason. The plan measures `list` over a large catalog before and after, and records both times.
- **R6, the limits** follow the documents (1,024 hooks, 16,384 characters for each plugin and session): above either one, the skill registers none of its hooks, with a debug line.
- **R7, a required field** of the routing entry is better than an optional one that a writer can forget. The planner may keep the origin of a hook in a structure beside the entry if that touches fewer tests.
- **R8, `/new`** is Pi's form of `/clear`. Pi builds each extension again, so the hooks are gone with no code. The session file gets a boundary entry only where a start precedes it.
- **R9, a call in the same model message** as the skill's read is not covered, as in ruling R13 of Phase 5: a named Pi limit.

### Claude's Discretion

None listed in CONTEXT.md. The four "Questions for the research" are answered below.

### Deferred Ideas (OUT OF SCOPE)

From the phase boundary: skills that no plugin owns; `PreSkillShellCommand` (backlog); any change to Pi (D-RG-02).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| FMRUN-06 | The `hooks` of a skill's frontmatter become active when the skill is invoked on a path the extension owns (typed, and the `run_plugin_command` tool) and stay active until the session ends or is replaced. `once: true` removes a hook after its first successful run. Claude Code's limits apply. **[decision]** | Start points (typed: the inline branch of `invoke` in `edge/skill-aliases.ts`; model: `started` in `edge/skill-read.ts`), the overlay, the session entry and `/reload` replay, the `once` outcome, the limits. `run_plugin_command` runs commands only, so D-RG10-01 replaces it with the model's read of `SKILL.md`; REQUIREMENTS.md line 80 and ROADMAP.md Phase 10 criterion 2 still name `run_plugin_command` and need the amendment (Open Question 3). |
| FMRUN-08 (in part) | Install no longer warns that a field is dropped when the extension honors it (amends D-CF1-05). | `UNHONORED_FIELDS` split by kind; the resolver step of R4/R5; the pins listed under "Pins that change". |
</phase_requirements>

## Project Constraints (from AGENTS.md / CLAUDE.md)

- Upstream parity is the default. A divergence needs a decision ID or a Pi capability gap. Research upstream with `.agents/skills/claude-code-compat-research`.
- No change to Pi or to pi-subagents (D-RG-02). No new npm package.
- TypeScript strict with `exactOptionalPropertyTypes` and `noUncheckedIndexedAccess`. Every export declares its return type.
- Two complexity gates, each with its own algorithm: ESLint `sonarjs/cognitive-complexity` 15 and fallow `health.maxCognitive` 15 / `maxCyclomatic` 20. A function must pass both. `.fallowrc.json` has no `thresholdOverrides`.
- Fallow boundary zones at HEAD `[VERIFIED: .fallowrc.json boundaries, printed this session]`: `{"from":"edge","allow":["orchestrators","domain","shared","platform"]}`, `{"from":"orchestrators","allow":["bridges-agents","bridges-commands","bridges-mcp","bridges-skills","bridges-hooks","bridges-workflows","domain","transaction","persistence","platform","shared"]}`, `{"from":"bridges-skills","allow":["domain","persistence","shared","platform"]}`, `{"from":"bridges-hooks","allow":["domain","persistence","shared","platform"]}`, `{"from":"domain","allow":["shared","platform"]}`, `{"from":"entry","allow":["edge","orchestrators","bridges-hooks","persistence","platform","shared"]}`. So no bridge imports another bridge, and `edge/` imports no bridge. Skill-hook registration joins `bridges-skills` (the record) and `bridges-hooks` (the overlay), so it lives in `orchestrators/`, and `edge/` gets it as a port built in `index.ts`.
- Fallow rule pack `rule-packs/architecture.json`: output only through `shared/notification-dispatch.ts`; no `console.*` but the env-gated one in `shared/debug-log.ts`; no `child_process` outside its five files (`bridges/hooks/dispatch-exec.ts` among them); `write-file-atomic` only in `shared/atomic-json.ts` and the two rollback files. Phase 10 adds no write at a start; it appends Pi session entries.
- `fallow dupes` fails on every clone group. A new reader that copies the try/parse block of `stagedSkillSettings` makes a clone: share a private helper instead.
- Source/test pairing: each new source file gets exactly one paired test, and direct coverage must be 100% line, function, and branch for each pair.
- A change to user-visible behavior ships with a cucumber scenario under `features/` that fails without the change. Unit tests do not replace it.
- NFR-2: no throw leaves a Pi event handler. NFR-5: no network at a start, a replay, or a load. NFR-10: containment through `assertPathInside`.
- Comments cite decision and requirement IDs, never phase or plan numbers.
- Decision rows go to `.planning/PROJECT.md`; an amended constraint gets the ID added. Every plan `SUMMARY.md` has `## Threat Flags`.
- Gates: `npm run check` (about 20 to 25 minutes) at each wave merge and the phase gate. `npm run check:commit` is the commit hook only and is not a verdict.

## Summary

The phase adds one new thing to the hooks bridge: a per-session overlay of skill hooks. It lives beside the plugin cache in `HooksRuntime`, and every rebuild merges it into the routing buckets after the plugin entries. Every load fill ends with `rebuildRoutingTablesWith`, which today builds the buckets only from the plugin cache `[VERIFIED: <EXT>/bridges/hooks/event-router.ts:601-621]`. If the overlay is a second map that the same function flattens after the plugin entries, no fill can lose it, the generation guard is untouched, and the D-CF5-10 dedupe (keyed on the plugin root) collapses a skill copy of a `hooks.json` command into one run.

Phases 5 to 9 settled most of the questions of where a start happens. A typed start is the inline branch of `invoke` in `edge/skill-aliases.ts`, after `invokeBridgedSkill` returned `ok` and the skill does not fork. Phase 8's typed refusal (`index.ts:209`, the first `input` handler) stops a refused line before it gets there. A model start is `started` in `edge/skill-read.ts`, beside Phase 5's run settings. D-RG8-06 (`modelMayStart`) and the trust gate already run there. Phase 6's forks and Phase 7's model switch need no new rule if the start reader refuses every skill whose frontmatter forks. The extension's own model switch runs no `PostModelSwitch` hook (D-RG7-05), so a skill's own `PostModelSwitch` hook sees only the user's switches. Phase 9 made `Notification` the 15th admitted event and an idle clock reads its bucket. The overlay must drop the four never-run events before they reach a bucket, or the clock would arm for a skill.

Three findings of the first research still hold at HEAD. Install substitutes the whole staged `SKILL.md` before it writes the record, so the raw hooks must ride in the record (R1). A timed-out hook settles as a plain `noop`, so `once` needs a success flag from the executor (R3). The resolver reads no skill file today, so D-RG10-05 needs a new resolver step with its own directory read (R5). One new finding: at a `/reload`, Pi emits `session_start` before it adds the extension's skill paths, so the replay must find each staged skill by its path from `state.json`, not through `pi.getCommands()`.

**Primary recommendation:** Build it in 13 small plans, one at a time. First the pure domain reader and the record field, then the routing-entry origin and the overlay, then a typed-start tracer with one scenario, then the model start, the environment and dedupe, `once`, the limits, the session entry and replay, the lifetime proofs, the resolver degrade, the install lines, and last the records.

## Refresh of 2026-12-20

- Every `file:line` now points at HEAD 30d78b9f (293 commits after 9433a36e). Old anchors such as `stage.ts:357`, `skill-aliases.ts:226-264`, and `index.ts:437/444` are replaced.
- Phase 5: the run record, `claude-run-settings`, `lastRunSettingsEntry`, `registerRunSettingsEarly` (`index.ts:214`) and `registerRunSettings` (`index.ts:528`) are in place. `stagedSkillName` and `stagedSkillSettings` exist, but `stagedSkillSettings` returns `undefined` for a skill with no setting, so the hook start needs a sibling reader. Ruling R13 maps to R9.
- Phase 6: the two fork branches are named (`runTypedFork` in `skill-aliases.ts:268-291`; `forkedRead` in `skill-read.ts:136-171`). A fork's inline end runs the inline path, so the start reader itself refuses a forking skill (Open Question 1).
- Phase 7: typed registration (at `input`) comes before the model switch (at `message_start`). The own-switch mark makes `modelSelectHandlerFor` return early, so no skill `PostModelSwitch` hook runs for the extension's own switch.
- Phase 8: the typed refusal registers first and returns `handled`, so a refused line registers nothing. D-RG8-06 `modelMayStart` sits in the read path and covers hooks once the start reader shares it.
- Phase 9: 15 admitted events, the `notification-type` matcher rule, `name-verdicts.ts`, and the idle clock reading `getRoutingBucket("Notification")` at arm and at fire. The overlay drops `Notification` before the buckets. A skill's `Notification` hook gives an install warning and no degrade (R4).
- Hooks runtime: the routing state now lives in `createHooksRuntime` (`runtime.ts:345`), one per extension load (`index.ts:160`). The overlay joins there. Pattern 1 and Pitfalls 3 and 5 are re-derived.
- Resolver and install: `hooks-composition.ts`, `MatcherMismatchedHook` now covers `Notification`, `UNHONORED_FIELDS` is down to `hooks` and `paths`. R1's field goes in `RECORD_SCHEMA` of `skill-names.ts`. `STATE_SCHEMA_VERSION` stays 4. The upgrade text names reinstall or update, not reset, as Phase 9 did.
- Test harness: reusable steps are named (hook run recording, session lifecycle, model reads, idle witness, typed refusal). The one missing step is a skill whose frontmatter declares recording hooks.
- Pins of a skill's `hooks` as dropped are listed with what each must say after.
- The plan split is re-derived as 13 smaller plans (the old split had 7, two of which would now exceed 10 files).
- D-RG10-02's third bullet is superseded by R2 (the ruling holds). The code at HEAD agrees with R2: plugin hooks change at once.

## Answers to the research questions

### Q1. `once` success, the limits, and `/clear` beside `/new`

- **Success (R3)** = the hook started, did not time out, exited 0, and returned no block `[CITED: <docs> hooks.md:453 "removes the hook after its first successful run. A run that fails, blocks with exit code 2, or times out leaves the hook in place"]`. The probe saw the removal after a run that exited 0 `[probe §1]`. A JSON `decision: "block"` with exit 0 parses to kind `block`, and `continue: false` parses to kind `stop`. Treat both as "not success" `[ASSUMED]` (A1).
- **Where the result lies:** `HookExecResult` has four arms, `kind: "noop"` (optional `failure`), `kind: "block"`, `kind: "mutate"`, `kind: "stop"` `[VERIFIED: <EXT>/bridges/hooks/exec-result.ts:83-119]`. A timeout drops the failure: `if (timedOut && parsed.kind === "noop" && parsed.failure !== undefined) { return { kind: "noop" }; }` `[VERIFIED: <EXT>/bridges/hooks/dispatch-exec.ts:263-269]`. So a timed-out hook looks like a success. The executor knows `timedOut`, `code`, and the start failure in `spawnAndCollect` (`dispatch-exec.ts:366-393`). Add an optional flag such as `succeeded?: true`, set only there for a started, not timed out, exit-0 run whose result is `noop` without `failure` or `mutate`. Its absence means "not a success", so a writer that forgets it keeps the hook in place, which is safe.
- **Async hooks:** `dispatchHookExec` returns `{ kind: "noop" }` for `async` or `asyncRewake` before the process ends `[VERIFIED: <EXT>/bridges/hooks/dispatch-exec.ts:166-184]`. Recommendation: remove an async `once` hook once its spawn succeeded `[ASSUMED]` (A2, Open Question 6).
- **Limits (R6)** `[CITED: <docs> hooks, fetched 2026-12-19: "each source of skills has its own limit per session. Your project, your personal skills folder, and each plugin count as separate sources. The skills from one source can register at most 1,024 hooks. Those hooks' matchers can total at most 16,384 characters. A matcher with several hooks under it counts once for each hook."]`. Count per plugin (scope, marketplace, plugin) per hooks runtime. A replay at `/reload` recounts in entry order. A second start of the same skill replaces that skill's share `[ASSUMED]` (A3).
- **`/clear` and `/new` (R8):** Pi's `/reload` builds a new runtime: `emitSessionShutdownEvent(oldRunner, { type: "session_shutdown", reason: "reload" })`, then `_buildRuntime`, then `emit({ type: "session_start", reason: "reload" })`, then `extendResourcesFromExtensions("reload")` `[VERIFIED: <PI>/core/agent-session.js:3150-3187]`. The factory makes a new hooks runtime each time (`const hooksRuntime = createHooksRuntime({` at `index.ts:160`). So the in-memory overlay is gone after every load with no code. `/new` is Pi's `/clear`.

### Q2. The overlay

- **Where it joins:** `HooksRuntime` holds `parsedConfigCache` and `routingTable` (`runtime.ts:348-349`) and exposes `setParsedConfig`, `deleteParsedConfig`, `parsedConfigEntries`, `getRoutingBucket`, `setRoutingBucket` `[VERIFIED: <EXT>/bridges/hooks/runtime.ts:97-105, 405-431]`. Add a second store for skill hooks, keyed `<scope>\0<marketplace>\0<plugin>\0<skill>`, whose values carry what a `CacheEntry` carries (`scope`, `marketplace`, `pluginId`, `resolvedSource`, `config`, `ifPredicates`, `options`) `[VERIFIED: <EXT>/bridges/hooks/routing-state.ts:96-121]`, plus the skill's generated name and a start order. `rebuildRoutingTablesWith` flattens `collectAllCachedPlugins(routingState)` and then sets each bucket `[VERIFIED: event-router.ts:601-621]`. Flatten the overlay values after the plugin entries, in start order, with the same `flattenPluginIntoBuckets` (`event-router.ts:753-780`). That puts the plugin's own hooks first, as D-RG10-03 asks.
- **Never-run events:** drop `SessionStart`, `SubagentStart`, `SubagentStop`, and `Notification` before the overlay value is stored, so they never reach a bucket. The idle clock arms only when `deps.runtime.getRoutingBucket("Notification").length > 0` and runs that bucket `[VERIFIED: <EXT>/bridges/hooks/idle-notification.ts:104-113, 163-182]`. A skill `Notification` entry in the bucket would arm the clock.
- **Apart from load fills:** the fills call `setParsedConfig` and `deleteParsedConfig`, then rebuild. `hydrateProjectScopeForCwdWith` deletes every `project\0` key of the plugin cache (`event-router.ts:1296-1352`). None of them touches a second store, so the overlay survives every fill.
- **R2 at once:** `HooksRouting.removePluginConfigFromCache` only deletes the cache key: `routingState.deleteParsedConfig(cacheKey(scope, marketplace, pluginId));` `[VERIFIED: event-router.ts:644-646]`. Its callers are `uninstall.ts:1188`, `enable-disable.ts:1985`, `update-swap.ts:1029`, `reset/reset.ts:192`, and `install-disable-cascade.ts:201` `[VERIFIED: grep of <EXT>/orchestrators at HEAD]`. Make it also drop the plugin's overlay values. Each caller rebuilds after it, so disable, uninstall, update, and reset remove the skill hooks at once, as R2 asks. After an update the next start reads the new record.
- **Generation guard:** `registerHooksBridgeWith` captures `runtime.advanceGeneration()` once per load `[VERIFIED: event-router.ts:1767]`, and `runHooks` returns `undefined` when the generation changed during a run `[VERIFIED: <EXT>/bridges/hooks/dispatch.ts:262-272]`. The overlay advances no generation. A `once` removal reads only outcomes that `runHooks` returned, so it already ignores a stale generation.
- **Dedupe:** `hooks.set(key, first === undefined ? entry : { ...first, handlerDecl: entry.handlerDecl });` `[VERIFIED: dispatch.ts:228-237]`. The key is `JSON.stringify([entry.resolvedSource, decl.type, decl.shell ?? "bash", decl.command, decl.args ?? null, decl.if ?? ""])` `[VERIFIED: <EXT>/bridges/hooks/handler-router.ts:45-55]`. The probe shows that the deduped run has the skill's environment `[probe §1]`, so the merge must also take the later copy's origin and keep every collapsed skill copy that set `once: true`.
- **Environment:** `prepareHookEnv` spreads `process.env`, then sets `CLAUDE_PROJECT_DIR`, `CLAUDE_PLUGIN_ROOT`, `CLAUDE_PLUGIN_DATA`, the option variables, the session env, `CLAUDE_CODE_CHILD_SESSION`, and `CLAUDE_PID` `[VERIFIED: <EXT>/bridges/hooks/hook-env.ts:101-141]`. For a skill entry, leave `CLAUDE_PLUGIN_DATA` out and also `delete env.CLAUDE_PLUGIN_DATA`, since an inherited value would leak through the spread. `planSpawn` fills `${CLAUDE_PLUGIN_ROOT}`, `${CLAUDE_PLUGIN_DATA}`, and `${CLAUDE_PROJECT_DIR}` in an exec-form `command` and `args` (`substituteClaudeVars(text, vars)`), and leaves a shell-form command as written `[VERIFIED: <EXT>/bridges/hooks/spawn-helpers.ts:70-90]`. For a skill entry, throw Claude Code's refusal when the shell-form `command` or an exec-form field names `${CLAUDE_PLUGIN_DATA}`. The throw reaches the catch of `dispatchHookExec` and becomes `{ kind: "noop", failure: { kind: "run", error } }` `[VERIFIED: dispatch-exec.ts:195-210]`: a failed run, so a `once` hook stays.

### Q3. The session entry

- **Shape**, beside the Phase 5 entry. Phase 5's is `export const RUN_SETTINGS_ENTRY_TYPE = "claude-run-settings";` with a typebox union that `lastRunSettingsEntry` checks, and it reads only the last entry `[VERIFIED: <EXT>/orchestrators/run-settings/run-entry.ts:27, 75-83]`. A new `customType` (proposal: `claude-skill-hooks`) with a typebox union:
  - `{ state: "started", scope, marketplace, plugin, skill }`, where `skill` is the generated Pi skill name (the staged folder);
  - `{ state: "spent", scope, marketplace, plugin, skill, event, group, handler }` for a removed `once` hook (R3: it stays removed over `/reload`);
  - `{ state: "boundary" }`.
  It holds no command, no path, and no hooks value.
- **JSON mode prints it:** the Phase 5 entry module says "JSON mode prints every appended entry" `[VERIFIED: run-entry.ts:16-19]`. So the entry must hold nothing a user would not want printed. Skill identity is fine.
- **Boundary (R8):** at every `session_start` whose reason is not `reload`, append a boundary only when the branch holds a `started` entry after the last boundary, so a fresh session writes nothing.
- **Replay:** at `session_start` with reason `reload`, read `ctx.sessionManager.getBranch()` after the last boundary, check each entry, read the plugin's record from `state.json`, read the staged skill file by path, apply the trust gate and the enabled check, apply the `spent` entries, and recount the limits in order. Pi emits `session_start` before `extendResourcesFromExtensions` `[VERIFIED: <PI>/core/agent-session.js:3183-3185]`, so the replay must not look the skill up through `pi.getCommands()` (which `findBridgedSkill` does). Use `stagedResourcesDir(root, "skill")` from `orchestrators/skill-alias-state.ts:149` and the generated name.
- **A forged entry:** the session file is the user's own file. An entry that parses can only name a skill that `state.json` records under an installed, enabled plugin. The hooks come from the staged record that install wrote, never from the entry. A project skill in a project Pi does not trust registers nothing. Names go through `assertSafeName`, the staged path through `assertPathInside`. An entry that does not parse is skipped with a debug line.

### Q4. Order in a run

- Pi runs one extension's `input` handlers in registration order, awaits each, stops at `handled`, and passes a `transform` on `[VERIFIED: <PI>/core/extensions/runner.js:1216-1251 "if (result?.action === \"handled\") return result;"]`. Other events (`session_start`, `tool_result`, `tool_call`) run each handler in order and await it `[VERIFIED: runner.js:828-855]`. This settles the old A7.
- The `input` handlers of the extension at HEAD, in order: the typed refusal (`index.ts:209`), the run settings boundary (`registerRunSettingsEarly`, `index.ts:214`), the hooks bridge's `UserPromptSubmit`, `UserPromptExpansion`, and STOP-07 handlers (inside `registerHooksBridge`, `index.ts:287`), the background update (`index.ts:475`), the skill aliases (`index.ts:506`), and the command invocation (`index.ts:513`). So a typed start registers after the starting line's `UserPromptSubmit` and `UserPromptExpansion` hooks, as D-RG10-01 asks. A line that a `UserPromptSubmit` hook blocks, or that the typed refusal refuses, never reaches the alias handler.
- A typed start with a `model` switches the session at `message_start` (`registerRunSettings`, `run-settings.ts:160-170`), after the registration at `input`. `modelSelectHandlerFor` returns at once for an own switch: `if (options.ownSwitches?.isOwn(event.model) === true) { return; }` `[VERIFIED: <EXT>/bridges/hooks/model-switch.ts:278-280]`. So neither the skill's nor the plugin's `PostModelSwitch` hook runs for the switch to the skill's model or for the return. A later switch by the user runs the skill's `PostModelSwitch` hook.
- A model read registers in the `tool_result` handler of `registerSkillReadFill` (`index.ts:519`), which runs after the hooks bridge's `tool_result` handler. So the read's own `PostToolUse` hooks run before registration. Claude Code starts skill hooks after the `Skill` result `[probe §2]`, so that matches.
- Pi's parallel tool mode prepares every call of one assistant message (raising `tool_call`) before any result. A call in the same message as the read gets its `PreToolUse` before the read's `tool_result`. R9 accepts this as a named Pi limit.

## The start points at HEAD

| Start | Where it registers | What already stops it |
|-------|--------------------|-----------------------|
| Typed `/skill:<name>` or alias | `invoke` in `edge/skill-aliases.ts`, the branch `if (fork === undefined) { return inline(model); }` `[VERIFIED: <EXT>/edge/skill-aliases.ts:264-266]`, after `invokeBridgedSkill` returned `kind: "ok"` | The typed refusal (D-RG8-01); a blocking `UserPromptSubmit` hook; the untrusted-project abort and the unreadable-file abort of `invokeBridgedSkill` (`skill-invocation.ts:314-326`) |
| Typed fork | none: `runTypedFork(..., () => inline(model), ...)` `[VERIFIED: skill-aliases.ts:268-291]` | The start reader refuses a skill whose frontmatter forks, so the inline end (`case "inline"` and `case "refused"` call `inline()`, `edge/fork-output.ts:185-195`) registers nothing either |
| Model reads the staged `SKILL.md` | `started` in `edge/skill-read.ts:92-102`, called by `inlineRead` `[VERIFIED: <EXT>/edge/skill-read.ts:92-122]` | `trustedReadSkill` (`skill-invocation.ts:426-432`) and `modelMayStart`: `return frontmatter["disable-model-invocation"] !== true;` `[VERIFIED: skill-invocation.ts:439-441]`; a `Skill` tool limit refuses the read at `tool_call`, so no result comes |
| Model read of a skill that forks | none: `forkedRead` (`skill-read.ts:136-171`); its `end.kind === "inline"` calls `inlineRead`, and the start reader refuses a forking skill | — |
| Any start in a pi-subagents child | none: the factory knows `const child = isSubagentChild(process.env);` `[VERIFIED: <EXT>/index.ts:152]` and gives a no-op starter | A foreground child runs without the parent's extensions, so its events never reach the overlay |
| A typed or model command | none: no command path calls the starter | — |

`stagedSkillSettings` returns `modelMayStart(frontmatter) ? runSettingsOf(frontmatter) : undefined` `[VERIFIED: skill-invocation.ts:605-625]`, and `runSettingsOf` returns `undefined` for a skill with no effort, limits, or model (`domain/run-settings.ts:52-67`). A skill with only `hooks` would start nothing through it. Add one start reader beside it that shares `trustedReadSkill`, the parse, and `modelMayStart`, and returns both the settings and the hooks start. Keep the try/parse block in one private helper so `fallow dupes` finds no clone.

## Life against Pi events

| Pi event | Overlay | Mechanism |
|----------|---------|-----------|
| Later prompts | stays | in-memory store |
| Compaction | stays | in-memory store; entries stay on the branch |
| `/reload` | rebuilt from entries | new runtime; `session_start` `reload` replay |
| `/new`, `/resume`, `/fork`, `--continue`, `--session`, `--fork` at startup | gone | new runtime; boundary entry for later reloads |
| Disable, uninstall, update, reset of the plugin | gone at once (R2) | `removePluginConfigFromCache` drops the plugin's overlay values |
| End of Pi | gone | process end |
| Background child | none | no-op starter |

## Trust and substitution

- Trust: the bridge records trust from `ctx.isProjectTrusted()` at `session_start` (`event-router.ts:1866-1873`) and skips an untrusted project. `invokeBridgedSkill` aborts and `trustedReadSkill` skips an untrusted project skill. The replay reads `ctx.isProjectTrusted()` for a project skill.
- The off switch: a disabled plugin (`isRecordedButDisabled`) gives nothing, as `hydrateTargets` skips it (`event-router.ts:1159`).
- Plugin identity: `findBridgedSkill` gives the generated name and whether it is a project skill (`skill-invocation.ts:157-184`). The orchestrator finds the plugin by the generated name in `resources.skills` of that scope's records (`resources: Type.Object({ skills: Type.Array(Type.String()), ...` `[VERIFIED: <EXT>/persistence/state-io.ts:179-190]`). It takes `resolvedSource` through `asAbsolutePluginRoot` and the options through `recordedOptionsOf(pluginRecord)`, exactly as `hydrateTargets` and `tryHydrateOnePlugin` do (`event-router.ts:1144-1176, 1197-1270`), so a skill copy and a `hooks.json` copy produce the same dedupe key.
- Variables: no text substitution in a shell-form command; `CLAUDE_PLUGIN_ROOT` and `CLAUDE_PROJECT_DIR` in the environment; `CLAUDE_SKILL_DIR` not set (`hookPathVars` leaves it unset, `hook-env.ts:34-54`); exec form fills `${CLAUDE_PLUGIN_ROOT}` and `${CLAUDE_PROJECT_DIR}` only `[probe decision input g]`. `${user_config.KEY}` and `CLAUDE_PLUGIN_OPTION_*` keep the plugin hook's behavior `[ASSUMED]` (A5).
- The refusal text, from the probe's debug log: `Hook command references ${CLAUDE_PLUGIN_DATA} but only ${CLAUDE_PLUGIN_ROOT} is available for skill hooks (${CLAUDE_PLUGIN_DATA} is plugin-only).` `[probe §1]`.
- Debug lines: use the `hookDebugLog` category `skill-hooks` with the skill's Claude-form name and the reason, never the command. `hookDebugLog` redacts paths and credentials.

## Install, info, docs

### Reading the field

- Pi's skill loader reads only `description`, `name`, and `disable-model-invocation`, so Pi ignores a `hooks` key in a staged skill.
- The extension reads a skill source once through `parseSkillSourceFrontmatter` (Pi's parser plus the SKFM-01 colon repair) `[VERIFIED: <EXT>/bridges/skills/source-frontmatter.ts:31-47]`. Discovery (`bridges/skills/discover.ts:58`) and staging (`stage.ts:53`) both import it. It imports only `platform/pi-api.ts` and `shared/frontmatter-repair.ts`, so it can move to `domain/` for R5 without a boundary change.
- Staging calls `fieldWarnings = invocationFieldWarnings(skill.sourceName, parsed.frontmatter);` (`stage.ts:335`), substitutes the whole file at `content = substituteClaudeContent(content, skillVars, context.options);` (`stage.ts:360`), and writes the record after it at `stage.ts:364-368` `[VERIFIED: <EXT>/bridges/skills/stage.ts:330-377]`. The record is the one frontmatter line `pi-claude-marketplace: <JSON>`.
- R1's field: `const RECORD_SCHEMA = Type.Object({ names: Type.Array(Type.String()), pluginRoot: Type.String(), pluginData: Type.String(), });` `[VERIFIED: <EXT>/bridges/skills/skill-names.ts:43-47]`. `writeSkillRecord` builds its JSON from the three fields, re-parses the result, and throws when `JSON.stringify(readSkillRecord(...))` differs `[VERIFIED: skill-names.ts:304-325]`. `readSkillRecord` returns `{ names, pluginRoot, pluginData }` only `[VERIFIED: skill-names.ts:332-341]`. So the optional `hooks` must go into the schema, the writer's JSON (last, so the key order matches), the reader's return, and `StoredSkillRecord`, together. Write it only when the source value is a mapping, so every existing record line stays byte for byte (the model sees it: `features/skill/model-reads.feature:39` pins the line).
- Readers of the record at HEAD: `orchestrators/skill-alias-state.ts:164` and `orchestrators/skill-invocation.ts:192` `[VERIFIED: grep this session]`. Neither changes.
- `STATE_SCHEMA_VERSION` stays `4` (`export const STATE_SCHEMA_VERSION = 4;` `[VERIFIED: <EXT>/persistence/state-io.ts:444]`): the field is in the staged `SKILL.md`, not in `state.json`. Phase 6 added `forkCount` to the install record the same way, "OPTIONAL and additive -- NO schemaVersion bump" `[VERIFIED: state-io.ts:110-115]`. A skill that an earlier release staged registers nothing until a reinstall or an update. The docs line names those two, not reset, as Phase 9 did.

### Validation of a skill's value

- `parseHooksValue(value, "inline")` validates the event map without unwrapping (`domain/components/hooks.ts:328-350`). `parseHooksConfig(raw: string, ...)` takes a JSON string and reads the `standard-file` form (`hooks.ts:387-439`), so the start needs an inline-form sibling that shares `partitionHooks` and `buildIfPredicateMap` (`hooks.ts:452-466`).
- `partitionHooks` drops any event outside the admitted list as `{ kind: "event", event: eventName }`, drops unusable groups and handlers, and separates type mismatches `[VERIFIED: <EXT>/domain/components/hooks/partition.ts:199-219]`.
- The admitted events: `"SessionStart", "UserPromptSubmit", "PreToolUse", "PostToolUse", "PostToolUseFailure", "PreCompact", "PostCompact", "SessionEnd", "Stop", "StopFailure", "UserPromptExpansion", "PostModelSwitch", "SubagentStart", "SubagentStop", "Notification"` `[VERIFIED: <EXT>/domain/components/hook-events.ts:55-70]`. The matcher rule of `Notification` is `"notification-type"`, and `IDLE_NOTIFICATION_TYPE = "idle_prompt"` `[VERIFIED: hook-events.ts:207-215]`.
- The runnable handler types: `export const RUNNABLE_HANDLER_TYPES = ["command"] as const` `[VERIFIED: <EXT>/domain/components/hooks/handler-types.ts:47]`. Phase 11 may add `http` later; D-RG10-03 follows "the hook types that the plugin's own hooks support at that time".
- The schema keeps `once` on a handler and notes that the bridge ignores it for plugin hooks (`schema.ts:14-16, 53`).
- R4 needs three classes for a skill's events, and the repository has no list of Claude Code's own event names. Claude Code's docs list 35: `SessionStart`, `Setup`, `UserPromptSubmit`, `UserPromptExpansion`, `PreSkillShellCommand`, `PreToolUse`, `PermissionRequest`, `PermissionDenied`, `PostToolUse`, `PostToolUseFailure`, `PostToolBatch`, `Notification`, `MessageDisplay`, `SubagentStart`, `SubagentStop`, `TaskCreated`, `TaskCompleted`, `Stop`, `StopFailure`, `Interrupt`, `TeammateIdle`, `InstructionsLoaded`, `ConfigChange`, `CwdChanged`, `DirectoryAdded`, `FileChanged`, `WorktreeCreate`, `WorktreeRemove`, `PreCompact`, `PostCompact`, `PreModelSwitch`, `PostModelSwitch`, `Elicitation`, `ElicitationResult`, `SessionEnd` `[CITED: code.claude.com/docs/en/hooks, fetched 2026-12-19]`. Pin it in `domain/` to a Claude Code version, as `claude-model-names.ts` pins its 28 names to 2.1.346.
  - Admitted, not one of the four, runnable type: registers.
  - One of the four never-run events, or a name not in the 35: install warning, no degrade (R4).
  - In the 35 and not admitted (for example `PreSkillShellCommand`, `PermissionRequest`), or a handler of a type this extension does not run, or a group the partition drops: Claude Code would run it and this extension cannot, so the plugin degrades with `{unsupported hooks}` and needs `--partial` (R4, A10).

### The resolver step (D-RG10-05, R4, R5)

- `runStructuralStages` runs `collectStrictComponentPaths`, `resolveStrictMcp`, and `resolveHooks` and folds their flags `[VERIFIED: <EXT>/domain/plugin-resolver.ts:940-972]`. Add one stage after `resolveHooks` that reads the hooks of each skill through the R5 reader and adds to the same fields that `recordHooksConfig` fills: `resolution.unsupported.push("hooks")` and `droppedHooks`, `hookTypeMismatches`, `hookMatcherMismatches` `[VERIFIED: <EXT>/domain/hooks-resolution.ts:79-109]`. Push `"hooks"` only once (the `entryFormRefused` branch already checks `includes`, `hooks-resolution.ts:149-154`).
- `ResolveContext` gives `readFileText?` and `statKind?` and no directory read `[VERIFIED: <EXT>/domain/resolver-types.ts:354-372]`. The step needs a directory listing port, or the R5 reader must take the skill directories that discovery finds. Discovery also drops duplicate and shadowed skills: `test/bridges/skills/stage.test.ts:1443-1467` stages a duplicate skill `tool` with `hooks: {}` that discovery ignores. R5 asks both sides to see the same skills, so the domain reader must apply the same first-wins rule, or discovery must move its pure part to `domain/`.
- `info` renders `droppedHooks` through `projectDroppedHookEntries` (`orchestrators/plugin/info.ts:789-815`), as `<event>(<matcher>) (unsupported)`. A skill's dropped hook needs no new form.
- `list` and `info` resolve every catalog plugin, so the step adds one directory read and one file read per skill to each command. R5 asks the plan to time `list` over a large catalog before and after.
- An installed plugin is not re-resolved at load. A plugin that an earlier release installed and that now degrades shows it at the next `update` or `reinstall`, which then needs `--partial` (Open Question 7).

### Pins that change

| Pin | Today | After |
|-----|-------|-------|
| `features/skill/frontmatter.feature:76-102` (skill `audit` with `hooks: {}`), line 99 | `[audit] dropped fields: paths, hooks` | `[audit] dropped fields: paths` (an empty map has no hook and no warning) |
| `features/slash-command/frontmatter.feature:81` | `[audit] dropped fields: paths, hooks` | unchanged (a command keeps `hooks`) |
| `test/domain/invocation-frontmatter.test.ts:22, 37, 49` | `[greet] dropped fields: paths, hooks` and `hooks, paths` | split by kind: command rows keep `hooks`; new skill rows leave it out |
| `test/bridges/commands/staged-command.test.ts:398` | `[deploy] dropped fields: hooks, paths` | unchanged |
| `<EXT>/domain/invocation-frontmatter.ts:15-20` | `const UNHONORED_FIELDS: readonly string[] = Object.freeze([ "hooks", "paths", ]);` with the comment "Hooks scoped to one component; Pi installs hooks per plugin only." | a kind parameter on `invocationFieldWarnings` (callers `stage.ts:335`, `staged-command.ts:313`); `hooks` only on the command list |
| `docs/skills-commands-compatibility.md:94` | "`hooks` and `paths` are dropped." | `paths` dropped for both; `hooks` dropped for a command, honored for a skill, with a link to the new hooks section |
| `docs/research/parity-gaps/skills-commands.md:85, 162, 340-345` (SKILL-12) | `hooks` dropped; SKILL-12 proposed | SKILL-12 closed by D-RG10-01..05; row 162 cites the new line range |
| `docs/hooks-compatibility.md:718` (`once` row, D-CF5-17) | "accepted and ignored ... Claude Code honors `once` only for hooks in skill frontmatter" | ignored for `hooks.json`, honored for a skill's hooks |
| `docs/hooks-compatibility.md:962` (dedupe row) | "one run per plugin root, ..." | add: a skill's copy of a plugin hook runs once, with the skill's environment |
| `test/bridges/skills/stage.test.ts:1448` | duplicate skill `tool` with `hooks: {}` | unchanged; it proves R5's "same skills" rule |

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Detect a typed or model start | edge (`skill-aliases.ts`, `skill-read.ts`) | orchestrators (`skill-invocation.ts`) | Edge owns both Pi event handlers |
| One start reader (trust, `modelMayStart`, fork refusal, record hooks) | orchestrators (`skill-invocation.ts`) | bridges-skills (`readSkillRecord`) | Shares the checks that Phases 5, 6, and 8 put there |
| Resolve the plugin, apply limits, write the overlay and the entry | orchestrators (new `skill-hooks.ts`) | bridges-hooks (runtime), persistence (`loadState`) | Joins two bridges, which only orchestrators may do |
| Read and classify a skill's `hooks` value; count limits | domain (new `skill-hooks.ts`) | domain/components/hooks | Pure rules; R5's one reader |
| Hold and merge the overlay; dedupe; `once` removal | bridges-hooks (`runtime.ts`, `event-router.ts`, `dispatch.ts`) | — | Owner of the routing table |
| Skill hook environment and refusal | bridges-hooks (`hook-env.ts`, `spawn-helpers.ts`) | shared (`errors.ts`) | Owner of spawn |
| Session entry and `/reload` replay | orchestrators (new entry module) | `index.ts` wiring | The Phase 5 pattern |
| Degrade at install; `info` breakdown | domain (resolver stage) | orchestrators/plugin/info.ts | The resolver is the one verdict for install, list, info |
| Store raw hooks at stage; install warnings | bridges-skills (`stage.ts`, `skill-names.ts`) | domain reader | Writer of the record |

## Standard Stack

No new dependency. Everything reuses code in the repository.

| Component | Where | Use |
|-----------|-------|-----|
| `parseHooksValue(value, "inline")` | `<EXT>/domain/components/hooks.ts:328` | Validate a skill's `hooks` map |
| `partitionHooks`, `matcherMismatchedHooks` | `<EXT>/domain/components/hooks/partition.ts:199, 239` | Drop unsupported entries; type and matcher mismatches |
| `buildIfPredicateMap` path of `parseHooksConfig` | `<EXT>/domain/components/hooks.ts:387-466` | `ifPredicates` (needs an inline-form sibling) |
| `flattenPluginIntoBuckets`, `rebuildRoutingTablesWith` | `<EXT>/bridges/hooks/event-router.ts:601-621, 753-780` | Flatten overlay values |
| `dedupeHooks`, `hookDedupeKey`, `runHooks` | `<EXT>/bridges/hooks/dispatch.ts:228, 262`; `handler-router.ts:100` | One run per handler and plugin root; the one chokepoint for `once` |
| `recordedOptionsOf`, `asAbsolutePluginRoot`, `isRecordedButDisabled` | used by `event-router.ts:1144-1270` | Plugin identity exactly as hydrate builds it |
| `stagedResourcesDir(root, "skill")` | `<EXT>/orchestrators/skill-alias-state.ts:149` | Staged skill path for the replay |
| `pi.appendEntry`, `ctx.sessionManager.getBranch()` | Pi 1.9.1 | Session entries (the Phase 5 pattern) |
| `typebox` `Compile` | existing | Entry and record schemas |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Raw hooks in the record (R1) | Skip the `hooks` node during SK-4 substitution | No marker tells an old staged file from a new one; settled by R1 |
| Separate overlay store | Insert skill entries into the plugin cache | Every fill and project hydrate would delete them |
| Session entries | `globalThis` keyed by session file | Survives `/reload` only in one process; not the Phase 5 pattern |
| Register at `input` | Register at `message_start`, as Phase 5 opens the run record | Phase 5 waits for the message only so a level cannot leak from a run that never starts. Hooks are session-scoped and Claude Code registers them when the skill is invoked, so `input` is simpler and matches (A8) |
| Fork refusal in the start reader | A separate check at each of the four fork call sites | Four sites that can drift; one test in the reader covers typed, read, inline end, and a partial read of a forking skill |

## Architecture Patterns

### System Architecture Diagram

```
typed line --input--> [typed refusal] -> [run settings] -> [bridge: UPS, UPE] -> [skill-aliases]
                                                                                   | invokeBridgedSkill ok
                                                                                   | fork? -> runTypedFork (no hooks)
                                                                                   v
model read --tool_result--> [bridge: PostToolUse] -> [skill-read: started] ------> start reader
                                                                                   | trust, modelMayStart,
                                                                                   | forks? -> none
                                                                                   | record.hooks
                                                                                   v
                                     [orchestrators/skill-hooks: starter]  (no-op in a child)
                                       | state.json: plugin of the generated name, enabled, root, options
                                       | domain reader: classify, drop the four never-run events
                                       | limits per plugin per runtime -> over? debug line, stop
                                       v
                 pi.appendEntry(started) + runtime overlay.set(key, value) + rebuild
                                       v
             rebuildRoutingTablesWith: plugin cache (sorted), then overlay (start order)
                                       v
   tool_call / input / settle / model_select ... -> matchingHooks -> dedupeHooks (later copy's origin)
                                       v
          dispatchHookExec: skill env (no CLAUDE_PLUGIN_DATA), refusal -> result + succeeded flag
                                       v
              runHooks: once && succeeded -> runtime marks spent -> listener appends spent entry

session_start(reload) -> replay entries after the last boundary (by path, not getCommands)
session_start(other)  -> boundary entry when a start precedes it
removePluginConfigFromCache(plugin) -> also drops that plugin's overlay values (R2)
```

### Recommended Project Structure

```
extensions/pi-claude-marketplace/
├── domain/skill-hooks.ts                   # R5 reader: classify a skill's hooks value; count limits (pure)
├── domain/components/hooks/claude-hook-events.ts  # Claude Code's 35 event names, pinned to a version
├── domain/skill-hooks-resolution.ts        # resolver stage: each skill's hooks -> droppedHooks, unsupported
├── orchestrators/skill-hooks.ts            # starter: identity, limits, overlay, started entry
├── orchestrators/skill-hooks-entry.ts      # entry type, schema, boundary, replay reading
├── bridges/hooks/runtime.ts                # + overlay store, spent set, spent listener
├── bridges/hooks/routing-state.ts          # + required `origin` on RoutingEntry
├── bridges/hooks/event-router.ts           # rebuild merges overlay; removePluginConfigFromCache drops it
├── bridges/hooks/dispatch.ts               # dedupe keeps later origin; once removal in runHooks
├── bridges/hooks/hook-env.ts, spawn-helpers.ts, dispatch-exec.ts, exec-result.ts
├── bridges/skills/skill-names.ts, stage.ts # record.hooks; install warnings
├── orchestrators/skill-invocation.ts       # start reader; ok outcome carries the hooks start
└── edge/skill-aliases.ts, edge/skill-read.ts, index.ts  # call sites; session_start wiring
```

### Pattern 1: Overlay value and a required origin (R7)

**What:** an overlay value carries what a `CacheEntry` carries plus `skill` and `order`. `RoutingEntry` (fields `scope`, `marketplace`, `pluginId`, `resolvedSource`, `claudeEvent`, `matcher`, `rawMatcher`, `handlerDecl`, `declarationIndex`, `ifPredicate`, `options`, `routing-state.ts:52-90`) gets a required `origin`: a plugin hook or a skill hook (with the skill name and whether it is `once`). `pushGroupHandlers` (`event-router.ts:706-745`) sets it from the value it flattens.
**Cost:** `declarationIndex:` appears 192 times in 20 files under `test/` and `features/` `[VERIFIED: grep this session]`. A required field touches all of them. That is one mechanical plan (Plan 03): add `origin: PLUGIN_HOOK_ORIGIN` after each `declarationIndex:` line, then Prettier. The side-structure option of R7 would key on entry identity, but `dedupeHooks` makes new objects with a spread, so a `WeakMap` loses the key. Recommendation: the required field.

### Pattern 2: `once` after `runHooks`

**What:** `runHooks` is the one place every lane runs a bucket: `collectBucketOutcomes` (`dispatch.ts:289-303`), `runAndFold` (`dispatch.ts:476-491`), the edit pairs (`dispatch.ts:1223-1225`, `1481`). After it returns outcomes for the captured generation, for each outcome whose entry carries skill `once` copies and whose result has `succeeded === true`, mark each copy spent in the runtime. `matchingHooks` (or the flatten) skips spent keys. The runtime calls a listener that the orchestrator set at factory time, and the listener appends a `spent` entry. A new `started` for the skill clears its spent keys (re-arm).
**Why a listener:** `dispatch.ts` is in `bridges-hooks` and may not import the entry module in `orchestrators/`.

### Pattern 3: Session entry beside Phase 5

**What:** a module with the entry type, a typebox union, and a reader of every entry after the last boundary, in order. Unlike `lastRunSettingsEntry`, it reads more than the last entry.
**When:** `session_start`: reason `reload` → replay; any other reason → boundary if a `started` follows the last boundary. Register the handler after `registerHooksBridge` (`index.ts:287`), so the bridge's own `session_start` handler has recorded trust and rebuilt (`event-router.ts:1850-1925`) before the replay adds the overlay.

### Pattern 4: One start reader

**What:** one function in `orchestrators/skill-invocation.ts` reads the staged file once and returns `{ settings, hooks }` for a model read. The typed path's `fillSkill` builds the same `hooks` start into the `ok` outcome (`SkillInvocationOutcome`, `skill-invocation.ts:105-113`). The hooks start is `undefined` when the record has no `hooks`, when `forkFrontmatterOf(frontmatter)` is defined, and (for a read) when `modelMayStart` is false. Both edge handlers pass it to the starter port.

### Anti-Patterns to Avoid

- **Reading hooks from the staged frontmatter node:** it is already substituted. Read `record.hooks`.
- **Inserting skill entries into `parsedConfigCache`:** a project hydrate deletes `project\0*` keys, and a plugin fill replaces the key.
- **Using the skill record's `pluginRoot` as `resolvedSource`:** take it from `state.json` through `asAbsolutePluginRoot`, as hydrate does, so the dedupe key matches.
- **Taking `once` success from `result.kind === "noop"`:** a timeout looks the same.
- **Looking up the skill through `pi.getCommands()` at the replay:** at `session_start` with reason `reload` the extension's skill paths are not added yet.
- **Letting a never-run event into a bucket:** `Notification` would arm the idle clock.
- **Registering in `inputResult`:** `runTypedFork`'s inline end calls `inline()`, which reaches `inputResult`; the fork rule would then need a second test.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Validate a hooks map | New schema | `parseHooksValue(value, "inline")` + `partitionHooks` | Same reasons and partition as `hooks.json` (D-RG2-01) |
| Flatten to routing entries | New flattener | `flattenPluginIntoBuckets` | Keeps `declarationIndex`, `if` keys, matcher rules |
| One run per handler | New dedupe | `dedupeHooks` / `hookDedupeKey` | D-CF5-10 already keys on the plugin root |
| Session state across `/reload` | Files or globals | `pi.appendEntry` + `getBranch()` | Phase 5 pattern, Pi-owned persistence |
| Plugin identity of a staged skill | Parse paths | `loadState` + `resources.skills`, `recordedOptionsOf`, `asAbsolutePluginRoot` | One source of truth, the same as hydrate |
| Trust, `disable-model-invocation`, fork | New checks | `trustedReadSkill`, `modelMayStart`, `forkFrontmatterOf` | Already the tests of Phases 5, 6, and 8 |
| Matcher-mismatch reasons | New reason | `{hook matcher mismatch}` via `matcherMismatchedHooks` | Phase 9 covers `Notification`, but a skill's `Notification` hook never reaches it (it is dropped first) |

## Common Pitfalls

### Pitfall 1: Substituted hooks in the staged file
**What goes wrong:** the start reads `${CLAUDE_PLUGIN_DATA}` already replaced, so no refusal; `${user_config.*}` already filled.
**How to avoid:** store the raw value in `record.hooks` (R1), from `parsed.frontmatter.hooks` before `stage.ts:360`. A degraded skill (`parsed === undefined`, `stage.ts:330-334`) stores none.
**Warning signs:** a scenario with `${CLAUDE_PLUGIN_DATA}` in a skill hook runs the hook.

### Pitfall 2: Timeout looks like success
**What goes wrong:** a `once` hook that timed out is removed.
**How to avoid:** the `succeeded` flag from `spawnAndCollect`; its absence keeps the hook.

### Pitfall 3: Dedupe keeps the plugin copy's origin
**What goes wrong:** a command in both `hooks.json` and the skill runs with `CLAUDE_PLUGIN_DATA`, contrary to the probe.
**How to avoid:** in `dedupeHooks`, take `origin` (and the `once` copy list) from the later copy, as it takes `handlerDecl` now. The overlay is flattened after the plugin cache, so the skill copy is always the later one.

### Pitfall 4: `/reload` arms spent `once` hooks again, or restores starts from before a new session
**How to avoid:** `spent` entries and the boundary entry.

### Pitfall 5: Plugin hooks change at once, overlay does not
**What goes wrong:** after `uninstall` or `disable`, the plugin's own hooks stop at once, but its skill hooks run until `/reload`, maybe from a deleted plugin root.
**How to avoid:** `removePluginConfigFromCache` also drops the plugin's overlay values (R2). The five callers already rebuild.

### Pitfall 6: Parallel batch
**What goes wrong:** a test expects the skill's `PreToolUse` hook on a call in the same message as the read.
**How to avoid:** scenarios put the guarded call in the next model message (the next row of "the scripted model plays these steps:"). R9.

### Pitfall 7: Limits double count on a second start
**How to avoid:** key counts by skill within the plugin; a second start replaces that skill's share (A3).

### Pitfall 8: Registration order of `input` handlers
**What goes wrong:** a registration before the bridge's UPS/UPE handlers would let the skill see its own starting line.
**How to avoid:** register from `skill-aliases.ts` (`index.ts:506`), after the bridge (`index.ts:287`). `test/index.test.ts` pins the registration order of the factory.

### Pitfall 9: The replay looks up the skill through Pi's command list
**What goes wrong:** at `session_start` with reason `reload`, Pi has not yet added the extension's skill paths (`agent-session.js:3183-3185`), so `findBridgedSkill` finds nothing and the replay restores no hook.
**How to avoid:** the replay reads the staged file by path from the scope root and the generated name.

### Pitfall 10: A never-run event in a bucket
**What goes wrong:** a skill's `Notification` hook enters the bucket; `armsOn` sees a non-empty bucket and the idle clock arms, and `runIdleHooks` would run the skill's hook.
**How to avoid:** the domain reader removes the four never-run events from the value the overlay stores.

### Pitfall 11: JSON mode prints the new entries
**What goes wrong:** a json-mode scenario of a skill with hooks gets extra printed entries.
**How to avoid:** expect them; keep the entry to identity only.

### Pitfall 12: The record line read-back
**What goes wrong:** `writeSkillRecord` throws when the record does not read back as written. A raw `hooks` value whose JSON does not round-trip through Pi's YAML parser fails the install.
**How to avoid:** write the field last in both writer and reader; unit-test a value with nested arrays, quotes, and non-ASCII text.

## Code Examples

### Dedupe that keeps the later copy's origin (shape only)

```typescript
// Source: <EXT>/bridges/hooks/dispatch.ts:228-237 at HEAD, adapted
const merged: RoutingEntry =
  first === undefined
    ? entry
    : { ...first, handlerDecl: entry.handlerDecl, origin: entry.origin /* + once copies */ };
```

### Typed start point (shape only)

```typescript
// Source: <EXT>/edge/skill-aliases.ts:262-266 at HEAD, adapted
const { fork, settings } = outcome;
const model = resolveRunModel(pi, ctx, settings?.model, subject, createInvocationId);
if (fork === undefined) {
  await skillHooks.start(outcome.hooks, ctx); // never throws (NFR-2)
  return inline(model);
}
```

### Entry union (shape only, names are proposals)

```typescript
// Pattern of <EXT>/orchestrators/run-settings/run-entry.ts:44-58
const STARTED = Type.Object(
  {
    state: Type.Literal("started"),
    scope: Type.Union([Type.Literal("user"), Type.Literal("project")]),
    marketplace: Type.String(),
    plugin: Type.String(),
    skill: Type.String(),
  },
  { additionalProperties: false },
);
```

## Recommended Plan Split

Each plan runs alone in one worktree and ends with `npm run check` green (about 20 to 25 minutes). Each carries its own unit proofs and, where a user sees a change, its own scenario. Plans 04 to 10 edit `bridges/hooks/` and run in order.

| Plan | Depends on | Content | Main files (about) | Proof |
|------|-----------|---------|--------------------|-------|
| 01 domain reader | — | `domain/skill-hooks.ts`: read a skill's `hooks` value into runnable / warned / unrunnable parts with the inline-form `if` map; Claude Code's 35 event names pinned to a version; limit counting (1,024 hooks, 16,384 matcher characters). The probe copy to `docs/research/claude-skill-hooks.md` | 2 sources, 2 tests, 1 doc (5) | unit |
| 02 record field | 01 | R1: optional `hooks` in `RECORD_SCHEMA`, `StoredSkillRecord`, writer, reader; `stage.ts` writes the raw value when it is a mapping | `skill-names.ts`, `stage.ts`, 2 tests (4) | unit (no user-visible change: nothing reads it yet) |
| 03 routing origin | — | R7: required `origin` on `RoutingEntry`; `pushGroupHandlers` sets the plugin origin; mechanical test update | `routing-state.ts`, `event-router.ts`, 20 test files | unit; one task, scripted edit |
| 04 overlay mechanics | 01, 03 | Overlay store and start order in `HooksRuntime`; rebuild merges it after the plugin cache; never-run events dropped; `removePluginConfigFromCache` drops the plugin's values | `runtime.ts`, `event-router.ts`, 2 tests (4) | unit |
| 05 typed tracer | 02, 04 | `orchestrators/skill-hooks.ts` starter (state lookup, trust, enabled, child no-op, limits); `ok` outcome carries the hooks start; typed registration in `invoke`; `index.ts` wiring; new harness step for a skill with recording hooks | `skill-hooks.ts`, `skill-invocation.ts`, `skill-aliases.ts`, `index.ts`, 4 tests, `features/lib/hook-files.ts`, 1 step file, 1 feature (≈12) | scenario: a typed skill's `PreToolUse` hook runs on the next tool call, and the starting line's UPS/UPE do not see it |
| 06 model start and the rules | 05 | One start reader shared with `stagedSkillSettings`; registration in `started`; fork refusal in the reader | `skill-invocation.ts`, `skill-read.ts`, 2 tests, 1 feature (5) | scenarios: a read registers; a forking skill registers none (typed and read); a `disable-model-invocation` read registers none; a typed command's `hooks` register none |
| 07 environment and dedupe | 05 | No `CLAUDE_PLUGIN_DATA` for a skill hook (and the inherited one removed); refusal with Claude Code's text; exec form fills only ROOT and PROJECT_DIR; dedupe takes the later origin | `hook-env.ts`, `spawn-helpers.ts`, `dispatch.ts`, `shared/errors.ts`, 4 tests, 1 feature (≈9) | scenarios: env recorded; refusal notice; a `hooks.json` copy runs once with the skill's env |
| 08 `once` | 07 | `succeeded` flag; spent set; re-arm at a second start; the spent listener | `exec-result.ts`, `dispatch-exec.ts`, `dispatch.ts`, `runtime.ts`, 4 tests, 1 feature (≈9) | scenarios: removed after success, kept after exit 1 and exit 2, armed again by a second start; timeout in unit |
| 09 limits | 05 | Enforce the per-plugin limits in the starter with the debug line | `skill-hooks.ts`, 1 test, 1 feature (3) | scenario: one hook with a 16,385-character matcher registers none, and a second small skill still does |
| 10 session entry and replay | 08 | Entry module; `started` and `spent` entries; boundary; replay at `reload` by path; `index.ts` wiring | `skill-hooks-entry.ts`, `skill-hooks.ts`, `index.ts`, 3 tests, 1 feature (≈7) | scenarios: survives `/reload`; a spent `once` stays spent over `/reload`; a new session drops them and a later reload does not restore them |
| 11 lifetime proofs | 10 | Scenarios only (and any step they need): compaction keeps; resume and fork of the session drop; disable, uninstall, and update drop at once; after update the next start arms the new hooks | 1 feature, maybe 1 step file (2) | scenarios |
| 12 resolver degrade | 01 | R5 reader at resolve time with a directory port and discovery's first-wins rule; `{unsupported hooks}` and `--partial`; `info` lists the dropped entries; `list` timing before and after | `skill-hooks-resolution.ts`, `plugin-resolver.ts`, `resolver-types.ts`, 3 tests, 1 feature (≈8) | scenarios: a skill `PreSkillShellCommand` hook needs `--partial` and `info` lists it; a skill `Notification` hook installs with a warning and no degrade |
| 13 install lines and records | 12 | D-CF1-05 split by kind and its pins; the non-map and ignored-event warnings; PROJECT.md rows D-RG10-01..05 and the D-CF1-05 and D-CF5-17 amendments; FMRUN-06 and ROADMAP amendment; docs pages; codebase maps | `invocation-frontmatter.ts`, `staged-command.ts`, `stage.ts`, 3 tests, 2 features, 4 docs, `.planning/` | scenarios: a skill's `hooks` is no longer named dropped, a command's still is; a non-map value warns |

If Plan 05 or Plan 13 grows past about 10 files, split it: Plan 05 into the starter with its unit tests, then the edge wiring with the scenario; Plan 13 into the install lines, then the records.

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `hooks` listed as dropped for skills and commands (D-CF1-05) | Dropped for commands only | This phase (D-RG10-05) | Feature and unit pins change |
| `once` ignored everywhere (D-CF5-17) | Honored for skill hooks only | This phase | Docs row changes |
| ROADMAP "typed + `run_plugin_command`" | Typed + model read of `SKILL.md` | D-RG10-01 | FMRUN-06 and ROADMAP amendment |
| `UNHONORED_FIELDS` of eight fields | Two fields, `hooks` and `paths` | Phases 5 to 7 (D-RG5-06, D-RG6-07, D-RG7-07) | The split is smaller than first planned |
| 14 admitted events | 15 (`Notification`, D-RG9-01) | Phase 9 | The overlay drops `Notification` |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | A JSON block or `continue: false` with exit 0 is not a success for `once` | Q1 | A `once` hook stays one run longer or is removed early |
| A2 | An async `once` hook is removed once its spawn succeeded | Q1 | It runs again, or it is removed though its run failed |
| A3 | A second start of a skill replaces its share of the limits | Q1, Pitfall 7 | A plugin hits the limit sooner than in Claude Code |
| A4 | The limits count every handler that Claude Code registers from the value, the four never-run events included | Q1 | Counts differ from Claude Code at the edge |
| A5 | `${user_config.KEY}` and `CLAUDE_PLUGIN_OPTION_*` behave for skill hooks as for plugin hooks | Trust and substitution | An option is missing or present where Claude Code differs |
| A6 | The `${CLAUDE_PLUGIN_DATA}` refusal shows as the normal run-failure notice (`<label> hook error: Failed to run: <error>`); Claude Code showed it only in the debug log under `-p` | Q2 | A notice that Claude Code would not show |
| A8 | Registering at `input` is right even when the prompt then gets no run (a model or auth failure) | Alternatives | Hooks are active after a failed start; Claude Code's behavior here is not verified |
| A9 | Claude Code's event list is the 35 names of the hooks page (fetched 2026-12-19) | Validation of a skill's value | A name Claude Code knows is warned instead of degrading, or the reverse |
| A10 | Claude Code runs from a skill every event it knows that is not one of the four never-run events | Validation of a skill's value | A plugin degrades for an event Claude Code would ignore in a skill |
| A11 | The unprobed admitted events (`PostToolUseFailure`, `StopFailure`, `PreCompact`, `PostCompact`, `SessionEnd`, `PostModelSwitch`) run from a skill | D-RG10-03 | A skill hook runs where Claude Code would not |

(A7 of the first research is now verified: Pi runs `input` handlers in order and awaits each.)

## Open Questions

1. **A fork that ends inline (contradiction to check against D-RG10-01).**
   - Known: D-RG10-01 says "A fork registers none, in the child and in the main session." At HEAD, a typed fork's inline end and refused end call `inline()` (`edge/fork-output.ts:185-195`), and a read's inline end calls `inlineRead` (`skill-read.ts:159-164`). Both run the body in the main session. Phase 7's R9 treats a typed inline end as a start without a fork for the model switch.
   - Recommendation: register none for any skill whose frontmatter forks, on every path. Claude Code registers none for that skill, and one test in the start reader then covers the typed path, the read, both inline ends, and a partial read. Record it in the D-RG10-01 row.
2. **Records written before this phase** have no `hooks` field. Recommendation: register nothing, with a debug line; the upgrade text names reinstall or update (R1), not reset, because the state generation does not change.
3. **FMRUN-06 and ROADMAP still name `run_plugin_command`** (REQUIREMENTS.md line 80; ROADMAP.md Phase 10 criterion 2). Recommendation: Plan 13 amends both to "typed, and the model's read of the staged `SKILL.md`", citing D-RG10-01.
4. **The install words for a warned event and a non-map value (D-RG10-04, R4).** No existing hook reason names a skill. Recommendation: one line per skill in the `[<skill>]` form, beside the other install lines: `[<skill>] hooks: <reason>` for a non-map value (the `parseHooksValue` reason) and `[<skill>] hooks: <event> hooks do not run from a skill` for the four events and for an unknown name. No degrade.
5. **R7's cost.** The required `origin` touches 192 literals in 20 test files. Recommendation: keep the required field, in its own mechanical plan (Plan 03).
6. **`once` on an async hook.** Recommendation: remove it once its spawn succeeded (A2), and record it as not verified.
7. **A plugin installed before this phase whose skill hook now degrades.** Recommendation: nothing at load; the next `update` or `reinstall` resolves it again and needs `--partial`, as for any newly partial plugin. Plan 12 adds one scenario at `update`.
8. **Whether `info` lists a skill's supported hooks.** Recommendation: no. Only the dropped ones, through `droppedHooks`, as D-RG10-05 asks.
9. **R5 and discovery's skill set.** Recommendation: move the pure part of skill enumeration (first-wins naming, D-CF2-03 shadowing) and `parseSkillSourceFrontmatter` to `domain/`, so the resolver and discovery see the same skills. If that is too large for Plan 12, accept that a duplicate or shadowed skill may degrade the plugin and record it.
10. **A skill with a non-map `hooks` and Phase 5's limits.** Claude Code also drops `allowed-tools` then. Phase 5's limits are other fields. Recommendation: keep them; no change.

No ruling R1 to R9 is contradicted by HEAD. D-RG10-02's third bullet is superseded by R2, and HEAD agrees with R2.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | build, tests | ✓ | v26.15.1 (CI uses 24) | — |
| Pi | runtime | ✓ | 1.9.1 | — |
| pi-subagents (floor copy) | child and fork scenarios | ✓ | 0.89.2 in `node_modules/.cache/optional-peers` | — |
| Claude Code CLI | upstream probe | not run (rule of this refresh) | 2.1.348 per the probe | docs |

No blocking gap.

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | `node:test` (unit), cucumber-js (behavior) |
| Config file | `package.json` scripts; cucumber profiles `adapter` and `builtin` |
| Quick run command | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test-path>` |
| One named test | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-name-pattern '<title>' <test-path>` |
| Focused coverage | `npm run test:coverage:direct -- <source-or-test>` |
| One scenario | `npx cucumber-js --profile adapter --name '<scenario title>'` |
| Chosen feature paths | `npm run test:cucumber:profile -- --profile adapter <paths>` |
| Full suite command | `npm run check` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| FMRUN-06 | A typed skill's `PreToolUse` hook runs on the next tool call; the starting line's UPS/UPE do not see it | cucumber | one scenario | ❌ new `features/skill/hooks.feature` |
| FMRUN-06 | A model read starts them; the next message's call is covered | cucumber | one scenario | ❌ |
| FMRUN-06 | A forking skill, a `disable-model-invocation` read, a refused typed line, and a command register none | cucumber + unit (`skill-invocation.test.ts`) | as above | ❌ / ✅ edit |
| FMRUN-06 | Survive compaction and `/reload`; gone after a new session, a resume, and a fork; gone at once after disable, uninstall, update | cucumber | as above | ❌ |
| FMRUN-06 | `once` removed after success, kept after failure and exit 2, re-armed by a second start; stays spent over `/reload` | cucumber + unit (`dispatch.test.ts`, `dispatch-exec.test.ts`) | as above | ❌ / ✅ edit |
| FMRUN-06 | No `CLAUDE_PLUGIN_DATA`; refusal; a `hooks.json` copy runs once with the skill env | cucumber + unit (`hook-env.test.ts`, `spawn-helpers.test.ts`) | as above | ✅ edit |
| FMRUN-06 | A skill's `Notification` hook never reaches the bucket (the idle clock does not arm) | unit (`runtime.test.ts`, `event-router.test.ts`) | quick run | ✅ edit |
| FMRUN-06 | Limits: over 16,384 matcher characters, the skill registers none | cucumber + unit (`domain/skill-hooks.test.ts`) | as above | ❌ |
| D-RG10-05 | A skill's `hooks` is not named dropped; a command's is; an unrunnable skill hook needs `--partial`; `info` lists it | cucumber (`features/skill/frontmatter.feature`, new scenarios) + unit | as above | ✅ edit |
| D-RG10-04 | Non-map value and a never-run event: warning, the skill runs, no degrade | cucumber + unit | as above | ❌ |

### Reusable steps (read this session)

- Hook runs: "the published plugin {string} of the marketplace {string} has these hooks, each recording its runs:", "the hooks record these runs:", "the hooks record these runs in any order:", "the hooks record no runs" (`features/step_definitions/hook/runs.steps.ts:146-200`). A run row shows every `CLAUDE_*` variable of the hook's environment (`features/lib/hook-recorder.ts:68-79`), so the absence of `CLAUDE_PLUGIN_DATA` is a stated column. `RecordingHook` already has `once?: boolean` (`features/lib/hook-files.ts:117-140`).
- Skills: "the published plugin {string} of the marketplace {string} has the skill {string} with this skill file:" (`step_definitions/skill/listing.steps.ts:37`).
- Model: "pi runs with the scripted model", "the scripted model plays these steps:", "the model receives these calls:" (`step_definitions/model.steps.ts:124, 613, 625`), and the model-read scenarios of `features/skill/model-reads.feature`.
- Session: "the user reloads pi", "the user starts a new pi session", "the user reloads pi in the terminal and then prompts {string}", "the session holds no entry of the type {string}" (`step_definitions/session.steps.ts:120-214`); compaction, fork, and resume with hooks recording (`step_definitions/hook/session.steps.ts:350-623`).
- Terminal and idle: `addTuiExtension` (`features/support/world.ts:1411`) and the idle witness (`features/lib/idle-witness.ts`), whose witness line comes four delays after the last chance, so a proof that a hook did not run needs no fixed wait.
- Typed refusal: `features/skill/typed-refusal.feature` and `step_definitions/skill/typed-refusal.steps.ts`.

### Wave 0 Gaps

- [ ] A step and a lib function for a skill whose frontmatter declares recording hooks, for example "the published plugin {string} of the marketplace {string} has the skill {string} whose frontmatter declares these hooks, each recording its runs:". It writes `skills/<skill>/SKILL.md` with `hooks:` as the JSON of `recordingEventMap(hooks)` (valid YAML) and the scripts that `writeRecordingFiles` writes (`features/lib/hook-files.ts:596-700`). Plan 05.
- [ ] New paired tests: `test/domain/skill-hooks.test.ts`, `test/domain/skill-hooks-resolution.test.ts`, `test/orchestrators/skill-hooks.test.ts`, `test/orchestrators/skill-hooks-entry.test.ts`, and the test of the event-name table.
- [ ] No blind sleeps: a hook that should not run is proven with the hook gate, with the idle witness in the terminal, or by the next model call's record. A timeout case stays in a unit test.

### Sampling Rate

- **Per task commit:** the owner test and its direct coverage; the commit hook runs `npm run check:commit`.
- **Per plan end and wave merge:** `npm run check`.
- **Phase gate:** `npm run check` green before `/gsd-verify-work`.

## Security Domain

### Applicable ASVS Categories (Level 1)

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | — |
| V3 Session Management | no (the Pi session file is local state, not an auth session) | — |
| V4 Access Control | yes | Project trust gate (`ctx.isProjectTrusted()`), the plugin's enabled check, the typed refusal, `modelMayStart` |
| V5 Input Validation | yes | typebox schemas for the entry and the record; `parseHooksValue`; `assertSafeName` |
| V6 Cryptography | no | — |
| V12 Files and Resources | yes | `assertPathInside` for the staged skill path; no file write at a start |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| A plugin author's hooks start when a skill starts | Elevation of privilege | Same trust as the plugin's `hooks.json`: only an installed, enabled plugin; a project plugin only in a trusted project; never in a child or a fork; Claude Code runs them the same way |
| Forged `started` entry in the session file | Tampering | Hooks come from the staged record, not the entry; the plugin must be installed, enabled, and own the skill; trust is read again |
| Forged `spent` entry | Tampering | It can only keep a `once` hook off, which the user could do by editing their own session file anyway |
| Path traversal through the entry's skill name | Tampering | `assertSafeName`, the staged path built from the scope root, `assertPathInside` |
| Data folder exposure to skill hooks | Information disclosure | Leave out and delete `CLAUDE_PLUGIN_DATA`; refuse `${CLAUDE_PLUGIN_DATA}` |
| Routing-table flood | Denial of service | 1,024 hooks and 16,384 matcher characters per plugin per session |
| Secrets in debug lines or JSON-mode entries | Information disclosure | `hookDebugLog` redaction; never log a command; entries hold identity only |
| Raw hooks in the record line, which the model sees on a read | Information disclosure | The raw value holds placeholders, not option values; the staged `hooks` node (already present today) holds the filled values, which is unchanged by this phase |

## Sources

### Primary (HIGH confidence)

- `<EXT>` at HEAD 30d78b9f, read this session: `index.ts`; `edge/{skill-aliases,skill-read,run-settings,fork-output}.ts`; `orchestrators/skill-invocation.ts`; `orchestrators/run-settings/{run-record,run-entry}.ts`; `bridges/hooks/{runtime,routing-state,event-router,dispatch,dispatch-exec,exec-result,hook-env,spawn-helpers,handler-router,model-switch,idle-notification}.ts`; `bridges/skills/{stage,skill-names,source-frontmatter}.ts`; `domain/{invocation-frontmatter,hooks-resolution,plugin-resolver,resolver-types,run-settings}.ts`; `domain/components/{hook-events,hooks}.ts`; `domain/components/hooks/{partition,schema,handler-types}.ts`; `persistence/state-io.ts`; `orchestrators/plugin/info.ts`; `.fallowrc.json`.
- Pi 1.9.1: `core/extensions/runner.js:828-855, 1216-1251`; `core/agent-session.js:2828-2830, 3150-3187`.
- Harness: `features/step_definitions/hook/{runs,sources,idle-notification,session}.steps.ts`, `features/step_definitions/{session,model}.steps.ts`, `features/lib/{hook-files,idle-witness}.ts`, `features/support/world.ts`, `features/skill/{frontmatter,model-reads,typed-refusal}.feature`.
- `10-UPSTREAM-PROBE.md` (Claude Code 2.1.348 probe); `10-CONTEXT.md`; `.planning/ROADMAP.md` Phase 10; `.planning/REQUIREMENTS.md` FMRUN-06, FMRUN-08.

### Secondary (MEDIUM confidence)

- `code.claude.com/docs/en/hooks` (fetched 2026-12-19): the 35 event names, the `once` row, skill hook lifetime, the per-source limits.
- The 2026-12-16 copy of the same page: lines 435, 437, 453, 707-749.

### Tertiary (LOW confidence)

- None used for a recommendation without a tag.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH. No new dependency; all reused code read at HEAD.
- Architecture: HIGH for the overlay, the start points, the Pi lifecycle, and the fork, refusal, and model-switch interactions; MEDIUM for the resolver stage (the skill-set agreement and its cost are design choices).
- Pitfalls: HIGH for substitution, timeout, dedupe, immediate plugin changes, the replay lookup, and the idle bucket (read in code); MEDIUM for limits and event classes (docs only).

**Research date:** 2026-12-16; refreshed 2026-12-20 against HEAD 30d78b9f.
**Valid until:** 2027-01-15, or until a change to `bridges/hooks/runtime.ts`, `event-router.ts`, `edge/skill-aliases.ts`, or `edge/skill-read.ts` lands, whichever is first.
