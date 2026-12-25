---
phase: 10-skill-frontmatter-hooks
plan: 03
subsystem: hooks
tags: [hooks, skills, routing, overlay, trust, idle-clock]
status: complete
requires: [10-01]
provides:
  - "`isClaudeHookEvent` over Claude Code 2.1.348's 35 hook event names (`domain/components/hooks/claude-hook-events.ts`); the table `CLAUDE_HOOK_EVENTS` stays private"
  - "`readSkillHooks` (`domain/skill-hooks.ts`) and `parseHooksConfigValue` (`domain/components/hooks.ts`)"
  - "`HookOrigin` with its skill arm `{ kind: \"skill\", skill, start, group, handler }`, `SkillHookShare` (`bridges/hooks/routing-state.ts`)"
  - "`HooksRuntime.skillHookShares` and `HooksRuntime.nextSkillHookStart` (`bridges/hooks/runtime.ts`)"
  - "`SkillHooksInput`, `SkillHooksStartOutcome`, `storeSkillHooks`, `skillHookOrigin`, `dropPluginSkillHooks`, `dropProjectSkillHooks` (`bridges/hooks/skill-hook-overlay.ts`)"
  - "`HooksRouting.startSkillHooks`; `removePluginConfigFromCache` also drops the plugin's skill shares (R2); the untrusted project hydrate drops every project-scope skill share"
affects: [10-05, 10-07, 10-09, 10-10, 10-11, 10-12, 10-13, 10-14]
tech-stack:
  added: []
  patterns:
    - "a second routing source beside the plugin cache: the skill shares, flattened after every plugin's own hooks, in start order"
    - "each share carries the identity of its start (a number from the runtime's counter), so a routed entry stays plain data"
key-files:
  created:
    - extensions/pi-claude-marketplace/domain/components/hooks/claude-hook-events.ts
    - extensions/pi-claude-marketplace/domain/skill-hooks.ts
    - extensions/pi-claude-marketplace/bridges/hooks/skill-hook-overlay.ts
    - test/domain/components/hooks/claude-hook-events.test.ts
    - test/domain/skill-hooks.test.ts
    - test/bridges/hooks/skill-hook-overlay.test.ts
  modified:
    - extensions/pi-claude-marketplace/domain/components/hooks.ts
    - extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts
    - extensions/pi-claude-marketplace/bridges/hooks/runtime.ts
    - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
    - test/bridges/hooks/routing-state.test.ts
    - test/bridges/hooks/runtime.test.ts
    - test/bridges/hooks/event-router.test.ts
    - test/orchestrators/import/execute.test.ts
key-decisions:
  - "D-RG10-03 applied: a skill's hooks route after every plugin's own hooks, in start order; SessionStart, SubagentStart, SubagentStop, and Notification, and every name outside Claude Code's 35 events, are removed before the parse"
  - "D-RG10-02 (R2) applied: `removePluginConfigFromCache` drops every skill share of the plugin, matched by the share's own fields; each of its five callers rebuilds after it"
  - "Orchestrator addition: a project hydrate in a project that Pi does not trust drops every project-scope skill share, as it drops the project's plugin configs"
  - "R20 and R21 applied: each registered start takes the next number of the runtime's start counter; every start that registers nothing removes the skill's earlier share, the trust refusal included"
requirements-completed: []  # FMRUN-06 stays open; nothing starts a skill's hooks until 10-05
coverage:
  - id: D1
    description: "A skill's runnable hooks route after the plugin's own hooks, each entry with the identity of its start; nothing else of the value routes"
    requirement: FMRUN-06
    verification:
      - kind: unit
        ref: "test/bridges/hooks/event-router.test.ts#D-RG10-03: routes a skill's hooks after every plugin's own hooks"
        status: pass
      - kind: unit
        ref: "test/domain/skill-hooks.test.ts"
        status: pass
      - kind: unit
        ref: "test/domain/components/hooks/claude-hook-events.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "A skill's Notification hook never reaches the bucket that the idle clock reads"
    requirement: FMRUN-06
    verification:
      - kind: unit
        ref: "test/bridges/hooks/event-router.test.ts#D-RG10-03: a skill's Notification hook never reaches the bucket that the idle clock reads"
        status: pass
    human_judgment: false
  - id: D3
    description: "A plugin's skill hooks leave with the plugin at the caller's rebuild (R2)"
    requirement: FMRUN-06
    verification:
      - kind: unit
        ref: "test/bridges/hooks/event-router.test.ts#D-RG10-02: removing a plugin's config drops its skill hooks from every bucket at the rebuild"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/skill-hook-overlay.test.ts#D-RG10-02: drops every skill share of the plugin, by the share's own fields"
        status: pass
    human_judgment: false
  - id: D4
    description: "Trust: a project-scope start in an untrusted project registers none, and an untrusted project hydrate drops every project-scope share"
    requirement: FMRUN-06
    verification:
      - kind: unit
        ref: "test/bridges/hooks/event-router.test.ts#D-RG10-03: a project hydrate whose trust answer is false keeps the user-scope skill hooks and drops the project-scope ones"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/event-router.test.ts#D-RG10-02: a project-scope start in a project that Pi does not trust leaves no hook of the skill in any bucket"
        status: pass
    human_judgment: false
duration: 35min
completed: 2026-12-20
actuals:
  tokens: 13864
  tasks: 2
  commits: 2
plan_head_before: b5afb1c3a5a6a262e23f7068615e61b024878c98
plan_head_after: 80179b00d0c09e77219ff29adfcfc758bccd8fc4
---

# Phase 10 Plan 03: Skill Hook Overlay Summary

**The hooks runtime now holds one share of hooks per started skill, read from the skill's raw `hooks` value with Claude Code's 35-event table and the real `if` compiler, routed after every plugin's own hooks with the identity of its start, kept out of the idle clock's Notification bucket, refused in an untrusted project, and dropped with its plugin (D-RG10-02, D-RG10-03, D-RG10-04). Nothing calls `startSkillHooks` yet, so no behavior that a user can see changes.**

## Performance

- **Duration:** about 35 min (two executors, one task each)
- **Started:** 2026-12-20T06:13:51Z (the plan's base commit)
- **Completed:** 2026-12-20T06:50Z
- **Tasks:** 2 of 2
- **Files:** 14 (6 created, 8 changed)

## Commits

| Task | Commit | Title |
|------|--------|-------|
| 1 | b9edeabb | feat(hooks): route a skill's hooks after its plugin's hooks |
| 2 | 80179b00 | feat(hooks): drop a plugin's skill hooks with the plugin |

Both commit hooks passed `npm run check:commit` on the first pass.

## Task 1: the overlay (b9edeabb)

Names and signatures as built:

- `domain/components/hooks/claude-hook-events.ts`: private `CLAUDE_HOOK_EVENTS: ReadonlySet<string>` (35 names, one per line as `  "Name",`); `export function isClaudeHookEvent(name: string): boolean` (a `Set.has`).
- `domain/components/hooks.ts`: `export function parseHooksConfigValue<P>(value: unknown, form: HooksValueForm, ctx: ResolveHookIfContext, compileIf: CompileIfCallback<P>, options: { skipIfMap?: boolean } = {}): HookConfigParseResult<P>`. `parseHooksConfig` calls it with `"standard-file"` after its JSON read. The schema-failure `hookDebugLog(checked.reason)` moved with the body, so `readSkillHooks` on a value that fails the schema writes that one debug line too.
- `domain/skill-hooks.ts`: `export function readSkillHooks<P>(value: unknown, ctx: ResolveHookIfContext, compileIf: CompileIfCallback<P>): HookConfigParseResult<P>`. A plain mapping keeps only the events that `isClaudeHookEvent` knows and that are not in the private `NEVER_RUN_FROM_A_SKILL` (SessionStart, SubagentStart, SubagentStop, Notification), built with `Object.fromEntries`. Any other value passes through, so the parser gives `": must be object"`. Then `parseHooksConfigValue(runnable, "inline", ctx, compileIf)`.
- `bridges/hooks/routing-state.ts`: `export type HookOrigin = { readonly kind: "plugin" } | { readonly kind: "skill"; readonly skill: string; readonly start: number; readonly group: number; readonly handler: number }`; `RoutingEntry.origin: HookOrigin`; `export const PLUGIN_HOOK_ORIGIN = Object.freeze({ kind: "plugin" as const }) satisfies HookOrigin` (its type stays `{ readonly kind: "plugin" }`); `export interface SkillHookShare extends CacheEntry { readonly skill: string; readonly start: number; readonly spent: ReadonlySet<string> }`, where `spent` holds `<event>|<group>|<handler>` slot keys over the parsed (partitioned) config. `RoutingStateOperations` picks `skillHookShares` and `nextSkillHookStart`.
- `bridges/hooks/runtime.ts`: `HooksRuntime.skillHookShares: Map<string, SkillHookShare>` (start order is the map's insertion order) and `HooksRuntime.nextSkillHookStart: () => number` (1, 2, 3 in each runtime). Both are created in `createHooksRuntime` beside `parsedConfigCache`; nothing is at module level (R22).
- `bridges/hooks/skill-hook-overlay.ts`: `SkillHooksInput { scope; marketplace; pluginId; skill; resolvedSource: AbsolutePluginRoot; options: ResolvedOptions; hooks: unknown; cwd: string; spent?: ReadonlySet<string> }` (all readonly); `SkillHooksStartOutcome = { kind: "registered"; handlers: number } | { kind: "none"; reason: string }`; `storeSkillHooks(routingState: Pick<RoutingStateOperations, "isProjectTrusted" | "skillHookShares" | "nextSkillHookStart">, input)`. Order: delete the skill's key first (every path, R21); a project scope that `isProjectTrusted(cwd)` refuses gives `none` "Pi does not trust the project"; then `readSkillHooks(input.hooks, { homedir: homedir(), cwd, projectRoot: cwd }, compileIfPredicate)`; a failed read gives `none` `hooks<reason>` (for example "hooks: must be object"); zero handlers gives `none` "no hook of the value runs from a skill"; else the share is set with `start: nextSkillHookStart()` and `spent: input.spent ?? new Set()`, and the outcome counts every parsed handler, spent ones included. The share key is private (`[scope, marketplace, pluginId, skill].join("\x00")`). `skillHookOrigin(share)` gives the function from `(group, handler)` to the skill origin.
- `bridges/hooks/event-router.ts`: a private `HookSource { originOf, spent }` and `PLUGIN_HOOK_SOURCE`; `pushGroupHandlers` skips a handler whose slot is in `source.spent` and sets `origin: source.originOf(group, handler)`. `rebuildRoutingTablesWith` flattens the plugin cache first, then each skill share in start order. `HooksRouting.startSkillHooks(input)` calls `storeSkillHooks`, then rebuilds on every outcome, and never calls `bumpEpoch`.

### Red run

- `claude-hook-events.test.ts`, `skill-hooks.test.ts`, `skill-hook-overlay.test.ts`: whole file failed, `ERR_MODULE_NOT_FOUND`.
- `runtime.test.ts`: `D-RG10-03: numbers the skill hook starts of one load from 1, and of a new load from 1 again`, `D-RG10-01: keeps the skill hook shares of one runtime out of another` (`firstRuntime.nextSkillHookStart is not a function`).
- `routing-state.test.ts`: `D-RG10-03: binds the skill hook shares and the start counter to the runtime`. `D-RG10-03: keeps the plugin origin a frozen plugin arm` passed at run time; its proof is the type-level line (guard 12).
- `event-router.test.ts` (`routing.startSkillHooks is not a function`): `D-RG10-03: routes a skill's hooks after every plugin's own hooks`; `D-RG10-03: a skill start advances no generation and leaves the plugin cache as it was`; `D-RG10-03: each registered start routes with its own start number, which a rebuild keeps`; `D-RG10-02: a project-scope start in a project that Pi does not trust leaves no hook of the skill in any bucket`; `D-RG10-02: a start with no runnable hook leaves no hook of the skill in any bucket`; `D-RG10-01: a skill start through one runtime routes nothing in another`; `D-RG10-03: routes no handler whose slot once spent, and the other handlers keep their slots`.

### Guard mutations

Each source was copied to `tmp/red-run/` first, mutated, tested, restored from the copy, and checked with `cmp -s` before the green run.

| # | Mutation | Cases that failed |
|---|----------|-------------------|
| 1 | `readSkillHooks` keeps the four never-run events | 5: the four per-event cases and the four-events-only case |
| 2 | `readSkillHooks` keeps names Claude Code does not know | 2: the NotAnEvent case and the `__proto__` case |
| 3 | `isClaudeHookEvent` as an object lookup | 4: `__proto__`, `toString`, `constructor`, `hasOwnProperty` |
| 4 | the delete moved after the trust check | 2: the overlay trust case and the event-router trust row (R21) |
| 5 | no trust gate | 1: the overlay trust case (T-10-05) |
| 6 | `start: 1` instead of the counter | 3: the second-start case, the rebuild-keeps-start case, the same-name-elsewhere case (R20) |
| 7 | no delete before the set | 4: both `none` rows, the trust case, the second-start order case |
| 8 | `startSkillHooks` rebuilds only on `registered` | 2: both event-router `none` rows (R21) |
| 9 | the skill loop before the plugin loop | 1: `routes a skill's hooks after every plugin's own hooks` |
| 10 | `spent` ignored | 1: the spent-slot case |
| 11 | `startSkillHooks` calls `bumpEpoch` | 1: the no-generation case |
| 12 | `PLUGIN_HOOK_ORIGIN: HookOrigin` | typecheck: `routing-state.test.ts` TS2322 (the type-level line) |
| 13 | the shares map at module level | 5: both R22 cases and three router cases that see a share left by another case |
| 14 | a non-mapping read as `{}` | 3: the list, string, and null rows |
| 15 | an empty read registers | 1: the no-runnable-hook overlay row |

A first try of mutation 9 (the plugin loop removed) hung the event-router file, whose tests wait on a hook with no timeout; that one test process was stopped and the file restored (`cmp` identical). Router mutations run with `--test-name-pattern 'D-RG10'`.

### Verify

The unit run of the seven files passed 579 of 579; `npm run test:coverage:direct` exited 0 for each of the seven tests and for `test/orchestrators/import/execute.test.ts`; `npm run typecheck`, `npm run lint`, and `npm run fallow` exited 0; the count gate read 35.

## Task 2: the idle clock's bucket and the R2 drop (80179b00)

- `bridges/hooks/skill-hook-overlay.ts`: `export function dropPluginSkillHooks(runtime: Pick<HooksRuntime, "skillHookShares">, scope: Scope, marketplace: string, pluginId: string): void` deletes each share whose own `scope`, `marketplace`, and `pluginId` match; it never reads the map key's text. `export function dropProjectSkillHooks(runtime: Pick<HooksRuntime, "skillHookShares">): void` calls `dropPluginSkillHooks` for each share whose `scope` is `project`.
- `bridges/hooks/event-router.ts`: `removePluginConfigFromCache` calls `dropPluginSkillHooks(runtime, scope, marketplace, pluginId)` after it deletes the plugin config, with a doc comment for R2. `hydrateProjectScopeForCwdWith` calls `dropProjectSkillHooks(routingState)` in its `!projectTrusted` branch, where it already drops the project's plugin configs (the orchestrator's addition; see Deviations).

### The two safety proofs

1. **A skill's Notification hook never reaches the idle clock's bucket.** `idle-notification.ts` reads `getRoutingBucket("Notification")` when the clock arms (`armsOn`) and when it fires. The case `D-RG10-03: a skill's Notification hook never reaches the bucket that the idle clock reads` starts a skill whose value holds Notification, SessionStart, SubagentStart, SubagentStop, and PreToolUse groups through `startSkillHooks` and the rebuild, then reads the Notification bucket (empty) and every routed entry (only the PreToolUse hook). It fails when the reader lets Notification through (guard M6 below), the only place where the event could enter a share.
2. **R2: a plugin's skill hooks leave with the plugin.** `removePluginConfigFromCache` drops the shares; the case `D-RG10-02: removing a plugin's config drops its skill hooks from every bucket at the rebuild` pins it with a plugin that has its own hooks and two skills, beside a share of another plugin and of the same plugin name in another marketplace. The five callers, each of which rebuilds after the call, and the tests that pin each call:

| Caller | Path | Test that pins the call and the rebuild |
|--------|------|-----------------------------------------|
| `install-disable-cascade.ts:201` (`dropRoutesAfterSave`) | an install that leaves the plugin disabled | `test/orchestrators/plugin/install-disable-cascade.test.ts` "drops cached hooks before rebuilding routes after the saved disable" (strict mock, call order) |
| `uninstall.ts:1188` (`dropCachedHooks`) | uninstall, prune, `apply`'s uninstall step | `test/orchestrators/plugin/uninstall.test.ts` "WR-03: uninstallPlugin clears the plugin's routing-table entries without /reload" (real routing); `test/architecture/hooks-lifecycle.test.ts` "WR-03 Block B" |
| `enable-disable.ts:1985` (`dropCachedHooks`) | disable, `apply`'s disable and dependency-disable steps | `test/orchestrators/plugin/enable-disable.test.ts` "orchestrated partial disable folds a removed hook after MCP cleanup fails" (real routing) and "a clean disable remains successful when the hooks cache rebuild throws" |
| `update-swap.ts:1029` (`refreshHooksCacheAfterUpdate`) | update, reinstall, `apply`'s catalog moves | `test/orchestrators/plugin/update-swap.test.ts` "HSRC-05: a swap to a version that declares no hooks drops the plugin's routing entries" (real routing); `test/orchestrators/plugin/reinstall-flow.test.ts` "WR-03: reinstallPlugin round-trips the plugin's routing-table entries without /reload"; `test/architecture/hooks-lifecycle.test.ts` "WR-03 Block D" |
| `reset/reset.ts:192` (`dropRoutes`) | `/claude:plugin reset` | `test/orchestrators/reset/reset.test.ts` "a swept plugin and marketplace leave the routing and completion caches before the first resync" |

No caller test holds a real skill share, because nothing starts one until 10-05: each caller's test pins its call and its rebuild, and the router case pins that the call drops the shares. The update path runs the drop only when every phase of the swap succeeded; a swap that fails keeps the old version's record and its old hooks, plugin and skill alike.

A path that leaves a plugin's hooks routed after its plugin is gone, found while checking the callers: see Issues Encountered.

### Red run

- `skill-hook-overlay.test.ts`: whole file failed, `SyntaxError: The requested module '.../skill-hook-overlay.ts' does not provide an export named 'dropPluginSkillHooks'`.
- `event-router.test.ts`: `D-RG10-02: removing a plugin's config drops its skill hooks from every bucket at the rebuild`; `D-RG10-03: a project hydrate whose trust answer is false keeps the user-scope skill hooks and drops the project-scope ones`.
- Passed before the change, as expected, because the code they pin already held: `D-RG10-03: a skill's Notification hook never reaches the bucket that the idle clock reads` (Task 1's reader), `D-RG10-03: the load's hydration rebuild routes the skill hooks again`, and the trusted-hydrate row. Each of them fails under a guard mutation below.

### Guard mutations

Same procedure (copy to `tmp/red-run/`, mutate, run the `D-RG10` cases of the two files, restore, `cmp -s`).

| # | Mutation | Cases that failed |
|---|----------|-------------------|
| M1 | `removePluginConfigFromCache` without the drop | the router R2 case |
| M2 | `dropPluginSkillHooks` ignores the marketplace | the overlay drop case, the router R2 case |
| M3 | `dropPluginSkillHooks` matches the key's text | the overlay drop case, the overlay project-drop case |
| M4 | the untrusted hydrate without `dropProjectSkillHooks` | the router untrusted-hydrate row |
| M5 | `dropProjectSkillHooks` before the trust check (every hydrate) | the router trusted-hydrate row |
| M6 | `readSkillHooks` lets Notification through | the router Notification case, the overlay Notification-only `none` row |
| M7 | `dropProjectSkillHooks` drops every share | the overlay project-drop case, the router untrusted-hydrate row |
| M8 | `hydrateCacheFromDisk` clears the shares | `the load's hydration rebuild routes the skill hooks again` |

### Verify

`node --import "$PWD/scripts/isolated-pi-home.mjs" --test` over `skill-hook-overlay.test.ts`, `event-router.test.ts`, and `idle-notification.test.ts` passed 444 of 444; `npm run test:coverage:direct` exited 0 for both pairs (100%); `npm run typecheck`, `npm run lint`, and `npm run fallow` exited 0.

## Deviations from Plan

1. **[Rule 3 - Blocking] `test/orchestrators/import/execute.test.ts`** (Task 1, b9edeabb): its helper `completionCacheFor(hooksRouting: HooksRouting)` received an `InstallHooksRouting` (a `Pick` without `startSkillHooks`), which no longer fits `HooksRouting`. The helper and its WeakMap key now use `TestImportOptions["hooksRouting"]`. Type-only; no case changed.
2. **[Plan detail] The flatten's new parameter** (Task 1) is `source: HookSource` (`{ originOf, spent }`), not a bare `originOf` (questionable 10.26).
3. **[fallow] `CLAUDE_HOOK_EVENTS` is not exported** (Task 1): no production module reads it (questionable 10.25).
4. **[Comment policy] The header of `claude-hook-events.ts`** names Claude Code 2.1.348 (the pin) but not the read date: the typescript-style comment rule forbids the date of a verification.
5. **[Reason form] A parse failure reads `hooks: must be object`** in `storeSkillHooks` (the value's name in front, the inline-value form of HSRC-02); `readSkillHooks` itself returns the bare `: must be object`.
6. **[Orchestrator addition - fail closed] The untrusted project hydrate drops every project-scope skill share** (Task 2, 80179b00). The hydrate already dropped the project's plugin configs when Pi does not trust the project, but left the project's skill shares. No path is known that leaves one behind today (a new trust answer reaches the hydrate only at a load, which builds a new runtime), but a limit must fail closed. The drop is `dropProjectSkillHooks`, which calls `dropPluginSkillHooks` for each project-scope share, matched by the share's own fields; a trusted hydrate keeps the shares. Cases: the overlay project-drop case and both hydrate rows; guards M4, M5, M7.
7. **[Plan detail] `dropProjectSkillHooks` is a new export** (Task 2) that the plan did not name; `event-router.ts` reads it, so fallow keeps it (questionable 10.28).

**Total deviations:** 7 (1 blocking type fix, 1 orchestrator addition, 5 plan details). **Impact:** no scope creep beyond the fail-closed trust drop that the orchestrator asked for.

## Issues Encountered

- **`marketplace remove` leaves a removed plugin's hooks routed until `/reload`.** `orchestrators/marketplace/remove.ts` unstages each plugin of the marketplace through `cascadePluginsInPlace` and `cascadeUnstagePlugin`, but it takes no hooks routing and never calls `removePluginConfigFromCache` or `rebuildRoutingTables`. The same holds for `apply`'s marketplace-remove step, which calls `removeMarketplace`. So the plugin's own hooks keep running in the session after the remove, and, once 10-05 starts skill hooks, so will its skill hook shares. This predates the phase and is outside this plan's files; I did not change it. It is the one path found on which a skill's hook could stay registered after its plugin was uninstalled. It wants a decision before 10-05 lands: give `removeMarketplace` the hooks routing and drop each unstaged plugin's routes (as `reset` does), or accept the `/reload` hint as the remedy.
- `gsd-tools check evaluation-scope --plan 10-03 --commits-only` finds no commit, because this project's commit titles name no plan (by its commit rule); the two commits were checked with `git merge-base --is-ancestor` instead.

## Known Stubs

None. Nothing calls `startSkillHooks` until 10-05, as the plan says.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-10-05 (trust refusal), T-10-06 (`Set` lookup, `Object.fromEntries`, the `__proto__` case), T-10-07 (no skill Notification hook in the idle clock's bucket), and T-10-08 (the R2 drop) are pinned by the cases and guards above. The orchestrator's untrusted-hydrate drop strengthens T-10-05's boundary and opens no new surface. The `marketplace remove` gap under Issues Encountered sits outside T-10-08's component (`removePluginConfigFromCache` and its callers) and predates this plan.

## Questionable decisions

Appended to `tmp/runtime-gaps-questionable-decisions.md` as 10.22 to 10.30:

- 10.22 The hooks bridge reads the raw value with the real `if` compiler, not the starter.
- 10.23 Every `none` answer, the trust refusal included, ends the skill's earlier start (R21).
- 10.24 A start's identity is a number from a runtime counter, not a symbol (R20).
- 10.25 `CLAUDE_HOOK_EVENTS` is not exported (fallow); its test checks each name through `isClaudeHookEvent`.
- 10.26 The flatten takes one `HookSource` parameter `{ originOf, spent }`.
- 10.27 The `none` reasons, and a registered start counts every parsed handler, spent ones included.
- 10.28 The untrusted hydrate's drop is a new export, `dropProjectSkillHooks`, that calls `dropPluginSkillHooks` per project share.
- 10.29 Only an untrusted project hydrate drops the project's skill shares; a trusted one keeps them.
- 10.30 The `marketplace remove` gap is reported, not fixed in this plan.

## What the next plans must know

- 10-05 calls `HooksRouting.startSkillHooks(input)` with a `SkillHooksInput` and writes the one debug line of a `none` outcome; the reasons are listed under Task 1.
- 10-09 widens the `Pick` of `dropPluginSkillHooks` with its change listener; the call site in `removePluginConfigFromCache` passes `runtime`, and the one in the hydrate passes `routingState` (through `dropProjectSkillHooks`), which has the same `skillHookShares` map.
- Router test helpers in `test/bridges/hooks/event-router.test.ts`: `skillStart(overrides)` and `routedHooks(runtime)`, after `names the plugin as the origin of each flattened hook (D-RG10-03)`. A router mutation that stops plugin routing makes other cases of that file wait with no timeout: run mutations with `--test-name-pattern 'D-RG10'`.
- The `marketplace remove` gap (Issues Encountered) needs a decision before a skill start ships.

## Self-Check: PASSED

- Created files exist: `claude-hook-events.ts`, `skill-hooks.ts`, `skill-hook-overlay.ts`, and their three tests.
- Commits b9edeabb and 80179b00 are ancestors of HEAD.
- Acceptance criteria of both tasks: re-checked (count gate 35, `parseHooksConfig` calls `parseHooksConfigValue(parsed, "standard-file", ...)`, `PLUGIN_HOOK_ORIGIN` declared with `satisfies HookOrigin`, the cases named above pass, direct coverage 100%, fallow exit 0).

## Follow-up fix: marketplace remove drops hooks at once (R24)

Commit c1653f9b (`fix(hooks): drop a removed marketplace's plugin hooks at once`), after the plan closed, under ruling R24.

### What changed

- `removeMarketplace` (`orchestrators/marketplace/remove.ts`) takes a required `hooksRouting: Pick<HooksRouting, "rebuildRoutingTables" | "removePluginConfigFromCache">`, typed from `bridges/hooks/index.ts` (no plugin ledger import, so the BLOCK C `MARKETPLACE_LEDGERS` zone holds; `remove.ts` stays outside `NETWORK_SEAMS`). The cascade loop records each plugin whose hooks slot ran (`outcome.dropped.hooks` not empty). After the state lock, in a `finally` that covers every exit, `dropRemovedHooks` calls `removePluginConfigFromCache` for each such plugin, then `rebuildRoutingTables` once. A remove that took no hooks config rebuilds nothing. A routing throw is caught with one debug line (NFR-2).
- Callers traced: the edge handler `makeRemoveHandler(deps, hooksRouting)` (wired in `edge/register.ts`) and `apply`'s `applyMarketplaceRemoves` (passes `opts.hooksRouting`). `reset` keeps its own sweep and drop; the import flow does not call `removeMarketplace`.
- Scenario `Removing a marketplace stops the hooks of its plugins at once`, at the end of `features/hook/lifecycle.feature` (line 113). The feature description now also names the marketplace remove (same three lines, so no line citation moved; no `docs/` or `PROJECT.md` cites this file by line).
- Unit cases in `test/orchestrators/marketplace/remove.test.ts` (`D-RG10-02:` titles): every unstaged plugin's routes dropped, then one rebuild; a marketplace with no installed plugin changes no route; a failed unstage drops the routes of the plugins whose hooks config left and keeps the others; a failed state save still drops the routes; a routing failure leaves the outcome as it was. The other callers' tests (edge handler, two architecture tests, one integration test) pass a routing.
- No `docs/` page says that hooks stop at a reload after a marketplace remove, so no docs text changed.

### Red record

On HEAD 6e974b82, the new scenario failed at `Then the hooks record no runs`: the removed plugin's `guard` hook recorded a PreToolUse run on `echo after-remove`, in the same session, after the remove. Every earlier step passed (the hook ran before the remove; the remove reported `demo` uninstalled; the model's second turn ran its bash call).

### Guard mutation

Copied `remove.ts` to `tmp/red-run/`, replaced the `removePluginConfigFromCache` call in `dropRemovedHooks` with a no-op: the scenario failed at `Then the hooks record no runs`, and three unit cases failed (every-plugin drop, failed-unstage drop, failed-save drop). Restored from the copy; `cmp -s` matched.

### Verify

Scenario passed five runs in a row (adapter profile; not an MCP scenario, so the builtin profile does not run it). The remove, edge remove, apply, register, two architecture, hooks-lifecycle, and layer-remove integration tests passed 691 of 691. Direct coverage for the four changed sources exited 0. `npm run typecheck`, `npm run lint`, `npm run fallow`, and `npm run check:features` exited 0. The commit hook's `npm run check:commit` passed.

### Deviations

None. The brief's "rebuilds nothing or once" is answered as nothing (questionable 10.33).

### Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. The fix closes the T-10-08 gap that Issues Encountered reported: a removed plugin's hooks, its skills' hooks included, no longer stay routed after `marketplace remove` or `apply`'s marketplace-remove step.

### Questionable decisions

Appended to `tmp/runtime-gaps-questionable-decisions.md` as 10.31 to 10.34:

- 10.31 A plugin whose unstage failed after its hooks config left loses its routes too.
- 10.32 The routes go also when the state save fails (the drop runs in a `finally`).
- 10.33 A remove that took no hooks config rebuilds nothing.
- 10.34 The scenario lives in the hook lifecycle feature, whose description now names the marketplace remove.
