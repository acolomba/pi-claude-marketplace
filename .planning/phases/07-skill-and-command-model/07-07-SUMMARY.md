---
phase: 07-skill-and-command-model
plan: 07
subsystem: skills
tags: [model, skills, commands, install, docs, decisions]
status: complete
requires:
  - phase: 07-skill-and-command-model
    provides: "07-01 to 07-06: the model rule, the run record's switch and heal, the own-switch mark, the warning, the fork's model, and the real background child scenario"
provides:
  - "install no longer names `model` as a dropped field, for a skill and for a command (D-RG7-07)"
  - "a command map entry's `model` is written into the staged command, so the command runs on it; `frontmatterWithManifestModel` is gone"
  - "the scenario `A command map entry's model runs the command on that model` (features/slash-command/manifest-forms.feature:699)"
  - "docs/research/claude-skill-model.md and the `## Model` section of docs/skills-commands-compatibility.md"
  - "the decision rows D-RG7-01 to D-RG7-07 and four amendment notes in .planning/PROJECT.md"
affects: [phase gates of 07-skill-and-command-model, FMRUN-08]
tech-stack:
  added: []
  patterns:
    - "A command map's `model` is staged like its `description` and `argumentHint`: over the source's field in its place, or last when the source has none"
key-files:
  created:
    - docs/research/claude-skill-model.md
  modified:
    - extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts
    - extensions/pi-claude-marketplace/bridges/commands/staged-command.ts
    - extensions/pi-claude-marketplace/bridges/commands/types.ts
    - test/domain/invocation-frontmatter.test.ts
    - test/bridges/commands/staged-command.test.ts
    - test/bridges/commands/stage.test.ts
    - test/bridges/skills/stage.test.ts
    - features/skill/frontmatter.feature
    - features/slash-command/frontmatter.feature
    - features/slash-command/manifest-forms.feature
    - docs/skills-commands-compatibility.md
    - docs/hooks-compatibility.md
    - docs/research/parity-gaps/skills-commands.md
    - docs/prd/parity-gaps-prd.md
    - docs/competitive-analysis/pi-code.md
    - docs/competitive-analysis/pi-code-areas.md
    - docs/competitive-analysis/README.md
    - .planning/PROJECT.md
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/STRUCTURE.md
    - .planning/BACKLOG.md
key-decisions:
  - "D-RG7-07: install names only `hooks` and `paths` as dropped; a command map's `model` is staged, and a command that an earlier release installed needs `/claude:plugin reinstall` (or an update to a new version) to get it"
  - "D-RG7-01 to D-RG7-07 are recorded in PROJECT.md as settled autonomously on 2026-12-18 and pending the maintainer's review; none amends a PROJECT.md constraint"
requirements-completed: [FMRUN-05]
duration: 45min
completed: 2026-12-19
actuals:
  tokens: 94000
  tasks: 3
  commits: 3
plan_head_before: e5c339bd0a1c66bff749729df3d039488e091082
plan_head_after: be9167cc92173b65c0fcc9c728bf0636f8d5d0ae
---

# Phase 7 Plan 07: Skill and Command Model Close-out Summary

Install stops calling `model` a dropped field, a command map's `model` now runs its command, and the docs, decision rows, and code map describe the skill model as built.

## Commits

| Task | Commit | Title |
|------|--------|-------|
| 1 | f91853b3 | feat(skills): stop calling model dropped and stage a command map's model |
| 2 | 913c6ec3 | docs(skills): describe the skill and command model as built |
| 3 | be9167cc | docs(skills): record the skill model decisions and code map |

`actuals.tokens` is chars/4 over the added and removed lines of the three commits (376,314 characters). mdformat's realignment of the Status table and of the PRD and pi-code tables makes up much of it.

## Red step for each scenario

The run before the change was on the tree of 07-06 (e5c339bd), anchored by title, under the adapter profile.

- `A command map entry's model runs the command on that model` (features/slash-command/manifest-forms.feature:699): red at `Given the user has run "/claude:plugin install demo@fixtures --scope project"`, because install reported the warning diagnostic `[alpha] dropped fields: model` and the plain step expects none. With only `model` removed from `UNHONORED_FIELDS`, it was red again at `Then the model calls run on these models:`: call 1 ran on `faux/faux-1`, and the step expected `faux/claude-opus-5-5`. Green after the staging change.
- `A command that sets every field pi cannot honor reports them in its frontmatter order` (features/slash-command/frontmatter.feature:55): red at `Then the command reports these results:`. The line was `[audit] dropped fields: paths, hooks, model`, and the step expected `paths, hooks`.
- `A skill that sets every field pi cannot honor reports them in its frontmatter order` (features/skill/frontmatter.feature:76): red the same way.
- The two install scenarios at features/skill/frontmatter.feature:12 and features/slash-command/frontmatter.feature:6 now use `paths` in place of `model`. They passed before and after the change, because their point (one dropped field reported) does not depend on `model`. They are not red scenarios of this plan.

Green: the five scenarios passed; the five changed feature files passed under the adapter profile (85 scenarios, 1,042 steps); the four unit test files passed (168 tests); direct coverage of `invocation-frontmatter.ts` and `staged-command.ts` exited 0; `npm run check:features` exited 0; and the commit hook's `npm run check:commit` passed on its first pass.

Guard mutations: none beyond the two red runs above.

## Checks of the orchestrator's notes

- Note 3: install (`orchestrators/plugin/install-outcome.ts`) and update and reinstall (`update-swap.ts`, through `materialize-latest.ts`) all stage through `prepareStageCommands` and `buildStagedCommand`. No `schemaVersion` changed. A command staged earlier has no map `model` key, so its start reads no model and runs on the session's model, as the Model section says.
- Note 2: no feature file holds both a `which warned` install and a `model:` frontmatter. The `which did not fail` installs stay in files that this plan does not touch: `features/skill/run-model.feature`, `features/slash-command/run-model.feature`, and `features/hook/model-switch.feature` (two scenarios).
- Assumption A3: `git grep -nE "dropped fields|\bmodel\b" -- 'features/plugin/info*.feature'` printed nothing, and `invocationFieldWarnings` is used only by `staged-command.ts`, `bridges/skills/stage.ts`, and `invocation-frontmatter.ts`. So `info` never named skill frontmatter fields, and no info scenario changed.
- Note 4, the citation check, ran last, after every feature edit: 257 citations (234 distinct) in the two compatibility pages, 0 stale. 23 citations (22 distinct) were repaired, all in `docs/skills-commands-compatibility.md`. `docs/hooks-compatibility.md` had none stale, and it gained two.
- Note 7: FMRUN-05 is marked complete through the requirements verbs, and FMRUN-08 stays open.

## Re-pointed citations

Each citation was resolved by the scenario title that the cited line held when the citation was first written (`git log -S` on the page, then the feature file at that commit). Each title now sits on the line given.

| Was | Now | Why |
|-----|-----|-----|
| features/skill/aliases.feature:218 | :235 | same title, moved |
| features/skill/aliases.feature:238 (twice) | :255 | same title, moved |
| features/skill/aliases.feature:256 | :273 | same title, moved |
| features/skill/frontmatter.feature:62 | :104 | same title, moved |
| features/skill/frontmatter.feature:85 | :129 | same title, moved |
| features/skill/frontmatter.feature:189 | :233 | same title, moved |
| features/skill/frontmatter.feature:210 | :254 | same title, moved |
| features/skill/frontmatter.feature:234 | :278 | same title, moved |
| features/skill/frontmatter.feature:265 | :309 | same title, moved |
| features/skill/frontmatter.feature:284 | :328 | same title, moved |
| features/skill/frontmatter.feature:307 | :351 | the title "A skill is listed under its directory name when its frontmatter names it otherwise" was renamed in aa7bd683 to "A skill is listed under the name of its frontmatter, not under the name of its folder"; its steps prove the D-SKN-01 row that cites it |
| features/skill/frontmatter.feature:325 | :369 | same title, moved |
| features/skill/frontmatter.feature:353 | :397 | same title, moved |
| features/skill/frontmatter.feature:376 | :420 | same title, moved |
| features/skill/run-tool-limits.feature:914 | :986 | the title when written (4b084dec): "Two skills of one run hold both limits at the later level until the user stops the run with Escape" |
| features/skill/run-tool-limits.feature:996 | :1068 | the title when written: "A new session started during the run of a skill has the session level and no limit of the skill" |
| features/slash-command/frontmatter.feature:62 | :86 | same title, moved |
| features/slash-command/frontmatter.feature:90 | :116 | same title, moved |
| features/slash-command/frontmatter.feature:113 | :139 | same title, moved |
| features/slash-command/frontmatter.feature:167 (twice) | :193 | same title, moved |
| features/slash-command/manifest-forms.feature:730 | :732 | moved by Task 1's two added lines in the map scenario |

No citation was removed, so no row is a claim without a scenario. The old `model`, `hooks`, `paths` Status row was split: the new `model` row cites all 19 scenarios of `features/skill/run-model.feature`, all 5 of `features/slash-command/run-model.feature`, the map scenario (manifest-forms.feature:699), the two own-switch scenarios (features/hook/model-switch.feature:253 and :286), and the two every-field install scenarios (skill/frontmatter.feature:76, slash-command/frontmatter.feature:55), which show that install does not name `model`. The `hooks`, `paths` row keeps the install scenarios.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] A stale comment in `bridges/commands/types.ts`**
- **Found during:** Task 1
- **Issue:** the `CommandOverrides` doc said that a map `model` is dropped. That file is not in the plan's file list.
- **Fix:** the comment now says that a typed start runs on the written `model` (D-RG7-07).
- **Commit:** f91853b3

### Other differences from the plan's text

- The map scenario installs with the plain step, as note 2 asks, so its first red is at the install `Given` and its second red, with only the field list changed, is at the model step.
- The D-CF3-03 unit test of `staged-command.test.ts` gained a source `model` to prove that the command keeps its own model when the map sets none.
- Citation counts: the plan counted 20 distinct and 22 with repeats at 990a920a. Task 1 moved one more (manifest-forms.feature:730), so 23 were repaired.
- The PRD's item 29 ("No record: a skill or command changes the session model") also got a closed note, beside item 11 and the SKILL-08 / CMD-05 row that the plan names, because it is the decision item of the same field.
- The parity research's SKILL-08 / CMD-05 section kept its `Current` line, marked "at the time of this research", and gained a `Status` line in the form of commit 5ae13649.
- No D-RG7 row amends a constraint of PROJECT.md, so no constraint gained an ID.

## Paths on which the session can stay on the skill's model

- The switch back at the end of the run fails: the key went away, or Pi's `setModel` throws. One debug line records it.
- At a session start after a crash, the model to restore is gone or has no key. The heal leaves the model and writes one debug line.
- The heal's own switch fails.
- Pi crashes between a second typed start's session entry and its switch.
- The session has no model at the end of the run.
- An earlier release of this extension reads a session entry with the new model fields. It heals the level and not the model.

The compatibility page names the first, second, and fourth; the others are in the 07-02 and 07-03 SUMMARYs.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Questionable decisions

- The D-RG7 rows and notes say "settled autonomously 2026-12-18", the date of the last rulings, not the 2026-12-16 date of the context.
- The PRD's item 11 note also names `effort`, `disallowed-tools`, `context`, and `agent` as closed by D-RG5 and D-RG6, which earlier phases had not written there.
- The pi-code comparison row for `model`, `effort` now reads "Even"; pi-code's fuzzy match and our fixed table differ, and the paragraph says so.
- The Model section says that pi-subagents "can warn about or refuse" a model outside a model scope. The scope rules were not read; the refusal path is D-RG6-05's.
- The Model section states that a new session started during the run begins on Pi's startup model and that the left session heals when it is opened again. Only unit tests prove it.
- The warning's header "runs on this session's model" stays inexact for a fork whose plugin agent sets a model or with pi-subagents' `subagents.defaultModel`. The docs and D-RG7-03 say so; the text was not changed.
- The `hooks`, `paths` Status row keeps the two unknown-effort install scenarios (skill/frontmatter.feature:34, slash-command/frontmatter.feature:31) that the old row cited.

## Next

All seven plans of the phase are executed. The phase gates come next. FMRUN-08 stays open. The `which did not fail` installs of the three files listed under note 2 can move to the plain install step when those files change next.

## Self-Check: PASSED

- FOUND: docs/research/claude-skill-model.md
- FOUND: f91853b3, 913c6ec3, be9167cc (each an ancestor of HEAD)
