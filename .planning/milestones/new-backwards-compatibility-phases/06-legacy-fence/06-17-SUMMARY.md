---
phase: 06-legacy-fence
plan: 17
subsystem: lint, reset
tags: [eslint, legacy-fence, rmv-07, rst-05, ag-5]
status: complete

requires:
  - "06-01 to 06-07: the RMV-06 removals and the workflow-project-key move"
provides:
  - "local/no-legacy-name: a lint rule that keeps legacy names, texts, and module paths in orchestrators/reset/legacy/ and the permitted files"
  - "the sweep's marked mcp.json removal under the current name removeMarkedMcpJsonEntries"
affects: [06-18, 06-20]

actuals:
  tokens: 3400
  tasks: 2
  commits: 2  # code commits, measured before this SUMMARY's own docs commit
plan_head_before: 5017031bb086816b39f017de1de543fe5ca82db2
plan_head_after: 63f3a192e5e50d9928c3f26417662938da5cb511

tech-stack:
  added: []
  patterns:
    - "A closed-list local ESLint rule with an error block over every linted tree and one off block whose entries each carry a reason"

key-files:
  created: []
  modified:
    - eslint.config.js
    - extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts
    - test/bridges/agents/marker.test.ts
    - test/bridges/agents/unstage.test.ts

decisions:
  - "A module source is reported once: when a relative source names a listed module, the rule reports the module and does not also report a listed text inside the source"
  - "The unstage case's title now says 'a file whose only marker is an HTML comment' in place of 'a pre-0.10 file', because the seeded file no longer carries the pre-0.10 marker"

metrics:
  duration: 75min
  completed: 2026-12-07
---

# Phase 6 Plan 17: The legacy fence rule Summary

`local/no-legacy-name` in `eslint.config.js` reports any listed legacy name, text, or relative module path in `extensions`, `test`, `features`, and `scripts`, and is off only in `orchestrators/reset/legacy/**` and eleven exact permitted files. The sweep's helper is renamed to `removeMarkedMcpJsonEntries`, and the two agents tests seed a foreign HTML-comment header, so the last two entries join the lists.

## Base

Worked on `5017031b` (HEAD at dispatch; contains the merged wave 1). No merge was needed.

## Starting values

Measured at `5017031b`. Every value equals the plan's `@bb0b112d` value.

| Gate | Plan (bb0b112d) | 5017031b | Final |
|------|-----------------|----------|-------|
| `grep -c 'no-legacy-name' eslint.config.js` | 0 | 0 | 4 |
| `grep -c 'orchestrators/reset/legacy/\*\*' eslint.config.js` | 0 | 0 | 1 |
| `grep -c removeLegacyMcpEntries .../reset/sweep.ts` | 3 | 3 | 0 |
| `grep -c removeMarkedMcpJsonEntries .../reset/sweep.ts` | 0 | 0 | 3 |
| marker text in `test/bridges/agents/marker.test.ts` | 1 | 1 | 0 |
| marker text in `test/bridges/agents/unstage.test.ts` | 1 | 1 | 0 |

The inventory (`grep -rnwF` of every list entry over `extensions test features scripts`, outside `reset/legacy/`) found only the three uses the plan names (`sweep.ts` x3, `marker.test.ts:90`, `unstage.test.ts:33`) plus files on the permitted list (`sweep.test.ts`, `sweep-removals.test.ts`, and the `reset/legacy/` tests). `manifestContentKey` is still in `orchestrators/marketplace/update.ts` and its test, as expected: 06-18 removes it and 06-20 lists it.

## Probe

None of the probe files was committed. `git status --short` was clean before each commit.

- `test/fence-probe.ts` (outside the fence): **7** `local/no-legacy-name` reports. They are the side-effect import of `persistence/migrate.ts`, the `import()` of `bridges/mcp/legacy.ts`, the `import("…/persistence/migrate-config.ts")` type, the constant `legacyCloneUrl`, the private field `#revalidateStoredStringSource`, the string with `mcp-migration`, and the template text with `mcp-migration`.
- The same file at `extensions/pi-claude-marketplace/orchestrators/reset/legacy/fence-probe.ts`, with its relative paths fixed: **0** reports.
- Extra controls, also deleted. The same file at `orchestrators/reset/fence-probe2.ts`, outside `legacy/`, gave 7, so the zero above comes from the off block and not from a path the rule failed to resolve. A `scripts/fence-probe3.mjs` with `await import("../extensions/.../reconcile/mcp-migration.ts")` and a `/mcp-migration/` regular expression gave 2. The module source was reported once, as a module, not again as a text.
- At first the probe also read the private field back in a method, and that gave 8 reports, one for each `#revalidateStoredStringSource` occurrence. I removed the method to match the plan's one-occurrence probe.

## Lists

`LEGACY_NAMES` (matched whole, on `Identifier` and `PrivateIdentifier`):

- Removed modules: `migrateFirstRunConfig`, `buildConfigFromState`, `migrateLegacyMarketplaceRecords`, `persistMigration`, `persistMigratedState`, `migrateLegacyMcpEntries`, `readLegacyMcpOwners`, `removeLegacyMcpEntries` (added in Task 2), `removeProjectDisableStubs`, `notifyMcpMigration`, `readLegacyServers`, `LegacyServersSource`, `legacyServersSourceFor`, `deriveLegacyGrantForms`, `GENERATED_AGENT_MARKER_LEGACY`, `legacyAliases`.
- D-LOC-01: `formerWorkflowsSavedDir`, `formerWorkflowArtifactPath`, `removeFormerPreviousTargets`, `workflowProjectKey`.
- RMV-06, removed in wave 1: `legacyCloneUrl`, `RefreshCheckout`, `LEGACY_SHA_VERSION_RE`, `versionNamesCommit`, `revalidateStoredStringSource`, `PARTIAL_MARKER_TAIL`. `manifestContentKey` is not listed yet (06-20 adds it after 06-18).

`LEGACY_TEXTS` (substring of a string literal value, a regular expression pattern, or cooked template text): `generated by pi-claude-marketplace` (added in Task 2), `mcp-migration`.

`LEGACY_MODULES` (repository-relative, extension stripped, compared with a relative source resolved from the linted file):

- `extensions/pi-claude-marketplace/persistence/migrate`
- `extensions/pi-claude-marketplace/persistence/migrate-config`
- `extensions/pi-claude-marketplace/orchestrators/reconcile/mcp-migration`
- `extensions/pi-claude-marketplace/bridges/mcp/legacy`
- `extensions/pi-claude-marketplace/bridges/agents/legacy-grant-form`
- `extensions/pi-claude-marketplace/orchestrators/reset/legacy/workflow-project-key`

Not listed, as the plan forbids: `mcpJsonPath`, `mcp.json`, `_piClaudeMarketplace`, the word `legacy`, and the reset readers `readLegacyMcpJson`, `removeLegacyMcpJsonEntries`, `readEarlierState`, `configFromEarlierState`, `isPreTenAgentFile`, `removeFormerWorkflows`.

## Permitted files

| Path | Reason (as in the config) |
|------|---------------------------|
| `extensions/pi-claude-marketplace/orchestrators/reset/legacy/**` | RST-05: reset's readers of the files earlier releases left. |
| `test/orchestrators/reset/legacy/agent-marker.test.ts` | RST-05: the owner tests of those readers, which seed the files they read. |
| `test/orchestrators/reset/legacy/earlier-state.test.ts` | (same reason) |
| `test/orchestrators/reset/legacy/former-workflows.test.ts` | (same reason) |
| `test/orchestrators/reset/legacy/mcp-json.test.ts` | (same reason) |
| `test/orchestrators/reset/legacy/workflow-project-key.test.ts` | (same reason) |
| `test/orchestrators/reset/sweep.test.ts` | RST-05: seeds the former saved-workflow directory under the engine's project key. |
| `test/orchestrators/reset/sweep-removals.test.ts` | RST-05: seeds pre-0.10 agent files whose header is the old marker. |
| `features/lib/earlier-version-state.ts` | RST-05: writes the release-shaped states earlier releases left. |
| `features/step_definitions/plugin/reset.steps.ts` | RST-05: the steps of the reset scenarios over earlier releases and upgrades. |
| `features/step_definitions/plugin/installation.steps.ts` | the steps that rewrite a record as an earlier release wrote it. |

`test/orchestrators/reset/reset.test.ts` is not permitted. It seeds no legacy fixture.

## Decision 6

The text list does not carry the former saved-workflow directory's `projects` path segment that CONTEXT seeded. That segment would match current code and test titles. In its place, the name list carries the four D-LOC-01 names (`formerWorkflowsSavedDir`, `formerWorkflowArtifactPath`, `removeFormerPreviousTargets`, `workflowProjectKey`), and the module list carries the moved `orchestrators/reset/legacy/workflow-project-key` module. So any import of the key module from outside the fence fails lint. The one test outside `reset/legacy/` that imports it, `sweep.test.ts`, is on the permitted list, as 06-07's `## For the fence` noted.

## Stragglers

None.

## Deviations from Plan

### Judgement calls

1. **Unstage case title.** The plan says the `unstage.test.ts` case "keeps its subject and outcome". The old title said "keeps a pre-0.10 file as foreign content". After the change the file carries another tool's HTML comment, not the pre-0.10 marker, so that title would be false. The title now reads "RMV-05 / AG-5: removes the plugin's current agents and keeps a file whose only marker is an HTML comment as foreign content". The subject, the assertions, and the outcome are unchanged. The `legacy*` variable names stay, because the word `legacy` is not fenced.
2. **Foreign header text.** Both tests use `generated by another-agent-tool` inside the HTML comment. `marker.test.ts` keeps the comment's multi-line form, and `unstage.test.ts` keeps its one-line form.
3. **One report per module source.** The plan lists both a text check and a module check for a `Literal`. When a relative source names a listed module, the rule reports only the module. Otherwise an import of `reconcile/mcp-migration` would be reported twice, once as a module and once as the `mcp-migration` text. A source that names no listed module still gets the text check.
4. **Names not listed.** 06-01 also removed `SHA_VERSION_RE`, and 06-03 also removed the private helper `oneAttemptPlan`. Neither is on the plan's list, and both are generic names that a future current helper could use, so I left them out. Identifiers match whole names, so the existing test helper `oneAttemptPlans` in `clone-swap.test.ts` would not match either way.
5. **Commit message files** went in the session scratchpad, not `$(git rev-parse --git-dir)`. The worktree isolation guard refuses complex git command forms.
6. **Repository root** comes from `import.meta.dirname` of `eslint.config.js`, which sits at the repository root.

### Auto-fixed Issues

**1. [Rule 3 - Blocking] padding-line-between-statements in the rule's `create`.** The first `npm run lint` on the real tree reported exactly one finding: a missing blank line before `return {` in the new rule (`@stylistic/padding-line-between-statements`). It was fixed before the Task 1 commit. That run reported no `local/no-legacy-name` finding.

## Verification

- Task 1: the probe (see `## Probe`), `npm run lint` on the real tree (exit 0 after the one padding fix), and `npm run typecheck` (exit 0). The commit hook's `check:commit` passed.
- Task 2: the agents and reset owner tests passed (91/91). Direct coverage of `sweep.ts` exited 0. `npm run lint` exited 0. The commit hook's `check:commit` passed.
- `npm run check` on `63f3a192`, at a load average of 65 to 85 with the sibling executors: exit 1. `check:static`, `test:unpaired`, and `test:integration` passed. The adapter cucumber profile ran 2576 scenarios with 4 failures, all in files this plan does not touch, and all in the load classes the shared instructions and the wave-1 SUMMARYs name:
  - `features/hook/async.feature:508`: `the hook wake logged no start within 19909 ms`. It failed once more alone at load 86, then passed alone.
  - `features/plugin/state-generation.feature:168`: Pi's "No models available" banner in place of the reload line. It failed alone at load 86. A run of the whole feature at load 61 then passed `:168`, and `:155` failed with the same banner. 06-02 and 06-05 recorded the same race, and 06-02 reproduced it on the base tree.
  - `features/marketplace/background-update.feature:30`: `Pi TUI readiness timed out after 15000 ms`. It passed alone.
  - `features/marketplace/background-update.feature:118`: a step `function timed out ... 45000 milliseconds`. It passed alone.
  - `npm run check` stops at the first failing stage, so I ran the rest by hand. The builtin cucumber profile passed 249/249, and `test:coverage:direct:all` exited 0.
- I did not re-run `npm run check` in full. The shared instructions allow one full run for load-only failures.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-06-18 is mitigated: `local/no-legacy-name` fails `npm run lint` on any listed entry outside the fence, exemptions live only in the config list with reasons, and `grep -rn no-legacy-name extensions test features scripts` prints nothing, so no inline directive names the rule.

## Self-Check: PASSED

- Commits `9ddb9989` and `63f3a192` are on HEAD.
- The four modified files exist. No probe file remains in the working tree.
