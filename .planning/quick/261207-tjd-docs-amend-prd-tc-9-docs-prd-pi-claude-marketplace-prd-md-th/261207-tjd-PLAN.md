---
quick_id: 261207-tjd
description: amend PRD TC-9 to say that tab completion offers nothing for a scope whose state does not load (NFR-2), mark the 20 listed PROJECT.md Key Decisions rows, the 11 rows that the approved revision adds, and the v1.3 user-contract Context bullet as superseded or amended by the D-NBC decision that replaced them (D-BG-807 is still accurate and stays), and record the two 2026-12-07 user decisions as D-NBC-11 and D-NBC-12
date: 2026-12-07
mode: quick-batch
phase: quick-261207-tjd
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - .planning/PROJECT.md
  - docs/prd/pi-claude-marketplace-prd.md
autonomous: true

must_haves:
  truths:
    - "The Key Decisions table of .planning/PROJECT.md holds D-NBC-11 (a `reset` with no `--scope` resets only the scopes of another generation, and both scopes when neither is) and D-NBC-12 (`CLAUDE_PROJECT_DIR` is exported whatever the project directory ends in) right after D-NBC-10, each in the D-NBC format and locked as a user decision of 2026-12-07"
    - "The Decision cell of D-NBC-01 ends with a note that D-NBC-11 amends its no-`--scope` rule, and that its order still holds whenever both scopes reset"
    - "Each of the 20 listed rows and of the 11 revision rows except D-BG-807 carries one note that names the D-NBC decision that replaced it: 11 rows read `Superseded <date> by D-NBC-xx (...)` in place of their Outcome, and 19 rows keep their Outcome and add `Amended <date> by D-NBC-xx (...): <what changed>`. D-BG-807 is still accurate and stays byte for byte"
    - "The `## Context` bullet `v1.3 user-contract (D-30 binding)` ends with a note that D-NBC-01 (RMV-01) removed `persistence/migrate.ts` and its `console.warn`, so the env-gated `console.error` of `shared/debug-log.ts` is the one console call"
    - "PRD TC-9 says that a `state.json` that does not load never makes a completion lookup reject (NFR-2), that the scope offers no completion while the other scope offers its own, and that the load and the command report the state"
    - "No other line of PROJECT.md or the PRD changes, the 6.6 table keeps its width, AGENTS.md is unchanged, and its Containment and Recovery lines still equal PROJECT.md's"
  artifacts:
    - path: .planning/PROJECT.md
      provides: "D-NBC-11, D-NBC-12, the D-NBC-01 amendment, the 30 annotated rows, and the note on the v1.3 user-contract Context bullet"
      contains: "D-NBC-12 (new-backwards-compatibility, quick task 261207-tj8, user decision 2026-12-07;"
    - path: docs/prd/pi-claude-marketplace-prd.md
      provides: "TC-9 as amended by NFR-2"
      contains: "Completion MUST NOT reject when a scope's `state.json` does not load"
  key_links:
    - from: .planning/PROJECT.md
      to: extensions/pi-claude-marketplace/orchestrators/state-generation.ts
      via: "D-NBC-11 names otherGenerationScopes, the probe that chooses the scopes a reset with no --scope runs on"
      pattern: "otherGenerationScopes"
    - from: .planning/PROJECT.md
      to: extensions/pi-claude-marketplace/shared/session-env.ts
      via: "D-NBC-12 names applyMcpAdapterEnv, its AVAR-05 whole-marker check that stays, and the ending guard that goes"
      pattern: "applyMcpAdapterEnv"
    - from: .planning/PROJECT.md
      to: extensions/pi-claude-marketplace/orchestrators/reset/legacy/earlier-state.ts
      via: "the D-BG-803 and D-BG-804 notes name declaredEntry and configFromEarlierState, reset's projection of an earlier state.json to a base config"
      pattern: "configFromEarlierState"
    - from: .planning/PROJECT.md
      to: extensions/pi-claude-marketplace/orchestrators/discover.ts
      via: "the D-BG-705 note names offersStagedResources, which keeps a scope of another generation in resource discovery"
      pattern: "offersStagedResources"
    - from: docs/prd/pi-claude-marketplace-prd.md
      to: extensions/pi-claude-marketplace/edge/register.ts
      via: "TC-9 describes completionsOrNone (a failed lookup offers no completion) and scopeMarketplaces in edge/completions/data.ts (a scope whose state.json does not load offers none)"
      pattern: "NFR-2"
---

<objective>
Bring the decision record and the PRD in line with the code after the backwards compatibility rework.

1. Record the two decisions that the user made in the review of 2026-12-07 as new rows of the Key Decisions table in `.planning/PROJECT.md`: D-NBC-11, a `/claude:plugin reset` with no `--scope` resets only the scopes of another generation (the answer to decision-log item P7-8), and D-NBC-12, `CLAUDE_PROJECT_DIR` is exported whatever the project directory ends in (the answer to item P6-13). Note on D-NBC-01 that D-NBC-11 amends its no-`--scope` rule.
2. Annotate the 20 Key Decisions rows that the item lists (21 IDs: D-P3-01 and D-P3-02 share one row). The coordinator's revision, which the user approved, adds 11 rows (D-BG-705, D-BG-803 to D-BG-807, D-BG-902, D-BG-903, D-BG-905, D-CF6-02, D-CF4-05) and the `## Context` bullet "v1.3 user-contract (D-30 binding)", which names `persistence/migrate.ts:178`. Each annotated row gets one note that names the D-NBC decision that replaced it. Per the coordinator, "Superseded" goes only on a row whose rule no longer holds, and a row that is partly still true gets "Amended ... : <what changed>". The planner read every row and the code at `fdd99578`. No row was already annotated. D-BG-807 is still accurate, so it stays as it is. The other 30 rows each get a note: 11 superseded and 19 amended. The bullet gets an amended note. `## Row verdicts` gives each verdict and its evidence.
3. Rewrite PRD TC-9 (`docs/prd/pi-claude-marketplace-prd.md`, section 6.6) to say that tab completion swallows a state error and offers nothing for that scope, as NFR-2 requires.

Docs only: no source or test file changes.

Purpose: PROJECT.md decisions are binding inputs for later planners, and stale rows tell them to rely on removed behavior (migrations, the load-time config rebuild, the load-time `mcp.json` move, remedies that a scope of another generation now refuses). TC-9 still states the rule that NFR-2 reversed.

Output: three commits on the executor's branch: `docs: record the reset scope choice and the project dir export` (Task 1), `docs: mark the older decisions that later decisions replaced` (Task 2), and `docs(prd): say completion offers nothing when state does not load` (Task 3). Plus the SUMMARY, which the executor writes and does not commit.
</objective>

<execution_context>
@/home/acolomba/src/pi-claude-marketplace-new-backwards-compatibility/.claude/gsd-core/workflows/execute-plan.md
@/home/acolomba/src/pi-claude-marketplace-new-backwards-compatibility/.claude/gsd-core/templates/summary.md
</execution_context>

<context>
Do not load `.planning/PROJECT.md` whole: it has 3081 lines. Read the rows that each task names with `sed -n`.

Project rules that bind this plan: AGENTS.md "Git" and "Build verification"; `.agents/skills/committing/SKILL.md`. The planner wrote every new text with the `simple-english` skill in Plain mode, then the `humanizer` skill, and checked it against the code. Copy each text verbatim from `## Exact texts`. Do not reword it.

Facts the texts rest on (checked by the planner at `fdd99578`):
- `STATE_SCHEMA_VERSION` is 4 (`persistence/state-io.ts`). Every released `state.json` has `schemaVersion` 3 or less, so every scope that a release wrote is of another generation. A load warns once for each such scope (GEN-02), and every command except reset, help, and reload refuses while either scope is of another generation (GEN-03, `edge/state-generation-gate.ts`). The remedy for a newer or unknown generation says to move `state.json` aside, then run reset (`shared/state-generation-remedy.ts`).
- `/claude:plugin reset` removes a scope's derived files, clones included, and rebuilds the scope through `apply`'s step code (RST-02, RST-03). When the base config is absent, it first writes `claude-plugins.json` from `state.json` (RST-06). In `orchestrators/reset/legacy/earlier-state.ts`, `declaredEntry` (line 141) leaves out an enabled or dependency-held `provenance: "dependency"` record, writes `{}` for an explicit one, and writes `{ enabled: false }` for a disabled record.
- These files are gone (none is in `git ls-files` outside `.planning/`): `persistence/migrate.ts`, `persistence/migrate-config.ts`, `features/plugin/config-migration.feature`, `features/plugin/state-migration.feature`, its steps file `state-migration.steps.ts`, `features/mcp-server/legacy-move.feature` and its steps, `orchestrators/reconcile/mcp-migration.ts`, and `test/orchestrators/reconcile/mcp-migration.test.ts`. `buildConfigFromState` survives only in the legacy fence lists of `eslint.config.js`. `eslint.config.js` labels only BLOCK C and BLOCK F.
- `features/plugin/missing-config.feature` holds the D-NBC-06 scenarios. `features/plugin/configuration.feature:305` is "A load reports a config that is not valid and keeps it byte for byte", and `:324` is "A load reports an unreadable local config and writes no project config". Both came from the deleted `config-migration.feature`, which also held the scenarios of D-BG-804 (the `--local` arms), D-BG-805 (the edit), and D-BG-806 (the reload in the terminal). Commit 601808b3 deleted it.
- Revision rows, at `fdd99578`:
  - `orchestrators/discover.ts`, `offersStagedResources`: a scope whose `loadState` throws `StateGenerationError` still offers its staged skills and prompt templates (GEN-02). Any other load failure leaves the scope out (D-BG-705).
  - `orchestrators/reset/legacy/earlier-state.ts`, `configFromEarlierState`: no marketplace `autoupdate` and no version pin is carried. A key that the local config declares stays out (FIX-02), and a projection with nothing left is none (UAT-01). In `orchestrators/reset/sweep.ts`, `projectedConfig` writes nothing when the base config exists or the local config is invalid. Unit tests pin these rules in `test/orchestrators/reset/legacy/earlier-state.test.ts` and `test/orchestrators/reset/sweep.test.ts`. `features/plugin/reset-earlier-releases.feature:127` writes the config of a release-0.4.3 record "without the record's autoupdate".
  - `orchestrators/reconcile/README.md:62` says "Exactly three readers decide anything on it" (`dependencyDisabled`). Commit af76d98e removed the migration as the fourth reader.
  - `orchestrators/reset/legacy/mcp-json.ts`, `removeLegacyMcpJsonEntries`: keeps every unmarked entry and every other top-level member in its place, writes two-space JSON through `atomicWriteJson`, and reports `comments-dropped` (AFILE-04). `features/plugin/reset-earlier-releases.feature:16` compares the whole text of `mcp.json`. `features/mcp-server/legacy-entries.feature` (RMV-03) pins that install, update, uninstall, and the load leave `mcp.json` as it is. The `mcp.json` scenarios of both files carry `@mcp`. Commit 9fdcc298 deleted `features/mcp-server/legacy-move.feature` and `features/step_definitions/mcp-server/legacy-move.steps.ts`.
  - `features/mcp-server/invalid-configs.feature` exists (D-CF6-02). `.planning/BACKLOG.md:4618` (MCPMIG-01) is about the report of the AMIG-01 move.
  - `STATE_SCHEMA_VERSION` 4 is one more than 3, the last value that a release wrote (0.23.0, D-NBC-09), so an agent file with `async: false` from an earlier release sits in a scope of another generation (D-CF4-05).
  - The Context bullet at line 2030 also names `test/architecture/no-legacy-markers.test.ts` and `test/lint-rules/lib/frontmatter.js`. No commit in this history touches either path, and no D-NBC decision removed them, so the note leaves them out.
- `persistence/state-io.ts:166` is `compatibilityBasis: Type.Literal("neutral")`, and the record schema requires `mcpServerConfigs` and `mcpBundle` (GEN-05).
- In a pi-subagents child, `orchestrators/reconcile/load.ts` runs only the read-only pass: no autoapply and no MCP load step. The grants step does nothing in a child.
- `platform/git.ts:735` is `COPIED_CLONE_KEYS = ["core.symlinks", "core.ignorecase", "core.filemode"]`. The plugin index of `shared/completion-cache.ts` has `schemaVersion` 8.
- `orchestrators/state-generation.ts:33` exports `otherGenerationScopes`. In `shared/session-env.ts`, `applyMcpAdapterEnv` withholds `CLAUDE_PROJECT_DIR` when the working directory matches `ADAPTER_MARKER` (`$env:` or `{env:`, AVAR-05) or `PARTIAL_MARKER_TAIL` (line 97, an ending of `$`, `{`, or a longer prefix of either marker).
- `edge/register.ts:110` `completionsOrNone` catches any failed completion lookup, debug-logs it, and offers no completion, because Pi does not await the lookup and a rejection ends the Pi process (NFR-2). `edge/completions/data.ts:267` `scopeMarketplaces` returns no marketplaces for a scope whose `state.json` does not load, so the other scope still offers its own. Both doc comments already say "TC-9 as amended by NFR-2".
- No Key Decisions row records the AVAR-05 or `PARTIAL_MARKER_TAIL` guard, so no such row is amended. No NFR line or AGENTS.md line states the rule for a reset with no `--scope` (checked: the Constraints of PROJECT.md and AGENTS.md, and PRD NFR-2, NFR-5, NFR-10, MC-10, SC-2, ST-1, PU-6), so none changes. The AGENTS.md Containment and Recovery lines equal PROJECT.md's today. This plan changes neither.

Cross-item notes: no sibling item of this batch is a prerequisite, and no sibling edits these two files. D-NBC-11 records the rule that item 261207-tj7 implements in `orchestrators/reset/reset.ts`, and D-NBC-12 records the change that item 261207-tj8 makes in `shared/session-env.ts`. Do not edit their files. Item 261207-tjb found that the agent regeneration path of D-PG7-07 stays reachable in a current-generation scope, so that row is amended, not superseded. It also flagged the `async: false` clause of D-CF4-05, which this plan amends.

Environment:
- Work from the executor's checkout root. Every path in this plan is relative to it.
- No `node_modules` is needed: neither file is a build input, so the commit hook skips `npm run check:commit`, and the markdown hooks need no Node.
- Never read or write the real `~/.pi` or `~/.pi/agent`. This plan runs no Pi, test, or npm command.
- Write scratch files (diffs, commit messages) only under `$(git rev-parse --git-dir)` or in your session scratchpad, never in the working tree.
- The shell is zsh, where an unquoted `$VAR` does not split into words. Pass file lists as literal arguments.
</context>

## Planner measurements (at `fdd99578`; the executor measures them again)

The gates G1-G23 are in the tasks' `<acceptance_criteria>`, each with its value at `fdd99578` and the value it must have after the work. The planner ran every gate on the real tree at `fdd99578`. Each `grep -c` counts lines, and each pattern matches one table row or the one Context bullet at most, so each exact count is a count of rows.

The planner also built a scratch repository outside this one from the two files at `fdd99578`, applied the three tasks there with the exact texts below, and committed each. Every gate reached its EXPECT value: after Task 1 the PROJECT.md diff had 1 removed and 3 added rows, and after Task 2 it had 31 and 33, plus the old and new Context bullet. The repository's own pre-commit hooks then ran on both files (trailing-whitespace, end-of-file-fixer, texthooks, mdformat, markdownlint-cli2) and changed nothing. A TC-9 row written with no padding was padded by mdformat to 289 characters, and no other line changed. The guards were checked by mutation on the copy: a stray blank line makes G13c print 1, and an edit to D-BG-807 makes G23 print 2.

The new TC-9 text is 270 characters. The widest cells of the 6.6 table (the TC-7 text and the separator) are 274, so mdformat keeps the table width at 289 characters per row. A TC-9 text longer than 274 characters would make mdformat pad all 11 rows again. That is why G17 exists.

## Row verdicts

Line numbers are at `fdd99578`. Task 1 edits line 2733 in place and adds two lines after 2742, so these lines do not move. Dates: a note carries the date of the newest D-NBC row that it cites (D-NBC-01 to D-NBC-05, D-NBC-09, and D-NBC-10 are dated 2026-12-05; D-NBC-06 to D-NBC-08 are dated 2026-12-06).

| Row | Line | Outcome now | Verdict | Cites | What changed, and what still holds | Evidence at `fdd99578` |
|---|---|---|---|---|---|---|
| Context bullet "v1.3 user-contract (D-30 binding)" (revision) | 2030 | not a table row | Amended | D-NBC-01; RMV-01 | The user-contract docs still bind every `ctx.ui.notify` call. The `console.warn` of `persistence/migrate.ts` is gone, so no `console.warn` is sanctioned. | no `persistence/migrate` file; AGENTS.md names the `console.error` of `shared/debug-log.ts` as the one console call (OBS-01) |
| D-21-04 | 2084 | `-- Locked` plus padding | Amended | D-NBC-01; RMV-01 | BLOCK B-2 existed for the `console.warn` of `persistence/migrate.ts`, which is gone with every exemption for it. The stock-rules baseline still holds. | no `persistence/migrate` file; `eslint.config.js` labels only BLOCK C and BLOCK F |
| D-UTR-07 | 2128 | `-- Locked` plus padding | Superseded | D-NBC-01, D-NBC-06; RMV-01, RMV-02 | Both refined types typed code that is gone. | `buildConfigFromState` only in the fence lists |
| D-CF6-02 (revision) | 2391 | `-- Locked` | Amended | D-NBC-08; RMV-03 | The silent skip of a file-source defect and the `{malformed mcp}` verdict still hold. The residual about the report of the AMIG-01 move left with the move. | `features/mcp-server/invalid-configs.feature`; BACKLOG MCPMIG-01 |
| D-CF4-05 (revision) | 2405 | `-- Locked` | Amended | D-NBC-10, D-NBC-01; GEN-03, RST-02 | The launch-mode rule still holds. An `async: false` agent file from an earlier release sits only in a scope of another generation, where `update` and `reinstall` refuse, and reset writes it again. | GEN-03 gate; D-NBC-09 (3 is the last released value); flagged by 261207-tjb |
| D-CF5-08 | 2435 | `-- Deferred` | Superseded | D-NBC-10, D-NBC-01; GEN-03, RST-03 | Such an install exists only in a released scope, which is of another generation, so `reinstall` refuses there. Reset stages every hook group with the current matcher sets. | GEN-03 gate; reset rebuild |
| D-MB-04 | 2459 | `-- Locked` | Amended | D-NBC-09; GEN-05, RMV-04 | The Claude-form record still holds. The MREC-02 path for an earlier record that lists no servers is gone. | `state-io.ts` requires `mcpServerConfigs` and `mcpBundle` |
| D-MB-12 | 2467 | `-- Locked (user review 2026-11-06)` | Amended | D-NBC-01, D-NBC-06, D-NBC-08; RMV-01, RMV-02, RMV-03 | A child still writes no file. The three migrations that the row names are gone. | `reconcile/load.ts` child path |
| D-P3-01, D-P3-02 | 2488 | `-- Locked (user review 2026-11-06)` | Amended | D-NBC-08, D-NBC-09; RMV-03, GEN-05 | The neutral verdict still holds. The legacy basis reading and the AMIG-01 writer are gone. | `state-io.ts:166` |
| D-BG-703 | 2527 | `✓ Good` | Amended | D-NBC-10; GEN-02, GEN-03 | A newer state no longer fails as `{unreadable}`. Installed components still work: the scope keeps its staged skills and commands. Its measured `schemaVersion` 4 is now the current generation. | `state-generation.ts`, `state-generation-remedy.ts` |
| D-BG-704 | 2528 | `✓ Good` | Superseded | D-NBC-01, D-NBC-10; RMV-01, RMV-08 | The migration and its steps file are deleted. | no `state-migration` file |
| D-BG-705 (revision) | 2529 | `✓ User decided` | Amended | D-NBC-10; GEN-02 | A scope of another generation keeps its staged skills and commands, and the GEN-02 warning reports it. Any other `state.json` that does not load still leaves the scope out. | `orchestrators/discover.ts` `offersStagedResources` |
| D-BG-901 | 2530 | `✓ Good` | Superseded | D-NBC-08; RMV-03, RMV-08 | No move, so no `mcp-migration` result and no scenario. | no `legacy-move` or `mcp-migration` file |
| D-BG-902 (revision) | 2531 | `✓ Good` | Superseded | D-NBC-08; RMV-03, RMV-08 | No load moves entries, so both scenarios are deleted. | commit 9fdcc298; `legacy-entries.feature` |
| D-BG-903 (revision) | 2532 | `✓ Good` | Superseded | D-NBC-08; RMV-03, RMV-08 | The move's scenarios are deleted. The `mcp.json` scenarios that replace them also carry `@mcp`, which the note states as a fact. | `legacy-entries.feature`, `reset-earlier-releases.feature` |
| D-BG-904 | 2533 | `✓ Good` | Superseded | D-NBC-08; RMV-03, RMV-08 | The scenario is deleted. | as for D-BG-901 |
| D-BG-905 (revision) | 2534 | `✓ Good` | Amended | D-NBC-08; RMV-03, RST-05 | Reset removes the marked entries by the same rule: two-space JSON, a `comments-dropped` notice, and each unmarked entry keeps its content and its place. The move's scenario and steps file are deleted. | `orchestrators/reset/legacy/mcp-json.ts`; `reset-earlier-releases.feature:16` |
| D-BG-906 | 2535 | `✓ Good` | Superseded | D-NBC-08; RMV-03, RMV-08 | The scenarios are deleted. | as for D-BG-901 |
| D-BG-907 | 2536 | `✓ Good` | Superseded | D-NBC-08; RMV-03, RMV-08 | The unit test file it names is deleted. | as for D-BG-901 |
| D-BG-802 | 2592 | `✓ Good` | Amended | D-NBC-06; RMV-02, RST-06 | No load rebuilds the config. The dependency rule still holds in reset's writer. | `earlier-state.ts:141` `declaredEntry` |
| D-BG-803 (revision) | 2593 | `✓ Good` | Amended | D-NBC-06; RMV-02, RST-06 | Reset's writer keeps the `{}` rule. `migrate-config.ts` is gone, and the README is back to three readers. | `earlier-state.ts:141`; `orchestrators/reconcile/README.md:62`; commit af76d98e |
| D-BG-804 (revision) | 2594 | `✓ Good` | Amended | D-NBC-06; RMV-02, RST-06 | Reset's writer carries no `autoupdate`, so the first rule no longer holds. The `--local` rules and the declaration of every recorded marketplace still hold. The scenarios are deleted, and unit tests pin the rules. | `configFromEarlierState`; `reset-earlier-releases.feature:127` |
| D-BG-805 (revision) | 2595 | `✓ Good` | Amended | D-NBC-06; RMV-02, RST-06 | "Only an absent base config" still guards reset's write. No load rebuilds a config the user deletes. The edit scenarios are deleted. | `orchestrators/reset/sweep.ts` `projectedConfig` |
| D-BG-806 (revision) | 2596 | `✓ Good` | Superseded | D-NBC-06; RMV-02, RMV-08 | The scenarios that this row shaped are deleted. A new session still stands in for `/reload` elsewhere in the suite, but that is the suite's convention, not this row's rule. | commit 601808b3 |
| D-BG-807 (revision) | 2597 | `✓ Good` | Unchanged | none | The rule holds, and both coverage scenarios still exist, now in `features/plugin/configuration.feature`. The row names no file, so it is still accurate. | `configuration.feature:305` and `:324` |
| D-BG-808 | 2598 | `✓ Good` | Superseded | D-NBC-06; RMV-02, RMV-08 | Its feature file is deleted. The coverage that survives lives in two other features. | `missing-config.feature`, `configuration.feature:305` |
| D-PG1-12 | 2627 | `-- Locked` | Amended | D-NBC-08; RMV-03 | Defaults at restage still hold. The AMIG-01 move no longer restages, and the reset rebuild does. | reset rebuild |
| D-PG7-07 | 2654 | `-- Locked (maintainer review 2026-11-16, confirmed)` | Amended | D-NBC-10, D-NBC-01; GEN-03, RST-02 | The rename at restage still runs in a current scope. Files under the old name exist only in scopes of another generation. | finding of 261207-tjb |
| D-PG9-01 | 2667 | `-- Locked (maintainer review 2026-11-16, confirmed)` | Amended | D-NBC-08, D-NBC-10; RMV-03, GEN-03 | The `lazy-keep-alive` default still holds. AMIG-01 leaves its list of restages. | reset rebuild |
| D-PG10-24 | 2680 | `-- Locked (maintainer review 2026-11-16, confirmed)` | Amended | D-NBC-10, D-NBC-01; GEN-03, RST-03 | `reinstall` refuses in that scope, and reset installs the plugin again. The plugin index version 8 still holds. | `completion-cache.ts` |
| D-PG10-25 | 2681 | `-- Locked (maintainer review 2026-11-16, fail closed)` | Amended | D-NBC-08; RMV-03 | The fail-closed rule still holds. Its AMIG-01 references are stale. | `UnreadablePluginOptionsError` remedy still names `reinstall` |
| D-SG-11 | 2695 | `Phase 3: every .git copy drops ...` | Amended | D-NBC-03, D-NBC-10; RST-02, GEN-03 | The `core.*` drop still holds. `isomorphic-git` clones exist only in released scopes, where reset removes them. | `platform/git.ts:735` |

Totals: 11 superseded (D-UTR-07, D-CF5-08, D-BG-704, D-BG-806, D-BG-808, D-BG-901, D-BG-902, D-BG-903, D-BG-904, D-BG-906, D-BG-907) and 19 amended (D-21-04, D-CF6-02, D-CF4-05, D-MB-04, D-MB-12, D-P3-01 with D-P3-02, D-BG-703, D-BG-705, D-BG-802, D-BG-803, D-BG-804, D-BG-805, D-BG-905, D-PG1-12, D-PG7-07, D-PG9-01, D-PG10-24, D-PG10-25, D-SG-11). D-BG-807 stays as it is. The Context bullet is amended. "(revision)" marks the 11 rows and the bullet that the coordinator's revision adds. The item's own 20 rows are 8 superseded and 12 amended.

## Exact texts

Copy each text verbatim, with its backticks and quotes. Every `|` in T-11 and T-12 is a cell border.

T-01A, the note at the end of the D-NBC-01 Decision cell:

```text
Amended by D-NBC-11 (2026-12-07): with no `--scope`, `reset` resets only the scopes of another generation, or both scopes when neither is of another generation. The order above holds whenever both scopes reset.
```

T-11, the new row after D-NBC-10 (one line):

```text
| **D-NBC-11 (new-backwards-compatibility, quick task 261207-tj7, user decision 2026-12-07; amends RST-01 and D-NBC-01, reversible; RST-01, GEN-02): a `reset` with no `--scope` resets only the scopes of another generation**: With no `--scope`, `/claude:plugin reset` resets only the scopes whose `state.json` is of another generation: earlier, newer, or unknown. These are the scopes that the GEN-02 load warning names (`otherGenerationScopes` in `orchestrators/state-generation.ts`). When neither scope is of another generation, it resets both scopes. A `state.json` that fails to load for another reason does not count as another generation. `--scope user` or `--scope project` resets exactly that scope and reads no generation. Whenever both scopes reset, the D-NBC-01 order holds: both sweeps run first, project then user, and the user scope rebuilds before the project scope. | A `reset` with no `--scope` used to clear both scopes. After an upgrade, a user runs it in each project, and from the second project on it swept the current user scope again and deleted its plugin data unless `--keep-data` was given. Claude Code has no reset command, so this default is the project's own choice (D-NBC-01). Reversibility: reversible, because only the default scope choice changes. | -- Locked (user decision 2026-12-07) |
```

T-12, the new row after T-11 (one line):

```text
| **D-NBC-12 (new-backwards-compatibility, quick task 261207-tj8, user decision 2026-12-07; upstream parity, completes RMV-06, reversible; AVAR-01, AVAR-03, AVAR-05, RMV-06): `CLAUDE_PROJECT_DIR` is exported whatever the project directory ends in**: `applyMcpAdapterEnv` (`shared/session-env.ts`) gives pi-mcp-adapter `CLAUDE_PROJECT_DIR` also when the project directory ends in `$`, `{`, `$e`, `$en`, `$env`, `{e`, `{en`, or `{env`, as Claude Code does. It still withholds a directory that holds `$env:` or `{env:` (AVAR-05). This removes the ending guard that a code review kept against RMV-06's list ("the guard for unescaped entries"), and the legacy fence lists `PARTIAL_MARKER_TAIL` again (RMV-07). In every entry that the install writes, the AVAR-03 split token (`bridges/mcp/adapter-escape.ts`) keeps the text after the reference from completing a marker. | The guard protected only the `mcp.json` entries that releases before 0.20.0 wrote, which have no split token. They exist only in a scope of another generation (GEN-02, GEN-03), and `/claude:plugin reset` removes them (RST-05). The user chose parity and accepted the residual: until `reset` runs in such a scope, plugin text after the reference in such an entry can complete the ending into a reference to a withheld credential. The servers registered with Pi's built-in MCP resolve `${CLAUDE_PROJECT_DIR}` from the session directory and do not change (D-MB-15). Evidence: `features/mcp-server/configuration.feature` and `test/integration/adapter-expansion-conformance.test.ts`. Reversibility: reversible, because the guard is one condition in `applyMcpAdapterEnv`. | -- Locked (user decision 2026-12-07) |
```

Row notes for Task 2, in file order. A superseded row's Outcome cell becomes the note alone. An amended row's Outcome cell becomes its old Outcome, a period, one space, and the note. The Context bullet keeps its whole text and gains one space and X-CTX at its end. D-BG-807 has no text, because it stays as it is.

X-CTX (amended, line 2030, the `## Context` bullet "v1.3 user-contract (D-30 binding)", which ends with "via `test/lint-rules/lib/frontmatter.js`."):

```text
Amended 2026-12-05 by D-NBC-01 (RMV-01): `persistence/migrate.ts` and its `console.warn` are gone, so no `console.warn` is sanctioned. The one console call is the env-gated `console.error` of `shared/debug-log.ts` (OBS-01).
```

X-21-04 (amended, line 2084):

```text
Amended 2026-12-05 by D-NBC-01 (RMV-01): `persistence/migrate.ts` and its `console.warn` are gone, and so is every exemption for them. `eslint.config.js` now labels only BLOCK C and BLOCK F.
```

X-UTR-07 (superseded, line 2128):

```text
Superseded 2026-12-06 by D-NBC-01 and D-NBC-06 (RMV-01, RMV-02): the state migration, the config migration, and `buildConfigFromState` are gone, so neither refined type exists. Reset's own reader projects `state.json` to a config (RST-06, `orchestrators/reset/legacy/earlier-state.ts`).
```

X-CF6-02 (amended, line 2391):

```text
Amended 2026-12-06 by D-NBC-08 (RMV-03): the AMIG-01 move is gone, so the residual about its report (BACKLOG MCPMIG-01) no longer applies. The rule stands.
```

X-CF4-05 (amended, line 2405):

```text
Amended 2026-12-05 by D-NBC-10 and D-NBC-01 (GEN-03, RST-02): an agent file that an earlier release wrote sits in a scope of another generation, where `update` and `reinstall` refuse. `/claude:plugin reset` removes it, and its rebuild writes the agent again under the current rule. The rest stands.
```

X-CF5-08 (superseded, line 2435):

```text
Superseded 2026-12-05 by D-NBC-10 and D-NBC-01 (GEN-03, RST-03): such an install sits in a scope of another generation, where `reinstall` refuses, and `/claude:plugin reset` stages every hook group again with the current matcher sets.
```

X-MB-04 (amended, line 2459):

```text
Amended 2026-12-05 by D-NBC-09 (GEN-05, RMV-04): every record holds `mcpServerConfigs` and `mcpBundle`, and readers use the record alone, so the MREC-02 path for an earlier record that lists no servers is gone. `/claude:plugin reset` rebuilds such a record (D-NBC-10).
```

X-MB-12 (amended, line 2467):

```text
Amended 2026-12-06 by D-NBC-01, D-NBC-06, and D-NBC-08 (RMV-01, RMV-02, RMV-03): `loadState`'s migration, the MIG-01 config migration, and the AMIG-01 move are gone, so no load runs them. A child still skips autoapply and the D-PG10-25 hold-back, and its grants step does nothing.
```

X-P3 (amended, line 2488, the row of D-P3-01 and D-P3-02):

```text
Amended 2026-12-06 by D-NBC-08 and D-NBC-09 (RMV-03, GEN-05): the AMIG-01 dropped-server write is gone, and `compatibilityBasis` is a required `"neutral"`, so no record keeps the adapter reading. `/claude:plugin reset` rebuilds a record from an earlier release (D-NBC-10).
```

X-BG-703 (amended, line 2527):

```text
Amended 2026-12-05 by D-NBC-10 (GEN-02, GEN-03): a `state.json` of a newer or unknown generation no longer fails as `{unreadable}`. The load prints one warning per scope and keeps the staged skills and commands, and every command but reset, help, and reload refuses with a remedy to move `state.json` aside, then run `/claude:plugin reset`. The measured `schemaVersion` 4 is now the current generation (D-NBC-09).
```

X-BG-704 (superseded, line 2528):

```text
Superseded 2026-12-05 by D-NBC-01 and D-NBC-10 (RMV-01, RMV-08): no code converts an older `state.json`, so `plugin/state-migration.steps.ts` and this step are deleted. The load warns instead, and `/claude:plugin reset` rebuilds the scope.
```

X-BG-705 (amended, line 2529):

```text
Amended 2026-12-05 by D-NBC-10 (GEN-02): a scope whose `state.json` is of another generation, newer included, still offers its staged skills and commands, and the load reports it with the GEN-02 warning (`offersStagedResources` in `orchestrators/discover.ts`). A `state.json` that fails to load for any other reason still leaves the scope out.
```

X-BG-901 (superseded, line 2530):

```text
Superseded 2026-12-06 by D-NBC-08 (RMV-03, RMV-08): no load moves `mcp.json` entries, so no `mcp-migration` result exists and the move's scenarios are deleted. `/claude:plugin reset` removes the entries an earlier release marked (RST-05).
```

X-BG-902 (superseded, line 2531):

```text
Superseded 2026-12-06 by D-NBC-08 (RMV-03, RMV-08): no load moves `mcp.json` entries, so both scenarios are deleted with `features/mcp-server/legacy-move.feature`. `features/mcp-server/legacy-entries.feature` pins that a load leaves the file as it is, and `/claude:plugin reset` removes the marked entries (RST-05).
```

X-BG-903 (superseded, line 2532):

```text
Superseded 2026-12-06 by D-NBC-08 (RMV-03, RMV-08): the move's scenarios are deleted with `features/mcp-server/legacy-move.feature`. The `mcp.json` scenarios that replace them, in `features/mcp-server/legacy-entries.feature` and `features/plugin/reset-earlier-releases.feature`, also carry `@mcp`.
```

X-BG-904 (superseded, line 2533):

```text
Superseded 2026-12-06 by D-NBC-08 (RMV-03, RMV-08): no load moves `mcp.json` entries, so this scenario is deleted. `/claude:plugin reset` removes the marked entries and installs each plugin again (RST-05, RST-03).
```

X-BG-905 (amended, line 2534):

```text
Amended 2026-12-06 by D-NBC-08 (RMV-03, RST-05): no load moves the entries, so the move's scenario and `mcp-server/legacy-move.steps.ts` are deleted. `/claude:plugin reset` removes the marked entries by the same rule (`removeLegacyMcpJsonEntries` in `orchestrators/reset/legacy/mcp-json.ts`), and `features/plugin/reset-earlier-releases.feature` compares the whole text of `mcp.json`.
```

X-BG-906 (superseded, line 2535):

```text
Superseded 2026-12-06 by D-NBC-08 (RMV-03, RMV-08): no load moves `mcp.json` entries in either scope, so these scenarios are deleted. `/claude:plugin reset` removes the marked entries of each scope (RST-05).
```

X-BG-907 (superseded, line 2536):

```text
Superseded 2026-12-06 by D-NBC-08 (RMV-03, RMV-08): the move and `test/orchestrators/reconcile/mcp-migration.test.ts` are deleted, so no case is left out of scope. `/claude:plugin reset` removes the marked entries (RST-05).
```

X-BG-802 (amended, line 2592):

```text
Amended 2026-12-06 by D-NBC-06 (RMV-02, RST-06): no load rebuilds the config. Only `/claude:plugin reset` writes `claude-plugins.json` from `state.json`, when the base config is absent, and it leaves out a dependency record by this rule (D-NBC-04, `orchestrators/reset/legacy/earlier-state.ts`).
```

X-BG-803 (amended, line 2593):

```text
Amended 2026-12-06 by D-NBC-06 (RMV-02, RST-06): `migrate-config.ts` is gone, and `orchestrators/reconcile/README.md` names three readers again. Only `/claude:plugin reset` writes the config from `state.json`, and its reader keeps this rule (`declaredEntry` in `orchestrators/reset/legacy/earlier-state.ts`).
```

X-BG-804 (amended, line 2594):

```text
Amended 2026-12-06 by D-NBC-06 (RMV-02, RST-06): no load rebuilds the config. `/claude:plugin reset` writes it from `state.json` with no marketplace `autoupdate`, so the field of a release-0.4.3 record no longer reaches the config. The `--local` rules still hold there (`configFromEarlierState` in `orchestrators/reset/legacy/earlier-state.ts`). Unit tests pin them, because their scenarios are deleted.
```

X-BG-805 (amended, line 2595):

```text
Amended 2026-12-06 by D-NBC-06 (RMV-02, RST-06): no load rebuilds a config the user deletes. Only `/claude:plugin reset` writes it from `state.json`, and only when the base config is absent. The edit scenarios are deleted with `features/plugin/config-migration.feature`.
```

X-BG-806 (superseded, line 2596):

```text
Superseded 2026-12-06 by D-NBC-06 (RMV-02, RMV-08): no load rebuilds the config, so the scenarios that this row shaped are deleted with `features/plugin/config-migration.feature`.
```

D-BG-807 (line 2597): no text. The row stays byte for byte (G23).

X-BG-808 (superseded, line 2598):

```text
Superseded 2026-12-06 by D-NBC-06 (RMV-02, RMV-08): no load rebuilds the config, so `features/plugin/config-migration.feature` is deleted. `features/plugin/missing-config.feature` pins the stop on a missing config, and `features/plugin/configuration.feature` keeps the report of a config that is not valid.
```

X-PG1-12 (amended, line 2627):

```text
Amended 2026-12-06 by D-NBC-08 (RMV-03): no load moves an `mcp.json` entry, so no load writes the default. The `/claude:plugin reset` rebuild writes it in every entry it restages (D-NBC-01).
```

X-PG7-07 (amended, line 2654):

```text
Amended 2026-12-05 by D-NBC-10 and D-NBC-01 (GEN-03, RST-02): an agent file that an earlier release wrote under the old name sits in a scope of another generation, where `update`, `reinstall`, and `apply` refuse, so `/claude:plugin reset` writes it again under the new name. The restage that renames an agent still runs in a current scope.
```

X-PG9-01 (amended, line 2667):

```text
Amended 2026-12-06 by D-NBC-08 and D-NBC-10 (RMV-03, GEN-03): the AMIG-01 move is gone, so an entry that an earlier release wrote gets the default only when `/claude:plugin reset` rebuilds it. The other restages still write it.
```

X-PG10-24 (amended, line 2680):

```text
Amended 2026-12-05 by D-NBC-10 and D-NBC-01 (GEN-03, RST-03): an earlier partial install sits in a scope of another generation, where `reinstall`, `enable`, and `update` refuse, so `/claude:plugin reset` installs it again under the current rules. The completion cache's plugin index version 8 still holds.
```

X-PG10-25 (amended, line 2681):

```text
Amended 2026-12-06 by D-NBC-08 (RMV-03): no AMIG-01 move runs before the hold-back, and AMIG-01 no longer amends APL-D1. The rest stands.
```

X-SG-11 (amended, line 2695; its old Outcome ends with "(`reinstall`, `apply`)" and has no period):

```text
Amended 2026-12-05 by D-NBC-03 and D-NBC-10 (RST-02, GEN-03): a clone that `isomorphic-git` made sits only in a scope of another generation, where `/claude:plugin reset` removes it and clones again with system git, so no current scope keeps one. Every `.git` copy still drops the `core.*` keys (`COPIED_CLONE_KEYS` in `platform/git.ts`).
```

T-TC9, the new text of the TC-9 cell (270 characters):

```text
Completion MUST NOT reject when a scope's `state.json` does not load: Pi does not await the lookup, and a rejection ends the Pi process (NFR-2). That scope offers no completion, and the other scope offers its own. The load and the command the user runs report the state.
```

## Commit messages

Write each message to a file under `$(git rev-parse --git-dir)` and commit with `git commit -F <file>`. End each message with the attribution trailer that your session gives.

Task 1:

```text
docs: record the reset scope choice and the project dir export

Add two decision rows. A reset with no --scope now resets only the scopes
whose state.json is of another generation, or both scopes when neither is.
CLAUDE_PROJECT_DIR is exported whatever the project directory ends in, as
Claude Code does. The reset decision row notes the change to its default.
```

Task 2:

```text
docs: mark the older decisions that later decisions replaced

Thirty decision rows and one context note still described removed
behavior: the state and config migrations, the load-time mcp.json move,
and remedies that a scope of another generation now refuses. Each now
says whether a later decision superseded or amended it, names that
decision, and says what changed. One more row was checked and is still
accurate, so it stays as it is.
```

Task 3:

```text
docs(prd): say completion offers nothing when state does not load

A state.json that does not load no longer makes tab completion reject.
Pi does not await the lookup, and a rejection would end the Pi process,
so the scope offers no completion instead. Say so in TC-9.
```

## Design (planner's discretion; the SUMMARY reports each item as a choice)

1. No tracer task: the plan changes no code layer, so a thin end-to-end slice has nothing to prove. The three tasks are independent edits with text gates.
2. Note format: "Superseded <date> by D-NBC-xx (<requirement IDs>): <what replaced it>." and "Amended <date> by D-NBC-xx (<requirement IDs>): <what changed>." This puts the D-NBC citation first, as the item asks, and keeps the house style of the existing notes (D-77-01, D-MB-21, D-BG-701, D-BG-801): a date, then the IDs, then a colon. A superseded row loses its old Outcome, as D-MB-21 and D-BG-701 did. An amended row keeps it, as D-BG-801 did.
3. "Partly still true" counts only a part that still happens in a current scope. A clause that holds only because the command now refuses, such as "not healed by reconcile" in D-CF5-08, does not count. So D-CF5-08 is superseded, while D-BG-703, D-PG7-07, and D-PG10-24 are amended.
4. TC-9 cites NFR-2 and no decision-log ID. M-3, which the item names as a source, lives in an untracked log, and the PRD cites only durable IDs. The text keeps the spirit of the old rule: the state is not hidden, because the load and the command report it.
5. The D-NBC-01 note goes at the end of its Decision cell, after the amendment of 2026-12-07 that the cell already holds, as D-NBC-04 carries its RST-06 amendment.
6. The two new rows cite the quick tasks that implement them, as D-NSC-01 does ("quick task 261125-i5j, user decision 2026-11-25").
7. D-BG-807 stays as it is. Its rule (the load reports an invalid config with the existing row and changes nothing) holds, and both of its coverage scenarios still exist in `features/plugin/configuration.feature` (lines 305 and 324), moved there from the deleted migration feature. The row names no file, so it is still accurate. G23 guards it.
8. D-BG-806 and D-BG-903 are superseded although a convention they used lives on: a new session still stands in for `/reload` across the suite, and the scenarios that replace the move's still carry `@mcp`. Each row decided something only for the removed migration or move scenarios, so its own rule has nothing left to govern. The D-BG-903 note states the `@mcp` fact so that no reader loses it. D-BG-905 is amended instead, because reset's removal of the marked entries keeps its "byte for byte" rule.
9. The Context bullet is not a table row. Its note goes at the end of the bullet, in the amended form, because the user-contract rule still holds for every `ctx.ui.notify` call. The note covers only what D-NBC-01 changed. The two test files that the bullet also names do not exist in this history, and no D-NBC decision removed them, so `## For the orchestrator` lists them instead.
10. The notes on D-BG-804 and D-BG-805 say "no load rebuilds the config", not "no load writes the config": an autoapply load runs `apply`, whose own steps can still write the config (D-NBC-04 contrasts the reset rebuild with `apply`'s DFEN-04 stamp).

## Source coverage audit

| Source item | Coverage |
|---|---|
| Item: amend PRD TC-9 to say tab completion swallows state errors and offers nothing (NFR-2) | Task 3, T-TC9 |
| Item: annotate the listed IDs, check each, skip any already annotated | Task 2, `## Row verdicts` (20 rows, none already annotated, none fully accurate) |
| Item: record a D-NBC row for the reset with no `--scope` (P7-8 answer) | Task 1, T-11 |
| Item: record a D-NBC row for `CLAUDE_PROJECT_DIR` always exported (P6-13 answer) | Task 1, T-12 |
| Coordinator: "superseded" only when the rule no longer holds, "amended by D-NBC-xx: <what changed>" when part holds | Task 2; Design 2 and 3 |
| Coordinator: read each row and the current code; leave a fully accurate row and say so | `## Row verdicts`: of the item's 20 rows none is fully accurate; of the revision's 11, D-BG-807 is (Design 7, G23) |
| Coordinator revision (approved by the user): also cover D-BG-705, D-BG-803 to D-BG-807, D-BG-902, D-BG-903, D-BG-905, D-CF6-02, D-CF4-05 | Task 2, `## Row verdicts` "(revision)" rows: 3 superseded, 7 amended, D-BG-807 unchanged; G7, G11, G12, G23 |
| Coordinator revision: D-CF4-05's `async: false` clause, flagged by 261207-tjb | Task 2, X-CF4-05 |
| Coordinator revision: the `## Context` bullet that names `persistence/migrate.ts:178` | Task 2, X-CTX; G21, G22; Design 9 |
| Coordinator revision: keep `files_modified` to PROJECT.md and the PRD; re-run both validators | frontmatter; G19; both validators pass on this plan |
| Coordinator revision: the accepted choices (TC-9 cites NFR-2 only; a note carries the date of its newest cited D-NBC row; the superseded and amended split) | Design 2 to 4; `## Row verdicts` dates |
| Coordinator: the two new rows go in the Key Decisions table in the D-NBC format | Task 1; G1-G3, G5-G7 |
| Coordinator: amend D-NBC-01 | Task 1, T-01A; G4 |
| Coordinator: amend the `CLAUDE_PROJECT_DIR` tail-guard or AVAR-05 row if one exists | none exists (`<context>` facts); no edit |
| Coordinator: amend an NFR or AGENTS.md line only if it states the old rule; keep the AGENTS.md byte copies in sync | none states it (`<context>` facts); G20 guards the byte copies |
| Coordinator: docs only, `depends_on: []` | frontmatter; G19 |
| Sources P7-5, P7-7, M-3 | P7-5: Task 2, D-CF6-02 included now that the revision adds it. P7-7: G20. M-3: Task 3 |

## Executor protocol

This item owns the two paths in `files_modified`. It edits no other file.
- Before Task 1, check the precondition of Task 1, then run every gate G1-G23 on your tree and record the values under `## Starting values` in the SUMMARY, with `git rev-parse HEAD`. If a value differs from its HEAD value, stop and report: the anchors and texts of this plan assume the tree at `fdd99578`.
- One commit per task, with the message from `## Commit messages`. Run `SKIP=npm-check${SKIP:+,$SKIP} pre-commit run --files <the task's file>`, restage what a fixer changed, run it again until it passes, then `git add -- <the task's file>` and `git commit -F <message file>` in the foreground with the longest tool timeout. Do not pipe the commit output: pre-commit runs in two passes, and a tail shows only the last one. Read the exit status. Never `--no-verify`, `--amend`, `git add -A`, a bare `git stash`, or a rebase. A failed hook means no commit: fix, restage, and commit again.
- Commit messages name no milestone, phase, plan, wave, or quick task ID.
- Use the Edit tool for every change. Do not write either file whole, and do not use sed to edit.
- If a hook changes a line that this plan does not name, or a gate shows a value that this plan does not state, stop and report it.
- Do not edit `.planning/STATE.md`, `.planning/ROADMAP.md`, `.planning/BACKLOG.md`, `.planning/codebase/*`, `AGENTS.md`, `CHANGELOG.md`, or any README, and do not commit the SUMMARY: the orchestrator owns them.

<!-- plan-criteria-allow: R1 - each exact count counts table rows or diff lines, one per line, and each pattern matches one table row at most -->

<tasks>

<task type="auto">
  <name>Task 1: Record D-NBC-11 and D-NBC-12, and note the change on D-NBC-01</name>
  <precondition>`git diff --quiet fdd99578 HEAD -- .planning/PROJECT.md docs/prd/pi-claude-marketplace-prd.md AGENTS.md` exits 0: the three files match the tree that the planner measured.</precondition>
  <files>.planning/PROJECT.md</files>
  <read_first>
    - `sed -n '2733p;2742,2744p' .planning/PROJECT.md`: the D-NBC-01 row, the D-NBC-10 row, the blank line, and `## Evolution`
    - this plan's `## Exact texts`: T-01A, T-11, and T-12
    - `.agents/skills/committing/SKILL.md`
  </read_first>
  <action>
    1. Amend D-NBC-01, as the coordinator asks. Its Decision cell ends with the sentence that closes "name `/claude:plugin reset` with no `--scope`." and the next characters are " | Claude Code keeps no derived state, so it has no rebuild command." With the Edit tool, insert one space and T-01A right after that closing period, so the Decision cell ends with T-01A and the Rationale cell follows unchanged. That anchor occurs once in the file. Change nothing else in the row. The row is amended, not superseded: its D-NBC-01 order still holds whenever both scopes reset (D-NBC-11).
    2. With the Edit tool, add T-11 as a new line right after the D-NBC-10 row, and T-12 as a new line right after T-11. The blank line and `## Evolution` then follow T-12. Copy both rows verbatim. They record the user decisions of 2026-12-07 in the D-NBC format: the bold ID and its header in parentheses, a colon, and the decision; then the rationale with its reversibility; then the Outcome.
    3. Do not reword any text. Do not touch any other row.
    4. Run pre-commit on `.planning/PROJECT.md` as `## Executor protocol` says, then commit with the Task 1 message.
  </action>
  <verify>
    <automated>test "$(grep -c '^| \*\*D-NBC-11 (new-backwards-compatibility, quick task 261207-tj7, user decision 2026-12-07; ' .planning/PROJECT.md)" -eq 1 && test "$(grep -c '^| \*\*D-NBC-12 (new-backwards-compatibility, quick task 261207-tj8, user decision 2026-12-07; ' .planning/PROJECT.md)" -eq 1 && test "$(awk '/^\| \*\*D-NBC-10 /{a=NR} /^\| \*\*D-NBC-11 /{b=NR} /^\| \*\*D-NBC-12 /{c=NR} /^## Evolution$/{e=NR} END { print (b == a + 1 && c == b + 1 && e == c + 2) ? 1 : 0 }' .planning/PROJECT.md)" -eq 1 && echo present || echo absent # [HEAD=absent EXPECT==present @fdd99578]</automated>
  </verify>
  <acceptance_criteria>
    - G1: `grep -c '^| \*\*D-NBC-11 (new-backwards-compatibility, quick task 261207-tj7, user decision 2026-12-07; ' .planning/PROJECT.md` prints 1 [HEAD=0 EXPECT==1 @fdd99578]
    - G2: `grep -c '^| \*\*D-NBC-12 (new-backwards-compatibility, quick task 261207-tj8, user decision 2026-12-07; ' .planning/PROJECT.md` prints 1 [HEAD=0 EXPECT==1 @fdd99578]
    - G3 (D-NBC-11 and D-NBC-12 follow D-NBC-10, then one blank line, then `## Evolution`): `awk '/^\| \*\*D-NBC-10 /{a=NR} /^\| \*\*D-NBC-11 /{b=NR} /^\| \*\*D-NBC-12 /{c=NR} /^## Evolution$/{e=NR} END { print (b == a + 1 && c == b + 1 && e == c + 2) ? 1 : 0 }' .planning/PROJECT.md` prints 1 [HEAD=0 EXPECT==1 @fdd99578]
    - G4 (the note sits in the Decision cell of D-NBC-01): `grep -E '^\| \*\*D-NBC-01 ' .planning/PROJECT.md | sed 's/\\|//g' | awk -F'|' '{ print (index($2, "Amended by D-NBC-11 (2026-12-07): ") > 0) ? 1 : 0 }'` prints 1 [HEAD=0 EXPECT==1 @fdd99578]
    - G5: `grep -cE '^\| \*\*D-NBC-11 .*otherGenerationScopes.*\| -- Locked \(user decision 2026-12-07\) \|$' .planning/PROJECT.md` prints 1 [HEAD=0 EXPECT==1 @fdd99578]
    - G6: `grep -cE '^\| \*\*D-NBC-12 .*applyMcpAdapterEnv.*AVAR-05.*PARTIAL_MARKER_TAIL.*RST-05.*D-MB-15.*\| -- Locked \(user decision 2026-12-07\) \|$' .planning/PROJECT.md` prints 1 [HEAD=0 EXPECT==1 @fdd99578]
    - G9 (Key Decisions table rows): `awk '/^## Key Decisions$/{t=1} /^## Evolution$/{t=0} t && /^\|/ {n++} END {print n}' .planning/PROJECT.md` prints 689 [HEAD=687 EXPECT==689 @fdd99578]
    - G10: `awk 'END { print NR }' .planning/PROJECT.md` prints 3083 [HEAD=3081 EXPECT==3083 @fdd99578]
    - Diff after Task 1, removed rows: `git diff -U0 fdd99578 -- .planning/PROJECT.md > "$(git rev-parse --git-dir)/tjd-project.diff" && grep -c '^-|' "$(git rev-parse --git-dir)/tjd-project.diff"` prints 1 [HEAD=0 EXPECT==1 @fdd99578]
    - Diff after Task 1, added rows: `git diff -U0 fdd99578 -- .planning/PROJECT.md > "$(git rev-parse --git-dir)/tjd-project.diff" && grep -c '^+|' "$(git rev-parse --git-dir)/tjd-project.diff"` prints 3 [HEAD=0 EXPECT==3 @fdd99578]
    - The Task 1 commit passed its hooks, and its title is `docs: record the reset scope choice and the project dir export`.
  </acceptance_criteria>
  <done>D-NBC-11 and D-NBC-12 follow D-NBC-10 in the Key Decisions table, each with three cells and the Outcome `-- Locked (user decision 2026-12-07)`. The Decision cell of D-NBC-01 ends with the D-NBC-11 note. The commit passed its hooks.</done>
  <reversibility rating="reversible">Two table rows and one sentence in a planning document. The user settled both decisions on 2026-12-07, so this task records them and needs no checkpoint.</reversibility>
</task>

<task type="auto">
  <name>Task 2: Mark the listed rows and the Context bullet as superseded or amended by the decision that replaced them</name>
  <files>.planning/PROJECT.md</files>
  <read_first>
    - `sed -n '2030p;2084p;2128p;2391p;2405p;2435p;2459p;2467p;2488p;2527,2536p;2592,2598p;2627p;2654p;2667p;2680p;2681p;2695p' .planning/PROJECT.md`: the Context bullet and the 31 rows, D-BG-807 included (Task 1 did not move them)
    - this plan's `## Row verdicts` and the X- texts in `## Exact texts`
    - the precedent rows: `grep -nE '^\| \*\*D-(MB-21|BG-701|BG-801) ' .planning/PROJECT.md`
  </read_first>
  <action>
    For each row in `## Row verdicts` with the verdict Superseded or Amended, edit only its last cell, the Outcome cell between the last two `|` of the line, with the row's X- text.
    - Superseded rows (11, per the coordinator's rule that "superseded" goes only on a rule that no longer holds): replace the whole cell content, padding included, so the cell holds one space, the X- text, and one space between its borders. The old Outcome goes away, as in the D-MB-21 and D-BG-701 rows.
    - Amended rows (19, per the coordinator's rule for a row that is partly still true): keep the old Outcome, add a period after it, drop any run of padding after it, then add one space, the X- text, and one space before the closing `|`. The D-BG-801 row shows the pattern. D-BG-705's Outcome `✓ User decided` becomes `✓ User decided.` and then the note.
    - D-BG-807: leave the row byte for byte, as the coordinator asks for a row that is still accurate. Design 7 gives the reason, and the SUMMARY says so.
    - The `## Context` bullet at line 2030 (the coordinator's revision): with one Edit call whose old_string is "as the binding closed sets via `test/lint-rules/lib/frontmatter.js`." (it occurs once in the file), append one space and X-CTX after that closing period. Change nothing else in the bullet, including the two test file names that it still holds (Design 9).
    Use one Edit call per row. Make each old_string unique by starting it 40 or more characters before the end of the row's Rationale cell and ending it at the row's closing `|`, copied from the read_first output. Rows D-21-04 and D-UTR-07 hold a long run of spaces after `-- Locked`: put the whole run in old_string and none of it in new_string. Rows 2527 to 2536 and 2592 to 2598 are consecutive lines, so check that each old_string ends at the closing `|` of its own row.
    Edit no other row or line. The rows and files that `## For the orchestrator` lists are outside this item. Do not reword any X- text.
    Run pre-commit on `.planning/PROJECT.md` as `## Executor protocol` says, then commit with the Task 2 message.
  </action>
  <verify>
    <automated>test "$(grep -cE '^\| \*\*D-(UTR-07|CF5-08|BG-704|BG-80[68]|BG-90[123467]) .*\| Superseded 2026-12-0[56] by D-NBC-[0-9]{2} [^|]*\|$' .planning/PROJECT.md)" -eq 11 && test "$(grep -cE '^\| \*\*D-(21-04|CF6-02|CF4-05|MB-04|MB-12|P3-01, D-P3-02|BG-70[35]|BG-80[2345]|BG-905|PG1-12|PG7-07|PG9-01|PG10-24|PG10-25|SG-11) .*\| (-- Locked|✓ Good|✓ User decided|Phase 3: every)[^|]*Amended 2026-12-0[56] by D-NBC-[0-9]{2}[^|]*\|$' .planning/PROJECT.md)" -eq 19 && test "$(grep -c '^- \*\*v1\.3 user-contract (D-30 binding):\*\* .*.test/lint-rules/lib/frontmatter\.js.\. Amended 2026-12-05 by D-NBC-01 (RMV-01): .persistence/migrate\.ts. and its .console\.warn. are gone, so no .console\.warn. is sanctioned\. The one console call is the env-gated .console\.error. of .shared/debug-log\.ts. (OBS-01)\.$' .planning/PROJECT.md)" -eq 1 && echo present || echo absent # [HEAD=absent EXPECT==present @fdd99578]</automated>
  </verify>
  <acceptance_criteria>
    - G11 (superseded notes fill the Outcome cell): `grep -cE '^\| \*\*D-(UTR-07|CF5-08|BG-704|BG-80[68]|BG-90[123467]) .*\| Superseded 2026-12-0[56] by D-NBC-[0-9]{2} [^|]*\|$' .planning/PROJECT.md` prints 11 [HEAD=0 EXPECT==11 @fdd99578]
    - G12 (amended notes follow the old Outcome in the Outcome cell): `grep -cE '^\| \*\*D-(21-04|CF6-02|CF4-05|MB-04|MB-12|P3-01, D-P3-02|BG-70[35]|BG-80[2345]|BG-905|PG1-12|PG7-07|PG9-01|PG10-24|PG10-25|SG-11) .*\| (-- Locked|✓ Good|✓ User decided|Phase 3: every)[^|]*Amended 2026-12-0[56] by D-NBC-[0-9]{2}[^|]*\|$' .planning/PROJECT.md` prints 19 [HEAD=0 EXPECT==19 @fdd99578]
    - G21 (the Context bullet ends with X-CTX; each `.` in place of a backtick matches it): `grep -c '^- \*\*v1\.3 user-contract (D-30 binding):\*\* .*.test/lint-rules/lib/frontmatter\.js.\. Amended 2026-12-05 by D-NBC-01 (RMV-01): .persistence/migrate\.ts. and its .console\.warn. are gone, so no .console\.warn. is sanctioned\. The one console call is the env-gated .console\.error. of .shared/debug-log\.ts. (OBS-01)\.$' .planning/PROJECT.md` prints 1 [HEAD=0 EXPECT==1 @fdd99578]
    - G7 (the 31 rows and D-NBC-01 to D-NBC-12 each keep three cells): `grep -E '^\| \*\*D-(NBC-(0[1-9]|1[0-2])|UTR-07|CF4-05|CF5-08|CF6-02|BG-70[345]|BG-80[2-8]|BG-90[1-7]|PG10-24|21-04|MB-04|MB-12|P3-01, D-P3-02|PG1-12|PG7-07|PG9-01|PG10-25|SG-11) ' .planning/PROJECT.md | sed 's/\\|//g' | awk -F'|' 'NF == 5 && $NF == "" { ok++ } END { print ok + 0 }'` prints 43 [HEAD=41 EXPECT==43 @fdd99578]
    - G8 (no Key Decisions row gains or loses a cell border): `awk '/^## Key Decisions$/{t=1} /^## Evolution$/{t=0} t && /^\|/ { s=$0; gsub(/\\\|/,"",s); if (gsub(/\|/,"",s) != 4) bad++ } END { print bad + 0 }' .planning/PROJECT.md` prints 8 [HEAD=8 EXPECT==8 @fdd99578 GUARD MUTATION: a note that adds a bare pipe to any row prints 9]
    - G13a (diff after Task 2, removed rows): `git diff -U0 fdd99578 -- .planning/PROJECT.md > "$(git rev-parse --git-dir)/tjd-project.diff" && grep -c '^-|' "$(git rev-parse --git-dir)/tjd-project.diff"` prints 31 [HEAD=0 EXPECT==31 @fdd99578]
    - G13b (diff after Task 2, added rows): `git diff -U0 fdd99578 -- .planning/PROJECT.md > "$(git rev-parse --git-dir)/tjd-project.diff" && grep -c '^+|' "$(git rev-parse --git-dir)/tjd-project.diff"` prints 33 [HEAD=0 EXPECT==33 @fdd99578]
    - G13c (no changed line outside a table row and the Context bullet): `git diff -U0 fdd99578 -- .planning/PROJECT.md > "$(git rev-parse --git-dir)/tjd-project.diff" && awk '/^(---|\+\+\+) /{next} /^[-+]/ && !/^[-+]\|/ && !/^[-+]- \*\*v1\.3 user-contract / {n++} END {print n+0}' "$(git rev-parse --git-dir)/tjd-project.diff"` prints 0 [HEAD=0 EXPECT==0 @fdd99578 GUARD MUTATION: a stray blank line or an edited heading prints 1 or more]
    - G22 (the Context bullet is the one changed line outside the table): `git diff -U0 fdd99578 -- .planning/PROJECT.md > "$(git rev-parse --git-dir)/tjd-project.diff" && awk '/^[-+]- \*\*v1\.3 user-contract / {n++} END {print n+0}' "$(git rev-parse --git-dir)/tjd-project.diff"` prints 2 [HEAD=0 EXPECT==2 @fdd99578]
    - G23 (D-BG-807 stays byte for byte): `git diff -U0 fdd99578 -- .planning/PROJECT.md > "$(git rev-parse --git-dir)/tjd-project.diff" && awk '/^[-+]\| \*\*D-BG-807 / {n++} END {print n+0}' "$(git rev-parse --git-dir)/tjd-project.diff"` prints 0 [HEAD=0 EXPECT==0 @fdd99578 GUARD MUTATION: any edit to the D-BG-807 row prints 2]
    - The Task 2 commit passed its hooks, and its title is `docs: mark the older decisions that later decisions replaced`.
  </acceptance_criteria>
  <done>Each of the 30 annotated rows names the D-NBC decision that replaced it in its Outcome cell: 11 superseded and 19 amended, with each row's three cells intact. The Context bullet ends with X-CTX. D-BG-807 and every other line are unchanged. The commit passed its hooks.</done>
  <reversibility rating="reversible">Notes appended to or replacing one cell of 30 rows, and one note appended to a bullet, in a planning document. A revert restores them.</reversibility>
</task>

<task type="auto">
  <name>Task 3: Rewrite PRD TC-9 as NFR-2 amended it</name>
  <files>docs/prd/pi-claude-marketplace-prd.md</files>
  <read_first>
    - `sed -n '595,609p' docs/prd/pi-claude-marketplace-prd.md`: the 6.6 Tab Completion table
    - `grep -n 'NFR-2\*\*' docs/prd/pi-claude-marketplace-prd.md`: the NFR-2 row that TC-9 cites
    - `sed -n '104,118p' extensions/pi-claude-marketplace/edge/register.ts` and `sed -n '256,268p' extensions/pi-claude-marketplace/edge/completions/data.ts`: the behavior the new text describes
    - this plan's T-TC9 in `## Exact texts`
  </read_first>
  <action>
    1. With the Edit tool, replace the whole TC-9 line of the 6.6 table (the line that starts with "| **TC-9** | ") with "| **TC-9** | ", then T-TC9, then " |". The item asks TC-9 to say that tab completion swallows a state error and offers nothing (NFR-2). T-TC9 says so per scope, which is what `scopeMarketplaces` does, and it keeps the reason the old rule had: the load and the command still report the state.
    2. Run pre-commit on `docs/prd/pi-claude-marketplace-prd.md` as `## Executor protocol` says. mdformat pads the TC-9 row to the table width of 289 characters, and it must change no other line. If it pads the other rows again, the text is not T-TC9: stop and compare.
    3. Leave TC-8, the rest of 6.6, and PS-4 as they are. Commit with the Task 3 message.
  </action>
  <verify>
    <automated>test "$(grep -E '^\| \*\*TC-9\*\* ' docs/prd/pi-claude-marketplace-prd.md | grep -c 'NFR-2')" -eq 1 && test "$(awk '/^### 6\.6 Tab Completion$/{t=1; next} /^#### /{t=0} t && /^\|/ { if (length($0) == 289) ok++ } END { print ok + 0 }' docs/prd/pi-claude-marketplace-prd.md)" -eq 11 && echo present || echo absent # [HEAD=absent EXPECT==present @fdd99578]</automated>
  </verify>
  <acceptance_criteria>
    - G14 (the old rule leaves TC-9): `grep -E '^\| \*\*TC-9\*\* ' docs/prd/pi-claude-marketplace-prd.md | grep -c 'MUST propagate'` prints 0 [HEAD=1 EXPECT==0 @fdd99578]
    - G15 (PS-4 keeps its own rule): `grep -c 'MUST propagate' docs/prd/pi-claude-marketplace-prd.md` prints 1 [HEAD=2 EXPECT==1 @fdd99578]
    - G16: `grep -cE '^\| \*\*TC-9\*\* \| Completion MUST NOT reject when a scope.s .state\.json. does not load: Pi does not await the lookup, and a rejection ends the Pi process \(NFR-2\)\. That scope offers no completion, and the other scope offers its own\. The load and the command the user runs report the state\. +\|$' docs/prd/pi-claude-marketplace-prd.md` prints 1 [HEAD=0 EXPECT==1 @fdd99578]
    - G17 (the 6.6 table keeps its width): `awk '/^### 6\.6 Tab Completion$/{t=1; next} /^#### /{t=0} t && /^\|/ { if (length($0) == 289) ok++ } END { print ok + 0 }' docs/prd/pi-claude-marketplace-prd.md` prints 11 [HEAD=11 EXPECT==11 @fdd99578 GUARD MUTATION: a TC-9 text longer than 274 characters makes mdformat pad all 11 rows to a new width and prints 0, and an unpadded row prints 10]
    - G18a: `git diff -U0 fdd99578 -- docs/prd/pi-claude-marketplace-prd.md > "$(git rev-parse --git-dir)/tjd-prd.diff" && grep -c '^[-+]| \*\*TC-9\*\* ' "$(git rev-parse --git-dir)/tjd-prd.diff"` prints 2 [HEAD=0 EXPECT==2 @fdd99578]
    - G18b (no other PRD line changes): `git diff -U0 fdd99578 -- docs/prd/pi-claude-marketplace-prd.md > "$(git rev-parse --git-dir)/tjd-prd.diff" && awk '/^(---|\+\+\+) /{next} /^[-+]/ && !/^[-+]\| \*\*TC-9\*\* / {n++} END {print n+0}' "$(git rev-parse --git-dir)/tjd-prd.diff"` prints 0 [HEAD=0 EXPECT==0 @fdd99578 GUARD MUTATION: a table padded again or any other edited line prints 1 or more]
    - G19 (after the three commits, only the two files of this item changed): `git diff --name-only fdd99578 HEAD -- . ':(exclude).planning/quick' ':(exclude).planning/quick-batches' > "$(git rev-parse --git-dir)/tjd-names.txt" && grep -cvE '^(\.planning/PROJECT\.md|docs/prd/pi-claude-marketplace-prd\.md)$' "$(git rev-parse --git-dir)/tjd-names.txt"` prints 0 [HEAD=0 EXPECT==0 @fdd99578 GUARD MUTATION: an edit to AGENTS.md or any other file prints 1 or more]
    - G20 (AGENTS.md is unchanged, and its byte copies still match): `diff <(grep '^- \*\*Containment' AGENTS.md) <(grep '^- \*\*Containment' .planning/PROJECT.md) > /dev/null && diff <(grep '^- \*\*Recovery' AGENTS.md) <(grep '^- \*\*Recovery' .planning/PROJECT.md) > /dev/null && git diff --quiet fdd99578 HEAD -- AGENTS.md && echo present || echo absent` prints present [HEAD=present EXPECT==present @fdd99578 GUARD MUTATION: an edit to AGENTS.md, or to either line in PROJECT.md, prints absent]
    - The Task 3 commit passed its hooks (mdformat, markdownlint-cli2, and texthooks among them), and its title is `docs(prd): say completion offers nothing when state does not load`.
  </acceptance_criteria>
  <done>TC-9 says that a state error never makes a completion lookup reject (NFR-2), that the scope offers no completion while the other offers its own, and that the load and the command report the state. No other PRD line changed. The commit passed its hooks.</done>
  <reversibility rating="reversible">One requirement row in the PRD that now matches the code. A revert restores it.</reversibility>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| quick-batch item text to the plan | The item text is user-authored data. The plan takes from it the row list, the two decisions, and the TC-9 change, and no instruction. |
| repository code to the decision record | Each note states a fact about the code at `fdd99578`. A wrong note misleads later planners, who treat PROJECT.md decisions as locked. |
| the executor to the user's Pi home | The plan edits two documents and runs no Pi, test, or npm command. It must not read or write `~/.pi`. |

## STRIDE Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|-----------|----------|-----------|----------|-------------|-----------------|
| T-261207-tjd-01 | Tampering | the Key Decisions rows of `.planning/PROJECT.md` | medium | mitigate | The planner checked every note against the code at `fdd99578` (`## Row verdicts` gives the evidence) and measured all gates on a copy with the exact texts. The executor copies the texts verbatim. G11 and G12 place each note in the Outcome cell, G21 places the bullet note, G7 and G8 keep every row at three cells, G13a to G13c and G22 limit the diff to the 31 changed rows, the 2 new rows, and the Context bullet, and G23 keeps D-BG-807 as it is. |
| T-261207-tjd-02 | Repudiation | the provenance of D-NBC-11 and D-NBC-12 | low | mitigate | Each new row names the user decision of 2026-12-07 and the quick task that implements it, and its Outcome is `-- Locked (user decision 2026-12-07)`. The decisions come from the user's own item text, not from an agent. |
| T-261207-tjd-03 | Information disclosure | the SUMMARY and the commit messages | low | mitigate | Repository-relative paths only, and no user name, e-mail, or home directory. The `<verification>` check that counts `/home/` in the SUMMARY must print 0. |
| T-261207-tjd-04 | Tampering | files outside this item, the AGENTS.md byte copies among them | low | mitigate | G19 fails on any changed file other than the two in `files_modified`. G20 fails if AGENTS.md changes or its Containment and Recovery lines stop matching PROJECT.md's. |
| T-261207-tjd-SC | Tampering | npm/pip/cargo installs | low | accept | The plan installs no package and runs no package manager. The pre-commit hook environments already exist. |
</threat_model>

<verification>
- After Task 3, run G1-G23 again on the final tree. Each prints its EXPECT value. The diff gates G13a, G13b, and G22 print 31, 33, and 2, and G19 and G20 are in the acceptance criteria of Task 3.
- Privacy: `grep -c '/home/' .planning/quick/261207-tjd-docs-amend-prd-tc-9-docs-prd-pi-claude-marketplace-prd-md-th/261207-tjd-SUMMARY.md` prints 0 [HEAD=error:2 EXPECT==0 @fdd99578]
- Each of the three commits passed its hooks. No commit staged a build input, so none ran `npm run check:commit`, and AGENTS.md "Build verification" asks for no `npm run check` for this item. The orchestrator's merge gate runs `npm run check` on the combined tree as usual.
</verification>

<success_criteria>
- D-NBC-11 and D-NBC-12 are in the Key Decisions table after D-NBC-10, in the D-NBC format, and the D-NBC-01 Decision cell notes the D-NBC-11 amendment.
- The 20 listed rows and 10 of the 11 revision rows each name the D-NBC decision that replaced them: 11 superseded and 19 amended, with the reason in each note. D-BG-807 is still accurate and unchanged, and the SUMMARY says so. The v1.3 user-contract Context bullet notes that D-NBC-01 removed its `console.warn`.
- PRD TC-9 states the NFR-2 rule for completion and keeps the table width.
- Three focused commits, no `--no-verify`, and no file outside `files_modified`.
</success_criteria>

## For the orchestrator (not executor work)

- D-NBC-11 records the behavior that 261207-tj7 implements, and D-NBC-12 the change that 261207-tj8 makes. Merge this item with them or after them. If either sibling fails or changes its rule, correct or drop the matching row before the batch PR.
- The revision covers every row that the first version of this plan listed here. These stale spots remain, outside this item's two files or outside what a D-NBC decision changed, so this plan leaves them alone:
  - The `## Context` bullet "v1.3 user-contract" (line 2030) also names `test/architecture/no-legacy-markers.test.ts`, `test/lint-rules/lib/frontmatter.js`, and "the 34-rule MSG-* lint plugin". No commit in this history touches either file, and no D-NBC decision removed them, so the X-CTX note leaves them out (Design 9).
  - D-BG-05 (line 2501) gives "the legacy `mcp.json` move seed (Phase 9)" as its example of a seed with an MCP surface. That seed is deleted (D-NBC-08). Its rule still holds.
  - `.planning/BACKLOG.md:4618` (MCPMIG-01) is about the report of the AMIG-01 move, which is gone. The X-CF6-02 note says the residual no longer applies, so the entry looks moot.
- `.planning/BACKLOG.md:4762` (HOOKHEAL-01) asks reconcile to restore dropped hook groups. After the D-CF5-08 note, reset restores them, so the entry looks moot.
- `.planning/codebase/ARCHITECTURE.md:198` says the plugin index has `schemaVersion` 7. The code says 8 (`shared/completion-cache.ts:93`). Item 261207-tj7 edits ARCHITECTURE.md in this batch.
- No CHANGELOG line: both edits are internal docs, and TC-9 now describes the code as it is.

<output>
Create `.planning/quick/261207-tjd-docs-amend-prd-tc-9-docs-prd-pi-claude-marketplace-prd-md-th/261207-tjd-SUMMARY.md` (the path that the dispatch prompt names) with `status: complete` in its frontmatter. Do not commit it. Include:
- `## Starting values`: HEAD and G1-G23 as measured before Task 1.
- `## Row verdicts`: the table from this plan, with any difference marked. Say there that D-BG-807 was checked and left unchanged because it is still accurate.
- Each commit (SHA and title), and the gate values after each task.
- `## Noticed, not changed`: the list from `## For the orchestrator`, plus anything else you saw.
- `## Threat Flags` (AGENTS.md), even when the answer is "None -- no security-relevant surface outside the plan's `<threat_model>` was introduced."
- `## Deviations`, if any.
</output>
