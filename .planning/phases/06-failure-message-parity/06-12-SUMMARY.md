---
phase: 06-failure-message-parity
plan: 12
subsystem: docs
tags: [system-git, failure-messages, decisions, changelog, readme, codebase-docs]

requires:
  - phase: 06-failure-message-parity
    provides: "the shipped redaction (06-01, 06-02), the one HTTPS message (06-03), the remedy leaf and cause chain expansion (06-04), the rows that keep a git cause (06-05, 06-06, 06-07), the class scenarios (06-08), the catalog and output docs (06-09), the enable reason (06-10), and the background and apply parity scenarios (06-11)"
provides:
  - ".planning/PROJECT.md decision rows D-SG-31 to D-SG-35, after D-SG-30"
  - "in-place amendments in D-79-03, D-SG-26, and D-PL7-01 (Amended 2026-11-28 by D-SG-31)"
  - "Settled-by pointers in D-SG-07, D-SG-13, D-SG-15, and D-SG-22"
  - "CHANGELOG sub-bullets under the Unreleased credentials entry"
  - "one Git authentication paragraph in README.md and README.es.md"
  - "codebase docs that describe the remedy leaf, child-output.ts, the widened redaction, and the debug log's central redaction and [git] line"
affects: [phase 6 verification, milestone audit, PR description]

actuals:
  tokens: 12767
  tasks: 3
  commits: 3
plan_head_before: bd76920ecfe4b9fd8de47579ac0d6c9616c408bc
plan_head_after: bccdc2a114106e66a55e08cbad4cc03a79b0dd44

tech-stack:
  added: []
  patterns:
    - "A pipe inside a code span of a PROJECT.md table cell is escaped as \\|, so the row keeps three cells"

key-files:
  created:
    - .planning/phases/06-failure-message-parity/06-12-SUMMARY.md
  modified:
    - .planning/PROJECT.md
    - CHANGELOG.md
    - README.md
    - README.es.md
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/CONVENTIONS.md
    - .planning/codebase/STACK.md
    - .planning/codebase/INTEGRATIONS.md

key-decisions:
  - "The enable re-clone reason is recorded inside D-SG-31 as the maintainer's decision of 2026-11-28, with no ID of its own"
  - "IMP-09, RESV-06, and T-55-02-02 have no PROJECT.md row, so D-SG-31 records their amendment in its own rationale"
  - "The CHANGELOG says the background autoupdate writes the message to the debug log, because the pass is a silent run (D-PL8-06) and shows no notice"
  - "INTEGRATIONS.md also named NO_STORED_CREDENTIAL_CAUSE, so it was updated with the three planned codebase docs"

patterns-established:
  - "A row that left its wording to a later phase gets a `Settled by D-SG-NN:` sentence at the end of the cell that deferred it"

requirements-completed: [SG-ERR-01, SG-ERR-02]

coverage:
  - id: D1
    description: "PROJECT.md holds D-SG-31 to D-SG-35 in the three-column D-SG form, three `Amended 2026-11-28 by D-SG-31` sentences, and four Settled-by pointers"
    requirement: SG-ERR-01
    verification:
      - kind: other
        ref: "grep -c '^| \\*\\*D-SG-3[1-5] ' .planning/PROJECT.md == 5; grep -c 'Amended 2026-11-28 by D-SG-31' == 3; Settled-by count == 4; each new row has 4 unescaped pipes"
        status: pass
    human_judgment: false
  - id: D2
    description: "The CHANGELOG entry and both READMEs tell users that a failed clone or fetch shows git's output without secrets and how to fix it, and name the timeout variable"
    requirement: SG-ERR-01
    verification:
      - kind: other
        ref: "pre-commit run --files CHANGELOG.md README.md README.es.md (mdformat, markdownlint, texthooks)"
        status: pass
      - kind: other
        ref: "grep -c PI_CLAUDE_MARKETPLACE_DEBUG CHANGELOG.md == 1; grep -c CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS README.md == 1 and README.es.md == 1"
        status: pass
    human_judgment: true
    rationale: "The prose follows the simple-english and humanizer rules, and the Spanish paragraph is a translation; a reader judges whether both read clearly and match"
  - id: D3
    description: "The codebase docs describe the remedy leaf, child-output.ts, the widened redaction, the debug log's central redaction and [git] line, and no longer name NO_STORED_CREDENTIAL_CAUSE"
    requirement: SG-ERR-02
    verification:
      - kind: other
        ref: "grep -c NO_STORED_CREDENTIAL_CAUSE .planning/codebase/*.md == 0; 'failure-remedy.ts' in ARCHITECTURE.md; D-SG-35 in CONVENTIONS.md; PI_CLAUDE_MARKETPLACE_DEBUG in STACK.md"
        status: pass
    human_judgment: false

duration: 6min
completed: 2026-11-29
status: complete
---

# Phase 6 Plan 12: Record the failure-message decisions Summary

**PROJECT.md now holds D-SG-31 to D-SG-35, with their amendments to D-79-03, D-SG-26, and D-PL7-01 and the Settled-by pointers in D-SG-07, D-SG-13, D-SG-15, and D-SG-22. The CHANGELOG and both READMEs tell users about the new git failure messages, and the codebase docs describe the remedy leaf, the shared output leaf, the widened redaction, and the redacted debug log with its `[git]` line.**

## Performance

- **Duration:** 6 min of editing, measured from the recorded start (the required reading came before it)
- **Started:** 2026-11-29T00:12:22Z
- **Completed:** 2026-11-29T00:18:49Z
- **Tasks:** 3
- **Files modified:** 8
- **PLAN_BASE:** `bd76920ecfe4b9fd8de47579ac0d6c9616c408bc`

## Accomplishments

- **D-SG-31** (a git failure keeps Pi's notice and adds a remedy and git's output): the kept `{reason}` token and typed line, the add child row, remedies on every surface (the maintainer's extension of upstream), the one HTTPS message that retires the D-1-02 recipe and the GAUTH-04 text and makes `StoredCredentialRejectedError` a `GitCommandError`, the amendments to D-79-03, IMP-09, RESV-06, and T-55-02-02, the plugin wrapper's `Then run the command again.`, and the enable re-clone reason (the maintainer's decision of 2026-11-28, with no ID of its own). The third cell names the files of 06-03 to 06-10 and the scenarios of 06-05 to 06-11.
- **D-SG-32** (git's output under the package-install convention): `compactOutput` and `boundedNote` in `shared/child-output.ts`, 500 characters, the tail kept, the `git printed:` label, no entry for an empty output or `git-missing`.
- **D-SG-33** (the wording): Plain-mode English, exact commands and settings, this extension named and never Claude Code, `PI_CLAUDE_MARKETPLACE_DEBUG=1` for `--debug`, the limit in seconds, the host rules (`IGo`, `zNi`, `KNi`), the network remedy read from git's own lines, and one `[git]` debug line per failed run.
- **D-SG-34**: a class with no upstream remedy shows only git's redacted output, and no dubious-ownership message is added.
- **D-SG-35**: one redaction pass in `rRe` order (URL spellings, the widened `redactCredentials`, `redactAbsolutePaths`, line by line), stderr kept out of `GitCommandError.message`, central redaction in `hookDebugLog`, and a class-keeping `redactCauseChain`.
- Amendments: `Amended 2026-11-28 by D-SG-31:` in the D-79-03 first cell, the D-SG-26 rationale, and the D-PL7-01 rationale. Pointers: `Settled by D-SG-32` (D-SG-07), `Settled by D-SG-33` (D-SG-13), `Settled by D-SG-31` (D-SG-15 and D-SG-22).
- CHANGELOG: five sub-bullets under the credentials entry (git's output without secrets, the fix for each class, `apply`, `import`, and the background autoupdate, `enable`'s reason, and the debug log).
- README.md and README.es.md: one paragraph each in the Git authentication section, with `CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS` and the 120-second default.
- Codebase docs: the shared/ list, the Logging and Authentication notes of ARCHITECTURE.md, the Logging note and the suppression count of CONVENTIONS.md, the `PI_CLAUDE_MARKETPLACE_DEBUG` entry of STACK.md, and the auth note of INTEGRATIONS.md.

## Task Commits

1. **Task 1: Record D-SG-31 through every record layer** - `dbdd2e7` (docs)
2. **Task 2: Record D-SG-32 to D-SG-35 and point the open-wording rows at them** - `4bd3f3e` (docs)
3. **Task 3: Update the codebase docs that agents read** - `bccdc2a` (docs)

## Files Created/Modified

- `.planning/PROJECT.md` - five decision rows, three amendments, four pointers, a note in D-SG-27, and one sentence in the Current Milestone target list
- `CHANGELOG.md` - five sub-bullets under the Unreleased credentials entry
- `README.md`, `README.es.md` - one paragraph each under Git authentication
- `.planning/codebase/ARCHITECTURE.md` - shared/ modules, Logging, Authentication
- `.planning/codebase/CONVENTIONS.md` - Logging, and 54 `fallow-ignore` markers with the `CleanupLeakError` marker named
- `.planning/codebase/STACK.md` - `PI_CLAUDE_MARKETPLACE_DEBUG`, and the timeout remedy on `CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS`
- `.planning/codebase/INTEGRATIONS.md` - the auth note without the retired hint, and the redaction pass

## Decisions Made

See `key-decisions` in the frontmatter.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] INTEGRATIONS.md still named the retired hint**
- **Found during:** Task 3
- **Issue:** The must-have says the codebase docs no longer name `NO_STORED_CREDENTIAL_CAUSE`. `.planning/codebase/INTEGRATIONS.md` still said that `auth-host.ts` holds the D-1-02 hint text, and it is not in the plan's file list.
- **Fix:** The auth note now says that `auth-host.ts` holds no hint text, that the refused credential is a `GitCommandError` subclass, and that every HTTPS authentication failure shows the one remedy. One bullet names the D-SG-35 pass.
- **Files modified:** `.planning/codebase/INTEGRATIONS.md`
- **Committed in:** `bccdc2a`

**2. [Rule 1 - Bug] A pipe in a code span broke the D-SG-31 table row**
- **Found during:** Task 1
- **Issue:** The D-1-02 recipe `printf '...' | git credential approve` added a fourth cell to the row.
- **Fix:** The pipe is escaped as `\|`. Every new row has four unescaped pipes, as D-SG-30 and HOOKLATESS-D1 have. The `boundedNote(note, "head" \| "tail")` span of D-SG-32 is escaped the same way.
- **Committed in:** `dbdd2e7`, `4bd3f3e`

**3. Records the plan did not list, inside its files**
- `.planning/PROJECT.md` D-SG-27 said that `auth-host.ts` keeps "the hint text". It now adds `(D-SG-31 later removed the hint text)`, written without the counted `Amended ... by D-SG-31` phrase, so the acceptance count stays 3.
- The Current Milestone target "Error messages and failure classification that follow Claude Code's" gains one sentence that names D-SG-31 to D-SG-35.
- CONVENTIONS.md: the orchestrator asked for a marker recount. `rg -n "fallow-ignore" extensions features test scripts` counts 54 (6 `unused-file`, 17 `unused-export`, 5 `private-type-leak`, 1 `unused-type`, 25 `code-duplication`). The count and the `unused-export` list now name the `CleanupLeakError` marker that 06-06 added.
- The CHANGELOG sub-bullet says that the background autoupdate writes the message to the debug log, instead of "shows" it, because the pass is a silent run (D-PL8-06) and the 06-11 scenario proves that it shows no notice.

---

**Total deviations:** 2 auto-fixed (1 missing critical, 1 bug), plus 4 recorded additions within the plan's files.
**Impact on plan:** Documentation only. No row records a decision the CONTEXT does not hold, and STATE.md, ROADMAP.md, and WINDOWS.md are untouched.

## Issues Encountered

- The harness refuses a git command whose text names a path that contains `git`, so the acceptance greps for `git-failure-remedy.ts` ran as `failure-remedy\.ts` from inside `.planning/codebase/`.

## Verification

- Task 1: `pre-commit run --files CHANGELOG.md README.md README.es.md` passed on the second run of the plan's command form (the first run applied no fix), and again after the commit (tracer gate: auto mode off, `end-of-phase`, automated verify only, so the verify was re-run and passed before Task 2). `grep -c '^| \*\*D-SG-31 ' .planning/PROJECT.md` 1, `Amended 2026-11-28 by D-SG-31` 3, `PI_CLAUDE_MARKETPLACE_DEBUG` in CHANGELOG.md 1, `CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS` in README.md 1 and in README.es.md 1.
- Task 2: rows D-SG-31 to D-SG-35 present (5), Settled-by pointers 4.
- Task 3: `NO_STORED_CREDENTIAL_CAUSE` in ARCHITECTURE.md 0 (and in every codebase doc 0), the remedy leaf in ARCHITECTURE.md 1, `D-SG-35` in CONVENTIONS.md 1, `PI_CLAUDE_MARKETPLACE_DEBUG` in STACK.md 1.
- Every commit hook passed. No staged file was a build input, so `npm run check:commit` was skipped. The phase gate runs `npm run check` on the combined tree.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

Each new row names its implementing files and scenarios from the 06-01 to 06-11 SUMMARYs (T-06-26). No package was added, removed, or upgraded (T-06-SC).

## Orchestrator actions

None. The plan asks for no `gsd-tools windows append`, and no stub, skipped test, or unrun verify remains.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Phase 6 is complete once the orchestrator merges this wave and the phase gate's `npm run check` passes.
- The CHANGELOG credentials entry still has no PR number, as the changelog rule for an unreleased entry allows.

---
*Phase: 06-failure-message-parity*
*Completed: 2026-11-29*

## Self-Check: PASSED
