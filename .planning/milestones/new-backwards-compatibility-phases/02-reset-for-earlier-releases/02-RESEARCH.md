# Phase 2: Reset for Earlier Releases - Research

**Researched:** 2026-12-05
**Domain:** In-repo TypeScript: the `reset` orchestrator learns the on-disk shapes earlier releases wrote (tolerant `state.json` read, config write from it, legacy `mcp.json` entries, pre-0.10 agent files, former saved-workflow directory)
**Confidence:** HIGH for code seams and shapes (all read this session); MEDIUM for the notification row design and two projection edge cases (flagged in Open Questions)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

### Where reset keeps legacy knowledge
- All legacy knowledge lives under `extensions/pi-claude-marketplace/orchestrators/reset/legacy/` as reset's own small implementations: the tolerant state reader, the legacy `mcp.json` entry recognizer, the pre-0.10 agent marker check, and the former saved-workflow directory rule. Nothing in `orchestrators/reset/` imports `persistence/migrate.ts`, `persistence/migrate-config.ts`, `bridges/mcp/legacy.ts`, `bridges/agents/legacy-grant-form.ts`, or `orchestrators/reconcile/mcp-migration.ts`, so Phases 3 to 5 delete those modules without touching reset, and Phase 6 fences one directory (RMV-07). Reset may import current, non-legacy modules (`persistence/config-io.ts` to write the config, `persistence/locations.ts`, `shared/path-safety.ts`, `shared/atomic-json.ts`, the current agent marker constants). — **Reversibility:** costly — Phases 3 to 6 are planned around this split.
- The existing legacy modules are the specification, not the source: reset's code is written for its narrower need (read and recognize only), not copied. If `fallow dupes` still reports a clone group between a reset/legacy file and a module a later phase deletes, the group gets the reviewed inline `fallow-ignore-next-line code-duplication` marker (CONVENTIONS.md), and STATE.md records which phase deletes the original so that phase removes the marker with it. — **Reversibility:** reversible.

### Tolerant state reader (RST-06)
- It reads `state.json` as raw JSON with no whole-document schema check, from any `schemaVersion` an earlier release wrote (1, 2, 3, or absent), and extracts exactly four things: each marketplace's name and source text, each plugin's name, and each plugin's disabled flag (schemaVersion 1 records have no `enabled` field and count as enabled; `enabled: false` counts as disabled). It also reads each record's recorded workflow envelope names when present, only to find the files RST-05 removes. Source text follows today's state-to-config projection rules of `persistence/migrate-config.ts` (string sources and pre-hosted url sources included), re-implemented. — **Reversibility:** costly — the reader defines which old scopes `reset` can rescue.
- Fail closed (project rule "we don't paper over corrupt data"): a file that is not JSON, a non-object document, a `marketplaces` member that is not an object, or any marketplace whose source cannot be turned into config source text makes `reset` refuse that scope with a remedy naming the file (write `claude-plugins.json` by hand, or move `state.json` aside), write no config, and delete nothing. One bad entry refuses the whole scope rather than dropping that entry. — **Reversibility:** reversible.
- Not carried into the written config: version pins, the legacy marketplace `autoupdate` field, and any other record field. Plugins reinstall at the catalog's current version (RST-03 default). — **Reversibility:** reversible (adding a field later is additive).

### When the config is written
- Trigger: the base config `claude-plugins.json` is absent (ENOENT) and `state.json` exists, the same trigger as today's MIG-01 (it keys on the base config only; a local config alone does not stop the write). An invalid existing base config is not "absent": `reset` refuses the scope, as apply does for an unreadable config (CFG-03).
- Order: take the scope lock, run the tolerant read, write `claude-plugins.json` atomically through `persistence/config-io.ts` (`saveConfig`, schema-checked), then sweep and rebuild as Phase 1 does. If the sweep or the rebuild fails afterwards, the written config stays: it is now the source of truth, and the next `reset` or `apply` converges (RST-07 holds because the file did not exist before). The cascade notes that the config was written. — **Reversibility:** costly — the written file is user-owned from then on.
- Only the base config is written, never `claude-plugins.local.json`.

### Earlier-release leftovers (RST-05)
- `mcp.json`: remove only the entries carrying the extension's legacy marker (the recognition `bridges/mcp/legacy.ts` applies today, re-implemented); the user's entries stay byte-identical as JSON values, and any other top-level content stays. If no server entry and no other content remains, the file is deleted; otherwise it is written back atomically. A file that cannot be parsed refuses the scope (fail closed) and deletes nothing.
- Agents: remove files in `<scopeRoot>/agents/` that pass both the basename-prefix check and the pre-0.10 marker check; a file with neither is never touched.
- Former saved workflows: remove the envelopes whose generated names the (tolerantly read) state records, from `formerWorkflowsSavedDir`; with no recorded names nothing there is touched, because that directory is shared with the user's own workflows and the envelopes carry no marker.

### Decided autonomously
- [Tests] Q: "Where do the 0.23.0 fixtures come from?" → Selected: "Hand-authored fixture files whose shapes are checked against the writers at the `v0.23.0` tag (and older tags for schemaVersion 1 and 2) with `git show`, stored with the feature scenarios; one combined fixture holds leftovers of every kind" — fixtures are test data.
- [Tests] Q: "How is success criterion 4 (equivalence with a fresh install) checked?" → Selected: "A cucumber scenario resets the 0.23.0-shaped scope and compares its marketplaces, plugin records' names/enabled, and staged artifact lists with a scope where the same declarations were installed fresh" — test-only.
- [Layout] Q: "File split under reset/legacy/" → Selected: "one module per legacy kind (state reader, mcp.json, agent marker, former workflows), each with its paired unit test" — internal layout.

### Claude's Discretion
- Exact remedy wording within the notification grammar.
- Plan decomposition for maximum parallelism: the four legacy kinds are independent files, so they can be separate plans in one wave, followed by the wiring plan and the scenario plan.

### Deferred Ideas (OUT OF SCOPE)
- None — discussion stayed within phase scope.

### Specific Ideas (from CONTEXT.md)
- Subagents that write tests must use a hermetic Pi home (`withHermeticHome` or a temp `PI_CODING_AGENT_DIR`); never touch the real `~/.pi/agent`.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| RST-05 | `reset` also removes what earlier releases left: the marked entries in `mcp.json`, the agent files that carry the pre-0.10 marker, and the workflow files in the former saved directory. | Legacy `mcp.json` recognition (marker + `mcpServers` key + top-level-not-object rule), pre-0.10 marker text and prefix, former directory rule via `locations.formerWorkflowArtifactPath`; new sweep members and their order; the scenario must use an undeclared plugin's marked entries (Pitfall 1). |
| RST-06 | In a scope that has a `state.json` and no `claude-plugins.json`, reset reads the marketplace names, the source text, the plugin names, and the disabled flag from the state, writes the config, and then rebuilds. When it cannot read that state, it refuses and changes nothing. | Tolerant reader rules per schema version, source-text projection table, D-BG-802/803 + FIX-02 exclusions (Open Question 1), pre-sweep write seam in `sweepLocked`, refusal row through the existing `failureRow`/`classifyReadPassThrow`, replacement of `MISSING_CONFIG_REMEDY` and its two scenarios. |
</phase_requirements>

## Project Constraints (from CLAUDE.md / AGENTS.md)

- Read a file before editing; trace callers before changing a function. [VERIFIED: AGENTS.md]
- Never commit to `main`; merge, never rebase; commit per `.agents/skills/committing/SKILL.md`; never `--no-verify`. [VERIFIED: AGENTS.md]
- Every plan `SUMMARY.md` includes `## Threat Flags` (even "None"). [VERIFIED: AGENTS.md]
- GSD gates run `npm run check` on the combined tree (post-merge of each wave, phase gate). The pre-commit hook runs `npm run check:commit` and is not a full verdict. [VERIFIED: AGENTS.md]
- A user-visible `/claude:plugin` behavior change ships with a cucumber scenario under `features/` that fails without the change. [VERIFIED: AGENTS.md]
- Upstream parity: `reset` itself is a recorded divergence (Phase 1); this phase adds no new user-visible decision beyond the remedy text. [VERIFIED: AGENTS.md, 01-CONTEXT.md]
- NFR-1 atomic writes only (`saveConfig` / `atomicWriteJson`); NFR-10 containment (`assertPathInside`, `assertSafeName`); NFR-3 retry-safe; IL-2 output only through `notify()`; no `console.*`; no `process.stdout`. [VERIFIED: AGENTS.md, CONVENTIONS.md]
- `npm run check` = typecheck + ESLint (`--max-warnings 0`, `sonarjs/cognitive-complexity` 15) + fallow (dead-code, cycles, health `maxCognitive` 15 / `maxCyclomatic` 20, dupes fails on every clone group, boundaries, rule pack) + Prettier + source/test pairing + unit + integration + cucumber (adapter and builtin profiles) + 100% direct coverage per source-test pair. [VERIFIED: STACK.md, CONVENTIONS.md]
- Comments cite durable IDs (RST-05, RST-06, D-NBC-05), never phase/plan numbers; default to no comment on trivial code. [VERIFIED: CONVENTIONS.md; memory notes]
- Exported functions declare return types; `exactOptionalPropertyTypes`; `noUncheckedIndexedAccess`; `curly: all`; blank line after blocks; `prefer-object-has-own`; `no-await-in-loop` needs a reasoned disable. [VERIFIED: CONVENTIONS.md]
- Tests use hermetic homes (`createHermeticEnvironment`, `scripts/isolated-pi-home.mjs`); never the real `~/.pi/agent`. [VERIFIED: 02-CONTEXT.md; package.json `test` script]
- Fail closed on corrupt data: refuse the whole command for that scope with `{unreadable}`; never skip and carry on. [VERIFIED: CONTEXT.md; memory note]
- Markdown is formatted by mdformat, not Prettier. [CITED: memory note]

## Summary

Phase 1 built `reset` as: take the scope lock, `loadState`, refuse when the base config is absent while records exist (`MISSING_CONFIG_REMEDY`), stop quietly when the config layers would stop the read pass, then run five removals in D-NBC-05 order and return the swept `ExtensionState`, which `reset.ts` uses for cache drops and the "uninstalled"/"removed" rows. This phase changes exactly one seam in depth (`sweepLocked` in `orchestrators/reset/sweep.ts`) and adds four leaf modules under `orchestrators/reset/legacy/`.

The key design finding is that **the sweep must read `state.json` with the tolerant reader in every case, not only when the config is missing.** A 0.23.0 user already has a `claude-plugins.json` (0.23.0's MIG-01 wrote it), and after Phase 3 `loadState` refuses schemaVersion 3, so success criterion 4 ("a 0.23.0 scope equals a fresh install after one reset") only holds if the sweep never calls `loadState`. The reader returns a narrow view (marketplace name, source text, plugin name, enabled, optional version string, workflow names), and `reset.ts` switches from `ExtensionState` to that view; it reads nothing else from the swept state.

Most of RST-05 is already removed by Phase 1 today through current code: `isOwnedAgentFile` still accepts the pre-0.10 marker, and `unstagePluginWorkflows` already unlinks the former-directory copy of each recorded name. Phase 2 adds reset-owned copies of those checks so Phases 5 and 6 can delete the current-code arms. The only RST-05 behavior that is new to a user is the legacy `mcp.json` sweep, and only for entries of plugins the rebuild does not reinstall (the rebuild's install path still runs AMIG-02 for reinstalled plugins until Phase 4). RST-06 is a visible change: the refusal "claude-plugins.json is missing while state.json holds records" becomes a config write and a rebuild.

**Primary recommendation:** Four parallel wave-1 plans (state reader, mcp.json, agent marker, former workflows) plus one parallel wave-1 plan for the "config written" cascade row; one wave-2 wiring plan that rewrites `sweepLocked` (tolerant read → validate legacy `mcp.json` → write config → sweep with the two new members) and also updates `reset-recovery.feature`; one wave-3 scenario plan for the new earlier-release feature file and its steps.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Tolerant `state.json` read + projection to config | `orchestrators/reset/legacy/` (orchestrators zone) | `persistence/config-io.ts` (write) | Legacy knowledge is fenced in reset (locked); the write goes through the one schema-checked atomic writer. |
| Config write before the sweep | `orchestrators/reset/sweep.ts` (`sweepLocked`) | — | Must happen inside the scope lock and before the first deletion (D-NBC-05). |
| Legacy `mcp.json` recognition and removal | `orchestrators/reset/legacy/` | `bridges/mcp/adapter-doc.ts`, `bridges/mcp/marker.ts`, `shared/atomic-json.ts` (current modules) | Reuses the current JSONC reader and marker predicate; avoids `bridges/mcp/legacy.ts`, which Phase 4 deletes. |
| Pre-0.10 agent check | `orchestrators/reset/legacy/` | `bridges/agents/marker.ts` (prefix constant) | Phase 5 removes the legacy marker from the bridge; reset keeps its own. |
| Former saved-workflow removal | `orchestrators/reset/legacy/` | `persistence/locations.ts` (`formerWorkflowArtifactPath`) | Directory derivation and containment stay in the current locations bundle; reset owns the "which names, when" rule. |
| "Config written" cascade row | `orchestrators/reconcile/apply-outcomes.ts` + `reconcile/notify.ts` | `orchestrators/reset/reset.messaging.ts` (shares rowPolicies) | Reset renders through apply's cascade (Phase 1 D-NBC); a new outcome kind is rendered where every other outcome kind is. |
| Behavioral proof | `features/plugin/*.feature` + `features/step_definitions/plugin/reset.steps.ts` + `features/lib/` writers | — | AGENTS.md behavioral-test rule; earlier-release writers import nothing from the product (D-BG-13). |

## Standard Stack

No new dependencies. Everything uses modules already in the tree.

### Core (in-repo modules reset/legacy may import)
| Module | Export(s) | Purpose |
|--------|-----------|---------|
| `persistence/config-io.ts` | `saveConfig(filePath, config, scopeRoot): Promise<Buffer>`, `ScopeConfig` type | Schema-checked, contained, atomic write of the base config |
| `persistence/config-merge.ts` | `loadMergedScopeConfig`, `hasInvalidConfigLayer`, `findLayerMarketplaceGaps` | Already used by `sweep.ts` |
| `bridges/mcp/adapter-doc.ts` | `readMcpConfigDoc`, `PI_MCP_SERVER_KEYS`, `McpConfigDoc` | JSONC read of `mcp.json` (BOM, comments, trailing commas, typed `McpConfigFileError`) |
| `bridges/mcp/marker.ts` | `markerOwnerOf`, `isPlainObject` | Current marker predicate (same recognition 0.1–0.19 entries need) |
| `bridges/agents/marker.ts` | `GENERATED_AGENT_PREFIX` (must be exported; currently module-private) | Basename prefix |
| `persistence/locations.ts` | `ScopedLocations.mcpJsonPath`, `.agentsDir`, `.formerWorkflowArtifactPath(name)` | Paths, containment |
| `shared/atomic-json.ts` | `atomicWriteJson` | `mcp.json` write-back |
| `shared/own-key.ts` | `ownValue` | Prototype-safe lookups |
| `domain/name.ts` | `assertSafeName` | Name safety for names read from an untrusted file |

**Installation:** none.

## Package Legitimacy Audit

Not applicable: this phase installs no external package. **Packages removed due to [SLOP] verdict:** none. **Packages flagged as suspicious [SUS]:** none.

## Architecture Patterns

### System Architecture Diagram

```text
/claude:plugin reset [--scope s] [--keep-data]
        │
        ▼
createResetScopes (reset.ts) ── per scope, project first ──┐
        │                                                    │
        ▼                                                    │
sweepScope(locations, opts)  (sweep.ts)                      │
        │ no extension root? ─────────────► empty view       │
        ▼                                                    │
withExistingScopeLock ─► sweepLocked                         │
        │                                                    │
        ├─ readEarlierState(state.json) ── throw ─► failureRow(state.json) ─► undefined (refused, nothing changed)
        ├─ loadMergedScopeConfig
        │     base invalid ─► (configStopsReadPass) empty view, nothing removed; rebuild reports it
        ├─ readLegacyMcpJson(mcp.json) ── throw ─► failureRow(mcp.json) ─► undefined (nothing changed)
        ├─ base absent && view has marketplaces && local not invalid?
        │     └─ project view ─► saveConfig(claude-plugins.json) ─► push "config written" row
        │                         └─ re-read merged config
        ├─ configStopsReadPass? ─► empty view
        ▼
   removals in order (first failure ─► failureRow ─► undefined; written config stays):
     1 mcp-adapter.json marked entries      (Phase 1)
     2 mcp.json legacy marked entries       (NEW, RST-05)
     3 recorded workflows (current dir)     (Phase 1, now takes names)
     4 former-dir workflows by name         (NEW, RST-05)
     5 agents: current OR pre-0.10 marker   (predicate widened, RST-05)
     6 extension root children              (Phase 1)
     7 state.json                           (Phase 1, last)
        │
        ▼ swept view
reset.ts: dropRoutes, dropCompletionCaches, resyncBuiltin, rebuildScope (apply step code), pushUnreportedRows
        │
        ▼
one reconcile-applied-cascade notification ("Reset")
```

### Recommended Project Structure
```text
extensions/pi-claude-marketplace/orchestrators/reset/
├── reset.ts                 # swept type becomes the reader's view
├── reset.messaging.ts       # unchanged
├── sweep.ts                 # sweepLocked rewritten (pre-sweep write, new members)
├── sweep-removals.ts        # removeRecordedWorkflows takes names; agent predicate widened
└── legacy/
    ├── earlier-state.ts     # tolerant reader + projection (RST-06)
    ├── mcp-json.ts          # legacy mcp.json read + removal (RST-05)
    ├── agent-marker.ts      # pre-0.10 agent check (RST-05)
    └── former-workflows.ts  # former saved-dir removal by recorded name (RST-05)
test/orchestrators/reset/legacy/
├── earlier-state.test.ts
├── mcp-json.test.ts
├── agent-marker.test.ts
└── former-workflows.test.ts
```
File names are a recommendation [ASSUMED]; the planner may rename, but the source-test pairing gate (`npm run test:corresponding`) requires one test per source at the mirrored path.

### Pattern 1: The tolerant reader (RST-06)

**What:** Parse raw JSON, walk only the members it needs, throw a plain `Error` (with `{ cause }` set to the `SyntaxError` for a parse failure) on any defect. Return `undefined` for ENOENT.

**Shape history it must accept** [VERIFIED: `git show` of `v0.1.0`..`v0.23.0` state-io.ts this session; `features/lib/earlier-version-state.ts:178-231`]:

| Releases | `schemaVersion` | Plugin `enabled` | Marketplace `source` | Notes |
|----------|-----------------|------------------|----------------------|-------|
| 0.1.x–0.6.x | 1 (or absent in the earliest files) | absent → enabled | object `{kind, raw, logical}` (path) or a bare string in the earliest records | 0.4.3 and earlier: no config files; marketplace record holds `autoupdate` |
| 0.7.0–0.19.x | 2 | required boolean | object with `raw` | — |
| 0.20.0–0.23.0 | 3 | required boolean | object `{kind: path/github/url/git-subdir/npm/hosted/unknown, raw, ...}` | `provenance`, `dependencyDisabled?`, `resources.workflows` |

The 0.23.0 schema [VERIFIED: `git show v0.23.0:.../persistence/state-io.ts`, lines 96-198, 348-384]: `schemaVersion: Type.Union([Type.Literal(1), Type.Literal(2), Type.Literal(3)])`; plugin record members `version`, `resolvedSource`, `resolvedSha?`, `resolvedVersion?`, `hookEntries?`, `dependencyDisabled?`, `mcpServerConfigs?`, `mcpBundle?`, `compatibilityBasis?`, `compatibility`, `resources { skills, prompts, agents, mcpServers, hooks, workflows }`, `enabled`, `provenance: Type.Union([Type.Literal("explicit"), Type.Literal("dependency")])`, `installedAt`, `updatedAt`; marketplace record `name`, `scope`, `source: Type.Unknown()`, `addedFromCwd`, `manifestPath`, `marketplaceRoot`, `lastUpdatedAt?`, `lastSuccessfulManifest?`, `plugins`.

**Reader rules (prescriptive):**

| Input | Result |
|-------|--------|
| ENOENT | `undefined` (no state; nothing to rescue) |
| not JSON | throw `new Error("<msg>", { cause: syntaxError })` → `classifyReadPassThrow` gives `"unparseable"` |
| top level not a plain object | throw (→ `"unreadable"`) |
| `schemaVersion` present and not 1, 2, or 3 | throw; Phase 3 adds 4 |
| `marketplaces` absent | empty view [ASSUMED: matches `loadState`'s tolerance of an empty doc; planner may choose to refuse] |
| `marketplaces` not a plain object, or a marketplace entry not a plain object | throw |
| marketplace or plugin name failing `assertSafeName`, or a plugin name containing `@` | throw [ASSUMED: recommended fail-closed; the config key `<plugin>@<marketplace>` cannot carry such a name] |
| marketplace `source` → text | see the next table; no text → throw |
| `plugins` absent | no plugins [ASSUMED]; `plugins` present and not a plain object, or a plugin record not a plain object → throw |
| `enabled` | absent → enabled; `false` → disabled; `true` → enabled; any other type → throw |
| `provenance` / `dependencyDisabled` | read only for the projection (Open Question 1) |
| `version` | read when a string (used only for the "uninstalled" row's version column, which `pushRemovedRows` shows today); otherwise omitted |
| `resources.workflows` | absent → `[]`; array of strings → names; anything else → throw |

**Source text projection** (spec: `persistence/migrate-config.ts:163-167` [VERIFIED, read this session]):
```ts
    const storedSource = mp.source as Partial<ParsedSource> | null | undefined;
    const sourceRaw =
      typeof storedSource?.raw === "string"
        ? storedSource.raw
        : JSON.stringify(storedSource ?? null);
```
Reset's rule, re-implemented and fail-closed:

| Stored `source` | Config source text |
|-----------------|--------------------|
| a string (earliest records) | the string, verbatim |
| plain object with own string `raw` (every kind: path, github, url, git-subdir, npm, hosted, unknown) | `raw`, verbatim |
| anything else (null, missing, number, object without string `raw`) | refuse the scope |

This diverges deliberately from MIG-01's `JSON.stringify` fallback, which writes `"null"` or a JSON object string as a "source" and makes the rebuild fail later; the locked fail-closed decision says such a marketplace refuses the scope. The SP-7 contract ("the raw verbatim user input is the contract", migrate-config.ts:152) is kept.

**Pre-hosted url sources** [VERIFIED: `persistence/state-io.ts:537-548`]: today `loadState` re-reads a stored string or `kind: "url"` source whose text now parses as a hosted catalog (`https://…/x.json`) as the git URL it was. Writing that `raw` into the config verbatim makes the rebuild read it as a hosted catalog. MIG-01 does exactly the same today, so reset is no worse than current behavior; see Open Question 2.

**Projection of plugins** (spec: `persistence/migrate-config.ts:196-231` [VERIFIED]):
```ts
function declaredEntry(record: PluginInstallRecord): PluginConfigEntry | undefined {
  if (isRecordedButDisabled(record) && !isHeldByDependencyCheck(record)) {
    return { enabled: false };
  }

  return record.provenance === "dependency" ? undefined : {};
```
plus `ownValue(local.marketplaces, mpName) !== undefined` → skip the marketplace and `ownValue(local.plugins, key) !== undefined` → skip the plugin (FIX-02), key `` `${pluginName}@${mpName}` ``, file `{ schemaVersion: 1, marketplaces, plugins }`, and no write when the projection is empty (`"empty-state"`, UAT-01) or the local config is invalid (`"local-invalid"`). Recommend reset keeps all of these (Open Question 1).

### Pattern 2: Legacy `mcp.json` (RST-05)

**Recognition** [VERIFIED: `bridges/mcp/legacy.ts:58-72, 92-107`; `bridges/mcp/marker.ts:25, 110-134, 205-208`; `bridges/mcp/adapter-doc.ts:58`]:
- File: `locations.mcpJsonPath` = `path.join(scopeRoot, "mcp.json")` (locations.ts:261).
- Read with `readMcpConfigDoc(filePath, PI_MCP_SERVER_KEYS)` (`PI_MCP_SERVER_KEYS` is `["mcpServers"]`). A `McpConfigFileError` with `defect === "top-level-not-object"` reads as "no document" (no entry can be marked); any other `McpConfigFileError` (invalid JSONC, `mcpServers-not-object`) is a defect.
- An entry is marked when `markerOwnerOf(entry) !== undefined`: the entry is a plain object with own key `CLAUDE_MARKETPLACE_MARKER_KEY = "_piClaudeMarketplace"` whose value is a plain object with own string `plugin` and own string `marketplace`.
- Releases 0.1.0–0.19.x wrote `mcpServers.<name> = { ...server, _piClaudeMarketplace: { plugin, marketplace } }` [VERIFIED: `git grep _piClaudeMarketplace v0.19.2`].

**Reset rule (prescriptive):**
1. `readLegacyMcpJson(locations)` before any write or deletion: ENOENT/blank → nothing; top-level-not-object → nothing; other `McpConfigFileError` → throw (scope refuses, `failureRow` basename `mcp.json`); else return the doc and the marked names.
2. `removeLegacyMcpJsonEntries(read)` as sweep step 2: with no marked names, write nothing. Otherwise build a new top-level object with the same keys in order, `mcpServers` without the marked names. If the result is `{}` or `{ mcpServers: {} }` and nothing else, `rm` the file; else `atomicWriteJson`. Push `{ kind: "comments-dropped", scope, file: "mcp.json" }` when `hadComments` and the file was rewritten (the notice type already admits `file: "mcp-adapter.json" | "mcp.json"`, notification-types.ts:1403-1407 [VERIFIED]).

Note: Phase 1's sweep deliberately does not read `mcp.json` ("The legacy mcp.json is not read", `bridges/mcp/unstage.ts`).

### Pattern 3: Pre-0.10 agent marker (RST-05)

[VERIFIED: `bridges/agents/marker.ts:24, 32, 40, 54-85` read this session; `git show v0.9.0:.../bridges/agents/marker.ts`]
- Current: `const GENERATED_AGENT_PREFIX = "pi-claude-marketplace-";` (not exported), `export const GENERATED_AGENT_MARKER = "generatedBy: pi-claude-marketplace";`, `const GENERATED_AGENT_MARKER_LEGACY = "generated by pi-claude-marketplace";` (not exported). `isOwnedAgentFile` accepts either marker today.
- v0.9.0 wrote the marker `"generated by pi-claude-marketplace"` inside an HTML-comment block after the closing `---` ("Emitted by frontmatter.ts inside an HTML-comment block after the closing `---`"), with the same prefix `"pi-claude-marketplace-"`.
- Reset rule: `isPreTenAgentFile(targetPath): Promise<boolean>` = basename starts with the prefix AND the UTF-8 text `includes("generated by pi-claude-marketplace")`; ENOENT → false. The sweep's agent predicate becomes `(await isOwnedAgentFile(t)).ok || (await isPreTenAgentFile(t))`. The marker string is a reset-owned literal (Phase 5 deletes the bridge's legacy constant); the prefix is the exported current constant.
- `test/architecture/markers-snapshot.test.ts` pins marker bytes; exporting the prefix changes no bytes.

### Pattern 4: Former saved workflows (RST-05)

[VERIFIED: `persistence/locations.ts:295-306, 485-500`; `bridges/workflows/unstage.ts:95-135`]
- `formerWorkflowsSavedDir` = `undefined` for user scope, else `path.join(engineHomeDir, "projects", workflowProjectKey(cwd), "saved")`; `engineHomeDir = workflowHomeDir()` = `<agentDir>/workflows` when `PI_CODING_AGENT_DIR` is set, else `~/.pi/workflows` (platform/workflow-home.ts:34-42).
- `formerWorkflowArtifactPath(name)`: `assertSafeName(name, …)`, `path.join(formerWorkflowsSavedDir, \`${name}.json\`)`, `assertPathInside(engineHomeDir, candidate, …)`; `undefined` for user scope.
- Names live in each plugin record's `resources.workflows` (schemaVersion 3, from 0.20.0). 0.20.0 and 0.21.x saved project workflows in the former directory; D-LOC-01 (0.22.0) moved them in-project [VERIFIED: commit history read this session].
- Reset rule: `removeFormerWorkflows(locations, names): Promise<RemovalFailure | undefined>`: no names → `undefined` without touching the directory; for each name, `formerWorkflowArtifactPath(name)`, `unlink` with ENOENT tolerated. A containment refusal (`PathContainmentError`, `SymlinkRefusedError`) becomes the step's `RemovalFailure` with `basename: name`.
- Overlap: `unstagePluginWorkflows` already unlinks the former copy of each name it is given. Running both is harmless (ENOENT tolerated) and lets a later phase drop the bridge's former-copy arm without touching reset. Keep the reset-owned step.

### Pattern 5: Sweep seams (exact)

Current signatures [VERIFIED: `orchestrators/reset/sweep.ts:54-128`, `sweep-removals.ts:40-56`, `reset.ts:113-190, 260-271`]:
- `export async function sweepScope(locations: ScopedLocations, options: { readonly keepData: boolean; readonly outcomes: PerEntryOutcome[]; readonly mcpConfigNotices: McpConfigNotice[] }): Promise<ExtensionState | undefined>`
- `sweepLocked(locations, options, assertLockHeld)` begins with `const state = await loadState(locations.extensionRoot, { persistMigration: false });` and the `MISSING_CONFIG_REMEDY` refusal at lines 89-99.
- `removeRecordedWorkflows(locations: ScopedLocations, state: ExtensionState)`.
- `reset.ts` reads from the swept state only `Object.entries(swept.marketplaces)`, `record.plugins`, and `pluginRecord.version` (lines 120-130, 158-162, 174).
- `createResetScopes` composition declares `sweepScope: (...) => Promise<ExtensionState | undefined>` (reset.ts:264-271). `index.ts:163-171` passes the real `sweepScope`, so its type flows from sweep.ts; `index.ts` likely needs no edit.

Wiring changes (prescriptive):
1. `sweepScope` returns `Promise<EarlierStateView | undefined>` (the reader's view type, exported from `legacy/earlier-state.ts`), `emptyState()` returns an empty view.
2. `sweepLocked`: replace `loadState` with `readEarlierState(locations.stateJsonPath)` (undefined → empty view); delete `MISSING_CONFIG_REMEDY` and its branch; insert the legacy `mcp.json` read, then the config write (only when `config.base.status === "absent"`, the view holds at least one marketplace, and `config.local.status !== "invalid"`), push the row, and re-read the merged config before `configStopsReadPass`. Keep cognitive complexity ≤ 15 by moving the write into a helper (e.g. `writeConfigFromState(locations, view, config, outcomes)`).
3. Steps array grows to seven, in the order of the diagram.
4. `removeRecordedWorkflows(locations, names: readonly string[])`; the view supplies deduplicated names.
5. `reset.ts`: change the three helper parameter types and the composition type from `ExtensionState` to the view; `pushRemovedRows` spreads `...(version === undefined ? {} : { version })` (`PluginUninstalledOutcome.version` is optional; `exactOptionalPropertyTypes`).

### Anti-Patterns to Avoid
- **Importing a doomed module from reset:** `persistence/migrate.ts`, `migrate-config.ts`, `bridges/mcp/legacy.ts`, `bridges/agents/legacy-grant-form.ts`, `orchestrators/reconcile/mcp-migration.ts` are banned by the locked decision even as type imports.
- **Keeping `loadState` in the sweep:** after Phase 3 it refuses every scope an earlier release wrote, including 0.23.0 scopes that already have a config.
- **Writing the config before validating `mcp.json`:** a refusal on `mcp.json` would then leave a written config. Read every legacy file before the write.
- **Dropping one bad marketplace:** locked fail-closed: one bad entry refuses the scope.
- **Touching the former directory with no recorded names:** it is shared with the user's own workflows.
- **Object spread or index assignment with names from the file:** use `Object.fromEntries` / `ownValue`, never `obj[name] = …` on a `{}` (a `__proto__` name).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| JSONC parsing of `mcp.json` | strip-comments + `JSON.parse` | `readMcpConfigDoc(path, PI_MCP_SERVER_KEYS)` | BOM, comments, trailing commas, blank file, typed defects already handled |
| Marker recognition | own `_piClaudeMarketplace` walk | `markerOwnerOf` | Same predicate the extension uses; owns `Object.hasOwn` checks |
| Atomic writes | `writeFile` + rename | `saveConfig` (config), `atomicWriteJson` (`mcp.json`) | NFR-1; the rule pack bans `write-file-atomic` elsewhere |
| Config schema check | manual checks of the projected object | `saveConfig` validates `CONFIG_SCHEMA` | Rejects a bad in-memory projection before writing |
| Former-dir path and containment | own `path.join` + key hash | `locations.formerWorkflowArtifactPath(name)` | Reimplementing `workflowProjectKey` duplicates `domain/workflow-project-key.ts` (dupes risk) and its two ordering traps |
| Failure row | new row builder | `failureRow` in `sweep.ts` + `classifyReadPassThrow` | Redacts absolute paths; same grammar as Phase 1 refusals |
| Lock | new lock | `withExistingScopeLock` + `assertLockHeld` | Already wraps `sweepLocked` |

**Key insight:** the "legacy knowledge" to fence is the *recognition rules* (which bytes mean "ours", which record fields mean what). Parsing, writing, containment and rendering are current infrastructure that stays.

## Runtime State Inventory

| Category | Items Found | Action Required |
|----------|-------------|-----------------|
| Stored data | `<scopeRoot>/pi-claude-marketplace/state.json` of schemaVersion absent/1/2/3; `<scopeRoot>/mcp.json` marked entries (0.1–0.19); `<scopeRoot>/agents/pi-claude-marketplace-*.md` with the pre-0.10 marker (≤ 0.9.x); `<agentDir or ~/.pi>/workflows/projects/<key>/saved/<name>.json` envelopes (0.20.0–0.21.x project scope) | Code: reset reads, writes config, removes. No data migration step outside reset. |
| Live service config | None: the extension has no external service config. Pi's built-in MCP registrations are resynced by Phase 1's `resyncBuiltin` after the sweep. | None |
| OS-registered state | None — the extension registers nothing with the OS. | None |
| Secrets/env vars | `PI_CODING_AGENT_DIR` decides `workflowHomeDir()` and so the former directory; no names change. | None |
| Build artifacts | None — no build step; no package rename. | None |

## Common Pitfalls

### Pitfall 1: The `mcp.json` scenario passes without the change
**What goes wrong:** A scenario with marked `mcp.json` entries of a plugin the config declares passes even before RST-05 lands, because the rebuild's install path removes that plugin's legacy entries (AMIG-02) and the rebuild's read pass moves recorded owners (AMIG-01).
**How to avoid:** Put in `mcp.json` the marked entries of a plugin the config does **not** declare (e.g. publish `alpha` and never declare it), beside a user server; assert the marked entry is gone and the user entry stays. The step `the mcp.json file of the {word} scope holds the servers of the plugin {string} as release 0.19.2 wrote them, beside the user's own server {string}` exists (`features/step_definitions/mcp-configuration.steps.ts`).
**Warning signs:** the scenario is green on the wave-1 tree.

### Pitfall 2: Project-scope `mcp.json` in cucumber
**What goes wrong:** A project `.pi/mcp.json` can make the shared Pi treat the project as untrusted (Pi keys trust by the project's realpath, `features/support/world.ts:1331-1336`), changing unrelated output.
**How to avoid:** Use the user scope for the `mcp.json` scenario, or follow the existing legacy-move scenarios' pattern for project scope.

### Pitfall 3: `the files of the project scope are unchanged` misses the former directory
**What goes wrong:** That step snapshots `scopeRoot`; the former directory is under `<agentDir>/workflows/projects/…`, outside it.
**How to avoid:** Assert the former envelope explicitly (new Then step), and assert a user's own file in the same directory survives.

### Pitfall 4: The former-directory key in a step
**What goes wrong:** A features/lib writer must compute the engine's project key (`<slug>-<sha256(resolve(cwd)).slice(0,12)>`, `domain/workflow-project-key.ts:11-24`) without importing the product (D-BG-13), and must hash the same path Pi's `cwd` resolves to (the sandbox `cwd`; whether Pi passes a realpath is [ASSUMED]).
**How to avoid:** Write the key function compactly in a new features/lib helper; a wrong key makes the removal assertion fail loudly (the file stays), never pass silently. If `fallow dupes` groups it with `domain/workflow-project-key.ts`, add the reviewed inline marker.

### Pitfall 5: Fallow dupes between reset/legacy and the modules later phases delete
**What goes wrong:** `production.dupes` is false, so `fallow dupes` scans `extensions`, `test`, and `features`; copy loops over `mcpServers` (`legacy.ts` `withoutServers`/`without`), ENOENT-tolerant readers, and the projection loop of `migrate-config.ts` are the likely clone partners.
**How to avoid:** Write each module for its narrow need (one filter with `Object.fromEntries`, not a copy loop with `safeSet`); run `npx fallow dupes` in every wave-1 plan. If a group remains, add `// fallow-ignore-next-line code-duplication -- <reason>` and record in STATE.md which phase deletes the partner (Phase 4 for `migrate-config.ts`/`legacy.ts`, Phase 5 for `marker.ts`'s legacy constant).

### Pitfall 6: Wave-1 files unreachable from the entry
**What goes wrong:** `fallow dead-code` (entry `index.ts`) reports each new legacy file as unused until wiring, and may report `GENERATED_AGENT_PREFIX` as an unused export.
**How to avoid:** Phase 1 precedent: each wave-1 file starts with `// fallow-ignore-file unused-file -- consumed once the reset sweep calls it (RST-05/RST-06)`; the wiring plan removes every such marker (fallow reports them stale once consumed). If the export is flagged, a temporary `// fallow-ignore-next-line unused-export -- …` marker, also removed by the wiring plan [ASSUMED: whether fallow counts an import from an unreachable file].

### Pitfall 7: Complexity in `sweepLocked`
**What goes wrong:** Adding three branches and two steps pushes `sweepLocked` past ESLint's 15 or fallow's own cognitive 15.
**How to avoid:** Extract `readLegacyLeftovers`, `writeConfigFromState`, and `sweepSteps(…)` helpers; keep the loop as is.

### Pitfall 8: Scenarios that assert the old behavior
**What goes wrong:** `features/plugin/reset-recovery.feature` scenarios "Reset refuses a scope whose state records plugins while its base config is missing, and changes nothing" (line 57) and "Apply after a reset refused for a missing config lets the next reset complete" (line 77), and the unit test "D-NBC-05: records with no claude-plugins.json refuse the scope, name apply, and create no config" in `test/orchestrators/reset/sweep.test.ts`, fail at the wave-2 merge gate.
**How to avoid:** The wiring plan owns `reset-recovery.feature` and replaces both scenarios with RST-06 behavior (config written + rebuild) and an unreadable-state refusal; it also updates the cause chain of "Reset refuses a scope whose installation record this release cannot read" (line 15) if the reader's message differs from `state.json at state.json has an unsupported schema version`.

### Pitfall 9: The written config stays after a later failure
**What goes wrong:** A test expects "changes nothing" after a sweep failure that happened after the write.
**How to avoid:** Only reader and legacy-file *read* failures promise "nothing changed". After the write, a failure leaves `claude-plugins.json` (locked). Unit-test both sides.

## Code Examples

### Tolerant source text (sketch)
```ts
// Source: spec persistence/migrate-config.ts:163-167; reset is fail-closed (CONTEXT).
function sourceText(source: unknown): string | undefined {
  if (typeof source === "string") {
    return source;
  }

  return isPlainObject(source) && typeof source.raw === "string" ? source.raw : undefined;
}
```

### Legacy mcp.json filter (sketch)
```ts
// Source: recognition from bridges/mcp/marker.ts markerOwnerOf; layout is reset's own.
const kept = Object.fromEntries(
  Object.entries(servers).filter(([, entry]) => markerOwnerOf(entry) === undefined),
);
```

### Pre-0.10 agent check (sketch)
```ts
const PRE_TEN_AGENT_MARKER = "generated by pi-claude-marketplace";

export async function isPreTenAgentFile(targetPath: string): Promise<boolean> {
  if (!path.basename(targetPath).startsWith(GENERATED_AGENT_PREFIX)) {
    return false;
  }

  try {
    return (await readFile(targetPath, "utf8")).includes(PRE_TEN_AGENT_MARKER);
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return false;
    }

    throw error;
  }
}
```

## The "config written" row

No outcome kind or status means "config written" today; MIG-01 writes silently (`read-pass.ts:318`). Recommendation [ASSUMED design, planner may choose another]: add `ConfigWrittenOutcome { kind: "config-written"; scope: Scope; basename: string }` to `PerEntryOutcome` (`apply-outcomes.ts:757-777`), rendered like the file-subject rows of `invalid-block` (subject `claude-plugins.json`) with status `added` and no reason. Compile-forced touchpoints: `apply-outcomes.ts` (interface + union), `reconcile/notify.ts` (`applyMarketplaceOutcomeToBlock` switch ~1228, the subject record ~1599-1612, `outcomeSubject` ~1655, the basename branch ~1713), `reconcile/apply.ts` (`carriedOutcomeNotices` ~2701), and whatever `pending.ts` switch handles all kinds. Decide whether the row counts in "tally success count" (it shifts every RST-06 scenario's tally). Keeping this in its own wave-1 plan keeps the big `notify.ts` edit away from the legacy plans.

## Plan Decomposition (file ownership)

| Plan | Wave | Owns (create/modify) | Depends on |
|------|------|----------------------|------------|
| 02-01 tolerant state reader | 1 | `orchestrators/reset/legacy/earlier-state.ts`, `test/orchestrators/reset/legacy/earlier-state.test.ts` | — |
| 02-02 legacy mcp.json | 1 | `orchestrators/reset/legacy/mcp-json.ts`, its test | — |
| 02-03 pre-0.10 agent marker | 1 | `orchestrators/reset/legacy/agent-marker.ts`, its test, `bridges/agents/marker.ts` (export `GENERATED_AGENT_PREFIX` only) | — |
| 02-04 former workflows | 1 | `orchestrators/reset/legacy/former-workflows.ts`, its test | `RemovalFailure` type from `sweep-removals.ts` (read-only) |
| 02-05 config-written row | 1 | `reconcile/apply-outcomes.ts`, `reconcile/notify.ts`, `reconcile/apply.ts`, `reconcile/pending.ts` if needed, their tests | — |
| 02-06 wiring | 2 | `reset/sweep.ts`, `reset/sweep-removals.ts`, `reset/reset.ts`, their tests, removal of every wave-1 fallow marker, `features/plugin/reset-recovery.feature` | 02-01..05 |
| 02-07 scenarios | 3 | new `features/plugin/reset-earlier-releases.feature` [ASSUMED name], `features/step_definitions/plugin/reset.steps.ts`, `features/lib/earlier-version-state.ts` (0.23.0 shape), new features/lib helper for the former directory and pre-0.10 orphan if needed | 02-06 |

The wave-1 plans touch disjoint files; `npm run check` stays green after each because unreachable files carry the unused-file marker and their paired tests give 100% direct coverage.

## Existing Cucumber Steps for Fixtures

[VERIFIED: grep of `features/step_definitions` this session; files named]
- `the installation record of the {word} scope is rewritten as release {string} wrote it` — releases `0.4.3`, `0.6.0`, `0.19.2` (`features/lib/earlier-version-state.ts:178-231`, `rewriteStateAsRelease` at 333). `0.4.3` also deletes both config files. Add a `0.23.0` shape: `schemaVersion: 3`, file optional `lastReconciledExtensionVersion`, marketplace optional `lastUpdatedAt`, `lastSuccessfulManifest`, plugin required `+ enabled, provenance`, plugin optional `resolvedSha, resolvedVersion, hookEntries, dependencyDisabled, mcpServerConfigs, mcpBundle, compatibilityBasis`, resources `+ hooks, workflows`. Only path sources are written.
- `the installation record of the {word} scope is rewritten with a schema version this release does not read` (writes 3+1).
- `the {word} scope holds what release 0.4.3 left: its installation record and no config`.
- `the user has deleted the config files of the {word} scope` (config.steps.ts).
- `the mcp.json file of the {word} scope holds the servers of the plugin {string} as release 0.19.2 wrote them, beside the user's own server {string}` (mcp-configuration.steps.ts); `the mcp.json file of the {word} scope holds this text, as release 0.19.2 wrote it:` (mcp-server/legacy-move.steps.ts; entries must match the plugin root); `the mcp configuration file {string} of the {word} scope holds this text:`.
- `the agents directory of the {word} scope holds the file {string} with the text {string}` — enough for a pre-0.10 orphan (`<!-- generated by pi-claude-marketplace -->` on one line); `the agents folder of the {word} scope holds the file {string} as an earlier release wrote it, with this text:` (agent/listing.steps.ts, replaces a staged file); `the agents directory of the {word} scope holds these files:`.
- `the files of the {word} scope are remembered` / `… are unchanged`; `the installation record bytes of the {word} scope are remembered` / `… unchanged`.
- `the {string} file of the {word} scope holds this text:` / `declares these plugins:` / `declares these marketplaces:` / `does not exist`; `the installation record of the {word} scope holds these plugins:` / `holds no plugins`.
- `reset.steps.ts`: shared data file before the reset, extension folder leftover, `the user has saved the workflow file {string} with the text {string} in the project before the reset`.
- **Missing:** a step that writes an envelope (and a user's own file) in the former saved directory, and a Then step that checks it. These go in `features/step_definitions/plugin/reset.steps.ts`, with step text naming the reset.

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Reset refuses with `MISSING_CONFIG_REMEDY` | Reset writes the config from state, then rebuilds | This phase | Two recovery scenarios and one unit test are replaced |
| Sweep reads with `loadState` | Sweep reads with reset's tolerant reader | This phase | Phase 3 can make `loadState` refuse old versions |
| Pre-0.10 marker and former-dir unlink live in bridges | Reset owns copies | This phase | Phases 5–6 delete the bridge arms |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Reset keeps D-BG-802 (omit dependency-installed plugins), D-BG-803 (held → `{}`), FIX-02 (skip local-declared keys), the local-invalid decline, and the empty-projection no-write | Pattern 1 | Written config differs from MIG-01; dependency plugins become explicit declarations |
| A2 | Names failing `assertSafeName` or plugin names with `@` refuse the scope | Pattern 1 | Old scopes with odd names cannot be rescued |
| A3 | `marketplaces` absent reads as empty; `plugins` absent reads as none | Pattern 1 | Minor; a refusal would be stricter |
| A4 | A top-level non-object `mcp.json` is "no document" (not a refusal), as legacy.ts does | Pattern 2 | Slight divergence from "cannot be parsed refuses" |
| A5 | New outcome kind `config-written` with status `added`; tally effect undecided | Config-written row | Wording/grammar rework; tally numbers in scenarios |
| A6 | File names under `reset/legacy/` and the new feature file name | Structure | Cosmetic |
| A7 | Fallow may report `GENERATED_AGENT_PREFIX` as unused in wave 1 | Pitfall 6 | A temporary marker is needed or not |
| A8 | Pi's project cwd in the sandbox hashes to the key the step computes | Pitfall 4 | Former-dir scenario fails loudly until fixed |
| A9 | `index.ts` needs no edit (types flow from `sweepScope`) | Pattern 5 | One-line edit |

## Open Questions

1. **Does "exactly four things" exclude D-BG-802/803, FIX-02, and the empty/local-invalid declines?**
   - Known: CONTEXT says source text "follows today's state-to-config projection rules of `migrate-config.ts`, re-implemented"; those rules include all five behaviors.
   - Unclear: whether `provenance`/`dependencyDisabled` count as extra fields read.
   - Recommendation: keep them (A1); they decide only *which* entries appear, not extra fields in the config. Confirm at plan check.
2. **Pre-hosted url sources ending in `.json`.**
   - Known: verbatim `raw` makes today's parser read it as a hosted catalog (same as MIG-01).
   - Recommendation: write verbatim (matches the locked "re-implement MIG-01 rules"); add no scenario. If the user wants these rescued as git sources, that needs a source spelling the current parser maps to git, which is a new decision.
3. **Unknown `schemaVersion` remedy text.** Today's cause is `state.json at state.json has an unsupported schema version` (redacted). Recommendation: keep that sentence and append the CONTEXT remedy (write `claude-plugins.json` by hand, or move `state.json` aside), and update the line-15 scenario. Exact wording is Claude's discretion.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | all tests | ✓ | v26.14.0 (engines allow ≥ 26) | — |
| git | `git show` of tags for fixture checks | ✓ | 2.56.1 | — |
| node_modules (fallow, cucumber-js, typescript) | gates | ✓ | lockfile pins | — |
| Optional peers for cucumber | `npm run test:cucumber` | installed by `scripts/install-test-peers.mjs` | — | — |

**Missing dependencies with no fallback:** none.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | `node:test` (unit), `@cucumber/cucumber` (behavioral, profiles `adapter` and `builtin`) |
| Config file | `package.json` scripts, `scripts/isolated-pi-home.mjs`, `scripts/cucumber.mjs`, `cucumber` profiles |
| Quick run command | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/reset/legacy/<file>.test.ts` |
| Direct coverage of one pair | `npm run test:coverage:direct -- test/orchestrators/reset/legacy/<file>.test.ts` [ASSUMED arg form; check `scripts/test-coverage-direct.mjs`] |
| One scenario | `node scripts/cucumber.mjs --profile adapter --name '<scenario title>'` |
| Full suite command | `npm run check` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| RST-06 | reader accepts v1/v2/v3/absent, projects source text, enabled, workflows; refuses each defect | unit | `node --import … --test test/orchestrators/reset/legacy/earlier-state.test.ts` | ❌ Wave 0 (02-01) |
| RST-05 | legacy `mcp.json`: marked removed, user entries equal, other keys kept, file deleted when empty, invalid refuses, comments notice | unit | `… test/orchestrators/reset/legacy/mcp-json.test.ts` | ❌ (02-02) |
| RST-05 | pre-0.10 agent check: prefix + marker true; prefix only, marker only, ENOENT false | unit | `… agent-marker.test.ts` | ❌ (02-03) |
| RST-05 | former workflows: names removed, others kept, no names touches nothing, user scope no-op, containment refusal | unit | `… former-workflows.test.ts` | ❌ (02-04) |
| RST-06 | config-written row renders | unit | `… test/orchestrators/reconcile/notify.test.ts` (existing file) | ✅ extend (02-05) |
| RST-05/06 | sweep order, write before sweep, refusal changes nothing, config stays after later failure | unit | `… test/orchestrators/reset/sweep.test.ts`, `sweep-removals.test.ts`, `reset.test.ts` | ✅ extend (02-06) |
| RST-06 | missing config → config written + rebuild; unreadable state → refusal, files unchanged, no config | cucumber | `node scripts/cucumber.mjs --profile adapter --name 'Reset …'` | ✅ edit `reset-recovery.feature` (02-06) |
| RST-05 | undeclared plugin's marked `mcp.json` entries removed, user server kept; pre-0.10 orphan removed, user agent kept; former-dir envelope removed, user file kept | cucumber | same | ❌ new feature (02-07) |
| SC4 | 0.23.0-shaped scope with every leftover equals a fresh install after one reset | cucumber | same | ❌ new feature (02-07) |

### Sampling Rate
- **Per task commit:** the paired unit test file plus `npx fallow dupes` and `npx eslint <files>`; the hook runs `npm run check:commit`.
- **Per wave merge:** `npm run check`.
- **Phase gate:** `npm run check` green before `/gsd-verify-work`.

### Wave 0 Gaps
- [ ] `test/orchestrators/reset/legacy/` directory and four test files (created by plans 02-01..02-04 with their sources).
- [ ] 0.23.0 entry in `features/lib/earlier-version-state.ts` and a former-directory writer (02-07).
- Framework install: none.

## Security Domain

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | — |
| V3 Session Management | no | — |
| V4 Access Control | no | — |
| V5 Input Validation | yes | Hand-checked walk of untrusted JSON (`isPlainObject`, `Object.hasOwn`, `ownValue`), `assertSafeName`, `CONFIG_SCHEMA` via `saveConfig` |
| V6 Cryptography | no | — |
| V12 Files and Resources | yes | `assertPathInside` (via `saveConfig`, `formerWorkflowArtifactPath`), symlink refusal, `isFile()` filter for agents, atomic writes |

### Known Threat Patterns
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Crafted `state.json` names (`../x`, `__proto__`) steering deletions or config keys | Tampering / Elevation | `assertSafeName` on every name; `Object.fromEntries`/`ownValue`; containment of every path |
| Symlink planted at a former-dir workflow name | Tampering | `formerWorkflowArtifactPath` containment + symlink refusal → scope refuses at that step |
| Deleting a user's own `mcp.json` entry or agent file | Tampering | Remove only marked entries; agents need prefix AND marker |
| Corrupt state silently rebuilt into a smaller config | Repudiation / integrity | Fail closed on any defect; whole scope refuses |
| Absolute paths in refusal text | Information disclosure | `failureRow` runs `redactAbsolutePaths` |

## Sources

### Primary (HIGH confidence, read this session)
- `extensions/pi-claude-marketplace/orchestrators/reset/{sweep,sweep-removals,reset}.ts`
- `extensions/pi-claude-marketplace/persistence/{migrate-config,state-io,config-io,config-merge,locations}.ts`
- `extensions/pi-claude-marketplace/bridges/mcp/{legacy,marker,adapter-doc,unstage}.ts`, `bridges/agents/marker.ts`, `bridges/workflows/unstage.ts`
- `extensions/pi-claude-marketplace/orchestrators/reconcile/{apply-outcomes,notify,read-pass}.ts`, `shared/notification-types.ts`
- `git show` at `v0.1.0`, `v0.9.0`, `v0.19.2`, `v0.23.0` for state, agent marker, and `mcp.json` shapes
- `features/plugin/reset*.feature`, `features/step_definitions/**`, `features/lib/earlier-version-state.ts`, `features/support/world.ts`
- `.planning/phases/02-reset-for-earlier-releases/02-CONTEXT.md`, `.planning/ROADMAP.md`, `.planning/REQUIREMENTS.md`, Phase 1 context and summaries

### Secondary / Tertiary
- None: no external sources were needed (in-repo phase).

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — no new packages; every module named was read.
- Architecture: HIGH for seams; MEDIUM for the config-written row design.
- Pitfalls: HIGH — each traced to code (AMIG-02 install path, scope snapshot step, dupes scope).

**Research date:** 2026-12-05
**Valid until:** until Phase 3 starts (it changes `loadState` and the schema version the reader must accept).
