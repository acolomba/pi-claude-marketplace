---
phase: 04-current-models
plan: "02"
subsystem: security
tags: [plugin-source, marketplace, hooks, environment-variables, parity-ledger]

requires:
  - phase: 02-every-row-and-the-corrected-documents
    provides: "The ledger rows of the plugin source and of the removed variables, and the backlog entry BAREPLUGINSRC-01"
provides:
  - "parseEntrySource, the one reading of the source of a catalog entry"
  - "withoutRemovedVariables, the environment of a hook and of a ! command without the token and telemetry variables"
  - "The decision row D-CPL4-08"
affects: [PMNF-04, PENF-03, the milestone audit]

actuals:
  tokens: 49611
  tasks: 3
  commits: 3
  plan_head_before: f06205cfdd7b17aef49d069a8fd272ed63bfec95
  plan_head_after: d6d1f69ebed837a94aedb51dec8ef8c44e8bbeb4

tech-stack:
  added: []
  patterns:
    - "A reader of a catalog entry calls parseEntrySource. parsePluginSource reads what a user types and what a record holds"
    - "A new process gets its environment through a filter. process.env itself never changes"

key-files:
  created:
    - extensions/pi-claude-marketplace/shared/subprocess-env.ts
    - test/shared/subprocess-env.test.ts
  modified:
    - extensions/pi-claude-marketplace/domain/source.ts
    - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
    - extensions/pi-claude-marketplace/domain/manifest-containment.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/clone-cache.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/fetch.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/convergence.ts
    - extensions/pi-claude-marketplace/bridges/hooks/hook-env.ts
    - extensions/pi-claude-marketplace/platform/prompt-shell.ts
    - features/plugin/git-source.feature
    - features/skill/root-source-entries.feature
    - features/hook/process.feature
    - features/skill/invocation.feature
    - parity/marketplaces.json
    - parity/hook-handlers.json
    - docs/env-vars.md
    - .planning/PROJECT.md
    - .planning/BACKLOG.md
    - CHANGELOG.md

key-decisions:
  - "A refused text keeps the row token {unsupported source}, and its reason is Claude Code's own sentence"
  - "The telemetry prefix OTEL_ ignores letter case on every platform, and the six token names only on Windows"
  - "The changelog names update as the way to find a plugin that came through a refused source, because list does not show it"

patterns-established:
  - "One reading for each kind of source: the source of a catalog entry never goes through the wider parser"

# BAREPLUGINSRC-01 is an entry of the backlog, and PENF-03 stays open.
requirements-completed: []

coverage:
  - id: D1
    description: "A catalog entry with a text source that lacks ./ is refused, and no git host and no ssh gets a request"
    verification:
      - kind: e2e
        ref: "features/plugin/git-source.feature#Installing a plugin whose source is a text without a leading ./ is refused and asks no git host"
        status: pass
      - kind: e2e
        ref: "features/plugin/git-source.feature#The plugin list shows a plugin whose source lacks its leading ./ as unavailable beside the other plugins of the catalog"
        status: pass
      - kind: e2e
        ref: "features/plugin/git-source.feature#Updating a plugin whose entry now has a source without a leading ./ clones nothing and keeps the installed version"
        status: pass
      - kind: unit
        ref: "test/domain/source.test.ts, test/domain/plugin-resolver.test.ts, test/orchestrators/plugin/{fetch,install-cascade,update-constraint-gate,clone-cache}.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "A source of . installs the plugin at the root of the marketplace"
    verification:
      - kind: e2e
        ref: "features/skill/root-source-entries.feature#Installing an entry whose source is a single dot installs the plugin at the root of the marketplace"
        status: pass
    human_judgment: false
  - id: D3
    description: "A hook command and a ! command do not get the token and telemetry variables, and they still get the others"
    verification:
      - kind: e2e
        ref: "features/hook/process.feature#A hook command does not get the telemetry and token variables that Claude Code removes"
        status: pass
      - kind: e2e
        ref: "features/skill/invocation.feature#A context command in a skill does not get the telemetry and token variables that Claude Code removes"
        status: pass
      - kind: unit
        ref: "test/shared/subprocess-env.test.ts, test/bridges/hooks/hook-env.test.ts, test/platform/prompt-shell.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "The ledger, the documents, the decision, the backlog, and the changelog say the new rules"
    verification:
      - kind: other
        ref: "npm run check:parity, list-fits.mjs"
        status: pass
    human_judgment: true
    rationale: "The maintainer reviews D-CPL4-08, and a reader must judge the wording of the pages."

duration: 55 min
completed: 2026-12-27
status: complete
---

# Phase 4 Plan 02: Plugin Source Rule and Hook Environment Summary

**A catalog entry whose text source lacks `./` is refused before git starts, and a hook or a `!` command no longer inherits Claude Code's login token and the `OTEL_*` variables**

## Performance

- **Duration:** about 55 minutes
- **Tasks:** 3 of 3
- **Files changed:** 64

## Accomplishments

- `parseEntrySource` reads the source of a catalog entry in every reader. A text is `.` or starts with `./`. Every other text has the kind `unknown` with the reason `Invalid string: must start with "./"`.
- `withoutRemovedVariables` filters the inherited part of the environment of every hook command (sync, async, and rewake) and of each `!` command. Pi's own environment does not change.
- The ledger, the pages for users, D-CPL4-08, and the changelog hold both rules. BAREPLUGINSRC-01 is closed. PENF-03 is still open.

## Task Commits

1. **Task 1: the source of a catalog entry** - `ed8be26` (fix)
2. **Task 2: the environment of a hook and a `!` command** - `e13ebab` (fix)
3. **Task 3: ledger, documents, decision, backlog** - `d6d1f69` (docs)

## The callers of `parsePluginSource`

**They read the source of a catalog entry, and now call `parseEntrySource`:**

- `domain/plugin-resolver.ts` (`resolveStrict`) and `domain/manifest-containment.ts` (`sourceManifestBoundary`, which `bridges/mcp/builtin-description.ts` uses too)
- `orchestrators/reconcile/convergence.ts` (`gitSourceOf`)
- under `orchestrators/plugin/`: `list-candidate-version.ts`, `list-installed-row.ts` (2), `dependency-declaration-read.ts`, `install-cascade.ts`, `install-outcome.ts`, `install-flow-ledger.ts`, `update-preflight.ts` (2), `update-constraint-gate.ts`, `info.ts`, `shared.ts` (2), `fetch.ts`, and the loop over `manifest.plugins` in `clone-cache.ts` (`seedSameRepoPluginMirrors`)

**They read something else, and stay:**

- a recorded marketplace source: `persistence/state-io.ts` (2), `orchestrators/reconcile/plan.ts`, `orchestrators/plugin/marketplace-tag-probe.ts`, `listedByHostedCatalog` in `domain/plugin-resolver.ts`, and the marketplace reads of `clone-cache.ts`
- the source that a user or a settings file gives: `orchestrators/marketplace/add.ts` (3) and `orchestrators/import/execute.ts`
- the origin of a clone: `domain/clone-key.ts` and `clone-cache.ts`
- the inner calls of `domain/source.ts`

Two readers look at the raw value and needed no change: `isMarketplaceRootSource` in `domain/component-paths.ts` already knows `.`, and `domain/submodule-selection.ts` has Claude Code's own rule.

## How each scenario failed before the change

| Scenario | Before |
| --- | --- |
| Installing a plugin whose source is a text without a leading ./ is refused ... (3 examples) | The repository was cloned and installed: severity `info` and not `error`, needs reload `true` and not `false` |
| The plugin list shows a plugin whose source lacks its leading ./ as unavailable ... | The row was `remote` with no reason, and not `unavailable` with `unsupported source` |
| Updating a plugin whose entry now has a source without a leading ./ ... | The update ran: severity `info` and not `warning`, needs reload `true` |
| Installing an entry whose source is a single dot ... | The install failed: severity `error`, "A plugin operation has failed." |
| A hook command does not get the telemetry and token variables ... | The model got `[header-of-the-user] [login-of-the-user] [french]` and not `[] [] [french]` |
| A context command in a skill does not get the telemetry and token variables ... | The same three values in the text of the skill |

## Verification

- Direct coverage: the 18 pairs of task 1 and the 5 pairs of task 2 are at 100% (exit 0). The 5 pairs of task 2 were run with a removed variable in the environment.
- Cucumber, `adapter` profile: 105 scenarios of the 5 features of task 1 and 94 of the 4 features of task 2 passed.
- `test:modules` on the last commit: 27,994 tests, 27,992 passed. The two others are the IPv6 cases of `test/platform/http-hook-request.test.ts`, which this container cannot run.
- `npm run check:static` exits 0. Each commit passed `npm run check:commit` in the hook.
- `check:merge` was not run. The orchestrator runs it after the wave.
- A run of the unit tests that logged each text which `parseEntrySource` refused found one test that still passed and no longer proved its title, the hosted plugin source (D-PL5-05) in `test/orchestrators/plugin/info.test.ts`. It has an object source now, and only tests about the refusal still give a refused text.

**Acceptance:** `parseEntrySource` is exported once. The search for a reader of an entry with the old function gives 0. All scenario titles stand. `vars are not scrubbed` gives 0 in `docs/env-vars.md`. D-CPL4-08 and the closed backlog entry each give 1. PENF-03 is still `- [ ]`.

## The ledger

| Number | Before | After |
| --- | --- | --- |
| Rows | 1,379 | 1,379 |
| Rows that work, with or without a limit | 569 | 570 |
| Open rows | 723 | 722 |
| Limits that wait | 330 | 329 |
| What the closed gate refuses | 1,053 | 1,051 |

`parity/hook-handlers.json` has 62,636 bytes. `list-fits.mjs` prints `the list fits the ledger`.

## Decisions Made

- A text that begins with `./` and climbs, such as `./../escape`, passes the new check and then fails the containment check as before. The containment tests use this form.
- `OTEL_` ignores letter case on every platform, as in Claude Code. The six token names ignore it on Windows only.
- D-CPL4-08 also names the path rules, as the plan asks, although another plan of this wave builds them.
- `ANTHROPIC_OAUTH_TOKEN` still reaches a hook. `docs/env-vars.md` says so plainly, because Pi reads it and Claude Code does not know it.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Tests that compared a hook's environment with the whole environment of the process**
- **Found during:** Task 2
- **Issue:** Three tests would fail for a developer whose shell holds a removed variable.
- **Fix:** The expected environment goes through the same filter.
- **Files modified:** `test/bridges/hooks/hook-env.test.ts`, `test/bridges/hooks/async-rewake/registry.test.ts`
- **Commit:** `e13ebab`

**2. [Rule 1 - Bug] A header comment that called the environment of a hook the whole `process.env`**
- **Found during:** Task 2
- **Files modified:** `extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts` (comment only)
- **Commit:** `e13ebab`

`test/orchestrators/plugin/list-candidate-row.test.ts` also got an object source. The plan's file list does not name it.

## Issues Encountered

`/claude:plugin list` gives no hint about a plugin that is already installed through a source which is now refused. The row stays `installed` with no reason. A throwaway scenario showed it, and it is not in the tree. Only `update` shows such a plugin, as `(skipped) {no longer installable}`, so the changelog names `update`. The plan expected the list to show it too. Whether the list must do that is open.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

- PMNF-04 extends `parseEntrySource` for a bare word under `metadata.pluginRoot`.
- PENF-03 still needs the shell prefix, the scrub that a user turns on, and a decision about Pi's Bash tool.
- The merge of the wave must render `docs/parity/` again and count the list for the maintainer again.

## Self-Check: PASSED

The created files exist, and the three commits are ancestors of `HEAD`.
