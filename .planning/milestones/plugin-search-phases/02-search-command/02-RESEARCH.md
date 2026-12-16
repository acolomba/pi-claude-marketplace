# Phase 2: Search Command - Research

**Researched:** 2026-12-14
**Domain:** In-repo TypeScript (Pi extension): a new read-only `/claude:plugin search` verb over the `list` row source, a new notification kind, and the command-surface gates
**Confidence:** HIGH (every claim below comes from a file read in this session, unless it is tagged `[ASSUMED]`)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

The run was autonomous. Each decision below that a reviewer may want to reverse has an entry in `.planning/DUBIOUS-CHOICES.md` (IDs `P2-DC-NN`).

#### Decision rows (written to `.planning/PROJECT.md` in this phase)
- **D-PS-02:** `search` is a Pi-side addition to Claude Code's command set. Evidence (Claude Code 2.1.346, docs read 2026-12-14): `claude plugin --help` and the `/plugin` subcommand table have no `search`. The only upstream text filter is in the `/plugin` panel: "you can type to search" on Discover, and "Type to filter by name or description" on Installed. The operator decided on 2026-12-13 to add a command and leave `browse` alone. The match fields (name and description) follow the documented upstream filter. Upstream's match rules and order are not documented and could not be read from the binary, so the rules below are this project's own.
- **D-PS-03:** `search` joins the NFR-5 list of commands that MUST NOT touch the network. The NFR-5 constraint text in `.planning/PROJECT.md` gains `search` and this ID. The AGENTS.md copy of the constraint changes in Phase 4 (SDOC-03).
- The marketplace schema upstream documents `tags` as "Free-form tags for search". This search does not read them: the operator limited the index to names and descriptions (SIDX-01). The D-PS-02 row says so (P2-DC-07).

#### Terms
- The handler splits the arguments with the existing `tokenizeArgs`, so `"code review" lint` gives the terms `code review` and `lint`. `parseArgs` takes `--scope` out, as for every command.
- A token that starts with `--` is a flag, quoted or not. This phase knows no flag but `--scope`, so it answers `Unknown flag: "<token>".`, as the other handlers do. Phase 3 adds the real flags (P2-DC-11).
- A search with no term is a usage error with the usage line. A term that is empty or holds only white space is a usage error, `Search term must not be empty.`, after the precedent `Marketplace name must not be empty.` of `list`. A term is otherwise used as typed, inner and outer spaces included.

#### The match (SRCH-02, SRCH-03)
- One rule for every term, quoted or not: the term matches a plugin when the lowercased term is a substring of the lowercased name or of the lowercased description. A plugin matches when every term matches. Lowercasing is `toLowerCase()`, the folding of the index contract; there is no Unicode normalization.
- The index only proposes candidates (Phase 1 contract: no false negatives). The search applies the rule above to each candidate's stored name and description, so the result does not depend on the index's word rules.
- An occurrence is a whole word when the character before it and the character after it are each the end of the text or a character that is neither a letter nor a digit (`\p{L}`, `\p{N}`). So `review` is a whole word in `code-review` and in `code_review`, and not in `reviewer`. A term counts as a whole-word match in a field when any of its occurrences there is a whole word (P2-DC-14).

#### The rank (RANK-01 to RANK-04)
- Each term has a best match class, in this order: whole word in the name, substring in the name, whole word in the description, substring in the description. A match in the name beats any match in the description (RANK-02 before RANK-03).
- A plugin's rank key is two numbers: how many terms have their best match in the name, then how many terms have a whole-word best match. More is better, the first number first. With one term this gives exactly the four classes above (P2-DC-02).
- Equal keys follow a fixed order: plugin name, then marketplace name, both through the comparison of `shared/compare-name-scope.ts` (case-insensitive), then scope with `project` before `user`, then the plugin name by code unit so the order is total. There is no boost for an exact or a shorter name (P2-DC-03).
- The match and the rank are pure functions of the terms and of a name and description. They live in one `domain/` module with its own test, and they need no row.

#### What is searched (SRCH-04, SRCH-05, SRCH-07, SRCH-08)
- The search consults the marketplace records that `list` consults for the same `--scope`: both scopes with no flag, with `list`'s fold of a project clone of a user marketplace, or one scope with the flag.
- **One row source for `list` and `search`.** The code of `orchestrators/plugin/list-flow.ts` that picks the records, loads a catalog softly (with the look-alike name check of D-PL5-28), applies the fold, puts an installed record before its catalog entry, and composes the rows through `composeInstalledListRow` and `availableRowMessage` is private today. This phase makes it take a selection of plugin names, and both commands call it. `search` does not copy it. The planner chooses the shape (a parameter, or an extracted module). `list`'s behavior, tests, and scenarios stay as they are (P2-DC-13).
- Per consulted marketplace the search: loads the catalog through that shared loader; when the catalog is good, opens the index with `searchIndexStore.open(locations, marketplace, manifestPath)`, asks for candidates, and checks and ranks them; then matches the installed records of the marketplace that the catalog does not declare, by name only, because a record holds no description (P2-DC-10). Only then does it compose rows, and only for the plugins that matched (SPD-01).
- Every consulted catalog is loaded through `list`'s loader, also when the index is already in memory, so the set of failed marketplaces is exactly `list`'s. The loader's process cache makes the second and later loads a `stat` (P2-DC-06).
- A row's scope is the plugin's scope for an installed plugin and the marketplace record's scope for any other row. There is one row per marketplace, scope, and name.
- A marketplace whose catalog cannot be read gives the row that `list` gives, `⊘ <marketplace> [<scope>] (failed)`, with error severity, and none of its plugins shows, installed ones included, as in `list` (BOUND-01). The other marketplaces still show their matches (SRCH-08, P2-DC-09).
- `(remote)` rows and the absence of network come from the reuse: the row functions read the disk only. The new orchestrator module stays out of `NETWORK_SEAMS` and names no git surface (BLOCK F).

#### Output (SROW-01 to SROW-04, SRCH-06)
- A new notification kind, `plugin-search`, carries a flat list. The cascade kind groups rows under marketplace headers and cannot hold one ranked order across marketplaces (P2-DC-01).
- Text row: `<glyph> <plugin>@<marketplace> [<scope>] v<version> (<status>) {<reasons>}`. It is `list`'s row with the name as `plugin@marketplace` and the scope bracket on every row, because no header names the scope (P2-DC-05). Glyph, status, version, and reasons are what `list` prints for the same plugin in the same scope. The search uses `list`'s row policies, so `{installs disabled}` shows on the same rows.
- The description shows as in `list`: on the next line, indented four spaces, cut at 66 characters in text mode, and whole in JSON (SROW-03, P2-DC-04).
- Order of the body: the plugin rows in rank order, then the failed marketplaces by name and scope, then the tally line.
- Tally: `Plugin search: <n> matched`, through the existing tally with the label `Plugin search` and the verb `matched`. With a failed marketplace it is `Plugin search: 1 failure, <n> matched`, under the summary line that `list` prints for a failed marketplace. A search never sets the `/reload` hint.
- A search with no match and no failed marketplace prints one info line and nothing else: `Plugin search: nothing matched.`, after `Apply: nothing to change.` (SRCH-06, P2-DC-08).
- JSON and RPC: one payload of kind `plugin-search` with `origin.commandId` `"plugin search"`, the plugin rows as an array in rank order, and the failed marketplaces. A row has the fields of a `list` row plus `marketplace` and an always-present `scope`; `name` is the bare plugin name and `id` is `<plugin>@<marketplace>`. The wire schema, the generated JSON schema file, and `docs/json-output.md` change with it, because their gates require it.

#### Command surface
- Route: `search` with command id `plugin search`, no alias. The generation gate covers it with no code change; its test list and the refusal scenario outline gain one entry each (SCMD-03).
- `/claude:plugin help` lists `search` from this phase on, with the usage line `search <term>... [--scope user|project]`: a command that works must not be hidden. Phase 3 extends the line with its flags and adds `help search` and the flag completions (P2-DC-12).
- A handler in `edge/handlers/plugin/search.ts`, an orchestrator module in `orchestrators/plugin/` (BLOCK F gates it from its first commit), and a `search.messaging.ts`. Free words after `search` complete to nothing today, which is right.

#### Behavioral tests
- `features/plugin/search.feature` (`Feature: Plugin search`). Each of these is a scenario that fails without the change: a match in the name and in the description, with case ignored; a substring inside a word; several terms as AND; a quoted phrase; the rank order (name before description, whole word before substring) and the tie order; rows from two marketplaces and both scopes in one list; an installed plugin among the matches with `list`'s status; an installed plugin that its catalog dropped, with `{not in manifest}`; a git-source plugin as `(remote)` with no request to the git host; a search with no match; an unreadable catalog beside a good one; `--scope`; the text form in Pi's terminal; the payload in Pi's JSON mode; the usage errors. The generation refusal is one more example row in `state-generation-refusal.feature`.
- These scenarios are also the committed proof that the index file format and MiniSearch load under real Pi (carried over from Phase 1).
- A fixture needs plugin descriptions. Extend the `offers these plugins:` table with an optional `description` column, or use the existing `publishes this manifest:` step; the planner chooses under the `cucumber` skill.

#### Decided autonomously
- [Kind] Q: "Reuse the cascade with one block per marketplace?" → Selected: "No, a new flat kind" — the operator asked for one ranked list across marketplaces, and blocks would regroup it.
- [Rank] Q: "Does a whole word in the description beat a substring in the name?" → Selected: "No" — the operator's order names the field first.
- [Failed catalog] Q: "Warning or error?" → Selected: "Error, as `list`" — the two commands must not disagree about the same marketplace.
- [Flags] Q: "Can a quoted term start with `--`?" → Selected: "No" — no handler can tell a quoted token from a bare one today, and a search for such a term is rare.
- [Docs] Q: "Which doc edits belong here?" → Selected: "Only those a gate forces" — Phase 4 owns the docs.

### Claude's Discretion
- Names of functions, types, and files, and how the shared row source is shaped, within the complexity ceilings and the fallow boundaries.
- The exact field layout of the `plugin-search` payload beyond the fields named above, and how the failed marketplaces are typed (the existing `MpFailed` shape is the first candidate).
- The rendering of a search with a failed marketplace and no match, as long as the failed row and an error severity show.
- Plan decomposition. The pure match and rank, the shared row source, the new kind (types, grammar, wire, schema), the orchestrator with the handler and the route, and the scenarios are the natural parts.

### Deferred Ideas (OUT OF SCOPE)
- Phase 3: the status filters, `--limit` and the cut-list wording, the measured time budget, `help search`, flag completions, and the cucumber scenarios for those. A filter needs a row's status before the cut, so Phase 3 decides how many rows to compose.
- Phase 4: `docs/output-catalog.md` with its catalog fixtures, README and its translations, CHANGELOG, AGENTS.md, and `.planning/codebase/`.
- Not planned: matching `tags`, `keywords`, `category`, or the marketplace name; a boost for an exact name; type-to-filter in `browse`; an LLM tool for search.
</user_constraints>

<phase_requirements>
## Phase Requirements

Requirement texts are quoted from `.planning/REQUIREMENTS.md:19-61` (read this session).

| ID | Description | Research Support |
|----|-------------|------------------|
| SRCH-02 | "A plugin matches when every term appears in its name or its description, ignoring case, as a whole word or as a substring." | Pure `domain/search-match.ts` (Pattern 2, Code Example 1). Re-check every index candidate; never trust the index alone (Pitfall 6). |
| SRCH-03 | "A quoted term matches a string with spaces as an exact phrase." | `tokenizeArgs` already keeps a quoted string as one token; the substring rule then matches the phrase. No extra phrase logic (Pattern 2). |
| SRCH-04 | "The search covers every marketplace catalog that the consulted scopes record and every installed plugin, merged by marketplace, scope, and name." | Reuse `loadPluginListPayload` with a new optional selector (Pattern 1). Its project loop, user loop, and orphan fold give the record set and the merge. |
| SRCH-05 | "An installed plugin that the catalog dropped still shows, with its `{not in manifest}` reason as in `list`." | The selector matches undeclared installed records by name only. `composeInstalledListRow` composes the `{not in manifest}` row unchanged (Pattern 1). |
| SRCH-06 | "A search with no match reports one info line and no rows." | The grammar's empty arm renders `${label}: nothing matched.`. Severity is info, and the resolved tally is absent (Pattern 3, Pitfall 9). |
| SRCH-07 | "`search` never touches the network. A git-source plugin with no clone shows as `(remote)`, as in `list`." | The row functions are reused unchanged. The new orchestrator stays out of `NETWORK_SEAMS` (BLOCK F default-deny). A scenario asserts `the git host receives no request`. |
| SRCH-08 | "A marketplace whose catalog cannot be read is reported and does not hide the results of the other marketplaces." | `buildMarketplaceMessage` already returns a failed block with `severity: "error"` and `plugins: []` (list-flow.ts:608-620). The search moves failed blocks into `failed`. |
| RANK-01 | "The results are one flat list, best match first, across all marketplaces and both scopes." | New flat kind `plugin-search`. The orchestrator flattens list blocks and sorts by `compareSearchHits` (Pattern 2). |
| RANK-02 | "A match in the name ranks above a match in the description." | First key number = number of terms whose best class is in the name. |
| RANK-03 | "A whole-word match ranks above a substring match." | Second key number = number of whole-word best matches. The boundary test is code-point aware (Pitfall 7). |
| RANK-04 | "Equal matches have a fixed order..." | Tie order: `compareNames` for plugin, then marketplace, then project before user, then code unit. Export `compareNames` from `shared/compare-name-scope.ts` (Pitfall 8). |
| SROW-01 | "Each row names the plugin as `plugin@marketplace` and carries the glyph, scope, status, version, and reasons of a `list` row." | New grammar row formatter that reuses `PLUGIN_ROW_LAYOUT`, `renderVersionSlot`, and `composeReasons`. Always shows `[<scope>]` (Pattern 3). |
| SROW-02 | "A row's status, version, and reasons equal what `list` shows for the same plugin in the same scope." | The same row composers and `LIST_CONTEXT.rowPolicies` through `SEARCH_CONTEXT` (Pattern 3). |
| SROW-03 | Description shown, as in `list`. | Reuse `isDescriptionBearingRow` and `truncateDescription` (66 columns) through an extracted shared tail helper (Pitfall 4). |
| SROW-04 | "In `json` and `rpc` modes, the JSON strategy carries the same rows in rank order." | `plugins: SearchRow[]` plus `marketplaces: MarketplaceBlock[]` (failed only). `wireRow` is reused, with `marketplace` and `scope` added (Pattern 4). |
| SCMD-03 | "In a scope of another generation, `search` refuses with the `reset` remedy..." | `edge/state-generation-gate.ts:22-26` exempts only reset, help, `marketplace help`, and reload, so the gate covers `plugin search` with no code change. Add the ID to `GATED_COMMAND_IDS` and a `search demo` example row. |
</phase_requirements>

## Summary

This phase is all in-repo wiring. It needs no new package: MiniSearch 7.2.0 is installed and integrated through `domain/search-index.ts` and `persistence/search-index-io.ts` (Phase 1). The work has four parts. A pure match-and-rank module goes in `domain/`. An optional name selector goes into `list-flow.ts`, so `list` and `search` share one row source. A new `plugin-search` notification kind goes through every closed set of the notification pipeline. A new verb goes through the router, the flag catalog, and the edge tests that list every verb.

The shared row source fits as a parameter. `enumerateMarketplacePlugins` (list-flow.ts:333-425) is the one function that both the per-block build and the orphan fold call, and it runs right after the catalog load. One optional `select` callback in `PluginListPayloadOptions`, called there with the plugin scope, the marketplace record, and the loaded manifest, filters both the installed records and the manifest entries before any row is composed (SPD-01). `list`, `browse`, and the LLM list tool pass no selector and keep their output. The search flattens the returned blocks. It ranks each row from its own `name` and `description`, because those are the manifest entry's values (list-candidate-row.ts:51, list-installed-row.ts:261-262). The rank key therefore needs no side map.

The new kind costs more than the rest. Adding a member to `NotificationMessage` and `NotificationPresentation` turns into compile errors in about eight exhaustive switches. It also turns red five architecture locks that hard-code kind lists or counts: wire-schema 25→26, the closed-set lock 10→11, the json-output-docs outcome list and reference inventory, and soft-dep-marker-policy. The generated schema file and `docs/json-output.md` must change in the same commit. Two other gates are not obvious. First, `flag-catalog-drift.test.ts` requires every top-level verb to be a flag-catalog member, so `search` joins the catalog in this phase. Its `--scope` completion comes with it, because `search` is not in `NO_FLAG_VERBS`. Second, `test/edge/register.test.ts` runs a "surplus positional" case for every routed verb, and a variadic verb cannot pass it as written.

**Primary recommendation:** Build the search on `loadPluginListPayload` with an optional selector. Carry results in a new `plugin-search` kind whose matches are single-row marketplace blocks internally, so `resolveRows`, `cascadeSeverity`, `resolveTally`, and `wireRow` are reused unchanged. Land the kind's closed-set edits, the regenerated schema, and the docs in one commit.

## Project Constraints (from CLAUDE.md / AGENTS.md)

These are quoted or condensed from `/home/acolomba/src/pi-claude-marketplace-plugin-search/AGENTS.md` and the files it includes (read this session):

- **Git:** do not commit to `main`; do not rebase or rewrite history; commit per `.agents/skills/committing/SKILL.md`; never `--no-verify`.
- **Behavioral tests:** "A change to `/claude:plugin` behavior that a user can see ships with a cucumber scenario under `features/` that fails without the change." Unit tests do not replace it.
- **Network policy (NFR-5):** `list`, `info` without `--fetch`, `uninstall`, `marketplace remove`, and a non-autoapply load MUST NOT touch the network (PROJECT.md:2114). This phase adds `search` with D-PS-03.
- **Containment (NFR-10):** writes only under `<scopeRoot>/pi-claude-marketplace/` and the other listed roots. The index file is `<cacheDir>/search/<mp>.json` after `assertSafeName` and `assertPathInside` (locations.ts:441-446).
- **Quality bar (NFR-6):** `npm run check` green: typecheck, ESLint (`--max-warnings 0`), fallow (dead code, health, dupes, rule pack, boundaries), Prettier, source/test pairing, unit, integration, cucumber (adapter and builtin profiles), and 100% direct coverage for every source-test pair.
- **Output channel (IL-2):** only `shared/notification-dispatch.ts` calls `ctx.ui.notify`. No `process.stdout`/`stderr`. No `console.*` except the env-gated `console.error` in `shared/debug-log.ts`.
- **No telemetry (IL-4), English only (IL-1), two scopes only (SC-1).**
- **Upstream parity:** a divergence needs a recorded decision. D-PS-02 records `search` as a Pi-side addition.
- **Conventions:** exported functions declare return types; `curly: all`; blank line after blocks; cognitive complexity ≤ 15 in both ESLint sonarjs and fallow health (cyclomatic ≤ 20); `no-await-in-loop` sites carry `// eslint-disable-next-line no-await-in-loop -- <reason>`; dependency injection over test-only seams; comments cite durable IDs (no phase or plan numbers).
- **GSD records:** every plan SUMMARY.md has `## Threat Flags`; a decision that amends a PROJECT.md constraint adds its ID to the constraint and the detail to the decision row.
- **Build verification:** the pre-commit hook runs `npm run check:commit` (static checks, unpaired tests, direct coverage of staged pairs). GSD gates run `npm run check`.
- **Before deleting an "unused" export or consolidating duplicates:** load the `fallow` skill.

## Architectural Responsibility Map

This is a single-process Pi extension, so the tiers are the extension's own layers.

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Argument parsing, term validation, usage errors | `edge/` (handler) | `edge/router.ts`, `edge/flag-catalog.ts` | Edge parses and calls one orchestrator. No business logic there. |
| Match rule, whole-word test, rank key, tie order | `domain/` (new pure module) | `shared/compare-name-scope.ts` | CONTEXT locks it: pure functions of terms, name, and description. `domain` may import only `shared`. |
| Record selection, catalog load, fold, row composition | `orchestrators/plugin/list-flow.ts` | `list-installed-row.ts`, `list-candidate-row.ts` | One row source for list and search (P2-DC-13). |
| Candidate proposal (index) | `persistence/search-index-io.ts` | `domain/search-index.ts` | Phase 1 owns it. The search only calls `open` and `candidates`. |
| Flatten, rank, emit | `orchestrators/plugin/search.ts` (new) | `search.messaging.ts` (new) | Orchestrators own notify emission. It stays outside `NETWORK_SEAMS`. |
| Row policies, severity, tally, text and JSON rendering | `shared/notification-*` | `schema/claude-plugin.schema.json`, `docs/json-output.md` | Closed sets of the notification pipeline. |

## Standard Stack

### Core (all already in the repo; nothing is installed)

| Module | Version / location | Purpose | Why standard |
|--------|--------------------|---------|--------------|
| `minisearch` | 7.2.0 (node_modules, verified `require('./node_modules/minisearch/package.json').version` → `7.2.0`) | Candidate filter behind `searchIndexStore` | D-PS-01 locked it. Only `domain/search-index.ts` imports it. |
| `persistence/search-index-io.ts` | in repo | `searchIndexStore.open(locations, marketplace, manifestPath)` → `SearchIndex` | Phase 1 contract. |
| `node:test` + `strong-mock` | in repo | Unit tests (`test/**`) | Project standard (STACK.md). |
| `@cucumber/cucumber` | in repo | `features/**` scenarios | Project standard. |
| `typebox` | in repo | Wire schema (`shared/notification-wire.ts`) | Project standard. |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Optional `select` parameter on `loadPluginListPayload` | Extract the row source into a new module | An extracted module needs its own test file. It moves 500 lines with their tests (list-flow.test.ts is 5354 lines). It also risks the CR-01 and D-95-04 fold invariants. The parameter is the smaller change. |
| Rank from composed rows | Rank inside the selector, stored in a closure map | A map duplicates state keyed by scope, marketplace, and name. The rows already carry the manifest entry's `name` and `description`, so recomputing from the row gives the same key. |
| Matches as single-row blocks internally | Separate `matches` type rendered by new code | Single-row blocks reuse `resolveRows` (policies, markers, redaction), `cascadeSeverity`, `countRowsBySeverity`, `resolveTally`, and `wireRow`. New code would duplicate them and trip `fallow dupes`. |

**Installation:** none.

## Package Legitimacy Audit

No package is installed in this phase. MiniSearch 7.2.0 was audited and recorded in Phase 1 (D-PS-01, PROJECT.md:2818).

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| (none installed) | — | — | — | — | — | — |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Architecture Patterns

### System Architecture Diagram

```
 /claude:plugin search "code review" lint --scope project
        │
        ▼
 edge/router.ts ── route "search" → commandId "plugin search"
        │                      │
        │                      └─ edge/state-generation-gate.ts (refuses a scope of another generation)
        ▼
 edge/handlers/plugin/search.ts
   parseArgs → positional terms, --scope
   ├─ "--x" token ─────────────► usage-error  Unknown flag: "--x".
   ├─ no term ─────────────────► usage-error  <no-term message>
   ├─ blank term ──────────────► usage-error  Search term must not be empty.
   ▼
 orchestrators/plugin/search.ts  searchPlugins({ctx, run, cwd, terms, scope})
   │
   ▼
 orchestrators/plugin/list-flow.ts  loadPluginListPayload({..., select})
   for each project record, user record (+ orphan fold):
     loadMarketplaceManifestSoftly (D-PL5-28 look-alike check)
       ├─ fails ─► failed block {status:"failed", severity:"error", plugins:[]}
       ▼
     enumerateMarketplacePlugins
       select({pluginScope, mpName, mpRecord, manifest}) ──► search selector:
           ├─ pluginScope outside --scope ─► ∅
           ├─ searchIndexStore.open(...).candidates(terms)  (fallback: all manifest entries)
           │     └─ keep candidates where rankMatch(terms, entry) is defined
           └─ installed names the manifest does not declare: keep where rankMatch(terms, {name})
       compose rows ONLY for selected names (composeInstalledListRow / availableRowMessage)
   │
   ▼  blocks (ordered)                                   (no network: rows read disk only)
 search.ts: flatten → {marketplace, scope(row ?? block), row, rank}; failed blocks → failed[]
            sort matches by compareSearchHits
   ▼
 notifySearchWithContext(ctx, run, SEARCH_CONTEXT, {matches, failed})
   ▼
 shared/notification-present.ts presentPluginSearch → resolveRows (LIST row policies) + resolveEnvelope
   ├─ tui/print ─► grammar: rows (col 0) + description (4 sp) ; failed headers ; tally / "nothing matched."
   └─ json/rpc ─► {kind:"plugin-search", plugins:[SearchRow], marketplaces:[failed blocks], tally?}
```

### Recommended Project Structure (new and changed files)

```
extensions/pi-claude-marketplace/
├── domain/search-match.ts                 # NEW: rankMatch, compareSearchHits (pure)
├── shared/compare-name-scope.ts           # export compareNames (used by compareByNameThenScope)
├── orchestrators/plugin/list-flow.ts      # optional `select` on PluginListPayloadOptions
├── orchestrators/plugin/list-orphan-fold.ts  # export rowScope (search reuses it)
├── orchestrators/plugin/search.ts         # NEW: searchPlugins
├── orchestrators/plugin/search.messaging.ts  # NEW: SEARCH_CONTEXT
├── edge/handlers/plugin/search.ts         # NEW: makeSearchHandler
├── edge/router.ts, edge/register.ts, edge/flag-catalog.ts
└── shared/notification-{types,summary,resolve,present,grammar,dispatch,json,wire}.ts, notify-context.ts
schema/claude-plugin.schema.json           # regenerated: npm run schema:generate
docs/json-output.md                        # kind:plugin-search + search-row sections, outcome list
features/plugin/search.feature             # NEW
features/lib/result-rows.ts, features/lib/path-marketplace.ts  # harness arms (see Pattern 6)
```

### Pattern 1: Optional selector on the shared row source

**What:** add one optional callback to `PluginListPayloadOptions`. Call it once per `enumerateMarketplacePlugins` call, before any row is composed. Filter the installed-name list and the manifest entries by its result.

**Why there:** both the own-block build (list-flow.ts:623-632) and the orphan fold (list-flow.ts:563-571) call `enumerateMarketplacePlugins`. A failed catalog returns its failed block before enumeration (list-flow.ts:608-620), so the selector never runs for a marketplace that will show as `(failed)`. Verbatim evidence:

- list-flow.ts:333-346: `async function enumerateMarketplacePlugins(args: { opts: PluginListPayloadOptions; mpName: string; mpRecord: ExtensionState["marketplaces"][string]; pluginScope: Scope; marketplaceScope: Scope; scopedManifest: ScopedManifest; ... pluginScopeConfig: MergedConfig; excludeFromAvailable?: ReadonlySet<string> | undefined; }): Promise<PayloadListMsg[]>` [VERIFIED: list-flow.ts:333-346]
- list-flow.ts:358-359: `const installedRecords = mpRecord.plugins;` / `const installedNames = new Set(Object.keys(installedRecords));` [VERIFIED: list-flow.ts:358-359]
- list-flow.ts:436-437: `type ScopedManifest = { readonly ok: true; readonly manifest: MarketplaceManifest } | { readonly ok: false };` [VERIFIED]
- list-flow.ts:767-768: `const filtered = opts.scope === undefined ? blocks : blocks.filter((b) => b.emitScope === opts.scope);` [VERIFIED]. So under `--scope`, list builds the other scope's blocks and then drops them. The search selector must return the empty set for a `pluginScope` other than `--scope`. Otherwise it opens indexes, and composes rows, that will be thrown away.

**Shape (recommended):**

```typescript
// list-flow.ts: inline the type in the options interface (no new export, so
// fallow sees no unused export and no private-type leak).
export interface PluginListPayloadOptions {
  // ...existing fields...
  /**
   * P2-DC-13 / SPD-01: the names whose rows the payload composes, per
   * marketplace record and plugin scope. Absent: every row, as `list` shows.
   * `manifest` is undefined when the record's catalog did not load.
   */
  readonly select?: (input: {
    readonly pluginScope: Scope;
    readonly mpName: string;
    readonly mpRecord: ExtensionState["marketplaces"][string];
    readonly manifest: MarketplaceManifest | undefined;
  }) => Promise<ReadonlySet<string>>;
}

// A module-level helper keeps the branch out of enumerateMarketplacePlugins'
// complexity budget.
async function selectionOf(...): Promise<(name: string) => boolean> {
  if (opts.select === undefined) { return () => true; }
  const picked = await opts.select({ pluginScope, mpName, mpRecord,
    manifest: scopedManifest.ok ? scopedManifest.manifest : undefined });
  return (name) => picked.has(name);
}
// then: for (const pluginName of Object.keys(installedRecords).filter(keep)) ...
//       for (const manifestEntry of scopedManifest.manifest.plugins.filter((e) => keep(e.name))) ...
```

Keep `installedNames` as the full set (list-flow.ts:359). An installed record is matched by the same name and description as its catalog entry, so the two filters agree. A full set also keeps the installed-before-catalog rule safe if they ever disagree.
`[ASSUMED]`: the exact TypeScript shape. It is the planner's discretion.

### Pattern 2: Pure match and rank (`domain/search-match.ts`)

- The index is a candidate filter only. `candidates(terms)` returns every entry when no query word has at least 2 code points (search-index.ts:127-131: `const words = terms.flatMap(queryWordsOf); if (words.length === 0) { return entries.map((entry) => ({ ...origin, ...entry })); }`) [VERIFIED: domain/search-index.ts:127-131]. So the search must re-check every candidate with the CONTEXT rule.
- Whole word: the code point before and the code point after the occurrence are each absent or not `[\p{L}\p{N}]`. A probe run this session (`/tmp/claude-1000/s/148827282301/scratchpad/research-2/ww.mjs`) printed `true true false false true` for `code-review`, `code_review`, `reviewer`, `a 𝐀review` (astral letter before), and `reviewer review` [VERIFIED: node v26.15.0 run]. `_` counts as a boundary because it is `\p{P}`. The rule must not index `text[i-1]`: that would read a lone surrogate for an astral letter and call it a boundary.
- Ties: `compareByNameThenScope` is `a.name.localeCompare(b.name, undefined, { sensitivity: "base" })`, then project before user (compare-name-scope.ts:11-22) [VERIFIED]. It mixes in scope right after the name, so the search cannot call it for "name, then marketplace, then scope". Export the name step as `compareNames(a: string, b: string): number` and have `compareByNameThenScope` call it. The same probe showed that `sensitivity: "base"` also folds accents (`"café".localeCompare("cafe", undefined, {sensitivity:"base"})` → `0`) [VERIFIED: node run]. The final code-unit step makes the order total for plugin names.

### Pattern 3: The `plugin-search` kind through the closed sets

Every member to add, with its location (all files read this session):

| File | Closed set | Edit |
|------|-----------|------|
| `shared/notification-types.ts` | `NotificationMessage` union (≈1386-1396) | add `PluginSearchMessage` |
| `shared/notification-summary.ts` | `StandaloneKind` (26-35), `isInfoKind` (44-58), `computeSeverity` switch (157-173), `buildSummaryLine` switch (334-354), `shouldEmitReloadHint` switch (443-460) | add `"plugin-search"`: severity = `cascadeSeverity({marketplaces: searchBlocks(m)})`; summary = `buildSummaryLineForCascade(searchBlocks(m), severity)`; reload = `false` |
| `shared/notification-resolve.ts` | `resolveEnvelope` tally gate (153-158: only `cascade` / `reconcile-applied-cascade` get a tally) | add the `plugin-search` tally source `{label, cardinality:"plural", marketplaces: searchBlocks(m), tally:{verb:"matched", count: matches.length}}` |
| `shared/notification-present.ts` | `NotificationPresentation` union, `presentNotification` switch | add `PluginSearchPresentation` + `presentPluginSearch(run, message, rowPolicies)` (resolve rows first, as `presentReconcileApplied` does at 311-318) |
| `shared/notification-grammar.ts` | new body composer | `composePluginSearchBody`: rows, blank line, failed headers (`renderMpHeader`), or `${label}: nothing matched.` |
| `shared/notification-dispatch.ts` | `isStructuredOutcome` (103-117), `formatPresentationBody` (575-600) | `"plugin-search"` → outcome `true`; body arm; plus an exported context emitter like `emitReconcileAppliedContextCascade` (696-702) |
| `shared/notification-json.ts` | `wirePresentation` switch (≈95-130) | arm that builds `plugins` and `marketplaces` |
| `shared/notification-wire.ts` | `NOTIFICATION_PAYLOAD_SCHEMA` union (872-909) | add `PLUGIN_SEARCH_PAYLOAD` **last** |
| `shared/notify-context.ts` | context emitters | `notifySearchWithContext(ctx, run, context, message)` stamps `label` + `cardinality:"plural"` (mirror `notifyReconcileAppliedWithContext`, 155-179) |

Evidence for reuse:
- Tally with a verb: `resolveTallySuccess` uses `message.tally` when present and drops a count of 0 (notification-resolve.ts:238-246: `return message.tally.count > 0 ? { count: message.tally.count, verb: message.tally.verb } : undefined;`) [VERIFIED]. `tallySentence` renders `tallyCategory(count, verb, verb)`, so `3 matched`, and joins with `${tally.label}: ${parts.join(", ")}` (grammar:1315-1340) [VERIFIED]. Result: `Plugin search: 3 matched`, `Plugin search: 1 failure, 3 matched`, and `Plugin search: 1 failure` when only a catalog failed.
- List rows are info-stamped. The only `severity:` stamps in list-candidate-row.ts, list-installed-row.ts, and list-flow.ts are `severity: "info"` (list-installed-row.ts:273, 329) and `severity: "error"` (list-flow.ts:615 failed header, 898 synthetic failure) [VERIFIED: grep + reads]. So failures in the tally are exactly the failed marketplaces.
- Summary for one failed marketplace: `buildSummaryLineForCascade` → `summaryPhrase(counts.marketplaces, severity, "marketplace")` → `A marketplace operation has failed.` (notification-summary.ts:250-297) [VERIFIED]. This is the line `list` prints.
- Text layout: `formatEnvelopeArguments` joins `[body, tallySentence, reloadHint, applyHint]` with `\n\n`, and prefixes `${envelope.summary}\n\n` when not info (grammar:1363-1380) [VERIFIED]. An empty search with no tally prints the body line alone, `Plugin search: nothing matched.`.
- Row formatting: `formatPluginRow(row, mpScope)` builds `joinTokens([layout.icon, row.name, renderScopeBracket(...), version, `(${status})`, composeReasons(row.reasons)])` (grammar:459-476) [VERIFIED]. `composePluginLines` prefixes 2 spaces, adds `    ${truncateDescription(p.description)}` for description-bearing rows, and then clone, hint, and failure lines (grammar:1184-1210) [VERIFIED]. The search row needs the subject `${row.name}@${marketplace}` and `[${scope}]` always, at column 0. **Refactor, do not copy** (Pitfall 4): extract `formatRowTokens(row, subject, scopeBracket)` and a `composeRowTailLines(p)` from these two functions, then call them from both list and search.

### Pattern 4: Wire shape

- `PLUGIN_ROW` (notification-wire.ts:291-313) is `additionalProperties: false`, with `scope: Type.Optional(SCOPE)` and `description: Type.Optional(Type.String())` [VERIFIED]. A search row needs `marketplace` and a required `scope`. Build `SEARCH_ROW = Type.Object({ ...PLUGIN_ROW.properties, marketplace: Type.String(), scope: SCOPE }, { additionalProperties: false })` [ASSUMED: TypeBox 1.x `TObject.properties` spread produces the intended schema; confirm with `npm run schema:generate` and the wire-schema test].
- Payload: `{ ...ENVELOPE_FIELDS, kind: Type.Literal("plugin-search"), tally: Type.Optional(TALLY), plugins: Type.Array(SEARCH_ROW), marketplaces: Type.Array(MARKETPLACE_BLOCK) }`. Use `marketplaces` for the failed list. The cucumber harness already treats `plugins` and `marketplaces` as row arrays (`ROW_FIELDS = new Set(["marketplaces", "blocks", "plugins"])`, features/lib/result-rows.ts:24) [VERIFIED], and docs can reuse `[Marketplace block](#marketplace-block)`.
- JSON row: `{ ...wireRow(row, block), marketplace: block.name, scope: block.scope }`. Here `block` is the single-row block, so `rowId` gives `<plugin>@<marketplace>`. The explicit `scope` overrides `wireScope`'s omission for catalogue statuses.

### Pattern 5: Command surface (every list that must gain `search`)

| File | Item | Note |
|------|------|------|
| `edge/router.ts` | `SubcommandHandlers`, `TOP_LEVEL_SUBCOMMANDS` (96-119), `SPELLINGS_BEFORE_RELOAD` (163-164), `USAGE_LINES_BEFORE_RELOAD` (166-184), `CommandId`, `TOP_LEVEL_VERB_ROUTES` (309-330) | Recommended position: after `info`. Usage line `  search <term>... [--scope user|project]`. |
| `edge/register.ts` | `handlers` object (≈177-200) | `search: makeSearchHandler()` |
| `edge/flag-catalog.ts` | `CatalogVerb`, `CATALOG` | `search: []`. It is forced by `flag-catalog-drift.test.ts` ("catalog and alias completions cover the complete router inventory"). `search` is not in `NO_FLAG_VERBS` (provider.ts:111-117), so `search -` completes `--scope` in this phase. |
| `test/edge/router.test.ts` | `TOP_LEVEL_DISPATCH` (287-308) and the usage block (≈99, 124) | The order must equal `TOP_LEVEL_SUBCOMMANDS` |
| `test/edge/register.test.ts` | `COMMAND_ARGUMENT_CASES` (3836+), usage block (≈166, 190) | Needs a structural change (Pitfall 2) |
| `test/edge/state-generation-gate.test.ts` | `GATED_COMMAND_IDS` (34-58) | add `"plugin search"` |
| `test/edge/completions/provider.test.ts` | top-level suggestion list (≈254-276) | add `{ label: "search", value: "search " }` in router order |
| `test/edge/flag-catalog.test.ts` | `EXPECTED_CATALOG_VERBS` (56-75) | add `"search"` |
| `test/architecture/flag-catalog-drift.test.ts` | `EXPECTED_CATALOG_VERBS` (95+), `HANDLER_ACCEPTED_PARSE_SETS` (183+), `TOP_LEVEL_USAGE_FLAGS` (≈270+) | `search: []` and `search: { documented: [], omitted: [] }` |
| `test/architecture/soft-dep-marker-policy.test.ts` | `DECLARED_MARKERS` (74+), `MARKER_POLICY_TABLE` (100+) | `SEARCH_CONTEXT` row equal to list's (the totality scan finds every `satisfies CommandContext<`) |
| `features/plugin/help.feature` (13, 21, 39, 47) and `features/plugin/state-generation-refusal.feature` (≈102) | the embedded top-level usage block | byte-for-byte update |
| `features/plugin/state-generation-refusal.feature` | Examples (40-64) | add `| search demo |` |

The handler template is `edge/handlers/plugin/list.ts` (`withParsedArgs(parseArgs, USAGE, ...)`, `notifyUsageError(ctx, run, { message, usage: USAGE })`) [VERIFIED]. `rejectUnknownFlag(tokens, {ctx, run, usage})` (edge/handlers/plugin/shared.ts:209-220) answers `Unknown flag: "${flag}".` for the first `--` token [VERIFIED].

### Pattern 6: Cucumber harness

- `pluginRowRecords` handles `plugin-info-cascade` and `background-update`, then calls `requireMarketplaceBlocks`, which fails for any kind except `cascade` and `reconcile-applied-cascade` (result-rows.ts:110-125, 34-53) [VERIFIED]. Add a `plugin-search` arm: `result.plugins.map((row) => fieldRecord(flatten(row, tokens)))`. Do the same for `marketplaceRowRecords` (the failed `marketplaces`) and `resultsRowRecords`. Otherwise `the result lists these plugins:` throws on every search result.
- Descriptions: `readOfferedPlugins` requires exactly `["name", "version"]` (path-marketplace.ts:36-47), and `manifestText` writes only `name`, `source`, `version` (path-marketplace.ts:141-152) [VERIFIED]. Two options:
  - **Recommended:** add `description?: string` to `OfferedPlugin`, accept the header `["name","version","description"]` in `readOfferedPlugins`, and spread `description` into `manifestText`. This keeps search scenarios readable tables.
  - Zero harness change: `the marketplace {string} publishes this manifest:` (publishing.steps.ts:329-334) after `offers these plugins:` has created the plugin directories, as list.feature:76-91 does [VERIFIED].
- Existing steps the scenarios need: `the result has these fields:`, `the result lists these plugins:`, `the result lists these marketplaces:`, `the command reports these results:` (command.steps.ts:255-300); `the user runs {string} in pi's json mode` (command.steps.ts:145); `pi's terminal shows this result of the command:` (command.steps.ts:365); `the git host receives no request` (git-host.steps.ts:671); `the manifest of the marketplace {string} is no longer valid json` (publishing.steps.ts:394); `the marketplace {string} offers these plugins from git repositories:` (plugin/publishing.steps.ts:354) [VERIFIED].
- A request-log step may appear only in a feature file whose scenarios use git sources (cucumber steps.md). `search.feature` qualifies through its `(remote)` scenario.

### Anti-Patterns to Avoid

- **Copying list's enumeration into the search** (CONTEXT forbids it; P2-DC-13).
- **Building a `RegExp` from a term:** the terms are user text. Use `indexOf` and `toLowerCase` only.
- **Opening the index before list's loader succeeds:** `open` rebuilds and writes the index file, and rejects when the catalog cannot be read (search-index-io.ts:95-100, 217-233) [VERIFIED]. It also skips the D-PL5-28 look-alike check that list's loader applies (list-flow.ts:480-482) [VERIFIED].
- **A synthetic `(search)` failed row** in a flat kind. Let an unexpected throw propagate. `notifyCommandError` turns it into an `internal-error` payload in json/rpc and rethrows in tui/print (notification-dispatch.ts:163-186) [VERIFIED]. `[ASSUMED]` that this is acceptable to the reviewer; `list` catches into a `(list)` row (list-flow.ts:872-917).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Record selection, fold, catalog load, row composition | A second enumerator | `loadPluginListPayload` + `select` | One row source (P2-DC-13); fold invariants CR-01, D-95-04, D-13-17 |
| Row policies, markers, reasons, credential redaction | Custom row resolution | `resolveRows(blocks, run.softDeps, SEARCH_CONTEXT.rowPolicies)` | Redacts names with `redactCredentials`; applies list's `{installs disabled}` content reasons |
| Severity, summary, tally | New counters | `cascadeSeverity`, `buildSummaryLineForCascade`, `resolveTally` over `searchBlocks(message)` | Identical wording to `list` for failed catalogs |
| Description cut | New truncation | `truncateDescription` (66, slice 63 + `...`) | SROW-03 parity |
| JSON row fields | New row serializer | `wireRow` + two fields | Keeps the list row's field set and `id` rule |
| Candidate search | Scanning, or a new index | `searchIndexStore.open(...).candidates(terms)` | Phase 1 contract (no false negatives) |
| Tie compare | `toLowerCase()` compares | `compareNames` (the `localeCompare` of compare-name-scope.ts) | CONTEXT locks it |

**Key insight:** every user-visible fact of a search row is already computed by list code. The phase adds selection, ordering, and one presentation shape, nothing more.

## Common Pitfalls

### Pitfall 1: A new notification kind fails five architecture locks at once
**What goes wrong:** typecheck forces the switch arms, but these tests hard-code kinds or counts:
- `wire-schema.test.ts` has the ordered kind list (75-110) and `assert.strictEqual(memberCount, 25);` (117-125). It becomes 26, with `plugin-search` last.
- `notify-closed-set-locks.test.ts` has `NOTIFICATION_KIND_ENROLLMENT` (217-231). It is compile-forced by its `Record` type, and its count changes.
- `json-output-docs.test.ts` has the outcome-kind loop (439-456), which lists 16 kinds, and `assertReferenceInventory` (694-719). The latter requires a `<!-- fields: kind:plugin-search -->` section whose documented paths and requiredness equal the generated schema.
- `docs/json-output.md` has the jq `outcome` list (83-87) and "The sixteen kinds" (103). These become seventeen.
- `soft-dep-marker-policy.test.ts` scans for `SEARCH_CONTEXT`.

**How to avoid:** do all of these in one commit with `npm run schema:generate`. The pre-commit hook runs `test:unpaired`, which includes `test/architecture/**`.
**Warning signs:** `check:commit` fails in `wire-schema`, or with "Documented paths and requiredness for plugin-search".

### Pitfall 2: `register.test.ts` cannot hold a variadic verb as written
**What goes wrong:** the loop over `COMMAND_ARGUMENT_CASES` (≈4016-4035) runs, for every verb, `{ kind: "surplus positional", invalid: "surplus", diagnostic: surplus ?? "Too many arguments." }` and two empty-quote surplus cases [VERIFIED]. `search review surplus` is a valid two-term search, so it would call the orchestrator. `search review ""` must answer `Search term must not be empty.`.
**How to avoid:** add a case field such as `variadic: true` that skips the "surplus positional" case, and set `surplus: "Search term must not be empty."` for the two empty-quote cases. The "every routed verb has a case" test (≈4005) forces a `search` entry anyway.

### Pitfall 3: fallow dead-code fails on a commit whose new module or export has no consumer yet
**What goes wrong:** `npm run fallow` is part of `check:static` (and so of the commit hook). Its dead-code run is scoped to production reachability from `extensions/pi-claude-marketplace/index.ts` (CONVENTIONS.md, `.fallowrc.json` `"entry": ["extensions/pi-claude-marketplace/index.ts"]`) [VERIFIED: .fallowrc.json:2]. Two cases fail:
- A `domain/search-match.ts` landed before the orchestrator is an unused file.
- A `notifySearchWithContext` landed before the orchestrator is an unused export.

**How to avoid:** order the plans so that every new module lands with or after its production consumer (see the decomposition below). Where that is impossible, use the documented route: make the module an `entry` and list the export in a per-file `ignoreExports` in `.fallowrc.json`. The plan that lands the consumer removes it (CONVENTIONS "Frozen exports a later phase consumes", D-P6-08). Do not use `fallow-ignore` markers for this. [ASSUMED: fallow flags exactly these; confirm by running `npx fallow dead-code` at the end of the plan.]

### Pitfall 4: `fallow dupes` fails on a copied row formatter
**What goes wrong:** a search row formatter copied from `formatPluginRow` and `composePluginLines` is a clone group. `fallow dupes --fail-on-issues` fails on every group (no threshold).
**How to avoid:** extract shared private helpers in `notification-grammar.ts` and call them from both.

### Pitfall 5: Complexity ceilings in `enumerateMarketplacePlugins` and the orchestrator
**What goes wrong:** the function already holds two loops with nested `if`s (list-flow.ts:362-422). An inline ternary plus filter lambdas can cross cognitive complexity 15 in ESLint or fallow, and the two tools score differently.
**How to avoid:** a module-level `selectionOf(...)` helper returning a predicate. In `search.ts`, split flatten, rank, and emit into small functions.

### Pitfall 6: Trusting the index result, or its failure
**What goes wrong:**
- Candidates are a superset. A word of 64 code points or more makes an entry always a candidate, and a query with no 2-point word returns every entry.
- `open` can also reject after list's loader succeeded: the catalog changed in between (a reread fails), or `searchIndexFile` throws on `assertSafeName` (locations.ts:441-446) [VERIFIED].

**How to avoid:** re-check each candidate with `rankMatch`. On an `open` rejection, fall back to the entries of the manifest list already loaded, since every entry is a candidate. Optionally write one `hookDebugLog` line. This keeps the catalog's rows, which list showed as good.

### Pitfall 7: Lone surrogates in the whole-word test
**What goes wrong:** `text[i - 1]` on an astral letter (e.g. U+1D400) is a low surrogate. It does not match `\p{L}`, so a word boundary is misreported.
**How to avoid:** test `/[\p{L}\p{N}]$/u` on `text.slice(0, at)` and `/^[\p{L}\p{N}]/u` on `text.slice(at + term.length)`. Verified by the probe above.

### Pitfall 8: `compareByNameThenScope` puts scope before marketplace
**What goes wrong:** using it directly orders `alpha@zeta [project]` before `alpha@beta [user]`. CONTEXT wants marketplace before scope.
**How to avoid:** export and use `compareNames`. Note that `localeCompare` with `sensitivity: "base"` also folds accents and uses the runtime's default locale. That is existing behavior; the code-unit last step keeps the plugin-name order total.

### Pitfall 9: The empty search must not produce a cascade sentinel or a zero tally
**What goes wrong:** the cascade text strategy renders `(no marketplaces)` for no blocks, and `resolveTallySuccess` without an override reports `0 successes`.
**How to avoid:** the new kind's own body arm renders `${label}: nothing matched.` when both lists are empty. The verb override drops the count of 0 (notification-resolve.ts:243-245).

### Pitfall 10: The top-level usage block is embedded byte-for-byte in four files
router.test.ts, register.test.ts, help.feature, and state-generation-refusal.feature. Only the two unit tests run in `check:commit`. The cucumber copies fail only in `npm run check` or `test:cucumber`.

## Code Examples

### 1. Pure match and rank (domain/search-match.ts)

```typescript
// Source: CONTEXT "The match" / "The rank"; boundary behavior verified by node probe this session.
import { compareNames } from "../shared/compare-name-scope.ts";

import type { Scope } from "../shared/types.ts";

const WORD_CHARACTER_AT_END = /[\p{L}\p{N}]$/u;
const WORD_CHARACTER_AT_START = /^[\p{L}\p{N}]/u;

export interface SearchText {
  readonly name: string;
  readonly description?: string | undefined;
}

/** RANK-02 / RANK-03: terms whose best match is in the name, then whole-word best matches. */
export interface SearchRank {
  readonly inName: number;
  readonly wholeWord: number;
}

type Occurrence = "none" | "substring" | "whole word";

// P2-DC-14: any whole-word occurrence makes the field a whole-word match.
function occurrence(text: string, term: string): Occurrence {
  let found: Occurrence = "none";
  for (let at = text.indexOf(term); at !== -1; at = text.indexOf(term, at + 1)) {
    if (
      !WORD_CHARACTER_AT_END.test(text.slice(0, at)) &&
      !WORD_CHARACTER_AT_START.test(text.slice(at + term.length))
    ) {
      return "whole word";
    }

    found = "substring";
  }

  return found;
}

/** SRCH-02: the rank of a match of every term, or undefined when a term does not match. */
export function rankMatch(terms: readonly string[], text: SearchText): SearchRank | undefined {
  const name = text.name.toLowerCase();
  const description = (text.description ?? "").toLowerCase();
  let inName = 0;
  let wholeWord = 0;
  for (const term of terms) {
    const folded = term.toLowerCase();
    const nameMatch = occurrence(name, folded);
    const best = nameMatch === "none" ? occurrence(description, folded) : nameMatch;
    if (best === "none") {
      return undefined;
    }

    inName += nameMatch === "none" ? 0 : 1;
    wholeWord += best === "whole word" ? 1 : 0;
  }

  return { inName, wholeWord };
}

export interface SearchHit extends SearchRank {
  readonly name: string;
  readonly marketplace: string;
  readonly scope: Scope;
}

/** RANK-01 / RANK-04: best first, then name, marketplace, project before user, code unit. */
export function compareSearchHits(a: SearchHit, b: SearchHit): number {
  return (
    b.inName - a.inName ||
    b.wholeWord - a.wholeWord ||
    compareNames(a.name, b.name) ||
    compareNames(a.marketplace, b.marketplace) ||
    scopeOrder(a.scope) - scopeOrder(b.scope) ||
    codeUnitOrder(a.name, b.name)
  );
}
// scopeOrder: project 0, user 1. codeUnitOrder: a < b ? -1 : a > b ? 1 : 0
// (write it without a nested ternary: sonarjs/no-nested-conditional is an error).
```

### 2. Flatten list blocks into hits (orchestrators/plugin/search.ts)

```typescript
// Source: list-flow.ts:678-776 return shape; list-orphan-fold.ts:46-48 rowScope.
// Failed blocks carry status "failed" and plugins: [] (list-flow.ts:608-620).
for (const block of blocks) {
  if (block.status === "failed") { failed.push(block); continue; }
  for (const row of block.plugins) {
    const rank = rankMatch(terms, row);          // row.name, row.description: the manifest entry's values
    if (rank !== undefined) {
      hits.push({ ...rank, name: row.name, marketplace: block.name,
                  scope: rowScope(row, block.scope), row });
    }
  }
}
hits.sort(compareSearchHits);
```

`rowScope` is private in list-orphan-fold.ts today: `function rowScope(row: PluginNotificationMessage, marketplaceScope: Scope): Scope { return isScopeBearingListRow(row) ? (row.scope ?? marketplaceScope) : marketplaceScope; }` [VERIFIED: list-orphan-fold.ts:46-48]. Export it rather than copy it.

### 3. Handler term checks (edge/handlers/plugin/search.ts)

```typescript
// Source: edge/handlers/plugin/list.ts (template), shared.ts:209-220 (rejectUnknownFlag).
const USAGE = "Usage: /claude:plugin search <term>... [--scope user|project]";
export function makeSearchHandler(): SubcommandHandler {
  return withParsedArgs(parseArgs, USAGE, async (parsed, ctx, run): Promise<void> => {
    if (rejectUnknownFlag(parsed.positional, { ctx, run, usage: USAGE })) { return; }
    if (parsed.positional.length === 0) {
      notifyUsageError(ctx, run, { message: NO_TERM_MESSAGE, usage: USAGE });   // wording: Open Question 1
      return;
    }
    if (parsed.positional.some((term) => term.trim() === "")) {
      notifyUsageError(ctx, run, { message: "Search term must not be empty.", usage: USAGE });
      return;
    }
    await searchPlugins({ ctx, run, cwd: ctx.cwd, terms: parsed.positional,
      ...(parsed.scope !== undefined && { scope: parsed.scope }) });
  });
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| No search; `list` shows every row | `search` composes rows only for matches (SPD-01) | this phase | `list` behavior unchanged; one optional parameter added |
| Cascade is the only plural inventory kind | `plugin-search` flat kind | this phase | Schema 25 → 26 members; outcome kinds 16 → 17 |

**Deprecated/outdated:** none.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | The exact TypeScript shape of the `select` option (inline type, async, returns `ReadonlySet<string>`) | Pattern 1 | Low: discretion; any shape that runs before composition satisfies SPD-01 |
| A2 | `Type.Object({ ...PLUGIN_ROW.properties, ... })` produces the intended schema in TypeBox 1.x | Pattern 4 | Low: the schema test and regeneration reveal it; fall back to writing the fields out |
| A3 | fallow flags an unreachable new module as an unused file and an unconsumed export as unused, in the plan that lands it | Pitfall 3 | Medium: a plan's commit hook fails; mitigation is plan order or `ignoreExports` |
| A4 | Letting an unexpected orchestrator throw reach `notifyCommandError` is acceptable (no synthetic `(search)` row) | Anti-Patterns | Low: a reviewer may ask for a typed failure arm; it changes only the error path |
| A5 | Text layout between groups: rows joined by `\n`, failed headers joined by `\n`, the two groups separated by a blank line | Pattern 3 | Low: CONTEXT leaves rendering with a failed marketplace to discretion; pin it in the terminal scenario |
| A6 | The wording of the no-term usage message (no CONTEXT text; precedent `info requires exactly one <plugin>@<marketplace> argument.`) | Code Example 3 | Low: user-visible string; pick one and pin it in search.feature |
| A7 | Falling back to the loaded manifest's entries when `searchIndexStore.open` rejects | Pitfall 6 | Low: same result by the no-false-negative contract; otherwise the search would have to report a failure list does not show |

## Open Questions (RESOLVED)

1. **No-term usage message wording.**
   - What we know: CONTEXT says only "a usage error with the usage line". `notifyUsageError` requires a `message` (`UsageErrorMessage { readonly message: string; readonly usage: string; }`, notification-types.ts:402-405) [VERIFIED].
   - RESOLVED: `search requires at least one <term>.`, after the `info` precedent (`info requires exactly one <plugin>@<marketplace> argument.`, edge/handlers/plugin/info.ts:61) [VERIFIED]. Pin it in search.feature and the handler test.
2. **Tie order when two marketplaces differ only in case.**
   - What we know: the CONTEXT order ends with "plugin name by code unit". Two records whose marketplace names differ only in letter case (possible if state keys are case-sensitive) can tie on every step.
   - RESOLVED: add the marketplace code-unit compare as a last step, a one-line, invisible-in-practice refinement, and note it as a P2-DC follow-up. Alternatively rely on the stable sort over list's deterministic block order. Either way the output is deterministic.
3. **`--scope` completion arrives now.**
   - What we know: catalog membership is forced, and `search -` then offers `--scope`. Phase 3 owns "flag completions" (SCMD-02).
   - RESOLVED: accept it. It is correct behavior, `list` does the same, and Phase 3 adds only its new flags. Record it in the plan SUMMARY so Phase 3 does not re-plan it.
4. **Index files written by a search.**
   - What we know: `open` rebuilds and saves `<cacheDir>/search/<mp>.json` on a stale or missing file. Save failures are logged and swallowed (search-index-io.ts:196-213) [VERIFIED]. The folded project-clone path opens the project scope's index too.
   - RESOLVED: no action. It is inside NFR-10 containment and is Phase 1's design (D-PS-01). Mention it in the D-PS-03 row: "no network; may write the scope's search index cache".

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | everything | ✓ | v26.15.0 (engines allow `>=26.0.0`) | — |
| npm | scripts | ✓ | 11.21.3 | — |
| git | cucumber git-host stand-in (`(remote)` scenario) | ✓ | 2.56.1 | — |
| python3 | `features/lib/pi-tui-pty.py` (terminal scenario) | ✓ | 3.15.3 | — |
| minisearch | index | ✓ | 7.2.0 in node_modules | — |

**Missing dependencies with no fallback:** none.

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | `node:test` (unit, architecture), `@cucumber/cucumber` (behavioral, `adapter` and `builtin` profiles) |
| Config file | `package.json` scripts; `cucumber.json` |
| Quick run command | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test-path>`; `npm run test:coverage:direct -- <path>` |
| Full suite command | `npm run check` (about 15 minutes; the GSD phase gate) |
| Behavioral subset | `npm run test:cucumber:profile -- --profile adapter features/plugin/search.feature` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| SRCH-02, SRCH-03, RANK-01..04 | match, whole word, rank key, ties | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/search-match.test.ts` | ❌ Wave 0 (new pair) |
| SRCH-04, SRCH-05, SPD-01 | selector filters before composition; fold; undeclared installed rows | unit | `... --test test/orchestrators/plugin/list-flow.test.ts` (new cases) | ✅ (add cases) |
| SRCH-04..08, RANK-01 | flatten, rank, failed list, scope short-circuit, index fallback | unit | `... --test test/orchestrators/plugin/search.test.ts` | ❌ Wave 0 |
| SROW-01..04, SRCH-06 | row text, description, tally, empty line, JSON row | unit | `... --test test/shared/notification-grammar.test.ts test/shared/notification-json.test.ts test/shared/notification-summary.test.ts test/shared/notification-resolve.test.ts test/shared/notification-present.test.ts test/shared/notification-dispatch.test.ts test/shared/notify-context.test.ts test/shared/notification-wire.test.ts` | ✅ (add cases) |
| schema and docs | kind inventory | architecture | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/wire-schema.test.ts test/architecture/json-output-docs.test.ts test/architecture/notify-closed-set-locks.test.ts test/architecture/soft-dep-marker-policy.test.ts test/architecture/flag-catalog-drift.test.ts` | ✅ (update) |
| SCMD-03 | gated command id | unit and behavioral | `... --test test/edge/state-generation-gate.test.ts`; Examples row in `state-generation-refusal.feature` | ✅ (update) |
| Usage errors | unknown flag, no term, blank term | unit and behavioral | `... --test test/edge/handlers/plugin/search.test.ts test/edge/register.test.ts`; `search.feature` | ❌ Wave 0 (handler test) |
| User-visible end-to-end | all CONTEXT scenarios, text and JSON, no network | behavioral | `npm run test:cucumber:profile -- --profile adapter features/plugin/search.feature` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** the owner tests above plus `npm run check:commit` through the hook.
- **Per plan:** `npm run check:static` (includes `fallow` and `check:features`).
- **Phase gate:** `npm run check` green on the combined tree before `/gsd-verify-work`.

### Wave 0 Gaps
- [ ] `test/domain/search-match.test.ts`: covers SRCH-02, SRCH-03, RANK-01..04
- [ ] `test/orchestrators/plugin/search.test.ts`: inject a fake `SearchIndexStore` (dependency injection over a default parameter); hermetic scopes as in list-flow.test.ts
- [ ] `test/orchestrators/plugin/search.messaging.test.ts`: if the messaging module holds more than the context constant (list.messaging.test.ts is the analog)
- [ ] `test/edge/handlers/plugin/search.test.ts`
- [ ] `features/plugin/search.feature`, plus harness arms in `features/lib/result-rows.ts` and a description column in `features/lib/path-marketplace.ts` (or the `publishes this manifest:` route)

## Security Domain

### Applicable ASVS Categories (Level 1)

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | no credentials; no network |
| V3 Session Management | no | — |
| V4 Access Control | no | local single-user extension |
| V5 Input Validation | yes | terms are plain strings compared with `indexOf` after `toLowerCase`; no `RegExp` from input; blank terms rejected at the edge |
| V7 Error Handling and Logging | yes | `hookDebugLog` redacts every line (D-SG-35); failures stay off rows (BOUND-03) |
| V12 Files and Resources | yes | index path via `searchIndexFile` (`assertSafeName` + `assertPathInside`, locations.ts:441-446); atomic write via `atomicWriteText` |
| V14 Configuration | no | — |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| ReDoS or injection via search terms | DoS / Tampering | never build a regex from a term; the two fixed regexes are anchored character-class tests |
| Hostile catalog name or description reaches the terminal (ANSI or control sequences) | Tampering / Spoofing | **Existing gap, not introduced here:** list rows strip no control characters. Only hook notices use `stripVTControlCharacters` (`terminalSafeHookNotice`). Search inherits list's behavior (SROW-02 parity). Flag for the backlog; do not fix silently in this phase |
| Credentials in a marketplace or plugin name | Information disclosure | `resolveRows` redacts names with `redactCredentials` (reused) |
| Tampered index file hides or invents rows | Tampering | Phase 1 digest and stamp checks, plus the search re-checking every candidate against list's own manifest (rows come only from the manifest) |
| Look-alike marketplace name (D-PL5-28) | Spoofing | list's loader check runs before the index is opened |

## Plan Decomposition (recommended; sequential plans in one worktree)

Each commit must pass the hook (`check:commit`: typecheck, lint, fallow, Prettier, pairing, architecture tests, staged-pair coverage). Order the plans so that each new export has its production consumer in the same commit (Pitfall 3).

| Wave / Plan | Scope | Files (disjoint across plans) |
|-------------|-------|-------------------------------|
| 1 / 02-01 Shared row source | optional `select` in `PluginListPayloadOptions`; `selectionOf` helper; export `rowScope` | `orchestrators/plugin/list-flow.ts`, `list-orphan-fold.ts`, `test/orchestrators/plugin/list-flow.test.ts`, `test/orchestrators/plugin/list-orphan-fold.test.ts` |
| 2 / 02-02 `plugin-search` kind | types, summary, resolve, present, grammar (with extracted shared helpers), dispatch, json, wire, notify-context emitter; schema regeneration; docs sections; locks | `shared/notification-{types,summary,resolve,present,grammar,dispatch,json,wire}.ts`, `shared/notify-context.ts`, their `test/shared/*` pairs, `schema/claude-plugin.schema.json`, `docs/json-output.md`, `test/architecture/{wire-schema,json-output-docs,notify-closed-set-locks}.test.ts`, `.fallowrc.json` (temporary `entry` + `ignoreExports` for the emitter only, if it has no consumer yet) |
| 3 / 02-03 Command | `domain/search-match.ts`; `compareNames`; orchestrator; messaging; handler; route; register; flag catalog; edge and architecture tests; usage block in features; refusal row; remove the temporary fallow entry | `domain/search-match.ts`, `shared/compare-name-scope.ts`, `orchestrators/plugin/search.ts`, `search.messaging.ts`, `edge/handlers/plugin/search.ts`, `edge/{router,register,flag-catalog}.ts`, tests (`test/domain/search-match.test.ts`, `test/shared/compare-name-scope.test.ts`, `test/orchestrators/plugin/search*.test.ts`, `test/edge/handlers/plugin/search.test.ts`, `test/edge/{router,register,state-generation-gate,flag-catalog}.test.ts`, `test/edge/completions/provider.test.ts`, `test/architecture/{flag-catalog-drift,soft-dep-marker-policy}.test.ts`), `features/plugin/{help,state-generation-refusal}.feature`, `.fallowrc.json` |
| 4 / 02-04 Scenarios and records | `features/plugin/search.feature`; harness arms; description column; PROJECT.md D-PS-02 and D-PS-03 rows and the NFR-5 text; full `npm run check` | `features/plugin/search.feature`, `features/lib/result-rows.ts`, `features/lib/path-marketplace.ts`, `features/step_definitions/marketplace/publishing.steps.ts` (only if a new step text is chosen), `.planning/PROJECT.md` |

The domain module moves into plan 02-03 on purpose. Landed alone in wave 1, it would be an unreachable file at its first commit. Plan 02-02 can avoid `.fallowrc.json` entirely if its context emitter moves to 02-03. That works only if `shared/notify-context.ts` and the dispatch emitter export are edited in 02-03, which breaks disjointness for two files. Choose one of the two; both are sequential and safe.

**Riskiest step:** plan 02-02. One commit must make about eight exhaustive switches, the TypeBox schema, the regenerated JSON schema, `docs/json-output.md` (field inventory and jq list), and four architecture locks agree. A second risk is the `register.test.ts` variadic change in 02-03 (Pitfall 2).

**CONTEXT items that cannot be built exactly as written:**
1. "Free words after `search` complete to nothing today" holds, but **`search` itself completes at the top level, and `search -` completes `--scope` in this phase**. `flag-catalog-drift.test.ts` forces catalog membership, and `search` is not in `NO_FLAG_VERBS`. CONTEXT defers "flag completions" to Phase 3. This is a forced, correct partial delivery. Record it.
2. "Equal keys ... through the comparison of `shared/compare-name-scope.ts`": the only exported comparison, `compareByNameThenScope`, mixes in scope after the name. Implementing CONTEXT's order needs a new export (`compareNames`) in that file, which changes a shared module outside the obvious scope.
3. The "every verb" argument test in `register.test.ts` contradicts variadic terms. It needs a structural change, not one more row.
4. "The scope bracket on every row ... Glyph ... are what `list` prints": achievable. Note that `PLUGIN_ROW_LAYOUT` hides the bracket for not-installed statuses (`available: { ..., scope: false }`, grammar:436-457) [VERIFIED], so the search formatter must not reuse `renderScopeBracket` for the bracket.

## Sources

### Primary (HIGH confidence: files read this session)
- `.planning/phases/02-search-command/02-CONTEXT.md`, `.planning/REQUIREMENTS.md:19-61`, `.planning/PROJECT.md:55-70, 2114, 2818`
- `extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts:300-919`, `list-orphan-fold.ts:1-90`, `list-candidate-row.ts` (description and severity), `list-installed-row.ts` (description and severity)
- `extensions/pi-claude-marketplace/persistence/search-index-io.ts:90-304`, `persistence/locations.ts:441-446`, `domain/search-index.ts:44-138`
- `extensions/pi-claude-marketplace/shared/notification-summary.ts:20-470`, `notification-resolve.ts:130-267, 387-395`, `notification-grammar.ts:117-123, 380-476, 1184-1210, 1310-1380`, `notification-dispatch.ts:95-215, 560-702`, `notification-json.ts:85-130`, `notification-wire.ts:280-420`, `notification-present.ts:296-319`, `notify-context.ts:150-179`, `compare-name-scope.ts:1-22`, `notification-types.ts:395-412`
- `extensions/pi-claude-marketplace/edge/router.ts:90-330`, `edge/register.ts:150-200`, `edge/state-generation-gate.ts:7-26`, `edge/flag-catalog.ts:225-241`, `edge/completions/provider.ts:111-131`, `edge/handlers/plugin/list.ts`, `edge/handlers/plugin/shared.ts:196-315`
- Tests: `test/edge/router.test.ts:285-330`, `test/edge/register.test.ts:3820-4080`, `test/edge/completions/provider.test.ts:250-300`, `test/edge/flag-catalog.test.ts:50-75`, `test/architecture/{wire-schema,json-output-docs,notify-closed-set-locks,soft-dep-marker-policy}.test.ts`, `test/architecture/catalog-uat/catalog-wire.test.ts:470-545`, `test/orchestrators/plugin/list.messaging.test.ts`
- Harness: `features/lib/result-rows.ts`, `features/lib/path-marketplace.ts:25-152`, `features/step_definitions/command.steps.ts:145-420`, `features/step_definitions/marketplace/publishing.steps.ts:99-400`, `features/plugin/list.feature:51-118`, `features/plugin/state-generation-refusal.feature:28-64`
- Skills: `.agents/skills/cucumber/{SKILL.md,rules/layout.md,rules/features.md,rules/steps.md}`, `.agents/skills/local-verification/{SKILL.md,rules/commands.md}`
- `docs/json-output.md:78-106, 236-262, 370-390`; `.fallowrc.json:2`
- Probes: node v26.15.0 whole-word and `localeCompare` probe (scratchpad `research-2/ww.mjs`); tool versions

### Secondary / Tertiary
- None. No external sources were needed (the dispatch states no external library research).

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH. No new package; versions probed.
- Architecture: HIGH. Every integration point was read; the selector placement follows the code paths.
- Pitfalls: HIGH for the gates, read in the test files. MEDIUM for the exact fallow dead-code behavior per commit (A3).

**Research date:** 2026-12-14
**Valid until:** 2027-01-13 (in-repo code; stale after any merge that touches the notification closed sets or the router)
