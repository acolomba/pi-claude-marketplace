# Phase 6: Legacy Fence - Context

**Gathered:** 2026-12-06
**Status:** Ready for planning

<domain>
## Phase Boundary

The smaller legacy branches leave the code (RMV-06), a lint rule that `npm run check` runs keeps every legacy name and path inside `extensions/pi-claude-marketplace/orchestrators/reset/legacy/` and the tests this context permits (RMV-07), and the tree holds no unit test, integration test, or feature file for removed behavior, with the Phase 2 reset scenarios for a 0.23.0 scope still green (RMV-08).

RMV-06's branches: `sha-<12>` versions (`domain/version.ts` `LEGACY_SHA_VERSION_RE` and its readers), string sources and pre-hosted url sources in state (`persistence/state-io.ts` `revalidateStoredStringSource` and the pre-hosted arm), the legacy clone-URL lookup (`orchestrators/marketplace/clone-swap.ts` `legacyCloneUrl`), the numbers-only marker defaults (`bridges/mcp/marker.ts`, D-PG9-03), the guard for unescaped entries, the missing-baseline fallback in `marketplace update` (`orchestrators/marketplace/update.ts` `manifestContentKey` for a record without a saved baseline), and the kill path for children an earlier release spawned (`bridges/hooks/async-rewake/registry.ts` `killOrphanGroup`'s single-pid fallback). The planner's first task re-inventories each with grep, because the names above come from the 2026-12-05 inventory and Phases 3 to 5 have moved code since.

Requirements: RMV-06, RMV-07, RMV-08. Every scope that reaches this code is generation 4 (Phase 3), so a branch that only an earlier release's file can reach is dead and goes.

</domain>

<decisions>
## Implementation Decisions

### Branches beyond RMV-06's list
- The former saved-workflow directory (D-LOC-01) is legacy too: `bridges/workflows/stage.ts` `removeFormerPreviousTargets` and the former-path removal in `bridges/workflows/unstage.ts` go, and `formerWorkflowsSavedDir` / `formerWorkflowArtifactPath` move out of `persistence/locations.ts` into `orchestrators/reset/legacy/former-workflows.ts`, which composes the path itself and keeps its NFR-10 checks through `shared/path-safety.ts`. Without this the fence would have to exempt the locations bundle. — **Reversibility:** reversible.
- The pre-GV-01 reading of a record's `version` when `resolvedVersion` is absent goes with the `sha-<12>` versions, and the marketplace record's saved baseline becomes required if every current `marketplace add` and `update` writes it; the record shape stays `schemaVersion: 4`, because no release ships between Phase 3 and this phase. If a current writer can leave the baseline absent (a first refresh that fails), the fallback is not legacy and stays, and the planner records which case holds. — **Reversibility:** costly — a required field is part of generation 4.
- The numbers-only marker branch goes only after the planner confirms that `reset`'s sweep of `mcp-adapter.json` reads just the marker's owner (`plugin`, `marketplace`) from a 0.23.0 entry. If the sweep goes through the bridge's full marker parse, `reset/legacy/` gets its own owner-only read first, so a 0.23.0 scope still resets (SC 3). — **Reversibility:** reversible.
- The async-rewake orphan reap keeps only the process-group kill; a pid that leads no group is not killed. That also removes the risk of killing an unrelated process that reused the pid. The pid table's unknown-version fallback to `[]` (`async-rewake/pid-table.ts`) is not RMV-06: it reads a file under `data/_shared/` that `reset` keeps (D-NBC-02), and an unknown table safely kills nothing. It stays. — **Reversibility:** reversible.

### The fence's form (RMV-07)
- A local ESLint rule, `local/no-legacy-name`, added to `LOCAL_PLUGIN` in `eslint.config.js` beside `local/no-github-literal`, not a fallow rule pack: a rule pack's `banned-import` matches raw specifiers and `banned-call` sees call sites only, so neither can ban an identifier, a type name, or a string. A rule with its own name also avoids the flat-config trap where a later `no-restricted-syntax` block replaces an earlier one's selectors, and a directive that names it cannot mute the NFR-5 or JOUT-01 selectors. `npm run lint` runs it with `--max-warnings 0`. — **Reversibility:** reversible — the rule is one config block; its list is the contract.
- What it reports: an `Identifier` / `PrivateIdentifier` whose name is on the closed name list; a string `Literal` or `TemplateElement` (cooked) that contains a listed text; and the source of an import, re-export, `import()` expression, or `import("x").T` type reference that matches a listed module path. Comments are not AST nodes and are not checked (the comment sweep below covers them).
- Where it runs: `extensions/**/*.ts`, `test/**/*.ts`, `features/**/*.ts`, and `scripts/**/*.mjs`. It is turned **off** (not ignored) for `extensions/pi-claude-marketplace/orchestrators/reset/legacy/**` and for an exact list of permitted test and harness files, so a directive that names the rule still resolves there (the `no-github-literal` precedent). Exemptions live only in that config list: no inline `eslint-disable` of the fence anywhere (review rule, stated in the rule's message). — **Reversibility:** reversible.
- The closed lists, seeded here and finalized by the planner after the RMV-06 inventory (every entry is a name a removed module exported or a text only `reset/legacy/` may hold):
  - Names: `migrateFirstRunConfig`, `buildConfigFromState`, `migrateLegacyMarketplaceRecords`, `persistMigration`, `persistMigratedState`, `migrateLegacyMcpEntries`, `readLegacyMcpOwners`, `removeLegacyMcpEntries`, `removeProjectDisableStubs`, `notifyMcpMigration`, `readLegacyServers`, `LegacyServersSource`, `legacyServersSourceFor`, `deriveLegacyGrantForms`, `GENERATED_AGENT_MARKER_LEGACY`, `legacyAliases`, `formerWorkflowsSavedDir`, `formerWorkflowArtifactPath`, `legacyCloneUrl`, `LEGACY_SHA_VERSION_RE`, `revalidateStoredStringSource`, plus the RMV-06 identifiers the inventory finds.
  - Texts: the pre-0.10 agent marker `generated by pi-claude-marketplace`, the `mcp-migration` notification kind, and the former saved-workflow directory's path segment.
  - Module paths: `persistence/migrate`, `persistence/migrate-config`, `orchestrators/reconcile/mcp-migration`, `bridges/mcp/legacy`, `bridges/agents/legacy-grant-form`.
  - Not listed, because current code uses them for current files: `mcpJsonPath` and `mcp.json` (info's read of Pi's own `mcp.json`, BLT-04/05), the `_piClaudeMarketplace` marker key (current `mcp-adapter.json` entries), and the word `legacy` itself.
- Permitted files: the four `test/orchestrators/reset/legacy/*.test.ts` pairs; `test/orchestrators/reset/{sweep,sweep-removals,reset}.test.ts` only if they seed a legacy fixture inline; `features/lib/earlier-version-state.ts`; and the step files of `features/plugin/reset-earlier-releases.feature`, `reset-upgrade.feature`, and the Phase 3 generation scenarios. The planner lists each by exact path, and each entry carries a one-line reason. — **Reversibility:** reversible.
- Feature files (`.feature` Gherkin) are not ESLint input. Scenario text can legitimately say `mcp.json` (reset scenarios), so no permanent gate scans it; the RMV-08 final check below greps them once. — **Reversibility:** reversible.
- The run over the real tree is the fence's proof; no planted-violation test is committed (CONVENTIONS "A gate's run over the real tree is its only committed proof").

### The RMV-08 final check
- After the branches go: `npm run check` on the combined tree; a grep of `test/` and `features/` (Gherkin included) for each fence entry and for the removed requirement IDs (MIG-01, AMIG-01..04, MREC-02's legacy reader, P4-DC-06) outside the permitted files; and a grep of comments under `extensions/` for the same names, because the fence does not read comments and the comment policy forbids citing removed code. Each hit is removed or rewritten in this phase. — **Reversibility:** reversible.
- The Phase 2 scenarios for a scope 0.23.0 wrote (`reset-earlier-releases.feature`, `reset-upgrade.feature`) and the Phase 3 generation scenarios must pass unchanged in meaning.

### Decided autonomously
- [Tests] Q: "Behavioral coverage" → Selected: "No new scenario unless a removal changes what a user sees; each removed branch's unit tests and scenarios go with it; the reset scenarios for 0.23.0 scopes are the regression proof" — test-only. If a removal is user-visible (for example a message that no longer prints), a scenario that fails without the change ships with it (AGENTS.md Behavioral tests).
- [Layout] Q: "Where do the fence lists live?" → Selected: "Constants at the top of `eslint.config.js` beside `NETWORK_SEAM_NAMES`, each entry with its reason" — internal.

### Claude's Discretion
- The rule's message wording and how it builds its matchers.
- Plan decomposition: each RMV-06 branch is a disjoint file set and can be its own plan in one wave; the fence plan runs after them, because the fence fails while a listed name is still in use; the RMV-08 sweep is last.

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `eslint.config.js` `LOCAL_PLUGIN` (`local/no-github-literal`: Literal and TemplateElement visitors, turned off in its seam file) and the `NETWORK_SEAM_NAMES` selectors: the patterns the fence copies.
- `orchestrators/reset/legacy/{earlier-state,mcp-json,agent-marker,former-workflows}.ts`: the only home of legacy knowledge after this phase.
- `.planning/phases/03-generation-stamp/03-RESEARCH.md` "Features": the scenarios that keep earlier-release fixtures and why.

### Established Patterns
- Exact-path exemption lists in `eslint.config.js` (the type-only test owners list).
- Comments cite durable decision IDs, never removed code or GSD history.

### Integration Points
- `domain/version.ts`, `persistence/state-io.ts`, `persistence/locations.ts`, `orchestrators/marketplace/{clone-swap,update}.ts`, `bridges/mcp/marker.ts`, `bridges/workflows/{stage,unstage}.ts`, `bridges/hooks/async-rewake/registry.ts`, `orchestrators/reset/legacy/former-workflows.ts`, `orchestrators/reset/sweep.ts`.

</code_context>

<specifics>
## Specific Ideas

- Subagents that write tests must use a hermetic Pi home (`withHermeticHome` or a temp `PI_CODING_AGENT_DIR`); never touch the real `~/.pi/agent`.

</specifics>

<deferred>
## Deferred Ideas

- The notes-substring fallbacks in the update and reinstall messaging, and the flat marketplace shape `import` reads: out of scope for the milestone (REQUIREMENTS.md), not fenced.

</deferred>
