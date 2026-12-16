---
phase: "6"
slug: "shared-status-cache"
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-15"
---

# Phase 6 — Validation Strategy

> Audit at HEAD `3abb1228`, on 2026-12-16. Each check ran on a `git archive` copy, with a temporary home. The checkout was not used for any run.

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (unit, architecture, and integration tests); cucumber-js (`features/`, adapter profile); one operator-run timing script (`test/live-uat/search-timing.mjs`) |
| **Quick run command** | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/shared/completion-cache.test.ts test/orchestrators/plugin/candidate-facts.test.ts test/orchestrators/edge-deps.test.ts test/orchestrators/plugin/search.test.ts test/integration/plugin-status-freshness.test.ts` |
| **Feature command** | `npm run test:cucumber:profile -- --profile adapter features/plugin/status-freshness.feature features/plugin/linked-cache.feature` (10 scenarios) |
| **Full suite command** | `npm run check` |

The first command of each task is in the `<verify>` block of its plan, and its result is in the plan's SUMMARY.

## Per-Requirement Verification Map

"Broken" means one change to the source in a copy. 36 such changes ran against the same 19 test files (1,171 tests, all passing unchanged). Each one failed at least one test. The numbers are failed tests.

| Requirement | Proving tests | Fails when broken? | Status |
|-------------|---------------|--------------------|--------|
| SCACHE-01 (one cache for `list`, `search`, completions) | `test/edge/register.test.ts` (registered `list`, `search`, browser, and tool leave facts for another registration); `edge-deps.test.ts` "another cache gives the same rows"; `list-flow.test.ts` (one file for each scope; the folded project row); `test/index.test.ts` | Tool gets its own cache: 1. Completions get their own cache: 1. Search gets no cache: 5. Completions save nothing: 4. No file read: 46. No file write: 81 | covered |
| SCACHE-02 (no read of plugin files while current; same rows; local folder not cached) | `list-flow.test.ts`, `search.test.ts`, and `candidate-facts.test.ts` remove the plugin folders and expect the same rows; "SROW-02 / ... / D-PS-15"; the local-folder case of `plugin-status-freshness.test.ts` | Local folder cached: 3. Reasons dropped from the fact: 27. Same rows as before the change: 252 comparisons with the phase base in `06-REVIEW.md`, no difference | covered |
| SCACHE-03 (next read is right after every command, in both processes) | `test/integration/plugin-status-freshness.test.ts`: 24 command cases, one or more for each command that the requirement names, read with `list`; scenarios of `status-freshness.feature` for `list`, `search`, and completions | Check values ignored: 55, of which 14 command cases. Rows kept: 23 command cases (copy 2 of `06-09-SUMMARY.md`). Completion rows remembered until the record or the catalog changes: 0 of 871 tests, 0 of 74 scenarios (**NO**, Gap 2) | covered since `a4946c0d` |
| SCACHE-04 (change by hand; check values; ten minutes) | `completion-cache.test.ts` D-PS-14 tables, in memory and in the file; `candidate-facts.test.ts` SCACHE-04 cases; the hand-edit case of the freshness test | Without the catalog: 17; the root: 12; the clones folder: 17; the manifest path: 3; the root path: 3; the source: 4; the MCP implementation: 6. No time limit: 3 | covered |
| SCACHE-05 (missing, unreadable, or other format) | `completion-cache.test.ts` (refused files, logged failures); `candidate-facts.test.ts`; `edge-deps.test.ts` (broken catalog and its repair); `reset.test.ts`; `install-flow-results.test.ts` | Write failure thrown: 2. Open failure thrown: 2. Other format accepted: 1. Failed drop stops `reset`: 1. Failed drop printed after an install: see `06-04-SUMMARY.md` | covered |
| SCACHE-06 (no write or removal through a link) | `locations.test.ts` (linked folder rows); `candidate-facts.test.ts` (linked before and during the run); `atomic-json.test.ts`; `completion-cache.test.ts` "replaces a link"; three scenarios of `linked-cache.feature`; 380 probe checks in `06-SECURITY.md` | Path check starts at `cache/`: unit 4, and all 3 scenarios. No second check: 1 | covered |
| SPD-01 (no files of plugins that are not shown; any status filter) | `search.test.ts` "SPD-01 / SCACHE-02" for no filter and `--available`; "a search with a limit of one keeps the fact of the row it shows" | Every hit composed, or cut too late: 9. Cache left out for `--unavailable`, `--partial`, and `--remote`: 0 of 614 (**NO**, Gap 1) | covered since `a4946c0d` |
| SPD-02 (time budgets) | `06-MEASUREMENT.md` at `5c10c21d`: every budget met. Run again here at `3abb1228`: every budget met, `search e --available` 114.7 ms (budget 150) | The script exits 1 when a median misses its budget. No CI gate, as D-PS-06 says | covered (operator run) |
| SCMD-05 (scenarios) | `search.feature` (display name, marketplace name, term too long), `status-freshness.feature`, `linked-cache.feature`: 64 scenarios pass at HEAD | Check values ignored: the `list` scenario and both `search` scenarios fail. The four completion scenarios fail on the code before the change (`06-08-SUMMARY.md`). The three match scenarios: `05-VALIDATION.md`; `search.feature` and `search-match.ts` have not changed since | covered |
| SDOC-04 (documents) | Read at HEAD: both READMEs, the CHANGELOG entry, D-PS-01 (reversed), D-PS-03, D-PS-05, D-PS-06, D-PS-10, D-PS-13 to D-PS-15, `ARCHITECTURE.md`, `AGENTS.md`. No live text names `minisearch` or the old index | Not a target for a broken copy; no automated gate reads the rows | covered (document) |

## The fixes made after the reviews

| Fix | Broken in this audit | Failed tests |
|-----|----------------------|--------------|
| Root folder is a check value (`1465d009`) | value removed | 12 |
| Whole-second rule in the status cache (`4978f5c2`) | rule removed; rule applied to fine clocks too | 4; 86 |
| Catalog memory compares four values (`ad53a833`) | back to size and modification time | 1 |
| Whole-second rule in the catalog memory (`efe85759`) | rule removed | 2 |
| Only reasons, and versions up to 256 characters (`4f456e6e`) | reasons dropped; limit removed | 27; 2 |
| Random temporary name with `wx` (`92791e45`) | `w` for `wx`; a fixed name; temporary file left; the old writer used | 1 each |
| Second path check before the save (`92791e45`) | check removed | 1 |
| Hash of the check values (`a8fd07bd`) | values stored as text | 2 |

## The gaps that the documents name

The audit wrote a probe for them on the copy. It runs the 24 cases of the freshness test and reads 12 surfaces in both loads: `list`, `search` with no filter, with `--available`, and with `--remote`, and eight kinds of completion. It compares each answer with that of a new load that has no cache. Only the first reader of a run meets an old cache, so the runs put `list`, `search`, `search --available`, and the `install`, `uninstall`, and `update` completions first in turn.

| Named gap | Result |
|-----------|--------|
| Readers other than `list` in two loads | No old answer: 11 runs of the 24 cases, 264 in all |
| Completions after each command | No old answer, part of the same runs |
| Project scope | No old answer: 6 of the 11 runs. The committed freshness test uses the user scope only; the scenarios use the project scope |
| Marketplace pinned to a commit | No old answer after `fetch`, `marketplace update`, and remove and add at another pin |
| Marketplace with a submodule | No old answer after `marketplace update` and `update` moved the submodule |
| Hosted catalog | No old answer after `fetch`, `marketplace update`, `install`, `update`, and `uninstall` |

The three kinds of marketplace ran eight times (both scopes, four first readers). The probe can fail. With the check values ignored, the same 14 cases fail as in the committed test, and all three kinds fail.

A hosted catalog is the one kind that depends on the catalog value alone, because its refresh does not replace the root folder. No command case of the committed test fails without that value, only the hand edit does. The unit tests do cover it (16 of the 17 failures above), so no integration case is proposed.

## Gaps

Both gaps closed on 2026-12-16: the two proposed tests are in commit `a4946c0d`, and both files pass (92 tests).

### Gap 1: SPD-01, the cache behind the other status filters (closed)

The requirement says "with any status filter". Only no filter and `--available` have a test. A search that leaves the cache out for `--unavailable`, `--partial`, and `--remote` passes all 614 tests of the five files that could see it. On 5,000 plugins that search would take about 15 s again.

Proposed: one more row, `an --unavailable search`, in the table of "SPD-01 / SCACHE-02" in `test/orchestrators/plugin/search.test.ts`. It passes at HEAD (50 tests) and fails on that change. `--partial` and `--remote` stay without a row: the fixture has no such plugin, and the code has one path for all four.

### Gap 2: SCACHE-03 and SCACHE-04, completion rows after a clone appears (closed)

The committed tests change the install record or the catalog between two lookups, never the clones folder. Completion rows that are remembered until the record or the catalog changes pass 871 tests and 74 scenarios. `install --partial` would then not offer a plugin that was just fetched. T-06-22 accepts slower key presses, so such a memory is a likely later change.

Proposed: "SCACHE-04: a plugin that is cloned between two lookups of one cache is available in the second", in `describe("pluginRows")` of `test/orchestrators/edge-deps.test.ts`, after the SCACHE-03 case. It passes at HEAD (42 tests) and fails on that change. A scenario does not work here: it passed on the broken copy, so it does not see what one Pi remembers.

Both behaviors are right at HEAD. The gaps are in the tests, not in the code.

## Not Run

- `npm run check`, fallow, and the `builtin` cucumber profile. A full check ran in the checkout.
- File systems with whole-second times, two real processes, macOS, and Windows. `06-REVIEW-2.md` holds the first two.
- A second timing of the last commit: the timing above is one run, with a one-minute load of 9.7. A run of `5c10c21d` just after it gave 121.5 ms for `search e --available`, so the fixes made it no slower.

## Validation Sign-Off

- [x] Every requirement has a named proof
- [x] SPD-01 and SCACHE-03 were partial (Gaps 1 and 2) and are covered since `a4946c0d`
- [x] `nyquist_compliant` is true: both proposed tests landed
