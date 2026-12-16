---
phase: "5"
slug: "plain-scan-and-match-fields"
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-15"
---

# Phase 5 — Validation Strategy

> Audit at HEAD `2f8adcde`. Each check was run on a `git archive` copy with the named behavior broken.

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (unit), cucumber-js (`features/plugin/search.feature`, adapter profile) |
| **Quick run command** | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/search-match.test.ts test/edge/handlers/plugin/search.test.ts test/orchestrators/plugin/search.test.ts test/orchestrators/plugin/list-flow.test.ts` |
| **Feature command** | `npx cucumber-js --profile adapter features/plugin/search.feature` (54 scenarios, about 70 s) |
| **Full suite command** | `npm run check` |

## Per-Requirement Verification Map

| Requirement | Proving tests | Fails when broken? (mutation, one file run) | Status |
|-------------|---------------|---------------------------------------------|--------|
| SCAN-01 (no library, no index, no write) | `test/orchestrators/plugin/search.test.ts` "SROW-02 / SRCH-07 / SCAN-01" (tree identical before and after a search; a leftover `cache/search/tools.json` is untouched); scenario "A search after a marketplace remove no longer shows the plugins of that marketplace (SCAN-01)"; `package.json` and lockfile hold no `minisearch` and the two index modules and `searchIndexFile` are gone (grep, read at HEAD) | Search writes a file: 1 fail of 46 (yes). `marketplace remove` writes `cache/search/x.json`: `remove.test.ts` 58 pass, 0 fail (NO). Not mutated: add, update, plugin update sync, reset | partial |
| SCAN-02 (same rows, order, count) | All Phase 2 and 3 tests still pass at HEAD: `search-match.test.ts` 71, `edge/handlers/plugin/search.test.ts` 43, `orchestrators/plugin/search.test.ts` 46, `list-flow.test.ts` 132, `search.feature` 54 scenarios | Name tie-break reversed: `search-match.test.ts` 2 fail, `orchestrators/plugin/search.test.ts` 15 fail (yes) | covered |
| SCAN-03 (term over the limit) | `test/edge/handlers/plugin/search.test.ts` (257 code points refused; 256 letters and 256 astral characters accepted); scenario "A search term longer than 256 characters is a usage error (SCAN-03)" | Limit 256 to 100000: unit 4 fail, scenario 1 fail. Code units instead of code points: 1 fail. `>` to `>=`: 2 fail (yes) | covered |
| SMF-01 (display name, ranks as name) | `search-match.test.ts` "SMF-01 / D-PS-11" rank table; `orchestrators/plugin/search.test.ts` SMF-01 tests (select, sort above a description match, duplicate entries, limit); scenarios SMF-01 (3, including non-text `displayName`); `list-flow.test.ts` carries `displayName` to the row source | Display name dropped from the name class: unit 4 + 8 fail, scenarios 2 fail. List-flow ignores `displayName`: `search.test.ts` 0 fail (it fakes the rows), `list-flow.test.ts` 1 fail, scenarios 4 fail (yes, by two files) | covered |
| SMF-02 (marketplace name, below description) | `search-match.test.ts` SMF-02 table and compare tests; `orchestrators/plugin/search.test.ts` "SMF-02 / D-PS-11"; scenario "A term matches the marketplace name, which ranks below a description match (SMF-02)" | Marketplace match earns name credit: unit 3 + 1 fail, scenarios 2 fail. Marketplace not matched: unit 3 + 3 fail (yes) | covered |
| SMF-03 (D-PS-02 row; D-PS-10 reverses D-PS-01) | Read at HEAD: `.planning/PROJECT.md` D-PS-02 names Claude Code 2.1.322 read on 2026-12-15, the fields tested, no fuzzy match, no rank, and "Two differences stay: every term must match, and the results are ranked"; D-PS-10 is the new row ("reverses D-PS-01"); D-PS-01 ends "Reversed by D-PS-10" | Not a mutation target; no automated gate reads the rows | covered (document) |

## Success Criteria Map

| # | Criterion | Proof | Status |
|---|-----------|-------|--------|
| 1 | No `minisearch`, no importer, no command reads, writes, or removes an index | grep: 0 hits in `package.json`, `package-lock.json`, `extensions/`; no automated test that add, update, remove, plugin update, or reset leave the index path alone (see Gap 1). A re-added unused dependency is reported by fallow in `npm run check` (not run here) | partial |
| 2 | Phase 2 and 3 tests pass unchanged | see SCAN-02 | covered |
| 3 | Over-limit term: usage error, usage text, scenario | see SCAN-03; scenario asserts message and usage line | covered |
| 4 | Display name ranks with names; marketplace name below description; scenarios show both | see SMF-01, SMF-02 | covered |
| 5 | D-PS-02 and new row | see SMF-03 | covered |

## Gaps

### Gap 1: SCAN-01, no marketplace command writes an index file (partial)

Nothing fails if `marketplace add`, `update`, `remove`, plugin update's sync, or `reset` writes a file under `cache/search/`. Proof: a stray write in `removeMarketplace` left `remove.test.ts` at 58 pass, 0 fail.

Proposed test, in `test/orchestrators/marketplace/remove.test.ts` (and the same shape in `add.test.ts` and `update.test.ts`). It was not written into the repository and was not run. Reuse that file's own fixture helpers; the body is:

```ts
test("SCAN-01: a marketplace command leaves no search index file under the extension root", async (t) => {
  // arrange: the file's usual hermetic seed of one added marketplace
  // act: run the command under test
  // assert
  const files = await readdir(locationsFor("user", cwd).extensionRoot, { recursive: true });
  assert.deepStrictEqual(files.filter((f) => /(^|\/)search(\/|[^/]*\.json$)/.test(f)), []);
});
```

A single check over all of them is also possible as a cucumber step after `marketplace add`, `update`, and `remove` in `search.feature`; the unit form is cheaper.

## Not Run

- `npm run check`, fallow, tsc, lint, the builtin cucumber profile, and the other feature files (a full check runs in the worktree).
- Mutations of `marketplace add`, `update`, plugin update's sync, and `reset` (only `remove` and search were mutated).
- No test was written in the repository.

## Validation Sign-Off

- [x] Every requirement has a named proof
- [ ] SCAN-01 proof is partial (Gap 1)
- [x] `nyquist_compliant: false` until Gap 1 closes

## Decision on the one partial row

The orchestrator adds no test for "a marketplace command writes no index file" (SCAN-01). The modules, the path, and the library are deleted, so the test would guard code that does not exist, and the grep above is the proof. Logged as P5-DC-13. With that, every requirement has its proof.
