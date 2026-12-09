---
phase: 03-generation-stamp
plan: 11
subsystem: behavioral-tests
tags: [state, generation, gen-01, gen-02, gen-03, gen-04, cucumber]
status: complete
requires:
  - "loadState that reads only generation 4 (the generation flip)"
  - "the load warning and the command gate with the `found` field"
  - "the release rewrite steps and the newer-schema step"
provides:
  - "load scenarios for each earlier release's scope, autoapply, rpc reload, the terminal, a fresh install, and a reset"
  - "refusal scenarios with the found value, in the terminal, through the list tool, and after a reset"
  - "the step `the installation record of the {word} scope has schema version {int}`"
affects: [GEN-05 comment pass, DOC-03 documentation pass]
tech-stack:
  added: []
  patterns: []
key-files:
  created:
    - .planning/phases/03-generation-stamp/03-11-SUMMARY.md
  modified:
    - features/plugin/state-generation.feature
    - features/plugin/state-generation-refusal.feature
    - features/step_definitions/plugin/installation.steps.ts
key-decisions:
  - "GEN-02: the result tables keep the `needs reload` column that the file's earlier scenarios state, beside `kind`, `severity`, `scope`, and `found`"
  - "GEN-03: the refusal scenario for release 0.23.0 mirrors the file's first scenario, so it also adds the user-scope marketplace and checks that the user scope's bytes do not change"
  - "GEN-02: the terminal reload notice is pinned whole from the run: the wrapped warning, a blank row, and Pi's `Reloaded ...` line, which the notice step reads down to the editor border"
metrics:
  duration: "about 1 h"
  completed: 2026-12-06
actuals:
  tokens: 4000
  tasks: 3
  commits: 3
plan_head_before: 8408d8f690c23fc9410179f911c8e5c4a627faed
plan_head_after: 2d4d05e633beb983ae654ae020cc4ac4bcc909fa
---

# Phase 3 Plan 11: Late Behavioral Scenarios Summary

**Thirteen new scenarios pin the whole text a user and a model read for a scope that an earlier release left: one load warning with the release's schema version (1, 1, 2, 3), the same skip under autoapply and an rpc reload, the warning and the refusal in Pi's terminal, the refusal through the list tool, and schema version 4 after a fresh install or a reset. Each one fails on the tree just before the generation flip.**

## Tasks

| Task | Name | Commit | Files |
| ---- | ---- | ------ | ----- |
| 1 | A load skips the scope of each earlier release and states its schema version | 4e2d6d00 | features/plugin/state-generation.feature |
| 2 | A fresh install writes generation 4, a reset restores an earlier scope, and autoapply and reload skip it | 914c2241 | features/plugin/state-generation.feature, features/step_definitions/plugin/installation.steps.ts |
| 3 | The terminal and the model read the warning and the refusal, and a reset ends the refusal | 2d4d05e6 | features/plugin/state-generation.feature, features/plugin/state-generation-refusal.feature |

## Scenarios added

`features/plugin/state-generation.feature`:

- Scenario Outline "A load warns once for a project scope that release <release> left and changes none of its files (GEN-02)", rows 0.6.0 / 1, 0.19.2 / 2, 0.23.0 / 3
- "A load warns once for a project scope that release 0.4.3 left without a config and changes none of its files (GEN-02)"
- "A fresh install writes the current generation, and the next load reports nothing (GEN-01, GEN-04)"
- "After a reset, a scope that release 0.23.0 left loads with no warning at the current generation (GEN-01, D-NBC-05)"
- "With autoapply on, a load skips a project scope that release 0.23.0 left and applies nothing there (GEN-02, AAP-02)"
- "Reloading over rpc reports that the reload started, then the warning for a project scope that release 0.23.0 left (GEN-02)"
- "Pi's terminal shows the warning for a project scope that release 0.23.0 left, which names the reset (GEN-02)"

`features/plugin/state-generation-refusal.feature`:

- "A command refuses while the project scope holds what release 0.23.0 wrote and changes nothing (GEN-03)"
- "Pi's terminal shows the refusal, which names the reset (GEN-03)"
- "The list tool returns the refusal to the model while the project scope holds what release 0.23.0 wrote (GEN-03)"
- "After a reset, a command runs again in a scope that release 0.23.0 left (GEN-03, D-NBC-05)"

## Failing without the change

Each run copied the new feature files (and, from Task 2 on, the new step file) into a detached scratch worktree at 54bf23c5, the first-parent parent of the merge that carries the generation flip, and ran them there under the adapter profile. Final run: 45 scenarios, 32 passed (every scenario that existed before this plan), 13 failed (every new one).

| Scenario | Fails at | What the tree before the flip did |
| -------- | -------- | --------------------------------- |
| Outline row 0.6.0 (found 1) | `Then the session reports these results:` | the load converted the record and reported nothing |
| Outline row 0.19.2 (found 2) | `Then the session reports these results:` | same |
| Outline row 0.23.0 (found 3) | `Then the session reports these results:` | the load read the version-3 record and reported nothing |
| Release 0.4.3 without a config | `Then the session reports these results:` | the load converted the record and reported nothing |
| Fresh install | `Then the installation record of the project scope has schema version 4` | the record held version 3 |
| Reset, then a silent load | `Then the installation record of the project scope has schema version 4` | the record held version 3 |
| Autoapply on | `Then the session reports these results:` | the load ran apply and reported a cascade |
| Rpc reload | `Then the command reports these results:` | `reload-started`, then no warning row |
| Terminal warning | `Then pi's terminal shows this result of the command:` | no warning notice on screen (timed out) |
| Refusal of `list` | `Then the command reports these results:` | `list` reported its cascade |
| Terminal refusal | `Then pi's terminal shows this result of the command:` | no refusal notice on screen (timed out) |
| List tool | `Then the model receives these calls:` | the tool returned `[project] fixtures -- 1 available • 1 installed -- {home}/marketplaces/fixtures` |
| Reset, then `list` | `Then the installation record of the project scope has schema version 4` | the list passed and the record held version 3 |

## Step texts used

| Step | Definition file |
| ---- | --------------- |
| `Given the marketplace {string} is published as a dir source` (Background) | features/step_definitions/marketplace/*.steps.ts (existing) |
| `Given the marketplace {string} offers these plugins:` (Background) | features/step_definitions/marketplace/*.steps.ts (existing) |
| `Given the marketplace {string} is added to the {word} scope` | features/step_definitions/marketplace/*.steps.ts (existing) |
| `Given the user has run {string}` | features/step_definitions/command.steps.ts |
| `Given the installation record of the {word} scope is rewritten as release {string} wrote it` | features/step_definitions/plugin/installation.steps.ts |
| `Given the {word} scope holds what release 0.4.3 left: its installation record and no config` | features/step_definitions/plugin/installation.steps.ts |
| `Given the files of the {word} scope are remembered` / `Then the files of the {word} scope are unchanged` | features/step_definitions/scope-state.steps.ts |
| `Given the config and installation record bytes of the {word} scope are remembered` / `Then ... are unchanged` | features/step_definitions/config.steps.ts |
| `Given a config in scope {word} and layer {word}, with this text:` | features/step_definitions/config.steps.ts |
| `Given pi runs with the scripted model` / `Given the scripted model plays these steps:` / `Then the model receives these calls:` | features/step_definitions/model.steps.ts |
| `When the user reloads pi` / `When the user prompts {string}` / `Then the session reports these results:` / `Then the session reports no results` / `Then the session offers these skills:` | features/step_definitions/session.steps.ts |
| `When the user runs {string}` / `When the user runs {string} in pi's terminal` / `Then the command reports these results:` / `Then pi's terminal shows this result of the command:` / `Then the result lists these plugins:` | features/step_definitions/command.steps.ts |
| `Then the installation record of the {word} scope has schema version {int}` (new) | features/step_definitions/plugin/installation.steps.ts |

## CI timing

- The two feature files, adapter profile: 45 scenarios in about 22 s wall time (about 65 s of scenario time summed over the workers). The 13 new scenarios run under the adapter profile only, in the adapter lifecycle leg (`features/marketplace features/plugin`), whose D-CF1-16 timeout is 20 minutes.
- The two feature files, builtin profile: 0 scenarios, about 5.5 s of startup. No new scenario is an MCP scenario, so none runs in the builtin leg.
- Whole suite inside `npm run check` on this machine (8 workers): adapter profile 2586 scenarios in 10 min 32 s wall time (81 min summed), builtin profile 268 scenarios in 2 min 9 s. The adapter run covers both CI adapter legs, which CI runs on 4-CPU runners, so it does not give one leg's CI time.
- No leg is known to pass two thirds of its timeout (13 min 20 s for a 20-minute leg). The new scenarios add about 65 s of summed scenario time, about 16 s of wall time on a 4-worker runner. This plan cannot measure a CI leg locally, so the next CI run of the adapter lifecycle leg is the check. `.github/workflows/ci.yml` was not edited.

## Verification

- Task verify commands: both profiles over the two feature files exit 0 (adapter: 45 scenarios, 615 steps, about 22 s wall; builtin: 0 scenarios, because no scenario in these files is an MCP scenario), `npm run check:features` exits 0, `npm run typecheck` and `npx eslint features/step_definitions/plugin/installation.steps.ts` exit 0, and `npx fallow dupes` reports no duplication.
- Every commit hook passed, `npm run check:commit` included.

- Wave gate: `npm run check` on the combined tree exited 0 in 16 min 9 s (static checks, unpaired tests, integration tests, both cucumber profiles, and direct coverage).

## Deviations from Plan

None in what the plan required. Judgement calls:

1. **Result columns.** The new result tables state `needs reload` as well as the plan's `kind`, `severity`, `scope`, and `found`, because the file's earlier scenarios state it. Every new row states `false`, the value those scenarios already pin.
2. **Refusal of `list`.** The plan named only the project install, the rewrite, and the project files. The scenario mirrors the refusal file's first scenario instead: it also adds `fixtures` to the user scope and checks that the user scope's config and record bytes do not change.
3. **Terminal reload notice.** The notice step reads from the last warning row down to Pi's editor, which includes Pi's own `Reloaded keybindings, extensions, skills, prompts, themes, and context files` line after a blank row. The docstring pins all three parts, taken from the run and checked against the skipped text with `project` and 3, wrapped by Pi at 120 columns after `reset`.
4. **Pre-flip tree.** As the dispatch directed, the proof used a detached `git worktree` at 54bf23c5 under the scratchpad rather than `git archive` of the flip commit's parent. It was removed afterwards.

## Observations

- At terminal startup, Pi shows the startup load's skipped warning twice: once in the startup header, under the help text, and once after the `[Extensions]` list. The rpc session reports it once. The new terminal scenarios read the reload's or the command's notice, which follows Pi's last copy, so they do not pin the startup screen. This plan did not investigate whether the second copy is Pi replaying a pre-render notice or a second emission.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-03-18 is covered: the list tool scenario pins the whole text the model receives, which holds only the scope name and the closed `found` rendering.

## Self-Check: PASSED

- Files: the two feature files and the step file exist and hold every acceptance string.
- Commits 4e2d6d00, 914c2241, and 2d4d05e6 are ancestors of HEAD; `git rev-list --count 8408d8f6..HEAD` reads 3 before this SUMMARY commit.
- The scratch worktree at 54bf23c5 is removed.
