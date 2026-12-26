---
phase: 01-the-ledger-and-its-gate
plan: "03"
subsystem: docs
tags: [parity-ledger, documentation, skills, pre-commit]

requires:
  - phase: 01-the-ledger-and-its-gate
    provides: "The ledger, its pages, the gate with every rule, the renderer, and the hook parity"
provides:
  - "Five codebase documents that describe the ledger, the gate, the renderer, the hook, and the accepted limit"
  - "Two skills that say how to run the gate, when to render, and when no hook runs the gate"
affects: [the ledger areas of the other phases, the milestone audit]

actuals:
  tokens: 8500
  tasks: 2
  commits: 2
  plan_head_before: a93c3070fdef8104a45d5422e01692c2a1cc2c7e
  plan_head_after: 57ae87ada29cc3602ef7422e87b804d69097395f

tech-stack:
  added: []
  patterns: []

key-files:
  created: []
  modified:
    - .planning/codebase/STACK.md
    - .planning/codebase/CONVENTIONS.md
    - .planning/codebase/TESTING.md
    - .planning/codebase/STRUCTURE.md
    - .planning/codebase/CONCERNS.md
    - .agents/skills/local-verification/rules/commands.md
    - .agents/skills/local-verification/SKILL.md
    - .agents/skills/committing/SKILL.md

key-decisions:
  - "STACK.md calls the ledger the source of a state, not the only place of it, because the hand-written pages still hold states"

patterns-established: []

requirements-completed: [PLDG-01, PLDG-02]

coverage:
  - id: D1
    description: "The codebase documents name the ledger, the gate, the renderer, the hook, the build inputs, and the accepted limit"
    requirement: PLDG-02
    verification:
      - kind: other
        ref: "the verify command of Task 1"
        status: pass
    human_judgment: true
    rationale: "A script finds the names in the documents. A reader must judge if the sentences are clear."
  - id: D2
    description: "The skills say how to run the gate and what to do in a commit that touches a row or a requirement"
    requirement: PLDG-02
    verification:
      - kind: other
        ref: "the verify command of Task 2, with the pre-commit hooks"
        status: pass
    human_judgment: true
    rationale: "Agents follow these files as instructions, so a reviewer must agree with the rules."

duration: 2min
completed: 2026-12-26
status: complete
---

# Phase 01 Plan 03: The documents of the ledger and its gate Summary

**Eight documents now say where the parity ledger stands, how to change and render a row, what makes the gate fail, and when no hook runs it.**

## Task Commits

1. **Task 1: the codebase documents** - `4f1e505` (docs)
2. **Task 2: the skills** - `57ae87a` (docs)

## Checks behind the sentences

| Sentence | How I made sure of it |
| --- | --- |
| The gate takes about a second and passes | `CI=1 npm run --silent check:parity`: 0.97 s, `Parity gate passed.`, exit 0 |
| `--closed` refuses the waiting rows and limits | `npm run check:parity -- --closed`: 19 findings, exit 1 |
| The renderer writes the pages | `npm run parity:render` wrote both pages, and the tree stayed clean |
| The `parity` hook skips a commit that only deletes `REQUIREMENTS.md` | In a scratch clone with the deletion staged, the hook ended with "(no files to check)Skipped", and the gate itself gave 19 findings |
| The Lint workflow skips three hooks | `SKIP: prettier,npm-check,parity` in `lint.yml` |

## Acceptance criteria

| Criterion | Result |
| --- | --- |
| Verify command of Task 1 | Exit 0 |
| `check:parity` in `STACK.md`, at least 2 lines | 3 |
| `docs/parity` in `STRUCTURE.md`, at least 2 lines | 2 |
| `docs/parity` in `CONCERNS.md`, at least 2 lines | 2 |
| The old sentence about other `docs/**` files, 0 lines | 0 |
| The two patterns that `CONCERNS.md` quotes stand in `.pre-commit-config.yaml` and `package.json` | Pass, by a fixed-text search |
| "CI Coverage Gaps" has an entry with both planning files and D-CPL1-07 | Pass |
| Verify command of Task 2 | Exit 0, and no hook failed |
| `check:parity` in `commands.md`, at least 1 line | 1 |
| `--closed` in `commands.md`, at least 1 line | 1 |
| `parity:render` in `committing/SKILL.md`, at least 1 line | 1 |
| `--closed` exits 1 and lists the open rows | Pass |
| `committing/SKILL.md` covers the open row with a closed requirement, and the deletion of `REQUIREMENTS.md` | Pass |
| The added text names no milestone, phase, or plan | Pass: a search of the added lines found none. The text speaks of "the audit of a milestone" in general, as the plan asks |

## Decisions Made

- **The ledger is "the source" of a state.** The plan asks `STACK.md` to say that the ledger is the only place where a state is written. That is not true yet, because `docs/hooks-compatibility.md` and other pages still have state columns. So the text says that no gate compares these pages with the ledger. The later change that removes the columns must correct this sentence.

## Deviations from Plan

**1. [Rule 1 - Bug] A sentence about the Lint workflow was untrue**
- **Found during:** Task 2, as the task prompt asks
- **Issue:** `committing/SKILL.md` said that `SKIP=npm-check` runs the hooks as the Lint workflow does. The workflow also skips `prettier` and `parity`.
- **Fix:** The text now names the two other skipped hooks.
- **Commit:** `57ae87a`

**2. [Rule 1 - Bug] "A docs-only commit skips it" was untrue**
- **Found during:** Task 1
- **Issue:** `STACK.md` said this about the `npm-check` hook, but the pages under `docs/parity/` are build inputs.
- **Fix:** The text now speaks of a commit that changes only documents outside the list.
- **Commit:** `4f1e505`

The wording of the "only place" sentence, above, is the third difference.

## Issues Encountered

- `package-lock.json` was modified in the new worktree by the install. I restored it before the first commit.
- The comment above the `static` step in `ci.yml` lists its checks without the feature-file check and the parity gate. It is in no file of this plan, and an edit would stage a build input, so I left it.

## Not run

- `npm run check:merge` and the behavioral suite. This plan changes only documents, and the orchestrator runs the full check on the combined tree.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- The eight modified files exist.
- `4f1e505` and `57ae87a` are ancestors of HEAD.
