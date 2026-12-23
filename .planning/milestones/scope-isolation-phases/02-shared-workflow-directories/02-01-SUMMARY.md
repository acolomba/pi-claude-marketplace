---
phase: 02-shared-workflow-directories
plan: 01
subsystem: notifications
tags: [decision-record, reason-vocabulary, wire-schema, docs]

requires: []
provides:
  - "D-SI-02 decision row after D-SI-01, with the amended Containment (NFR-10) and Scope model constraints and their AGENTS.md mirror"
  - "Reason members `workflow folder shared`, `workflow name taken`, `workflow kept` after `git missing`"
  - "Regenerated wire schema and updated docs/json-output.md and docs/output-catalog.md"
affects: [02-02, 02-04, 02-05, 02-06, 02-07, 02-08, 02-11, 02-12, 02-13, 02-15, 02-16]

actuals:
  tokens: 24300
  tasks: 2
  commits: 2
plan_head_before: edc3bc9561cb160ef4ad91129325b57da0d23490
plan_head_after: 2df6b02de922bf408289ded78720b55bcccdb46d

tech-stack:
  added: []
  patterns: []

key-files:
  created: []
  modified:
    - .planning/PROJECT.md
    - AGENTS.md
    - extensions/pi-claude-marketplace/shared/notification-types.ts
    - extensions/pi-claude-marketplace/shared/notify-reasons.ts
    - extensions/pi-claude-marketplace/shared/notification-wire.ts
    - schema/claude-plugin.schema.json
    - docs/json-output.md
    - docs/output-catalog.md
    - test/shared/notification-types.test.ts
    - test/shared/notify-reasons.test.ts
    - test/shared/notification-wire.test.ts
    - test/architecture/compat-01-no-expansion.test.ts
    - test/architecture/notify-closed-set-locks.test.ts

key-decisions:
  - "D-SI-02 recorded (Locked): when the two scopes' saved workflow folders are one folder, a project command that would place a workflow there is refused, and neither scope replaces or removes a workflow the other scope's records claim"
  - "`workflow folder shared` and `workflow name taken` live in FailureReason; `workflow kept` is a command-private reason of the removal verbs"

requirements-completed: [WISO-01, WISO-02, WISO-04, WISO-05]

duration: 26min
completed: 2026-12-18
status: complete
---

# Phase 2 Plan 01: D-SI-02 record and the shared workflow folder reasons Summary

**D-SI-02 now sits in Key Decisions with the two constraints it amends, mirrored in AGENTS.md. The reasons `workflow folder shared`, `workflow name taken`, and `workflow kept` now run from the closed union through the wire, the schema, and both docs.**

## Performance

- **Duration:** 26 min
- **Started:** 2026-12-19T02:15:59Z
- **Tasks:** 2
- **Files modified:** 13

## Accomplishments

- D-SI-02 row added after D-SI-01 in D-SI-01's format. It records the policy, the ownership rules (only enabled records own a name; link(2) with a rename fallback; a rollback removes only the same file; unreadable other scope fails closed; an update or reinstall of a doubly claimed name is refused whole; the load warning follows `projectScopeLoads`, unlike research assumption A6), what the user sees, the way out (`--scope user`, or start Pi from the project's own folder), and that earlier placements are never moved. The rationale gives the parity facts, the Pi capability gap, the engine's string comparison of paths, why redirecting to `projects/<key>/saved` was not chosen (it stays a deferred idea, not a commitment), and why `PI_CODING_AGENT_DIR` is not the advice.
- Containment label is now `amended by D-SG-03, D-NBC-08, and D-SI-02`, and the project workflow folder clause carries the refusal. Scope model gains one D-SI-02 sentence. A new footer was added. `diff` shows AGENTS.md's two lines are identical to PROJECT.md's.
- The three tokens were appended to `Reason` after `git missing`. The two refusals went into `FailureReason`, and `workflow kept` went into `CommandPrivateReason` next to `data kept`. They were added to the wire reason map and the schema was regenerated. They were also added to the `Reason` list in `docs/json-output.md`, and `docs/output-catalog.md` now admits them: the reasons glossary paragraph, the `(failed)`, `(uninstalled)`, and `(disabled)` rows. The `(uninstalled)` row now names every token it can carry, in order, with `{workflow kept}` last and no count.

## Task Commits

1. **Task 1: D-SI-02 record** - `7e3a1086` (docs). This is the D-SI-02 record commit, and it lands before the token commit.
2. **Task 2: three reason tokens** - `2df6b02d` (feat; RED and GREEN in one commit, as the plan asks)

## TDD Gate Compliance

- RED (tests changed first, source untouched): `node --test` gave 118 tests, 4 failed: `COMPAT-01: the reason vocabulary holds exactly its inherited members, in order` and `D-SI-02: accepts the {workflow folder shared, workflow name taken, workflow kept} reason`. `tsc --noEmit` gave 5 errors: the IsExact proofs in compat-01 and notification-types, the `Record<Reason, true>` enrollment in notify-closed-set-locks, and the two `satisfies FailureReason` lines in notify-reasons.
- GREEN: after the source change, the plan's eight test files passed (341/341). `npm run typecheck`, `npm run fallow`, and direct coverage of the three shared pairs all exited 0.

## Pinned test values changed

- `test/architecture/notify-closed-set-locks.test.ts`: Reason count 82 -> 85 (the test title and the assertion), plus three enrollment keys.
- `test/architecture/compat-01-no-expansion.test.ts`: `EXPECTED_REASONS` gained the three members at the tail, each with a D-SI-02 comment.
- `test/shared/notification-types.test.ts`: `EXPECTED_REASONS` gained the three members at the tail.
- `test/shared/notify-reasons.test.ts`: two `satisfies FailureReason` lines and one `@ts-expect-error` line for `workflow kept`.
- `test/shared/notification-wire.test.ts`: one new case per token, each accepted on a cascade row.
- `json-output-docs`, `wire-schema`, and `catalog-contract` read the docs and the schema at run time. They pinned no value and none needed a change.

## Full gate

`npm run check` exit code **0** on HEAD `2df6b02de922bf408289ded78720b55bcccdb46d`, which is the final code tree. This SUMMARY commit changes only planning files. Cucumber: 249 scenarios passed.

## Decisions Made

- `docs/json-output.md`'s `Reason` list was not in strict union order before this change (`already added` is near the front). The plan says "in union order", so I appended the three tokens at its tail, after `git missing`, which matches the union's tail order.
- The pre-existing `(disabled)` catalog row says "the others render bare", but the `disable` row already carries `{stale workflow command}` (catalog example near line 5595). Per the surgical-changes rule I left that wording alone and only added a sentence admitting `{workflow kept}` on the `disable` row.
- I rewrote the `(uninstalled)` row's last sentence from "`marketplace remove` ... its rows are always bare" to "its rows never carry `{data kept}`", because 02-12 adds `{workflow kept}` to marketplace remove rows.
- The decision row uses the folder names `~/.pi/workflows/saved` only through generic forms (`saved/`, `.pi/workflows/saved`, `projects/<key>/saved`). It contains no absolute paths.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

mdformat realigned the catalog tables on the first pre-commit run. The second run was clean.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: 7e3a1086, 2df6b02d (both ancestors of HEAD)
- FOUND: every modified file listed above
- PROJECT.md has 4 D-SI-02 lines and 1 D-SI-02 row. AGENTS.md has 2. The Containment and Scope model lines are identical in both files.
