---
phase: 04-load-without-migrations
plan: 03
subsystem: reconcile
status: complete
tags: [reconcile, mcp, migration-removal, rmv-03]
requires:
  - "04-01: the load without the config migration"
  - "04-02: uninstall, update, and prune leave mcp.json alone"
provides:
  - "a per-scope MCP step that is the D-PG10-25 option hold-back alone"
  - "features/mcp-server/legacy-entries.feature with the RMV-03 load scenario"
  - "the release 0.19.2 mcp.json step in mcp-configuration.steps.ts"
affects:
  - "load, autoapply load, apply (no mcp.json read or write)"
  - "04-04 (renames the step seam and removes the mcp-migration kind)"
  - "04-05 (removes the stage's legacy branch)"
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/types.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/load.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/README.md
    - extensions/pi-claude-marketplace/orchestrators/reconcile/option-withhold.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/git-source-probe.ts
    - extensions/pi-claude-marketplace/orchestrators/mcp/recorded-servers.ts
    - extensions/pi-claude-marketplace/bridges/mcp/legacy.ts
    - extensions/pi-claude-marketplace/bridges/mcp/index.ts
    - extensions/pi-claude-marketplace/bridges/mcp/types.ts
    - extensions/pi-claude-marketplace/bridges/mcp/stage.ts
    - extensions/pi-claude-marketplace/bridges/mcp/marker.ts
    - features/mcp-server/legacy-entries.feature
    - features/plugin/subagent-child.feature
    - features/step_definitions/mcp-configuration.steps.ts
    - features/lib/pi-runtime.ts
    - test/orchestrators/reconcile/read-pass.test.ts
    - test/orchestrators/plugin/git-source-probe.test.ts
    - test/bridges/mcp/legacy.test.ts
    - test/bridges/mcp/index.test.ts
    - test/bridges/mcp/types.test.ts
    - test/integration/mcp-plugin-seed.ts
    - test/orchestrators/state-lock.ts
    - test/live-uat/README.md
    - .agents/skills/cucumber/rules/layout.md
    - .agents/skills/cucumber/rules/world-and-stand-ins.md
  deleted:
    - extensions/pi-claude-marketplace/orchestrators/reconcile/mcp-migration.ts
    - test/orchestrators/reconcile/mcp-migration.test.ts
    - test/integration/mcp-migration.test.ts
    - test/integration/mcp-verdict-migration.test.ts
    - features/mcp-server/legacy-move.feature
    - features/step_definitions/mcp-server/legacy-move.steps.ts
    - test/live-uat/mcp-adapter-canary.mjs
    - test/live-uat/openai-stub-server.mjs
    - test/live-uat/fixtures/mcp-adapter-canary/legacy-v0.19.2.json
decisions:
  - "RMV-03: the default per-scope MCP step is the D-PG10-25 option hold-back alone, still run through mcpStepIsolated so a throw becomes a stopped row (NFR-2); the step seam and NO_MCP_MOVE stay for 04-04"
  - "MIRR-05: probeMirror reads the mirror HEAD with readMirrorHeadSha itself; with no reader parameter, a present mirror always materializes or throws, so the old undefined-sha branch is gone"
  - "RMV-03: nothing removes the project mcp-adapter.json disable stubs of a user-scope plugin any more; a stage still writes no file of the other scope"
metrics:
  duration: "about 2 h"
  completed: 2026-12-06
estimate_ref:
  tokens: 200000
  tasks: 2
actuals:
  tokens: 21000
  tasks: 2
  commits: 2
plan_head_before: c1225ebf4f33b691926813ebe075b6975b4fe2c6
plan_head_after: e2d4ddb7bf5899d0f85837d1f4396df2d7de4768
---

# Phase 04 Plan 03: Load without the MCP move Summary

A load, an autoapply load, and `apply` no longer move a plugin's marked entries out of a scope's `mcp.json`. The per-scope MCP step is now the D-PG10-25 option hold-back alone, so a release 0.19.2 `mcp.json` and the scope's `mcp-adapter.json` stay byte for byte, and the load reports nothing about them (RMV-03). The move, everything only it used, its tests, its feature file, and the live pi-mcp-adapter canary are gone.

## Commits

| Commit | Message |
| --- | --- |
| 9fdcc298 | feat(reconcile): stop moving MCP entries out of mcp.json at load |
| e2d4ddb7 | docs(reconcile): describe the load without the MCP move |

`commits: 2` counts these two. The SUMMARY commit follows them.

## What changed

- `read-pass.ts`: `defaultMcpStep` runs `withholdUnreadableOptionServers` alone through `mcpStepIsolated`. The `migrateLegacyMcpEntries` import is gone. The header, the `ScopePassInput.migrateMcpEntries` doc, the `openScopePass` doc, and the accumulators doc say "MCP step" and that the load moves nothing out of `mcp.json`.
- `types.ts`, `load.ts`, `apply.ts`: the seam docs name the option hold-back, not the deleted module. The `load.ts` header no longer describes the AMIG-01 move (D-22 / AMIG-04 bullet), and `NO_MCP_MOVE`'s doc reads D-MB-12. The `apply.ts` header bullet describes the per-scope MCP step as the option hold-back (`option-withhold.ts`), which moves nothing out of `mcp.json`.
- `bridges/mcp/legacy.ts`: `readLegacyMcpOwners` (with `codeUnitOrder`, `compareOwners`), `checkMcpAdapterConfig`, `projectDisableStubNames`, `removeProjectDisableStubs` (with `readProjectAdapter`, `projectStubNames`), their imports (`locationsFor`, `ADAPTER_SERVER_KEYS`, `markerOwnerOf`, `McpConfigNotice`, the two owner types), and the header sentences about the move trigger and the project stubs are gone. `readLegacyMcpNames`, `leftoverNames`, `withoutServers`, `namesWithNoLiveServer`, and `removeLegacyMcpEntries` stay for the stage.
- `bridges/mcp/index.ts`: the legacy re-export block and the `LegacyMcpOwner` / `ProjectDisableStubOwner` type re-exports are gone. `bridges/mcp/types.ts`: both types are gone. `stage.ts` header: a stage writes no file of the other scope, and nothing removes those stubs now (comment only).
- `git-source-probe.ts`: `makeRecordedShaPresenceProbe` and `readUsableMirrorSha` are gone; `probeMirror(locations, source, cloneUrl)` reads the HEAD itself.
- Scenarios and steps: see below. The release 0.19.2 text step, with `mcpJsonText`, `markedEntriesByPlugin`, and `pluginRootOf`, moved into `mcp-configuration.steps.ts` unchanged except for its comment.
- Task 2: the canary, its stub server, and its fixture are gone. `test/live-uat/README.md` lists three harnesses; `features/lib/pi-runtime.ts` names `manifest-absence-canary.mjs` alone. The reconcile README, `recorded-servers.ts`, the cucumber layout rule (one "RMV-03 later removed" sentence), and the world rule ("Six more writers", the text step attributed to `mcp-configuration.steps.ts`) are updated.

## Failing without the change

Run on an export of `c1225ebf` (the tree before Task 1) with only the two new feature files copied in, adapter profile: 24 scenarios, 22 passed, 2 failed.

1. `features/mcp-server/legacy-entries.feature`, "A load leaves a release 0.19.2 mcp.json and the plugin's entries in it as they are (RMV-03)" (new, `@mcp`): failed at `Then the session reports no results`. The load sent one load-origin `mcp-migration` notice, severity info, with the row `moved srv -> plugin_demo_srv_` for `demo@fixtures` in the user scope.
2. `features/plugin/subagent-child.feature`, "A background child's load and the next parent load leave a release 0.19.2 mcp.json as it was (D-MB-12, RMV-03)" (rewritten, `@own-implementation`): failed at the `mcp.json` check after the json-mode `list`. The parent load had moved `srv` out, leaving only `mine`.

The converted unit case `read-pass.test.ts` "RMV-03: with no injected step the production step leaves a release 0.19.2 mcp.json and mcp-adapter.json as they are" also fails on that tree: the old step pushed a `moved` row (`srv` -> `plugin_hello_srv_`). The case seeds a resolvable plugin (manifest, `plugin.json`, `.mcp.json`), so the old move really moves rather than skipping.

Both scenarios pass on the new tree under the adapter profile, and the legacy-entries file (3 scenarios) passes under the builtin profile.

## Deleted tests and scenarios

- `test/orchestrators/reconcile/mcp-migration.test.ts` (whole file): its subject, `mcp-migration.ts`, is deleted.
- `test/integration/mcp-migration.test.ts` and `test/integration/mcp-verdict-migration.test.ts` (whole files): both drove the move. `seedLegacyMcpInstall` in `mcp-plugin-seed.ts` went with them, with the imports only it used (`readFile`, `rm`, the hooks routing, `createInstallOperation`, `createCompletionCache`).
- `test/bridges/mcp/legacy.test.ts`: the describes `projectDisableStubNames`, `removeProjectDisableStubs`, `checkMcpAdapterConfig`, and `readLegacyMcpOwners` (their subjects are deleted), with `PROJECT_STUBS_TEXT`, `ACME_OWNER`, and the `McpConfigFileError` import that only they used.
- `test/bridges/mcp/index.test.ts`: the five re-export cases for `checkMcpAdapterConfig`, `readLegacyMcpOwners`, `removeLegacyMcpEntries`, `projectDisableStubNames`, `removeProjectDisableStubs`, their imports, and the `LegacyMcpOwner` type identity check (the barrel no longer re-exports them).
- `test/bridges/mcp/types.test.ts`: the `satisfies LegacyMcpOwner` check and the readonly-names `@ts-expect-error` (the type is gone).
- `test/orchestrators/plugin/git-source-probe.test.ts`: `describe("makeRecordedShaPresenceProbe")` (13 cases), with the `readdir`, `symlink`, `PathContainmentError` imports and the `writeHeadlessMirror` helper that only it used. The `makePresenceProbe` cases keep `probeMirror` and `probeShaClone` at 100% direct coverage, so no case was added there.
- `test/orchestrators/reconcile/read-pass.test.ts`: "AMIG-01: with no injected step the production move runs and finds nothing to move" became the RMV-03 case above.
- `features/mcp-server/legacy-move.feature` (22 scenarios) and `features/step_definitions/mcp-server/legacy-move.steps.ts`: the move they describe is gone. Its steps "the mcp.json file of the {word} scope holds the user's own servers before the legacy move, in this text:" and "the installation record of the plugin {string} in the {word} scope holds no plugin options, as an earlier release wrote it" had no other user and went with it.
- `features/plugin/subagent-child.feature`: the scenario's last two checks, which expected the parent load to move `srv` into `mcp-adapter.json`, now expect both files unchanged.

## Added

- `test/bridges/mcp/legacy.test.ts`: "AMIG-01: with no name it returns the given list without walking the sources". The deleted `projectStubNames` path was the only one that reached the empty-names early return of `namesWithNoLiveServer`; the case asserts the very array comes back (a filter would return a new one), which keeps `legacy.ts` at 100%.

## Orphans

`npx fallow dead-code` (production) reported nothing after the deletion. `npx fallow dead-code --no-production` reported one new unused export against the pre-change tree:

- `test/orchestrators/state-lock.ts::holdStateLockForTest`: only `mcp-migration.test.ts` used it. Deleted, with its `TestContext` import.

The other `--no-production` findings (`engine-scratch.mjs`, `git-test-repository.ts`, `mcp-status-seed.ts`, `pi-inventory-seed.ts`) are pre-existing and unchanged.

## Stragglers

Files outside `files_modified`, all comment-only or a test helper:

- `test/orchestrators/state-lock.ts`: the orphan above (Task 1).
- `extensions/pi-claude-marketplace/orchestrators/reconcile/option-withhold.ts`: the header said the hold-back amends APL-D1 "as D-MB-03 and AMIG-01 do" and "runs after the AMIG-01 move"; it now says D-MB-03 and "after the read pass" (Task 2).
- `extensions/pi-claude-marketplace/bridges/mcp/marker.ts`: dropped the header sentence "The load-time move reads only the owner a legacy `mcp.json` entry's marker names (AMIG-01)" (Task 2).

## Left for DOC-03 and later plans

- `docs/mcp-compatibility.md` line 9 (the extra `/reload` from the live canary) and line 841 (the "MCP adapter canary" link, now a dead anchor). Lines 153 and 305 also say a load rewrites an entry through "the AMIG-01 move of a legacy entry".
- `docs/output-catalog.md` line 105 ("the MCP move rows"), and the `mcp-migration-*` blocks that `test/architecture/mcp-migration-notice.test.ts` reads (04-04 removes the kind).
- `.planning/codebase/ARCHITECTURE.md` lines 170, 173, and 181 (the AMIG-01 move in the load and apply paths).
- For 04-04 (seam rename and `mcp-migration` kind): the "MCP move" test titles in `read-pass.test.ts`, `load.test.ts`, and `apply.test.ts`; the `McpMigrationMovedRow` doc in `shared/notification-types.ts` ("a server the reload moved"); `notifyMcpMigration` and the "one migration notice" comments.
- For 04-05 (stage legacy branch): `test/bridges/mcp/stage.test.ts` "AMIG-01: a user-scope stage leaves the project mcp-adapter.json stubs to the reload move" -- the title names the deleted move; its assertions still hold.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `legacy.ts` lost its direct coverage of one branch**
- **Found during:** Task 1 coverage run (`branches 51/52, lines 249/251`).
- **Issue:** the empty-names return of `namesWithNoLiveServer` was reached only through the deleted `projectStubNames`.
- **Fix:** one case in the `namesWithNoLiveServer` describe (see Added).
- **Commit:** 9fdcc298

**2. [Rule 1 - Stale comments] Move wording in comments the plan did not name**
- **Found during:** the Task 2 sweep for "move" wording.
- **Fix:** the `load.ts` header (apply step and child paragraphs, the per-scope bullet, the GEN-02 list, `readOnlyPass` doc) and one `apply.ts` inline comment say "MCP step" (Task 1); `option-withhold.ts` and `marker.ts` as listed under Stragglers (Task 2).
- **Commits:** 9fdcc298, e2d4ddb7

No kind, severity, tally, or row order differed from the plan: the load scenario reports no results, and the child scenario's json-mode `list` still reports one `cascade`, info, `Plugin list`, 1 success.

### Judgement calls

- `probeMirror` folded as the plan says. Because `readMirrorHeadSha` returns `Promise<string>` and throws on a missing HEAD, the old `sha === undefined ? undefined` branch went with the reader parameter. A headless mirror still throws, which "throws when an unpinned warm mirror has no HEAD" keeps pinned.
- The accumulators doc in `read-pass.ts` became "the MCP step's rows and notices"; the `notifyScopePasses` AMIG-03 doc is left for 04-04.
- The `types.ts` `McpMigrationInput` doc now says the types live "beside the options that inject the step", in place of the sentence that named the deleted module.
- `NO_MCP_MOVE`'s name stays (04-04); only its doc changed.
- The moved text step keeps its assertions unchanged; only its comment changed (D-BG-13, RMV-03), and the "beside" step's comment says the file stands for what an earlier release left, which only `reset` removes.
- Task 1 committed with `git commit --pathspec-from-file` over the task's paths, deletions included.

## Verification

- Task 1, before its commit: `npm run typecheck`; the seven owner tests (379 pass); direct coverage of `read-pass.ts`, `git-source-probe.ts`, `legacy.ts`, `index.ts`, `types.ts`, `stage.ts`, `load.ts`, `apply.ts`, `types.ts` (100% after the added case); `npm run fallow` (exit 0); `npm run check:features` (exit 0); adapter profile on `legacy-entries`, `subagent-child`, `reset-earlier-releases`, `reset-upgrade` (32 scenarios passed); builtin profile on `legacy-entries` (3 passed); `npm run test:integration` (exit 0); `npm run test:cucumber` (adapter 2565, builtin 248, all passed). The commit hook passed on the first try.
- Task 2: `npm run lint` on the changed files, `npm run check:features`, `test/architecture/no-stale-test-citations.test.ts` (pass); the commit hook passed.
- `npm run check` on the combined tree: the first run stopped in `test:unpaired` on the known flake `test/architecture/ssh-git-host.test.ts` "fails a reset, naming the pid, while a held probe still runs". Run alone, it failed once and passed 4 times. The rerun of `npm run check` passed: static, unpaired, integration, cucumber (adapter 2565, builtin 248), and direct coverage (404 records merged).
- Acceptance greps (baselines at `c1225ebf` match the plan's `c55c144d` figures: 193, 62, 70, 22 legacy-move scenarios): deleted-symbol grep 0; exported legacy functions 0; `legacy-entries.feature` scenarios 3; the release 0.19.2 step in `mcp-configuration.steps.ts` 1; `mcp-adapter-canary` 0; `mcp-migration\.ts|migrateLegacyMcpEntries` 0; "RMV-03 later removed" 1.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: features/mcp-server/legacy-entries.feature, features/step_definitions/mcp-configuration.steps.ts
- MISSING (deleted on purpose): orchestrators/reconcile/mcp-migration.ts, its unit test, the two integration suites, legacy-move.feature and its steps, the canary, its stub server, and its fixture
- FOUND: 9fdcc298, e2d4ddb7
