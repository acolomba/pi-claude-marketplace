---
milestone: plugin-search
audited: 2026-12-16T07:00:00Z
status: tech_debt
scores:
  requirements: 42/42
  phases: 6/6
  integration: 11/11
  flows: 13/13
gaps:
  requirements: []
  integration: []
  flows: []
retired_requirements: ["SIDX-01", "SIDX-02", "SIDX-03", "SIDX-04", "SIDX-05"]
pending_human:
  - id: "P6-DC-01"
    phase: "06-shared-status-cache"
    item: "The cache holds what the plugin files say and not whole rows (D-PS-13). The maintainer had agreed to whole rows. Confirm or reverse."
  - id: "P5-DC-08"
    phase: "05-plain-scan-and-match-fields"
    item: "Two entries of one catalog with the same name and description share their display names (D-PS-11). Confirm or reverse."
tech_debt:
  - phase: 05-plain-scan-and-match-fields
    items:
      - "No row shows the display name that a term matched (DISPLAYNAME-01)."
  - phase: 06-shared-status-cache
    items:
      - "The first filtered search with no cache takes about 15.6 s on 5,000 plugins. A change under plugin-clones/ empties the cache of every marketplace in the scope (P6-DC-08)."
      - "`search e --available` takes 113 to 140 ms of its 150 ms budget."
      - "The writer of state.json and the other saved files uses a temporary name that can be computed (F-06-02, ATOMICTMP-01). The status cache is fixed. Older than this milestone, medium, not accepted."
      - "Old facts can show for ten minutes at most in the cases of P6-DC-10 and P6-DC-12."
      - "dropMarketplaceCache takes two parameters that it does not use, and one comment in marketplace/add.ts is out of date (MA-DC-04)."
  - phase: documentation
    items:
      - "The CHANGELOG entry ends with the placeholder (#PR) (P4-DC-01)."
  - phase: audit
    items:
      - "The verification reports of Phases 1 to 5 were not repeated after the later phases changed their files. Each has a note (MA-DC-05)."
      - "Nothing was tested on macOS or Windows."
nyquist:
  compliant_phases: ["01-search-index", "02-search-command", "03-filters-limit-and-speed", "04-documentation", "05-plain-scan-and-match-fields", "06-shared-status-cache"]
  partial_phases: []
  missing_phases: []
  overall: compliant
---

# Milestone plugin-search: audit

**Status: tech_debt.** No blocker. All 42 active requirements are delivered. Two choices wait for the maintainer.

This audit replaces the one of 2026-12-15, which described the search index. The maintainer reviewed the decision log on that day, and Phases 5 and 6 changed the design: a plain scan in place of the index, two more match fields, and one status cache for `list`, `search`, the browser, the LLM tool, and tab completion.

`npm run check` exits 0 at `5b3652b0`: 2,656 scenarios under the adapter profile and 249 under the builtin profile.

## Requirements

| Requirements | Phase | Proof | Final |
| --- | --- | --- | --- |
| SRCH-02..08, RANK-01..04, SROW-01..04, SCMD-03 | 2 | 02-VERIFICATION, and 4,800 equal searches after the index was removed (Phase 5) | satisfied |
| SRCH-01, SRCH-09, SRCH-10, SCMD-01, SCMD-02, SCMD-04 | 3 | 03-VERIFICATION | satisfied |
| SROW-05, SDOC-01..03 | 4 | 04-VERIFICATION; the later text under SDOC-04 | satisfied |
| SCAN-01..03, SMF-01..03 | 5 | 05-VERIFICATION, 05-VALIDATION | satisfied |
| SCACHE-01..06, SPD-01, SPD-02, SCMD-05, SDOC-04 | 6 | 06-VERIFICATION, 06-VALIDATION, 06-MEASUREMENT | satisfied |
| SIDX-01..05 | 1 | - | retired with the index |

47 requirements: 42 satisfied, 5 retired, 0 unsatisfied, 0 orphaned. SPD-01, partial in the first audit, now holds with every status filter.

## Phases

| Phase | Plans | Verification | Security | Code review |
| --- | --- | --- | --- | --- |
| 1. Search Index | 5/5 | passed, then its result was removed by Phase 5 | T-01-02, then open, is closed by Phase 6 | findings fixed |
| 2. Search Command | 4/4 | passed 12/12 | 0 open | findings fixed or decided |
| 3. Filters, Limit, and Speed | 7/7 | passed 38/38 | 0 open | clean |
| 4. Documentation | 3/3 | passed 18/18 | 0 open | findings fixed |
| 5. Plain Scan and Match Fields | 6/6 | 5/5, one choice for the maintainer | 0 open | 2 passes, findings fixed |
| 6. Shared Status Cache | 10/10 | 7/7, one choice for the maintainer | 0 open; the three findings of the audit are fixed for the cache | 2 passes, findings fixed |

## Integration (gsd-integration-checker, at `5b3652b0`)

No broken link, no unused new export, and no leftover of the index in source, scripts, package files, or user documents. The checker ran 21 test files and 228 scenarios. Its own probe made 13 reads after each of 16 steps in two loads of the extension and compared them with a load that had no cache: no difference.

| Link | Status |
| --- | --- |
| Router, handler, `searchPlugins`, `loadPluginListPayload` | wired |
| One flag catalog for the handler, the completions, and the help | wired |
| Status filters shared by `list` and `search` | wired |
| Catalog `displayName` to `rankMatch`, in both passes | wired |
| One cache object for every reader (`index.ts`) | wired |
| Catalog, check values, facts, rows | wired |
| No cache for a local folder in `list` and `search` (D-PS-15) | wired |
| Cache path check at the open and before the save (SCACHE-06) | wired |
| Rows to text, JSON, schema, and documents | wired |
| The state-generation gate refuses `search` | wired |
| No network (NFR-5, D-PS-03) | wired |

Flows, each proven: add and search; a phrase; the display name and the marketplace name; the limit in text and JSON; no match; the usage errors; `help search`; a catalog that cannot be read; an installed plugin that its catalog dropped; the status filters; a read after each command in two loads; reset and search; a linked `cache/` folder.

## Open before the pull request

1. The two choices above (`.planning/milestones/plugin-search-DUBIOUS-CHOICES.md`, "Decisions waiting on you").
2. Replace `(#PR)` in CHANGELOG.md with the pull request number.
3. The project rule: offer the version bump before the pull request.
4. SonarCloud must report zero new issues on the pull request before it merges.

## Resolved after the audit (2026-12-16, on PR #374)

- P6-DC-01: the maintainer confirmed that the cache holds what the plugin files say (D-PS-13).
- P5-DC-08: the maintainer decided that a catalog with a repeated plugin name is refused (D-PS-16), so two entries cannot share a name.
- MA-DC-04: `dropMarketplaceCache` takes only the path of the cache file, and the comment in `marketplace/add.ts` is corrected.
- P4-DC-01: the CHANGELOG entry names #374.
- The version bump was offered, and the maintainer declined it. The version stays 0.24.0.

## Deliberately carried

- A search of one marketplace only (SRCH-F1), type-to-filter in `browse`, and an LLM tool for search are out of scope by the decision of 2026-12-13.
- Backlog: ARGQUOTE-01, CATALOGCTRL-01, DISPLAYNAME-01, ENTRYSTUB-01, ATOMICTMP-01.
- No time gate runs in `npm run check`. An operator runs `test/live-uat/search-timing.mjs` (D-PS-06).
