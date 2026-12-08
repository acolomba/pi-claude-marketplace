# Phase 3: Generation Stamp - Research

**Researched:** 2026-12-05
**Domain:** state.json generation stamp, removal of the legacy state migration (TypeScript, Pi extension)
**Confidence:** HIGH (codebase facts read this session), MEDIUM (design recommendations), LOW for the Phase 2 interaction (Phase 2 has not executed yet)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### The generation value (GEN-01)
- The current generation is `schemaVersion: 4`, one more than the last value any release wrote (0.23.0 writes 3). Phase 5 completes the record shape under the same value 4, because no release ships between the two phases. Every writer of `state.json` writes 4; a read accepts exactly 4. — **Reversibility:** one-way — a released 4 is what the next generation change compares against.
- GEN-01 open question, `agents-index.json`'s own `schemaVersion`: it stays in the file as the constant `1` that the index schema already requires, and nothing treats it as a separate version: no code migrates the index by its version, and a new index format changes the state generation instead. Removing the field would itself be a format change for no gain. — **Reversibility:** costly — documents the rule every later format change follows.

#### What a load does with another generation (GEN-02)
- One warning per scope per load, through the notification chokepoint, naming the scope, the found value, and `/claude:plugin reset` (exact wording per the notification grammar: subject-first, `Warning:` followed by a summary). It never throws, with or without `autoapply`; `autoapply` does not run for that scope.
- GEN-02 open question: that scope still gives the load the skills and commands already staged under its extension root, because they are plain files Pi reads, exactly as the generated agents and the `mcp-adapter.json` entries of that scope keep working (pi-subagents and pi-mcp-adapter read them directly and this extension cannot stop them). Everything that needs the scope's state is skipped for that scope: hook routing, Pi built-in MCP registrations, the agent grants step, option process variables, plugin `PATH` entries, the background autoupdate, and completions. — **Reversibility:** reversible — a later change can withhold the staged resources too; it is one condition in `aggregateDiscoveredResources`.

#### Which commands refuse (GEN-03)
- Exempt: `reset`, `help`, and `reload` (reload reads no state; it only asks Pi to reload). Every other `/claude:plugin` command, including `list`, `info`, `pending`, `apply`, `autoapply`, `browse`, `import`, and every `marketplace` subcommand, refuses in a scope of another generation with the same remedy and changes nothing. A command that spans both scopes refuses when either scope it touches is of another generation, naming that scope. The LLM tools (`edge/handlers/tools.ts`) answer with the same remedy as an `isError` result. — **Reversibility:** reversible — the exempt list is one set.
- The refusal is one typed error (a new class in `shared/errors.ts`, e.g. `StateGenerationError` with the found value and scope) raised by the one state reader, so every command gets it without a per-command check, plus an explicit pre-check only where a command would otherwise act before reading state.

#### Removal (RMV-01)
- `loadState` reads one shape: the current schema at value 4. Missing file means current generation and empty state (GEN-04). Another value, or no `schemaVersion`, raises the generation error; a malformed document of value 4 stays `{unreadable}` as today.
- `persistence/migrate.ts`, the legacy fills (`ensurePluginProvenance` and the like), the `persistMigration` option of every caller, the background rewrite and its `console.warn`, the `migrate-console-warn-only` rule, and the `no-console` exemption for `persistence/migrate.ts` go in the commit that changes `loadState`, with their tests, because a rule-pack rule whose `files` match nothing fails `npm run fallow`.

#### Decided autonomously
- [Tests] Q: "Behavioral coverage" → Selected: "A feature file for the generation stamp: fresh install prints no warning and writes 4; a 0.23.0-shaped scope warns once with autoapply on and off and stays byte-identical; each non-exempt command refuses with the remedy; after reset the warning and refusals are gone; reload and help still work" — test-only.
- [Layout] Q: "Where does the generation check live?" → Selected: "In `persistence/state-io.ts` (the one state reader) and a small load-side helper in `orchestrators/reconcile/load.ts` for the warning" — internal.

### Claude's Discretion
- Message type names and exact wording within the notification vocabulary.
- Plan decomposition for maximum parallelism: the state reader change and RMV-01 removal must land together; caller updates (10 `persistMigration` call sites) and the load-time warning and command refusals can be separate plans with disjoint files once the reader's error type exists.

### Deferred Ideas (OUT OF SCOPE)
- None — discussion stayed within phase scope.

### Specific Ideas (from CONTEXT.md)
- Subagents that write tests must use a hermetic Pi home; never touch the real `~/.pi/agent`.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| GEN-01 | `schemaVersion` in `state.json` names the generation of every derived format. This build writes one value and reads only that value. | One exported constant `STATE_SCHEMA_VERSION` in `persistence/state-io.ts` feeds the schema literal, `DEFAULT_STATE`, the ENOENT default, and `reset/sweep.ts` `emptyState()`. `saveState` is the only production writer (see "State writers"). `agents-index.json` keeps `schemaVersion: 1` unchanged (locked). |
| GEN-02 | A load that finds another generation prints one warning naming `/claude:plugin reset`, changes nothing, never throws, with or without autoapply. | Load-side pre-check in `orchestrators/reconcile/load.ts` (before autoapply and the read pass); per-subsystem skip table (see "Load skip map"); `discover.ts` keeps staged resources for `StateGenerationError`; `plugin-path.ts` and `agent-grants-step.ts` need explicit changes. |
| GEN-03 | Every command except `reset` and `help` (and `reload`, locked) refuses with the same remedy and changes nothing. | Edge gate wrapping every non-exempt `SubcommandHandlers` member in `edge/register.ts`, probe in a new orchestrator module, new raw notification surface; backstop in `edge/command-run.ts`; tools map the error in `loadFailure`. |
| GEN-04 | A scope with no `state.json` is of the current generation; a fresh install prints no warning. | `loadState` ENOENT branch already returns an empty state without throwing [VERIFIED: state-io.ts:601-604]; it must return `STATE_SCHEMA_VERSION`. |
| RMV-01 | No code converts an older `state.json`; legacy fills, background rewrite, `console.warn`, rule-pack exemption gone. | Full deletion inventory below: `persistence/migrate.ts`, `test/persistence/migrate.test.ts`, 17 `persistMigration` references, rule-pack rule + exclude entry, architecture gate edits, orphan legacy fixtures. |
</phase_requirements>

## Project Constraints (from AGENTS.md)

- Never commit to `main`; never rebase; never `--no-verify`. Commit message format from `.agents/skills/committing/SKILL.md`. (The orchestrator commits this file.)
- Upstream parity is the default; this phase is a recorded project decision (milestone "new-backwards-compatibility", D-NBC series) and introduces no upstream-visible divergence beyond the decided refusal.
- NFR-1: all disk mutation atomic (`saveState` → `atomicWriteJson`). Unchanged.
- NFR-2: no throw escapes `resources_discover` or `session_start`; the recovery model is `/claude:plugin reset` (this milestone), then `/reload`.
- NFR-3: operations idempotent or fail-clean. A refused command changes nothing.
- NFR-5: no new network use. The gate and the load check read local files only.
- NFR-6 quality bar: `npm run check` green — typecheck, ESLint (`--max-warnings 0`), fallow (dead code incl. unused exports in production mode, rule pack, dupes, health cognitive ≤ 15 / cyclomatic ≤ 20), Prettier, source/test pairing, unit, integration, cucumber (adapter + builtin), 100% direct coverage for every source-test pair.
- IL-2/IL-3: output only through `shared/notification-dispatch.ts`. After this phase IL-3's sanctioned `console.warn` no longer exists.
- Behavioral tests: a user-visible change to `/claude:plugin` ships with a cucumber scenario under `features/` that fails without the change (cucumber skill).
- Comments cite durable IDs (GEN-0x, RMV-01, D-NBC-xx), never phase/plan numbers.
- Typed errors: `extends Error`, `this.name = "<Class>"`, readonly fields, narrowed by `instanceof` only.
- Tests use a hermetic Pi home (`scripts/isolated-pi-home.mjs` / `withHermeticHome`); never touch the real `~/.pi/agent`.
- Every plan `SUMMARY.md` carries `## Threat Flags`.
- Build verification policy: `.agents/skills/local-verification/SKILL.md` — `check:commit` per commit, `npm run check` at every wave gate and the phase gate.

## Summary

`persistence/state-io.ts` is the only reader of `state.json`, and `saveState` is the only production writer that the guard calls. Today `loadState` accepts `schemaVersion` 1, 2, 3, or **absent**, and runs `migrateLegacyMarketplaceRecords` on **every** document, including version 3, filling `manifestPath`, `marketplaceRoot`, the four `resources` arrays, `enabled`, and `provenance` before validation. It then fires a background `persistMigratedState` unless the caller passed `persistMigration: false`. The phase replaces this with a strict read: value 4 validates against the schema with no fill; anything else throws a new `StateGenerationError`. The migration module, its 17 `persistMigration` references, the IL-3 `console.warn`, and two rule-pack entries go in the same commit.

The biggest planning risk is not production code but fixtures. About 36 test files write `schemaVersion: 3` state, and over 80 test files write `schemaVersion` 1 or 2 near state code (many of those are `claude-plugins.json`, `agents-index.json`, or wire payload v1, which must not change). Raw-JSON fixtures that rely on the migration fill (no `provenance`, no `manifestPath`) will turn into `{unreadable}` after the flip. The plan should export a `STATE_SCHEMA_VERSION` constant first (still 3), convert current-state fixtures to the constant and to complete records in parallel plans, and keep the flip commit itself small.

The load path already tolerates a throwing `loadState` in most subsystems (hook routing, built-in MCP, options, autoupdate, aliases). Four places need a change: the reconcile load (warn once, exclude the scope from autoapply and from the read pass), discovery (keep staged resources for this error, a locked GEN-02 decision), `plugin-path.ts` (stay silent instead of a second warning), and the agent grants step (it reads no `state.json`, so it needs an explicit check). For commands, the cleanest single chokepoint is an edge-level gate in `edge/register.ts` that probes the scopes a command can touch before the handler runs, with a backstop in `edge/command-run.ts`.

**Primary recommendation:** Land a behavior-preserving foundation (error class + exported constant) first, convert fixtures and build the load side in parallel, then land the flip + RMV-01 as one commit alongside the features cleanup and the command gate.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Generation check of `state.json` (GEN-01, RMV-01) | persistence (`state-io.ts`) | shared (`errors.ts`) | The one state reader; locked "Layout" decision. |
| Load warning and scope exclusion (GEN-02) | orchestrators (`reconcile/load.ts`) | shared (notification vocabulary) | Locked "Layout" decision; load owns the per-scope pass and autoapply. |
| Staged resources of another-generation scope (GEN-02) | orchestrators (`discover.ts`) | — | `aggregateDiscoveredResources` is the one condition the decision names. |
| Command refusal (GEN-03) | edge (gate in `register.ts`) | orchestrators (probe module; edge cannot import persistence, BLOCK C) | One wrapper covers every handler, including the ones that act before reading state. |
| LLM tool refusal (GEN-03) | edge (`handlers/tools.ts`) | orchestrators (same probe) | Tools render their own `isError` result. |
| Notification rendering | shared (`notification-*.ts`) | docs + `schema/claude-plugin.schema.json` | Sole `ctx.ui.notify` call site; wire schema is generated. |

## Standard Stack

No new packages. The phase uses only what the repo already ships.

| Library | Version | Purpose | Note |
|---------|---------|---------|------|
| typebox | repo pin | `STATE_SCHEMA` literal for the generation | `Type.Literal(STATE_SCHEMA_VERSION)` replaces the union [VERIFIED: state-io.ts:468] |
| write-file-atomic (via `shared/atomic-json.ts`) | repo pin | `saveState` | unchanged |
| node:test, @cucumber/cucumber | repo pins | unit + behavioral tests | unchanged |

## Package Legitimacy Audit

Not applicable: this phase installs no external packages.

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Verified Code Facts

### The reader today

`persistence/state-io.ts` [VERIFIED: state-io.ts:467-476]:

```ts
const STATE_SCHEMA = Type.Object({
  schemaVersion: Type.Union([Type.Literal(1), Type.Literal(2), Type.Literal(3)]),
  ...
  lastReconciledExtensionVersion: Type.Optional(Type.String()),
  marketplaces: Type.Record(Type.String(), MARKETPLACE_RECORD_SCHEMA),
});
```

[VERIFIED: state-io.ts:483-487] `export const DEFAULT_STATE: ExtensionState = Object.freeze({ schemaVersion: 3, marketplaces: {}, });` — consumed by `bridges/hooks/event-router.ts:63,919`.

[VERIFIED: state-io.ts:601-604] ENOENT: `return { schemaVersion: 3, marketplaces: {} };`

[VERIFIED: state-io.ts:614-618] non-JSON: ``throw new Error(`state.json at ${stateJsonPath} is not valid JSON: ${errorMessage(err)}`, { cause: err, });``

[VERIFIED: state-io.ts:620-630] the version check only fires when the key is present:

```ts
  if (
    parsedRecord !== undefined &&
    Object.hasOwn(parsedRecord, "schemaVersion") &&
    parsedRecord.schemaVersion !== 1 &&
    parsedRecord.schemaVersion !== 2 &&
    parsedRecord.schemaVersion !== 3
  ) {
    throw new Error(`state.json at ${stateJsonPath} has an unsupported schema version`);
  }
```

So today a document with **no** `schemaVersion` and a non-object root (e.g. `null`) both load (the latter as empty state via the migration; test "loads a null legacy root as empty state").

[VERIFIED: state-io.ts:648-652] D-13 gate: `const baseConfigJsonPath = path.join(path.dirname(extensionRoot), "claude-plugins.json"); const scrubAutoupdate = existsSync(baseConfigJsonPath); const { marketplaces, mutated } = migrateLegacyMarketplaceRecords(parsed, extensionRoot, ...`

[VERIFIED: state-io.ts:670-678] normalized document stamps `schemaVersion: 3` in both branches (with and without `lastReconciledExtensionVersion`).

[VERIFIED: state-io.ts:680-685] validation error text ``state.json at ${stateJsonPath} failed schema validation: ...``

[VERIFIED: state-io.ts:690-694] ``if (mutated && options.persistMigration !== false) { void persistMigratedState(stateJsonPath, state); }``

[VERIFIED: state-io.ts:706-716] `saveState` validates then ``await atomicWriteJson(stateJsonPath, state);``

### What the migration fills on every version (the fixture trap)

`persistence/migrate.ts` [VERIFIED: migrate.ts:53-75,143-215] fills, when absent: marketplace `manifestPath` (`<extensionRoot>/sources/<mp>/.claude-plugin/marketplace.json`) and `marketplaceRoot`; `resources` and its `"agents", "mcpServers", "hooks", "workflows"` arrays; `enabled = true`; `provenance = "explicit"`. The schema requires all of them [VERIFIED: state-io.ts:197-211,448-449] (`agents: Type.Array(Type.String())`, `enabled: Type.Boolean()`, `provenance: Type.Union([Type.Literal("explicit"), Type.Literal("dependency")])`, `manifestPath: Type.String()`, `marketplaceRoot: Type.String()`). After RMV-01 a sparse fixture of value 4 fails validation → `{unreadable}`.

### The rule-pack entries to delete

[VERIFIED: rule-packs/architecture.json:13-23]

```json
      "id": "no-console",
      ...
      "exclude": [
        "extensions/pi-claude-marketplace/persistence/migrate.ts",
        "extensions/pi-claude-marketplace/shared/debug-log.ts"
      ],
```

and the `migrate-console-warn-only` rule (lines 24-54, `files` = `persistence/migrate.ts` only). Delete the rule and the exclude entry in the flip commit: a rule whose `files` match nothing makes `fallow rule-pack test` print `WARN`, and `npm run fallow` fails on it.

### loadState callers (production, file:line)

`index.ts`:48 (import), 119 (`createPluginOptionVariables`), 143 (hooks hydration), 157 (`createApplyReconcile`), 158 (`createLoadReconcile`), 164 and 168 (`createResetScopes`, `createRebuildScopePass`), 173 (`createScopeDependencyInstall`);
`bridges/hooks/event-router.ts`:783 (type), 911, 1162, 1184;
`orchestrators/edge-deps.ts`:221, 240; `plugin-path.ts`:166; `plugin-options.ts`:87; `scope-fanout.ts`:79; `discover.ts`:76; `skill-alias-state.ts`:100, 309;
`orchestrators/marketplace/`: `background-pass.ts`:187; `remove.ts`:293, 294, 308; `shared.ts`:692, 693, 756, 799, 959; `update.ts`:341; `list.ts`:87;
`orchestrators/plugin/`: `carried-marketplace-adds.ts`:110; `prune.ts`:240; `clone-cache.ts`:910, 1281; `clone-gc.ts`:110; `update-flow.ts`:295, 355, 1494, 1522; `info.ts`:3712; `materialize-latest.ts`:212; `install-flow-dependency-ledger.ts`:476, 539; `reinstall-flow.ts`:391; `list-flow.ts`:685, 686; `uninstall.ts`:1237; `shared.ts`:348, 349, 368, 374, 530, 564, 919, 1105, 1111; `reinstall-targets.ts`:56; `fetch.ts`:274; `update-preflight.ts`:1211;
`orchestrators/import/execute.ts`:360 (type), 423-424, 1631, 1649; `orchestrators/mcp/builtin-registration-step.ts`:301;
`orchestrators/reconcile/`: `autoapply-setting.ts`:194; `pending.ts`:435; `read-pass.ts`:407; `apply.ts`:777, 1393, 2104;
`orchestrators/reset/`: `reset.ts`:219; `sweep.ts`:85;
`transaction/with-state-guard.ts`:77, 96.
[VERIFIED: grep this session; spot-read: sweep.ts:85, plugin-path.ts:166, discover.ts:76]

### persistMigration references (all removed by RMV-01)

Production (17 grep hits in `extensions/`): `persistence/state-io.ts`:593 (option type), 692; `transaction/with-state-guard.ts`:51 (`LockedStateTransactionDeps.persistMigration`), 97 (`persistMigration: deps?.persistMigration ?? true`); `orchestrators/marketplace/background-pass.ts`:187; `orchestrators/discover.ts`:76; `orchestrators/plugin/clone-gc.ts`:110; `orchestrators/plugin-options.ts`:38 (deps type `options: { readonly persistMigration: false }`), 88; `orchestrators/mcp/builtin-registration-step.ts`:301; `orchestrators/plugin/prune.ts`:240, 347 (deps); `orchestrators/plugin/info.ts`:3713; `orchestrators/reset/reset.ts`:220; `orchestrators/reconcile/option-withhold.ts`:76 (deps); `orchestrators/reset/sweep.ts`:85.
Tests: `test/orchestrators/mcp/agent-grants-step.test.ts`:209; `test/orchestrators/plugin/prune.test.ts`:284, 1767, 1824, 1891; `test/orchestrators/reset/reset.test.ts`:100, 204, 261, 303, 309, 335, 561; `test/persistence/state-io.test.ts`:387; `test/transaction/with-state-guard.test.ts`:237-238, 273.
Simplest removal: drop the `options` parameter of `loadState` entirely, so `typeof loadState` in every deps type becomes `(extensionRoot: string) => Promise<ExtensionState>`; `plugin-options.ts`:36-39 and the prune/option-withhold deps types change with it.

### State writers and where `schemaVersion` is written

- `saveState` (state-io.ts:706-716), reached through `withStateGuard` (with-state-guard.ts:80) and `withLockedStateTransaction` (`tx.save`, with-state-guard.ts:109). It writes whatever `schemaVersion` the in-memory state carries, which comes from `loadState` (ENOENT default or the read document).
- `persistMigratedState` (migrate.ts:307-319) — deleted.
- `orchestrators/plugin/prune-rollback.ts`:451, 474, 527 restore saved `state.json` bytes with write-file-atomic (a rollback writes back what was read, so it writes 4).
- In-memory copies that carry the field forward: `orchestrators/plugin/shared.ts`:1598-1606 `removePluginRecord` copies `schemaVersion: state.schemaVersion`; `orchestrators/reset/sweep.ts`:175-177 `emptyState()` returns `{ schemaVersion: 3, marketplaces: {} }` [VERIFIED: sweep.ts:175-177] — must use the constant.
Every writer therefore writes 4 once the ENOENT default, the schema literal, and `emptyState()` use `STATE_SCHEMA_VERSION = 4`.

## Load Skip Map (GEN-02)

| Subsystem | Call site | Today on a throwing `loadState` | Needed change |
|-----------|-----------|---------------------------------|---------------|
| Reconcile load + autoapply | `orchestrators/reconcile/load.ts` `createLoadReconcile` → `loadReconcileWithReader` → `autoapplyScopes`/`applyLoadScopes`, `readOnlyPass` → `openScopePass` (`read-pass.ts:407`) | read pass reports a `state.json {unreadable}` row via `classifyReadPassThrow` (apply-outcomes.ts:900); autoapply would hit the apply's own read | **New pre-check**: for each scope call `reader.loadState`; on `StateGenerationError` emit one warning and drop the scope from both autoapply (`ApplyReconcileOptions.scope`) and the read pass. Same for the subagent-child branch. |
| Hook routing | `bridges/hooks/event-router.ts`:911 (factory), 1162 (project hydrate), 1184 (`scopeMcpServers`) | catch → debug log; factory uses `{ ...DEFAULT_STATE }`, hydrate returns, servers `[]` | none (natural skip) |
| Built-in MCP resync | `orchestrators/mcp/builtin-registration-step.ts`:301 | catch → debug log + scope failure; keeps live servers (none at a fresh start) | none; drop `persistMigration` |
| Agent grants | `orchestrators/mcp/agent-grants-step.ts` `rewriteScope` | reads `agents-index.json` only, takes the lock, rewrites agent files — **no state read** | **Explicit check**: probe the scope's generation first; skip only on `StateGenerationError`, keep today's behavior on other errors. |
| Option process variables | `orchestrators/plugin-options.ts`:85-99 | catch → debug log + `{ kind: "keep" }` | none; drop `persistMigration` from deps type |
| Option hold-back | `orchestrators/reconcile/option-withhold.ts`:76; startup wrapper in `index.ts` | wrapper catches → debug log | none; the load-side hold-back runs only for readable scopes once the pass excludes the scope |
| Plugin PATH | `orchestrators/plugin-path.ts`:166 → `index.ts` `notifyPluginPathSkipped` | `skipped.push({ scope, reason })` → a `plugin-path-skipped` **warning** | **Change**: on `StateGenerationError` skip silently (do not push), so the load prints one warning per scope, not two. |
| Background autoupdate | `orchestrators/marketplace/background-pass.ts`:185-193 | catch → debug log + `[]` | none; drop `persistMigration` |
| Completions | `orchestrators/edge-deps.ts`:221 (propagates), 240 (`loadManifestForMarketplace` wraps into `ManifestSoftFailError` and the cache writes a poison file under `<extensionRoot>/cache/plugins/`) | names read throws first, so 240 is not reached for a whole-scope failure | **Recommended**: rethrow `StateGenerationError` in 240's catch so no cache file is ever written in that scope. |
| Skill aliases | `orchestrators/skill-alias-state.ts`:309 | catch → debug, skip scope | none |
| Discovery | `orchestrators/discover.ts`:73-80 `isRecordReadable` | catch → `false` (D-BG-705 withholds the scope's staged files) | **Change** (locked GEN-02): return `true` for `StateGenerationError`, so the staged skills and prompts are still offered. |

## Command Refusal Flow (GEN-03)

### Where errors become output today

- `edge/command-run.ts` `executeCommand` catches every escaping throw and calls `notifyCommandError(ctx, run.entrySink, origin, state, cause)` (`shared/notification-dispatch.ts`:162-186), which rethrows in `tui`/`print` and appends an `internal-error` outcome in `json`/`rpc`. This is the one chokepoint for a throw that escapes a handler.
- Most orchestrators catch the read themselves and render a row: `list` → `(list)` row `{unreadable}`; `disable` → `demo {unreadable}`; `import` → diagnostic `Cannot read user scope state: ...` (`features/plugin/import.feature`:1052-1070); `reset` → refusal rows (`features/plugin/reset-recovery.feature`:15-32); the load → `state.json {unreadable}` + `plugin-path-skipped`. A typed error thrown from `loadState` would therefore surface as `{unreadable}` in many commands, not as the remedy — the reader alone does not deliver GEN-03.
- Commands that act before reading state: `autoapply on|off --local` writes `claude-plugins.local.json` without reading state (`reconcile/autoapply-setting.ts` `writeUnderLock`, 176-210); `autoapply` show reads only configs; `help`/`reload` read nothing (exempt). Others read state early but render the failure as a row (above).

### Recommended gate

1. New orchestrator module (e.g. `orchestrators/state-generation.ts`): `findOtherGeneration(cwd, scopes)` calls `loadState` per scope, returns the first (or all) `StateGenerationError`, ignores other errors (the command then reports `{unreadable}` as today). Edge cannot import persistence (ESLint BLOCK C), so this lives in orchestrators; it is not a network seam (BLOCK F is satisfied: no git).
2. New edge module (e.g. `edge/generation-gate.ts`) wired in `edge/register.ts` around every `SubcommandHandlers` member except `pluginReset`, `help`, `reload` (and browse's inner handlers are already wrapped by the outer `browse`). Scopes to probe: `parseArgs(args).scope` when it parses (`edge/args.ts`:31-63), else both scopes. If parsing throws, let the handler run so it emits its usage error.
3. Refusal: a new raw surface (e.g. `state-generation-refused`, severity error, `isRawOutcome` true) naming scope, found value, and `/claude:plugin reset --scope <scope>`. Nothing is written.
4. Backstop: `executeCommand`'s catch maps a `StateGenerationError` to the same refusal instead of `internal-error`.
5. Tools: `edge/handlers/tools.ts` `loadFailure` (`Failed to load ${subject}: ...`) returns the remedy text for `StateGenerationError`; `loadPluginListPayload` reads both scopes whatever `scope` says (`list-flow.ts`:685-686), so the tool probes both scopes for plugins, the asked scope (or both) for marketplaces.

Residual: with an explicit `--scope`, some commands also read the other scope (`plugin/shared.ts` `resolveExplicitScope` 361-380 reads the other scope at 374; `loadBothScopes` 340-352; project install reads user state at 530, 564; `marketplace/shared.ts` 692-693; `marketplace/remove.ts` 293-294; `list-flow.ts` 685-686). Under gate rule "asked scope only" these paths reach the other-generation scope and render `{unreadable}` rows. Two options (Open Question 3): **A** — always probe both scopes for every non-exempt command (simplest, stricter than "touches"); **B** — probe the asked scope plus a per-command "also reads" list. Recommend **A**: one rule, no residual, and the refusal names the scope, so the user knows which scope to reset.

## Architecture Patterns

### System Architecture Diagram

```text
/claude:plugin <verb> [--scope s]
        │
        ▼
edge/register.ts ── selectClaudePluginRoute ──► runForeground → runCommand
        │
        ├─ exempt (reset, help, reload) ─────────────────────────► handler
        │
        └─ generation gate ─► orchestrators/state-generation.ts ─► persistence/state-io.ts loadState
                │                                                    │ value 4 → ok
                │                                                    │ ENOENT → ok (GEN-04)
                │                                                    │ other / none → StateGenerationError
                ├─ any StateGenerationError → notify refusal (raw surface) → done, nothing written
                └─ none → handler → orchestrator (its own loadState; backstop in command-run catch)

resources_discover
  → loadReconcile: per-scope generation pre-check
        ├─ other generation → one warning; scope excluded from autoapply + read pass
        └─ current → autoapply / read-only pass as today
  → hooks refresh, builtin MCP resync, PATH (silent skip), option env (natural skip)
  → aggregateDiscoveredResources (other generation still offers staged files)
session_start → builtin registration (natural skip) → agent grants (explicit skip)
```

### Pattern 1: one typed error from the one reader

```ts
// shared/errors.ts (GEN-03). Shape follows CONVENTIONS.md error rules.
export class StateGenerationError extends Error {
  readonly scope: Scope;
  readonly found: string; // rendered value, "none" when the key is absent
  readonly stateJsonPath: string;
  constructor(scope: Scope, found: string, stateJsonPath: string) {
    super(`state.json at ${stateJsonPath} has an unsupported schema version`);
    this.name = "StateGenerationError";
    this.scope = scope;
    this.found = found;
    this.stateJsonPath = stateJsonPath;
  }
}
```

Keeping the message text means `shared/redact-absolute-paths.ts`:69 (its lookahead keys on `has an unsupported schema version`) and existing assertions keep working. `scope` can be derived in `state-io.ts` by comparing `extensionRoot` with the user root (`path.join(getAgentDir(), "pi-claude-marketplace")`; persistence may import `platform/pi-api.ts`) [ASSUMED: mechanism]; alternatively the error carries only the path and the gate/load attach the scope they iterate.

### Pattern 2: strict reader after the flip

```ts
export const STATE_SCHEMA_VERSION = 4; // GEN-01: the generation of every derived file

// in loadState, after JSON.parse:
const parsedRecord = isPlainObject(parsed) ? parsed : undefined;
if (parsedRecord === undefined) {
  throw new Error(`state.json at ${stateJsonPath} failed schema validation: ...`); // {unreadable}
}
if (parsedRecord.schemaVersion !== STATE_SCHEMA_VERSION) {
  throw new StateGenerationError(scopeOf(extensionRoot), renderFound(parsedRecord), stateJsonPath);
}
const [validationError] = STATE_VALIDATOR.Errors(parsedRecord);
// ... throw `failed schema validation` as today, else return parsedRecord as ExtensionState
```

A non-object root (`null`, an array) has no generation to read; recommend it stays `{unreadable}` (fail closed, consistent with Phase 2's tolerant reader refusing a non-object document) [ASSUMED: discretion].

### Pattern 3: load pre-check helper in `load.ts`

```ts
// GEN-02: one warning per scope, before autoapply and the read pass.
async function otherGenerationScopes(reader, cwd, scopes, run): Promise<ReadonlySet<Scope>> {
  const other = new Set<Scope>();
  for (const scope of scopes) {
    try {
      // eslint-disable-next-line no-await-in-loop -- two scopes, project first, ordered warnings
      await reader.loadState(locationsFor(scope, cwd).extensionRoot);
    } catch (error: unknown) {
      if (error instanceof StateGenerationError) {
        other.add(scope);
        emitStateGenerationWarning(run, error); // new LoadSurface
      }
    }
  }
  return other;
}
```

Autoapply scope: both current → as today; project other and project trusted → `scope: "user"`; user other → `scope: "project"` (only when trusted); both other → no apply. `applyLoadScopes` already returns the scopes the read-only pass still covers; filter the other-generation scopes out of that list and out of the subagent-child path.

### Anti-Patterns to Avoid

- **Per-command `instanceof` checks in every orchestrator**: 31 files read state; the gate plus the backstop avoids touching them.
- **Catching `StateGenerationError` in a generic catch that renders `{unreadable}`**: the read-pass and list paths do this today; the gate must run before them.
- **Leaving the rule-pack rule while deleting `migrate.ts`** (or the reverse): `fallow rule-pack test` WARN fails `npm run fallow`.
- **Changing every `schemaVersion: 1` in tests**: `claude-plugins.json`, `agents-index.json`, and the notification wire payload all use `schemaVersion: 1` legitimately.
- **Second load warning from PATH**: `plugin-path-skipped` would duplicate the generation warning.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Atomic state write | a new writer | `saveState` → `atomicWriteJson` | NFR-1, rule-pack `write-file-atomic-chokepoint` |
| Output | `ctx.ui.notify` calls | `shared/notification-dispatch.ts` helpers + new surface kinds | `notify-chokepoint` rule |
| JSON wire schema | hand-edited `schema/claude-plugin.schema.json` | `npm run schema:generate` | the wire-schema architecture test compares |
| Scope paths | string joins | `persistence/locations.ts` `locationsFor` | NFR-10 containment |
| Reading older state in reset | reuse of `migrate.ts` | Phase 2's `orchestrators/reset/legacy/` tolerant reader | locked in 02-CONTEXT |

## Runtime State Inventory

| Category | Items Found | Action Required |
|----------|-------------|-----------------|
| Stored data | Users' `<scopeRoot>/pi-claude-marketplace/state.json` at `schemaVersion` 1, 2, 3, or none (every release up to 0.23.0). After this phase they are "another generation". | No data migration (that is the point of RMV-01). Code edit: load warns, commands refuse, `reset` rebuilds (Phase 1/2). |
| Live service config | None — the extension has no external service config. Pi's built-in MCP registrations are in-process and rebuilt per session. | none |
| OS-registered state | None — no scheduled tasks, services, or units. | none |
| Secrets/env vars | Option process variables and plugin `PATH` entries live only in the Pi process environment, rebuilt each load (`plugin-options.ts`, `plugin-path.ts`). No env var names change. | none (other-generation scope contributes nothing) |
| Build artifacts / caches | Completion cache files under `<extensionRoot>/cache/` (schemaVersion 7, stamped per MCP implementation) and `agents-index.json` (`schemaVersion: 1`, locked unchanged). Clones, staged resources under the extension root. | none here; `reset` sweeps them. Do not write cache files in an other-generation scope (edge-deps rethrow). |

## Fixtures and Features That Break

### Tests to delete or edit with RMV-01 (flip commit)

- Delete `test/persistence/migrate.test.ts` (pair of `migrate.ts`).
- `test/architecture/no-hooks-strict-additional-properties.test.ts`: imports `migrateLegacyMarketplaceRecords` (line 23); delete the idempotency test (63-108) and the import.
- `test/architecture/config-state-write-seams.test.ts` (153-193): `expectedWriters` `["persistence/migrate.ts","persistence/state-io.ts"]` → state-io only.
- `test/architecture/gate-targets.ts`: `STATE_WRITE_SEAM_TARGETS` (line 93) and `CREDENTIAL_LEAK_TARGETS` (line 142) name `migrate.ts`.
- `test/architecture/no-credential-leak.test.ts`: positional destructuring binds `MIGRATE_FILE` (78), `DECLARED_MODULE_ORDER` (97), use (112) — removing one target shifts every later binding; edit together with `gate-targets.ts`.
- `test/persistence/state-io.test.ts` migration tests: 369 (non-persisting legacy load), 403 (unsupported version → now `StateGenerationError`), 430 (null legacy root → now `{unreadable}`), 938 (upgrades v2→v3), the blocks at 984 and 1132, 1348 (version-1 empty), 1448 (normalizes legacy), 1765 (legacy autoupdate gate), 2193 (config-migration gate path drift guard). Replace with the generation cases (4 ok, 3/2/1/none/5/"4" string → error, ENOENT → 4, non-object → unreadable, sparse 4 → unreadable, saved document stamps 4).
- `test/transaction/with-state-guard.test.ts` 237-238, 273; `test/orchestrators/plugin/prune.test.ts` 284, 1767, 1824, 1891; `test/orchestrators/reset/reset.test.ts` 100, 204, 261, 303, 309, 335, 561; `test/orchestrators/mcp/agent-grants-step.test.ts` 209 — `persistMigration` expectations.
- Orphan fixtures `test/persistence/fixtures/legacy/{state-populated-mixed,v1-missing-manifestpath,state-with-autoupdate,v1-missing-resources,v0-no-schemaversion}.json` are unreferenced; delete with the migration.
- Comment edits: `orchestrators/marketplace/shared.ts`:907-910, `orchestrators/plugin/uninstall.ts`:63, `persistence/agents-index-io.ts`:6, `domain/components/hooks.ts`:32, `orchestrators/reconcile/read-pass.ts` (MIG-01 comment cites the D-13 `existsSync` gate), `orchestrators/reconcile/load.ts` header 31-39, `eslint.config.js`:531-538 (names "the console.warn in persistence/migrate.ts"), test comments `test/orchestrators/plugin/uninstall.test.ts`:1324, `test/orchestrators/reconcile/pending.test.ts`:17. AGENTS.md IL-3 text and docs are Phase 7.

### Fixtures with `schemaVersion: 3` state (convert to the constant + complete records)

`test/index.test.ts`, `test/edge/register.test.ts`, `test/integration/standalone-prune.test.ts`, `test/orchestrators/discover.test.ts`, `marketplace/{add,remove,update}.test.ts`, `mcp/builtin-registration-step.test.ts`, `plugin/{bootstrap,clone-cache,dependency-index,enable-disable,install-flow-cascade-context,install-flow-dependency-ledger,install-flow-ledger,install-flow-results,operations,prune-rollback,prune,uninstall}.test.ts`, `reconcile/{apply,autoapply-setting,delisted-plugins,dependency-verdict,load,mcp-migration,notify,option-withhold,plan,read-pass}.test.ts`, `reset/{reset,sweep-removals,sweep}.test.ts`, `persistence/{migrate,state-io}.test.ts`, `transaction/with-state-guard.test.ts` [VERIFIED: grep this session]. Files with `schemaVersion: 3` and zero `provenance` occurrences (likely sparse raw fixtures): `discover`, `plugin/bootstrap`, `plugin/install-flow-dependency-ledger`, `plugin/clone-cache`, `reconcile/autoapply-setting`, `reset/{sweep-removals,reset}`, `transaction/with-state-guard`.

### Fixtures with `schemaVersion: 1|2` state

Typed fixtures (`ExtensionState`) compile today because the type is `1 | 2 | 3`; after the flip the type is the literal 4, so **typecheck lists every typed fixture** that still says 1, 2, or 3. Shared seeds: `test/orchestrators/scope-state-seeds.ts`:47 (`schemaVersion: 2`), `test/edge/handlers/marketplace-seed.ts`:101 (`schemaVersion: 2`; line 127 is a config v1), `test/integration/mcp-plugin-seed.ts`:102 (check whether state or config). Heavy users: `bridges/hooks/event-router.test.ts` (22), `plugin/shared.test.ts`, `plugin/uninstall.test.ts`, `plugin/update-flow.test.ts`, `marketplace/autoupdate.test.ts`, `plugin/enable-disable.test.ts`, `plugin/install-flow-ledger.test.ts`, `plugin/reinstall-flow.test.ts`. Many `schemaVersion: 1` hits are configs or wire payloads (`shared/notification-json.test.ts`, `notification-dispatch.test.ts`, `persistence/migrate-config.test.ts`) — leave them. Raw JSON fixtures are found only at runtime.

### Assertions on "has an unsupported schema version"

`test/index.test.ts`, `test/edge/handlers/tools.test.ts`:1900, `test/orchestrators/scope-fanout.test.ts`:455, 482, `test/orchestrators/plugin-path.test.ts`:324-418, `test/orchestrators/marketplace/background-pass.test.ts`:1044, `test/orchestrators/marketplace/list.test.ts`:566, `test/orchestrators/mcp/builtin-registration-step.test.ts`:584, 604, `test/orchestrators/reconcile/autoapply-setting.test.ts`:387-390 (`{"schemaVersion":99,...}`), `test/orchestrators/reconcile/pending.test.ts`:366, `test/persistence/state-io.test.ts`:423. These stay green if the message text is kept; `plugin-path.test.ts` changes because the skip becomes silent.

### Features

- `features/lib/earlier-version-state.ts`:26 `const STATE_SCHEMA_VERSION = 3;` [VERIFIED]. `recordEarlierVersionMarketplace` writes it (line 81); `rewriteStateWithNewerSchema` writes `STATE_SCHEMA_VERSION + 1` (line 380), which becomes the current value 4 after the flip unless it imports the extension's constant. Import the constant from `extensions/pi-claude-marketplace/persistence/state-io.ts` (features already import extension modules, e.g. `notification-wire.ts` in `hook/messages.steps.ts`:21). `RELEASE_SHAPES` 0.4.3 (v1), 0.6.0 (v1), 0.19.2 (v2) and `rewriteStateAsRelease` serve the migration scenarios.
- Scenarios that break with the flip: all of `features/plugin/state-migration.feature` (delete; replace with the generation feature); `features/plugin/config-migration.feature`:10, 242 (0.4.3 scenarios); `features/mcp-server/verdict-list.feature`:317, 346, 373 (0.19.2 legacy records); `features/plugin/prune.feature`:678 (0.19.2, D-04-03).
- Scenarios whose step writes the old value and must write the constant (meaning kept until Phase 6): `features/marketplace/refused-name.feature`:9, 94, 108; `features/plugin/apply.feature`:196; `features/marketplace/url-source-update.feature`:52.
- `features/plugin/reset-recovery.feature`:15-32 uses the "newer schema" step; after the import it writes 5. The expected row (`state.json at state.json has an unsupported schema version`, reason `unreadable`) holds only if reset's sweep still renders the error as a failure row (Open Question 2).
- `features/plugin/import.feature`:1052-1070 (`features/step_definitions/plugin/import.steps.ts`:16-25 writes `{"schemaVersion":999,"marketplaces":{}}`) changes from a diagnostic to the gate refusal.
- Steps: `features/step_definitions/plugin/installation.steps.ts`:166 (`RELEASE_SCHEMA_VERSIONS`), 415-447 (three release Given steps); `features/step_definitions/marketplace/publishing.steps.ts`:370-400; `features/step_definitions/plugin/state-migration.steps.ts`. `check:features` fails on unused steps, so a step left with no scenario must go in the same commit as its last scenario.
- `.agents/skills/cucumber/rules/layout.md`:155 (row 7) names the state-migration files; update when they go.

## Common Pitfalls

### Pitfall 1: sparse fixtures pass before the flip and fail after
**What goes wrong:** a fixture converted to the constant (still 3) passes because the migration fills `provenance`, `enabled`, paths; after the flip it is `{unreadable}`.
**How to avoid:** fixture plans write complete records (copy a record `saveState` would accept), and check each converted raw fixture by `grep -c provenance`.
**Warning signs:** `failed schema validation: ... provenance` in the flip plan's run.

### Pitfall 2: reset breaks on the very scopes it must rescue
**What goes wrong:** `orchestrators/reset/sweep.ts`:85 calls `loadState`; after the flip a 0.23.0 scope (value 3) with a config throws `StateGenerationError`, and the sweep turns it into a refusal row (sweep.ts:72-76).
**How to avoid:** before or in the flip, the sweep's state read must use Phase 2's tolerant reader for an older generation (it needs only recorded workflow names and the record count). Verify Phase 2's executed code first.

### Pitfall 3: rule-pack rule left behind
**What goes wrong:** `migrate-console-warn-only` matches no file → WARN → `npm run fallow` fails.
**How to avoid:** same commit deletes the file, the rule, and the `no-console` exclude entry.

### Pitfall 4: new exports with no production consumer
**What goes wrong:** fallow `dead-code` (production mode) fails on an exported helper or surface constructor that only tests use.
**How to avoid:** land each new export with its production consumer: `STATE_SCHEMA_VERSION` with `sweep.ts`'s `emptyState`; the refusal helper with the `command-run.ts` backstop; the probe with the gate.

### Pitfall 5: two warnings per scope
**What goes wrong:** the generation warning plus `plugin-path-skipped` (and possibly `reconcile-applied-cascade` `{unreadable}`) on one load.
**How to avoid:** exclude the scope from the read pass and silence PATH for this error; assert the whole load output in the feature.

### Pitfall 6: the "newer schema" feature step becomes current
**What goes wrong:** `STATE_SCHEMA_VERSION + 1` with the local constant 3 writes 4 after the flip → scenarios that expected refusal now pass the reader.
**How to avoid:** import the extension constant into `features/lib/earlier-version-state.ts` before the flip.

### Pitfall 7: positional destructuring in `no-credential-leak.test.ts`
**What goes wrong:** removing `migrate.ts` from `CREDENTIAL_LEAK_TARGETS` shifts every later binding silently.
**How to avoid:** edit `gate-targets.ts` and the destructuring together; run the test.

### Pitfall 8: notification kinds have a long tail
**What goes wrong:** a new kind compiles but the wire schema, docs, and catalog tests fail.
**How to avoid:** touch every file that names `plugin-path-skipped` today: `docs/json-output.md`, `schema/claude-plugin.schema.json` (`npm run schema:generate`), `shared/notification-{dispatch,wire,json,types,grammar,resolve}.ts`, and tests `test/index.test.ts`, `test/architecture/{json-output-docs,no-credential-leak,wire-schema}.test.ts`, `test/architecture/catalog-uat/catalog-wire.test.ts`, `test/shared/notification-{json,dispatch,types,resolve,grammar}.test.ts`.

### Pitfall 9: NFR-2 in the load
**What goes wrong:** the pre-check's `loadState` throws something other than `StateGenerationError` and escapes.
**How to avoid:** the helper catches every error and acts only on `instanceof StateGenerationError`; other errors fall through to today's read pass, which reports them.

## Plan Split (maximum parallelism, disjoint files per wave)

| Wave | Plan | Owns | Depends on |
|------|------|------|-----------|
| 1 | **P01 foundation** (behavior-preserving) | `shared/errors.ts` (+ test), `persistence/state-io.ts` (export `STATE_SCHEMA_VERSION = 3`, use it in `DEFAULT_STATE`, ENOENT, normalized literals; throw `StateGenerationError` at the existing unsupported branch, same message), `orchestrators/reset/sweep.ts` `emptyState()` uses the constant (production consumer), `test/persistence/state-io.test.ts` (error class assertion only) | — |
| 2 | **P02 load side + vocabulary + backstop** | new load warning + refusal surfaces across `shared/notification-*.ts`, `docs/json-output.md`, `schema/claude-plugin.schema.json`; `orchestrators/reconcile/load.ts` pre-check; `discover.ts`; `plugin-path.ts`; `mcp/agent-grants-step.ts`; `edge-deps.ts` rethrow; `edge/command-run.ts` backstop; their paired tests + `test/index.test.ts` + notification architecture tests; new `features/plugin/state-generation.feature` load scenarios using the "newer schema" step; drop/adjust the load-newer scenarios in `state-migration.feature` | P01 |
| 2 | **P03 fixtures: plugin orchestrators** | `test/orchestrators/plugin/**` state fixtures → constant + complete records (leave migration-purpose tests) | P01 |
| 2 | **P04 fixtures: reconcile, reset, mcp, marketplace, other orchestrators** | `test/orchestrators/{reconcile,reset,mcp,marketplace,import}/**`, `scope-fanout`, `scope-state-seeds.ts`, `plugin-options`, `skill-alias-state` tests (not files P02 owns) | P01 |
| 2 | **P05 fixtures: edge, bridges, integration, transaction, architecture** | `test/edge/**` (incl. `marketplace-seed.ts`), `test/bridges/**`, `test/integration/**`, `test/transaction/**`, fixture-only architecture tests not owned by P02 | P01 |
| 2 | **P06 features constant** | `features/lib/earlier-version-state.ts` imports the extension constant (old-value steps for refused-name/apply/url-source-update now write the current value) | P01 |
| 3 | **P07 flip + RMV-01 (one commit)** | `STATE_SCHEMA_VERSION = 4`, `Type.Literal`, strict `loadState`, drop the `options` parameter; delete `migrate.ts`, `migrate.test.ts`, legacy fixtures; all `persistMigration` sites and deps types and their test expectations; `with-state-guard.ts`; rule pack + `eslint.config.js` comment; `gate-targets.ts`, `no-credential-leak.test.ts`, `config-state-write-seams.test.ts`, `no-hooks-strict-additional-properties.test.ts`; `state-io.test.ts` rewrite; comment edits; sweep's older-generation read (Open Question 1) | P01-P06 |
| 3 | **P08 features cleanup** | delete `state-migration.feature` + `state-migration.steps.ts`; remove 0.4.3 scenarios of `config-migration.feature`, 0.19.2 scenarios of `verdict-list.feature` and `prune.feature`:678; remove `RELEASE_SHAPES`/`rewriteStateAsRelease` and the release steps in `installation.steps.ts`/`publishing.steps.ts` left unused; cucumber `layout.md` row | P02, P06 |
| 3 | **P09 command gate + tools** | new `orchestrators/state-generation.ts` (+ test), new `edge/generation-gate.ts` (+ test), `edge/register.ts` wiring, `edge/handlers/tools.ts` (+ tests), `features/plugin/import.feature` 1052-1070, refusal scenarios in `state-generation.feature` (one per non-exempt command family via the "newer schema" step; `reload` and `help` still work) | P02 |
| 4 | **P10 generation scenarios that need the flip** | `state-generation.feature`: fresh install writes 4 and prints no warning (GEN-04); 0.23.0-shaped scope warns once with autoapply on and off and stays byte-identical; reset clears warning and refusals (uses Phase 2's 0.23.0 fixture step) | P07, P09 |

Notes: P07, P08, and P09 own disjoint files and run in parallel; the wave gate runs `npm run check` on the merged tree. If the execution prefers fewer plans, P03-P05 can merge into one fixture plan at the cost of parallelism. Each test file has one owner per wave.

## Code Examples

### Raw surface wiring (pattern from `plugin-path-skipped`)

`shared/notification-types.ts`:1765-1801 defines `PluginPathSkippedSurface { kind, scope, reason }` inside the `LoadSurface` and `RawSurface` unions; `notification-grammar.ts` (~1489) renders `plugin PATH not refreshed for ${scope} scope (install state unreadable): ${reason}`; `notification-resolve.ts`:661-662 holds the severity; `notification-wire.ts`:741-755 the payload; `notification-json.ts`:229-231; `notification-dispatch.ts` `emitLoadSurface` (243) and `notifyPluginPathSkipped` (267); `isRawOutcome` (119-137). Mirror this for `state-generation-warning` (LoadSurface, warning) and `state-generation-refused` (raw, error). Suggested text [ASSUMED: wording, discretion]:

- Warning: `Warning: the user scope was written by another release (state.json schemaVersion 3). Run /claude:plugin reset --scope user to rebuild it.`
- Refusal: `Error: the project scope was written by another release (state.json schemaVersion 3); nothing was changed. Run /claude:plugin reset --scope project to rebuild it.`

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Read any version 1-3 or none, fill missing fields, rewrite in the background | Read exactly one generation; refuse others; `reset` rebuilds | this phase | No more legacy fills; fixtures must be complete records |
| IL-3 `console.warn` on a failed migration save | none | this phase | rule pack loses one rule and one exemption |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `StateGenerationError` derives `scope` by comparing `extensionRoot` with the user root in `state-io.ts` | Pattern 1 | Wrong scope named in a message in tests that use temp roots; fallback is attaching scope at the caller |
| A2 | A non-object JSON root stays `{unreadable}`, not a generation error | Pattern 2 | Small: a user with `null` state gets `{unreadable}` instead of the reset remedy |
| A3 | Keeping the existing message text is acceptable | Pattern 1 | If wording changes, update `redact-absolute-paths.ts`:69 regex and ~12 assertions |
| A4 | Gate rule A (probe both scopes for every non-exempt command) is acceptable | Command Refusal Flow | Stricter than "touches": `--scope project` refuses when only user is old. Rule B needs a per-command read list |
| A5 | Warning/refusal wording and kind names | Code Examples | Discretion; no functional risk |
| A6 | Phase 2 leaves `sweep.ts`:85 on `loadState` | Pitfall 2 | If Phase 2 already switched it, P07 drops that task |

## Open Questions

1. **Reset sweep after the flip.** `sweep.ts`:85 reads state with `loadState`; Phase 2 only says its tolerant reader runs when the base config is absent. Recommendation: P07 (or Phase 2) makes the sweep read recorded workflow names through the tolerant reader when `loadState` throws `StateGenerationError`. Re-check Phase 2's executed code before planning P07.
2. **Reset on a newer value (5).** Phase 2's reader accepts 1, 2, 3, or absent. A downgraded scope (value 5) should presumably refuse with the current row (`reset-recovery.feature`:15-32). Confirm Phase 2's reader refuses values it does not know.
3. **Gate scope rule** A vs B (Assumption A4). Recommend A.
4. **Error text**: keep `has an unsupported schema version` (recommended) or reword with the redact regex.
5. **Order of output** on a load with one old scope: recommend the generation warning first, then the current scope's normal output.
6. **Phase 2 step name** for the 0.23.0-shaped fixture used by P10.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | all checks | ✓ | v26.14.0 (engines `^22.22.2 \|\| ^24.15.0 \|\| >=26.0.0`) | — |
| git | cucumber fixtures (git-source marketplaces) | ✓ | 2.56.1 | — |
| npm deps (`node_modules`) | `npm run check` | ✓ in main checkout; worktrees may lack them (MEMORY) | — | symlink or `npm ci` per worktree |

No missing blocking dependencies.

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | `node:test` (unit, integration) + `@cucumber/cucumber` (behavioral, adapter and builtin profiles) |
| Config file | `package.json` scripts, `cucumber.json` |
| Quick run command | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test-path>`; one pair's coverage `npm run test:coverage:direct -- <path>`; one scenario `npx cucumber-js --profile adapter --name '<title>'` |
| Per-commit | `npm run check:commit` (pre-commit hook) |
| Full suite command | `npm run check` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| GEN-01 | `loadState` accepts 4; ENOENT returns 4; saved file holds 4 | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/persistence/state-io.test.ts` | ✅ (rewrite) |
| GEN-01 | fresh install writes `schemaVersion` 4 | cucumber | `npx cucumber-js --profile adapter features/plugin/state-generation.feature` | ❌ Wave 2/4 |
| GEN-02 | load warns once per scope, no throw, autoapply skipped for that scope | unit | `... --test test/orchestrators/reconcile/load.test.ts` | ✅ (extend) |
| GEN-02 | staged resources still offered; PATH silent; agent grants skipped | unit | `... --test test/orchestrators/discover.test.ts test/orchestrators/plugin-path.test.ts test/orchestrators/mcp/agent-grants-step.test.ts` | ✅ (extend) |
| GEN-02 | 0.23.0 scope warns once, autoapply on/off, files byte-identical | cucumber | state-generation feature | ❌ Wave 4 |
| GEN-03 | gate refuses non-exempt handlers, passes reset/help/reload | unit | `... --test test/edge/generation-gate.test.ts test/orchestrators/state-generation.test.ts` | ❌ Wave 3 |
| GEN-03 | backstop maps the error in `executeCommand` | unit | `... --test test/edge/command-run.test.ts` | ✅ (extend) |
| GEN-03 | tools answer `isError` with the remedy | unit | `... --test test/edge/handlers/tools.test.ts` | ✅ (extend) |
| GEN-03 | each command family refuses, nothing changes; reload/help work | cucumber | state-generation feature, import.feature | ❌ Wave 3 |
| GEN-04 | no `state.json` → no warning | unit + cucumber | load.test.ts; state-generation feature | ❌ |
| RMV-01 | no `migrate.ts`, no `persistMigration`, rule pack clean | static | `npm run check:static` (fallow rule-pack test, dead code, typecheck) | ✅ |

### Sampling Rate

- **Per task commit:** `npm run check:commit` plus the owner tests named above.
- **Per wave merge:** `npm run check` on the merged tree.
- **Phase gate:** `npm run check` green before `/gsd-verify-work`.

### Wave 0 Gaps

- [ ] `test/orchestrators/state-generation.test.ts` — pairs the probe (P09).
- [ ] `test/edge/generation-gate.test.ts` — pairs the gate (P09).
- [ ] `features/plugin/state-generation.feature` + steps file (P02, extended by P09, P10).
- [ ] A shared complete-record fixture is optional; seed helpers exist per area (`test/orchestrators/scope-state-seeds.ts`, `test/edge/handlers/marketplace-seed.ts`, `test/integration/mcp-plugin-seed.ts`).

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | — |
| V3 Session Management | no | — |
| V4 Access Control | no | — (scope containment NFR-10 unchanged) |
| V5 Input Validation | yes | typebox `STATE_VALIDATOR` on the whole document; strict generation literal; fail closed on non-object or invalid documents |
| V6 Cryptography | no | — |
| V7 Error handling / logging | yes | messages through the notify chokepoint; absolute paths redacted (`redact-absolute-paths.ts`:69 keys on the message text) |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Tampered or foreign `state.json` driving writes | Tampering | Refuse every command in that scope; load changes nothing (GEN-02/03) |
| Path disclosure in the refusal text | Information disclosure | Keep the message keyed to the redact regex; render scope, not the path |
| Load crash via unexpected error | Denial of service | Pre-check catches all errors; NFR-2 try/catch in `index.ts` unchanged |
| Cache poisoning in an old scope (completion cache write) | Tampering | Rethrow `StateGenerationError` in `edge-deps.ts`:240 so no cache file is written |

No new network surface (NFR-5 unchanged).

## Sources

### Primary (HIGH confidence)
- Codebase, read this session: `persistence/state-io.ts`, `persistence/migrate.ts`, `transaction/with-state-guard.ts`, `rule-packs/architecture.json`, `orchestrators/reconcile/{load,read-pass,apply-outcomes,option-withhold,autoapply-setting}.ts`, `index.ts`, `edge/{command-run,router,register,args}.ts`, `edge/handlers/tools.ts`, `orchestrators/{discover,plugin-path,plugin-options,edge-deps,skill-alias-state}.ts`, `orchestrators/mcp/{builtin-registration-step,agent-grants-step}.ts`, `orchestrators/marketplace/background-pass.ts`, `orchestrators/reset/{reset,sweep}.ts`, `bridges/hooks/event-router.ts`, `shared/notification-*.ts`, `shared/redact-absolute-paths.ts`, `features/lib/earlier-version-state.ts`, feature files and step definitions listed above.
- Planning: `03-CONTEXT.md`, `02-CONTEXT.md`, `REQUIREMENTS.md`, `.agents/skills/local-verification/` rules.

### Secondary / Tertiary
- None; no external documentation was needed.

## Metadata

**Confidence breakdown:**
- Code inventory (callers, writers, rule pack, fixtures): HIGH — read and grepped this session.
- Design (gate, load helper, plan split): MEDIUM — follows locked decisions; scope rule and wording are discretion.
- Reset interaction: LOW — depends on Phase 2's executed code.

**Research date:** 2026-12-05
**Valid until:** until Phase 2 executes (re-check Open Questions 1, 2, 6), otherwise 30 days.
