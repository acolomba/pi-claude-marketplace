# Roadmap: pi-claude-marketplace

## Milestones

### In progress milestone foreground-child-hooks -- Foreground Child Hooks

- [x] **Phase 1: Hooks in Foreground Children** - A plugin's hooks run inside a subagent that the main session waits for (completed 2026-12-24)

#### Phase Details

### Phase 1: Hooks in Foreground Children

**Goal**: A plugin's guard, start and stop hooks work inside a subagent that the main session waits for, as they do in Claude Code
**Depends on**: Nothing
**Requirements**: FCH-01, FCH-02, FCH-03, FCH-04, FCH-05, FCH-06, FCH-07, FCH-08, FCH-09, FCH-10
**Success Criteria** (what must be TRUE):

1. A plugin's `PreToolUse` guard blocks a tool call of a waiting fork, of a plugin agent and of an in-process workflow child, and the hook's input names the child.
2. `SubagentStart` context appears in the child's first model request, and a `SubagentStop` block makes the child go on.
3. No event of a child runs twice, and a child that cannot run its own hooks is still observed by the main session.
4. A limited fork still refuses a forbidden tool, also when a hook fails, and the main session's environment and hook state do not change.
5. The documents say which children run hooks and which do not, with evidence.

**Plans**: 9/9 plans complete

- [x] 01-01-PLAN.md — The hooks bridge in a foreground child: its own session, its own hook processes (wave 1)
- [x] 01-02-PLAN.md — The way into a child: the child entry, the slot and pi-subagents' registry (wave 1)
- [x] 01-03-PLAN.md — Start, end and notices of a foreground child (wave 2)
- [x] 01-04-PLAN.md — One side runs each event: the child lane and the observer (wave 2)
- [x] 01-05-PLAN.md — Hooks between the tool limits of a waiting fork (wave 2)
- [x] 01-06-PLAN.md — Switch the hooks on and restate the scenarios that change (wave 3)
- [x] 01-07-PLAN.md — Scenarios with real children, failures included, each with a red control (wave 4)
- [x] 01-08-PLAN.md — User documents, research pages and changelog (wave 5)
- [x] 01-09-PLAN.md — Decision rows, backlog, unsent drafts and codebase maps (wave 5)

### Completed milestones

- ✅ **runtime-gaps** Claude Code Run-time Parity Gaps — completed 2026-12-24 on branch `features/runtime-gaps` (no pull request yet); 17 phases, 166 plans, 45/45 requirements closed (25 in full, 15 with a named limit, 5 not shipped). [Archive](milestones/runtime-gaps-ROADMAP.md), [requirements](milestones/runtime-gaps-REQUIREMENTS.md), [audit](milestones/runtime-gaps-MILESTONE-AUDIT.md).
- ✅ **scope-isolation** Scope Isolation — completed 2026-12-19 on branch `features/scope-isolation` (PR [#380](https://github.com/acolomba/pi-claude-marketplace/pull/380)); 2 phases, 24 plans, 12/12 requirements. [Archive](milestones/scope-isolation-ROADMAP.md), [requirements](milestones/scope-isolation-REQUIREMENTS.md), [audit](milestones/scope-isolation-MILESTONE-AUDIT.md).
- ✅ **plugin-search** Plugin Search — completed 2026-12-16 on branch `features/plugin-search` (first closed 2026-12-15, reopened for the maintainer's decisions; PR [#374](https://github.com/acolomba/pi-claude-marketplace/pull/374), merged to main 2026-12-16 as squash `7d82fec3`); 6 phases, 35 plans, 42/42 active requirements (5 retired). [Archive](milestones/plugin-search-ROADMAP.md), [requirements](milestones/plugin-search-REQUIREMENTS.md), [audit](milestones/plugin-search-MILESTONE-AUDIT.md).
- ✅ **new-backwards-compatibility** New Backwards Compatibility — completed 2026-12-07 on branch `features/new-backwards-compatibility` (PR [#353](https://github.com/acolomba/pi-claude-marketplace/pull/353), merged to main 2026-12-08 as squash `5b2a3900`; released in npm 0.24.0); 7 phases, 74 plans, 24/24 requirements. [Archive](milestones/new-backwards-compatibility-ROADMAP.md), [requirements](milestones/new-backwards-compatibility-REQUIREMENTS.md), [audit](milestones/new-backwards-compatibility-MILESTONE-AUDIT.md).
- ✅ **system-git** System Git — completed 2026-12-01 on branch `features/system-git` (PR #342, merged to main 2026-12-01 as squash `87c4f0a3`; released in npm 0.24.0); 8 phases, 104 plans, 35/35 requirements. [Archive](milestones/system-git-ROADMAP.md), [requirements](milestones/system-git-REQUIREMENTS.md), [audit](milestones/system-git-MILESTONE-AUDIT.md).
- ✅ **integration-rescope** Integration Test Rescope — completed 2026-11-23 on branch `claude/stoic-shannon-la9q7o` (PR #332, merged to main 2026-11-24 as squash `22040546`; released in npm 0.24.0); 9 phases (one inserted), 26 plans, 22/22 requirements. [Archive](milestones/integration-rescope-ROADMAP.md), [requirements](milestones/integration-rescope-REQUIREMENTS.md), [audit](milestones/integration-rescope-MILESTONE-AUDIT.md).
- ✅ **parity-gaps** Claude Code Parity Gaps and Defects — completed 2026-11-17 on branch `features/gaps` (PR #324, merged to main 2026-11-17 as squash `1b33c7eb`; released in npm 0.24.0); 11 phases, 102 plans, 42/42 requirements. [Archive](milestones/parity-gaps-ROADMAP.md), [requirements](milestones/parity-gaps-REQUIREMENTS.md), [audit](milestones/parity-gaps-MILESTONE-AUDIT.md).
- ✅ **behavioral-gaps** Behavioral Coverage Gaps — completed 2026-11-08 on branch `features/behavioral-gaps` (PR #310, merged to main 2026-11-10 as squash `cfa62684`; released in npm 0.24.0); 16 phases, 36 plans, 34/34 requirements. [Archive](milestones/behavioral-gaps-ROADMAP.md), [requirements](milestones/behavioral-gaps-REQUIREMENTS.md), [audit](milestones/behavioral-gaps-MILESTONE-AUDIT.md).
- ✅ **mcp-builtin** MCP Built-in — completed 2026-11-05 on branch `features/mcp-builtin` (PR [#303](https://github.com/acolomba/pi-claude-marketplace/pull/303), merged to main 2026-11-07 as squash `450c417e`, released as npm 0.23.0; user review done 2026-11-06, review fixes merged); 6 phases, 55 plans, 31/31 requirements. [Archive](milestones/mcp-builtin-ROADMAP.md), [requirements](milestones/mcp-builtin-REQUIREMENTS.md), [audit](milestones/mcp-builtin-MILESTONE-AUDIT.md).
- ✅ **component-features** Component Behavioral Tests — completed 2026-11-03 on branch `claude/quirky-planck-hhm592` (first closed 2026-11-02, reopened for the user's decisions; PR [#295](https://github.com/acolomba/pi-claude-marketplace/pull/295), merged to main 2026-11-03 as squash `bdbb5f23`, released as npm 0.22.0); 8 phases, 65 plans, 62/62 requirements. [Archive](milestones/component-features-ROADMAP.md), [requirements](milestones/component-features-REQUIREMENTS.md), [audit](milestones/component-features-MILESTONE-AUDIT.md).
- ✅ **plugin-lifecycle** Marketplace and Plugin Lifecycle Backlog — completed 2026-10-29 on branch `features/plugin-lifecycle-p11` in PR #290 (merged to main 2026-10-30 as squash `f2954557`, released in npm 0.21.0); 11 phases, 80 plans, 64/64 requirements. [Archive](milestones/plugin-lifecycle-ROADMAP.md), [requirements](milestones/plugin-lifecycle-REQUIREMENTS.md), [audit](milestones/plugin-lifecycle-MILESTONE-AUDIT.md).
- ✅ **lifecycle-coverage** Plugin Lifecycle Behavioral Tests — completed 2026-10-25 on branch `claude/plugin-lifecycle-coverage-b1d431` (PR #274, merged to main 2026-10-26 as squash `eab57d73`, released in npm 0.21.0); 30 phases, 76 plans, 104/104 requirements. [Archive](milestones/lifecycle-coverage-ROADMAP.md), [requirements](milestones/lifecycle-coverage-REQUIREMENTS.md), [audit](milestones/lifecycle-coverage-MILESTONE-AUDIT.md).
- ✅ **marketplace-features** Marketplace Behavioral Tests — completed 2026-10-21 on branch `features/cucumber-behavioral-tests` (PR #271, merged 2026-10-22, released in npm 0.21.0); 14 phases, 82 plans, 97/97 requirements. [Archive](milestones/marketplace-features-ROADMAP.md), [requirements](milestones/marketplace-features-REQUIREMENTS.md), [audit](milestones/marketplace-features-MILESTONE-AUDIT.md).
- ✅ **json-output** Mode-Keyed Presentation Strategies — completed 2026-10-11, merged to main 2026-10-11 (PR #251, squash `0e45ffd9`), released in npm 0.21.0; 9 phases, 50 plans, 36/36 requirements. [Archive](milestones/json-output-ROADMAP.md), [requirements](milestones/json-output-REQUIREMENTS.md), [audit](milestones/json-output-MILESTONE-AUDIT.md).
- ✅ **mcp-4** MCP 4 — completed 2026-10-10, merged to main 2026-10-10 (PR #250, squash `94160614`), released as 0.20.0; 8 phases, 73 plans, 41/41 requirements. [Archive](milestones/mcp-4-ROADMAP.md), [requirements](milestones/mcp-4-REQUIREMENTS.md), [audit](milestones/mcp-4-MILESTONE-AUDIT.md).
- ✅ **any-git-host** — completed 2026-09-30, merged to main 2026-09-30 (PR #221). [Archive](milestones/ws-git-hosts-2026-10-01/milestones/any-git-host-ROADMAP.md).
- ✅ **v1.20 transitive-dependencies** — completed 2026-09-24, merged to main 2026-10-01 (PR #198); 12 phases, 55 plans, 45/45 requirements. [Archive](milestones/v1.20-ROADMAP.md), [requirements](milestones/v1.20-REQUIREMENTS.md), [audit](milestones/v1.20-MILESTONE-AUDIT.md).
- ✅ **workflows-replay** — completed 2026-09-21, merged to main 2026-09-24 (PR #205). [Archive](milestones/ws-workflows-2026-09-27/milestones/workflows-replay-ROADMAP.md).
- ✅ **test-backlog** — completed 2026-09-18. [Archive](milestones/test-backlog-ROADMAP.md).
- ✅ **refine-unit-tests** — completed 2026-09-13. [Archive](milestones/refine-unit-tests-ROADMAP.md).
- ✅ **v1.19 Unit Test Refactor** — completed 2026-09-04. [Archive](milestones/v1.19-ROADMAP.md).

Earlier milestones remain in [MILESTONES.md](MILESTONES.md).

## Phases

<details>
<summary>✅ runtime-gaps — Claude Code Run-time Parity Gaps — COMPLETED 2026-12-24</summary>

17 phases, 166 plans. The phase list is in the [archive](milestones/runtime-gaps-ROADMAP.md).

</details>

<details>
<summary>✅ scope-isolation — Scope Isolation — SHIPPED 2026-12-19</summary>

- [x] Phase 1: Identical Scope Roots (8/8 plans) — completed 2026-12-19
- [x] Phase 2: Shared Workflow Directories (16/16 plans) — completed 2026-12-19

**Outcome:** 12/12 requirements, 2/2 phases, 7/7 integration seams, and 8/8 flows; 2,782 adapter-profile and 249 builtin-profile cucumber scenarios. The audit reads `tech_debt` with no blockers. Both phases closed with a verification override, because letter case on macOS or Windows and hard-link refusal on Android or AFS were not tested.

</details>

<details>
<summary>✅ plugin-search — Plugin Search — SHIPPED 2026-12-16</summary>

- [x] Phase 1: Search Index (5/5 plans) — completed 2026-12-14, its index removed by Phase 5
- [x] Phase 2: Search Command (4/4 plans) — completed 2026-12-14
- [x] Phase 3: Filters, Limit, and Speed (7/7 plans) — completed 2026-12-14
- [x] Phase 4: Documentation (3/3 plans) — completed 2026-12-14
- [x] Phase 5: Plain Scan and Match Fields (6/6 plans) — completed 2026-12-15
- [x] Phase 6: Shared Status Cache (10/10 plans) — completed 2026-12-16

**Outcome:** 42/42 active requirements (5 retired with the index), 6/6 phases, 11/11 integration seams, and 13/13 flows; 2,656 adapter-profile and 249 builtin-profile cucumber scenarios. `/claude:plugin search <term>...` prints one ranked list from every recorded catalog and every installed plugin, with no network use. `list`, `search`, the plugin browser, the LLM tool, and tab completion read one status cache that checks itself on every read. The audit reads `tech_debt` with no blockers. The runtime UAT found no defect; see [the UAT record](milestones/plugin-search-UAT.md).

</details>

<details>
<summary>✅ new-backwards-compatibility — New Backwards Compatibility — SHIPPED 2026-12-07</summary>

- [x] Phase 1: Reset Command (8/8 plans) — completed 2026-12-05
- [x] Phase 2: Reset for Earlier Releases (8/8 plans) — completed 2026-12-06
- [x] Phase 3: Generation Stamp (11/11 plans) — completed 2026-12-06
- [x] Phase 4: Load Without Migrations (5/5 plans) — completed 2026-12-06
- [x] Phase 5: Complete Records (12/12 plans) — completed 2026-12-07
- [x] Phase 6: Legacy Fence (20/20 plans) — completed 2026-12-07
- [x] Phase 7: Documentation (10/10 plans) — completed 2026-12-07

**Outcome:** 24/24 requirements, 7/7 phases, 11/11 integration points, and 2/2 flows pass; `claude-plugins.json` is the only source of truth, the code reads one generation of derived files, and `/claude:plugin reset` rebuilds a scope after an upgrade. The audit reads `tech_debt` with no blockers. The runtime UAT found two high defects (a completion crash and a bare reset that failed when both scopes were old); both were fixed, and the reset now sweeps every scope before it rebuilds the user scope first.

</details>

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

9 phases (one inserted), 26 plans. The phase list is in the [archive](milestones/integration-rescope-ROADMAP.md).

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

## Carried Forward

- runtime-gaps: BACKLOG SAGAP-01 to SAGAP-07, SKEFFCHILD-01, OWNSERVERLIMIT-01, RUNFIELDALIAS-01, and IMPORTHOOKREASON-01 in [BACKLOG.md](BACKLOG.md); the open `[runtime-gaps]` window in [WINDOWS.md](WINDOWS.md); the tech-debt items in [the archived audit](milestones/runtime-gaps-MILESTONE-AUDIT.md); the maintainer's review of D-RG1-01 to D-RG17-12 and of the accepted risks; the drafted companion requests in `.planning/upstream/`
- scope-isolation: BACKLOG NESTEDROOT-01 in [BACKLOG.md](BACKLOG.md); the tech-debt items in [the archived audit](milestones/scope-isolation-MILESTONE-AUDIT.md), among them a relative agent folder that starts with `..`, a project plugin that stays declared after a reset at home drops it, and three missing tests; the checks on macOS, Windows, Android, and AFS
- plugin-search: BACKLOG ARGQUOTE-01, ATOMICTMP-01, CATALOGCTRL-01, DISPLAYNAME-01, and ENTRYSTUB-01 in [BACKLOG.md](BACKLOG.md)
- new-backwards-compatibility: the audit's tech-debt items in [the archived audit](milestones/new-backwards-compatibility-MILESTONE-AUDIT.md): the `frontmatter.feature` scenarios that GEN-03 may make unreachable, the `lastReconciledExtensionVersion` field that `loadState` still threads, and the older PRD drift (ST-2/ST-3 field lists, NFR-11 peer range, section 12 test list, NFR-10 write roots). A bare `reset` (D-NBC-11), the output catalog entries, the PRD TC-9 row, and the superseded decision rows were closed after the archive. Still open: the CHANGELOG entry has no PR number, and the version bump, offered before merge.
- system-git: the open `[system-git]` windows in [WINDOWS.md](WINDOWS.md) (117-149: checks that need a real GitHub host, real ssh, Windows, macOS, or another git build, the Spanish README read, and the D-SG-22 clone-note gaps on rarer rows); the git-aware edge-test traps and the three `HttpError`-shaped fakes (08-02/08-03 follow-ups); the pinned-source reuse of a `-submodules` copy; the version bump, declined for now.
- integration-rescope: BACKLOG DIRGITTAG-01, HOOKLATESS-01 (a parity question for the user), and HOOKASYNCRESUME-01 in [BACKLOG.md](BACKLOG.md); the three Phase 6.1 CHANGELOG lines in STATE.md and the accepted fallow `weakened-tests` finding on `standalone-prune` go to the milestone PR; Nyquist validation for all nine phases; the `dispatch-exec.test.ts` large-environment fragility.
- parity-gaps: AGTLONGNAME-01 and PG1-TIMING-01 stay open; Phase 5 A9 closes with the PR's CI `behavioral` job on Node 24; SEED-261107-kax stays dormant pending upstream open-gsd/gsd-core#4649; the BACKLOG entries the milestone added (among them HOOKRESULT-01, MCPSAMPLING-01, MCPOPENUI-01, PITRUSTPATHS-01, STOPMODECHECK-01, and SIBLINGPREFIX-01) in [BACKLOG.md](BACKLOG.md).
- behavioral-gaps: the 25 BACKLOG entries the milestone added (among them ASYNCNEWSESSION-01, AMIGTRUST-01, WORKERHOMEDIR-01, SESSIONENDENV-01, PRUNECFG-01) in [BACKLOG.md](BACKLOG.md); the unknown writer to the real `~/.pi` during `npm run check` (P1-DC-53); Nyquist validation for phases 2, 3, 4, 8, 9, 10, 11, 12, 14, and 16.
- mcp-builtin: BACKLOG COMPLIMPL-01, GRANTRUNARG-01, EDGEDEPSCASES-01, PENDAPPLY-01, CONTAINCATCH-01, BLTREPEAT-01, SUBCHILDVAR-01, BLTOWNER-01 (narrowed), DENYPIN-01, and the 17 deferred built-in MCP items in [BACKLOG.md](BACKLOG.md); Phase 2's one open Nyquist gap (a `/reload` implementation switch, MSEL-02); the Pi 1.5.0 RPC double `session_start` fix on `acolomba/pi` branch `fix/rpc-double-session-start`, for the user to report upstream.
- component-features: upstream fixes wait on the user's review on forks `acolomba/pi` (`fix/input-transform-expand-opt-out`) and `acolomba/pi-subagents` (`fix/mcp-direct-tools-adapter-7`); MCPBG-01, PIEXPAND-01, WFLOCAL-01 and MCPCANARY-01 stay in [BACKLOG.md](BACKLOG.md); D-CF7-05 awaits a live probe of Claude Code.
- `DEPADV-01` and `WOUT-01` remain in [BACKLOG.md](BACKLOG.md): Pi's shrinkwrap pins a nested `brace-expansion@5.0.9`, and workflow output is unobserved.
- Closed under D-BG-1001 (behavioral-gaps Phase 10, pending user review, P10-DC-01): the json-output `09/` D-03 choice. The LLM tools return `isError: true`, never throw; Pi 1.5.0 delivers a returned `isError` to the model as a failed tool result.
- `DBLEMIT-01`, `PSRC-01`, `USRCFG-01`, `MIGR-01`, and `NAMEFOLD-01` stay in [BACKLOG.md](BACKLOG.md), out of this milestone's scope.
- `HOSTED-DNS-01` remains accepted under D-PL5-31 until a hostname-resolution policy is designed and implemented.

Earlier carried items remain in [the archived roadmap](milestones/v1.20-ROADMAP.md), and their current dispositions are tracked in [WINDOWS.md](WINDOWS.md).
