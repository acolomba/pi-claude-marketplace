---
quick_id: 261207-tja
phase: quick-261207-tja
plan: 01
subsystem: edge/browse
tags: [browse, list, cmc-21, scope]
status: complete
completed: 2026-12-08
worktree: /home/acolomba/pi-claude-marketplace/.claude/worktrees/agent-a70d7448f9aa3fa8e
branch: worktree-agent-a70d7448f9aa3fa8e
base_commit: fdd99578
plan_head_before: fdd99578
plan_head_after: 608d4df5
commits: 1
key-files:
  modified:
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - features/plugin/browse.feature
    - CHANGELOG.md
decisions:
  - "list keeps its merged heading (Option A, user decision): no list change and no catalog rewording"
  - "browse loader asks loadPluginListPayload for the chosen row's own scope (SC-6, LST-05)"
---

# Quick 261207-tja: browse lists each scope's own plugins; the list fold stays

`/claude:plugin browse` now passes `scope: mp.scope` to `loadPluginListPayload`, so each marketplace row of the picker lists only its own scope's plugins. The unfiltered `list` keeps its documented orphan fold, per the user's decision.

- Worktree: `/home/acolomba/pi-claude-marketplace/.claude/worktrees/agent-a70d7448f9aa3fa8e`
- Branch: `worktree-agent-a70d7448f9aa3fa8e`
- Base commit: `fdd99578`
- Commit: `608d4df5` `fix(browse): list each scope's own plugins under its marketplace`. The commit hook (`npm run check:commit`) passed, with no `--no-verify`. The commit holds exactly `CHANGELOG.md`, `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts`, and `features/plugin/browse.feature`.

## User decision for list

The user chose Option A: keep `list`'s merged heading as is. This item changes no list code, list scenario, catalog state, catalog fixture, or catalog wording. Option B (remove the fold) was not taken.

## Classification

**Root cause.** `loadPluginListPayload` (`orchestrators/plugin/list-flow.ts`) builds the unfiltered list from both scopes. When the project's record of a marketplace has the same `marketplaceRoot` as the user's record (`isOrphanMarketplaceClone`, `orchestrators/plugin/list-orphan-fold.ts`), it emits no project block, moves the project's installed rows into the user block with `scope: "project"`, and drops their `(available)` rows (CMC-21, D-13-17 to D-13-19). A path marketplace (`dir`, `file`, or a local git folder) has one root on disk, so both scopes' records share it. A project install from a user marketplace makes that state, because D-MF-04 adds the marketplace to the project with the `marketplace add` code. A `url` or `github` marketplace gets one clone per scope, so the list shows one header per scope. Under `--scope`, the fold is off (SC-6, LST-05).

**Coordinator's hypothesis:**

- "Rows grouped by marketplace name across scopes, keyed without scope": refuted. The fold keys on a shared `marketplaceRoot`, not the name. The git kinds in the reproduction list one header per scope.
- "A project plugin whose marketplace only the user scope records, made by the cross-scope install (CMC-3, D-MF-04)": partly confirmed. The cross-scope install makes the state, but afterwards the project does record the marketplace: `marketplace list` shows `uatmp | project` and `uatmp | user`, and the project's `claude-plugins.json` declares `uatmp`. The fold predates D-MF-04 and does not check whether the project has its own record.

**list: intended, not a bug.** The reproduction (scratch feature, never committed) ran with `features/plugin/list.feature` under the adapter profile: `25 scenarios (25 passed)`, `281 steps (281 passed)`. The three path kinds (`dir`, `file`, `git-folder`) list one `uatmp [user]` block with `hello` (scope project) then `hello` (scope user), tally 2 successes. This is the F6 output and matches the catalog state `project-orphan-folded` in `docs/output-catalog.md` (with the PR #271 sentence that the fold still applies to a path marketplace after D-MF-04). Three list scenarios pin the fold (`features/plugin/list.feature` near lines 207, 229, 255), as do the fixture `test/architecture/catalog-uat/fixtures/plugin-list.ts` and the fold tests in `test/orchestrators/plugin/list-flow.test.ts`. The git kinds (`url`, `github`) list `uatmp [project]` and `uatmp [user]`.

**browse: a bug with the same root.** `makePluginLoader` (`edge/handlers/plugin/browse.ts`) called `loadPluginListPayload` with no `scope`, so it got the folded view, while the picker's first screen lists each scope's marketplace with per-scope counts (D-BG-1201). The project's row opened an empty plugin screen, and the user's row listed the project's plugins as `[installed]`. CMC-21 allows the fold on the plugin list only. Duplicate-row evidence: the scratch scenario "The user's copy shows a plugin that both scopes installed twice today" passed at fdd99578 with the screen "Plugins in uatmp [user]" showing `[installed] hello | 1.0.0` twice. `PluginBrowser` maps a chosen row back by name (`pluginsByName`, last row wins), so both rows opened the user install's actions with `--scope user`.

**Upstream.** In Claude Code 2.1.337, `claude plugin list` prints install records sorted by plugin id, each with `Version:`, `Scope:`, and `Status:`, and no marketplace header, because Claude Code does not scope marketplaces. Parity does not choose between the fold and one header per scope.

## Product question for list (decided: Option A)

- Option A (chosen by the user): keep the fold. The optional catalog rewording of "`official [project]` does not exist" was declined as well.
- Option B (planner's recommendation, not taken): remove the fold so the unfiltered list shows one header per scope. It would need a decision amending CMC-21 and D-13-17 to D-13-19, and would touch `list-flow.ts`, `list-orphan-fold.ts` and its test, the fold tests in `list-flow.test.ts`, the scenarios at `list.feature:207` and `:229`, the catalog state and fixture, the `[<scope>]` bracket notes in `docs/output-catalog.md`, the LLM list tool output (`edge/handlers/tools.ts`), and the CHANGELOG.

## RED

Command: `npm run test:cucumber:profile -- --profile adapter --name 'copy of a path marketplace' features/plugin/browse.feature` (before the fix, scenarios appended).

Result: `2 scenarios (2 failed)`, `22 steps (20 passed, 2 failed)`. Each failed only at its `the plugin picker shows the screen` step.

- "Plugins in tools [project]": actual rows none (expected `[available] app | 1.0.0`, `[installed] lint | 2.0.0`).
- "Plugins in tools [user]": actual rows `[installed] app | 1.0.0`, `[installed] lint | 2.0.0` (expected `[available] lint`).

## GREEN

- `npm run test:cucumber:profile -- --profile adapter features/plugin/browse.feature features/plugin/list.feature`: `30 scenarios (30 passed)`, `348 steps (348 passed)`. The 18 list scenarios, including the three CMC-21 fold scenarios, pass unchanged.
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/edge/handlers/plugin/browse.test.ts`: 24 tests, 24 pass, unchanged.
- `npm run test:coverage:direct -- extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts`: exit 0 (100% direct coverage).
- `npm run check:features`: exit 0.
- Acceptance greps: `scope: mp.scope` = 1, `LST-05` = 1, `first block` = 0. The `Unreleased` section names `/claude:plugin browse`.

## Changes

1. `browse.ts`: `makePluginLoader` passes `scope: mp.scope`. Its doc comment now says the loader asks for the row's own scope (SC-6 / LST-05), agrees with the row's counts (D-BG-1201), never includes the folded project rows (D-13-17, CMC-21), and returns no rows when no block matches. The stale clause about a `(list)` fallback to the first block is gone.
2. `browse.feature`: two scenarios that pin each scope's row of a path marketplace both scopes record.
3. `CHANGELOG.md`: one sub-bullet at the end of the reset entry's sub-bullets under `## [Unreleased]`: "`/claude:plugin browse` now lists each scope's own plugins under that scope's row of a marketplace that both scopes added from the same local path." Self-contained so the coordinator can merge it with 261207-tj7's line.

## Deviations from Plan

None in code. The plan recommended Option B for list; per the user's decision, the SUMMARY records Option A as chosen. The worktree isolation blocked writing this SUMMARY to the main checkout, so it was written to the session scratchpad for the coordinator to copy.

## Gate not claimed

This item commits build inputs, so after the worktree merges, `npm run check` must run once on the combined tree in the main checkout. Its exit status is not known here.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-261207-tja-01 is mitigated: each browse screen lists one scope's records, at most one row per plugin name, and each action takes its row's scope.

## Self-Check: PASSED

- Commit `608d4df5` exists on `worktree-agent-a70d7448f9aa3fa8e`.
- All three modified files are in that commit; no list file changed.
