---
phase: 08-close
plan: 06
subsystem: planning-records
tags: [system-git, close, decisions, nfr-5, nfr-10, sg-cls-02, records]

requires:
  - phase: 08-close
    provides: "08-01 SG-CLS-01 proof, 08-04 README and hash-version measurements, 08-05 codebase docs (all merged into the base)"
provides:
  - "NFR-5 complete (D-SG-02 lane, D-SG-27 clause) and byte-identical in PROJECT.md and AGENTS.md"
  - "every amendment of NFR-5, NFR-10, D-76-01, D-MF-01, D-PL8-12, and the AAP rules cited from both sides"
  - "NFR-10 restated with D-SG-03, D-21 pointing to its reversal, no D-SG row waiting on the close"
  - "Current Milestone status paragraph that lists what remains before the merge"
affects: [milestone audit, /gsd-complete-milestone, PR handoff]

plan_base: e052bd134827e37b50d913f138ca7c85e2aebbae
plan_head_before: e052bd134827e37b50d913f138ca7c85e2aebbae
plan_head_after: 79c3820d146476309151474d2be4f4e1a424ca9d

actuals:
  tokens: 17500
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns: []

key-files:
  created: []
  modified:
    - .planning/PROJECT.md
    - AGENTS.md

key-decisions:
  - "No decision ID added: the D-SG row count stays 40 (D-CLS-04)"
  - "The D-SG-12 closing note also says that the consequence its rationale accepted (a CRLF hash-version change) does not reach the hash version, so the row does not contradict itself; the rationale text is kept as the decision record"

requirements-completed: [SG-CLS-02]

coverage:
  - id: D1
    description: "The NFR-5 bullet in PROJECT.md and AGENTS.md is complete (D-SG-02 lane sentence and heading entry, D-SG-27 heading entry and clause) and identical byte for byte"
    requirement: SG-CLS-02
    verification:
      - kind: other
        ref: "diff of the two NFR-5 lines after the hooks: 0 differing lines; AGENTS.md diff has 1 hunk; 0 non-ASCII characters in the AGENTS.md NFR-5 line"
        status: pass
    human_judgment: false
  - id: D2
    description: "Each amendment that a D-SG row makes to NFR-5, NFR-10, D-76-01, D-MF-01, D-PL8-12, or the AAP rules is cited from both sides"
    requirement: SG-CLS-02
    verification:
      - kind: other
        ref: "the Task 1 and Task 2 acceptance greps (23 checks) and the audit table below"
        status: pass
    human_judgment: false
  - id: D3
    description: "No D-SG row waits on the close; D-21 says D-SG-01 reversed it; the Containment constraint carries D-SG-03; the D-SG row count is 40"
    requirement: SG-CLS-02
    verification:
      - kind: other
        ref: "grep -c 'remains for the close phase|waits for the close phase' = 0; D-SG row count = 40; D-21 Reversed x2"
        status: pass
    human_judgment: false
  - id: D4
    description: "Current Milestone says the eight phases are done and lists what remains before the merge, and stays unarchived"
    requirement: SG-CLS-02
    verification:
      - kind: other
        ref: "the Task 3 acceptance greps (status paragraph 1, D-SG-01 count 3, gsd-complete-milestone 1, heading 1)"
        status: pass
    human_judgment: false
  - id: D5
    description: "The wording of the back-references and of the closed notes reads correctly to a maintainer"
    verification: []
    human_judgment: true
    rationale: "Prose quality and fit with the existing row style is a judgment a grep cannot make."

duration: 20min
completed: 2026-11-30
status: complete
---

# Phase 08-close Plan 06: Records for NFR-5, NFR-10, and the D-SG decisions Summary

**NFR-5 now carries the D-SG-02 network-free lane and D-SG-27's clause and reads identically in PROJECT.md and AGENTS.md, NFR-10 is restated with D-SG-03, every amendment the D-SG rows make is cited from both sides, D-21 points to its reversal, and Current Milestone lists what remains before the merge.**

## Performance

- **Duration:** about 20 min
- **Tasks:** 3
- **Files modified:** 2 (`.planning/PROJECT.md`, `AGENTS.md`)
- **Commits:** 3 task commits (measured: `git rev-list --count e052bd1..HEAD` gave 3 before this SUMMARY commit)

## PLAN_BASE

`PLAN_BASE=e052bd134827e37b50d913f138ca7c85e2aebbae` (the worktree base, which holds the merged wave-1 plans 08-01 to 08-05). All `[HEAD=..]` baselines below were measured on it before editing: NFR-5 line differences 2, `by D-PL9-10, by D-SG-02, by D-SG-09` 0 and 0, waiting notes 4, D-SG rows 40, Containment heading 0.

## Accomplishments

- **NFR-5 (Task 1).** The heading gains `by D-SG-02`. The body gains one ASCII sentence right after the `MUST NOT touch the network` sentence: a git command that needs no network (a read of a clone, the local submodule fill) runs on the network-free lane, where `GIT_ALLOW_PROTOCOL=/` names no transport and no user git setting can allow one, with `GIT_SSH_COMMAND=false` and `GIT_NO_LAZY_FETCH=1` (D-SG-02). I checked the sentence against the comment block and the lane constants in `platform/git-process.ts` (lines 55 to 70 and 560 to 575). AGENTS.md got the PROJECT.md line copied byte for byte by a script, which also brought D-SG-27's heading entry and its `git runs non-interactively with what the machine holds` clause. The AGENTS.md diff is one hunk, and nothing else in the file changed.
- **Back-references (Task 2).** Added the missing side of each amendment (table below). NFR-10's Containment heading now reads `amended by D-SG-03`, and the bullet ends with the restatement: files that the user's own git and ssh setup writes (a credential helper's store, an ssh `known_hosts` update) are outside the rule, as in Claude Code, and the extension itself writes nothing outside the roots (D-SG-03). AGENTS.md's Containment bullet is unchanged.
- **D-21** now says `Reversed 2026-11-23 by D-SG-01` in its first cell and in its status cell.
- **Closed notes.** D-SG-01 (what the close did: READMEs, CHANGELOG lead, SG-CLS-01 pass, from 08-01 and 08-04), D-SG-03 (Phase 8 restates NFR-10), D-SG-06 (both READMEs name git 2.25 or later; `--end-of-options` needs git 2.24, from 08-04), and D-SG-12 (measured: the hash version does not change).
- **Current Milestone (Task 3).** A `**Status (2026-11-30):**` paragraph says the eight phases are done and lists six things that remain: the version bump offer, the open `[system-git]` windows by number (117 to 122, 124 to 126, 128, 129, 139 to 148, which are the 21 open ones in `.planning/WINDOWS.md` now), the PR number and issue #325 credit, the 08-02 and 08-03 test follow-ups, the milestone audit and completion, and zero new SonarCloud issues. The Key context bullet cites `(D-SG-01)`, and each open discuss item now carries its answer (D-SG-01, D-SG-07, D-SG-31 to D-SG-35, D-SG-11). The section is not archived.

## Amendment audit (D-CLS-05, T-08-10)

Walked every D-SG row (40) for `NFR-5`, `NFR-10`, `D-76-01`, `D-MF-01`, `D-PL8-12`, `AAP-`, `amends`, and `Amended`, and read each target for `by D-SG-`.

| Amending row | Target | Row cites target | Target cites row | Fix made |
| --- | --- | --- | --- | --- |
| D-SG-02 | NFR-5 | yes | no -> yes | heading `by D-SG-02` and the lane sentence, both copies |
| D-SG-03 | NFR-10 | yes | no -> yes | Containment heading `amended by D-SG-03` and the restatement |
| D-SG-09 | NFR-5 | yes | yes | none |
| D-SG-16 | D-MF-01 | yes (keeps) | no -> yes | D-MF-01 gains `Amended 2026-11-23 by D-SG-16` |
| D-SG-17 | D-76-01 | yes | no row in PROJECT.md -> cited | url-source Validated line and the D-PL5-04 / D-PL5-05 / D-PL5-33 row (`Amended 2026-11-25 by D-SG-17`) |
| D-SG-18 | NFR-5 | no -> yes | yes | title gains `amends NFR-5` |
| D-SG-20 | NFR-5 | no -> yes | yes | title gains `amends NFR-5` |
| D-SG-21 | D-MF-01 | yes (refines) | no -> yes | D-MF-01 gains `Amended 2026-11-25 by D-SG-21` |
| D-SG-27 | NFR-5, D-MF-01, D-PL8-12, AAP-D1 | no -> yes | yes (each says `Amended 2026-11-27 by D-SG-27`) | title gains `amends NFR-5, D-MF-01, D-PL8-12, and AAP-D1` |
| D-SG-36, D-SG-39, D-SG-40 | NFR-5 | yes | yes | none |
| D-SG-01 | D-21 | yes (reverses) | no -> yes | D-21 first and status cells |

Rows that name a target without amending it (D-SG-11 and D-SG-30 apply NFR-5 and APL-D1 as they stand, D-SG-36 applies NFR-10, D-SG-14 is superseded by D-SG-27 and says so) need nothing. Other D-SG rows amend rows outside the six targets, and each of those already carries the back-reference: D-SG-38 to D-SG-05, D-SG-40 to D-SG-10 and D-SG-05, D-SG-31 to D-79-03, D-PL7-01, and D-SG-26, D-SG-27 to D-SG-05 (IMP-09, RESV-06, and T-55-02-02, which D-SG-31 also amends, are archived requirements with no row in PROJECT.md). The planning audit missed nothing among the six targets.

**Noted, not changed (outside the six targets and the plan's scope):** D-SG-23's first cell says it supersedes D-3-01's exact compare, and the D-3-01 row (`.planning/PROJECT.md` line 2082) does not cite D-SG-23. A maintainer may want `Amended 2026-11-25 by D-SG-23` on D-3-01. I did not add it, because the plan fixes the target list and says to add no decision row.

## Task Commits

1. **Task 1: NFR-5 complete and identical in both copies** - `524b78c` (docs). Tracer gate: the `<verify>` ran in auto mode before Task 2 (hooks pass, one NFR-5 line each, equal), then the same 8 acceptance checks.
2. **Task 2: back-references, NFR-10 restatement, closed notes** - `291afb7` (docs). The first attempt failed gitlint (title 73 characters, limit 72); no commit happened, the title was shortened, and the commit passed.
3. **Task 3: Current Milestone status** - `79c3820` (docs)

**Plan metadata:** the SUMMARY commit that follows. STATE.md, ROADMAP.md, REQUIREMENTS.md, and `.planning/WINDOWS.md` were not touched (`git diff --name-only e052bd1` shows only `.planning/PROJECT.md`, `AGENTS.md`, and this file once committed).

## Verification run

- `SKIP=npm-check pre-commit run --files AGENTS.md .planning/PROJECT.md` before each commit: all hooks passed (mdformat and markdownlint made no change). The commit hooks ran the same text hooks and gitlint; `npm-check` was skipped by the hook itself because neither file is a build input.
- NFR-5 comparison after the hooks, at commit 1 and again at HEAD: `diff <(grep '^- \*\*Network policy (NFR-5' AGENTS.md) <(grep ... .planning/PROJECT.md) | grep -c '^[<>]'` gives `0`. The AGENTS.md line holds 0 non-ASCII characters.
- Task 1 acceptance (8): 0, 1, 1, 0, 1, 0, 1 hunk, 1. All meet EXPECT.
- Task 2 acceptance (15): waiting notes 0 (was 4), D-SG rows 40, Containment heading 1, `known_hosts` 1, AGENTS.md Containment unchanged 1, D-21 `Reversed` 2, D-SG-18 1, D-SG-20 1, D-SG-27 1, D-MF-01 twice 1 and 1, D-PL5-04 row 1, url-source line 1, D-SG-06 `Done 2026-11-30` 1, D-SG-12 `Checked 2026-11-30` 1. Every edited table row still splits into 3 cells.
- Task 3 acceptance (4): status paragraph 1, `D-SG-01` 3, `gsd-complete-milestone` 1, heading 1. No STATE.md, ROADMAP.md, or REQUIREMENTS.md change since the base.
- Not run: `npm run check` (the phase gate runs it; no build input changed).

## Decisions Made

- No new decision ID, and the D-SG row count stayed at 40.
- The D-SG-12 closing note records the measurement from 08-04-SUMMARY (`hash-e07656bdbb85` for both clones) and adds one clause that says the consequence the rationale accepted does not reach the hash version. The plan's text had the note only; without the clause the row said both things.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The D-SG-12 row would have contradicted itself**
- **Found during:** Task 2
- **Issue:** The row's rationale cell says a CRLF checkout changes the hash version. The plan's closing note says it does not (08-04 measured no change). Both in one row misleads a later reader.
- **Fix:** The `Checked 2026-11-30` note adds `So the consequence accepted above does not reach the hash version`. The rationale text stays as the decision record.
- **Files modified:** `.planning/PROJECT.md`
- **Committed in:** `291afb7`

**2. [Rule 3 - Blocking] Commit title of Task 2 was 73 characters**
- **Found during:** Task 2 commit
- **Issue:** gitlint refused the title, so no commit happened.
- **Fix:** Shortened `...and close the waiting notes` to `...and close waiting notes` (72 characters).
- **Committed in:** `291afb7`

---

**Total deviations:** 2 auto-fixed (1 bug in record wording, 1 blocking hook).
**Impact on plan:** None on scope. The locked sentences of the plan are used as written; the D-SG-01, D-SG-03, D-SG-06, and D-SG-12 notes add the citations the plan names (`D-CLS-07`, `08-01-SUMMARY`, `08-04-SUMMARY`).

## Issues Encountered

None beyond the title length.

## Orchestrator actions

None. The plan asks for no `gsd-tools windows append`, and no stub, skipped test, or unrun `<verify>` was left behind. For the orchestrator's own writes: the status paragraph names 21 open `[system-git]` windows (117 to 122, 124 to 126, 128, 129, 139 to 148) as measured in this worktree's `.planning/WINDOWS.md`. If the orchestrator closes or adds windows after the wave merge, update that sentence in `.planning/PROJECT.md` Current Milestone.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

Threat register check: T-08-10 (the audit table above is the record; the NFR-5 copies were compared byte for byte after the hooks; each closed note names its SUMMARY), T-08-11 (AGENTS.md diff is one hunk, the new text is a copy of PROJECT.md's, 0 non-ASCII characters), T-08-SC (no package added, removed, or upgraded).

## Self-Check: PASSED

- `.planning/PROJECT.md` and `AGENTS.md` carry the edits (greps above).
- Commits `524b78c`, `291afb7`, and `79c3820` are ancestors of HEAD; `rev-list --count e052bd1..HEAD` was 3 before this file was committed.

---
*Phase: 08-close*
*Completed: 2026-11-30*
