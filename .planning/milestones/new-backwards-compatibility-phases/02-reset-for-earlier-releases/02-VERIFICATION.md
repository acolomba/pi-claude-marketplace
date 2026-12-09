---
phase: 02-reset-for-earlier-releases
verified: 2026-12-06T08:00:00Z
status: passed
score: 4/4 must-haves verified
covered_files:
  - ".planning/phases/02-reset-for-earlier-releases/02-01-PLAN.md"
  - ".planning/phases/02-reset-for-earlier-releases/02-01-SUMMARY.md"
  - ".planning/phases/02-reset-for-earlier-releases/02-02-PLAN.md"
  - ".planning/phases/02-reset-for-earlier-releases/02-02-SUMMARY.md"
  - ".planning/phases/02-reset-for-earlier-releases/02-03-PLAN.md"
  - ".planning/phases/02-reset-for-earlier-releases/02-03-SUMMARY.md"
  - ".planning/phases/02-reset-for-earlier-releases/02-04-PLAN.md"
  - ".planning/phases/02-reset-for-earlier-releases/02-04-SUMMARY.md"
  - ".planning/phases/02-reset-for-earlier-releases/02-05-PLAN.md"
  - ".planning/phases/02-reset-for-earlier-releases/02-05-SUMMARY.md"
  - ".planning/phases/02-reset-for-earlier-releases/02-06-PLAN.md"
  - ".planning/phases/02-reset-for-earlier-releases/02-06-SUMMARY.md"
  - ".planning/phases/02-reset-for-earlier-releases/02-07-PLAN.md"
  - ".planning/phases/02-reset-for-earlier-releases/02-07-SUMMARY.md"
  - ".planning/phases/02-reset-for-earlier-releases/02-08-PLAN.md"
  - ".planning/phases/02-reset-for-earlier-releases/02-08-SUMMARY.md"
  - "extensions/pi-claude-marketplace/bridges/mcp/unstage.ts"
  - "extensions/pi-claude-marketplace/orchestrators/reset/legacy/agent-marker.ts"
  - "extensions/pi-claude-marketplace/orchestrators/reset/legacy/earlier-state.ts"
  - "extensions/pi-claude-marketplace/orchestrators/reset/legacy/former-workflows.ts"
  - "extensions/pi-claude-marketplace/orchestrators/reset/legacy/mcp-json.ts"
  - "extensions/pi-claude-marketplace/orchestrators/reset/reset.ts"
  - "extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts"
  - "extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts"
  - "features/plugin/reset-earlier-releases.feature"
  - "features/plugin/reset-recovery.feature"
  - "features/plugin/reset-upgrade.feature"
covered_digest: "v4:sha256:e8b93e0ec75f7bddd98e7b23d8dd442657f17a2d3b01e78844e3fdcf774c025b"
behavior_unverified: 0
overrides_applied: 0
---

# Phase 2: Reset for Earlier Releases Verification Report

**Phase Goal:** `reset` rebuilds a scope that an earlier release wrote: it removes the files that only earlier releases created, and in a scope with a `state.json` and no `claude-plugins.json`, it writes the config from the old state before it rebuilds.
**Verified:** 2026-12-06
**Status:** passed (with warnings, below)
**Re-verification:** No, initial verification. HEAD is `21f52331`, the merge of the review fixes `a14e15d0`, `3585b65d`, and `ecb1968d` on top of `9cd124ff`.

## Goal Achievement

### Observable Truths

| # | Truth (ROADMAP success criterion) | Status | Evidence |
| - | --------------------------------- | ------ | -------- |
| 1 | A scope with marked `mcp.json` entries, pre-0.10 agent files, and former-directory workflow files loses all three kinds; the user's own `mcp.json` entries, agents, and workflow files are unchanged (RST-05) | VERIFIED | `legacy/mcp-json.ts` removes only entries whose `_piClaudeMarketplace` marker is well formed (`markerOwnerOf`), keeps every other entry and top-level member, deletes the file when `{mcpServers: {}}` remains, and gives a `comments-dropped` notice. `legacy/agent-marker.ts` claims a file only with the `pi-claude-marketplace-` prefix AND the pre-0.10 text (`sweep-removals.ts:removeIfOwnedAgent`). `legacy/former-workflows.ts` removes `<name>.json` for each recorded name through `formerWorkflowArtifactPath` and never lists the directory. All three run in `sweep.ts:runSteps`. Scenarios: `reset-earlier-releases.feature` (marked entry kept beside `mine`; emptied `mcp.json` deleted; `mine.md` kept next to the pre-0.10 file) and `reset-upgrade.feature` (`theirs.json` kept). 18/18 scenarios pass. |
| 2 | A scope with an earlier `state.json` and no `claude-plugins.json`: `reset` writes a config declaring each recorded marketplace by name and source text and each recorded plugin (`enabled: false` for a disabled one), then rebuilds (RST-06) | VERIFIED | `legacy/earlier-state.ts:readEarlierState` reads raw JSON of schemaVersion absent/1/2/3 and `configFromEarlierState` projects it. `sweep.ts:sweepLocked` writes through `saveConfig` before the first removal, when the base config is absent (`projectedConfig`), and pushes a `config-written` row (`apply-outcomes.ts:759`, `notify.ts:1262`). Scenarios from 0.4.3 (`autoupdate` and version pin not carried), 0.19.2 (disabled plugin written as `{enabled: false}`, bare `{}` for the other), and 0.23.0 pass, and each checks the written file, `claude-plugins.local.json` untouched, and the rebuilt record. Dependency-provenance plugins are left out of the config on purpose (D-BG-802); the rebuild reinstalls them through their dependents (`dependency installed` row). |
| 3 | When that `state.json` cannot be read, `reset` refuses with a remedy, writes no config, and deletes nothing (RST-06) | VERIFIED | `readEarlierState` throws before any write on non-JSON, non-object document, unsupported schemaVersion, a non-object marketplace or plugin member, a bad name, a non-boolean flag, or a source with no text. The remedy now reads `move state.json aside, then run /claude:plugin reset again` (WR-01 fix; it is the one remedy that works). `reset-recovery.feature` has both cases: config present, and config missing with an unreadable record, "writes no config, and changes nothing" (`files ... are unchanged`). `mcp.json` and `mcp-adapter.json` are read and checked before the config write (WR-02 fix, `checkOwnedMcpServers` in `bridges/mcp/unstage.ts`). |
| 4 | A scope that 0.23.0 wrote, with leftovers of every kind, holds after one `reset` the same marketplaces, plugins, and staged artifacts as a scope with the same declarations installed fresh (RST-05, RST-06) | VERIFIED | `reset-upgrade.feature` last scenario: remembers the fresh scope's inventory (records, base config, staged artifacts, agent files, saved workflows, adapter servers; `reset.steps.ts:scopeInventory`), rewrites the record as 0.23.0 wrote it, plants `mcp.json`, pre-0.10 agent, and former-directory workflow leftovers plus the user's own files, runs `reset`, and asserts `deepStrictEqual` with the remembered inventory plus the user's files kept. Passes. |

**Score:** 4/4 truths verified, 0 behavior-unverified.

### Required Artifacts

| Artifact | Expected | Status | Details |
| -------- | -------- | ------ | ------- |
| `orchestrators/reset/legacy/earlier-state.ts` | Tolerant state reader + config projection | VERIFIED | 302 lines, fail closed, wired from `sweep.ts` |
| `orchestrators/reset/legacy/mcp-json.ts` | Legacy `mcp.json` recognizer and remover | VERIFIED | wired from `sweep.ts` (`readLegacyMcp`, `removeLegacyMcpEntries`) |
| `orchestrators/reset/legacy/agent-marker.ts` | Pre-0.10 agent check | VERIFIED | wired from `sweep-removals.ts` |
| `orchestrators/reset/legacy/former-workflows.ts` | Former-directory removal | VERIFIED | wired from `sweep.ts` step 4 |
| `orchestrators/reset/sweep.ts`, `sweep-removals.ts`, `reset.ts` | Wiring and swept-view rows | VERIFIED | config write before first removal, `assertLockHeld` and absence re-check before the write (WR-03 fix) |
| `config-written` outcome (`reconcile/apply-outcomes.ts`, `notify.ts`, `apply.ts`) | Cascade row, counted in success tally | VERIFIED | `tally success count` includes it in the scenarios |
| `features/plugin/reset-{earlier-releases,upgrade,recovery}.feature` | Behavioral proof | VERIFIED | run below |

### Key Link Verification

| From | To | Status | Details |
| ---- | -- | ------ | ------- |
| `sweep.ts` | `legacy/*` readers and removers | WIRED | all four plus `readEarlierState`/`configFromEarlierState` |
| `sweep.ts` | `persistence/config-io.ts` `saveConfig` | WIRED | atomic, schema checked, NFR-10 contained |
| `sweep.ts` | `bridges/mcp/unstage.ts` `checkOwnedMcpServers` | WIRED | check-only entry added by the WR-02 fix |
| `reset.ts` | `SweepResult.view` | WIRED | rows, route drops, completion-cache drops come from the swept view |
| `config-written` outcome | cascade tally and rows | WIRED | `notify.ts` case and tally entry |

### Isolation From Phases 3 to 5 (CONTEXT decision)

`grep` over `orchestrators/reset/` finds no import of `persistence/migrate.ts`, `persistence/migrate-config.ts`, `bridges/mcp/legacy.ts`, `bridges/agents/legacy-grant-form.ts`, or `orchestrators/reconcile/mcp-migration.ts`. The one `persistence/state-io.ts` import is `import type { ExtensionState, loadState }` in `reset.ts`, from Phase 1, for the post-rebuild read. `legacy/` reaches only `bridges/mcp/{adapter-doc,marker}.ts` (current, non-legacy), `bridges/agents/marker.ts` (now exports `GENERATED_AGENT_PREFIX`), `domain/name.ts`, and `shared/*`. `fallow-ignore` count in `orchestrators/reset/`: 0. `npx fallow dupes --fail-on-issues`: exit 0, no clone group.

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| -------- | ------- | ------ | ------ |
| Reset unit tests | `node --test test/orchestrators/reset/` | 185 pass, 0 fail | PASS |
| Phase scenarios | `node scripts/cucumber.mjs --profile adapter features/plugin/reset-earlier-releases.feature features/plugin/reset-upgrade.feature features/plugin/reset-recovery.feature` | 18 scenarios, 279 steps, all pass | PASS |
| Duplication gate | `npx fallow dupes --fail-on-issues` | exit 0 | PASS |

`npm run check` was not run here (the orchestrator runs it).

### Requirements Coverage

| Requirement | Status | Evidence |
| ----------- | ------ | -------- |
| RST-05 | SATISFIED | truths 1 and 4 |
| RST-06 | SATISFIED | truths 2, 3, and 4 |

No orphaned requirements: REQUIREMENTS.md maps only RST-05 and RST-06 to Phase 2. Both traceability rows and checkboxes still read Pending/unchecked; the orchestrator's phase-complete step should flip them.

### Review Findings

WR-01, WR-02, and WR-03 are fixed in code, with unit tests (`sweep.test.ts:628`, `:510`, `:590`, `unstage.test.ts`) and updated scenarios. The fix for WR-03 re-checks absence and the lock right before the write; it does not create the file exclusively, so a window of microseconds between the check and the rename remains (accepted; it is the project's atomic-write path). IN-01 to IN-04 were left on purpose. Two still matter to the record:

- IN-01: the former-directory removal (`legacy/former-workflows.ts`) is not load-bearing today. `bridges/workflows/unstage.ts:112-114` already unlinks `formerWorkflowArtifactPath(name)` for each recorded name during `removeRecordedWorkflows`, so the "former directory" scenario and unit test would pass without step 4. The goal holds either way; the module becomes the only remover when a later phase deletes the bridge's former-directory unlink (RMV-06/07).
- IN-04: a `url` record whose raw text is `https://host/x.json` and was recorded as a git source is written as that text, which the rebuild reads as a hosted catalog. This matches `migrate-config.ts`, so it is within the CONTEXT decision, but reset also deletes the clone, which MIG-01 never did.

### Anti-Patterns Found

None blocking. No `TBD`/`FIXME`/`XXX` markers in the phase's files; no `fallow-ignore` markers; no stub bodies.

### Warnings (not gaps)

**W-1. PROJECT.md decision rows D-NBC-01, D-NBC-04, and D-NBC-05 no longer match the code.** Nothing in this phase amended them, and the Phase 7 criteria (DOC-01..03) do not name them, so no phase currently carries the fix.

| Row | Text that is now wrong or incomplete |
| --- | ------------------------------------ |
| D-NBC-01 | Lists what reset removes: the root, marked agents, marked `mcp-adapter.json` entries, saved workflows that `state.json` names, and `plugin_` registrations. The code also removes marked `mcp.json` entries, pre-0.10 agent files, and recorded envelopes in the former saved directory, and may write `claude-plugins.json`. |
| D-NBC-04 | Title and text say "writes no config" and call a missing config unreadable-by-design. The rebuild still writes none, but the sweep now writes `claude-plugins.json` when the base config is absent (RST-06); only an existing config is never changed. |
| D-NBC-05 | (a) "`state.json` is read with `persistMigration: false`": it is now read by the tolerant `readEarlierState`, which accepts schemaVersion absent/1/2/3 and refuses any other. (b) "a missing `claude-plugins.json` while `state.json` holds records" is listed as a refusal that stands until RST-06: RST-06 now writes the config instead. (c) The no-extension-root sentence says the sweep removes only marked `mcp-adapter.json` entries and marked agent files: it now also removes marked `mcp.json` entries. (d) "Removal order" omits the config write (first), the `mcp.json` step (after the adapter), and the former-directory step (after recorded workflows). (e) "marked `mcp-adapter.json` entries are read and checked before the first write" omits that `mcp.json` is read, and the adapter checked, before the config write. D-NBC-02 and D-NBC-03 are unaffected. The `reversibility` note of D-NBC-05 ("a later phase widens what counts as readable") is consistent. |

Recommendation: amend the three rows now (they are Locked rows, so a short "amended by RST-05/RST-06" clause on each is the least change), or add the amendment to a Phase 7 success criterion so it has a carrier.

**W-2. Interpretation of "byte-identical" for `mcp.json`.** ROADMAP criterion 1 says the user's own `mcp.json` entries are byte-identical. The code keeps each entry's JSON value and the file's other members, and rewrites the file with `atomicWriteJson` (2-space layout, comments dropped with a notice). The scenarios use a 2-space input, so they cannot tell. CONTEXT locks this reading ("byte-identical as JSON values"). A user whose `mcp.json` used other whitespace sees a reformatted file. Accepted by the CONTEXT decision; recorded here so it is not a surprise.

### Human Verification Required

None. Every truth has a passing scenario and unit tests; no transition or ordering invariant is left to presence checks.

### Gaps Summary

No gaps. Phase 2 delivers its goal: reset removes the three kinds of earlier-release leftovers by ownership, writes the config from an earlier `state.json` once and before its first removal, refuses an unreadable record or `mcp.json`/`mcp-adapter.json` with no write, and turns a 0.23.0 scope into the fresh-install scope. The open items are documentation debt (W-1) and tracking checkboxes.

---

_Verified: 2026-12-06_
_Verifier: Claude (gsd-verifier)_
