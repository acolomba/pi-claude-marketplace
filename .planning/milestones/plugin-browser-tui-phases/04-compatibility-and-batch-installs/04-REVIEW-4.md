---
phase: 04-compatibility-and-batch-installs
reviewed: 2026-12-26T14:23:27Z
depth: standard
files_reviewed: 21
files_reviewed_list:
  - extensions/pi-claude-marketplace/edge/browser/batch.ts
  - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
  - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
  - extensions/pi-claude-marketplace/edge/browser/retry.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
  - features/plugin/tui/install-many.feature
  - features/plugin/tui/retry.feature
  - scripts/tui-browser-cases.mjs
  - scripts/tui-browser-evidence.json
  - scripts/tui-case-proof.mjs
  - scripts/tui-compare.mjs
  - scripts/tui-scenarios.mjs
  - test/edge/browser/batch.test.ts
  - test/edge/browser/browser-list.test.ts
  - test/edge/browser/info-rows.test.ts
  - test/edge/browser/open-pages.test.ts
  - test/edge/browser/plugin-browser.test.ts
  - test/edge/browser/retry.test.ts
  - test/edge/browser/selection.test.ts
  - test/edge/handlers/plugin/browse.test.ts
  - test/orchestrators/plugin/install-flow-ledger.test.ts
findings:
  critical: 0
  warning: 1
  info: 2
  total: 3
  necessity: 0
status: issues_found
---

# Phase 4: Code Review Report, Fourth Round

**Reviewed:** 2026-12-26T14:23:27Z
**Depth:** standard
**Files Reviewed:** 21
**Status:** issues_found

## Summary

The review covers the third fix round, `84902f354..5d89d1292`. The ids go on from [04-REVIEW-3.md](04-REVIEW-3.md).

This round left no new serious defect. Rule A holds. Rule B has one gap: Info never names the dependencies of a plugin that needs Partial itself, and two places of rule B rely on them (WR-10). The gap is older than this round, but the fix report says that it is closed. IN-06 is a small loss that this round added.

### The findings of the third round

| Finding | State | How it was checked |
| --- | --- | --- |
| CR-05 | Fixed | Three changes of the source: a newer version with other files, a newer version with an omission, and one that lost its omission. No form opens, and the result names the version that stays. The record and `SKILL.md` match it |
| WR-08 | Fixed | One and both of two dependencies became complete. `Retry` makes both explicit, with `--partial`, and offers nothing more |
| WR-09 | Partly fixed | `Retry` gives no `--partial` after a plugin ended with `Needs Partial`, with one and with several left. Inside one run the flag still goes through (WR-10) |
| IN-04 | Partly fixed | The wait for Info ends. The operation still blocks when the lists of the same folder hang too (IN-07) |
| IN-05 | Fixed for an enabled dependency, accepted for the rest | As the fix report says. The second case still shows `The offer changed.` |

**How it was checked.** The findings were reproduced with the real browse, install, info and fetch handlers on real folders in a hermetic home, with local git repositories for the remote plugins. The scripts are `a.test.ts` to `k.test.ts` in `/tmp/claude-1000/s/748762790455/scratchpad/r4`, with their logs. The folder `bt` ran `e`, `f` and `g` on the code of `84902f354`. The scripts print screens, commands and records, and assert nothing.

**What held:**

- The list status and the installed record agree on Partial. A copy whose record needs `--partial` always has the status `partially-installed` in the list, under each MCP implementation. So kind A cannot get stuck on a missing flag. I read this in the code.
- One attempt with a dependency and a changed plugin: the dependency became explicit with its flag, and the other one lost the consent. I ran it in the project scope.
- The scripts for a dependency ran in the user scope. The code takes the scope from the command in both cases, and the fixer has scenarios for both.
- Esc, close and Cancel during the reads start no command later, also when the reads end after that. A new batch that starts meanwhile runs once and is not disturbed.
- `It stays at version …` was true in every run.

**Limits.** No suite, lint or Pi terminal ran. The changes in `scripts/`, in the features and in the tests were read as a diff. The evidence hashes in `tui-browser-evidence.json` were not checked. A change by another Pi between the check and the command was not tried. The points under "Accepted" and "Decisions to revisit" of the fix report are not repeated. The necessity rubric gave no finding.

## Narrative Findings (AI reviewer)

## Warnings

### WR-10: A plugin that needs Partial itself still brings in another one without a consent

**File:** `extensions/pi-claude-marketplace/edge/browser/batch.ts:353-359`, `extensions/pi-claude-marketplace/edge/browser/retry.ts:120`
**Classification:** WARNING
**Confidence:** high. Reproduced in both scopes. The code of `84902f354` does the same.

**Cause:** Info gives `dependencies` only in the row of an `available` plugin. The rows of a `partially-available` one leave them out (`orchestrators/plugin/info.ts:3201-3208` and `:3435-3444`). `runBatch` reads a missing list as "has no dependencies, so it brings nothing in" and keeps the flag. `isSameOffer` cannot see a change of a list that it never gets.

**First sequence, in one run:**

1. `alib` is remote and has an unsupported hook. `zapp` has an unsupported hook too and depends on `alib`. Check both, turn on Partial and choose Install.
2. `alib` runs without Partial and ends with `needs Partial`.
3. The batch runs `install zapp@tools --partial`.

**Wrong outcome:** `Installed zapp. Installed as a dependency: alib.` The message says that `alib` needs Partial, and also that it is installed without its hook. The table of the fix report says for this member: "`Needs Partial`, no command". When `zapp` has no unsupported hook of its own, the flag goes away as intended. The same end comes inside `Retry`, when Ctrl+X stopped the first attempt before `alib`.

**Second sequence, in Retry:**

1. `kit` has an unsupported hook and no dependency. Check it and another plugin, turn on Partial, and stop the batch before `kit`.
2. `kit` gets a dependency on `lib`, which has an unsupported hook. Its version stays the same.
3. Choose `Retry`.

**Wrong outcome:** `Retry` runs `install kit@tools --partial` without a question. `lib` comes in without its hook. The same change of a `kit` that needs no Partial opens the form with `The offer changed. Check it again.` So the consent does not follow rule B for the plugins that need it most.

**Why no test found it:** `batch.test.ts:897-902` gives `kit` a row with `partially-available` and `dependencies`. Info never makes such a row. In U26-held the later plugin needs no Partial itself.

**Fix:** Let Info name the dependencies of a `partially-available` plugin too. Both row builders can take the list that is already read at `info.ts:1663-1678`. The form then also shows them. This changes the text of a typed `info`, so it needs its own test. If that is not wanted, an unknown list must count as unknown:

```ts
const mayBringIn = !info || info.status !== "available" || !!info.dependencies?.length;
```

This takes the flag from a later plugin that needs Partial and has no dependencies, which the fix report wants to keep. It also does not close the second sequence. Add a scenario like U26-held in which `kit` has an unsupported hook of its own.

## Info

### IN-06: Cancel during the reads loses the consent to Partial

**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:1597-1599`
**Classification:** INFO
**Confidence:** high for the code, low for how often it occurs. The reads of local files are short. Reproduced with reads of 400 ms, and new in this round.
**Issue:** Check `kit`, which has an unsupported hook, and `zed`. Turn on Partial, choose Install and press Ctrl+X while the browser still reads. The batch now goes on with `planned`, whose steps have no Info, and the message keeps none. `Retry` then compares with nothing. Nothing changed, but it runs both without `--partial` and says `Installed zed. Needs Partial: kit.` On the code of `84902f354` the same steps give `Installed 2 plugins.` The user must give the consent again. Nothing installs without it.
**Fix:** Give the reads a short time after the stop, as `listsNow` does, and use `planned` only when they do not end:

```ts
const stop = once(control.signal, "abort")
  .then(() => new Promise((resolve) => setTimeout(resolve, STOPPED_MS).unref()))
  .then(() => planned);
```

### IN-07: A stopped batch still blocks every operation when the lists do not answer either

**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:2268`, also `:2157-2162`
**Classification:** INFO
**Confidence:** high for the code, low for how often it occurs. It needs a folder that stops to answer while the browser is open.
**Issue:** This is the rest of IN-04. The wait for Info now ends, and the message `Canceled. Not started: app, kit.` is there. Then `show` waits for `refresh()` without a limit. A dead marketplace folder holds that read too, because it is the folder that Info read. `session.work` ends only after `show`, so the page stays at `Canceling…` and `begin` refuses every operation. I made every read below the marketplace folder hang after the form opened. Six seconds after Ctrl+X, and also after closing the browser, the operation was still there. The two new unit tests let only Info hang.
**Fix:** Give the refresh in `show` a limit too. It already has a text for lists that cannot be read:

```ts
const markets = details ? this.markets : await this.refreshWithin(LIST_LIMIT_MS);
```

`refreshWithin` returns nothing after the limit. The limit must be long enough for a slow disk, so two seconds can be too short here. If this case is not worth the code, the fix report should say that IN-04 covers Info alone.

---

_Reviewed: 2026-12-26T14:23:27Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
