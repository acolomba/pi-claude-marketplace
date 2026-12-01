---
phase: 06-failure-message-parity
plan: 09
subsystem: docs
tags: [system-git, failure-messages, docs, output-catalog, d-sg-31, d-sg-32, d-sg-35]

requires:
  - phase: 06-failure-message-parity
    provides: "gitFailureDetails and the expanding serializeCauseChain (06-04); the add child row for every git failure (06-05); the kept auth causes on install and update rows (06-06); apply and import rows that keep a git failure's cause (06-07)"
provides:
  - "test/architecture/catalog-uat/git-failure.ts: fixtureGitFailure and connectionRefused, the GitCommandError builders the catalog fixtures share"
  - "every git failure state of docs/output-catalog.md rendered from a system git GitCommandError: typed line, remedy where its class has one, git printed:"
  - "docs/messaging-style-guide.md and docs/json-output.md describe the up to three cause entries of a git failure link and the D-SG-35 redaction"
affects: [06-11, 06-12, output catalog, JSON wire docs]

actuals:
  tokens: 11250
  tasks: 3
  commits: 3
plan_head_before: c24145fbd16168b83ff14446dae61361744ab5a2
plan_head_after: 0d272c23735ec4b61a79abb75dbdd90fbe68776c

tech-stack:
  added: []
  patterns:
    - "A catalog fixture builds its git failure with fixtureGitFailure (or connectionRefused) and the stderr system git prints, so fixture sites share no clone group"

key-files:
  created:
    - test/architecture/catalog-uat/git-failure.ts
  modified:
    - test/architecture/catalog-uat/fixtures/marketplace-add.ts
    - test/architecture/catalog-uat/fixtures/marketplace-update.ts
    - test/architecture/catalog-uat/fixtures/plugin-update.ts
    - test/architecture/catalog-uat/catalog-contract.test.ts
    - docs/output-catalog.md
    - docs/messaging-style-guide.md
    - docs/json-output.md

key-decisions:
  - "The fixture stderr is git's fatal line only, without the 'Cloning into <staging uuid>' line real clones print, so the catalog shows no random folder name"
  - "A second builder, connectionRefused(operation, url), derives git's 'Failed to connect' line from the URL, so the three refused-connection rows share one call shape"
  - "A git-source plugin update failure is an ls-remote failure, as the feature pins show; the marketplace update 404 is an ls-remote too (freshness ls-remote, UPD-11)"
  - "The add-fetched-url fixture chains the real FetchedUrlCause class under the GitCommandError, so its cause line ends with the fetched URL as the product's does"

patterns-established:
  - "fixtureGitFailure(failure, { operation, exitCode, stderr, url, gitHub? }, options?) for any catalog fixture that shows a git failure"

requirements-completed: [SG-ERR-01, SG-ERR-02]

coverage:
  - id: D1
    description: "add-authentication-required renders the typed line, the other-host HTTPS remedy naming gitlab.com, and git printed: from a system git https-auth clone failure"
    requirement: SG-ERR-01
    verification:
      - kind: unit
        ref: "test/architecture/catalog-uat/catalog-contract.test.ts#catalog contract matches all 22 fixture modules to 329 exact documented states"
        status: pass
    human_judgment: false
  - id: D2
    description: "add-fetched-url, add-host-http-error, update-host-http-error, mixed-outcomes, single-mp-mixed, bare-multi-mp, and update-host-failure render system git's lines; the update-host-failure auth row keeps its https-auth cause; no block shows an isomorphic-git message"
    requirement: SG-ERR-01
    verification:
      - kind: unit
        ref: "test/architecture/catalog-uat/catalog-contract.test.ts#catalog contract matches all 22 fixture modules to 329 exact documented states"
        status: pass
      - kind: unit
        ref: "test/architecture/catalog-uat/catalog-wire.test.ts (63 cases with the contract file, WIRE-08 included)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The catalog prose no longer says the authentication row stays bare or that apply's catalog-move row shows no cause line"
    requirement: SG-ERR-01
    verification:
      - kind: other
        ref: "grep -c 'stays bare as install' / 'still shows no cause line' docs/output-catalog.md == 0"
        status: pass
    human_judgment: true
    rationale: "Prose truth beyond the two grepped phrases is a reading judgment"
  - id: D4
    description: "The style guide and the JSON doc describe a git failure's up to three cause entries, the git-missing exception, and the D-SG-35 redaction"
    requirement: SG-ERR-02
    verification:
      - kind: unit
        ref: "test/architecture/json-output-docs.test.ts"
        status: pass
      - kind: other
        ref: "pre-commit run --files docs/messaging-style-guide.md docs/json-output.md docs/output-catalog.md (second run exit 0)"
        status: pass
    human_judgment: true
    rationale: "Plain-mode wording quality needs a reader"

duration: 35min
completed: 2026-11-28
status: complete
---

# Phase 6 Plan 09: Catalog and output docs for git failures Summary

**The output catalog's eight git failure states now render from system git `GitCommandError` fixtures (typed line, class remedy, `git printed:`), and the style guide and JSON doc describe a git failure's three cause entries and their redaction.**

PLAN_BASE: `c24145fbd16168b83ff14446dae61361744ab5a2`

## Performance

- **Duration:** about 35 min
- **Completed:** 2026-11-28T23:18Z
- **Tasks:** 3
- **Files modified:** 8 (1 created)

## Accomplishments

- New test support module `test/architecture/catalog-uat/git-failure.ts` with `fixtureGitFailure` (failure, operation, exit code, stderr, URL; `gitHub` from `gitHubAddressOf` unless passed) and `connectionRefused(operation, url)`.
- Catalog states rewritten from their fixtures (block text copied from the contract test's output):
  - `add-authentication-required`: `https-auth` / `no-credential` `clone --depth`, exit 128, `fatal: could not read Username for 'https://gitlab.com': terminal prompts disabled`; shows the gitlab.com HTTPS remedy.
  - `add-fetched-url`: `repository-not-found` (404) `clone --depth` against the mirror, with `FetchedUrlCause` as its next link; no remedy (D-SG-34).
  - `add-host-http-error` (ADD-10): keeps its `503 on <url>` frame over a `network` (503) `clone --depth`.
  - `update-host-http-error` (UPD-11): keeps its `404 on <url>` frame over a `repository-not-found` `ls-remote`.
  - `mixed-outcomes` (marketplace update), `single-mp-mixed` and `bare-multi-mp` (plugin update, the shared `OFFICIAL_MIXED_BLOCK`): the `delta` row is a refused `ls-remote` connection.
  - `update-host-failure`: `alpha` is a refused `ls-remote` connection; `beta`'s authentication row gains its `https-auth` `ls-remote` cause with the HTTPS remedy for `git.example.com`.
- Catalog prose: the update paragraph says every row keeps its cause line, the authentication row included, and what a git cause line holds; `apply`'s catalog-move row shows the cause line of a git failure (06-07); the add-fetched-url, ADD-10, UPD-11, and single-mp-mixed paragraphs describe the git entries instead of "the transport's own message" or the errno codes; the isomorphic-git `HttpError` sentence and the "byte-unchanged" bare-header claim for the unset base override are gone.
- `docs/messaging-style-guide.md`: the `authentication required` paragraph names the typed line, the HTTPS remedy, and git's output for every host, and drops the `PROV-04` provider wording; new bullet **Git failure cause entries** (order, 500-character tail, empty output, `git-missing`, D-SG-35, every surface).
- `docs/json-output.md`: the `causeChain` meaning names the redaction (D-SG-35) and the up to three entries of a git command failure.

## Task Commits

1. **Task 1: authentication-required add from fixture to block** - `3996431` (docs)
2. **Task 2: the other git failure states and the prose** - `d8781cd` (docs)
3. **Task 3: style guide and JSON doc** - `0d272c2` (docs)

## Files Created/Modified

- `test/architecture/catalog-uat/git-failure.ts` - the two fixture builders
- `test/architecture/catalog-uat/fixtures/marketplace-add.ts` - three add failure fixtures and their comments
- `test/architecture/catalog-uat/fixtures/marketplace-update.ts` - `mixed-outcomes` and `update-host-http-error`
- `test/architecture/catalog-uat/fixtures/plugin-update.ts` - `OFFICIAL_MIXED_BLOCK` and `update-host-failure`
- `test/architecture/catalog-uat/catalog-contract.test.ts` - `EXPECTED_UTF8_BYTES` 55,943 -> 58,183 (outside `files_modified`, see Deviations)
- `docs/output-catalog.md` - eight blocks and their prose
- `docs/messaging-style-guide.md` - one paragraph, one bullet
- `docs/json-output.md` - one row

## Decisions Made

See `key-decisions` in the frontmatter. The enable re-clone reason (06-10) is not pinned by any block this plan touched.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The contract test pins the catalog's total block bytes**

- **Found during:** Task 1
- **Issue:** `catalog-contract.test.ts` asserts `EXPECTED_UTF8_BYTES` (the summed UTF-8 size of every catalog block). Any block change fails it, and the file is not in the plan's `files_modified`.
- **Fix:** Updated the constant to the measured sum after each task's blocks: 56,475 (Task 1), then 58,183 (Task 2). Task 3 changed prose only.
- **Files modified:** `test/architecture/catalog-uat/catalog-contract.test.ts`
- **Verification:** the plan's catalog test runs pass (78 tests with the parser file).
- **Committed in:** `3996431`, `d8781cd`. No parallel plan (06-08, 06-10) lists this file.

**2. [Rule 1 - Bug] Two prose sentences in rewritten states were untrue**

- **Found during:** Task 2
- **Issue:** The add-fetched-url state said that with the base override unset the failure renders as the bare reason-brace header, "byte-unchanged"; since 06-05 every git failure takes the child row. The ADD-10 and UPD-11 states said connection failures meant "the network errno codes" and that "the transport's own message follows".
- **Fix:** Reworded them to what the product prints now (child row with no `fetched` entry; git got no HTTP answer; system git's typed line and `git printed:` follow).
- **Files modified:** `docs/output-catalog.md`
- **Committed in:** `d8781cd`

---

**Total deviations:** 2 auto-fixed (1 blocking, 1 bug). **Impact on plan:** one file outside `files_modified` (a constant only); no scope change.

## Issues Encountered

None.

## Verification

- Task verifies: `catalog-contract.test.ts` + `catalog-wire.test.ts` (63 pass), plus `catalog-parser.test.ts` (78 pass); `pre-commit run --files docs/messaging-style-guide.md docs/json-output.md docs/output-catalog.md` second run exit 0; `test/architecture/json-output-docs.test.ts` 116 pass.
- Acceptance greps: `HTTP Error: 401 Unauthorized` 0, `HTTPS authentication with gitlab.com failed` 1, `isomorphic-git` 0, `HTTP Error: ` 0, `ECONNREFUSED` 0 (doc) and 0 (three fixtures), `stays bare as install` 0, `still shows no cause line` 0, `git printed` 2 (style guide) and 1 (JSON doc), `D-SG-35` 1 (style guide).
- Plan verification: `npm run --silent check:static` passed (typecheck, lint, lint:workflows, fallow, format:check, test:corresponding, check:features); `npm run --silent test:unpaired` exit 0. The commit hook's `npm run check:commit` passed on the Task 1 and Task 2 commits.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. The fixtures use `gitlab.com`, `git.example.com`, and `mirror.example` with no userinfo or token (T-06-25); no package was added (T-06-SC).

## Orchestrator actions

None. The plan asks for no `gsd-tools windows append`.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

The catalog and output docs match the messages 06-01 to 06-07 ship. The wave gate's `npm run check` on the merged tree is still to run.

## Self-Check: PASSED

- FOUND: `test/architecture/catalog-uat/git-failure.ts`
- FOUND: commits `3996431`, `d8781cd`, `0d272c2` on this branch

---

*Phase: 06-failure-message-parity*
*Completed: 2026-11-28*
