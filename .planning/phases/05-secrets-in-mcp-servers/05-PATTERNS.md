# Phase 5: Secrets in MCP Servers - Pattern Map

**Mapped:** 2026-12-27, at commit 0b772be
**Scope:** files that the phase will likely add or change. No test, check, or suite was run.
**Precedence:** `05-CONTEXT.md`, section "Changes after the research", wins over `05-RESEARCH.md`.

Paths without a prefix are under `extensions/pi-claude-marketplace/`.

## File Classification

| New or changed file | Role | Data flow | Closest analog | Match |
|---------------------|------|-----------|----------------|-------|
| `print-option.ts` (name free) | program entry | file read to stdout | `fork-child.ts`, `child-hooks.ts` (build only) | partial |
| `domain/secret-field.ts` | utility | transform | `Segment` in `domain/claude-mcp-variables.ts:56` | role |
| `domain/mcp-secret-route.ts` | utility | transform | `mcpOptionBlock` | role |
| `bridges/mcp/secret-command.ts` | utility | transform | `bridges/mcp/adapter-escape.ts` | role |
| `bridges/mcp/runtime-definition.ts` | utility | transform | `bridges/mcp/builtin-entry.ts` | role |
| `platform/mcp-runtime-register.ts` | platform client | event, request-response | `platform/mcp-tool-call.ts` | exact |
| `orchestrators/mcp/runtime-registration-step.ts` | session step | batch | `orchestrators/mcp/builtin-registration-step.ts` | exact |
| `shared/redact-secrets.ts` | utility | transform | `redactShownText` (`shared/redact-absolute-paths.ts`) | partial |
| `edge/secret-results.ts` | Pi handler | event | `edge/skill-read.ts:352` | role |
| `test/integration/mcp-runtime-register-conformance.test.ts` (+ probe) | test | | `mcp-tool-call-conformance.test.ts`, `mcp-tool-call-probe.ts` | exact |
| `features/mcp-server/secrets.feature` | scenario | | `saved-options.feature`, `features/plugin/secrets.feature` | role |

## 1. The judge and the reason `secret`

### Symbols

| Symbol | Place |
|--------|-------|
| `McpOptionBlockReason`, `McpOptionBlock` | `domain/claude-mcp-variables.ts:494`, `:498` |
| `isServerSecret` | `domain/claude-mcp-variables.ts:509-514` |
| `mcpOptionBlock` | `domain/claude-mcp-variables.ts:539-570` |
| `optionBlockedNotice` | `bridges/mcp/option-blocked-notice.ts:24-43` (`file` fixed at `:34`, `resavable` `:30`) |
| `withMovableFileSecrets` | `orchestrators/file-secrets.ts:62-74` |
| `OPTION_BLOCKED_CAUSES`, `resaveRemedies`, `optionBlockedRemedies` | `shared/notification-mcp.ts:~108-175` |
| `McpOptionBlockedReason`, notice `resavable` | `shared/notification-types.ts:1594`, `:1620` |
| wire schema | `shared/notification-wire.ts:858-866` |
| copies of `resavable` | `shared/notification-resolve.ts:910`, `shared/notification-json.ts:343` |
| `fileSecrets` | `domain/user-config.ts:131`, `:547-555` |

```ts
export function isServerSecret(
  options: Pick<ResolvedOptions, "sensitive" | "mcpValues">,
  key: string,
): boolean {
  return options.sensitive.has(key) && !options.mcpValues.has(key);
}
// in mcpOptionBlock, the first of six reasons:
    { reason: "secret", keys: named.filter((key) => isServerSecret(options, key)) },
```

The predicate means "a secret that MCP cannot see yet". A key that is in `mcpValues` is not a secret for it. So a built-in-only context that adds secrets to `mcpValues` unblocks by itself (D-PO5-05). The adapter route needs a changed predicate, because secrets must never reach `mcpValues` or a process variable.

### Callers

- `mcpOptionBlock`: `stage.ts:256` (`optionBlockedServers`, `:249`), `bridges/mcp/option-withhold.ts:270` (`isHeldBack`, `:256`), `orchestrators/reconcile/option-withhold.ts:200` (`syncPluginOptionServers`), `bridges/mcp/builtin-entry.ts:65`, `builtin-registration-step.ts:186` (`skipCause`), `orchestrators/plugin-options.ts:140` (`keptServerKeys`, passes an empty `sensitive`).
- `isServerSecret`: also `orchestrators/plugin-options.ts:180` (no variable name for a secret). That filter must stay true for every secret.
- `optionBlockedNotice`: `stage.ts:263`, `reconcile/option-withhold.ts:203`. Exported at `bridges/mcp/index.ts:20`.
- `withMovableFileSecrets`: `plugin/install-outcome.ts:1400`, `plugin/update-swap.ts:431`, `reconcile/option-withhold.ts:193`.

`file-secrets.ts`, `fileSecrets`, and `resavable` exist only for the text of the reason `secret` (the references above are all that a search found). When the reason goes, they are dead. `fallow` will report them.

### Texts that say a server cannot get a secret

| Place | What |
|-------|------|
| `shared/notification-mcp.ts:110`, comment `:147`, arm `:154`, comment in the `unreadable` arm | code |
| `domain/claude-mcp-variables.ts:504-507`, JSDoc of `McpOptionBlockedReason` | comments |
| `docs/output-catalog.md:6802-6816` (two blocks), prose `:6842` | catalog |
| `docs/mcp-compatibility.md:643-675` (copies of both lines at `:655`, `:661`) | document |
| `docs/env-vars.md:375-379`, `:543`, `:616` | document |
| `docs/json-output.md:936` (`resavable`), `:1128` (reason list) | JSON document |
| `CHANGELOG.md:14` | changelog |
| `.planning/PROJECT.md:3279` (D-PO4-04) | decision row, to amend |
| `features/mcp-server/saved-options.feature:1016`, `:1041`, `:1589-1615`, `:1677-1698`, `:1739-1774` | scenarios |

### Tests that pin today's behavior

`test/domain/claude-mcp-variables.test.ts:1187-1219`; `test/bridges/mcp/stage.test.ts:3386`; `option-blocked-notice.test.ts:105-154`; `test/orchestrators/reconcile/option-withhold.test.ts:442`; `orchestrators/plugin/{update-swap:1527, option-save:1148, install-outcome:3434}.test.ts`; `test/orchestrators/plugin-options.test.ts:875`; `test/orchestrators/file-secrets.test.ts`; `test/shared/{notification-mcp:369-400, notification-wire:1042-1075, notification-types:555-569, notification-json:3469-3524}.test.ts`; `test/architecture/mcp-config-notices.test.ts:184-210` (its header counts nine `mcp-option-blocked` blocks); `test/integration/adapter-expansion-conformance.test.ts` (calls the judge).

## 2. The writing of an entry

| Symbol | Place |
|--------|-------|
| `withFilledOptions`, `optionBlockedServers`, `withHeldBackEntries` | `bridges/mcp/stage.ts:238`, `:249`, `:272` |
| `overStoredChoices`, `adapterSubstitution`, `prepareStageMcpServers` | `stage.ts:455`, `:486`, `:543` |
| `stampServers` | `bridges/mcp/adapter-entry.ts:611` |
| `CARRIED_FIELDS`, `oauthAnswer`, `userCarriedFields` | `adapter-entry.ts:72`, `:208`, `:493` |
| `storedChoicesFor`, `withPluginServersKeepingChoices`, `serverChoices` | `bridges/mcp/adapter-doc.ts:511`, `:660`, `:442` |
| `withHeldBackState`, `namesUnusableOption`, `nextEntry`, `syncWithheldOptionServers` | `bridges/mcp/option-withhold.ts:144`, `:233`, `:274`, `:315` |
| `serverFactsOf`, `syncScope`, `syncOptionServers`, `syncPluginOptionServers` | `orchestrators/reconcile/option-withhold.ts:65`, `:90`, `:131`, `:174` |
| `createOptionSync` | `orchestrators/option-sync.ts:65` |
| `serializeSegments`, `serializeLiteral` | `bridges/mcp/adapter-escape.ts:138`, `:156` |

The marker and the held-back state (copy for any new entry writer):

```ts
export function withHeldBackState(entry: unknown, heldBack: boolean): unknown {
  const marker = markerObjectOf(entry);
  if (!isPlainObject(entry) || marker === undefined || malformedMarkerMember(entry) !== undefined) {
    return entry;
  }
```

**How a user's edit is found and kept.** `partitionServers` (`adapter-doc.ts:286`) splits by marker. `appliedCarriedFields` (`adapter-entry.ts:463`) carries the user's fields from the previous entry. The marker holds `keptOverride`, `pluginSetFields`, `defaultFields`, `authLeftOut`, `withheld` (`marker.ts:159-275`). An entry that leaves the file puts the user's choices into the top-level `_piClaudeMarketplace.serverChoices` (`capturedChoices`, `adapter-doc.ts:557`). A marked entry's other edits are replaced by the next stage.

**The sync gates.** `syncScope` returns at once when `state.json` or the adapter file is missing (`option-withhold.ts` near `:95-101`):

```ts
  if (!hasState || !hasAdapterFile) {
    return undefined;
  }
```

It only changes entries that exist (`nextServers`). `syncWithheldOptionServers` neither creates nor removes an entry, and writes only when `JSON.stringify` differs. `createOptionSync.syncEntries` returns in a background child.

**Order of the sync:** `index.ts:342` (`atExtensionStart`), `:673` (`atSessionPoint`, used at `session_start` and at `session_shutdown` unless `quit`).

**Callers of the sync:** `syncOptionServers` from `option-sync.ts` and the load's MCP step (`apply`, reconcile); `syncPluginOptionServers` from `configure`.

**Readers of the file:** `stage.ts`, `unstage.ts:186-244`, `reconcile/option-withhold.ts`, `plugin/prune-rollback.ts:436`, `reset/sweep.ts:411`, `:430`. `orchestrators/marketplace/shared.ts:440-515` turns removed keys into `dropped.mcpServers` and drops notices, so a server with no entry goes missing there.

**Tests:** `test/bridges/mcp/{stage,option-withhold,adapter-entry,adapter-doc,unstage}.test.ts`, `test/orchestrators/reconcile/option-withhold.test.ts`, `test/orchestrators/option-sync.test.ts`, `test/integration/mcp-adapter-entry-conformance.test.ts`. Scenarios: `features/mcp-server/{options,saved-options,lifecycle,configuration}.feature`.

## 3. A new program in the package

`scripts/build-package.mjs`:

```js
const entries = ["index", "fork-child", "child-hooks"];
// ...
const entry = path.relative(extensionRoot, path.resolve(path.dirname(file), target));
return entries.includes(entry) ? `new URL("./${entry}.js", entryUrl)` : match;
```

- `entryUrls` rewrites only names in `entries`, to `.js`. Any `import.meta` left over fails the build.
- `buildEntry` writes `<entry>.cjs` plus a `<entry>.js` loader that uses `entryUrl`. The program must be the `.cjs`, run by plain Node, with no external package import. Add a `programs` list that writes only `.cjs`, rewrites the URL to `./<name>.cjs`, and feeds `licenseNotices`.
- `package.json` `files` (`:45-50`) names no extension source. The build alone puts bundles into the package.
- `.fallowrc.json`: `entry` lists only `index.ts`. `fork-child` and `child-hooks` are reached through `new URL`, so add the program the same way, never to `entry`. Add a zone (`allow: ["domain", "shared"]`) and an edge to it from the zone that names it (`orchestrators` allows `fork-child`; `bridges-mcp` allows no entry zone today). `requireAllFiles: true` makes a zone mandatory.
- `eslint.config.js`: a search found no block that names `fork-child` or `child-hooks`. BLOCK F covers only `orchestrators/` and `domain/`.
- `rule-packs/architecture.json`: `no-stdio` bans `process.stdout.*` and `process.stderr.*` for the whole extension, with no `exclude`. CONTEXT chooses `writeSync(1, ...)` with an IL-2 sentence in the decision row (D-PO5-02). `no-console` also applies.
- Import limits for the program: `domain/option-values.ts` imports only `shared/option-remedies.ts` (`savedSecretText` at `:208`). `persistence/secrets-io.ts` imports `config-merge.ts`, which imports `config-io.ts`, so do not import it. Copy its rule, which never lets an error out:

```ts
    const content: unknown = JSON.parse(await readFile(filePath, "utf8"));
    return isJsonObject(content) ? { kind: "read", content } : UNREADABLE_FILE;
  } catch {
    // The caught error can hold a piece of a secret, so it goes nowhere.
```

- The secrets path is `ScopedLocations.secretsJsonPath` (`persistence/locations.ts:252`). Pass it in the argument.
- Package test: `test/e2e/packaged-extension.test.ts:35` lists `fork-child.js`, `child-hooks.js`. Add a run of the packed `.cjs`. It runs only with `npm run test:e2e` and in CI.
- Coverage: a new source file needs its test pair. `test/fork-child.test.ts` shows a pair for a top-level entry.

## 4. Session steps

`orchestrators/mcp/session-materialize.ts` (whole file, 48 lines):

```ts
    const snapshot = openNotificationRun(pi, { kind: "load" });
    await runStep("MCP built-in registration", () =>
      steps.builtinRegistrationStep({ pi, ctx, snapshot }),
    );
    await runStep("MCP agent grants", () => steps.agentGrantsStep({ pi, ctx, snapshot }));
```

`builtin-registration-step.ts` (460 lines) is the model of a step: `enabledRecords`, `recordRegistrations` (reads `recordedMcpServers`, which refuses an uncontained root), `guardedRecordRegistrations`, `scopeRegistrations`, `desiredRegistrations`, `onePerNamespace`, `syncSession`. Its guard is `mcpImplementation !== "builtin"`; the new step is the mirror. Note that `desiredRegistrations` takes the project scope on `projectScopeLoads(cwd, ctx.isProjectTrusted())`. Both exports `builtinRegistrationStep` and `resyncBuiltinRegistrations` call `syncSession`.

Order in `index.ts`:

| Line | What |
|------|------|
| 342 | factory: `optionSync.atExtensionStart` |
| 475 | `createMcpSessionMaterializer` |
| 507, 525 | `registerHooksBridge`, `registerSkillHookSession` |
| ~517-617 | `resources_discover`: hydrate, `loadReconcile`, `refreshMcpServers`, `resyncBuiltinRegistrations` (`:582`), PATH, option variables, `runLateSessionStart` (`:617`) |
| 700-718 | `session_start`: `applyMcpAdapterEnvFrom`, session env, `syncOptionsAt`, `materializeMcpSession` |
| 826-838 | `registerRunSettings`, child hooks offering, `markForkBindingJudged` |

`createMcpSessionMaterializer` takes its steps as arguments, so a third step goes between the two.

**Background child** (`PI_SUBAGENT_CHILD=1`): the load skips autoapply and the hold-back (`reconcile/load.ts:417`), `agentGrantsStep` returns (`:173`), `createOptionSync` sets variables and changes no entry. The built-in registration has no child guard, so a child registers. CONTEXT: the new step registers in a child too and skips a key that an entry holds.

`recorded-servers.ts`: `recordedMcpServers` `:42`, `recordedMcpServerNames` `:68`, `recordedServersSourceFor` `:116`.

**Tests:** `test/orchestrators/mcp/*.test.ts` (materializer, built-in step, grants step), `test/index.test.ts`.

## 5. A client of an adapter event

`platform/mcp-tool-call.ts` (150 lines). Copy: literals only here, schema on the answer, never reject, never pass the peer's text.

```ts
const TOOL_CALL_CHANNEL = "pi-mcp-adapter:runtime-tool-call:v1";
const TOOL_CALL_VERSION = 1;
// ...
    bus.emit(TOOL_CALL_CHANNEL, request);
    const { result } = request;
    if (!isPromiseLike(result)) {
      return { kind: "unanswered" };
    }
```

The wake call can use `callMcpTool` itself (CONTEXT: at `resources_discover`, all at once, 10 s; research: before `runLateSessionStart`). Time limit analog: `withHookDeadline` (bridges/hooks).

- Unit test: `test/platform/mcp-tool-call.test.ts`, `createAnsweringBus(answer)` at `:16`.
- Conformance: `test/integration/mcp-tool-call-conformance.test.ts` `startProbePi(t)`: `resolveCompanion("pi-mcp-adapter")`, sandbox prefix `pi-cm-features-mcp-call-`, `writeAdapterOnboardingSeed`, `PiProcess`, probe extension loaded before the adapter.
- Harness: `features/lib/{companions,mcp-implementation,mcp-stub-server,mcp-server-http,silent-mcp-adapter,saved-sessions}.ts`. Steps: `mcp-implementation.steps.ts:56`, `:88` (debug log and saved session), `:105`; `mcp-server/saved-options.steps.ts:16` ("loads pi-mcp-adapter first"); `mcp-server/builtin-options.steps.ts:22` ("pi holds these whole mcp server configs:").
- Secret searches already exist: `features/step_definitions/plugin/secrets.steps.ts:145` ("the secrets file of the {word} scope has the mode {word} and this text:"), `:152` ("the saved session holds these results:"), `:163` ("of all files below the home, the agent folder, and the project, these hold {string}:"). Use them; do not write new ones.

## 6. Tool names

| Symbol | Place |
|--------|-------|
| `HookToolView`, `hookToolFor`, `createHookToolView`, `identify` | `bridges/hooks/mcp-tool-view.ts:64`, `~:117`, `:175`, `:227` |
| `McpToolIdentity` | `domain/components/hooks/builtin-mcp-tool-names.ts:42` |
| `isMcpProxyCall`, `isMcpProxyToolName`, `recoverAdapterToolName` | same, `:102`, `:118`, `:132` |
| `toolLiteralNames`, `serverPrefixNames`, `claudeFormToolName` | same, `:186`, `:207`, `:231` |
| `adapterServes`, `findMcpServer`, `hookMcpServerKey` | `bridges/hooks/mcp-server-table.ts:81`, `:90`, `:117` |
| `mcpLimitNames`, `proxyPassesLimit`, `directMcpRefusal`, `mcpRefusal` | `orchestrators/run-settings/mcp-limits.ts:91`, `:230`, `:278`, `:304` |
| `mcpLimit`, `createLimitCompiler` | `orchestrators/run-settings/limit-rules.ts:217`, `:306` |
| `createToolLimitJudge` (takes `view`) | `orchestrators/run-settings/tool-limits.ts:231` |
| `generatedMcpServerKey`, `builtinMcpServerName` | `domain/name.ts:721`, `:733` |

The built-in arm is the pattern for a third arm:

```ts
  if (tool?.sourceInfo.path !== BUILTIN_MCP_SOURCE_PATH || server === undefined) {
    return asPiNames(piName);
  }
  return { piName, builtinServer: server };
```

```ts
export function serverPrefixNames(prefix: string, tool: McpToolIdentity): boolean {
  if (tool.builtinServer !== undefined) {
    return prefix === claudeServerPrefix(tool.builtinServer);
  }
```

**Who builds a view (the set of registered keys must reach each):** `event-router.ts:2186`, `dispatch.ts:1361` and `:1656` (defaulted parameters), `dispatch-agent.ts:147` (subagent proof only), `run-settings/tool-limits.ts:236`. `createToolLimitJudge` is built in `index.ts` before `registerHooksBridge`, so the port must be live, not a copy. `runtime.ts:739-743` calls `findMcpServer` and `hookMcpServerKey`. `directMcpRefusal` calls `identify` (`mcp-limits.ts:292`); `toolEventView` calls it in `dispatch.ts:~1981`.

**Tests:** pairs of the six modules above, `test/integration/adapter-tool-name-conformance.test.ts`. Scenarios: `features/hook/{mcp-tool-hooks,mcp-tool-names}.feature`, `features/skill/{run-tool-limits,agent-limits}.feature`.

## 7. Agents

| Symbol | Place |
|--------|-------|
| `convertAgentGrantForms`, `serverNamesFor`, `storedForm` | `bridges/agents/grant-forms.ts` |
| `swapTo`, `storedSwap`, `taskOf`, `rowForActive`, `planRow`, `rewriteAgents` | `bridges/agents/grant-rewrite.ts:137`, `:157`, `:183`, `:404`, `:418`, `:507` |
| `rewriteScope`, `agentGrantsStep` | `orchestrators/mcp/agent-grants-step.ts:128`, `:168` |
| `AGENTS_INDEX_ENTRY_SCHEMA` (`mcpForms`, `optionBody`) | `persistence/agents-index-schema.ts:68-85` |
| `mcpEntry`, `mapToolName`, `perToolMcpName`, `runsMcpTools` | `bridges/agents/convert.ts:349`, `:354`, `~:513`, `:1108-1117` |
| `toolFields` (fork) | `domain/fork-agent.ts:157` |
| `mcpAsyncWarning`, `formatAgentWarnings` | `bridges/agents/mcp-async-warning.ts`, `bridges/agents/stage.ts:297` |

```ts
function swapTo(recorded, active) {
  if (active === undefined || active.frontmatter === recorded.frontmatter) {
    return undefined;
  }
```

```ts
  return toolsResult.mapped.some((name) => name.startsWith("mcp:"));   // convert.ts, runsMcpTools
```

`storedSwap` returns nothing when `row.mcpImplementation === active`, so a route change under the adapter is invisible to today's step. `rewriteScope` first asks `needsAgentRewrite` (`grant-rewrite.ts:351`), which must learn it too.

**The rows that carry a warning.** `stage.ts:166-178` of the agents bridge tags conversion warnings and dropped tools as `hygieneWarning`. `surfaceStagingDiagnostics` (`plugin/staging-diagnostics.ts`) shows only the discovery half for install, update, reinstall, and enable. Only the cascades (`marketplace update`, autoupdate, `apply`) show hygiene lines. The session-start swap writes `warnings` to the index and shows nothing. So "the agent's row reports it with a warning" (D-PO5-04) has no ready path to a standalone install. The planner must choose one (a discovery warning is the nearest, `staging-warnings.ts`).

**Tests:** pairs of the files above; `test/integration/agents-adapter-grant-conformance.test.ts`. Scenarios: `features/mcp-server/agent-grants.feature` (`:18`, `:43`, `:145`, `:191`, `:409`, `:505`, `:570`, `:656`, `:681`, `:697`).

## 8. `tool_result` handlers

Order of registration today:

1. `bridges/hooks/event-router.ts:2282-2289`, inside `registerHooksBridge` (`index.ts:507`): `toolResultCompositeHandler` (`dispatch.ts:1651`).
2. `edge/skill-read.ts:352` (main session), registered from `index.ts` after the bridge.
3. In a child of Pi's own process: the bridge through `child-lane.ts`, then `skill-read.ts:406` (`attachWithReadFill`).

So the redaction goes before `index.ts:507`, outside the bridge. It runs in the main session and a background child, which both load `index.ts`.

How a handler changes a result:

```ts
  pi.on("tool_result", (event, ctx) => {
    const result = readResultOf(event);
    return result === undefined
      ? undefined
      : handled(result, ctx).then((replacement) => withFeedback(replacement, result));
  });
// replacement shape:  { content: [{ type: "text", text }], isError }
```

`bridges/hooks/event-adapters.ts:222-307` returns `content`, `details`, and `structuredContent` together, and only when they differ (`isDeepStrictEqual`). Keep that: research reports that Pi drops `structuredContent` when a handler returns `content` alone (not checked here). `dispatch.ts:1936` `adapterResultToolName` reads `details.server` and `details.tool`, so the redaction must not break those strings.

A handler must not throw (NFR-2). Return `undefined` when nothing changed.

## 9. Decisions, network lists, catalog, JSON

- NFR-5 text: `.planning/PROJECT.md:2416` and `AGENTS.md` "Network policy (NFR-5)". The last clause pattern is "A matching installed MCP tool hook can call a tool ... under D-RG14-01 and D-RG14-05." Append the wake call's decision ID the same way, **before** the registration is built.
- Decision row analog: `D-RG14-01` (`PROJECT.md:3192`, "amends NFR-5"). The last plugin-options rows are `D-PO4-07` (`:3282`). A search found no `D-PO5` row yet. Footer at `:3747`.
- `NETWORK_SEAMS` (`eslint.config.js:60`) guards git and hosted-catalog names only. The wake call names none, so the new step stays outside.
- IL-2 exception for the program goes into the decision row.
- Output catalog: `docs/output-catalog.md:6770-6842`; each state has `<!-- catalog-state: ... -->`, locked by `test/architecture/mcp-config-notices.test.ts`.
- JSON output: `docs/json-output.md:611`, `:930-936`, `:1124-1128`.
- Other documents: `docs/mcp-compatibility.md`, `docs/agents-compatibility.md`, `docs/env-vars.md`, `.planning/codebase/{STACK,ARCHITECTURE}.md`.

## Shared patterns

- **Gates of every session-time writer:** `scopeRootsDistinct` or `projectScopeLoads` (`orchestrators/scope-roots.ts`), Pi's trust answer, `otherGenerationScopes`, `isSubagentChild`.
- **No throw past a Pi event:** `runStep` in `session-materialize.ts`; debug lines through `hookDebugLog(..., "mcp")`, keys and reasons only, never a value or a peer's error text.
- **Writes:** `atomicWriteJson`, under `withLockedStateTransaction` or `withExistingScopeLock`.
- **Encoding:** the adapter route escapes with `serializeSegments`/`serializeLiteral`; built-in through `builtinServerConfig`.

## Traps

1. `isServerSecret` is also what keeps a secret out of process variables (`plugin-options.ts:180`). Changing its meaning can put a secret into Pi's environment.
2. `keptServerKeys` (`plugin-options.ts:140`) calls the judge with `sensitive: new Set()`.
3. `recordRegistrations` resolves options through `recordedOptionsOf`, then `withoutLongMcpValues`, then `declaredOptions`. Adding secrets must go after nothing that drops the length check (`withoutLongMcpValues` reads `mcpValues`).
4. `skipCause` logs the block's reason and keys. Keep values out.
5. `syncScope`'s early return means a scope with no adapter file gets no notice from `configure` and no rewrite.
6. The sync compares `JSON.stringify` of the whole document. Stage and sync must build a command entry byte for byte the same.
7. `namesUnusableOption` and `oauthAnswer`/`withOAuthSetting` read the entry's text. A command holds no variable name.
8. `namesUnusableOption` also runs for an entry whose server the record does not declare.
9. `literalEnv: true` turns the command off (research). `CARRIED_FIELDS` (`adapter-entry.ts:72`) is where to check that it is never carried. `literalEnv` appears nowhere in the extension today.
10. A limit on one tool can be passed by an in-memory tool name. Land the name arm before or with the registration (D-PO5-04).
11. A `tool_result` handler registered after the bridge lets `PostToolUse` hooks see the secret.
12. A new warning as `hygieneWarning` is not shown by a standalone install (section 7).
13. `.fallowrc.json` requires a zone for each file, and fallow fails on the dead exports left by removing `secret`.
14. `sonarjs` and fallow cognitive limit of 15: `mcpOptionBlock`, `syncScope`, and `prepareStageMcpServers` are already long.

## Where 05-RESEARCH.md no longer matches

- Phase 4 is built. A1 and A2 hold: `isServerSecret` is in `domain/claude-mcp-variables.ts:509` (two arguments, `(options, key)`), `savedSecretText` is `domain/option-values.ts:208`, `loadSecretsFile` is `persistence/secrets-io.ts:58`. A6 holds, and there is more: a second catalog block `mcp-option-blocked-secret-resavable`, the notice member `resavable`, `orchestrators/file-secrets.ts`, and `fileSecrets`. The research names none of the last four.
- A5 holds: the file and session searches exist (section 5). "The harness lacks a step that searches the saved session file" is no longer true.
- `option-blocked-notice.ts:30` for `file:` is now `:34`.
- `option-withhold.ts:93-99` (early return) is now about `:95-101`.
- `mcp-limits.ts:92, 285` are now `:91`, `:278`.
- `claude-mcp-variables.ts:605` (the `??` rule) is not there now. Lines 600-602 are `adapterExpandsHome`. Find the rule again in `expandClaudeValue` (`:355`) and near `:625`.
- `index.ts` ranges "535-617, 671-749": use the table in section 4.
- Confirmed unchanged: `name.ts:721`, `build-package.mjs:39`, `stage.ts:543`, `convert.ts:1116`, `prune-rollback.ts:436`, `sweep.ts:411,430`, `rule-packs/architecture.json` `no-stdio`.
- Research says `removedNames`/`dropped` in `marketplace/shared.ts`: the code is at `:440-515`.

## No analog found

| File | Reason |
|------|--------|
| `print-option.ts` | No program of the extension runs outside Pi. Only the build shape has a model |
| `bridges/mcp/secret-command.ts` | No code writes a shell command with quoted paths into a config file |
| `shared/redact-secrets.ts` | The redactors work on strings. None walks a tool result |

## Metadata

Read: the files named above, by symbol and line range. Not opened: Pi, pi-mcp-adapter, and pi-subagents sources (claims about them come from the research and the spike's summary there), and Phase 4 summaries other than the parts quoted.
