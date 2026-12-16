---
phase: 01-search-index
fixed_at: 2026-12-14T09:13:15Z
review_path: .planning/phases/01-search-index/01-REVIEW.md
iteration: 1
findings_in_scope: 2
fixed: 2
skipped: 0
status: all_fixed
---

# Phase 1: Code Review Fix Report

**Fixed at:** 2026-12-14T09:13:15Z
**Source review:** .planning/phases/01-search-index/01-REVIEW.md
**Iteration:** 1

**Summary:**

- Findings in scope: 2 (WR-01, WR-02; IN-02 was also attempted on request)
- Fixed: 2
- Skipped: 0 in scope (IN-01 to IN-04 are out of scope, and their outcomes are listed below)

The orchestrator chose the design. One mechanism fixes both warnings: a digest that binds the saved payload to its header. The review proposed a `savedShapeHolds` check and a `try` around `miniSearch.search`; neither was added.

## Fixed Issues

### WR-01: A saved index that passes `loadJS` but is inconsistent makes `candidates` throw on every query

**Files modified:** `extensions/pi-claude-marketplace/persistence/search-index-io.ts`, `test/persistence/search-index-io.test.ts`, `test/orchestrators/plugin/install-flow-cascade-context.test.ts`, `test/orchestrators/marketplace/update.test.ts`, `test/orchestrators/plugin/update-flow.test.ts`
**Commit:** ee84ffd8 (`fix(search): rebuild a search index file whose payload is damaged`)
**Applied fix:** The index file has two lines, written in one `atomicWriteText` call:

- The header: `{ schemaVersion: 2, manifestPath, stamp, digest }`.
- The payload: `JSON.stringify({ entries, index })`.

`digest` is the SHA-256 (hex) of the exact payload text. `readSavedIndex` runs these steps in order:

1. It reads the text and splits it at the first newline. A file with no newline is rebuilt.
2. It parses the header and validates it with its own typebox validator, and it refuses a path or stamp mismatch. The payload is not parsed yet.
3. It compares the digest with the payload text as read.
4. Only then does it parse the payload, validate it with a second typebox validator, and call `loadSearchIndex`.

Every refusal returns `undefined`, so `open` rebuilds. So a payload whose `fieldLength` was emptied after the save no longer loads, and `candidates` does not throw. `schemaVersion` went from 1 to 2, so a one-line file that an earlier build wrote is rebuilt. `domain/search-index.ts` is unchanged, and `loadSearchIndex` keeps its `documentCount` check. A comment says what the digest protects: it detects a damaged or hand-edited payload (SIDX-05). It is no defense against someone who can write the scope directory, because that writer can rewrite the digest too. The comment that cited `WR-01` now has no ID, and the module header cites SIDX-04 in its place.

### WR-02: The file's `entries` and `documentIds` are trusted, so a damaged file gives wrong candidates and misses real plugins

**Files modified:** same as WR-01 (one commit)
**Commit:** ee84ffd8
**Applied fix:** The same digest covers this finding. If the entries were renamed (same count) or the `documentIds` were shifted, the payload text no longer matches the digest. `open` then rebuilds from the catalog and gives the right candidates. The warm path still reads no catalog: the test "a second store answers from the file without reading the catalog" passes unchanged.

### Tests (new and adapted)

New cases in `test/persistence/search-index-io.test.ts`. Each one opens a new store from `createSearchIndexStore` with a counting catalog reader, on files in the test's own temporary directory. Each case expects the reader to be called once, `candidates(["beta"])` to return the real entry, and the file to be rewritten in the current format:

- a payload whose `index.fieldLength` was emptied, digest as written
- entries renamed with the same count, digest as written
- `index.documentIds` shifted, digest as written
- a header whose `digest` was changed
- a file with no second line
- a header that is not JSON
- a version-1 one-line envelope, as the old code wrote it
- a payload of another shape under its own digest (covers the payload validator)
- a test that checks the saved format: two lines, a header of `{ schemaVersion: 2, manifestPath, stamp, digest: sha256(line 2) }`, and a payload of exactly `entries` and `index`. It replaced "refresh writes the index envelope as one line".

The existing rows, which now use the two-line format, are: not JSON, another `schemaVersion`, another catalog path, another stamp, and a saved index that does not load (now under a recomputed digest, so that `loadSearchIndex`'s refusal is still reached).

**Each new test failed before the code change:**

- The three damaged-payload cases were first written against the one-line format that the old code writes. They ran on the unchanged source in a throwaway test, and each one failed for the reason the review gives: `TypeError: Cannot read properties of undefined (reading '0')` for the emptied `fieldLength`, the candidate `yyy` in place of `beta` for the renamed entries, and `[]` for the shifted ids.
- The final test file then ran on the unchanged source: 18 cases failed, every new format case among them.
- After the source change, all 40 cases pass.

Adapted tests that read the index file:

- `test/persistence/search-index-io.test.ts`: the helpers `readEnvelope` and `withoutIndex` were replaced by `readIndexFile` and `readSavedSummary`. Every expectation now has `schemaVersion: 2`. The stale-entries refresh case edits the payload.
- `test/orchestrators/plugin/install-flow-cascade-context.test.ts`, `test/orchestrators/marketplace/update.test.ts`, and `test/orchestrators/plugin/update-flow.test.ts` now read the payload line (and, in `update-flow`, the header line) inline. A shared reader was not worth it for three single-line reads.
- In the same test file, two existing test titles began with `WR-01:`. They now begin with `SIDX-04:`, because rule 6 forbids finding IDs in test titles.

### Measurement (throwaway probe, not committed)

The probe is `/tmp/claude-1000/s/148827282301/scratchpad/fix-probes/warm-open.ts`. It uses a synthetic catalog of 5,000 plugins with 15-word descriptions. It builds the file once, then times `open` from a current file in a new store for each run: 40 runs, the first 5 dropped. The old module (`git show HEAD:...`) and the new module ran in turns, in the same session.

| | File size | Median of run medians | Best run's minimum |
|---|---|---|---|
| Before (one-line envelope) | 1,892,055 bytes | ~64.4 ms (9 runs: 62.9 to 66.0) | ~57.6 ms |
| After (header + payload) | 1,892,133 bytes (+78) | ~72.9 ms (9 runs: 70.2 to 75.0) | ~64.0 ms |

- **Added cost:** about +8.5 ms on the warm-path load, about **+13%**. That is under the 15% limit, but close to it.
- **Where the time goes:** SHA-256 over a 1.89 MB string takes about 6.8 ms of it. The rest is the copy of the payload by `slice`, and a second `JSON.parse` call.
- **Noise:** two runs fell in a period when the machine was busy (old and new both read ~105 to 112 ms). They are left out of the medians above.

### Verification commands (main checkout, `features/plugin-search`, no worktree)

All gates ran in the main checkout. `workflow.use_worktrees` was not consulted: the orchestrator said to work in this checkout directly.

| Command | Exit |
|---|---|
| `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/persistence/search-index-io.test.ts` | 0 (40 pass) |
| `node --import ... --test` on `install-flow-cascade-context`, `marketplace/update`, `plugin/update-flow`, `marketplace/add`, and `domain/search-index` tests | 0 (794 pass) |
| `npx tsc --noEmit -p .` | 0 |
| `npx eslint <the 5 changed files>` | 0 |
| `CI=1 npm run test:coverage:direct -- extensions/pi-claude-marketplace/persistence/search-index-io.ts` | 0 (branches 51/51, functions 12/12, lines 303/303) |
| `node_modules/.bin/fallow dead-code --fail-on-issues --format human` | 0 |
| `node_modules/.bin/fallow health --fail-on-issues --format human` | 0 |
| `node_modules/.bin/fallow dupes --fail-on-issues --format human` | 0 |
| `npm run test:modules` | 0 |
| `SKIP=npm-check pre-commit run --files <the 5 files>` | 0 |
| `git commit -F <msg> -- <the 5 files>` (hook `npm run check:commit` Passed) | 0 |

The full `npm run check` was not run here. The orchestrator runs it afterwards.

## Skipped Issues

### IN-01: The lockfile does not reach users, so the caret range lets a different MiniSearch run the saved format and the query

**File:** `package.json:10`
**Reason:** Skipped by the orchestrator's decision. Every runtime dependency of this package uses a caret range (D-PS-01 records that choice). MiniSearch guards its own saved format with `serializationVersion`, and `loadJS` rejects an unknown one. The query uses documented options only.
**Original issue:** npm ignores a dependency's lockfile, so users get the newest `minisearch@7.x`. The saved format and the superset contract depend on MiniSearch internals.

### IN-02: The reset test cannot catch a search-index drop that moves after the rebuild

**File:** `test/orchestrators/reset/reset.test.ts:333-364`
**Reason:** Skipped under the orchestrator's rule. In the SIDX-05 reset case, the rebuild is a test double. `createResetHarness` gives `rebuildScope` a function that logs `rebuild <scope>` and, because the case sets no `ports.rebuild`, resolves with no write. It runs no real `marketplace add` and writes no index file, so there is no re-added marketplace whose index could be checked. The test was not restructured. A cheap follow-up exists: a `rebuild` port in that case that writes a sentinel index file, plus an assertion that the file survives the reset. That is the review's first suggestion; it was not applied here.
**Original issue:** The harness fakes the sweep and the rebuild, so moving `searchIndexStore.drop` after `rebuildSwept` would still pass the test.

### IN-03: A rebuild in flight in another process can write the index file back after `drop`

**File:** `extensions/pi-claude-marketplace/persistence/search-index-io.ts:169-185`, `:242-251`
**Reason:** Skipped by the orchestrator's decision. The effect is harmless: the orphan file of a removed marketplace is never opened (only recorded marketplaces are searched), and `reset` removes it.
**Original issue:** `rebuild` never checks that the marketplace is still recorded, so a concurrent `marketplace remove` can leave an orphan index file.

### IN-04: Already handled elsewhere: in a real reset, the sweep and add's `refresh` already do what reset's search-index `drop` does

**File:** `extensions/pi-claude-marketplace/orchestrators/reset/reset.ts:215-216`
**Reason:** Skipped by the orchestrator's decision. Reset's `drop` also clears the memory copy for the whole process, which the sweep cannot reach. SIDX-05 names `reset`, and the drop mirrors the completion cache drop beside it.
**Original issue:** The sweep removes `cache/search/`, and `refresh` always rebuilds, so the drop in reset seemed redundant.

---

_Fixed: 2026-12-14T09:13:15Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
