---
phase: 06-legacy-fence
plan: 18
subsystem: persistence
tags: [RMV-06, RMV-08, marketplace-record, lastSuccessfulManifest, marketplace-update]
status: complete
requires:
  - "06-08 to 06-16 fixtures: every current-generation marketplace record in the tests holds lastSuccessfulManifest"
provides:
  - "MARKETPLACE_RECORD_SCHEMA with a required lastSuccessfulManifest"
  - "refreshRecord that compares the refreshed catalog with the saved baseline only"
affects:
  - "any state.json whose marketplace record lacks the baseline now fails schema validation (earlier generations go through reset)"
tech-stack:
  added: []
  patterns:
    - "a required record field removes its fallback in the same commit, because lint forbids `??` on a value that cannot be undefined"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/persistence/state-io.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts
    - test/orchestrators/marketplace/update.test.ts
    - test/persistence/state-io.test.ts
decisions:
  - "The refusal case pins the runtime message `/marketplaces/catalog: must have required properties lastSuccessfulManifest`, read from the runtime before pinning; it names the missing property, which is the meaning the plan states"
  - "The commit is `refactor(marketplace)` without a `!` or a BREAKING CHANGE footer: no release shipped between the generation-4 change and this phase (CONTEXT), and no other commit of the phase uses one"
  - "The removed imports `getMarketplaceInfo` and `ExtensionContext` in update.test.ts were used only by the deleted legacy local baseline case"
metrics:
  duration: "~30 min"
  completed: 2026-12-07
actuals:
  tokens: 4800
  tasks: 2
  commits: 1
plan_head_before: 4f145ea1d64087fbd7f7c010334b97815fbb3fcf
plan_head_after: d5691781d656fe73389b0f7138ab02fbed05e0c8
---

# Phase 6 Plan 18: The saved catalog baseline is required Summary

`lastSuccessfulManifest` is now a required `Type.String()` in
`MARKETPLACE_RECORD_SCHEMA`, and `marketplace update` compares the refreshed
catalog with the saved baseline only: `manifestContentKey`, the on-disk
comparison for a git record without a baseline, and the rule that a path
record without one reports a change on every refresh are gone (RMV-06,
decision 1). The fallback's tests are deleted or converted (RMV-08), and
`npm run check` passes.

## Starting values

Worked on base `4f145ea1` (`git merge-base HEAD 4f145ea1` printed `4f145ea1`;
HEAD was the base, no merge needed). Gate counts on that base against the
plan's `bb0b112d` values:

| Gate | Plan HEAD (`bb0b112d`) | This base |
|------|------|------|
| `lastSuccessfulManifest: Type.Optional(Type.String())` in state-io.ts | 1 | 1 |
| `lastSuccessfulManifest: Type.String()` in state-io.ts | 0 | 0 |
| `manifestContentKey` in update.ts | 2 | 2 |
| `preKey === undefined` in update.ts | 1 | 1 |
| `text: string \| undefined` in update.ts | 1 | 1 |
| `isErrnoException` in update.ts | 2 | 2 |
| `legacy: true\|opts.legacy\|legacy?: boolean` in update.test.ts | 8 | 9 |
| `manifestContentKey` in update.test.ts | 1 | 1 |
| `baseline === undefined` in state-io.test.ts | 2 | 2 |

The one difference (9 against 8) is the fifth legacy case that 06-12 added,
"a legacy git record compares the re-clone against the catalog its checkout
holds"; it did not change the work, it is one more case to delete.

Cases left for the flip, from the `## Left for the flip` sections of
06-09 to 06-16: 06-09, 06-10, 06-11, 06-13, 06-14, and 06-15 left none; 06-12
left five cases in `test/orchestrators/marketplace/update.test.ts`; 06-16 left
the `undefined` row of the round-trip loop in `test/persistence/state-io.test.ts`.

All gates after the commit read 0, except `lastSuccessfulManifest: Type.String()`,
which reads 1.

## Task results

- Task 1 (tracer): commit `d5691781`. The two update and state-io test files
  pass (266 cases), `npm run typecheck`, `npm run lint`, and `npx fallow
  dead-code` exit 0, and `npm run test:coverage:direct` of update.ts and
  state-io.ts exits 0 (100%). The tracer re-run of the verify passed, so the
  plan continued to Task 2.
- Task 2: `npm run check` exited 0 on the tree with the commit (cucumber
  2576 and 249 scenarios, all passed). No file changed, so Task 2 has no commit.

## Deleted tests

`test/orchestrators/marketplace/update.test.ts`:

- Converted: "WR-02: corrupt pre-existing manifest routes to (failed), never a
  silent no-op (UAT Test-3 robustness fold-in)" (left by 06-12). It drops
  `legacy: true`, keeps its title, subject, and `(failed)` outcome, and its
  comment no longer says the corrupt pre-fetch manifest gives no comparison.
- Deleted: "a legacy git record whose manifest cannot be read fails the update
  instead of recovering" (06-12).
- Deleted: "a legacy git record with a corrupt on-disk manifest recovers once
  the re-clone repairs it" (06-12).
- Deleted: "a legacy git record compares the re-clone against the catalog its
  checkout holds" (06-12).
- Deleted: "a legacy local baseline is established once and survives a fresh
  state load" (06-12).
- The `legacy` option is gone from both seed builders (`seedGithubMarketplace`,
  `seedPathMarketplace`); every seeded record holds
  `opts.lastSuccessfulManifest ?? VALID_MANIFEST_JSON`.
- The comment of "ATTR-10 / MPA-02: path-source MALFORMED-JSON manifest
  renders `(failed) {unparseable}`, never `{network unreachable}`" now names
  the manifest read after the refresh.

`test/persistence/state-io.test.ts`:

- Deleted: "round-trips a marketplace with no comparison baseline" (left by
  06-16). The loop became the single case "round-trips a marketplace with a
  complete comparison baseline".
- Added: "rejects a marketplace record without a comparison baseline without
  changing stored bytes", in the shape of the non-string case. It expects
  `state.json at <path> failed schema validation: /marketplaces/catalog: must
  have required properties lastSuccessfulManifest` and unchanged stored bytes.

No case from the fixture plans changed outcome under the flip, so no case
needed an earlier catalog as its baseline.

## Writers

`git grep -n lastSuccessfulManifest -- extensions` plus the two whole-record
copies:

- `extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts:2057`:
  `lastSuccessfulManifest: comparisonJson` in the first record builder of
  `marketplace add`.
- `extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts:2159`:
  `lastSuccessfulManifest: comparisonJson` in the second record builder.
- `extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts:615`:
  `record.lastSuccessfulManifest = document.comparisonJson` in `refreshRecord`.
- `extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts:1183`:
  `setOwn(state.marketplaces, replaced, record)`, the add's restore of a whole
  record.
- `extensions/pi-claude-marketplace/orchestrators/plugin/carried-marketplace-adds.ts:72`:
  `structuredClone(kept.record)`, the carried-add clone of a whole record.

The readers left are the schema (`state-io.ts:426`) and `parseBaseline` in
`refreshRecord` (`update.ts:582`). `tsc` reports no error in a production
file under the required field, so every typed writer sets it.

## Orphans

None. `npx fallow dead-code` reports no issue after the removal;
`isErrnoException` keeps other users in `extensions/`, and
`InvalidMarketplaceManifestError` keeps its two other uses in update.ts.

## Stragglers

None. No case outside this plan's four files failed under the flip in
`npm run check`.

## Deviations from Plan

- The commit message file was written to the session scratchpad, as the shared
  executor rules direct, instead of the git directory.
- Two imports in update.test.ts (`getMarketplaceInfo`, the `ExtensionContext`
  type) were removed because only a deleted case used them (`tsc` reported
  them unused).

Otherwise the plan ran as written.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- `d5691781` is an ancestor of HEAD.
- The four modified files exist and hold the changes the gates check.
