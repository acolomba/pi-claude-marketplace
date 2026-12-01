---
phase: 07-submodules-and-marketplace-pins
plan: 13
subsystem: docs
tags: [system-git, docs, output-catalog, d-sg-31, d-sg-33, d-sg-36, d-sg-38, d-sg-40]

requires:
  - phase: 07-submodules-and-marketplace-pins (07-02)
    provides: "MarketplaceCommitRefusedError (not-contained, not-a-commit) and its add row"
  - phase: 07-submodules-and-marketplace-pins (07-04)
    provides: "the reserved-name-at-commit sentence (reservedShaRefRefusal)"
  - phase: 07-submodules-and-marketplace-pins (07-07)
    provides: "SubmoduleCommitMismatchError and SubmoduleCheckError with the D-SG-33 sentences"
  - phase: 07-submodules-and-marketplace-pins (07-09, 07-10)
    provides: "protocol-refused -> unsupported source, and the unframed submodule update cause line"
provides:
  - "four marketplace add catalog states: add-commit-not-contained, add-commit-refused, add-reserved-name-at-commit, add-submodule-url-refused"
  - "three install catalog states: failure-submodule-url-refused, failure-submodule-commit-mismatch, failure-submodule-unconfirmed"
  - "fixtures that render each state from the product's own error class"
  - "the catalog contract at 336 states and 61,509 bytes; the parser and wire tests at the same counts"
affects: [07-14 decision records, the phase UAT that reads the catalog]

actuals:
  tokens: 6400
  tasks: 2
  commits: 2

plan_head_before: ddbe7874b72f73a5f71e702ea714dcd30875e3fc
plan_head_after: c42cef7edb5fccd989a49f764db22c713f3a0167

tech-stack:
  added: []
  patterns:
    - "A catalog fixture's cause is the error class the product throws, so the contract compares the product's own sentence byte for byte"

key-files:
  created: []
  modified:
    - docs/output-catalog.md
    - test/architecture/catalog-uat/fixtures/marketplace-add.ts
    - test/architecture/catalog-uat/fixtures/plugin-install.ts
    - test/architecture/catalog-uat/catalog-contract.test.ts
    - test/architecture/catalog-uat/catalog-parser.test.ts
    - test/architecture/catalog-uat/catalog-wire.test.ts

key-decisions:
  - "The reserved-name-at-commit block keeps the header's clone note (SSH not configured, cloning via HTTPS: https://github.com/anthropics/claude-plugins-official.git), because the product prints it for that add; the git-failure.ts host rule governs GitCommandError fixtures, and the existing github-source state already shows the same note"
  - "The install states carry no version, because a clone that is refused before its manifest is read has none"

patterns-established: []

requirements-completed: [SG-PIN-01, SG-SUB-01, SG-SUB-02]

coverage:
  - id: D1
    description: "The catalog shows the four new marketplace add refusals (commit no branch or tag holds, commit id git refuses, reserved name at a commit id, refused submodule URL), each rendered from the product's error and compared byte for byte"
    requirement: SG-PIN-01
    verification:
      - kind: unit
        ref: "test/architecture/catalog-uat/catalog-contract.test.ts#catalog contract matches all 22 fixture modules to 336 exact documented states"
        status: pass
    human_judgment: false
  - id: D2
    description: "The catalog shows the three new install refusals (refused submodule URL, submodule off its recorded commit, submodule the check cannot confirm), each rendered from the product's error and compared byte for byte"
    requirement: SG-SUB-01
    verification:
      - kind: unit
        ref: "test/architecture/catalog-uat/catalog-contract.test.ts#catalog contract matches all 22 fixture modules to 336 exact documented states"
        status: pass
      - kind: unit
        ref: "test/architecture/catalog-uat/catalog-wire.test.ts#JOUT-01: every catalog tuple reaches json transport exactly once"
        status: pass
    human_judgment: false
  - id: D3
    description: "The prose of each new state names its decision and reason and says the command records nothing"
    verification: []
    human_judgment: true
    rationale: "Prose accuracy against the 07-02, 07-04, 07-07, 07-09, and 07-10 behavior is a reading judgment; the contract test checks only the rendered blocks"

duration: 23min
completed: 2026-11-30
status: complete
---

# Phase 7 Plan 13: Output catalog states for commit pins and submodules Summary

**The output catalog now has seven new failure states: four under `marketplace add` (a commit no branch or tag holds, a commit id git refuses, a reserved name at a commit id, a submodule URL git refuses) and three under `install` (a submodule URL git refuses, a submodule off its recorded commit, submodules the check cannot confirm). Each block is what `notify()` renders from a fixture whose cause is the product's own error, and the catalog contract compares every one byte for byte.**

PLAN_BASE=ddbe7874b72f73a5f71e702ea714dcd30875e3fc

## Performance

- **Duration:** about 23 min
- **Started:** 2026-11-30T05:27:20Z
- **Completed:** 2026-11-30T05:50:03Z
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments

- `marketplace add` (after `add-host-http-error`). Each state has a synthetic-child failed row, as `add-authentication-required` has (SNM-10):
  - `add-commit-not-contained`: `MarketplaceCommitRefusedError("not-contained", …)`, `{source missing}`, D-SG-40.
  - `add-commit-refused`: `MarketplaceCommitRefusedError("not-a-commit", …)` with the cause `fixtureGitFailure({ kind: "failed" }, …)` for `update-ref --no-deref`, `{unsupported source}`. The cause line shows the refusal, then git's typed line and git's output, with no remedy.
  - `add-reserved-name-at-commit`: `ReservedMarketplaceNameError` with the 07-04 sentence (upstream's, word for word), `{invalid manifest}`, D-SG-40 and MKT-01. The header keeps its D-SG-22 clone note.
  - `add-submodule-url-refused`: `fixtureGitFailure({ kind: "protocol-refused" }, …)` for `submodule update`, with `https://git.example.com/acme/tools` as the remote and git's `fatal: transport 'file' not allowed` lines, `{unsupported source}`. There is no frame and no remedy (D-SG-38, D-SG-39, D-SG-34).
- `install` (after `failure-rollback-partial`). Each state has a failed plugin row with a `cause:` line, as `failure-runtime-with-cause` has:
  - `failure-submodule-url-refused`: `fixtureGitFailure({ kind: "protocol-refused" }, …)` for `submodule update`, with `https://git.example.com/acme/helper` as the remote, `{unsupported source}`, and no remedy.
  - `failure-submodule-commit-mismatch`: `SubmoduleCommitMismatchError("vendor/toolkit", …)`, `{source missing}`.
  - `failure-submodule-unconfirmed`: `SubmoduleCheckError("blocked", "vendor/toolkit")`, `{unreadable}`, with the 07-07 sentence that names `PI_CLAUDE_MARKETPLACE_DEBUG=1`.
- Each state's prose names its decision and its reason. It also says that the command records nothing and leaves no checkout or plugin copy.
- `catalog-contract.test.ts`: `EXPECTED_STATE_COUNT` went 329, then 333, then 336. `EXPECTED_UTF8_BYTES` went 58,183, then 60,298, then 61,509. The test title names 336.

## `docs/json-output.md` is unchanged

The phase adds no reason token and no payload field. The new rows use `source missing`, `unsupported source`, `unreadable`, and `invalid manifest`, and the doc's `Reason` list already names all four. `test/architecture/json-output-docs.test.ts` passed in Task 2's verify.

## Task Commits

1. **Task 1: The catalog shows the commit-pin refusals of `marketplace add` (tracer)** - `7a2f126` (docs)
2. **Task 2: The catalog shows the submodule refusals of `install`** - `c42cef7` (docs)

**Plan metadata:** this SUMMARY commit (docs)

Tracer gate (Task 1, `end-of-phase`, automated verify only): the verify ran again on the committed tree, and all 78 catalog-uat tests passed. The plan then went on to Task 2.

## Files Created/Modified

- `docs/output-catalog.md` - the seven new states
- `test/architecture/catalog-uat/fixtures/marketplace-add.ts` - four fixtures, and the `PINNED_COMMIT` and `TAG_OBJECT_ID` constants
- `test/architecture/catalog-uat/fixtures/plugin-install.ts` - three fixtures
- `test/architecture/catalog-uat/catalog-contract.test.ts` - the state count, the byte size, and the title
- `test/architecture/catalog-uat/catalog-parser.test.ts`, `test/architecture/catalog-uat/catalog-wire.test.ts` - the same counts (see Deviation 1)

## Decisions Made

See `key-decisions` in the frontmatter.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Two more catalog-uat tests pin the counts**
- **Found during:** Task 1 (first verify run)
- **Issue:** The plan lists only `catalog-contract.test.ts`. `catalog-parser.test.ts` also asserts the example count (329), and `catalog-wire.test.ts` asserts the presented count (342) and the emitted key count (329). The plan's verify glob runs both, so they failed.
- **Fix:** The counts went 329 to 333 to 336, and 342 to 346 to 349, with the parser test's title. Each task made its own bump.
- **Files modified:** `test/architecture/catalog-uat/catalog-parser.test.ts`, `test/architecture/catalog-uat/catalog-wire.test.ts`
- **Committed in:** `7a2f126` and `c42cef7`

**2. [Interpretation] A github.com clone note in the reserved-name block**
- The prohibition says that no fixture holds a real host other than `example` hosts or `gitlab.com`, and points to the `git-failure.ts` rules. A reserved name at a commit id can only reach the sentence through an `anthropics/...` GitHub source. Such an add always prints the D-SG-22 clone note, and the 07-04 scenario and the add unit tests show it. So the block keeps the note, as the existing `github-source` state does. No `GitCommandError` fixture names a host other than `git.example.com`, and none holds a credential.

**3. [Fixture detail] The `update-ref` failure names the marketplace URL as its remote**
- `fixtureGitFailure` requires a `url`. In the product, `update-ref --no-deref` runs on the local lane and has no remote. The remedy class of `failed` is `none`, so the remote does not change the rendered line, which matches the 07-02 unit test's shape.

---

**Total deviations:** 3 (1 blocking, 2 notes). **Impact:** no locked sentence, reason token, or rendered shape changed.

## Issues Encountered

- TDD and RED evidence: the plan is `type: execute` with no `tdd` task. I ran two RED checks locally, and `cmp` confirmed each restore:
  - Task 1: I changed the `add-commit-not-contained` block's reason to `{unreadable}`. The verify gave `ℹ pass 77`, `ℹ fail 1` (the contract test).
  - Task 2: I changed the `failure-submodule-unconfirmed` block's reason to `{source missing}`. The verify gave `ℹ pass 77`, `ℹ fail 1`.
- Each catalog block was copied from the renderer's own output for its fixture, through a scratch script that calls `notify()` as the contract test does. The shapes match the add unit tests of 07-02 (the `{source missing}` and `{unsupported source}` rows) and of MKT-01 (the clone note line above the child row).

## Verification

- Task 1: `env -u GIT_CONFIG_COUNT … node --import scripts/isolated-pi-home.mjs --test "test/architecture/catalog-uat/**/*.test.ts"` gave `ℹ tests 78`, `ℹ pass 78`. It passed before the commit and again on `7a2f126`.
- Task 2: the same command with `test/architecture/json-output-docs.test.ts` added gave `ℹ tests 194`, `ℹ pass 194`.
- Plan-level: the commit hook's `npm run check:commit` ran `check:static`, `test:unpaired`, and direct coverage. The commits staged test support, so every pair ran, and the hook passed on both commits. `SKIP=npm-check pre-commit run --files …` (including mdformat and markdownlint on `docs/output-catalog.md`) was clean before each commit. I did not run the full `npm run check`, because the wave gate runs it.
- Acceptance greps (PLAN_BASE value, then final):
  - `no branch or tag of the repository holds that commit` in `docs/output-catalog.md`: 0, then 2.
  - `MarketplaceCommitRefusedError` in `marketplace-add.ts`: 0, then 3.
  - `EXPECTED_STATE_COUNT =.333;` after Task 1: 1. `EXPECTED_STATE_COUNT =.336;` after Task 2: 1.
  - `SubmoduleCheckError` in `plugin-install.ts`: 0, then 2.
  - `submodules are at the commits the repository records` in `docs/output-catalog.md`: 0, then 1.

## User Setup Required

None - no external service configuration required.

## Orchestrator actions

None. The plan asks for no `gsd-tools windows append`, and it leaves no stub, skipped test, or unrun verify.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

- T-07-31 is mitigated. Each block is rendered from a fixture that holds the product's own error class, and the contract test compares the bytes. The RED checks show that it fails on a changed block.
- T-07-SC holds. No package was added, removed, or upgraded.

## Next Phase Readiness

- 07-14 can cite these catalog states for the D-SG-36, D-SG-38, D-SG-39, and D-SG-40 rows.
- The wave gate runs `npm run check` on the tree merged with 07-12.

## Self-Check: PASSED

- Files: the six modified files exist, and this SUMMARY is written.
- Commits: `7a2f126` and `c42cef7` are ancestors of HEAD. `git rev-list --count ddbe787..HEAD` was 2 before this SUMMARY commit.

---
*Phase: 07-submodules-and-marketplace-pins*
*Completed: 2026-11-30*
