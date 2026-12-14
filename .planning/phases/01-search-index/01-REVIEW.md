---
phase: 01-search-index
reviewed: 2026-12-14T09:18:28Z
depth: standard
iteration: 2
files_reviewed: 5
files_reviewed_list:
  - extensions/pi-claude-marketplace/persistence/search-index-io.ts
  - test/persistence/search-index-io.test.ts
  - test/orchestrators/marketplace/update.test.ts
  - test/orchestrators/plugin/install-flow-cascade-context.test.ts
  - test/orchestrators/plugin/update-flow.test.ts
findings:
  critical: 0
  warning: 1
  info: 1
  total: 2
  necessity: 0
status: issues_found
---

# Phase 1: Code Review Report (iteration 2)

**Reviewed:** 2026-12-14T09:18:28Z
**Depth:** standard
**Files Reviewed:** 5
**Status:** issues_found

## Narrative Findings (AI reviewer)

## Summary

This is a re-review after fix commit `ee84ffd8` (scope: `git diff c7f0b647 ee84ffd8`). I read `persistence/search-index-io.ts` and its test file in full, the three adapted call-site hunks, and `domain/search-index.ts` (`loadSearchIndex`, `candidates`) against the new load path. Probes ran under a temporary `PI_CODING_AGENT_DIR` with project scopes in temporary directories. The scripts are in `/tmp/claude-1000/s/148827282301/scratchpad/review-probes-2/` (`probe.ts`, plus the mutation probe `mutant-io.ts` and `mutant.test.ts`).

**The production fix is sound.** The two warnings from iteration 1 are closed. I found no input that makes `open` return an index that throws or answers wrongly unless someone deliberately recomputes the digest. The one standing problem is in a test. The stale-entries `refresh` case no longer builds the "current file" its title names, so it cannot catch a `refresh` that skips a current file (WR-03). A mutation probe confirms this.

### Iteration-1 findings: closure

| ID | Verdict | Evidence |
|---|---|---|
| WR-01 | **Closed** | All four checks in `readSavedIndex` (`search-index-io.ts:177-183`) run before `JSON.parse` of the payload. `save` (`:199-206`) writes the digest of the exact payload text. Probe: with the original digest kept, an emptied `fieldLength` and a missing `fieldIds` each give `reads: 1` and `candidates(["beta"]) = ["beta"]`, and the rewritten file holds a valid digest. Nothing throws. |
| WR-02 | **Closed** | Same mechanism. Probe: entries renamed with the same count, and `documentIds` shifted to `{0:5,1:6}`, each rebuild (`reads: 1`) and give the real `beta`. The warm path still reads no catalog: the probe's `ascii`, `non-ascii`, and `lone-high` cases each give `warmCatalogReads: 0`, and the file is unchanged after the open. |
| IN-01 | Not fixed; the orchestrator decided to skip it (REVIEW-FIX). Not listed again. | `package.json` is unchanged. |
| IN-02 | Not fixed; the orchestrator decided to skip it. Not listed again. | `reset.test.ts` is out of this iteration's scope. |
| IN-03 | Not fixed; the orchestrator decided to skip it. Not listed again. | `rebuild` (`:217-233`) is unchanged and still does not check that the marketplace is still recorded. |
| IN-04 | Not fixed; the orchestrator decided to skip it. Not listed again. | `reset.ts` is unchanged. |

### Damage shapes probed against the new store

A new store opened each damaged file. "Rebuild" means the catalog reader ran once, `candidates(["beta"])` returned `["beta"]`, and the rewritten file holds a valid digest.

- **Rebuilt:**
  - an empty file
  - a file of only `\n`
  - a file cut inside the header
  - a file cut exactly at the newline (the header line with no newline)
  - the header plus `\n` and an empty payload
  - a file cut inside the payload, or 1 character short
  - a UTF-8 BOM before the file (`readFile` with `"utf8"` keeps the BOM, so the header does not parse)
  - a trailing `\n` or `\r\n` after the payload (the digest no longer matches)
  - a header of `null`, `[]`, or `5`
  - a header whose `stamp` has an extra key (`isDeepStrictEqual` fails)
  - a version-1 one-line file
  - a payload reformatted to the same JSON value with indentation
  - an invalid UTF-8 byte in the payload (it decodes to U+FFFD, so the digest no longer matches)
  - a payload that is not JSON under its own recomputed digest
- **Accepted, and harmless:**
  - `\r\n` between the two lines (`JSON.parse` treats the trailing `\r` as whitespace, and the payload text is unchanged)
  - a header with extra top-level keys (typebox `Type.Object` allows extra properties)

  In both cases the payload is byte-for-byte the one that was written, so the answer is correct.

**Lone surrogates (task item 3):** the written text and the read text hash the same. Node's `JSON.stringify` writes a lone surrogate as an escape. The probe checked an entry `x\uD800y-tool` / `lone \uDC00 low`, the index's endings of that word, `İstanbul-ẞ`, `café 日本語 😀`, U+2028/U+2029, and a literal U+FFFD. The file holds no raw lone surrogate, the digest of the read text matches, the warm open makes no catalog read, and the file is unchanged. So no input makes the store rebuild on every open.

**Never-throws:** every step of the new load path is guarded:

- `readIndexLines` catches the read.
- `parsedJson` catches the parse.
- Typebox `Check`, `isDeepStrictEqual`, and `createHash` do not throw on these inputs.
- `loadSearchIndex` has its own `try`.

The memory-copy logic, the before/after stamp check in `rebuild`, `refresh`, and `drop` are unchanged by the diff. A failed save still leaves the memory copy to answer (the test at `:658`).

**Adapted call-site tests:** the three hunks read the payload line, and `update-flow` also reads the header line, through `split("\n")`. A file with no second line makes `JSON.parse("")` throw, so the tests fail and do not pass silently. They stay inside their existing hermetic harnesses. Nothing to report.

## Warnings

### WR-03: The "current file whose entries are stale" refresh test no longer builds a current file, so it cannot catch a `refresh` that skips one

**File:** `test/persistence/search-index-io.test.ts:264-288`

**Issue:** The test writes `entries: [{ name: "stale" }]` through `editedPayload`, which keeps the old digest. `open` would refuse that file for two reasons:

1. The digest no longer matches the payload text (new in this fix).
2. One entry against a saved `documentCount` of 2 fails `loadSearchIndex` (true before the fix as well).

So the file is not "current", although the title says it is. The module header (`search-index-io.ts:14-15`) states the contract this test should guard: "`refresh` … rebuilds whatever the file held". The unconditional rebuild matters when a catalog's content changes and its size and mtime do not. It also matters for the add/re-add path that iteration 1's IN-04 discusses.

**Mutation probe:** I copied the module and changed `refresh` so that it calls `rebuild` only when `readSavedIndex(target, stamp)` returns `undefined`, so it skips a current file. Then I ran a copy of this test file against it (`review-probes-2/mutant-io.ts`, `mutant.test.ts`):

- All 40 original cases pass, this one and "two refreshes … leave byte-identical files" included.
- A variant that writes 2 stale entries through `redigestedPayload`, so the file is truly current, fails as it should.

No other test in the suite guards the contract.

**Fix:** Build a file that `open` would accept, and prove that it is current before the refresh:

```ts
await writeFile(
  indexFile,
  redigestedPayload(
    saved,
    JSON.stringify({
      ...(JSON.parse(saved.payloadText) as SavedPayload),
      entries: [{ name: "stale" }, { name: "stale-two" }], // same count as documentCount
    }),
  ),
  "utf8",
);
// precondition: a fresh store answers from this file
assert.deepStrictEqual(
  (await createSearchIndexStore(rejectingReader(t)).open(locations, "market-a", manifestPath))
    .entries.map((entry) => entry.name),
  ["stale", "stale-two"],
);
```

Keep the existing assertion after `refresh`.

## Info

### IN-05: The "is not JSON" rebuild case now proves the no-newline branch, the same branch as "has no second line"

**File:** `test/persistence/search-index-io.test.ts:441`
**Issue:** The file content `{not json` holds no newline, so `readIndexLines` refuses it (`search-index-io.ts:153-156`) before any `JSON.parse`. The title suggests that the case proves the refusal of a file that is not JSON. It actually covers the same branch as the case at `:442`. The parse refusal is covered only by "has a header that is not JSON" (`:444`), and the payload-parse refusal is covered only through the payload validator case. Nothing is uncovered, but the row is redundant and its name is misleading.
**Fix:** Remove the row. Or change it to a two-line file whose payload is not JSON under its own digest (`redigestedPayload(saved, "{not json")`), which tests the payload `parsedJson` step directly.

---

_Reviewed: 2026-12-14T09:18:28Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
