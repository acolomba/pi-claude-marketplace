---
phase: 06-legacy-fence
plan: 02
subsystem: persistence
tags: [legacy-removal, state-io, fail-closed]
status: complete
requires: []
provides:
  - "normalizeStoredSource refuses a string marketplace source with `has missing or invalid source`"
affects:
  - extensions/pi-claude-marketplace/persistence/state-io.ts
tech-stack:
  added: []
  patterns: ["fail closed on a stored shape no current writer produces"]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/persistence/state-io.ts
    - test/persistence/state-io.test.ts
    - test/orchestrators/plugin/clone-cache.test.ts
    - test/orchestrators/reconcile/pending.test.ts
decisions:
  - "A string marketplace source in state.json falls to the existing object check and fails with `has missing or invalid source` (RMV-06); no new message was added."
  - "The ST-6 comment's first shape keeps its original wording (`revalidate via pathSource/githubSource`); only the string shape was removed from the list."
metrics:
  duration: "~85 min (most of it waiting on hooks and checks at load average 50-90)"
  completed: 2026-12-07
requirements: [RMV-06, RMV-08]
estimate:
  tokens: 50000
actuals:
  tokens: 4100
  tasks: 2
  commits: 1
plan_head_before: e676c9481e2120e2a73c763b76f60b5a0cedf4f1
plan_head_after: 8db28e31a7604fccced7ca04ba25d0897125efa3
---

# Phase 6 Plan 02: String marketplace sources fail closed Summary

`loadState` no longer classifies a string marketplace `source`. A string now fails the load with `state.json marketplace "<name>" has missing or invalid source`. The pre-hosted reading went with it: that reading turned a string URL ending in `.json` back into a git source. A stored `url` object still loads as the url source its kind names, and the D-76-02 github arm is unchanged.

Base: `e676c948` (contains the plan commit; no code had changed since the `bb0b112d` baselines).

## Commits

| Task | Commit | Message |
| ---- | ------ | ------- |
| 1 | 8db28e31 | fix(state): refuse a string marketplace source in state.json |
| 2 | none | verification only; no file changed |

## Starting values

Measured on `e676c948` before Task 1. All match the plan's `bb0b112d` values.

| Gate | HEAD value | Measured |
| ---- | ---------- | -------- |
| `revalidateStoredStringSource` in state-io.ts | 2 | 2 |
| `typeof src === "string"` in state-io.ts | 1 | 1 |
| `written before` in state-io.ts | 2 | 2 |
| `raw string` in state-io.ts | 1 | 1 |
| `has unclassifiable source` in state-io.ts + its test | 2 | 2 |
| `a legacy string` in state-io.test.ts | 3 | 3 |
| `saveMarketplace(..., GITHUB_REPO_URL);` | 10 | 10 |
| `saveMarketplace(..., marketplaceRoot);` | 7 | 7 |
| `source: "acme/tools"` in pending.test.ts | 2 | 2 |

After Task 1 every gate reads 0.

## What changed in state-io.ts

- Deleted `revalidateStoredStringSource` and the string branch at the top of `normalizeStoredSource`.
- Rewrote the doc of `revalidateStoredUrlSource`: the stored kind decides, so a url record whose path ends in `.json` stays the git source it names (D-PL5-04). The body did not change.
- `loadState`'s ST-6 comment now lists two storage shapes: the parsed source object, and the unknown-kind object kept verbatim (NFR-12).
- The `resolvedVersion` (GV-01) comment now ends at "Absent when no range selected a tag."

## Deleted tests

`test/persistence/state-io.test.ts`, the table of `normalizes ${name} through the public load path`:
- "a legacy string path as a path source" (deleted)
- "a legacy string URL whose path ends in .json as a URL source" (deleted)
- "a legacy string URL whose path ends in an uppercase .JSON as a URL source" (deleted)

The table of `rejects ${name} with the complete public error`:
- "an unclassifiable raw string" (replaced) by two rows that each expect `state.json marketplace "catalog" has missing or invalid source`:
  - "a string source that names nothing" (`"catalog"`)
  - "a string source that names a path" (`"./catalog"`)

## Converted fixtures

- `test/orchestrators/plugin/clone-cache.test.ts`: a new module constant `GITHUB_REPO_SOURCE = parsePluginSource(GITHUB_REPO_URL)`. The ten `saveMarketplace(locations, marketplaceRoot, GITHUB_REPO_URL)` calls now pass `GITHUB_REPO_SOURCE`, and the seven `saveMarketplace(locations, marketplaceRoot, marketplaceRoot)` calls now pass `parsePluginSource(marketplaceRoot)`. `parsePluginSource` was added to the existing `domain/source.ts` import. The `{ kind: "unknown", raw: "marketplace" }` call is unchanged.
- `test/orchestrators/reconcile/pending.test.ts`: `stateBytes` writes `source: parsePluginSource(source)`. The two inline records write `parsePluginSource("acme/tools")`. `configBytes` keeps the string. One import line was added.
- No case title, assertion, or expected row changed.

## Orphans

- The `ParsedSource` type import in `state-io.ts`: only the deleted function used it. `parsePluginSource` is still used by the url and hosted revalidation, so it stays.

## Stragglers

None. `npm run check` found no other fixture that writes a string marketplace source into a generation 4 `state.json`.

## Verification

- Task 1: the three test files pass (333/333). Direct coverage of `state-io.ts` exits 0 (100%). `npm run typecheck`, ESLint on the four files, `npx fallow dead-code`, and `npx fallow dupes` all exit 0. The commit hook (`check:commit`) passed.
- Task 2: `npm run check` ran once at load average 50 to 90. `check:static` and `test:unpaired` passed. `test:integration` had 226/227 passing. The failure was `subagent-hook-ownership.test.ts` "a main load stops the waiting hook of a child whose Pi died and keeps a live sibling's", which hit a `set_model did not finish within 30000 ms` timeout in `session.start("main")`, before any `state.json` exists. The `&&` chain then stopped, so I ran the remaining stages by hand:
  - Adapter cucumber: 2567/2571. The four failures were credentials.feature:280 (one 401 retry request missing), state-generation.feature:155 and :168 (Pi's "No models available" warning in place of the reload line), and async.feature:508 (hook start timeout). state-generation.feature:155 also failed the same way with the base `state-io.ts` checked out, so the failure is environmental. The file was restored afterwards.
  - Builtin cucumber: 249/249.
  - `test:coverage:direct:all`: exit 0.
  - When the load fell to about 35, all four scenarios passed together (4/4), and `subagent-hook-ownership.test.ts` passed alone (1/1).

## Deviations from Plan

None in the code. Process notes:
- `npm run check` did not exit 0 in one run. It failed only on load timeouts in files this plan does not touch. Following the shared instructions, I ran the remaining stages by hand and ran the failed cases again alone.
- The first by-hand builtin run left out the `node_modules/.bin` PATH prefix and failed with `spawn cucumber-js ENOENT`. The second run, with the prefix, passed.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-06-02 is mitigated: a string source fails closed before any other read of the record, and the reject table pins the message for a string that names a path and for one that names nothing.

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/persistence/state-io.ts (contains `has missing or invalid source`)
- FOUND: test/persistence/state-io.test.ts (contains `a string source`)
- FOUND: commit 8db28e31 on HEAD
