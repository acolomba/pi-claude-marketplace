---
phase: 06-shared-status-cache
plan: 10
subsystem: docs
tags: [search, list, timing, status-cache, decisions, codebase-map]

requires:
  - phase: 06-shared-status-cache
    provides: "06-01 to 06-09: the status cache, its readers, its check values, and the freshness test"
provides:
  - "test/live-uat/search-timing.mjs on a cloned marketplace, with four states, a `list` row, and a budget for `search e --available`"
  - "06-MEASUREMENT.md: one recorded run that meets every budget"
  - "The decision rows D-PS-13, D-PS-14, and D-PS-15, and notes on six older rows"
  - "The codebase map, both READMEs, and the CHANGELOG entry describe the status cache"
affects: []

actuals:
  tokens: 33052
  tasks: 3
  commits: 4
plan_head_before: b457fdd06986755c9c7c364480590ec2ece9d876
plan_head_after: 3b11009e8af9e9cb3db9cd85ef44a0f1bb864725

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - .planning/phases/06-shared-status-cache/06-MEASUREMENT.md
  modified:
    - test/live-uat/search-timing.mjs
    - test/live-uat/README.md
    - .planning/PROJECT.md
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/CONCERNS.md
    - .planning/codebase/INTEGRATIONS.md
    - .planning/codebase/STRUCTURE.md
    - .planning/codebase/TESTING.md
    - README.md
    - README.es.md
    - CHANGELOG.md

key-decisions:
  - "D-PS-13: the status cache holds what a plugin's files say, not the finished row"
  - "D-PS-14: the cache is checked on every read, and no command's correctness depends on a drop"
  - "D-PS-15: a marketplace from a local folder is not cached for list, search, the browser, and the LLM tools"

patterns-established: []

requirements-completed: [SPD-02, SDOC-04]

coverage:
  - id: D1
    description: "A search with a status filter on 5,000 plugins meets a budget of 150 ms with a current cache"
    requirement: SPD-02
    verification:
      - kind: other
        ref: "test/live-uat/search-timing.mjs at 5c10c21d, exit 0, recorded in 06-MEASUREMENT.md"
        status: pass
    human_judgment: false
  - id: D2
    description: "The decision rows and the codebase map describe the status cache, and T-01-02 left the list of concerns"
    requirement: SDOC-04
    verification:
      - kind: other
        ref: "the awk and grep gates of Task 2; linked-cache.feature, adapter profile: 3 scenarios (3 passed)"
        status: pass
    human_judgment: true
    rationale: "The gates look for words. Whether the texts are right and clear needs a reader."
  - id: D3
    description: "Both READMEs and the CHANGELOG say what a user notices, and no file outside .planning names the old index"
    requirement: SDOC-04
    verification:
      - kind: other
        ref: "the grep gates of Task 3 and the two checks over the tree"
        status: pass
    human_judgment: true
    rationale: "A reader must judge the wording and the Spanish text."

duration: 15 min
completed: 2026-12-15
status: complete
---

# Phase 6 Plan 10: Timing Record and Documents Summary

**With a current cache, `search e --available` on 5,000 plugins has a median of 113.4 ms against a budget of 150 ms, and the decision rows, the codebase map, the READMEs, and the CHANGELOG now describe the status cache.**

## Performance

- **Duration:** about 15 min
- **Completed:** 2026-12-15
- **Tasks:** 3
- **Files:** 11 modified, 1 created

## The recorded run

One run was made. It met every budget, so there was no second one. Commit `5c10c21d`, Node v26.15.0, exit code 0.

| State | Command | Runs | Median ms | Min ms | Max ms | Budget ms | Result |
|---|---|---|---|---|---|---|---|
| empty | `search e --available` | 1 | 15601.7 | 15601.7 | 15601.7 | - | no budget |
| later | `search quartz relay` | 20 | 34.6 | 30.2 | 45.7 | 150 | met |
| later | `search zzqxj` | 20 | 23.9 | 21.2 | 34.6 | 150 | met |
| later | `search e` | 20 | 46.8 | 41.5 | 65.4 | 300 | met |
| later | `search quartz relay --available` | 20 | 34.5 | 29.7 | 69.1 | 300 | met |
| later | `search e --available` | 20 | 113.4 | 99.6 | 151.2 | 150 | met |
| later | `list` | 20 | 100.2 | 86.5 | 123.1 | - | no budget |
| first | `search quartz relay` | 20 | 119.4 | 106.0 | 161.5 | - | no budget |
| changed | `search quartz relay` | 20 | 88.4 | 73.4 | 257.1 | - | no budget |
| changed | `search e` | 20 | 142.0 | 127.3 | 182.2 | - | no budget |

The one-minute load was 1.93 before the run and 2.82 after it, and the script itself is part of the second value. The five-minute load was still 9.56 at the start, from the checks before it.

The budgets of a plain search also hold when no cached fact serves: the two `changed` medians are below 150 and 300 ms.

The margin of the new budget is 36.6 ms at the median. The slowest of the 20 runs was 1.2 ms above the budget number, so a busy machine can make this row miss.

## Task Commits

1. **Task 1: The timing script measures a cloned marketplace, and the run is recorded** - `5c10c21d` (test), `735fcdff` (docs)
2. **Task 2: The decision rows and the codebase map describe the status cache** - `18aef077` (docs)
3. **Task 3: The READMEs, the CHANGELOG entry, and the last look over the tree** - `3b11009e` (docs)

## For the orchestrator

### Lines whose words the phase does not match to the letter

`REQUIREMENTS.md` (SPD-01, SCACHE-02, and SCACHE-03 already have new words):

- Line 18 says that every command that changes a status drops the cache. The cache checks itself, and several commands drop nothing (D-PS-14).
- Line 64 (SPD-01) and line 82 (SCACHE-02) have no exception for a marketplace from a local folder, whose files are read on every run (D-PS-15).
- Lines 10, 20, 65 (SPD-02), and 84 (SCACHE-04) still call the budget, the check values, and the time limit open. D-PS-06 and D-PS-14 settle them.

`ROADMAP.md`:

- Lines 63 to 65 say that Phase 6 checks that every command that changes a status drops the cache.
- Line 341 (the goal) says that a status "and row" come from one cache, and that a search with a status filter is as fast as one without. The cache holds no row. `search e --available` takes 113.4 ms and `search e` 46.8 ms. The narrow pair is equal (34.5 and 34.6 ms).
- Line 344 lists two open questions that are settled.
- Line 346 describes the old index in the present tense.
- Line 349 (criterion 2) has no exception for a local folder.

`STATE.md`: only the position lines 8, 11, 30, and 1459 are old. I found no wrong statement about the cache.

`DUBIOUS-CHOICES.md`, for its owner: P3-DC-22 (lines 31 and 1110, a filtered search takes 14 seconds) now holds only with nothing cached or for a local folder. P1-DC-34 (line 37, the linked `cache/` folder) is fixed by SCACHE-06 and D-PS-14.

### Backlog entries, checked against the code

| Entry | Finding |
|---|---|
| STAMPTYPE-01 | Its subject is gone. The file's `stamp` is one text (`Type.String()`), and the implementation is a value inside it, so no schema lists the three names. |
| STAMPREQ-01 | Its subject is gone. `GetPluginIndexOptions` does not exist, and `PluginFactsRequest.mcpImplementation` is required. |
| EDGEDEPSCASES-01 | **Do not delete it.** Only the name `loadManifestForMarketplace` is gone. Both open points are still in `test/orchestrators/edge-deps.test.ts`, now in `describe("pluginRows")`: the two labels chosen by a conditional in a loop body (lines 734 and 829), and the title with "verdict read(s)" (line 735). It needs new words. |

`ROADMAP.md` line 386 names all three. I did not edit `BACKLOG.md`, because the plan forbids it.

## Files read that needed no edit

`STACK.md`, `CONVENTIONS.md`, `docs/output-catalog.md` (the search section and the `list` rows), `docs/json-output.md`, and `AGENTS.md`. I searched the two long `docs/` pages for words about the cache and about files that are read, and read the places found, not every line.

## Checks

| Check | Exit code or value |
|---|---|
| `node --check` of the script | 0 |
| The script without its sandbox variable | 1, with the refusal, as it must |
| The four guards of the script and the guard of the guide | 3, 4, 0, 2, as expected |
| `npm run fallow` | 0 |
| The recorded run | 0 |
| The two guards of the record | 1 and 2, as expected |
| Cucumber, adapter profile, `linked-cache.feature` (3 scenarios, 33 steps) | 0 |
| Unit tests of `locations.ts` and `candidate-facts.ts` (83 tests) | 0 |
| The 15 gates of Task 2 over the documents | the expected value each |
| The four gates of Task 3, and the two checks over the tree | the expected value each |
| `SKIP=npm-check pre-commit run --files ...`, at least twice for each commit | 0 each on the last run |
| `npm run check:commit` in the hook of the first commit | 0 |
| The commit hook, four commits | 0 each |

The hook skipped `check:commit` for the other three commits, because they have no build input.

Not run: `npm run check`, as the plan says. Also not run: the rest of the cucumber suite, and the `builtin` profile.

## Deviations from Plan

1. **The milestone section does not say that a search with a status filter is as fast as one without.** The plan asks for that sentence, but the measurement shows it only for a narrow search. The bullet says that such a search has a median of at most 150 ms on 5,000 plugins while the cache is current.
2. **D-PS-14 does not list the move of a dependency among the steps that dropped nothing.** Section 2 of the research says that a move did drop the cache, through the update's swap.
3. **D-PS-03 says "the one file that a search writes for a marketplace"**, because there is one file for each marketplace.
4. **EDGEDEPSCASES-01 is not dead**, as the table above says. The plan expected that it was.
5. **The READMEs have one sentence that the plan does not ask for:** after an edit in a local folder, argument completion can use the old state for a few minutes. Without it, "your own edits show at once" would read as if it held for completion too.

## Choices the plan did not settle

- The draft of the script from planning fitted. I changed only its header comment.
- D-PS-14 names two limits that the plan's text does not: any new or removed plugin clone empties the cache of the whole scope (P6-DC-08), and the path check trusts the extension root itself.
- D-PS-15 says in plain words that `marketplace update` does not always refresh the completions of a local folder, and names P6-DC-10 in its head.
- The record compares the new medians with those of the run before the cache in a table. It says that the catalog and the search index also differ, so the cache alone does not explain each difference. `search zzqxj` is 12 ms slower than it was then, and the record gives no cause.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

`06-MEASUREMENT.md` exists, commits `5c10c21d`, `735fcdff`, `18aef077`, and `3b11009e` are in the branch, and the sandbox folder is gone.
