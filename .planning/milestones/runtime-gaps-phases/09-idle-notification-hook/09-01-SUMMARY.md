---
phase: 09-idle-notification-hook
plan: 01
subsystem: hooks
tags: [hooks, notification, idle_prompt, admission, matcher-rule, payload]
status: complete
requires:
  - phase: 03-model-switch-hooks
    provides: "the form of an admitted event with its own matcher rule (`model-name`) and payload module"
  - phase: 04-subagent-hooks
    provides: "the per-event closed tables and the child event policy that a new event joins"
provides:
  - "`Notification` as the fifteenth and last admitted hook event, with the matcher rule `notification-type` (D-RG9-03)"
  - "`bridges/hooks/payloads/notification.ts`: `translateNotification`, `NotificationEvent`, `NotificationStdin` (D-RG9-02)"
  - "the `Notification` rows of `TRANSLATORS`, `REQUIRED_EVENT_FIELDS`, `CHILD_EVENT_POLICY` (`suppress`), `routedMatcher`, `CompositeDispatchEvent`, `EVENT_HANDLER_TYPES`, `PLAIN_STDOUT_IS_CONTEXT`, `BLOCKING_EVENT_DEFAULT_SECONDS`, `MATCH_FIELDS`, and `matcherCondition`"
  - "`features/hook/idle-notification.feature` with the two admission scenarios"
  - "the tests that used `Notification` as the unsupported event now use `PermissionRequest` (`Elicitation` in one file), and two renamed fixtures"
affects: [09-02, 09-03, 09-04, 09-05, 09-06, 09-07]
tech-stack:
  added: []
  patterns: []
key-files:
  created:
    - extensions/pi-claude-marketplace/bridges/hooks/payloads/notification.ts
    - test/bridges/hooks/payloads/notification.test.ts
    - features/hook/idle-notification.feature
    - test/fixtures/hooks-permission-request-only.json
    - test/fixtures/hooks-posttooluse-and-permission-request.json
  modified:
    - extensions/pi-claude-marketplace/shared/concerns/hooks.ts
    - extensions/pi-claude-marketplace/domain/components/hook-events.ts
    - extensions/pi-claude-marketplace/domain/components/hooks/partition.ts
    - extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts
    - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
    - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
    - extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts
    - extensions/pi-claude-marketplace/bridges/hooks/timeout.ts
    - extensions/pi-claude-marketplace/bridges/hooks/async-rewake/rewake-text.ts
    - extensions/pi-claude-marketplace/bridges/hooks/hook-payload.ts
    - features/hook/configuration.feature
key-decisions:
  - "D-RG9-03 applied: `Notification` is admitted last, and its `notification-type` matcher is read by `parseNameMatcher`; no group drops for its matcher, an invalid pattern included"
  - "D-RG9-02 applied: the payload holds only the common fields, `message`, and `notification_type`; the handler types are `command`, `http`, and `mcp_tool`; the blocking default is the handler type's own (600 seconds for a command hook, research A1, not verified in Claude Code)"
  - "D-RG9-01 applied in part: a pi-subagents child suppresses the event; no Pi event routes it until the idle clock lands (09-04)"
requirements-completed: []
duration: 17min (Tasks 2 and 3 and this summary; Task 1 ran under an earlier executor)
completed: 2026-12-19
actuals:
  tokens: 17586
  tasks: 3
  commits: 3
plan_head_before: cfa6d5537558f01470756b16bf528f1f91aec49e
plan_head_after: 86df94d33ef2ee4534918e6ba9e3ce5017d64a69
---

# Phase 9 Plan 01: Notification Admission Summary

`Notification` is now an admitted hook event. A plugin whose only hook is a `Notification` hook with the matcher `idle_prompt` installs without `--partial` and with no reason, and `plugin info` names it `available` with the hooks entry `{"event":"Notification"}`. The event has its own matcher rule, `notification-type`, read as a name matcher against `notification_type`, and no group drops for its matcher. Its payload builder sends exactly the common fields, `message`, and `notification_type`. A pi-subagents child suppresses the event.

Intermediate state: an `idle_prompt` hook installs and stays staged, but no Pi event runs it. This plan adds no `pi.on` site, and the policy tests prove that neither the main session nor a child routes `Notification` from any event the router registers. The idle clock lands in 09-04, on the same unpushed branch. No doc text says that the hook runs.

HEVT-09 stays open.

## Commits

| Task | Commit | Title |
|------|--------|-------|
| 1 | 691658a1 | test(hooks): use PermissionRequest as the unsupported hook event |
| 2 | 058ff55c | feat(hooks): admit the Notification hook event |
| 3 | 86df94d3 | test(hooks): cover the Notification hook in info and handler types |

Task 1 ran under a first executor; Tasks 2 and 3 and this summary under a second one. The commit hook ran `npm run check:commit` on each commit and passed in the first pass (Task 1 staged shared fixtures, so every pair ran). The full `npm run check` was not run here; the orchestrator runs it.

## Task 1: the neutral swap (691658a1)

Every test and feature row that used `Notification` as the event this bridge does not support now uses `PermissionRequest`, with the same assertions. In `test/shared/concerns/hooks.test.ts` the swap uses `Elicitation`, because that file already uses `PermissionRequest` as its mixed-entries example (rule 17c). That includes the `@ts-expect-error Elicitation is not a closed Claude hook event` proof on `ClaudeHookEvent`, which would otherwise have broken in Task 2.

- `extensions/pi-claude-marketplace/shared/concerns/hooks.ts`: one comment line, the example token of the lenient arm. `git show --stat 691658a1 -- extensions` shows that one line and nothing else under `extensions/`.
- `features/hook/configuration.feature`: the Examples row of the Outline "Info on a plugin with a hook on an event pi does not support names the event unsupported" and the `notice` row of "A plugin with an unsupported hook event still runs its supported hooks after a partial install", both realigned. The line count stays 522, and no cited line moved.
- `test/fixtures/hooks-notification-only.json` and `test/fixtures/hooks-posttooluse-and-notification.json` were renamed with `git mv` to `hooks-permission-request-only.json` and `hooks-posttooluse-and-permission-request.json`; their event key and `description` name `PermissionRequest`.
- `test/domain/components/hook-events.test.ts`: the two `@ts-expect-error` proofs now use `PermissionRequest`.
- `partition.test.ts`, `hooks.test.ts` (and its two fixture paths), `hooks-composition.test.ts`, `hooks-resolution.test.ts`, `plugin-resolver.test.ts` (and its two fixture names), `info.test.ts`, `install-flow-ledger.test.ts`, `notification-dispatch.test.ts`: every `Notification` as an event key, an expected `dropped` / `droppedHooks` / `declaredEvents` / `hooksDeclaredEvents` value, an expected `PermissionRequest (unsupported)` line, a title, or a comment became `PermissionRequest`. Prettier rewrapped one line in `info.test.ts`.

**Neutral run on the production code of HEAD** (cfa6d553's production code; only the comment line differed under `extensions/`):

- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test` over the ten changed test files: 1504 tests, 1504 pass, 0 fail.
- `npm run typecheck`, `npm run lint`, `npm run check:features`: exit 0. The moved `@ts-expect-error` proofs still err.
- The count gates hold: no `| Notification |` row in `configuration.feature`, no test names an old fixture, one production file differs from HEAD.
- Anchored adapter runs: the Outline printed `3 scenarios (3 passed)`, the partial-install scenario `1 scenario (1 passed)`.

**`assert` counts** (`grep -c 'assert'`, before and after, all equal):

| File | Before | After |
|---|---|---|
| test/domain/components/hooks/partition.test.ts | 65 | 65 |
| test/domain/components/hooks.test.ts | 78 | 78 |
| test/domain/hooks-composition.test.ts | 124 | 124 |
| test/domain/hooks-resolution.test.ts | 125 | 125 |
| test/domain/plugin-resolver.test.ts | 651 | 651 |
| test/orchestrators/plugin/info.test.ts | 826 | 826 |
| test/orchestrators/plugin/install-flow-ledger.test.ts | 1548 | 1548 |
| test/shared/notification-dispatch.test.ts | 735 | 735 |
| test/shared/concerns/hooks.test.ts | 19 | 19 |
| test/domain/components/hook-events.test.ts | 15 | 15 |

After the swap, the only test and feature files that still name the word `Notification` use it as a UI notice type: `test/edge/notification-boundary.ts` and its importers, the local `interface Notification` of `test/architecture/hooks-cap-notify.test.ts` and `test/architecture/hooks-notice-notify.test.ts`, and one prose comment in `test/orchestrators/plugin/bootstrap.test.ts`. None is a hook event.

## Task 2: the admission (058ff55c)

- Red unit step: `test/bridges/hooks/payloads/notification.test.ts` was written first and failed to load (the module did not exist).
- `ClaudeHookEvent` gains `"Notification"`. `ADMITTED_EVENT_NAMES` ends with it. `MatcherRule` gains `notification-type`, and `MATCHER_RULES.Notification` is `notification-type`, with a row in the doc table and a paragraph in the form of the `model-name` one.
- `matcherCondition` returns `null` for `notification-type`, so every group stages. `routedMatcher` sends the rule to `parseNameMatcher`. `CHILD_EVENT_POLICY.Notification` is `suppress`. `CompositeDispatchEvent` leaves `Notification` out, so `entryFires` needs no arm.
- `EVENT_HANDLER_TYPES.Notification` is `NO_MODEL_TYPES`, `PLAIN_STDOUT_IS_CONTEXT.Notification` is `false`, `BLOCKING_EVENT_DEFAULT_SECONDS.Notification` is `undefined`, `MATCH_FIELDS.Notification` is `notification_type`. `TRANSLATORS` and `REQUIRED_EVENT_FIELDS` gain their rows.
- The new module `bridges/hooks/payloads/notification.ts` exports `translateNotification`, `NotificationEvent`, and `NotificationStdin`, and nothing else.
- Test tables: `hook-payload.test.ts` (a `Notification` case: `message` and `notification_type` are diagnosed omissions, `title` is benign), `dispatch-exec.test.ts` (`TRANSLATOR_CASES`), `hooks-translators.test.ts`, `event-router.test.ts` (`parseOf`, `POLICY_FIRES`, `policyRuns`, the two bucket inventories, the titles now say fifteen), `handler-types.test.ts`, `wire-protocol.test.ts` (the plain-stdout-ignored list), `if-field/index.test.ts` (the D-CF5-23 list), `rewake-text.test.ts` (`Notification:idle_prompt`), `timeout.test.ts` (a `Notification` command hook with no timeout gets 600 seconds), `hook-events.test.ts` (positive `BucketAEvent` and `DispatchableEvent` lines, the tuple, the rule map), `closed-set-enrollment.test.ts` (15).
- `partition.test.ts`: seven cases titled D-RG9-03, one per matcher (`idle_prompt`, `permission_prompt`, `idle_prompt|permission_prompt`, `*`, empty, absent, the invalid pattern `idle_(`). Each keeps its group and drops nothing.
- `features/hook/idle-notification.feature`: `Feature: Hook idle notification`, a description of the admission only, and the scenario "A plugin whose Notification hook matches idle_prompt installs with no reason".

**Red run of the install scenario.** With the changes staged, `"Notification"` was taken out of `ADMITTED_EVENT_NAMES` once. The anchored adapter run failed at `Then the result has these fields:` (`features/hook/idle-notification.feature:6`): `severity` was `error` instead of `info`, `needs reload` was `false` instead of `true`, and an extra `summary` row read `A plugin operation has failed.` The install refused the partially-available plugin without `--partial`. Output: `1 scenario (1 failed)`, `10 steps (8 passed, 1 skipped, 1 failed)`. The line was restored from a saved copy, and `git diff --quiet -- extensions` exited 0 before the commit.

**Verify block:** the 21 unit files passed (2800 tests, 0 fail); direct coverage passed for the payload, partition, and hook-events pairs; `npm run typecheck`, `npm run lint`, `npm run fallow`, and `npm run check:features` exited 0; the five count gates matched; the anchored run printed `1 scenario (1 passed)`.

## Task 3: info and the type mismatch (86df94d3)

- `test/domain/hooks-resolution.test.ts`: the case "D-RG9-02: a prompt hook on Notification records a type mismatch and stays supported", built like the `SessionStart` HTYP-01 case. It passed at once, because Task 2's `EVENT_HANDLER_TYPES` row already gives the verdict. It stays as the event's own case. Guard mutation: with `Notification: EVERY_TYPE` in `handler-types.ts`, the case failed (the prompt hook became a dropped handler and the hooks read `unsupported`); the line was restored and `git diff --quiet -- extensions` exited 0.
- `features/hook/idle-notification.feature`: the scenario "Info on a plugin whose Notification hook matches idle_prompt names the plugin available".

**Red run of the info scenario.** With the scenario staged, `"Notification"` was taken out of `ADMITTED_EVENT_NAMES` once. The anchored adapter run failed at `Then the result has these fields:` (`features/hook/idle-notification.feature:24`): `plugin components hooks` was `[{"kind":"lenient","event":"Notification","supported":false}]`, `plugin reasons` was `unsupported hooks`, and `plugin status` was `partially-available`. Output: `1 scenario (1 failed)`. The line was restored, and `git diff --quiet -- extensions` exited 0.

**Verify block:** the resolver and plugin-resolver units passed; lint and check:features passed; the info scenario, the unsupported-event Outline (`3 scenarios (3 passed)`), and the partial-install scenario (`1 scenario (1 passed)`) printed their exact pass lines; the feature file holds exactly two scenarios; the citation loop found no stale citation, so `docs/hooks-compatibility.md` did not change; the adapter run of `idle-notification.feature` and `configuration.feature` passed (28 scenarios, 285 steps).

## Deviations from Plan

1. **[Rule 3 - Blocking] The bucket inventories list `Notification` first, not "in tuple order".** The two inventories in `test/bridges/hooks/event-router.test.ts` compare against the routing table sorted by name (`localeCompare`), so the expected list must be in name order; `Notification` sorts before `PostCompact`. The registration-order lists of that file are untouched (09-04 changes them). Files: `test/bridges/hooks/event-router.test.ts`. Commit: 058ff55c.
2. **No change to `test/shared/concerns/hooks.test.ts` in Task 2.** Its positive list `satisfies readonly ClaudeHookEvent[]` is not exact, so neither the compiler nor a test needed `"Notification"` in it. It was left alone (see questionable decision 9.15).
3. **One extra comment line in `hook-events.ts`.** The inline comments of `NON_TOOL_EVENT_CLOSED_SETS` name each event left out of the closed sets; a line for `Notification` was added in the same form as the `PostModelSwitch` line. No behavior change. Commit: 058ff55c.
4. **A failed first commit attempt of Task 2, with nothing committed.** The shell does not split an unquoted variable, so the first `pre-commit run --files $FILES` got one argument and the first `git commit -- $FILES` failed on a pathspec error. Both were rerun with the 25 paths as separate arguments: pre-commit passed all its hooks on the 25 files, and the commit hook passed.

No unlisted closed table needed a `Notification` row beyond those the plan named.

## Known Stubs

None. The hook installs and runs from no Pi event by design until 09-04; that is the plan's stated intermediate state, not a stub.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

The four mitigations hold: T-09-01 (the payload case with `title`, `permission_mode`, `effort`, `model`, and `prompt_id` in its event gives the six keys and no other), T-09-02 (the partition case with `idle_(` keeps its group; the router parses with the existing `parseNameMatcher`), T-09-03 (the policy test "child routes Notification by the fifteen-event policy" dispatches nothing), and T-09-04 (the neutral run of Task 1 and the equal `assert` counts).

## Questionable decisions

- **9.14** (Task 1): the hook command strings `"echo notification"` stayed in 7 places (both renamed fixtures, `info.test.ts`, `install-flow-ledger.test.ts`), so a `PermissionRequest` group runs `echo notification`. They are not event names, and no assertion reads them. Other option: rename them to `echo permission request`. Undo: replace the 7 strings; no assertion changes.
- **9.15** (Task 2): the positive list of `ClaudeHookEvent` members at the top of `test/shared/concerns/hooks.test.ts` does not name `Notification`. The list is not exact, nothing needed the line, and the orchestrator's note limited that file to a needed change. `test/domain/components/hook-events.test.ts` already proves that `Notification` is admitted. Other option: append `"Notification"` to that list. Undo: one line.

## What the next plans must know

- After this plan, a `Notification` hook with the matcher `permission_prompt` or `Idle_Prompt` also installs with no reason, because nothing drops its group and the `{hook matcher mismatch}` reason for `Notification` lands in 09-03.
- An `async` or `asyncRewake` `Notification` hook installs too. Nothing runs it yet; the guard in the async-rewake registry lands in 09-03.
- `CHILD_EVENT_POLICY.Notification` is `suppress`, and `policyRuns` in `event-router.test.ts` returns no run for `Notification` in either session. When 09-04 adds the idle clock's `pi.on` sites, that helper and `POLICY_FIRES.Notification` must change to the real firing path.
- `PermissionRequest` stays unsupported (it is in no table), so the swapped tests and the two `configuration.feature` scenarios stay green through the later plans.

## Self-Check: PASSED

- FOUND: `extensions/pi-claude-marketplace/bridges/hooks/payloads/notification.ts`, `test/bridges/hooks/payloads/notification.test.ts`, `features/hook/idle-notification.feature`, `test/fixtures/hooks-permission-request-only.json`, `test/fixtures/hooks-posttooluse-and-permission-request.json`
- FOUND: commits 691658a1, 058ff55c, 86df94d3 on HEAD
- `git rev-list --count cfa6d553..86df94d3` is 3
