---
phase: 02-saved-values-in-skills-commands-and-agents
plan: 05
subsystem: plugin-options
tags: [documentation, userConfig, pluginConfigs, skills, commands, agents, changelog, decisions]
requires:
  - "The behavior of plans 02-01 to 02-04: the fill at each start, the agent file that follows the values, and the refusals"
provides:
  - "docs/skills-commands-compatibility.md#option-values, docs/agents-compatibility.md#option-values, and docs/env-vars.md#plugin-options: how one saved value reaches a skill, a command, and an agent"
  - "docs/output-catalog.md, Usage errors: the three texts of a refused start"
  - "PROJECT.md rows D-PO2-01 to D-PO2-08, and an amendment in the nine rows that they change"
  - "SAGAP-11 with a drafted request to pi-subagents"
affects: [phase verification, milestone audit, release notes]
actuals:
  tokens: 32000
  tasks: 3
  commits: 4
plan_head_before: 24285c99508766b51d789736a40eacd00851d0e4
plan_head_after: fb593df16a27f9ba0b9619018de5a23f2c7ada84
tech-stack:
  added: []
  patterns: []
key-files:
  created:
    - .planning/upstream/pi-subagents-previous-in-single-tasks.md
  modified:
    - docs/env-vars.md
    - docs/skills-commands-compatibility.md
    - docs/agents-compatibility.md
    - docs/output-catalog.md
    - docs/hooks-compatibility.md
    - docs/mcp-compatibility.md
    - CHANGELOG.md
    - .planning/PROJECT.md
    - .planning/BACKLOG.md
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/STRUCTURE.md
key-decisions:
  - "The documents warn that the agent file of a project plugin holds the user's value as text"
  - "The changelog names the two results that can harm a user: the raw value in an author's command, and the value in a project file"
requirements-completed: []
coverage:
  - id: D1
    description: "A reader can follow one value from configure to a skill, a command, and an agent, and finds the limits"
    requirement: OPTUSE-05
    verification:
      - kind: other
        ref: "script over docs/*.md: 400 links to a heading and 467 references to a scenario line, 0 bad"
        status: pass
    human_judgment: true
    rationale: "Only a reader can judge whether the text is clear"
  - id: D2
    description: "Each cited line is the title of the scenario that the sentence means"
    requirement: OPTUSE-02
    verification:
      - kind: other
        ref: "script that maps each cited line from its title at 1837154 or f2fa7dc to the line of the same title now: 402 checked, 50 moved, 2 with a changed title"
        status: pass
    human_judgment: false
  - id: D3
    description: "The catalog holds the exact texts of a refused start"
    requirement: OPTUSE-03
    verification:
      - kind: other
        ref: "fixed-string search of the three texts in features/ and docs/output-catalog.md"
        status: pass
    human_judgment: false
completed: 2026-12-26
status: complete
---

# Phase 02 Plan 05: Documents, decisions, and maps for saved values in skills, commands, and agents Summary

**The option pages follow one saved value into a skill, a command, and an agent, say when it arrives and what stops it, and warn about the two places where a value can do harm.**

## Accomplishments

- `docs/env-vars.md`, `docs/skills-commands-compatibility.md`, and `docs/agents-compatibility.md` no longer say that content gets the default only. They name each start path, the plain-text rule, the raw value inside an author's command, the refused start, and the readers that see the reference.
- The user can read four things that were in no document: the agent file of a project plugin holds the value as text and can end up in git, an agent file that was edited by hand keeps the old value, plugins from 0.24.0 need `reinstall --keep-data` once, and a tool limit that names an option limits nothing.
- `docs/output-catalog.md` shows the three texts of a refused start. The hook and MCP pages say what a refused option stops.
- The one changelog entry of this milestone covers all five parts of a plugin. The entry of pull request 391 no longer says that an option value can refuse an install.
- 50 references to scenario lines point to the right scenario again. The plan counted 47. The other 3 are in `features/skill/run-tool-limits.feature`, which commit `2b47ec4` moved by 31 lines.
- `.planning/PROJECT.md` has the eight rows and nine amendments. The backlog has SAGAP-11, and the two maps name every new module.

## Task Commits

1. **Line references (part of task 2)** - `7369e44` (docs)
2. **Task 1: the three pages about skills, commands, and agents** - `cadf61f` (docs)
3. **Task 2: catalog, hooks, MCP, changelog** - `d50c932` (docs)
4. **Task 3: decisions, backlog, draft, maps** - `fb593df` (docs)

## Verification

- `pre-commit run --files` on the files of each task: passed. TruffleHog is skipped, because the environment sets `SKIP=trufflehog`.
- The hook of `d50c932` ran `npm run check:commit`: passed.
- The catalog and notice tests of task 2: 224 passed, 0 failed.
- The plan's reference script: exit 0. My own script also checks the headings of links: 400 links and 467 references, 0 bad.
- The greps of the three tasks: all as expected. PROJECT.md has 8 new rows and 18 lines with a new ID.
- Not run, as the dispatch asks: `npm run check`, `npm run check:merge`, and the cucumber profiles. No code, test, or feature file changed.

## Deviations from Plan

- **The line references came first, in a commit of their own.** The plan has them in task 2. The new prose moved no line of a feature file, but a separate commit shows the 50 repaired numbers alone.
- **Two references had a new title.** The sentence about `slash-command/run-tool-limits.feature:170` said the opposite of the scenario now. It names line 255 for a limit with a path, and line 170 for a limit that names an option.
- **The changelog has two more items than the plan names:** the raw value in an author's command, and the value in the file of a project agent. The dispatch asks to document the second for the user.
- **`docs/env-vars.md` also warns about the agent file** beside its sentence about secrets. The plan has the warning in the agents page only.

**Impact on plan:** none on scope. Only files of `files_modified` changed.

## Questionable decisions

1. **The changelog item for 0.24.0 is shorter.** It now covers the security fixes, the MCP servers that were left out, and the saved values in one sentence. A reader can miss which plugins need the step. The alternative is two items. Cost to change: one line.
2. **The draft for pi-subagents says that its steps were not run as written.** The measurement of the research went through a fork of this extension. The alternative is a run with a separate probe before someone sends the request. Cost to change: one probe.
3. **The status table marks a refused value as `✗`.** Claude Code uses a value that does not fit, and this extension does not. A reader can take `✗` for a missing feature. The alternative is `⚠`. Cost to change: one cell.
4. **The behavior of an unset option inside an author's command is in "Not proven by a scenario".** It says that Bash refuses the text and that the skill does not start. No test proves it, and Claude Code was not measured. The alternative is a scenario. Cost to change: small.
5. **The entry USRCFG-01 of the backlog stays as it is.** It still says that `configure` and values that a user sets are open. The plan names only SAGAP-11 for this file. The alternative is to rewrite the entry when the milestone closes. Cost to change: one entry.

## Issues Encountered

- **An outdated comment in the code, not changed:** the doc comment on `values` of `ResolvedOptions` in `extensions/pi-claude-marketplace/domain/user-config.ts` says that Claude Code gives hooks and content saved values only. Claude Code gives content the declared default too (`docs/research/claude-plugin-options.md`, section D3).

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- The orchestrator still updates STATE.md, ROADMAP.md, and REQUIREMENTS.md.
- The end of the phase needs `npm run check`.
- A change that moves lines in a feature file breaks the references in the two compatibility pages. No gate checks them.

## Self-Check: PASSED
