---
phase: 03-generation-stamp
plan: 02
subsystem: notifications
tags: [notifications, wire-schema, json-output, fallow]
status: complete
requires: []
provides:
  - "state-generation-skipped load-origin raw kind (warning) and notifyStateGenerationSkipped"
  - "state-generation-refused command-outcome raw kind (error) and notifyStateGenerationRefused"
  - "stateGenerationRefusalText(scope, found), the one refusal text"
affects:
  - "the load plan (GEN-02) and the command gate plan (GEN-03), which consume the helpers"
tech-stack:
  added: []
  patterns:
    - "closed-field raw kinds pass through resolveRawSurface unchanged"
    - "per-file ignoreExports bridge for exports a later commit consumes"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/shared/notification-types.ts
    - extensions/pi-claude-marketplace/shared/notification-resolve.ts
    - extensions/pi-claude-marketplace/shared/notification-grammar.ts
    - extensions/pi-claude-marketplace/shared/notification-json.ts
    - extensions/pi-claude-marketplace/shared/notification-wire.ts
    - extensions/pi-claude-marketplace/shared/notification-dispatch.ts
    - schema/claude-plugin.schema.json
    - docs/json-output.md
    - .fallowrc.json
    - test/shared/notification-{types,resolve,grammar,json,wire,dispatch}.test.ts
    - test/architecture/catalog-uat/catalog-wire.test.ts
    - test/architecture/json-output-docs.test.ts
    - test/architecture/wire-schema.test.ts
decisions:
  - "The two wire members are appended after reload-started (before internal-error), not beside plugin-path-skipped, so the index-pinned members in notification-wire.test.ts (anyOf[14], [21], [22]) keep their positions."
  - "The JSON projection shares one arm for both kinds (identical fields), and the grammar arm of the refusal calls stateGenerationRefusalText."
metrics:
  duration: "about 45 minutes"
  completed: 2026-12-06
actuals:
  tokens: 16000
  tasks: 2
  commits: 2
plan_head_before: 5b34704d582d2fc51ad4828cd81b8534d20edf1e
plan_head_after: 03e832c2
---

# Phase 3 Plan 2: Generation notification vocabulary Summary

Two additive raw notification kinds: the load warning `state-generation-skipped` (warning, load origin, not an outcome) and the command refusal `state-generation-refused` (error, a command outcome), each with type, severity, resolve pass-through, text, JSON projection, typebox wire member, regenerated schema, docs section, dispatch helper, and tests, plus the exported `stateGenerationRefusalText` builder.

## Tasks

| Task | Name | Commit |
| ---- | ---- | ------ |
| 1 | The load warning kind, from its type to the wire and the docs | 50163e05 |
| 2 | The command refusal kind and its shared text | 03e832c2 |

Texts:

- Skipped: `<scope> scope skipped: this release does not read its state.json (schema version <found>). Run /claude:plugin reset --scope <scope> to rebuild it.`
- Refused: `<scope> scope refused: this release does not read its state.json (schema version <found>), so nothing was changed. Run /claude:plugin reset --scope <scope> to rebuild it.`

Wire: both members carry `scope` (the Scope enum) and `found` (`minLength: 1`), `additionalProperties: false`; wire `schemaVersion` stays 1. Docs: both jq `outcome` lists name `state-generation-refused`, "sixteen kinds", "twenty-seven kind sections". Catalog-wire: 26 kinds, `PRESENTED.length` 351 (one raw sample per kind; confirmed by the run).

## Verification

- Both tasks' verify commands: the nine test files pass (1126 tests), `npm run typecheck` clean, `npm run fallow` exit 0 (dupes included), direct coverage passes for all six `shared/notification-*.ts` modules.
- Both commits passed the commit hook (`npm run check:commit`).
- Not run here: full `npm run check` on the combined tree; that is the wave gate after plan 03-01 also commits.

## Deviations from Plan

**1. [Rule 3 - Blocking] Wire member position.** The plan placed nothing explicit, but adding the members beside `plugin-path-skipped` would shift the `anyOf[21]`/`anyOf[22]` pins in `test/shared/notification-wire.test.ts`. The members sit after `reload-started` instead; `wire-schema.test.ts` lists them in that declared order. The docs sections still follow `plugin-path-skipped` and `reload-started` as planned (the docs test compares sorted kinds).

**2. Commit message file location.** The orchestrator asked for message files in the session scratchpad rather than the git dir; the plan's `.msg` path under the git dir was not used. The plan-head ledger was likewise not written under the git dir (the worktree guard refused compound git commands); `plan_head_before` is the dispatch base 5b34704d.

Otherwise the plan executed as written.

## Failing without the change

No scenario: the kinds have no consumer until the load (GEN-02) and the command gate (GEN-03) land; their scenarios fail without these kinds and helpers.

## Fallow markers

`.fallowrc.json` gained a top-level `ignoreExports` key with two entries, no source markers:

- `extensions/pi-claude-marketplace/shared/notification-dispatch.ts`: `notifyStateGenerationSkipped` (consumed by the load plan of this phase) and `notifyStateGenerationRefused` (consumed by the command gate plan).
- `extensions/pi-claude-marketplace/shared/notification-grammar.ts`: `stateGenerationRefusalText` (consumed by the command gate plan and the LLM tools).

The removal plan of this phase deletes the key once those consumers exist.

## Known Stubs

None. The helpers are complete; they wait only for their callers.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. Both kinds carry only `scope` (closed union) and `found` (a closed rendering from the reader), matching T-03-04; the refusal is a command outcome, matching T-03-05.

## Self-Check: PASSED

- FOUND: 50163e05, 03e832c2 (git log)
- FOUND: every modified file listed above; acceptance greps return the planned counts (1, 2, 1, 1, 1, 1).
