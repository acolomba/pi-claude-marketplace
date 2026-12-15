---
phase: 02-search-command
plan: 02
status: complete
subsystem: notify
tags: [plugin-search, notification-kind, grammar, wire-schema, json-output]

requires:
  - phase: 02-search-command
    provides: "02-01 built nothing this plan reads; the plan only depends on the notification modules as they were at 86e198fd"
provides:
  - "notification-grammar.ts: module-private formatRowTokens(row, subject, scopeBracket: (layout) => string) and composeRowTailLines(row), shared by the list row and the search row"
  - "notification-types.ts: exported PluginSearchMessage { kind: \"plugin-search\"; marketplaces; label?; cardinality?; tally? }, a member of NotificationMessage"
  - "notification-present.ts: NotificationPresentation member { kind: \"plugin-search\"; envelope; marketplaces: readonly ResolvedMarketplace[] } and module-private presentPluginSearch(run, message, rowPolicies)"
  - "notification-grammar.ts: exported composePluginSearchBody(marketplaces: readonly ResolvedMarketplace[]): string"
  - "notification-wire.ts: module-private SEARCH_ROW and PLUGIN_SEARCH_PAYLOAD, the 11th member of NOTIFICATION_PAYLOAD_SCHEMA (after prune-committed-warning)"
  - "notification-json.ts: the plugin-search arm of wirePresentation and module-private wireSearchRows"
  - "schema/claude-plugin.schema.json regenerated (26 members); docs/json-output.md `#### plugin-search` and `### Search row`"
affects: [02-03, 02-04, search command]

actuals:
  tokens: 14071
  tasks: 2
  commits: 2
plan_head_before: d91f76af012d6edd3f51e5373411df894e1a7e04
plan_head_after: 802f305922ca424a69540de59783ed0d1165cd82

tech-stack:
  added: []
  patterns:
    - "A row formatter takes the subject text and a scope-bracket callback over the row layout, so the layout is read only after the missing-policy check"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/shared/notification-grammar.ts
    - extensions/pi-claude-marketplace/shared/notification-types.ts
    - extensions/pi-claude-marketplace/shared/notification-summary.ts
    - extensions/pi-claude-marketplace/shared/notification-resolve.ts
    - extensions/pi-claude-marketplace/shared/notification-present.ts
    - extensions/pi-claude-marketplace/shared/notification-dispatch.ts
    - extensions/pi-claude-marketplace/shared/notification-json.ts
    - extensions/pi-claude-marketplace/shared/notification-wire.ts
    - schema/claude-plugin.schema.json
    - docs/json-output.md
    - test/shared/notification-{types,summary,resolve,present,grammar,dispatch,json,wire}.test.ts
    - test/architecture/{wire-schema,notify-closed-set-locks,json-output-docs}.test.ts

key-decisions:
  - "formatRowTokens takes the scope bracket as a callback over the row layout, not as a string: a missing-policy diagnostic row can carry a status with no layout (the grammar test uses `unknown`), so the layout must be read after the missing-policy check, which stays in the helper unchanged"
  - "A failed catalog in the search body prints its header only (renderMpHeader), with no clone-note line; a failed block's own rows, if a producer ever set any, are not printed and are not on the wire `plugins`"
  - "The search row's `id` comes from the list row's rowId, so a row name that already holds `@` keeps it as its id, exactly as the same row in `list`; the text form always prints `<name>@<marketplace>`"

patterns-established:
  - "A new notification member inserted mid-union shifts every positional `NOTIFICATION_PAYLOAD_SCHEMA.anyOf[N]` index in test/shared/notification-wire.test.ts"

requirements-completed: [SROW-01, SROW-03, SROW-04, SRCH-06, SRCH-08]

coverage:
  - id: D1
    description: "The list row and every cascade print the same bytes after the row helpers split out"
    verification:
      - kind: unit
        ref: "test/shared/notification-grammar.test.ts, notification-dispatch.test.ts, the messaging tests named in the Task 1 verify command (723 tests, unchanged)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A plugin-search message prints each match at column 0 as <plugin>@<marketplace> [<scope>] with list's tokens, its description at 4 spaces cut at column 66, the failed headers after a blank line, and the matched tally"
    requirement: SROW-01
    verification:
      - kind: unit
        ref: "test/shared/notification-grammar.test.ts#SROW-01 / SROW-03: prints each match at column 0 with its marketplace, scope, and description"
        status: pass
      - kind: unit
        ref: "test/shared/notification-dispatch.test.ts#SROW-01 / SROW-03: prints the matches and the matched tally at info, with no reload hint"
        status: pass
    human_judgment: false
  - id: D3
    description: "An empty search prints only `Plugin search: nothing matched.`; a failed catalog with no match prints the failed header and `Plugin search: 1 failure` at error"
    requirement: SRCH-06
    verification:
      - kind: unit
        ref: "test/shared/notification-dispatch.test.ts#SRCH-06: a search with no match and no failure prints only the no-match line"
        status: pass
      - kind: unit
        ref: "test/shared/notification-dispatch.test.ts#SRCH-08: a failed catalog with no match prints no no-match line"
        status: pass
    human_judgment: false
  - id: D4
    description: "The JSON payload carries one search row per match (list row fields plus marketplace and an always-present scope) and only the failed catalogs; the committed schema validates it and rejects a row without scope or with an extra field"
    requirement: SROW-04
    verification:
      - kind: unit
        ref: "test/shared/notification-dispatch.test.ts#SROW-04: the JSON payload holds one search row per match and the failed catalogs"
        status: pass
      - kind: unit
        ref: "test/shared/notification-wire.test.ts#SROW-04: rejects a search row without scope"
        status: pass
      - kind: unit
        ref: "test/architecture/wire-schema.test.ts, test/architecture/json-output-docs.test.ts"
        status: pass
    human_judgment: false

duration: 35min
completed: 2026-12-14
---

# Phase 2 Plan 02: The plugin-search Notification Kind Summary

**A flat `plugin-search` kind that prints each match as `<glyph> <plugin>@<marketplace> [<scope>] ...` from the same row helpers as `list`, with its tally, failed-catalog layout, JSON payload, schema member, and docs, and no production emitter yet.**

## Performance

- **Duration:** about 35 min (07:27 to 08:02 local)
- **Tasks:** 2 of 2
- **Files modified:** 21 (1 in Task 1, 21 in Task 2, the grammar in both)

## Accomplishments

- Task 1 split the list row rendering into two module-private helpers in `notification-grammar.ts`: `formatRowTokens(row, subject, scopeBracket)` and `composeRowTailLines(row)`. `formatPluginRow` and `composePluginLines` keep their signatures and print the same bytes.
- Task 2 added the `plugin-search` kind through every closed set: types, summary (severity from `cascadeSeverity`, summary line from `buildSummaryLineForCascade`, reload hint `false`), resolve (tally), present, grammar (`composePluginSearchBody`), dispatch (command outcome and text body), JSON (`wireSearchRows`), wire (`SEARCH_ROW`, `PLUGIN_SEARCH_PAYLOAD`), the regenerated schema, and `docs/json-output.md`.

## Task Commits

1. **Task 1: Split the list row rendering into helpers** - `894614cd` (refactor). Hook: every pre-commit hook passed, `npm run check:commit` passed.
2. **Task 2: Add the plugin-search kind** - `802f3059` (feat). Hook: the first `pre-commit run --files` pass had mdformat realign one docs table and exit 1; the second pass and the commit hook passed, `npm run check:commit` passed.

## Wire and message shapes as built

- Message: `{ kind: "plugin-search"; marketplaces: readonly MarketplaceNotificationMessage[]; label?: string; cardinality?: "single" | "plural"; tally?: { verb: string; count: number } }`. Each match is a block of one row; each failed catalog is a block with `status: "failed"`, `severity: "error"`, and `plugins: []`. The tally line needs `label: "Plugin search"`, `cardinality: "plural"`, and `tally: { verb: "matched", count: <matches> }`; a count of 0 contributes no success category.
- Text: matches joined by `\n`, then `\n\n`, then failed headers joined by `\n`; with neither, the body is `Plugin search: nothing matched.`. The envelope adds the summary line before and the tally after, each separated by a blank line.
- JSON: `{ schemaVersion: 1, kind: "plugin-search", origin, severity, needsReload, summary?, tally?, plugins: SearchRow[], marketplaces: MarketplaceBlock[] }`. A search row is `wireRow(row, block)` plus `marketplace: block.name` and `scope: block.scope`.

## Cases that failed before the source change (RED)

Run of the new tests against the sources of `894614cd` (the eight `shared/notification-*.ts` files swapped back temporarily, then restored): 23 of 760 failed, and `test/shared/notification-grammar.test.ts` failed to load because `composePluginSearchBody` did not exist.

- dispatch: `classifies plugin-search as command outcome true`, the four text cases (SROW-01 / SROW-03 matches and tally, SRCH-08 failed catalog under matches, SRCH-08 failed catalog alone, SRCH-06 empty), and the two JSON cases (SROW-04 payload, SRCH-06 empty payload).
- grammar: the whole file (import failure), which holds the eleven `composePluginSearchBody` cases.
- json: `SROW-04: emits one search row per match in message order and only the failed catalogs`, `NFR-9: a search row names its marketplace with the credentials redacted`.
- present: `NFR-9: presents a plugin search with its rows resolved and its block names redacted`.
- resolve: `a plugin search resolves its matched tally beside a failed catalog`.
- summary: `a plugin search requests no reload, because it changes nothing`.
- wire: `accepts a plugin-search payload with a full search row`, and the nine existing cases whose positional member index shifted (they passed again once the indexes were updated).

The summary cases `SRCH-08: a search with an unreadable catalog resolves a marketplace failure summary` and `a plugin search with only matches resolves to info severity`, and the three wire rejection cases, passed before the change too: the residual cascade path and an absent schema member give the same answers.

## Docs sentences changed

- "The sixteen kinds in `outcome` above" became "The seventeen kinds in `outcome` above".
- "Payload kind from the twenty-seven kind sections below." became "Payload kind from the twenty-six kind sections below."
- "The ten structured kinds through `prune-committed-warning` also permit this field." became "The eleven structured kinds through `plugin-search` also permit this field."
- Both jq `outcome` lists gained `"plugin-search"` after `"prune-committed-warning"`; the list's last line now ends with `]` and `| index($kind) != null;` moved to its own line.
- New `#### plugin-search` and `### Search row` sections.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The token helper takes a scope-bracket callback, not a bracket string**
- **Found during:** Task 1
- **Issue:** With a string parameter, `formatPluginRow` had to read `PLUGIN_ROW_LAYOUT[row.status]` before the missing-policy check; the existing case with status `unknown` then threw `Cannot read properties of undefined (reading 'scope')`.
- **Fix:** `formatRowTokens(row, subject, scopeBracket: (layout) => string)`; the missing-policy arm stays first in the helper, unchanged.
- **Files modified:** extensions/pi-claude-marketplace/shared/notification-grammar.ts
- **Commit:** 894614cd

**2. [Rule 3 - Blocking] Positional member indexes in the wire test**
- **Found during:** Task 2
- **Issue:** `test/shared/notification-wire.test.ts` reads five members by position (`anyOf[14]`, `[20]` to `[23]`). Inserting `plugin-search` after `prune-committed-warning`, as the plan requires, shifted them, and nine existing cases failed.
- **Fix:** The indexes became `[15]`, `[21]` to `[24]`. No assertion changed.
- **Commit:** 802f3059

**3. Commit trailer**
- The run rules named `Claude Fable 5.2` in the `Co-Authored-By` trailer; both commits carry `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, the model that wrote them, as the session's attribution instruction gives it. The `Claude-Session` line is as given.

**4. TDD order**
- In Task 2 the production edits were drafted before the tests. The RED evidence above comes from running the new tests against the pre-change sources, swapped in temporarily, before the commit.

## Known Stubs

None. The kind has no production emitter by design; 02-03 adds it.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Plan Readiness (02-03)

- Export `presentPluginSearch` from `shared/notification-present.ts` when the dispatcher's context emitter imports it. It is module-private now.
- `SEARCH_ROW` and `PLUGIN_SEARCH_PAYLOAD` stay module-private; nothing outside the wire module needs them.
- The emitter must stamp `label: "Plugin search"`, `cardinality: "plural"`, and `tally: { verb: "matched", count }`, and keep the blocks in rank order: neither the grammar nor the JSON strategy sorts.
- `.fallowrc.json` is unchanged by this plan.

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/shared/notification-grammar.ts (`export function composePluginSearchBody(`)
- FOUND: schema/claude-plugin.schema.json (`"plugin-search"`)
- FOUND: docs/json-output.md (`<!-- fields: kind:plugin-search -->`, `### Search row`)
- FOUND: 894614cd, 802f3059 in `git log`
- Gates at 802f3059: `npx tsc --noEmit` 0, ESLint on the changed files 0, `npm run fallow` 0, direct coverage of the seven sources 0, `npm run test:unpaired` 0, `npm run test:modules` 0, `npm run schema:generate` left no diff.
