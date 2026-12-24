---
phase: 03-model-switch-hooks
plan: 08
subsystem: hooks
tags: [hooks, PostModelSwitch, prompt-cache, cost, cucumber]

requires:
  - phase: 03-model-switch-hooks
    provides: "`startSwitchRun`, the switch and resume runs, and the resume harness (03-07)"
provides:
  - "`bridges/hooks/model-switch-cost.ts` with `cacheRetention`, `cacheTtl`, `estimatedCacheWriteUsd`, and `promptCacheWarm`"
  - "`prompt_cache_warm`, `cache_ttl`, and `estimated_cache_write_usd` in `PostModelSwitchEvent` and `PostModelSwitchStdin`, in the probe's order, on every source, `resume` included"
  - "A defaulted `clock` parameter on `modelSelectHandlerFor` and `resumeModelSwitchFor`"
  - "Cucumber harness: an extra model can carry a prompt cache and prices (`ScriptedExtraModel`), and two steps start the profile Pi with such models, one with an inherited variable"
affects: [03-09]

actuals:
  tokens: 14800
  tasks: 2
  commits: 2
plan_head_before: be3b6826f1fee69321745d8131dd43ecdf5b2c6d
plan_head_after: cb01b93258e04c014f468fdb5755aec732213149

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - extensions/pi-claude-marketplace/bridges/hooks/model-switch-cost.ts
    - test/bridges/hooks/model-switch-cost.test.ts
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts
    - test/bridges/hooks/model-switch.test.ts
    - extensions/pi-claude-marketplace/bridges/hooks/payloads/post-model-switch.ts
    - test/bridges/hooks/payloads/post-model-switch.test.ts
    - features/lib/scripted-model/extension.ts
    - features/support/world.ts
    - features/step_definitions/model.steps.ts
    - features/hook/model-switch.feature

key-decisions:
  - "The cost fields follow Pi's own rules: the retention rule of its cache warming (`PI_CACHE_RETENTION` `long` reads the long lifetime), and the tier rule and the twice-input one-hour write rate of `calculateCost`"
  - "A cache touch is the saved time of the previous model's last answer or `cache_warm` usage entry; the branch is read once per switch, from the end, only when a PostModelSwitch hook is routed"
  - "The switch and resume handlers take a defaulted clock, so the unit cases never compare against the real clock"

patterns-established: []

requirements-completed: [HEVT-01]

coverage:
  - id: D1
    description: "A switch to a model with a prompt cache sends `cache_ttl` and `estimated_cache_write_usd`, and leaves out `prompt_cache_warm` when the model before has no prompt cache"
    requirement: "HEVT-01"
    verification:
      - kind: automated_ui
        ref: "features/hook/model-switch.feature#A switch to a model with a prompt cache sends the cache lifetime and the estimated cache write cost"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/model-switch-cost.test.ts#cacheTtl, estimatedCacheWriteUsd"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/model-switch.test.ts#D-RG3-03"
        status: pass
    human_judgment: false
  - id: D2
    description: "`prompt_cache_warm` reads true after an answer within the cache lifetime and false with no answer; the long retention reads `1h` and twice the input rate"
    requirement: "HEVT-01"
    verification:
      - kind: automated_ui
        ref: "features/hook/model-switch.feature#A switch from a model that answered within its cache lifetime reports a warm prompt cache"
        status: pass
      - kind: automated_ui
        ref: "features/hook/model-switch.feature#A switch from a model that has not answered reports a cold prompt cache"
        status: pass
      - kind: automated_ui
        ref: "features/hook/model-switch.feature#With long cache retention a switch sends the one-hour cache lifetime and its write cost"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/model-switch-cost.test.ts#promptCacheWarm"
        status: pass
    human_judgment: false
  - id: D3
    description: "No cost field is ever null, NaN, negative, or a guess, and `pricing` and `prompt_id` stay out"
    requirement: "HEVT-01"
    verification:
      - kind: unit
        ref: "test/bridges/hooks/model-switch-cost.test.ts#leaves the estimate out for"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/payloads/post-model-switch.test.ts#D-RG3-03: never sends null, pricing, or prompt_id"
        status: pass
    human_judgment: false

duration: 43min
completed: 2026-12-15
status: complete
---

# Phase 3 Plan 8: Cost fields of the PostModelSwitch input Summary

**A PostModelSwitch hook now gets `cache_ttl`, `estimated_cache_write_usd`, and `prompt_cache_warm`, estimated from Pi's model data and the session branch, and left out whenever Pi lacks an input.**

## Performance

- **Duration:** about 43 min
- **Started:** 2026-12-15T20:04Z
- **Completed:** 2026-12-15T20:47Z
- **Tasks:** 2
- **Files modified:** 10 (2 created, 8 modified)

## Accomplishments

- `model-switch-cost.ts` (new): `cacheRetention(env)` reads `long` only for `PI_CACHE_RETENTION=long`. `cacheTtl(model, retention)` maps a lifetime of 300 seconds to `5m` and 3600 seconds to `1h`, and anything else to nothing. `estimatedCacheWriteUsd(model, tokens, ttl)` is tokens times the cache write rate (`5m`) or twice the input rate (`1h`), over one million, from the highest tier whose threshold the tokens exceed. It is left out when the tokens, the lifetime, or the model is unknown, when both rates are 0, or when the amount is not finite or is negative. `promptCacheWarm(branch, model, retention, now)` finds the previous model's latest answer or `cache_warm` usage entry, from the end of the branch, and compares its age with the lifetime.
- `model-switch.ts`: `measuredFields` builds `context_tokens` and the three cost fields for a switch and for a resume. `process.env` is read at each switch. A switch reads the branch inside the run's builder, so only when a hook is routed. A resume reuses the branch it already read and gets the fresh model's prompt cache from `ctx.modelRegistry`. Both handlers take a defaulted `clock`.
- `payloads/post-model-switch.ts`: the event and the stdin carry the three fields, after `context_tokens`, in the probe's order. Each is copied only when present.
- Harness: an extra model can be an object with an id, a `promptCache`, and a `cost`. The provider copies the prompt cache to its registered model, and `faux-1` keeps none and a zero cost. New steps: `pi runs with the scripted model and these extra models:` and `pi inherits the variable {string} set to {string} and runs with the scripted model and these extra models:`.
- Four scenarios in `features/hook/model-switch.feature`: one for Task 1, three for Task 2.

## Task Commits

1. **Task 1: A switch to a model with a prompt cache sends its cache lifetime and the estimated write cost** - `50a92178` (feat)
2. **Task 2: The input says whether the previous model's prompt cache is warm, under either retention** - `cb01b932` (feat)

## Verification

- Task 1 `<verify>` chain: exit 0 (`/tmp/claude-1000/s/146450685420/scratchpad/03-08-verify-task1.txt`). It ran the three unit modules and their direct coverage (100%), the five greps, `check:features`, the title grep, the anchored run (`1 scenario (1 passed)`), and all of `model-switch.feature` under the adapter profile: 27 scenarios passed.
- Task 2 `<verify>` chain: exit 0 (`/tmp/claude-1000/s/146450685420/scratchpad/03-08-verify-task2.txt`). Same shape, with three anchored runs, each `1 scenario (1 passed)`, and 30 scenarios of `model-switch.feature` passed.
- Also run after each task: `test/bridges/hooks/event-router.test.ts` and `test/index.test.ts` (372 pass), and `npx fallow dupes` (exit 0). `npm run check:commit`, which includes `check:static`, passed in the pre-commit hook on both commits.
- Red runs:
  - `/tmp/claude-1000/s/146450685420/scratchpad/03-08-red-task1.txt`: the Task 1 scenario failed at `Then the hooks record these runs:`, because the run had no `cache ttl` and no `estimated cache write usd`. `context tokens` already read `2000`.
  - `/tmp/claude-1000/s/146450685420/scratchpad/03-08-red-task2-A-switch-from-a-model-that-ans.txt`: the warm scenario failed at the runs step with no `prompt cache warm` (`true` expected).
  - `/tmp/claude-1000/s/146450685420/scratchpad/03-08-red-task2-A-switch-from-a-model-that-has.txt`: the cold scenario failed at the runs step with no `prompt cache warm` (`false` expected).
  - `/tmp/claude-1000/s/146450685420/scratchpad/03-08-red-task2-With-long-cache-retention-a-sw.txt`: the long-retention scenario passed before the Task 2 source change (see deviation 1). `/tmp/claude-1000/s/146450685420/scratchpad/03-08-red-task2-long-mutation.txt` is its red run under the mutation `cacheRetention({})` in place of `cacheRetention(process.env)` in `model-switch.ts`: it read `5m` and `0.0075` where `1h` and `0.012` were expected. The file was then restored, and `git diff` showed no change.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The long-retention scenario could not fail before the Task 2 source change**
- **Found during:** Task 2
- **Issue:** Task 1's behavior list and action include the retention reader, and `model-switch.ts` passes `process.env` to it from Task 1 on. So the Task 2 scenario "With long cache retention a switch sends the one-hour cache lifetime and its write cost" passed before any Task 2 source change.
- **Fix:** I kept Task 1 as the plan writes it and showed the scenario red under a recorded mutation (the guard-scenario rule of the run): `cacheRetention({})` in `model-switch.ts`.
- **Files modified:** none (the mutation was reverted)
- **Commit:** `cb01b932`

**2. [Rule 1 - Bug] An empty stated column for an absent field**
- **Found during:** Task 1, the first green run
- **Issue:** I first stated `prompt cache warm` as an empty column. The runs step drops a stated column that no run has, so the table could not match. A field that a run has and the table leaves out shows up as an extra column, so leaving the column out already proves the field is absent.
- **Fix:** I removed the column from the Task 1 and long-retention tables before the commit.
- **Commit:** `50a92178`

**Total deviations:** 2. **Impact:** none on the behavior. The long-retention scenario is a guard of the Task 1 code.

## Questionable decisions

1. **A clock parameter on both handlers.** `modelSelectHandlerFor` and `resumeModelSwitchFor` gain a last parameter `clock`, defaulted to `() => Date.now()`. The unit-test rules prefer an injected clock to faking `Date`. The other option was the test runner's mock timers.
2. **Which time counts as a cache touch.** I use the saved time of the branch entry (after the answer arrived), not `AssistantMessage.timestamp`, which Pi sets when the request started. Claude Code counts from the later of the request and the response.
3. **Every answer counts.** An answer with stop reason `error` or `aborted` also counts as a touch. The other option is to count only answers that completed.
4. **`cache_ttl` maps the seconds, not the tier.** A short lifetime of 3600 seconds would read `1h`. Pi's registry has no such model today.
5. **The zero-price check reads the chosen tier.** The estimate is left out when the tier's input and cache write rates are both 0. Research answer Q2 names the base rates. The two agree unless a tier is free.
6. **A guard against a negative or infinite amount.** A `models.json` price could be negative or huge. The estimate is then left out. The plan notes forbid sending a negative number or `NaN`.
7. **0 tokens give an estimate of 0.** The cold scenario switches before any answer. Pi reports 0 context tokens there, so the run sends `context_tokens: 0` and `estimated_cache_write_usd: 0`. This matches Claude Code's first switch in the probe. The estimate is left out only when Pi reports no count.
8. **The resume reads the fresh model from the registry.** `resumedModelSwitch` returns plain provider and id keys, so `prompt_cache_warm` on a resume looks the fresh model up with `ctx.modelRegistry.find`. A model the registry does not know leaves the field out.
9. **Harness model rows.** The extra-models table always sets both lifetimes and the input and cache write prices. The output and cache read prices are 0. The object form of the extra-models file needs both `promptCache` and `cost`.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- `model-switch-cost.ts` and `model-switch-cost.test.ts` exist, and `git diff --name-only be3b6826..cb01b932` lists all 10 files.
- Commits `50a92178` and `cb01b932` are ancestors of HEAD, and `git rev-list --count be3b6826..HEAD` is 2.
