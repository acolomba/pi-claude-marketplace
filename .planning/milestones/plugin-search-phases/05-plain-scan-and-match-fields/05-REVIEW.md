---
phase: 05-plain-scan-and-match-fields
reviewed: 2026-12-15T00:00:00Z
depth: deep
files_reviewed: 43
files_reviewed_list:
  - docs/json-output.md
  - docs/output-catalog.md
  - extensions/pi-claude-marketplace/domain/components/plugin.ts
  - extensions/pi-claude-marketplace/domain/search-index.ts
  - extensions/pi-claude-marketplace/domain/search-match.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/help.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/search.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/search.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
  - extensions/pi-claude-marketplace/persistence/locations.ts
  - extensions/pi-claude-marketplace/persistence/search-index-io.ts
  - features/plugin/help.feature
  - features/plugin/search.feature
  - package.json
  - test/architecture/catalog-uat/catalog-contract.test.ts
  - test/architecture/catalog-uat/catalog-parser.test.ts
  - test/architecture/catalog-uat/catalog-wire.test.ts
  - test/architecture/catalog-uat/fixtures/plugin-search.ts
  - test/domain/components/plugin.test.ts
  - test/domain/search-index.test.ts
  - test/domain/search-match.test.ts
  - test/edge/handlers/plugin/help.test.ts
  - test/edge/handlers/plugin/search.test.ts
  - test/edge/register.test.ts
  - test/orchestrators/marketplace/add.test.ts
  - test/orchestrators/marketplace/remove.test.ts
  - test/orchestrators/marketplace/update.test.ts
  - test/orchestrators/plugin/bootstrap.test.ts
  - test/orchestrators/plugin/install-flow-cascade-context.test.ts
  - test/orchestrators/plugin/list-flow.test.ts
  - test/orchestrators/plugin/operations.test.ts
  - test/orchestrators/plugin/search.test.ts
  - test/orchestrators/plugin/update-flow.test.ts
  - test/orchestrators/reconcile/apply.test.ts
  - test/orchestrators/reset/reset.test.ts
  - test/persistence/locations.test.ts
  - test/persistence/search-index-io.test.ts
findings:
  critical: 0
  warning: 2
  info: 3
  total: 5
  necessity: 0
status: issues_found
---

# Phase 5: Code Review Report

**Reviewed:** 2026-12-15
**Depth:** deep
**Files Reviewed:** 43 (the diff `d2b49fa2..59cdad73` without `.planning/` and `package-lock.json`; four of the files are deletions)
**Status:** issues_found

## Summary

The index removal is clean. No code, test, feature step, script, or document outside `.planning/` names the index, the store, `searchIndexFile`, or MiniSearch. `npx tsc --noEmit` exits 0. The post-commit paths of `marketplace add`, `marketplace update`, `marketplace remove`, plugin update's marketplace sync (`refreshFramed` and `syncMarketplaceBySwap` are back to their plain shape, and the catch still reframes or rethrows), and `reset` lost only the index calls. Each surrounding try/catch is intact. `reset` still removes a `cache/search/` file that an earlier build left: `clearExtensionRoot` (`orchestrators/reset/sweep-removals.ts:79-98`) removes every child of the extension root except the lock, `git-neutral`, `state.json`, and `data/`, with or without `--keep-data`, and `test/orchestrators/reset/sweep.test.ts:112` seeds that file. `marketplace remove` leaves such a file until a reset, as P5-DC-04 accepts.

The display name lookup key uses the same scope on both sides. `recordDisplayNames` stores under `input.pluginScope`. `rankedRows` reads under `pluginScopeOrFallback(row, block.scope)`. For a folded project row in a user block, the row carries `scope: "project"`, and every status that `foldOrphanListRows` keeps is in `SCOPE_BEARING_LIST_STATUS` (`shared/notification-types.ts:853-858`). So the read finds `"project"`, the same scope that the fold's `select` call stored under. Under `--scope`, `candidateHits` and the per-scope `chosenNames` keys keep the two passes in step.

The term cap (`edge/handlers/plugin/search.ts:80-92`) counts code points, runs after the blank-term check, and has boundary tests at 256 and 257, with letters, astral characters, and a quoted phrase. `rankMatch` folds every field and term with `toLowerCase`. An astral term matches a display name. An empty term cannot reach it. `compareSearchHits` stays a total order: two hits compare equal only when their rank, name, marketplace, and scope are all equal, and the sort is stable.

Two defects remain. First, the display name key cannot tell apart two catalog entries that share a name and a description. The search then hides a real match, shows a row that does not match, and prints a tally that disagrees with its rows. I reproduced this through the real `list` row source. Second, the catalog schema change makes one non-string `displayName` fail the whole catalog in every command that reads it. Upstream stubs only that entry, and before this phase the field was ignored.

Not a finding: `README.md:445` and `CHANGELOG.md:5` still say "name or description". Plan `05-06-PLAN.md`, which has no SUMMARY yet, covers both.

Probes (all with a temp `HOME` and `PI_CODING_AGENT_DIR`, the real-tree one also under `scripts/isolated-pi-home.mjs`): `/tmp/claude-1000/s/148827282301/scratchpad/p5review/dup-display.test.ts`, `/tmp/claude-1000/s/148827282301/scratchpad/p5review/dup-limit.test.ts`, `/tmp/claude-1000/s/148827282301/scratchpad/p5review/dup-real.test.ts`, `/tmp/claude-1000/s/148827282301/scratchpad/p5review/schema.test.ts`.

## Narrative Findings (AI reviewer)

## Warnings

### WR-01: Two entries with one name and one description share one display name, so the search hides a match and its tally disagrees with its rows

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/search.ts:200-235` (key and first-wins record), `:245-258` (lookup), `:357` (total); pinned by `test/orchestrators/plugin/search.test.ts:1205`
**Issue:** `displayNameKey` is `[scope, marketplace, name, description]`, and `recordDisplayNames` keeps the first candidate of a key. The first pass ranks each catalog entry with its own display name. The second pass ranks every composed row of that name with the first entry's display name. Reproduced through the real `loadPluginListPayload` (`dup-real.test.ts`). The project catalog `tools` lists `deploy` v1 (`displayName: "Deployer"`, description `Ships builds`), `deploy` v2 (`displayName: "Review Deployer"`, same description), `alpha` (`code review`), and `beta` (`code review`):
- `search review`: shows `alpha` and `beta`, then `Plugin search: 2 matched`. Three entries match, and `deploy` v2 is the best of them (a whole-word name-class match).
- `search review --limit 2`: shows only `alpha`, then `Plugin search: 2 matched, 1 not shown`. Three entries match, the limit allows two rows, and one row is shown. The first pass chose `deploy` and `alpha`. The second pass dropped both `deploy` rows, and `beta` was never composed.
- Only `deploy` v2 in the catalog: `Plugin search: nothing matched.` (`dup-display.test.ts`).
- With the two display names the other way round, both `deploy` rows show, and the tally says `2 matched`. But v2's display name `Deployer` does not hold `review`. The unit test at `search.test.ts:1205` pins this false row as the expected result.

`05-04-SUMMARY.md` records the limit, but no CONTEXT decision accepts it. The `omittedCount` comment names only "a catalog that changes between the passes" as a reason why fewer chosen rows compose.
**Fix:** Match each row to its own entry, not to a shared key. The row source composes the entries of one name in catalog order, and the stable name-then-scope sort keeps that order. So `recordDisplayNames` can keep a queue per key, and `rankedRows` can take the next value from it, with `undefined` for an entry that has no display name:
```ts
// recordDisplayNames: push every selected candidate's display name, undefined included
const queue = displayNames.get(key) ?? [];
queue.push(candidate.displayName);
displayNames.set(key, queue);
// rankedRows: displayName: displayNames.get(key)?.shift()
```
A better fix carries the display name on the composed row (backlog DISPLAYNAME-01). Replace the test at `:1205` with the two orders above, and assert one row and `1 matched` for each.

### WR-02: One non-string `displayName` now fails the whole catalog in every command, where upstream stubs only that entry

**File:** `extensions/pi-claude-marketplace/domain/components/plugin.ts:36-38,80`, through `domain/manifest.ts:31,135`; pinned by `features/plugin/search.feature:315`
**Issue:** `displayName: Type.Optional(Type.String())` is now part of `PLUGIN_ENTRY_SCHEMA`, and `MARKETPLACE_SCHEMA` validates `plugins` as a single array. Before this phase, the field was ignored as an extra property. Reproduced (`schema.test.ts`): a catalog with `{ "name": "bad", "source": "./bad", "displayName": 42 }` or `"displayName": null` beside a valid entry now throws `InvalidMarketplaceManifestError: marketplace.json schema invalid: /plugins/1/displayName: must be string`. About 24 modules call the catalog loader, so the whole marketplace fails in `list`, `search`, `info`, `install`, `update`, `marketplace add`, `marketplace update` (the hosted download included), `pending`, `apply`, and completion. Upstream 2.1.322 (`Hf` in the bundled binary) runs `safeParse` on each entry. An entry that has a name and fails is replaced by a stub (`Stubbing unparseable marketplace plugin entry`), and an entry without a name is dropped. `normalizeDependencyEntries` (`manifest.ts:61-100`) already follows that rule for `dependencies`. No decision row licenses failing the whole catalog. D-PS-11 adds only the field, and the scenario at `search.feature:315` presents the divergence as intended.
**Fix:** Before validation, isolate an entry whose `displayName` is present but not a string, as `normalizeDependencyEntries` isolates a bad `dependencies` value. Use the same stub (`{ name, source: { source: "unsupported" } }`) and a debug-log line, or drop the entry when it has no name. Then change the scenario: the `broken` catalog loads, and `deploy` shows as unsupported. If failing closed is the intended rule, record a decision row for this divergence instead.

## Info

### IN-01: The third rank number does not always put a marketplace-only match below a description match (a P5-DC-02 consequence that CONTEXT does not mention)

**File:** `extensions/pi-claude-marketplace/domain/search-match.ts:122-135,191-195`
**Issue:** CONTEXT says: "a plugin that a term reaches only through its marketplace name sorts below a plugin that the same term reaches through its description". `wholeWordMatches` compares before `pluginFieldMatches`, so this holds only for a single term. Reproduced: with `search code acme`, `alpha@acme` (description `write code fast`) ranks `{0,1,1}`, and `beta@tools` (description `codex for acmeish teams`) ranks `{0,0,2}`. `compareSearchHits(alpha, beta)` is `-1`, so alpha sorts first, although alpha reaches `acme` only through its marketplace name and beta reaches it through its description. The test "whole-word matches compare before plugin-field matches" (`test/domain/search-match.test.ts:625`) pins this order. P5-DC-02 deliberately keeps every earlier order, so this is a consequence to record, not a defect.
**Fix:** Correct the D-PS-11 wording in plan 05-06 to say "for a single term". Or, if the stated rule is the intent, compare `pluginFieldMatches` before `wholeWordMatches`.

### IN-02: The `select` input still passes `mpRecord` and `manifest`, which no caller reads now

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts:198-203,399-405`
**Issue:** The removed index read `input.mpRecord.manifestPath` (`git show d2b49fa2:.../search.ts:107`). Search is the only caller that passes `select`, and it now reads only `pluginScope`, `mpName`, and `candidates`. `manifest` was already unread before this phase. The fake row source in `test/orchestrators/plugin/search.test.ts:187-193` still builds both fields (`recordOf`, `manifestPathOf`), and the field's doc comment still describes when `manifest` is undefined.
**Fix:** Remove `mpRecord` and `manifest` from the `select` input type and from `selectionOf`, then remove the matching arguments in the test double.

### IN-03: The SMF-01 scenario passes even when a display name ranks as a description

**File:** `features/plugin/search.feature:263-290`
**Issue:** The title says that a display-name match "ranks with the name matches". The expected order is `code-review`, `deploy`, `lint`. If the display name of `deploy` ranked as a description, `deploy` would rank `{0,1,1}`, the same as `lint`. It would still sort before `lint` by name, so the output would not change. The scenario proves only that a display name matches. The unit test at `test/orchestrators/plugin/search.test.ts:1171` (`zeta-deploy` above `alpha`) does prove the rank.
**Fix:** Give the display-name plugin a name that sorts after the description match, for example `zeta-deploy` and `alpha` with description `Review helper`, so that only a name-class rank puts it first.

---

_Reviewed: 2026-12-15_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: deep_
