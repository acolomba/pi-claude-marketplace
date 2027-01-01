# Notes for the plans that are not written yet

The planner of 05-18 to 05-21 built a trial of 05-20 and 05-21 and stopped before it wrote them. Read these notes with the outline.

## 05-18 and 05-19 against the outline

- `judgeEngines` has a module of its own, `orchestrators/plugin/engine-check.ts`. `update-row.ts` also exports `skippedCause`, and the record has the field `heldFor` beside `heldSha`.
- The scenario about a required dependency with no release that fits is in 05-18 now. 05-20 gives it earlier tags.
- When `apply` skips a move for its engines, the move of a plugin that depends on it waits for the next `apply`. Release nothing between these two plans.

## 05-20: decisions and signatures

- New `orchestrators/plugin/engine-release-search.ts`: `MAX_RELEASE_TRIES = 5`, `searchesReleases(run)`, `offersEarlierReleases(marketplace, { source, marketplaceSource })`, and `findEarlierRelease({ newest, tries, pick, take })`, which answers `{ found?, triesLeft }`.
- Changed shared symbol: `PassedOverRelease.version` is `string | undefined`, because Claude Code also searches when the newest release names no version. `passedOver` travels in `InstallLedgerOptions` and becomes the `engineNote` of 05-18. It is not on `CascadeMemberOutcome` or on the outcome of an update, so no messaging file changes.
- Also new: `belowRelease(version)`, `readReleaseDeclaration(pluginRoot, tagVersion)`, `rememberedCloneProbe()`, and `previewRelease(state, locations, opts)`. `recordedSourcePin` moves from `enable-disable.ts` to `orchestrators/plugin/shared.ts`.
- `resolveCascade` walks, judges the fresh plugins from the root down, and walks again after each choice, with five tries for each plugin over the whole run. A failed walk judges the plugins whose declarations caused it. A choice is dropped when the ranges around it change. Without `previewRelease` in its options it searches nothing.
- The trial counted a pre-release as a try. The plan excludes it before counting, per D-CPL5-06. A misfit, a shape error, and a tag whose `plugin.json` is unreadable or names another version are passed over, and each counts as a try. Any other error ends the search, and the refusal of the newest release stays.
- The switch for the background update belongs in task 1. Its run gets the origin `{ kind: "load", background: true }`, and `sharedCascadeOptions` adds `previewRelease` only when `searchesReleases(run)`. The outline's parameter of `beginPluginUpdateRun` would miss the dependencies that this pass installs.
- A dependency that is turned on again, or installed by its name while it is off, is written at its recorded commit. Otherwise the check of 05-18 refuses it after a fallback.

## 05-20: traps

- Four request tables in `features/plugin/github-transport.feature` (260, 293, 386, 432) change their order, already with task 1. The number of requests stays.
- With only the root judged, three scenarios still fail, so they belong to task 2: the two about a dependency that falls back, and the one that installs a disabled dependency by its name.
- Three scenarios of the outline pass since 05-18 (five highest, names a ref, failed tag listing). The plan must say how to see each one fail.
- `filledCommitCopy` loses its last user and goes away with its test. "runs every update through one silent load run" and "builds a dependency member's ledger options from its pin and directory range" change an expectation. `dependency-plan.test.ts` and `install-flow-dependency-ledger.test.ts` need type repairs.
- `docs/dependency-resolution.md` (96, 168) says that the tag read of a constrained dependency is the only network use added. That becomes wrong.
- 05-26 relies on `previewInstall` still throwing `EngineRangeError` for the newest release, and 05-22 on the exact title "Installing a plugin takes an earlier release of its dependency that fits".

## 05-21: decisions and traps

- `fromRelease(version, included)` gives the lower bound. An update needs a version above the recorded one, a `reinstall` also accepts the recorded one, and a record with no semver version stays. The option `releaseBounds` carries both bounds through `constraint-fold.ts` and `update-constraint-gate.ts` with no holder, so no sentence names them.
- `MaterializationPolicy` gets `newestOnly?: true`, and `updateMaterialization(run)` sets it for the background update. `UPDATE_MATERIALIZATION` loses its export, so `install-flow-planning.test.ts` and `install-flow-dependency-ledger.test.ts` change.
- Order in `preparePluginUpdate`: the range of the dependents, the held commit, the engines with the search, then `expectVersion` on the final offer. The `updateBlocked` of 05-19 for `engines mismatch` holds only where the policy searches tags.
- A release found inside a dependent's range reads "constrained to the combined range", because "already the highest version the combined range admits" is false there.
- `update-row.ts`, `reinstall.messaging.ts`, `types.ts`, and `background-pass.ts` need no change, although the outline lists them.
- When 05-21 changes the skip rows of `update`, compare the third parameter that 05-24 adds to `skippedCause`.

## Both

- `engine-range.feature` has 18 scenarios after 05-19, 26 after 05-20, and 31 after 05-21. Four are not in the outline, and each plan adds one to `background-update.feature`.
- Not checked: full direct coverage, `fallow dupes` over the update search, and the sentence on installed rows, which needs 05-13 and 05-18.
- Read in today's code but not run: when a dependency must move first, a plugin with submodules is cloned again without them. No plan repairs that.

## What 05-20 and 05-21 must fit

The planner of 05-22 and 05-23 wrote these plans without 05-20 and 05-21.

- 05-18 makes `noteCause(note)` with one argument, and 05-22 makes it variadic. If 05-21 needs two notes first, make it variadic there. Pass new notes as arguments, because `updatedRowFromOutcome` stands near the complexity limit (14 of 15 in a trial).
- `installPluginWithTransaction` has 20 of 20 branches. 05-20 can add none there.
- 05-22 relies on the search running in `resolveCascade` for every member, with its sentence on the member's row. It has a scenario for an optional dependency that gets an earlier release.
- 05-23 wraps the runner in `settling` of `createPluginUpdateOperations`. If 05-21 changes `settling`, `reinstall` and `convergePlugin` stay outside it.
- 05-25 assumes that an uninstall made by `apply` writes no config file. Compare this with 05-23, which was written later.
