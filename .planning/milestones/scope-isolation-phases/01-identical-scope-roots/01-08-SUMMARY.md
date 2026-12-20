---
phase: 01-identical-scope-roots
plan: 08
subsystem: docs
tags: [scope-roots, decision-record, readme, codebase-docs, backlog]
requires:
  - phase: 01-identical-scope-roots
    provides: "the shipped gate, load, reset, reader, and harness behavior of plans 01-01 to 01-07"
provides:
  - "D-SI-01 Key Decisions row in .planning/PROJECT.md, in the D-NBC-07 shape"
  - "Recovery model (NFR-2) and Scope model constraints carrying D-SI-01, alike in PROJECT.md and AGENTS.md"
  - "README.md and README.es.md Scoping paragraph: what a shared .pi folder does and the way out"
  - "ARCHITECTURE.md, STRUCTURE.md, and TESTING.md describing the scope-roots modules, gate, load, reset, readers, and harness"
  - "BACKLOG NESTEDROOT-01"
affects: [phase 1 verification, pull request]
actuals:
  tokens: 21000
  tasks: 2
  commits: 2
plan_head_before: 14accaad9606552de690553a6db45203a5b1ff93
plan_head_after: 4134b5b08369ff71345b130ef9c5ff6ddf72baca
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - .planning/PROJECT.md
    - AGENTS.md
    - README.md
    - README.es.md
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/STRUCTURE.md
    - .planning/codebase/TESTING.md
    - .planning/BACKLOG.md
key-decisions:
  - "D-SI-01 recorded: two scope roots that reach one folder are one store, read once as the user scope, and every write is refused; it amends NFR-2 (the way out needs a Pi restart) and the Scope model"
  - "The README paragraph also covers the uncertain case (a broken link) because the merged code acts the same way there; it names no path, version, or count"
requirements-completed: [ISO-01, ISO-05]
duration: 3min
completed: 2026-12-18
status: complete
---

# Phase 1 Plan 08: Scope-roots decision record and docs Summary

**D-SI-01 is recorded in PROJECT.md with the amended Recovery model and Scope model lines mirrored in AGENTS.md, both READMEs tell a user what a shared `.pi` folder does and how to separate it, the codebase docs describe the shipped gate, load, reset, reader, and harness behavior, and NESTEDROOT-01 is in the backlog.**

## Performance

- **Duration:** about 3 min of edits by the clock (21:18:02Z to 21:20:58Z), after the reading
- **Started:** 2026-12-18T21:18:02Z
- **Completed:** 2026-12-18T21:20:58Z
- **Tasks:** 2
- **Files modified:** 8

## Accomplishments

- `.planning/PROJECT.md` gains the D-SI-01 row after D-PS-16. The decision cell quotes both amended constraint lines word for word, says AGENTS.md carries them, and summarizes the delivered behavior: identity by real path and device and inode, the gate before GEN-03 (with `reset` and `browse` refused), the read-only commands with the user view, the load's shared branch under either trust decision, user-first classification of staged skills and commands, the reset recheck under the lock, and the uncertain cases (including a relative `PI_CODING_AGENT_DIR`). The rationale cell gives the Claude Code 2.1.352 evidence, the reproduced data loss, why refusal and not an owner, fail-closed identity, and the costly reversibility. Status: `-- Locked (discuss decision, 2026-12-18)`. A `_Last updated:` line follows the last one.
- The Recovery model line adds D-SI-01 to its amendment list and the restart sentence. The Scope model line adds the one-store sentence. Both files say the same thing.
- README.md and README.es.md (same commit) gain one paragraph under Scoping: the shared case with two examples, the warning and the user-scope listing, the refusal of every change, the same behavior when the extension cannot tell, and the way out. The readme skill's pass was applied (simple-english Plain, humanizer): no `would`/`should`, no em dash, no path, version, or count.
- ARCHITECTURE.md: a Key Characteristics bullet for the identity rule; the edge layer names `scope-roots-gate.ts` with its classes; a shared-roots bullet covers the read handlers, the LLM tools, completion, the event-time readers, and the user-first classification; the orchestrators, persistence, and platform lists name `orchestrators/scope-roots.ts`, `persistence/scope-roots.ts`, and `platform/directory-identity.ts`; the Load-Time Reconcile Flow and its step 2 describe the shared branch; Reset steps 1 and 2 describe the gate refusal and the under-lock recheck with `ScopeRootsChangedError`.
- STRUCTURE.md lists the four new modules. TESTING.md gains an agent-folder-spelling bullet (`RpcSandbox.keepAgentDirSpelling`) and names `test/architecture/pi-rpc-sandbox.test.ts`.
- BACKLOG.md gains `NESTEDROOT-01` in the shape of the entries before it.

## Task Commits

1. **Task 1: D-SI-01 is recorded, and the constraints and the READMEs say what a shared folder does (tracer)** - `8fd7b759` (docs)
2. **Task 2: The codebase docs describe the gate, the load, reset, and the readers, and the nested root is backlogged** - `4134b5b0` (docs)

Tracer gate (Task 1): auto mode off, human-verify mode end-of-phase, automated-only `<verify>`. The verify command was run again after the commit and passed, so the plan went on to Task 2.

## Files Created/Modified

- `.planning/PROJECT.md` - D-SI-01 row, two amended constraints, `_Last updated:` line
- `AGENTS.md` - the same two amended constraint lines
- `README.md`, `README.es.md` - the shared-folder paragraph under Scoping
- `.planning/codebase/ARCHITECTURE.md`, `.planning/codebase/STRUCTURE.md`, `.planning/codebase/TESTING.md` - the scope-roots modules and behavior
- `.planning/BACKLOG.md` - `NESTEDROOT-01`

## Decisions Made

See key-decisions in the frontmatter.

## Deviations from Plan

None in substance. Where the docs go past the plan's wording, they follow the merged code and the SUMMARYs of plans 01-02 to 01-07:

- The README and the D-SI-01 row mention the uncertain case (a broken link; the row also names a relative `PI_CODING_AGENT_DIR`), because plan 01-02 made both answer `uncertain`, and the gate and the load treat that like `shared`.
- The codebase docs describe the deviations of earlier plans as delivered: `plugin info` reads no project record under the view (`readsProjectScope: false`), `marketplace list` and `marketplace info` label a record with the scope it was read from, bare `autoapply` reads the user scope's files only, and the load's `scopeRoots` option is required.

## Verification

- Task 1 verify: `grep -c D-SI-01` gives 4 in PROJECT.md and 2 in AGENTS.md; both READMEs hold `PI_CODING_AGENT_DIR`; CHANGELOG.md unchanged; `SKIP=npm-check pre-commit run` passed (mdformat and markdownlint included). Re-run after the commit: passed.
- Task 2 verify: `scope-roots-gate` in ARCHITECTURE.md, `directory-identity` in STRUCTURE.md, `pi-rpc-sandbox` in TESTING.md, exactly one `## NESTEDROOT-01:` in BACKLOG.md, CHANGELOG.md unchanged; the pre-commit run passed.
- Both commits passed the commit hook.
- `npm run check` was not run: no changed file is a build input (`.github/workflows/ci.yml` `build_inputs` lists none of the eight files). The phase gate runs it on the merged tree.
- CHANGELOG.md was not touched. Its entry needs the pull request number and is written at pull request time.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-01-18 is mitigated: the decision row and both constraints carry D-SI-01 with the upstream evidence, and the README gives the same way out as the refusal text.

## Self-Check: PASSED

- FOUND: all eight modified files.
- FOUND: commits `8fd7b759` and `4134b5b0` are ancestors of HEAD.
