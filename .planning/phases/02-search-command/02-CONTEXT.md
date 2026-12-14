# Phase 2: Search Command - Context

**Gathered:** 2026-12-14
**Status:** Ready for planning

<domain>
## Phase Boundary

A user runs `/claude:plugin search <term>... [--scope user|project]` and reads one ranked, flat list of the plugins that match. The list covers every catalog that the consulted scopes record and every installed plugin. It works in every output mode and sends no network request.

Out of this phase: the status filters and `--limit` with the cut-list report, the time measurement, `/claude:plugin help search`, and flag completions (Phase 3); `docs/output-catalog.md`, README, CHANGELOG, AGENTS.md, and `.planning/codebase/` text (Phase 4), except where a gate of `npm run check` forces an edit in this phase. No LLM tool and no change to `browse` (operator decision, 2026-12-13).

Requirements: SRCH-02, SRCH-03, SRCH-04, SRCH-05, SRCH-06, SRCH-07, SRCH-08, RANK-01, RANK-02, RANK-03, RANK-04, SROW-01, SROW-02, SROW-03, SROW-04, SCMD-03.

</domain>

<decisions>
## Implementation Decisions

The run was autonomous. Each decision below that a reviewer may want to reverse has an entry in `.planning/DUBIOUS-CHOICES.md` (IDs `P2-DC-NN`).

### Decision rows (written to `.planning/PROJECT.md` in this phase)
- **D-PS-02:** `search` is a Pi-side addition to Claude Code's command set. Evidence (Claude Code 2.1.346, docs read 2026-12-14): `claude plugin --help` and the `/plugin` subcommand table have no `search`. The only upstream text filter is in the `/plugin` panel: "you can type to search" on Discover, and "Type to filter by name or description" on Installed. The operator decided on 2026-12-13 to add a command and leave `browse` alone. The match fields (name and description) follow the documented upstream filter. Upstream's match rules and order are not documented and could not be read from the binary, so the rules below are this project's own.
- **D-PS-03:** `search` joins the NFR-5 list of commands that MUST NOT touch the network. The NFR-5 constraint text in `.planning/PROJECT.md` gains `search` and this ID. The AGENTS.md copy of the constraint changes in Phase 4 (SDOC-03).
- The marketplace schema upstream documents `tags` as "Free-form tags for search". This search does not read them: the operator limited the index to names and descriptions (SIDX-01). The D-PS-02 row says so (P2-DC-07).

### Terms
- The handler splits the arguments with the existing `tokenizeArgs`, so `"code review" lint` gives the terms `code review` and `lint`. `parseArgs` takes `--scope` out, as for every command.
- A token that starts with `--` is a flag, quoted or not. This phase knows no flag but `--scope`, so it answers `Unknown flag: "<token>".`, as the other handlers do. Phase 3 adds the real flags (P2-DC-11).
- A search with no term is a usage error with the usage line. A term that is empty or holds only white space is a usage error, `Search term must not be empty.`, after the precedent `Marketplace name must not be empty.` of `list`. A term is otherwise used as typed, inner and outer spaces included.

### The match (SRCH-02, SRCH-03)
- One rule for every term, quoted or not: the term matches a plugin when the lowercased term is a substring of the lowercased name or of the lowercased description. A plugin matches when every term matches. Lowercasing is `toLowerCase()`, the folding of the index contract; there is no Unicode normalization.
- The index only proposes candidates (Phase 1 contract: no false negatives). The search applies the rule above to each candidate's stored name and description, so the result does not depend on the index's word rules.
- An occurrence is a whole word when the text before it does not end in a letter or a number (`\p{L}`, `\p{N}`) with any combining marks (`\p{M}`) after it, and the character after it is the end of the text or not a letter, a number, or a combining mark. A mark belongs to the character it follows, so a mark after a space or an emoji joins no word. So `review` is a whole word in `code-review` and in `code_review`, and not in `reviewer`. A term counts as a whole-word match in a field when any of its occurrences there is a whole word (P2-DC-14).

### The rank (RANK-01 to RANK-04)
- Each term has a best match class, in this order: whole word in the name, substring in the name, whole word in the description, substring in the description. A match in the name beats any match in the description (RANK-02 before RANK-03).
- A plugin's rank key is two numbers: how many terms have their best match in the name, then how many terms have a whole-word best match. More is better, the first number first. With one term this gives exactly the four classes above (P2-DC-02).
- Equal keys follow a fixed order: plugin name, then marketplace name, both through the comparison of `shared/compare-name-scope.ts` (case-insensitive), then scope with `project` before `user`, then the plugin name by code unit. Two rows that still compare equal share the name, the marketplace, and the scope: they come from two catalog entries with one name. They keep the catalog order, as in `list`. There is no boost for an exact or a shorter name (P2-DC-03).
- The match and the rank are pure functions of the terms and of a name and description. They live in one `domain/` module with its own test, and they need no row.

### What is searched (SRCH-04, SRCH-05, SRCH-07, SRCH-08)
- The search consults the marketplace records that `list` consults for the same `--scope`: both scopes with no flag, with `list`'s fold of a project clone of a user marketplace, or one scope with the flag.
- **One row source for `list` and `search`.** The code of `orchestrators/plugin/list-flow.ts` that picks the records, loads a catalog softly (with the look-alike name check of D-PL5-28), applies the fold, puts an installed record before its catalog entry, and composes the rows through `composeInstalledListRow` and `availableRowMessage` is private today. This phase makes it take a selection of plugin names, and both commands call it. `search` does not copy it. The planner chooses the shape (a parameter, or an extracted module). `list`'s behavior, tests, and scenarios stay as they are (P2-DC-13).
- Per consulted marketplace the search: loads the catalog through that shared loader; when the catalog is good, opens the index with `searchIndexStore.open(locations, marketplace, manifestPath)`, asks for candidates, and checks and ranks them; then matches the installed records of the marketplace that the catalog does not declare, by name only, because a record holds no description (P2-DC-10). Only then does it compose rows, and only for the plugins that matched (SPD-01).
- Every consulted catalog is loaded through `list`'s loader, also when the index is already in memory, so the set of failed marketplaces is exactly `list`'s. The loader's process cache makes the second and later loads a `stat` (P2-DC-06).
- A row's scope is the plugin's scope for an installed plugin and the marketplace record's scope for any other row. There is one row per marketplace, scope, and name.
- A marketplace whose catalog cannot be read gives the row that `list` gives, `⊘ <marketplace> [<scope>] (failed)`, with error severity, and none of its plugins shows, installed ones included, as in `list` (BOUND-01). The other marketplaces still show their matches (SRCH-08, P2-DC-09).
- `(remote)` rows and the absence of network come from the reuse: the row functions read the disk only. The new orchestrator module stays out of `NETWORK_SEAMS` and names no git surface (BLOCK F).

### Output (SROW-01 to SROW-04, SRCH-06)
- A new notification kind, `plugin-search`, carries a flat list. The cascade kind groups rows under marketplace headers and cannot hold one ranked order across marketplaces (P2-DC-01).
- Text row: `<glyph> <plugin>@<marketplace> [<scope>] v<version> (<status>) {<reasons>}`. It is `list`'s row with the name as `plugin@marketplace` and the scope bracket on every row, because no header names the scope (P2-DC-05). Glyph, status, version, and reasons are what `list` prints for the same plugin in the same scope. The search uses `list`'s row policies, so `{installs disabled}` shows on the same rows.
- The description shows as in `list`: on the next line, indented four spaces, cut at 66 characters in text mode, and whole in JSON (SROW-03, P2-DC-04).
- Order of the body: the plugin rows in rank order, then the failed marketplaces by name and scope, then the tally line.
- Tally: `Plugin search: <n> matched`, through the existing tally with the label `Plugin search` and the verb `matched`. With a failed marketplace it is `Plugin search: 1 failure, <n> matched`, under the summary line that `list` prints for a failed marketplace. A search never sets the `/reload` hint.
- A search with no match and no failed marketplace prints one info line and nothing else: `Plugin search: nothing matched.`, after `Apply: nothing to change.` (SRCH-06, P2-DC-08).
- JSON and RPC: one payload of kind `plugin-search` with `origin.commandId` `"plugin search"`, the plugin rows as an array in rank order, and the failed marketplaces. A row has the fields of a `list` row plus `marketplace` and an always-present `scope`; `name` is the bare plugin name and `id` is `<plugin>@<marketplace>`. The wire schema, the generated JSON schema file, and `docs/json-output.md` change with it, because their gates require it.

### Command surface
- Route: `search` with command id `plugin search`, no alias. The generation gate covers it with no code change; its test list and the refusal scenario outline gain one entry each (SCMD-03).
- `/claude:plugin help` lists `search` from this phase on, with the usage line `search <term>... [--scope user|project]`: a command that works must not be hidden. Phase 3 extends the line with its flags and adds `help search` and the flag completions (P2-DC-12).
- A handler in `edge/handlers/plugin/search.ts`, an orchestrator module in `orchestrators/plugin/` (BLOCK F gates it from its first commit), and a `search.messaging.ts`. Free words after `search` complete to nothing today, which is right.

### Behavioral tests
- `features/plugin/search.feature` (`Feature: Plugin search`). Each of these is a scenario that fails without the change: a match in the name and in the description, with case ignored; a substring inside a word; several terms as AND; a quoted phrase; the rank order (name before description, whole word before substring) and the tie order; rows from two marketplaces and both scopes in one list; an installed plugin among the matches with `list`'s status; an installed plugin that its catalog dropped, with `{not in manifest}`; a git-source plugin as `(remote)` with no request to the git host; a search with no match; an unreadable catalog beside a good one; `--scope`; the text form in Pi's terminal; the payload in Pi's JSON mode; the usage errors. The generation refusal is one more example row in `state-generation-refusal.feature`.
- These scenarios are also the committed proof that the index file format and MiniSearch load under real Pi (carried over from Phase 1).
- A fixture needs plugin descriptions. Extend the `offers these plugins:` table with an optional `description` column, or use the existing `publishes this manifest:` step; the planner chooses under the `cucumber` skill.

### Settled after research (2026-12-14)
- The shared row source is `loadPluginListPayload` with one optional selection callback, called before any row of a marketplace record is composed. `list`, `browse`, and the LLM list tool pass none. Under `--scope`, the search's selection is empty for the other scope, so nothing is opened or composed there.
- The search opens the index only after `list`'s loader has read the catalog. When the index does not open, the search checks every entry of the loaded catalog instead, so a catalog that `list` shows as good never fails in `search`.
- Tie order: the name step of `shared/compare-name-scope.ts` becomes its own export and orders the plugin name, then the marketplace name; then scope, `project` first; then the plugin name and the marketplace name by code unit.
- No term: `search requires at least one <term>.`, after `info`'s message.
- The flag catalog gate makes `search` a catalog verb now, so `search` completes at the top level and `search -` offers `--scope` in this phase. Phase 3 adds only its own flags.
- The test that gives every verb a surplus argument cannot hold a verb with free words. It gains a marker for such a verb; it is not weakened for the others.
- A failure that is not a catalog failure (for example a `state.json` that does not parse) must reach the user as an error and never as an empty result. The planner follows `list`'s report where the flat kind can carry it, and the command error path otherwise, with a unit test either way (P2-DC-15).
- The D-PS-03 row says that a search sends no network request and may write the scope's search index cache file, which is inside containment (NFR-10).
- Phase 3 can rank before it composes without a new design: one pass with a selection that records the matches and selects nothing, then a second pass that selects only the rows to show.
- Catalog names and descriptions reach the terminal as `list` prints them: no control characters are stripped today. The search inherits this and does not change it (P2-DC-16).

### Decided autonomously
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

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `edge/args.ts`: `tokenizeArgs` (quotes kept as one token, no escapes) and `parseArgs` (`--scope`). `edge/handlers/plugin/shared.ts`: `withParsedArgs`, `rejectUnknownFlag`.
- `orchestrators/plugin/list-flow.ts`: `loadPluginListPayload` (exported) over private glue: `enumerateMarketplacePlugins`, `loadMarketplaceManifestSoftly`, `manifestLookupFor`, `computeOrphanFold`, `buildMarketplaceMessage`, `shouldShow`. Exported row functions: `composeInstalledListRow` (`list-installed-row.ts`), `availableRowMessage` (`list-candidate-row.ts`), `orderPluginListBlocks` (`list-orphan-fold.ts`).
- `persistence/search-index-io.ts`: `searchIndexStore.open(locations, marketplace, manifestPath)` returns a `SearchIndex`; `candidates(terms)` returns `{scope, marketplace, name, description?}` in catalog order. `open` rejects with the reader's error when the catalog cannot be read.
- `shared/compare-name-scope.ts`: `compareByNameThenScope`.
- `shared/notification-grammar.ts`: `formatPluginRow`, `PLUGIN_ROW_LAYOUT`, `truncateDescription`, `tallySentence` (a tally verb gives `<n> <verb>`). `shared/notification-json.ts`: `wireRow`, and `rowId`, which keeps a name that holds `@` as the id.

### Established Patterns
- A new notification kind touches the closed sets: the `NotificationMessage` union, the switches in `notification-present.ts`, `notification-summary.ts`, `notification-dispatch.ts`, and `notification-json.ts`, a body composer in the grammar, the TypeBox schema in `notification-wire.ts`, the generated `schema/claude-plugin.schema.json` (`scripts/generate-wire-schema.mjs`), `test/architecture/wire-schema.test.ts`, and `docs/json-output.md` (`test/architecture/json-output-docs.test.ts`).
- A new verb touches: `edge/router.ts` (`SubcommandHandlers`, `TOP_LEVEL_SUBCOMMANDS`, `SPELLINGS_BEFORE_RELOAD`, `USAGE_LINES_BEFORE_RELOAD`, `CommandId`, `TOP_LEVEL_VERB_ROUTES`), `edge/register.ts`, and the tests `test/edge/router.test.ts`, `test/edge/register.test.ts`, `test/edge/state-generation-gate.test.ts` (`GATED_COMMAND_IDS`), `test/architecture/flag-catalog-drift.test.ts` (if the verb joins the flag catalog), and `test/architecture/soft-dep-marker-policy.test.ts` (every `*_CONTEXT` declaration).
- Every new source file needs its test file (`test:corresponding`) with 100% direct coverage.
- Not-installed rows (`available`, `remote`, `unavailable`, `partially-available`) cannot hold a `scope` today (`SCOPE_BEARING_LIST_STATUS`). The flat row needs a scope on every row, so the scope belongs to the search row, not to the list message types.
- `LIST_CONTEXT.rowPolicies` shows content reasons on `available` and `remote` rows; the central policy does not. The search must use `list`'s policies.

### Integration Points
- `list` reads a plugin directory for almost every row (`resolveStrict`), so composing rows only for matches is what keeps the search fast.
- The LLM tool `pi_claude_marketplace_plugin_list` (`edge/handlers/tools.ts`) and `browse` call `loadPluginListPayload`; the refactor must leave their results unchanged.
- `splitCompletionInput` splits on white space and does not read quotes. Completion after `search` returns nothing for free words, so this does not matter in this phase.

</code_context>

<specifics>
## Specific Ideas

- Text form, for `search review`:

  ```text
  ● code-review@official [user] v1.2.0 (installed)
      Reviews a pull request and posts comments.
  ○ review-tools@community [project] v0.3.0 (available)
      Helpers for reviewers.
  ◌ linter@community [project] v2.0.0 (remote)
      Lints code before a review.

  Plugin search: 3 matched
  ```

- Upstream evidence is in the D-PS-02 row. A terminal probe of the upstream panel's filter was not run; nothing in this design depends on it.

</specifics>

<deferred>
## Deferred Ideas

- Phase 3: the status filters, `--limit` and the cut-list wording, the measured time budget, `help search`, flag completions, and the cucumber scenarios for those. A filter needs a row's status before the cut, so Phase 3 decides how many rows to compose.
- Phase 4: `docs/output-catalog.md` with its catalog fixtures, README and its translations, CHANGELOG, AGENTS.md, and `.planning/codebase/`.
- Not planned: matching `tags`, `keywords`, `category`, or the marketplace name; a boost for an exact name; type-to-filter in `browse`; an LLM tool for search.

</deferred>
