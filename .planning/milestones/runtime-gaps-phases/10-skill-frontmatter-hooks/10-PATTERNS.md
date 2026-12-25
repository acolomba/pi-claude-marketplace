# Phase 10: Skill Frontmatter Hooks - Pattern Map

**Mapped:** 2026-12-19 (HEAD `0db1e4f2`)
**Files analyzed:** 13 new files (5 sources, 5 paired tests, 1 feature, 1 step module, 1 doc), 2 optional new files (R17 move), about 45 changed files
**Analogs found:** 13 / 13 new files (the optional R17 move has its analog too)

All paths are relative to the repository root. `<EXT>` is `extensions/pi-claude-marketplace`. Every analog named here is a tracked file (checked with `git ls-files`). The research was refreshed at `30d78b9f`; `git diff 30d78b9f HEAD` touches only `10-CONTEXT.md` and `10-RESEARCH.md`, so every source line of the research still points at the same code. The corrections below are errors in the research itself.

## File Classification

### New files

| New file | Role | Data flow | Closest analog | Match |
|---|---|---|---|---|
| `<EXT>/domain/skill-hooks.ts` | pure reader and classifier (R5), limit counter (R6) | transform | `parseHooksValue` + `parseHooksConfig` + `buildIfPredicateMap` in `<EXT>/domain/components/hooks.ts:328-466`; the classes of `partitionHooks` in `<EXT>/domain/components/hooks/partition.ts:199-219` | role-match |
| `test/domain/skill-hooks.test.ts` | unit test | | `test/domain/components/hooks.test.ts` (inline-form cases), `test/domain/components/hooks/partition.test.ts` | role-match |
| `<EXT>/domain/components/hooks/claude-hook-events.ts` | pinned upstream table (35 names) | constant | `<EXT>/domain/components/hooks/claude-model-names.ts:1-14` (header pinning to a Claude Code version) and the `as const satisfies` list of `ADMITTED_EVENT_NAMES` in `<EXT>/domain/components/hook-events.ts:55-70` | exact |
| `test/domain/components/hooks/claude-hook-events.test.ts` | unit test | | `test/domain/components/hooks/claude-model-names.test.ts`, `test/domain/components/hook-events.test.ts` | exact |
| `<EXT>/domain/skill-hooks-resolution.ts` | resolver stage (D-RG10-05, R4) | transform + read port | `recordHooksConfig` and `resolveHooks` in `<EXT>/domain/hooks-resolution.ts:79-156`; the port defaults `statKindOf` / `readFileTextOf` in `<EXT>/domain/plugin-resolver.ts:109-115` | exact |
| `test/domain/skill-hooks-resolution.test.ts` | unit test | | `test/domain/hooks-resolution.test.ts` | exact |
| `<EXT>/orchestrators/skill-hooks.ts` | starter: identity, trust, enabled, limits, overlay, `started` entry; `/reload` replay | event-driven | state read: `readScopes` in `<EXT>/orchestrators/skill-alias-state.ts:292-318` with its injected `SkillAliasDependencies` (87-108); plugin identity: `hydrateTargets` + `tryHydrateOnePlugin` in `<EXT>/bridges/hooks/event-router.ts:1144-1270`; entry append: `append` in `<EXT>/orchestrators/run-settings/run-record.ts:256-259` | role-match (three parts) |
| `test/orchestrators/skill-hooks.test.ts` | unit test | | `test/orchestrators/skill-alias-state.test.ts` (fake `loadState`), `test/orchestrators/run-settings/run-record.test.ts` (fake `appendEntry`) | role-match |
| `<EXT>/orchestrators/skill-hooks-entry.ts` | session entry schema and reader | session persistence | `<EXT>/orchestrators/run-settings/run-entry.ts:1-83` (whole file) | exact |
| `test/orchestrators/skill-hooks-entry.test.ts` | unit test | | `test/orchestrators/run-settings/run-entry.test.ts:1-40` (`customEntry`, `levelEntry` branch builders) | exact |
| `features/skill/hooks.feature` (`Feature: Skill hooks`) | scenarios | | `features/hook/idle-notification.feature` (hook runs table), `features/skill/model-reads.feature:30-41` (scripted read), `features/skill/typed-refusal.feature` | role-match |
| `features/step_definitions/skill/hooks.steps.ts` (or a step in `skill/frontmatter.steps.ts`) | step module | | `Given ... has these hooks, each recording its runs:` in `features/step_definitions/hook/runs.steps.ts:146-153`; `Given ... has the skill {string} with this skill file:` in `features/step_definitions/skill/listing.steps.ts:34-42` | exact |
| `docs/research/claude-skill-hooks.md` | evidence doc (copy of `10-UPSTREAM-PROBE.md`) | | `docs/research/claude-idle-notification.md`, `docs/research/claude-skill-run-settings.md` | exact |

Optional (R17, only if the plan moves the skill set to `domain/`):

| New file | Role | Analog |
|---|---|---|
| `<EXT>/domain/skill-source.ts` (name is a proposal) | the pure first-wins naming and shadowing of `discoverPluginSkills`, and `parseSkillSourceFrontmatter` | `<EXT>/bridges/skills/discover.ts:125-367` (`admitSkill`, `nameSkills`, `skillsFolderFirst`, `discoverPluginSkills`), `<EXT>/bridges/skills/source-frontmatter.ts:1-47` (moves as is) |
| its paired test | unit test | `test/bridges/skills/source-frontmatter.test.ts`, the discovery cases of `test/bridges/skills/discover.test.ts` (move them; do not copy) |

### Changed files

| File | What changes (symbol, lines at HEAD) | Pattern source (itself unless named) |
|---|---|---|
| `<EXT>/bridges/skills/skill-names.ts` | `RECORD_SCHEMA` (43-47) gains `hooks: Type.Optional(Type.Unknown())`; `StoredSkillRecord` (57-61); `writeSkillRecord` JSON (304-325, field last, only when set); `readSkillRecord` return (332-341, key only when present) | the three existing fields |
| `<EXT>/bridges/skills/stage.ts` | before `substituteClaudeContent` (360) keep `parsed.frontmatter.hooks` when it is a mapping; pass it to `writeSkillRecord` (364-368); add the R12 lines to `fieldWarnings` (335) | `fieldWarnings = invocationFieldWarnings(...)` at 335 |
| `<EXT>/domain/invocation-frontmatter.ts` | `UNHONORED_FIELDS` (15-20) splits by kind; `invocationFieldWarnings` (70-97) gains a kind parameter | itself |
| `<EXT>/bridges/commands/staged-command.ts:313` | passes the command kind | itself |
| `<EXT>/bridges/hooks/routing-state.ts` | `RoutingEntry` (52-90) gains required `origin`; `RoutingStateOperations` pick (168-182) and `createRoutingStateOperations` (185-...) gain the overlay members | `readonly options: ResolvedOptions` (89) |
| `<EXT>/bridges/hooks/runtime.ts` | `HooksRuntime` (97-...) and `createHooksRuntime` (345-...) gain the overlay store, start order, spent set, spent listener | `parsedConfigCache` (348) with `setParsedConfig` / `deleteParsedConfig` / `parsedConfigEntries` (415-425) |
| `<EXT>/bridges/hooks/event-router.ts` | `EventRouterRoutingState` pick (178-...); `rebuildRoutingTablesWith` (601-621) flattens the overlay after `collectAllCachedPlugins`; `pushGroupHandlers` (706-745) sets `origin`; `HooksRouting` (624-632) and `createHooksRouting` (638-651): `removePluginConfigFromCache` (644-646) also drops the plugin's overlay values, and a setter for the overlay joins the port | `flattenPluginIntoBuckets` (753-780) |
| `<EXT>/bridges/hooks/dispatch.ts` | `dedupeHooks` (228-237) takes the later `origin` and keeps every collapsed `once` copy; `runHooks` (262-272) marks spent copies | `{ ...first, handlerDecl: entry.handlerDecl }` (233) |
| `<EXT>/bridges/hooks/exec-result.ts:83-119` | an optional success flag on the result arms | `readonly postCompactRun?: PostCompactRun` (89, 100, 111, 118) |
| `<EXT>/bridges/hooks/dispatch-exec.ts` | `endedResult` (219-231) sets the flag from `HookExitFacts`; async lane (166-184) for R14 | `postCompactRunOf(facts, answer, ...)` (230) |
| `<EXT>/bridges/hooks/hook-env.ts` | `hookPathVars` (43-53) and `prepareHookEnv` (101-141): a skill origin sets no `CLAUDE_PLUGIN_DATA` and deletes the inherited one | `delete env.CLAUDE_EFFORT` (126-130) |
| `<EXT>/bridges/hooks/spawn-helpers.ts` | `planSpawn` (70-90) throws the `${CLAUDE_PLUGIN_DATA}` refusal for a skill origin | `namesPluginOption` + `throw new ShellFormOptionReferenceError(...)` (82-84) |
| `<EXT>/shared/errors-bridges.ts` | new refusal error class | `ShellFormOptionReferenceError` (337-351) |
| `<EXT>/orchestrators/skill-invocation.ts` | `SkillInvocationOutcome` `ok` arm (105-113) carries the hooks start; `fillSkill` (225-275) builds it; one start reader beside `stagedSkillSettings` (605-625) shares one private try/parse helper | `stagedSkillSettings`, `modelMayStart` (439-441), `trustedReadSkill` (426-432), `forkFrontmatterOf` use at 261 and 586 |
| `<EXT>/edge/skill-aliases.ts` | `registerSkillAliases` (185-194) takes the starter; the inline branch (262-266) calls it before `inline(model)` | the injected `invokeSkill` parameter (190-192) |
| `<EXT>/edge/skill-read.ts` | `SkillReadPorts` (30-35) and `DEFAULT_PORTS` (37-42) gain the start reader; `started` (92-102) calls the starter | `settingsOf` port and its try/catch |
| `<EXT>/index.ts` | create the starter after `createHooksRuntime` (160) and `createHooksRouting` (166); no-op starter under `child` (152); pass it to `registerSkillAliases` (506) and `registerSkillReadFill` (519); register the replay `session_start` handler after `registerHooksBridge` (287); set the spent listener | `registerRunSettingsEarly(pi, runRecord, toolLimitJudge)` (214) |
| `<EXT>/domain/plugin-resolver.ts` | `runStructuralStages` (940-972) gains one stage after `resolveHooks` | the `resolveHooks` call (963-966) |
| `<EXT>/domain/resolver-types.ts` | `ResolveContext` (354-...) gains an optional directory port | `readFileText?` and `statKind?` (369-370) |
| `<EXT>/orchestrators/plugin/info.ts` | none expected: `projectDroppedHookEntries` (789-815) renders any `droppedHooks` | |
| `<EXT>/bridges/skills/discover.ts`, `source-frontmatter.ts` | only with the R17 move: re-export or import from `domain/` | |
| tests | see Pattern Assignments and the R13 section | |
| docs and records | see "Records and docs" | |

## Pattern Assignments

### `<EXT>/orchestrators/skill-hooks-entry.ts` (session entry, D-RG10-02, R8)

**Analog:** `<EXT>/orchestrators/run-settings/run-entry.ts` (83 lines, read whole).

Header (lines 16-19) states the two rules this module must repeat: the entry holds only what JSON mode may print, and a forged entry is possible:

```ts
// The entry holds its state, two thinking levels, and those two models,
// nothing else: JSON mode prints every appended entry. Anyone who can write
// the session file can forge an entry, so only the last entry of this type on
// the branch counts, and one that does not parse counts as none.
```

Imports and type (21-27, 67-68):

```ts
import Type from "typebox";
import { Compile } from "typebox/compile";

import type { ExtensionContext } from "../../platform/pi-api.ts";

export const RUN_SETTINGS_ENTRY_TYPE = "claude-run-settings";
...
export type SessionBranch = ReturnType<ExtensionContext["sessionManager"]["getBranch"]>;
```

Union with `additionalProperties: false` on each arm (44-58), compiled once:

```ts
const RUN_SETTINGS_ENTRY = Type.Union([
  Type.Object({ state: Type.Literal("open"), restore: LEVEL, set: LEVEL, ... },
    { additionalProperties: false }),
  Type.Object({ state: Type.Literal("closed") }, { additionalProperties: false }),
]);
const RUN_SETTINGS_ENTRY_VALIDATOR = Compile(RUN_SETTINGS_ENTRY);
```

Reader (75-83) reads only the LAST entry, newest first:

```ts
export function lastRunSettingsEntry(branch: SessionBranch): RunSettingsEntry | undefined {
  for (const entry of [...branch].reverse()) {
    if (entry.type === "custom" && entry.customType === RUN_SETTINGS_ENTRY_TYPE) {
      return RUN_SETTINGS_ENTRY_VALIDATOR.Check(entry.data) ? entry.data : undefined;
    }
  }
  return undefined;
}
```

What differs: the new reader returns every entry after the last `boundary`, oldest first, and skips (with a debug line) an entry that does not parse instead of stopping. Reuse `SessionBranch` by importing it from `run-entry.ts` (orchestrators may import orchestrators) rather than declaring it twice. Arms: `started`, `spent`, `boundary` (research Q3). Scope arm: `Type.Union([Type.Literal("user"), Type.Literal("project")])`.

**Writer:** `<EXT>/orchestrators/run-settings/run-record.ts:256-259`, which carries the lint exemption this module needs:

```ts
function append(entry: RunSettingsEntry): void {
  // eslint-disable-next-line no-restricted-syntax -- D-RG5-02: a session state entry, not an output; JOUT-01 covers the notification entries
  pi.appendEntry(RUN_SETTINGS_ENTRY_TYPE, entry);
}
```

`eslint.config.js:179-185` bans every `.appendEntry(` call outside `shared/notification-dispatch.ts` (JOUT-01). Each new call site needs the same reasoned disable, citing D-RG10-02.

**Session boundary handler:** the only `session_start` handler of the extension that reads `event.reason` is the hooks bridge's (`event-router.ts:1865-1897`, `if (event.reason === "reload") { return; }` at 1895). `edge/run-settings.ts:112-119` is the shape of a small handler that wraps one record call in try/catch and debug-logs (NFR-2):

```ts
pi.on("session_start", async (_event, ctx) => {
  try {
    await record.sessionStarted(ctx.sessionManager.getBranch(), ctx.model, (ref) => ...);
  } catch (err) {
    logFailure("session_start", err);
  }
});
```

**Test analog:** `test/orchestrators/run-settings/run-entry.test.ts:1-40` builds branch entries by hand (`customEntry(id, customType, data)`, `levelEntry(id)`) and types them as `SessionBranch[number]`. Copy those two builders.

---

### `<EXT>/orchestrators/skill-hooks.ts` (starter and replay)

**State read analog:** `readScopes` in `<EXT>/orchestrators/skill-alias-state.ts:292-318`. It reads the project root only when Pi trusts the project, skips a scope whose state does not load with one debug line, and carries the one `no-await-in-loop` disable the project accepts here:

```ts
const roots = [resolved.getAgentDir(), ...(projectTrusted ? [path.join(cwd, ".pi")] : [])];
...
  // eslint-disable-next-line no-await-in-loop -- two scope roots, one state read each
  state = await resolved.loadState(path.join(root, "pi-claude-marketplace"));
} catch (err) {
  hookDebugLog(`skill aliases skip the state under ${root}: ${errorMessage(err)}`, "skills");
  continue;
}
```

Its dependency bag (87-108) is the injection pattern: `loadState`, `getAgentDir`, `readFile`, with a `DEFAULT_DEPENDENCIES` constant. The starter finds the plugin by the generated skill name in `resources.skills` of each record (`persistence/state-io.ts:179-190`).

**Plugin identity analog:** build the overlay value exactly as hydrate builds a cache entry, so the D-CF5-10 dedupe key matches the plugin copy:

- `hydrateTargets` (`event-router.ts:1144-1176`): skip `isRecordedButDisabled(plugin)` (1159), take `options: recordedOptionsOf(pluginRecord)` (1169) and `resolvedSource: pluginRecord.resolvedSource` (1168).
- `tryHydrateOnePlugin` (1197-1270): `asAbsolutePluginRoot(resolvedSource)` in try/catch with a debug line (1228-1236); `parseHooksConfig(raw, ifCtx, compileIfPredicate)` with `const ifCtx = { homedir: homedir(), cwd, projectRoot: cwd }` (1254-1255); the value written at 1261-1269:

```ts
routingState.setParsedConfig(cacheKey(scope, marketplace, pluginId), {
  scope, marketplace, pluginId, resolvedSource: branded,
  config: result.value, ifPredicates: result.ifPredicates, options,
});
```

`compileIfPredicate` lives in `bridges/hooks/if-field/index.ts`; `orchestrators/run-settings/limit-rules.ts` already imports it from there, so the edge is in use.

**Staged path for the replay (R19):** `stagedResourcesDir(root, "skill")` (`orchestrators/skill-alias-state.ts:149-156`) and the private `stagedFile` of `SKILL_KIND` (160): `path.join(stagedResourcesDir(root, "skill"), name, "SKILL.md")`. Containment: `assertPathInside(hooksDir, hooksJsonPath, ...)` at `event-router.ts:1211-1218` is the read-site guard to copy (`assertPathInside(stagedResourcesDir(root, "skill"), file, "skill hooks replay path")`), after `assertSafeName` on the entry's names.

**Rebuild after a write:** the orchestrator already gets `HooksRouting` (`index.ts:166`, `createHooksRouting(hooksRuntime, { readHooksJson })`); the five callers of `removePluginConfigFromCache` call `rebuildRoutingTables()` after it. Add the overlay setter to `HooksRouting` rather than handing the starter the whole runtime.

**Child no-op:** `const child = isSubagentChild(process.env);` (`index.ts:152`). The run record takes `child` the same way (`createRunRecord(pi, { child, ownSwitches })`, `run-record.ts:235-248`).

---

### Overlay in `runtime.ts`, `routing-state.ts`, `event-router.ts` (D-CF5-10, R2)

**Store analog:** `createHooksRuntime` (`runtime.ts:345-436`):

```ts
const parsedConfigCache = new Map<string, CacheEntry>();
...
setParsedConfig(key: string, entry: CacheEntry): void { parsedConfigCache.set(key, entry); },
deleteParsedConfig(key: string): void { parsedConfigCache.delete(key); },
parsedConfigEntries(): ReadonlyMap<string, CacheEntry> { return new Map(parsedConfigCache); },
```

A new member must be added in three places, or `createRoutingStateOperations` will not expose it: `HooksRuntime` (97-...), `RoutingStateOperations` (`routing-state.ts:168-182`) and its factory (185-...), and `EventRouterRoutingState` (`event-router.ts:178-...`).

**Rebuild analog** (`event-router.ts:601-621`): the plugin cache sorted by `collectAllCachedPlugins` (668-679), each flattened with `flattenPluginIntoBuckets`. The overlay values go after the loop at 614-616, in start order, through the same flatten. `rebuildRoutingTablesWith` has three callers: 648 (`HooksRouting`), 1822, and 1887 (`session_start`). Every one picks up the overlay with no change at the call site.

**Remove at once (R2):** `removePluginConfigFromCache` (644-646) only deletes the cache key today. Callers: `orchestrators/plugin/install-disable-cascade.ts:201`, `uninstall.ts:1188`, `enable-disable.ts:1985`, `update-swap.ts:1029`, `orchestrators/reset/reset.ts:192`.

**Dedupe** (`dispatch.ts:223-237`): the key (`handler-router.ts:44-54`) is `[resolvedSource, type, shell ?? "bash", command, args ?? null, if ?? ""]`. It does not hold `once` or `origin`, so a plugin copy and a skill copy collapse, and `handlerDecl` already comes from the later copy. `origin` must follow it.

**`once` chokepoint:** `runHooks` (`dispatch.ts:262-272`) returns `undefined` when the generation changed. Its four callers: 299 (`collectBucketOutcomes`), 487 (`runAndFold`), 1223, 1481.

---

### Required `origin` on `RoutingEntry` (R7, R13): test literals

Production writes `RoutingEntry` in two places: `pushGroupHandlers` (`event-router.ts:727-739`) and the spread in `dedupeHooks` (233). No other production site builds one.

Count at HEAD (`grep -rc "declarationIndex:" test features`): 192 lines in 20 files. **Fourteen of them are not routing entries**: `test/orchestrators/marketplace/remove.test.ts` uses `declarationIndex:` for a scope declaration index (`declarationIndex: syntheticIndex({...})`, 1004, 2255). That leaves **178 lines in 19 files**, all under `test/bridges/hooks/` and `test/architecture/` (`dispatch.test.ts` 119, `routing-state.test.ts` 15, `event-router.test.ts` 12, `spawn-helpers.test.ts` 7, `hook-env.test.ts` 6, `hooks-if-field.test.ts` 5, `dispatch-exec.test.ts` 2, and one each in `subagent-start`, `subagent-lifecycle`, `settle`, `runtime`, `on-failure`, `observed-subagent`, `model-switch`, `idle-notification`, `handler-router`, `event-adapters`, `async-rewake/registry`, and `architecture/hooks-async-rewake`). `features/` has none.

Two more shapes that a line-based edit after `declarationIndex:` misses:

- 12 shorthand lines `declarationIndex,` (11 in `dispatch.test.ts`, for example 3042 inside `.map((pluginId, declarationIndex) => ...)`, and 1 in `runtime.test.ts`).
- 3 one-line partials in `dispatch.test.ts:3819-3821` (`hookEntry({ pluginId: "demo", rawMatcher: "Bash", declarationIndex: 0, timeout: 5 })`). These pass overrides to a helper; the helper's base literal gets the field, and the partials need none.

A scripted edit can do it: insert `origin: PLUGIN_HOOK_ORIGIN,` after every line that matches `^\s*declarationIndex[:,]` in the 19 files (not `remove.test.ts`), add the import, run Prettier, then let `npm run typecheck` name the remainder. Many tests build entries through a local helper typed `RoutingEntry` (about 68 helper or typed sites in 17 files), so most edits land in helper bodies.

---

### Start reader in `orchestrators/skill-invocation.ts` (D-RG10-01, R10, D-RG8-06)

**Analog:** `stagedSkillSettings` (605-625):

```ts
const skill = trustedReadSkill(request, dependencies.getAgentDir());
if (skill === undefined) { return undefined; }
try {
  const { frontmatter } = parseFrontmatter(await dependencies.readFile(skill.location));
  return modelMayStart(frontmatter) ? runSettingsOf(frontmatter) : undefined;
} catch (err) {
  const kind = err instanceof Error ? err.name : typeof err;
  hookDebugLog(`a skill read start could not read the skill: ${kind}`, "run-settings");
  return undefined;
}
```

Move lines 612-624 into one private helper that returns the parsed frontmatter, and call it from both readers. A copy of the block fails `fallow dupes`. The hooks start is `undefined` when `readSkillRecord(frontmatter)?.hooks` is absent (R11: one debug line), when `forkFrontmatterOf(frontmatter) !== undefined` (R10), and, for a read, when `modelMayStart` is false.

**Typed path:** `fillSkill` (225-275) already computes `const fork = forkFrontmatterOf(parsed.frontmatter);` (261), and `invocationVariables` (187-203) already calls `readSkillRecord(frontmatter)` (192). Build the hooks start there and add it to the `ok` arm (105-113). `test/edge/skill-aliases.test.ts` has 11 `kind: "ok"` outcome literals with `settings:`; each gains the field.

**Generated name and scope:** `findBridgedSkill` (157-184) returns `{ name, location, baseDir, projectScope }`. Note `stagedSkillPath` (145-154), a private copy of the staged path that `stagedResourcesDir` also builds; the replay should use `stagedResourcesDir` (exported) and not add a third copy.

---

### Edge call sites

**Typed** (`edge/skill-aliases.ts:259-266`):

```ts
const subject: ForkSubject = { kind: "skill", shown: typed, commandId: "skill" };
const { fork, settings } = outcome;
const model = resolveRunModel(pi, ctx, settings?.model, subject, createInvocationId);
if (fork === undefined) {
  return inline(model);
}
```

The start goes just before `return inline(model)`. Do not put it inside `inline` (`inputResult`, 245-254): `runTypedFork`'s inline and refused ends call `inline()` too (`edge/fork-output.ts:185-195`). `registerSkillAliases` (185-194) has two defaulted parameters after `names`; `index.ts:506` passes four arguments. A required starter must come before the defaulted ones, or be defaulted to a no-op.

**Model read** (`edge/skill-read.ts:92-102`):

```ts
const started = async (request: SkillReadRequest, ctx: ExtensionContext): Promise<void> => {
  try {
    const settings = await settingsOf(request);
    if (settings !== undefined) { record.start(settings, ctx.model); }
  } catch (err) {
    const kind = err instanceof Error ? err.name : typeof err;
    hookDebugLog(`a skill read start failed: ${kind}`, "run-settings");
  }
};
```

`started` runs only from `inlineRead` (105-122). Replace `settingsOf` in `SkillReadPorts` (30-35) with the shared start reader, or add a port beside it; `test/edge/skill-read.test.ts` builds ports in three places (`settingsOf:`).

**Registration order:** `test/index.test.ts` pins every `pi.on` call with strong-mock, in order (for example `pi.on("session_start", runSettingsHealListener)` at 521, `pi.on("input", ...)` at 395, 515, 526). A new `session_start` handler adds one expectation in its place after the bridge's.

---

### Environment and refusal (`hook-env.ts`, `spawn-helpers.ts`)

`prepareHookEnv` (`hook-env.ts:101-141`) builds the environment for **both** spawn lanes: `dispatch-exec.ts:192` and `async-rewake/registry.ts:987` (with the marker `extra`). `planSpawn` is called at `dispatch-exec.ts:284` and `registry.ts:355`. So the skill rule lands once in each function and covers the async lane too.

Removal pattern (126-130):

```ts
if (transCtx.effort === undefined) {
  delete env.CLAUDE_EFFORT;
} else {
  env.CLAUDE_EFFORT = transCtx.effort.level;
}
```

`prepareHookEnv` also calls `await loc.pluginDataDir(entry.marketplace, entry.pluginId);` (110). For a skill origin the call is not needed for the environment.

Refusal pattern (`spawn-helpers.ts:82-84` and `shared/errors-bridges.ts:337-351`):

```ts
if (namesPluginOption(command)) {
  throw new ShellFormOptionReferenceError(`${entry.pluginId}@${entry.marketplace}`, command);
}
```

```ts
export class ShellFormOptionReferenceError extends Error {
  readonly plugin: string;
  readonly command: string;
  constructor(plugin: string, command: string) {
    super(`Hook from plugin ${plugin} references \${user_config.*} in a shell-form command. ...`);
    this.name = "ShellFormOptionReferenceError";
    ...
```

The throw reaches the catch of `dispatchHookExec` (`dispatch-exec.ts:195-210`), which returns `{ kind: "noop", failure: { kind: "run", error } }`.

---

### `once` success flag (R3, R14)

**Analog:** `postCompactRun`, a field that `endedResult` adds from `HookExitFacts` after the wire parse (`dispatch-exec.ts:219-231`):

```ts
function endedResult(entry, facts: HookExitFacts, answer, failure): HookExecResult {
  const result = failure ?? answer;
  if (entry.claudeEvent !== "PostCompact") { return result; }
  return { ...result, postCompactRun: postCompactRunOf(facts, answer, failure !== undefined) };
}
```

`HookExitFacts` holds `startFailed`, `timedOut`, `exitCode`, `stdout`, `stderr`. All three sync exits reach `endedResult`: the outer catch (209), the spawn `error` (357), and `close` (392). `postCompactRunOf` (`payloads/post-compact.ts:76-90`) already computes a `succeeded` value from the same facts. Set the new flag only when `!facts.startFailed && !facts.timedOut && facts.exitCode === 0` and the result is a `noop` without `failure` or a `mutate`. `withoutTimeoutFailure` (263-269) is why `kind` alone cannot tell success. The async lane returns early at 166-184.

---

### Domain reader and the 35-name table

**Inline-form parse:** `parseHooksValue(value, "inline")` (`domain/components/hooks.ts:328-350`) validates; `parseHooksConfig<P>(raw: string, ctx, compileIf)` (387-...) takes a JSON string and calls the private `buildIfPredicateMap` (452-466) and `compileGroupIfPredicates` (474-...). The `if` compiler is passed in (`CompileIfCallback<P>`, 93), so the domain reader takes it as a parameter and never imports `bridges/hooks/if-field`.

**Admitted list form** (`domain/components/hook-events.ts:55-70`):

```ts
const ADMITTED_EVENT_NAMES = [
  "SessionStart",
  ...
  "Notification",
] as const satisfies readonly ClaudeHookEvent[];
```

**Pinned table header** (`domain/components/hooks/claude-model-names.ts:1-6`): "The table holds the names of Claude Code 2.1.346." Pin the 35 names to the docs page date and Claude Code 2.1.348.

**Install lines (R12):** `invocationFieldWarnings` (`domain/invocation-frontmatter.ts:70-97`) is the line format: `` `[${sourceName}] unknown effort value ${shownValue(effort)} -- the session's thinking level applies` ``. `shownValue` (31-48) shows a non-string value by its kind.

---

### Resolver stage (D-RG10-05, R4, R5)

`runStructuralStages` (`domain/plugin-resolver.ts:940-972`) pushes each stage's boolean into `flags`. The new stage runs after `resolveHooks` (963-966) and gets `statKindOf(ctx)` and `readFileTextOf(ctx)` (109-115). Those two are the pattern for a new optional port with a Node default:

```ts
function readFileTextOf(ctx: ResolveContext): (p: string) => Promise<string> {
  return ctx.readFileText ?? ((p: string) => readFile(p, "utf8"));
}
```

`plugin-resolver.ts` already imports `node:fs`, so a `readdir` default needs no new edge. The skill directories are `componentPaths.skills` (`domain/component-paths.ts:48`, `resolver-types.ts:38`).

`recordHooksConfig` (`hooks-resolution.ts:79-109`) fills `unsupported`, `droppedHooks`, `hookTypeMismatches`, `hookMatcherMismatches`. Its first branch pushes `"hooks"` without checking; the `entryFormRefused` branch (149-154) checks `includes` first. The skill stage must check `includes` and append to the arrays, not replace them.

`info`: `projectDroppedHookEntries` (`orchestrators/plugin/info.ts:789-815`) collapses by `(event, matcher)` and renders any `droppedHooks`. No change is needed for R16.

---

### Harness

**New lib function:** in `features/lib/hook-files.ts`, beside `publishEntryRecordingHooks` (715-727), because it needs the private `recordingEventMap` (596-606) and `writeRecordingFiles` (619-648):

```ts
export async function publishEntryRecordingHooks(published, plugin, hooks): Promise<void> {
  await writeRecordingFiles(published, plugin, hooks, {});
  await setPublishedEntryField(published, plugin, "hooks", recordingEventMap(hooks));
}
```

The new function writes `skills/<skill>/SKILL.md` (path as `publishSkillFile`, `features/lib/skill-files.ts:50-59`) with `hooks: <JSON of recordingEventMap(hooks)>` through `writeRecordingFiles(published, plugin, hooks, { [file]: text })`, which also writes the scripts and reads every file back.

**New step:** copy `runs.steps.ts:146-153`:

```ts
Given(
  "the published plugin {string} of the marketplace {string} has these hooks, each recording its runs:",
  async function (this: ScenarioWorld, plugin: string, name: string, table: DataTable) {
    const hooks = parseRecordingHooks(table.raw());
    const file = await publishRecordingHooks(this.requirePublished(name), plugin, hooks);
    assert.strictEqual(await readFile(file, "utf8"), recordingHooksText(hooks));
  },
);
```

Layout rules (`.agents/skills/cucumber/rules/layout.md`): the step names a skill, so it goes under `features/step_definitions/skill/` (a topic module such as `frontmatter.steps.ts`, or `hooks.steps.ts`); the feature is `features/skill/hooks.feature` with `Feature: Skill hooks`.

**Reusable steps (confirmed):** runs tables `runs.steps.ts:185-200`; `RecordingHook.once?` (`hook-files.ts:117-...`); the scripted model and read rows (`features/skill/model-reads.feature:30-41`); session steps `session.steps.ts:79-189` ("the user has reloaded pi" 87, "the user starts a new pi session" 120, "the user reloads pi" 136, "the session holds no entry of the type {string}" 188-189); compaction, fork, and resume `hook/session.steps.ts:350, 427, 458, 497, 534`; terminal `addTuiExtension` (`features/support/world.ts:1411`) and `features/lib/idle-witness.ts`.

## Shared Patterns

### No throw past a Pi event (NFR-2)
**Source:** `edge/skill-read.ts:92-102`, `edge/run-settings.ts:112-119`. Every new handler and port call is in try/catch with one `hookDebugLog(<text>, "<tag>")`. The tag is free text (`shared/debug-log.ts:32`); the research proposes `skill-hooks`. Never log a command.

### Session entries are not output (JOUT-01)
**Source:** `run-record.ts:256-259`. Reasoned `eslint-disable-next-line no-restricted-syntax` on each `pi.appendEntry`.

### Injected dependencies with a default bag
**Source:** `SkillAliasDependencies` + `DEFAULT_DEPENDENCIES` (`skill-alias-state.ts:87-108`); `SkillReadPorts` + `DEFAULT_PORTS` (`skill-read.ts:30-42`).

### Trust and enabled checks
**Source:** `readScopes` (`skill-alias-state.ts:297-318`, project root only when trusted); `trustedReadSkill` (`skill-invocation.ts:426-432`); `isRecordedButDisabled` filter (`event-router.ts:1159`).

### Containment on a state-supplied name (NFR-10)
**Source:** `event-router.ts:1205-1218` (comment and `assertPathInside` at the read site).

## Boundary check

Zones from `.fallowrc.json` (printed this session):

| New module | Zone | Imports it needs | Allowed |
|---|---|---|---|
| `domain/skill-hooks.ts`, `domain/components/hooks/claude-hook-events.ts`, `domain/skill-hooks-resolution.ts` | domain | domain, `shared/`, `platform/pi-api.ts` (`parseFrontmatter`), `node:fs` default | yes (domain -> shared, platform) |
| `orchestrators/skill-hooks.ts` | orchestrators | `bridges/hooks` (runtime types, `HooksRouting`, `if-field`), `bridges/skills/skill-names.ts`, `persistence/state-io.ts`, `persistence/locations.ts`, domain, shared | yes |
| `orchestrators/skill-hooks-entry.ts` | orchestrators | `typebox`, `platform/pi-api.ts`, `orchestrators/run-settings/run-entry.ts` | yes |
| `edge/skill-aliases.ts`, `edge/skill-read.ts` (changed) | edge | `orchestrators/skill-hooks.ts`, `orchestrators/skill-invocation.ts` | yes (edge -> orchestrators) |
| `index.ts` (changed) | entry | orchestrators, `bridges/hooks` | yes |
| `bridges/skills/stage.ts` (changed) | bridges-skills | `domain/skill-hooks.ts` for the R12 lines | yes |
| `bridges/hooks/*` (changed) | bridges-hooks | the spent listener is a callback type, no orchestrator import | yes |

No edge is outside the allow-list. Two rules to keep: no module under `bridges/hooks/` may import the entry module (bridges-hooks may not import orchestrators), so the spent entry goes out through a listener set at factory time; and `domain/` may not import `bridges/skills/discover.ts`, so R17 either moves the pure rule to `domain/` (and `discover.ts` imports it from there, bridges-skills -> domain is allowed) or the resolver gets a port. ESLint BLOCK F gates the new orchestrator modules; none of them names the git surface, so none joins `NETWORK_SEAMS`. BLOCK C ledger zones are untouched.

## Pinned old state at HEAD (confirmed)

Read at HEAD:

| File | Line | Text today | After |
|---|---|---|---|
| `features/skill/frontmatter.feature` | 76-102 (skill `audit`, `hooks: {}` at 83), result line 99 | `[audit] dropped fields: paths, hooks` | `[audit] dropped fields: paths` |
| `features/slash-command/frontmatter.feature` | 65 (`hooks: {}`), 81 | `[audit] dropped fields: paths, hooks` | unchanged (a command keeps `hooks`) |
| `test/domain/invocation-frontmatter.test.ts` | 20/22, 30/37, 42/48 (`DROPPED_ROWS`, no kind today) | `[greet] dropped fields: paths, hooks`, `... hooks, paths` | rows split by kind |
| `test/domain/invocation-frontmatter.test.ts` | 94 | `Object.setPrototypeOf(frontmatter, { hooks: {} })` (an inherited key is not named) | keep; give it a kind |
| `test/bridges/commands/staged-command.test.ts` | 386, 398 | `[deploy] dropped fields: hooks, paths` | unchanged |
| `test/bridges/skills/stage.test.ts` | 1448 | duplicate skill `tool` with `hooks: {}` that discovery skips | unchanged (proves R5's same-skill rule) |
| `<EXT>/domain/invocation-frontmatter.ts` | 15-20 | `"hooks"` with "Hooks scoped to one component; Pi installs hooks per plugin only." | `hooks` on the command list only |
| `<EXT>/domain/components/hooks/schema.ts` | 14-16 | "D-CF5-17: Claude Code honors `once` only for hooks in skill frontmatter, so a plugin hook keeps the field and the bridge ignores it." | still true for a plugin hook; may add the skill case |
| `docs/skills-commands-compatibility.md` | 94 | "`hooks` and `paths` are dropped." | `paths` dropped; `hooks` dropped for a command, honored for a skill |
| `docs/research/parity-gaps/skills-commands.md` | 85, 162, 340-346 (SKILL-12) | `hooks` dropped; SKILL-12 proposed | SKILL-12 closed |
| `docs/hooks-compatibility.md` | 718 (`once` row), 996 (list item "`once` on a plugin hook, as upstream (D-CF5-17)"), 962 (dedupe row) | `once` ignored | honored for a skill's hooks; dedupe row adds the skill copy |
| `features/skill/model-reads.feature` | 41 | the record line `pi-claude-marketplace: {"names":...,"pluginRoot":...,"pluginData":...}` | unchanged for a skill without `hooks` |

The record line is pinned in 48 places in 10 files (`grep -rn 'pi-claude-marketplace: {'`), among them `features/plugin/{install,update}-dependencies.feature`, `features/skill/{model-reads,sibling-links,root-source-entries,run-tool-limits}.feature`, `features/workflow/references.feature`, `test/bridges/skills/{skill-names,stage}.test.ts`, `test/bridges/commands/staged-command.test.ts`. None of their skills declares `hooks`, so writing the field only when the value is a mapping keeps all of them.

## Records and docs

| New or changed | Analog |
|---|---|
| PROJECT.md rows D-RG10-01 to D-RG10-05 | D-RG9-01 to D-RG9-04 at `.planning/PROJECT.md:2928-2931`, D-RG8-01 at 2922 (title form "(runtime-gaps, Phase N, settled autonomously, pending the maintainer's review)") |
| Amendments of D-CF1-05 (2491), D-CF2-08 (2511), D-CF3-09 (2559), D-CF5-17 | the "Amended by D-RG7-07 (...)" sentences at the end of the D-CF1-05 row (2491) |
| `.planning/REQUIREMENTS.md:80` (FMRUN-06) and `.planning/ROADMAP.md:471` (Phase 10 criterion 2) | both still name `run_plugin_command` |
| `docs/research/claude-skill-hooks.md` | `docs/research/claude-idle-notification.md` |
| `docs/hooks-compatibility.md` new section on skill hooks | `### Notification` (472-...) and `### Hook sources` (926-...) |
| `docs/env-vars.md` | the hook paragraph at line 11 names what `prepareHookEnv` sets; a skill hook gets no `CLAUDE_PLUGIN_DATA` |
| `.planning/codebase/ARCHITECTURE.md`, `STACK.md` | the run-settings bullets of ARCHITECTURE.md (orchestrators layer) |

## No Analog Found

None. The overlay, the `once` removal, and the replay are new logic, but each has a shape to copy: the parsed-config cache, the `postCompactRun` field, and the run settings entry.

## Corrections to the research

1. The research's line numbers were taken at `30d78b9f`; HEAD is `0db1e4f2`, which changes no source. They hold except as listed.
2. R13 count: "`declarationIndex:` appears 192 times in 20 files" counts 14 lines of `test/orchestrators/marketplace/remove.test.ts`, which are a scope declaration index, not a routing entry. The routing entries are 178 lines in 19 files, plus 12 shorthand `declarationIndex,` lines (11 in `dispatch.test.ts`, 1 in `runtime.test.ts`) that "add `origin` after each `declarationIndex:` line" misses. The scripted edit must exclude `remove.test.ts` and match `declarationIndex[:,]`.
3. The overlay members must also go into `RoutingStateOperations` and `createRoutingStateOperations` (`routing-state.ts:168-194`) and the `EventRouterRoutingState` pick (`event-router.ts:178-...`). Plan 04 lists only `runtime.ts` and `event-router.ts`.
4. The refusal error's analog lives in `shared/errors-bridges.ts` (`ShellFormOptionReferenceError`, 337-351), not `shared/errors.ts`. Put the new class beside it.
5. The success flag has a ready pattern the research does not name: `endedResult` (`dispatch-exec.ts:219-231`) decorates every sync result from `HookExitFacts`, as `postCompactRun` does. The `close` handler is at 363-394, not 366-393.
6. `prepareHookEnv` serves both lanes (`dispatch-exec.ts:192`, `async-rewake/registry.ts:987`), and `planSpawn` both (`dispatch-exec.ts:284`, `registry.ts:355`). The skill rules land once each and cover async hooks; no change in `registry.ts` is needed for the environment or the refusal.
7. `test/domain/invocation-frontmatter.test.ts` pins are at 22, 37, and 48, not 49.
8. `features/skill/model-reads.feature` pins the record line at 41, not 39.
9. The idle clock reads `getRoutingBucket("Notification")` at `idle-notification.ts:111` and 175, not in ranges 104-113 and 163-182 as a whole.
10. `docs/hooks-compatibility.md:996` ("`once` on a plugin hook, as upstream (D-CF5-17)") is a second `once` pin that the research's table leaves out.
11. Two D-CF rows beside D-CF1-05 name `hooks` as dropped and need the amendment too: D-CF2-08 (skills bridge, `PROJECT.md:2511`) and D-CF3-09 (commands bridge, 2559; it keeps `hooks` but "Pins D-CF1-05" lists it).
12. Every `pi.appendEntry` outside `shared/notification-dispatch.ts` trips `no-restricted-syntax` (`eslint.config.js:179-185`, JOUT-01). The research's entry pattern does not mention the reasoned disable that `run-record.ts:257` carries.
13. `registerSkillAliases` (`edge/skill-aliases.ts:185-194`) has two defaulted parameters after `names`, so a new required starter cannot go last; and `orchestrators/skill-invocation.ts` holds a private `stagedSkillPath` (145-154) that duplicates `stagedResourcesDir`. Use the exported one for the replay.
14. `test/edge/skill-aliases.test.ts` builds 11 `kind: "ok"` outcomes with `settings:`; adding a required field to the `ok` arm touches each. Plan 05's file count does not include it.

## Metadata

**Analog search scope:** `<EXT>/{bridges/hooks,bridges/skills,bridges/commands,domain,domain/components,orchestrators,orchestrators/run-settings,edge,persistence,shared}`, `index.ts`, `test/{bridges,domain,orchestrators,edge,architecture}`, `test/index.test.ts`, `features/{lib,step_definitions,skill,slash-command,hook}`, `docs/`, `.planning/{PROJECT,REQUIREMENTS,ROADMAP}.md`, `.fallowrc.json`, `eslint.config.js`
**Files scanned:** about 55
**Pattern extraction date:** 2026-12-19
