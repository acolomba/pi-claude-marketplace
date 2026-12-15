---
milestone: plugin-search
audited: 2026-12-15T06:30:00Z
status: tech_debt
scores:
  requirements: 32/33
  phases: 4/4
  integration: 14/14
  flows: 9/9
gaps:
  requirements: []
  integration: []
  flows: []
partial_requirements:
  - id: "SPD-01"
    status: "partial"
    phase: "1 (index half), 2 and 3 (row half)"
    claimed_by_plans: ["01-04-PLAN.md"]
    completed_by_plans: []
    verification_status: "passed"
    evidence: "With no status filter, or with --installed alone, the search composes only the rows it shows (orchestrators/plugin/search.ts, firstHits before the second pass). With --available, --unavailable, --partial, or --remote it composes every match and cuts after (D-PS-05, DUBIOUS-CHOICES P3-DC-03, MA-DC-03). REQUIREMENTS.md keeps the requirement's first wording and marks it Complete."
stale_verifications: []
pending_human:
  - id: "04-HV-1"
    phase: "04-documentation"
    item: "The language of the README passage on search, and that README.es.md says the same thing in good Spanish. The code blocks are identical in both files; a machine did not judge the prose."
tech_debt:
  - phase: 01-search-index
    items:
      - "T-01-02 (medium, open, not accepted): a symlink at <extensionRoot>/cache/ is followed, so a search, a marketplace add or update, apply, import, bootstrap, and the background update can write the index file outside the scope, and a marketplace removal can delete one there. The containment walk of searchIndexFile starts at the cache directory. .planning/codebase/CONCERNS.md holds the full entry. Below the blocking threshold of the security gate."
      - "An index that cannot be written or dropped fails silently for the user: the failure goes to the debug log only (SIDX-03, by design)."
  - phase: 02-search-command
    items:
      - "P2-DC-19: the JSON form of a search row (plugin-search payload) is new public surface, settled by the autonomous run; D-PS-07 says it can change until a release ships it."
      - "P2-DC-16, P2-DC-46, P2-DC-60: smaller decisions of the autonomous run that wait for the operator (DUBIOUS-CHOICES.md, 'Decisions waiting on you')."
  - phase: 03-filters-limit-and-speed
    items:
      - "P3-DC-22: `search e --available` takes about 14.5 s on a catalog of 5,000 plugins, because a status filter composes every match. The row has no time budget (D-PS-06)."
      - "The timing record (03-MEASUREMENT.md) measured commit 497b6346. The later commits were not measured again: 391c8848 (one push per hit), the documentation phase, and the audit scenarios. None changes the search path except 391c8848."
      - "P3-DC-11, P3-DC-30: `--limit` takes the next word as its value, so `search --limit --scope user review` names the wrong word in its error."
      - "P3-DC-29: the name comparison that `list` and reconcile share now builds one Intl.Collator at module load. Same order (300,000 random pairs, 0 differences); no review pass read that commit."
      - "P3-DC-01, P3-DC-06: the default limit of 20 and the time budgets (150, 300, 500, 1,500 ms) were chosen by the autonomous run."
  - phase: 04-documentation
    items:
      - "The CHANGELOG entry's top line ends with the placeholder `(#PR)`. Replace it when the pull request exists (P4-DC-01)."
      - "04-REVIEW.md ends with status issues_found: the third and last review pass left two warnings and one note, which the orchestrator fixed with no further review (P4-DC-11)."
      - "The seven usage-error fixtures of the catalog's search section hold typed messages. Two scenario rows and the contract test bind them to the catalog block, not to the argument parser (P4-DC-10)."
      - "Three older false statements in the Usage errors part of docs/output-catalog.md were corrected in passing; the generic `Subcommands: ...` usage block that no code prints is still shown there (04-01-SUMMARY, 'Left as found')."
  - phase: audit
    items:
      - "The `marketplace remove` scenario does not guard the index delete: the rows of a removed marketplace come from the scope's records. Only test/orchestrators/marketplace/remove.test.ts proves the delete (MA-DC-01)."
      - "No behavioral scenario runs a search after plugin update's marketplace sync replaced a checkout. A unit test covers the refresh (test/orchestrators/plugin/update-flow.test.ts)."
nyquist:
  compliant_phases: ["01-search-index", "02-search-command", "03-filters-limit-and-speed", "04-documentation"]
  partial_phases: []
  not_validated_phases: []
  missing_phases: []
  overall: compliant
---

# Milestone plugin-search: audit

**Status: tech_debt.** No blocker. Every requirement is delivered, one of them in part by a recorded decision. The debts below need the operator's review before or after the close.

The audit ran at `ff950aa6`. `npm run check` exits 0 on that commit: 2,641 scenarios under the adapter profile and 249 under the builtin profile.

## What the milestone delivers

`/claude:plugin search <term>... [--installed] [--available] [--unavailable] [--partial] [--remote] [--limit <n>] [--scope user|project]` prints one ranked list of the plugins whose name or description holds every term, across the marketplaces of both scopes, merged with the installed plugins. It uses no network. A saved index per catalog (MiniSearch) narrows the candidates, and the commands that change a catalog keep it current.

## Requirements (3-source cross-reference)

Sources: the traceability table of REQUIREMENTS.md, the requirements table of each phase's VERIFICATION.md, and the `requirements_completed` field of each SUMMARY.md.

| Requirements | Phase | REQUIREMENTS.md | VERIFICATION.md | SUMMARY frontmatter | Final |
| --- | --- | --- | --- | --- | --- |
| SIDX-01..05 | 1 | Complete | passed | listed | satisfied |
| SPD-01 | 1, 2, 3 | Complete | passed (index half in Phase 1; row half carried to Phase 2) | not listed | **partial** (see below) |
| SRCH-02..08, RANK-01..04, SROW-01..04, SCMD-03 | 2 | Complete | passed | listed | satisfied |
| SRCH-01, SRCH-09, SRCH-10, SPD-02, SCMD-01, SCMD-02, SCMD-04 | 3 | Complete | passed | listed | satisfied |
| SROW-05, SDOC-01..03 | 4 | Complete | passed | listed | satisfied |

33 requirements: 32 satisfied, 1 partial, 0 unsatisfied, 0 orphaned.

**SPD-01, partial.** The requirement says: "A search queries the index first and composes rows only for the hits it shows. It resolves no other plugin on disk."

- With no status filter, or with `--installed` alone, this holds. The search keeps the best `limit` hits, then composes only those rows.
- With `--available`, `--unavailable`, `--partial`, or `--remote`, it does not hold. The status of a match depends on its plugin files, so the search composes every match, then filters, counts, and cuts. This keeps `<m> matched, <n> not shown` exact.
- Decision row D-PS-05 in PROJECT.md records the choice, made by the autonomous run. REQUIREMENTS.md still shows the first wording.
- For the operator: change the wording of SPD-01 to match D-PS-05, or change the behavior (for example, an estimated count under a status filter). Until then the measured cost is P3-DC-22.

## Phases

| Phase | Plans | Verification | Validation | Security | Code review |
| --- | --- | --- | --- | --- | --- |
| 1. Search Index | 5/5 | passed | validated, compliant | 0 open; T-01-02 open below the threshold | findings fixed |
| 2. Search Command | 4/4 | passed 12/12, re-verified at `d4aa9abf` | validated, compliant | 0 open | 3 passes, findings fixed or decided |
| 3. Filters, Limit, and Speed | 7/7 | passed 38/38, re-verified at `d4aa9abf` | validated, compliant | 0 open (16/16 closed) | 2 passes, clean |
| 4. Documentation | 3/3 | passed 18/18 | validated, compliant | 0 open (9/9 closed) | 3 passes; the last findings fixed with no further review |

The reports of Phases 2 and 3 were out of date, because later phases changed files they cover. A verifier checked each again on the final tree. After the audit added four scenarios to `features/plugin/search.feature`, the orchestrator regenerated the fingerprints of the Phase 3 and Phase 4 reports and added a note to each (MA-DC-02).

## Integration (gsd-integration-checker, at `d4aa9abf`, completed by the orchestrator)

The checker found no broken link and no orphaned export. It reported 12 links as wired and 2 as partly checked, because it did not open two files. Both are covered by other evidence:

| Link | Status | Evidence |
| --- | --- | --- |
| Router, handler, orchestrator | wired | `router.ts`, `register.ts`, `operations.ts` (`searchPlugins = createSearchPlugins(searchIndexStore)`) |
| State-generation gate applies to `search` | wired | `edge/state-generation-gate.ts` exempts a fixed set that does not hold `search` |
| The index narrows only the candidates that are not installed | wired | `search.ts` (`candidateHits`); an index that does not open keeps every candidate |
| `marketplace add`, `update`, plugin update's sync refresh the index | wired | `add.ts:1406`, `update.ts:1031`, `update-flow.ts:385`, each with a unit test |
| `marketplace remove` and `reset` drop the index | wired | `remove.ts:1226`, `reset.ts:216`, each with a unit test |
| The `select` hook of `loadPluginListPayload` | wired | `list-flow.ts`; `list`, `browse`, and the LLM tool pass no selection and are unchanged |
| The status filters are shared by `list` and `search` | wired | `flag-catalog.ts` (`STATUS_FILTER_FLAG_ENTRIES`) |
| `--limit` to the tally, the text, and the JSON form | wired | `search.feature` (the limit scenarios, text and JSON); `test/architecture/json-output-docs.test.ts` passes on the schema and the document |
| Help and completions | wired | `help.test.ts`, the completion scenarios of `search.feature` |
| NFR-5, D-PS-03 | wired | `search.ts` is outside `NETWORK_SEAMS`; two scenarios assert that the git host receives no request |
| The catalog's search section is bound to fixtures | wired | the Phase 4 verifier ran the catalog tests: 15 states, each rendered through the real helpers |

End-to-end flows:

| Flow | Status | Proof |
| --- | --- | --- |
| A. Add a marketplace, search, ranked row | proven | `search.feature:7`, `:369` |
| B. An installed plugin that its catalog dropped | proven | `search.feature:30` |
| C. Update a marketplace with a changed catalog, then search | proven | `search.feature:802`, added by the audit, with a failing run on a stale index |
| D. Remove a marketplace, then search | proven for the command flow | `search.feature:852`, added by the audit; the index delete itself is proven by `remove.test.ts` only |
| E. A status filter with a limit | proven | `search.feature:785` |
| F. A catalog that cannot be read | proven | `search.feature:528` |
| G. JSON mode | proven | `search.feature:347`, `:699` |
| H. Both scopes record the marketplace | proven | `search.feature:369` |
| I. Reset, then search | proven | `search.feature:899`, added by the audit, with a failing run |
| A hand edit of a local catalog, then search (SIDX-04) | proven | `search.feature:935`, added by the audit, with a failing run on a stale index |

Before the audit, flows C, D, and I were proven only in halves: a unit test for the refresh or the drop, and a separate search. Commit `ff950aa6` adds the four scenarios (MA-DC-01).

## Nyquist coverage

| Phase | VALIDATION.md | Compliant |
| --- | --- | --- |
| 1 | validated | true |
| 2 | validated | true |
| 3 | validated | true |
| 4 | validated | true |

## Open before the pull request

1. Replace `(#PR)` in CHANGELOG.md with the pull request number.
2. The project rule: offer the version bump (`package.json`, `package-lock.json`, `sonar-project.properties`) before the pull request.
3. SonarCloud must report zero new issues on the pull request before it merges.

## For the operator's review

`.planning/DUBIOUS-CHOICES.md` lists every decision the autonomous run made that a reviewer may want to reverse. The ones with the most weight:

- **T-01-02**: the symlinked `cache/` directory. Not fixed and not accepted. A fix moves the start of the containment walk to the extension root for the cache paths.
- **SPD-01 and D-PS-05**: a status filter composes every match (see above), and the cost on a large catalog (P3-DC-22).
- **P3-DC-01 and P3-DC-06**: the default limit of 20 and the time budgets.
- **P2-DC-19 and D-PS-07**: the JSON form of a search row.
- **P3-DC-11**: `--limit` takes the next word as its value.
- **P1-DC-01, P1-DC-02**: the first decisions on the index (its file place and format).

## Deliberately carried

- `search` in one marketplace only (SRCH-F1), type-to-filter in `browse`, and an LLM tool for search are out of scope by the operator's decision of 2026-12-13.
- No time gate runs in `npm run check`. An operator runs `test/live-uat/search-timing.mjs` (D-PS-06).
