---
phase: 06-documents
plan: 02
subsystem: plugin-options
tags: [documentation, backlog, decisions, comparison, codebase-maps]
requires:
  - "The code, scenarios, and decision rows of phases 1 to 5"
provides:
  - "The closed backlog entry USRCFG-01, with a pointer to each open entry"
  - "Product documents, comparison pages, and a skill reference that say what option work is built"
  - "Five codebase maps whose changed lines name code that exists"
  - "The decision row D-PO6-07 in PROJECT.md"
affects: [closing checks of the phase, the work on OPTFORM-01 and SECRETSCMD-01]
actuals:
  tokens: 26283
  tasks: 3
  commits: 3
plan_head_before: 2036c017bff9a5093e433d636d70d6ac6750b2b9
plan_head_after: 57f404e06dc7d4b95cd78d0b7e76c78f270bc225
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - .planning/BACKLOG.md
    - .planning/PROJECT.md
    - docs/prd/pi-claude-marketplace-prd.md
    - docs/prd/parity-gaps-prd.md
    - docs/competitive-analysis/README.md
    - docs/competitive-analysis/anthara-pi-claude.md
    - docs/competitive-analysis/pi-code.md
    - docs/competitive-analysis/pi-code-areas.md
    - .agents/skills/claude-tui-alignment/references/pi-differences.md
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/STRUCTURE.md
    - .planning/codebase/STACK.md
    - .planning/codebase/INTEGRATIONS.md
    - .planning/codebase/TESTING.md
key-decisions:
  - "D-PO6-07 has a row in PROJECT.md, as earlier decisions on documents have"
requirements-completed: []
completed: 2026-12-28
status: complete
---

# Phase 6 Plan 02: Backlog, Product Documents, Comparisons, and Maps Summary

**The backlog entry on plugin options is closed with a text that says what works and what is still open. The product documents, the comparison pages, one skill reference, and five codebase maps now agree with the code.**

The changes started from the planner's draft patch. Its facts, paths, and symbols were compared with the code and the decision rows before each commit.

## Commits

| Commit | What changed |
| --- | --- |
| `1cec99a8` | `BACKLOG.md`, `PROJECT.md`, and the two product documents |
| `6a5906a2` | The four comparison pages and the reference of the alignment skill |
| `57f404e0` | The five codebase maps |

## The faults

| Fault | Result |
| --- | --- |
| B1 | corrected, with other words than the draft (see below) |
| B2 | corrected |
| B3 | corrected |
| B4 | corrected |
| B5 | corrected |
| B6 | corrected |
| B7 | corrected |
| B8 | corrected |
| B9 | corrected |
| B10 | corrected |
| B11 | corrected |
| B12 | corrected |
| B13 | corrected |
| B14 | corrected |
| B15 | corrected, with one sentence more (see below) |
| B16 | corrected, with the sentence before it (see below) |
| B17 | corrected |
| B18 | corrected, with another last cell (see below) |
| B19 | corrected |
| B20 | corrected |
| B21 | corrected |
| B22 | corrected |
| B23 | corrected |
| B24 | corrected |
| B25 | corrected |
| B26 | corrected |
| B27 | corrected |
| B28 | corrected |
| B29 | corrected |
| B30 | corrected |
| B31 | corrected, in fewer words |
| B32 | corrected |

HOOKDIRECTENV-01 and HOOKNOTICEMIX-01 stay open and unchanged. The entries OPTFORM-01, SECRETSCMD-01, HOOKDASHKEY-01, OPTENABLE-01, MCPOPTFALLBACK-01, and HOOKOPTFAIL-01 are unchanged too.

## Where the code or a decision differs from the plan's words

- B1: the draft said that a record of release 0.24.0 reads as fully installed "with no reinstall". That holds for the record only. Skills, commands, and agents that hold a default as text, and a server that the release left out, need one `reinstall` (D-PO1-05, D-PO2-08). The closed entry says so, because the old point was about exactly this gap of `apply`.
- B1: the draft said that a secret reaches "hooks". Only the plugin's own command hooks get it (D-PO4-04). The entry says so.
- B1: the draft dropped the fact that `@nklisch/pi-plugins` removed its implementation in v0.5.0. The old report still calls it the one project with an implementation, and no comparison page has the fact. The closed text keeps it.
- B16: "The smallest step toward saved values" was out of date, because values can be saved now. It reads "toward the values that a user saved in Claude Code".
- The plan names outdated sentences for the orchestrator. All of them are already correct on this base: `ROADMAP.md` on the life of the values, `PROJECT.md` on PC-16, and `REQUIREMENTS.md` on `.mcpb`. Nothing is left there.

## Deviations from Plan

**1. `.planning/PROJECT.md` changed, which the plan forbids.** The coordinator's prompt asked for the row D-PO6-07 if it is a project decision. It is one: each other decision of this milestone's CONTEXT files has a row, and earlier decisions on documents have one too (D-RG8-05, D-BG-508). No row covered the rule that no text promises a form. The row says "Settled" and not "Built", because plan 06-01 writes the other half.

## Checks

| Check | Result |
| --- | --- |
| The six text and link checks of the tasks | exit 0; 106 links, none broken |
| `test/architecture/**` | 1163 passed, 0 failed |
| `pre-commit run` over the changed files | passed and changed no file |
| Commit hooks | green. `npm-check` skips itself, because no build input changed |
| The four function names of the maps | found under `extensions/` or `test/` |

The plan's text checks fail on the old text, as its author recorded. That was not repeated here.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. The closed entry names `claude-plugins.secrets.json` as the one file for secrets (T-06-08) and names each open entry (T-06-09).

## Questionable decisions

1. **The row D-PO6-07.** Alternative: no row, because D-PO-01 to D-PO-08 hold the facts that the documents state. Cost of a change: delete one row.
2. **"Where a value comes from" in area 11 says "Different" and not "pi-code".** The two projects read different files, and only this one uses the default. The plan let the executor judge this cell. Cost: one cell.
3. **PC-16 says "None. Whether to build it is the maintainer's decision".** The plan asked for "None" in this column and says in its text that a decision of the maintainer is left. Alternative: "None" alone, which reads as if the work could start. Cost: one cell.
4. **The case that HOOKODDNAME-01 leaves open stays inside the closed entry.** A full name misses a tool whose name is over 64 characters, for a server with an entry. The entry and `docs/hooks-compatibility.md` say so, and the plan asked for the heading only. Alternative: an entry of its own. Cost: one short entry.

## Self-Check: PASSED

The three commits are ancestors of HEAD, and each file of the list exists.
