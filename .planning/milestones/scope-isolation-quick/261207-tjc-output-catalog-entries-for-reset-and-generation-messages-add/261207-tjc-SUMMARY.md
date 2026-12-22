---
quick_id: 261207-tjc
phase: quick-261207-tjc
plan: 01
subsystem: docs/output-catalog, test/architecture/catalog-uat
tags: [catalog, reset, state-generation, docs, tests]
status: complete
requires: ["261207-tj7", "261207-tj9"]
provides:
  - "/claude:plugin reset catalog section (6 states)"
  - "state-generation-skipped catalog section (3 states)"
  - "state-generation-refused catalog section (3 states)"
  - "raw-surface catalog fixture member"
key-files:
  created:
    - test/architecture/catalog-uat/fixtures/plugin-reset.ts
    - test/architecture/catalog-uat/fixtures/state-generation.ts
  modified:
    - docs/output-catalog.md
    - test/architecture/catalog-uat/catalog-parser.ts
    - test/architecture/catalog-uat/catalog-parser.test.ts
    - test/architecture/catalog-uat/fixture-types.ts
    - test/architecture/catalog-uat/fixture-maps.ts
    - test/architecture/catalog-uat/catalog-contract.test.ts
    - test/architecture/catalog-uat/catalog-wire.test.ts
worktree: /home/acolomba/pi-claude-marketplace/.claude/worktrees/agent-a1ae7d68b71cb5f59
branch: worktree-agent-a1ae7d68b71cb5f59
base_commit: 4925bdf82d14ad52a60e6aef244b998dbc9943e3
plan_head_before: 4925bdf82d14ad52a60e6aef244b998dbc9943e3
plan_head_after: b81f6d35
actuals:
  tasks: 3
  commits: 3
completed: 2026-12-08
---

# Quick 261207-tjc: Output catalog entries for reset and generation messages

The output catalog now documents `/claude:plugin reset` (6 states) and the state-generation warning and refusal (3 states each). The catalog-uat contract test checks all 12 new states by bytes and severity, and the wire test checks each one as a schema-valid JSON payload under its own origin. The reset fixtures enter through `notifyScopeOutcomes(..., RESET_APPLIED_CONTEXT)`. The generation fixtures go through `notifyStateGenerationSkipped` and `notifyStateGenerationRefused`, using a new raw-surface fixture member.

## Worktree

- Path: /home/acolomba/pi-claude-marketplace/.claude/worktrees/agent-a1ae7d68b71cb5f59
- Branch: worktree-agent-a1ae7d68b71cb5f59
- Base commit (BASE): 4925bdf82d14ad52a60e6aef244b998dbc9943e3. It already contained 261207-tj7, tj8, tj9, and tjd, so no merge was needed.
- `git diff --stat 4925bdf8 -- extensions/` is empty: no production file changed.

## Commits

| Task | Commit   | Message                                                          |
| ---- | -------- | ---------------------------------------------------------------- |
| 1    | a7f9f4ac | docs(catalog): catalog a reset cascade and a generation warning  |
| 2    | 431dc41a | docs(catalog): catalog the other reset report states             |
| 3    | b81f6d35 | docs(catalog): catalog the state generation warning and refusal  |

The commit hook (`npm run check:commit`) passed on all three commits, and none used `--no-verify`. The known ssh-git-host flake did not occur.

## Measured counts

| After  | States | Sections | Modules | Presented sources | UTF-8 bytes |
| ------ | ------ | -------- | ------- | ----------------- | ----------- |
| before | 334    | 22       | 22      | 348               | 61,244      |
| Task 1 | 336    | 24       | 24      | 350               | 61,660      |
| Task 2 | 341    | 24       | 24      | 355               | 62,787      |
| Task 3 | 346    | 25       | 24      | 360               | 63,654      |

Every measurement matched the plan's expected counts.

## What changed

- `fixture-types.ts`: `pi` and `expectedSeverity` moved to a shared base. A new `RawSurfaceFixture` member has `message?: never`, a required `expectedSeverity`, `emit`, and a `present` hook that returns a `ResolvedRawSurface`. `CatalogFixture` is now the union of the three members.
- The `message` reads are narrowed without casts. `catalogMessage` now takes the message. `presentExample` uses an explicit `present === undefined` branch. In the JOUT-01 loop, the else branch narrows to the dispatch fixture. The JOUT-02 control narrows `seamFixture` on both `emit` and `message`.
- WIRE-05 "summary exactly when warning or error" now keeps only the presented sources that carry `envelope` (presentations). Before, it dropped only keys that started with `raw surface::`.
- `catalogOrigin` gives `state-generation-skipped` the load origin. `CATALOG_COMMANDS` maps `/claude:plugin reset` to `plugin reset` and `state-generation-refused` to `plugin install`.
- `CATALOG_SECTION_RE` now recognizes `state-generation-skipped` and `state-generation-refused`. The parser test "maps the four non-command catalog sections exactly" covers them.
- docs/output-catalog.md has these changes:
  - Three new sections, placed between `reconcile-applied-cascade` and `marketplace remove`.
  - The `(uninstalled)` row of the status token table now names reset's RST-07 rows and `reset --keep-data` (D-NBC-02).
  - "State lock failures" now names `reset` and points to `refused-lock-held`.
  - The intro line, the Out-of-band intro, and the `catalog-contract.test.ts` cross-reference now describe the two raw sections.

## Rendered blocks vs reference shapes

Each block was rendered by a throwaway script on the merged tree and pasted in. The script ran with `--import scripts/isolated-pi-home.mjs` and has been deleted. All blocks agree with the plan's reference shapes and with the matching cucumber scenarios. A few fixtures cover different inputs than those scenarios. The rendered bytes are still the right output for those inputs:

- `rebuilt-cascade` combines several scenarios: two scopes, a dependency row, and a removed marketplace with its uninstalled plugin. Its block is `Reset: 7 successes` followed by the reload trailer.
- `data-kept` reuses the rebuilt-cascade outcomes with `dataKept: true` on every plugin row. This matches the stamp in `reportedAccumulators`. So its block also has an `alpha` row in the user scope, beside the plan's expected rows. The rows read `{data kept}`, `{dependency installed, data kept}`, and `(uninstalled) {data kept}`, as the plan expected.

## States left out (needed a production change)

None.

## Pre-commit fixer changes to text blocks

None. In Task 2, mdformat re-padded only the status token table, which holds no catalog-state block. That change was accepted, and no text block changed.

## Deviations from Plan

None in behavior. One small difference: the `refused-lock-held` outcomes list the project `invalid-block` row before the user rows, in the order reset pushes them (the sweep refuses first, then the user scope rebuilds). The renderer sorts the blocks, so the output is the same either way.

## Gate

The verify commands passed after each task: the three catalog-uat tests and `npm run typecheck`. After Task 3, `npm run test:unpaired` also passed (exit 0). This item commits build inputs under `test/`, so `npm run check` must run once on the combined tree after the worktree merges. That gate is the orchestrator's, and it has not run yet.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: test/architecture/catalog-uat/fixtures/plugin-reset.ts
- FOUND: test/architecture/catalog-uat/fixtures/state-generation.ts
- FOUND commits: a7f9f4ac, 431dc41a, b81f6d35 (ancestors of HEAD)
