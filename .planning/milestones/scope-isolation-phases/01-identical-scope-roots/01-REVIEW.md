---
phase: 01-identical-scope-roots
reviewed: 2026-12-18T22:10:29Z
depth: standard
files_reviewed: 13
files_reviewed_list:
  - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts
  - extensions/pi-claude-marketplace/persistence/scope-roots.ts
  - features/lib/pi-rpc.ts
  - features/plugin/scope-roots.feature
  - features/step_definitions/scope-state.steps.ts
  - features/support/world.ts
  - test/architecture/pi-rpc-sandbox.test.ts
  - test/bridges/hooks/event-router.test.ts
  - test/orchestrators/reset/reset.test.ts
  - test/orchestrators/reset/sweep.test.ts
  - test/persistence/scope-roots.test.ts
findings:
  critical: 0
  warning: 0
  info: 8
  total: 8
  necessity: 2
status: issues_found
---

# Phase 1: Code Review Report (re-review, iteration 2)

**Reviewed:** 2026-12-18T22:10:29Z
**Depth:** standard
**Files Reviewed:** 13
**Status:** issues_found (Info only)

## Summary

This pass reviews the three fix commits since `672a7e6f` (`06cf3151`, `284a7769`, `f90be361`). I read the whole diff, the surrounding code of each changed function, and the callers of `sweepScope`, `scopeRootsRelation`, and `hydrateCacheFromDisk`. I also ran the five changed unit test files (`scope-roots`, `reset`, `sweep`, `event-router`, `pi-rpc-sandbox`), and all of them pass.

**WR-01: fixed.** `scopeRootsRelation` now runs `path.resolve` on both roots before it identifies them (`persistence/scope-roots.ts:55-56`).

- A relative `PI_CODING_AGENT_DIR` now resolves against `process.cwd()`, the same base that the extension's `fs` calls use for the relative paths that `locationsFor` builds with `path.join`.
- For an absolute root, `path.resolve` only normalizes lexically. That matches the paths the extension writes, because every derived path in `locationsFor` (`persistence/locations.ts:229-286`) goes through `path.join`, which also collapses `..` lexically. One case actually improves: a `..` after a linked component. Before, the check identified the physical folder, while the writes went to the lexical one.
- `skill-invocation.ts` and `command-invocation.ts` already compare staged paths with `path.resolve`, so classification still works for a relative agent folder.
- The harness change keeps the sandbox check sound. The child Pi starts with `cwd: sandbox.cwd`, the realpath that `resolveRpcSandbox` returned, and `keepSpelling` resolves the relative spelling against that same folder. `path.normalize` still refuses any `..` in the middle of a spelling, and a leading `..` from a realpath cannot pass through a link. The realpath of the nearest existing folder still has to be inside the temp directory and outside the repository.

**WR-02: fixed.** `sweepScope` returns `roots-changed` only from its catch, for a `ScopeRootsChangedError` (`sweep.ts:115-118`). `sweepThenRebuild` returns before `REBUILD_ORDER` when any sweep found the roots changed (`reset.ts:332-335`), so `rebuildScope` is never reached. `sweepScope` has one production caller, the composition in `index.ts:183`, and no caller treats the new non-`undefined` value as success. The `finally` resync in `createResetScopes` still runs, and `builtin-registration-step.ts:411` gates the project scope through `projectScopeLoads`, so the resync reads a shared store only once. The new `reset.test.ts` case shows that no rebuild runs.

**WR-03: fixed.** `hydrateCacheFromDisk` asks for the relation of `opts.cwd` (production: `homedir()`) and skips the project label unless the roots are `distinct` (`event-router.ts:918-924`). That skips the project load, the `reapOrphans`, and the `sweepHookOutput` for that label, because all three loop over `hydrated`. The default `scopeRootsRelation` never throws, so the new await at registration cannot break the factory. The ISO-04 session_start tests still tell the factory skip apart from the event-time skip: the factory hydrate runs with `cwd: projectRoot`, so a session_start that wrongly hydrated the project would still dispatch `project`.

No fix introduced a Critical or Warning issue. Two new Info items concern the edges of the fixes: a relative agent folder with a leading `..`, and the reset sweep loop going on after a roots-changed refusal. IN-01 to IN-06 are carried forward unchanged. None of their files changed in this range.

## Info

### IN-01: Residual TOCTOU between the gate and the write is documented only in the planning record

**File:** `extensions/pi-claude-marketplace/edge/scope-roots-gate.ts:97-107`; `extensions/pi-claude-marketplace/orchestrators/marketplace/background-pass.ts:423-429`; `extensions/pi-claude-marketplace/index.ts:329`
**Issue:** Only the reset sweep checks the relation again. Every other writer checks it once and can then run for minutes (clones, package installs) before it writes:

- install, uninstall, and apply check at the edge gate.
- the background pass checks when it starts.
- an autoapply load checks at the top of `resources_discover`.

RESEARCH accepts this window as a residual risk, like `path-containment.ts`. Nothing in the source records it, so a later reader cannot tell that the window is deliberate.
**Fix:** Add a short note that names the accepted window to the `scope-roots-gate.ts` header, next to "takes no lock", and to the background-pass header.

### IN-02: `directoryIdentity` gives misleading `uncertain` reasons, and its header misdescribes a file at the leaf

**File:** `extensions/pi-claude-marketplace/platform/directory-identity.ts:11-13,29-35,50-56`
**Issue:**

- `resolveMissing` labels every `lstat` failure other than ENOENT as `"dangling link"`.
- `uncertain()` stringifies `failureCode(error)`, which is `false` for a non-errno error, so the reason reads `"false"`.
- The header says that "a file where a folder should be" is `uncertain`. That holds only for a parent component: a regular file at the leaf returns `kind: "exists"`.

Every outcome stays fail-closed. Only the debug-log reason and the documentation are wrong.
**Fix:** Return `uncertain(error)` when the `lstat` rejection is not ENOENT, and use `String(error)` when `failureCode` is `false`. Either reword the header or add `isDirectory()` to the `exists` arm.

### IN-03: `formatRawSurface` picks the scope-roots kinds with a structural `"relation" in surface` test

**File:** `extensions/pi-claude-marketplace/shared/notification-grammar.ts:1562-1565`
**Issue:** Every other raw kind goes through `switch (surface.kind)`. If a later raw surface gains a `relation` field, this test silently sends it to `scopeRootsSurfaceText`, and the compiler does not catch it.
**Fix:** Add `case "scope-roots-shared": case "scope-roots-refused":` to the existing switch.

### IN-04: The gate and the list tools each have their own copy of the "probe threw, so read uncertain" catch

**File:** `extensions/pi-claude-marketplace/edge/scope-roots-gate.ts:68-78`; `extensions/pi-claude-marketplace/edge/handlers/tools.ts:212-223`; `extensions/pi-claude-marketplace/index.ts:102-108`
**Issue:** `relationOf`, `scopeRootsKindOf`, and `loadScopeRoots` do the same thing: each catches a throw from `scopeRootsProbe` and maps it to `uncertain`.
**Fix:** Export one `scopeRootsKindOrUncertain(cwd, probe)` from `orchestrators/scope-roots.ts` and call it from all three places.

### IN-05: Already-defended-elsewhere: four layers of catch around a probe whose base never throws

**File:** `extensions/pi-claude-marketplace/index.ts:102-108`; `extensions/pi-claude-marketplace/edge/scope-roots-gate.ts:68-78`; `extensions/pi-claude-marketplace/edge/handlers/tools.ts:212-223`; `extensions/pi-claude-marketplace/orchestrators/edge-deps.ts:195-198`
**Category:** necessity
**Issue:** `scopeRootsRelation` already catches every throw and returns `uncertain` (`persistence/scope-roots.ts:54-62`), and `directoryIdentity` never throws. The outer catches can fire only when `hookDebugLog` throws or a test injects a probe that throws. The CONTEXT "[Gate]" decision requires fail-closed behavior, so a guard has a reason to exist. The extra layers are a matter of judgment.
**Fix:** Keep one fail-closed catch at the probe boundary in `orchestrators/scope-roots.ts`.

### IN-06: Generality without instantiation: `ScopeReadView` has one possible value

**File:** `extensions/pi-claude-marketplace/edge/router.ts:42-44`; `extensions/pi-claude-marketplace/edge/scope-roots-gate.ts:55`
**Category:** necessity
**Issue:** `ScopeReadView` is `{ readonly scope: "user" }`, and `USER_VIEW` is the only value ever built. Each handler writes `view?.scope ?? parsed.scope`, which means "user when a view is present".
**Fix:** None required. If the type stays, note on it that it is a closed one-value view.

### IN-07: A relative agent folder with a leading `..` now passes the scope-roots gate, then fails inside install, and no backlog entry tracks it

**File:** `extensions/pi-claude-marketplace/persistence/scope-roots.ts:55-56`; `extensions/pi-claude-marketplace/shared/path-containment.ts:41`
**Issue:** Since WR-01, `PI_CODING_AGENT_DIR=../home/.pi/agent` resolves to an absolute folder and reads as `distinct`, so the gate lets writes through. `locationsFor` still builds every user path from the raw relative string with `path.join`, which keeps the leading `..`. So an install fails later with `pluginDataDir(...) contains forbidden lexical traversal`, the D-RUT-02 containment refusal. The fix report notes this. Before this phase, the same setting failed the same way. Before WR-01, the gate refused it with the scope-roots remedy. So this is not data loss. The install ledger fails clean. But the user now gets a containment error that does not name the variable as the cause.

The D-SI-01 row in PROJECT.md now says that "a relative `PI_CODING_AGENT_DIR` is resolved against the working folder first", which reads as full support. The fix report says that this case "needs its own backlog entry", but `.planning/BACKLOG.md` has none. The closest entry, line 5708, covers a different case: an agent folder nested in the extension root.
**Fix:** Add the backlog entry. A fix could have `locationsFor` take `path.resolve(getAgentDir())` for the user scope root, so that every derived path is absolute and holds no `..`. Before that changes, trace `locationsFor`'s callers, because the strings it returns appear in rows and in comparisons.

### IN-08: The reset sweep loop keeps sweeping after a sweep has refused with `roots-changed`

**File:** `extensions/pi-claude-marketplace/orchestrators/reset/reset.ts:318-335`
**Issue:** `sweepThenRebuild` sweeps every scope in `scopes` before it looks for `roots-changed`. When the project sweep refuses with `roots-changed`, the user sweep still runs:

- If the roots are still shared, its own recheck refuses too. The run then reports two failed rows for one cause.
- If the relation reads `distinct` between the two rechecks, the user sweep removes the user scope's files. A transient `uncertain`, or a link that is replaced and then put back, can cause that. Because WR-02's guard now skips every rebuild, nothing brings those files back. Before WR-02, the user scope would have been rebuilt.

The window is tiny, and the run reports the user rows as uninstalled, so this is not a Warning. Still, once the run knows the roots are shared, it has no reason to touch the next scope.
**Fix:** Stop the loop at the first `roots-changed`:

```ts
for (const scope of scopes) {
  const result = await sweepForRebuild(run, scope);
  if (result !== undefined) {
    swept.push(result);
    if (result.result.kind === "roots-changed") {
      break;
    }
  }
}
```

Add a `reset.test.ts` case where the project sweep returns `roots-changed`, and assert that the user sweep never runs.

---

_Reviewed: 2026-12-18T22:10:29Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
