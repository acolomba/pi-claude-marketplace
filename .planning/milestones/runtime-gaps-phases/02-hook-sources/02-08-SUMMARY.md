---
phase: 02-hook-sources
plan: 08
subsystem: hooks
status: complete
tags: [hooks, docs, decisions, backlog, evidence, codebase-maps]
requires:
  - phase: 02-hook-sources
    provides: "02-01 to 02-07: the composed hooks value, the named files, the refusal notes, the entry override, and the strict false conflict, as built"
provides:
  - "docs/research/claude-hook-sources.md: the probe of Claude Code 2.1.346 on 2026-12-14, with placeholders for machine paths, and the table of where this extension departs"
  - "docs/hooks-compatibility.md: a Hook sources subsection that describes the composed hooks and each refused source"
  - "PROJECT.md rows D-RG2-01 to D-RG2-03; the D-CF5-20 row names its amendment"
  - "BACKLOG.md: HOOKMERGE-01 closed; HOOKSRCLENIENT-01, HOOKBAREFILE-01, HOOKSRCSYMLINK-01, ENTRYSTRICTTYPE-01, and HOOKSKIPIFMAP-01 added"
  - "The codebase maps name domain/hooks-composition.ts, the strict false preflight, and the staged copy as the source of every router fill"
affects: [phase verification, milestone audit of runtime-gaps]
tech-stack:
  added: []
  patterns: []
key-files:
  created:
    - docs/research/claude-hook-sources.md
  modified:
    - docs/hooks-compatibility.md
    - docs/competitive-analysis/pi-code-areas.md
    - docs/prd/parity-gaps-prd.md
    - docs/research/parity-gaps/hooks.md
    - docs/prd/pi-claude-marketplace-prd.md
    - .planning/PROJECT.md
    - .planning/BACKLOG.md
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/STRUCTURE.md
key-decisions:
  - "D-RG2-01, D-RG2-02, and D-RG2-03 are recorded in PROJECT.md as settled autonomously on 2026-12-14 and pending the maintainer's review; each cites docs/research/claude-hook-sources.md"
  - "A file that the manifest names twice is recorded as a departure under D-RG2-01: Claude Code marks the plugin partly loaded, and this extension loads the file once and reports nothing"
requirements-completed: [HSRC-01, HSRC-02, HSRC-03, HSRC-04, HSRC-05]
duration: 25 min
completed: 2026-12-15
estimate:
  tokens: 60000
  tasks: 2
actuals:
  tokens: 35000
  tasks: 2
  commits: 2
commits: 2
plan_head_before: d742292671a3ce8d7bf2e31fa1eb1c4fb4179ba3
plan_head_after: 4fcea0f117307d76ea638a22debec1055549ae51
---

# Phase 2 Plan 08: Records of the hook sources Summary

**The upstream probe of Claude Code 2.1.346 now lives in `docs/research/claude-hook-sources.md`, the hooks docs describe the composed hooks as they load, PROJECT.md holds D-RG2-01 to D-RG2-03, and the backlog closes HOOKMERGE-01 and records each remaining divergence.**

## Performance

- **Duration:** about 25 min
- **Started:** 2026-12-15T07:45Z
- **Completed:** 2026-12-15T07:58Z
- **Tasks:** 2
- **Files modified:** 10 (1 created)

## Accomplishments

- `docs/research/claude-hook-sources.md` gives each probed case with its input, what Claude Code did, and its exact text: the order of the sources, the entry override, the no-`plugin.json` rule, the shapes, the standard file named by the manifest, a file named twice, the path rules, each failure text, the entry forms, the `strict: false` conflict, the display, and the second probe (empty values, a `strict` of another type, symbolic links, two spellings). Machine paths are placeholders (`<plugin root>`, `<marketplace directory>`, `<plugin cache>`, `<abs path>`). The file ends with what this extension does and a table of nine departures, each with its decision or backlog entry.
- `docs/hooks-compatibility.md` has a new "Hook sources" subsection in place of the paragraph that said the bridge does not merge the fields. The two configuration-surface rows, the partial-drop bullet, and the structural-unavailable paragraph now match the code.
- The pi-code comparison rows, the parity-gaps PRD (decision 8 and HOOK-05), the parity-gaps hooks research (U2, U3, and HOOK-05), and MM-5 and MM-6 of the PRD name D-RG2-01 or D-RG2-03.
- PROJECT.md: three rows after D-RG1-03 in the runtime-gaps format. The D-CF5-20 row names "amended by D-RG2-01" in its title and says that it now covers only the entry's path and array forms. A `_Last updated:_` line records the rows.
- BACKLOG.md: HOOKMERGE-01 is struck and closed, with what shipped and what stays open. Five new entries at the end.
- ARCHITECTURE.md names `hooks-composition.ts`, the `strict: false` preflight, and the router fills from the staged copy. STRUCTURE.md names `hooks-composition.ts`.

## Task Commits

1. **Task 1: The evidence file and the docs describe hook sources as they now load** - `2878f323` (docs)
2. **Task 2: Record the decisions, the backlog, and the codebase maps** - `4fcea0f1` (docs)

## Verification

- Task 1 `<verify>`: every grep gate passed, and `pre-commit run mdformat` and `pre-commit run markdownlint-cli2` passed on the six docs (`VERIFY_RC=0`). Before the commit, mdformat realigned the tables once. I ran the fixers again until they changed nothing. Tracer gate: the grep gates and mdformat passed again on the committed tree, so Task 2 went ahead.
- Task 2 `<verify>`: every grep gate passed (`VERIFY_RC=0`). mdformat and markdownlint-cli2 report "no files to check" for `.planning/` files, because the pre-commit configuration leaves that directory out. So these two steps pass and check nothing.
- `npm run check:static` passed (`/tmp/claude-1000/s/146450685420/scratchpad/02-08-static.txt`). `npm run test:unpaired` passed (`/tmp/claude-1000/s/146450685420/scratchpad/02-08-unpaired.txt`).
- No staged file was a build input, so the commit hook skipped `npm run check:commit` on both commits. I did not run the full `npm run check`.
- The facts in the documents were read from the code before I wrote them: `composeHooks` and its debug texts, `STRICT_CONFLICT_KEYS` and `strictConflictNote`, `ENTRY_HOOKS_FORM_NOTE`, `stagedHooksPath` and its three callers, `hooksCandidate`, `STATE_SCHEMA_VERSION = 4`, no `hooksConfigPath` left, and `skipIfMap` with no production caller.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Stale docs] More of docs/hooks-compatibility.md stated the old limit**
- **Found during:** Task 1
- **Issue:** The plan names the paragraph near line 606. The two configuration-surface rows above it, the partial-drop bullet, and the structural-unavailable paragraph also said that a `plugin.json` `hooks` field makes the plugin partially available.
- **Fix:** I rewrote those rows and the bullet, and I added one sentence and a link to the structural-unavailable paragraph. The new subsection stands after the project-trust paragraph, which belongs to the table above it.
- **Commit:** `2878f323`

**2. [Rule 2 - Record] A status line on HOOK-05 in the parity-gaps hooks research**
- **Found during:** Task 1
- **Issue:** The HOOK-05 entry (lines 256-264) is a list, with no cell to add to.
- **Fix:** I added a `Status` item that names D-RG2-01 and the evidence file, and kept the original analysis.
- **Commit:** `2878f323`

**Total deviations:** 2 auto-fixed. **Impact:** documents only.

## Questionable decisions

1. **A file named twice is listed as a departure.** `02-CONTEXT.md` describes this case under the composed value and does not call it a divergence. Claude Code marks such a plugin `partly loaded` with the duplicate error. This extension loads the file once and writes the text only as a debug line. I listed it in the departures table and in the D-RG2-01 row. The other option is to leave it out of both.
2. **`docs/competitive-analysis/pi-code.md` item 03 is still stale.** It lists the `plugin.json` `hooks` field as something pi-code does and this project does not. The file is not in the plan's list, so I left it. The other option is a one-line change.
3. **The Pi column of the `plugin.json` `hooks` row is now a tick.** The composed value matches Claude Code. The symbolic-link and `./`-prefix departures are described in the subsection below the table. The other option is a warning sign with a note.
4. **The D-CF5-20 status cell stays `-- Deferred`.** Its title and text name the amendment. The other option is a new status such as "Locked (narrowed by D-RG2-01)".
5. **The evidence file shows `--` where Claude Code prints an em dash.** The `fix-unicode-dashes` hook rewrites an em dash under `docs/`. The file says so next to the text.
6. **HOOKMERGE-01 is closed with the date 2026-12-14,** as the plan says. The code landed on 2026-12-15. The `_Last updated:_` line of PROJECT.md, which the plan did not ask for, carries 2026-12-15, as the D-RG1 rows have one.
7. **HOOKSKIPIFMAP-01** is a fifth backlog entry, as the executor prompt asked, for the `skipIfMap` option that lost its production caller.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-02-21 holds: the evidence file holds no `/home/` or `/Users/` path and no user name, and the Task 1 gate checks it.

## Self-Check: PASSED

- Files found: `docs/research/claude-hook-sources.md`, this SUMMARY.
- Commits found in HEAD: `2878f323`, `4fcea0f1`. Neither commit deletes a file.
