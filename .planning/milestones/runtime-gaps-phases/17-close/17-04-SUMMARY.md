---
phase: 17-close
plan: "04"
subsystem: testing
tags: [reinstall, hooks, frontmatter, evidence, parity]
requires: []
provides:
  - A behavioral proof that one reinstall with no name, then a reload, restores left-out hooks in both scopes
  - One test table of Claude Code's 20 frontmatter fields, for a skill and for a command
  - The evidence page of paths, metadata, license and compatibility
  - The contracts of Interrupt and PreSkillShellCommand, under the anchors that other plans link to
affects: [17-close, HSRC-06, FMRUN-08, GAPS-03]
tech-stack:
  added: []
  patterns: [Hooks that Pi cannot run, installed with --partial and then replaced at the same version, stand in for an earlier release]
key-files:
  created:
    - features/plugin/reinstall-earlier-installation.feature
    - docs/research/claude-skill-fields-without-effect.md
  modified:
    - test/domain/invocation-frontmatter.test.ts
    - extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts
    - docs/research/claude-hooks-vs-pi-events.md
    - docs/research/claude-hook-handler-types.md
    - docs/research/claude-mcp-tool-hooks.md
    - docs/research/claude-hook-config-syntax.md
key-decisions: []
requirements-completed: []
actuals:
  tokens: 18168
  tasks: 3
  commits: 3
plan_head_before: 503da0b91f8c4379cb8aa655bd1900da7e36b3ca
plan_head_after: febd1a6033c83448c6bfcecf4c3ebe0d73c90d34
duration: 26min
completed: 2026-12-23
status: complete
---

# Phase 17 Plan 04: Repair scenario, field table and evidence pages Summary

One `/claude:plugin reinstall` with no name, then `/reload`, gives two plugins, one in each scope, the hooks that an earlier release left out. A scenario holds this, and no code changed for it. A test table now names each of Claude Code's 20 frontmatter fields, and five research pages hold what was measured. D-RG17-01, D-RG17-02 and D-RG17-04 were settled autonomously and wait for the maintainer's review.

HSRC-06, FMRUN-08 and GAPS-03 stay open here, because other plans of this phase also work on them.

## What was built

- `features/plugin/reinstall-earlier-installation.feature` has one scenario with `alpha` in the user scope and `beta` in the project scope, both at version `1.0.0` before and after.
- `test/domain/invocation-frontmatter.test.ts` has the table `FIELD_ROWS` with 20 rows, one test for each row and kind, and one case that compares the names with the list of 20.
- `extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts` has a new comment above `UNHONORED_FIELDS`. The code is the same.
- `docs/research/claude-skill-fields-without-effect.md` is new.
- `docs/research/claude-hooks-vs-pi-events.md` has the section "Two events outside the scope" with the headings `Interrupt` and `PreSkillShellCommand`, the count of 35 events, and corrected statements about `SessionStart`, `UserPromptExpansion` and `Stop`.
- `docs/research/claude-hook-handler-types.md` lists 15 events and gives the measured rule for an unknown handler type.
- `docs/research/claude-mcp-tool-hooks.md` names the scenarios of a resume, a fork and a launch with `--continue`.
- `docs/research/claude-hook-config-syntax.md` says which files exist in place of those of its sketch.

## Task commits

1. Task 1: `f3eaf40b` `test(plugin): prove that one reinstall repairs both scopes`
2. Task 2: `b48d0501` `test(domain): pin the install line of each frontmatter field`
3. Task 3: `febd1a60` `docs(research): record the fields and events with no effect`

## What the repair scenario showed on its first run

Everything that the plan expects was true on the first run. Its one failure was the last step, where the table of hook runs was still a placeholder. The real rows came from that run.

- The reload after the second publication printed one pending row, for `alpha`: `will update`, `components now supported`, from `1.0.0` to `1.0.0`. It printed nothing for `beta`.
- Before the reinstall, a Bash call ran no hook.
- The reinstall printed two rows with `reinstalled`, `beta` in the project scope first and `alpha` in the user scope second, with the reload hint.
- The next reload printed nothing. The next Bash call ran `alpha-guard` once on `PreToolUse` and `beta-log` once on `PostToolUse`.

## The failures made on purpose

Task 1, without the reinstall and its `Then` steps: the first step to fail is the one after the second reload, because the pending row of `alpha` is still there.

```text
Then the session reports no results
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  +             id: 'alpha@fixtures',
  +             reasons: [ 'components now supported' ],
  +             status: 'will update',
1 scenario (1 failed)
26 steps (22 passed, 3 skipped, 1 failed)
```

So a second copy expected the pending row at that reload. It reached the last hook step and failed there, as the acceptance criterion asks. No hook of either plugin ran.

```text
Then the hooks record these runs:
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  +   []
  -     'PreToolUse',
1 scenario (1 failed)
27 steps (26 passed, 1 failed)
```

Both copies were outside the repository.

Task 2, with `paths` out of the skill's list: 7 of 91 tests failed, and the first one names the field.

```text
D-RG17-02: skill with the field paths gets a dropped-fields line
  + []
  - [
  -   '[greet] dropped fields: paths'
  - ]
```

The title of that test changed afterward to "gives a skill that sets only paths the lines of its table row", because the first form had a condition in it.

## Verification

Node 26.15.1. No command used the network.

| Command | Status |
| --- | --- |
| The command of task 1: the text assertions, `npm run check:features`, and the scenario | exit 0, 1 scenario and 30 steps passed |
| The command of task 2: the text assertions, direct coverage of the pair, typecheck, lint, fallow | exit 0 |
| The command of task 3, after `pre-commit` on the five pages | exit 0 |
| `npm run test:cucumber:profile -- --profile adapter features/hook/mcp-tool-sessions.feature` | exit 0, 10 scenarios passed |
| `node --test --test-name-pattern="disabled" test/orchestrators/plugin/reinstall-flow.test.ts` | exit 0 |
| `npm run check:static` | exit 0 |
| The commit hook of each commit | passed, with `npm run check:commit` for tasks 1 and 2 |

`npm run check:static` ran while files of tasks 1 and 2 were being written, so it is no verdict on the final tree. The hooks of the first two commits are. The full `npm run check` and the whole cucumber suite did not run here. They belong to the merge gate.

## Deviations from Plan

No deviation changes what a user sees. The repair command, its rows and its messages are as the plan describes them.

1. The scenario has one more step than the plan asks: "the hooks record no runs" stands also after the reinstall and before the reload. It proves the edge truth about the order. The command alone runs no hook.
2. The first deliberate failure of task 1 is at the second reload and not at the last hook step, so a second copy was needed. See above.
3. Five rows of `DROPPED_ROWS` are gone. Three said that a field gives no line, and two showed only `paths` for a skill beside fields that give no line. The table covers each of these fields. Seven rows stay: those about the order of two fields, the empty hooks map, a hook that a skill cannot run, and empty frontmatter.
4. The scenario has no disabled plugin, because the plan asks for exactly two plugins. The edge truth that a reinstall does not repair a disabled plugin rests on two existing tests in `test/orchestrators/plugin/reinstall-flow.test.ts`, which did not change: "reinstall over a disabled record writes nothing and stages nothing" and "the standalone reinstall renders one benign skipped row for a disabled plugin".

No file outside the plan's list changed, except this summary.

## Known limits

- The scenario ran in the adapter profile only.
- The runs of Claude Code behind the pages are those of `17-UPSTREAM-PROBE.md`. This plan ran no Claude Code. Each page lists what was not verified.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. The plan changed one comment, tests and research pages. The command of task 3 found no local path on the five pages (T-17-10), and nothing was installed or updated (T-17-SC).

## Self-Check: PASSED

The eight files of the plan's list exist, and the commits `f3eaf40b`, `b48d0501` and `febd1a60` are in the history of the branch.
