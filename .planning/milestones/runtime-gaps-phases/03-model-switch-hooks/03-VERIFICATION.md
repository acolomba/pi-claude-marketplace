---
phase: 03-model-switch-hooks
verified: 2026-12-15T23:59:00Z
status: passed
score: 5/5 must-haves verified
covered_files:
  - ".planning/phases/03-model-switch-hooks/03-01-PLAN.md"
  - ".planning/phases/03-model-switch-hooks/03-01-SUMMARY.md"
  - ".planning/phases/03-model-switch-hooks/03-02-PLAN.md"
  - ".planning/phases/03-model-switch-hooks/03-02-SUMMARY.md"
  - ".planning/phases/03-model-switch-hooks/03-03-PLAN.md"
  - ".planning/phases/03-model-switch-hooks/03-03-SUMMARY.md"
  - ".planning/phases/03-model-switch-hooks/03-04-PLAN.md"
  - ".planning/phases/03-model-switch-hooks/03-04-SUMMARY.md"
  - ".planning/phases/03-model-switch-hooks/03-05-PLAN.md"
  - ".planning/phases/03-model-switch-hooks/03-05-SUMMARY.md"
  - ".planning/phases/03-model-switch-hooks/03-06-PLAN.md"
  - ".planning/phases/03-model-switch-hooks/03-06-SUMMARY.md"
  - ".planning/phases/03-model-switch-hooks/03-07-PLAN.md"
  - ".planning/phases/03-model-switch-hooks/03-07-SUMMARY.md"
  - ".planning/phases/03-model-switch-hooks/03-08-PLAN.md"
  - ".planning/phases/03-model-switch-hooks/03-08-SUMMARY.md"
  - ".planning/phases/03-model-switch-hooks/03-09-PLAN.md"
  - ".planning/phases/03-model-switch-hooks/03-09-SUMMARY.md"
covered_digest: "v4:sha256:8cdc34deb7dcbede7f55e45596c1e095989de60ae2f5e2d1f48eae6c8ebacabc"
behavior_unverified: 0
overrides_applied: 0
---

# Phase 3: Model Switch Hooks Verification Report

**Phase Goal:** A plugin's `PostModelSwitch` hook runs after the session model changes, reads Claude Code's input, and its text reaches the model with the next request. `PreModelSwitch` is reported as unsupported, as a named Pi gap.
**Verified:** 2026-12-15 (branch `features/runtime-gaps`, HEAD `4ad292a7`)
**Status:** passed
**Re-verification:** No, initial verification

## Goal Achievement

### Observable Truths (the five roadmap success criteria)

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | When the session model changes, a `PostModelSwitch` hook runs for each source that Pi reports. Its stdin carries `from_model`, `to_model`, `requested_model`, and `source`; a field Pi cannot supply is left out by the recorded rule; a plugin that declares the event is no longer partial for it (HEVT-01). | VERIFIED | Code: `bridges/hooks/model-switch.ts` `modelSelectHandlerFor` is registered on `model_select` (`event-router.ts` 1946-1955, gated by `dispatchesInCurrentSession("PostModelSwitch")`); `TERMINAL_SOURCES` maps `set` to `command` and `cycle` to `picker`, RPC mode gives `sdk`, `restore` runs nothing; `resumeModelSwitchFor` runs after the `SessionStart` dispatch for Claude source `resume` (`event-router.ts` 1783-1785), deciding through `model-resume.ts` `resumedModelSwitch`. `payloads/post-model-switch.ts` spreads each optional field only when defined (never `null`, no `pricing`, no `prompt_id`); `from_model` is absent without a previous model. Admission rows exist in every forced table (`hook-events.ts` `BUCKET_A_EVENTS` and `MATCHER_RULES`, `handler-types.ts`, `timeout.ts` 30 s, `hook-payload.ts` translator and required fields `to_model`,`source`, `wire-protocol.ts`, child policy `suppress`). Scenarios (`features/hook/model-switch.feature`): "A model switch runs the PostModelSwitch hook with the switch in its input" (from, to, requested, source `sdk`, `context_tokens` 0), "Cycling the model in RPC mode ... source sdk", "Switching the model in the terminal ... source command and cycling runs it with source picker", "Continuing a saved session on another model runs the PostModelSwitch hook with source resume after the SessionStart hook", "A model switch in a pi-subagents background child runs no PostModelSwitch hook", and the cost-field scenarios ("... sends the cache lifetime and the estimated cache write cost", "... reports a warm prompt cache", "... a cold prompt cache", "With long cache retention ..."). Not partial: `features/hook/configuration.feature` "Info on a plugin with a PostModelSwitch hook names the plugin available" and "A plugin whose only hook listens to PostModelSwitch installs without --partial". I ran `model-switch.test.ts` 48/48, `model-resume.test.ts` 18/18, `model-switch-cost.test.ts` 42/42, `payloads/post-model-switch.test.ts` 4/4, all passing. |
| 2 | A `PostModelSwitch` matcher matches through the recorded rule from a Pi model id to Claude Code's name. A matcher that the rule can never satisfy is reported at install (HEVT-02). | VERIFIED | Rule: `domain/components/hooks/claude-model-names.ts` `canonicalModelName` (28-name table pinned to 2.1.346, fold of D-RG3-01); `startSwitchRun` filters with `canonical === undefined \|\| matcherFiresOnCommandName(entry.matcher, canonical)`, so a target with no name runs every hook. Report: `matchersMatchingNoModelName` (one `node:vm` run per plugin, 500 ms total; a pattern with no verdict, or whose test throws, gets no reason), called once by `matcherMismatchedHooks`/`composeHooks`; the reason `hook matcher mismatch` is in the closed set (84 members) with schema, wire, catalog, and `docs/json-output.md`. Scenarios: "A PostModelSwitch matcher compares the canonical model name and not the model id", "A switch to a model with no Claude Code name runs every PostModelSwitch hook", the install and info scenarios (`model-switch.feature` 595-755: valid mismatch, regex mismatch, invalid pattern, time-out cases, two `info` note scenarios, apply missing dependency), and the per-verb scenarios in `apply.feature` (2), `enable.feature`, `import.feature`, `install-dependencies.feature`, `update.feature`. I ran `claude-model-names.test.ts` 317/317 (the 289 appendix ids included). |
| 3 | Text that the hook returns, as `additionalContext` or as plain output, reaches the model with the next request. After several switches, only the last target's text is sent (HEVT-03). | VERIFIED | `runtime.ts` slot (`beginModelSwitch`, `clearModelSwitch`, `peekModelSwitchSlot`, `takeModelSwitchSlot`, `claimWait`, `settled`); `startSwitchRun` empties the slot first and stores a run that never rejects; `event-router.ts` `takeModelSwitchPart` waits at most `MODEL_SWITCH_WAIT_MS` (5 s) once, then `hookContextPart("PostModelSwitch", ...)` gives `PostModelSwitch hook additional context: <values joined by \n>`, placed first in the hidden hook-context message; a bridge load empties the slot (`preparePendingContextForRegistration`). Scenarios: "The PostModelSwitch hook context reaches the next request once", "Plain output ... reaches the next request", "A top-level additionalContext ... is not sent", "After two model switches only the last target sends its hook context", "A late result of an older model switch is dropped", "A prompt waits at most 5 seconds ... the next request carries the late text", "A long PostModelSwitch hook context is saved to a file", "A reload empties ...", "A model switch after the plugin is uninstalled drops the hook context of an earlier switch", and the notice scenarios (systemMessage, exit 2, failure, `continue: false`, `decision: block`). |
| 4 | A plugin that declares `PreModelSwitch` reports the event as unsupported, as a named Pi gap, with no request to Pi (D-RG-02; HEVT-01, HEVT-04). | VERIFIED | `PreModelSwitch` is absent from `BUCKET_A_EVENTS` (comment at `hook-events.ts` 32 names it). Scenario "Info on a plugin with a PreModelSwitch hook and a PostModelSwitch hook names only PreModelSwitch unsupported" (`configuration.feature` 313) plus the unsupported-list row at line 223. `docs/hooks-compatibility.md` 111, 329, 349 name it a Pi gap (no cancellable event before a model change). No `model_before_select` request is drafted anywhere under `docs/`, and the ROADMAP sentence was removed. Old pre-milestone files `.planning/research/FEATURES.md` and `SUMMARY.md` still list a Pi request as a research idea; they predate D-RG-02 and are not phase deliverables. Sources Pi never reports (`auto`, the selector's `picker`, `restore`) are named gaps in the same document. |
| 5 | Each behavior has a cucumber scenario that fails without the change. | VERIFIED (with the limits below) | Every behavior of criteria 1 to 4 has a committed scenario (named above). Red evidence is in the SUMMARY files and `03-REVIEW-FIX.md`: 03-01 four scenarios red at `Then the result has these fields:`; 03-02 `5 scenarios (1 passed, 4 failed)`, the child guard proved by mutation (guard removed, scenario failed); 03-03 task 1 `13 scenarios (4 passed, 9 failed)` (the eight delivery scenarios plus the canonical-name one) and task 2 `5 (2 passed, 3 failed)`, with the two no-effect scenarios (`continue: false`, `decision: block`) and the reload scenario proved by mutation; 03-05 3 and 2 scenarios red; 03-06 six per-verb scenarios red; 03-07 terminal and resume scenarios red (resume call stubbed out); 03-08 cost, warm, and cold scenarios red, long-retention proved by mutation `cacheRetention({})`; review fixes WR-01 (unit and scenario red), WR-04 (unit and scenario red, the install step timed out), WR2-01 (scenario run red against the old source). 03-04 and 03-09 change nothing a user can see in a scenario and say so; 03-04 is proved by the catalog contract tests. |

**Score:** 5/5 truths verified, 0 present but behavior-unverified.

### Criterion 5: the three behaviors with a unit case and no scenario

`03-REVIEW-FIX.md` records three behaviors proved by unit cases only: the prompt context kept during the wait (CR-01), the single wait (WR-02), and a pattern whose test throws (T-03-27). Each comes from a review fix, not from a behavior of criteria 1 to 4. The behaviors of criteria 1 to 4 each keep their scenario, including "A prompt waits at most 5 seconds ... the late text" and "A late result ... is dropped", which do not depend on a second wait. The three exceptions have recorded reasons: the harness allows one RPC request in flight and Pi answers the prompt only after `before_agent_start` returns (CR-01); without a timing assertion the single wait gives the same output (WR-02); no short pattern throws and the step takes its file as one doc string (T-03-27). The orchestrator's ruling allowed the unit case alone. I judge criterion 5 to hold for the phase goal. A reader should know these three are not guarded by a scenario.

### Required Artifacts

| Artifact | Expected | Status | Details |
| --- | --- | --- | --- |
| `bridges/hooks/model-switch.ts` | `modelSelectHandlerFor`, `resumeModelSwitchFor`, run start | VERIFIED | 301 lines; both exports called from `event-router.ts`. |
| `bridges/hooks/model-resume.ts` | resume decision (D-RG3-04) | VERIFIED | 111 lines; a `--model` flag equal to the saved selection still resumes when the fresh model differs, as the 2026-12-15 correction states. |
| `bridges/hooks/model-switch-cost.ts` | cost fields (D-RG3-03) | VERIFIED | 146 lines; imported by `model-switch.ts`. |
| `bridges/hooks/payloads/post-model-switch.ts` | translator | VERIFIED | Registered in `hook-payload.ts`. |
| `bridges/hooks/runtime.ts` slot | slot, one wait, never rejects | VERIFIED | `modelSwitchSlotOf` stores `run.then(settle, () => settle([]))`. |
| `domain/components/hooks/claude-model-names.ts` | fold, mismatch set | VERIFIED | 194 lines; used by the bridge and by `partition.ts`. |
| `domain/components/hook-events.ts` `MATCHER_RULES` | total rule table | VERIFIED | Keyed by `BucketAEvent`. |
| `docs/research/claude-model-switch-hooks.md`, `docs/hooks-compatibility.md` | evidence and compatibility rows | VERIFIED | Evidence file has 294 lines, the 289-id appendix, and the "Not verified" list; the compatibility document names `PreModelSwitch` a Pi gap. |
| `.planning/PROJECT.md` D-RG3-01 to D-RG3-05 | decision rows | VERIFIED | Lines 2844-2848, each marked settled autonomously and pending review. |
| `features/hook/model-switch.feature` | scenarios | VERIFIED | 33 scenarios. |

### Key Link Verification

| From | To | Via | Status |
| --- | --- | --- | --- |
| `pi.on("model_select")` | `modelSelectHandlerFor` | `event-router.ts` 1946-1955 | WIRED |
| `session_start` (resume) | `resumeModelSwitchFor` | after `await sessionStartHandler`, 1783-1785 | WIRED |
| `startSwitchRun` | slot | `runtime.beginModelSwitch` | WIRED |
| `before_agent_start` | slot | `takeModelSwitchPart` (5 s wait), first in the hidden message | WIRED |
| resolver | mismatch report | `composeHooks` -> `matcherMismatchedHooks` -> install, info, apply, enable, import, update rows | WIRED (scenarios per verb) |

### Data-Flow Trace (Level 4)

| Artifact | Data variable | Source | Produces real data | Status |
| --- | --- | --- | --- | --- |
| stdin of the hook | `from_model`, `to_model`, `source` | Pi's `ModelSelectEvent` | yes | FLOWING |
| stdin cost fields | `context_tokens`, `cache_ttl`, `estimated_cache_write_usd`, `prompt_cache_warm` | `ctx.getContextUsage()`, model data, session branch | yes, or left out | FLOWING |
| next request text | slot values | `contextValues(outcomes)` of the hook run | yes | FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Switch handler and resume | `node --import scripts/isolated-pi-home.mjs --test test/bridges/hooks/model-switch.test.ts` | 48 pass, 0 fail | PASS |
| Resume decision | same, `model-resume.test.ts` | 18 pass | PASS |
| Cost fields | same, `model-switch-cost.test.ts` | 42 pass | PASS |
| Name fold, 289 ids | same, `claude-model-names.test.ts` | 317 pass | PASS |
| Translator | same, `payloads/post-model-switch.test.ts` | 4 pass | PASS |
| Slot | same, `runtime.test.ts` | 70 pass | PASS |
| Scenarios and the whole gate | orchestrator's `npm run check` on `4ad292a7`, exit 0: 2,692 adapter and 249 builtin scenarios, 411 coverage records | cited, not rerun | PASS |

I ran no cucumber and no `npm run check`, as instructed. The scenario results rest on the orchestrator's cited run and on the red-run records.

### Probe Execution

SKIPPED: the phase declares no probe scripts.

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
| --- | --- | --- | --- | --- |
| HEVT-01 | 03-01, 03-02, 03-03, 03-07, 03-08, 03-09 | `PostModelSwitch` runs on `model_select`, input fields, no longer partial | SATISFIED | Criterion 1 |
| HEVT-02 | 03-01, 03-02, 03-04, 03-05, 03-06, 03-09 | matcher rule and install report | SATISFIED | Criterion 2 |
| HEVT-03 | 03-03, 03-09 | text reaches the next request, last switch wins | SATISFIED | Criterion 3 |
| HEVT-04 | 03-01, 03-09 | `PreModelSwitch` a named Pi gap | SATISFIED | Criterion 4 |

REQUIREMENTS.md marks all four `[x]` and `Complete` for Phase 3. HEVT-05 to HEVT-10 map to Phases 4, 9, and 16, so there are no orphaned requirements.

### Decisions Honored (03-CONTEXT.md)

| Decision | Status | Evidence |
| --- | --- | --- |
| D-RG3-01 canonical name, no-name runs all | Honored | `canonicalModelName`, `startSwitchRun` filter, scenarios 28 and 51. |
| D-RG3-02 mismatch report at info, no `--partial`, hook still runs | Honored | reason added to 84-member set; hook staged and runs for a no-name target. Amended by ruling: all patterns of a plugin under one 500 ms limit. |
| D-RG3-03 nearest value, never `null` | Honored | translator, cost module. |
| D-RG3-04 sources, `resume` derived at `session_start` | Honored | maps and `model-resume.ts`; `--model` correction implemented as recorded. |
| D-RG3-05 own slot, last wins, 5 s wait | Honored, amended by ruling | one wait only (WR-02), recorded in the PROJECT.md row. |

### Anti-Patterns Found

None. No `TBD`, `FIXME`, `XXX`, `TODO`, `HACK`, or `PLACEHOLDER` in the extension or feature files changed since `b457e05e`.

### Human Verification Required

None. The decisions D-RG3-01 to D-RG3-05 wait for the maintainer's review by design, and this does not by itself need human verification.

### Known and recorded, not gaps

BACKLOG HKMS-02, IMPORTHOOKREASON-01, HOOKMATCHRUN-01, and FORMESSAGESEP-01. HOOKMATCHRUN-01 is the one with the widest reach: a PostModelSwitch pattern whose test throws at a switch stops that switch's hooks, and the dispatch-time match has no time limit. It is a recorded follow-up outside criteria 1 to 5.

### Judgment calls

1. `status: passed`, not `human_needed`: no truth is behavior-unverified, since each delivery, ordering, and cleanup invariant has a scenario that was seen red, and the pending maintainer review of the decisions is not a verification item.
2. Scenario results are taken from the orchestrator's passing `npm run check`, and I confirmed the scenarios exist, assert real fields, and have recorded red runs or mutations. The two guard scenarios that pass without the change (`continue: false`, `decision: block`) and the child guard, reload, and long-retention scenarios are proved by mutation, not by a failure before the change.
3. Criterion 5 holds for the behaviors of criteria 1 to 4. The three unit-only fixes are review refinements, with recorded reasons for having no scenario.

---

_Verified: 2026-12-15_
_Verifier: Claude (gsd-verifier)_
