---
phase: 03-model-switch-hooks
plan: 01
subsystem: hooks
tags: [hooks, matcher, PostModelSwitch, PreModelSwitch, closed-set, cucumber]

requires: []
provides:
  - "MATCHER_RULES: one total table of matcher rules (tool, closed-set, name, model-name, none) that every matcher reader switches on"
  - "PostModelSwitch in ClaudeHookEvent and BUCKET_A_EVENTS, with a row in every forced table"
  - "translatePostModelSwitch and the PostModelSwitch stdin shape (payloads/post-model-switch.ts)"
  - "Four scenarios: admission in info, install without --partial, the PreModelSwitch gap, and the type mismatch"
affects: [03-02, 03-03, 03-04, 03-05, phase-4, phase-9]

actuals:
  tokens: 15600
  tasks: 2
  commits: 3
plan_head_before: b457e05eed19b5cabf5499d38032dbe397126c3b
plan_head_after: 40d688e032a897b6f246eb0a928e6061129de3b3

tech-stack:
  added: []
  patterns:
    - "A total rule table keyed by the admitted event, read by switches with no default arm, so a new event or a new rule fails to compile at each reader"

key-files:
  created:
    - extensions/pi-claude-marketplace/bridges/hooks/payloads/post-model-switch.ts
    - test/bridges/hooks/payloads/post-model-switch.test.ts
  modified:
    - extensions/pi-claude-marketplace/domain/components/hook-events.ts
    - extensions/pi-claude-marketplace/domain/components/hooks/partition.ts
    - extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts
    - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
    - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
    - extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts
    - extensions/pi-claude-marketplace/bridges/hooks/timeout.ts
    - extensions/pi-claude-marketplace/bridges/hooks/hook-payload.ts
    - extensions/pi-claude-marketplace/bridges/hooks/async-rewake/rewake-text.ts
    - extensions/pi-claude-marketplace/shared/concerns/hooks.ts
    - features/hook/configuration.feature
    - features/hook/handler-types.feature

key-decisions:
  - "MATCHER_RULES is the one table every matcher reader switches on; NON_TOOL_EVENT_FIELDS is removed and its field table lives in the MATCHER_RULES doc comment"
  - "PostModelSwitch is admitted with the model-name rule: parsed by parseNameMatcher, never dropped at install (D-RG3-02); it stays out of CompositeDispatchEvent, and no handler runs it until its model_select handler lands"

patterns-established:
  - "Event admission: add the member to ClaudeHookEvent, then fill each row the compiler asks for, then each test site that lists the events"

requirements-completed: [HEVT-01, HEVT-02, HEVT-04]

coverage:
  - id: D1
    description: "The four matcher readers switch on MATCHER_RULES with no behavior change"
    requirement: "HEVT-01"
    verification:
      - kind: unit
        ref: "test/bridges/hooks/event-router.test.ts#rebuildRoutingTables parses the matchers of every admitted event by the event's matcher rule"
        status: pass
      - kind: unit
        ref: "test/domain/components/hook-events.test.ts#publishes the matcher rule of every admitted event"
        status: pass
      - kind: other
        ref: "npm run test:cucumber:profile -- --profile adapter features/hook (367 passed before and after the refactor)"
        status: pass
    human_judgment: false
  - id: D2
    description: "PostModelSwitch is admitted: info reads available, and a plugin whose only hook is on it installs without --partial"
    requirement: "HEVT-01"
    verification:
      - kind: e2e
        ref: "features/hook/configuration.feature#Info on a plugin with a PostModelSwitch hook names the plugin available"
        status: pass
      - kind: e2e
        ref: "features/hook/configuration.feature#A plugin whose only hook listens to PostModelSwitch installs without --partial"
        status: pass
      - kind: unit
        ref: "test/architecture/closed-set-enrollment.test.ts#SCN-F025: BUCKET_A_EVENTS is the closed 12-entry admitted-event set"
        status: pass
    human_judgment: false
  - id: D3
    description: "A PostModelSwitch matcher never drops its group at install, an invalid pattern included, and a prompt hook on it reports a hook type mismatch"
    requirement: "HEVT-02"
    verification:
      - kind: unit
        ref: "test/domain/components/hooks/partition.test.ts#D-RG3-02: keeps every PostModelSwitch group, an invalid pattern included"
        status: pass
      - kind: e2e
        ref: "features/hook/handler-types.feature#A prompt hook on PostModelSwitch installs without --partial and reports a hook type mismatch"
        status: pass
    human_judgment: false
  - id: D4
    description: "PreModelSwitch stays unadmitted and flagged as unsupported"
    requirement: "HEVT-04"
    verification:
      - kind: e2e
        ref: "features/hook/configuration.feature#Info on a plugin with a PreModelSwitch hook and a PostModelSwitch hook names only PreModelSwitch unsupported"
        status: pass
      - kind: unit
        ref: "test/shared/concerns/hooks.test.ts (@ts-expect-error PreModelSwitch)"
        status: pass
    human_judgment: false
  - id: D5
    description: "translatePostModelSwitch sends only the present fields and never null, pricing, or prompt_id"
    requirement: "HEVT-01"
    verification:
      - kind: unit
        ref: "test/bridges/hooks/payloads/post-model-switch.test.ts"
        status: pass
    human_judgment: false

duration: 40min
completed: 2026-12-15
status: complete
---

# Phase 3 Plan 1: Matcher Rule Table and PostModelSwitch Admission Summary

**One total `MATCHER_RULES` table now drives the routed matcher parse, the install partition, the composite dispatch filter, and the plain-stdout rule, and `PostModelSwitch` is admitted with the `model-name` rule and a row in every forced table.**

## Performance

- **Duration:** about 40 min
- **Started:** 2026-12-15T13:42:00Z
- **Completed:** 2026-12-15T14:22:00Z
- **Tasks:** 2
- **Files modified:** 28 (2 created, 26 modified)

## Accomplishments

- `MATCHER_RULES` in `hook-events.ts` is declared `as const satisfies Readonly<Record<BucketAEvent, MatcherRule>>`. `routedMatcher`, the partition's `matcherCondition`, `entryFires` (through `CompositeMatcherRule`), and the plain-stdout record of `wire-protocol.ts` switch on it with no `default` arm. A new admitted event fails to compile in the table, and a new rule fails to compile in each switch.
- `NON_TOOL_EVENT_FIELDS` is gone. Its table of Claude fields and Pi mappings is now in the doc comment of `MATCHER_RULES`, with a `to_model` row for `PostModelSwitch`.
- `PostModelSwitch` is a member of `ClaudeHookEvent` and `BUCKET_A_EVENTS` (last). Its rows: matcher rule `model-name`, handler types `NO_MODEL_TYPES`, default timeout 30 seconds, translator `translatePostModelSwitch`, required fields `to_model` and `source`, no rewake match field, child policy `suppress`, and plain stdout as context. It is left out of `CompositeDispatchEvent`.
- `translatePostModelSwitch` copies `from_model` and `context_tokens` only when they are present, and never writes `null`, `pricing`, or `prompt_id` (D-RG3-03).
- Four new scenarios. Each failed before the source change and passes after it.

## Task Commits

1. **Task 1, commit A: route matchers through one rule table** - `a8cfd328` (refactor)
2. **Task 1, commit B: pick partition matcher conditions by rule** - `b7173bcd` (refactor)
3. **Task 2: admit PostModelSwitch hooks** - `40d688e0` (feat)

## Refactor proof

Both runs are `npm run test:cucumber:profile -- --profile adapter features/hook`.

- Before commit A, on `b457e05e` (clean tree): `367 scenarios (367 passed)`, `5027 steps (5027 passed)`.
- After commit B, on `b7173bcd`: `367 scenarios (367 passed)`, `5027 steps (5027 passed)`.

The counts match and nothing failed. The logs are `/tmp/claude-1000/s/146450685420/scratchpad/03-01-hook-before.log` and `/tmp/claude-1000/s/146450685420/scratchpad/03-01-hook-after.log`.

A first "before" run was started while the commit A edits were being made. Two scenarios failed in it with `MATCHER_RULES is not defined`, because Pi loaded a half-edited `dispatch.ts`. That run does not count. I saved the edits to the scratch directory, restored the four sources and two tests with `git checkout -- <path>`, ran the suite again on the clean base, and then copied the edits back. The result above is from that clean run.

The run after Task 2, on `40d688e0`, gives `371 scenarios (371 passed)` and `5065 steps (5065 passed)`: the 367 old scenarios plus the 4 new ones (`/tmp/claude-1000/s/146450685420/scratchpad/03-01-hook-final.log`).

## Scenarios seen red

Each was run alone, anchored by name, under the adapter profile, after it was written and before the Task 2 source change. All four failed at `Then the result has these fields:` (logs in `/tmp/claude-1000/s/146450685420/scratchpad/03-01-red/`):

1. `Info on a plugin with a PostModelSwitch hook names the plugin available` (`scenario-1.log`): the plugin read `partially-available` with `unsupported hooks`.
2. `A plugin whose only hook listens to PostModelSwitch installs without --partial` (`scenario-2.log`): the install failed with `A plugin operation has failed.`
3. `Info on a plugin with a PreModelSwitch hook and a PostModelSwitch hook names only PreModelSwitch unsupported` (`scenario-3.log`): the hooks field listed both events as lenient and unsupported.
4. `A prompt hook on PostModelSwitch installs without --partial and reports a hook type mismatch` (`scenario-4.log`): the install failed with `A plugin operation has failed.`

## Verification

- Task 1 `<verify>`: all passed on `b7173bcd`. This covers the owner tests, direct coverage for the five pairs, every grep, the two `refactor(` subjects, and the `features/hook` run.
- Task 2 `<verify>`: all passed. This covers the 15 owner test modules, direct coverage for the nine pairs, every grep, `npm run check:features`, the four anchored runs (each printed `1 scenario (1 passed)`), and the `configuration`, `handler-types`, and `matchers` features (`34 scenarios (34 passed)`).
- Plan `<verification>`: the two architecture tests passed (14 of 14). `check:static` passed in the commit hook of each commit. `features/hook` passed (371 of 371).
- A wider run of `test/bridges/hooks/**`, `test/domain/**`, `test/architecture/**`, `info.test.ts`, and `test/shared/concerns/hooks.test.ts` passed: 6997 of 6997.
- The registration counts of `event-router.test.ts` (15 and 30) did not change. No `pi.on` was added.

## Files Created/Modified

- `bridges/hooks/payloads/post-model-switch.ts`: new. `PostModelSwitchEvent`, `PostModelSwitchStdin`, `translatePostModelSwitch`.
- `domain/components/hook-events.ts`: `MatcherRule`, `MATCHER_RULES`, the `PostModelSwitch` member, `NON_TOOL_EVENT_FIELDS` removed, comments updated.
- `domain/components/hooks/partition.ts`: `matcherCondition` switches on the rule, and `closedSetMatcherCondition` is split out.
- `bridges/hooks/event-router.ts`: `routedMatcher` switches on the rule. `CHILD_EVENT_POLICY.PostModelSwitch` is `suppress`.
- `bridges/hooks/dispatch.ts`: `CompositeMatcherRule`. `entryFires` switches on it, and `matchValueFires` is split out. `CompositeDispatchEvent` leaves out `PostModelSwitch`.
- `bridges/hooks/wire-protocol.ts`: the total `PLAIN_STDOUT_IS_CONTEXT` record.
- `handler-types.ts`, `timeout.ts`, `hook-payload.ts`, `rewake-text.ts`, `shared/concerns/hooks.ts`: the `PostModelSwitch` rows.
- The test sites of the plan's step 5, plus one site the plan did not list (see Deviations).

## Decisions Made

- `entryFires` keeps today's check order: a view with a tool goes to `matcherFiresOnToolEvent` first, and then the switch on the rule runs. The `tool` arm shares the closed-set arm, `case "closed-set": case "tool":`, which is what today's chain returns for a PreToolUse view without a tool. The `closed-set` label comes first. With `tool` first, direct coverage counted the never-entered `tool` clause as an uncovered branch (420 of 421), because every PreToolUse view in production has a tool.
- The partition handles `tool` with an `if` before the match-all early return, as today, and then switches on the other rules.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] A test site the plan did not list**
- **Found during:** Task 2
- **Issue:** `test/bridges/hooks/event-router.test.ts`, "rebuildRoutingTables tolerates valid record keys and sparse arrays defensively", lists every routing bucket. It failed when the twelfth bucket appeared.
- **Fix:** I added `{ event: "PostModelSwitch", commands: [] }` to its expected list, in sorted order.
- **Files modified:** `test/bridges/hooks/event-router.test.ts`
- **Committed in:** `40d688e0`

**2. [Rule 1 - Bug] Import order in the first Task 2 commit attempt**
- **Found during:** the Task 2 commit
- **Issue:** The commit hook's ESLint run failed on `import-x/order` in `test/bridges/hooks/dispatch-exec.test.ts`, so no commit was made.
- **Fix:** `eslint --fix` on that file, then the commit again (not an amend).
- **Committed in:** `40d688e0`

**3. [Plan detail] The info hooks field shows no matcher for PostModelSwitch**
- **Found during:** Task 2, writing the scenarios
- **Issue:** The plan asked the info scenario to show "the hooks field naming the event and its matcher". The hook summary type keeps a matcher only for a tool event, so a non-tool event shows `{"event":"PostModelSwitch"}`, as the UserPromptExpansion twin shows `{"event":"UserPromptExpansion"}`.
- **Fix:** The scenario pins `[{"event":"PostModelSwitch"}]`. Showing the matcher would change the summary type of every non-tool event, which is outside this plan.

**4. [Plan detail] `requested_model` in the dispatch-exec translator case**
- **Found during:** Task 2
- **Issue:** The plan gave the case's event and fields as `{ to_model, source }`. `PostModelSwitchEvent` requires `requested_model`, as the plan's own field list does (only `from_model` and `context_tokens` are optional).
- **Fix:** The case also holds `requested_model: "claude-opus-4-6"`. The rewake-label case keeps the plan's two fields, because it only reads the label.

**Total deviations:** 2 auto-fixed (1 blocking, 1 bug) and 2 plan details.
**Impact on plan:** None on scope. Each change keeps the plan's intent.

## Issues Encountered

- The contaminated first "before" run, described under Refactor proof.

## Known Stubs

None. No handler runs `PostModelSwitch` yet, by design: plan 03-02 adds the `model_select` handler. The routing policy loop pins that the event dispatches nothing yet, in the main session and in a child.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Questionable decisions

1. **The removal of `NON_TOOL_EVENT_FIELDS` (as the plan said).** After the partition switch, no production code read the table, and fallow fails on an export that only a test reads. I deleted it and its test, and moved its field table into the doc comment of `MATCHER_RULES`. The other option was to keep it as a second total table that the compiler forces for each new event, but fallow would have needed an exemption, and this project adds none for that case.
2. **The `case "closed-set": case "tool":` label order in `entryFires`.** It keeps today's result for a PreToolUse view without a tool, and it keeps 100% branch coverage. With the other order, the empty `tool` clause shows as an uncovered branch. The other option was to make a missing tool return `false` in a separate `tool` arm. That is shorter, but it changes the answer of a path that the types allow, even though production never reaches it.
3. **The info scenario shows no matcher** (deviation 3). Showing the matcher of a non-tool event in `info` would be a new user-visible change for every such event. I left it out.
4. **The comment above `policyRuns`.** It said that no registration dispatches UserPromptExpansion yet, which is no longer true. I replaced it with the PostModelSwitch statement that the new early return needs. Plan 03-02 will change that statement again.

## Next Phase Readiness

- Ready for 03-02: the `model_select` handler can dispatch `PostModelSwitch` through `buildPayload` and the routed `name-set` or regex matchers. `matcherFiresOnCommandName` stays private in `dispatch.ts`, for 03-02 to move.

## Self-Check: PASSED

- FOUND: `extensions/pi-claude-marketplace/bridges/hooks/payloads/post-model-switch.ts`
- FOUND: `test/bridges/hooks/payloads/post-model-switch.test.ts`
- FOUND: commits `a8cfd328`, `b7173bcd`, `40d688e0` on `features/runtime-gaps`
