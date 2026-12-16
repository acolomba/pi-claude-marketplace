---
phase: "1"
slug: "search-index"
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-14"
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (built in); Node 26 locally, Node 24 in CI |
| **Config file** | none; scripts in `package.json`; `scripts/isolated-pi-home.mjs` isolates the Pi home |
| **Quick run command** | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test-path>` |
| **Pair coverage command** | `npm run test:coverage:direct -- <source-path>` (100% for the pair alone) |
| **Full suite command** | `npm run check` |
| **Estimated runtime** | quick run: seconds; `check:commit`: ~20 s for staged pairs; `npm run check`: several minutes |

---

## Sampling Rate

- **After every task commit:** the pre-commit hook runs `npm run check:commit` (static checks, unpaired tests, direct coverage of the staged pairs; all pairs when `package.json` or `package-lock.json` is staged)
- **After every plan wave:** `npm run check`
- **Before `/gsd-verify-work`:** `npm run check` green, plus the one check under Pi's real loader (P1-DC-19)
- **Max feedback latency:** the hook's run, about 20 seconds for staged pairs

---

## Per-Task Verification Map

The planner fills the Task ID, Plan, and Wave columns. Each row comes from the research's requirement-to-test map.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 01-01 T1 | 01-01 | 1 | SIDX-01 | — | Candidates hold every plugin a plain lowercase substring scan finds, for the hard-case term lists; AND, not OR; only name and description | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/search-index.test.ts` | ✅ | ✅ green |
| 01-02 T1 | 01-02 | 2 | SIDX-01 | — | A word over 64 code points does not grow the index with the square of its length | unit | same | ✅ | ✅ green |
| 01-01 T1 | 01-01 | 1 | SIDX-01 | — | A saved index loads back with equal candidates; a bad saved index fails the load cleanly | unit | same | ✅ | ✅ green |
| 01-01 T1 | 01-01 | 1 | SIDX-02 | — | The getter returns `<extensionRoot>/cache/search/<name>.json`, and refuses an unsafe name and a symlinked component | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/persistence/locations.test.ts` | ✅ (new cases) | ✅ green |
| 01-02 T2 | 01-02 | 2 | SIDX-02 | — | A refresh writes the index file atomically (a header line with a digest, then the payload) and keeps a memory copy | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/persistence/search-index-io.test.ts` | ✅ | ✅ green |
| 01-02 T2 | 01-02 | 2 | SIDX-04 | — | A changed catalog stamp rebuilds, in the same store and in a second store over the same directory; a change between the two stats keeps nothing | unit | same | ✅ | ✅ green |
| 01-04 T1 | 01-04 | 3 | SIDX-05 | — | A missing, non-JSON, older-format, unloadable, or damaged file (its digest does not match) is rebuilt; a failed save still answers; a drop never rejects | unit | same | ✅ | ✅ green |
| 01-04 T1 | 01-04 | 3 | SPD-01 | — | A build and a query read only the catalog file | unit | same | ✅ | ✅ green |
| 01-01 T1 | 01-01 | 1 | SIDX-03 | — | `marketplace add` leaves an index file | unit (call site) | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/marketplace/add.test.ts` | ✅ (new cases) | ✅ green |
| 01-03 T1 | 01-03 | 2 | SIDX-03 | — | An install that adds the marketplace to its scope leaves an index file | unit (call site) | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/plugin/install-flow-cascade-context.test.ts` | ✅ (new cases) | ✅ green |
| 01-03 T1 | 01-03 | 2 | SIDX-03 | — | `marketplace update` with a changed catalog rewrites the index, and with an unchanged catalog writes nothing | unit (call site) | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/marketplace/update.test.ts` | ✅ (new cases) | ✅ green |
| 01-04 T2 | 01-04 | 3 | SIDX-03 | — | `marketplace remove` deletes the index file | unit (call site) | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/marketplace/remove.test.ts` | ✅ (new cases) | ✅ green |
| 01-03 T2 | 01-03 | 2 | SIDX-03 | — | The `plugin update` sync that replaces a checkout rewrites the index | unit (call site) | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/plugin/update-flow.test.ts` | ✅ (new cases) | ✅ green |
| 01-04 T2 | 01-04 | 3 | SIDX-05 | — | `reset` drops the memory copy of each swept marketplace, and the sweep removes `cache/search/` | unit (call site) | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/reset/reset.test.ts` | ✅ (new cases) | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [x] `test/domain/search-index.test.ts` — the contract test against a plain scan, AND behavior, round trip, load failures
- [x] `test/persistence/search-index-io.test.ts` — stamp, file, memory, two stores, a catalog that changes during the read, failed save, drop
- [x] New cases in `test/persistence/locations.test.ts` for the getter
- [x] `minisearch` installed by the first plan (no test framework to install)

Every test that touches the user scope runs under `withHermeticHome` or a temporary `PI_CODING_AGENT_DIR`. No test reads or writes the real `~/.pi/agent`.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Under Pi's real loader, a `marketplace add` writes `<extensionRoot>/cache/search/<name>.json` | SIDX-02, SIDX-03 | Unit tests run under plain Node, and the eager index steps swallow their errors, so a loader failure of the new package shows nowhere else (P1-DC-19). Phase 2's search scenarios are the committed proof. | Start Pi with the extension and a temporary `PI_CODING_AGENT_DIR`, add a path marketplace, and confirm that the file exists. Record the result in the last plan's SUMMARY (01-05 T1). |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 30s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** validated 2026-12-14. Every row has a passing automated test. The manual check ran once in the last plan of the phase, before the index file gained its digest; the search scenarios of Phase 2 are the committed proof under real Pi.

## Validation Audit 2026-12-14

| Metric | Count |
|---|---|
| Gaps found | 0 |
| Resolved | 0 |
| Escalated | 0 |
