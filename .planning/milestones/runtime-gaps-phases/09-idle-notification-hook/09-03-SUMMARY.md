---
phase: 09-idle-notification-hook
plan: 03
subsystem: hooks
tags: [hooks, notification, idle_prompt, matcher-mismatch, plugin-info, async-rewake]
status: complete
requires:
  - phase: 03-model-switch-hooks
    provides: "`matchersMatchingNoModelName`, its one vm run under 500 ms, and the `hook matcher mismatch` reason with its install row and info note (D-RG3-02)"
  - phase: 09-idle-notification-hook
    provides: "09-01: `Notification` admitted, `MATCHER_RULES.Notification`, and the `Notification` rows of the dispatch tables"
provides:
  - "`domain/components/hooks/name-verdicts.ts`: `matchersMatchingNoName`, `NameMatchers`; one vm run tests every pattern of a plugin, of both events, against its own list of names (D-RG3-02, D-RG9-03)"
  - "`CLAUDE_MODEL_NAME_LIST` (`claude-model-names.ts`) and `IDLE_NOTIFICATION_TYPE` (`hook-events.ts`)"
  - "`MatcherMismatchedHook.event` widened to `\"PostModelSwitch\" | \"Notification\"`; `matcherMismatchedHooks` lists PostModelSwitch rows first, then Notification rows"
  - "the Notification text of `hookMatcherMismatchText`"
  - "`distinctMatchers` in `orchestrators/plugin/info.ts` keyed by event and matcher"
  - "the `Notification` guard of `finalizeChild` in `bridges/hooks/async-rewake/registry.ts` (D-RG9-02)"
  - "two scenarios in `features/hook/idle-notification.feature` (now four)"
affects: [09-04, 09-05, 09-06, 09-07]
tech-stack:
  added: []
  patterns: []
key-files:
  created:
    - extensions/pi-claude-marketplace/domain/components/hooks/name-verdicts.ts
    - test/domain/components/hooks/name-verdicts.test.ts
  modified:
    - extensions/pi-claude-marketplace/domain/components/hooks/claude-model-names.ts
    - extensions/pi-claude-marketplace/domain/components/hook-events.ts
    - extensions/pi-claude-marketplace/domain/components/hooks/partition.ts
    - extensions/pi-claude-marketplace/domain/resolver-types.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts
    - test/domain/components/hooks/claude-model-names.test.ts
    - test/domain/components/hooks/partition.test.ts
    - test/orchestrators/plugin/shared.test.ts
    - test/orchestrators/plugin/info.test.ts
    - test/architecture/compat-01-no-expansion.test.ts
    - test/bridges/hooks/async-rewake/registry.test.ts
    - features/hook/idle-notification.feature
key-decisions:
  - "D-RG9-03 applied: a Notification matcher that cannot match `idle_prompt` gets the existing `hook matcher mismatch` reason at install and one note in `plugin info`; the plugin installs without `--partial`"
  - "D-RG3-02 kept: all regular-expression matchers of one plugin, of PostModelSwitch and Notification together, run in one vm run under one 500 ms limit"
  - "D-RG9-03 info: `distinctMatchers` keys on the JSON pair of event and matcher; notes follow the mismatch rows, PostModelSwitch first (questionable decision 9.20)"
  - "D-RG9-02 applied: `finalizeChild` drops the answer, the summary, and the exit 2 wake of a background Notification hook, on every exit code, with one debug line (questionable decision 9.21)"
requirements-completed: []
duration: 62min
completed: 2026-12-19
actuals:
  tokens: 11700
  tasks: 3
  commits: 3
plan_head_before: b610349fab7c6f93aad5a446e206e79742f8f099
plan_head_after: 9b04d32d0071b78dbced6ef94d361d26b0f17790
---

# Phase 9 Plan 03: Notification Matcher Mismatch and Background Drop Summary

A `Notification` hook whose matcher cannot match `idle_prompt`, such as `permission_prompt`, now installs with the existing `{hook matcher mismatch}` reason and shows one note in `plugin info`: `hook on Notification (matcher "permission_prompt") does not match idle_prompt, the one notification type that Pi raises: it never runs`. The verdict code moved out of the model-name module into `name-verdicts.ts`, so one vm run under one 500 ms limit still tests every pattern of a plugin, now of both events. `plugin info` keeps one note per event and matcher. The background registry drops everything that an `async` or `asyncRewake` `Notification` hook gives when it ends, so such a hook never answers the next call and never wakes the model.

HEVT-09 stays open. No idle hook runs from any Pi event yet: 09-04 wires the idle clock.

## Commits

| Task | Commit | Title |
|------|--------|-------|
| 1 | 172bd4b1 | feat(hooks): report a Notification matcher that cannot match idle_prompt |
| 2 | 9bbcbd9d | feat(hooks): note each event's mismatched matcher once in plugin info |
| 3 | 9b04d32d | fix(hooks): drop the answer and wake of a background Notification hook |

Task 1 was run by an earlier executor; Tasks 2 and 3 and this SUMMARY by a second one. Each commit hook (`check:commit`) passed on the first try. No commit deletes a file.

## Task 1: the verdict leaf and the Notification mismatch (172bd4b1)

- `name-verdicts.ts` (new) exports `NameMatchers` (`names`, `matchers`, both readonly string arrays) and `matchersMatchingNoName<T extends NameMatchers>(lists)`, which returns each list with its own fields and a `selectingNoName` set. Private: `PATTERN_TESTS_LIMIT_MS = 500`, the vm `Script` `SELECTS_NO_NAME`, `patternVerdicts(tests)`, and `PatternTest { source; names }`. It is the only module that imports `node:vm`.
- Rules as built: each list's matchers are deduped; a regular-expression matcher is listed only when its verdict is `true`; an invalid pattern and an exact list that names none of the list's names are always listed; `""` and `*` never. `selectingNoName` keeps input order. The removed function put the regex verdicts first; every caller only calls `.has`, so nothing visible changed.
- vm isolation: the context holds `tests` (plain host objects `{ source, names }`, with the names copied per list) and `verdicts`. The script builds each `RegExp` from a source string inside the context. A pattern is data, never code.
- `claude-model-names.ts`: the vm code and `matchersMatchingNoModelName` are gone; `CLAUDE_MODEL_NAME_LIST` (the 28 table names in table order) is exported; the header names `name-verdicts.ts`.
- `hook-events.ts`: `IDLE_NOTIFICATION_TYPE = "idle_prompt"`, right after `MATCHER_RULES`.
- `partition.ts`: `MatcherMismatchedHook.event` is `"PostModelSwitch" | "Notification"`; `matcherMismatchedHooks` makes one `matchersMatchingNoName` call with two lists, each built by the private `eventMatchers(supported, event, names)`.
- `shared.ts`: `hookMatcherMismatchText` picks the tail by `hook.event === "Notification"`; the invalid-pattern clause `is not a valid regular expression and` stays in front of either tail.
- Comments only: `domain/resolver-types.ts` and `test/architecture/compat-01-no-expansion.test.ts`.
- Scenario: `A plugin whose Notification matcher cannot match idle_prompt installs and reports a hook matcher mismatch`.

### Red records

- Unit, before the source existed: `name-verdicts.test.ts` and `claude-model-names.test.ts` failed at load (`ERR_MODULE_NOT_FOUND` for `name-verdicts.ts`; no export named `CLAUDE_MODEL_NAME_LIST`). `partition.test.ts` failed at load while `partition.ts` still imported the removed function.
- Scenario (adapter profile), with the changes staged and the line `eventMatchers(supported, "Notification", [IDLE_NOTIFICATION_TYPE]),` dropped: `1 scenario (1 failed)`, `10 steps (9 passed, 1 failed)`. The failing step was `Then the result lists these plugins:` (`features/step_definitions/command.steps.ts:263`): the row's `reasons` was `""`, not `hook matcher mismatch`. Line restored; `git diff --quiet -- extensions` exited 0; then `1 scenario (1 passed)`. The builtin profile does not run it (it runs only `@mcp` and `@builtin-only` scenarios).

### Guard mutations (each restored; `git diff --quiet -- extensions` exited 0 after each)

1. Dropped the Notification list line: the scenario above failed, and the unit case `D-RG9-03: lists the PostModelSwitch handlers first, then each handler under a Notification matcher that cannot match idle_prompt` failed.
2. `hook.event === "Notification"` made never-equal in `shared.ts`: the two Notification text cases failed; the PostModelSwitch case passed.
3. The vm script tested every pattern against the first list's names: `D-RG9-03: tests each list against its own names and keeps its own fields, in input order` failed.
4. One vm run per list instead of one for all: `D-RG3-02: a pattern that never ends leaves the later patterns of every list without a verdict` failed.

### Verify

The 11 named test files (1518 pass, 0 fail); direct coverage of the name-verdicts, claude-model-names, partition, shared, and hook-events pairs at 100%; `npm run typecheck`, `npm run lint`, `npm run fallow`, `npm run check:features`; the five count gates; the anchored scenario printed `1 scenario (1 passed)`.

## Task 2: one info note per event and matcher (9bbcbd9d)

- `distinctMatchers` in `orchestrators/plugin/info.ts` keys on `JSON.stringify([hook.event, hook.matcher])`; its JSDoc names the event and matcher and D-RG9-03.
- Two unit cases in `test/orchestrators/plugin/info.test.ts`, after the HEVT-02 / D-RG3-02 cases, with a local `idleMismatchNote` helper:
  - `D-RG9-03: info shows one note for a Notification matcher whose group holds two hooks`
  - `D-RG9-03: info shows one note for each event that holds the same matcher, PostModelSwitch first`. Its hooks.json names `Notification` before `PostModelSwitch`, so the case also pins that the notes follow the mismatch rows, not the file.
- Scenario `Info on a plugin whose Notification matcher cannot match idle_prompt shows one note for the matcher`: one `permission_prompt` group with two command hooks (`true` and `echo second`); `plugin notes` is the one Notification text, `plugin reasons` is empty, `plugin status` is `available`. The feature file holds four scenarios.

### Red records

- Unit, before the source change: the second case failed; the actual message held only the PostModelSwitch note, and the Notification note for `x` was missing. The first case passed already (a matcher-only key also gives one note for one group).
- Scenario (adapter profile), with the changes staged and the Notification list line of `matcherMismatchedHooks` dropped: `1 scenario (1 failed)`, `9 steps (8 passed, 1 failed)`. The failing step was `Then the result has these fields:` (`features/step_definitions/command.steps.ts:255`): the actual fields had no `plugin notes` row. Line restored from a copy; `git diff --quiet -- extensions` exited 0.

### Verify

`info.test.ts` (347 pass, 0 fail); direct coverage of the info pair passed; `npm run check:features`; the anchored scenario printed `1 scenario (1 passed)`; the citation loop printed no stale citation, so `docs/hooks-compatibility.md` was not changed; `test:cucumber:profile --profile adapter` over `idle-notification.feature` and `model-switch.feature`: `39 scenarios (39 passed)`, `504 steps (504 passed)`.

## Task 3: the background Notification guard (9b04d32d)

- In `finalizeChild` of `bridges/hooks/async-rewake/registry.ts`, after the terminal PID table write, the `outcome === undefined` return, the stale-generation check, and the mode check, and right before `EXIT_HANDLERS[exit.lane](entry, exit, outcome)`: when `entry.claudeEvent === "Notification"`, one `hookDebugLog` line, `async-hook: answer and wake of a background Notification hook dropped (<plugin>/Notification)`, then return. The child is retired as before.
- Three unit cases in `test/bridges/hooks/async-rewake/registry.test.ts`, after the plain-answer cases:
  - `D-RG9-02: a plain async Notification hook's answer after exit 0 reaches no call`
  - `D-RG9-02: a plain async Notification hook's answer after exit 2 reaches no call`
  - `D-RG9-02: an asyncRewake Notification hook that exits 2 shows nothing and wakes nothing` (with the Stop boundary open, so a sent wake would also set `stop_hook_active`)
  - Each asserts no `sendMessage`, no user notification, and exactly one drop line. The rewake case also asserts `isStopHookActive()` is `false`.

### Red records

- Before the guard, all three cases failed. The two plain cases got the two `claude-hook-async-response` messages (`remember`, `context`) with `deliverAs: "nextTurn"`. The rewake case got one `claude-hook-rewake` message `Wake: still idle` with `triggerTurn: true, deliverAs: "steer"`.
- Guard mutation (restored from a copy): the guard limited to the rewake lane, with the summary still shown before the return. All three cases failed: the plain cases on the sent answers, the rewake case on the user notification `idle seen`. So the notification assertion catches a summary that slips through.
- With the guard: the whole registry module passes (154 pass, 0 fail), so the existing UserPromptSubmit and PreToolUse cases still answer and wake.

### Delivery paths of a background Notification hook

The registry is the only code that delivers a background hook's result. `dispatchHookExec` sends every `async` or `asyncRewake` hook to `spawnAndRegister` and returns `noop` at once, so the dispatching turn sees nothing from it. After that:

| Path | Where | Reachable by a Notification hook? |
|------|-------|----------------------------------|
| stdout as context, `additionalContext`, `systemMessage` (plain lane) | `sendAsyncAnswer`, called only by `EXIT_HANDLERS.plain` | No: the guard returns before `EXIT_HANDLERS`. Unit cases for exit 0 and exit 2. |
| exit 2 wake, `rewakeMessage`, stderr and stdout as the wake text, `recordRewakeSent` (rewake lane) | `wakeOnExitTwo`, called only by `EXIT_HANDLERS.rewake` | No: same return. Unit case. |
| `rewakeSummary` shown to the user (rewake lane) | `notifyAsyncRewakeSummary` inside `wakeOnExitTwo` | No: same return. Unit case (`context.notifications` is empty). |
| a decision (`block`, `continue: false`) | none: a background hook's decision decides nothing (D-62-02); `asyncAnswerTexts` keeps only texts | No. |
| a timeout | `installTimerLadder` (rewake lane only; a plain hook has no timer) writes debug lines and signals the group; the exit then reaches `finalizeChild` | Only debug lines, then the guard. No notice reaches the user or the model. |
| a failure (spawn throw, no pid, child error, stream error) | debug lines in `spawnAndRegister`; a child error calls `finalizeChild` with no outcome, which returns before the guard | Only debug lines. `onFailure: "block"` is ignored for an async hook (`on-failure.ts`). |
| a reload, the reap, journal recovery | `shutdownInMemoryChildren`, `reapOrphans`, `recoverChildRow` | They stop or forget a child; none delivers output. A stale-generation exit returns before the guard. |

Each path that a Notification hook can still reach writes debug lines only, so none can start a run or arm the idle clock again. The synchronous lane is outside this registry: 09-04's idle clock runs the bucket through `collectBucketOutcomes` and discards the outcomes (its plan), and `PLAIN_STDOUT_IS_CONTEXT.Notification` is `false` (09-01).

### Verify

`registry.test.ts` (154 pass, 0 fail); direct coverage of the registry pair passed; `npm run typecheck`, `npm run lint`, `npm run fallow`; the count gate (`claudeEvent === "Notification"` once outside comments).

## Deviations from Plan

### From Task 1 (first executor)

1. **The feature description of `idle-notification.feature` was reworded (two lines to three).** It now also names the mismatch reason, as the cucumber rule asks that a description say what the feature protects. The earlier scenarios moved down one line; no doc cites the file.
2. **One extra text case in `shared.test.ts`** (`D-RG3-02: words a PostModelSwitch matcher with the model-name text`), to pin the PostModelSwitch sentence for a plain matcher.
3. **The moved model-name verdict cases are top level in `name-verdicts.test.ts`**, with no `describe` (the module has one entry point). They call `matchersMatchingNoName([{ names: CLAUDE_MODEL_NAME_LIST, matchers }])` through a small helper; every old assertion is unchanged.
4. **`partition.ts` gained a private helper `eventMatchers`**, so each list keeps its literal event type and the call stays one line per list.

### From Tasks 2 and 3

5. **[Rule 2 - test strength] A third registry case.** The plan asked for two Notification cases. The plain lane delivers its answer after any exit code, exit 2 included, so the plain case runs for exit 0 and for exit 2. The rewake case opens the Stop boundary so that a slipped wake would also show in `isStopHookActive()`.
6. **The guard's debug line uses the `async-hook:` prefix for both lanes.** The rewake lane's other lines use `async-rewake:`. One line text for both lanes keeps one assertion; the line names the plugin and the event, as the plan asks.
7. **The scenario count gate** expected four scenarios; the file holds four, so no number changed.

No other deviation. The async-rewake registry is the only file Task 3 changed.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-09-08 holds: the guard drops the wake and the answer, and the three registry cases fail without it. T-09-09 holds: one vm run, one 500 ms limit, for both events (Task 1 guard mutation 4). T-09-10 holds: the Notification note goes through the existing `matcherClause`, and the escape case still passes.

## Questionable decisions

- **9.19** (Task 1): the Notification sentence is our own wording (research A2), as the plan wrote it; the row reason stays `hook matcher mismatch`.
- **9.20** (Task 2): `info` dedupes on the JSON pair of event and matcher, and its notes follow the mismatch rows (PostModelSwitch first), not the hooks file's order.
- **9.21** (Task 3): a background Notification hook loses its answer after any exit code, and an `asyncRewake` one loses its exit 2 wake and also the user's `rewakeSummary` line. Claude Code's behavior here is not verified (research A3).

Each is appended to `tmp/runtime-gaps-questionable-decisions.md` under `## Phase 9: Idle notification hook`.

## What the next plans must know

- 09-04: a background `Notification` hook is already safe: it neither answers nor wakes. The synchronous lane's outcomes must still be discarded by the idle clock, as its plan says.
- 09-06: the async drop (research A3) and the invalid-pattern verdict (research A9) are pinned in unit cases only; the docs should mark them as not verified upstream. `idle-notification.feature` now holds four scenarios; no doc cites it yet.
- The next free number in `tmp/runtime-gaps-questionable-decisions.md` is 9.22.

## Self-Check: PASSED

- Files: `name-verdicts.ts`, `name-verdicts.test.ts`, and this SUMMARY exist.
- Commits: 172bd4b1, 9bbcbd9d, and 9b04d32d are ancestors of HEAD.
