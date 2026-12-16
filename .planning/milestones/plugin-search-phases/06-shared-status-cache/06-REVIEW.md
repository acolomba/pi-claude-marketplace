---
phase: 06-shared-status-cache
reviewed: 2026-12-15T00:00:00Z
depth: deep
files_reviewed: 70
files_reviewed_list:
  - extensions/pi-claude-marketplace/domain/manifest-cache.ts
  - extensions/pi-claude-marketplace/edge/completions/data.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/list.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/search.ts
  - extensions/pi-claude-marketplace/edge/handlers/tools.ts
  - extensions/pi-claude-marketplace/edge/register.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/edge-deps.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/candidate-facts.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/git-source-probe.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/list-candidate-row.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/list-installed-row.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/plugin-state-classifier.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/search.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/README.md
  - extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
  - extensions/pi-claude-marketplace/persistence/locations.ts
  - extensions/pi-claude-marketplace/shared/completion-cache.ts
  - extensions/pi-claude-marketplace/shared/notification-dispatch.ts
  - features/plugin/linked-cache.feature
  - features/plugin/status-freshness.feature
  - features/step_definitions/completion.steps.ts
  - features/step_definitions/scope-state.steps.ts
  - test/architecture/flag-catalog-drift.test.ts
  - test/domain/manifest-cache.test.ts
  - test/edge/completions/data.test.ts
  - test/edge/completions/provider.test.ts
  - test/edge/handlers/plugin/browse.test.ts
  - test/edge/handlers/plugin/search.test.ts
  - test/edge/handlers/tools.test.ts
  - test/edge/register.test.ts
  - test/index.test.ts
  - test/integration/marketplace-add-seed-mirrors.test.ts
  - test/integration/plugin-status-freshness.test.ts
  - test/live-uat/README.md
  - test/live-uat/search-timing.mjs
  - test/orchestrators/edge-deps.test.ts
  - test/orchestrators/marketplace/add.test.ts
  - test/orchestrators/marketplace/remove.test.ts
  - test/orchestrators/marketplace/update.test.ts
  - test/orchestrators/plugin/bootstrap.test.ts
  - test/orchestrators/plugin/candidate-facts.test.ts
  - test/orchestrators/plugin/git-source-probe.test.ts
  - test/orchestrators/plugin/install-flow-ledger.test.ts
  - test/orchestrators/plugin/install-flow-results.test.ts
  - test/orchestrators/plugin/list-candidate-row.test.ts
  - test/orchestrators/plugin/list-flow.test.ts
  - test/orchestrators/plugin/list-installed-row.test.ts
  - test/orchestrators/plugin/plugin-state-classifier.test.ts
  - test/orchestrators/plugin/search.test.ts
  - test/orchestrators/plugin/shared.test.ts
  - test/orchestrators/plugin/uninstall.test.ts
  - test/orchestrators/plugin/update-flow.test.ts
  - test/orchestrators/reconcile/apply.test.ts
  - test/orchestrators/reset/reset.test.ts
  - test/persistence/locations.test.ts
  - test/shared/completion-cache.test.ts
findings:
  critical: 0
  warning: 3
  info: 2
  total: 5
  necessity: 0
status: fixed
---

# Phase 6: Code Review Report

**Reviewed:** 2026-12-15
**Depth:** deep
**Files Reviewed:** 70 (every file under `extensions/`, `features/`, `test/`, and `scripts/` in `a961b4dc..e0c83fd1`; none is under `scripts/`)
**Status:** fixed (see the line at the end of each finding)

## Summary

A reader can show a state that is not the current one in three cases, for up to ten minutes each. All three need an unusual condition. On an ordinary file system, with commands that succeed, I found no stale row.

1. The file system records times in steps of one or two seconds (WR-01).
2. A catalog is replaced by one of the same size and the same modification time (WR-02).
3. Another Pi reads while a marketplace swap is half done, and the swap then fails (WR-03).

I reproduced WR-01 by rounding the times that `stat` returns, because this machine's file system has fine times. I reproduced WR-03 by making the two renames of a failed swap by hand. WR-02 ran on the real file system with a modification time that I set. For each of the three I also ran a fix in the scratch copy, and the stale row went away.

What I ran, all on scratch copies with a temporary home and `PI_CODING_AGENT_DIR` (Linux 7.3.4, tmpfs, Node v26.15.0):

| Check | Result |
|---|---|
| Phase base against HEAD: 252 comparisons of `list`, `search`, and completions over 3 marketplaces, with the cache empty, filled, and (for `list` and `search`) read by a second extension load | No difference |
| 3 processes that run `list` without a pause while a fourth runs `fetch`, `install`, `disable`, `uninstall`, and `marketplace update`; after each step every process is compared with the base code | 523 steps, about 43,800 lists, no stale row |
| The same run with times rounded to 4 ms and to 10 ms, the steps of older Linux kernels | 511 and 514 steps, no stale row |
| The same run with times rounded to 1 s | 392 steps, 831 stale answers (WR-01) |
| 6 test files of the cache and its readers | 343 pass |
| 24 one-line mutations of the new code against the paired tests | 23 found |

The mutation that survived swaps two adjacent lines (`completion-cache.ts:212-213`), so the age counts from just after the check values are taken. The effect is a few microseconds, so it is not a finding.

These parts held up. No cache failure reaches the user: `get`, `isCurrent`, and `save` never reject, and a completion lookup returns no suggestion instead of rejecting. A linked `cache/` folder, or one below it, is refused before any read or write. The file schema is closed, and an unknown string in it cannot throw. Submodule fills, commit-pinned checkouts, and clones finish in staging before the rename, and a hosted catalog gets a new inode. A clock that moves back makes newer entries unusable and can stretch an entry's life by at most the size of the move. No name that the phase removed is left in the source, the tests, or the documents.

I read the test changes against the unit test, cucumber, and TypeScript style skills, and found no rule violation to report beyond IN-02. I read the main page of each skill and the rule files for comments, cases, and feature files, not every rule file. I did not run the cucumber suite, the integration suite, or `npm run check`, because a full check was running in the checkout.

There is no necessity finding.

## Narrative Findings (AI reviewer)

## Warnings

### WR-01: A clone made in the same clock step as the last check moves no check value, so a fetched plugin still shows as `(remote)`

**File:** `extensions/pi-claude-marketplace/shared/completion-cache.ts:135-161` (check values) and `:252-268` (save); hidden by `test/shared/completion-cache.test.ts:48-49` and `:375`

**Issue:** The check of `plugin-clones/` compares the inode, size, modification time, and change time. When the file system rounds times to 1 or 2 seconds (HFS+ and exFAT do, and network file systems can) and gives a folder a constant size, a second clone in the same step leaves all four values as they were. The facts saved before that clone then serve after it. `fetch` drops no cache, so nothing else corrects the row. It stays wrong until ten minutes pass or the clones folder changes again. This breaks SCACHE-03 and SCACHE-04, and D-PS-14 does not name it: that row says the one late change is a hand edit inside a clone. Before this phase `list` and `search` read the files each time.

The tests avoid the case. The fixture sets the folder's time to 1970 with `utimes`, and its comment says why: "so a change in the same clock tick still shows". `06-03-SUMMARY.md:144` also records that changes inside one tick are not tested.

**Reproduce:** Simulated. With `stat` times rounded down to 1 s and folder sizes fixed at 4096, I ran `marketplace add`, `fetch tool@market`, `list`, `fetch extra@market`, `list` within one step. `extra` shows `(remote)` after its fetch, still does 2.5 s later, and does in another Pi. The longer run above gave 831 stale answers in 392 steps. Steps of 4 ms and 10 ms gave none, so a common Linux file system is unlikely to show this.

A person is most likely to meet it with two Pi sessions: one runs `fetch @market`, which makes several clones in a row, and the other lists or completes between two of them.

**Fix:** Do as git does for its index: do not keep facts taken too soon after the last change. In `save()`, write nothing when `checkedAt` is less than 2,000 ms after the newest modification or change time of the catalog file and the clones folder. The next read saves them. With this rule the 1 s run gave no stale answer in 283 steps. The cost is that a command run within 2 seconds of a clone fills no cache. Replace the `utimes` calls with a case that proves the rule, and add the rule to D-PS-14.

**Fixed:** 4978f5c2: a run keeps no facts when the newest time of the catalog file, the marketplace root, or the clones folder is a whole second and less than two seconds old. The rule is narrower than the one proposed here, so a file system with fine times still fills the cache at once. The `utimes` call of the fixture stays: it makes a change show on a clock with small steps.

### WR-02: The catalog memory uses a weaker check than the facts, so one Pi can save wrong facts for every other Pi

**File:** `extensions/pi-claude-marketplace/domain/manifest-cache.ts:92-99` and `:112-115`, with `extensions/pi-claude-marketplace/orchestrators/plugin/candidate-facts.ts:111-123`

**Issue:** The facts check the catalog by inode, size, and both times in nanoseconds. The catalog itself comes from `manifest-cache.ts`, which compares only `mtimeMs` and `size`. When a catalog is replaced by one with the same size and modification time, the two disagree. The store opens with the new check values, the memory returns the old catalog, and `isCurrent()` passes because the file does not change during the read. Facts are stored by position, so the facts of the old positions are saved under the values of the new catalog.

The header of `manifest-cache.ts` accepts this collision as a known risk, but at that time it affected one process and nothing on disk. Now a correct second Pi reads the wrong facts from the file.

**Reproduce:** A cloned marketplace lists `good`, then `gone` (whose folder is missing). List once. Replace `marketplace.json` through a rename with the two entries swapped, the same size, and the same whole-millisecond modification time. List in the same Pi, then in a new process. The new process prints both rows wrong:

```text
● market [user]
  ○ gone v1.0.0 (available)
  ⊘ good (unavailable) {source missing}
```

This happens with a tool that keeps modification times (`cp -p`, `rsync -t`, a restored backup) and with two refreshes in one step of a file system with coarse times. Both also need catalogs of equal size, such as a change of `1.0.0` to `1.0.1` or two entries in another order.

**Fix:** Compare the same four values in both places: take `stat(manifestPath, { bigint: true })` in `manifest-cache.ts`, and compare `ino`, `size`, `mtimeNs`, and `ctimeNs` before and after the load. With that change both processes print the right rows. Add a case to `test/domain/manifest-cache.test.ts` for a file replaced with equal size and modification time, and correct the "Residual risk" note in the header. The same-step case of WR-01 still applies to a file rewritten in place.

**Fixed:** ad53a833: the catalog memory compares the inode, the size, and both times in nanoseconds, with the function that the status cache uses (`shared/file-identity.ts`). 55b46a4a adds a case for the check after the load.

### WR-03: Facts read while a marketplace checkout is moved aside stay in use after a failed swap puts it back

**File:** `extensions/pi-claude-marketplace/shared/completion-cache.ts:152-161`, with `extensions/pi-claude-marketplace/orchestrators/marketplace/clone-swap.ts:502-549`

**Issue:** A marketplace refresh renames the live checkout away and then renames the new one into its place. If the second rename fails, `restoreBackup` renames the old checkout back. The catalog file then has the same inode, size, and times as before. Another Pi that took its check values before the swap and read the plugin files during it finds every path-source plugin missing. It saves those facts under values that are valid again after the restore. Every Pi then shows the plugins as `(unavailable) {source missing}` for up to ten minutes. Before this phase only that one read was wrong.

`restoreInterruptedBackup` (`clone-swap.ts:399`) puts a checkout back in the same way after a crash between the two renames, so I expect the same result there. I did not run that path.

**Reproduce:** Open the facts with `readCatalogFacts`, rename the checkout aside, read one fact, call `save()`, and rename the checkout back. The next `list` in another extension load prints `⊘ plain (unavailable) {source missing}`. The result is the same when `save()` runs after the checkout is back. It needs a swap whose second rename fails, so it is rare.

**Fix:** Add the identity of the marketplace root folder to the check values:

```ts
return JSON.stringify([
  await fileIdentity(request.catalogPath),
  await fileIdentity(request.marketplaceRoot),
  await clonesIdentity(request.clonesDirectory),
  // ...
]);
```

The two renames change the folder's change time, so the saved facts no longer match. This fixed both orders. Checking the values again inside `save()` is not enough: it fixed only the order where `save()` runs before the checkout is back.

**Fixed:** 1465d009: the root folder of the marketplace is a check value.

## Info

### IN-01: After an upgrade, facts from the old resolver serve for up to ten minutes unless someone raised the format number

**File:** `extensions/pi-claude-marketplace/shared/completion-cache.ts:21-23`, `:87`, `:194`

**Issue:** A fact is the result of the extension's own resolver: the state, the unsupported parts, the notes, and the version. No check value covers the resolver. The header says a change of what a fact means must raise the format number, but nothing enforces it, and a release that only makes the resolver accept one more component is easy to miss. After such an upgrade and `/reload`, `list` still shows the old state for up to ten minutes. I found this by reading the code and did not run an upgrade.

**Fix:** Add the extension's version to the check values if the code can read it cheaply. Otherwise, add a line about the format number to the release steps, or accept the limit in D-PS-14.

**Accepted:** the facts of the old release serve for ten minutes at most, and only when a release changes the resolver and not the format number. D-PS-14 names the limit.

### IN-02: The two-process freshness test shares one catalog memory, so it cannot find WR-02

**File:** `test/integration/plugin-status-freshness.test.ts:5-7`

**Issue:** The header says that each of the two loads has its own status cache in memory, "as two Pi processes have". That is true of the status cache. But both loads run in one Node process, and the catalog memory is one object for the whole module (`domain/manifest.ts:151`). So the second load reads the catalog that the first one kept, as two processes would not. WR-02 showed its wrong rows in a correct second Pi only when I started a real second process.

**Fix:** Say in the header that the loads share the catalog memory. If WR-02 gets an integration case, run its second reader in a child process.

**Fixed:** 55b46a4a: the header says that the two loads share the catalog memory, and names the unit test that covers what they cannot show.

---

_Reviewed: 2026-12-15_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: deep_
