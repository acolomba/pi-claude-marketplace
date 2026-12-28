# Phase 1: Saved Values in Hooks and MCP Servers - Pattern Map

**Mapped:** 2026-12-26
**Files analyzed:** 60 in the tables below (14 new, 46 modified). Documents and lock tests are in RESEARCH question 6
**Analogs found:** 60 / 60; one part of two files has none (last table)

Source paths without a prefix are under `extensions/pi-claude-marketplace/`. All line numbers are at commit `5e96e9e`. This file gives the code to copy. RESEARCH.md gives the reasons, and CONTEXT.md wins where the two differ. Each analog below is a tracked file.

**Four corrections to RESEARCH.md that the excerpts show:**

1. RESEARCH names `safeSet` for keys from the file. `safeSet` lives in `bridges/mcp/`, and the `persistence` zone of `.fallowrc.json` may import only `domain`, `shared`, and `platform`. Use `ownValue` and `setOwn` from `shared/own-key.ts` (Shared Patterns).
2. `mergedHook` (`bridges/hooks/dispatch.ts:248`) keeps `options` of the first copy, so N6 needs one more member in the object, shown below.
3. `test/index.test.ts` counts the `session_shutdown` listeners and pins their order. A new listener in `index.ts` changes that file (see `index.ts` below).
4. `planOptionLedger` has no outcome that keeps one name. N4 needs a rule in `orchestrators/plugin-options.ts` or in `shared/session-env.ts`, because `fresh` deletes each name it does not set.

## File Classification

### New files

| File | Role | Data flow | Closest analog | Match |
|---|---|---|---|---|
| `domain/option-values.ts` | utility | transform | `domain/user-config.ts` | role-match |
| `persistence/saved-options.ts` | store reader | file-I/O | `loadHttpHookLists`, `persistence/config-merge.ts:224-269` | exact |
| `orchestrators/plugin/configure.ts` | service | CRUD, request-response | `orchestrators/reconcile/autoapply-setting.ts` | exact |
| `orchestrators/plugin/configure.messaging.ts` | message builder | transform | `orchestrators/plugin/enable-disable.messaging.ts:44-62, 154-187` | exact |
| `edge/handlers/plugin/configure.ts` | handler | request-response | `edge/handlers/plugin/search.ts` | exact |
| `test/domain/option-values.test.ts` | test | transform | `test/domain/user-config.test.ts` | exact |
| `test/persistence/saved-options.test.ts` | test | file-I/O | `test/persistence/config-merge.test.ts:874-940` | exact |
| `test/orchestrators/plugin/configure.test.ts` | test | CRUD | `test/orchestrators/reconcile/autoapply-setting.test.ts` | exact |
| `test/orchestrators/plugin/configure.messaging.test.ts` | test | transform | the paired test of `enable-disable.messaging.ts` | exact |
| `test/edge/handlers/plugin/configure.test.ts` | test | request-response | `test/edge/handlers/plugin/{autoapply,search}.test.ts` | exact |
| `features/plugin/configure.feature` | behavior test | request-response | `features/plugin/autoapply.feature`, `features/plugin/options.feature` | role-match |
| `features/hook/options.feature` | behavior test | event-driven | `features/hook/process.feature:110-143`, `features/hook/failures.feature:235-280` | exact |
| `features/mcp-server/saved-options.feature` | behavior test | request-response | `features/mcp-server/options.feature:287-391, 479-694` | exact |
| `features/step_definitions/plugin/configure.steps.ts` (only if a step is missing) | step module | - | `features/step_definitions/plugin/autoapply.steps.ts` | exact |

### Modified files

| File | Role | Data flow | Pattern to follow |
|---|---|---|---|
| `domain/user-config.ts` | resolver | transform | itself, 269-290 |
| `domain/claude-mcp-variables.ts` | utility | transform | itself, 118-134, 179-219, 453-469 |
| `persistence/config-write-back.ts` | store writer | file-I/O | itself, 118-151 |
| `persistence/config-io.ts` | store reader | file-I/O | itself, 146-158 |
| `persistence/state-io.ts` | store reader | transform | itself, 371-385 |
| `bridges/hooks/spawn-helpers.ts`, `hook-env.ts` | service | event-driven | themselves |
| `bridges/hooks/event-router.ts`, `dispatch.ts`, `skill-hook-overlay.ts` | service | event-driven | themselves |
| `bridges/mcp/{stage,option-withhold,adapter-entry,adapter-escape,builtin-entry}.ts` | service | file-I/O | themselves |
| `shared/errors-bridges.ts`, `shared/errors.ts` | model | - | `UnreadablePluginOptionsError`, `linkEntries` |
| `shared/notification-*.ts`, `shared/notify-reasons.ts` | model | transform | `PluginDisabledMessage`; RESEARCH question 6 lists each place |
| `orchestrators/plugin-options.ts` | service | batch | itself |
| `orchestrators/reconcile/option-withhold.ts` | service | file-I/O | itself |
| `orchestrators/reconcile/autoapply-setting.ts` | service | CRUD | extract from 188-226 |
| `orchestrators/reconcile/{delisted-plugins,read-pass}.ts` | service | batch | `reportUnreadableOptions`, 281-311 |
| `orchestrators/plugin/{list-installed-row,info}.ts` | service | transform | `withUnreadableOptions`; `unsetOptionNotes` (`info.ts:1255`) |
| `orchestrators/plugin/{install-outcome,update-swap,install-flow-results,install-cascade,enable-disable}.ts` | service | CRUD | one more argument to `resolveOptions` or `recordedOptionsOf` |
| `orchestrators/mcp/builtin-registration-step.ts` | service | batch | itself, 249-257 |
| `orchestrators/marketplace/shared.ts` | service | transform | `describesUnstaged`, 439-460 |
| `orchestrators/skill-hooks.ts` | service | event-driven | itself, 260-272 |
| `edge/{router,register,flag-catalog}.ts`, `edge/completions/provider.ts`, `edge/handlers/plugin/help.ts` | route, config | request-response | the `search` and `disable` rows |
| `index.ts` | entry | event-driven | itself, 248-254, 308-315, 651-668 |

## Pattern Assignments

### `domain/option-values.ts` (utility, transform)

**Analog:** `domain/user-config.ts`. Pure module: no I/O, no `process.env`, and a header that says why it is in `domain/`. Rules are predicates with a message, and a check returns a discriminated result.

**Result shape** (from `checkOption`, `domain/user-config.ts`): `{ kind: "ok", ... }` or `{ kind: "malformed", detail }`. Use the same form for a typed value.

- `UserConfigOption` is the exported type of a declared option (`type`, `multiple`, `sensitive`, `min`, `max`, `options`). Import it. Do not declare a second one.
- Do not copy the text of `optionUseProblems`: it puts `options.join(", ")` of the *declaration* into the text, which is allowed. A saved or typed value never goes into the text (D-PO1-09).
- `domain` may import `shared` and `platform` only, so this module cannot read the store.

### `domain/user-config.ts` (resolver, transform)

**Core pattern today** (269-290). The new optional second argument goes in the loop, before the test `option.default !== undefined`.

- Two maps on purpose (D-PG10-19): an option that is not required and has no default is absent from `values` and `""` in `mcpValues`. A saved value goes into both.
- A `Map` keeps first-insertion order. For N8 (the later key in the file wins), delete the key before you set it again, or add saved keys in file order after the defaults.
- `unreadable?: true` is spread on by the caller (`state-io.ts:381`), and is not set here. `refused?` can be set here, and only when it is not empty, so `deepStrictEqual` in the present tests stays green.

**Reader of a record** (`persistence/state-io.ts:371-385`). Add the parameter and keep the order: `null`, then the parse failure (`{ ...resolveOptions({}), unreadable: true }`), then `resolveOptions(parsed.schema)`.

The `null` arm needs the saved values too, because a hook of a plugin with no `userConfig` gets its saved keys (D-PO1-02).

### `persistence/saved-options.ts` (store reader, file-I/O)

**Analog:** `loadHttpHookLists`, `persistence/config-merge.ts:215-269`.

**A missing file against a broken link** (224-232, used at 249-251):

```typescript
// readFile reports ENOENT for a broken symlink. lstat checks the link itself.
async function missingPolicyFile(path: string): Promise<boolean> {
  try {
    await lstat(path);
    return false;
  } catch (error: unknown) {
    return (error as NodeJS.ErrnoException).code === "ENOENT";
  }
}

const unreadable =
  layer.status === "invalid" ||
  (layer.status === "absent" && !(await missingPolicyFile(path)));
```

`missingPolicyFile` is private. Export it, or move it to a shared place. A copy fails `fallow dupes`.

**Typing.** `ScopeConfig` does not declare `pluginConfigs`, and the schema must stay so (D-PO1-01). Read it as an unknown own member with `Object.hasOwn` or `ownValue`, and take plugin ids and option keys the same way.

### `persistence/config-write-back.ts` `writePluginOptions` (store writer, file-I/O)

**Analog:** `writePluginConfigEntry` (118-134), which merges one entry of a map, and `writeAutoapplyConfig` (141-148):

```typescript
  const key = `${plugin}@${marketplace}`;
  const existing = ownValue(current.plugins, key) ?? {};
  const merged: PluginConfigEntry = { ...existing, ...patch };
  const patched: ScopeConfig = {
    ...current,
    schemaVersion: 1,
    plugins: { ...current.plugins, [key]: merged },
  };
  await saveConfig(targetConfigPath, patched, scopeRoot);
```

- Merge at three depths here: `pluginConfigs`, the plugin's entry, and its `options`. Each keeps its unknown members.
- A computed key in an object literal (`[key]:`) defines an own property, also for `__proto__`. An assignment (`map[key] = v`) does not. Use `setOwn` in a loop.
- `saveConfig` (`config-io.ts:190`) returns the bytes it wrote. It validates, checks containment, and writes atomically. Do not call `atomicWriteJson`.

### `persistence/config-io.ts` (N3)

**Change at** 146-158 only. Its neighbors already leave file content out (`firstConfigValidationErrorDetail` gives a path and a rule).

Several tests write the whole string `JSON parse failed: Unexpected end of JSON input`, such as `invalidJsonError` in `test/persistence/config-merge.test.ts`, and not only the prefix. Search the full string before you choose the new sentence.

### `orchestrators/plugin/configure.ts` (service, CRUD)

**Analog:** `orchestrators/reconcile/autoapply-setting.ts`. An import of `../reconcile/plan.ts`, `pending.ts`, `reconcile.messaging.ts`, or `option-withhold.ts` from `orchestrators/plugin/` is legal, and none of them reaches `orchestrators/plugin/operations.ts`, so it makes no cycle. No plugin module imports from `reconcile/` today, so this one is the first.

**Outcome union and locked write** (176-226), the part to extract and share:

```typescript
type WriteOutcome =
  | { readonly kind: "written" }
  | { readonly kind: "invalid"; readonly files: readonly AutoapplyFile[] }
  | { readonly kind: "state-unreadable"; readonly error: unknown }
  | { readonly kind: "base-config-missing" };

  await mkdir(loc.extensionRoot, { recursive: true });
  return withExistingScopeLock(loc, async (): Promise<WriteOutcome> => {
    const files = await loadFiles(cwd);
    if (effectiveAutoapply(files).status === "invalid") {
      return { kind: "invalid", files };
    }
    // base write only: loadState in try/catch -> "state-unreadable"
      const outcome = await loadMergedScopeConfig(loc);
      if (
        plansRemovalWithoutBaseConfig(outcome.base, planReconcile(outcome.merged, state, loc.scope))
      ) {
        return { kind: "base-config-missing" };
      }
    // then, still under the lock:
    const current = await loadConfig(filePath);
    await writeAutoapplyConfig(
      current.status === "valid" ? current.config : {}, filePath, loc.scopeRoot, enabled);
    return { kind: "written" };
  });
```

The natural cut: the shared function takes `write: (current: ScopeConfig) => Promise<...>` and does everything else.

**Report of the refusals** (145-147, 239-271). Reuse the closed-set reasons:

```typescript
function writeFailureReason(err: unknown): "lock held" | "unreadable" {
  return err instanceof StateLockHeldError ? "lock held" : "unreadable";
}
// state.json that does not load:
notifySetFailure(opts, { scope, name: "state.json" }, narrowProbeError(cause), error);
// D-NBC-06:
notifyInvalidConfigs(opts.ctx, opts.run, [
  { scope, filePath: loc.baseConfigJsonPath, error: composeMissingBaseConfigCause(scope), reason: "not found" },
]);
```

A cause goes through `new Error(redactAbsolutePaths(errorMessage(err)))` (168).

**One cascade for the result:** `notifyWithContext`, as `emitEnableDisableFailedRow` calls it (`orchestrators/plugin/enable-disable.ts:2954-2983`):

```typescript
    notifyWithContext(
      ctx,
      run,
      DISABLE_CONTEXT,
      [{ name: marketplace, scope, plugins: [row] }],
      undefined,
      "single",
    );
```

Each row is stamped by its producer, `severity` and `needsReload` included (`{ status: "failed", name, reasons, cause, severity: "error", needsReload: false }`, 2930-2939). A disabled plugin's `configured` row has `needsReload: false`.

**Entries after the write:** call `withholdUnreadableOptionServers({ scope, cwd, notices }, ...)` (`orchestrators/reconcile/option-withhold.ts:67`), not `syncWithheldOptionServers`. It checks for a pristine scope and for another generation before it takes the lock (71-88).

**Project scope:** `await projectScopeLoads(cwd, ctx.isProjectTrusted())` (`orchestrators/scope-roots.ts`) is trust and distinct roots in one call, false on an uncertain relation.

**Binding:** `orchestrators/plugin/operations.ts` holds the production binding of a verb with injected parts (`export const searchPlugins = createSearchPlugins();`). A verb with no injected part, such as `setAutoapply`, is imported directly by its handler.

### `orchestrators/plugin/configure.messaging.ts` (message builder)

**Analog:** `orchestrators/plugin/enable-disable.messaging.ts:44-62, 154-175`

```typescript
type DisableStatus = "disabled" | "skipped" | "failed";

/** disable's row message union. */
export type DisableMsg = PluginDisabledMessage | PluginSkippedMessage | PluginFailedMessage;

/** The command label and complete per-status reason policy. */
export const DISABLE_CONTEXT = {
  Messaging: { label: "Plugin disable" },
  rowPolicies: {
    disabled: { markers: false, contentReasons: true },
    skipped: { markers: false, contentReasons: true },
    failed: { markers: false, contentReasons: true },
  },
} as const satisfies CommandContext<DisableStatus>;
```

Cause texts are small exported `compose*Cause` functions here, not inline strings in the orchestrator (`composeDisableRefusalCause`, 173).

**New message type:** `PluginDisabledMessage` (`shared/notification-types.ts:590`) is the closest shape: `extends TransitionMessageBase`, `status`, `name`, optional `version`, `scope`, `reasons`, `cause`.

### `edge/handlers/plugin/configure.ts` (handler, request-response)

**Analog:** `edge/handlers/plugin/search.ts`: a header that states the order of the refusals, an exported usage constant, one pure function per check that returns the error text or `undefined`, and one orchestrator call at the end.

**Difference, and it is the point of D-PO1-09:** do not use `withParsedArgs(parseArgs, ...)`, `rejectUnknownFlag`, or `parsePluginRef`. Write the handler as a plain `async (args, ctx, run): Promise<void>`, as `makeAutoapplyHandler` does, over `tokenizeArgs(args).map((token) => token.value)` (`edge/handlers/plugin/shared.ts`, `rejectArguments`). `splitPluginMarketplaceRef` in the same file splits at the first `@`, rejects a blank half, and repeats nothing. It is private: export it, and do not copy it.

Read the runtime context only after the arguments are valid, as the comment in `edge/handlers/plugin/autoapply.ts` says. The handler test proves it with an exact number of `cwd` reads.

### Command surface (`edge/router.ts`, `register.ts`, `flag-catalog.ts`, `completions/provider.ts`)

RESEARCH question 6 lists the places. The rows to copy:

```typescript
// router.ts, SubcommandHandlers (86-87) and TOP_LEVEL_VERB_ROUTES (345)
  // AAP-04: `/claude:plugin autoapply` shows or sets the autoapply setting.
  autoapply: SubcommandHandler;
  ["autoapply", { commandId: "plugin autoapply", handler: "autoapply" }],
// register.ts (224)
    autoapply: makeAutoapplyHandler(),
// flag-catalog.ts: a verb with no flag of its own
  pending: [],
```

- `completions/provider.ts` `NO_FLAG_VERBS` (116-122): `configure` takes no flag, `--scope` included, so it goes in this set. Update the comment above it, which describes only verbs that reject every argument.
- `VERBS_WITH_REQUIRED_ARG` (415-425) counts one argument. `configure demo@fixtures` alone is still a usage error in this phase, so decide in the plan whether `runsAsTyped` treats it as finished.
- The last branch, `autoapplyValueCompletions` (476-488), returns `null` for any other verb. So a `KEY=` position offers nothing without new code.

### `bridges/hooks/spawn-helpers.ts` (service, event-driven)

**Order in `planSpawn`** (76-98). The new refusal goes after the first check, `refuseSkillDataReference(entry, [command, ...argsList])`, and before any fill. In the shell-form arm it comes after `namesPluginOption(command)`, so `ShellFormOptionReferenceError` still wins for `${user_config.KEY}`.

**Shape of a refusal** (100-107), to copy for the new one:

```typescript
function refuseSkillDataReference(entry: RoutingEntry, fields: readonly unknown[]): void {
  if (
    entry.origin.kind === "skill" &&
    fields.some((field) => typeof field === "string" && field.includes("${CLAUDE_PLUGIN_DATA}"))
  ) {
    throw new SkillHookDataReferenceError(`${entry.pluginId}@${entry.marketplace}`);
  }
}
```

**Scan for a reference** (`namesPluginOption`, 109-116) shows how to read keys with the one grammar, through the callback of `replaceUserConfigReferences`. `fillPluginOptions` (118-131) already throws for a key with no value, so add the `refused` test before its `unreadable` test. In a skill hook both functions are skipped, so `command` and the arguments get only `substituteClaudeVars`.

### `bridges/hooks/hook-env.ts` (N5)

**Set and delete** (112-133). The deletion pattern exists for two other names, after the object is built: `if (pluginData === undefined) { delete env.CLAUDE_PLUGIN_DATA; }`. Delete the refused names from the finished object in the same way, so neither `process.env` nor `extra` brings one back.

### `shared/errors-bridges.ts` (new error class)

**Analog** (350-362). The doc comment names the decision and says why the text is short:

```typescript
export class UnreadablePluginOptionsError extends Error {
  readonly plugin: string;
  readonly key: string;
  constructor(plugin: string, key: string) {
    super(
      `Plugin option "${key}" can't be read: the options in the install record of ${plugin} ` +
        `do not parse. Disable and enable the plugin to restore them.`,
    );
    this.name = "UnreadablePluginOptionsError";
```

### `bridges/hooks/dispatch.ts` (N6)

`mergedHook` (248-257) takes two members of the later copy. `options` has to follow `origin`:

```typescript
  const merged =
    entry.handlerDecl.type === "prompt" || entry.handlerDecl.type === "agent"
      ? entry
      : { ...first, handlerDecl: entry.handlerDecl, origin: entry.origin };
```

### `bridges/hooks/event-router.ts` (hydration seam)

`HooksHydrationDeps` (1037-1041) is an interface of reader functions, and `HOOKS_HYDRATION` in `index.ts` is its production value:

```typescript
export interface HooksHydrationDeps extends HooksFileReader {
  readonly loadState: (extensionRoot: string) => Promise<ExtensionState>;
  /** D-PG6-07: the names of a record's MCP servers, from the one reader of them (MREC-01/02). */
  readonly readMcpServerNames: McpServerNamesReader;
}
```

Add the saved-options reader as a third member. `hydrateTargets` (1278-1310) stays sync and gets the result as an argument, at `options: recordedOptionsOf(pluginRecord)`. After each new `await` in the hydration, repeat the check of the loop: `if (!generationIsCurrent()) { return; }`.

### `domain/claude-mcp-variables.ts` (utility, transform)

**Read and deny** (118-134), to reuse in the fill of a value. `CLAUDE_VARIABLE` (94) is the grammar:

```typescript
const CLAUDE_VARIABLE = /\$\{([A-Za-z_][A-Za-z0-9_]*(?::-[^}]*)?)\}/g;

// An own string property only, so `${constructor}` reads as unset.
function valueOf(env: ClaudeEnv, name: string): string | undefined {
  const value = Object.hasOwn(env, name) ? env[name] : undefined;
  return typeof value === "string" ? value : undefined;
}
```

- `${user_config.KEY}` does not match this grammar (it has a dot), so it stays as written with no rule. `${CLAUDE_*}` and `${PI_CLAUDE_MARKETPLACE_*}` do match, so they need the rule.
- `segmentFor` (179-219) splits a name from its default with `inner.indexOf(DEFAULT_SEPARATOR)`. Copy that line. Do not call `segmentFor`: it writes a set variable as a reference, and it reports missing names, and a value must do neither.

**`mcpOptionBlock`** (453-469) returns at the first reason that holds, so the new reasons are new early returns before `unset`, each `{ reason, keys }`.

Its parameter is `Pick<ResolvedOptions, "mcpValues">`. Widen the `Pick`, and present callers still compile while the new members are optional.

### `bridges/mcp/adapter-escape.ts`, `stage.ts` (names apart from values)

`ownedOptionVariables` (141-151) makes one variable for each value, and `adapterSubstitution` (`stage.ts:472-492`) takes both the names of the encoder and the values of `env` from it:

```typescript
      env: { ...input.env, ...Object.fromEntries(owned.map(({ name, value }) => [name, value])) },
      options,
    },
    encoder: adapterFieldEncoder(new Map([...variables].map(([key, { name }]) => [key, name]))),
```

Only the `encoder` line needs the names of keys without a value. The name comes from `ownedOptionVariableName({ ...plugin, key })`.

`partitionOptionBlocked` (`stage.ts:238-254`) splits servers in two today. After D-PO1-05 it keeps each server and returns the blocked list beside them. `optionBlockedNotices` (257-271) stays.

### `bridges/mcp/option-withhold.ts` (state function)

The present per-entry step (113-128) shows the guards that must survive: a foreign entry, an entry with no marker, and a malformed marker are returned as the same object, so nothing is written:

```typescript
  const marker = markerObjectOf(entry);
  if (!isPlainObject(entry) || marker === undefined || malformedMarkerMember(entry) !== undefined) {
    return entry;
  }
```

Two rules to keep: `rebuilt` (71-89) puts `disabled` and then the marker last, which gives equal bytes, and `syncWithheldOptionServers` compares the whole document with `JSON.stringify` before it writes. The line `withheld === undefined && entry.disabled === true ? entry : ...` leaves an entry that the user disabled alone. D-PO1-05 still wants that server to stay disabled, so a change to this line needs a case for it.

### `orchestrators/marketplace/shared.ts`

`describesUnstaged` (439-460) has a special arm that depends on "a blocked server is in no recorded list": it drops each `option-blocked` notice of the plugin.

`notice.server` of this kind is the *declared* name, and `removed` holds *generated* keys. Joining it to the list below without `generatedMcpServerKey` would match nothing.

### `orchestrators/plugin-options.ts` (N4)

`PluginOptionDeps` (30-36) takes the new reader beside `loadState`. A scope that cannot be read is `{ kind: "keep" }` (81-93), which keeps **all** its names. `planOptionLedger` (`shared/session-env.ts:254`) knows only `fresh` (with its variables), `keep`, and `remove`.

For N4, `fresh` needs an optional list of names to leave as they are (or `applyAgain` passes the present value of such a name as a variable). The first form keeps the value out of the caller. The comment at the top of `apply` still holds: read the prior ledger after the last `await`.

### `orchestrators/reconcile/delisted-plugins.ts` (row of the load)

**Analog:** `reportUnreadableOptions` (281-311). Enabled records only, no second row for a plugin that has one, and a cause that ends with the command:

```typescript
      const detail = record.enabled ? unreadableUserConfigOf(record) : undefined;
      if (
        detail !== undefined &&
        !hasRowOfKinds(DELISTED_SUPPRESSING_KINDS, outcomes, scope, marketplace.name, plugin)
      ) {
        const id = `${plugin}@${marketplace.name}`;
        outcomes.push({
          kind: "plugin-declarer-unreadable",
          scope, marketplace: marketplace.name, plugin,
          reason: "unreadable",
          cause: new Error(`The plugin options in the install record of ${id} do not parse (${detail}). ` + ...),
```

### `orchestrators/plugin/list-installed-row.ts`

`withUnreadableOptions` (232-241) wraps the finished row, so it holds for every status, disabled included. The new reason goes through the same wrapper: `reasons: [...(row.reasons ?? []), "unreadable"]`.

### `shared/errors.ts` (one `cause:` line per refused key)

`linkEntries` (253-257) is the place where one link gives more than one entry:

```typescript
function linkEntries(link: unknown): readonly string[] {
  return link instanceof GitCommandError
    ? [link.message, ...gitFailureDetails(link)]
    : [linkMessage(link)];
}
```

`pushCauseLine` (`shared/notification-grammar.ts:1289`) then prints one line through `formatCauseChain`, which joins with ` -> `. Separate lines need the marker of RESEARCH question 6 in both functions.

### `index.ts` (entry, event-driven)

**Wrapper that never throws** (248-254): one `try` around `await apply()`, and `hookDebugLog(..., "env")` in the `catch`. Use one like it for the new step.

**`session_start`** (651-668) runs independent steps, each in its own `try`. The new step goes between the session environment and `await materializeMcpSession(pi, ctx)`, with its own `hookDebugLog` text.

**`session_shutdown`:** the present listeners are `backgroundUpdate.onShutdown` (688) and `childHooks.withdraw` (224), plus those of the fork output and the idle clock. The header of `test/index.test.ts` says how a listener is counted ("its `session_shutdown` listener is the THIRD `session_shutdown` one"). Its mock consumes the expectations in the order of registration, for a main session and for a child. So:

- Register the new listener at one fixed place, and add its expectation at the same place in `test/index.test.ts`.
- `childHooks.withdraw` must stay last (D-FCH-01, D-FCH-04).
- In a pi-subagents child, either register nothing (as `registerChildHooksOffering` does) or do nothing. The mock states each listener, so the test shows which.

**Guard for the entries at an event:** `withholdUserOptionServersAtStartup` (`orchestrators/reconcile/option-withhold.ts:104-131`) has the whole order to copy: child check first, then `scopeRootsDistinct`, then the step with `keepCommentedFile = true` because no notice can be shown, all in one `try` that logs. It takes `relate` as a defaulted last parameter for the test.

## Test Patterns

### Domain test (`test/domain/option-values.test.ts`)

**Analog:** `test/domain/user-config.test.ts:1-90`: `describe` per function, `// arrange`, `// act`, `// assert`, compiler proofs with `satisfies` and `@ts-expect-error` at the top, and the decision ID in the title. For a table of cases, `test/bridges/hooks/spawn-helpers.test.ts:144-177` is the form: a typed `readonly` list and a `for` loop around `test(...)`. Prototype keys come from `JSON.parse('{"__proto__": ...}')`, not from an object literal.

### Store reader and writer tests

`test/persistence/config-merge.test.ts:874-927` for the reader: `createHermeticEnvironment(t, "...")`, `locationsFor("user", cwd)`, real files, and a `symlink` case for the broken link. `test/persistence/config-write-back.test.ts:156-188` for the writer: it passes a `current` with unknown members and compares the exact bytes of the file.

### Orchestrator test (`test/orchestrators/plugin/configure.test.ts`)

**Analog:** `test/orchestrators/reconcile/autoapply-setting.test.ts`

```typescript
  const { cwd } = await createHermeticEnvironment(t, `autoapply-${label}-`);
  return { cwd, project: locationsFor("project", cwd), user: locationsFor("user", cwd) };
// per test
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  await showAutoapply({ ctx, run: runWithNothingLoaded(), cwd: tree.cwd, projectTrusted: true });
  assert.deepStrictEqual(notifications, [{ message: "...whole text...", severity: "info" }]);
  verifyBoundary();
```

- Held lock (509-542): `lockfile.lock(tree.user.extensionRoot, { lockfilePath: tree.user.stateLockFile, realpath: false })`, then assert that the file has no new bytes.
- Copy its set of cases: D-NBC-06 (286), an invalid target (357), another invalid file (379), a state that does not load (449), a held lock (509), a scope root that cannot be made (544).
- State records come from `test/orchestrators/scope-state-seeds.ts` (`seedState`, `stateFor`, `pluginRecord`), as in `test/orchestrators/plugin-options.test.ts:33-39`.
- For D-PO1-09, use one marker text as the value in each refusal case, and assert the whole message. A whole-message comparison already proves that the value is absent.

### Handler test

`test/edge/handlers/plugin/autoapply.test.ts:23-50`: `createNotificationBoundary(1, { value: cwd, reads: 1 })` states how often `ctx.cwd` is read, and `when(() => ctx.isProjectTrusted()).thenReturn(true).times(1)` states the trust read. A usage-error case passes no `cwd` value, so a read before the check fails.

### Hold-back and variable tests

- `test/bridges/mcp/option-withhold.test.ts:31-34, 45-70`: `fileIdentity` (inode and mtime as `bigint`) proves that a sync with no change writes nothing.
- `test/orchestrators/reconcile/option-withhold.test.ts:69-110`: `entry(plugin, withheld?)` builds an entry in both states, and the test compares the bytes of `state.json` too.
- `test/orchestrators/plugin-options.test.ts:85-125`: an own `env` object and never `process.env`; the test computes each owned name by hand.

### Gate tests that need one row each

`test/edge/scope-roots-gate.test.ts:42-74`: add `"plugin configure": "writing"` to `CLASS_OF`. The `satisfies Record<CommandId, CommandClass>` there fails to compile without it. `test/edge/state-generation-gate.test.ts:44` has the same kind of list, and `test/edge/router.test.ts:336-341` has the route rows.

## Feature Files

General rules (`.agents/skills/cucumber/rules/`): the title is `Feature: <Function> <capability>` and gives the file name, so `Feature: Hook options`, `Feature: Plugin configure`, and `Feature: MCP server saved options`. An unused step fails `npm run check:features`. A `Then` table lists the whole result. A divergence from Claude Code names its ID in the scenario, so a refused saved value names `D-PO1-02` or `OPTST-05`.

**Any scenario with a step that has the word `mcp`, or with a doc string or cell that names `.mcp.json` or `mcpServers`, needs exactly one implementation tag.** A `Background:` step counts too. So keep MCP servers out of `configure.feature` and `hook/options.feature`.

### `features/plugin/configure.feature`

**Analog:** the header, `Background`, and manifest of `features/plugin/options.feature:1-37`, and these steps of `features/step_definitions/config.steps.ts`:

```gherkin
    Given the config bytes of the user scope are remembered
    When the user runs "/claude:plugin configure demo@fixtures mode=slow"
    Then the command reports these results:
      | kind    | severity | needs reload |
      | cascade | info     | true         |
    Then the results list these marketplaces and plugins:
      | marketplace name | marketplace scope | id            | name | status     | reasons | scope | version |
      | fixtures         | user              | demo@fixtures | demo | configured |         | user  | 1.0.0   |
    Then the "claude-plugins.json" file of the user scope holds this text:
      """
      ...
      """
```

- For a refusal, end with `Then the config bytes of the user scope are unchanged`. The step fails if the bytes were not remembered first.
- The `cause chain` column of the results table shows the sentences (`features/hook/failures.feature:269-271`).
- `the "..." file of the ... scope holds this text:` compares the whole text, so it also proves that undeclared keys and other fields stay.
- A new Pi: `the user starts a new pi session` (`session.steps.ts:129`) makes a new session in the same process. For a real restart, see `the user starts pi again ...` in `hook/session.steps.ts:591`, or let a later `Given pi runs with the scripted model` start the profile Pi after the value was saved, as `features/mcp-server/options.feature:300-303` does.

### `features/hook/options.feature`

**Analog:** `features/hook/process.feature:110-143`. The hooks table names each hook, and the runs table shows the variable as a column:

```gherkin
    Given pi runs with the scripted model
    Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
      | name        | event            | matcher | form | arguments |
      | option-hook | UserPromptSubmit |         | exec | []        |
    Given the user has run "/claude:plugin install demo@fixtures --scope project"
    Given the user has reloaded pi
    Given the scripted model plays these steps:
      | reply |
      | Done. |
    When the user prompts "say done"
    Then the hooks record these runs:
      | event | ... | arguments | ... | CLAUDE_PLUGIN_OPTION_MODE | ... |
```

- No new step is needed for the variable: a `CLAUDE_PLUGIN_OPTION_*` column exists in the table already, and exec-form references go in the `arguments` cell, such as `["${user_config.mode}"]`.
- Refusal: copy `features/hook/failures.feature:235-280`. It has a hook `observer` that names no option and must run, the `token-hook` that must not, the row of the load, and the text of the error in `Then the hooks show the user these messages:`.

- The saved value by hand edit: `Given a config in scope user and layer base, with this text:` writes the **whole** file. When the user scope already has a marketplace, the text must repeat it, or install the plugin in the project scope, as the analog does. For the ignored project values, use the same step with `scope project` and `layer base` or `layer local`, followed by a step that adds the marketplace, which keeps other members (`features/plugin/autoapply.feature:12-19` has that order).

### `features/mcp-server/saved-options.feature`

**Analogs in** `features/mcp-server/options.feature`:

| Need | Lines | What shows the value |
|---|---|---|
| stdio server, both profiles (`@mcp`) | 287-308 | the option is the name of the stub's tool: `mcp__plugin_demo_picker__reverse` |
| HTTP server, adapter | 344-391 | column `x-team` of `the http mcp server "web" receives these json-rpc requests:` |
| HTTP server, built-in | 431-476 | the same column |
| server held back, nothing starts | 479-507 | `mcp returned: server plugin_demo_picker_ disabled` and `Then no stub mcp server receives a message` |
| entry text while held back, and after | 509-569, 633-692 | the whole `mcp-adapter.json` |

The stdio pattern, which needs no new step:

```gherkin
    Given the published plugin "demo" of the marketplace "fixtures" has the stub mcp server "picker" whose tool name argument is "${user_config.tool}"
    Given the user has run "/claude:plugin install demo@fixtures --scope user", which did not fail
    Given pi runs with the scripted model and the mcp implementation
    Given the mcp implementation has listed the tools of the stub mcp server "picker" of the plugin "demo"
    When the user lists the mcp tools pi offers
```

- Under `@mcp`, use `, which did not fail` for an install, because its severity differs by profile, and never write `pi-mcp-adapter` in a step or a cell.
- An option in `--scope user` has the owned name `PI_CLAUDE_MARKETPLACE_OPTION_8fd4b1ce5a5f54e0` for `tool` of `demo@fixtures`. Another key, scope, or plugin gives another hash.
- Project servers: `Given the mcp implementation allows the project's plugin mcp servers` comes before the profile Pi.
- A variable of Pi's environment for `${NAME}` in a value: `pi runs with the scripted model, the mcp implementation, and the environment variable {string} set to {string}` (`mcp-implementation.steps.ts:68`).
- Adapter first: the step module to copy is `features/step_definitions/hook/mcp-tool-sessions.steps.ts:27-43`. It resolves the adapter with `resolveCompanion("pi-mcp-adapter")` and passes `leadingExtensions: [adapter.entry]` to `usePiWithProfile`. Drop its `models` and `session` members.

  Set `{ timeout: PROFILE_PI_START_TIMEOUT_MS }`. The new step has the word `mcp` in its text, so its scenarios carry `@adapter-only` and an ID, such as `D-PO1-06`.

## Shared Patterns

### Own keys of a file that a user edits
**Source:** `shared/own-key.ts:9-19`: `ownValue(map, key)` reads an own key or gives `undefined`, and `setOwn(map, key, value)` defines an own property. **Apply to:** `saved-options.ts`, `config-write-back.ts`, `configure.ts`, `user-config.ts`.

`bridges/mcp/` uses its own `safeSet`. Keep that one there.

### Failure at a Pi event or after the commit point
**Source:** `index.ts:248-254`, `orchestrators/reconcile/read-pass.ts` `runMcpLoadStep`. **Apply to:** each new session point and the entries step of `configure`. At an event: catch, `hookDebugLog(...)`, go on. In a pass with rows: catch and push one failed row that names the file (`mcpLoadStepFile(err)`). No text holds a value.

### Injected readers
**Source:** `PluginOptionDeps`, `HooksHydrationDeps`, and the defaulted `relate` of `withholdUserOptionServersAtStartup`. **Apply to:** each function that now needs the saved values. Pass the reader or the result in. Do not import `readSavedOptions` below the orchestrators, and add no `_setForTest` seam.

### Header and comments
Each module of this area starts with a header that names the decision IDs and the reason. When a rule changes, the header changes in the same commit. These headers become false in this phase: `option-withhold.ts` (both), `plugin-options.ts`, `spawn-helpers.ts`, `stage.ts` (`prepareStageMcpServers`), `recordedOptionsOf`, `resolveOptions` ("to its default"), and `optionPieces`. Cite `D-PO1-NN`, never a phase or a plan number.

## No Analog Found

| File or part | Role | Data flow | Reason |
|---|---|---|---|
| OAuth decision taken again in the sync (`bridges/mcp/option-withhold.ts`, `adapter-entry.ts:163-175`) | service | file-I/O | The sync edits a finished entry and has no declared config today. `withOAuthDecision` works on a `SubstitutedEntry` and is private. Follow RESEARCH question 2, "Details" |

## Metadata

**Analog search scope:** `extensions/pi-claude-marketplace/{domain,persistence,bridges/hooks,bridges/mcp,orchestrators,edge,shared}`, `index.ts`, `test/`, `features/`, `.agents/skills/cucumber/`
**Pattern extraction date:** 2026-12-26
