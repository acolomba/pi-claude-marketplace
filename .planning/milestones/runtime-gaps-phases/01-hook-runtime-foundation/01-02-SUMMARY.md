---
phase: 01-hook-runtime-foundation
plan: 02
subsystem: hooks
status: complete
tags: [hooks, handler-types, schema, cucumber, evidence]
requires: []
provides:
  - "domain/components/hooks/handler-types.ts: ClaudeHandlerType and classifyHandler over the closed (event, type) table (HTYP-01, D-RG1-02)"
  - "MismatchedHook and HooksPartition.mismatched; mismatched on the ok arm of parseHooksConfig"
  - "Per-type required fields in HOOK_HANDLER_SCHEMA (allOf of five if/then pairs)"
  - "features/hook/handler-types.feature with two info scenarios"
  - "docs/research/claude-hook-handler-types.md"
affects: [01-03, 01-04, 01-05, 01-08, 01-09]
tech-stack:
  added: []
  patterns:
    - "A total Record<BucketAEvent, readonly ClaudeHandlerType[]> is the compile-time proof that every admitted event has a row"
    - "The partition asks classifyHandler and sends each handler to exactly one of supported, dropped, or mismatched"
key-files:
  created:
    - extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts
    - test/domain/components/hooks/handler-types.test.ts
    - features/hook/handler-types.feature
    - docs/research/claude-hook-handler-types.md
  modified:
    - extensions/pi-claude-marketplace/domain/components/hooks/partition.ts
    - test/domain/components/hooks/partition.test.ts
    - extensions/pi-claude-marketplace/domain/components/hooks.ts
    - test/domain/components/hooks.test.ts
    - test/architecture/hooks-foundation.test.ts
    - extensions/pi-claude-marketplace/domain/components/hooks/schema.ts
    - test/domain/components/hooks/schema.test.ts
key-decisions:
  - "A type-mismatch handler goes to the partition's mismatched list, so the staged hooks value and the dropped list both leave it out (HTYP-01, D-RG1-02)"
  - "A handler type outside Claude Code's five stays a dropped handler with {unsupported hooks} (flagged assumption, maintainer review)"
  - "mcp_tool on SessionStart is not yet, not a type mismatch"
requirements-completed: [HTYP-01]
duration: 18 min
completed: 2026-12-14
estimate:
  tokens: 80000
  tasks: 3
actuals:
  tokens: 10600
  tasks: 3
  commits: 4
plan_head_before: 865678bdb82e216b18ec9e7523d75a7d8efb172a
plan_head_after: 836126d17d07de24040559a7d877bb62a98346e7
coverage:
  - deliverable: "The closed (event, type) table and classifyHandler"
    human_judgment: false
    verification:
      - kind: unit
        ref: "test/domain/components/hooks/handler-types.test.ts#HTYP-01: classifies every Claude Code handler type on every admitted event"
        status: pass
      - kind: command
        ref: "npm run test:coverage:direct -- test/domain/components/hooks/handler-types.test.ts"
        status: pass
  - deliverable: "Three-list partition and mismatched on the parseHooksConfig result"
    human_judgment: false
    verification:
      - kind: unit
        ref: "test/domain/components/hooks/partition.test.ts#HTYP-01: puts each handler of a group in exactly one of the three lists"
        status: pass
      - kind: unit
        ref: "test/domain/components/hooks.test.ts#HTYP-01: parseHooksConfig returns a prompt hook on SessionStart as mismatched and leaves it out of the value"
        status: pass
      - kind: command
        ref: "npm run test:coverage:direct -- test/domain/components/hooks/partition.test.ts"
        status: pass
      - kind: command
        ref: "npm run fallow"
        status: pass
  - deliverable: "Info names a mismatch-only plugin available"
    human_judgment: false
    verification:
      - kind: cucumber
        ref: "features/hook/handler-types.feature#Info on a plugin whose only hook is a prompt hook on SessionStart names it available"
        status: pass
  - deliverable: "Per-type required fields make a malformed hooks file and an unavailable plugin"
    human_judgment: false
    verification:
      - kind: unit
        ref: "test/domain/components/hooks/schema.test.ts"
        status: pass
      - kind: command
        ref: "npm run test:coverage:direct -- test/domain/components/hooks/schema.test.ts"
        status: pass
      - kind: command
        ref: "npm run test:unpaired"
        status: pass
      - kind: cucumber
        ref: "features/hook/handler-types.feature#Info on a plugin whose prompt hook has no prompt names it unavailable"
        status: pass
  - deliverable: "Evidence file for the table, timeouts, and required fields"
    human_judgment: true
    rationale: "Prose accuracy against the upstream document and binary strings is a reading judgment; the verify greps only check that key strings are present"
---

# Phase 1 Plan 02: Hook Handler Types Summary

One closed (event, type) table, read through `classifyHandler`, now decides each hook handler's result: runs, not yet (dropped, `{unsupported hooks}`), or type mismatch (left out of the staged hooks and no longer a reason for `--partial`). The hook schema requires each known type's fields, and a research file pins the upstream evidence from Claude Code 2.1.346.

## Performance

- Start: 2026-12-14T17:36:12Z
- End: 2026-12-14T17:54:36Z
- Duration: 18 min
- Tasks: 3
- Files: 11 (4 created, 7 modified)

## Accomplishments

- `handler-types.ts` exports only `ClaudeHandlerType` and `classifyHandler`. The type tuple, the event table, and `RUNNABLE_HANDLER_TYPES` stay private. A missing admitted event in `EVENT_HANDLER_TYPES` is a compile error.
- `partitionHooks` returns `{ supported, dropped, mismatched }`. The matcher check still runs first, so a group with a bad matcher stays one group drop.
- `parseHooksConfig` returns `mismatched` on its ok arm. `value` leaves mismatched handlers out, so install stages none of them.
- `HOOK_HANDLER_SCHEMA` holds an `allOf` of five `if`/`then` pairs: `command`, `url` for `http`, `server` and `tool` for `mcp_tool`, `prompt` for `prompt` and `agent`. An unknown type still needs only `type`.
- `features/hook/handler-types.feature` holds two info scenarios. Both fail without their change: the first read `partially-available` with `unsupported hooks`, the second read `partially-available`.
- `docs/research/claude-hook-handler-types.md` records the table, the three results, the timeouts, the required fields, the binary strings for an unknown type, the `mcp_tool` on `SessionStart` choice, and the `command` dedupe key.

## Task Commits

1. Task 1 (tracer): `a54b8d02` feat(hooks): classify hook handlers by the event and type table
2. Task 2 RED: `e5ce66d7` test(hooks): add failing info scenario for a prompt hook with no prompt
3. Task 2 GREEN: `2c7079d3` feat(hooks): require the fields of each known hook handler type
4. Task 3: `836126d1` docs(hooks): record the evidence for the hook handler type table

## Verification

Each `<verify>` command of the plan was run and passed:

- Task 1: the four owner test files (`node --import ... --test`), `npm run test:coverage:direct` for `handler-types.test.ts` and for `partition.test.ts`, `npm run check:features`, the four grep checks, `npm run fallow` (exit 0), and the adapter scenario "Info on a plugin whose only hook is a prompt hook on SessionStart names it available". The tracer gate re-ran the whole verify before Task 2. The scenario was also run with `partition.ts` reverted to HEAD: it failed on `plugin status` and `plugin reasons`.
- Task 2: `schema.test.ts` and `hooks.test.ts`, `npm run test:coverage:direct` for `schema.test.ts`, `npm run test:unpaired` (exit 0), the two grep checks, and the adapter scenario "Info on a plugin whose prompt hook has no prompt names it unavailable".
- Task 3: the four checks on `docs/research/claude-hook-handler-types.md`.
- Plan level: the five owner test files together (110 tests pass), `npm run check:features`, and both scenarios of `features/hook/handler-types.feature` under the adapter profile.
- The fixture grep of Task 2 found no hooks fixture that the validator reads with a known non-`command` type outside `test/domain/components/hooks/`. The hits are MCP server configs, Pi RPC `prompt` requests, and `spawn-helpers.test.ts` line 436, which never reaches the validator. No fixture needed a repair.

## TDD Gate Compliance

Task 2 carried `tdd="true"`.

- RED: six new rejection rows in `schema.test.ts` failed on their `assert.strictEqual(accepted, false)` assertion, and every other row passed. The record `.gsd/tdd-evidence/01-02/red.json` (TAP report, git-ignored) returned `RED_EVIDENCE_OK` for the target test "rejects a prompt handler without a prompt (HTYP-01)". Semantic assessment: the failures are the planned assertions, with no load, syntax, or fixture fault. The unavailable scenario also failed before the change (`partially-available`).
- GREEN: `2c7079d3` makes all 57 cases of `schema.test.ts` and `hooks.test.ts` pass, and both scenarios pass.
- REFACTOR: none needed.
- The RED commit `e5ce66d7` holds only the failing scenario. The failing schema cases went into the GREEN commit, because the commit hook runs the tests of a staged source-test pair and a failing test blocks the commit (`--no-verify` is not allowed). The commit scopes name no plan id, per the project's commit rules, so a scope-based gate check does not find `test(01-02)` or `feat(01-02)`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Stale parser comment after the schema change**
- Found during: Task 2
- Issue: the header of `domain/components/hooks.ts` said the schema's only conditional gate is the `command` field of a `command` handler.
- Fix: the comment now names the required field of each known type (HTYP-01).
- Files modified: `extensions/pi-claude-marketplace/domain/components/hooks.ts` (a file of Task 1, committed with Task 2)
- Commit: `2c7079d3`

**2. [Rule 3 - Blocking] RED split across two commits**
- Found during: Task 2
- Issue: a commit that stages the failing `schema.test.ts` fails the pre-commit hook, and the project forbids `--no-verify`.
- Fix: the RED commit holds the failing scenario. The failing unit cases were run, recorded, and committed with the implementation.
- Commits: `e5ce66d7`, `2c7079d3`

**3. [Rule 1 - Test data] Scenario tables took `plugin reasons` and `plugin components hooks` from a run**
- Found during: Tasks 1 and 2
- Issue: the plan said "no `plugin reasons` row" for the available plugin. Info prints the field with an empty value, and the house form for an available plugin is a `plugin reasons` row with an empty cell (`features/hook/configuration.feature`).
- Fix: both scenarios state `plugin reasons` (empty, or `unsupported hooks`) and the `plugin components hooks` value from the run.
- Commits: `a54b8d02`, `2c7079d3`

**Total deviations:** 3 auto-fixed (1 comment bug, 1 blocking hook rule, 1 test data). **Impact:** none on behavior. Every file touched is a file the plan names.

## Questionable decisions

1. **Cast in the partition.** `classifyHandler` returns one of four strings and does not narrow `handler.type`. The partition writes `handler.type as ClaudeHandlerType` on the type-mismatch arm, with a comment that the classifier answers type-mismatch only for one of Claude Code's types. The other option was a fifth export (a guard) or a richer return value, which the plan's export rule forbids.
2. **The lenient hooks summary in info.** For a plugin whose only hook is a mismatch, info shows `plugin components hooks` as `[{"kind":"lenient","event":"SessionStart","supported":true}]`. The plan asked to pin what the info reader gives today. `supported: true` reads oddly for a hook that never runs. 01-04 and 01-08 add the reason and the info note. The other option was to change the info reader here, which is outside this plan's files.
3. **`plugin reasons` row.** The plan said the available scenario has "no `plugin reasons` row". I kept the row with an empty value, as the other available info scenarios do. A table without the row fails, because the result step compares every field.
4. **The unknown-type choice.** A handler of a type outside Claude Code's five stays dropped with `{unsupported hooks}`, as the plan and CONTEXT say. Claude Code 2.1.346 appears to skip such an entry with a warning (medium evidence). The evidence file says so, and the maintainer reviews it in `tmp/runtime-gaps-questionable-decisions.md`.
5. **RED commit shape.** See TDD Gate Compliance: the failing unit cases could not be committed alone under the hook rules.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

Ready for 01-03 (the `hook type mismatch` reason). 01-04 can read `parseHooksConfig(...).mismatched` and `MismatchedHook` from `domain/components/hooks/partition.ts`.

## Self-Check: PASSED

- All four created files exist on disk.
- Commits `a54b8d02`, `e5ce66d7`, `2c7079d3`, and `836126d1` are ancestors of HEAD.
