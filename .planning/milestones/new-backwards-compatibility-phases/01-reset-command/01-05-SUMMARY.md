---
phase: 01-reset-command
plan: 05
subsystem: edge
status: complete
tags: [reset, edge, router, flag-catalog, composition, cucumber]
requires:
  - createRebuildScopePass, reportApplyPasses (plan 01-02)
  - sweepScope (plan 01-03)
  - createResetScopes (plan 01-04)
provides:
  - "/claude:plugin reset [--scope user|project] [--keep-data] (edge/handlers/plugin/reset.ts, makeResetHandler, ResetHandlerDeps)"
  - RESET_KEEP_DATA_FLAG and the reset catalog verb (edge/flag-catalog.ts)
  - EdgeDeps.resetScopes (edge/types.ts)
  - the one composition of createResetScopes (index.ts)
  - features/plugin/reset.feature (Background offering demo and alpha at 1.0.0)
  - the config byte steps and ScenarioWorld.rememberedConfigBytes
affects:
  - plans 01-06 and 01-07 add scenarios to reset.feature and use the config byte steps
tech-stack:
  added: []
  patterns:
    - verb-flag mapping through an exported catalog constant (WR-01)
    - reviewed code-duplication marker pair for a shared handler prologue
key-files:
  created:
    - extensions/pi-claude-marketplace/edge/handlers/plugin/reset.ts
    - test/edge/handlers/plugin/reset.test.ts
    - features/plugin/reset.feature
  modified:
    - extensions/pi-claude-marketplace/edge/flag-catalog.ts
    - extensions/pi-claude-marketplace/edge/router.ts
    - extensions/pi-claude-marketplace/edge/register.ts
    - extensions/pi-claude-marketplace/edge/types.ts
    - extensions/pi-claude-marketplace/index.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/prune.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/reset.messaging.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts
    - test/architecture/flag-catalog-drift.test.ts
    - test/edge/flag-catalog.test.ts
    - test/edge/router.test.ts
    - test/edge/register.test.ts
    - test/edge/types.test.ts
    - test/edge/completions/provider.test.ts
    - test/index.test.ts
    - test/e2e/import-command.test.ts
    - test/integration/standalone-prune.test.ts
    - features/plugin/help.feature
    - features/plugin/usage-errors.feature
    - features/step_definitions/config.steps.ts
    - features/support/world.ts
decisions:
  - "Reset has its own --keep-data catalog entry with reset wording, and the handler maps keepData from RESET_KEEP_DATA_FLAG (WR-01)."
  - "The router member is named pluginReset beside pluginApply; strong-mock reserves no `reset` member, so the comment says the name only keeps the plugin-level handlers alike."
metrics:
  duration: ~45 min
  completed: 2026-12-06
actuals:
  tokens: 27700
  tasks: 2
  commits: 2
plan_head_before: bb85bd134f7670225a2534bac06dbeed12645c49
plan_head_after: cdbd12d5601a178dc39939aa0723c03c09bab302
---

# Phase 01 Plan 05: Reset Command Surface Summary

`/claude:plugin reset [--scope user|project] [--keep-data]` is routed, parsed, composed once in `index.ts`, and listed in the help and the completions. The tracer scenario reinstalls a project plugin under the `Reset` cascade label, and a second scenario proves that both configs of the scope keep their bytes.

## What was built

- `edge/flag-catalog.ts`: the `reset` verb after `apply`, with `RESET_KEEP_DATA_FLAG_ENTRY` (`--keep-data`, `Keep the scope's plugin data; data/_shared is always kept`) and the exported `RESET_KEEP_DATA_FLAG`.
- `edge/handlers/plugin/reset.ts`: `makeResetHandler(deps, hooksRouting)` with `ResetHandlerDeps { completionCache; resetScopes }`. It follows `prune.ts`: `extractLocalFlag` consumes the catalog flags, `--local` gives `Unknown flag: "--local".`, a positional gives `Too many arguments.`, and each usage error ends with `Usage: /claude:plugin reset [--scope user|project] [--keep-data]`. Then it calls `resetScopes({ ctx, run, cwd, hooksRouting, completionCache, keepData, scope? })`. It takes no lock (CR-01).
- `edge/router.ts`: `pluginReset` in `SubcommandHandlers`, `reset` in `TOP_LEVEL_SUBCOMMANDS` and the spellings after `apply`, the usage line `  reset [--scope user|project] [--keep-data]`, and the route `plugin reset`.
- `edge/register.ts`: `pluginReset: makeResetHandler(deps, hooksRouting)`, and the description now names reset.
- `edge/types.ts`: `EdgeDeps.resetScopes: ReturnType<typeof createResetScopes>`.
- `index.ts`: `createResetScopes({ loadState, pi, resyncBuiltin: resyncBuiltinRegistrations, sweepScope, rebuildScope: createRebuildScopePass({ loadState }), reportPasses: reportApplyPasses, newTransportContext: defaultPluginTransportContext })`, passed to `registerClaudePluginCommand`.

## Fallow markers deleted

All six markers with the justification `consumed once index.ts composes the reset command (D-NBC-01)`:

| File | Line | Marker |
|------|------|--------|
| extensions/pi-claude-marketplace/orchestrators/reset/reset.ts | 1 | `fallow-ignore-file unused-file` |
| extensions/pi-claude-marketplace/orchestrators/reset/reset.messaging.ts | 1 | `fallow-ignore-file unused-file` |
| extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts | 1 | `fallow-ignore-file unused-file` |
| extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts | 1 | `fallow-ignore-file unused-file` |
| extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts | 2481 | `fallow-ignore-next-line unused-export` (above `reportApplyPasses`) |
| extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts | 2576 | `fallow-ignore-next-line unused-export` (above `createRebuildScopePass`) |

`bridges/mcp/unstage.ts` carried no marker, so it is unchanged. After the deletion `npx fallow dead-code` exits 0.

## Code-duplication markers added

`npx fallow dupes` reported one clone group (21 lines, `prune.ts:24-44` and `reset.ts:43-63`). Each file now has this line above `return async (args, ctx, run)`:

`// fallow-ignore-next-line code-duplication -- reviewed: prune and reset share the same --scope and verb-flag argument prologue on purpose, so each handler reads top to bottom`

`npx fallow dupes` then exits 0.

## Config byte steps

In `features/step_definitions/config.steps.ts`, for plans 01-06 and 01-07:

- `Given the config bytes of the {word} scope are remembered`
- `Then the config bytes of the {word} scope are unchanged`

They read `claude-plugins.json` and `claude-plugins.local.json` of the scope through `configFilePath` and `CONFIG_FILES`. A missing file is remembered as missing (`undefined`), so the compare also fails when a reset creates a config. The snapshot is stored in `ScenarioWorld.rememberedConfigBytes` (`Map<string, ConfigBytes>`), and `ConfigBytes` is exported from `features/support/world.ts`.

## Scenarios

`features/plugin/reset.feature` (`Feature: Plugin reset`, untagged, Background: dir marketplace `fixtures` offering `demo` and `alpha` at 1.0.0):

- `Reset reinstalls the plugin a project scope declares`
- `Reset leaves both configs of the scope as they were`
- `Reset completes its flags`

`help.feature` has the reset line in all four usage blocks. `usage-errors.feature` has the five reset rows (`--bogus`, `--local`, `extra`, `--scope bad`, `--scope`).

## Verification

- `npm run test:cucumber:profile -- --profile adapter features/plugin/help.feature features/plugin/usage-errors.feature features/plugin/reset.feature`: 130 scenarios passed after the fix below.
- The owner tests (`reset.test.ts`, router, register, flag-catalog, types, provider, index, flag-catalog-drift): 832 passed, 0 failed.
- `npx fallow dead-code` and `npx fallow dupes` exit 0. `npm run check:features` exits 0.
- `npm run check:commit` passed in the hook of both commits.
- `npm run check` on the combined tree exits 0: static checks (typecheck, lint, fallow, format, pairing, features), unpaired, integration, cucumber under the adapter profile (2516 scenarios passed) and the builtin profile (263 passed), and direct coverage.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The config-bytes scenario also declares the marketplace in the local config**
- **Found during:** Task 2
- **Issue:** With only `alpha@fixtures` in the local config, the rebuild refuses it: `The local config (claude-plugins.local.json) declares alpha@fixtures, but only the base config (claude-plugins.json) declares its marketplace.` The plan's Givens would therefore pin a failed row.
- **Fix:** The scenario first declares `fixtures` (`{home}/marketplaces/fixtures`) in the local config with `a config in scope project and layer local, with these marketplaces:`, then `alpha@fixtures`. The rows list demo, then alpha, in the order the run reports them.
- **Files modified:** features/plugin/reset.feature
- **Commit:** cdbd12d5

**2. [Rule 3 - Blocking] Two more pinned completion sets name reset**
- **Found during:** Task 1
- **Issue:** The `re` prefix now also offers `reset`, so `TC-1 offers reload beside reinstall` (provider.test.ts) and `RELOADCMD-D1: completions offer reload before any session starts` (register.test.ts) failed.
- **Fix:** Both expected sets list `reset` between `reinstall` and `reload`.
- **Commit:** 7974e350

**3. [Process] Commit message transport**
- Each message was written to the session scratchpad and passed with `git commit -F <file> -- <paths>`, as plan 01-04 did. The shell is zsh, so the path list went through `bash -c 'mapfile ...'` to split it.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/edge/handlers/plugin/reset.ts
- FOUND: test/edge/handlers/plugin/reset.test.ts
- FOUND: features/plugin/reset.feature
- FOUND: 7974e350, cdbd12d5 (ancestors of HEAD)
