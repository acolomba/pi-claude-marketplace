# Phase 3: Install Values and Unset Options - Pattern Map

**Mapped:** 2026-12-26, at commit a1c51ba
**Scope:** files that the phase will likely add or change. No test or check was run.

Paths without a prefix are under `extensions/pi-claude-marketplace/`.

## Read This First

1. **An old record is partial by two fields.** It holds `compatibility.unsupported: ["userConfig"]` and `installable: false`. Leaving out only the kind still leaves `partial = !installable` in enable, update, install promotion, cascade, and import. The read must also set `installable: true` when no other kind remains (section 2).
2. **A required sensitive option is not refused in content today.** `domain/option-fill.ts` `chooseOption` returns the placeholder before every other case (D-PO2-01). D-PO3-04 does not say which rule wins.
3. **An install success row has no `cause` field.** `PluginInstalledMessage` (`shared/notification-types.ts:481-491`) has `reasons`, not `cause`. The refused-key sentences need `advisories` or a new field.
4. **`install` echoes typed text in some usage errors** (`Unknown flag`, `Invalid --scope value`, `Invalid <plugin>@<marketplace> ref`). `--config` text must reach none of them (D-PO1-09).
5. **`--config` values are saved after the agents were written.** The install fills agent files before the save. Only the load-time agent pass gives them the value (`features/agent/options.feature:158` is the `configure` analog). Test this through `--config`.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| option-state/count module (new, `domain/`) | utility (pure) | transform | `domain/user-config.ts` `resolveOptions`, `unsavableOptionsOf` | role |
| pair judging and save (moved out of `orchestrators/plugin/configure.ts`) | service | file-I/O | `configure.ts:167-306` | exact |
| `edge/handlers/plugin/install.ts`, `edge/flag-catalog.ts` | controller | request-response | `edge/handlers/plugin/search.ts:44-106` (`--limit`), `configure.ts` quote rule | role |
| `orchestrators/plugin/install-flow-ledger.ts` | service | request-response | `configure.ts:341-390` (save, then sync, then notify) | role |
| option list surface (new kind) | component | request-response | `autoapply-status` end to end | exact |
| `orchestrators/plugin/info.ts`, info renderer | component | transform | `unsetOptionNotes`, `refusedOptionNotes` | exact |
| `persistence/state-io.ts` (old kind) | model | file-I/O | `normalizeStoredSource` in `loadState` | exact |
| `domain/plugin-resolver.ts`, closed lists | model | transform | own | exact |
| `domain/option-fill.ts`, `shared/errors-bridges.ts`, `bridges/hooks/spawn-helpers.ts`, `orchestrators/content-fill.ts` | service | transform | `RefusedPluginOptionError` path | exact |
| `edge/completions/{provider,data}.ts`, `orchestrators/edge-deps.ts` | controller | request-response | `configure` mode and `--limit` | exact |

## 1. Resolver verdict, and every place that names the reason or the kind

### Source

| File:line | What |
|---|---|
| `domain/plugin-resolver.ts:47` | import of `USER_CONFIG_UNSET_NOTE` |
| `domain/plugin-resolver.ts:808-839` | `resolveUserConfig`; lines 832-836 push the note and the kind. Delete those, keep the malformed arm and `declaredUserConfig` |
| `domain/plugin-resolver.ts:1000-1008` | `unsupportedKindNotes` filters `kind !== "userConfig"` |
| `shared/probe-classifiers.ts:83` | `UnsupportedReason` member |
| `shared/probe-classifiers.ts:164-168` | `USER_CONFIG_UNSET_NOTE` |
| `shared/probe-classifiers.ts:190-196, 217-222` | `narrowKindNotes` comment and `kindOfNote` arm |
| `shared/probe-classifiers.ts:233, 281, 305` | comments and the `classifyResolverNote` prefix arm |
| `shared/probe-classifiers.ts:341-342, 358-360` | `kindToReason` |
| `shared/notification-types.ts:300-304, 331` | `Reason` member and the `invalid options` comment |
| `shared/notify-reasons.ts:134-135` | closed-set member |
| `shared/notification-wire.ts:164` | `REASONS` enrollment |
| `shared/completion-cache.ts:83` | cache literal. Raise `schemaVersion` 9 to 10 at lines 107 and 231 |
| `orchestrators/plugin/install.messaging.ts:29, 591-602` | `userConfigNoteReasons`; line 599 narrows `["userConfig"]`. Keep the malformed arm |
| `orchestrators/plugin/info.ts:1127, 1255-1272, 2283-2286, 2319` | `unsetOptionNotes` and its two callers (section 8) |
| `schema/claude-plugin.schema.json:187, 368, 589, 770, 1054, 1275, 1570, 1799, 1963, 2295, 2494, 2675` | generated; regenerate with `scripts/generate-wire-schema.mjs`, do not edit by hand |

```ts
// domain/plugin-resolver.ts:831-836
partial.declaredUserConfig = parsed.schema;
const { unsetRequired } = resolveOptions(parsed.schema);
if (unsetRequired.length > 0) {
  partial.notes.push(`${USER_CONFIG_UNSET_NOTE}: ${unsetRequired.join(", ")}`);
  partial.unsupported.push("userConfig");
}
```

Trap: a plugin with no supported component and an unset option is `unavailable {options not set}` today (D-NSC-01). After the change it has no unsupported kind, so it is `installable`.

### Tests and fixtures

| File:line | What |
|---|---|
| `test/architecture/notify-closed-set-locks.test.ts:124, 242-256` | member and the length 88 (becomes 87 unless the phase adds a reason) |
| `test/architecture/compat-01-no-expansion.test.ts:319-320` | enumeration (line 710 is the record field `userConfig`; it stays) |
| `test/architecture/cross-surface-reason-parity.test.ts:107-110, 176-180` | two parity cases |
| `test/architecture/catalog-uat/fixtures/plugin-info.ts:721-737` | `partially-available-with-unset-options` |
| `test/architecture/catalog-uat/fixtures/plugin-install.ts:404-419` | `failure-options-not-set` |
| `test/architecture/catalog-uat/fixtures/plugin-list.ts:717-732` | `partially-installed-inventory-options` |
| `test/shared/probe-classifiers.test.ts:236-251, 394-395, 459-479` | note and kind cases |
| `test/shared/notify-reasons.test.ts:51, 134-135` | member |
| `test/shared/notification-types.test.ts:190` | member |
| `test/shared/notification-wire.test.ts:1296-1298` | accepts the reason |
| `test/shared/completion-cache.test.ts:163` | `schemaVersion: 9` |
| `test/domain/plugin-resolver.test.ts:960, 6086-6110` | verdict and note |
| `test/orchestrators/plugin/install.messaging.test.ts:1448, 1578-1616` | note mapping |
| `test/orchestrators/plugin/info.test.ts:2309-2372, 9437-9506` | info note and list row |

`test/domain/user-config.test.ts` and `test/persistence/state-io.test.ts` use `unsetRequired`, which stays.

### Documents

| File:line | What |
|---|---|
| `docs/output-catalog.md:109-111, 201` | reason list and `unavailable` causes: check both |
| `docs/output-catalog.md:577-590` | section and `catalog-state: partially-installed-inventory-options` |
| `docs/output-catalog.md:1097-1109` | section `failure-options-not-set` |
| `docs/output-catalog.md:4037-4050` | section `partially-available-with-unset-options` |
| `docs/json-output.md:1058` | `Reason` list |
| `docs/env-vars.md:367, 416-417` | "stays as written" and the partial rule |
| `docs/mcp-compatibility.md:642` | "which only a `--partial` install reaches" |
| `docs/hooks-compatibility.md:1365` | the hook message |
| `docs/skills-commands-compatibility.md:66` | an unset option "stays as written": now only for an optional one |
| `.agents/skills/claude-tui-alignment/references/pi-differences.md:47` | the whole row |
| `.planning/PROJECT.md:3042, 3095, 3244` | D-PG10-06, D-NSC-01, D-PO-03 |
| `CHANGELOG.md` `[Unreleased]` | new entry. Lines 240-241 are 0.24.0 history; leave them |

## 2. Readers of a record's stored unsupported kinds

All of them load through `persistence/state-io.ts` `loadState` (line 597). One normalization there covers them all. Do not filter in each reader.

**Analog:** the source normalization at `state-io.ts:636-645`.

```ts
const marketplaces = parsed.marketplaces;
if (isPlainObject(marketplaces)) {
  for (const [mpName, mp] of Object.entries(marketplaces)) {
    if (isPlainObject(mp)) {
      normalizeStoredSource(mpName, mp);
    }
  }
}
```

Traps:
- It runs before `assertStateShape` (line 661), so guard every shape and leave bad ones to the validator.
- `loadState` writes nothing. A later save for another reason persists the clean record, which D-PO3-01 allows.
- Set `installable: true` only when the kind was there and no kind remains.
- Generation stays 4 (`state-io.ts:462`). `orchestrators/reset/legacy/earlier-state.ts` reads earlier generations only.

| Reader | File:line |
|---|---|
| list (installed row) | `orchestrators/plugin/list-installed-row.ts:222, 289` (through `effectiveMcpCompatibility`) |
| state classifier (list, completion) | `orchestrators/plugin/plugin-state-classifier.ts:164` |
| effective verdict | `domain/mcp-implementation.ts:266-297`, `orchestrators/plugin/mcp-verdict-read.ts:35-46` |
| consent baseline for `--partial` | `orchestrators/plugin/mcp-verdict.ts:120-163` (`stored` at 128) |
| update | `orchestrators/plugin/update-preflight.ts:508-514, 801, 832-835`; `update-swap.ts:837-838, 2043-2050` |
| reinstall | `update-preflight.ts:832-835` (the pin copies all four fields) |
| enable | `orchestrators/plugin/enable-disable.ts:484, 1096` (`partial = !installable`) |
| install on an existing record | `install-flow-results.ts:437, 539`; `install-cascade.ts:1476` |
| import | `orchestrators/import/execute.ts:1209` |
| apply, convergence | `orchestrators/reconcile/convergence.ts:453-458, 501` |
| info | `orchestrators/plugin/info.ts:1883, 2911, 3070, 3084` |
| completion | `orchestrators/edge-deps.ts:153-165` |
| LLM tools | `edge/handlers/tools.ts`, through the list payload (`list-flow.ts:841-842`) |

`candidate-facts.ts:57` reads a fresh resolution, not a record. The format bump of the cache covers it.

For the scenario with an old record, use `rewritePluginRecord` (`features/lib/installation-record.ts:143`, callers in `features/step_definitions/plugin/installation.steps.ts:199`). `RELEASE_SCHEMA_VERSIONS` (`installation.steps.ts:168`) has no 0.24 entry, and current code can no longer write the old kind.

## 3. The line of information on a success row

**Analog: `advisories`** on the cascade envelope. It adds body text and no severity.

- `shared/notify-context.ts:48-88`: the 7th argument `{ advisories, ... }`.
- Type: `shared/notification-types.ts:1176, 1398`.
- Text: folded after the body and before the tally and reload trailer (`notification-grammar.ts:932, 1421-1441`).
- JSON: `shared/notification-json.ts:387-391`; wire `CASCADE_PAYLOAD_SCHEMA` (`notification-wire.ts`, `advisories`).

```ts
// shared/notification-json.ts:391
...(carrier.advisories === undefined ? {} : { advisories: [...carrier.advisories] }),
```

D-PO3-02 also wants the two numbers as JSON fields. Add an optional object to the message type, the JSON strategy, `CASCADE_PAYLOAD_SCHEMA`, the schema file, and `docs/json-output.md`. `RECONCILE_APPLIED_PAYLOAD` needs none, because `apply` says nothing.

The install's emission is `install-flow-ledger.ts:1421-1462`. It passes `undefined, "single"` and no options object yet. A refused value needs `severity: "warning"` on the root row (see `composeInstalledRow`, lines 463-520, for how severity is chosen; a warning row also changes the summary line). The `disabled` row (`landedDisabled`) needs the same line.

## 4. `install` argument parsing

- `edge/handlers/plugin/install.ts:59` `PASS_THROUGH_FLAGS = passThroughFlagNames("install")`; usage string lines 52-53.
- `edge/flag-catalog.ts:184-201` install entries; `LIMIT_FLAG_ENTRY` (lines 176-181) is the analog of a flag with a value; export the name as `LIMIT_FLAG` is at line 309.
- `edge/handlers/shared.ts` `extractLocalFlag`: rejects each long flag that it does not know, keeps `--scope <v>` with `skipValue`, and returns residual **source slices**, so quotes survive.
- `edge/args.ts` `tokenizeArgs`: gives `{value, start, end}`; drops quotes; an unmatched quote swallows the rest.
- `edge/handlers/plugin/configure.ts:31-42, 66-69`: the quote rule and `splitPair`.

```ts
const QUOTED_WHOLE = /^(?:[^'"]*|(?:[^'"=]+=)?(?:"[^"]*"|'[^']*'))$/;
...
if (!tokens.every(({ start, end }) => QUOTED_WHOLE.test(args.slice(start, end)))) {
```

**Repeatable value analog:** `search.ts:44-60` collects `limitValues.push(tokens[index + 1]); skipValue = true;`.

Traps:
- Take each `--config <token>` out **before** `extractLocalFlag` and `parseMapModelArgs`. Otherwise a value such as `--local` or `--scope` acts as a flag.
- Put the quote rule in one shared edge helper, and apply it to the `--config` value tokens. Check all quotes first, because a stray quote joins later tokens.
- `--config=K=V` would reach `Unknown flag: "..."` and echo the value. Refuse it with a fixed sentence.
- A pair with no `=` is not a usage error here. It goes to the judge as a refused item, and its text may be part of a secret, so do not print it.
- `parse: true` in the catalog puts `--config` into `parseFlagNames`, which completion treats as boolean (section 11).
- `test/architecture/flag-catalog-drift.test.ts:181, 267` list the install flags. `edge/router.ts:186` is the top-level usage row.

## 5. Judging and saving pairs; where the save stands

**Analog:** `orchestrators/plugin/configure.ts`.

| Piece | Lines |
|---|---|
| `installedPlugins` (both scopes) | 152-166 |
| `judgeText`, `judgePair`, `valueForEvery`, `judgePairs` (all or nothing) | 168-266 |
| `saveOptions` (unreadable store, malformed record, write) | 279-339 |
| `syncSavedScopes` (no lock held, skip disabled and unloaded project) | 341-372 |
| `writeConfigUnderLock` call | 408-418 |

`orchestrators/reconcile/config-setting.ts:97-125`: `writeConfigUnderLock` returns `invalid`, `state-unreadable`, or a missing-base refusal. `configure` sends those with `notifyWriteRefusal` (line 170). The install must turn them into its own "not saved" reason instead, and must catch a `StateLockHeldError` (`writeFailureReason`).

```ts
const judged = judgePairs(declaring, pairs);
if (!judged.ok) {
  ...
  return refusedIn(scope, configureFailedRow(plugin, scope, "invalid options", cause));
}
```

Move `judgePairs` and the save into a module that both commands import, and return data, not rows. Sentences come from `domain/option-values.ts` (`typedOptionValue`, lines 235-259: sensitive and empty are refused there) and `configure.messaging.ts:94-101` `undeclaredKeysSentence`. A plugin with no options gets "This plugin has no option ..." from the same function.

**Where in the install:** `installPluginWithTransaction` (`install-flow-ledger.ts:667`).

- The install's lock is `adds.lockOwner.withLockedStateTransaction` (line 749). The closure ends before the `catch` at line 1177.
- Save after `settleAddedMarketplaces` (line 1204) and before the `switch` that notifies (cases from about line 1262). Nothing holds a lock there.
- `InstallPluginOptions` (line 134) gets the pairs. Orchestrated callers never pass them.

Which outcomes save:

| Outcome | Where |
|---|---|
| `installed` | line 1383 on |
| `promoted` (dependency record the user names) | line 1318 |
| `declared` (already installed in another layer) | lines 1300-1316; `install-flow-results.ts:1033-1060` |
| already installed | **not** an outcome: `install-outcome.ts:840-846` throws `PluginShapeError({kind: "already-installed"})`, so it arrives at the `catch`. A save must be added on that path too (D-PO3-03) |
| `disable-cascade-failed`, other failures | no save |
| re-plan after moves (lines 1231-1245) | recurses into `installPluginWithTransaction`; save once, in the inner call |

**Held-back notices.** The stage computes them inside the ledger: `bridges/mcp/stage.ts:249-263` with `bridges/mcp/option-blocked-notice.ts:21-39`. They travel in `outcome.mcpConfigNotices` and leave through `withMcpConfigNotices` (`install-flow-cascade-context.ts:705-715`). After the save, `syncPluginOptionServers` (`orchestrators/reconcile/option-withhold.ts:173-203`) returns sync notices plus the servers still held back. So:

- Drop the root plugin's `option-blocked` notices from the stage's list, then append the sync's. Keep those of dependencies.
- Skip the sync for a disabled record, and use `projectScopeLoads` as `configure.ts:346-358` does.
- Without pairs, or with a refused set, keep the stage's notices.

## 6. Refusals for an unset option

**Hook.** `bridges/hooks/spawn-helpers.ts:173-199`:

```ts
const refusal = refused?.get(key);
return refusal === undefined
  ? new UnsetPluginOptionError(key)
  : new RefusedPluginOptionError(key, refusal.reason);
```

`entry.pluginId` and `entry.marketplace` give the command's argument. Change `shared/errors-bridges.ts:326-341` (Claude Code's `/plugin manage` text). Traps: the hook notice cuts long text (comment at lines 345-349), and the same class serves a key that the plugin does not declare, which `configure` cannot save (`unsavableOptionsOf`, `user-config.ts`; `optionRemedies`). Tests: `test/shared/errors-bridges.test.ts:811`, `test/bridges/hooks/dispatch-exec.test.ts:2025`, `features/hook/failures.feature:233`. Exec-form and variable paths both call `missingOptionError` (lines 179, 198).

**Skill, command, `run_plugin_command`.** One place decides:

1. `domain/option-fill.ts` `chooseOption` and `optionTextOf`: add a choice for a key in `options.unsetRequired`. Today it falls to `{ kind: "reference" }`. It already follows `sensitive`, so see point 2 of "Read This First".
2. `orchestrators/content-fill.ts:162-169` `START_REFUSALS`: add `UnsetPluginOptionError`, or the error propagates instead of refusing.
3. No further change: `orchestrators/command-invocation.ts:285-291`, `orchestrators/skill-invocation.ts:344, 603` use `isStartRefusal`; `edge/command-tool.ts:232` calls the same expand.

`remediesFor` (`option-fill.ts`) and `shared/option-remedies.ts` `optionRemedies` hold the `/claude:plugin configure ... then /reload` sentence.

**Agent.** `fillAgentOptions` keeps the reference and never throws. No change.

**MCP.** `shared/notification-mcp.ts:190-204` already names the keys and `optionRemedies`. No change.

## 7. A command that prints a list, with a JSON form

**Analog:** `autoapply-status`. A new surface touches each of these:

| Step | Where |
|---|---|
| surface type and union | `shared/notification-types.ts:1727-1733`, union about 1857 |
| sender | `shared/notification-dispatch.ts:351-357`; kind list line 128 |
| text | `shared/notification-grammar.ts:1473-1486`, switch 1619-1620 |
| severity and kind lists | `shared/notification-summary.ts` |
| JSON | `shared/notification-json.ts:217, 269` |
| schema | `shared/notification-wire.ts:675-700` and the union; regenerate the schema file |
| docs | `docs/json-output.md:38, 88, 457`; `docs/output-catalog.md` (near 5907-6040) |
| tests | `test/architecture/catalog-uat/catalog-wire.test.ts:177, 236, 352, 559`; `wire-schema.test.ts:102`; `json-output-docs.test.ts:456` |

```ts
export function notifyAutoapplyStatus(ctx, run, surface: AutoapplyStatusSurface): void {
  emitPresentation(ctx, run, resolveRawSurface(surface));
}
```

The orchestrator shape is `orchestrators/reconcile/autoapply-setting.ts` `showAutoapply` (read, build one surface, send; no lock). Read the records as `configure.ts:152-166` does, the values with `readSavedOptions` (`persistence/saved-options.ts`), and apply `projectScopeLoads`.

Edge: `configure.ts:92` returns `PAIR_MISSING` for no pair; remove it. Then update `test/edge/handlers/plugin/configure.test.ts:99`, `docs/output-catalog.md:6035-6045` (`configure-missing-pair`) and its fixture, `features/plugin/usage-errors.feature:235`, the `USAGE` string (`configure.ts:18`), and `edge/router.ts:201`. `scope-roots-gate.ts` treats `configure` as a writing command: the list will still be refused while the roots are shared. Decide if that is wanted.

**State module.** `ResolvedOptions` (`user-config.ts:84-120`) mixes defaults into `values` and keeps no title. "Set" means a saved value that fits, so take the schema (`parseUserConfig(record.userConfig ?? {})`, `configure.ts:314`) and the `SavedPluginOptions` entry, and use `savedOptionText` (`option-values.ts:219-228`). Trap: a saved `""` passes for a text option, so it must be counted as not set explicitly. `resolveOptions` still treats it as a value, so no part is refused for it. A sensitive option is refused by `savedOptionText`; decide what its state says before the list shows `not usable`.

## 8. `info`

Installed arm (`info.ts`):
- `1796-1797` already reads the saved values: `recordedOptionsOf(record, saved.of(...))`.
- `2290-2323` `composeRecordComponents`: notes array. Replace `unsetOptionNotes`; keep `refusedOptionNotes` (lines 1276-1290).

Not installed arm:
- `1040-1130`: `declaredUserConfig` exists on materializable resolutions only, and line 1127 passes **no** saved values. Read the store here, because saved values outlive an uninstall until Phase 4.
- An `unavailable` or not-downloaded plugin has no schema, so no `options:` line.

Line and JSON: add a field beside `notes` in `PluginInfoRowBase` (`notification-types.ts:1218-1258`); render in `renderPluginInfo` (`notification-grammar.ts:996-1045`; notes are last, at 1041); JSON at `notification-json.ts:575`; wire at `notification-wire.ts:484`.

```ts
for (const note of plugin.notes ?? []) {
  lines.push(`    note: ${note}`);
}
```

Trap: the row has two arms, `componentsResolved` true and false. Decide which the line stands on. Its place relative to `dependencies:` needs a catalog block.

## 9. Completion

| What | Where (`edge/completions/provider.ts`) |
|---|---|
| no flags after `configure` | lines 116-124 (`NO_FLAG_VERBS`), already right |
| plugin ref branch | lines 312-315, only at `positionals.length === 1` |
| value of a flag | `flagValueCompletions`, lines 325-343 (`LIMIT_FLAG` gives `[]`) |
| `REQUIRED_ARG_COUNTS` | lines 433-444; `["configure", 2]` becomes 1 |
| `runsAsTyped` value skipping | lines 463, 483-485 (`LIMIT_FLAG`) |

For `--config`: offer it from the catalog, return `[]` after it, and skip its value in `runsAsTyped` and in `extractPositionals`. It can repeat.

For keys: a new branch for `configure` with two or more positionals. Each item's value rebuilds the whole argument text (see the branch 3 comment).

**Data source.** `orchestrators/edge-deps.ts:111-130` (`loadStateForScope`) projects `{ plugins: record.plugins }`; `data.ts:580` `getPluginRefCompletions("configure", ...)` reads it. `edge/` may not import `domain/` or `persistence/`, so compute "declares options" and the keys (without sensitive ones) in `edge-deps.ts`, from `record.userConfig`. Keep "never rejects" (TC-9): `edge-deps.ts:222-290` shows the try/catch with `hookDebugLog`.

Tests: `test/edge/completions/provider.test.ts:274, 301-303, 864-868`.

## 10. Feature files that rest on the old rule

| Scenario | Lines | Change |
|---|---|---|
| `features/plugin/options.feature` intro | 3-5 | says an unset required option stays partially available |
| same `:77` | row 98 | installs now; no `--partial` hint |
| same `:101` | row 121 | `installed`, no reason |
| same `:126` | 150-153 | `options:` line, no note, no reason |
| same `:508` | row 538-539 | no reason, `installed` |
| `features/mcp-server/options.feature:20` | 36, row 43 | `installed`, no reason; the held-back notice stays; the new line appears |
| `features/hook/failures.feature:208` | 233 | new hook text |
| `features/plugin/usage-errors.feature` configure outline | 235 | `configure demo@fixtures` is no usage error |
| `features/plugin/command-completion.feature:85` | 102-103 | Enter after the plugin now runs the command |

These pass `--partial` as a `Given` or `When` for a plugin that will not need it. They likely still pass; drop the flag, and add the new line where a whole result is asserted:
- `features/mcp-server/options.feature:1234` (1250), `:1333` (1349)
- `features/mcp-server/builtin-options.feature:14` (30), `:120` (136)
- `features/mcp-server/saved-options.feature:244` (261), `:543` (563), `:587` (603), `:1016` (1037, a `When`: check its result), `:1274` (1290), `:1315` (1332), `:1451` (1467), `:1520` (1538), `:1549` (1565)

Also check every scenario that asserts the whole result of an install of a plugin with `userConfig`: the new line appears also when every option has a default (D-PO3-02). That includes many scenarios in `features/{skill,slash-command,agent,hook}/`.

No skill or command scenario declares a `"required": true` option, so the new start refusal needs new scenarios. Analogs: `features/skill/options.feature`, `features/slash-command/options.feature`. Completion analog: `features/plugin/command-completion.feature:74-84`. Configure analog: `features/plugin/configure.feature:355`.

## Shared Patterns

- **No typed or saved value in any message** (D-PO1-09): fixed sentences as in `edge/handlers/plugin/configure.ts:20-32`; `redactAbsolutePaths(errorMessage(err))` as in `configure.ts:269-277`.
- **One lock at a time:** `configure.ts:356` comment; the save never runs inside the install's closure.
- **Offline:** `configure`, the list, `info`, and completion name no git surface (NFR-5).

## No Analog Found

| Piece | Note |
|---|---|
| option keys as completion after a chosen plugin | nearest is the positional branches of `provider.ts` |
| two commands' results in one install notification | nearest is `advisories` plus `configure.ts` blocks |
