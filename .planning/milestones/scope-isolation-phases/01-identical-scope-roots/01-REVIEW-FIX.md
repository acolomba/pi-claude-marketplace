---
phase: 01-identical-scope-roots
fixed_at: 2026-12-18T22:05:01Z
review_path: .planning/phases/01-identical-scope-roots/01-REVIEW.md
iteration: 1
findings_in_scope: 3
fixed: 3
skipped: 0
status: all_fixed
---

# Phase 1: Code Review Fix Report

**Fixed at:** 2026-12-18T22:05:01Z
**Source review:** .planning/phases/01-identical-scope-roots/01-REVIEW.md
**Iteration:** 1

**Summary:**

- Findings in scope: 3 (fix scope `critical_warning`: WR-01, WR-02, WR-03)
- Fixed: 3
- Skipped: 0
- Out of scope, left in REVIEW.md: IN-01 to IN-06

## Fixed Issues

### WR-01: A relative `PI_CODING_AGENT_DIR` makes every root relation `uncertain`

**Files modified:** `extensions/pi-claude-marketplace/persistence/scope-roots.ts`, `test/persistence/scope-roots.test.ts`, `features/plugin/scope-roots.feature`, `features/step_definitions/scope-state.steps.ts`, `features/support/world.ts`, `features/lib/pi-rpc.ts`, `test/architecture/pi-rpc-sandbox.test.ts`, `.planning/PROJECT.md`, `.planning/codebase/ARCHITECTURE.md`
**Commit:** 06cf3151
**Applied fix:** `scopeRootsRelation` now runs each root through `path.resolve` before it identifies the root. A relative agent folder therefore names the folder that Pi's file calls reach. `directoryIdentity` still refuses a relative path when called directly. Tests added:

- Two unit cases: a relative agent folder outside `.pi` is `distinct`, and one spelled as this project's `.pi` is `shared`.
- One cucumber scenario: installing into the user scope runs while Pi's agent folder is the relative path `pi-agent`, inside the project and outside `.pi`.

All three fail without the fix. To support the scenario, the harness now accepts a relative agent-folder spelling and checks it against the folder Pi runs in. The sandbox architecture test was updated to match. The D-SI-01 row in PROJECT.md and the scope-roots paragraph in ARCHITECTURE.md no longer list a relative `PI_CODING_AGENT_DIR` as uncertain. Neither README mentions it.

**Pre-existing limitation, outside this fix:** a relative agent folder that climbs out with `..` (for example `../home/.pi/agent`) now passes the scope-roots gate. An install then still fails, with `pluginDataDir(...) contains forbidden lexical traversal` from the path-containment check. That is why the scenario uses a relative path with no `..`. It is a separate defect and needs its own backlog entry.

### WR-02: Reset still rebuilds the project scope after the user sweep's recheck finds the roots shared

**Files modified:** `extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts`, `extensions/pi-claude-marketplace/orchestrators/reset/reset.ts`, `test/orchestrators/reset/reset.test.ts`, `test/orchestrators/reset/sweep.test.ts`
**Commit:** 284a7769
**Applied fix:**

- When its recheck throws `ScopeRootsChangedError`, `sweepScope` now returns `{ kind: "roots-changed" }`. It still pushes the same row as before.
- If any sweep returns `roots-changed`, `sweepThenRebuild` rebuilds no scope. Each scope that was already swept reports what it removed, as uninstalled or removed rows.
- New reset test: the project sweeps, then the user sweep refuses. The test asserts that no rebuild runs and that the project's rows are reported. It fails without the fix.
- The sweep tests now expect `roots-changed` instead of `undefined`.

No cucumber scenario: the defect needs the roots to change between two sweeps of one command. No harness step can act inside that window, and nothing changes for a user outside it. **Status: fixed, requires human verification.** This is a logic change to the reset flow.

### WR-03: The factory-time hooks hydrate processes the home project scope with no relation check

**Files modified:** `extensions/pi-claude-marketplace/bridges/hooks/event-router.ts`, `test/bridges/hooks/event-router.test.ts`
**Commit:** f90be361
**Applied fix:**

- `hydrateCacheFromDisk` now asks `opts.scopeRootsRelation ?? scopeRootsRelation` for `opts.cwd`. This is the option the bridge already takes for its `session_start` hydrate, which comes from `persistence/`, so the bridge gains no orchestrator import.
- When the roots are not distinct, the hydrate skips the project label. A shared store is then hydrated, reaped, and swept once, as the user scope.
- I kept the factory-time project hydrate for distinct roots instead of removing it, which keeps the change small.

Tests:

- Two new cases: with a shared or uncertain relation, registration reads only the user scope's state. Both fail without the fix.
- Two existing ISO-04 tests were adjusted, because the relation is now asked at registration too: the expected list of asked folders, and the untrusted-project stub that refused every call.

No cucumber scenario: the duplicate routing lasts only until `session_start` clears the project keys. The duplicate reap and sweep produce no command result.

## Verification

All gates ran in the main checkout (`/home/acolomba/src/pi-claude-marketplace-scope-isolation`, branch `features/scope-isolation`), not in an isolated worktree. The orchestrator pinned that root, and the root-pin guard passed before each edit and each commit. The project's `workflow.use_worktrees` is `true`, but a worktree would have failed that pin.

- For each fix, I put back the pre-fix source and ran the new tests (and the new scenario for WR-01). They failed, and they passed again with the fix restored.
- Each commit's pre-commit hook passed: `check:commit`, which covers the static checks, the unpaired tests, and direct coverage of the staged pairs.
- After the last code commit I ran the full `npm run check` once in the main checkout. **Exit code 0.** That run includes `check:static`, `test:unpaired`, `test:integration`, both cucumber profiles (2711 adapter and 249 builtin scenarios, all passed), and `test:coverage:direct:all`.

---

_Fixed: 2026-12-18T22:05:01Z_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
