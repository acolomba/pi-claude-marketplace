---
phase: 02-search-command
plan: 03
status: complete
subsystem: plugin
tags: [plugin-search, search-command, edge-route, orchestrator, cucumber]

requires:
  - phase: 02-search-command
    provides: "02-01: the `select` callback of loadPluginListPayload and domain/search-match.ts (rankMatch, compareSearchHits); 02-02: the plugin-search notification kind"
provides:
  - "orchestrators/plugin/search.ts: createSearchPlugins(store, loadRows = loadPluginListPayload) and SearchPluginsOptions { ctx, cwd, scope?, terms, run }"
  - "orchestrators/plugin/search.messaging.ts: SEARCH_CONTEXT, label `Plugin search` over LIST_CONTEXT.rowPolicies"
  - "orchestrators/plugin/operations.ts: searchPlugins = createSearchPlugins(searchIndexStore)"
  - "shared/notify-context.ts: notifySearchWithContext(ctx, run, context, message); shared/notification-dispatch.ts: emitPluginSearchContext; shared/notification-present.ts: presentPluginSearch is exported"
  - "edge/handlers/plugin/search.ts: makeSearchHandler(); the route `search` -> handler `search`, CommandId `plugin search`, the help line, the flag catalog entry `search: []`"
  - "features/plugin/search.feature (5 scenarios) and the plugin-search arms of features/lib/result-rows.ts"
  - ".planning/PROJECT.md: D-PS-02, D-PS-03, and `search` in the NFR-5 constraint"
affects: [02-04, search command]

actuals:
  tokens: 22400
  tasks: 3
  commits: 3
plan_head_before: 419175e4b120d4f18db551bc9b3b171165c30894
plan_head_after: 4d92b7a8daa9a86432fb83561943db2057e97e12

tech-stack:
  added: []
  patterns:
    - "A command that shows a subset of list's rows passes a `select` callback to list's row source, so it composes no row of its own"

key-files:
  created:
    - extensions/pi-claude-marketplace/orchestrators/plugin/search.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/search.messaging.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/search.ts
    - test/orchestrators/plugin/search.test.ts
    - test/orchestrators/plugin/search.messaging.test.ts
    - test/edge/handlers/plugin/search.test.ts
    - features/plugin/search.feature
  modified:
    - .fallowrc.json (restored byte-equal to 86e198fd)
    - extensions/pi-claude-marketplace/edge/{router,register,flag-catalog}.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts
    - extensions/pi-claude-marketplace/shared/{notify-context,notification-dispatch,notification-present}.ts
    - features/lib/result-rows.ts
    - features/plugin/{help,state-generation-refusal}.feature
    - test/edge/{router,register,flag-catalog,state-generation-gate}.test.ts
    - test/edge/completions/provider.test.ts
    - test/architecture/{flag-catalog-drift,soft-dep-marker-policy}.test.ts
    - test/orchestrators/plugin/operations.test.ts
    - test/shared/{notify-context,notification-dispatch,notification-present}.test.ts
    - .planning/PROJECT.md

key-decisions:
  - "The search selects names per marketplace record and keeps the hits in a map keyed by scope, marketplace, and name; it then rebuilds one block per hit, in compareSearchHits order, from the rows list's source composed. A hit with no composed row is dropped, because list does not show it either."
  - "When the index does not open, every loaded catalog entry is a candidate, and the failure goes to the debug log only; the search result is the same."
  - "An installed record that the loaded catalog does not declare, or every installed record when the catalog did not load, is matched on its name alone (rankMatch with no description). A declared installed plugin matches only through its catalog entry."
  - "A rejection of list's row source (a state.json that does not parse) propagates to the command's error report; the search emits nothing of its own."
  - "In the register argument table, `search` is variadic: a further word is another term, so the `surplus positional` refusal does not apply to it. The empty-quoted refusals use `Search term must not be empty.`"

patterns-established:
  - "A command context that shares another command's row policies spreads that context's `rowPolicies` and adds its own label, so the marker policy test compares both against one literal"

requirements-completed: [SRCH-02, SRCH-03, SRCH-04, SRCH-05, SRCH-07, SRCH-08, RANK-01, SROW-02, SCMD-03]

duration: 45min
completed: 2026-12-14
---

# Phase 2 Plan 03: The Search Command Summary

**`/claude:plugin search <term>... [--scope user|project]` runs end to end: it reads `list`'s rows through a selection, ranks the matches across every marketplace and both scopes, shows the catalogs it could not read after them, matches installed plugins that their catalog dropped by name, and touches no network.**

## Performance

- **Duration:** about 45 min (08:17 to 09:02 local)
- **Tasks:** 3 of 3
- **Files modified:** 33 (29 in Task 1, 3 in Task 2, 1 in Task 3)

## Accomplishments

- Task 1 added the orchestrator, its messaging context, the bound operation, the context emitter chain (`notifySearchWithContext` -> `emitPluginSearchContext` -> `presentPluginSearch`), the edge handler, the route, the help line, the flag catalog entry, completion, the generation gate entry, the plugin-search arms of the cucumber row projections, the first scenarios, and the `.fallowrc.json` restore.
- Task 2 added the by-name match of installed plugins that their catalog dropped or could not load (SRCH-05) and its scenario.
- Task 3 recorded D-PS-02 and D-PS-03 in `.planning/PROJECT.md` and named `search` in the NFR-5 constraint.

## Task Commits

1. **Task 1: Wire the search command end to end** - `55d01928` (feat). Hook: every pre-commit hook passed, `npm run check:commit` passed.
2. **Task 2: Match installed plugins that their catalog dropped by name** - `40254865` (feat). Hook: every pre-commit hook passed, `npm run check:commit` passed.
3. **Task 3: Record D-PS-02 and D-PS-03** - `4d92b7a8` (docs). Hook: every pre-commit hook passed; the build-input hook did not run for this file.

## One real search, as the scenarios pin it

Scenario "A term inside a word matches the plugins that hold it": marketplace `tools` (dir source, user scope) offers `code-review`, `reviewer`, and `deploy` at 1.0.0, with no description; the user runs `/claude:plugin search view`.

Terminal text (the same rows the unit cases pin):

```
○ code-review@tools [user] v1.0.0 (available)
○ reviewer@tools [user] v1.0.0 (available)

Plugin search: 2 matched
```

JSON payload (`origin` holds the per-run ids):

```json
{
  "schemaVersion": 1,
  "kind": "plugin-search",
  "origin": { "kind": "command", "commandId": "plugin search", "invocationId": "<id>" },
  "severity": "info",
  "needsReload": false,
  "tally": { "label": "Plugin search", "failures": 0, "warnings": 0, "success": { "count": 2, "verb": "matched" } },
  "plugins": [
    { "status": "available", "name": "code-review", "id": "code-review@tools", "reasons": [], "version": "1.0.0", "marketplace": "tools", "scope": "user" },
    { "status": "available", "name": "reviewer", "id": "reviewer@tools", "reasons": [], "version": "1.0.0", "marketplace": "tools", "scope": "user" }
  ],
  "marketplaces": []
}
```

## Cases and scenarios that failed before the change (RED)

- Task 1: the new modules did not exist, so `test/orchestrators/plugin/search.test.ts`, `search.messaging.test.ts`, and `test/edge/handlers/plugin/search.test.ts` failed to load (`ERR_MODULE_NOT_FOUND`), and the new `presentPluginSearch`, `emitPluginSearchContext`, `notifySearchWithContext`, and `searchPlugins` cases failed on the missing exports. With the `search` route removed from `edge/router.ts`, all 4 scenarios of `features/plugin/search.feature` failed (`Unknown subcommand: "search".`).
- Task 2: 2 of 14 unit cases failed: `SRCH-05: matches an installed plugin that the loaded catalog dropped by its name` and `SRCH-05: matches by name the installed plugins of a record whose catalog did not load`. The other two new cases (a term outside the name does not match; a declared installed plugin matches through its catalog entry once) pin behavior that already held. With `search.ts` at `55d01928`, the scenario `An installed plugin that its catalog dropped shows with not in manifest` failed (no match); the other 4 passed.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The operations test uses the notification boundary**
- **Found during:** Task 1
- **Issue:** The operations test's `makeCtx()` returns a `NotificationContext`, which does not satisfy the `ExtensionContext` that `SearchPluginsOptions.ctx` needs (tsc TS2740).
- **Fix:** The `searchPlugins` case uses `createNotificationBoundary(1)` and `runWithNothingLoaded()`.
- **Commit:** 55d01928

**2. [Rule 3 - Blocking] The register argument table gains a `variadic` flag**
- **Found during:** Task 1
- **Issue:** The table runs a `surplus positional` refusal for every verb, but a further word is another search term.
- **Fix:** The `search` row sets `variadic: true`, and the loop drops only that one kind for a variadic verb. `search` did not join `SCOPELESS_VERBS`.
- **Commit:** 55d01928

**3. The marker policy test shares one literal for list and search**
- The `LIST_CONTEXT` row literal moved to a `LIST_MARKERS` constant that both the `LIST_CONTEXT` and `SEARCH_CONTEXT` rows use, so fallow dupes sees no copied table. The values are unchanged.

**4. A typed installed-record fixture in the search test**
- `test/orchestrators/plugin/search.test.ts` builds a typed `installedRecord()`, because `buildInstalledPluginRecord` returns `Record<string, unknown>` and the fake row source needs `ExtensionState` records. Its fields are in a different order from the fixture in `dependency-bindings.test.ts`, and `npx fallow dupes` reports no clone group. A reviewer may prefer a shared typed fixture.

**5. Only the search arms of the cucumber row projections**
- `pluginRowRecords` reads a search's `plugins` (shared with the background-update arm), and `marketplaceRowRecords` reads a search's `marketplaces` (its failed catalogs). `resultsRowRecords` was not changed, so `the results list these marketplaces and plugins:` still fails on a plugin-search result; no scenario uses it on one.

**6. The refusal feature's examples table keeps its padding**
- Only the row `| search demo |` was added. The one usage table whose cell grew was realigned; the examples table, which carries extra padding, was not.

**7. Commit trailer**
- The run rules named `Claude Fable 5.2`; the three commits carry `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, the model that wrote them, as the session's attribution instruction gives it. The `Claude-Session` line is as given.

**8. TDD order in Task 1**
- In Task 1 the source modules were drafted before their tests; the RED evidence above is the missing modules and the scenario run with the route removed. Task 2 was test-first.

**9. A pre-commit run that checked nothing**
- The first `pre-commit run --files $F` of Task 1 ran under zsh, which passes `$F` as one argument, so it exited 0 having checked no file, and the following `git add` failed on the joined pathspec (nothing was committed). The run was repeated with a zsh array; 18 hooks passed.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Plan Readiness (02-04)

- Step texts that exist: `Given the marketplace "<mp>" is published as a dir source`, `Given the marketplace "<mp>" offers these plugins:` (`name | version`; offering again rewrites the live catalog of a dir source), `Given the marketplace "<mp>" is added to the user scope` (or project), `Given the user has run "<command>"`, `When the user runs "<command>"`, `Then the result has these fields:`, `Then the result lists these plugins:`, `Then the result lists these marketplaces:`.
- Field names: `kind`, `severity`, `needs reload`, `tally label`, `tally failures`, `tally warnings`, `tally success count`, `tally success verb`; a usage error has `message` and `usage`.
- Search row columns: `marketplace | id | name | status | reasons | scope | version` (a search row's `marketplace` is a plain string field, and `scope` is always present). `list` rows of the same tree use `marketplace name | marketplace scope | ...`, and an available row in its own scope's block has an empty `scope`.
- `result-rows.ts` arms as built: `pluginRowRecords` (`plugin-search` -> `result.plugins`), `marketplaceRowRecords` (`plugin-search` -> `result.marketplaces`, the failed catalogs). `resultsRowRecords` has no search arm.
- The scenario plugins have no description; the catalog fixture step has no description column.
- Unit helpers in `test/orchestrators/plugin/search.test.ts`: `createRowSource(records, failed)`, `createIndexStore(proposals | "unopenable")`, `catalog(mp, entries)`, `available(name, reasons?)`, `installed(name)` (a `{not in manifest}` row), `installedRecord()`, and `seedProjectTools(cwd)` for real files. The handler test has `seedSearchableScopes(t)`.

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/orchestrators/plugin/search.ts, search.messaging.ts, edge/handlers/plugin/search.ts, features/plugin/search.feature
- FOUND: 55d01928, 40254865, 4d92b7a8 in `git log`
- Gates at 4d92b7a8: `npx tsc --noEmit` 0, `npm run fallow` 0, `npm run test:unpaired` 0, `npm run check:features` 0, ESLint on the 25 changed `.ts` files 0, `npm run test:modules` 0, `git diff --quiet 86e198fd -- .fallowrc.json eslint.config.js rule-packs/architecture.json` 0, the adapter-profile cucumber run of search, help, and state-generation-refusal 46 of 46 scenarios passed. Direct coverage of the ten Task 1 sources exited 0, and of `search.ts` again after Task 2.
