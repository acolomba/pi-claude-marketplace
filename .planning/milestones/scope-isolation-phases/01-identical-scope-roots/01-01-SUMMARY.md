---
phase: 01-identical-scope-roots
plan: 01
subsystem: notifications
tags: [notification-vocabulary, wire-schema, output-catalog, json-output, scope-roots]

requires: []
provides:
  - "raw kind scope-roots-refused (error, command outcome) with field relation: shared | uncertain"
  - "raw kind scope-roots-shared (warning, no fixed origin, never an outcome) with the same relation field"
  - "types ScopeRootsOverlap, ScopeRootsRefusedSurface, ScopeRootsSharedSurface"
  - "helpers notifyScopeRootsRefused and notifyScopeRootsShared in shared/notification-dispatch.ts"
  - "exported text builder scopeRootsSharedText in shared/notification-grammar.ts"
  - "catalog sections ## scope-roots-shared and ## scope-roots-refused with SCOPE_ROOTS_FIXTURES"
  - ".fallowrc.json ignoreExports bridge for the three waiting exports"
affects: [01-02 edge gate, 01-03 read handlers and LLM tools, 01-05 load, 01-06 reset]

actuals:
  tokens: 9141
  tasks: 2
  commits: 2
plan_head_before: 1b26c3053a1ac146c6717d082a1a51f57f3f0461
plan_head_after: ef71195a692930d3b119266482e33d45e971af6f

tech-stack:
  added: []
  patterns:
    - "A raw kind with a closed one-field payload passes through resolve unchanged and words its text in grammar only"
    - "A kind with no fixed origin joins RawSurface directly, as DiagnosticSurface does"

key-files:
  created:
    - test/architecture/catalog-uat/fixtures/scope-roots.ts
  modified:
    - extensions/pi-claude-marketplace/shared/notification-types.ts
    - extensions/pi-claude-marketplace/shared/notification-resolve.ts
    - extensions/pi-claude-marketplace/shared/notification-grammar.ts
    - extensions/pi-claude-marketplace/shared/notification-json.ts
    - extensions/pi-claude-marketplace/shared/notification-wire.ts
    - extensions/pi-claude-marketplace/shared/notification-dispatch.ts
    - schema/claude-plugin.schema.json
    - docs/json-output.md
    - docs/output-catalog.md
    - .fallowrc.json
    - test/shared/notification-types.test.ts
    - test/shared/notification-resolve.test.ts
    - test/shared/notification-grammar.test.ts
    - test/shared/notification-json.test.ts
    - test/shared/notification-wire.test.ts
    - test/shared/notification-dispatch.test.ts
    - test/architecture/catalog-uat/catalog-wire.test.ts
    - test/architecture/catalog-uat/catalog-parser.ts
    - test/architecture/catalog-uat/catalog-parser.test.ts
    - test/architecture/catalog-uat/catalog-contract.test.ts
    - test/architecture/catalog-uat/fixture-maps.ts
    - test/architecture/json-output-docs.test.ts
    - test/architecture/wire-schema.test.ts

key-decisions:
  - "formatRawSurface routes both scope-roots kinds through one `\"relation\" in surface` guard before its switch, because a second case label raised its cyclomatic complexity to 21, over fallow's limit of 20; a `default` arm was rejected because ESLint's switch-exhaustiveness-check does not count `default` as exhaustive"
  - "The two wire members share one SCOPE_ROOTS_RELATION union; both are appended after state-generation-refused (anyOf 25 and 26), so existing member indexes stay put"
  - "The catalog origin of the scope-roots-shared section is the command `plugin list`, and of scope-roots-refused the command `plugin install`"

patterns-established:
  - "ignoreExports per-file entries bridge waiting exports; the consumer plan removes each entry"

requirements-completed: [ISO-01, ISO-03]

coverage:
  - id: D1
    description: "scope-roots-refused is an error command outcome with the exact shared and uncertain refusal texts, in types, resolve, grammar, JSON, wire, dispatch, schema, and json-output docs"
    requirement: ISO-03
    verification:
      - kind: unit
        ref: "test/shared/notification-dispatch.test.ts#ISO-03: an uncertain scope-roots refusal is the command's outcome in json and carries only its relation"
        status: pass
      - kind: unit
        ref: "test/shared/notification-grammar.test.ts#formatRawSurface says it could not tell whether the folders are one in an uncertain scope-roots refusal (ISO-03)"
        status: pass
      - kind: unit
        ref: "test/shared/notification-wire.test.ts#ISO-03: rejects a scope-roots-refused payload with a third relation"
        status: pass
      - kind: other
        ref: "test/architecture/json-output-docs.test.ts#the preparation recognizes the scope-roots-refused outcome kind"
        status: pass
    human_judgment: false
  - id: D2
    description: "scope-roots-shared is a warning with no fixed origin that never counts as an outcome; scopeRootsSharedText is its one text builder; a command sends it before its own outcome"
    requirement: ISO-01
    verification:
      - kind: unit
        ref: "test/shared/notification-dispatch.test.ts#ISO-01: a scope-roots warning goes out before the command's cascade, which is the outcome in json"
        status: pass
      - kind: unit
        ref: "test/shared/notification-dispatch.test.ts#ISO-01: notifyScopeRootsShared appends one load-origin entry in json"
        status: pass
      - kind: unit
        ref: "test/shared/notification-grammar.test.ts#scopeRootsSharedText words the shared relation with the way out and no path (ISO-01)"
        status: pass
      - kind: other
        ref: "test/architecture/json-output-docs.test.ts#command-exit-status rejects scope-roots-shared only without a command outcome"
        status: pass
    human_judgment: false
  - id: D3
    description: "Output catalog sections for both kinds, byte-pinned against the dispatch helpers"
    requirement: ISO-01
    verification:
      - kind: other
        ref: "test/architecture/catalog-uat/catalog-contract.test.ts"
        status: pass
      - kind: other
        ref: "test/architecture/catalog-uat/catalog-wire.test.ts#WIRE-02: the retained inventory and separate command error cover every kind"
        status: pass
    human_judgment: false
  - id: D4
    description: "Catalog prose and json-output prose read plainly and match the CONTEXT wording rules"
    verification: []
    human_judgment: true
    rationale: "No test reads the prose paragraphs or the number words (eighteen, twenty-eight); a reader must judge them"

duration: 34min
completed: 2026-12-18
status: complete
---

# Phase 1 Plan 01: Scope-roots notification vocabulary Summary

**Two path-free notification kinds for identical scope roots: the `scope-roots-refused` error outcome and the `scope-roots-shared` warning, each wired through types, resolve, grammar, JSON, wire schema, dispatch helpers, docs, and byte-pinned output-catalog sections.**

## Performance

- **Duration:** 34 min of work, plus about 20 min for the final `npm run check`
- **Started:** 2026-12-18T15:20:42Z
- **Completed:** 2026-12-18T16:20Z
- **Tasks:** 2
- **Files modified:** 24 (1 created)

## Accomplishments

- `scope-roots-refused` (severity `error`) joins the command-outcome group of `isRawOutcome`, so a refused command in json mode never reads `No command outcome received`. Its texts match the must_haves sentences for `shared` and `uncertain`.
- `scope-roots-shared` (severity `warning`) joins `RawSurface` directly and the non-outcome group. `notifyScopeRootsShared` records it as a non-outcome entry in a command run and as a load entry in a load run. A dispatch test shows the warning followed by a cascade, with the cascade as the outcome.
- `scopeRootsSharedText(relation)` is the one exported builder of the warning text. Both texts share one module-private way-out constant, so the warning and the refusal give the same instruction.
- The wire union gains two members (anyOf 25 and 26, before `internal-error`). The schema was regenerated, and `schemaVersion` stays 1.
- `docs/json-output.md` has the two kind sections, both jq outcome lists name `scope-roots-refused`, and the counts read eighteen outcome kinds and twenty-eight kind sections. `docs/output-catalog.md` has `## scope-roots-shared` and `## scope-roots-refused` with `shared` and `uncertain` states, driven byte for byte by `SCOPE_ROOTS_FIXTURES`.

## Task Commits

1. **Task 1: The refusal kind, from its type to the wire and the JSON docs** - `ed694943` (feat)
2. **Task 2: The shared-store warning kind, its shared text, and both output-catalog sections** - `ef71195a` (feat)

## Files Created/Modified

- `extensions/pi-claude-marketplace/shared/notification-types.ts` - `ScopeRootsOverlap`, `ScopeRootsRefusedSurface`, `ScopeRootsSharedSurface`
- `extensions/pi-claude-marketplace/shared/notification-resolve.ts` - severities and pass-through arms
- `extensions/pi-claude-marketplace/shared/notification-grammar.ts` - way-out constant, refusal text, exported `scopeRootsSharedText`, relation guard in `formatRawSurface`
- `extensions/pi-claude-marketplace/shared/notification-json.ts` - JSON arm `{ relation }`
- `extensions/pi-claude-marketplace/shared/notification-wire.ts` - `SCOPE_ROOTS_RELATION` and the two payload members
- `extensions/pi-claude-marketplace/shared/notification-dispatch.ts` - outcome classification and the two helpers
- `test/architecture/catalog-uat/fixtures/scope-roots.ts` - `SCOPE_ROOTS_FIXTURES` (new)
- `schema/claude-plugin.schema.json`, `docs/json-output.md`, `docs/output-catalog.md`, `.fallowrc.json`, and the listed tests

## Decisions Made

- The relation guard in `formatRawSurface` (see key-decisions) keeps the function at fallow's cyclomatic limit of 20 and keeps the switch exhaustive under ESLint.
- Wire members are appended, not interleaved, so earlier `anyOf` indexes in `notification-wire.test.ts` stay valid.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] fallow health failed on `formatRawSurface` after the second scope-roots arm**
- **Found during:** Task 2
- **Issue:** A separate case label for `scope-roots-shared` raised the cyclomatic complexity of `formatRawSurface` to 21, over `maxCyclomatic: 20`. Merging the two labels into one arm did not help, because every case label counts. A `default` arm that called a helper failed ESLint's `switch-exhaustiveness-check`.
- **Fix:** A `"relation" in surface` guard before the switch sends both scope-roots kinds to a private `scopeRootsSurfaceText`, which chooses the warning or the refusal text by kind. Only the two scope-roots kinds carry `relation`, so the remaining switch stays exhaustive.
- **Files modified:** `extensions/pi-claude-marketplace/shared/notification-grammar.ts`
- **Verification:** `npm run fallow` exit 0, ESLint clean, grammar direct coverage 100%
- **Committed in:** `ef71195a`

**2. [Rule 3 - Blocking] Catalog counts the plan did not list**
- **Found during:** Task 2
- **Issue:** The plan named `PRESENTED.length` and the four `catalog-contract.test.ts` constants. Three more hard-coded counts also had to change. In `catalog-parser.test.ts`, the example count went from 362 to 366 and the section count from 26 to 28. In `catalog-wire.test.ts`, the JOUT-01 emitted-key count went from 362 to 366. The wire-schema member count went from 26 to 28, which the plan implied but did not state.
- **Fix:** Set each one from the run: `EXPECTED_MODULE_COUNT = 26`, `EXPECTED_SECTION_COUNT = 28`, `EXPECTED_STATE_COUNT = 366`, `EXPECTED_UTF8_BYTES = 69_634`. `PRESENTED.length` went from 376 to 377 (Task 1) and then to 382 (Task 2).
- **Files modified:** the catalog-uat tests and `test/architecture/wire-schema.test.ts`
- **Committed in:** `ed694943`, `ef71195a`

---

**Total deviations:** 2 auto-fixed (both Rule 3). **Impact:** Neither changes behavior. The guard only changes how the arms are dispatched, and the count updates follow from the new sections.

## Issues Encountered

- `test/architecture/json-output-docs.test.ts` does not check the number words ("eighteen", "twenty-eight"). The words were updated by hand and are listed under coverage D4 for a reader to check.

## Fallow markers

- `.fallowrc.json` `ignoreExports`:
  - `extensions/pi-claude-marketplace/shared/notification-dispatch.ts`: `notifyScopeRootsRefused`, `notifyScopeRootsShared`. Plan 01-02 removes this entry when it adds the edge gate consumer.
  - `extensions/pi-claude-marketplace/shared/notification-grammar.ts`: `scopeRootsSharedText`. Plan 01-03 removes this entry when the read handlers and the LLM tools use it.
- No `fallow-ignore` source marker was added.

## Verification

- Task 1 and Task 2 `<verify>` commands: all listed tests passed (1185 at the end), `npm run typecheck` passed, `npm run fallow` passed, and direct coverage passed for all six notification modules.
- `npm run schema:generate` leaves `schema/claude-plugin.schema.json` unchanged after the last commit.
- Final `npm run check` on HEAD `ef71195a`: exit 0. This covered static checks, unpaired tests, integration tests, both cucumber profiles (adapter: 2658 scenarios passed; builtin: 249 scenarios passed), and direct coverage for all pairs.
- Every acceptance criterion of both tasks holds. For example, `grep -c PI_CODING_AGENT_DIR docs/output-catalog.md` returns 6 and `grep -c '"scope-roots-refused"' docs/json-output.md` returns 2.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-01-01 is mitigated: both kinds carry only the closed `relation` field, type and wire tests reject a path field, and the grammar tests pin the exact bytes. T-01-02 is mitigated: dispatch tests and the docs' jq lists show the refusal as an outcome and the warning as a non-outcome.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

Ready for 01-02 (the edge gate), which consumes `notifyScopeRootsRefused` and removes the dispatch `ignoreExports` entry.

## Self-Check: PASSED

- FOUND: test/architecture/catalog-uat/fixtures/scope-roots.ts
- FOUND: extensions/pi-claude-marketplace/shared/notification-dispatch.ts
- FOUND: schema/claude-plugin.schema.json
- FOUND: ed694943
- FOUND: ef71195a
