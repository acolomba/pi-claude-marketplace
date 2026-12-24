# Phase 2: Hook Sources - Pattern Map

**Mapped:** 2026-12-14
**Files analyzed:** 22 (new or modified)
**Analogs found:** 21 / 22

Paths below are relative to the repository root; `E/` = `extensions/pi-claude-marketplace/`. Every analog named is git-tracked source.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `E/domain/hooks-composition.ts` (NEW) | domain utility (pure, injected reads) | transform / file-I/O (injected) | `E/domain/hooks-resolution.ts` | exact |
| `test/domain/hooks-composition.test.ts` (NEW) | test | — | `test/domain/hooks-resolution.test.ts` (`fileTree` fake) | exact |
| `E/domain/components/hooks.ts` (add `parseHooksValue`) | parser | transform | itself (`parseHooksConfig`, `hooksCandidate`) | exact |
| `E/domain/hooks-resolution.ts` (rewire `resolveHooks`, drop `declaresUnloadedHooks`, `elementDeclaresOtherHooks`, `referencedFilesDeclareModule`) | domain | transform | itself | exact |
| `E/domain/plugin-resolver.ts` (strict:false check; arm fields) | resolver | transform | `preflightStages` short-circuits; `materializableFields` | exact |
| `E/domain/resolver-types.ts` (type-only arm fields) | type | — | `declaredUserConfig: Type.TOptional<Type.TUnsafe<...>>` | exact |
| `E/domain/manifest.ts` (MM-5 comment) | doc comment | — | — | n/a |
| `E/shared/probe-classifiers.ts` (conflict arm + constant) | classifier | transform | `USER_CONFIG_MALFORMED_NOTE` arm | exact |
| `E/orchestrators/plugin/install.messaging.ts` (conflict arm) | classifier | transform | `userConfigNoteReasons` / `MANIFEST_ESCAPE_NOTE` arm | exact |
| `test/architecture/cross-surface-reason-parity.test.ts` (rows) | architecture test | — | its own note table, lines 48-122 | exact |
| `E/bridges/hooks/stage.ts` (`namedFiles` re-check) | bridge | file-I/O | `createWriteHookConfig` | exact |
| `E/orchestrators/plugin/install-outcome.ts` (`hooksPhase`) | orchestrator phase | CRUD (stage write) | itself lines 1455-1474 | exact |
| `E/orchestrators/plugin/update-swap.ts` (`commitUpdateHooks`, `refreshHooksCacheAfterUpdate`) | orchestrator | CRUD | `install-outcome.ts` `hooksPhase` | role-match |
| `E/orchestrators/plugin/install-flow-ledger.ts` (`hydrateInstalledHooks`) | orchestrator | event (router fill) | `E/bridges/hooks/event-router.ts` 986-1040 (staged-copy read) | exact |
| `E/orchestrators/plugin/enable-disable.ts` (R9, R10) | orchestrator | event | same as above | exact |
| `install-cascade.ts`, `install-flow-results.ts` (`HydratableMember`) | type plumbing | — | `hooksConfigPath` field today | exact |
| `E/orchestrators/plugin/info.ts` (`readHookSummaryEntries`, `previewFileAdvisories`) | read-only projector | request-response | itself (`hookTypeMismatches` route) | exact |
| `E/orchestrators/plugin/shared.ts` (entry-form note text, if added) | text helper | transform | `hookTypeMismatchText` lines 188-196 | exact |
| `features/lib/hook-files.ts` (writer for named file / plugin.json / entry) | test harness | file-I/O | `publishRecordingHooks`, `recordingHooksText` | exact |
| `features/step_definitions/hook/runs.steps.ts` (new Given) | cucumber step | — | the `has these hooks, each recording its runs:` step | exact |
| `features/hook/sources.feature` (NEW) + `configuration.feature` rewrites | cucumber feature | — | `features/hook/configuration.feature` 76-104 | exact |
| `test/architecture/catalog-uat/fixtures/plugin-info.ts` + `catalog-contract.test.ts` | catalog fixture | — | `"available-with-hook-type-mismatch-note"` (line 257), `EXPECTED_UTF8_BYTES` (line 22) | exact |
| `docs/research/claude-hook-sources.md`, `docs/hooks-compatibility.md`, `docs/output-catalog.md`, `.planning/PROJECT.md`, `.planning/BACKLOG.md` | docs | — | copy of `02-UPSTREAM-PROBE.md`; existing doc sections | no code analog |

## Pattern Assignments

### `E/domain/hooks-composition.ts` (NEW, pure domain, injected reads)

**Analog:** `E/domain/hooks-resolution.ts`

**Imports** (lines 1-12). Same zone only (`domain/`, `shared/`):
```ts
import { homedir } from "node:os";
import path from "node:path";

import { resolveContainedComponentPath, type ComponentPathResolution } from "./component-paths.ts";
import { parseHooksConfig, type DroppedHook, type HooksConfig, type MismatchedHook } from "./components/hooks.ts";

import type { StatKindReader } from "./resolver-types.ts";
```

**Injected reads** (lines 37-42):
```ts
interface HooksReadDependencies {
  readonly statKind: StatKindReader;
  readonly readFileText: (path: string) => Promise<string>;
}
const DEFAULT_HOOKS_RELATIVE_PATH = path.join("hooks", "hooks.json");
```
Add a `debug: (line: string) => void` sink here; the resolver binds it to `hookDebugLog`.

**Read one file, map failure to the `malformed hooks.json:` note** (lines 44-71):
```ts
if ((await dependencies.statKind(hooksPath)) !== "file") { return { ok: true }; }
const raw = await dependencies.readFileText(hooksPath);
const cwd = process.cwd();
const ifContext = { homedir: homedir(), cwd, projectRoot: cwd };
const noopCompileIf = JSON.parse.bind(JSON, "null") as () => null;
const parsed = parseHooksConfig(raw, ifContext, noopCompileIf, { skipIfMap: true });
if (!parsed.ok) { return { ok: false, reason: `malformed hooks.json: ${parsed.reason}` }; }
```
Every new malformed case keeps the `malformed hooks.json: ` prefix with Claude Code's text after it, so neither classifier ladder changes.

**Path containment + same-file rule** (lines 96-110, 152-159): reuse the resolve-then-compare shape:
```ts
const contained = await resolveContainedComponentPath(pluginRoot, raw, "hooks reference");
if (!contained.ok || probed.has(contained.absolutePath)) { return false; }
probed.add(contained.absolutePath);
...
return contained.ok && contained.absolutePath === defaultPath;   // D-CF5-27
```
`!contained.ok` (cause `absolute`/`escape`) now means malformed: `malformed hooks.json: Path escapes plugin directory: <raw> (hooks)`. `absolutePath` is lexical (RESEARCH Pitfall 1): symlinks refuse, they do not dedupe.

**Field walking** (lines 78-88 `hooksFieldPaths`, 141-144 `declaresHooksValue`): keep the `""`/`null` "declares nothing" rule; walk array elements in declared order.

**Sequential loop with reasoned disable** (lines 131-136):
```ts
for (const raw of references) {
  // eslint-disable-next-line no-await-in-loop -- <reason naming the order constraint>
```
Manifest elements must load in order, so the same disable pattern applies.

**Record into resolution** (lines 221-238 `recordHooksConfig`): keep `unsupported.push("hooks")` + `droppedHooks` on dropped, `hookTypeMismatches` on mismatched, `supported.push("hooks")` + `orphanRewake` (`hasOrphanRewake`, 205-219) on a non-empty value. Replace `hooksConfigPath = DEFAULT_HOOKS_RELATIVE_PATH` with the composed value field.

**Partition once:** call `partitionHooks` (`E/domain/components/hooks/partition.ts`) on the composed raw map after the per-event override, not per source.

---

### `test/domain/hooks-composition.test.ts` (NEW)

**Analog:** `test/domain/hooks-resolution.test.ts` lines 1-50

```ts
import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";

import { resolveHooks } from "../../extensions/pi-claude-marketplace/domain/hooks-resolution.ts";

function fileTree(nodes: Record<string, string | Error>): {
  reads: string[];
  statKind: (candidate: string) => Promise<"file" | "dir" | null>;
  readFileText: (candidate: string) => Promise<string>;
} { ... reads.push(candidate) ... }
```
Reuse the `fileTree` shape (path-keyed, records reads) so tests can assert "the standard file is read once" and "no refused path is read". Note: `resolveContainedComponentPath` hits the real filesystem through `assertPathInside`, so path cases need a real `mkdtemp` plugin root (as the existing escape tests at hooks-resolution.test.ts:490/607 do). Titles cite D-RG2-01/02, HSRC-0N.

---

### `E/domain/components/hooks.ts` (add `parseHooksValue`)

**Analog:** itself, `parseHooksConfig` lines 278-336 and `hooksCandidate` lines 164-170.

Split point: everything after `JSON.parse` (lines 293-335) moves into `parseHooksValue(value, form, ctx, compileIf, options)`; `parseHooksConfig` keeps its signature and calls it with `"standard-file"`:
```ts
const declaresModule = isModuleWrapper(parsed);
const candidate = hooksCandidate(parsed);          // "standard-file" form only
if (!HOOKS_VALIDATOR.Check(candidate)) {
  const detail = firstHookValidationDetail(candidate);
  const reason = `hooks.json failed schema validation: ${detail}`;
  hookDebugLog(reason);
  return { ok: false, reason };
}
const partition: HooksPartition = partitionHooks(candidate);
```
- `named-file`: require an object with `hooks` (object) or `modules` (array); else `ok:false` with ``hooks.json must have `hooks` (the hook matchers) or `modules` (hooks modules), or both``. Use `isPluginWrapper` / `isModuleWrapper` (lines 131-156) as the checks.
- `inline`: candidate = value, never unwrapped.
- If the composer needs the validated map before partitioning, export a smaller validate step; it must have a production consumer in the same commit (fallow dead-code).

Error results stay `{ ok: false; reason }` (`HookConfigParseResult`, lines 230-239). No throws.

---

### `E/domain/plugin-resolver.ts`

**strict:false short-circuit analog:** `preflightStages` lines 625-649:
```ts
if (isReservedRecordKey(entry.name)) {
  return {
    kind: "unavailable",
    result: unavailable(entry.name, [
      ...partial.notes,
      `malformed marketplace entry: plugin name "${entry.name}" is reserved`,
    ]),
  };
}
```
Place the conflict check after the manifest read returns non-null, before `runStructuralStages`; read `strict` with `Object.hasOwn(entry, "strict") && entry.strict === false` (do not add it to `PLUGIN_ENTRY_SCHEMA`).

**Call site** lines 896-903 (the single `resolveHooks` call):
```ts
await resolveHooks(
  { pluginRoot, entry, manifest, resolution: partial },
  { statKind: statKindOf(ctx), readFileText: readFileTextOf(ctx) },
),
```
Add the debug sink here. Rewrite the comment at 896-898.

**Arm field spread** lines 188-196 (`materializableFields`):
```ts
...(partial.hooksConfigPath !== undefined && { hooksConfigPath: partial.hooksConfigPath }),
...(partial.hookTypeMismatches !== undefined && { hookTypeMismatches: partial.hookTypeMismatches }),
```
New fields (composed value, named files, entry-form flag) follow this conditional-spread form; update the `emptyResolution` comment at 125-127.

---

### `E/domain/resolver-types.ts`

**Analog:** lines 195 and 222-224:
```ts
hooksConfigPath: Type.TOptional<Type.TString>;
// D-PG10-23: the parsed option schema as declared, present only when the
// plugin declares `userConfig`. It holds no value a user typed.
declaredUserConfig: Type.TOptional<Type.TUnsafe<UserConfigSchema>>;
```
New: `hooksConfig: Type.TOptional<Type.TUnsafe<HooksConfig>>`, `hooksNamedFiles: Type.TOptional<Type.TArray<Type.TString>>`, `hooksEntryFormRefused: Type.TOptional<Type.TLiteral<true>>` (pattern of `mcpBundle`, line 194). Type-only; never persisted (GEN-01 holds; check `PERSISTED_HOOK_ENTRY_SCHEMA`, `E/persistence/state-io.ts:69-72`).

---

### `E/shared/probe-classifiers.ts` and `E/orchestrators/plugin/install.messaging.ts`

**Constant analog** (`probe-classifiers.ts` 157-162):
```ts
/**
 * D-PG10-05: the prefix of `domain/plugin-resolver.ts`'s note for a
 * `userConfig` that fails Claude Code's schema. ...
 */
export const USER_CONFIG_MALFORMED_NOTE = "malformed userConfig";
```
New: an exported tail constant (` has conflicting manifests: both plugin.json and marketplace entry specify components. Set strict: true in marketplace entry or remove component specs from one location.`), matched with `endsWith`, cited D-RG2-03.

**Arm analog** (`classifyResolverNote`, 254-263), placed before `includes("lspServers")` (269):
```ts
if (note.startsWith(USER_CONFIG_MALFORMED_NOTE)) {
  return "invalid manifest";
}
```
**Mirror** in `install.messaging.ts` `classifyResolverReason` 646-657, before `includes("source")` (659):
```ts
if (reason.startsWith(MANIFEST_ESCAPE_NOTE)) {
  return ["unreadable manifest"];
}
```
The hooks prefix ladders (`probe-classifiers.ts` 227-234, `install.messaging.ts` 541-548 `isHooksResolverNote`) stay unchanged when every new malformed note reuses `malformed hooks.json:`.

### `test/architecture/cross-surface-reason-parity.test.ts`

**Analog:** the table at lines 48-108 plus the loop at 109-122:
```ts
{
  note: "malformed hooks.json: hooks.json failed schema validation: /description: expected array",
  reason: "unsupported hooks",
},
...
{ note: 'malformed userConfig: userConfig option "lspServers" is not an object', reason: "invalid manifest" },
```
Add one row per new malformed text (`Path escapes plugin directory: ...`, the wrapper sentence, `Path not found: ...`) and conflict rows, including a plugin name containing `lspServers` and `source` (Pitfall 6).

---

### `E/bridges/hooks/stage.ts` (`namedFiles` stage-time re-check)

**Analog:** `createWriteHookConfig` lines 222-262:
```ts
export interface WriteHookConfigInput {
  readonly locations: ScopedLocations;
  readonly pluginName: string;
  readonly pluginRoot: string;
  readonly hooksValue: unknown;
}
...
assertSafeName(pluginName, "hooks bridge plugin name");
await assertNoSymlinkEscapeInHooksSubtree(inspector, pluginRoot);
const target = hookConfigPathFor(locations, pluginName);
await assertPathInside(locations.hooksDir, target, "hooks bridge write target");
await atomicWriteJson(target, hooksValue);
```
Add `readonly namedFiles?: readonly string[]` and loop `await assertPathInside(pluginRoot, file, "hooks file")` before the write (reasoned `no-await-in-loop` disable, or `Promise.all`). Update the ordered-steps doc block at 234-244. Keep `hookConfigPathFor` private (comment at 40-48, D-57-03).

---

### `E/orchestrators/plugin/install-outcome.ts` (`hooksPhase`, R4/R5) and `update-swap.ts` (R6/R8)

**Analog:** `install-outcome.ts` lines 1455-1474 (today's re-read to delete):
```ts
do: async (installCtx) => {
  logHookTypeMismatches(installCtx.plugin, installCtx.resolved.hookTypeMismatches);
  if (installCtx.resolved.hooksConfigPath === undefined) {
    return;
  }
  const raw = await readFile(path.join(installCtx.resolved.pluginRoot, installCtx.resolved.hooksConfigPath), "utf8");
  const ifCtx = { homedir: homedir(), cwd: installCtx.cwd, projectRoot: installCtx.cwd };
  const parsed = parseHooksConfig(raw, ifCtx, compileIfPredicate);
  if (!parsed.ok) { throw new Error(`hooks.json re-parse failed: ${parsed.reason}`); }
```
Target: keep the `logHookTypeMismatches` line and the early return (on the new field), drop the read/parse, pass `resolved.hooksConfig` and `resolved.hooksNamedFiles` to `writeHookConfig`, project `hookEntries` with `projectHookSummaryEntries`. Rewrite the comment block 1444-1454. Remove now-unused imports (`readFile`, `homedir`, `parseHooksConfig`, `compileIfPredicate`) only if this change orphaned them. `update-swap.ts` `commitUpdateHooks` (around 1042, 1155-1163) follows the same shape; keep its `removeHookConfig` branch.

---

### Router fills from the staged copy: `install-flow-ledger.ts` (R11), `enable-disable.ts` (R9/R10), `update-swap.ts` `refreshHooksCacheAfterUpdate` (R7)

**Analog (target pattern):** the load's read, `E/bridges/hooks/event-router.ts` 993 and 1034-1040:
```ts
hooksJsonPath: path.join(loc.hooksDir, slug, "hooks.json"),
...
try {
  await assertPathInside(hooksDir, hooksJsonPath, "hooks.json hydrate path");
} catch (err) {
  hookDebugLog(`hydrate: containment violation for ${scope}/${marketplace}/${pluginId} at ${hooksJsonPath}: ${errorMessage(err)}`);
  return;
}
```
**Current site to change:** `install-flow-ledger.ts` 396-419:
```ts
const withHooks = args.members.flatMap((member) =>
  member.hooksConfigPath === undefined
    ? []
    : [{ member, hooksJsonPath: path.join(member.pluginRoot, member.hooksConfigPath) }],
);
...
// eslint-disable-next-line no-await-in-loop -- hydrates one member at a time, as /reload does
await args.hooksRouting.readAndCachePluginHooks({ scope, marketplace, plugin: member.name, resolvedSource: asAbsolutePluginRoot(member.pluginRoot), hooksJsonPath, ...
```
Build the path from `locationsFor(scope, cwd).hooksDir` (Pitfall 4), join inline, `assertPathInside` before the read. `HydratableMember` (`install-cascade.ts` 466/1272, `install-flow-results.ts` 91/409) swaps `hooksConfigPath` for a boolean signal. The `fallow-ignore-next-line code-duplication` marker on `hydrateReEnabledMemberHooks` in `enable-disable.ts` must be deleted and re-checked with `npx fallow dupes` (or replaced by one shared helper).

---

### `E/orchestrators/plugin/info.ts` (R13/R14, entry-form note)

**Projection analog:** `readHookSummaryEntries` 814-839 (drop the disk read, keep the projection):
```ts
const parsed = { value: {}, dropped: [], ...result };
const supported = projectHookSummaryEntries(parsed.value);
const dropped = projectDroppedHookEntries(parsed.dropped);
return [...supported, ...dropped];
```
New input is the arm's `hooksConfig` + `droppedHooks`. Use the strict projection whenever the arm carries any of value/dropped/mismatched (Pitfall 3); lenient reader only for the unavailable arm.

**Typed-field-to-note analog:** `previewFileAdvisories` 1107-1139:
```ts
resolved: {
  ...
  readonly hookTypeMismatches?: MaterializablePlugin["hookTypeMismatches"];
},
...
notes: [
  ...
  ...(resolved.hookTypeMismatches ?? []).map((hook) => hookTypeMismatchText(hook)),
],
```
Add `readonly hooksEntryFormRefused?: true` and push the fixed Claude Code sentence. Put the sentence constant beside `hookTypeMismatchText` in `E/orchestrators/plugin/shared.ts` (188-196).

---

### Cucumber harness: `features/lib/hook-files.ts`, `features/step_definitions/hook/runs.steps.ts`

**Writer analog:** `recordingHooksText` (596-605) and `publishRecordingHooks` (612-639):
```ts
export function recordingHooksText(hooks: readonly RecordingHook[]): string {
  const events: Record<string, unknown[]> = {};
  for (const hook of hooks) {
    const groups = events[hook.event] ?? [];
    groups.push({ matcher: hook.matcher, hooks: [recordingHandler(hook)] });
    events[hook.event] = groups;
  }
  return `${JSON.stringify({ hooks: events }, null, 2)}\n`;
}
...
await writePublishedPluginFiles(published, plugin, {
  "hooks/hooks.json": recordingHooksText(hooks),
  ...Object.fromEntries(scripts),
});
```
Factor the event-map build out so one writer can target `hooks/hooks.json`, a named file (wrapped), the `plugin.json` `hooks` field (bare map or array element, keeping `name`/`version`), or the entry's inline `hooks` in `marketplace.json`. Same dir/file publication guard.

**Step analog:** `runs.steps.ts` 131-138:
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
New step reads back what it wrote, as this one does.

**No-plugin.json analog:** `features/step_definitions/mcp-server/sources.steps.ts` 50-56 over `removePublishedPluginManifest` (`features/lib/mcp-server-files.ts` 261-280). A hooks-worded step can reuse that helper; `check:features` fails on an unused step.

### `features/hook/sources.feature` (NEW) and `configuration.feature`

**Analog:** `configuration.feature` 76-104 ("A manifest that names the convention hooks file keeps the plugin available"): `Given the marketplace "fixtures" is published as a dir source`, `offers these plugins:`, the recording-hooks step, the `has the file ".claude-plugin/plugin.json" with this text:` docstring, `is added to the project scope`, `When the user runs "/claude:plugin info demo@fixtures"`, `Then the result has these fields:` with `plugin components hooks`, `plugin reasons`, `plugin status`. Lines 7-37, 39-74, 106-124 flip (RESEARCH "Tests that pin D-CF5-20"). Run assertions: `the hooks record these runs:` / `... in any order:` (order of groups pinned only in unit tests).

### Catalog: `test/architecture/catalog-uat/fixtures/plugin-info.ts`, `catalog-contract.test.ts`

**Analog:** the `"available-with-hook-type-mismatch-note"` fixture at `plugin-info.ts:254-273` (D-RG1-02 comment, note strings), and `EXPECTED_UTF8_BYTES = 64_234` at `catalog-contract.test.ts:22`, which moves with every new `docs/output-catalog.md` state.

## Shared Patterns

### Note-to-reason routing
**Source:** `E/shared/probe-classifiers.ts` 226-274 and `E/orchestrators/plugin/install.messaging.ts` 541-665
**Apply to:** every new resolver note. Reuse `malformed hooks.json:` for every malformed source; only the strict:false conflict gets a new arm, in both files, before the substring arms, plus parity rows.

### Containment (NFR-10)
**Source:** `E/domain/component-paths.ts` `resolveContainedComponentPath` (resolve time), `assertPathInside` (stage and read time), `E/bridges/hooks/event-router.ts` 1034-1040 (read-side pattern).
**Apply to:** composer path elements, `writeHookConfig`, every new staged-copy router fill.

### Debug output (OBS-01)
**Source:** `hookDebugLog` from `E/shared/debug-log.ts`; `logHookTypeMismatches` in `E/orchestrators/plugin/shared.ts` 198-210 as the call-shape example. The composer takes an injected sink; the resolver binds `hookDebugLog`.

### Typed resolver field, not notes, for user-visible text
**Source:** the `hookTypeMismatches` route: `hooks-resolution.ts` 25/228 -> `plugin-resolver.ts` 193-195 -> `resolver-types.ts` 204-212 -> `info.ts` 1116/1136 -> catalog fixture + byte count.
**Apply to:** the entry path/array form note (and any unavailable-case text if the planner adds a channel; Open Question 1).

### Error shape
Domain returns discriminated `{ ok: false; reason }` results, no throws (`parseHooksConfig`, `readHooksConfig`). Orchestrators throw typed errors only for defensive invariants.

## No Analog Found

| File | Role | Reason |
|---|---|---|
| `docs/research/claude-hook-sources.md` and the other doc/record edits | docs | Copy of `02-UPSTREAM-PROBE.md` plus prose; follow `.agents/skills/simple-english` and the existing doc sections. |

## Metadata

**Analog search scope:** `E/domain/`, `E/bridges/hooks/`, `E/orchestrators/plugin/`, `E/shared/`, `features/lib/`, `features/step_definitions/`, `features/hook/`, `test/domain/`, `test/architecture/`
**Files scanned:** ~20
**Pattern extraction date:** 2026-12-14
