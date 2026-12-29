---
phase: 03-install-values-and-unset-options
plan: 07
subsystem: plugin-options
tags: [userConfig, configure, install, documentation, decisions, changelog]
requires:
  - "Plans 03-01 to 03-06: the behavior and the scenarios that the documents describe"
provides:
  - "docs/env-vars.md: Save values while you install, See which options are set, When an option is not set"
  - "docs/skills-commands-compatibility.md: When an option is not set"
  - ".planning/PROJECT.md: the rows D-PO3-01 to D-PO3-07"
affects: [documentation, changelog, decision log, codebase maps]
actuals:
  tokens: 34672
  tasks: 3
  commits: 3
plan_head_before: 7e462c1743bc8b8130a63de67f8caef8327c32a5
plan_head_after: 95a86fa6844fa46da3b9798ab30497529c20ff72
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - docs/env-vars.md
    - docs/hooks-compatibility.md
    - docs/mcp-compatibility.md
    - docs/skills-commands-compatibility.md
    - docs/agents-compatibility.md
    - docs/output-catalog.md
    - .agents/skills/claude-tui-alignment/references/pi-differences.md
    - CHANGELOG.md
    - .planning/PROJECT.md
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/STRUCTURE.md
    - .planning/phases/03-install-values-and-unset-options/03-03-PLAN.md
key-decisions:
  - "The hooks document says plainly that a guard hook with an unset option blocks nothing and that its notice shows once for each load"
requirements-completed: []
duration: 16min
completed: 2026-12-27
status: complete
---

# Phase 3 Plan 07: Documents and Decisions Summary

**The documents take a user from `install --config KEY=VALUE` to the list of options and to a plugin whose parts all work, and they say what each part does while an option has no value. Seven decision rows, two code maps, and the changelog record the same.**

## Performance

- **Duration:** about 16 minutes between the base commit and the last task commit
- **Completed:** 2026-12-27
- **Tasks:** 3, in 3 commits
- **Files:** 12, of which 11 are in the plan's `files_modified`

## Accomplishments

- `docs/env-vars.md` shows both ways to save a value, the list of `configure`, the `options:` line of `info`, the Tab key, a table of what each part does without a value, and where a typed value stays.
- The document on hooks tells a user who relies on a guard to set its options first, and it names the difference from Claude Code for a hook that names only the variable.
- The output catalog has the text for a required option that is not set, and the lines of `install --config` under a held lock.
- `.planning/PROJECT.md` has the rows D-PO3-01 to D-PO3-07, and nine older rows name the row that amends them.
- Each cited `feature:<line>` in `docs/*.md` was compared by title with the tree at `dd7b464`. No old citation had moved.

## Task Commits

1. **Task 1: From the install to a plugin whose parts all work** - `84cf15b` (docs)
2. **Task 2: The catalog, the differences reference, and the changelog** - `8e22db1` (docs)
3. **Task 3: The decisions and the maps of the code** - `95a86fa` (docs)

## Checks

| Check | Result |
| ----- | ------ |
| `pre-commit run --files` over the files of each task, without `npm-check` | passed |
| Catalog, closed-set, MCP notice, and partial vocabulary tests | 218 passed |
| Each cited feature line is a scenario title (the plan's script) | exit 0 |
| Each `#heading` link between documents in `docs/` (own script, not committed) | no broken link |
| `options not set` in `extensions`, `test`, `features`, `schema`, `docs`, and the TUI skill | absent |
| The other `grep` checks of the plan | as expected |
| Commit hooks | green for all three commits |

`npm run check`, `check:merge`, and the cucumber profiles were not run, as the plan says.

## The coverage file

`COVERAGE.md` still fits what was built, so it did not change. The flagged assumption of OPTCMD-01, that `--config` directly before another flag is a usage error, is what the code does (`features/plugin/install-options.feature`, the outline of refused lines).

## Deviations from Plan

### Files outside `files_modified`

**1. The threat row T-03-14 in `03-03-PLAN.md`**
- **Why:** The row said that the user sees the notice of a hook that does not start at each run. It shows once for each event and command until the next load (D-PG5-12). The launching agent asked for the correction.
- **Change:** The acceptance now stands on D-PO-03 and on `docs/hooks-compatibility.md`.
- **Commit:** `95a86fa`

### Differences from the plan's text

- `docs/hooks-compatibility.md` and `docs/skills-commands-compatibility.md` are not in the commit of Task 2, because no cited line had moved.
- The sentence of the catalog on flags also says that `install` has its own sentences for a line with `--config` and that every other command refuses the flag. The old sentence was no longer complete.
- The item of `docs/env-vars.md` on `/claude:plugin reset` for a plugin that an earlier release installed with `--partial` is gone. Its reason was the rule that D-PO3-01 takes back.
- The changelog item on an MCP server that waits for an option is now part of the item on all four parts.
- The row D-PS-13 names D-PO3-01 too, because the format number of the status cache is 10.

## Questionable decisions

1. **The changelog does not say that Claude Code runs a hook that names only the variable.**
   - What the user sees: the difference only in the documents.
   - Why: the changelog rules leave upstream behavior out unless the reader must match it.
   - Alternative: one more item. Cost to change: one line.
2. **The document on hooks says that nothing on the screen shows that a guard is off after the first notice.**
   - What the user sees: a plain warning about a weak point of this extension.
   - Why: a user who relies on a guard needs it. `configure` and `info` show the option as `not set`.
   - Alternative: show the notice at each run. Cost to change: the rule of D-PG5-12 for this one failure.
3. **The row D-PO3-07 claims no parity.**
   - Why: the evidence holds nothing on completion in Claude Code.
   - Alternative: measure it. Cost to change: one probe and one sentence.
4. **The claim about the input history has no scenario.** The document says so and that it was measured.
   - Why: a scenario must search every file that Pi writes, which spike 029 did by hand.
   - Alternative: such a scenario. Phase 4 needs the claim for secrets.

## For the next plans

- The PRD rows TC-6 and TC-10 do not name `configure`. This plan does not allow a change of `docs/prd/`.
- When Phase 4 saves sensitive options, these sentences change: "You cannot save a sensitive option yet" and the note on the file in `docs/env-vars.md`, the item in "Differences from Claude Code", the row in `pi-differences.md`, and the sentence on sensitive options in `docs/hooks-compatibility.md`.
- The changelog entry still needs its pull request number.
- The code review of this phase ran at the same time. If it changes a text or moves a scenario, the documents and the cited lines need another look.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- `84cf15b`, `8e22db1`, and `95a86fa` are ancestors of HEAD, and they change only the 12 files above.
- Each function that a changed sentence of the two maps names exists in the tree.
- Every value in the examples is a stand-in.
