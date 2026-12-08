---
phase: 03-generation-stamp
plan: 10
subsystem: persistence
tags: [state, generation, gen-01, gen-04, rmv-01]
status: complete
requires:
  - "every state fixture converted to STATE_SCHEMA_VERSION by the wave-2 plans"
  - "the generation probe, the load warning, and the command gate (StateGenerationError consumers)"
  - "reset's tolerant earlier-state reader"
provides:
  - "loadState that reads only generation 4 and writes nothing"
  - "no code that converts an older state.json"
  - "a rule pack whose only console exemption is shared/debug-log.ts"
affects: [GEN-05 comment pass, DOC-03 documentation pass]
tech-stack:
  added: []
  patterns: []
key-files:
  created:
    - .planning/phases/03-generation-stamp/03-10-SUMMARY.md
  modified:
    - extensions/pi-claude-marketplace/persistence/state-io.ts
    - extensions/pi-claude-marketplace/transaction/with-state-guard.ts
    - extensions/pi-claude-marketplace/orchestrators/state-generation.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin-options.ts
    - rule-packs/architecture.json
    - eslint.config.js
    - test/persistence/state-io.test.ts
    - test/architecture/gate-targets.ts
    - test/architecture/no-credential-leak.test.ts
    - test/architecture/config-state-write-seams.test.ts
    - test/integration/load-reconcile-race.test.ts
    - .fallowrc.json
  deleted:
    - extensions/pi-claude-marketplace/persistence/migrate.ts
    - test/persistence/migrate.test.ts
    - test/persistence/fixtures/legacy/ (five files)
    - features/plugin/state-migration.feature
    - features/step_definitions/plugin/state-migration.steps.ts
key-decisions:
  - "GEN-01: a non-object root goes through the same schema assertion as the rebuilt document, so it is unreadable with the validator's own detail and needs no fallback branch"
  - "RMV-01: a current-generation document with no marketplaces reads as `/marketplaces: must be object`, pinned from the run, because the rebuild carries the absent member"
  - "RMV-01: the concurrent first-load race test keeps its subject (MIG-01 under two processes) with a current-generation fixture that still holds the legacy autoupdate, because migrate-config still reads it"
metrics:
  duration: "about 1 h 30 min"
  completed: 2026-12-06
actuals:
  tokens: 46000
  tasks: 2
  commits: 3
plan_head_before: 54bf23c5787f4669458a92434de99150671f9e1f
plan_head_after: 6a662ea09c0fc4b1a12c0a0ac91f4a0274a4dd22
---

# Phase 3 Plan 10: Read Only the Current Generation Summary

**`loadState` reads only `schemaVersion` 4 and writes nothing. `persistence/migrate.ts`, the `persistMigration` option, the background save with its console warning, its rule-pack rule, and the tests and scenarios of the conversion are gone in the same commit.**

## Tasks

| Task | Name | Commit |
| ---- | ---- | ------ |
| 1 | Read only the current generation and remove the conversion, in one commit | `d5fc5cb9` |
| 2 | Remove the conversion from comments, the harness, and the fallow bridge | `6a662ea0` |

## The reader

- `STATE_SCHEMA_VERSION` is 4, and `STATE_SCHEMA.schemaVersion` is `Type.Literal(STATE_SCHEMA_VERSION)`.
- `loadState(extensionRoot)` takes no options. A missing file reads as `{ schemaVersion: 4, marketplaces: {} }`. Bad JSON keeps `is not valid JSON`. A root that is not a plain object fails `failed schema validation: <root>: must be object`. Any other `schemaVersion`, an absent one included, throws `StateGenerationError` with the closed `found` rendering. Each object `marketplaces` entry still goes through `normalizeStoredSource` (ST-6, kept for RMV-06). The rebuilt document is validated, and nothing is written.
- The D-13 gate, the `existsSync` import, the migration import, the fire-and-forget save, and every doc comment about the fills or the save are gone.

## Failing without the change

The new generation cases in `test/persistence/state-io.test.ts` fail on the tree before Task 1: the old reader accepted 1, 2, 3, and an absent value and converted them, and it read a `null` root as empty state. The cases are: a current-generation document loads with its bytes unchanged; 3, 2, 1, an absent value, 5, the string `"4"`, and `null` are refused as `StateGenerationError` with `found` `3`, `2`, `1`, `none`, `5`, `unknown`, `unknown`, bytes unchanged; a `null`, array, or number root, a document with no `marketplaces`, and a plugin record with no `provenance` are unreadable and not `StateGenerationError`, bytes unchanged; the default state saves as `"schemaVersion": 4`. No new scenario lands here.

## Deleted tests and scenarios

Deleted because their subject was the conversion:

- `test/persistence/migrate.test.ts` (whole file) and the five `test/persistence/fixtures/legacy/*.json` fixtures it alone read.
- `test/persistence/state-io.test.ts`: the "schema version 1" and "schema version 2" rows of the version-contract loop; "a nonpersisting legacy load leaves bytes intact while the default persists"; "migrates legacy state, persists exact bytes, and replays as a fixed point"; "D-04-03: fills an absent provenance with explicit on load and persists the upgraded document"; "preserves legacy autoupdate while the config migration gate is closed"; "scrubs and persists legacy autoupdate when the config migration gate is open"; "derives the config migration gate path from the public locations contract" (it pinned the deleted D-13 gate path); and the `waitForReplacedBytes` helper.
- `test/transaction/with-state-guard.test.ts`: "keeps a legacy state read in memory when migration persistence is disabled".
- `test/orchestrators/plugin/prune.test.ts`: "prunes legacy state with one durable save" (a version 1 state and the `persistMigration: false` assertion).
- `test/orchestrators/plugin/uninstall.test.ts`: "PU-6: legacy state record missing resources.agents/mcpServers loads + uninstall completes", and the PU-6 line of the header comment.
- `test/architecture/no-hooks-strict-additional-properties.test.ts`: "D-57-01: migrateLegacyMarketplaceRecords is idempotent over the hooks default-fill", its import, and its header paragraph.
- `features/plugin/state-migration.feature` (7 scenarios) and `features/step_definitions/plugin/state-migration.steps.ts`.
- `features/plugin/config-migration.feature`: "The first load after an upgrade from release 0.4.3 writes the config from the records" and "The first load after an upgrade from release 0.4.3 writes the project config with autoupdate off" (15 to 13 scenarios).
- `features/mcp-server/verdict-list.feature`: the three release 0.19.2 scenarios and their description sentences (15 to 12).
- `features/plugin/prune.feature`: "Previewing a prune of a record an earlier release wrote lists nothing and changes no file (D-04-03)" (25 to 24).

Rewritten, not deleted:

- `state-io.test.ts` "rejects an unsupported stored schema version without replacing future bytes" and the GEN-03 loop "names an unsupported schema version of ... as ..." became one generation loop (seven values, each with the full error shape and unchanged bytes).
- `state-io.test.ts` "loads a null legacy root as empty state without replacing the stored bytes" became the unreadable loop.
- `state-io.test.ts` "upgrades a complete version-2 document to version 3 and preserves its stamp" became "loads a complete current-generation document, keeps its stamp, and writes nothing" (same source revalidation and stamp, version 4 in and out).
- `state-io.test.ts` "accepts and stores a version-1 empty state" became "GEN-01: saves the default state at the current generation".
- `state-generation.test.ts` "reads each scope once, project first, with no migration write" became "reads each scope once, project first"; the reader fake takes only the root.
- `reset.test.ts`: the recording `loadState` logs `load <root>`, and its seven expectations follow.
- `plugin-options.test.ts` and `agent-grants-step.test.ts`: the option and the deps argument are gone.
- The architecture gates: `gate-targets.ts`, `no-credential-leak.test.ts`, `config-state-write-seams.test.ts` ("SPLIT-02: only saveState writes state.json"), and the `IsExact` pins in `hooks-foundation.test.ts` (`typeof STATE_SCHEMA_VERSION`) and `compat-01-no-expansion.test.ts` (`4`, with the default-state test expecting 4).

## Stragglers

Files outside `files_modified` that Task 1 fixed:

- `features/step_definitions/session.steps.ts`: the step "the user has started a new pi session, which warned" and its `assertAllWarnings` helper. Only the deleted release 0.19.2 verdict-list scenarios used it, so `npm run check:features` reported it unused.
- `test/architecture/partial-vocabulary-guard.test.ts`: the `"unsupported"` homonym waiver for `test/persistence/state-io.test.ts`. Only a deleted legacy fixture spelled the token, so the guard reported the waiver stale.
- `test/integration/load-reconcile-race.test.ts`: the first-load race test seeded a version 1 state. Its subject is the MIG-01 config migration under two processes, which still exists, so its fixture now uses `STATE_SCHEMA_VERSION` and keeps the legacy `autoupdate` that `migrate-config.ts` reads; the comments about the D-13 gate are gone.
- `test/persistence/state-io.test.ts` gained the row "a legacy string path as a path source". The non-hosted arm of `revalidateStoredStringSource` (RMV-06) had been covered only by the deleted conversion tests, so the commit hook reported state-io.ts at 86 of 87 branches.

## Left for GEN-05

Comments in `persistence/state-io.ts` that still speak of an earlier record or a migrate fill:

- the optional record members `resolvedSha`, `resolvedVersion`, `hookEntries`, `dependencyDisabled`, `mcpServerConfigs`, `userConfig`, `mcpBundle`, and `compatibilityBasis` ("NO schemaVersion bump", "a legacy record without it loads unchanged and absence needs no migrate fill");
- `lastReconciledExtensionVersion` ("NO schemaVersion bump ... with no migration");
- `isRecordedButDisabled` ("the transient post-migration shape is enabled with five");
- the D-76-02 comment in `revalidateStoredUrlSource` ("the record migrates to that kind").

## Left for DOC-03

Stale mentions outside the code tree, left as they are:

- `AGENTS.md` line 63 (Output channel): the IL-3 sanctioned `console.warn`.
- `docs/prd/pi-claude-marketplace-prd.md` line 693: the IL-3 row naming `migrateLegacyMarketplaceRecords`.
- `docs/adr/v2-001-structured-notify.md` line 144: the per-file `no-console` override in `persistence/migrate.ts`.
- `docs/messaging-style-guide.md` lines 170 and 184: IL-3 and the migration warning.
- `.planning/codebase/CONVENTIONS.md` lines 45, 57, 68, 144; `STACK.md` line 52 (`migrate-console-warn-only`); `ARCHITECTURE.md` lines 42, 137, 170, 173, 237, 266; `STRUCTURE.md` line 80; `CONCERNS.md` line 24.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Unused step after the scenario deletion**
- **Found during:** Task 1
- **Issue:** `npm run check:features` reported "the user has started a new pi session, which warned" unused.
- **Fix:** removed the step and its helper from `features/step_definitions/session.steps.ts`.
- **Commit:** `d5fc5cb9`

**2. [Rule 3 - Blocking] Stale vocabulary waiver**
- **Found during:** Task 1 (`npm run test:unpaired`)
- **Fix:** removed the waiver row in `test/architecture/partial-vocabulary-guard.test.ts`.
- **Commit:** `d5fc5cb9`

**3. [Rule 3 - Blocking] Integration fixture at version 1**
- **Found during:** Task 1 (named by the 03-09 SUMMARY)
- **Fix:** converted the fixture of the first-load race test in `test/integration/load-reconcile-race.test.ts`, keeping its subject.
- **Commit:** `d5fc5cb9`

**4. [Rule 1 - Coverage] Direct branch coverage of state-io.ts**
- **Found during:** the first Task 1 commit attempt (hook failed, no commit made)
- **Fix:** added the legacy string path row to the source-normalization loop.
- **Commit:** `d5fc5cb9`

## Judgement calls

- The plan's "version-3 save test" was ambiguous. I converted both candidates: the version-2 upgrade test (now a current-generation load that keeps its stamp and writes nothing) and the version-1 save test (now the default-state save at 4).
- The detail for a document with no `marketplaces` is `/marketplaces: must be object`, pinned from the run, not `must have required properties`, because the rebuilt document carries the absent member.
- I merged the separate GEN-03 `"4"`/`null` loop into the one generation loop instead of keeping two loops.
- The README's load path now names the generation check first (GEN-02), as the plan asked; it describes behavior `load.ts` already has.

## Verification

- Task 1 verify chain: typecheck, the nine owner test files (427 pass), `test:unpaired`, `fallow`, `check:features`, `test:integration`, and `test:cucumber` (2573 and 268 scenarios, all passed) ran green before the commit; the commit hook's `check:commit` passed with every pair's direct coverage.
- Task 2: `npm run fallow` passed with no `ignoreExports` key; the commit hook passed.
- Acceptance greps: `persistMigration` 0, `/migrate.ts` imports 0, `migrate-console-warn-only` 0, `persistence/migrate.ts` in the rule pack 0, the Task 2 grep 0, `"ignoreExports"` 0, `RMV-01 later removed` 1, scenario counts 13, 12, 24.
- `npm run check` on the final tree (HEAD `6a662ea0`) exited 0 on the first run: every static check passed, the cucumber suite passed 2573 and 268 scenarios, and direct coverage merged 405 records. The known ssh-git-host flake did not occur.

## Self-Check: PASSED

- Commits `d5fc5cb9` and `6a662ea0` are ancestors of HEAD.
- `persistence/migrate.ts`, `test/persistence/migrate.test.ts`, `test/persistence/fixtures/legacy/`, and the state-migration feature and steps do not exist.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.
