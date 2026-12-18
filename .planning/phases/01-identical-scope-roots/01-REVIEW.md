---
phase: 01-identical-scope-roots
reviewed: 2026-12-18T21:30:54Z
depth: standard
files_reviewed: 112
files_reviewed_list:
  - .fallowrc.json
  - AGENTS.md
  - README.es.md
  - README.md
  - docs/json-output.md
  - docs/output-catalog.md
  - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
  - extensions/pi-claude-marketplace/edge/command-invocation.ts
  - extensions/pi-claude-marketplace/edge/command-tool.ts
  - extensions/pi-claude-marketplace/edge/handlers/marketplace/info.ts
  - extensions/pi-claude-marketplace/edge/handlers/marketplace/list.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/autoapply.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/info.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/list.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/pending.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/search.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/shared.ts
  - extensions/pi-claude-marketplace/edge/handlers/tools.ts
  - extensions/pi-claude-marketplace/edge/register.ts
  - extensions/pi-claude-marketplace/edge/router.ts
  - extensions/pi-claude-marketplace/edge/scope-roots-gate.ts
  - extensions/pi-claude-marketplace/edge/skill-aliases.ts
  - extensions/pi-claude-marketplace/edge/skill-read.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/command-invocation.ts
  - extensions/pi-claude-marketplace/orchestrators/edge-deps.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/background-pass.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/info.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/list.ts
  - extensions/pi-claude-marketplace/orchestrators/mcp/agent-grants-step.ts
  - extensions/pi-claude-marketplace/orchestrators/mcp/builtin-registration-step.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/README.md
  - extensions/pi-claude-marketplace/orchestrators/reconcile/load.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/option-withhold.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts
  - extensions/pi-claude-marketplace/orchestrators/scope-roots.ts
  - extensions/pi-claude-marketplace/orchestrators/skill-invocation.ts
  - extensions/pi-claude-marketplace/orchestrators/typed-expansion.ts
  - extensions/pi-claude-marketplace/persistence/scope-roots.ts
  - extensions/pi-claude-marketplace/platform/directory-identity.ts
  - extensions/pi-claude-marketplace/shared/errors.ts
  - extensions/pi-claude-marketplace/shared/notification-dispatch.ts
  - extensions/pi-claude-marketplace/shared/notification-grammar.ts
  - extensions/pi-claude-marketplace/shared/notification-json.ts
  - extensions/pi-claude-marketplace/shared/notification-resolve.ts
  - extensions/pi-claude-marketplace/shared/notification-types.ts
  - extensions/pi-claude-marketplace/shared/notification-wire.ts
  - features/lib/pi-rpc.ts
  - features/lib/result-rows.ts
  - features/plugin/scope-roots.feature
  - features/plugin/shared-scope-roots-invocation.feature
  - features/plugin/shared-scope-roots-load.feature
  - features/plugin/shared-scope-roots.feature
  - features/step_definitions/model.steps.ts
  - features/step_definitions/scope-state.steps.ts
  - features/support/world.ts
  - schema/claude-plugin.schema.json
  - test/architecture/catalog-uat/catalog-contract.test.ts
  - test/architecture/catalog-uat/catalog-parser.test.ts
  - test/architecture/catalog-uat/catalog-parser.ts
  - test/architecture/catalog-uat/catalog-wire.test.ts
  - test/architecture/catalog-uat/fixture-maps.ts
  - test/architecture/catalog-uat/fixtures/scope-roots.ts
  - test/architecture/hooks-lifecycle.test.ts
  - test/architecture/json-output-docs.test.ts
  - test/architecture/pi-rpc-sandbox.test.ts
  - test/architecture/wire-schema.test.ts
  - test/bridges/hooks/event-router.test.ts
  - test/edge/command-invocation.test.ts
  - test/edge/command-tool.test.ts
  - test/edge/handlers/marketplace/info.test.ts
  - test/edge/handlers/marketplace/list.test.ts
  - test/edge/handlers/plugin/autoapply.test.ts
  - test/edge/handlers/plugin/info.test.ts
  - test/edge/handlers/plugin/list.test.ts
  - test/edge/handlers/plugin/pending.test.ts
  - test/edge/handlers/plugin/search.test.ts
  - test/edge/handlers/plugin/shared.test.ts
  - test/edge/handlers/tools.test.ts
  - test/edge/register.test.ts
  - test/edge/router.test.ts
  - test/edge/scope-roots-gate.test.ts
  - test/edge/skill-aliases.test.ts
  - test/edge/skill-read.test.ts
  - test/index.test.ts
  - test/integration/workflow-kind-inversion.test.ts
  - test/orchestrators/command-invocation.test.ts
  - test/orchestrators/edge-deps.test.ts
  - test/orchestrators/marketplace/background-pass.test.ts
  - test/orchestrators/marketplace/info.test.ts
  - test/orchestrators/marketplace/list.test.ts
  - test/orchestrators/mcp/agent-grants-step.test.ts
  - test/orchestrators/mcp/builtin-registration-step.test.ts
  - test/orchestrators/plugin/info.test.ts
  - test/orchestrators/reconcile/load.test.ts
  - test/orchestrators/reconcile/option-withhold.test.ts
  - test/orchestrators/reset/reset.test.ts
  - test/orchestrators/reset/sweep.test.ts
  - test/orchestrators/scope-roots.test.ts
  - test/orchestrators/skill-invocation.test.ts
  - test/orchestrators/typed-expansion.test.ts
  - test/persistence/scope-roots.test.ts
  - test/platform/directory-identity.test.ts
  - test/shared/errors.test.ts
  - test/shared/notification-dispatch.test.ts
  - test/shared/notification-grammar.test.ts
  - test/shared/notification-json.test.ts
  - test/shared/notification-resolve.test.ts
  - test/shared/notification-types.test.ts
  - test/shared/notification-wire.test.ts
findings:
  critical: 0
  warning: 3
  info: 6
  total: 9
  necessity: 2
status: issues_found
---

# Phase 1: Code Review Report

**Reviewed:** 2026-12-18T21:30:54Z
**Depth:** standard
**Files Reviewed:** 112
**Status:** issues_found

## Summary

I read every production source in scope in full or through its diff against `c9571828`, and traced the callers of the new modules (`platform/directory-identity.ts`, `persistence/scope-roots.ts`, `orchestrators/scope-roots.ts`, `edge/scope-roots-gate.ts`). I also read the harness changes (`features/lib/pi-rpc.ts`, `features/support/world.ts`, the step definitions) and spot-checked the feature files and unit tests for hermeticity and for assertions that check nothing.

The core design holds up. The identity check never uses a string prefix. It walks a missing leaf up to its nearest existing parent and uses `lstat` to tell a dangling link from an absent component. It treats every non-ENOENT errno as `uncertain`, and `exists` vs `missing` correctly reads as `different`. The edge gate denies by default, runs before the generation gate, and sends read-only routes a user-only view. Every writer that runs with no command (agent grants, the factory option hold-back, the background pass, autoapply at load, the load's MCP step) checks the relation before it writes. Each new await in a Pi lifecycle handler sits inside an existing try/catch or a `.then(ok, fail)`, so no throw escapes `resources_discover`, `session_start`, `input`, `tool_result`, or `before_agent_start` (NFR-2). The new unit tests either inject `relate` or `identify`, or use `createHermeticEnvironment` / `restoreEnvironmentAfter`. No test writes under the real `~/.pi/agent`. The only real-filesystem reads are `realpath` and `stat` calls on fake absolute paths such as `/workspace/.pi` and `/agent`, and both spellings reach the same result whatever exists on the machine.

Three defects remain:

- A relative `PI_CODING_AGENT_DIR` now blocks every write. Pi itself accepts that setting, and with distinct roots it worked before this phase.
- Reset rebuilds the project scope even after its own recheck has just found the roots shared.
- The hooks bridge's factory-time hydrate still processes the home project scope as a second label with no relation check. That is the one load path that can process a shared store twice.

The structural pre-pass was not provided, so this report has no fallow section.

## Warnings

### WR-01: A relative `PI_CODING_AGENT_DIR` makes every root relation `uncertain`, which refuses every write for distinct roots

**File:** `extensions/pi-claude-marketplace/persistence/scope-roots.ts:49-52`, `extensions/pi-claude-marketplace/platform/directory-identity.ts:84-87`
**Issue:** `scopeRootsRelation` passes `locationsFor("user", cwd).scopeRoot` straight to `directoryIdentity`. That value is `getAgentDir()`, and Pi's `getAgentDir()` (`node_modules/@earendil-works/pi-coding-agent/dist/config.js:517-523`) returns `PI_CODING_AGENT_DIR` with only tilde expansion. It is **not** resolved to an absolute path. Only the `--agent-dir` flag runs it through `path.resolve`. `directoryIdentity` returns `{ kind: "uncertain", reason: "not an absolute path" }` for any relative input. I reproduced this: with `PI_CODING_AGENT_DIR=agent-elsewhere` and a distinct project, `scopeRootsRelation(cwd)` returns `{"kind":"uncertain","reason":"user scope root: not an absolute path"}`.

The consequences:

- Every gated command refuses.
- Every load drops to the read-only user-only pass and warns.
- Autoapply, agent grants, the option hold-back, and the background update all stop.

The setting is valid for Pi, and the extension's own writes already resolve it against `process.cwd()` through Node's fs. So this breaks the phase's stated rule that distinct roots "keep working unchanged" (CONTEXT `<domain>`). The way out in the refusal text ("Point PI_CODING_AGENT_DIR at a folder outside this project's .pi folder, or start Pi from another folder") does not fix it either. Only making the value absolute does. RESEARCH line 225 called for `abs = path.resolve(p)` for exactly this reason, and the implementation left that step out.
**Fix:** Resolve the user root the way the fs writes resolve it, before identifying it:

```ts
const [user, project] = await Promise.all([
  identify(path.resolve(locationsFor("user", cwd).scopeRoot)),
  identify(path.resolve(locationsFor("project", cwd).scopeRoot)),
]);
```

`path.resolve` resolves against `process.cwd()`, which is the base that `writeFile` and `mkdir` use for the same relative string. Keep the `isAbsolute` check in `directoryIdentity` for direct callers. Add a `persistence/scope-roots.test.ts` case for a relative agent folder, both distinct and equal to `.pi` relative to `process.cwd()`.

### WR-02: Reset still rebuilds the project scope after the user sweep's recheck finds the roots shared

**File:** `extensions/pi-claude-marketplace/orchestrators/reset/reset.ts:297-317`, `extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts:161,216-221`
**Issue:** The ISO-05 recheck exists to stop a reset whose roots became one folder after the gate ran. `sweepThenRebuild` sweeps the project scope first, then the user scope. Take this sequence:

1. The project sweep's recheck passes and the project sweep removes its files.
2. The roots then become one folder, for example because `.pi` is replaced by a link to the agent folder.
3. The user sweep's recheck throws `ScopeRootsChangedError`, so `sweepForRebuild` returns `undefined` for `user`.

The project entry is still in `swept`. The `REBUILD_ORDER` loop (`["user", "project"]`) therefore calls `rebuildSwept(run, project)`, which runs `apply`'s step code. That code installs the project config's plugins into `<cwd>/.pi`, which is now the user scope's store. Those are the writes this phase exists to prevent, and the code runs them right after its own check proved the roots shared. The user row also says "nothing was changed" while that same reset run rewrites the shared store.
**Fix:** Treat a scope-roots refusal in any sweep as a refusal for the whole run, or recheck before each rebuild:

```ts
// in sweepThenRebuild, after the sweep loop
if ((await scopeRootsRelation(run.opts.cwd)).kind !== "distinct") {
  return; // the refused sweep already pushed its row; rebuild nothing
}
```

Or have `sweepForRebuild` report that it refused because of the roots (check the row's cause `instanceof ScopeRootsChangedError`), and skip every rebuild when any sweep did. Add a `reset.test.ts` case where the user sweep refuses with `ScopeRootsChangedError` after a project sweep, and assert that `rebuildScope` is never called.

### WR-03: The factory-time hooks hydrate processes the home project scope with no relation check, so a shared `~/.pi` store is hydrated, reaped, and swept twice at every load

**File:** `extensions/pi-claude-marketplace/bridges/hooks/event-router.ts:914-937,1647-1661`; `extensions/pi-claude-marketplace/index.ts:227-230`
**Issue:** `registerHooksBridge(pi, { cwd: homedir() })` runs `hydrateCacheFromDisk`, which loops over both `SCOPES`. It loads the project scope at `locationsFor("project", homedir())`, which is `~/.pi`, with no trust check and no scope-roots check. It then runs `reapOrphans` and `sweepHookOutput` for both labels.

When `PI_CODING_AGENT_DIR=~/.pi` (or a link to it), the user root and that project root are one folder. The load then reads the shared `state.json` twice, parses each `hooks.json` into the routing cache under both `user` and `project` keys, and runs the PID-table reap and the hook-output sweep on the same store twice. This happens even when the session's real cwd is elsewhere and the gate reads the roots as distinct. The phase hardened the event-time hydrate (`session_start` and `resources_discover` pass `projectLoads`), but this factory path was left as it was. CONTEXT accepts the factory-time maintenance "on the user label" only.

The duplicate `project` routing entries last until the bridge's `session_start` handler clears the `project\0` keys (`event-router.ts:1146-1157`). That handler returns early when `requireNotificationMode(ctx.mode)` throws (line 1694), and `prepareResources` skips its hydrate for the same reason. So in such a mode the duplicate routing keeps every hook of the shared store registered twice. The behavior is pre-existing, but it breaks ISO-04 ("cannot process one store twice") on a load path this phase claims to cover.
**Fix:** At factory time, hydrate the project label only when its root is distinct from the user root:

```ts
// hydrateCacheFromDisk: skip the project label when the store is shared
const projectDistinct = (await scopeRootsRelation(opts.cwd)).kind === "distinct";
for (const scope of SCOPES) {
  if (scope === "project" && !projectDistinct) continue;
  ...
}
```

Better still, drop the factory-time project hydrate entirely. The WR-01 comment at line 1135 already says it reads "the wrong project root", and `session_start` and `resources_discover` re-hydrate the project scope against the real cwd anyway.

## Info

### IN-01: Residual TOCTOU between the gate and the write is documented only in the planning record

**File:** `extensions/pi-claude-marketplace/edge/scope-roots-gate.ts:97-107`; `extensions/pi-claude-marketplace/orchestrators/marketplace/background-pass.ts:423-429`; `extensions/pi-claude-marketplace/index.ts:329`
**Issue:** Only the reset sweep rechecks the relation. Every other writer checks it once and can then run for minutes (clones, package installs) before writing:

- install, uninstall, and apply check it at the edge gate.
- the background pass checks it when it starts.
- an autoapply load checks it at the top of `resources_discover`.

RESEARCH lines 333 and 616 accept this as a residual risk, like `path-containment.ts`. Nothing in the source records it, though, so a later reader has no way to tell that the window is deliberate.
**Fix:** Add a short note naming the accepted window to the `scope-roots-gate.ts` header, next to its statement that the gate "takes no lock", and to the background-pass header.

### IN-02: `directoryIdentity` gives misleading `uncertain` reasons, and its header misdescribes a file at the leaf

**File:** `extensions/pi-claude-marketplace/platform/directory-identity.ts:11-13,29-35,50-56`
**Issue:**

- `resolveMissing` labels any `lstat` failure other than ENOENT (EACCES or ELOOP on the leaf, for example) as `"dangling link"`.
- `uncertain()` stringifies `failureCode(error)`, which is `false` for a non-errno error, so the reason reads `"false"`.
- The header says "a file where a folder should be" is `uncertain`. That holds only for a file that is a parent: a regular file at the leaf passes `realpath` and `stat` and returns `kind: "exists"`.

Every outcome stays fail-closed. Only the debug-log reason and the documentation are wrong.
**Fix:** Return `uncertain(error)` from the `lstat` rejection path when its code is not ENOENT, and keep `DANGLING_LINK` for the case where `lstat` succeeds. Use `String(error)` when `failureCode` is `false`. Either reword the header or add `isDirectory()` to the `exists` arm.

### IN-03: `formatRawSurface` picks the scope-roots kinds with a structural `"relation" in surface` test

**File:** `extensions/pi-claude-marketplace/shared/notification-grammar.ts:1562-1565`
**Issue:** Every other raw kind is dispatched by `switch (surface.kind)`. If a later raw surface gains a `relation` field, this check sends it silently to `scopeRootsSurfaceText`, and the compiler cannot see the mistake.
**Fix:** Add `case "scope-roots-shared": case "scope-roots-refused": return [scopeRootsSurfaceText(surface), RAW_SURFACE_SEVERITY[surface.kind]];` to the existing switch.

### IN-04: The gate and the list tools each have their own copy of the "probe threw, so read uncertain" catch

**File:** `extensions/pi-claude-marketplace/edge/scope-roots-gate.ts:68-78`; `extensions/pi-claude-marketplace/edge/handlers/tools.ts:212-223`
**Issue:** `relationOf` and `scopeRootsKindOf` do the same thing with the same debug line: catch a throw from `scopeRootsProbe`, log it, and return `"uncertain"`. `index.ts:102-108` has a third variant.
**Fix:** Export one `scopeRootsKindOrUncertain(cwd, probe)` from `orchestrators/scope-roots.ts` and call it from all three places.

### IN-05: Already-defended-elsewhere: four layers of catch around a probe whose base never throws

**File:** `extensions/pi-claude-marketplace/index.ts:102-108`; `extensions/pi-claude-marketplace/edge/scope-roots-gate.ts:68-78`; `extensions/pi-claude-marketplace/edge/handlers/tools.ts:212-223`; `extensions/pi-claude-marketplace/orchestrators/edge-deps.ts:195-198`
**Category:** necessity
**Issue:** `scopeRootsRelation` already catches every throw and returns `uncertain` (`persistence/scope-roots.ts:48-56`), and `directoryIdentity` never throws. `scopeRootsProbe` only adds a `hookDebugLog` call, so the outer catches can fire only if that call throws or a test injects a probe that throws. The CONTEXT "[Gate]" decision requires the fail-closed behavior, so the guard has a reason to exist. The extra layers are a matter of judgment, not proof.
**Fix:** Keep one fail-closed catch at the probe boundary in `orchestrators/scope-roots.ts`, and let the callers rely on it.

### IN-06: Generality without instantiation: `ScopeReadView` has one possible value

**File:** `extensions/pi-claude-marketplace/edge/router.ts:42-44`; `extensions/pi-claude-marketplace/edge/scope-roots-gate.ts:55`
**Category:** necessity
**Issue:** `ScopeReadView` is `{ readonly scope: "user" }`, and `USER_VIEW` is the only value ever built. Each handler then writes `view?.scope ?? parsed.scope`, which comes down to "user when a view is present". An optional fourth parameter threads that through `router.ts`, `shared.ts`, and seven handlers. Whether a boolean `readsUserScopeOnly` would be clearer is a judgment call, because the threading would stay the same.
**Fix:** None required. If the type is kept, note on it that it is a closed one-value view, so no one extends it to `project` without revisiting the gate's assumptions.

---

_Reviewed: 2026-12-18T21:30:54Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
