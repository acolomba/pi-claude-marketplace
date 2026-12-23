---
quick_id: 261207-uat-reset-upgrade-fixes
phase: quick-261207-uat-reset-upgrade-fixes
plan: 01
subsystem: completions, reset, state generation
tags: [backwards-compatibility, reset, completions, nfr-2]
status: complete
requires: []
provides:
  - "Argument completion that never rejects, and that offers nothing from a scope whose state cannot be read"
  - "A bare reset that rebuilds both scopes when release 0.23.0 wrote both"
  - "A project-scope remedy that names the bare reset while the user scope is of another generation"
affects:
  - /claude:plugin argument completion
  - /claude:plugin reset
  - the state-generation warning and refusal text
tech-stack:
  added: []
  patterns: []
key-files:
  created:
    - .planning/quick/261207-uat-reset-upgrade-fixes/SUMMARY.md
  modified:
    - extensions/pi-claude-marketplace/edge/completions/data.ts
    - extensions/pi-claude-marketplace/edge/register.ts
    - extensions/pi-claude-marketplace/orchestrators/edge-deps.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/reset.ts
    - extensions/pi-claude-marketplace/orchestrators/state-generation.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/load.ts
    - extensions/pi-claude-marketplace/edge/state-generation-gate.ts
    - extensions/pi-claude-marketplace/edge/handlers/tools.ts
    - extensions/pi-claude-marketplace/shared/notification-types.ts
    - extensions/pi-claude-marketplace/shared/notification-grammar.ts
    - extensions/pi-claude-marketplace/shared/notification-dispatch.ts
    - features/plugin/state-generation.feature
    - features/plugin/state-generation-refusal.feature
    - features/plugin/reset-upgrade.feature
    - README.md
    - README.es.md
    - CHANGELOG.md
    - docs/json-output.md
    - .planning/PROJECT.md
    - .planning/codebase/ARCHITECTURE.md
decisions:
  - "Argument completion never rejects: TC-9 is amended by NFR-2, because pi-tui starts the request with `void` and a rejection ends Pi"
  - "Reset sweeps every requested scope (project first), then rebuilds them user first, so a project rebuild reads a user state this release can read"
  - "The project-scope remedy names the bare reset while the user scope is of another generation; the user-scope remedy stays `reset --scope user`"
metrics:
  completed: 2026-12-07
commits: 4
plan_head_before: c705a333
plan_head_after: 449d545fcb319910f4012106af429dd8c0466a65
---

# Quick 261207: UAT reset and upgrade fixes Summary

Argument completion no longer crashes Pi when release 0.23.0 wrote a scope's state. A bare `/claude:plugin reset` now rebuilds both scopes when both are old. The project-scope remedy now names that bare reset.

## Commits

| Commit | Message |
| --- | --- |
| 2d884691 | fix(completions): offer no completion from an unreadable scope |
| dded52f7 | fix(reset): rebuild the user scope before the project scope |
| 93fe649b | fix(state-generation): name the reset that works for the project |
| 449d545f | docs: describe the reset order and the remedy for two old scopes |

## Root causes

1. **Completion crashed Pi.** `edge/completions/data.ts` read each scope's state with `loadStateForScope`. When release 0.23.0 wrote that scope, the read threw `StateGenerationError`. Nothing caught it, so `getArgumentCompletions` rejected. pi-tui starts the request with `void this.startAutocompleteRequest()`, so the rejection was unhandled and Node ended the Pi process. TC-9 says that completion surfaces errors, but here that breaks NFR-2.
2. **A bare reset failed with both scopes old.** `resetEachScope` swept and rebuilt one scope at a time, project first. The project rebuild reinstalls each plugin. That install reads the user state to find the marketplaces it can reach (`collectInstallReachableMarketplaces` and `resolveInstallMarketplaceSource` in `orchestrators/plugin/shared.ts`). The user state was still old, so every project install failed.
3. **The project remedy named a reset that fails.** For the project scope, the warning and the refusal both said `reset --scope project`. While the user scope is also old, that command fails for the reason in item 2.

## Fixes

1. `data.ts` has a new `scopeMarketplaces` function. It catches a failed state read, writes the error to the debug log, and gives no marketplaces for that scope, so the other scope keeps its names. `register.ts` has `completionsOrNone`, which wraps the whole `getArgumentCompletions` callback. If anything in it throws, it writes to the debug log and returns `null`. The TC-9 comments now say "TC-9 as amended by NFR-2".
2. `orchestrators/reset/reset.ts` now runs `sweepThenRebuild`. It sweeps every requested scope, project first, and drops the routes and the completion caches of each swept scope. It runs one built-in MCP resync, then rebuilds the swept scopes in `REBUILD_ORDER` (`SCOPES`, so user first). A single-scope reset works as before.
3. `StateGenerationFinding` (`scope`, `found`, and an optional `bothScopes`) is now shared by the load warning, the command refusal, and the LLM tools' refusal. `otherGenerationScopes` sets `bothScopes` on the project finding when the user scope is also old. `findingRemedy` then names the bare `/claude:plugin reset`. The JSON wire is unchanged, because `notification-json` maps only `scope` and `found`.
4. Docs: README.md and README.es.md (same commit), CHANGELOG.md, docs/json-output.md, a D-NBC-01 "Amended 2026-12-07:" note in .planning/PROJECT.md, and the reset path in .planning/codebase/ARCHITECTURE.md. docs/output-catalog.md has no state-generation text, so it was left unchanged.

## Scenarios

Each scenario below was run against the code without its fix (the fix was reverted from a scratchpad copy), and each failed. With the fix, each passes under both the `adapter` and `builtin` profiles.

- `features/plugin/state-generation.feature`: "Completion offers the marketplaces of the user scope while the project scope holds what release 0.23.0 wrote, and none of the project scope (NFR-2)". Without the fix it fails with `StateGenerationError`.
- `features/plugin/reset-upgrade.feature`: "Reset with no scope rebuilds a project scope and a user scope that release 0.23.0 wrote, and reinstalls the plugin of each". Without the fix, the project installs fail.
- `features/plugin/state-generation-refusal.feature`: a TUI scenario that runs `list` in pi's terminal with both scopes old. It expects the project refusal to name `/claude:plugin reset` and the user refusal to name `/claude:plugin reset --scope user`. The TUI warning scenario in `state-generation.feature` checks the same remedies on the load warning. Without the fix, the project lines name `--scope project`.

Unit tests: `test/edge/completions/data.test.ts`, `test/edge/register.test.ts` (a rejecting lookup gives no completion; it fails without the net), `test/orchestrators/reset/reset.test.ts` (the sweep-then-rebuild order), and the remedy tests in `state-generation`, `load`, `tools`, `notification-grammar`, `notification-dispatch`, and `catalog-wire`.

## Check results

`npm run check` ran once at the end in the worktree, at 449d545f, and exited 0: `check:static` (typecheck, ESLint, fallow, Prettier, pairing, feature checks), `test:unpaired`, `test:integration`, `test:cucumber` (adapter profile: 2581 scenarios, 32803 steps, all passed; builtin profile: 249 scenarios, 3450 steps, all passed), and `test:coverage:direct:all` (402 merged records, 100% direct coverage). No known flake fired, and no stage was re-run.

## Judgement calls

- **The register.ts net catches every error, not only state errors.** Any rejection ends Pi, so the net covers the whole callback, including `makeLocationsResolver` and `openNotificationSnapshot`. The narrower fix in `data.ts` keeps the names of the readable scope. The net is a second layer under NFR-2.
- **Sweep all, then rebuild, instead of a reorder.** Running user before project in the old per-scope loop would also fix the two-old-scopes case, but it would change the sweep order and its output order. Sweeping first keeps the project-first sweep, and every rebuild then reads a state that is already swept.
- **The user-scope remedy stays `reset --scope user`.** A user rebuild reads no project state, so it works while the project scope is old.
- **`reset --scope project` alone still fails while the user scope is old.** It reports `{unreadable}`. The remedy no longer names it in that case. The `{unreadable}` wording itself is unchanged and was out of scope.
- **The PRD row for TC-9 in docs/prd was not edited.** The amendment is recorded in code comments, the CHANGELOG, and the decisions above. Follow-up: amend the TC-9 row in the PRD to say that completion never rejects (NFR-2).
- **No TUI keystroke scenario for completion.** The cucumber adapter (`features/lib/plugin-completions.ts`) drives the registered provider's dependencies in process. The harness has no step for the pi-tui keystroke path. The `register.ts` net has a unit test instead.

## Deviations from Plan

None beyond the judgement calls above.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All four commits are ancestors of HEAD, and every modified file listed above exists.
