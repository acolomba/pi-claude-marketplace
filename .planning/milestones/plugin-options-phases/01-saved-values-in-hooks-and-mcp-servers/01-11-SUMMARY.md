---
phase: 01-saved-values-in-hooks-and-mcp-servers
plan: 11
subsystem: documentation
tags: [user-config, saved-options, configure, held-back-servers, evidence]

requires:
  - "01-01 to 01-10: the reader, the resolver, the hooks, the held-back servers, the sync, and configure"
provides:
  - "docs/env-vars.md#plugin-options: the reference for the options of a plugin"
  - "docs/research/claude-plugin-options.md: the measured behavior of Claude Code 2.1.358"
  - "The rows D-PO1-01 to D-PO1-09 of PROJECT.md, and the older rows that name them"
  - "The section Option Values and the request path of configure in ARCHITECTURE.md"
affects: [README, docs/output-catalog.md, docs/json-output.md, the later option work]

actuals:
  tokens: 96286
  tasks: 3
  commits: 4
plan_head_before: 160d1d9629231e25d3e2968b806477b2cb6cd0e2
plan_head_after: 42d2a2aff6a8a4b2adc8f7ad83cd5f5245d2a1e5

tech-stack:
  added: []
  patterns:
    - "One document holds the rules for options, and the others link to it"

key-files:
  created:
    - docs/research/claude-plugin-options.md
  modified:
    - docs/env-vars.md
    - docs/hooks-compatibility.md
    - docs/mcp-compatibility.md
    - .planning/PROJECT.md
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/STRUCTURE.md
    - CHANGELOG.md
    - extensions/pi-claude-marketplace/orchestrators/reconcile/README.md

key-decisions:
  - "The documents warn against `/mcp-adapter enable` for a held-back server of a user plugin; the code did not change"
  - "Twelve wide tables of the evidence file became lists, because the file size limit is 64 KB"

patterns-established: []

requirements-completed: [OPTST-01, OPTST-03, OPTST-05, OPTUSE-01, OPTUSE-04, OPTCMD-03]

coverage:
  - id: D1
    description: "A user finds how to save an option value, which parts use it, and what happens when a value cannot be used"
    requirement: "OPTCMD-03"
    verification:
      - kind: other
        ref: "pre-commit, the greps of the plan, and a check of every relative link and heading of the four documents"
        status: pass
    human_judgment: true
    rationale: "Whether the text is clear needs a reader"
  - id: D2
    description: "Each decision has a row with its evidence, its alternative, and what it amends"
    verification:
      - kind: other
        ref: "nine rows of three columns in PROJECT.md"
        status: pass
    human_judgment: true
    rationale: "The maintainer's review of the nine decisions is open"

duration: 20min
completed: 2026-12-26
status: complete
---

# Phase 01 Plan 11: Documents for saved option values Summary

**The user documents now say how `/claude:plugin configure` saves an option, which parts of a plugin use the value, and what happens when it cannot be used. The evidence and the nine decisions have a permanent place.**

## Performance

- **Duration:** about 20 min, 8 of them in one commit hook
- **Completed:** 2026-12-26
- **Tasks:** 3 of 3
- **Files changed:** 9

## Accomplishments

- `docs/env-vars.md` holds the rules for options. `docs/hooks-compatibility.md` and `docs/mcp-compatibility.md` say what is special to hooks and servers, and link to it.
- The documents say plainly that a sensitive option cannot be saved yet, and that skills, commands, and agents still get the defaults only.
- The false lines are gone: "no way yet to save a value", "This extension has no saved values", the server that is "left out", and the OAuth check that ran only at an install.
- PROJECT.md has nine new rows. D-PG10-04, D-PG10-11, D-PG10-23, D-PG10-25, and APL-D1 name the decision that amends them. D-PG10-19 has a note about its outdated premise, and D-PO-01 says what is built. D-PG10-21 has no row of its own.
- The changelog has one entry with five details. It has no PR number yet: the pull request step must add it to the top line.

## Task Commits

1. **Task 1: the user documents**: `b4ff5a7`
2. **Task 2: the evidence file and the decision rows**: `6ab4e36`
3. **Task 3: the changelog and the maps**: `48435c3`, and `42d2a2a` for the README of the reconcile folder

Task 1 was the tracer. Its checks passed again after the commit, so the work went on.

## Verification

| Check | Result |
|-------|--------|
| `pre-commit run --files` on the files of each task | passed on the second run; the first run reformatted tables |
| The two outdated sentences are gone, and `pluginConfigs` is in `docs/env-vars.md` | passed |
| Nine rows `D-PO1-01` to `D-PO1-09`, each with three columns | passed |
| `## Not verified` in the evidence file | passed |
| Word comparison of the evidence file with the probe text before the formatters ran | only table headings, the lead-in lines, and one note differ |
| `/claude:plugin configure` in the changelog, `option-sync.ts` in ARCHITECTURE.md | passed |
| Every module and symbol that the new map text names exists | passed |
| Every relative link and heading of the four documents | 0 broken |
| Commit hook on the README commit (`check:commit`) | passed |

I started no test suite. The claims come from reading the code, the scenarios, and the probe file. The environment sets `SKIP=trufflehog`.

## Findings: code and records that do not match

1. **`/mcp-adapter enable` can start a held-back server of a user plugin without a usable value.** D-PO1-05 says that such a server is held back again.
   - pi-mcp-adapter 7.0.1 always writes that command's answer, `{"disabled": false}`, into the project's `.pi/mcp-adapter.json` (`writeProjectServerDisabledOverride` in its `config.ts`). That entry wins over the user scope's entry and has no marker of this extension. So the server starts in that project with an empty text or a home path. I read this in the source and did not run it.
   - The decision holds for a server of a project plugin and for a hand edit. The scenario "A held-back server that the user enables is held back again" edits the user scope's file and does not use the command. The comment above its step in `features/step_definitions/mcp-server/lifecycle.steps.ts` is true for project entries only.
   - The gap is older than this work: D-PG10-25 had it too. `docs/mcp-compatibility.md` and the row of D-PO1-05 now name it. It needs a backlog entry or a fix.
2. **BACKLOG HOOKOPTFAIL-01 rests on a wrong premise.** The probe shows that Claude Code prints `Failed to run: <message>` for a hook with an unset option. I corrected the sentence in `docs/hooks-compatibility.md`. BACKLOG.md was not mine to change.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The evidence file was over the size limit**
- **Found during:** Task 2
- **Issue:** The table formatter pads each cell, so the file had 86 KB, and a hook refuses a file over 64 KB.
- **Fix:** Twelve wide tables with two columns became lists. The facts are the same.
- **Commit:** `6ab4e36`

**2. [Rule 1 - Bug] The README of the reconcile folder was out of date**
- **Found during:** Task 3
- **Issue:** `extensions/pi-claude-marketplace/orchestrators/reconcile/README.md` is not in the plan's list, but the task text names it. It did not list the warning about refused values or the sync outside the load.
- **Fix:** Two corrected lines, in a commit of their own, because the file counts as a build input and starts the full commit hook.
- **Commit:** `42d2a2a`

**Total deviations:** 2.

## Questionable decisions

1. **A warning in the documents for finding 1, and no code change.**
   - Why: this plan changes documents only, and the fix needs a decision about project overrides.
   - Alternative: at the sync, look for a project override of a held-back user server.
   - Cost to change: a small code change, one scenario with the adapter's command, and two sentences.
2. **Lists with an arrow instead of twelve tables in the evidence file.**
   - Why: the size limit. The hook checks the size of a new file only, so some older evidence files are larger.
   - Alternative: split the file in two, or an exception in `.pre-commit-config.yaml`.
   - Cost to change: low.
3. **The text about a fresh start with pi-mcp-adapter loaded first rests on measured research runs.** No scenario repeats them.
   - Alternative: a scenario that loads the adapter first in a new Pi.
   - Cost to change: one scenario.
4. **An em dash in Claude Code's texts stands as `--` in the evidence file.**
   - Why: the repository's hook replaces it. The file says so, as `claude-user-invocable.md` does.
   - Cost to change: an exception for the hook.
5. **The changelog tells a user to run `reinstall --keep-data` only for a server that release 0.24.0 left out.**
   - Why: only those servers have no entry. A remote server with an empty header value needs the same step for its OAuth setting, and only `docs/mcp-compatibility.md` says so.
   - Alternative: one more detail in the changelog.
   - Cost to change: one line.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

No example in the documents holds a value that looks like a real secret. The evidence file holds only the dummy values of the probe.

## Next Phase Readiness

- The pull request step adds the PR number to the changelog entry.
- When sensitive options, or saved values in skills, commands, and agents, are built, these places change: the section "Plugin options" of `docs/env-vars.md`, the section "Option Values" of ARCHITECTURE.md, and the last column of D-PO-01.
- The maintainer's review of D-PO1-01 to D-PO1-09 is open.

## Self-Check: PASSED

- FOUND: `b4ff5a7`, `6ab4e36`, `48435c3`, `42d2a2a`
- FOUND: each file under `key-files`
