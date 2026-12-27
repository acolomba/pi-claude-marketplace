# Phase 4: Secrets File and Lifecycle - Pattern Map

**Mapped:** 2026-12-27, at commit 2311677
**Scope:** files that the phase will likely add or change. No test or check was run.
**Left out:** `orchestrators/plugin/info.ts` and `edge/completions/` (two Phase 3 plans change them now). Line numbers elsewhere can move when those plans merge.

Paths without a prefix are under `extensions/pi-claude-marketplace/`.

## Read This First

1. **`sensitiveRefusal` guards both directions.** `domain/option-values.ts:93` is called by `savedOptionText` (`:241`) and by `typedTextRefusal` (`:253`). Removing it opens `configure`, `--config`, the hooks, and the MCP value map at the same time. The MCP exclusion (D-PO4-04) must land in the same step, or a secret reaches `process.env`.
2. **`ResolvedOptions.mcpValues` is what feeds Pi's environment and the MCP files.** `takeText` (`domain/user-config.ts`, `draft.mcpValues.set`) puts every usable value there. Secrets must be kept out of `mcpValues` and still be told apart from "unset" (`mcpOptionBlock` calls a missing key `unset`).
3. **`resolved.sensitive` lists declared keys only.** D-PO4-02 also makes a secret of every value from the secrets file, declared or not (`takeUndeclared`).
4. **`atomicWriteJson` names no mode**, and `write-file-atomic` then copies the old file's mode (below).
5. **`apply` reaches `uninstall` and `marketplace remove` in orchestrated mode.** It is the only orchestrated caller of both. The deletion belongs on the standalone path, plus `prune`.

## Line index (at 2311677)

| File | Symbol:line |
|---|---|
| `domain/user-config.ts` | `takeText`:335, `takeSaved`:356, `takeUndeclared`:376, `resolveInto`:394, `resolveOptions`:430 |
| `domain/option-values.ts` | `sensitiveRefusal`:93, `savedOptionText`:186, `typedTextRefusal`:198, `typedOptionValue`:217 |
| `orchestrators/plugin/option-save.ts` | `judgeText`:188, `judgePairs`:240, `saveOptions`:283, `syncSavedScopes`:345, `savePluginOptions`:379 |
| `orchestrators/reconcile/config-setting.ts` | `baseWriteRefusal`:74, `writeConfigUnderLock`:97 |
| `orchestrators/plugin-options.ts` | `keptServerKeys`:114, `stateVariables`:139, `createPluginOptionVariables`:180 |
| `shared/atomic-json.ts` | `atomicWriteJson`:28, `atomicWriteText`:44 |
| `orchestrators/plugin/uninstall.ts` | `sweepOrphans`:994, `finalizePrunedMembers`:1154, `runUninstallOutcome`:1484 |
| `orchestrators/plugin/prune.ts` | `finalizeCommittedMembers`:150, `notifyCommitted`:166, `createPrunePlugin`:229 |
| `orchestrators/marketplace/remove.ts` | `unstagedPluginRow`:364, `runRemoveLockBody`:894, `runPostRemoveCleanup`:1272, `removeMarketplace`:1369, `emitCleanRemoval`:1551 |

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| secrets reader/writer (new, `persistence/`) | model | file-I/O | `persistence/saved-options.ts`, `config-io.ts`, `config-write-back.ts::writePluginOptions` | exact |
| `persistence/locations.ts` (new path) | config | file-I/O | `baseConfigJsonPath` | exact |
| `shared/atomic-json.ts` (mode 0600) | utility | file-I/O | `atomicWriteText` | role |
| `domain/user-config.ts`, `option-values.ts`, `option-state.ts` | model (pure) | transform | own | exact |
| `orchestrators/plugin/option-save.ts` | service | file-I/O | own `saveOptions` | exact |
| deletion after the last uninstall (new, `orchestrators/`) | service | file-I/O | `orchestrators/workflow-claims.ts` (other scope), `plugin/option-save.ts` (user-scope lock) | role |
| `uninstall.ts`, `prune.ts`, `marketplace/remove.ts`, their messaging | service | event-driven (post-commit) | `finalizePrunedMembers`, `finalizeCommittedMembers` | exact |
| `plugin-options.ts`, `claude-mcp-variables.ts`, MCP notice | service | transform | `mcpOptionBlock` reasons | exact |
| `shared/option-remedies.ts`, notices | utility | transform | own | exact |

## 1. Reading the two stores

| File:line | Symbol | Change |
|---|---|---|
| `persistence/saved-options.ts:35-99` | `savedFor`, `savedOptionsIn`, `readSavedOptions`, `SavedOptions.of` | one reader gives both stores |
| `persistence/config-io.ts:115` | `jsonParseFailure` | position only, never the parser text |
| `persistence/config-io.ts:149` | `loadConfig` | never throws; `absent`/`invalid`/`valid` |
| `domain/user-config.ts` | `takeSaved`, `takeUndeclared`, `resolveInto`, `resolveOptions`, `unsavableOptionsOf` (:506), `unsetOptionError` (:530), `declaredOptions` | merge, precedence, secret set |
| `domain/option-values.ts:49` | `SavedPluginOptions` (`none`/`unreadable`/`values`) | cannot express "secrets unreadable, plain values fine" |
| `domain/option-state.ts:27-70` | `standingOf` (:27), `optionStatesOf` (:52): `saved?.values.has(key)`; `unsavableOptions`/`refused` cause `store` | a secrets-only value must count as saved |
| `persistence/state-io.ts:375-389` | `recordedOptionsOf(record, saved)` | the single join for records |

**Analog: the reader.** `saved-options.ts:81-99`, including the dangling-link check:

```ts
export async function readSavedOptions(user: ScopedLocations): Promise<SavedOptions> {
  const filePath = user.baseConfigJsonPath;
  const loaded = await loadConfig(filePath);
  if (loaded.status === "absent" && (await missingPolicyFile(filePath))) {
    return { of: () => NOTHING_SAVED };
  }

  return loaded.status === "valid"
    ? savedOptionsIn(loaded.config)
    : { of: () => unreadable(`${STORE_FILE} cannot be read`) };
}
```

`resolveInto` today refuses **every** declared option when the store is `unreadable`. D-PO4-02 needs a narrower rule for the secrets file: only sensitive options without a value in `claude-plugins.json`.

**Callers of the reader** (all pass the user scope's locations):
`index.ts:126,338,345`; `bridges/hooks/event-router.ts:1047,1210,1503`; `orchestrators/plugin-options.ts:183`; `content-options.ts:138`; `mcp/builtin-registration-step.ts:420`; `mcp/agent-grants-step.ts:84`; `reconcile/option-withhold.ts:110`; `reconcile/read-pass.ts:635`; `plugin/shared.ts:311`; `update-swap.ts:428`; `install-outcome.ts:1380`; `install-flow-results.ts:336`; `option-list.ts:131`; `list-flow.ts:835`; `option-save.ts:297` (`savedOptionsIn` on the loaded config).

**Readers of `sensitive`:** `option-values.ts:93`; `user-config.ts` (`optionUseProblems`, the `sensitive` set, `unsavableOptionsOf`); `option-state.ts` (`optionStatesOf`); `domain/option-fill.ts:151` (`chooseOption`), `:119`; `bridges/mcp/option-blocked-notice.ts:26`; `reconcile/delisted-plugins.ts:395`; `shared/notification-mcp.ts:143`; `notification-resolve.ts:909`; `notification-grammar.ts:1507,1539`; `notification-json.ts:304,342`; `notification-wire.ts:734,854`; `notification-types.ts:1607,1758`; `info.ts` (name only).

**Tests:** `test/domain/option-values.test.ts:429-460,564-590`; `user-config.test.ts`; `option-state.test.ts:127,231-278`; `test/persistence/saved-options.test.ts`; `test/shared/notification-grammar.test.ts:2696-2951`.

## 2. An atomic write with mode 0600

`write-file-atomic` 8.0.0, `node_modules/write-file-atomic/lib/index.js`, `writeFileAsync`:

```js
if (!options.mode || !options.chown) {
  const stats = await promisify(fs.stat)(truename).catch(() => {})
  if (stats) {
    if (options.mode == null) { options.mode = stats.mode }
    ...
  }
}
fd = await promisify(fs.open)(tmpfile, 'w', options.mode)
...
if (options.mode) {
  await promisify(fs.chmod)(tmpfile, options.mode).catch(err => { if (!isChownErrOk(err)) throw err })
}
await promisify(fs.rename)(tmpfile, truename)
```

- With `{ mode: 0o600 }` the temporary file has the mode from `open`, and `chmod` then fixes it, so a wider old file ends at 0600.
- `chmod` errors `ENOSYS`, and for non-root `EINVAL`/`EPERM`, are swallowed.
- `truename` is `realpath(filename)`: the library writes through a link. `assertPathInside` (`shared/path-safety.ts:18`) refuses symlinks, so keep it before the write.

**Analog:** `shared/atomic-json.ts`, `atomicWriteJson` (`await writeFileAtomic(filePath, bytes)`, no options). Its only option-passing sibling is `atomicWriteText` (`{ encoding: "utf8" }`). The `write-file-atomic-chokepoint` rule allows the call here.

**Write-site order to copy** (`config-io.ts::saveConfig`, :207-221): validate shape, `await assertPathInside(scopeRoot, filePath, "...")`, then the atomic writer.

**Existing modes:** none in product code. `orchestrators/plugin/prune-rollback.ts:129-247` compares and restores modes. Tests and harness: `features/step_definitions/git-host.steps.ts:349` (`{ flag: "wx", mode: 0o600 }`), `features/lib/hook-files.ts:781` (`chmod`). No step asserts a mode.

**Tests:** `test/shared/atomic-json.test.ts` (new mode cases).

## 3. The path and the writable roots

`persistence/locations.ts`: interface `:66-69`, `locationsFor` `:228`, values `:245-246`, returned `:310-311`.

```ts
const baseConfigJsonPath = path.join(scopeRoot, "claude-plugins.json");
```

The config paths are plain fields. Containment happens at the write site, not in the getter.

**Lists that name the roots or paths:**
- `.planning/PROJECT.md:2415` (Containment bullet) and a decision row; the `_Last updated_` line `:3679`.
- `AGENTS.md`, the Containment bullet.
- `test/persistence/locations.test.ts:27-28` (the field-name list), `:66-67`, `:168-169`, `:212-213`. A new field fails here.
- `test/architecture/config-state-write-seams.test.ts:112-150` (`FORBIDDEN_*_PATTERN`): add a pattern for the new field so only one writer touches it. `test/architecture/gate-targets.ts:85` lists the writers.
- `.planning/codebase/ARCHITECTURE.md` (persistence layer), `docs/env-vars.md`, `README.md` config table.

No architecture test enumerates the NFR-10 roots themselves (searched `test/architecture` for `NFR-10` and root lists).

## 4. Saving

| File | Symbol | Today for a sensitive option |
|---|---|---|
| `orchestrators/plugin/option-save.ts` `savePluginOptions`, `saveOptions`, `judgeText`, `judgePairs`, `valueForEvery` | refused through `typedOptionValue`: `invalid options`, "`K` is sensitive, and claude-plugins.json cannot hold its value." |
| `orchestrators/plugin/configure.ts:81` `configurePlugin` | row from the answer |
| `install-flow-results.ts:398-430` `reportInstallOptions` calls `savePluginOptions` | same refusal as an advisory line, row reason `invalid options` |
| `install.messaging.ts:813` `configSaveLines`, `:838` `configSaveReason` | "`--config` was not applied, so no option value was saved." |
| `persistence/config-write-back.ts:166` `writePluginOptions` | writes any value it gets |
| `reconcile/config-setting.ts` `writeConfigUnderLock` | lock of the target scope, refuses on any invalid config and on a missing base with protected records |

**Core pattern** (`option-save.ts::savePluginOptions`):

```ts
const outcome = await writeConfigUnderLock(
  { cwd, loc: user, filePath: user.baseConfigJsonPath },
  (current) => saveOptions(request, user, current),
);
```

Both reads fit inside this callback. It already refuses when a plugin's saved entry is `unreadable` (`:297-300`). The two writes are secrets first, then `writePluginOptions`; the second failing needs a new answer shape, because `OptionSaveRefusal` says "nothing was saved". `configSaveLines` says the same.

**Analog for removing the key from the other store:** `writePluginOptions` with `objectMember` (`config-write-back.ts:142-189`):

```ts
const configs = objectMember(patched, "pluginConfigs", `"pluginConfigs" in ${file}`);
const entry = objectMember(configs, pluginId, `the entry "${pluginId}" of "pluginConfigs" in ${file}`);
const options = objectMember(entry, "options", `"options" of "${pluginId}" in ${file}`);
for (const [key, value] of values) { setOwn(options, key, value); }
```

**Tests:** `test/orchestrators/plugin/option-save.test.ts:42,478-534`; `configure.test.ts:43,196`; `test/persistence/config-write-back.test.ts`. **Scenarios:** `features/plugin/configure.feature:572-590` (refusal, rewrite), `:600-725` (lists and states); `features/plugin/install-options.feature:241-271`.

## 5. Uses of a value

**Hooks.** `bridges/hooks/event-router.ts:1210` (read), `:1280` (`recordedOptionsOf` per plugin), `:1503`. `bridges/hooks/spawn-helpers.ts`: `unusableOptions` (:175), `refuseUnusableOptions` (:194), `missingOptionError` (:207), `fillPluginOptions` (:218). All read `entry.options.values`, so secrets placed in `values` reach exec form and `CLAUDE_PLUGIN_OPTION_*` with no change. Two keys can share a variable (`hookOptionVariableName`): "the secret wins" needs ordering that no code has now. `bridges/hooks/skill-hook-overlay.ts:31` gives skill hooks `NO_OPTIONS`.

**Content.** `domain/option-fill.ts` `chooseOption` (:144-178):

```ts
// D-PO2-01: the placeholder needs no value, so it comes before every refusal.
if (options.sensitive.has(key)) {
  return { kind: "text", text: sensitiveOptionText(key) };
}
```

`fillAgentOptions` (:199) and `bridges/agents/option-body.ts` (`stagedOptionBody` :38, `nextOptionBody` :66) use the same choice, so widening the `sensitive` set covers skills, commands, and agents. `agent-grants-step.ts:84-93` rewrites an agent file whose value became a secret. `orchestrators/content-options.ts:170-232` holds values from the last load.

**MCP.**
- `orchestrators/plugin-options.ts`: `stateVariables` (:135-175) builds variables from `options.mcpValues`; `keptServerKeys` (:113); `applyAgain` runs with `"in use"` and **leaves** variables of unusable keys. D-PO4-04 needs a secret's variable removed, so a secret must not land in `unusable`/`left`.
- `domain/claude-mcp-variables.ts:524-550` `mcpOptionBlock`; reasons type `McpOptionBlockReason` (near `:496`). Analog for a new reason:

```ts
const blocks: readonly McpOptionBlock[] = [
  { reason: "unreadable", keys: options.unreadable === true ? named : refusedFor("store") },
  { reason: "refused", keys: refusedFor("value") },
  { reason: "too-long", keys: refusedFor("length") },
  { reason: "unset", keys: named.filter((key) => !options.mcpValues.has(key)) },
  { reason: "home-path", keys: homePathOptionKeys(...) },
];
```

- Callers: `bridges/mcp/stage.ts:256`; `bridges/mcp/builtin-entry.ts:65`; `orchestrators/mcp/builtin-registration-step.ts:186` (and `:264` `recordedOptionsOf`); `bridges/mcp/option-withhold.ts:270` (`isHeldBack`); `reconcile/option-withhold.ts:198`; `plugin-options.ts:129`.
- `bridges/mcp/option-withhold.ts:233` `namesUnusableOption` is a **second judge**, for an entry whose declaration is gone.
- `bridges/mcp/adapter-escape.ts:185` `withoutLongMcpValues`.
- A new reason reaches: `shared/notification-mcp.ts:110-145` (`OPTION_BLOCKED_CAUSES`, `satisfies Record<...>`, `savedFaultsOf`), `notification-types.ts:~1590-1610`, `notification-wire.ts:854` area, `notification-json.ts:342`, `schema/claude-plugin.schema.json` (generated by `scripts/generate-wire-schema.mjs`), `docs/json-output.md:928-933`.

**Remedies.** `shared/option-remedies.ts:13` `sensitiveOptionSentence`, `:60` `optionRemedies` (the `removed`/`unsavable` branches). Consumers: `user-config.ts:537`, `option-fill.ts:115`, `delisted-plugins.ts:402`, `notification-mcp.ts:139`. `notification-grammar.ts:1530-1542` `pluginOptionStep` offers `configure` only when a non-sensitive option exists. `CORRECT_SAVED_OPTIONS` names `claude-plugins.json` only; a fault in the secrets file needs its own sentence (`option-fill.ts:113`, `delisted-plugins.ts:401`, `notification-mcp.ts:138`, `notification-grammar.ts:1536`).

**Tests:** `test/shared/option-remedies.test.ts`; `notification-mcp.test.ts:292-299`; `bridges/mcp/option-blocked-notice.test.ts:51-72`; `reconcile/delisted-plugins.test.ts:541-851`; `domain/option-fill.test.ts`; `bridges/agents/stage.test.ts:767-805`; `test/architecture/mcp-config-notices.test.ts:184-208`; `catalog-uat/catalog-wire.test.ts:258-263`.
**Scenarios:** `features/hook/options.feature:728-765`; `features/mcp-server/saved-options.feature:1024-1041`; `features/{skill,slash-command,agent}/options.feature` (fixed text, keep).

## 6. Places where a secret or file text could reach an output

| Place | State |
|---|---|
| `config-io.ts:153-162` read failure | `read failed: ${errorMessage(err)}`; errno text with a path, no content |
| `config-io.ts:165-174` parse | safe (`jsonParseFailure`) |
| `config-io.ts:176-183` and `saveConfig` | schema error gives `instancePath` and message; the path can hold member names |
| `config-write-back.ts:153` | `TypeError` names the member, no value |
| `option-save.ts::writeFailed`, `syncSavedScopes` | `redactAbsolutePaths(errorMessage(err))` into a cause |
| `config-setting.ts::notifyFileFailure` | same, into `cause` |
| `plugin-options.ts:203`, `option-sync.ts:77-108`, `agent-grants-step.ts:157,194`, `builtin-registration-step.ts` `debugLog` | log `errorMessage(err)` |
| `content-options.ts:123` | logs `failureName(error)` only: copy this |
| `state-io.ts:385` | logs the manifest parse detail, not saved values |
| `shared/errors.ts` `serializeCauseChain` | redacts credential shapes only, not arbitrary secrets |

The parser rule to copy (`config-io.ts:115-124`):

```ts
const position = / \(line (\d+) column (\d+)\)$/.exec(parserMessage);
return position === null
  ? "JSON parse failed"
  : `JSON parse failed at line ${position[1]}, column ${position[2]}`;
```

No `{ cause }` from a parse of either file. `claude-plugins.json` already goes through `loadConfig`; the new reader must not use a raw `JSON.parse` in a throwing path. `writeFile`/`rename` errno messages name paths, not content.

## 7. The uninstall family

### Paths and locks

| Command | Where the record goes | Lock held | Where the deletion can stand |
|---|---|---|---|
| `uninstall` (`plugin/uninstall.ts:1484` `runUninstallOutcome`) | `commitPluginRemoval` + `tx.save()` inside `withLockedStateTransaction(locations)` | target scope | after the closure and after the `catch`, beside `runPostCommitCleanup` / `finalizePrunedMembers` (end of the function) |
| `uninstall --prune` | `sweepOrphans`, same save | same | same; `prunedMembers.filter(removed)` |
| `prune` (`plugin/prune.ts:~280-380`) | `savedMembers` after `tx.save()` | scope | after the transaction, beside `finalizeCommittedMembers` (:151) |
| `marketplace remove` (`marketplace/remove.ts:1391-1500`, `runRemoveLockBody` :894) | `successfullyUnstaged`, `tx.save()` | scope | after `runPostRemoveCleanup` (:1272) |
| `apply`, load with autoapply | `reconcile/apply.ts:260` (remove), `:468` (uninstall), both `mode: "orchestrated"` | per call | **none** (D-PO4-07) |
| `import` | calls neither | - | none |
| `reset` | own sweep (`reset/sweep.ts`, `reset.ts:150-173`) | scope | none |

Entry points for standalone use: `edge/handlers/plugin/uninstall.ts:37-60`, `edge/handlers/marketplace/remove.ts:41`, the prune handler. `install-flow-ledger.ts:699`, `install-cascade.ts:1387`, and `enable-disable.ts` call `cascadeUnstagePlugin` for rollback and disable only.

Not an uninstall: `alreadyGone`, `kept.row` (`skipped`), the `cascadeFailure` and catch arms, remove's `layerOnly` entries that stay, and `failedPlugins`. In `prune`, a rolled-back sweep leaves `savedMembers` undefined.

### Locks

`transaction/with-state-guard.ts:88-169`: `withLockedStateTransaction` (mkdir, lock, load) and `withExistingScopeLock` (:143). Retries are 0. In project scope the deletion runs after the project lock is released, then takes `withLockedStateTransaction` or `withExistingScopeLock` on `locationsFor("user", cwd)`. In user scope it runs after release too. A held lock gives `StateLockHeldError`, which is a warning here, not a failure.

### Reading the other scope

**Analog:** `orchestrators/workflow-claims.ts:439-451`:

```ts
async function otherScopeRecords(cwd, scope, load): Promise<OtherScopeRecords> {
  const other = otherScope(scope);
  try {
    return { kind: "read", state: await load(locationsFor(other, cwd).extensionRoot) };
  } catch (err) {
    hookDebugLog(`workflow claims of the ${other} scope: ${errorMessage(err)}`, "workflows");
    return { kind: "unreadable" };
  }
}
```

It takes no lock and ignores trust. Unlike `claimedWorkflows`, do **not** filter on `enabled`. For the config, use `loadMergedScopeConfig` (`persistence/config-merge.ts:199`) and check `base.status` and `local.status`: an invalid layer merges as `{}`. Add `missingPolicyFile` for a dangling link. The other layer pattern is `uninstall.ts:1045-1062` `readPruneLayers` (throws on invalid, basename only).

### Rows that carry a warning with a cause

- `PluginUninstalledMessage` (`shared/notification-types.ts:554-590`): `severity`, `reasons?`, `cause?`. Composer `uninstall.messaging.ts::composeUninstalledRow` sets `cause` for dependents already, so a second sentence must share or replace it (`CauseListError`, `shared/errors.ts`, renders one line per cause).
- `composeKeptInstalledRow` is the warning-with-cause analog; `prune.ts::notifyCommitted` (:170-200) is the post-commit failure analog:

```ts
? { ...member.row, severity: "warning" as const, needsReload: true,
    cause: redactCauseChain(new Error([...].join("; "))) }
```

- `prune-committed-warning` kind (`prune.ts`) carries a command-level cause.
- `marketplace remove` rows: `unstagedPluginRow` (`remove.ts:364-376`) has no cause today. Row policy in `remove.messaging.ts:14`: `uninstalled: { markers: false, contentReasons: true }`. The "also deletes the saved options" line is envelope text: analog `advisories` (`shared/notify-context.ts`, 7th argument; see `03-PATTERNS.md` section 3).

**Tests:** `test/orchestrators/plugin/uninstall*.test.ts`, `prune*.test.ts`, `marketplace/remove*.test.ts`, `reconcile/apply*.test.ts` (keep behavior). **Scenarios:** `features/plugin/uninstall.feature` (`:150,171` layer-only; `:321` `--keep-data`; `:371` prune), `prune.feature`, `features/marketplace/`, `reconcile.feature`, `autoapply.feature`, `reset*.feature`, `update.feature`, `reinstall.feature`, `disable.feature`. Today none states saved options in an uninstall scenario.

## 8. Output catalog, JSON document, and cucumber steps

**Documents:** `docs/output-catalog.md:4821` (load `{invalid options}`), `:6353-6378` (option list; "a sensitive option with a value in claude-plugins.json is not ..."), `:6578-6591` (`mcp-option-blocked-sensitive-*` states), `:1667-1800` (uninstall states), `:197` (`(uninstalled)` tokens). `docs/json-output.md:928-933,1006,1121`. `docs/env-vars.md:336,366,381,401,415`. `docs/mcp-compatibility.md:643-649`. `docs/skills-commands-compatibility.md:65,113`. `docs/hooks-compatibility.md:1367`. Catalog fixtures: `test/architecture/catalog-uat/fixtures/`.

**Steps to reuse:**

| Step | File |
|---|---|
| `the {string} file of the {word} scope holds this text:` / `holds this {string} member:` | `features/step_definitions/config.steps.ts:341-365` |
| `... does not exist`, `recordBytes` | same file |
| `the user has edited the {string} file ... by hand ...` | `config.steps.ts:240`, `mcp-server/configuration.steps.ts:231-250` |
| `the user has saved the address of the http mcp server ...` (configure through the command) | `mcp-server/configuration.steps.ts:215-229` |
| `no result of the command contains {string}` | `command.steps.ts:375` |
| `pi's debug log holds these git lines:` / `lastCommandDebugLog` | `command.steps.ts:390-412` |
| `assert.doesNotMatch(log / modelCalls / records, privateText)` | `hook/agent-outcomes.steps.ts:157-159` |
| `no request the git host received carries {string}` | `git-host.steps.ts:620` |

`CONFIG_FILES` (`config.steps.ts:57-60`) holds two names and `configFilePath` throws for any other. Add `claude-plugins.secrets.json` with care: `configBytes` iterates the set, so "no file changed" steps would then cover it. No step looks for a value in Pi's environment or walks all written files: the D-PO4-05 scenario needs both. A Pi's environment is fixed at start (`mcp-server/listing.steps.ts:134`); `process.env` changes inside Pi need a probe (`features/lib/mcp-server-environment.ts`).

## Shared Patterns

- **No value in any sentence** (D-PO1-09): reasons name key, file, and member (`saved-options.ts::unreadable(...)`).
- **Own-property access:** `ownValue`, `setOwn` for plugin ids and keys (`shared/own-key.ts`).
- **Post-commit hygiene:** a failure after `tx.save()` is a warning, never a failed uninstall.

## No Analog Found

| Item | Reason |
|---|---|
| A file written with a fixed mode | no product write names `mode` |
| A scenario step that scans every written file and Pi's environment | no such step |
| Cross-scope "is any installation left" rule | `workflow-claims.ts` reads records only, not config |

## Traps

1. `write-file-atomic` keeps a wide old mode unless the writer passes `mode: 0o600` on every call; its `chmod` swallows `EPERM`/`EINVAL`.
2. An invalid secrets file must never be rewritten as `{}`; `loadConfig`-style "absent" also covers a dangling link (`readFile` ENOENT), so use `missingPolicyFile`.
3. `writeConfigUnderLock` refuses on **any** of the four configs being invalid and on D-NBC-06. A deletion that reuses it fails for an unrelated project file; lock and write directly, or decide that on purpose.
4. `loadMergedScopeConfig` turns an invalid layer into `{}`: the other scope would look undeclared and secrets would be deleted.
5. In user scope, "the other scope" is the project of `cwd`; with shared roots every write command is already refused (D-SI-01).
6. `apply`'s uninstall and remove must not delete; `orchestrated` is the existing discriminator.
7. `marketplace remove` deletes routes and records even when the state save fails (`finally` block at `remove.ts:~1455`); do not put the deletion there.
8. `applyAgain` leaves variables for unusable keys in place; a value that became secret must be removed, not left.
9. `namesUnusableOption` and `mcpOptionBlock` are two judges; both need the secret case. A secret absent from `mcpValues` reads as `unset` unless the new reason is checked first.
10. `optionUseProblems` already forbids `options` on a sensitive field; `multiple` + sensitive is allowed, and "every secret is a text" leaves the list shape for `multiple` undecided by CONTEXT.
11. Undeclared keys from the secrets file (`takeUndeclared`) must be secrets too; `sensitive` is built from declared options only.
12. `redactCredentials` will not catch an arbitrary secret; safety comes from never putting it in a message.
13. `scripts/`-generated `schema/claude-plugin.schema.json` changes with any new notice reason.
