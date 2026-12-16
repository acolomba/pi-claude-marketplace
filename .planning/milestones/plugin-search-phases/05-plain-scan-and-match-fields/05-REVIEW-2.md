---
phase: 05-plain-scan-and-match-fields
reviewed: 2026-12-15T00:00:00Z
depth: deep
files_reviewed: 13
files_reviewed_list:
  - .planning/PROJECT.md
  - .planning/codebase/ARCHITECTURE.md
  - extensions/pi-claude-marketplace/domain/manifest.ts
  - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/search.ts
  - features/plugin/search.feature
  - test/architecture/partial-vocabulary-guard.test.ts
  - test/domain/manifest.test.ts
  - test/domain/plugin-resolver.test.ts
  - test/orchestrators/plugin/list-flow.test.ts
  - test/orchestrators/plugin/search.test.ts
findings:
  critical: 1
  warning: 2
  info: 0
  total: 3
  necessity: 0
status: issues_found
---

# Phase 5: Code Review Report (fix round 1)

**Reviewed:** 2026-12-15
**Depth:** deep
**Files Reviewed:** 13 (`git diff 04b3daba..96824c95`, plus the callers of the changed code)
**Status:** issues_found

## Summary

All probes ran on a copy of the tree at `96824c95`, made with `git archive` into
`/tmp/claude-1000/s/148827282301/scratchpad/p5review/tree`, under `scripts/isolated-pi-home.mjs`
and with a temp `HOME` and `PI_CODING_AGENT_DIR`. To check whether a test fails without its
fix, I swapped one source file in that copy back to its `04b3daba` version. Nothing in the
repository was changed.

**1. Is each finding fixed, and does its new test fail without the fix?**

- WR-02: fixed for the catalog. A bad display name now isolates only its own entry. With the
  `04b3daba` `manifest.ts`, 4 of the 6 new manifest tests fail: 42, `null`, no name, and good
  beside bad. The fifth new test, a bad display name plus invalid dependencies, also passes on
  the old code, because the old code already isolated invalid dependencies. That test guards
  against a regression but does not prove the fix. But the stub causes CR-01.
- WR-01: the count, the cut, and the rows now agree. With the `04b3daba` `search.ts`, 3 of the
  new unit tests fail, as the fix report says. But the fix made the false row that the review
  reported into the rule (WR-01 below).
- IN-01, IN-02, IN-03: fixed. The rank statements in D-PS-02 and D-PS-11 match `compareSearchHits`.
  I did not rerun the cucumber scenarios, to keep the load small. Reasoning from the code, the
  `zeta-deploy` scenario fails when a display name ranks as a description.

**2. `domain/manifest.ts`.** Isolation runs before `MARKETPLACE_VALIDATOR.Check`. The
comparison text is `JSON.stringify` of the raw parse and is taken before isolation, so a change
to a bad display name still counts as a catalog change. An entry with both defects keeps its
`dependencies`, so the resolver names `dependencies`. For an installed plugin whose entry is now
a stub:

- The `list` row stays `(installed)`, because no version means not upgradable.
- `info` shows the `unsupported source` block and keeps the install state.
- `apply` convergence skips the plugin, because the candidate is `unavailable`, so no move.
- `update` and import take the existing unsupported-source path.

The dependents index is the exception: it reads the plugin as declaring nothing (CR-01). The
2.1.322 claim is correct for the display name. In the bundled binary, `gUr` declares
`displayName:o().optional()`, and `Hf` runs `safeParse` on each entry, stubs a named failure, and
drops an unnamed one. It is false in the doc comment of `isolateInvalidEntries` (WR-02 below).

**3. `search.ts`.** With a limit, each status filter, `--scope`, and the orphan fold, both passes
build the same keys:

- The fold's candidates and rows both key on `"project"`.
- Under `--scope`, `candidateHits` drops the other scope, and the second selection returns an
  empty set for it.
- The rows that are composed but not chosen are same-name siblings. They sort at or after the
  cut, in catalog order in both passes.

The tally is the rows shown plus the rows left out. The one exception is the documented case of
a catalog that changes between the passes. On 5,000 distinct entries with a fake row source, the
first pass plus the cut is still fast, though slower than before (median ms, fixed vs
`04b3daba`):

| Search | Fixed | `04b3daba` |
| --- | --- | --- |
| `e` | 34.4 | 11.2 |
| `quartz relay` | 27.8 | 4.5 |
| `zzqxj` | 20.2 | 3.9 |

Not a finding, but measured: `bestHit` ranks every candidate of a key against every display
name under that key. So 5,000 entries that share one name and description take 15,485 ms,
against 6.4 ms before. This runs on Pi's event loop.

**4. PROJECT.md.** The D-PS-02 and D-PS-11 rank text holds for the code. D-PS-11's new clause on
two entries correctly describes what the code now does. But it contradicts the row's own first
sentence and the module header (WR-01).

Probes: `/tmp/claude-1000/s/148827282301/scratchpad/p5review/stub-deps.test.ts`,
`/tmp/claude-1000/s/148827282301/scratchpad/p5review/dup-real-2.test.ts`,
`/tmp/claude-1000/s/148827282301/scratchpad/p5review/other-field.test.ts`,
`/tmp/claude-1000/s/148827282301/scratchpad/p5review/speed.test.ts`.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: A display-name stub makes its installed plugin declare no dependencies, so `prune` removes a dependency the plugin still needs

**File:** `extensions/pi-claude-marketplace/domain/manifest.ts:74-93` (the stub drops `dependencies` and replaces `source`), read through `orchestrators/plugin/dependency-index.ts:311-338` and `orchestrators/plugin/dependency-declaration-read.ts:209-225,347`

**Issue:** The stub's `source` is `{ source: "unsupported" }`, so `resolvePluginRootFsOnly`
returns no root and the plugin's own `plugin.json` is never read. The stub has no
`dependencies` value, so the entry fallback parses `undefined` and reads as "declares nothing".
This breaks D-05-07: "A record with no usable answer is never read as 'declares nothing'".

Reproduced (`stub-deps.test.ts`):

- Setup: a path-source `app`, whose own `plugin.json` declares `helper`, and `helper`, installed
  with `provenance: "dependency"`.
- With `displayName: "App"`, the index is `{"app@mp":["helper@mp"]}`, and `pruneOrphans`
  removes `[]`.
- With `displayName: 42`, the index is `{"app@mp":[]}`, and `pruneOrphans` removes
  `["helper@mp"]`. `buildInstalledScopeDeclarationDetail` also gives `app@mp: []`.
- At `04b3daba`, the catalog failed and the walk failed closed (`ok: false`, `invalid
  manifest`).
- On `main`, the field was ignored and `helper` stayed held.

So `/claude:plugin prune` uninstalls `helper`. Several other paths read the same index, so they
see `app` as declaring nothing. I derived these from the code and did not run each one:

- `uninstall helper` no longer refuses with "needed by app" (`uninstall.ts:328`).
- `marketplace remove` and the enable/disable dependents checks read the same way.
- The update constraint gate reads the same way.

Upstream reads an installed plugin's own `plugin.json`, so a catalog stub does not drop its
dependencies there.

**Fix:** Never let an isolation stub answer as "declares nothing". In `readCatalogDeclarations`,
when `declared.entry.source` is the unsupported stub, read the installed copy as the delisted
branch does (`readInstalledCopy`), or fail closed:

```ts
const declared = lookupDeclaredPlugin(manifest, name);
const read =
  declared.kind === "absent" || isIsolatedStub(declared.entry)
    ? await readInstalledCopy(options, marketplace, name)
    : await readDependencyDeclaration({ ... });
```

Add a dependency-index test with `displayName: 42` and an own `plugin.json` that declares
`helper`, which expects `helper@mp` to stay held. Also add a prune scenario.

## Warnings

### WR-01: The WR-01 fix shows a plugin row that does not match the terms, and it lets that row push out a real match under `--limit`

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/search.ts:100-144` (`recordDisplayNames`, `bestHit`); the statements at `search.ts:1-3` and `.planning/PROJECT.md:2820` (D-PS-11, first sentence)

**Issue:** `bestHit` ranks every entry of a key with the best display name recorded under that
key. Entries of one name and one description therefore borrow each other's display names.

Reproduced through the real row source (`dup-real-2.test.ts`). Catalog: `deploy` v1.0.0
(`Deployer`, `Ships builds`), `deploy` v2.0.0 (`Review Deployer`, same description), and
`alpha` and `beta` (`code review`).

- `search review` shows `deploy … v1.0.0`, then `Plugin search: 4 matched`. The name, display
  name, and description of v1.0.0 do not hold `review`.
- `search review --limit 2` shows only the two `deploy` rows, then `4 matched, 2 not shown`. So
  the non-matching v1.0.0 row takes a place that `alpha` or `beta` should have.
- `search deployer` shows both rows, which is correct.

The module header says the list holds the plugins "whose name, display name, description, or
marketplace name holds every term". D-PS-11 says "A term matches when it is a substring of the
plugin's name, its display name …". Upstream's panel tests each entry's own `displayName`, so it
shows v2.0.0, `alpha`, and `beta`: 3 rows.

The fix records the new rule as an amendment to the maintainer-locked D-PS-11 ("Amended … after
the code review"). It was not a maintainer decision. The original finding asked for one row and
`1 matched`.

**Fix:** Give each composed row its own entry's display name. For example, carry `displayName`
on the composed row as an internal field that is removed before notify (backlog
DISPLAYNAME-01). Then `rankedRows` ranks each row by its own entry. A per-key queue is not
enough: under `--available` and the other file-based filters, the row source can leave out one
entry of a key, and the queue then pairs a row with the wrong display name. Otherwise, ask the
maintainer to approve the borrowed-display-name rule, and correct the module header and
D-PS-11's first sentence to match it.

### WR-02: The doc comment says every invalid entry is isolated as in Claude Code, but only two fields are

**File:** `extensions/pi-claude-marketplace/domain/manifest.ts:95-98`

**Issue:** The comment reads: "Isolates each invalid entry before validating the marketplace, so
one bad entry does not fail its catalog, as in Claude Code". Reproduced
(`other-field.test.ts`): a catalog with a good entry and one bad entry still throws
`marketplace.json schema invalid` for each of these bad entries:

- `description: 5`
- `version: 1`
- `defaultEnabled: "yes"`
- `name: 5`

Upstream `Hf` stubs any named entry that fails `safeParse`, and drops one with no name. Only
invalid `dependencies` and a `displayName` that is not text are isolated here.

**Fix:** Change the comment to name the two fields. For example: "Isolates an entry whose
`dependencies` do not parse or whose `displayName` is not text, as Claude Code does; an entry
invalid in any other field still fails its catalog." Or, to match upstream fully, isolate every
entry that fails `PLUGIN_ENTRY_VALIDATOR.Check`. That needs its own decision row, because it
changes which catalogs load.

---

_Reviewed: 2026-12-15_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: deep_
