---
phase: "3"
slug: "model-switch-hooks"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-15"
---

# Phase 3 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | `node:test` (unit, architecture), `@cucumber/cucumber` (behavioral, profiles `adapter` and `builtin`) |
| **Config file** | `package.json` scripts; cucumber profiles in the repo config |
| **Quick run command** | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test path>` |
| **Direct coverage of one pair** | `npm run test:coverage:direct -- <test path>` |
| **One scenario** | `npx cucumber-js --profile <adapter or builtin> --name '<title>'` |
| **Feature lint** | `npm run check:features` |
| **Full suite command** | `npm run check` |
| **Estimated runtime** | quick: under 30 seconds; full: about 15 minutes on a quiet machine (runs of 2026-12-15) |

---

## Sampling Rate

- **After every task commit:** the owner test of each changed source file with the quick run command, then its direct coverage; for a cucumber task, the one scenario by `--name`
- **After every plan wave:** `npm run check` on the combined tree
- **Before `/gsd-verify-work`:** `npm run check` must be green
- **Max feedback latency:** 30 seconds for a task commit

---

## Per-Task Verification Map

Each row below is one behavior that a task must prove. A task ID reads `<plan>-T<task number>`, and each plan's `<verification>` block names the rows it covers.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 03-02-T1, 03-02-T2 | 03-02 | 2 | HEVT-01 | — | N/A | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/components/hooks/claude-model-names.test.ts` (the fold: every row of the research appendix, 289 ids, each with its name or with none) | ✅ | ✅ green |
| 03-01-T2 | 03-01 | 1 | HEVT-01 | — | N/A | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/payloads/post-model-switch.test.ts` (stdin fields: `from_model`, `to_model`, `requested_model`, `source`, `context_tokens`; each field that is left out) | ✅ | ✅ green |
| 03-02-T1, 03-07-T1 | 03-02, 03-07 | 2, 7 | HEVT-01 | T-03-05, T-03-06, T-03-08 | The `model_select` handler starts the hooks and returns; a rejection never leaves the handler (NFR-2) | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/model-switch.test.ts` (the handler is not awaited; the source map `set`, `cycle`, RPC; child suppression) | ✅ | ✅ green |
| 03-01-T1, 03-01-T2 | 03-01 | 1 | HEVT-01 | — | N/A | unit | the tests of each admission table (`hook-events`, `handler-types`, `timeout`, `hook-payload`, `rewake-text`, `event-router`, `hooks-translators`, `hooks-lifecycle`) with the new event's row; the four formerly unforced places keep today's behavior for today's events | ✅ add cases | ✅ green |
| 03-01-T1 | 03-01 | 1 | HEVT-01 | T-03-01 | The matcher refactor changes no behavior of today's events | unit + cucumber | the owner tests of the four matcher readers; `npm run test:cucumber:profile -- --profile adapter features/hook` before commit A and after commit B, with both result lines under `## Refactor proof` in SUMMARY.md; `NON_TOOL_EVENT_FIELDS` leaves with its last reader in commit B | ✅ | ✅ green |
| 03-01-T2, 03-02-T1 | 03-01, 03-02 | 1, 2 | HEVT-01 | T-03-08 | A child session runs no PostModelSwitch hook | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/event-router.test.ts` (the routing policy loop over `BUCKET_A_EVENTS`: after 03-01 the event dispatches nothing; after 03-02 it runs in the main session through `model_select` with an `rpc` context and runs nothing with `PI_SUBAGENT_CHILD=1`) | ✅ add cases | ✅ green |
| 03-02-T1 | 03-02 | 2 | HEVT-01 | T-03-08 | A child session runs no PostModelSwitch hook while its tool hooks run | cucumber | `features/hook/model-switch.feature` "A model switch in a pi-subagents background child runs no PostModelSwitch hook" (it passes before the change; SUMMARY.md records the guard mutation that removes the child check and its failing output) | ✅ | ✅ green |
| 03-01-T2, 03-02-T1 | 03-01, 03-02 | 1, 2 | HEVT-01 | — | N/A | cucumber | `npm run test:cucumber:profile -- --profile adapter features/hook/model-switch.feature` (a switch runs the hook; the stdin row); `features/hook/configuration.feature` (a plugin that declares the event installs without `--partial`) | ✅ | ✅ green |
| 03-08-T1, 03-08-T2 | 03-08 | 8 | HEVT-01 | T-03-23, T-03-24 | The cost fields carry only model data that Pi already holds, and an unknown input leaves a field out instead of sending 0 | unit + cucumber | `model-switch-cost.test.ts`, `post-model-switch.test.ts`; `features/hook/model-switch.feature` (the cost fields `cache_ttl`, `prompt_cache_warm`, `estimated_cache_write_usd` with their formulas, and each case that leaves one out; `pricing` and `prompt_id` are never sent) | ✅ | ✅ green |
| 03-07-T1, 03-07-T2 | 03-07 | 7 | HEVT-01 | T-03-20, T-03-21, T-03-22 | The resume run never throws past `session_start` (NFR-2); the resume check reads only what Pi already loaded; a switch by another extension reads `command` | unit + cucumber | `model-switch.test.ts`, `model-resume.test.ts`; `features/hook/model-switch.feature` (the terminal sources `command` and `picker`; `resume` after the `SessionStart` dispatch when the restored model differs from the settings default, and no event in each gap case) | ✅ | ✅ green |
| 03-05-T1 | 03-05 | 5 | HEVT-02 | T-03-17 | A plugin regular expression is tested only against the 28 names, with the pattern the runtime compiles | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/components/hooks/partition.test.ts` (never-match: an exact list with no table name, a regular expression that matches no table name, an invalid pattern; `*` and `""` never; a handler whose type never runs reports only the type) | ✅ add cases | ✅ green |
| 03-04-T1, 03-04-T2 | 03-04 | 4 | HEVT-02 | T-03-14, T-03-15 | The new reason enters every closed set, the wire record, and the regenerated schema in one commit; the two catalog states wait for their producer in 03-05 | unit + architecture | `test/shared/notification-types.test.ts`, `notify-reasons.test.ts`, `notification-wire.test.ts`, `test/architecture/notify-closed-set-locks.test.ts`, `compat-01-no-expansion.test.ts`, the catalog tests under `test/architecture/catalog-uat/` (the reason `hook matcher mismatch`; the states `success-with-hook-matcher-mismatch` and `available-with-hook-matcher-mismatch-note`) | ✅ add cases | ✅ green |
| 03-05-T1, 03-05-T2 | 03-05 | 5 | HEVT-02 | T-03-16 | The matcher text in a row reason, an `info` note, or a debug line is escaped and cannot forge a line | unit + cucumber | `test/orchestrators/plugin/shared.test.ts`, `install-outcome.test.ts`, `info.test.ts`, and the resolver chain's tests; `features/hook/model-switch.feature` (three install scenarios: the row carries `{hook matcher mismatch}` with no `--partial`; two `info` scenarios: one note for each matcher, and the invalid pattern named) | ✅ / ✅ | ✅ green |
| 03-02-T1 | 03-02 | 2 | HEVT-02 | — | N/A | cucumber | `features/hook/model-switch.feature` (a target with no canonical name runs every hook, whatever its matcher; a matcher on the raw id of a named target does not run) | ✅ | ✅ green |
| 03-03-T1 | 03-03 | 3 | HEVT-03 | T-03-09, T-03-12 | A hook that never ends holds a prompt for at most 5 seconds; a late result of an older switch is never sent | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/runtime.test.ts` and `event-router.test.ts` (the slot; last switch wins; a late result of an older switch is dropped; the wait with a wait time passed as a parameter; a bridge load empties the slot) | ✅ add cases | ✅ green |
| 03-03-T1 | 03-03 | 3 | HEVT-03 | T-03-11 | A long hook text goes through the saved-output path | cucumber | `features/hook/model-switch.feature` (the text reaches the next request once, labeled `PostModelSwitch hook additional context:`; plain output and `hookSpecificOutput.additionalContext`; a hook still running after 5 seconds misses that request and its text goes with the next; after two switches only the last target's text is sent) | ✅ | ✅ green |
| 03-03-T1, 03-03-T2 | 03-03 | 3 | HEVT-03 | T-03-13 | A rejected run or a failing notice never throws past the event (NFR-2) | unit + cucumber | `model-switch.test.ts`, `dispatch.test.ts`; `features/hook/model-switch.feature` (`systemMessage` is shown to the user and not sent; a failing hook shows a notice and sends nothing; a top-level `additionalContext` is ignored) | ✅ | ✅ green |
| 03-03-T1 | 03-03 | 3 | HEVT-03 | T-03-12 | A switch before a reload sends nothing after it | cucumber | `features/hook/model-switch.feature` "A reload empties the PostModelSwitch hook context of an earlier switch" (it fails before the change on the `ctx-haiku` part; SUMMARY.md records the guard mutation that keeps the slot on `globalThis` across loads and its failing output) | ✅ | ✅ green |
| 03-03-T2 | 03-03 | 3 | HEVT-03 | — | N/A | cucumber | `features/hook/model-switch.feature` "A PostModelSwitch hook that answers continue false stops nothing" and "A PostModelSwitch hook that answers decision block blocks nothing" (both pass before the change; SUMMARY.md records the guard mutation of each and its failing output) | ✅ | ✅ green |
| 03-01-T2 | 03-01 | 1 | HEVT-04 | — | N/A | unit + cucumber | `test/domain/components/hook-events.test.ts`; `features/hook/configuration.feature` (a plugin that declares `PreModelSwitch` is `partially-available {unsupported hooks}`, and `info` flags the event as unsupported) | ✅ | ✅ green |
| 03-06-T1, 03-06-T2, 03-06-T3 | 03-06 | 6 | HEVT-02 | T-03-18, T-03-19 | Each verb that installs, enables, imports, applies, or updates a plugin names the mismatch on its row; the debug line escapes the matcher text | unit + cucumber | the owner tests of `orchestrators/plugin/shared.ts`, `install-outcome.ts`, `install-cascade.ts`, `install-cascade.messaging.ts`, `enable-disable.ts`, `update-row.ts`, `update-swap.ts`, `orchestrators/reconcile/apply.ts`, `apply-outcomes.ts`, `notify.ts`, and `orchestrators/import/execute.ts`; `features/plugin/apply.feature`, `install-dependencies.feature`, `enable.feature`, `import.feature`, `update.feature`, and `features/hook/model-switch.feature` (each row carries `{hook matcher mismatch}`) | ✅ add cases | ✅ green |
| 03-09-T1, 03-09-T2, 03-09-T3 | 03-09 | 9 | HEVT-01, HEVT-02, HEVT-03, HEVT-04 | T-03-25, T-03-26 | The evidence file holds no machine path; each decision row says it awaits the maintainer's review | grep + markdown lint | the grep gates of 03-09, then `pre-commit run mdformat` and `markdownlint-cli2` on the changed files under `docs/` (`PreModelSwitch` and the unreported sources named as Pi gaps with no request to Pi; the recorded rules of D-RG3-01 to D-RG3-05; no document says that PostModelSwitch is not run: `docs/hooks-compatibility.md` lines 110, 265, and 653, the comparisons, and closed notes in the parity PRD and the parity research) | ✅ | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

No task installs a framework. Each file below landed with the task that needs it, in the same commit as its consumer (the commit hook runs direct coverage and dead-code checks on staged pairs).

- [x] `test/domain/components/hooks/claude-model-names.test.ts` — the pair of the canonical-name module, for HEVT-01 and HEVT-02
- [x] `test/bridges/hooks/payloads/post-model-switch.test.ts` — the pair of the payload translator (the file and export names are pinned by `test/architecture/hooks-translators.test.ts`)
- [x] `test/bridges/hooks/model-switch.test.ts` — the pair of the event's own handler module
- [x] `test/bridges/hooks/model-resume.test.ts` — the pair of the resume check
- [x] `test/bridges/hooks/model-switch-cost.test.ts` — the pair of the cost fields
- [x] `features/hook/model-switch.feature` — the scenarios of HEVT-01 to HEVT-03; their steps that change the model go in the existing `features/step_definitions/model.steps.ts`, and the hook steps reuse the modules under `features/step_definitions/hook/` (the HEVT-04 scenario goes in the existing `features/hook/configuration.feature`)
- [x] Harness: more scripted models (`claude-opus-4-6` and `claude-haiku-4-5`, which have a canonical name, beside `faux-1`, which has none), with a cache lifetime and a price for the cost scenarios
- [x] Harness: a step that changes the session model, and a launch option that skips the forced `set_model faux-1` for a resumed session
- [x] Harness: a pi-subagents child launch with an extra model, and a step that switches the model and then prompts, whose prompt and run-waiting code move to `features/lib/turn-records.ts`

---

## Manual-Only Verifications

All phase behaviors have automated verification.

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 30s for a unit run (one run of `model-switch.feature` takes about 50 seconds, because each scenario starts Pi)
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** validated 2026-12-15 by an autonomous run

---

## Validation Audit 2026-12-15

| Metric | Count |
|--------|-------|
| Gaps found | 3 |
| Resolved | 3 |
| Escalated | 0 |

The audit read the assertions of each mapped test and broke the source in about 33 places. Three breaks passed the tests: the resume check and the scoped default compared a model by id and not by provider, and the cache lifetime took a value above one hour as `1h`. Commit `1ea32966` adds a case for each. Two code paths cannot fail a test: the child check on the resume path stands behind the `SessionStart` check, and the role check of a cache touch repeats the provider check.

Three fixes of the code review have unit cases and no scenario, because the harness cannot send a message during the wait or carry a 50 KB matcher: the prompt context kept during the wait, the single wait, and the pattern whose test throws.
