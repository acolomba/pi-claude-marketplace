# Phase 3: Filters, Limit, and Speed - Context

**Gathered:** 2026-12-14
**Status:** Ready for planning

<domain>
## Phase Boundary

A user narrows a search with the status filters of `list` and with a row limit. `/claude:plugin help search` shows the full command line, and the completions offer each flag. A recorded measurement shows that a search on a large catalog stays within its time budget.

The full command line of this phase:

```text
/claude:plugin search <term>... [--installed] [--available] [--unavailable] [--partial] [--remote] [--limit <n>] [--scope user|project]
```

Out of this phase: `docs/output-catalog.md`, README and its translations, CHANGELOG, AGENTS.md, and `.planning/codebase/` text (Phase 4), except where a gate of `npm run check` forces an edit in this phase (`docs/json-output.md` and the generated schema, if the payload changes). No LLM tool and no change to `browse` or to what `list` shows (operator decision, 2026-12-13).

Requirements: SRCH-01, SRCH-09, SRCH-10, SPD-02, SCMD-01, SCMD-02, SCMD-04.

</domain>

<decisions>
## Implementation Decisions

The run was autonomous. Each decision below that a reviewer may want to reverse has an entry in `.planning/DUBIOUS-CHOICES.md` (IDs `P3-DC-NN`). Upstream has no `search` command (D-PS-02), so no decision here has an upstream contract to follow.

### The status filters (SRCH-10)
- The five flags are `list`'s: `--installed`, `--available`, `--unavailable`, `--partial`, `--remote`. A match passes when `list`'s own predicate (`shouldShow` in `orchestrators/plugin/list-flow.ts`) shows its row under the same flags. With no filter flag, every match passes. With two or more, a match of any named status passes.
- The search does not copy the predicate. It passes the flags to the shared row source, so `list` and `search` cannot disagree about one plugin.
- The tally counts the matches that pass the filters. When none passes, the search prints `Plugin search: nothing matched.`, as a search with no match does.
- A failed marketplace is listed whatever the filters are, as in Phase 2.

### The limit (SRCH-09)
- The default is 20 rows (P3-DC-01). `--limit <n>` sets another number.
- `<n>` is a whole number, 1 or more, written in decimal digits. The flag may stand anywhere on the line, as `--scope` may. When it stands twice, the last one counts, as for `--scope`.
- Usage errors, in the wording of `--scope`: `--limit requires a value: a whole number, 1 or more.` and `Invalid --limit value: "<x>". Must be a whole number, 1 or more.`
- The limit applies after the ranking and the filters. It counts match rows only: failed marketplaces are listed after the rows and are not cut.
- The cut report is one more part of the tally line (P3-DC-02): `Plugin search: 57 matched, 37 not shown`. With a failed marketplace: `Plugin search: 1 failure, 57 matched, 37 not shown`. `matched` stays the full count of matches. A list that is not cut has no `not shown` part.
- JSON: the `plugin-search` payload gains an optional field `omitted`, a whole number of 1 or more, present only when the list is cut. `tally.success.count` stays the full count, and `plugins` holds the rows shown. `schemaVersion` stays 1: the kind has not been released. The generated schema and `docs/json-output.md` change with it.

### How many rows the search composes (SRCH-09, SPD-01)
- With no filter, or with `--installed` alone, the search composes rows only for the rows it shows. Whether a plugin is installed is in `state.json`, so no plugin directory is read to answer `--installed`.
- With `--available`, `--unavailable`, `--partial`, or `--remote`, the search composes a row for every match that is not installed (and for the installed matches when `--installed` is also set). A plugin's status in these four comes from its files, so the search cannot count the matches it leaves out without it. The cost is bound by the number of matches, never by the size of the catalog (P3-DC-03).
- To rank before it composes, the search must know which rows the row source would compose. The row source tells it: each selection call names its row candidates (name, description, installed or not), in the order it would compose them. The fold rules stay in the row source: a plugin installed in a project clone of a user marketplace is one candidate, not two. The search ranks the candidates with `rankMatch`, takes the first `<n>`, and asks for those rows only.
- A composed row is still checked and ranked by its own name and description (the Phase 2 rule). By construction a candidate and its row carry the same name and description.
- The count of matches is exact: with no filter, one candidate gives one row.
- A catalog that changes between the two passes can give fewer rows than chosen. The search shows the rows it has and never a negative `not shown`.

### Command surface (SRCH-01, SCMD-01, SCMD-02)
- The handler's usage line is the full command line above, with the prefix `Usage: `.
- The handler reads the flags it accepts from the flag catalog (`parseFlagNames("search")`). The catalog entry of `search` holds the five filter entries, shared with `list` as one constant, and `--limit`. The completions read the same entry.
- The order of the usage errors: an unknown flag, a `--limit` error, no term, a blank term.
- `/claude:plugin help search` is new (P3-DC-04). It prints, at info severity, the usage line and a few plain lines: what a term matches, that quotes make a phrase, what the filters do, and the default limit. The default limit in this text, in the flag description, and in the code come from one constant.
- The usage of `help` becomes `Usage: /claude:plugin help [marketplace|search]`, and the last line of the top-level usage becomes `help [marketplace|search]`.
- The top-level usage keeps the line `search <term>... [--scope user|project]` (P3-DC-05). The line of `list` names no filter either. `help search` holds the flags.
- After `--limit`, the completions offer nothing: the value is a number.

### The time measurement (SPD-02)
- The catalog: one path-source marketplace of 5,000 plugins in the user scope. Each plugin has a real directory with a `plugin.json` and one skill. Ten are installed. Names and descriptions are made from a word list with a fixed seed.
- The span: from the router's dispatch of the command to its notification, in one Node process. Pi's own start is not part of it.
- The queries: a narrow one (two terms, a few matches), a broad one (one letter, thousands of matches), one with no match, and the narrow one with `--available`.
- The budgets, as the median of 20 runs on the development machine (P3-DC-06):
  - a later search in a session (the index is in memory): 150 ms for the narrow query and for the one with no match, 300 ms for the broad one and for the narrow one with `--available`;
  - the first search in a session (the index file is on disk): 500 ms;
  - the first search after the catalog changes (the index is built and saved): 1,500 ms.
- The broad query with a status filter composes thousands of rows. It is measured and recorded, and it has no budget (P3-DC-03).
- A script that an operator runs makes the catalog in a temporary Pi home, runs the queries, and prints the numbers. It is committed. The results, with the machine and the Node version, go into a record in this phase's folder. No gate of `npm run check` measures time (P3-DC-07).
- When a budget is missed, this phase changes the search until it holds, as the roadmap says.

### Behavioral tests (SCMD-04)
- Scenarios go in `features/plugin/search.feature`, and the `help` ones in `features/plugin/help.feature`. Each fails without its change.
- To cover: each of the five filters; two filters together; a filter that no match passes; `--limit` with a cut, in text and in JSON; the default limit with 21 matches; a limit above the number of matches; the limit with a filter; the three `--limit` usage errors; `help search`; the new last line of the top-level usage.
- The fixtures of `features/plugin/list-filters.feature` show how to make a plugin of each status.

### Decided autonomously
- [Limit] Q: "What is the default?" → Selected: "20" — `npm search` shows 20; a row takes two lines, so 20 rows fill one screen.
- [Cut] Q: "A new line or the tally?" → Selected: "The tally" — one line already counts the matches.
- [Count] Q: "With a status filter, exact count or fewer rows composed?" → Selected: "Exact count" — SRCH-09 asks how many matches are left out.
- [Help] Q: "Does the top-level line list the filters?" → Selected: "No" — as `list`.
- [Budget] Q: "Which numbers?" → Selected: the ones above — the spike measured 150 ms to load the index and 25 ms for the worst query on 5,000 plugins.
- [Research] Q: "Run the research step?" → Selected: "No" — the roadmap sets no research flag, and this file holds the code facts.

### Claude's Discretion
- Names of functions, types, and files, and how the row source gives its candidates (a richer selection call, or a plan step and a compose step), within the complexity ceilings and the fallow boundaries. One load of the state and the catalogs is better than two when both shapes fit.
- The exact lines of `help search` after the usage line.
- The script's place (`test/live-uat/` holds the other operator-run drivers) and the file name of the record.
- Plan decomposition. The row source's candidates with the two-pass search, the handler with the catalog and the completions, the cut in the notification kind, `help search`, the scenarios, and the measurement are the natural parts.

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `orchestrators/plugin/list-flow.ts`: `PluginListPayloadOptions` holds `installed`, `available`, `unavailable`, `partial`, `remote`, and `select`. `shouldShow` is the filter predicate. `enumerateMarketplacePlugins` composes the installed rows of a record first (`composeInstalledListRow`), then the catalog entries that are not installed and not in `excludeFromAvailable` (`availableRowMessage`). `computeOrphanFold` composes a project clone's rows and keeps the installed ones (`foldOrphanListRows`).
- A row's description is the catalog entry's (`list-installed-row.ts` reads it from the looked-up entry, `list-candidate-row.ts` from the entry itself).
- `orchestrators/plugin/search.ts`: `selectMatches` (index candidates, then `rankMatch`), `rankedRows`, `searchBlocks`, `createSearchPlugins(store, loadRows)`.
- `edge/handlers/plugin/list.ts`: the scan of filter flags driven by `parseFlagNames("list")`. `edge/args.ts`: `parseArgs` takes `--scope` out and leaves every other token in `positional`, in order.
- `edge/flag-catalog.ts`: `CATALOG`, `completionFlagEntries`, `parseFlagNames`. `test/architecture/flag-catalog-drift.test.ts` checks the handlers against it.
- `edge/handlers/plugin/help.ts`: the topics are none, `help`, `marketplace`, and `market`.
- `shared/notification-grammar.ts`: `tallySentence` builds `<label>: <n> failure(s), <n> warning(s), <n> <verb>`. `shared/notification-types.ts`: `PluginSearchMessage`. `shared/notification-wire.ts`: the `plugin-search` member (`tally`, `plugins`, `marketplaces`).
- `domain/manifest-cache.ts` keys a loaded catalog by its modification time and size, so a second read in one process is cheap.

### Established Patterns
- A change to the wire payload touches `shared/notification-wire.ts`, `shared/notification-json.ts`, the generated `schema/claude-plugin.schema.json` (`scripts/generate-wire-schema.mjs`), `docs/json-output.md`, and the architecture tests that lock them.
- The top-level usage text is asserted in `test/edge/router.test.ts`, `test/edge/register.test.ts`, `test/edge/handlers/plugin/help.test.ts`, `test/shared/notification-grammar.test.ts`, `test/architecture/flag-catalog-drift.test.ts`, and the features `help.feature`, `usage-errors.feature`, and `state-generation-refusal.feature`.
- Every new source file needs its test file with 100% direct coverage. A test that touches the user scope runs under the hermetic home helpers.
- An operator-run script carries `fallow-ignore-file unused-file` with a reason.

### Integration Points
- The LLM tool `pi_claude_marketplace_plugin_list` and `browse` call `loadPluginListPayload`. With no selection, their rows must not change.
- `search` writes only the scope's search index file (D-PS-03) and sends no network request (NFR-5). BLOCK F of `eslint.config.js` holds it to that.

</code_context>

<specifics>
## Specific Ideas

- Text form of a cut list, for `search review --limit 2`:

  ```text
  ● code-review@official [user] v1.2.0 (installed)
      Reviews a pull request and posts comments.
  ○ review-tools@community [project] v0.3.0 (available)
      Helpers for reviewers.

  Plugin search: 5 matched, 3 not shown
  ```

- The spike of Phase 1 on 5,000 synthetic plugins: index build 470 ms, `loadJSON` 150 ms, worst query 25 ms.

</specifics>

<deferred>
## Deferred Ideas

- Phase 4: `docs/output-catalog.md` with its catalog fixtures, README and its translations, CHANGELOG, AGENTS.md, and `.planning/codebase/`.
- Not planned: a cap on the length of a term (P2-DC-60); `--limit 0` or `--all` for no limit; paging; a time gate in `npm run check`.

</deferred>
