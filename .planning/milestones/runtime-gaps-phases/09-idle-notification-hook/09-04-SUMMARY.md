---
phase: 09-idle-notification-hook
plan: 04
subsystem: hooks
tags: [hooks, notification, idle_prompt, idle-clock, terminal-input, subagent-bus]
status: complete
requires:
  - phase: 09-idle-notification-hook
    provides: "09-01: `Notification` admitted, `translateNotification`, and its dispatch rows; 09-02: `SubagentBus.backgroundRunning` and `onBackgroundIdle`; 09-03: `IDLE_NOTIFICATION_TYPE` and the D-RG9-02 drop of a background Notification hook's answer and wake"
provides:
  - "`bridges/hooks/idle-clock.ts`: `createIdleClock`, `IdleClock`, `IdleTimer`; the pure clock with the states idle, held, waiting, stopped (D-RG9-01)"
  - "`bridges/hooks/terminal-key.ts`: `isUserKey`, the pure first-key filter with no imports (D-RG9-01)"
  - "`bridges/hooks/idle-notification.ts`: `registerIdleNotification`, `idleNotificationDelayMs`, `startUnrefIdleTimer`, `IdleNotificationOptions`, `IdleNotificationDeps`; the four idle `pi.on` sites and the key listener"
  - "`RegisterHooksBridgeOptions.idleNotification` and the one glue call in `bridges/hooks/event-router.ts`; the two barrel re-exports; the `idleNotification` option in `index.ts`"
affects: [09-05, 09-06, 09-07]
tech-stack:
  added: []
  patterns:
    - "A pure state machine (the clock) and a pure byte filter, each with a unit case per state or byte class, wired to Pi by a glue module that holds the new `pi.on` sites so the router stays under the complexity ceilings"
key-files:
  created:
    - extensions/pi-claude-marketplace/bridges/hooks/idle-clock.ts
    - extensions/pi-claude-marketplace/bridges/hooks/terminal-key.ts
    - extensions/pi-claude-marketplace/bridges/hooks/idle-notification.ts
    - test/bridges/hooks/idle-clock.test.ts
    - test/bridges/hooks/terminal-key.test.ts
    - test/bridges/hooks/idle-notification.test.ts
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
    - extensions/pi-claude-marketplace/bridges/hooks/index.ts
    - extensions/pi-claude-marketplace/index.ts
    - test/bridges/hooks/event-router.test.ts
    - test/bridges/hooks/index.test.ts
    - test/index.test.ts
    - test/architecture/hooks-lifecycle.test.ts
key-decisions:
  - "D-RG9-01 applied: a run that ends in the terminal, not stopped by the user, in the main session, with a routed Notification hook, arms the idle clock at `agent_settled`; after the delay the `idle_prompt` hooks run once"
  - "D-RG9-01 applied: the first user key after the run ends, a new run, a submitted line, and a shutdown cancel the wait; a key cancels also while a background child holds the clock"
  - "D-RG9-02 applied: the outcomes of the idle run are discarded"
  - "D-RG9-04 applied: `PI_CLAUDE_MARKETPLACE_IDLE_NOTIFICATION_DELAY_MS`, whole milliseconds from 1 to 2147483647, else 60000"
  - "The first-key filter fails on the safe side: a byte it does not know is a key (questionable decision 9.27)"
requirements-completed: []
duration: 35min (Task 2 and this summary; Task 1's run time was not recorded)
completed: 2026-12-19
actuals:
  tokens: 20400
  tasks: 2
  commits: 2
plan_head_before: 8aea46c0dda7d33857194c253ec11b1a9607c1eb
plan_head_after: df1da7589d29fee04c3f71caba912be6bd69ea0f
---

# Phase 9 Plan 04: Idle Clock and First-Key Cancel Summary

A run that ends in Pi's terminal now runs the user's `Notification` hooks whose matcher fires on `idle_prompt`, once, a delay after the run ends, with `{ message: "Claude is waiting for your input", notification_type: "idle_prompt" }`. The delay is 60000 ms unless `PI_CLAUDE_MARKETPLACE_IDLE_NOTIFICATION_DELAY_MS` holds whole milliseconds from 1 to 2147483647. The first key the user types after the run ends cancels it, and so do a new run, a submitted line, and a shutdown. Focus reports, mouse reports, the terminal's replies, and key releases do not cancel it. While a pi-subagents background child runs, the clock holds, and the end of the last child starts the delay from that end. No clock arms in RPC, JSON, or print mode, in a pi-subagents child, or with no routed Notification hook. Every output of the idle hooks is discarded.

The behavior is live from this plan. Its terminal scenarios land in the next plan (09-05). HEVT-09 stays open.

## Commits

| Task | Commit | Title |
|------|--------|-------|
| 1 | 7cf3466a | feat(hooks): run idle_prompt Notification hooks after an idle delay |
| 2 | df1da758 | feat(hooks): cancel the idle notice at the first key after a run |

Base `8aea46c0`. Task 1 was run by an earlier executor; Task 2 and this SUMMARY by a second one. Each commit hook (`npm run check:commit`) passed on the first try. No commit deletes a file.

## Task 1: the clock, the glue, and the wiring (7cf3466a)

Files: `idle-clock.ts` (pure, no imports) and `idle-notification.ts` (the glue) are new, with `idle-clock.test.ts` (15 cases) and `idle-notification.test.ts` (50 cases). `event-router.ts` gained the option `idleNotification?: IdleNotificationOptions` and one call to `registerIdleNotification`, right after the `session_start` `pi.on` and before `session_shutdown`; it keeps its 17 `pi.on` calls. `index.ts` (the barrel of `bridges/hooks/`) re-exports `idleNotificationDelayMs` and `startUnrefIdleTimer`. The factory passes `idleNotification: { delayMs: idleNotificationDelayMs(process.env), timer: startUnrefIdleTimer, backgroundRuns: subagentBus }`. The router test has a 21-site order case, and its policy test runs `Notification` through the idle clock (main: `["Notification"]`, child: `[]`). The factory test names the four idle expectations right after the bridge's `session_start` one, and its header now says SEVENTH `input` and THIRD `session_shutdown`. The lifecycle test runs the 21 stale sites of an old generation with the option: they read no argument, return undefined, and start no timer. The barrel test has identity cases for the two re-exports and `@ts-expect-error` proofs that `createIdleClock` and `registerIdleNotification` stay internal.

Exported names:

- `idle-clock.ts`: `type IdleTimer = (fire: () => void, delayMs: number) => () => void`; `interface IdleClock { runEnded; backgroundIdle; cancel; stop }` (each `() => void`); `createIdleClock(options: { delayMs; timer: IdleTimer; backgroundRunning: () => boolean; onFire: () => void }): IdleClock`.
- `idle-notification.ts`: `idleNotificationDelayMs(env)`; `startUnrefIdleTimer(fire, delayMs)` (`setTimeout`, then `unref()`, returns the cancel); `IdleNotificationOptions { delayMs; timer; backgroundRuns: Pick<SubagentBus, "backgroundRunning" | "onBackgroundIdle"> }`; `IdleNotificationDeps { runtime; isCurrent; inCurrentSession; executor }`; `registerIdleNotification(pi, deps, options)`.

The clock as built: a new clock is `idle` and has no timer. Each timer has a number, and only the newest may fire.

| Call | From | To |
| --- | --- | --- |
| `runEnded` | stopped | stopped (no-op) |
| `runEnded` | any other, background child running | held, old timer cancelled |
| `runEnded` | any other, nothing running | waiting, new timer (old one cancelled) |
| `backgroundIdle` | held or waiting | waiting, fresh full-delay timer |
| `backgroundIdle` | idle or stopped | no change |
| `cancel` | any but stopped | idle, timer cancelled |
| `stop` | any | stopped, timer cancelled |
| timer fires | waiting, newest timer, child running | held (no hook) |
| timer fires | waiting, newest timer, nothing running | idle, `onFire()` once |
| timer fires | stale timer or not waiting | nothing |

Each caller sets the new state before it cancels the timer, so a cancel that throws leaves no timer that can fire.

The glue as built: the sites register, in order, right after the bridge's `session_start`: `agent_settled` (the arm), `agent_start`, `input`, and `session_shutdown`. The arm returns at once for a stale generation, before it reads the event. It cancels when the run was aborted, `ctx.mode` is not `"tui"`, the session is a child (`dispatchesInCurrentSession("Notification")`), or no Notification hook is routed. Otherwise it keeps `ctx` and calls `clock.runEnded()`. Its catch cancels and writes `Notification: idle clock not armed: <msg>`. `session_shutdown` stops the clock, drops the context, and removes the bus listener, each guarded. At the fire, nothing runs when the generation is stale, the kept context's `isIdle()` is not true (a throw writes `Notification: idle hooks not run: <msg>`), or the bucket is empty. Otherwise `collectBucketOutcomes` runs with the idle event and the matcher test `matcherFiresOnCommandName(entry.matcher, "idle_prompt")`, is not awaited, and its outcomes are discarded (D-RG9-02); a rejection writes `Notification: idle hook run failed: <msg>`.

Red step: the clock cases failed with `ERR_MODULE_NOT_FOUND` for `idle-clock.ts`, then 15/15 passed. The glue cases failed with `ERR_MODULE_NOT_FOUND` for `idle-notification.ts`, then 50/50 passed; the bridge tracer case stayed red until the router call was added. The router, factory, barrel, and lifecycle cases were written after the wiring, so they were not seen red first; a mutation proves each: without the router call (G1) 79 cases fail across the four files, without the factory option (G6) 63 fail, and the barrel's identity cases fail to type-check without the re-export.

Guard mutations (each undone; `cmp` matched the saved copy):

- Glue and wiring: G1 the router passes no option, 79 fail; G2 no mode check, 4; G3 no aborted check, 1; G4 no `isIdle` at the fire, 2; G5 no `unref()`, 1; G6 the factory passes no option, 63; G7 the router's child test replaced by `true`, 1; G9 the reader accepts 0, 1; G10 the arm ignores the generation, survived at first, then 1 after a debug-log assertion was added to the stale-generation case; G11 no child check in the glue, 2; G12 the context is not kept, 7; G13 `input` does not cancel, 4; G14 the fire ignores the generation, 1; G15 a run end that does not arm keeps the earlier timer, 1; G16 the fire ignores an empty bucket, **survived** (equivalent: `collectBucketOutcomes` on an empty bucket runs nothing either); G17 every Notification matcher runs, 1; G18 a rejected run writes no debug line, 1; G19 shutdown keeps the bus listener, 6.
- Clock: M1 cancel leaves stopped, 1; M2 a wake ignores held, 3; M3 the fire ignores a background run, 1; M4 a stale timer fires, 2; M5 a wake from any state starts a timer, 10; M6 a run end after stop arms, 7; M7 a held run end keeps the old timer, 1; M8 a clear does not move the timer number, 2.

Verification: the clock, glue, router, barrel, factory, lifecycle, `hooks-dispatch-end-to-end`, and `subagent-bus` tests, 602/602; direct coverage of the clock, glue, and router pairs at 100%; `typecheck`, `lint`, `fallow` all exit 0; the greps of the task's `<verify>` (router 17 `pi.on(`, glue 4, the variable read, `.unref()`, `idleNotificationDelayMs(process.env)` once in `index.ts`).

## Task 2: the first-key filter and its listener (df1da758)

- `terminal-key.ts` (new, no imports) exports `isUserKey(data: string): boolean`. It walks the chunk from the start. At each position it tries the known reports, each a regular expression anchored at that position: focus reports (`ESC [I`, `ESC [O`), SGR mouse reports (`ESC [<b;x;y` then `M` or `m`), X10 mouse reports (`ESC [M` and three bytes), CSI replies ending in `t` (the cell size), device-attribute replies (`ESC [?...c`, `ESC [>...c`), keyboard-flags replies (`ESC [?flagsu`), OSC replies ended by BEL or `ESC \`, and Kitty key releases (a CSI whose modifier field ends in `:3` before `u`, `~`, `A`, `B`, `C`, `D`, `H`, `F`, `P`, `Q`, `S`). It skips each report it finds. The first position where no report matches is a key, so the result is `true`. A chunk that holds only reports is `false`, and so is an empty chunk. One pass from the start means that removing one report can never join the bytes around it into a new report. A bracketed paste is a key because its start marker `ESC [200~` is no report. The plan's separate paste check was dropped for that reason (see Deviations).
- `idle-notification.ts`: a module-private `keyWatch()` gives `listen(ctx, onKey)` and `stop()`. In the arm, after the generation and `armsOn` guards and right before `clock.runEnded()`, `keys.listen(ctx, cancel)` removes any earlier listener and adds one through `ctx.ui.onTerminalInput`, as an inline function. Inside its own guard, the listener removes itself and cancels the clock when `isUserKey(data)` is true. It returns `undefined`, so it consumes and replaces nothing, and it never logs or keeps `data`. `stop()` forgets the remover before it calls it, in a guard (`Notification: idle key listener not removed: <msg>`), so a second removal does nothing. The listener is removed at the first key, at `agent_start` and `input` (both now `cancelWait`: remove, then cancel), at `session_shutdown`, at the fire (first in `onFire`), at a run end that does not arm, and at the next arm. A throw from `onTerminalInput` lands in the arm's catch: the clock stays unarmed and one debug line is written.
- `test/bridges/hooks/event-router.test.ts`: `fireIdle` gives its terminal context a `ui.onTerminalInput` that returns a no-op remover.

New cases: `terminal-key.test.ts` has 25 cases, one per byte class: nine keys (a character, CR, a lone ESC, tab, a paste, a paste of `90:62:3F`, a focus report then `a`, `ESC [1;5R`, a cut-short X10 report) and sixteen non-keys (empty, focus in and out, SGR press and release, X10, cell size, both device-attribute replies, keyboard flags, OSC by BEL and by `ESC \`, three key releases, a chunk of only reports). `idle-notification.test.ts` gained 14 cases and now has 64. The three mode cases now also check that no listener is added. New cases: one listener at arm; a refusing `onTerminalInput` arms nothing (and a later bus wake starts no timer) with one debug line; a key cancels, removes, and returns `[undefined]`; a key's data never reaches the debug log (with a throwing timer cancel, the one line is `idle clock not cancelled: timer cancel refused`); a focus report keeps the timer and the listener, and the hook runs; a key while a background child holds the clock, so the child's end starts no timer; `agent_start`, `input`, and `session_shutdown` each remove once, and a second one removes nothing; the fire removes, so a later key reaches no listener; a second arm replaces the listener; a run end that does not arm removes it; a remover that throws writes one debug line once; and a refused typed line cancels through its keys, so the fire runs no hook.

Red step: `terminal-key.test.ts` failed with `ERR_MODULE_NOT_FOUND` for `terminal-key.ts`, then 25/25 passed. The 14 new glue cases failed (14 of 64) before the listener was added; the three mode cases passed at once, because the mode guard came with Task 1. The router's main-session `Notification` policy case passed before the change. With the listener in the glue and the old `fireIdle`, it failed (`main routes Notification by the fifteen-event policy`), because the context had no `onTerminalInput`. It passed after the test change.

Guard mutations (filter, glue, and router tests; each undone; `cmp` matched the saved copy):

- K1 the listener returns `{ consume: true }`: 4 fail. K2 no listener at arm: 14. K3 listener added after `runEnded`: 1. K4 a key does not remove the listener: 4. K5 the fire does not remove it: 1. K6 `agent_start` and `input` do not remove it: 4. K7 `session_shutdown` does not remove it: **survived** at first, because the case's second call was `agent_start`, which removed it; the case now calls the same event twice, and K7 then failed 1. K8 the next arm keeps the earlier listener: 1. K9 the key handler logs `data`: 1. K11 an unknown byte is no key: 11. K12 no key-release pattern: 4. K13 no focus pattern: 4. K14 a chunk of only reports is a key: 17. K15 no SGR mouse pattern: 3. K16 no OSC pattern: 2.
- K10 no paste check: **survived**, as an equivalent mutant. A paste start is no report, so the walk already reads it as a key. The check was removed.

Verification: `node --import scripts/isolated-pi-home.mjs --test` on the filter, glue, factory, router, lifecycle, and barrel tests, 522/522; direct coverage of the filter and glue pairs at 100%; `typecheck`, `lint`, `fallow` all exit 0; the greps of the task's `<verify>` (no `import` in `terminal-key.ts`, one `onTerminalInput(` and at least one `isUserKey(` in the glue). The router still has 17 `pi.on(` and the glue has 4.

## Deviations from Plan

1. [Rule 1 - Bug] A timer cancel that throws left the clock in `waiting` with a timer that could still fire. `clearTimer` now moves the timer number on and drops the cancel before it calls it, and each caller sets the new state first. Found in Task 1, commit 7cf3466a.
2. [Rule 2 - NFR-2] Each idle site is guarded so that no throw reaches Pi: the arm in one try/catch, and each cancel, stop, listener removal, and bus removal in its own guard. A context whose getters throw cancels and writes one debug line. Task 1, 7cf3466a.
3. Task 1: the `session_shutdown` order is stop, then drop the context, then remove the bus listener, each guarded, so a throwing removal cannot keep the clock running. In Task 2 the key listener's removal comes first.
4. Task 1: the glue test's first-prompt case passes no `SessionManager`, which the type does not need.
5. Task 1: `IdleNotificationDeps` is exported so that the signature of `registerIdleNotification` leaks no private type; fallow reports no unused type.
6. [Rule 3 - Blocking] Task 2 changed `test/bridges/hooks/event-router.test.ts`, which the task's `<files>` does not list. `fireIdle` built its terminal context with no `ui.onTerminalInput`. With the listener, the arm threw, cancelled, and the main-session `Notification` policy case failed. Commit df1da758.
7. Task 2: `isUserKey` has no separate paste check. The plan's action names one, but the one-pass walk already reads a paste as a key, and the paste cases cover it (K10 is an equivalent mutant). The behavior is the one the plan states.
8. Task 2: the remover lives in the glue, in a private `keyWatch()` helper, not in an `onWaitEnded` option of the clock. The clock is unchanged by Task 2.
9. Task 2: a run end that does not arm also removes the key listener, as it cancels the clock (9.25). The plan's list of removal places does not name it.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. The new inputs are the environment variable (T-09-16: digits only, range checked, read once) and the terminal bytes (T-09-11, T-09-12: the listener returns nothing, keeps and logs none of the data, and is removed at the first key, so it sees at most one chunk of what the user types). The timer is unref'd (T-09-13).

## Questionable decisions

The decisions D-RG9-01 to D-RG9-04 were settled without the maintainer and wait for the maintainer's review. Each item below is also in `tmp/runtime-gaps-questionable-decisions.md`.

- 9.22: the idle clock's `session_shutdown` listener runs before the bridge's own (the SessionEnd hooks).
- 9.23: when the delay ends while a background child runs, no hook runs; the clock holds and waits for the child (research A4, not verified in Claude Code).
- 9.24: the end of the last background child restarts the full delay, also while the clock already waits.
- 9.25: a run end that does not arm also cancels a wait left from an earlier run (and, since Task 2, removes its key listener).
- 9.26: the cancel listeners do not check the bridge generation; only the arm and the fire do.
- 9.27: a terminal sequence that the filter does not know counts as a key, so it cancels the notice. An example is `ESC [1;5R`, which is both a cursor-position reply and Ctrl+F3.
- 9.28: the filter reads `ESC [M` and any three bytes after it as an X10 mouse report. A terminal in a mode where F1 sends `ESC [M` would lose that key and the next three bytes of the same chunk as a cancel.
- 9.29: a key that an earlier terminal listener consumes (another extension's listener that returns `consume: true`) never reaches the idle listener, so it does not cancel the notice. pi-tui stops at the first listener that consumes, and the idle listener is added at each arm, so it comes after every listener that was already there.

## Where an idle hook could run when it must not

- While the user types: closed for every key that reaches the idle listener. Two openings remain. A key typed while the run is still open does not cancel, as D-RG9-01 says. A key that an earlier terminal listener consumes does not reach the idle listener (9.29). Pi's own editor keys are not consumed before the extension listeners, because pi-tui calls the input listeners before the focused component.
- In a child: closed twice. The router's child policy fails the arm, and a child's `ctx.mode` would also need to be `"tui"` (G7, G11).
- Twice for one run end: closed. After a fire the clock is `idle`, and only a new `runEnded` arms it; a stale timer cannot fire (timer number); the fire removes the key listener.
- As a wake loop: closed. The outcomes are discarded (D-RG9-02), and 9.21 drops a background Notification hook's answer and wake. A hook that starts a run by another path arms the clock once more after that run, so at most one run per delay.
- After `/new`, `/resume`, `/fork`, or `/reload`: `session_shutdown` stops the clock for good and removes the key listener; Pi then builds a new load with a new clock.

## What the next plans must know

- 09-05 (scenarios): a terminal context needs `ui.onTerminalInput`; without it the arm throws and arms nothing (one debug line). To cancel by key, write a chunk that `isUserKey` reads as a key. A focus report (`ESC [I`) must not cancel. The four idle listeners are named in `test/index.test.ts` ("idle clock arm", "idle clock new run", "idle clock input", "idle clock shutdown").
- 09-06 (docs): research A4 (9.23), A5 (a child that never ends holds the clock for the rest of the load), A6, and A8 (a refused typed line cancels through its keys) are pinned by unit cases only. 9.27 to 9.29 describe what the key filter does.
- HEVT-09 stays open; `requirements.mark-complete` was not run.

## Self-Check: PASSED
