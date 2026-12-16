---
phase: 01-search-index
verified: 2026-12-14T00:00:00Z
status: passed
score: 11/11 must-haves verified
covered_files:
  - ".planning/phases/01-search-index/01-01-PLAN.md"
  - ".planning/phases/01-search-index/01-01-SUMMARY.md"
  - ".planning/phases/01-search-index/01-02-PLAN.md"
  - ".planning/phases/01-search-index/01-02-SUMMARY.md"
  - ".planning/phases/01-search-index/01-03-PLAN.md"
  - ".planning/phases/01-search-index/01-03-SUMMARY.md"
  - ".planning/phases/01-search-index/01-04-PLAN.md"
  - ".planning/phases/01-search-index/01-04-SUMMARY.md"
  - ".planning/phases/01-search-index/01-05-PLAN.md"
  - ".planning/phases/01-search-index/01-05-SUMMARY.md"
  - "extensions/pi-claude-marketplace/domain/search-index.ts"
  - "extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts"
  - "extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts"
  - "extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts"
  - "extensions/pi-claude-marketplace/orchestrators/reset/reset.ts"
  - "extensions/pi-claude-marketplace/persistence/locations.ts"
  - "extensions/pi-claude-marketplace/persistence/search-index-io.ts"
  - "package-lock.json"
  - "package.json"
  - "test/domain/search-index.test.ts"
  - "test/persistence/search-index-io.test.ts"
covered_digest: "v4:sha256:5708508d4c28636a9254abfd5815a58a5606113f3e222c08f3495d97717aea3b"
behavior_unverified: 0
overrides_applied: 0
---

# Phase 1: Search Index Verification Report

**Phase Goal:** Each marketplace catalog that a scope records has a search index of its plugin names and descriptions, in a file under the scope's extension root and in memory. The index stays current with the catalog, and a query reads the index before anything else, with no network and with no plugin resolved on disk.
**Verified:** 2026-12-14
**Status:** passed
**Re-verification:** No, initial verification

## Goal Achievement

The code was read, not the SUMMARYs. The two new modules, the five call sites, the path getter, and the dependency lines all exist, are wired, and behave as the goal states. The single-file test runs I made (listed under Behavioral Spot-Checks) pass. Full-gate evidence (`npm run check` exit 0 at four commits) is taken from the orchestrator and not reproduced here.

### Observable Truths (ROADMAP success criteria, then plan must-haves)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| SC1 | After `marketplace add`, the scope holds one atomically written index file per marketplace, holding each plugin's name and description and no other field (SIDX-01, SIDX-02) | VERIFIED | `add.ts:1406` `settleAddedMarketplace` awaits `searchIndexStore.refresh(locations, name)` after the state save. `search-index-io.ts:196-213` `save` writes through `atomicWriteText` (the write-file-atomic chokepoint). `locations.ts:441-446` `searchIndexFile` returns `<cacheDir>/search/<marketplace>.json`. `domain/search-index.ts:105-109` `normalized` keeps only `name` and `description`; the payload validator allows only those two fields. Test `SIDX-03: marketplace add leaves a search index that a fresh store opens from the file` passes. The store test `SIDX-01: the process-wide store searches no tag or keyword of a catalog entry` passes. |
| SC2 | `marketplace update` rewrites the index, `marketplace remove` deletes it, and every command that runs their code leaves the same result (SIDX-03) | VERIFIED | The five writers exist: (1) add settle, `add.ts:1406`; (2) update on a changed catalog, `update.ts:1012-1031`, inside `refreshOneMarketplace`, which `updateMarketplace` (one name) and the all-marketplaces loop both call, as does the autoupdate route; (3) plugin-update marketplace sync, `update-flow.ts:385`, only when the swap kind is `replaced`, after `refreshFramed` has released the scope lock; (4) remove, `remove.ts:1226` in `runPostRemoveCleanup`, before the partial-removal early return; (5) reset, `reset.ts:216` in `dropCompletionCaches`, which runs after each sweep. Install, apply, autoapply, import, and reset's rebuild reach `addMarketplace`'s `settleAddedMarketplace` (`add.ts:1818`) or the install seam `DEFAULT_MARKETPLACE_ADD.settle` (`install-outcome.ts:577`, `settleAddedMarketplaces`). Tests pass: `a marketplace update that changes the catalog rewrites its search index`, `...finds the catalog unchanged writes no search index`, `marketplace remove deletes the marketplace's search index`, `a plugin update whose marketplace sync moves a new clone in rewrites the search index`, `...finds the clone current writes no search index`, `settling a marketplace that an install added writes its search index`. |
| SC3 | A changed catalog (another process or a hand edit) is seen by the next query and rebuilt before it answers. A missing, unreadable, or older-format file is rebuilt and the query still answers. `reset` removes every index file (SIDX-04, SIDX-05) | VERIFIED | `search-index-io.ts:243-262` `open` takes the catalog stat first, then tries the memory copy (same catalog path and equal stamp), then the file (`readSavedIndex`), then `rebuild`. The header check at `:177-183` refuses a file whose schemaVersion, catalog path, stamp, or digest differs. `readIndexLines` returns undefined for a missing or unreadable file. Store tests pass for each rebuild case, including a one-line schemaVersion 1 file, a wrong stamp, a wrong digest, a damaged payload, and a load failure. A stamp that changes between read and re-stat saves nothing (`:226-231`). Two stores over one directory model two processes (`SIDX-04: a memory copy of an older catalog gives way to the file another store wrote`). Reset: the sweep removes the extension root, which holds `cache/search/`; `dropCompletionCaches` drops the memory copy and the file. `SIDX-05: reset removes the search index of each marketplace it swept` passes, and `test/orchestrators/reset/sweep.test.ts` seeds `cache/search/mp.json` into the swept tree. |
| SC4 | A query answers from the index files and each catalog's size and modification time alone, with no network. It returns each hit as marketplace, scope, and plugin name, and opens no plugin directory and resolves no plugin (SPD-01, Phase 1 part) | VERIFIED | `open(locations, marketplace, manifestPath)` reads only `stat(manifestPath)`, the memory copy, and the index file; a rebuild reads the catalog through `loadMarketplaceManifest`. No import of `platform/git`, a network module, `fetch`, `child_process`, or any plugin-root module exists in either new file (grep clean). `candidates(terms)` returns `SearchCandidate { scope, marketplace, name, description? }` (`domain/search-index.ts:127-148`), built from the catalog entries and origin only, so a caller composes a row only for the hits it shows. Test `SPD-01: open answers from the catalog alone and never reads a plugin directory` passes (plugin directories missing, `plugin.json` description never appears). Candidates also carry the catalog description, which is more than the criterion names and is still index-only data. |
| 5 | SIDX-01: the index covers names and descriptions only, and for any term list returns a superset of the plugins whose lowercased name or description holds each lowercased term (plan 01-01 and 01-02 truths) | VERIFIED | `INDEX_OPTIONS` fields are `["name","description"]`; `candidates` uses AND, prefix, and every ending of each word of 2 or more code points; words over 64 code points are stored whole and always candidates; lone-surrogate query words are dropped; a term list with no usable word returns every plugin. The contract test in `test/domain/search-index.test.ts` compares against a plain scan for hard cases, and passes (80/80 across the two test files). |
| 6 | SIDX-02: one file per scope and marketplace under the extension root, atomic, plus a memory copy keyed by index file path and checked against the catalog path | VERIFIED | `memory` Map keyed by `target.indexFile` (`search-index-io.ts:241`); `open` checks `copy.manifestPath === manifestPath` and an equal stamp. Tests `open answers from memory without the file or the catalog while the catalog is unchanged` and `open does not use a memory copy built from another catalog path with an equal stamp` pass. |
| 7 | SIDX-03 safety: no index step can fail or change the outcome of a lifecycle command | VERIFIED | `refresh` wraps its whole body, including `loadState` and the path getter, in one `try` and logs under `search-index`; `drop` does the same; `save` has its own `try`. A failed save leaves the memory copy answering (`open answers from memory and logs when the index cannot be saved`). The call sites need no `try` of their own, and none of the five sites changes a notification or return value (diffs read). |
| 8 | Dependency: `minisearch ^7.2.0` in `dependencies`, lock pins 7.2.0 with the audited integrity, and `domain/search-index.ts` is the only importer | VERIFIED | `package.json` and `package-lock.json` diffs add only the root dependency line and the `node_modules/minisearch` entry (version 7.2.0, integrity `sha512-dqT2XBYUOZOiC5t2HRnwADjhNS2cecp9u+TJRiJ1Qp/f5qjkeT5APcGPjHw+bz89Ms8Jp+cG4AlE+QZ/QnDglg==`). A grep over `extensions`, `test`, `features`, `scripts` finds `minisearch` only in `domain/search-index.ts`. |
| 9 | D-PS-01 is recorded in PROJECT.md | VERIFIED | `.planning/PROJECT.md:2818` holds the row; `:3167` holds the `_Last updated: 2026-12-14 after D-PS-01 ...` line. |
| 10 | NFR-10: the index path is contained | VERIFIED | `locations.ts:441-446` calls `assertSafeName` and `assertPathInside(cacheDir, ...)`. Locations tests `search index refuses a symlinked intermediate directory` and the alternate-separator row pass. Every store entry derives its path through `locations.searchIndexFile`. |
| 11 | NFR-5: `marketplace remove` gained no network use | VERIFIED | The only change in `remove.ts` is `searchIndexStore.drop(locations, name)` plus its import. `drop` runs `locations.searchIndexFile`, a Map delete, and `rm(indexFile, { force: true })`; `search-index-io.ts` imports no git, network, or child-process module. `.fallowrc.json`, `eslint.config.js`, and the rule pack are unchanged since before the phase, so the existing network gates still apply to the new files. |

**Score:** 11/11 truths verified (0 present, behavior-unverified)

### Noted Deviations (not gaps)

| Item | Plan said | Code has | Effect |
|------|-----------|----------|--------|
| Index file format | One line, `{ schemaVersion: 1, manifestPath, stamp, entries, index }` | Two lines: header `{ schemaVersion: 2, manifestPath, stamp, digest }`, then payload `{ entries, index }`; `digest` is the SHA-256 of the payload line (review fix `ee84ffd8`) | The protected behavior holds and is stronger: one atomically written file per scope and marketplace, rebuilt when its header, stamp, catalog path, or digest does not match. A schemaVersion 1 file is rebuilt, which the store test `open rebuilds a file that is a one-line envelope of schemaVersion 1` pins. |
| Real-Pi check (plan 01-05) | Envelope has schemaVersion 1 | The recorded run printed `schemaVersion 1` | The run predates `ee84ffd8`. It closed RESEARCH A2 (Pi's loader resolves `minisearch`), which the format change does not touch, because the only new import is the built-in `node:crypto`. Treated as recorded evidence, not reproduced. |
| Remove on a retained record | Index drops with the marketplace | The drop also runs when a layer remove keeps the record | The next `open` rebuilds from the catalog (SIDX-05), the same as the plugin cache file next to it, so no wrong answer results. |

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `domain/search-index.ts` | Pure index, only `minisearch` importer | VERIFIED | 183 lines, exports `SearchEntry`, `SearchOrigin`, `SearchCandidate`, `SearchIndex`, `buildSearchIndex`, `loadSearchIndex`; imported by the store |
| `persistence/search-index-io.ts` | File and memory store with `open`, `refresh`, `drop` | VERIFIED | 303 lines, `searchIndexStore` imported by add, update, remove, update-flow, reset |
| `persistence/locations.ts` | `searchIndexFile` getter | VERIFIED | Interface line 215, implementation 441 |
| `test/domain/search-index.test.ts`, `test/persistence/search-index-io.test.ts` | Paired tests | VERIFIED | Both exist and pass (80 tests, 0 failures) |
| `package.json`, `package-lock.json` | Dependency and pin | VERIFIED | See truth 8 |

### Key Link Verification

| From | To | Via | Status |
|------|----|-----|--------|
| `add.ts` `settleAddedMarketplace` | `searchIndexStore.refresh` | line 1406, between completion-cache try and seeding try | WIRED |
| `update.ts` `refreshOneMarketplace` | `searchIndexStore.refresh` | line 1031, in `snapshot.changed`, before `cascadeAutoupdates` | WIRED |
| `update-flow.ts` `syncOnce` | `searchIndexStore.refresh` | line 385, when `kind === "replaced"`, after `refreshFramed` returns | WIRED |
| `remove.ts` `runPostRemoveCleanup` | `searchIndexStore.drop` | line 1226 | WIRED |
| `reset.ts` `dropCompletionCaches` | `searchIndexStore.drop` | line 216, called from `sweepForRebuild` for a swept scope | WIRED |
| `search-index-io.ts` | `domain/search-index.ts`, `locations.searchIndexFile`, `loadMarketplaceManifest` | imports and `createSearchIndexStore(loadMarketplaceManifest)` | WIRED |
| `install-outcome.ts` default seam, `install-flow-cascade-context.ts` | `settleAddedMarketplace` | `DEFAULT_MARKETPLACE_ADD.settle`, `seam.settle(...)` | WIRED |

### Data-Flow Trace (Level 4)

| Artifact | Data | Source | Real data | Status |
|----------|------|--------|-----------|--------|
| `open` / `refresh` | catalog `plugins` | `loadMarketplaceManifest(manifestPath)` over the recorded catalog file | Yes | FLOWING |
| `open` file path | saved index | `readFile` of the file `save` wrote, digest-checked | Yes | FLOWING |
| `candidates` | hit ids | MiniSearch over the saved or built index, mapped to catalog entries by position | Yes | FLOWING |

### Behavioral Spot-Checks

Run single test files only, with `node --import "$PWD/scripts/isolated-pi-home.mjs" --test`, hermetic home.

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Domain contract and store behavior | `--test test/domain/search-index.test.ts test/persistence/search-index-io.test.ts` | 80 tests, 80 pass, 0 fail | PASS |
| Call-site cases (add, update x2, remove, update-flow x2, install settle, reset) | `--test --test-name-pattern 'SIDX\|searchIndex\|search index'` on each owner test | each named case passes | PASS |
| Locations containment | same pattern on `test/persistence/locations.test.ts` | 2 pass | PASS |

### Probe Execution

Step 7c: SKIPPED. No phase plan declares a probe script.

### Requirements Coverage

| Requirement | Source Plans | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| SIDX-01 | 01-01, 01-02 | Library indexes names and descriptions only | SATISFIED | Truths SC1, 5, 8 |
| SIDX-02 | 01-01, 01-02, 01-05 | One atomic file per scope and marketplace under the extension root, plus memory | SATISFIED | Truths SC1, 6; real-Pi run recorded |
| SIDX-03 | 01-01, 01-03, 01-04, 01-05 | add, update, remove, and commands that run them rewrite or drop the index | SATISFIED | Truths SC2, 7 |
| SIDX-04 | 01-02 | Size and modification time compared on each open | SATISFIED | Truth SC3 |
| SIDX-05 | 01-04 | Missing, unreadable, or older-format file rebuilt, never fails the search; reset removes it | SATISFIED | Truth SC3 |
| SPD-01 | 01-04 | Query reads the index first, composes rows only for the hits shown, resolves no other plugin | Phase 1 part satisfied, row half carried to Phase 2 | Truth SC4. The unchecked box in REQUIREMENTS.md is intended, because composing rows for shown hits needs the Phase 2 command; it is not counted as a gap. |

Orphaned requirements: none. REQUIREMENTS.md maps SIDX-01..05 and SPD-01 to Phase 1, and the plans claim all six (01-01: SIDX-01..03; 01-02: SIDX-01, 02, 04; 01-03: SIDX-03; 01-04: SIDX-03, 05, SPD-01; 01-05: SIDX-02, 03).

### Out-of-scope guards

`.fallowrc.json`, the rule pack, `eslint.config.js`, `edge/`, `features/`, `shared/`, README, CHANGELOG, and `sonar-project.properties` show no diff against `14b7608c`. `STATE_SCHEMA_VERSION` is still 4 and the package version is still 0.24.0. The only non-listed test edits are tree expectations that now include `cache/search/...` in `test/edge/register.test.ts`, `test/orchestrators/plugin/bootstrap.test.ts`, `test/orchestrators/reconcile/apply.test.ts`, and a seeded file in `test/orchestrators/reset/sweep.test.ts`; each follows from the new step.

### Anti-Patterns Found

None. No `TBD`, `FIXME`, `XXX`, `TODO`, `HACK`, or `P1-DC` token in the new source or test files. The one `fallow-ignore-next-line unused-export` marker (on `createSearchIndexStore`) carries a justification and matches the plan.

### Human Verification Required

None.

### Gaps Summary

No gaps. Phase 1 delivers a per-scope, per-marketplace search index of names and descriptions in an atomically written file and in memory. Five writers keep it current. A size-and-modification-time check on every open rebuilds a stale, missing, damaged, or older-format file, and the index answers from the catalog alone with no network. Phase 2 owns the row-composition half of SPD-01.

---

_Verified: 2026-12-14_
_Verifier: Claude (gsd-verifier)_

## Note of 2026-12-16

Phase 5 removed the search index that this report describes, and SIDX-01 to SIDX-05 are retired. The report is a record of the code at its commit. Files that this report covers changed after it, and it was not repeated. The behavior that is still in force was checked on the final code by the Phase 6 verification, the integration check of the milestone audit, and `npm run check`.
