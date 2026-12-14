---
phase: 03-filters-limit-and-speed
plan: 02
subsystem: notifications
status: complete
tags: [notify, json-wire, schema, search]

requires:
  - phase: 02
    provides: the plugin-search kind, its matched tally, and its wire payload
provides:
  - "`omitted?: number` on PluginSearchMessage.tally, TallySource.tally, and ResolvedTallySuccess"
  - "the `<n> not shown` part of the tally line"
  - "the optional top-level `omitted` (integer >= 1) of the plugin-search payload, its schema entry, and its docs row"
affects: [search orchestrator limit, plugin-search scenarios]

actuals:
  tokens: 4360
  tasks: 2
  commits: 2
plan_head_before: d6be225e89dca6da4a93e02af4cbbc38cd48529c
plan_head_after: f104c98c7ab1ab560cc04f39ab0dc88482853135

tech-stack:
  added: []
  patterns:
    - "A count that the text prints in the tally line and the JSON lifts to the top level travels in ResolvedTallySuccess"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/shared/notification-types.ts
    - extensions/pi-claude-marketplace/shared/notification-resolve.ts
    - extensions/pi-claude-marketplace/shared/notification-grammar.ts
    - extensions/pi-claude-marketplace/shared/notification-json.ts
    - extensions/pi-claude-marketplace/shared/notification-wire.ts
    - schema/claude-plugin.schema.json
    - docs/json-output.md
    - test/shared/notification-resolve.test.ts
    - test/shared/notification-grammar.test.ts
    - test/shared/notification-json.test.ts
    - test/shared/notification-wire.test.ts

key-decisions:
  - "The resolver keeps an omitted count only when it is above 0, so a count of 0 never prints or serializes (SRCH-09 prohibition)"
  - "tallySentence delegates the success part and the not-shown part to a small successParts helper"

patterns-established: []

requirements-completed: [SRCH-09]

duration: 25min
completed: 2026-12-14
---

# Phase 3 Plan 02: The omitted count of a cut search Summary

**A `plugin-search` message can carry the number of matches the limit left out: the text tally line prints `57 matched, 37 not shown`, and the JSON payload carries a top-level `omitted` (integer, 1 or more) that the schema and `docs/json-output.md` declare.**

SRCH-09 is only partly delivered here: no command sets the count yet. The search of 03-03 sets it, and the scenarios of 03-03 and 03-04 prove it end to end.

## Performance

- **Duration:** about 25 min
- **Tasks:** 2
- **Files modified:** 11

## Accomplishments

- `PluginSearchMessage.tally`, `TallySource.tally`, and `ResolvedTallySuccess` gained `omitted?: number`. `resolveTallySuccess` copies it when the count is above 0 and the omitted count is above 0.
- `tallySentence` prints `<n> not shown` after the success part through the new `successParts` helper. Every other tally renders as before.
- The `plugin-search` arm of `toWirePayload` writes a top-level `omitted` through `wireOmittedField`. `wireTally` is unchanged, so `tally` never holds `omitted`.
- `PLUGIN_SEARCH_PAYLOAD` declares `omitted: Type.Optional(Type.Integer({ minimum: 1 }))`. The schema is regenerated with `npm run schema:generate`. The docs table gained the `omitted` row, and the `plugins` row now says "Matched plugins shown, best match first."

## Task Commits

1. **Task 1: The tally line says how many matches the list left out**: `05a0b44a` (feat(notify): report the matches a search leaves out)
2. **Task 2: The search JSON carries `omitted`, in the schema and the docs**: `f104c98c` (feat(notify): add the omitted count to the search JSON)

## Behavior cases

Cases that failed before the source change:

- `test/shared/notification-resolve.test.ts`: "SRCH-09: a plugin search keeps the omitted count in its matched tally"
- `test/shared/notification-grammar.test.ts`: "formatEnvelopeArguments composes a tally sentence with SRCH-09: the matches a search leaves out after the matched count" (`Plugin search: 57 matched, 37 not shown`)
- `test/shared/notification-grammar.test.ts`: "... SRCH-09: the matches a search leaves out after a failed catalog and the matched count" (`Plugin search: 1 failure, 57 matched, 37 not shown`)
- `test/shared/notification-json.test.ts`: "SRCH-09: lifts the omitted count of a cut search to the top level and out of the tally"
- `test/shared/notification-wire.test.ts`: "SRCH-09: accepts a plugin-search payload with an omitted count"

Cases that passed before the change and guard the edges:

- Resolve: "a plugin search with no omitted count resolves no omitted key"; "a plugin search with no match resolves no tally, omitted count or not". The case "a plugin search with an omitted count of 0 resolves no omitted key" was added with the `> 0` guard.
- Grammar: "no not-shown part for a search that is not cut" (`Plugin search: 2 matched`).
- Wire: rejects `omitted` of 0, of 1.5, and of `"3"`. These were already refused by `additionalProperties: false`, and they now guard the `minimum: 1` integer constraint. The existing "rejects a plugin-search payload with a field the schema does not declare" still passes.
- JSON: the existing SROW-04 search case asserts the whole payload with `deepStrictEqual`, so a payload with no omitted count has no `omitted` key.

## Verification

- Task 1 test command (resolve, grammar, present, dispatch, summary): 786 tests, 786 pass, 0 fail.
- Task 2 test command (json, wire, wire-schema, json-output-docs, notify-closed-set-locks): 356 tests, 356 pass, 0 fail.
- `npm run test:coverage:direct` for notification-resolve, notification-grammar, notification-json, and notification-wire: each exited 0 (100% direct coverage).
- `npx tsc --noEmit`: exit 0. `npm run fallow`: exit 0, both times. ESLint on the task 1 files: exit 0.
- Grep gates: `not shown` in the grammar code = 2; `omitted` in the resolve code = 4; `"omitted"` in the schema = 1; `| \`omitted\`` in the docs = 1; the plugin-search fields marker = 1; `omitted` in the wire code = 1.
- Both commits passed the pre-commit hook, `npm run check:commit` included.

## Decisions Made

- The resolver copies `omitted` only when it is above 0 (`omitted !== undefined && omitted > 0`). The plan said to copy it "when it is defined". The plan's prohibition says no `not shown` count of 0 or below may print or serialize, and without the guard a 0 would print `0 not shown` and write a payload that the schema refuses. The `count > 0` rule is kept, as `count <= 0` returns no success category.
- The success part and the not-shown part are built in a new private helper, `successParts`, in `notification-grammar.ts`, as the plan allowed.
- The JSON helper is `wireOmittedField`, placed beside `wireTallyField`.

## Deviations from Plan

None beyond the `> 0` guard recorded under Decisions Made. It stays within the plan's intent and its prohibition.

## Issues Encountered

None.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

The search orchestrator (03-03) can set `tally.omitted` on its `PluginSearchMessage`. The text and JSON forms follow from it with no further change.

## Self-Check: PASSED

- All 11 modified files exist and are in the two commits.
- `05a0b44a` and `f104c98c` are ancestors of HEAD.
