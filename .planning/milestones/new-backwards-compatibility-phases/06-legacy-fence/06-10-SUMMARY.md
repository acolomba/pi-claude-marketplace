---
phase: 06-legacy-fence
plan: 10
subsystem: test-fixtures
tags: [RMV-06, fixtures, marketplace-record, lastSuccessfulManifest]
status: complete
requires:
  - "06-08 shared seed helpers that hold lastSuccessfulManifest"
provides:
  - "complete marketplace records in the plugin update family's eleven test files"
affects:
  - "06-18 schema flip (lastSuccessfulManifest becomes required)"
tech-stack:
  added: []
  patterns:
    - "a seed writes its catalog from one local string and saves that string as the record's baseline"
    - "a record that copies the valid-marketplace fixture saves that fixture's compact catalog (VALID_MARKETPLACE_BASELINE)"
key-files:
  created: []
  modified:
    - test/orchestrators/plugin/update-flow.test.ts
    - test/orchestrators/plugin/update-preflight.test.ts
    - test/orchestrators/plugin/update-constraint-gate.test.ts
    - test/orchestrators/plugin/materialize-latest.test.ts
    - test/orchestrators/plugin/operations.test.ts
    - test/orchestrators/plugin/shared.test.ts
    - test/orchestrators/plugin/dependency-bindings.test.ts
    - test/orchestrators/plugin/dependency-index.test.ts
    - test/orchestrators/plugin/dependency-move.test.ts
    - test/orchestrators/plugin/constraint-fold.test.ts
    - test/orchestrators/plugin/mcp-verdict-read.test.ts
decisions:
  - "A record that copies the valid-marketplace fixture saves the fixture's compact JSON, read once at module load with readFileSync into VALID_MARKETPLACE_BASELINE, rather than reading each copy back"
  - "operations.test.ts marketplaceOnlyState takes the catalog its two callers write as a new catalog parameter"
  - "The update-constraint-gate case that writes its own catalog over the spread stateOf record overrides the builder's empty-catalog value with that catalog"
metrics:
  duration: "~2.5 h (most of it commit hooks and check runs at high load from parallel executors)"
  completed: 2026-12-07
actuals:
  tokens: 1600
  tasks: 3
  commits: 3
plan_head_before: 5017031bb086816b39f017de1de543fe5ca82db2
plan_head_after: bd8af540120f822b871aab8dc9da5ba5fddd5a63
---

# Phase 6 Plan 10: Plugin update family records hold a saved baseline Summary

Every marketplace record that the eleven plugin update, preflight,
materialize, operations, shared, dependency, and MCP verdict read test files
build or write now holds `lastSuccessfulManifest` (RMV-06, decision 1). Under
the 06-18 flip, `tsc` reports no error in any of the eleven files, and all
1146 cases of the eleven files plus `update-swap.test.ts` pass.

## Starting values

Worked on base `5017031b` (HEAD was `5017031b`; `git merge-base HEAD 5017031b`
printed `5017031b`; no merge needed; clean worktree). Flip check at the base,
over the eleven files and `update-swap.test.ts` (1146 cases: 309 pass, 837
fail; 164 `tsc` errors tree-wide):

| File | `tsc` errors | failing cases | plan probe at `bb0b112d` |
|------|------|------|------|
| update-flow | 19 | 568 | 19 / 284 |
| update-swap | 0 | 72 | 0 / 356 |
| update-preflight | 1 | 97 | 1 / 97 |
| update-constraint-gate | 1 | 0 | 1 / 0 |
| materialize-latest | 1 | 29 | 1 / 29 |
| operations | 2 | 11 | 2 / 11 |
| shared | 1 | 26 | 1 / 26 |
| dependency-bindings | 1 | 4 | 1 / 4 |
| dependency-index | 1 | 0 | 1 / 0 |
| dependency-move | 1 | 30 | 1 / 30 |
| constraint-fold | 1 | 0 | 1 / 0 |
| mcp-verdict-read | 2 | 0 | 2 / 0 |

Every value matches the probe except the split between update-flow and
update-swap: 568 + 72 = 640 = 284 + 356. The failing-tests list attributes a
case to the file of the failing test, and the totals agree, so I read this as
a difference in how the probe grouped the failures, not a change. Every
failure was `saveState refused: ... must have required properties
lastSuccessfulManifest` or the matching load refusal; none failed for another
reason.

## Tasks

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | The plugin update cases and the swap cases they seed record a saved baseline | 98f52ef7 | update-flow.test.ts |
| 2 | The preflight, constraint gate, materialize, operations, and shared cases record a saved baseline | d41bbe0a | update-preflight, update-constraint-gate, materialize-latest, operations, shared |
| 3 | The dependency and MCP verdict read cases record a saved baseline | bd8af540 | dependency-bindings, dependency-index, dependency-move, constraint-fold, mcp-verdict-read |

Values, by the interfaces' rule:

- A builder or case that writes its catalog with `writeFile` hoists the
  `JSON.stringify(...)` into a `catalog` local (`otherCatalog`, `userCatalog`
  where a second catalog shares the scope), writes it, and saves it:
  `seedPathMarketplace`, the two `gp` entry-source seeds, the extra-plugins git
  seed, the three app/pathfoo/gitfoo dependency seeds, the `other-mp` and
  `mp-user` literals (update-flow); `seedUpdate` (update-preflight);
  `seedRecordedPlugin` (materialize-latest); `seedHooksDeclaringPlugin`,
  `seedWarmPinnedPlugin`, `seedOrphanForPrune` (operations); `seedDependency`
  (dependency-move); the held-lock retry case (update-constraint-gate).
- The eleven update-flow records that `cp` the valid-marketplace fixture into a
  marketplace clone (two of them inside raw `writeFileSync` state rewrites)
  save `VALID_MARKETPLACE_BASELINE`, the fixture's compact JSON.
- Records whose manifest path holds no catalog save
  `JSON.stringify({ name: <record name>, plugins: [] })`: `stateOf`
  (update-constraint-gate, constraint-fold), `makeMarketplaceRecord` (shared),
  `stateWith` (dependency-bindings), `marketplaceRecord` (dependency-index,
  whose manifests come from a seam), and `marketplaceFor` plus the UF-1 literal
  (mcp-verdict-read, "with no manifest file").

No case in these files runs `refreshRecord` (`marketplace update`, autoupdate,
or the background pass); the PUP-2 sync of a plugin update refreshes through
`refreshCloneBySwap` and never reads the field. So no value changes an
outcome, and every case keeps its subject, expectation, and title.

## Flip check

Each run copies the whole tracked tree, flips the field to `Type.String()`
(`grep -c` printed 1), symlinks `node_modules`, and removes the copy.

- **Task 1:** `tsc` 145 errors tree-wide (was 164), 0 in `update-flow.test.ts`.
  update-flow and update-swap: 660 cases, 660 pass, 0 fail.
- **Task 2:** `tsc` 139 errors tree-wide, 0 in the five files. The five files:
  347 cases, 347 pass, 0 fail.
- **Task 3:** `tsc` 133 errors tree-wide, 0 in any of the eleven files; the
  rest belong to files other plans own (for example
  `test/orchestrators/reconcile/dependency-verdict.test.ts`). All eleven files
  plus update-swap: 1146 cases, 1146 pass, 0 fail.

## Real-tree runs

- Task 1: update-flow + update-swap, 660/660; `npm run typecheck` exit 0;
  ESLint on the file exit 0; `npx fallow dupes` exit 0.
- Task 2: the five files, 347/347; typecheck, ESLint, fallow dupes exit 0.
- Task 3: the five files, 139/139; typecheck, ESLint, fallow dupes exit 0.
- Commit hooks: Task 1 and Task 3 passed first time. Task 2's first commit
  attempt failed only on the known flake `test/architecture/ssh-git-host.test.ts`
  "fails a reset, naming the pid, while a held probe still runs"; the file
  passed alone (44/44) and the retry committed.
- `npm run check` (one full run on `bd8af540`, load average 65 to 75 from
  the parallel executors): `check:static` passed (typecheck, lint,
  lint:workflows, fallow, format:check, test:corresponding, check:features).
  `test:unpaired` failed only on the same ssh-git-host flake (1067/1068). The
  remaining stages were then run by hand:
  - `test:unpaired`: passed.
  - `test:integration`: 226/227. The one failure was
    `test/integration/subagent-hook-ownership.test.ts` "a main load stops the
    waiting hook of a child whose Pi died and keeps a live sibling's"
    (`set_model did not finish within 30000 ms`), a load timeout in a file
    that imports none of the changed files. It passed alone (1/1) at load ~28.
  - `test:cucumber`: adapter profile 2576/2576 scenarios, builtin profile
    249/249 scenarios.
  - `test:coverage:direct:all`: passed (`coverage/direct.lcov`, 402 records).

## Left for the flip

None. No case in the eleven files pins the removed rule (a path record
without a baseline reports a change on every refresh), and none seeds a record
without the baseline on purpose.

## Stragglers

None.

## Deviations from Plan

None in behavior. Two counting notes:

- The starting split of failing cases between update-flow (568) and
  update-swap (72) differs from the probe (284 / 356); the totals agree (640).
- The plan's verify runs `npm run lint` per task; I ran ESLint on the task's
  files and left the whole-tree lint to the commit hook's `check:static`,
  which passed on every commit, and to the final `npm run check`.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- All eleven modified files exist; `git show --name-only --format= <commit> -- extensions`
  prints nothing for 98f52ef7, d41bbe0a, and bd8af540.
- 98f52ef7, d41bbe0a, and bd8af540 are ancestors of HEAD;
  `git rev-list --count 5017031b..bd8af540` prints 3.
