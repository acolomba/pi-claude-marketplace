---
phase: "3"
slug: "model-switch-hooks"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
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

The planner assigns the task IDs. Each row below is one behavior that a task must prove; the plans map their tasks to these rows.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| TBD | TBD | TBD | HEVT-01 | — | N/A | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/components/hooks/claude-model-names.test.ts` (the fold: every row of the research appendix, 289 ids, each with its name or with none) | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | HEVT-01 | — | N/A | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/payloads/post-model-switch.test.ts` (stdin fields: `from_model`, `to_model`, `requested_model`, `source`, `context_tokens`; each field that is left out) | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | HEVT-01 | T-03-xx | The `model_select` handler starts the hooks and returns; a rejection never leaves the handler (NFR-2) | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/model-switch.test.ts` (the handler is not awaited; the source map `set`, `cycle`, RPC; child suppression) | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | HEVT-01 | — | N/A | unit | the tests of each admission table (`hook-events`, `handler-types`, `timeout`, `hook-payload`, `rewake-text`, `event-router`, `hooks-translators`, `hooks-lifecycle`) with the new event's row; the four formerly unforced places keep today's behavior for today's events | ✅ add cases | ⬜ pending |
| TBD | TBD | TBD | HEVT-01 | — | N/A | cucumber | `npm run test:cucumber:profile -- --profile adapter features/hook/model-switch.feature` (a switch runs the hook; the stdin row; a plugin that declares the event installs without `--partial`) | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | HEVT-01 | — | N/A | unit + cucumber | `post-model-switch.test.ts`; `features/hook/model-switch.feature` (the cost fields `cache_ttl`, `prompt_cache_warm`, `estimated_cache_write_usd` with their formulas, and each case that leaves one out; `pricing` and `prompt_id` are never sent) | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | HEVT-01 | — | N/A | unit + cucumber | `model-switch.test.ts`; `features/hook/model-switch.feature` (the terminal sources `command` and `picker`; `resume` after the `SessionStart` dispatch when the restored model differs from the settings default, and no event in each gap case) | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | HEVT-02 | — | N/A | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/components/hooks/partition.test.ts` (never-match: an exact list with no table name, a regular expression that matches no table name, an invalid pattern; `*` and `""` never; a handler whose type never runs reports only the type) | ✅ add cases | ⬜ pending |
| TBD | TBD | TBD | HEVT-02 | T-03-xx | The matcher text in a row reason or an `info` note is escaped and cannot forge a line | unit + architecture + cucumber | `test/orchestrators/plugin/shared.test.ts`, `info.test.ts`, the catalog tests under `test/architecture/catalog-uat/`, `cross-surface-reason-parity.test.ts`; `features/hook/model-switch.feature` (the install row carries `{hook matcher mismatch}` with no `--partial`; `info` shows one note for each matcher) | ✅ / ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | HEVT-02 | — | N/A | cucumber | `features/hook/model-switch.feature` (a target with no canonical name runs every hook, whatever its matcher; a matcher on the raw id of a named target does not run) | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | HEVT-03 | T-03-xx | A hook that never ends holds a prompt for at most 5 seconds | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/runtime.test.ts` and `event-router.test.ts` (the slot; last switch wins; a late result of an older switch is dropped; the wait with a wait time passed as a parameter; a bridge load empties the slot) | ✅ add cases | ⬜ pending |
| TBD | TBD | TBD | HEVT-03 | — | N/A | cucumber | `features/hook/model-switch.feature` (the text reaches the next request once, labeled `PostModelSwitch hook additional context:`; plain output and `hookSpecificOutput.additionalContext`; a hook still running after 5 seconds misses that request and its text goes with the next; after two switches only the last target's text is sent) | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | HEVT-03 | — | N/A | unit + cucumber | `model-switch.test.ts`; `features/hook/model-switch.feature` (`systemMessage` is shown to the user and not sent; a failing hook shows a notice and sends nothing; a top-level `additionalContext` is ignored) | ❌ W0 | ⬜ pending |
| TBD | TBD | TBD | HEVT-04 | — | N/A | unit + cucumber | `test/domain/components/hook-events.test.ts`; `features/hook/configuration.feature` or `model-switch.feature` (a plugin that declares `PreModelSwitch` is `partially-available {unsupported hooks}`, and `info` flags the event as unsupported) | ✅ / ❌ W0 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

No task installs a framework. The files below do not exist yet, and each lands with the task that needs it, in the same commit as its consumer (the commit hook runs direct coverage and dead-code checks on staged pairs).

- [ ] `test/domain/components/hooks/claude-model-names.test.ts` — the pair of the canonical-name module, for HEVT-01 and HEVT-02
- [ ] `test/bridges/hooks/payloads/post-model-switch.test.ts` — the pair of the payload translator (the file and export names are pinned by `test/architecture/hooks-translators.test.ts`)
- [ ] `test/bridges/hooks/model-switch.test.ts` — the pair of the event's own handler module
- [ ] `features/hook/model-switch.feature` and `features/step_definitions/hook/model-switch.steps.ts` — the scenarios of HEVT-01 to HEVT-04
- [ ] Harness: more scripted models (`claude-opus-4-6` and `claude-haiku-4-5`, which have a canonical name, beside `faux-1`, which has none), with a cache lifetime and a price for the cost scenarios
- [ ] Harness: a step that changes the session model, and a launch option that skips the forced `set_model faux-1` for a resumed session

---

## Manual-Only Verifications

All phase behaviors have automated verification.

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
