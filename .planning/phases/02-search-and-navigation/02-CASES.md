# Phase 2 browser cases and evidence contract

This file records the cases of search, filters, the pointer, scrolling and Info. The execution rules, the meaning of **Read**, **Write** and **Cancel**, and the reference are those of [01-CASES.md](../01-persistent-browser-and-first-install/01-CASES.md). The pin is `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. A case takes the ID of the first inventory row that it proves. The inventory is in [02-RESEARCH.md](02-RESEARCH.md).

A new case needs all of these:

- a scenario that passes on the pin and in Pi
- a comparison case in `scripts/tui-browser-cases.mjs` and its number of transitions in `scripts/tui-compare.mjs`
- a fault run that fails at the named step
- a row in `scripts/tui-browser-evidence.json`

A scenario that the pin cannot run goes into the `onlyInPi` list of `scripts/tui-scenarios.mjs`.

## Production feature files

| Feature | Cases |
| --- | --- |
| [view-state.feature](../../../features/plugin/tui/view-state.feature) | N13, N19 |

## View state

| ID | Scenario title | Initial facts, keys and observable result |
| --- | --- | --- |
| N13 | An install keeps the list on the plugin that took its place | Project `tools` offers `lib-01` to `lib-08`. Down twice, then Enter three times installs `lib-03`. Escape returns to Browse with the marker on `lib-04`. End and Enter three times installs `lib-08`. Escape puts the marker on `lib-07`. Pi also checks both declarations and records. |
| N19 | Moving down stops at the last plugin | The same eight plugins. End marks `lib-08`. Down changes nothing, and `lib-08` keeps the marker. |

Eight rows fit on both sides at 60 by 20. A longer root list cannot match before the search row ships, because the pin has control rows that Pi lacks.

## Inventory rows

| Inventory row | Proved by |
| --- | --- |
| N13 | Case N13. The unit tests of `plugin-browser.ts` titled `PBN-04` use one plugin name in both scopes and in two marketplaces. |
| N19, bottom end | Case N19. Up on the first row belongs to S10. |
| PBC-07, keys | The unit tests of `plugin-browser.ts` titled `PBC-07` count the names and descriptions that Down, PgDn and End read at 100 and at 2,000 plugins. The tests of `browser-list.ts` and `viewport.ts` check that lists are reused and that pages have no gap and no overlap. |

## Reviewed differences

| Reviewed difference | Decision |
| --- | --- |
| Pi has no Scope, Filters or search row, and no hint for them | Each control stays hidden until it works, as "Controls that span phases" in 01-CASES.md says. The plan that ships a control deletes its allowance in `scripts/tui-compare.mjs`. |
