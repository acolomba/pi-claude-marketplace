---
phase: 03-filters-limit-and-speed
reviewed: 2026-12-14T23:52:52Z
pass: 2
depth: standard
files_reviewed: 37
files_reviewed_list:
  - docs/json-output.md
  - extensions/pi-claude-marketplace/edge/completions/provider.ts
  - extensions/pi-claude-marketplace/edge/flag-catalog.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/help.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/list.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/search.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/shared.ts
  - extensions/pi-claude-marketplace/edge/router.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/search.ts
  - extensions/pi-claude-marketplace/shared/notification-grammar.ts
  - extensions/pi-claude-marketplace/shared/notification-json.ts
  - extensions/pi-claude-marketplace/shared/notification-resolve.ts
  - extensions/pi-claude-marketplace/shared/notification-types.ts
  - extensions/pi-claude-marketplace/shared/notification-wire.ts
  - features/plugin/help.feature
  - features/plugin/search.feature
  - features/plugin/state-generation-refusal.feature
  - features/plugin/usage-errors.feature
  - features/step_definitions/completion.steps.ts
  - schema/claude-plugin.schema.json
  - test/architecture/flag-catalog-drift.test.ts
  - test/edge/completions/provider.test.ts
  - test/edge/flag-catalog.test.ts
  - test/edge/handlers/plugin/help.test.ts
  - test/edge/handlers/plugin/search.test.ts
  - test/edge/handlers/plugin/shared.test.ts
  - test/edge/register.test.ts
  - test/edge/router.test.ts
  - test/live-uat/search-timing.mjs
  - test/orchestrators/plugin/list-flow.test.ts
  - test/orchestrators/plugin/operations.test.ts
  - test/orchestrators/plugin/search.test.ts
  - test/shared/notification-grammar.test.ts
  - test/shared/notification-json.test.ts
  - test/shared/notification-resolve.test.ts
  - test/shared/notification-wire.test.ts
findings:
  critical: 0
  warning: 0
  info: 3
  total: 3
  necessity: 0
status: clean
---

# Phase 3: Code Review Report

**Reviewed:** 2026-12-14T18:15:00Z
**Depth:** standard
**Files Reviewed:** 37 (`git diff 38fb7c3c HEAD -- . ':(exclude).planning'`)
**Status:** issues_found

## Summary

Most of the phase holds up when tested against its edge cases:

- **`firstHits` is exact.** A property check ran the function's own source text (pulled from `search.ts` and evaluated) against `[...hits].sort(compareSearchHits).slice(0, limit)` on 20,000 random hit lists. The lists had duplicate keys, tied ranks, and names that differ only in case. Limits were 1, 2, 3, the list length, the length + 1, `1e20`, and `Infinity`. Result: 138,399 cases, 0 mismatches.
- **Selection keys are unique.** The key is `JSON.stringify([scope, mpName])`. It holds because the project block of a clone is skipped exactly when the fold runs (`foldsInBothScopeView`). Under `--scope`, the fold is off.
- **The fold keeps the same folded-name set in both passes**, under every filter combination I traced: none, `--installed`, `--available`, and `--installed --available`.
- **`list`, `browse`, and the LLM tool are unchanged when they pass no selection.** `selectionOf` returns before it builds any candidate. `unselected` is empty because every name is selected. The BOUND-01 early return only skips rows that the failed header already discarded.
- **Each candidate agrees with its composed row.** Both get their description from the same `manifestLookupFor` value. Not-installed rows use the same catalog entry, filtered by the same `excludeFromAvailable` set.
- **No network.** The handler's error order matches CONTEXT. The JSON payload, the schema, and `docs/json-output.md` agree. No added line cites a phase, plan, wave, or task.

The blocker is speed, which is this phase's own requirement (SPD-02). The `firstHits` change that met the 300 ms budget at the default limit is quadratic in the limit. The handler accepts any limit, including a 20-digit one. At a large limit, a broad search now blocks the Node event loop for over a minute, which freezes Pi. The sort it replaced took under a second.

The necessity rubric (`necessity-review.md`) was read. No reachable guard was found that defends against a state that cannot occur. The `shown === 0` and `Math.max(0, …)` guards in `omittedCount` are reachable when a catalog changes between the two passes. `last !== undefined` in `firstHits` is forced by the compiler.

## Critical Issues

### CR-01: `firstHits` is quadratic in the limit and blocks the event loop for over a minute on a large `--limit`

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/search.ts:178-190` (called at `:292`). Input is accepted at `extensions/pi-claude-marketplace/edge/handlers/plugin/search.ts:72`.

**Issue:** Two steps cost up to `limit` comparisons each time a hit is kept:

- `kept.findIndex(...)` scans the kept list from the start.
- `kept.splice(...)` shifts the list.

While `kept.length < limit`, every hit is kept. So when the limit reaches the hit count, the function does about n²/4 calls of `compareSearchHits`. Each call uses the costly `localeCompare` name step that 03-MEASUREMENT.md identified (13.8 s of 20.8 s of samples).

The handler accepts any number of decimal digits. `review --limit 99999999999999999999` is a case in the handler's own unit test, labeled "cuts nothing". A 400-digit value parses to `Infinity` and gets the same path. `--all` was deferred, so a large limit is the only way a user can ask for every match. The loop is synchronous, so Pi's TUI freezes for the whole run.

**How verified:** I ran `/tmp/claude-1000/s/148827282301/scratchpad/review-3/limit-timing.mjs`. It calls the real `createSearchPlugins` with a fake row source. Composing rows in that source costs almost nothing, so the time is the search's own. The catalog has 5,000 not-installed hits, all of equal rank for `e`, in seeded random order. The machine is the one in 03-MEASUREMENT.md, with `npm run check` running at the same time. The limit-20 row matches the recorded 151 ms. The script printed:

```text
limit=20     129-151 ms  Plugin search: 5000 matched, 4980 not shown
limit=50     186 ms
limit=100    428 ms      (already above the 300 ms broad budget)
limit=200    1283 ms
limit=500    5232 ms
limit=2000   34528 ms
limit=5000   77792 ms    Plugin search: 5000 matched
limit=1e20   76911 ms    Plugin search: 5000 matched
```

The full sort that this change replaced took 664 ms at any limit. Where the limit is at least the hit count, the new code is more than 100 times slower than the old one, and it is slower than the old code from a limit of about 100.

**Fix:**

1. When the limit is at least the hit count, sort the whole list. Then find each insertion point by binary search, so a kept hit costs O(log limit) comparisons. Index reads go through `.at()` with an `undefined` check, which `noUncheckedIndexedAccess` needs.
2. Add a unit case: `limit >= hits.length` returns the full stable sort. Add another that pins the selection for a limit above the count.
3. Optionally, record a `search e --limit 5000` row in the timing script.

```ts
function firstHits(hits: readonly SearchHit[], limit: number): readonly SearchHit[] {
  if (limit >= hits.length) {
    return [...hits].sort(compareSearchHits);
  }

  const kept: SearchHit[] = [];
  for (const hit of hits) {
    const last = kept.at(-1);
    if (kept.length === limit && last !== undefined && compareSearchHits(hit, last) >= 0) {
      continue;
    }

    // Upper bound: the first kept hit that sorts after `hit`, so ties keep arrival order.
    let low = 0;
    let high = kept.length;
    while (low < high) {
      const mid = (low + high) >>> 1;
      const probe = kept.at(mid);
      if (probe !== undefined && compareSearchHits(probe, hit) <= 0) {
        low = mid + 1;
      } else {
        high = mid;
      }
    }

    kept.splice(low, 0, hit);
    kept.splice(limit);
  }

  return kept;
}
```

Optionally, a cached `Intl.Collator` in `compareNames` would cut the cost of every comparison. That change would also reach `list`, so it belongs in a separate decision.

## Warnings

### WR-01: No scenario shows the completions offering `search` itself (SCMD-02)

**File:** `features/plugin/search.feature` (missing scenario). The behavior was added by `55d01928` in `extensions/pi-claude-marketplace/edge/router.ts` (`TOP_LEVEL_SUBCOMMANDS`). Its only coverage is a unit case at `test/edge/completions/provider.test.ts:284`.

**Issue:** SCMD-02 reads: "The completions offer `search` and each of its flags". This phase closes SCMD-02. Its two scenarios ("Search completes its flags" and "After --limit the completions offer nothing") cover only the flag half.

AGENTS.md ("Behavioral tests") requires a cucumber scenario, which fails without the change, for every `/claude:plugin` behavior a user can see. Offering `search` at the top level is such a behavior. It ships in this milestone's PR with no scenario.

The verb was added in Phase 2, and no other verb has a top-level completion scenario. Even so, this phase marks the requirement complete. Adding the scenario costs two steps, which the existing step definitions already support.

**How verified:** I ran `grep -rn "requests plugin completions for" features/`. Every prefix starts with a verb (`reset -`, `search review -`, and so on). No scenario requests completions for a partial verb.

**Fix:** Add a scenario to `features/plugin/search.feature`:

```gherkin
  Scenario: The completions offer the search command (SCMD-02)
    When the user requests plugin completions for "sea"
    Then the plugin completion set for "sea" contains these suggestions:
      | label  | value     | description |
      | search | "search " |             |
```

Adjust the description cell to what `topLevelCompletions` emits. Then confirm the scenario fails when `search` is removed from `TOP_LEVEL_SUBCOMMANDS`.

## Info

### IN-01: After a catalog changes between the passes, `matched` is not "every match", but the docs say it is

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/search.ts:263-265, 306-307`; `docs/json-output.md:422`; pinned by `test/orchestrators/plugin/search.test.ts:952-980`

**Issue:** In the cut-before-compose mode, the count is `shown + max(0, firstPassHits - limit)`. Suppose 25 match in the first pass and only 15 of the 20 chosen rows compose in the second. The tally then reads `20 matched, 5 not shown`. That is neither the 25 matches of pass 1 nor the 15 rows shown. The test case pins exactly that.

`docs/json-output.md` says "`tally.success.count` counts every match". CONTEXT accepts this race ("shows the rows it has"), so the behavior is fine, but the sentence in the docs is stronger than the code.

**Fix:** Weaken the docs sentence ("counts every match the search found"), or add a comment to `omittedCount` that names the race and what the count means then.

### IN-02: The header comment of `search.ts` says the second pass composes only the rows shown

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/search.ts:8-10`

**Issue:** The header says "The second composes only the rows the search shows, so the count of the rows left out is exact". Under `--available`, `--unavailable`, `--partial`, or `--remote`, the second pass composes every hit (`chosen = first.hits`, line 292). The count is exact there because every hit is composed, which is the opposite of the reason the header gives. The comment above `createSearchPlugins` (lines 272-276) states both modes correctly.

**Fix:** Change the sentence to: "The second composes the rows of the chosen hits: only the rows shown when the filters do not depend on plugin files, else every match (SRCH-10)."

### IN-03: A comment in the completion provider says only `list` gets status-filter flags

**File:** `extensions/pi-claude-marketplace/edge/completions/provider.ts:16-18`

**Issue:** Branch 2b still reads "--installed / --available / --unavailable when head === "list"". This phase gives `search` those flags and `--limit` through the same branch, and `list` has had five filters since RSTA-07. The new line 2a was added right above it, so the list of branches no longer matches the code.

**Fix:** Change it to: "2b. TC-3 -- current.startsWith("-") -> --scope plus the verb's catalog flags (`flagCompletions`)."

### IN-04: `search-timing.mjs` checks containment in the parent only, and accepts a relative agent dir that later changes meaning

**File:** `test/live-uat/search-timing.mjs:134, 377-382, 389-390`

**Issue:** No path writes outside `tmp/pi-uat/search-timing`, and the documented run never touches the real `~/.pi/agent`. I traced every write: the catalog and the project under `WORK`, the user scope under `PI_CODING_AGENT_DIR`, and the index under the scope's extension root. A symlinked `agent` is refused by `lstat`. A `~/…` value fails the `path.resolve` comparison. Two weaker spots remain:

1. **The child does not redirect HOME itself.** `childMain` gets the sandbox HOME only because the parent sets `process.env.HOME` before it spawns the child. If an operator runs `node search-timing.mjs --first-search-child` directly, the child keeps the real HOME. Then the factory's `registerHooksBridge(pi, { cwd: homedir() })` (`extensions/pi-claude-marketplace/index.ts:212`) reads the real `~/.pi/` project-scope files. It only reads them, but the header promises more.
2. **A relative path passes the check, then means something else.** A relative `PI_CODING_AGENT_DIR` (`tmp/pi-uat/search-timing/agent`) resolves to `AGENT` from the repository root, so it passes the check. After `process.chdir(PROJECT)`, Pi's `getAgentDir()` returns the raw relative value, so the user scope lands in `<PROJECT>/tmp/pi-uat/...`. That is still inside the sandbox, but it is not the directory the check found empty. The children then refuse, after several minutes of setup.

**Fix:** After `checkSandbox`, set `process.env.PI_CODING_AGENT_DIR = AGENT` in both the parent and the child. Have `childMain` set `process.env.HOME = HOME_DIR` itself, before it imports the extension.

### IN-05: Two user-visible `--limit` rules have unit coverage only

**File:** `features/plugin/search.feature` (no scenario); covered in `test/edge/handlers/plugin/search.test.ts` (the `review --limit 1 --limit 5` case and the table of refusals)

**Issue:** Two parts of the CONTEXT flag grammar ship with no scenario:

- When `--limit` stands twice, the last one counts.
- The flag may stand anywhere on the line, for example `search --limit 2 review`.

The CONTEXT scenario list did not ask for either one. Still, both are behaviors a user can see, and AGENTS.md asks for a scenario for each.

**Fix:** Add one row to the `--limit` scenario, or a short scenario such as `search --limit 9 review --limit 2` that expects the two-row cut.

---

_Reviewed: 2026-12-14T18:15:00Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

## Pass 2

**Reviewed:** 2026-12-14T23:52:52Z
**Depth:** standard
**Scope:** the fix commits (`git diff 49537c42 HEAD -- . ':(exclude).planning'`, 6 files), then a second look at the whole phase diff (`git diff 38fb7c3c HEAD -- . ':(exclude).planning'`).
**Status:** clean. No critical or warning is open. Three new info findings.

The frontmatter counts describe what is open after pass 2. The seven pass-1 findings are fixed and not counted again. The necessity rubric was read. No new necessity finding: the binary search's tie rule cannot change the output, because hits that compare equal have one name, marketplace, and scope, and `chosenNames` selects by those alone. But the tie rule adds no code, so there is nothing to remove.

### Pass-1 verdicts

| ID    | Verdict | Evidence |
| ----- | ------- | -------- |
| CR-01 | Fixed   | Property check and timings below. No defect added. |
| WR-01 | Fixed   | `features/plugin/search.feature:799`. The step compares the whole completion set (`completion.steps.ts:25-35`, `deepStrictEqual` against `table.raw()`), so a missing `search` fails it. Its form follows `rules/features.md`. |
| IN-01 | Fixed   | `docs/json-output.md:422`. The sentence is true. In cut mode the count is `shown + max(0, total - limit)`. A catalog that changes between the passes can lower it (25 found, 15 of 20 composed: 20), but it can never exceed the matches found, because `shown` is capped at the limit. |
| IN-02 | Fixed   | `search.ts:8-12`. One small point: a chosen name with two catalog entries composes both rows, even when the cut drops one (the WR-02 unit case). So "only the rows shown" is close but not exact. I do not report this as a finding. |
| IN-03 | Fixed   | `provider.ts:16-17` matches `flagCompletions` (`:124-150`). A verb in `NO_FLAG_VERBS` gets none, and the comment leaves that out, as it did before. |
| IN-04 | Fixed   | See the containment trace below. |
| IN-05 | Fixed   | `search.feature:742` and `:762`. Each fails under the break the fixer named. IN-08 notes that the last-wins scenario cannot tell "last" apart from "smallest". |

**CR-01 property check.** I wrote `/tmp/claude-1000/s/148827282301/scratchpad/review-3b/prop.mjs`. It extracts `placeOf` and `firstHits` from the current `search.ts` source and compares them with `[...hits].sort(compareSearchHits).slice(0, limit)`. It ran 30,000 random lists of 0 to 15 hits, with duplicate keys, tied ranks, and names that differ only in case or accent (`a`/`A`, `beta`/`Beta`, `e`/`é`). Limits: 1, 2, 3, 5, n - 1, n, n + 1, 1e20, and Infinity. Result: **268,136 cases, 0 mismatches**. I also read the code against the three rules:

- The tie rule: `compareSearchHits(probe, hit) <= 0` moves `low` past every equal hit, so a new equal hit goes after the hits it ties with.
- The eviction: `kept.splice(limit)` drops only the last hit, after the insert.
- The early skip: a full `kept` skips `hit` unless `compareSearchHits(hit, last) < 0`, so a hit equal to the last one kept stays out, as a stable cut requires.

**CR-01 cost.** The comparison counts at n = 5,000 match n·log(limit):

| Input order          | limit 20 | 100    | 500    | 4,999  | 5,000 (full sort) |
| -------------------- | -------- | ------ | ------ | ------ | ----------------- |
| all hits equal       | 5,034    | 5,380  | 7,998  | 51,811 | 4,999             |
| descending (worst)   | 29,949   | 39,773 | 48,989 | 56,810 | 4,999             |
| random               | 5,562    | 7,969  | 18,513 | 54,520 | 54,959            |

The moves are `splice` shifts of at most `limit` references each.

**CR-01 timings.** I used the pass-1 script (`review-3b/limit-timing.mjs`): the real `createSearchPlugins`, a fake row source, and 5,000 not-installed hits of equal rank for `e`, in seeded random order. The agent dir was a temp `PI_CODING_AGENT_DIR`, and `npm run check` ran at the same time. Three runs:

| Limit | Run 1   | Run 2   | Run 3  | Pass 1 (before the fix) |
| ----- | ------- | ------- | ------ | ----------------------- |
| 20    | 122 ms  | 112 ms  | 121 ms | 129-151 ms              |
| 100   | 127 ms  | 146 ms  | 123 ms | 428 ms                  |
| 500   | 301 ms  | 303 ms  | 322 ms | 5,232 ms                |
| 5000  | 1032 ms | 986 ms  | 970 ms | 77,792 ms               |
| 1e20  | 926 ms  | 1102 ms | 876 ms | 76,911 ms               |

Each tally was correct, for example `5000 matched, 4980 not shown` at limit 20. Nothing is quadratic now. What remains at a large limit is n·log n calls of an uncached `localeCompare`. IN-06 covers it.

**IN-04 trace.** I checked every way the script can start:

- **Parent.** `checkSandbox(false)` refuses an unset or relative `PI_CODING_AGENT_DIR`, any other path, a symlinked `agent` (`lstat`), a non-empty `agent`, and an existing `work`.
- **Child.** A child additionally needs `work`, `work/home`, and `work/project` to exist.
- **Both.** `enterSandbox()` runs before the dynamic `import()` of the extension. It sets the normalized `PI_CODING_AGENT_DIR`, sets `HOME` to `work/home`, and moves into `work/project`. The script's static imports are Node built-ins only, and `os.homedir()` reads `HOME` on each call, so nothing reads the real home first.
- **Spawned children.** They inherit the sandboxed `process.env`.
- **Child started by hand.** It runs only when a parent's sandbox already exists, and it writes inside it.

One theoretical case remains. If `tmp/pi-uat/search-timing` were a symlink into `~/.pi`, `AGENT` would be the real `~/.pi/agent`. The emptiness check refuses that directory as long as it holds anything.

**Second look at the phase.** Results:

- **Status filters and the fold.** `--installed` alone cuts before it composes. That is sound, because every row `composeInstalledListRow` can return (`installed`, `upgradable`, `disabled`, `partially-installed`, `partially-upgradable`; `list-installed-row.ts:267-322`) passes `shouldShow` under `--installed` (`list-flow.ts:260-268`). So no chosen candidate is filtered out after the cut.
- **The fold under a cut.** A folded candidate is keyed `("project", mp)`, and its composed row carries `scope: "project"` (`pluginScopeOrFallback`), so the hit and the row agree.
- **Limit values.** `1e20` and `Infinity` take the sort branch, `matches.slice(0, Infinity)` is the whole list, and `omittedCount` returns 0.
- **Final ordering.** `searchBlocks` sorts the composed rows once. In cut mode that is at most `limit` rows plus same-name entries, so it costs nothing at the default limit. No quadratic path remains. The repeated full sorts at a large limit or under a file-based filter are IN-06.

### IN-06: A large limit, or a file-based filter, still runs two or three full `localeCompare` sorts

**File:**

- `extensions/pi-claude-marketplace/orchestrators/plugin/search.ts:202-204` (`firstHits`, sort branch) and `:258-261` (`searchBlocks`)
- `extensions/pi-claude-marketplace/orchestrators/plugin/list-orphan-fold.ts:50-75` (`orderRows`, reached from `list-flow.ts:917`)
- `extensions/pi-claude-marketplace/shared/compare-name-scope.ts:9` (`compareNames`)

**Issue:** When `limit >= hits.length`, the hits pass through several full sorts:

1. `firstHits` sorts every hit.
2. The second pass of the row source sorts every composed row by name (`orderRows`).
3. `searchBlocks` sorts them again by `compareSearchHits`.

The last sort is cheap only when the ranks are equal, because the rows then arrive in name order. Under `--available`, `--unavailable`, `--partial`, or `--remote`, sorts 2 and 3 run over every match. Each sort costs n·log n calls of `a.localeCompare(b, undefined, { sensitivity: "base" })`, which builds collation state on every call.

**How verified:** `review-3b/sorts.mjs` timed each sort over the 5,000 hits of the timing script:

- `firstHits` full sort: 687-823 ms
- `searchBlocks` over catalog order: 694-799 ms
- `orderRows`: 635-792 ms
- `searchBlocks` over name-ordered input: 61-77 ms

`review-3b/coll.mjs` timed one sort of 5,000 names:

- with `localeCompare` and options: 790 ms
- with one cached `new Intl.Collator(undefined, { sensitivity: "base" })`: 11 ms

The two comparators gave the same sign on 20,000 pairs.

**Why it matters:** No budget covers a large limit (P3-DC-03). On the real catalog, composing the rows costs more than the sorts (`search e --available`: 15 s). Still, about 1.4 to 2 s of the time at `--limit 5000` is spent only on comparisons. `list` pays one of these sorts too.

**Fix:** Cache one collator in `compareNames`, as pass 1 suggested:

```ts
const NAME_COLLATOR = new Intl.Collator(undefined, { sensitivity: "base" });
export function compareNames(a: string, b: string): number {
  return NAME_COLLATOR.compare(a, b);
}
```

This changes `list`'s comparator too, so it needs a decision row. The order does not change: by ECMA-402, `localeCompare` with these arguments is `new Intl.Collator(undefined, options).compare`. Optionally, in cut mode, `searchBlocks` could order the composed rows by the index of their hit in `chosen`, which drops sort 3.

### IN-07: `--limit` takes its value after `parseArgs` has removed the `--scope` pair, so the error can name a term as the limit's value

**File:** `extensions/pi-claude-marketplace/edge/handlers/plugin/search.ts:40-64` (`scanSearchTokens` reads `parsed.positional`); `extensions/pi-claude-marketplace/edge/args.ts:31-64`

**Issue:** The handler's comment says, "The token after `--limit` is its value whatever it looks like … so it is never a flag or a term." But `parseArgs` first takes `--scope <value>` out of the line. The scan then sees what is left, so the "next token" can be one that was not next on the typed line:

- `search --limit --scope user review` is refused with `Invalid --limit value: "review"`. The value it names is the user's term. The typed line's next token is `--scope`.
- `search review --limit --scope user 5` is accepted with limit 5 and scope user, although `--limit` is followed by `--scope` on the line.

The reverse order is refused: `search review --scope --limit 5` gives `Invalid --scope value: "--limit"`. So the two flags do not treat each other the same way.

**How verified:**

- `review-3b/pa.mjs`: `parseArgs` returns positional `["review","--limit","5"]` for the second line.
- `review-3b/handler.mjs` ran the real `makeSearchHandler` on the first line and printed `Invalid --limit value: "review". Must be a whole number, 1 or more.`

**Why it matters:** The error points at the wrong token, and a malformed line is accepted without a word. The impact is small: the user must put `--scope` right after `--limit`.

**Fix:** Pick one:

- Scan `--limit` over the raw token list, before `parseArgs` removes `--scope`.
- Have `parseArgs` keep a marker of each removed pair, so the scan can see the gap.

The simplest fix is to tokenize once (`tokenizeArgs`) and pass the original index of each positional. Then a `--limit` whose next raw token is `--scope` reports `Invalid --limit value: "--scope"`. Add the two lines above to the refusal table in `test/edge/handlers/plugin/search.test.ts`.

### IN-08: The last-wins scenario cannot tell "the last `--limit` counts" from "the smallest counts"

**File:** `features/plugin/search.feature:762-780`

**Issue:** The scenario runs `search review --limit 9 --limit 2` and expects the two-row cut. The last value (2) is also the smallest. An implementation that keeps the smallest limit, `Math.min(...)`, would pass. The scenario rules out only "first wins" and "largest wins". The unit case `review --limit 1 --limit 5` (`test/edge/handlers/plugin/search.test.ts:142`) does pin last over smallest, so the behavior is covered, though not by the scenario. The cucumber skill asks each scenario to fail under a plausible wrong implementation.

**How verified:** I read the scenario and the handler's `limitOf` (`search.ts:78-81`). The values 9 and 2 give the same result under "last" and "smallest".

**Fix:** Use three values, so that each wrong rule gives another cut. For example, `search review --limit 1 --limit 9 --limit 2` against 5 matches: "last" shows 2 rows, "first" and "smallest" show 1, and "largest" shows 5. Keep the expected two rows and `Plugin search: 5 matched, 3 not shown`.

---

_Reviewed (pass 2): 2026-12-14T23:52:52Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
