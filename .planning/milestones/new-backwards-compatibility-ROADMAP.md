# Roadmap: pi-claude-marketplace

## Milestones

- 🚧 **new-backwards-compatibility** New Backwards Compatibility
- ✅ **system-git** System Git — completed 2026-12-01 on branch `features/system-git` (PR #342 open, no npm release yet; version stays 0.23.0); 8 phases, 104 plans, 35/35 requirements. [Archive](milestones/system-git-ROADMAP.md), [requirements](milestones/system-git-REQUIREMENTS.md), [audit](milestones/system-git-MILESTONE-AUDIT.md).
- ✅ **integration-rescope** Integration Test Rescope — completed 2026-11-23 on branch `claude/stoic-shannon-la9q7o` (pushed, no PR or npm release yet; version stays 0.23.0); 9 phases (one inserted), 26 plans, 22/22 requirements. [Archive](milestones/integration-rescope-ROADMAP.md), [requirements](milestones/integration-rescope-REQUIREMENTS.md), [audit](milestones/integration-rescope-MILESTONE-AUDIT.md).
- ✅ **parity-gaps** Claude Code Parity Gaps and Defects — completed 2026-11-17 on branch `features/gaps` (not yet pushed, no PR or npm release; version stays 0.23.0); 11 phases, 102 plans, 42/42 requirements. [Archive](milestones/parity-gaps-ROADMAP.md), [requirements](milestones/parity-gaps-REQUIREMENTS.md), [audit](milestones/parity-gaps-MILESTONE-AUDIT.md).
- ✅ **behavioral-gaps** Behavioral Coverage Gaps — completed 2026-11-08 on branch `features/behavioral-gaps` (not yet pushed, no PR or npm release yet); 16 phases, 36 plans, 34/34 requirements. [Archive](milestones/behavioral-gaps-ROADMAP.md), [requirements](milestones/behavioral-gaps-REQUIREMENTS.md), [audit](milestones/behavioral-gaps-MILESTONE-AUDIT.md).
- ✅ **mcp-builtin** MCP Built-in — completed 2026-11-05 on branch `features/mcp-builtin` (PR [#303](https://github.com/acolomba/pi-claude-marketplace/pull/303), version 0.23.0, not yet merged; user review done 2026-11-06, review fixes merged); 6 phases, 55 plans, 31/31 requirements. [Archive](milestones/mcp-builtin-ROADMAP.md), [requirements](milestones/mcp-builtin-REQUIREMENTS.md), [audit](milestones/mcp-builtin-MILESTONE-AUDIT.md).
- ✅ **component-features** Component Behavioral Tests — completed 2026-11-03 on branch `claude/quirky-planck-hhm592` (first closed 2026-11-02, reopened for the user's decisions; PR [#295](https://github.com/acolomba/pi-claude-marketplace/pull/295), no npm release yet); 8 phases, 65 plans, 62/62 requirements. [Archive](milestones/component-features-ROADMAP.md), [requirements](milestones/component-features-REQUIREMENTS.md), [audit](milestones/component-features-MILESTONE-AUDIT.md).
- ✅ **plugin-lifecycle** Marketplace and Plugin Lifecycle Backlog — completed 2026-10-29 on branch `features/plugin-lifecycle-p11` in PR #290 (not yet merged, no npm release); 11 phases, 80 plans, 64/64 requirements. [Archive](milestones/plugin-lifecycle-ROADMAP.md), [requirements](milestones/plugin-lifecycle-REQUIREMENTS.md), [audit](milestones/plugin-lifecycle-MILESTONE-AUDIT.md).
- ✅ **lifecycle-coverage** Plugin Lifecycle Behavioral Tests — completed 2026-10-25 on branch `claude/plugin-lifecycle-coverage-b1d431` (not yet pushed); 30 phases, 76 plans, 104/104 requirements. [Archive](milestones/lifecycle-coverage-ROADMAP.md), [requirements](milestones/lifecycle-coverage-REQUIREMENTS.md), [audit](milestones/lifecycle-coverage-MILESTONE-AUDIT.md).
- ✅ **marketplace-features** Marketplace Behavioral Tests — completed 2026-10-21 on branch `features/cucumber-behavioral-tests` (PR #271, merged 2026-10-22, not yet released); 14 phases, 82 plans, 97/97 requirements. [Archive](milestones/marketplace-features-ROADMAP.md), [requirements](milestones/marketplace-features-REQUIREMENTS.md), [audit](milestones/marketplace-features-MILESTONE-AUDIT.md).
- ✅ **json-output** Mode-Keyed Presentation Strategies — completed 2026-10-11, merged to main 2026-10-11 (PR #251, squash `0e45ffd9`), not yet released; 9 phases, 50 plans, 36/36 requirements. [Archive](milestones/json-output-ROADMAP.md), [requirements](milestones/json-output-REQUIREMENTS.md), [audit](milestones/json-output-MILESTONE-AUDIT.md).
- ✅ **mcp-4** MCP 4 — completed 2026-10-10, merged to main 2026-10-10 (PR #250, squash `94160614`), released as 0.20.0; 8 phases, 73 plans, 41/41 requirements. [Archive](milestones/mcp-4-ROADMAP.md), [requirements](milestones/mcp-4-REQUIREMENTS.md), [audit](milestones/mcp-4-MILESTONE-AUDIT.md).
- ✅ **any-git-host** — completed 2026-09-30, merged to main 2026-09-30 (PR #221). [Archive](milestones/ws-git-hosts-2026-10-01/milestones/any-git-host-ROADMAP.md).
- ✅ **v1.20 transitive-dependencies** — completed 2026-09-24, merged to main 2026-10-01 (PR #198); 12 phases, 55 plans, 45/45 requirements. [Archive](milestones/v1.20-ROADMAP.md), [requirements](milestones/v1.20-REQUIREMENTS.md), [audit](milestones/v1.20-MILESTONE-AUDIT.md).
- ✅ **workflows-replay** — completed 2026-09-21, merged to main 2026-09-24 (PR #205). [Archive](milestones/ws-workflows-2026-09-27/milestones/workflows-replay-ROADMAP.md).
- ✅ **test-backlog** — completed 2026-09-18. [Archive](milestones/test-backlog-ROADMAP.md).
- ✅ **refine-unit-tests** — completed 2026-09-13. [Archive](milestones/refine-unit-tests-ROADMAP.md).
- ✅ **v1.19 Unit Test Refactor** — completed 2026-09-04. [Archive](milestones/v1.19-ROADMAP.md).

Earlier milestones remain in [MILESTONES.md](MILESTONES.md).

## Phases

### In progress new-backwards-compatibility -- New Backwards Compatibility

**Milestone goal:** Make `claude-plugins.json` the only source of truth, so
that the code reads only current formats, and a new `/claude:plugin reset`
rebuilds every derived file after an upgrade.

Inputs: `.planning/PROJECT.md` (Current Milestone) and
`.planning/REQUIREMENTS.md` (24 requirements: RST-01..08, GEN-01..05,
RMV-01..08, DOC-01..03). No research ran: the evidence is the 2026-12-05
inventory of compatibility code that REQUIREMENTS.md summarizes.

#### Order and gates

Phases run in numeric order, one at a time. `reset` comes first, because it
is the user's only remedy once the migration code is gone, and because it
becomes the only owner of legacy knowledge: Phase 1 builds it over the files
the current build writes, and Phase 2 teaches it the files earlier releases
left. The generation stamp (Phase 3) comes next: once a load refuses a scope
of another generation, no older file reaches the code the later phases
delete, and the state conversion that the stamp makes unreachable goes in the
same phase. Phase 4 removes the load-time migrations. Phase 5 makes every
record complete and removes the readers' fallbacks, so GEN-05 lands with
RMV-04, never after it. Phase 6 removes the small branches and fences what is
left into `reset`. Documentation is last.

Phases 4 and 5 both need only Phase 3, but they share
`orchestrators/plugin/update-swap.ts` and the MCP bridge, so Phase 5 runs
after Phase 4.

| Phase | Main code area | Open questions its discuss step answers | Research flag |
| --- | --- | --- | --- |
| 1 | a new reset module, `edge/router.ts`, `edge/handlers/plugin/`, `edge/completions/`, the `apply` code it reuses, the notification family | RST-04; the decision ID for `reset` as a divergence from Claude Code; where the reset module lives | light (upstream has no `reset`; record the evidence) |
| 2 | the reset module: the tolerant state reader and the legacy leftovers | how `reset` holds legacy knowledge without importing the modules Phases 3 to 5 delete | no |
| 3 | `persistence/state-io.ts`, `persistence/migrate.ts` and its 10 `persistMigration` callers, `orchestrators/reconcile/load.ts`, the command entry points, `rule-packs/architecture.json` | GEN-01, GEN-02, the GEN-03 exemptions | no |
| 4 | `persistence/migrate-config.ts`, `orchestrators/reconcile/`, `orchestrators/reconcile/mcp-migration.ts`, `bridges/mcp/`, `orchestrators/plugin/update-swap.ts`, `shared/notification-*.ts` | none | no |
| 5 | the record type in `persistence/state-io.ts`, the install ledger's state phase, `orchestrators/mcp/recorded-servers.ts` and its callers, `bridges/agents/` | none | no |
| 6 | the RMV-06 branches, ESLint or the rule pack | the fence's form, its list of names and paths, and the tests it permits | no |
| 7 | `README.md`, `README.*.md`, `CHANGELOG.md`, `.planning/PROJECT.md`, `AGENTS.md`, `.planning/codebase/` | none | no |

#### Milestone rules

- **Green gate.** Every phase leaves `npm run check` green on the combined
  tree. A phase that deletes source deletes or rewrites its unit tests,
  integration tests, and feature files in the same phase, because direct
  coverage per source-test pair and `fallow dead-code` fail on an orphan. A
  gate the phase changes (`rule-packs/architecture.json`, ESLint,
  `.fallowrc.json`, `test/architecture/`) changes in the same commit as the
  code it gates. RMV-08 is met phase by phase; Phase 6 runs its final check.
- **Behavioral tests.** A change to `/claude:plugin` behavior that a user can
  see ships with a cucumber scenario under `features/` that fails without the
  change (AGENTS.md). That covers the new command and the generation warning,
  and also each removal a user can see, such as a notice that no longer
  prints.
- **Config compatibility.** `claude-plugins.json` and
  `claude-plugins.local.json` keep compatibility across versions, because
  users write and commit them. No phase changes their format, and only
  `reset` writes one from state (RST-06, RMV-02).
- **Upstream parity.** Claude Code's `/plugin` has no `reset`, so the command
  is a divergence that needs a recorded decision ID. Phase 1's discuss step
  records it with evidence from `.agents/skills/claude-code-compat-research`,
  and Phase 7 checks the wording (DOC-03).
- **Open questions.** The three "per discuss" questions of REQUIREMENTS.md
  (RST-04, GEN-01, GEN-02) are answered in the discuss step of the phase that
  owns the requirement, and recorded in PROJECT.md as decisions. This roadmap
  decides none of them.
- **Release.** The version bump offer belongs to the pull request step, not
  to a phase.

- [x] **Phase 1: Reset Command** - A user runs `/claude:plugin reset` to delete everything the extension created in a scope and rebuild the scope from its `claude-plugins.json` (completed 2026-12-05)
- [x] **Phase 2: Reset for Earlier Releases** - `reset` also removes what earlier releases left, and writes `claude-plugins.json` from the old state when a scope has none (completed 2026-12-06)
- [x] **Phase 3: Generation Stamp** - A scope of another generation gets one warning that names `reset` and is never changed, and no code converts an older `state.json` (completed 2026-12-06)
- [x] **Phase 4: Load Without Migrations** - A load, `apply`, `pending`, and `autoapply` migrate nothing: no config written from state, no `mcp.json` move, and no command reads `mcp.json` (completed 2026-12-06)
- [x] **Phase 5: Complete Records** - Every install writes every record field, and every reader takes MCP servers, hook entries, options, skill names, and agent grants from the record alone (completed 2026-12-07)
- [x] **Phase 6: Legacy Fence** - The small legacy branches are gone, and a lint rule keeps every legacy name and path inside `reset` (completed 2026-12-07)
- [x] **Phase 7: Documentation** - The READMEs, the CHANGELOG, the recorded decisions, `AGENTS.md`, and the codebase map describe `reset` and the upgrade step (completed 2026-12-07)

<details>
<summary>✅ system-git — System Git — SHIPPED 2026-12-01</summary>

- [x] Phase 1: Harness on System Git (8/8 plans) — completed 2026-11-23
- [x] Phase 2: Git Process Seam and Typed Failures (8/8 plans) — completed 2026-11-23
- [x] Phase 3: System Git Transport and Clone Shape (17/17 plans) — completed 2026-11-24
- [x] Phase 4: SSH Sources and Transport Selection (26/26 plans) — completed 2026-11-27
- [x] Phase 5: Credential Surface (13/13 plans) — completed 2026-11-28
- [x] Phase 6: Failure-Message Parity (12/12 plans) — completed 2026-11-29
- [x] Phase 7: Submodules and Marketplace Pins (14/14 plans) — completed 2026-11-30
- [x] Phase 8: Close (6/6 plans) — completed 2026-11-30

**Outcome:** 35/35 requirements, 8/8 phases, 8/8 integration points, and 7/7 flows pass; every git operation runs the user's system `git`, and `isomorphic-git` is gone. The audit reads `tech_debt` with no blockers: the real-host, Windows, macOS, and other-git-build checks are carried by the open `[system-git]` windows into the pull request.

</details>

<details>
<summary>✅ integration-rescope — Integration Test Rescope — SHIPPED 2026-11-23</summary>

- [x] Phase 1: Duplicate Integration Files (2/2 plans) — completed 2026-11-21
- [x] Phase 2: Plugin Layers, Names, and List Fold (4/4 plans) — completed 2026-11-21
- [x] Phase 3: Marketplace Layers and Cross-Scope Install (4/4 plans) — completed 2026-11-21
- [x] Phase 4: Prune (2/2 plans) — completed 2026-11-22
- [x] Phase 5: MCP Install, Legacy Move, and Overrides (3/3 plans) — completed 2026-11-22
- [x] Phase 6: Hooks and Auth (2/2 plans) — completed 2026-11-22
- [x] Phase 06.1: Reload Keeps SessionStart Context (INSERTED) (3/3 plans) — completed 2026-11-23
- [x] Phase 7: Path-Source Dependency Tags (1/1 plan) — completed 2026-11-23
- [x] Phase 8: Integration Suite Rescope (5/5 plans) — completed 2026-11-23

**Outcome:** 22/22 requirements, 9/9 phases, 4/4 integration points, and 3/3 flows pass; 2285 adapter-profile and 260 builtin-profile cucumber scenarios, and `test/integration/` down to 28 files and 236 cases. The audit reads `tech_debt` with no blockers. Seven phase reports closed with a stale-verification override: later phases edited files they verified, and the combined tree passes `npm run check`.

</details>

<details>
<summary>✅ parity-gaps — Claude Code Parity Gaps and Defects — SHIPPED 2026-11-17</summary>

11 phases, 102 plans. The phase list is in the [archive](milestones/parity-gaps-ROADMAP.md).

**Outcome:** 42/42 requirements, 11/11 phases, 9/9 integration seams, and 6/6 flows pass; 2100 adapter-profile and 204 builtin-profile cucumber scenarios. The audit reads `tech_debt` with no blockers. Phase 5 closed with a verification override (`human_needed` on A9 alone: the start-failure notice has not run on Node 24, and the PR's CI closes it). The runtime UAT was skipped by the user's choice; the cucumber suite, with a real Pi and real companion extensions, stands in for it.

</details>

<details>
<summary>✅ behavioral-gaps — Behavioral Coverage Gaps — SHIPPED 2026-11-08</summary>

16 phases, 36 plans. The phase list is in the [archive](milestones/behavioral-gaps-ROADMAP.md).

**Outcome:** 34/34 requirements, 16/16 phases, 11/11 integration checks, and 16/16 phase flows pass; 1779 adapter-profile and 153 builtin-profile cucumber scenarios. The audit reads `tech_debt` with no blockers. Phases 1, 4, and 6 closed with a stale-verification override: later merges changed files they verified, and the combined tree passes `npm run check`. The adapter-profile order flakes were fixed by `d04a5106`.

</details>

<details>
<summary>✅ mcp-builtin — MCP Built-in — SHIPPED 2026-11-05</summary>

- [x] Phase 1: Foundation and Pi 1.5.0 (14/14 plans) — completed 2026-11-04
- [x] Phase 2: Built-in Materialization (9/9 plans) — completed 2026-11-04
- [x] Phase 3: Read-Time Verdicts (9/9 plans) — completed 2026-11-04
- [x] Phase 4: Agent Grants (6/6 plans) — completed 2026-11-04
- [x] Phase 5: Hook Tool Names (4/4 plans) — completed 2026-11-04
- [x] Phase 6: Release Docs and Combined Tree (13/13 plans) — completed 2026-11-05

**Outcome:** 31/31 requirements, 6/6 phases, 9/9 integration seams, and 8/8 end-to-end flows pass; 1603 adapter-profile and 133 builtin-profile cucumber scenarios. The audit reads `tech_debt` with no blockers. Phase 2 closed with a verification override (`human_needed`, 5/7); after the user's review and the review fixes it re-verified `passed` (7/7), with 02-UAT 2/2.

</details>

<details>
<summary>✅ component-features — Component Behavioral Tests — SHIPPED 2026-11-03</summary>

- [x] Phase 1: Harness and Version Raise (15/15 plans) — completed 2026-11-01
- [x] Phase 2: Skills (7/7 plans) — completed 2026-11-02
- [x] Phase 3: Slash Commands (9/9 plans) — completed 2026-11-01
- [x] Phase 4: Agents (6/6 plans) — completed 2026-11-01
- [x] Phase 5: Hooks (9/9 plans) — completed 2026-11-01
- [x] Phase 6: MCP Servers (9/9 plans) — completed 2026-11-02
- [x] Phase 7: Workflows (6/6 plans) — completed 2026-11-01
- [x] Phase 8: Locality and Upstream Alignment (4/4 plans, retroactive) — completed 2026-11-03

**Outcome:** 62/62 requirements, 8/8 phases, 6/6 integration seams, and 5/5 end-to-end flows pass; 1539 cucumber scenarios. The audit has no blockers. MCP-07 stays an accepted deviation (MCPBG-01); W2 and W4 are guarded non-defects; T-05-33 is fixed and T-05-34 accepted under D-LOC-01, which replaced the D-CF2-13..16 and D-CF3-07 provenance ledger.

</details>

<details>
<summary>✅ plugin-lifecycle — Marketplace and Plugin Lifecycle Backlog — SHIPPED 2026-10-29</summary>

- [x] Phase 1: Staging Warning Channels (8/8 plans)
- [x] Phase 2: Apply Ordering and Installed Declarations (6/6 plans)
- [x] Phase 3: Dependency Cascade Rows and Status (6/6 plans)
- [x] Phase 4: Dependency Resolver Residue (6/6 plans)
- [x] Phase 5: Marketplace Command Parity (9/9 plans)
- [x] Phase 6: Import Marketplace Planning (6/6 plans)
- [x] Phase 7: Git Errors and Lock Discipline (10/10 plans)
- [x] Phase 8: Background Autoupdate (4/4 plans)
- [x] Phase 9: Plugin Package Dependencies (5/5 plans)
- [x] Phase 10: Lifecycle Test and Harness Gaps (7/7 plans)
- [x] Phase 11: Cleanup, Split, and Docs (13/13 plans)

**Outcome:** 64/64 requirements, 11/11 phases, 12/12 integration groups, and 10/10 end-to-end flows pass. The audit has no blockers and carries only the accepted HOSTED-DNS-01 residual under D-PL5-31.

</details>

## Phase Details

### Phase 1: Reset Command

**Goal**: A user can run `/claude:plugin reset` to delete every artifact the extension created in a scope and rebuild the scope from its effective configuration, with the safety `apply` has: the config never changes, a failure partway converges on the next run, and a held lock changes nothing.
**Depends on**: Nothing (first phase)
**Requirements**: RST-01, RST-02, RST-03, RST-04, RST-07, RST-08
**Open questions**: RST-04 (where a user's typed option values live, and whether `--keep-data` keeps them); the decision ID that records `reset` as a divergence from Claude Code, whose `/plugin` has no such command; where the reset module lives, because RMV-07 later fences every legacy name into it.
**Research flag**: Light. Confirm with `.agents/skills/claude-code-compat-research` that Claude Code's `/plugin` has no reset and how its uninstall treats plugin data, for the decision record.
**Notes**: This phase handles only the files the current build writes; the leftovers of earlier releases and a scope with no config are Phase 2's. The rebuild runs through the code `apply` uses (marketplace add, install with the dependency cascade, a declared `enabled: false`), so `reset` adds no second install path. The removal covers every writer the extension has: `<scopeRoot>/pi-claude-marketplace/` (state, clones, staged resources, caches), the generated files under `<scopeRoot>/agents/` and their index, the marked entries of `mcp-adapter.json`, the saved workflow files, and the registrations with Pi's built-in MCP. Each removal stays inside the NFR-10 roots. The cascade goes through the notification chokepoint, so the json and rpc modes get it too. With no `--scope`, the project scope runs before the user scope, as in `apply`.
**Success Criteria** (what must be TRUE):
  1. `/claude:plugin reset` with no flags resets the project scope, then the user scope, and `--scope user|project` limits it to one scope; `help` and the completions list the command, `--scope`, and `--keep-data` (RST-01).
  2. After `reset`, the scope holds none of the artifacts the extension created before it (state, clones, staged resources, caches, generated agents, marked `mcp-adapter.json` entries, saved workflow files, built-in MCP registrations), and the user's own agents, MCP server entries, and workflow files are byte-identical (RST-02).
  3. `reset` then adds every declared marketplace and installs every declared plugin with its dependencies, each at the catalog's current version unless the declaration pins it, and a plugin declared `enabled: false` is installed disabled; the output is one cascade with a row for each marketplace and plugin, then the `/reload` hint (RST-03, RST-07).
  4. Plugin data is deleted by default and kept with `--keep-data`, as `uninstall` does, and typed option values follow the discuss decision on RST-04 (RST-04).
  5. `claude-plugins.json` and `claude-plugins.local.json` are byte-identical after any `reset`; a `reset` that fails partway leaves them so, and a second `reset` or an `apply` converges; a `reset` that finds the scope's lock held by another Pi process fails and changes nothing (RST-07, RST-08).

**Plans**: 8/8 plans complete
**Wave 1**
- [x] 01-01-PLAN.md — record D-NBC-01..05 in PROJECT.md Key Decisions (the divergence from Claude Code, the RST-04 answer, the NFR-5 amendment, the rebuild-as-declared rule, fail-closed validation and removal order) and amend the NFR-5 text. Wave 1, autonomous.
- [x] 01-02-PLAN.md — apply's rebuild seam: `createRebuildScopePass` and `reportApplyPasses` in `reconcile/apply.ts`, the `honorDeclaredDisabled` install option on the DFEN-04 arm, no config write (RST-03, RST-07). Wave 1, autonomous.
- [x] 01-03-PLAN.md — the removal sweep under `orchestrators/reset/`: lock first, fail-closed validation before the first deletion, marked MCP entries, recorded workflows, marked agents, the extension root with `data/_shared` kept, `state.json` last (RST-02, RST-04, RST-08). Wave 1, autonomous.
- [x] 01-04-PLAN.md — the reset orchestrator and its messaging: both scopes project first, refusals that continue, removed rows, one `Reset` cascade with the `/reload` hint, `Reset: nothing to change.` (RST-01, RST-03, RST-07, RST-08). Wave 1, autonomous.

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 01-05-PLAN.md — the `/claude:plugin reset` command surface (flag catalog, handler, router, help, completions) and its `index.ts` composition, plus the config-byte cucumber steps (RST-01, RST-03). Wave 2, autonomous.

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 01-06-PLAN.md — rebuild and run-shape scenarios in `reset.feature`: current and pinned versions, dependencies, declared enabled state, both scopes, json mode, nothing to change (RST-01, RST-03, RST-07). Wave 3, autonomous.
- [x] 01-07-PLAN.md — removal and data scenarios in `reset-removal.feature`: generated agents, MCP entries, built-in registrations, saved workflows, plugin data with and without `--keep-data` (RST-02, RST-04). Wave 3, autonomous.
- [x] 01-08-PLAN.md — lock, refusal, and recovery scenarios in `state-lock.feature` and `reset-recovery.feature`: a held lock, unreadable state or adapter document, a missing base config, failure partway and convergence (RST-07, RST-08). Wave 3, autonomous.

### Phase 2: Reset for Earlier Releases

**Goal**: `reset` rebuilds a scope that an earlier release wrote: it removes the files that only earlier releases created, and in a scope with a `state.json` and no `claude-plugins.json`, it writes the config from the old state before it rebuilds.
**Depends on**: Phase 1
**Requirements**: RST-05, RST-06
**Open questions**: None from REQUIREMENTS.md. The discuss step settles how `reset` holds the legacy knowledge (the `mcp.json` marker, the pre-0.10 agent marker, the former saved workflow directory, and the tolerant state reader) without importing `persistence/migrate.ts`, `persistence/migrate-config.ts`, `bridges/mcp/legacy.ts`, or `bridges/agents/legacy-grant-form.ts`, which Phases 3 to 5 delete, and without a `fallow dupes` clone group against them in the meantime.
**Research flag**: None.
**Notes**: The tolerant reader replaces the first-run config migration (`persistence/migrate-config.ts`) for the one case the milestone keeps. It reads only the marketplace names, the source text, the plugin names, and the disabled flag, from a `state.json` of any `schemaVersion` an earlier release wrote, and it fails closed on a file it cannot read (the project rule for corrupt data). The fixtures are files that 0.23.0, the last release with migration code, and the releases before it wrote.
**Success Criteria** (what must be TRUE):
  1. In a scope that holds marked entries in `mcp.json`, generated agent files with the pre-0.10 marker, and workflow files in the former saved directory, `reset` removes all three kinds, and the user's own `mcp.json` entries, agents, and workflow files are byte-identical (RST-05).
  2. In a scope with a `state.json` from an earlier release and no `claude-plugins.json`, `reset` writes a `claude-plugins.json` that declares each recorded marketplace by its name and source text and each recorded plugin, with `enabled: false` for a disabled one, and then rebuilds the scope from it (RST-06).
  3. When that `state.json` cannot be read, `reset` refuses with a remedy, writes no config, and deletes nothing (RST-06).
  4. A scope that 0.23.0 wrote, with leftovers of every kind, holds after one `reset` the same marketplaces, plugins, and staged artifacts as a scope where the same declarations were installed fresh (RST-05, RST-06).

**Plans**: 8/8 plans complete
**Wave 1**
- [x] 02-01-PLAN.md — reset's tolerant `state.json` reader under `orchestrators/reset/legacy/`: any earlier schema version, fail closed with the reset remedy, and the config projection with MIG-01's entry rules (RST-06). Wave 1, autonomous.
- [x] 02-02-PLAN.md — reset's legacy `mcp.json` read and the removal of its marked entries, keeping the user's entries, deleting an emptied file, and the dropped-comments notice (RST-05). Wave 1, autonomous.
- [x] 02-03-PLAN.md — reset's pre-0.10 agent marker check and the exported generated-agent prefix (RST-05). Wave 1, autonomous.
- [x] 02-04-PLAN.md — reset's removal of the recorded workflow files from the former saved directory (RST-05). Wave 1, autonomous.
- [x] 02-05-PLAN.md — the `config-written` outcome kind and its `added` row, counted in the success tally (RST-06). Wave 1, autonomous.

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 02-06-PLAN.md — the sweep wiring: the tolerant read, the config write before the first removal, the three legacy removals in order, `reset.ts` over the swept view, the `reset-recovery.feature` updates, and no temporary fallow marker left (RST-05, RST-06). Wave 2, autonomous.

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 02-07-PLAN.md — `reset-earlier-releases.feature`: marked `mcp.json` entries of an undeclared plugin, an emptied `mcp.json`, a pre-0.10 agent file, and the config written from 0.4.3 and 0.19.2 records (RST-05, RST-06). Wave 3, autonomous.
- [x] 02-08-PLAN.md — the 0.23.0 record shape, the former-directory writer, the remembered-scope steps, and `reset-upgrade.feature`: the config from a 0.23.0 record, former-directory workflows, and one reset of a 0.23.0 scope with every leftover equal to a fresh install (RST-05, RST-06). Wave 3, autonomous.

### Phase 3: Generation Stamp

**Goal**: `schemaVersion` in `state.json` names the generation of every derived file; a scope of another generation gets one warning that names `reset`, is refused by every other command, and is never changed; and no code converts an older `state.json`.
**Depends on**: Phase 2
**Requirements**: GEN-01, GEN-02, GEN-03, GEN-04, RMV-01
**Open questions**: GEN-01 (whether `agents-index.json` keeps its own `schemaVersion`); GEN-02 (whether a scope of another generation still gives its staged skills and commands to the load). GEN-03 exempts `reset` and `help`; the discuss step confirms whether a command that reads no state, such as `reload`, is exempt too.
**Research flag**: None.
**Notes**: Reading only one value leaves `persistence/migrate.ts` unreachable, so RMV-01 lands here: the legacy fills, the background rewrite, the `persistMigration` option of its 10 callers, the IL-3 `console.warn`, and the `migrate-console-warn-only` rule and the `no-console` exemption in `rule-packs/architecture.json` go in the commit that changes `loadState`, because a rule-pack rule whose files match nothing fails `npm run fallow`. The value this phase writes is the one the milestone's final build writes; Phase 5 completes the record shape under the same value, because no release carries the shape in between. Phase 2 comes first because after this phase `reset` is the only way out of a scope an earlier release wrote, with or without a config.
**Success Criteria** (what must be TRUE):
  1. A scope with no `state.json` counts as the current generation: a fresh install and load print no generation warning, and the `state.json` they write carries the current value (GEN-01, GEN-04).
  2. A load that finds a `state.json` of another generation, such as one 0.23.0 wrote, prints one warning that names `/claude:plugin reset`, leaves every file of that scope byte-identical, and does not throw, with `autoapply` on and off (GEN-02).
  3. In that scope, every command except `reset` and `help` refuses with the same remedy and changes nothing, and after a `reset` the warning and the refusals are gone (GEN-03).
  4. No code converts an older `state.json`: `persistence/migrate.ts`, the `persistMigration` option, the background rewrite with its `console.warn`, and its rule-pack exemption are gone with their tests, and `npm run check` passes (RMV-01).

**Plans**: 11/11 plans complete
**Wave 1**
- [x] 03-01-PLAN.md — `StateGenerationError` with the reset remedy, the `otherGenerationScopes` probe with the agent grants step as its first consumer, and the one `STATE_SCHEMA_VERSION` constant in the reader, reset's tolerant reader, the harness writers, and the shared test seeds (GEN-01, GEN-02, GEN-03). Wave 1, autonomous.
- [x] 03-02-PLAN.md — the `state-generation-skipped` and `state-generation-refused` notification kinds end to end, with the shared refusal text, the docs, the wire schema, and a temporary fallow bridge for the waiting exports (GEN-02, GEN-03). Wave 1, autonomous.

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 03-03-PLAN.md — a load skips a scope of another generation after one warning, printed first, with autoapply off and on, in a pi-subagents child too, and keeps offering its staged skills; `state-generation.feature` (GEN-02). Wave 2, autonomous.
- [x] 03-04-PLAN.md — the edge gate refuses every command but `reset`, `help`, and `reload` while either scope is of another generation, the LLM tools return the refusal as an error, and `state-generation-refusal.feature` (GEN-03). Wave 2, autonomous.
- [x] 03-05-PLAN.md — the install-family test fixtures stamped with the constant and complete records, proven by the strict-reader probe (GEN-01, RMV-01). Wave 2, autonomous.
- [x] 03-06-PLAN.md — the update, reinstall, enable-disable, uninstall, and prune test fixtures stamped and completed (GEN-01, RMV-01). Wave 2, autonomous.
- [x] 03-07-PLAN.md — the reconcile, reset, import, MCP step, and persistence test fixtures stamped and completed (GEN-01, RMV-01). Wave 2, autonomous.
- [x] 03-08-PLAN.md — the marketplace orchestrator test fixtures stamped and completed (GEN-01, RMV-01). Wave 2, autonomous.
- [x] 03-09-PLAN.md — the edge handler, hooks bridge, architecture, transaction, and integration test fixtures stamped and completed (GEN-01, RMV-01). Wave 2, autonomous.

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 03-10-PLAN.md — in one commit, `loadState` reads only generation 4 and writes nothing, and `persistence/migrate.ts`, `persistMigration`, the background rewrite with its `console.warn`, the rule-pack exemption, and their tests and scenarios go; then the comments and the fallow bridge (RMV-01, GEN-01, GEN-04). Wave 3, autonomous.

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 03-11-PLAN.md — scenarios for real upgrades: the load warning with each earlier release's schema version, autoapply, an RPC and a terminal reload, the refusal in the terminal and through the list tool, a fresh install at generation 4, and a reset that ends the warning and the refusal (GEN-01, GEN-02, GEN-03, GEN-04). Wave 4, autonomous.

### Phase 4: Load Without Migrations

**Goal**: A load, `apply`, `pending`, and `autoapply` migrate nothing: no code outside `reset` writes `claude-plugins.json` from state, the load-time move from `mcp.json` to `mcp-adapter.json` and its notice are gone, and install, update, and uninstall no longer read `mcp.json`.
**Depends on**: Phase 3
**Requirements**: RMV-02, RMV-03
**Open questions**: None.
**Research flag**: None.
**Notes**: The removals are `persistence/migrate-config.ts` and its callers in `orchestrators/reconcile/{read-pass,load,apply,pending,autoapply-setting}.ts`; `orchestrators/reconcile/mcp-migration.ts` (953 lines), `bridges/mcp/legacy.ts`, the legacy branches of `bridges/mcp/{stage,unstage}.ts` and `orchestrators/plugin/update-swap.ts`, and the `notifyMcpMigration` message family in `shared/notification-*.ts`. The option hold-back that runs after the move today (D-PG10-25, `orchestrators/reconcile/option-withhold.ts`) is not legacy and stays. After this phase only `reset` touches `mcp.json`; the NFR-10 wording that keeps it as a root "for legacy entries" changes in Phase 7.
**Success Criteria** (what must be TRUE):
  1. A load, `apply`, `pending`, or `autoapply` in a scope with a `state.json` and no `claude-plugins.json` writes no `claude-plugins.json` (RMV-02).
  2. A load in a scope whose `mcp.json` holds an entry the extension marked moves nothing, prints no move notice, and leaves `mcp.json` and `mcp-adapter.json` byte-identical (RMV-03).
  3. Installing, updating, and uninstalling a plugin with MCP servers leave a marked entry in `mcp.json` byte-identical, and the servers still reach `mcp-adapter.json` or Pi's built-in MCP (RMV-03).
  4. `persistence/migrate-config.ts`, `orchestrators/reconcile/mcp-migration.ts`, `bridges/mcp/legacy.ts`, and the `notifyMcpMigration` message family are gone with their unit tests, integration tests, and feature scenarios, and `npm run check` passes (RMV-02, RMV-03).

**Plans**: 5/5 plans complete
**Wave 1**
- [x] 04-01-PLAN.md — the MIG-01 first-run config migration goes, and in the same commit the D-NBC-06 fail-safe stops a scope with no `claude-plugins.json` whose plan would uninstall or remove something on one failed row in the load, the autoapply load, `apply`, `pending`, and `autoapply`; then the comments, the module README, the cucumber rules, and PROJECT.md (RMV-02). Wave 1, autonomous.
- [x] 04-02-PLAN.md — the unstage behind `uninstall`, `disable`, and `prune`, the update swap, and the prune rollback touch only `mcp-adapter.json`, with `McpUnstagePartialError` gone; `legacy-entries.feature` with the uninstall and update scenarios (RMV-03). Wave 1, autonomous.

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 04-03-PLAN.md — the load-time MCP move goes: `mcp-migration.ts`, the move-only legacy functions and barrel re-exports, the recorded-sha presence probe, their tests, `legacy-move.feature`, and the live pi-mcp-adapter canary; the load scenario of `legacy-entries.feature` and the rewritten background-child scenario (RMV-03). Wave 2, autonomous.

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 04-04-PLAN.md — a throw out of the MCP load step becomes a failed `mcp-adapter.json` row in the scope's cascade; the step's names say "MCP load step", its notices go through `notifyMcpConfigNotices`, and the `mcp-migration` kind leaves the code, the wire, the schema, and `docs/json-output.md` (RMV-03). Wave 3, autonomous.

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 04-05-PLAN.md — the install family's MCP stage reads and writes only `mcp-adapter.json`, `bridges/mcp/legacy.ts` goes, the install scenario of `legacy-entries.feature`, and the `leftover-removed` kind leaves the code, the wire, the schema, and `docs/json-output.md` (RMV-03). Wave 4, autonomous.

### Phase 5: Complete Records

**Goal**: Every install writes every field a current record can carry, and every reader takes a record's MCP servers, hook entries, options, skill names, and agent grants from the record and its agents-index row alone, with the legacy agent grant translation and the pre-0.10 agent marker left only in `reset`.
**Depends on**: Phase 3 (runs after Phase 4, because both change `orchestrators/plugin/update-swap.ts` and the MCP bridge)
**Requirements**: GEN-05, RMV-04, RMV-05
**Open questions**: None.
**Research flag**: None.
**Notes**: GEN-05 lands with RMV-04, never after it: the record fields become required in the state type, and the compiler then finds each reader's fallback. The legacy reader of `orchestrators/mcp/recorded-servers.ts` goes with its `LegacyServersSource` type, which is threaded through list, info, install, update, convergence, and the built-in MCP registration, and with the containment check that guards only that reader (UF-1). RMV-05 removes `bridges/agents/legacy-grant-form.ts` from `grant-rewrite.ts` and `mcp-async-warning.ts`, and the pre-0.10 marker from `bridges/agents/marker.ts`; `reset` keeps its own copy from Phase 2.
**Success Criteria** (what must be TRUE):
  1. A record that install, update, reinstall, enable, import, or apply writes carries every field of the current record type, an empty value included, and the state type marks each of those fields required (GEN-05).
  2. `list`, `info`, the built-in MCP registration, and the hook routing show a plugin's MCP servers, hook entries, options, and skill names as its record holds them, even after the plugin's files change on disk (RMV-04).
  3. The legacy reader of `orchestrators/mcp/recorded-servers.ts` and its `LegacyServersSource` type are gone from every caller (RMV-04).
  4. The session-start agent grants step switches each generated agent between the adapter and built-in grants from its agents-index row alone, and the legacy grant translation and the pre-0.10 marker appear in no module but `reset` (RMV-05).
  5. The tests and feature scenarios of the removed fallbacks are gone, and `npm run check` passes (GEN-05, RMV-04, RMV-05).

**Plans**: 12/12 plans complete
**Wave 1**
- [x] 05-01-PLAN.md — every record writer (the install state phase, the update swap, the disabled-update refresh, and the convergence placeholder) fills `hookEntries`, `mcpServerConfigs`, `mcpBundle`, `dependencyDisabled`, `userConfig`, and `compatibilityBasis` with `[]`, `[]`, `false`, `false`, `null`, and `"neutral"` when the plugin declares nothing, proven by load round-trip tests, while the schema still accepts their absence; the shared test seeds build complete records (GEN-05). Wave 1, autonomous.
- [x] 05-02-PLAN.md — a staged skill whose file holds no stored names gets no alias: `legacyAliases` and `skillSuffix` go, with the scenario in `aliases.feature` (RMV-04). Wave 1, autonomous.
- [x] 05-03-PLAN.md — the agents bridge owns only files with the current `generatedBy` line, so an update refuses to replace an agent file only a release before 0.10 marked (AG-5) and only `reset` claims it; the scenario in `features/agent/lifecycle.feature` (RMV-05). Wave 1, autonomous.

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 05-04-PLAN.md — the session-start agent grants step reads each agent's index row alone: `legacy-grant-form.ts` and the legacy-only warning exports go, every staged row stores `mcpImplementation` and `mcpForms`, and the index schema requires them, so a row without them stays an AG-4 corruption and is not rewritten; the scenario in `agent-grants.feature` and complete records in the seven orchestrator test files the plan edits (RMV-05). Wave 2, autonomous.
- [x] 05-05-PLAN.md — `info` builds every installed row's components, option note, and `requires:` line from the record, as Claude Code lists the installed copy, while the status, the reasons, FSTAT-07, and the WR-09 advisories still come from the catalog; the `info.feature` scenario in which edited plugin files change nothing shown, the docs, and complete records in the info tests (RMV-04). Wave 2, autonomous.
- [x] 05-06-PLAN.md — complete plugin records in the update, reinstall, enable-disable, and dependency-move test files, proven by a flip check on a scratch copy (GEN-05). Wave 2, autonomous.
- [x] 05-07-PLAN.md — complete plugin records in the install cascade, list, prune, clone collection, dependency index, and MCP verdict test files (GEN-05). Wave 2, autonomous.
- [x] 05-08-PLAN.md — complete plugin records in the reconcile test files (GEN-05). Wave 2, autonomous.
- [x] 05-09-PLAN.md — complete plugin records in the marketplace, import, hook routing, and built-in MCP registration test files (GEN-05). Wave 2, autonomous.
- [x] 05-10-PLAN.md — complete plugin records in the edge handler, extension entry, persistence, and integration test files (GEN-05). Wave 2, autonomous.

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 05-11-PLAN.md — `mcpServerConfigs` and `mcpBundle` become required and `recordedMcpServers` reads the record alone, keeping only the UF-1 refusal: the legacy reader, the re-resolved answer, the catch, and `UnreadableMcpServersReason` go, `LegacyServersSource` becomes `RecordedServersSource`, the scenarios and the helper that seeded a record without its servers go, and a reset-recovery outline shows that such a record leaves its scope `{unreadable}` until `reset` rebuilds it (GEN-05, RMV-04). Wave 3, autonomous.

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 05-12-PLAN.md — `hookEntries`, `compatibilityBasis`, `dependencyDisabled`, and `userConfig` become required, one commit per group: `info` lists hook entries from the record alone and its staged-hooks read and catalog state go, every stored verdict reads as neutral, `userConfig` holds `null` for no options, and the reset-recovery outline gains its last four rows (GEN-05, RMV-04). Wave 4, autonomous.

### Phase 6: Legacy Fence

**Goal**: The smaller legacy branches are gone, a lint rule keeps every legacy name and path inside the reset module, and the tree holds no test or feature file for removed behavior.
**Depends on**: Phase 5
**Requirements**: RMV-06, RMV-07, RMV-08
**Open questions**: The fence's form (an ESLint rule over identifiers and string literals, which can ban a name, where a fallow rule pack cannot, or another gate); its list of legacy names and paths; and which tests and feature files may name them, because the reset module's own tests and the reset scenarios need legacy fixtures.
**Research flag**: None.
**Notes**: RMV-06 lists the branches: `sha-<12>` versions, string sources and pre-hosted url sources in state, the legacy clone-URL lookup, the numbers-only marker defaults, the guard for unescaped entries, the missing-baseline fallback in `marketplace update`, and the kill path for children that an earlier release spawned. Each removal phase deleted its own tests; this phase runs RMV-08's final check over the whole tree. The guard for unescaped entries stays: `mcp.json` entries an earlier release wrote outlive the generation gate until `reset`, and pi-mcp-adapter and Pi's built-in MCP read them directly (accepted deviation, see 06-VERIFICATION.md).
**Success Criteria** (what must be TRUE):
  1. The `sha-<12>` versions, the string sources and pre-hosted url sources in state, the legacy clone-URL lookup, the numbers-only marker defaults, the guard for unescaped entries, the missing-baseline fallback in `marketplace update`, and the kill path for children an earlier release spawned are gone with their tests (RMV-06).
  2. A lint rule that `npm run check` runs fails when a legacy name or path appears outside the reset module and the tests the discuss step permits, and the tree passes it (RMV-07).
  3. No unit test, integration test, or feature file exercises removed behavior, the Phase 2 scenarios for a scope that 0.23.0 wrote still pass, and `npm run check` passes on the combined tree (RMV-08).

**Plans**: 20/20 plans complete
- [x] 06-01-PLAN.md
- [x] 06-02-PLAN.md
- [x] 06-03-PLAN.md
- [x] 06-04-PLAN.md
- [x] 06-05-PLAN.md
- [x] 06-06-PLAN.md
- [x] 06-07-PLAN.md
- [x] 06-08-PLAN.md
- [x] 06-09-PLAN.md
- [x] 06-10-PLAN.md
- [x] 06-11-PLAN.md
- [x] 06-12-PLAN.md
- [x] 06-13-PLAN.md
- [x] 06-14-PLAN.md
- [x] 06-15-PLAN.md
- [x] 06-16-PLAN.md
- [x] 06-17-PLAN.md
- [x] 06-18-PLAN.md
- [x] 06-19-PLAN.md
- [x] 06-20-PLAN.md

### Phase 7: Documentation

**Goal**: The READMEs, the CHANGELOG, the recorded decisions, `AGENTS.md`, and the codebase map describe `reset`, the upgrade step, and the code as it stands with no migration code.
**Depends on**: Phase 6
**Requirements**: DOC-01, DOC-02, DOC-03
**Open questions**: None.
**Research flag**: None.
**Notes**: The `readme` and `changelog` skills govern the writing, and `README.es.md` stays in sync with `README.md`. Today `AGENTS.md` names IL-3 (the migration `console.warn`), NFR-10's `mcp.json` root "kept for legacy entries", and NFR-2's `apply` then `/reload`; `.planning/codebase/` names `persistence/migrate.ts`, `orchestrators/reconcile/mcp-migration.ts`, `bridges/mcp/legacy.ts`, the legacy MCP reader, and the AMIG-01 move. The version bump offer belongs to the pull request step. The `docs/` pages (`mcp-compatibility.md`, `output-catalog.md`, `workflows-compatibility.md`) still describe the AMIG-01 move and other removed behavior that Phase 6 left to this phase (06-VERIFICATION.md lists the lines).
**Success Criteria** (what must be TRUE):
  1. `README.md` and each `README.*.md` translation document `reset`, `--scope`, `--keep-data`, and the upgrade step: run `/claude:plugin reset` in the first session after an upgrade (DOC-01).
  2. `CHANGELOG.md` records the `reset` command and the breaking change: a scope that an earlier release wrote must be reset before any other command works in it (DOC-02).
  3. PROJECT.md records `reset` as a divergence from Claude Code under its decision ID, and the amended NFR-2 and NFR-10 wording, and `AGENTS.md` carries the same wording (DOC-03).
  4. `AGENTS.md` and `.planning/codebase/` name no removed module, rule, or exemption, and describe the reset module and the legacy fence (DOC-03).

**Plans**: 10/10 plans complete
- [x] 07-01-PLAN.md
- [x] 07-02-PLAN.md
- [x] 07-03-PLAN.md
- [x] 07-04-PLAN.md
- [x] 07-05-PLAN.md
- [x] 07-06-PLAN.md
- [x] 07-07-PLAN.md
- [x] 07-08-PLAN.md
- [x] 07-09-PLAN.md
- [x] 07-10-PLAN.md

## Progress

| Phase | Plans Complete | Status | Completed |
| --- | --- | --- | --- |
| 1. Reset Command | 8/8 | Complete    | 2026-12-05 |
| 2. Reset for Earlier Releases | 8/8 | Complete    | 2026-12-06 |
| 3. Generation Stamp | 11/11 | Complete    | 2026-12-06 |
| 4. Load Without Migrations | 5/5 | Complete    | 2026-12-06 |
| 5. Complete Records | 12/12 | Complete    | 2026-12-07 |
| 6. Legacy Fence | 20/20 | Complete    | 2026-12-07 |
| 7. Documentation | 10/10 | Complete    | 2026-12-07 |

## Carried Forward

- system-git: the open `[system-git]` windows in [WINDOWS.md](WINDOWS.md) (117-149: checks that need a real GitHub host, real ssh, Windows, macOS, or another git build, the Spanish README read, and the D-SG-22 clone-note gaps on rarer rows); the git-aware edge-test traps and the three `HttpError`-shaped fakes (08-02/08-03 follow-ups); the pinned-source reuse of a `-submodules` copy; the version bump, declined for now.
- integration-rescope: BACKLOG DIRGITTAG-01, HOOKLATESS-01 (a parity question for the user), and HOOKASYNCRESUME-01 in [BACKLOG.md](BACKLOG.md); the three Phase 6.1 CHANGELOG lines in STATE.md and the accepted fallow `weakened-tests` finding on `standalone-prune` go to the milestone PR; Nyquist validation for all nine phases; the `dispatch-exec.test.ts` large-environment fragility.
- parity-gaps: AGTLONGNAME-01 and PG1-TIMING-01 stay open; Phase 5 A9 closes with the PR's CI `behavioral` job on Node 24; SEED-261107-kax stays dormant pending upstream open-gsd/gsd-core#4649; the BACKLOG entries the milestone added (among them HOOKRESULT-01, MCPSAMPLING-01, MCPOPENUI-01, PITRUSTPATHS-01, STOPMODECHECK-01, and SIBLINGPREFIX-01) in [BACKLOG.md](BACKLOG.md).
- behavioral-gaps: the 25 BACKLOG entries the milestone added (among them ASYNCNEWSESSION-01, AMIGTRUST-01, WORKERHOMEDIR-01, SESSIONENDENV-01, PRUNECFG-01) in [BACKLOG.md](BACKLOG.md); the unknown writer to the real `~/.pi` during `npm run check` (P1-DC-53); Nyquist validation for phases 2, 3, 4, 8, 9, 10, 11, 12, 14, and 16.
- mcp-builtin: BACKLOG COMPLIMPL-01, STAMPTYPE-01, GRANTRUNARG-01, STAMPREQ-01, EDGEDEPSCASES-01, PENDAPPLY-01, CONTAINCATCH-01, BLTREPEAT-01, SUBCHILDVAR-01, BLTOWNER-01 (narrowed), DENYPIN-01, and the 17 deferred built-in MCP items in [BACKLOG.md](BACKLOG.md); Phase 2's one open Nyquist gap (a `/reload` implementation switch, MSEL-02); the Pi 1.5.0 RPC double `session_start` fix on `acolomba/pi` branch `fix/rpc-double-session-start`, for the user to report upstream.
- component-features: upstream fixes wait on the user's review on forks `acolomba/pi` (`fix/input-transform-expand-opt-out`) and `acolomba/pi-subagents` (`fix/mcp-direct-tools-adapter-7`); MCPBG-01, PIEXPAND-01, WFLOCAL-01 and MCPCANARY-01 stay in [BACKLOG.md](BACKLOG.md); D-CF7-05 awaits a live probe of Claude Code.
- `DEPADV-01` and `WOUT-01` remain in [BACKLOG.md](BACKLOG.md): Pi's shrinkwrap pins a nested `brace-expansion@5.0.9`, and workflow output is unobserved.
- Closed under D-BG-1001 (behavioral-gaps Phase 10, pending user review, P10-DC-01): the json-output `09/` D-03 choice. The LLM tools return `isError: true`, never throw; Pi 1.5.0 delivers a returned `isError` to the model as a failed tool result.
- `DBLEMIT-01`, `PSRC-01`, `USRCFG-01`, `MIGR-01`, and `NAMEFOLD-01` stay in [BACKLOG.md](BACKLOG.md), out of this milestone's scope.
- `HOSTED-DNS-01` remains accepted under D-PL5-31 until a hostname-resolution policy is designed and implemented.

Earlier carried items remain in [the archived roadmap](milestones/v1.20-ROADMAP.md), and their current dispositions are tracked in [WINDOWS.md](WINDOWS.md).
