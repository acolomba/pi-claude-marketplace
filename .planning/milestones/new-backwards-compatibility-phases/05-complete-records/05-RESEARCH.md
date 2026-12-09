# Phase 5: Complete Records - Research

**Researched:** 2026-12-06
**Domain:** Persisted plugin-record shape (TypeBox schema in `state.json`), the agents index row, and the readers that fall back when a field is absent
**Confidence:** HIGH for the inventories (every site was read or found by the compiler and lint probes this session). MEDIUM for the `info` finding (Open Question 1), which needs a user decision.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Which plugin record fields become required (GEN-05)
- Required, with an explicit empty value, because their absence today means "the record predates the field": `hookEntries` (`[]` when the plugin declares no supported hook), `mcpServerConfigs` (`[]` when it declares no non-malformed server), `mcpBundle` (a required boolean, `false` when no bundle), `dependencyDisabled` (a required boolean, `false` unless the load-time check holds the record down), and `userConfig` (required; `null` when the manifest declares no `userConfig`, the parsed declaration otherwise, so "declares none" and "declares `{}`" stay distinct). The writers that must fill them: the install ledger's state phase (`install-outcome.ts`), the update swap (`update-swap.ts`) and its preflight pin (`update-preflight.ts`), reinstall and convergence through `materialize-latest.ts`, enable through `runInstallLedger`, import, apply, and every record copy (`toDisabledRecord`, `removePluginRecord`). Making the schema fields required lets the compiler list each writer and each reader's fallback. — **Reversibility:** costly — generation 4 ships with this shape; changing it again means generation 5 and a `reset`.
- `compatibilityBasis`: if every current writer writes `"neutral"`, the field becomes a required literal and the adapter-basis branches (`mcp-verdict.ts`, `mcp-verdict-read.ts`, `domain/mcp-implementation.ts`) lose their absent arm; if a current writer still writes the adapter basis by omission, the field becomes a required `"adapter" | "neutral"` and that writer names it. The planner settles which with a grep of the writers. — **Reversibility:** costly (same reason).
- Stay optional, because their absence is a value a current install writes, not a missing fact: `resolvedSha` (not a git source) and `resolvedVersion` (no version range selected a tag), the hook entry's `matcher`, and the marketplace record's fields. Any reader branch that exists only for a record written before such a field (the pre-GV-01 reading of `version` with `sha-<12>`, the missing marketplace baseline) is RMV-06 and goes in Phase 6. — **Reversibility:** reversible.
- A generation-4 record that lacks a required field fails `state.json` validation and reads as `{unreadable}`, with the existing unreadable remedy, never as a record to re-resolve (project rule: fail closed on corrupt data). Phase 3's `{unreadable}` path already carries this; no new error class.

#### MCP servers from the record alone (RMV-04)
- `recordedMcpServers` reads `mcpServerConfigs` and `mcpBundle` and nothing else; the `re-resolved` arm, the legacy reader, and its `RecordedServersUnreadableError` reasons that only the legacy reader produced go. The callers stop passing a legacy reader.
- The UF-1 containment check **stays** on the stored-servers path: the built-in MCP registration substitutes the record's plugin root into the stored commands (`builtin-registration-step.ts` passes `pluginRoot: source.record.resolvedSource`), and a project record is a file a repository can commit. The branded source keeps its role (only one builder, scope-matched locations) under a name without "Legacy" (for example `RecordedServersSource`), so SC 3 holds by name while NFR-10 keeps the refusal of an uncontained record. This corrects the roadmap note that the check goes with the reader. — **Reversibility:** reversible — dropping the check later is one call; adding it back after a release would not be.

#### Hook entries, options, and skill names (RMV-04)
- `info` lists hook entries from `record.hookEntries` only; `readStateOnlyHookEntries` and its materialized-file read go. The hook **routing** keeps reading the staged hooks configuration under the extension root: that file is the install's own derived output of the same generation, not a plugin file, and `hookEntries` holds no handler payload by design (D-100-02), so it cannot route. SC 2's "even after the plugin's files change on disk" holds because neither source reads the plugin's files. — **Reversibility:** reversible.
- Options read `record.userConfig` through `recordedOptionsOf` / `unreadableUserConfigOf` only; `null` reads as no options. The D-PG10-25 hold-back keeps parsing the stored value again, because a project record is committed text.
- A staged skill whose frontmatter carries no stored names gets no alias: `legacyAliases` goes, and `names` reads the stored record only (D-CF2-02 residual retired). A generation-4 install always writes the stored names. — **Reversibility:** reversible.

#### Agent grants from the index row alone (RMV-05)
- The agents-index row's `mcpImplementation` and `mcpForms` become required for every row a current install writes, with the forms the current writer always produces (the planner reads `index-mutation.ts` / `grant-forms.ts` to fix the exact shape, for instance both implementations' forms). The index keeps `schemaVersion: 1` as a constant (03-CONTEXT GEN-01 decision); the stricter row is part of generation 4. A row without them makes the index unreadable: the session-start grants step skips that scope with its existing logged failure (NFR-2) and commands that read the index report `{unreadable}`, whose remedy is `reset`. — **Reversibility:** costly — the index format of generation 4.
- `grant-rewrite.ts` swaps from stored forms only: `isLegacyCandidate`, `translateLegacyFile`, and the import of `legacy-grant-form.ts` go, and `legacy-grant-form.ts` is deleted with its test. `isMcpAsyncWarning` stays in `mcp-async-warning.ts` only if a non-legacy caller still uses it; otherwise its legacy-only export goes.
- `bridges/agents/marker.ts` recognizes the current marker only; `GENERATED_AGENT_MARKER_LEGACY` and its branch in `isOwnedAgentFile` go, and the legacy rows of `test/architecture/markers-snapshot.test.ts` and `test/bridges/agents/marker.test.ts` go with them. A pre-0.10 file is now foreign to the bridge (AG-5 refuses to touch it); only `reset/legacy/agent-marker.ts` claims it. — **Reversibility:** costly — an install over a scope holding a pre-0.10 file now refuses the basename instead of overwriting it; the generation refusal makes such a scope unreachable before `reset`.

#### Decided autonomously
- [Tests] Q: "Behavioral coverage" → Selected: "Scenarios: after an install, editing the plugin's `.mcp.json`, `hooks.json`, `userConfig`, and skill frontmatter on disk changes nothing that `list`, `info`, the built-in MCP registration (`@mcp`), or the hook routing show until the plugin is updated or reinstalled; a switch between pi-mcp-adapter and Pi's built-in MCP rewrites each generated agent from its index row; the scenarios and `features/lib/` helpers that seed records or index rows without the fields (`mcp-builtin-earlier-record.ts`, `mcp-agent-earlier-index.ts`, the legacy rows in `features/mcp-server/agent-grants.feature` and `verdict-list.feature`) go" — test-only.
- [Tests] Q: "Proof that the state type requires the fields" → Selected: "The compiler and the writers' unit tests that assert the saved record equals a complete literal; no architecture gate test, because typecheck already guards a required field" — follows "don't test what a gate already guards".
- [Order] Q: "Schema flip and reader removals in one commit or several?" → Selected: "Writers first (every writer fills the fields while the schema still accepts absence), then one commit that makes the fields required and removes the readers' absent arms, then the agents slice" — keeps each commit green.

### Claude's Discretion
- The new name of the branded servers source and the exact compatibilityBasis outcome after the writer grep.
- Plan decomposition: the agents slice (`bridges/agents/`, index schema, grants step) is disjoint from the state-record slice (`persistence/state-io.ts`, writers, MCP readers, info, skill aliases) and can run in parallel; the schema flip of each slice is one plan.

### Deferred Ideas (OUT OF SCOPE)
- The pre-GV-01 `version` reading and `sha-<12>` versions, and the missing marketplace baseline: Phase 6 (RMV-06).
- Storing typed option values (BACKLOG USRCFG-01): not this milestone; D-NBC-02 recommends the config side.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| GEN-05 | Every install writes every field that a current record can carry, so no reader treats a missing field as a record that predates the field. | "Record field and writer inventory": the six fields, the 9 production compile sites, the 8 lint sites, and the 3 sites no tool finds. `compatibilityBasis` resolves to a required `Type.Literal("neutral")`. |
| RMV-04 | Every reader takes a record's MCP servers, hook entries, options, and skill names from the record alone, and re-resolves none of them from plugin files. | "Reader fallback inventory": `recorded-servers.ts` and its 10 callers, `info.ts` state-only hooks, options `=== undefined` → `=== null`, `legacyAliases`. **Open Question 1**: the `info` installed arm still re-resolves components from disk. |
| RMV-05 | The legacy agent grant translation and the pre-0.10 agent marker exist only in `reset`. | "Agents slice": the required row shape, `grant-forms.ts` short-circuit, the `grant-rewrite.ts` removals, the `legacy-grant-form.ts` deletion, the `mcp-async-warning.ts` orphans, `marker.ts`. |
</phase_requirements>

## Summary

The record side is a schema flip with a well-bounded blast radius. Making the six fields required in a scratch copy produced 125 `tsc` errors in 69 files. Only 9 are in production: the install state phase, the update swap (two deletes), the preflight pin (projection and a delete), the convergence placeholder, `userConfigFieldsOf`, `replaceCompatibility`, and the `mcp-migration.ts` writer that Phase 4 deletes. The rest are test fixtures, with two shared seeds carrying many of them. ESLint's `no-unnecessary-condition` then finds 8 reader fallbacks. Three fallbacks are invisible to both tools and must be edited by hand: rule 2 of `effectiveMcpCompatibility` in `domain/mcp-implementation.ts` (a structural optional type), the `userConfig === undefined` tests in `recordedOptionsOf` / `unreadableUserConfigOf` (the field is `unknown`), and raw-JSON fixtures in tests and features (runtime only).

`compatibilityBasis` becomes a required `Type.Literal("neutral")`. After Phase 4 deletes `reconcile/mcp-migration.ts`, every writer writes `"neutral"`: the install state phase, `applyAllSuccessRecordFields`, `update-preflight`, and `plugin-resolver.ts`. `markUpdateInProgress` only carries the record's own value forward, so no writer produces the adapter basis by omission.

The agents slice is disjoint from the record slice. The writer (`convertAgentGrantForms`) today omits the pair when both forms render the same frontmatter, and when no `grantForms` is passed (tests only). Both short-circuits go, so every row gets `mcpImplementation` and `mcpForms`. Removing `legacy-grant-form.ts` orphans `isMcpAsyncWarning`, `rewriteMcpAsyncWarning`, and the first-generation `MCP_ASYNC_WARNINGS` table. `marker.ts` loses `GENERATED_AGENT_MARKER_LEGACY`.

There is one conflict with SC 2 and the CONTEXT scenario. `info`'s installed arm, the one used while the manifest still lists the plugin, re-runs `resolveStrict` on the plugin's current files. So after a `hooks.json` or `.mcp.json` edit, `info` shows the edited components. No locked decision covers this arm, so it is Open Question 1.

**Primary recommendation:** Run after Phase 4 merges. Use three waves:
- Wave 1, in parallel: the record writers and seeds, and the whole agents slice.
- Wave 2: one commit that flips the record schema and removes the reader fallbacks.
- Wave 3: the behavioral scenarios, and the `info` installed arm if Open Question 1 is accepted.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Record shape (required fields) | persistence (`state-io.ts` schema) | — | The one validator at the one reader and writer; the compiler propagates it |
| Filling the fields | orchestrators/plugin (install state phase, update swap, preflight) | orchestrators/reconcile (apply pins, dependency verdict) | Only these build or copy records |
| MCP servers of a record | orchestrators/mcp (`recorded-servers.ts`) | domain (`mcp-implementation.ts` types and verdict) | Containment (NFR-10) needs scope locations, so it lives above domain |
| Hook entries shown by `info` | orchestrators/plugin (`info.ts`) | — | Display only; routing stays in bridges/hooks on the staged file |
| Options | persistence (`recordedOptionsOf`) | — | Already the one reader (D-PG10-23) |
| Skill aliases | orchestrators (`skill-alias-state.ts`) | — | Reads the staged SKILL.md frontmatter's stored names |
| Agent row shape and grant swap | persistence (`agents-index-schema.ts`) + bridges/agents | orchestrators/mcp (`agent-grants-step.ts`, no logic change) | The bridge writes and swaps rows; the step only calls it |
| Pre-0.10 agent marker | orchestrators/reset/legacy only | — | RMV-05 |

## Standard Stack

### Core (existing, reused)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| typebox | 1.4.7 (repo pin) | `PLUGIN_INSTALL_RECORD_SCHEMA`, `AGENTS_INDEX_ENTRY_SCHEMA` | The project's validator; the flip is `Type.Optional(X)` → `X` |
| TypeScript strict + `exactOptionalPropertyTypes` | repo | Lists every construction site once a field is required | NFR-7 / compiler-as-gate |
| typescript-eslint `no-unnecessary-condition` | repo | Lists every `=== undefined` reader branch on a now-required non-`unknown` field | On (error) in production, off in `test/**` [VERIFIED: probe this session with `./node_modules/.bin/eslint`] |

No new package is installed.

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `userConfig: Type.Unknown()` (required) | `Type.Union([Type.Null(), Type.Record(...)])` | Rejected: the D-PG10-25 scenario writes `userConfig: "token=secret"` into a record (`features/step_definitions/plugin/installation.steps.ts:387-398`) and expects the hold-back, not `{unreadable}`. A stricter schema would turn that scenario into a whole-scope refusal. |
| Architecture gate test for "fields required" | — | Rejected by CONTEXT (compiler guards it) |

## Package Legitimacy Audit

Not applicable. This phase installs no package.

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| (none) | — | — | — | — | — | — |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Record field and writer inventory (GEN-05)

### The schema today

The optional fields are in `persistence/state-io.ts` [VERIFIED: grep of `Type.Optional`, read this session]:

```
65:  matcher: Type.Optional(Type.String()),
98:  resolvedSha: Type.Optional(Type.String()),
104:  resolvedVersion: Type.Optional(Type.String()),
122:  hookEntries: Type.Optional(Type.Array(PERSISTED_HOOK_ENTRY_SCHEMA)),
133:  dependencyDisabled: Type.Optional(Type.Boolean()),
145:  mcpServerConfigs: Type.Optional(
159:  userConfig: Type.Optional(Type.Unknown()),
165:  mcpBundle: Type.Optional(Type.Literal(true)),
175:  compatibilityBasis: Type.Optional(Type.Literal("neutral")),
437:  lastUpdatedAt: Type.Optional(Type.String()),
439:  lastSuccessfulManifest: Type.Optional(Type.String()),
464:  lastReconciledExtensionVersion: Type.Optional(Type.String()),
```

Target shape. Only these six lines change. `matcher`, `resolvedSha`, `resolvedVersion`, and the marketplace and top-level fields stay optional (locked).

| Field | Today | Target | Empty value |
|-------|-------|--------|-------------|
| `hookEntries` | `Type.Optional(Type.Array(...))` | `Type.Array(PERSISTED_HOOK_ENTRY_SCHEMA)` | `[]` |
| `dependencyDisabled` | `Type.Optional(Type.Boolean())` | `Type.Boolean()` | `false` |
| `mcpServerConfigs` | optional array | required array | `[]` |
| `userConfig` | `Type.Optional(Type.Unknown())` | `Type.Unknown()` | `null` |
| `mcpBundle` | `Type.Optional(Type.Literal(true))` | `Type.Boolean()` | `false` |
| `compatibilityBasis` | `Type.Optional(Type.Literal("neutral"))` | `Type.Literal("neutral")` | n/a (always `"neutral"`) |

### compatibilityBasis outcome: required literal `"neutral"`

Writers of the basis, after Phase 4:
- `install-outcome.ts` state phase: `compatibilityBasis: "neutral",` (line 1713) [VERIFIED: grep this session]
- `update-swap.ts` `applyAllSuccessRecordFields`: `"neutral"`
- `update-swap.ts` `markUpdateInProgress`: `replaceCompatibility(..., sRecord.compatibilityBasis)`, which carries the record's own value
- `update-preflight.ts` `nextDisabledPin`: `"neutral"`
- `domain/plugin-resolver.ts:814`: `"neutral"`, in memory
- `reconcile/mcp-migration.ts:557-600`: wrote the adapter basis. **Phase 4's 04-03 deletes the file.**

No writer produces the adapter basis by omission, so the field becomes `Type.Literal("neutral")`.

`replaceCompatibility(record, compatibility, basis)` has a `basis === undefined → delete` arm (state-io.ts:393-404, quoted below). That arm becomes a compile error, because `delete` of a required property fails under strict mode [VERIFIED: tsc probe, `state-io.ts:398`]. Drop the `basis` parameter. The function then sets `compatibility` and writes `compatibilityBasis = "neutral"`. `noUnusedParameters: true` in `tsconfig.json` (line 14) forces the call sites to change with it.

```ts
// persistence/state-io.ts:393-404 (today)
export function replaceCompatibility(
  record: Pick<PluginInstallRecord, "compatibility" | "compatibilityBasis">,
  compatibility: PluginInstallRecord["compatibility"],
  basis: PluginInstallRecord["compatibilityBasis"],
): void {
  record.compatibility = compatibility;
  if (basis === undefined) {
    delete record.compatibilityBasis;
  } else {
    record.compatibilityBasis = basis;
  }
}
```

### Writers (each site the probe or a read found)

| Writer | Site | Today | Change |
|--------|------|-------|--------|
| Install state phase (`install-outcome.ts`; used by install, enable through `runInstallLedger`, import, apply install, and the missing-dependency install) | 1690 | `...(installCtx.hookEntries !== undefined && { hookEntries: [...installCtx.hookEntries] })` | `hookEntries: [...(installCtx.hookEntries ?? [])]`, or better, make `InstallLedgerContext.hookEntries` (line 469) required and set it to `[]` in the hooks phase's no-hooks branch (1456-1490) |
| same | 1697 | `...userConfigFieldsOf(installCtx.resolved.declaredUserConfig)` | unchanged once `userConfigFieldsOf` returns `{ userConfig: null }` |
| same | 1698 | `...(installCtx.resolved.mcpBundle === true && { mcpBundle: true })` | `mcpBundle: installCtx.resolved.mcpBundle === true` |
| same | 1738-1746 | `dependencyDisabled` omitted; the LOAD-02 comment says the omission is the clear | `dependencyDisabled: false`, with the comment rewritten: the literal writes `false`, which is the clear. Keep the warning against carrying the field from `existing`. |
| `state-io.ts` `userConfigFieldsOf` | 320-322 | `if (declared === undefined) { return {}; }` | `return { userConfig: null };` |
| `state-io.ts` `replaceUserConfig` | 379-385 | `delete record.userConfig; Object.assign(record, fields);` | `record.userConfig = fields.userConfig;` (`delete` of a required `unknown` still compiles [VERIFIED: tsc probe], so the compiler does **not** flag this one) |
| `update-swap.ts` `applyPerBridgeResources` (after Phase 4) | ~908 | `if (hookEntries === undefined) delete sRecord.hookEntries` | `commitUpdateHooks` (~1162-1190) returns `[]` for no hooks; assign it unconditionally |
| `update-swap.ts` `applyAllSuccessRecordFields` (after Phase 4) | ~971 | `delete sRecord.mcpBundle` | `sRecord.mcpBundle = <bundle>` |
| `update-preflight.ts` `disabledPinProjection` / `nextDisabledPin` | 825-887 (869 in probe) | `?? null` projection over `compatibilityBasis`, `mcpServerConfigs`, `userConfig` | Read the fields directly; lint flags `835-836` |
| `update-preflight.ts` `refreshDisabledRecord` | 895-960 (951) | `delete record.mcpBundle` | assign the boolean |
| `reconcile/convergence.ts` `PLANNED_INSTALL_RECORD` | 219 | an in-memory placeholder that lacks the new fields | add `hookEntries: []`, `mcpServerConfigs: []`, `mcpBundle: false`, `dependencyDisabled: false`, `userConfig: null`, `compatibilityBasis: "neutral"` |
| `reconcile/apply.ts` `PIN_FIELDS` / `pinOf` / `restorePinFields` (after Phase 4) | ~1986-2030 | `Reflect.deleteProperty` on an absent field, with the comment "legacy record's mcpServerConfigs stays absent" | Every pinned field is now present; restore by assignment and drop the delete arm and the comment. `Reflect.deleteProperty` hides this from the compiler, so it must be edited by hand. |
| `reconcile/dependency-verdict.ts` | 408 (type at 165) | writes `dependencyDisabled: false` (spread); structural `dependencyDisabled?: boolean` | Already explicit; tighten the structural type to required |
| `toDisabledRecord`, `removePluginRecord` | state-io | spread / remove | No change: a spread copies the required fields |
| `install-flow-results.ts:380` | sets `provenance` on an existing record | No change |

Reinstall and convergence go through `materialize-latest.ts` into the update swap. Import goes through the install ledger. So the CONTEXT writer list collapses to the sites above. `materialize-latest.ts`, `enable-disable.ts`, and `import/execute.ts` build no record literal of their own [VERIFIED: tsc probe found no error in them].

### Pitfall inside the writers: `undefined` passes validation

TypeBox `Check` accepts `{ userConfig: undefined }` for a required `Type.Unknown()` [VERIFIED: probe this session]. `saveState` validates in memory, so it passes. JSON then drops the key, and the next `loadState` reads the scope as `{unreadable}`. `{u: undefined}` also compiles under `exactOptionalPropertyTypes` when the field type is `unknown`. Defense: `userConfigFieldsOf` returns `null`, never `undefined`. A writer unit test should save a record, then load it, then compare the loaded record with a complete literal. The CONTEXT "complete literal" test catches this only if it compares the loaded record, not the in-memory one.

## Reader fallback inventory (RMV-04)

### Found by ESLint `no-unnecessary-condition` after the flip (probe)
| Site | Fallback | Action |
|------|----------|--------|
| `orchestrators/mcp/recorded-servers.ts:121` | `record.mcpServerConfigs === undefined` → legacy reader | delete arm (below) |
| `orchestrators/plugin/info.ts:2087` | `record.hookEntries === undefined ? readStateOnlyHookEntries(...)` | read `record.hookEntries`; delete `readStateOnlyHookEntries` (878-935) and `StateOnlyHookRead` (846-849) |
| `orchestrators/plugin/mcp-verdict-read.ts:47` | `readTracedLegacyServers` keys on `compatibilityBasis === undefined` | delete function (44-51) |
| `orchestrators/plugin/mcp-verdict.ts:110` | `degradeBaselineOf`: `record.compatibilityBasis === undefined && active === "adapter"` | drop the `storedIsActive` term |
| `orchestrators/plugin/update-preflight.ts:835-836` | `?? null` projections | read direct |
| `reconcile/mcp-migration.ts:580` | — | deleted by Phase 4 |
| `persistence/state-io.ts:397` | `replaceCompatibility` basis arm | see above |

### Not found by any tool (edit by hand)
| Site | Why tools miss it | Action |
|------|-------------------|--------|
| `domain/mcp-implementation.ts:362` `if (active === "adapter" && stored.compatibilityBasis === undefined)` (rule 2 of `effectiveMcpCompatibility`) | `StoredMcpCompatibility.compatibilityBasis?: "neutral"` (line 216) is a structural optional type, not derived from the schema | Make the structural field required `"neutral"`, delete rule 2, and simplify `recomputedEffective`'s `stored.compatibilityBasis === "neutral" &&` (321) |
| `state-io.ts` `unreadableUserConfigOf` and `recordedOptionsOf`: `if (record.userConfig === undefined)` | `userConfig` is `unknown`; `=== undefined` on `unknown` is never "unnecessary" | Change to `=== null`. `parseUserConfig(null)` reports malformed, so the check must stay |
| `builtin-registration-step.ts` debug-line reason ternary (223-240) | Branches on `reason` values that become unproducible | Narrow with the `reason` change below |
| Raw JSON fixtures (`state.json` text in tests and `features/lib/`) | runtime only | Reuse Phase 3's strict-load probe: run the suites after the flip and fix each `{unreadable}` |

### `recorded-servers.ts` after the change
Today (lines 116-137, quoted):

```ts
async function readRecordedServers(
  source: LegacyServersSource,
  readLegacy: LegacyServersReader,
): Promise<RecordedMcpServers> {
  const { record } = source;
  if (record.mcpServerConfigs === undefined) {
    const legacy = await readLegacy(source);
    return { kind: "re-resolved", servers: legacy.servers, bundle: legacy.bundle };
  }
  // UF-1 / NFR-10 ...
  if (!(await isPluginRootContained(source))) {
    throw refusal(source, "uncontained");
  }
  return { kind: "recorded", servers: record.mcpServerConfigs, bundle: record.mcpBundle === true };
}
```

Remove:
- `LegacyServers`, `LegacyServersReader`, and `readLegacyServers` (350-393). With it go its imports: `deriveInstallVersion`, `loadMarketplaceManifest`, `lookupDeclaredPlugin`, `resolveStrict`, and `isSameVersion`. `deriveInstallVersion` stays used elsewhere.
- The `readLegacy` parameter of `recordedMcpServers` and `recordedMcpServerNames`.

Rename:
- `LegacyServersSource` → `RecordedServersSource`
- `legacyServersSourceFor` → `recordedServersSourceFor`
- `LEGACY_SERVERS_SOURCE_BRAND` → `RECORDED_SERVERS_SOURCE_BRAND`

Keep:
- `isPluginRootContained`, `owningRoot`, `cloneKeyOf`, and `isPathMarketplace` (UF-1 stays)

Domain types (`domain/mcp-implementation.ts:167-202`), quoted today:

```ts
export type UnreadableMcpServersReason =
  | "uncontained" | "not-in-manifest" | "unavailable"
  | "root-mismatch" | "version-mismatch" | "read-failed";
export type RecordedMcpServers =
  | { readonly kind: "recorded" | "re-resolved"; readonly servers: readonly RecordedMcpServer[]; readonly bundle: boolean; }
  | { readonly kind: "unreadable"; readonly reason: UnreadableMcpServersReason };
```

(The quote above was condensed from multi-line union members. The member names and literals are verbatim.)

Only `"uncontained"` stays producible. Recommendation (Open Question 4):
- Collapse `kind` to `"recorded"`.
- Drop `UnreadableMcpServersReason` and the `reason` field, so the unreadable arm means "uncontained".
- Delete the try/catch in `recordedMcpServers` (75-95) that maps other throws to `read-failed`. The stored path does no I/O but `isPluginRootContained`, which never throws. A kept catch is an unreachable branch, and it fails 100% direct coverage.
- `RecordedServersUnreadableError` becomes an orphan if only `refusal` threw it for legacy reasons. Check with `fallow dead-code`.

Callers to update, all mechanical: drop the second argument and rename the source.
- `orchestrators/mcp/builtin-registration-step.ts` (79-81, 223-240)
- `orchestrators/plugin/list-installed-row.ts` (6, 30, 46, 124, 163-168, 188-197)
- `orchestrators/plugin/info.ts` (126-128, 1674-1675, 3662-3690 `withServerStatus`)
- `orchestrators/plugin/install-flow-results.ts` (386-387, 1026-1027)
- `orchestrators/reconcile/convergence.ts` (34, 491-492)
- `orchestrators/plugin/update-swap.ts` (134, ~1825), after Phase 4
- `orchestrators/plugin/dependency-move.ts` (167)
- `orchestrators/plugin/mcp-verdict-read.ts`
- `extensions/pi-claude-marketplace/index.ts` (141-146 `readMcpServerNames: recordedMcpServerNames`)

Stale comments to rewrite:
- `bridges/hooks/mcp-server-table.ts` (44-48)
- `orchestrators/plugin/info-mcp-status.ts` (36-41)
- the `mcp-verdict-read.ts` header (it notes a cycle through `install-outcome` that exists only because of `readLegacyServers` → `deriveInstallVersion`)
- the `domain/mcp-implementation.ts` doc on `RecordedMcpServers`
- `test/architecture/compat-01-no-expansion.test.ts:660-688`: the comment about optional fields. Its key-set gate is unchanged.

Out of scope:
- `readBuiltinServerDescription` reads the plugin manifest's description. That is not one of the RMV-04 facets (servers, hook entries, options, skill names).

### Options
All option readers already go through `recordedOptionsOf` / `unreadableUserConfigOf`:
- `bridges/hooks/event-router.ts`
- `builtin-registration-step.ts`
- `plugin-options.ts`
- `info.ts:1834`
- `list-installed-row.ts:221`
- `reconcile/delisted-plugins.ts:292`
- `reconcile/option-withhold.ts:55` (after Phase 4's 04-04)

The only change is `undefined` → `null` in the two helpers (quoted in the "not found" table).

### Skill aliases
`orchestrators/skill-alias-state.ts` (quoted, 151-180):

```ts
function legacyAliases(skill: LoadedEntry): readonly string[] {
  const suffix = skillSuffix(skill.pluginName, skill.name);
  return suffix === undefined ? [] : [`${skill.pluginName}:${suffix}`];
}
...
  names: (entry, frontmatter) => {
    const record = readSkillRecord(frontmatter);
    return record === undefined
      ? legacyAliases(entry)
      : installedForms(entry.pluginName, record.names);
  },
```

Target:
- `record === undefined ? [] : installedForms(...)`
- Delete `legacyAliases` and `skillSuffix` (129). `skillSuffix` has no other caller [VERIFIED: grep this session], and `noUnusedLocals` flags it.

The stored names live in the staged `SKILL.md` frontmatter that install writes, not in `state.json`. `COMMAND_KIND`'s `record.prompts ?? []` is a structural optional on a non-record type. It is not a fallback, so leave it.

### Hook routing
`bridges/hooks/event-router.ts` `hydrateTargets` (967-1000) reads the staged `<hooksDir>/<slug>/hooks.json` and `recordedOptionsOf`. No change (locked).

## The `info` installed arm (Open Question 1)

`info` has two arms:
- **State-only** (the manifest entry is gone): `composeStateOnlyComponents` (2055-2110). It reads the record, plus the hook-entry fallback that this phase removes.
- **Installed with a manifest entry**: `buildInstalledRow` (2812+) → `buildResolvedInstalledRow` / `composeResolvedComponents`. This arm re-runs `resolveStrict` on the plugin's current root (the path source's marketplace clone, or a warm git clone). From that it shows:
  - the skills, commands, agents, and hooks (dropped hooks included)
  - the MCP servers' declared list
  - the D-PG10-06 note about unset required options

So editing `hooks.json` or `.mcp.json` in a path-source plugin after install changes what `info` shows. SC 2 ("`list`, `info`, ... show ... as the record holds them, even after the plugin's files change on disk") and the CONTEXT scenario then fail for `info`. `test/orchestrators/plugin/info.test.ts:1487` (FSTAT-07) pins a status taken from re-resolution.

`list` reads the record (`list-installed-row.ts`). The built-in registration reads the record. Routing reads the staged file. So only `info` is affected.

Options:
1. **Recommended:** compose the installed row's components from the record, the stored servers, and the staged skill and command names. Use the same composition as the state-only arm. Keep re-resolution only for the catalog-side facts that `info` reports about the marketplace's current version: status, the update advisory, and FSTAT-07.

   This is a user-visible change. It ships with the CONTEXT scenario ("edit `hooks.json` → `info` unchanged"), which fails without the change. Upstream: Claude Code's plugin details read the installed cache copy, not the marketplace source [ASSUMED]. Research it with `claude-code-compat-research` before locking.
2. Narrow the CONTEXT scenario to `list`, registration, and routing, and record that `info` shows the current files as a deliberate exception. This contradicts SC 2 as written.

Complexity note: `info.ts` is large, and its compose functions sit near the cognitive limit of 15 (both ESLint and fallow). Moving the installed arm onto `composeStateOnlyComponents` should delete code, not add branches. Plan it as its own task with `npx fallow health` in its verify step.

## Agents slice (RMV-05)

### Row schema
`persistence/agents-index-schema.ts:60-66` (quoted):

```ts
  mcpImplementation: Type.Optional(Type.Union([Type.Literal("adapter"), Type.Literal("builtin")])),
  mcpForms: Type.Optional(
    Type.Object({
      adapter: Type.Optional(AGENTS_INDEX_MCP_FORM_SCHEMA),
      builtin: Type.Optional(AGENTS_INDEX_MCP_FORM_SCHEMA),
    }),
  ),
```

Target:
- `mcpImplementation` and `mcpForms` required.
- Inside `mcpForms`, keep both members optional, because AG-11 allows an agent with no other form when `convertAgentForm` returns `undefined`.
- Keep the `AGENTIDXFORM-01` rule that the held implementation's form must be present (`hasMatchedGrantForms`), but change what a mismatch does: it is now a row failure, not a strip (see Open Question 2).
- `AgentGrantFormFields` (`agents-index-io.ts`) loses its `{ mcpImplementation?: never; mcpForms?: never }` arm and becomes `StoredGrantForms`.

### Writer
`bridges/agents/grant-forms.ts` (quoted, 56-78):

```ts
  if (grantForms === undefined) {
    return { agent: convertAgent(formInput(input, "adapter", {})), recorded: {} };
  }
  ...
  if (other?.frontmatter === agent.frontmatter) {
    return { agent, recorded: {} };
  }
  return { agent, recorded: storedGrantForms(fileForm, storedForm(agent), other === undefined ? undefined : storedForm(other)) };
```

(The last statement was joined onto one line; its tokens are verbatim.)

Change:
- Make `StageAgentsInput["mcpGrantForms"]` required. Production always passes it: `install-outcome.ts:1402` and `update-swap.ts:507`.
- Delete both short-circuits, so every row stores the held form plus the other form when it converts.

Size: about 25 test files build agents-index rows by hand. By `sourceHash:` count: `convert.test` 82, `stage.test` 28, `index-mutation` 27, `discover` 25, `agents-index-schema.test` 19, `unstage` 16, `agents-index-io` 14. Many go through shared builders, so check those first.

`grant-rewrite.ts`'s `storedSwap` must not rename a file when the two stored blocks are identical. It already compares the held form with the active one. Confirm in its unit test that an identical-pair row is not a candidate (no rewrite, no index write).

### Swap
In `bridges/agents/grant-rewrite.ts` (407 lines):
- Delete `isLegacyCandidate` (127-133), `translateLegacyFile` (314-332), and their branches in `isCandidate`, `changesRow` (it calls `deriveLegacyGrantForms`), and `rewriteCandidate`.
- Delete the `isMcpAsyncWarning` import (69).
- Keep `hasCorruptRow` (T-04-13: skip the scope on any corrupt row).
- Invariant comment item 6 (P4-DC-06) describes the legacy path: rewrite or remove it.
- Delete `bridges/agents/legacy-grant-form.ts` (185 lines) and `test/bridges/agents/legacy-grant-form.test.ts`.

### `mcp-async-warning.ts` orphans
After the deletion, these have no production caller [VERIFIED: grep this session]:
- `isMcpAsyncWarning` (44): used only by grant-rewrite's legacy path
- `rewriteMcpAsyncWarning` (49): used only by legacy-grant-form
- `MCP_ASYNC_WARNINGS` (23): the first-generation table, used only through `WARNING_GENERATIONS` (36) for recognition

`mcpAsyncWarning` (used by `convert.ts:1026`) and `CORRECTED_WARNINGS` stay. Delete the two exports, `WARNING_GENERATIONS`, and the first-generation table, with their `describe` blocks in `test/bridges/agents/mcp-async-warning.test.ts`. CONTEXT allows this: no non-legacy caller uses them.

### Marker
In `bridges/agents/marker.ts`:
- Delete `GENERATED_AGENT_MARKER_LEGACY` (40) and its branch in `isOwnedAgentFile` (75-78).

`isOwnedAgentFile` callers: `stage.ts:205`, `target-check.ts:41`, `unstage.ts:76`, `reset/sweep-removals.ts:117`. Reset calls `isOwnedAgentFile(target) || isPreTenAgentFile(target)`, so it keeps claiming pre-0.10 files through its own `orchestrators/reset/legacy/agent-marker.ts`.

Tests to change:
- `test/bridges/agents/marker.test.ts`: the legacy rows at 80 and 159
- `test/architecture/markers-snapshot.test.ts`: the legacy row, 25-66 (row at 54)
- `test/bridges/agents/unstage.test.ts`: 21-60, legacy agent removal. It becomes "a pre-0.10 file at the target is foreign and is left in place".
- `test/bridges/agents/index.test.ts:58`: an `@ts-expect-error` that names the legacy marker. Delete it, or it trips the Phase 6 fence.

### Grants step
`orchestrators/mcp/agent-grants-step.ts`: no logic change. It calls `needsAgentGrantRewrite` / `rewriteAgentGrantForms`.

## Tests, fixtures, and scenarios that pin a fallback

**Delete or rewrite (record slice):**
- `test/orchestrators/mcp/recorded-servers.test.ts` (870 lines):
  - delete 205-330, 482, and the `readLegacyServers` describe (522-870)
  - keep the UF-1 tests, moved to a record that carries `mcpServerConfigs`
- `test/orchestrators/plugin/mcp-verdict-read.test.ts`: 130, 147, 166, 194, 216, 329
- `test/orchestrators/mcp/builtin-registration-step.test.ts`: 690, 721, 741, 762
- `test/bridges/hooks/mcp-server-table.test.ts`: 109
- `test/orchestrators/plugin/info-mcp-status.test.ts`: 579, 614, 643
- `test/orchestrators/reconcile/convergence.test.ts`: 1632, 1656, 1689 (unreadable legacy)
- `test/orchestrators/plugin/mcp-verdict.test.ts`: 159 (the basis matrix loses its absent column), 168
- `test/domain/mcp-implementation.test.ts`: the rule-2 cases
- `test/orchestrators/plugin/info.test.ts`, state-only hooks: 3118, 3166, 3219, 3269 (legacy no-key), 3314, 3362, 3399, 3443, 3479, 3515, 3565, 3618. These become record-based cases, or they are deleted.
- `test/orchestrators/skill-alias-state.test.ts`: 191, 218, 944
- `test/persistence/state-io.test.ts`: 140, 179, 819, 874, 901, 942
- `test/orchestrators/plugin/update-swap.test.ts`: 620, 649, 1126, 1162
- `test/orchestrators/plugin/update-preflight.test.ts`: 965, 996
- `test/orchestrators/plugin/install-outcome.test.ts`: 2335
- `test/integration/mcp-verdict-update.test.ts`: 154, 177

**Delete or rewrite (agents slice):**
- `test/bridges/agents/grant-rewrite.test.ts`: 233, 284, 296, 310, 641, 701, 728, 754, 780
- `test/persistence/agents-index-io.test.ts`: 571 (the AGENTIDXFORM-01 strip case becomes a row failure)
- `test/bridges/agents/grant-forms.test.ts`: 201 and 484 ("records neither field")
- `test/bridges/agents/legacy-grant-form.test.ts`: the whole file
- `test/bridges/agents/mcp-async-warning.test.ts`: the `isMcpAsyncWarning` and `rewriteMcpAsyncWarning` describes
- `marker.test.ts`, `markers-snapshot.test.ts`, `unstage.test.ts`, `index.test.ts` (see above)

**Fixtures to complete (compile errors, about 63 test files):**
- The shared seeds `test/orchestrators/scope-state-seeds.ts`, `test/orchestrators/plugin/seed-unconstrained-target.ts`, and `test/edge/handlers/marketplace-seed.ts`
- The largest per-file counts: `state-io.test` 13, `read-pass.test` 8, `event-router.test` 7, `mcp-verdict.test` 5, `list-flow` 4, `install-flow-ledger` 4
- Fix the seeds first in the writers-first plan, then rerun `tsc` for the remainder.

**Features:**
- `features/mcp-server/implementation-switch.feature:9` (MREC-02, a record without `mcpServerConfigs`) and its steps in `implementation-switch.steps.ts` (16, 37-43): delete.
- `features/hook/mcp-tool-names.feature:85`: delete or rewrite to a complete record.
- `features/mcp-server/builtin-status.feature:232`, plus the feature description at line 5: delete the earlier-record scenario.
- `features/mcp-server/agent-grants.feature:658`, plus `agent-grants.steps.ts` (31, 244): delete the earlier-index scenario.
- `features/lib/mcp-builtin-earlier-record.ts` and `features/lib/mcp-agent-earlier-index.ts`: delete. Their only importers are the two step files above [VERIFIED: grep this session]. `check:features` fails on any step left unused.
- `features/lib/earlier-version-state.ts` is the Phase 3 generation-refusal seed. It stays.
- `features/mcp-server/verdict-list.feature`: I found no legacy rows. Its UF-1 scenarios (229, 255) stay. CONTEXT names "legacy rows" there; see Open Question 8.
- `features/agent/frontmatter.feature` "as an earlier release wrote it" is D-PG3-03 (current marker). It stays.
- `.agents/skills/cucumber/rules/world-and-stand-ins.md:52` lists both deleted helpers. **Phase 4's 04-03 also edits this line.** Re-read it after Phase 4.

## Phase 4 overlap (plan against the post-Phase-4 tree)

| File | Phase 4 plan | Phase 5 touch | Note |
|------|-------------|---------------|------|
| `orchestrators/plugin/update-swap.ts` | 04-02 (removes `removeLegacyMcpEntries` import, call ~1384, docs ~1282-1310, ~1565) | writers ~908, ~971, `commitUpdateHooks`, source rename 134/~1825 | after Phase 4: re-grep line numbers |
| `orchestrators/plugin/install-outcome.ts` | 04-05 (`mcpPhase` ~1494-1543) | state phase 1640-1770, hooks phase 1456-1490 | disjoint hunks; after Phase 4 |
| `orchestrators/mcp/recorded-servers.ts` | 04-03 (header line 5) | the body | after Phase 4 |
| `orchestrators/reconcile/apply.ts` | 04-03 | `restorePinFields` | after Phase 4 |
| `orchestrators/reconcile/mcp-migration.ts` | 04-03 deletes | — | the adapter-basis writer leaves with it |
| `orchestrators/reconcile/option-withhold.ts` | 04-04 | none expected (uses helpers) | after Phase 4 |
| `extensions/pi-claude-marketplace/index.ts` | 04-03 | `readMcpServerNames` wiring and comment | after Phase 4 |
| `.agents/skills/cucumber/rules/world-and-stand-ins.md` | 04-03 | the helper list at line 52 | shared doc; after Phase 4 |
| `features/lib/pi-runtime.ts` | 04-03 | maybe (a seed writer) | after Phase 4 |

## Recommended plan split

| Plan | Wave | Slice | Content |
|------|------|-------|---------|
| 05-01 | 1 | record | Writers fill the fields while the schema still accepts absence: `userConfigFieldsOf` → `null`, install state phase, update swap, preflight, convergence placeholder, apply pins, `dependency-verdict` type. Complete the shared seeds and harness writers. Writer unit tests save, load, and compare with a complete literal. |
| 05-02 | 1 (parallel) | agents | The writer always stores the pair. The row schema becomes required. Fixtures. Removals in `grant-rewrite`, `legacy-grant-form`, `mcp-async-warning`, and `marker`. Delete the earlier-index helper and scenario. Add the switch scenario. |
| 05-03 | 2 | record | One commit: the schema flip. Remove the reader arms (lint and hand list). Rename `recorded-servers` and narrow its types. Options `=== null`. `info` hook entries from the record. Skill aliases. Delete the earlier-record helper and scenarios, and the pinning tests. |
| 05-04 | 3 | record | The `info` installed arm from the record, if Open Question 1 is accepted. The RMV-04 "edit files on disk" scenarios. |

05-01 and 05-02 touch disjoint files, except possibly `features/lib/pi-runtime.ts` and the cucumber doc. Give the doc to 05-03 to avoid a collision. Run waves sequentially in one worktree if the parallel-executor risk (pre-commit stash) applies.

## Architecture Patterns

### Pattern 1: Writers first, flip second
**What:** Every writer writes the explicit empty value while the field is still `Type.Optional`. Then one commit removes `Type.Optional` and every reader's absent arm.
**Why:** The flip commit then has no writer errors left. `tsc` and lint list exactly the readers, and the commit stays green (CONTEXT order decision; WLIF-01 precedent).

### Pattern 2: Assign, never delete
A required field is replaced by assignment: `record.mcpBundle = bundle;`, `record.userConfig = fields.userConfig;`. `delete` is a compile error only for fields whose type excludes `undefined`. On `unknown` it compiles and silently produces an unreadable save.

### Pattern 3: Fail closed on a missing field
A gen-4 record or index row without a required field is not re-derived. The record is `{unreadable}` through Phase 3's path. The row follows the AG-4 per-row path (Open Question 2). No new error class.

### Anti-Patterns to Avoid
- **Keeping a defensive `=== undefined` on a required field:** lint fails it in production. In tests (lint off) it hides a dead fixture branch.
- **Keeping `recordedMcpServers`' catch:** it becomes an unreachable branch and fails 100% direct coverage.
- **Spreading `existing` into the install literal to "carry" `dependencyDisabled`:** this reintroduces the stale LOAD-02 marker. Write `false`.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Finding every writer | grep of record literals | `tsc --noEmit` after the flip | spreads and helper returns are invisible to grep |
| Finding reader fallbacks | grep `=== undefined` | `eslint` `no-unnecessary-condition` + the 3-item hand list | grep matches non-record fields |
| A "fields are required" gate test | architecture test | the typecheck | CONTEXT; "don't test what a gate already guards" |
| Unreadable reporting | a new error | Phase 3's strict-load `{unreadable}` | locked |

## Runtime State Inventory

| Category | Items Found | Action Required |
|----------|-------------|-----------------|
| Stored data | `state.json` plugin records (per scope) and `agents-index.json` rows written by an earlier gen-4 build of this branch could lack the fields. No release ships gen 4 before this phase (03-CONTEXT), so no user data exists in that shape. | None. A dev scope with such a record reads `{unreadable}`, and `reset` rebuilds it. Reset's `orchestrators/reset/legacy/earlier-state.ts` accepts gen 4 and reads only name, enabled, provenance, `dependencyDisabled` (default false), version, and workflow names. |
| Live service config | None. Pi's built-in MCP registrations are rebuilt from records each session. | None |
| OS-registered state | None | None |
| Secrets/env vars | None. `userConfig` holds declarations, not values. | None |
| Build artifacts | `node_modules/.cache/typescript` incremental build info | none (tsc rebuilds) |

## Common Pitfalls

### Pitfall 1: `undefined` passes `saveState`
**What goes wrong:** A writer sets `userConfig: undefined`. TypeBox `Check` passes, JSON drops the key, and the next load is `{unreadable}`.
**How to avoid:** Use `null` in `userConfigFieldsOf`. Add a writer test that compares the loaded record, not the in-memory one.
**Warning signs:** A writer test passes, but an integration or cucumber run reports `{unreadable}` after an update.

### Pitfall 2: Fallbacks the tools do not see
**What goes wrong:** `domain/mcp-implementation.ts` rule 2, the `userConfig === undefined` checks, `restorePinFields`' `Reflect.deleteProperty`, and raw-JSON fixtures survive the flip silently.
**How to avoid:** Put the hand list in 05-03's acceptance criteria. Grep `compatibilityBasis === undefined`, `userConfig === undefined`, and `Reflect.deleteProperty` under `extensions/`; each should return nothing.

### Pitfall 3: Coverage drops from unreachable branches
**What goes wrong:** The `recordedMcpServers` catch, the reason ternary in `builtin-registration-step.ts`, `refusal` reasons, and the `mcpForms` member that is now always present leave branches no test can reach. The 100% direct-coverage gate fails.
**How to avoid:** Remove the branch with the type, not with a test. Run `npm run test:coverage:direct:commit` with the source-test pairs staged.

### Pitfall 4: Orphans only fallow or tsc see
Watch for:
- `skillSuffix`
- `isMcpAsyncWarning`, `rewriteMcpAsyncWarning`, `MCP_ASYNC_WARNINGS`, `WARNING_GENERATIONS`
- `LegacyServers*`
- `RecordedServersUnreadableError`, if it becomes unused
- `UnreadableMcpServersReason`
- the `never` arm of `AgentGrantFormFields`
- `StateOnlyHookRead`
- the imports of `readLegacyServers`
- `features/lib` helpers, and unused cucumber steps (`check:features`)

Run `npx fallow dead-code` and `npm run check:features` in each plan's verify step.

### Pitfall 5: Complexity gates in `info.ts`
`composeStateOnlyComponents` and the installed-arm composers sit near cognitive 15. Removing the hook fallback lowers the score. Merging the installed arm onto it (Open Question 1) can raise it. Both ESLint `sonarjs/cognitive-complexity` and `fallow health` must pass; they score differently.

### Pitfall 6: A scenario that passes without the change
The cucumber rule: a user-visible change ships with a scenario that fails without it. Deleting a fallback mostly removes behavior, so the scenario must exercise the new failure or the new invariant. Candidates that fail on the current tree:
- **Edited files do not change what is shown.** Install a path-source plugin, then edit its `.mcp.json` and `hooks.json`. Then check `list`, `@mcp`, and routing (and `info`, only with Open Question 1). Today `info` changes, so this fails without the change.
- **A record without `mcpServerConfigs`.** Hand-edit it out of `state.json`. `list` shows `{unreadable}`, and `reset` restores the scope. Today the legacy reader re-resolves it, so this fails without the change.
- **A staged skill with no stored names.** Hand-edit the staged `SKILL.md` to remove the stored names: no `plugin:suffix` alias. Today `legacyAliases` adds one, so this fails without the change.
- **An agents-index row without the pair.** The implementation switch leaves the agent file unchanged. Today the legacy path translates it, so this fails without the change.
- **A pre-0.10 agent file at the target basename.** Install refuses it (AG-5). Today the legacy marker claims and overwrites it, so this fails without the change.

### Pitfall 7: Hermetic home
Every new test and fixture uses `withHermeticHome` or a temp `PI_CODING_AGENT_DIR`. `npm test` loads `scripts/isolated-pi-home.mjs`, but a single-file `node --test` run outside the npm script does not. Use `npm test -- <file>`, or set the variable explicitly.

### Pitfall 8: Stale line numbers after Phase 4
`update-swap.ts`, `install-outcome.ts`, `apply.ts`, and `recorded-servers.ts` all change in Phase 4. Plans must cite function names, not line numbers, for those files.

## Code Examples

### `userConfigFieldsOf` after the change
```ts
// persistence/state-io.ts (target)
export function userConfigFieldsOf(
  declared: UserConfigSchema | undefined,
): Pick<PluginInstallRecord, "userConfig"> {
  if (declared === undefined) {
    return { userConfig: null };
  }
  return {
    userConfig: Object.fromEntries(
      Object.entries(declared).map(([key, option]) => [key, structuredClone(option)]),
    ),
  };
}
```

### `recordedOptionsOf` after the change
```ts
// persistence/state-io.ts (target)
export function recordedOptionsOf(record: Pick<PluginInstallRecord, "userConfig">): ResolvedOptions {
  if (record.userConfig === null) {
    return resolveOptions(undefined);
  }
  const parsed = parseUserConfig(record.userConfig);
  if (parsed.kind === "malformed") {
    hookDebugLog(`recorded userConfig ignored: ${parsed.detail}`, "state");
    return { ...resolveOptions({}), unreadable: true };
  }
  return resolveOptions(parsed.schema);
}
```

### `readRecordedServers` after the change
```ts
// orchestrators/mcp/recorded-servers.ts (target)
async function readRecordedServers(source: RecordedServersSource): Promise<RecordedMcpServers> {
  // UF-1 / NFR-10: stored servers name commands and arguments from the
  // plugin's own files, so they are trusted only for a contained root.
  if (!(await isPluginRootContained(source))) {
    return { kind: "unreadable" };
  }
  const { record } = source;
  return { kind: "recorded", servers: record.mcpServerConfigs, bundle: record.mcpBundle };
}
```

(Whether the uncontained case returns the arm directly or keeps throwing `refusal` and catching it is a detail for the plan. The direct return removes the catch and its coverage risk.)

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Absent field = "record predates the field", re-resolve from plugin files (MREC-02) | Field required; absence = `{unreadable}` | this phase (gen 4) | fail closed; `reset` is the remedy |
| Agents row pair only when forms differ | Pair always stored | this phase | the swap never translates a file |
| Pre-0.10 marker owned by the bridge | owned by reset only | this phase | AG-5 refuses such a file |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Claude Code's plugin details read the installed cache copy, so composing `info` from the record is upstream parity | Open Question 1 | If upstream shows the source files, Option 1 is a divergence and needs a recorded decision |
| A2 | No released build wrote gen-4 records without the fields (03-CONTEXT says no release ships between Phases 3 and 5) | Runtime State Inventory | If one shipped, users hit `{unreadable}` and need `reset` |
| A3 | Several of the ~25 test files that build agents-index rows go through shared builders | Agents slice | More fixture edits than estimated; effort only |

## Open Questions

1. **`info`'s installed arm re-resolves components from the plugin's current files.**
   - What we know: `buildInstalledRow` → `composeResolvedComponents` re-runs `resolveStrict` on the current root. The state-only arm reads the record. `list`, registration, and routing do not read plugin files.
   - What's unclear: CONTEXT locks only the hook-entry fallback of the state-only arm. Yet its scenario and SC 2 name `info` for all facets.
   - Recommendation: compose the installed row's components from the record, as the state-only arm does. Keep re-resolution only for catalog facts (status, update advisory, FSTAT-07). Confirm with the user. Verify upstream with `claude-code-compat-research` before locking (A1).

2. **An agents-index row without the pair: a row failure or an unreadable file?**
   - What we know: AG-4 drops a row that fails the schema, with a corruption message. `hasCorruptRow` makes the grants step skip the scope (T-04-13). CONTEXT says commands report `{unreadable}`.
   - Recommendation: use the existing AG-4 per-row path. The grants step already skips the scope, which meets the NFR-2 intent. Commands show the AG-4 hygiene line rather than `{unreadable}`. If the user wants a strict `{unreadable}`, the file-level loader must throw on a pair failure, which also changes the AG-4 contract for every other row error. Confirm.

3. **The exact required row shape.**
   - Recommendation: `mcpImplementation` is the held form's implementation. `mcpForms` always holds the held form, plus the other form when `convertAgentForm` returns one (AG-11 keeps it optional). The identical-forms short-circuit goes, and `storedSwap` treats an identical pair as no change.

4. **The `unreadable` reason after the legacy reader goes.**
   - Recommendation: drop `UnreadableMcpServersReason` and the `reason` field (only "uncontained" stays producible). Remove the catch in `recordedMcpServers`. Word the built-in registration's debug line for the one case.

5. **`userConfig` schema type.**
   - Recommendation: keep it a required `Type.Unknown()` and write `null` for none. A stricter union would turn the D-PG10-25 scenario (`userConfig: "token=secret"`) into a whole-scope `{unreadable}`, instead of the hold-back that scenario pins.

6. **Out of scope confirmations.**
   - Recommendation: `readBuiltinServerDescription` (it reads the manifest description) and the AGENT-01 legacy agent naming in update are not RMV-04 or RMV-05 facets. Leave both.

7. **Which "fails without the change" scenarios ship.**
   - Recommendation: the five in Pitfall 6. Keep the `info` part of the first one only if Open Question 1 is accepted.

8. **`verdict-list.feature` "legacy rows".**
   - What we know: I found no record-without-field rows. The UF-1 scenarios (229, 255) are current behavior.
   - Recommendation: keep the file. The planner re-greps it after Phase 4.

## Environment Availability

Step 2.6: SKIPPED. The phase is code, config, and tests only, with no new external dependency. For reference: node v26.14.0, npm 11.21.3, and git 2.56.1 are present.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | `node:test` (unit, integration), cucumber (`features/`), with the adapter and builtin profiles |
| Config file | `package.json` scripts; `scripts/cucumber.mjs`; `scripts/isolated-pi-home.mjs` |
| Quick run command | `npm test -- <file>` or `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <file>`; then `npm run typecheck`; `npx eslint <files>` |
| Full suite command | `npm run check` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| GEN-05 | Install, update, preflight, and convergence write all six fields; the loaded record equals a complete literal | unit | `npm test -- test/orchestrators/plugin/install-outcome.test.ts test/orchestrators/plugin/update-swap.test.ts test/orchestrators/plugin/update-preflight.test.ts test/persistence/state-io.test.ts` | ✅ (cases to add) |
| GEN-05 | Required-ness | typecheck | `npm run typecheck` | ✅ |
| GEN-05 | A gen-4 record without a field reads `{unreadable}` | unit + cucumber | `npm test -- test/persistence/state-io.test.ts`; the scenario in Pitfall 6 | ✅ / ❌ new scenario |
| RMV-04 | Servers from the record only; UF-1 refusal kept | unit | `npm test -- test/orchestrators/mcp/recorded-servers.test.ts` | ✅ (rewrite) |
| RMV-04 | `info` hook entries from the record | unit | `npm test -- test/orchestrators/plugin/info.test.ts` | ✅ (rewrite) |
| RMV-04 | No alias without stored names | unit | `npm test -- test/orchestrators/skill-alias-state.test.ts` | ✅ (rewrite) |
| RMV-04 | Edited plugin files change nothing shown | cucumber | `node scripts/cucumber.mjs --profile builtin features/<new>.feature` (and `--profile adapter`) | ❌ Wave 3 |
| RMV-05 | Writer always stores the pair; the swap uses stored forms only | unit | `npm test -- test/bridges/agents/grant-forms.test.ts test/bridges/agents/grant-rewrite.test.ts test/persistence/agents-index-io.test.ts` | ✅ (rewrite) |
| RMV-05 | Pre-0.10 file is foreign | unit + cucumber | `npm test -- test/bridges/agents/marker.test.ts test/bridges/agents/unstage.test.ts` | ✅ / ❌ new scenario |
| RMV-05 | The switch rewrites agents from index rows | cucumber | `node scripts/cucumber.mjs --profile builtin features/mcp-server/agent-grants.feature` | ✅ (extend) |

### Sampling Rate
- **Per task commit:** the pre-commit hook (`check:commit`: static checks, unpaired tests, direct coverage of staged pairs).
- **Per wave merge:** `npm run check` on the combined tree.
- **Phase gate:** `npm run check` green before `/gsd-verify-work`.

### Wave 0 Gaps
- [ ] New cucumber feature for "edited plugin files change nothing shown" (RMV-04), with steps that edit a path-source plugin's files after install
- [ ] Scenario steps for a hand-edited record or row (if not already present as generic steps, check `features/step_definitions/plugin/installation.steps.ts`, which already writes `state.json` for D-PG10-25)
- [ ] No framework install needed

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | — |
| V3 Session Management | no | — |
| V4 Access Control | yes (path containment) | NFR-10 `isPluginRootContained` / `assertPathInside`, kept on the stored-servers path |
| V5 Input Validation | yes | TypeBox schemas at `loadState` / `loadAgentsIndex`; `parseUserConfig` re-parse (D-PG10-25) |
| V6 Cryptography | no | — |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| A committed project `state.json` names an uncontained plugin root, whose stored commands the built-in MCP would run | Elevation of privilege / Tampering | UF-1 containment stays (locked); test kept |
| A committed record with a malformed `userConfig` | Tampering | D-PG10-25 hold-back via `recordedOptionsOf` (kept) |
| A record that lacks a field is silently re-derived from attacker-edited plugin files | Tampering | Removed: absence → `{unreadable}` |
| A pre-0.10 agent file at a target basename gets overwritten | Tampering | AG-5 refusal (the file becomes foreign) |

## Project Constraints (from CLAUDE.md / AGENTS.md)

- Never commit to `main`; merge, never rebase. Commits follow `.agents/skills/committing/SKILL.md`; never `--no-verify`.
- Read a file before editing it; trace callers before changing a function.
- A user-visible `/claude:plugin` change ships with a cucumber scenario that fails without it (`cucumber` skill).
- `npm run check` is the gate at each wave merge and at the phase gate. A passing hook is not a full verdict.
- Every plan `SUMMARY.md` includes `## Threat Flags`, even when the answer is "None".
- Comments cite durable IDs (GEN-05, RMV-04, UF-1, LOAD-02, ...), never phase or plan numbers.
- Tests use a hermetic Pi home.
- TypeScript strict; explicit return types on exports; cognitive complexity of at most 15 (ESLint and fallow both); `curly: all`; no `console`/stdio in the extension; `notify` only through `shared/notification-dispatch.ts`.
- All disk writes are atomic (NFR-1); containment (NFR-10).
- Upstream parity is the default. A divergence needs a recorded decision ID or a Pi capability gap (relevant to Open Question 1).
- Fail closed on corrupt data: `{unreadable}`, never skip.

## Sources

### Primary (HIGH confidence)
- Repository source read this session:
  - `persistence/state-io.ts`, `persistence/agents-index-schema.ts`, `persistence/agents-index-io.ts`
  - `orchestrators/mcp/recorded-servers.ts`, `domain/mcp-implementation.ts`
  - `orchestrators/plugin/{install-outcome,update-swap,update-preflight,info,mcp-verdict,mcp-verdict-read,list-installed-row}.ts`
  - `orchestrators/skill-alias-state.ts`, `orchestrators/reconcile/{apply,convergence,dependency-verdict}.ts`
  - `bridges/agents/{grant-forms,grant-rewrite,legacy-grant-form,mcp-async-warning,marker,target-check}.ts`
  - `bridges/hooks/event-router.ts`
- The `tsc` and ESLint probe on a scratch copy with the six fields required (125 tsc errors, 8 lint reader sites)
- The TypeBox `Check` probe for `undefined` on a required `Unknown`
- `.planning/phases/05-complete-records/05-CONTEXT.md`, ROADMAP Phase 5, REQUIREMENTS (GEN-05, RMV-04, RMV-05), the Phase 4 plans' `files_modified`

### Secondary (MEDIUM confidence)
- Line numbers in files that Phase 4 changes (the plans describe the change, but the tree is not yet merged)

### Tertiary (LOW confidence)
- Upstream behavior of Claude Code's plugin details view (A1)

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH. No new package.
- Field and writer inventory: HIGH. Found by the compiler probe plus reads.
- Reader inventory: HIGH. Lint probe plus a hand list.
- `info` installed arm: MEDIUM. The behavior is verified, but the scope decision is open.
- Pitfalls: HIGH. Each was observed in a probe or in the repo rules.

**Research date:** 2026-12-06
**Valid until:** Phase 4 merge. Re-grep line numbers in the overlap table after it lands.
