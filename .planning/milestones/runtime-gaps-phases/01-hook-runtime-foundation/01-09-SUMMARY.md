---
phase: 01-hook-runtime-foundation
plan: 09
subsystem: docs
tags: [hooks, env-vars, decisions, backlog]

requires:
  - phase: 01-hook-runtime-foundation
    provides: "the hook variables (01-01, 01-10), the handler-type table and required fields (01-02), the router and per-type timeouts (01-05), the {hook type mismatch} carriers (01-06, 01-07), the info note (01-08), and the one payload builder (01-11)"
provides:
  - "D-RG1-01, D-RG1-02, D-RG1-03 decision rows in .planning/PROJECT.md, with D-CF5-16 marked as amended by D-RG1-03"
  - "docs/env-vars.md rows for CLAUDE_CODE_CHILD_SESSION, CLAUDE_PID, CLAUDE_EFFORT, and CLAUDE_CODE_SESSION_ATTENDED, and the Bash tool gap section"
  - "docs/hooks-compatibility.md Handler types section with the three results, required fields, per-type timeouts, and the info limit"
  - "BACKLOG HOOKENV-01 update line"
affects: [hooks, env-vars, phase-17-gaps-summary]

actuals:
  tokens: 28300
  tasks: 3
  commits: 3

plan_head_before: baf085f2d76a13312d38ed5ab4db5a2f4ba8e775
plan_head_after: 97166792e3abe2592b77535f8e693a8b62cb9cbc

tech-stack:
  added: []
  patterns:
    - "A decision settled in an autonomous run carries 'settled autonomously, pending the maintainer's review' in its title and outcome cell"

key-files:
  created: []
  modified:
    - .planning/PROJECT.md
    - docs/env-vars.md
    - docs/hooks-compatibility.md
    - .planning/BACKLOG.md

key-decisions:
  - "D-RG1-01: the extension never sets CLAUDE_CODE_SESSION_ATTENDED, and an inherited value passes through"
  - "D-RG1-02: a hook whose type its event does not take never runs, the plugin installs without --partial, and a known type without its required field makes the hooks file malformed"
  - "D-RG1-03: CLAUDE_CODE_CHILD_SESSION, CLAUDE_PID, and CLAUDE_EFFORT reach hook commands and not Bash tool commands, a named Pi gap; amends D-CF5-16"

patterns-established:
  - "A Pi gap is recorded as a gap with its reason, never as a request to Pi (D-RG-02)"

requirements-completed: [HTYP-01, HTYP-02, HVAR-01, HVAR-02, HVAR-03]

coverage:
  - id: D1
    description: "PROJECT.md holds D-RG1-01, D-RG1-02, and D-RG1-03, each marked settled autonomously and pending review, and D-CF5-16 names D-RG1-03"
    requirement: HVAR-03
    verification:
      - kind: other
        ref: "Task 1 <verify> grep gates on .planning/PROJECT.md"
        status: pass
    human_judgment: false
  - id: D2
    description: "docs/env-vars.md lists each of the four variables with its delivery or its reason, names the Bash tool gap under D-RG1-03, and says where CLAUDE_EFFORT differs from the content token"
    requirement: HVAR-03
    verification:
      - kind: other
        ref: "Task 1 <verify> grep gates on docs/env-vars.md"
        status: pass
    human_judgment: false
  - id: D3
    description: "docs/hooks-compatibility.md states the (event, type) facts, the three results, the per-type timeouts, the required fields, the partial-install note, and the info limit for an installed git-source plugin, and links the evidence file"
    requirement: HTYP-01
    verification:
      - kind: other
        ref: "Task 2 <verify> grep gates on docs/hooks-compatibility.md"
        status: pass
    human_judgment: false
  - id: D4
    description: "The prose of the two documents matches the code that the phase shipped"
    verification:
      - kind: other
        ref: "each fact read against hook-env.ts, handler-types.ts, timeout.ts, schema.ts, shared.ts (hookTypeMismatchText), and the 01-01 to 01-11 summaries"
        status: pass
    human_judgment: true
    rationale: "No test reads env-vars.md or hooks-compatibility.md, so the match between the prose and the code is a reviewer's judgment"

duration: 8min
completed: 2026-12-14
status: complete
---

# Phase 1 Plan 09: Decision rows and hook documents Summary

**PROJECT.md records D-RG1-01 to D-RG1-03, and the environment and hooks references now say which hook variables ship, which handler types run on which events, what a type mismatch does, and how long each type may run.**

## Performance

- **Duration:** 8 min
- **Started:** 2026-12-14T21:35:21Z
- **Completed:** 2026-12-14T21:43:00Z
- **Tasks:** 3
- **Files modified:** 4

## Accomplishments

- Three decision rows after D-RG-02 in `.planning/PROJECT.md`, each titled `(runtime-gaps, Phase 1, settled autonomously, pending the maintainer's review...)` with the outcome `-- Locked (settled autonomously 2026-12-14; pending the maintainer's review)`. D-RG1-02 holds the required-field line and the line on installed plugins that re-resolve `unavailable`. D-RG1-03 says it amends D-CF5-16, and the D-CF5-16 title says `amended by D-RG1-03`. One `_Last updated:` line in Evolution.
- `docs/env-vars.md`: four matrix rows with the footnote `°`; four Hooks table rows; three Bash children rows; the new section "Hook variables that Bash tool commands do not get" (D-RG1-03); one paragraph on `CLAUDE_CODE_SESSION_ATTENDED` in the inherited-variables section (D-RG1-01); a sentence on each `${CLAUDE_EFFORT}` token row; the "Not delivered" list rewritten for the three variables.
- `docs/hooks-compatibility.md`: a new Handler types table (required field, events that take the type in Claude Code 2.1.346, Pi status), the three results, the rows that carry `{hook type mismatch}` and the two that do not, the partial-install note, the `info` limit, and a link to `docs/research/claude-hook-handler-types.md`. The `timeout` row gives the per-type defaults and the order. The environment rows match `docs/env-vars.md`. Install-time disposition counts five responses, lists the two partial-drop type cases, and adds the required-field and installed-plugin sentences.
- BACKLOG `HOOKENV-01` has a dated update line. The entry stays open for Bash tool commands.

## Task Commits

1. **Task 1: The three decision rows and the four variables in the environment reference** - `5ce5c03f` (docs)
2. **Task 2: Handler types, the three results, and the per-type timeouts in the hooks reference** - `4fe2d713` (docs)
3. **Task 3: The backlog entry and the codebase maps** - `97166792` (docs)

## Verification

- Task 1 `<verify>`: all nine grep gates pass. Task 1 was a tracer: after its commit, the same gates passed on the committed tree, and Tasks 2 and 3 then ran.
- Task 2 `<verify>`: all nine gates pass.
- Task 3 `<verify>`: both gates pass.
- Plan `<verification>`: `SKIP=npm-check pre-commit run --files .planning/PROJECT.md docs/env-vars.md docs/hooks-compatibility.md .planning/BACKLOG.md` passes (mdformat re-padded the tables on the first run of each task; the second run was clean).
- `npm run test:unpaired`: 1,079 tests, 1,079 pass, 0 fail. No test reads `docs/env-vars.md` or `docs/hooks-compatibility.md`, and neither file is a build input, so the commit hook skipped `check:commit`.
- No passage proposes a change to Pi (D-RG-02).

## Codebase map check (Task 3)

- `grep -n -E 'dispatchHookExec|TRANSLATORS|hookIdentity|COMMAND_DEFAULT_SECONDS|handler type|other than .command.' .planning/codebase/*.md` printed nothing (exit 1).
- The wider grep over `hook-env`, `buildPayload`, `CLAUDE_PID`, `CLAUDE_EFFORT`, `prepareEnv`, `prepareAsyncEnv`, and `hand-mirrored` found only `.planning/codebase/STRUCTURE.md` line 67, the `bridges/hooks/` file list, which is a partial list and not a false statement.
- No map was edited.

## Decisions Made

The three rows record the decisions that CONTEXT named. The executor took no new decision beyond the wording choices under "Questionable decisions".

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Doc accuracy] Stale lane wording in env-vars.md**
- **Found during:** Task 1
- **Issue:** the E-mechanism paragraph named `prepareEnv` in `bridges/hooks/dispatch-exec.ts`, which no longer exists, and listed the keys that the hook lanes add without the three new variables. The Hooks section intro said that the lanes' keys are "hand-mirrored". Both lanes call `prepareHookEnv` (`bridges/hooks/hook-env.ts`).
- **Fix:** the paragraph names `prepareHookEnv`, lists the three variables, and says the keys never reach `process.env`. The Hooks intro says both lanes use one function and that the three variables come last.
- **Files modified:** `docs/env-vars.md`
- **Committed in:** `5ce5c03f`

**2. [Rule 2 - Missing fact] The cold git case of the info limit**
- **Found during:** Task 2
- **Issue:** the plan's sentence covers an installed git-source plugin whose cached files resolve `partially-available`. `info` also names no hook when the extension has no cached copy (the INFO-05 / NFR-5 case of `info.test.ts`).
- **Fix:** the limit sentence names both cases.
- **Files modified:** `docs/hooks-compatibility.md`
- **Committed in:** `4fe2d713`

**3. [Convention] An Evolution line in PROJECT.md**
- **Found during:** Task 1
- **Issue:** every earlier decision added a `_Last updated:` line at the end of PROJECT.md. The plan did not mention one.
- **Fix:** one line for D-RG1-01 to D-RG1-03. No table row other than the three new rows and the D-CF5-16 marker changed.
- **Committed in:** `5ce5c03f`

**Total deviations:** 3 (1 doc accuracy, 1 missing fact, 1 file convention). **Impact:** all inside the four files that the plan names. No other file changed.

## Issues Encountered

Out-of-scope findings, not fixed (not caused by this phase):

- `docs/env-vars.md`, section "`CLAUDE_ENV_FILE` is exposed but not sourced", still names `prepareEnv` in `bridges/hooks/dispatch-exec.ts`. The comment in `extensions/pi-claude-marketplace/shared/session-env.ts` lines 36-37 names it too.
- The original text of BACKLOG `HOOKENV-01` says that "Not delivered" lists two of the variables. The new update line supersedes it, and I kept the old line as history, as the entry's earlier update did.

## Questionable decisions

1. **`CLAUDE_CODE_SESSION_ATTENDED` reads `--` in the Pi columns, not `✗`.** The plan asks for `--` in every Pi column of the matrix. I used `--` in the two Hooks tables too, so the documents agree. The other option was `✗`, which the matrix legend defines as a documented absence and which `CLAUDE_CODE_REMOTE` uses.
2. **One footnote for both decisions.** The matrix uses one new mark, `°`, on the Bash cells of the three variables and on the Bash and Hooks cells of `CLAUDE_CODE_SESSION_ATTENDED`. Its text points to the new Bash gap section and to the inherited-variables section. The other option was two marks.
3. **The D-CF5-16 outcome cell still reads `-- Deferred`.** The plan says to add the amendment marker and change no other row. The other option was to change the cell to say that three of the four variables now ship.
4. **"as Claude Code refuses such a file" in D-RG1-02.** The plan asks for this wording. The evidence file says that the required list rests on Claude Code's document, and that the binary's strings do not show which fields are required. So the refusal is documented, not observed.
5. **The carrier list.** D-RG1-02 and the hooks reference name the rows that carry the reason as install, a cascade member, enable, update, import's enable row, and the install, enable, and backfill rows of `apply`. The plan's "the rows that `{orphan rewake}` reaches" would also suggest the reinstall row and import's install row, which carry `{orphan rewake}` in some paths but not this reason. Both documents name these two rows as the known gaps, as the orchestrator listed them.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Phase complete, ready for the phase gate (`npm run check`), code review, and the verifier. Phase 17 lists D-RG1-03 in the milestone summary.

## Self-Check: PASSED

- FOUND: .planning/PROJECT.md, docs/env-vars.md, docs/hooks-compatibility.md, .planning/BACKLOG.md
- FOUND: 5ce5c03f, 4fe2d713, 97166792 (ancestors of HEAD)
