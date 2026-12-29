# Phase 2: Saved Values in Skills, Commands, and Agents - Pattern Map

**Mapped:** 2026-12-26, at commit d980414 (all Phase 1 plans merged)
**Files analyzed:** new and modified files of plans 02-01 to 02-06
**Analogs found:** all new files have one; two pieces have only a partial analog (see "No Analog Found")

Paths without a prefix are under `extensions/pi-claude-marketplace/`. Where RESEARCH.md copies an older text of a decision, 02-CONTEXT.md wins.

## Read This First: What Differs From RESEARCH.md

### CONTEXT.md is newer on these points

- D-PO2-07 also refuses when the plugin's record or the store cannot be read, and a refused model read starts no run settings and no hooks.
- PROJECT.md rows are needed for APL-D1, D-PG10-19, D-PG10-25, D-PG11-02, and D-RG17-09 (D-PG10-13 is named inside the new row).

### Built by Phase 1 after the research

- `orchestrators/option-sync.ts` is new. `index.ts` builds it at lines 319-325 (`createPluginOptionVariables`, `createOptionSync`, `await optionSync.atExtensionStart(process.cwd())`) and calls it at `session_start` (`syncOptionsAt(ctx)`, before `materializeMcpSession`) and `session_shutdown`. The content holder sits beside these, and it must NOT follow `configure` or the session points (D-PO2-01).
- `orchestrators/plugin/configure.ts` does not touch `updatedAt` (0 matches). So an `updatedAt` comparison keeps `configure` out, as needed.
- `update-swap.ts` now reads the store (line 429) for the MCP stage only; line 428 still builds `options` from defaults for skills, commands, and agents. In `install-outcome.ts` the read is inside the MCP phase (line 1647), after the agents phase (line 1561). The agents phase needs its own read, or the read must move up.

### Line references of RESEARCH.md that moved or became false

| RESEARCH.md says | Today |
|---|---|
| `docs/env-vars.md:294` "no way yet to save a value" | gone. Line 360 now says content still gets the declared default, "also when you saved another value (D-PO1-03)"; this sentence becomes false |
| `docs/env-vars.md:297` "filled when the content is staged" | line 360, same bullet |
| env-vars lines to change, not listed | line 51 (footnote "Content gets the declared default, filled at staging"). Lines 91, 106, 119 are unchanged |
| `docs/output-catalog.md:1141` | line 1156 |
| `CHANGELOG.md` line 24 | line 32 ("A plugin does not install when one of its option values would change...") |
| `index.ts:714-719` (`applyAgain` in `runForeground`) | line 744 |
| `install-outcome.ts:1898` (`updatedAt`) | line 1907 |
| `install-outcome.ts:1559` | line 1561 (agents); skills 1440, commands 1501 |
| `update-swap.ts:424` | line 428 |
| `update-swap.ts:823, 1210` | lines 831, 1218 |
| "Phase 1 plans 04 to 11 must be merged first" | done |

Still right: `argument-substitution.ts:35`, `option-values.ts` single-line and `TEXT_LIMIT` (line 54, not 45), `user-config.ts:114`, `agents-index-schema.ts:76`, `mention-attachments.ts:129`, PROJECT.md rows 2546, 3043, 3046, 3048, 3202, 3208, `10-CONTEXT.md:226`, `run-tool-limits.feature` 127/153/170/195, `skill/options.feature` 7/77/124/171, `slash-command/options.feature` 7.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `domain/option-fill.ts` (new) | utility (pure) | transform | `domain/user-config.ts` `replaceUserConfigReferences`; `shared/vars.ts` `optionText`; `bridges/hooks/spawn-helpers.ts` refusal | role-match |
| `orchestrators/content-options.ts` (new) | service (per-load holder) | request-response | `orchestrators/plugin-options.ts` | exact |
| `orchestrators/skill-hooks.ts` (share owner lookup) | service | request-response | own `pluginOf` | exact |
| `orchestrators/{skill,command}-invocation.ts` | service | transform | own `fillSkill` / `renderCommand` | exact |
| `orchestrators/mention-attachments.ts`, `domain/{file-mentions,context-injection}.ts` | utility | transform, file-I/O | own | exact |
| `edge/{skill-aliases,command-invocation,command-tool,skill-read}.ts` | controller | event-driven | own refusal outcomes | exact |
| child read fill (in `edge/skill-read.ts`, `index.ts` offer) | controller, wiring | event-driven | `inlineRead` + `bridges/hooks/child-lane.ts` attach | partial |
| `orchestrators/fork/run-fork.ts` (`{previous}`) | service | request-response | own background lane | exact |
| `persistence/agents-index-schema.ts` | model | file-I/O | own `originalModel` / `mcpForms` | exact |
| `bridges/agents/{convert,grant-forms,stage,skill-preload,types}.ts` | service | transform | own | exact |
| `bridges/agents/grant-rewrite.ts`, `orchestrators/mcp/agent-grants-step.ts` | service | file-I/O, batch | own grant pass | exact |
| `bridges/{skills/stage,commands/staged-command}.ts`, `domain/skill-source-frontmatter.ts`, `shared/{vars,errors-bridges}.ts` | service, utility | transform | `substituteClaudeVars` | exact |
| `index.ts`, `orchestrators/plugin/{install-outcome,update-swap}.ts` | wiring | - | own | exact |
| `test/domain/option-fill.test.ts` (new) | test | transform | `test/domain/claude-mcp-variables.test.ts` | exact |
| `test/orchestrators/content-options.test.ts` (new) | test | file-I/O | `test/orchestrators/option-sync.test.ts`, `plugin-options.test.ts` | exact |
| new scenarios in `features/{skill,slash-command,agent,plugin}/` | test | request-response | `features/skill/options.feature`, `features/hook/options.feature`, `features/mcp-server/saved-options.feature` | exact |
| step "prompt as written" (new) | test | request-response | `features/step_definitions/session.steps.ts:209` | exact |
| docs, CHANGELOG, PROJECT.md | config/doc | - | Phase 1 rows `D-PO1-*` (PROJECT.md, D-PO1-06 at line 3248) | exact |

## Pattern Assignments

### `domain/option-fill.ts` (new, pure transform)

The core is in RESEARCH.md "Code Examples". Copy from these:

**One-pass reference replacement** (`domain/user-config.ts`, do not write a second pattern):
```ts
export function replaceUserConfigReferences(
  text: string,
  replace: (key: string, matched: string) => string,
): string {
  return text.replaceAll(USER_CONFIG_REFERENCE, (matched, key: string) => replace(key, matched));
}
```

**Sensitive, value, unset** (`shared/vars.ts:96-103`, which the module replaces):
```ts
if (options.sensitive.has(key)) {
  return `[sensitive option '${key}' not available in skill content]`;
}
return options.values.get(key) ?? matched;
```

**Refused and unreadable** (`bridges/hooks/spawn-helpers.ts`, `missingOptionError`):
```ts
const { refused, unreadable } = entry.options;
if (unreadable === true) {
  return new UnreadablePluginOptionsError(`${entry.pluginId}@${entry.marketplace}`, key);
}
const refusal = refused?.get(key);
return refusal === undefined
  ? new UnsetPluginOptionError(key)
  : new RefusedPluginOptionError(key, refusal.reason);
```
For content, an unset option is not an error. Test `sensitive` first: a refused key stays in `sensitive`.

**Error class** (`shared/errors-bridges.ts:373-382`):
```ts
export class RefusedPluginOptionError extends Error {
  constructor(key: string, reason: string) {
    super(`Plugin option "${key}" has no usable value. ${reason}`);
    this.name = "RefusedPluginOptionError";
```

**Options of a record** (`persistence/state-io.ts:374-389`): `recordedOptionsOf(record, saved)` returns `{ ...resolveOptions({}), unreadable: true }` for a `userConfig` that does not parse, and resolves with no schema for `null`. Wrap with `declaredOptions` for content, as `orchestrators/mcp/builtin-registration-step.ts:262` does:
```ts
options: declaredOptions(recordedOptionsOf(source.record, session.saved.of(plugin))),
```
`declaredOptions` gives `undefined` when `declared` is false. Check how it treats an `unreadable` record (`resolveOptions({})` counts as declared) and test that case.

### `orchestrators/content-options.ts` (new, per-load holder)

**Analog:** `orchestrators/plugin-options.ts`.

**Header and ports** (lines 1-40 and the `PluginOptionDeps` interface):
```ts
/** What the option variables read and write. */
export interface PluginOptionDeps {
  readonly loadState: (extensionRoot: string) => Promise<ExtensionState>;
  readonly readSavedOptions: (user: ScopedLocations) => Promise<SavedOptions>;
  readonly env: NodeJS.ProcessEnv;
}
```

**Factory with closure state** (from line 164):
```ts
export function createPluginOptionVariables(deps: PluginOptionDeps): PluginOptionVariables {
  // The user scope ignores the working directory (`getAgentDir()`), so
  // `homedir()` stands in for it.
  function readSaved(): Promise<SavedOptions> {
    return deps.readSavedOptions(locationsFor("user", homedir()));
  }
  ...
  let lastLoad: LastLoad | undefined;
```
The holder differs in one point: it keeps the snapshot (the analog reads again for each apply).

**Failure stays local** (`scopeOutcome`):
```ts
} catch (err) {
  hookDebugLog(`plugin options: kept the ${scope} scope's variables: ${errorMessage(err)}`, "env");
  return { kind: "keep" };
}
```
`readSavedOptions` itself never throws; `loadState` can.

**Owner lookup to share** (`orchestrators/skill-hooks.ts:155-169`, move or export it; commands need `resources.prompts`):
```ts
function pluginOf(state: SkillHookState, scope: Scope, skill: string) {
  for (const [marketplace, record] of Object.entries(state.marketplaces)) {
    if (record.scope !== scope) {
      continue;
    }
    for (const [pluginId, plugin] of Object.entries(record.plugins)) {
      if (plugin.resources.skills.includes(skill)) {
        return { marketplace, pluginId, plugin };
      }
    }
  }
  return undefined;
}
```
Its state path is `path.join(found.root, "pi-claude-marketplace")` with `loadState` (line 243).

### `orchestrators/skill-invocation.ts` and `command-invocation.ts`

**Ports** (`skill-invocation.ts:121-146`): add `optionsOf` and the token source to `SkillInvocationDependencies` and `DEFAULT_DEPENDENCIES`. `command-invocation.ts` has the same shape (`CommandInvocationDependencies`, `nodeDependencies()`, lines 111-133). The default of `optionsOf` comes from the per-load holder, so `index.ts` must pass it through the edge registrations (`invokeBridgedSkill` is already passed at the `registerSkillAliases` call).

**Order today, typed skill** (`fillSkill`, lines 234-280):
```ts
const authored = substituteArguments({ body, args: undefined, argumentNames: [], variables });
const substituted = substituteArguments({ body, args: request.args, ... });
...
const expanded = await expandContextInjections(substituted, (command) =>
  dependencies.runShell({ command, shell: choice.shell, cwd: request.cwd, env: dependencies.host.env }),
);
const attached = await appendMentionedFiles(
  { authored, rendered: expanded, cwd: request.cwd },
  dependencies.mentions,
);
```
`renderCommand` (`command-invocation.ts:244-272`) is the same order, then `sendOutcome(frontmatter, text)`. The fork task is built from the finished text in both.

**Error to abort** (add the new classes to both):
```ts
// skill-invocation.ts:340-346
} catch (error) {
  if (error instanceof ContextInjectionError || error instanceof InvocationTooLargeError) {
    return { kind: "abort", message: error.message };
  }
  throw error;
}
// command-invocation.ts:289-295, refusalFor: the same test, returns refusal(error.message)
```

**Model lanes.** `filledRead` (from line 495) wraps `substituteArguments` in a try that logs and returns `undefined`; a refusal must not go that way, because the model would get the raw text. `expandStagedCommand` (from line 372) already ends in `catch (error) { return refusalFor(error); }`.

**New outcome for the read** (CONTEXT D-PO2-07): `fillSkillRead`, `stagedSkillFork`, `stagedSkillStart` return `undefined` for "keep" today. A refused outcome needs a union, as `SkillInvocationOutcome` is (`not-bridged` / `ok` / `abort`).

### Edge refusals

`edge/command-invocation.ts:109-116`, `edge/command-tool.ts:116-122`:
```ts
const refuse = (ctx, commandId, message): InputEventResult => {
  notifyUsageError(ctx, openNotificationRun(pi, { kind: "command", commandId, invocationId }), {
    message,
    usage: "",
  });
  return { action: "handled" };
};
// command tool
case "refuse":
  return { content: [{ type: "text", text: outcome.message }], details: { command }, isError: true };
```
`edge/skill-aliases.ts` `inputResult` maps `case "abort": reportAbort(outcome.message); return { action: "handled" };`. Typed edges need no new code if the orchestrator returns `abort` / `refuse`.

**`edge/skill-read.ts` `inlineRead` (lines 127-145)**: a refused read returns before `await started(request, ctx)`:
```ts
const replaced = await fill(request);
result = replaced === undefined || replaced === request.text
  ? undefined
  : { content: [{ type: "text", text: replaced }] };
...
await started(request, ctx);
```
Its error form, from the forked lane in the same file: `return { content: [{ type: "text", text: shown.text }], isError: shown.isError };`.

### Child read fill (in-process children)

**Analogs:** the `pi.on("tool_result", ...)` registration (`edge/skill-read.ts:248-254`) and the offer in `index.ts`.

`index.ts` `createChildHooksOffering` (from line 139): `const children = createChildHooks({...}); const own: ChildHooksOffer = { ...children, isOpen: stands };`. The child reaches it through `attachChildHooks(pi, asker)` (`shared/child-hooks-slot.ts:143-163`), from `child-hooks.ts:35` (`"child"`) and `fork-child.ts:131` (`"fork"`). `ChildHooksOffer` has `attach`, `reports`, `isOpen` (line 61), and `publishChildHooks` freezes exactly those members (line 119). A wrapper around `children.attach` (attach the hooks, then register the fill) changes no slot shape.

Call the fill with the MAIN session's `pi.getCommands()` (`host()?.pi`), per RESEARCH Pitfall 1. Do not let a failure escape `attach`; `attachChildHooks` logs `a child runs without its own plugin hooks`. CONTEXT asks for the path variables too.

### `persistence/agents-index-schema.ts`

Add beside `originalModel: Type.Optional(Type.String())` in `AGENTS_INDEX_ENTRY_SCHEMA` (shape in RESEARCH question 5). The sub-object pattern:
```ts
const AGENTS_INDEX_MCP_FORM_SCHEMA = Type.Object({
  frontmatter: Type.String(),
  warnings: Type.Array(Type.String()),
  droppedTools: Type.Array(Type.String()),
});
```
`loadAgentsIndex` (`agents-index-io.ts:~205-222`) validates each row and keeps the whole object, so an optional field needs no loader change.

### Bridge agents: where the template comes from

`convert.ts:991-1034`:
```ts
const substitutedBody = substituteClaudeContent(body, { pluginRoot, pluginData: pluginDataDir, projectDir }, options);
const convertedBody = rewriteMarkdownReferences(substitutedBody, pluginName, installedNames);
...
const fileContent = emitGeneratedAgentFile({
  ...emitted,
  body: bodyWithPreloads(convertedBody, skillsResult.inline),
});
```
`skill-preload.ts:98-108` already rewrites before it fills (`rewritten`, then `substituted`); its option fill moves out of there.

The row is built in `stage.ts:~244-259` from the converted agent `c` (`...optionalOriginalModel(c.originalModel), ..., ...grantForms`). Use the same optional-spread form for `optionBody`. `grant-forms.ts:59-60` converts both forms from one `formInput`; the body is shared, so take the template from the file form (`agent`).

### `bridges/agents/grant-rewrite.ts` (extend the pass)

**Unlocked check** (`isRewritable` 187, `needsAgentGrantRewrite` 215):
```ts
const index = await loadAgentsIndex(locations);
if (hasCorruptRow(locations, index.corruptions)) {
  return false;
}
const rewritable = await Promise.all(index.agents.map((row) => isRewritable(locations, row, active)));
return rewritable.includes(true);
```

**Containment, staged write, rename** (`replaceAgentFile`, line 234; reuse it):
```ts
await mkdir(run.stagingDir, { recursive: true });
const staged = path.join(run.stagingDir, `${row.generatedName}.md`);
await assertPathInside(run.stagingDir, staged, "staged agent file");
await writeFile(staged, content, "utf8");
run.assertLockHeld();
await rename(staged, row.targetPath);
```

**Row isolation** (`rewriteRow`): a `StateLockCompromisedError` rethrows, anything else is `hookDebugLog(..., "mcp")` and returns the row. **Index last** (`rewriteRows`, 326): `if (next.some((row, i) => row !== rows[i])) { assertLockHeld(); saveAgentsIndex(...) }`. `rowForActive` spreads `...row`, so `optionBody` survives a grant swap.

`swapFile` writes `swap.active.frontmatter + text.slice(swap.recorded.frontmatter.length)`. The body part composes with this: choose the block, choose the body, write once. The module header lists numbered invariants; extend it.

A bridge cannot import orchestrators. Pass the fill in as a parameter, as `assertLockHeld` and `ops` are passed.

### `orchestrators/mcp/agent-grants-step.ts`

The early return to split (line ~100):
```ts
const active = input.snapshot.softDeps.mcpImplementation;
if (isSubagentChild(env) || active === "none") {
  return;
}
```
Gates to keep, in order: child, `scopeRootsDistinct(cwd, relate)`, user then project only when `ctx.isProjectTrusted()`; in `rewriteScope`: unlocked check, then `otherGenerationScopes`, then `withExistingScopeLock`. `relate` is a defaulted last parameter; add the store reader the same way. `loadState` must not block the grant swap (the header says so today: "the rewrite never reads `state.json`"; that sentence becomes false for bodies). The sequence is `index.ts`: `createMcpSessionMaterializer({ agentGrantsStep: (input) => agentGrantsStep(input, process.env) })` (line ~454), run from `session_start` inside try/catch.

### Stage keeps references (`skills/stage.ts:348`, `commands/staged-command.ts:306`)

```ts
const fill = (text: string): string => substituteClaudeContent(text, vars, context.options);
const filled = fillSkillSource(label, source, source.frontmatter, fill);
...
assertLimitsAndAgent(label, frontmatter, source.frontmatter, fill);
```
(`skills/stage.ts:413` is its `assertLimitsAndAgent`.) Both take the same `fill`, so changing it to `substituteClaudeVars` covers the fields, the body, and the check together.

### `index.ts` holder refresh

Line 744, inside `runForeground`:
```ts
} finally {
  await applyOptionVariablesWith(optionVariables.applyAgain);
}
```
`applyOptionVariablesWith` is the never-reject wrapper to copy. Also refresh after `loadReconcile` in `resources_discover` (autoapply) and after the background pass.

## Test Patterns

### `test/domain/option-fill.test.ts`

Copy `test/domain/claude-mcp-variables.test.ts`: `node:assert/strict`, `describe, test`, a `readonly Row[]` table with `title` starting with a decision ID, real `resolveOptions` to build the options. Pass a fixed token.

### `test/orchestrators/content-options.test.ts`

Copy `test/orchestrators/option-sync.test.ts` (imports: `createHermeticEnvironment` from `../platform/hermetic-environment.ts`, `captureDebugLog`, `pluginRecord`, `seedState`, `stateFor` from `./scope-state-seeds.ts`, real `loadState` and `readSavedOptions`). A record with options:
```ts
return {
  ...pluginRecord(source, true),
  userConfig: { token: { type: "string", title: "Token", description: "The token.", required: true } },
};
```

### Existing tests to extend

`test/orchestrators/skill-invocation.test.ts` has fake `host`, `skillCommand`, `skillFile` helpers and the `AGENT_DIR` / `CWD` constants. `test/bridges/agents/grant-rewrite.test.ts` has `lockHeld`, `lockLost`, `userScope` (lines 48-70) and the D-06 lock cases at 503 and 526; `agent-grant-seeds.ts` beside it seeds rows.

## Feature and Step Patterns

**Skeleton** (`features/skill/options.feature:7-49`): scripted model, `the marketplace "fixtures" is published as a dir source`, plugin table, `has the file ".claude-plugin/plugin.json" with this text:`, `has the skill "options" with this skill file:`, add, `the user has run "/claude:plugin install ..."`, `the user has reloaded pi`, `the scripted model plays these steps:`, `When the user prompts "/skill:demo-options"`, `Then the model receives these calls:` with `| call | role | text |` (whole text, `\n` escapes).

**A saved value by hand edit** (`features/hook/options.feature`):
```gherkin
Given a config in scope user and layer base, with this text:
  """
  { "pluginConfigs": { "demo@fixtures": { "options": { "mode": "slow" } } } }
  """
```
**By command** (`features/mcp-server/saved-options.feature:63, 141`): `When the user runs "/claude:plugin configure demo@fixtures team=blue"`, or `Given the user has run "..." , which did not fail`; then `When the user reloads pi`.

**Refused value** (scenarios to copy the setup from): `features/plugin/options.feature:280` (value does not fit) and `:310` (store unreadable).

**Model read** (`features/skill/model-reads.feature:31-35`): a `| reply | tool | arguments |` row with `read` and `{"path":"{project dir}/.pi/pi-claude-marketplace/resources/skills/demo-status/SKILL.md"}`.

**Agent file text** (`features/agent/options.feature:7`): `Then the agents folder of the user scope holds the file "pi-claude-marketplace-demo-helper.md" with this text:`.

**Marker absent:** `Then the project has no file {string}` (`features/step_definitions/project.steps.ts:37`).

**Real background child:** `the main session receives one completion notice of pi-subagents with the child's text "Done."` (`features/skill/fork.feature:662`).

**New step "prompt as written".** `expandTokens` (`features/lib/run-tokens.ts:189`) throws on `{user_config.mode}`. Copy `features/step_definitions/session.steps.ts:209-214` without the expansion, and take a doc string:
```ts
When("the user prompts {string}", async function (this: ScenarioWorld, text: string) {
  const prompt = expandTokens(text, this.tokens);
  const harness = this.profileHarness();
  const start = await readTurnStart(this.pi, harness);
  this.recordTurn(await runPromptTurn(this.pi, harness, prompt, start));
});
```
The same limit applies to `Then` tables that expand tokens: check that the expected-call step accepts a literal `${user_config.x}` (the outline at `skill/options.feature` already expects `Option ${user_config.note}.`, through an outline cell). Doc strings for skill and command files are written as typed (`skill/listing.steps.ts:34-42`).

## Shared Patterns

- **Never reject past a Pi event** (NFR-2): try/catch plus `hookDebugLog(msg, category)`. `option-sync.ts`: `setVariables`, `syncScope`.
- **No value in messages or debug lines** (D-PO1-09): log `err.name` or the reason, as in `stagedSkillStart`: `const kind = err instanceof Error ? err.name : typeof err;`. In `mention-attachments.ts:129` drop `${file}` (the two tests at `mention-attachments.test.ts:209, 234` pin the path).
- **Scope gates:** project only when Pi trusts it and the roots are distinct: `projectScopeLoads(cwd, piTrusts)` at the edges; `findBridgedSkill` tests the user root first.
- **Ports as defaulted parameters** for unit tests; production defaults in one `DEFAULT_*` object.
- **Replacement by function**, never a replacement string (`$&` in values).
- **fallow:** an export lands with its consumer; `bridges/agents` and `orchestrators` both import `domain/option-fill.ts`.

## No Analog Found

| Item | Reason |
|---|---|
| Token marking with a per-start random nonce | the only markers in the code are the fixed U+FFFF / U+FFFE of `domain/argument-substitution.ts`; use RESEARCH "Code Examples" |
| A read fill in an in-process child without the run settings, hooks, and forks | the child slot carries only hooks today; use the `attach` wrapper above |

## Metadata

**Analog search scope:** `extensions/pi-claude-marketplace/`, `test/`, `features/`, docs line references
**Pattern extraction date:** 2026-12-26
