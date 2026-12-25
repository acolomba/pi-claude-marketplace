---
phase: 06-forked-skills
plan: 07
subsystem: fork
status: complete
tags: [fork, skills, notify, print-mode, terminal, escape, FMRUN-04, D-RG6-02]
requires: [06-06]
provides:
  - the raw notice kind fork-result (ForkResultSurface, notifyForkResult) with its severity, render, JSON, and wire arms, the regenerated schema, and entries in docs/json-output.md and docs/output-catalog.md
  - in print mode a typed fork's result is posted, then shown once on the notify path; no other mode emits the notice
  - edge/fork-wait-ui.ts with openForkWaitUi, the claude-fork footer status and the lone-Escape stop of a waiting typed fork in Pi's terminal
  - runTypedFork passes its own AbortController's signal as the fork's stop and closes the wait UI at every end and on a throw
affects: [06-08, 06-09]
tech-stack:
  added: []
  patterns:
    - the fork-result kind shares the hook-notice arm of the text strategy, so a text that is empty after cleaning shows nothing
    - the wait UI sets its status only after its input listener is in place, so the footer never names a key that stops nothing
key-files:
  created:
    - extensions/pi-claude-marketplace/edge/fork-wait-ui.ts
    - test/edge/fork-wait-ui.test.ts
  modified:
    - extensions/pi-claude-marketplace/shared/notification-types.ts
    - extensions/pi-claude-marketplace/shared/notification-resolve.ts
    - extensions/pi-claude-marketplace/shared/notification-dispatch.ts
    - extensions/pi-claude-marketplace/shared/notification-grammar.ts
    - extensions/pi-claude-marketplace/shared/notification-json.ts
    - extensions/pi-claude-marketplace/shared/notification-wire.ts
    - extensions/pi-claude-marketplace/edge/fork-output.ts
    - schema/claude-plugin.schema.json
    - docs/json-output.md
    - docs/output-catalog.md
    - test/edge/fork-output.test.ts
    - test/edge/skill-aliases.test.ts
    - test/edge/command-invocation.test.ts
    - test/shared/notification-types.test.ts
    - test/shared/notification-resolve.test.ts
    - test/shared/notification-dispatch.test.ts
    - test/shared/notification-grammar.test.ts
    - test/shared/notification-json.test.ts
    - test/shared/notification-wire.test.ts
    - test/architecture/catalog-uat/catalog-wire.test.ts
    - test/architecture/json-output-docs.test.ts
    - test/architecture/wire-schema.test.ts
decisions:
  - "In print mode a typed fork's result also goes out on the notify path as the raw notice kind fork-result (name = typed token, text = terminal-safe result, info), on a command run of the fork's command id; Pi's print mode shows no notice either, a named Pi limit (D-RG6-02)."
  - "In Pi's terminal a waiting typed fork shows the footer status claude-fork and a lone Escape stops it; RPC, JSON, and print mode show nothing and nothing stops a typed wait there (D-RG6-02)."
requirements-completed: [FMRUN-04]
metrics:
  duration: 26m (from the plan's base commit at 11:13 to the last task commit at 11:39, local time)
  completed: 2026-12-18
actuals:
  tokens: 16790
  tasks: 2
  commits: 2
plan_head_before: 906e9d172b6ba2d25b0fd3407de303f43ec2bf17
plan_head_after: 316ecdd85e49f529641ee9492bad76c3cb9ad2b3
---

# Phase 06 Plan 07: A typed fork's print-mode result and its Escape stop Summary

In print mode a typed fork's result now also goes out on the notify path as the documented raw kind `fork-result`. In Pi's terminal a typed fork that waits shows `<typed> runs in a child. Press Escape to stop it.` in the footer, and a lone Escape stops it with Claude Code's interruption text (FMRUN-04, D-RG6-02).

## Commits

| Task | Commit   | Title                                                              |
| ---- | -------- | ------------------------------------------------------------------ |
| 1    | c72d8763 | feat(skills): show a typed fork's result as a notice in print mode |
| 2    | 316ecdd8 | feat(skills): stop a waiting typed fork with Escape in the terminal |

## What changed

- `shared/notification-types.ts`: `ForkResultSurface` (`kind: "fork-result"`, `name`, `text`), a member of `RawSurface` and of no fixed-origin group.
- `shared/notification-resolve.ts`: severity `info`; `resolveRawSurface` returns the surface as given.
- `shared/notification-dispatch.ts`: `notifyForkResult(ctx, run, { name, text })` passes the text through `terminalSafeHookNotice` (T-06-33) and emits the surface. The kind is not a command outcome.
- `shared/notification-grammar.ts`: the kind shares the `hook-notice` arm, so the terminal render is the text alone, and an empty text shows nothing.
- `shared/notification-json.ts`, `shared/notification-wire.ts`: the JSON arm and `FORK_RESULT_PAYLOAD` with `name` and `text`, placed before `internal-error` in the union (member 24 of 26).
- `schema/claude-plugin.schema.json`: regenerated with `npm run schema:generate`; `git diff --stat` showed one file, 39 added lines, all the `fork-result` member.
- `docs/json-output.md` (`#### fork-result`, `<!-- fields: kind:fork-result -->`) and `docs/output-catalog.md` (`### Fork result in print mode`, `<!-- catalog-state: fork-result -->` under the out-of-band notifications, which the catalog-uat parser skips). Both name Pi's print-mode limit.
- `edge/fork-output.ts`: `runTypedFork` posts a result as before; when `start.mode` is `print` it then calls `notifyForkResult` on a run opened as the inline notice opens one (`forkNoticeRun`, shared by both). A throw of the notice leaves one debug line (`fork result not shown: <message>`) and the handled line. A launched end has no print-mode branch, because a fork always waits in print mode.
- `edge/fork-wait-ui.ts` (new): `openForkWaitUi(ctx, shown, stop)`. Only `ctx.mode === "tui"` with `ctx.hasUI` subscribes one terminal input handler and then sets the status `claude-fork`. The handler aborts `stop` and returns `{ consume: true }` for the lone Escape byte, and `undefined` for any other input, an arrow key included. `close()` removes the listener and clears the status once; each step that throws leaves one debug line.
- `edge/fork-output.ts`: `runTypedFork` creates one `AbortController`, opens the wait UI, runs the fork with `stop: controller.signal`, and closes the UI in a `finally`. The runner's cancelled end (`[Request interrupted by user]`, status `cancelled`) is posted as every result is.

## Red records

All observed by this executor on 2026-12-18, Node v26.15.1.

- **Task 1, print-mode cases** of `test/edge/fork-output.test.ts`: before the source change, the three cases "FMRUN-04 / IL-2: in print mode a <status> result is posted, then shown once on the notify path" failed. The log held only `post /skill:demo-fork\n\nDone.`, and the expected `notify info Done.` was missing. The throwing-notice case failed the same way: no notice ran, so no debug line was logged. The rpc and json cases passed at once, because they pin the old shape. (At that point the titles still read `R7`; see Deviation 4.)
- **Task 2, wait UI module:** `test/edge/fork-wait-ui.test.ts` failed to load with `ERR_MODULE_NOT_FOUND` for `edge/fork-wait-ui.ts`.
- **Task 2, `runTypedFork`:** with the new cases and the stop matcher in place and the source unchanged, 20 of 27 cases in `test/edge/fork-output.test.ts` failed. For example, "FMRUN-04: an Escape during the wait stops the fork, which posts Claude Code's interruption as cancelled" got a log with no `listen`, no status, an Escape that reached nothing (`["escape", undefined]`), no close, and a completed post where the cancelled post was expected. The other cases failed because no stop signal was passed and the context's mode was not read.

## Verification

- Task 1's `<verify>` block passed in full: 1,132 cases across the ten named test files, direct coverage of `notification-dispatch`, `notification-resolve`, `notification-grammar`, `notification-json`, `notification-wire`, and `fork-output`, and the four greps. It ran again on the committed tree as the tracer gate.
- Task 2's `<verify>` block passed in full: 97 cases across `fork-wait-ui`, `fork-output`, `skill-aliases`, and `command-invocation`, direct coverage of `fork-wait-ui` and `fork-output`, and `"claude-fork"` exactly once outside comments. Direct coverage of `skill-aliases` and `command-invocation` also passed. `grep -c setTimeout test/edge/fork-wait-ui.test.ts` prints 0.
- The commit hook (`npm run check:commit`) passed on both task commits. The full `npm run check` has not run; the orchestrator runs it.
- No scenario can show the notice: in Pi's print mode `ctx.ui.notify` does nothing, so no output of a print run shows it, and the harness has no terminal input for Escape or the footer. The json-mode result is the session message event, which the json-mode scenario of `features/skill/fork.feature` proves; this plan adds no scenario.

## Deviations from Plan

### Auto-fixed Issues

**1. [Code shape] The print check reads `start.mode`, not `ctx.mode`**
- **Issue:** the plan says to emit the notice when `ctx.mode` is `print`.
- **Fix:** `runTypedFork` reads `start.mode`. Both callers set it from `ctx.mode` at the start, and it is the mode that chose the fork's lane through `forkLane`, so "a fork always waits in print mode" and the notice read the same value. The behavior is the same.
- **Commit:** c72d8763

**2. [Rule 3 - Blocking] The caller tests read the wait UI**
- **Issue:** `runTypedFork` now reads `ctx.mode` (and in the terminal `ctx.hasUI` and `ctx.ui`) and passes a start with a stop signal, so the strict mocks of `test/edge/skill-aliases.test.ts` and `test/edge/command-invocation.test.ts` failed. Task 2's file list does not name them, but its `<verify>` runs them.
- **Fix:** the fork cases read the mode once more; the command cases, which run in the terminal, expect the wait UI's listener and its two status calls through `expectWaitUi` and verify that mock. The start matchers compare the start without its `stop`. `It.containsObject` did not type-check against the `ForkStart` interface, so the first commit attempt failed the hook's type check; the matchers use `It.matches` with `isDeepStrictEqual`.
- **Commit:** 316ecdd8

**3. [Rule 2 - Robustness] `close()` also tolerates a throw**
- **Issue:** the plan names a throw of `onTerminalInput` or `setStatus` at the open. A throw at the close would leave `runTypedFork`'s `finally` and turn a result into a refusal.
- **Fix:** removing the listener and clearing the status each run in their own guard and leave one debug line (`fork wait not removed: <message>`). A unit case proves that a throwing unsubscribe still clears the status.
- **Commit:** 316ecdd8

**4. [Convention] No ruling number in new test titles**
- **Issue:** the first Task 1 commit carried titles that began with `R7` and `R7 / IL-2`; the executor rules allow only durable IDs.
- **Fix:** Task 2's commit renamed them to `FMRUN-04` and `FMRUN-04 / IL-2`, and the new `fork-wait-ui` titles use `FMRUN-04`, `T-06-34`, and `NFR-2`. The older titles "R9: a shutdown end handles the line and posts nothing" and "T-06-05 / R9: registers the result renderer ...", and the `(R9)` in `registerForkOutput`'s doc comment, predate this plan and were left as they are.
- **Commit:** 316ecdd8

**5. [Rule 1 - Lint] Recorder mocks in the print-mode cases**
- **Issue:** the first Task 1 commit attempt failed the hook's lint: `@typescript-eslint/unbound-method` on the recorders and `no-base-to-string` on `String(message.content)`.
- **Fix:** the recorders carry a reasoned `eslint-disable-next-line @typescript-eslint/unbound-method`, as CONVENTIONS.md allows for strong-mock recorders, and the log holds tuples.
- **Commit:** c72d8763

**6. [Code shape] The catalog entry's byte lock**
- The `fork-result` catalog block sits under the out-of-band notifications, which the catalog-uat parser skips, like `hook-notice`. No new architecture test pins it. The entry names `test/shared/notification-grammar.test.ts` and `test/edge/fork-output.test.ts` as the tests that hold its form.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Questionable decisions

- **The notice's run is a command run of the fork's command id** (`skill`, or the command's name), the same origin as the inline notice. In print mode the origin is never shown. It decides only the JSON entry that the schema documents.
- **An empty text shows nothing.** `fork-result` shares the `hook-notice` arm, so a result that holds only escape sequences emits no notice in print mode. The runner never ends with an empty text (`Command completed` stands in), so only such a result reaches it.
- **The status names the typed token,** such as `/skill:demo-fork runs in a child. Press Escape to stop it.`, not the generated skill name.
- **Escape is consumed during the whole wait,** including a background launch's short spawn wait. Pi's own Escape handling, such as closing an autocomplete list, does not run while a typed fork waits.
- **In RPC mode nothing stops a typed wait.** This is the named difference that the context records; the wait ends at the result or at `session_shutdown`.

## For 06-08 and 06-09

- The wire schema has 26 members; `fork-result` is member 24, before `internal-error`.
- 06-09's compatibility and parity rows can cite the print-mode notice (`docs/output-catalog.md`, "Fork result in print mode") and the Escape stop with its footer status.
- `test/edge/fork-output.test.ts` still has two titles with `R9` and `edge/fork-output.ts` a doc comment with `(R9)`, from before this plan.

## Self-Check: PASSED
