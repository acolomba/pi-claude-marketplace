# Phase 9: Idle Notification Hook - Research

**Researched:** 2026-12-19
**Domain:** hooks bridge -- a new admitted event (`Notification`, type `idle_prompt`) that runs on an idle clock in Pi's terminal mode
**Confidence:** HIGH for the code seams and the Pi 1.9.1 / pi-subagents 0.89.2 contracts (read this session); MEDIUM for the scenario design (the harness needs one new stand-in); LOW only where marked `[ASSUMED]`

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

The maintainer asked for an autonomous run, so the decision that the roadmap leaves to the maintainer is settled here and waits for their review.

#### Upstream evidence

- `09-UPSTREAM-PROBE.md`, Claude Code 2.1.348. One plan task adds it to `docs/research/`. No scenario pins an item of its "Not verified" list.

#### When it runs (D-RG9-01; HEVT-09)

- 60 seconds after a run ends, also after a run that failed. Not after a run that the user stopped, not before the first prompt. Once for each run.
- Only in the terminal (`ctx.mode` is `tui`), and not in a pi-subagents child. Claude Code does the same.
- The first key after the run ends cancels it for that run. So do a submitted line, a new run, a reload, a session switch, and a shutdown.
- While a background child runs, it waits. The child's end wakes the model, and the clock starts after that run. If no run follows the child's end, the clock starts at that end. The bus client of Phase 6 reads both the start and the end of a child.
- The delay is fixed. Claude Code's setting for it is undocumented and lives in a file that this extension does not read. Code takes the delay and the timer as parameters, so a test does not wait. How a scenario shortens it is the planner's choice: a variable that only the harness sets needs a row in the docs, so prefer the factory's options.
- The timer never keeps Pi alive.

#### What the hook gets and gives (D-RG9-02)

- Input: the common fields, `message: "Claude is waiting for your input"`, and `notification_type: "idle_prompt"`. No `title`, `permission_mode`, `effort`, or `model`.
- Claude Code ignores every output of this hook, exit 2 too. So does the bridge.

#### Admission (D-RG9-03)

- The event joins the admitted events with the matcher rule of the probe, tested against `notification_type`. A matcher that cannot match `idle_prompt`, such as `permission_prompt`, gives the existing mismatch reason for a matcher that never matches. The entry stays reported as unsupported, as HEVT-09 asks.

### Claude's Discretion

CONTEXT.md has no `Claude's Discretion` section. The one open choice it names is inside D-RG9-01: "How a scenario shortens it is the planner's choice: a variable that only the harness sets needs a row in the docs, so prefer the factory's options."

### Deferred Ideas (OUT OF SCOPE)

CONTEXT.md has no `Deferred Ideas` section. Its domain says: "Out of this phase: every other notification type (Pi has no source for them, a named Pi limit); any change to Pi (D-RG-02)."
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| HEVT-09 | "A `Notification` hook whose matcher admits `idle_prompt` runs once after the run has ended and the session has stayed idle for Claude Code's delay. Input, a new run, a session switch, and a running background child cancel it. Every other notification type stays reported as unsupported. **[decision]**" `[VERIFIED: .planning/REQUIREMENTS.md:53]` | Admission and matcher rule: Architecture Pattern 1. Idle clock and its cancels: Patterns 2 to 4. Background children: Pattern 5. Payload and ignored output: Pattern 6. Unsupported other types: Pattern 1 (mismatch note) and the records plan. The trace row reads `\| HEVT-09 \| Phase 9 \| Pending \|` `[VERIFIED: .planning/REQUIREMENTS.md:143]`. |
</phase_requirements>

## Project Constraints (from CLAUDE.md / AGENTS.md)

- Upstream parity is the default. A divergence needs a recorded decision with an ID or a named Pi gap. D-RG9-01 to D-RG9-03 are those records for this phase.
- No change to Pi (D-RG-02). A missing capability is a named Pi gap.
- Output only through `shared/notification-dispatch.ts`. No `process.stdout`/`process.stderr` writes, no `console.*` except the env-gated one in `shared/debug-log.ts` (IL-2, OBS-01). This matters here: Claude Code's `terminalSequence` output of a `Notification` hook cannot be written by the bridge.
- No new `node:child_process` site. The rule pack allows it only in `platform/git-process.ts`, `bridges/hooks/dispatch-exec.ts`, `bridges/hooks/async-rewake/registry.ts`, `platform/package-manager.ts`, and `platform/prompt-shell.ts`. The Notification hook must run through the existing executor (`routeHookHandler` -> `dispatchHookExec`).
- `npm run check` stays green: typecheck, ESLint (sonarjs cognitive complexity 15), fallow (dead code, `maxCognitive: 15`, `maxCyclomatic: 20`, dupes with no threshold, boundary zones, rule pack), Prettier, source/test pairing, unit tests, integration, cucumber (both profiles), and 100% direct coverage of every source-test pair.
- A user-visible behavior change ships with a cucumber scenario that fails without the change.
- Dependency injection over test-only seams. "Do not default a parameter to a live boundary. Wire real adapters in one composition module. Constructing a service or adapter must not ... start a timer" `[VERIFIED: .agents/skills/typescript-unit-tests/rules/pairing-and-design.md:41]`. Timer tests use `t.mock.timers.enable({ apis: ["setTimeout"] })` and `tick` `[VERIFIED: .agents/skills/typescript-unit-tests/rules/boundaries.md:19]`.
- Comments and test titles cite durable IDs (D-RG9-01, HEVT-09), never phase or plan numbers.
- Subagents and tests use a hermetic home (`node --import "$PWD/scripts/isolated-pi-home.mjs" --test <file>`).
- Do not commit to `main`; commits follow `.agents/skills/committing/SKILL.md`.

## Summary

The bridge already has every part this phase needs except the clock. An admitted event is a row in about ten closed tables, each typed `Record<BucketAEvent | DispatchableEvent, ...>`, so the compiler lists every place that needs a `Notification` row. The model-switch lane (`bridges/hooks/model-switch.ts`) is the pattern for an event that runs its bucket through `collectBucketOutcomes`, never awaits it, and never throws. The `PostModelSwitch` mismatch machinery (`matchersMatchingNoModelName`, `MatcherMismatchedHook`, `hookMatcherMismatchText`) gives D-RG9-03's `{hook matcher mismatch}` once it is generalized from "Claude Code model names" to "a list of names".

The new part is an idle clock: a small state machine that arms at `agent_settled` (when `aborted` is false, the mode is `tui`, and the process is not a pi-subagents child), waits while a background child runs, and is cancelled by the first terminal key (`ctx.ui.onTerminalInput`), a submitted line (`input`), any run start (`agent_start`), and `session_shutdown` (which Pi fires for quit, reload, new, resume, and fork). Pi invalidates a captured `ctx` after a reload or a session switch, so the fire path reads the context in a `try`/`catch` and runs nothing when it throws. The timer is `unref()`ed, as in `orchestrators/marketplace/background-update.ts`. The bus client `platform/subagent-bus.ts` subscribes only to `subagent:async-started` today. It gains a bounded running set that `subagent:async-complete` empties, the same way pi-subagents' own herdr status keeps its set.

Two choices need a flag. First, Pi calls the extension factory with one argument (`await factory(load.api)`), and the terminal harness always loads the real entry, so "the factory's options" cannot reach the terminal Pi without a new harness wrapper. The recommendation is a Pi-only delay variable with a docs row, the exact pattern of `PI_CLAUDE_MARKETPLACE_AUTOUPDATE_DELAY_MS` (D-PL8-14). Second, an `async` or `asyncRewake` `Notification` hook would today send its answer to the model or wake it on exit 2 through the async registry. D-RG9-02 says every output is ignored, so the registry needs a `Notification` guard. Without it, a rewake hook that exits 2 starts a run, whose end arms the clock again: a loop every 60 seconds.

**Primary recommendation:** Add `Notification` with a new matcher rule `notification-type` (read with `parseNameMatcher`, every group staged, tested against `"idle_prompt"`), a pure clock leaf `bridges/hooks/idle-clock.ts` with injected `delayMs` and timer, its Pi glue `bridges/hooks/idle-notification.ts` wired from `registerHooksBridgeWith`, a running set in `platform/subagent-bus.ts`, and the delay variable `PI_CLAUDE_MARKETPLACE_IDLE_NOTIFICATION_DELAY_MS` read once in `index.ts`.

## Architectural Responsibility Map

The tiers of this project are its layers, not web tiers.

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Admit `Notification`, its matcher rule, handler types | `domain/components/` | `shared/concerns/hooks.ts` (the `ClaudeHookEvent` union) | Every admission table lives in domain; `shared` restates the union because it cannot import domain |
| Mismatch verdict for a matcher that cannot match `idle_prompt` | `domain/components/hooks/` (partition + a shared verdict leaf) | `orchestrators/plugin/shared.ts` (note text) | The partition already computes the PostModelSwitch verdict on the resolver path |
| Idle clock state machine | `bridges/hooks/idle-clock.ts` (new, no Pi types) | -- | A pure leaf with an injected timer and delay; the unit tests drive it |
| Pi event wiring (arm, cancel, key listener, fire) | `bridges/hooks/idle-notification.ts` (new) | `bridges/hooks/event-router.ts` (the `pi.on` sites) | ARCHITECTURE.md: `registerHooksBridgeWith` holds the bridge's `pi.on` call sites |
| Running background children | `platform/subagent-bus.ts` | `index.ts` (passes the port) | The bus client is the one reader of pi-subagents' channels (D-RG4-04) |
| Payload `idle_prompt` | `bridges/hooks/payloads/notification.ts` (new) | `bridges/hooks/hook-payload.ts` (`TRANSLATORS`) | One payload module per event |
| Delay value | `index.ts` (composition root reads the env) | `docs/env-vars.md` | The only place that reads `process.env` for a production default |
| Ignore every output, async included | `bridges/hooks/idle-notification.ts` (discard outcomes) | `bridges/hooks/async-rewake/registry.ts` (guard) | The sync lane drops outcomes; the async lanes need an explicit guard |

## Standard Stack

No new package. Everything is in the tree or in the pinned peers.

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@earendil-works/pi-coding-agent` | 1.9.1 (peer `>=1.9.1`) | `agent_settled`, `agent_start`, `input`, `session_shutdown`, `ctx.mode`, `ctx.isIdle()`, `ctx.ui.onTerminalInput` | The host API; read through `platform/pi-api.ts` |
| `@earendil-works/pi-tui` | 1.9.1 (peer `*`) | `isKeyRelease` for the key filter (optional) | Already imported by `edge/fork-output.ts`; re-exported type at `platform/pi-api.ts:81` |
| `pi-subagents` | 0.89.2 (optional peer floor) | `subagent:async-started`, `subagent:async-complete` on `pi.events` | Never imported; channel names are string literals |
| `typebox` | tree version | Validate the complete payload | Existing validators in `platform/subagent-bus.ts` |
| `node:test` | Node 24 | `t.mock.timers` for the clock | Project rule |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| A running set fed by the bus | The `status.json` reader `bridges/hooks/workflow-status.ts` | Covers workflows only, polls the disk every 500 ms; the bus covers every background run with no I/O |
| `agent_start` as the run-start cancel | `before_agent_start` | `before_agent_start` fires only for a user message or a custom message with `triggerTurn`; `agent_start` fires for every agent loop, so a rewake run and a pi-subagents result turn also cancel |
| Delay variable | Factory options through a harness wrapper | See Pattern 7 and Questionable decision 1 |

**Installation:** none.

## Package Legitimacy Audit

Not applicable: this phase installs no external package. Every dependency named here is already in `package.json` or in the optional-peer cache.

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Architecture Patterns

### System Architecture Diagram

```
 Pi interactive session (ctx.mode === "tui", not PI_SUBAGENT_CHILD)
        |
 agent_settled {aborted}
        |-- aborted -----------------------------> (no arm)            D-RG9-01
        |-- mode != tui / child -----------------> (no arm)
        v
 +--------------------------- idle clock (one per bridge load) ----------------------+
 |  idle --arm--> [background runs?] --yes--> held --last child ends--> waiting        |
 |                        |no                    ^                         |           |
 |                        v                      |child starts             | delay     |
 |                     waiting ------------------+                         v           |
 |                        |                                             fire (once)    |
 |  cancel (any state -> idle): first real key (onTerminalInput), input,              |
 |  agent_start, session_shutdown (quit/reload/new/resume/fork), stale generation     |
 +---------------------------------------------------------------------------------- -+
        | fire: ctx.isIdle() read in try/catch (stale ctx -> drop)
        v
 collectBucketOutcomes(runtime, bucket "Notification", event {idle_prompt}, ...)
        | matcher test: matcherFiresOnCommandName(entry.matcher, "idle_prompt")
        v
 routeHookHandler -> dispatchHookExec (existing; sync / async / asyncRewake lanes)
        | outcomes discarded; async answer and rewake guarded off for Notification
        v
 hook process stdin: {session_id, transcript_path, cwd, hook_event_name:"Notification",
                      message:"Claude is waiting for your input", notification_type:"idle_prompt"}

 pi.events (pi-subagents) --async-started--> running set (cap) --async-complete--> remove
                                                     |                                  |
                                                     +---- clock.onBackgroundIdle() <---+
```

### Recommended Project Structure
```
extensions/pi-claude-marketplace/
├── bridges/hooks/idle-clock.ts               # NEW pure state machine (arm/hold/cancel/fire), injected timer + delay
├── bridges/hooks/idle-notification.ts        # NEW Pi glue: handlers for agent_settled/agent_start/input/session_shutdown, key listener, fire dispatch
├── bridges/hooks/payloads/notification.ts    # NEW translateNotification (idle_prompt stdin)
├── domain/components/hooks/name-verdicts.ts  # NEW (moved from claude-model-names.ts): vm-limited "selects no name" verdicts
└── platform/subagent-bus.ts                  # CHANGED: running set from async-started/async-complete
test/
├── bridges/hooks/idle-clock.test.ts
├── bridges/hooks/idle-notification.test.ts
├── bridges/hooks/payloads/notification.test.ts
└── domain/components/hooks/name-verdicts.test.ts
features/
├── hook/idle-notification.feature            # NEW terminal scenarios
└── lib/background-run-events.ts              # NEW harness Pi extension (stand-in for pi-subagents' bus events)
```

### Pattern 1: Admission and the `notification-type` matcher rule (D-RG9-03)

**What:** add `"Notification"` to every closed event table and add one matcher rule.

**Evidence and insertion points (all `[VERIFIED: <file>:<lines>]`, read this session or before the summary of this session):**

- `shared/concerns/hooks.ts`: `export type ClaudeHookEvent = | "SessionStart" ... | "SubagentStart" | "SubagentStop";` (lines 58-72). Add `| "Notification"`. A tool-event arm is not needed (`HookSummaryToolEvent` stays `"PreToolUse" | "PostToolUse" | "PostToolUseFailure"`).
- `domain/components/hook-events.ts:52-67` `ADMITTED_EVENT_NAMES` ends `"SubagentStart", "SubagentStop"`, `satisfies readonly ClaudeHookEvent[]`. Add `"Notification"`.
- `domain/components/hook-events.ts:134`: `type MatcherRule = "tool" | "closed-set" | "name" | "model-name" | "none";`. Add `"notification-type"`.
- `domain/components/hook-events.ts:184-199`: `MATCHER_RULES = { ..., PostModelSwitch: "model-name", SubagentStart: "name", SubagentStop: "name" } as const satisfies Readonly<Record<BucketAEvent, MatcherRule>>;`. Add `Notification: "notification-type"`, and a row in the doc table above it: `| Notification | notification_type | the constant "idle_prompt" (D-RG9-03) |`.
- `domain/components/hooks/partition.ts:84-109` `matcherCondition` switch has `case "name": ... return parseNameMatcher(rawMatcher).kind === "invalid-pattern" ? "regex" : null;` and `case "model-name": return null;`. Add `case "notification-type": return null;` (no group drops, so a matcher like `permission_prompt` installs without `--partial` and gets the mismatch reason instead).
- `bridges/hooks/event-router.ts:682-694` `routedMatcher`: `case "name": case "model-name": return parseNameMatcher(rawMatcher);`. Add `case "notification-type":` to that arm.
- `bridges/hooks/dispatch.ts:982` `NameRuleEvent` extracts only `"name"` events, and `entryFires` (around 1760-1775) switches on `MATCHER_RULES[claudeEvent]` for a `CompositeDispatchEvent`. Add `"Notification"` to the `CompositeDispatchEvent` exclusion list (lines 963-971: `Exclude<DispatchableEvent, "PostToolUse" | "PostToolUseFailure" | "Stop" | "StopFailure" | "PostModelSwitch" | "SubagentStart" | "SubagentStop">`), so `entryFires` needs no arm and `FailureNoticeEvent`/`showsFailures` (lines 507-516, 709-727) stay unchanged.
- `domain/components/hooks/handler-types.ts:28-43` `EVENT_HANDLER_TYPES`. Add `Notification: NO_MODEL_TYPES` (`["command", "http", "mcp_tool"]`, line 26). Upstream: "Events supporting only `command`, `http`, and `mcp_tool` (no `prompt` or `agent`): ... `Notification` ..." `[CITED: code.claude.com/docs/en/hooks, section on events and hook types, read 2026-12-19]`. A `prompt` hook on `Notification` therefore gets `{hook type mismatch}` (HTYP-01) and an `http` one "not yet", as on `PostModelSwitch`.
- `bridges/hooks/wire-protocol.ts:50-66` `PLAIN_STDOUT_IS_CONTEXT`: add `Notification: false`.
- `bridges/hooks/timeout.ts:75-90` `BLOCKING_EVENT_DEFAULT_SECONDS`: add `Notification: undefined` (no upstream lowering is known) `[ASSUMED]`.
- `bridges/hooks/async-rewake/rewake-text.ts:19` `MATCH_FIELDS: Record<DispatchableEvent, string | undefined>`: add `Notification: "notification_type"`.
- `bridges/hooks/hook-payload.ts:42-57` `TRANSLATORS` and `:70-85` `REQUIRED_EVENT_FIELDS`: add `Notification: translateNotification` and `Notification: ["message", "notification_type"]` (or the fields the event carries, as the other rows do).
- `bridges/hooks/event-router.ts:190-212` `CHILD_EVENT_POLICY ... satisfies Record<BucketAEvent, ChildEventOutcome>`: add `Notification: "suppress"` with the comment "Claude Code sends the notice in the main session only (D-RG9-01)".
- `domain/components/hooks/pi-subagents-need.ts:5` lists `SubagentStart`/`SubagentStop` only; Notification needs no pi-subagents. No change.

**The mismatch (D-RG9-03).** Today `matcherMismatchedHooks(supported)` reads only `supported.PostModelSwitch` and pushes `{ event: "PostModelSwitch", matcher }` `[VERIFIED: domain/components/hooks/partition.ts:218-227]`. `MatcherMismatchedHook` is `{ readonly event: "PostModelSwitch"; readonly matcher: string }` `[VERIFIED: partition.ts:37-40]`, and its persisted schema is `event: Type.TString; matcher: Type.TString` `[VERIFIED: domain/resolver-types.ts:122-125]`, so widening the TypeScript type to `"PostModelSwitch" | "Notification"` needs no schema or state change. The verdict function `matchersMatchingNoModelName(rawMatchers)` tests every regex of one plugin in one `node:vm` run of at most 500 ms (`PATTERN_TESTS_LIMIT_MS = 500`, `SELECTS_NO_NAME`, `patternVerdicts`) `[VERIFIED: domain/components/hooks/claude-model-names.ts:136-194]`. Move the vm part to a leaf that takes the names (`matchersMatchingNoName(groups: readonly { rawMatchers; names }[])` or a pair list), so both events' patterns of one plugin share the one 500 ms run, as D-RG3-02 promises. A plain second call would give a plugin up to 1 s and fallow `dupes` would flag a copy.

**The note.** `hookMatcherMismatchText` prints `hook on ${hook.event}${matcherClause(hook.matcher)}${invalid} matches no Claude Code model name: it runs only for a model that Claude Code has no name for` `[VERIFIED: orchestrators/plugin/shared.ts:232-244]`. It must branch on `hook.event`. Recommended Notification text: `hook on Notification (matcher "permission_prompt") does not match idle_prompt, the one notification type that Pi raises: it never runs` `[ASSUMED wording]`. The invalid-pattern clause stays. The reason token stays `{hook matcher mismatch}` (closed vocabulary `[VERIFIED: shared/notification-types.ts:319]`), so install, cascade members, enable, update, import's enable row, and apply's rows carry it with no new code (D-RG3-02 reach).

**What each case shows after the change:**

| Hooks | install | list/info row | info `hooks:` block / note |
|---|---|---|---|
| `Notification` matcher `idle_prompt`, `idle_.*`, `""`, `*`, or `idle_prompt\|permission_prompt` | installs, no `--partial` | `(installed)` | `Notification` (no suffix) |
| matcher `permission_prompt`, `Idle_Prompt`, or an invalid regex | installs, no `--partial` | `(installed) {hook matcher mismatch}` | `Notification`, plus the note above |
| `prompt`/`agent` handler on Notification | as today for `{hook type mismatch}` | `{hook type mismatch}` | the HTYP-01 note |

Today (HEAD c86bbb84) every one of these is an event drop: `dropped: [{ kind: "event", event: "Notification" }]` `[VERIFIED: test/domain/components/hooks/partition.test.ts:180-189]`, `{unsupported hooks}`, `--partial` required, and info lists `Notification (unsupported)` `[VERIFIED: test/orchestrators/plugin/info.test.ts:5459]`.

### Pattern 2: The idle clock leaf (`bridges/hooks/idle-clock.ts`)

**What:** a pure state machine with no Pi types, so the unit test drives every transition with a fake timer.

```typescript
// Sketch, not verified code.
export interface IdleTimer {
  readonly start: (fire: () => void, delayMs: number) => () => void; // returns its cancel
}
export interface IdleClock {
  readonly runEnded: (backgroundRunning: boolean) => void; // agent_settled, not aborted
  readonly backgroundIdle: () => void;                      // the running set became empty
  readonly backgroundStarted: () => void;                   // a child started while waiting
  readonly cancel: () => void;                               // key, input, agent_start, shutdown
  readonly stop: () => void;                                 // session_shutdown: cancel and refuse later arms
}
export function createIdleClock(deps: { delayMs: number; timer: IdleTimer; onFire: () => void }): IdleClock
```

States: `idle` (nothing armed), `held` (the run ended while a background child runs), `waiting` (timer set), `stopped` (after `session_shutdown`). Transitions:

| From | Event | To | Effect |
|---|---|---|---|
| idle | `runEnded(false)` | waiting | start timer |
| idle | `runEnded(true)` | held | -- |
| held | `backgroundIdle()` | waiting | start timer (D-RG9-01: "If no run follows the child's end, the clock starts at that end") |
| waiting | `backgroundStarted()` | held | cancel timer `[ASSUMED: Claude Code's hasBackgroundAgents check is read at fire time; a child cannot start while idle except from a scheduled run]` |
| waiting | timer fires | idle | `onFire()` once |
| idle/held/waiting | `cancel()` | idle | cancel timer |
| any | `stop()` | stopped | cancel timer; every later call does nothing |

The production `IdleTimer` is built in the composition root: `(fire, ms) => { const t = setTimeout(fire, ms); t.unref(); return () => clearTimeout(t); }`. Precedent: `timer = setTimeout(() => { runPass(ctx); }, delay); timer.unref();` `[VERIFIED: orchestrators/marketplace/background-update.ts:106-110]`, `}, STATUS_READ_MS).unref();` `[VERIFIED: bridges/hooks/workflow-status.ts:133-136]`, and `sigtermTimer.unref();` `[VERIFIED: bridges/hooks/exec-timer.ts:205]`.

### Pattern 3: Pi wiring (`bridges/hooks/idle-notification.ts` + `event-router.ts`)

**Arm at `agent_settled`.** Pi: `const aborted = this._agentRunAbortRequested; await this._extensionRunner.emit({type:"agent_settled", aborted})` `[VERIFIED: pi-coding-agent dist/core/agent-session.js:754-778]`; the event is "Fired after an agent run has fully settled and no automatic retry, compaction, or queued continuation will run" `[VERIFIED: dist/core/extensions/types.d.ts:828-833]`. The existing subscription is `pi.on("agent_settled", bind((generation) => settleHandlerFor(runtime, generation, pi, opts.executor)));` `[VERIFIED: bridges/hooks/event-router.ts:2080-2083]`, and `settleHandlerFor` awaits the StopFailure hooks. Pi awaits handlers in order, so register the idle arm handler **before** that line, so the clock starts at the run's end, not after the StopFailure hooks (probe n5: idle 4.01 s after `StopFailure`). A continuing Stop (D-PG5-01) returns `continue: true` from `agent_before_settle`, so the run goes on and `agent_settled` comes once at the true end.

Arm conditions, each read in a `try`/`catch` that writes `hookDebugLog` and arms nothing on a throw:
- `event.aborted === false` (Esc gives no notice; probe interrupt row).
- `ctx.mode === "tui"` (`ExtensionMode = "tui"|"rpc"|"json"|"print"`, `mode: ExtensionMode` on every context `[VERIFIED: dist/core/extensions/types.d.ts:238,242-245]`). This one check also excludes every in-process child of pi-subagents: a foreground child or a waiting fork's child binds extensions with `mode: "print"` `[VERIFIED: node_modules/.cache/optional-peers/node_modules/pi-subagents/src/runs/shared/child-session.js:548-567]`.
- `dispatchesInCurrentSession("Notification")`, which with `Notification: "suppress"` is false when `PI_SUBAGENT_CHILD=1` `[VERIFIED: event-router.ts:221-223]` (background runner children).
- The routing bucket `Notification` is not empty (no listener, no timer, when no plugin has the hook).

**Key listener.** At arm, call `ctx.ui.onTerminalInput(handler)` and keep its unsubscribe. `TerminalInputHandler = (data: string) => { consume?: boolean; data?: string } | undefined`; `onTerminalInput(handler): () => void` "Listen to raw terminal input (interactive mode only)" `[VERIFIED: dist/core/extensions/types.d.ts:60-63,98-99]`. The handler returns `undefined`, so the key still reaches the editor. pi-tui gives every input listener the raw data before the focused component, after color responses only `[VERIFIED: pi-tui dist/tui.js:805-832]`, so the listener sees focus reports (`\x1b[I`, `\x1b[O`), SGR mouse reports, cell-size replies (`\x1b[6;<h>;<w>t`), and Kitty key releases. Treat those as no key (probe: a focus report did not cancel). pi-tui exports `isKeyRelease` `[VERIFIED: pi-tui dist/index.d.ts:23, keys.d.ts:142]`. Remove the listener at the first real key, at fire, and at every cancel. Interactive mode also removes every extension listener at `/reload` and at a session switch (`resetExtensionUI()` -> `clearExtensionTerminalInputListeners()`) `[VERIFIED: dist/modes/interactive/interactive-mode.js:2080-2092]`. The precedent for a guarded listener is `edge/fork-wait-ui.ts` (only when `ctx.mode === "tui" && ctx.hasUI`, `attempt()` with `hookDebugLog`, idempotent `close`).

**Cancels.** `input` (any source; every submitted line), `agent_start` ("Fired when an agent loop starts", once per loop `[VERIFIED: dist/core/agent-session.js:975-977]`; there is no `agent_start` subscription today), and `session_shutdown`, whose reasons are `"quit" | "reload" | "new" | "resume" | "fork"` `[VERIFIED: dist/core/extensions/types.d.ts:663-668]`. A session switch runs `teardownCurrent`: `await this.session.abort(); await emitSessionShutdownEvent(...); ... this.session.dispose();` `[VERIFIED: dist/core/agent-session-runtime.js:121-132]`. So `session_shutdown` covers D-RG9-01's reload, switch, and shutdown in one handler; call `clock.stop()` there.

**Generation.** The hooks runtime is per load and its counter advances at each `registerHooksBridgeWith` (`let generation = 0; ... advanceGeneration(): number { generation += 1; ...}` `[VERIFIED: bridges/hooks/runtime.ts:353,406-412]`). Use the existing `bind` (`if (runtime.currentGeneration() !== capturedGeneration) { return undefined; }` `[VERIFIED: event-router.ts:1031-1044]`) for every new subscription, and check the generation once more in the fire callback, as `collectBucketOutcomes` already does.

**Stale context.** Every `ctx` getter calls `runner.assertActive()`, which throws "This extension ctx is stale after session replacement or reload..." after `invalidate()` `[VERIFIED: dist/core/extensions/runner.js:489-498,625-707]`; `dispose()` calls `invalidate(...)` `[VERIFIED: dist/core/agent-session.js:1087-1098]`. So a `ctx` captured at `agent_settled` stays usable 60 s later unless the session was replaced or reloaded, and then each read throws. The fire path reads `ctx.isIdle()` first inside `try`/`catch`; a throw or `false` runs nothing.

**New `pi.on` count.** Today `registerHooksBridgeWith` has 17 `pi.on` calls (ARCHITECTURE.md). Add `agent_settled` (arm), `agent_start` (cancel), `input` (cancel), and `session_shutdown` (stop): 21. The input and shutdown cancels could fold into existing handlers, but separate subscriptions keep `sessionShutdownCallback` (lines 1581-1612) and the STOP-07 handler unchanged and keep the new code under the complexity ceilings. The header comment of `registerHooksBridgeWith` (lines 1693-1731) and ARCHITECTURE.md's count change.

### Pattern 4: Fire and dispatch (D-RG9-02)

**What:** the model-switch lane is the template: "`startSwitchRun` calls `collectBucketOutcomes(... (entry) => canonical === undefined || matcherFiresOnCommandName(entry.matcher, canonical), executor).then(...).catch(log)`" (summary of `bridges/hooks/model-switch.ts`, read before this session's summary). `collectBucketOutcomes(runtime, bucket, event, ctx, pi, matcherFires, executor = routeHookHandler)` returns `[]` when the generation changed `[VERIFIED: bridges/hooks/dispatch.ts:289-300]`.

```typescript
// Sketch: the fire callback the clock calls.
function fireIdleNotification(): void {
  try {
    if (!ctx.isIdle() || runtime.currentGeneration() !== generation) return;
    const bucket = runtime.getRoutingBucket("Notification");
    void collectBucketOutcomes(runtime, bucket, IDLE_EVENT, ctx, pi,
        (entry) => matcherFiresOnCommandName(entry.matcher, "idle_prompt"), executor)
      .catch((err: unknown) => { hookDebugLog(`idle notification: ${errorMessage(err)}`); });
  } catch (err: unknown) {
    hookDebugLog(`idle notification not sent: ${errorMessage(err)}`);
  }
}
```

- Never awaited, never throws (NFR-2). Outcomes are discarded: no `showOutcomeNotices`, no `failureNotices`, no block, no context (Claude Code "Exit code and stderr are ignored" for `Notification` `[CITED: code.claude.com/docs/en/hooks]`; probe n5).
- Handler types: only `command` runs (`RUNNABLE_HANDLER_TYPES = ["command"]` `[VERIFIED: domain/components/hooks/handler-types.ts:46]`; `HANDLER_SPECS` holds only `command` `[VERIFIED: bridges/hooks/handler-router.ts:57-59]`).
- **Async lanes (must change).** `dispatchHookExec` sends `asyncRewake === true || async === true` hooks to `spawnAndRegister` `[VERIFIED: bridges/hooks/dispatch-exec.ts:166]`. At exit, `EXIT_HANDLERS.rewake` calls `wakeOnExitTwo(entry, exit)` on code 2 and `EXIT_HANDLERS.plain` calls `sendAsyncAnswer`, which sends the hook's `systemMessage`/`additionalContext` to the model with `deliverAs: "nextTurn"` `[VERIFIED: bridges/hooks/async-rewake/registry.ts:585-603,692-760]`. For `Notification` both break D-RG9-02, and the rewake one loops (exit 2 -> run -> settle -> 60 s -> exit 2). Add one guard in `finalizeChild` or in the two exit handlers: when `entry.claudeEvent === "Notification"`, write a debug line and do nothing. Whether Claude Code wakes on an `asyncRewake` `Notification` hook was not probed `[ASSUMED]`; D-RG9-02's "exit 2 too" decides it for the bridge.

**Payload** (`bridges/hooks/payloads/notification.ts`, form of `payloads/post-model-switch.ts`, whose translator returns `session_id: ctx.sessionId, transcript_path: ctx.transcriptPath, cwd: ctx.cwd, hook_event_name: ...` `[VERIFIED: bridges/hooks/payloads/post-model-switch.ts:43-51]`):

```typescript
export interface IdleNotificationEvent { readonly notification_type: "idle_prompt"; readonly message: string }
export function translateNotification(event: IdleNotificationEvent, ctx: TranslationContext): NotificationStdin {
  return { session_id: ctx.sessionId, transcript_path: ctx.transcriptPath, cwd: ctx.cwd,
           hook_event_name: "Notification", message: event.message, notification_type: event.notification_type };
}
```

`prompt_id` stays unsent, as on every event (the comment "`pricing` and `prompt_id` are never sent (D-RG3-03)" `[VERIFIED: post-model-switch.ts:39-42]`); the probe saw `prompt_id` in Claude Code's input, so this is a recorded difference. `TranslationContext` is `{ sessionId; transcriptPath; cwd }` `[VERIFIED: bridges/hooks/translation-context.ts:57-60]`.

### Pattern 5: Background children (`platform/subagent-bus.ts`)

**Now:** `createSubagentBus(events)` subscribes once to `subagent:async-started`, validates `{ id: string, toolCallId?, workflowKey?, parentWorkflowRunId? }`, and keeps at most `MAX_RUN_IDS = 256` ids, oldest first out; it exposes only `isBackgroundRun(runId)` `[VERIFIED: platform/subagent-bus.ts:41,59-104]`. `watchAsyncRun` already subscribes per fork to `subagent:async-complete` with `ASYNC_COMPLETE_VALIDATOR = Compile(Type.Object({ runId: Type.String(), agent: Type.String() }))` `[VERIFIED: platform/subagent-bus.ts:536-593]`. `index.ts` creates one bus per load: `const subagentBus = createSubagentBus(pi.events);` `[VERIFIED: index.ts:178]` and passes `isBackgroundRun: subagentBus.isBackgroundRun` to `registerHooksBridge` (lines 282-287).

**pi-subagents 0.89.2 facts** (all `[VERIFIED: node_modules/.cache/optional-peers/node_modules/pi-subagents/...]`):
- Channels: `SUBAGENT_ASYNC_STARTED_EVENT = "subagent:async-started"`, `SUBAGENT_ASYNC_COMPLETE_EVENT = "subagent:async-complete"` (`src/shared/types.js:8,12`).
- Start emits: a background runner `{ ..., id, pid, sessionId, mode: resultMode, agent: firstAgents[0], ... }` (`src/runs/background/async-execution.js:1546-1560`), a single run `{ ..., id, mode: "single", agent, ... }` (`:2157-2172`), and a background workflow `{ ..., id: workflowRunId, mode: "workflow", agent: "workflow", ... }` (`src/runs/foreground/subagent-executor.js:5440-5453`). A background fork (RPC `spawn`) is a background run, so it takes the first path.
- Complete emits: the result watcher `pi.events.emit(SUBAGENT_ASYNC_COMPLETE_EVENT, { ...data, runId, triggerTurn, intercomDelivered, ... })` **after** `const accepted = await delivery;` of `notifier.deliver(...)` (`src/runs/background/result-watcher.js:504-575`); a workflow-awaited child `{ id: runId, runId, ..., triggerTurn: false, awaitedByWorkflow: true }` (`src/runs/foreground/subagent-executor.js:3036-3057`); a detached workflow `{ id: input.workflowRunId, runId: input.workflowRunId, mode: "workflow", agent: "workflow", ... }` (`src/runs/foreground/workflow-detach-reconcile.js:260-270`).
- pi-subagents' own running set: `const id = typeof data.runId === "string" ? data.runId : data.id;` (`src/integrations/herdr-status.js:70-75`), `runs.set(run.id, run)` on start and `runs.delete(id)` on complete (`:276-300`).

**Smallest change:** in `createSubagentBus`, keep `runIds` as is and add a `running` `Set<string>`: add on a valid start, delete on a complete whose `runId` (else `id`) is a non-empty string. Cap it at 256 (drop the oldest, insertion order). Notify listeners when a delete empties the set. New port, passed from `index.ts` to `registerHooksBridge` beside `isBackgroundRun`:

```typescript
export interface BackgroundRuns {
  readonly running: () => boolean;
  readonly onIdle: (listener: () => void) => () => void; // called when the last running id ends
}
```

**Cases:**

| Case | What happens |
|---|---|
| Child ends and its result wakes a run (`triggerTurn` true) | pi-subagents delivers first, then emits `async-complete`. Either order works: `agent_start` cancels (state idle); `onIdle` from idle does nothing; the woken run's `agent_settled` arms the clock. If `onIdle` comes first, the clock starts and `agent_start` cancels it. |
| Child ends with no run (`triggerTurn` false, or a result that is held) | `onIdle` from `held` starts the clock at the end (D-RG9-01). |
| Background fork (RPC `spawn`) | Same as a background run: start and complete on the same channels. |
| Background workflow | The coordinator start (`mode: "workflow"`) and its complete count as one running id; a runner leaf has its own start. |
| A child that never ends (crash, killed runner) | The set keeps its id until the load ends, so the clock stays held for that load. That matches Claude Code waiting on `hasBackgroundAgents`. The cap bounds memory, not the hold. `[ASSUMED: acceptable; no time expiry]` |
| pi-subagents absent | No events: the set stays empty, the clock never holds. |
| Child started in another session or before a `/reload` | The new load's bus starts empty (the factory runs again per load), so it does not know that child; the clock may fire while it runs. Rare; recorded as a limit. `[ASSUMED]` |

`pi.events` subscriptions of an old load are never removed today (`events.on(...)` with no dispose in `createSubagentBus`), so an old load's set keeps updating after a reload. It holds no timer (its clock was stopped at `session_shutdown`), so this is harmless.

### Pattern 6: Modes and children (D-RG9-01)

- Terminal only: `ctx.mode === "tui"` at arm. RPC, JSON, and print never arm. In print and JSON, `onTerminalInput` is a no-op from the default UI context `[VERIFIED: dist/core/extensions/runner.js:132-164]` (`onTerminalInput: () => () => {}`).
- Background runner child: `Notification: "suppress"` in `CHILD_EVENT_POLICY`, read through `dispatchesInCurrentSession` (`!isSubagentChild(process.env) || CHILD_EVENT_POLICY[event] === "dispatch"`) `[VERIFIED: event-router.ts:221-223]`.
- In-process child (foreground child, waiting fork's child): bound with `mode: "print"` `[VERIFIED: pi-subagents src/runs/shared/child-session.js:566-567]`, so the mode check excludes it. A waiting fork's child also loads `fork-child.ts`, which "imports nothing of the hooks runtime" (ARCHITECTURE.md). Probe n4: Claude Code's subagent sends no notice.

### Pattern 7: The delay seam

**Facts.** Pi calls the factory with one argument: `await factory(load.api);` `[VERIFIED: dist/core/extensions/loader.js:545]`, and `claudeMarketplaceExtension(pi: ExtensionAPI)` takes only `pi` `[VERIFIED: index.ts:132]`. The terminal harness always loads the real entry and adds others after it: `/** Absolute paths of the extensions Pi loads after the real one, in load order. */ readonly extensions?: readonly string[];` and passes any variable: `/** Variables added to the child's environment after the allowlisted ones. */ readonly variables?: ...` `[VERIFIED: features/lib/pi-tui.ts:48-64]`. A step already sets a terminal variable: `the tui session starts with the environment variable {string} set to {string}` `[VERIFIED: features/step_definitions/marketplace/background-update.steps.ts:37]` (via `setTuiVariable`, `features/support/world.ts:1395-1401`). The precedent knob: `const knob = env.PI_CLAUDE_MARKETPLACE_AUTOUPDATE_DELAY_MS; if (knob === undefined || !/^\d+$/.test(knob)) { return AUTOUPDATE_MAX_DELAY_MS; } ... return delay <= TIMER_MAX_DELAY_MS ? delay : AUTOUPDATE_MAX_DELAY_MS;` with `TIMER_MAX_DELAY_MS = 2_147_483_647` `[VERIFIED: orchestrators/marketplace/background-update.ts:44,68-77]`, and its docs row "`PI_CLAUDE_MARKETPLACE_AUTOUPDATE_DELAY_MS` (pi-only) ... A Pi-only delay variable exists so that a test or an operator does not have to wait up to ten minutes." `[VERIFIED: docs/env-vars.md:308-310]`.

**Option A (recommended): a Pi-only variable** `PI_CLAUDE_MARKETPLACE_IDLE_NOTIFICATION_DELAY_MS`. `index.ts` reads it once (whole milliseconds 1 to 2147483647, else 60000) and passes `{ delayMs, timer }` to `registerHooksBridge`. Costs: one read, one docs row in `docs/env-vars.md`, one line in the D-RG9-01 row. The harness needs no change.

**Option B: factory options.** Export a second factory `createClaudeMarketplaceExtension(options)` from `index.ts`, add a harness Pi extension under `features/lib/` that calls it with a short delay, and give `PiTuiOptions` a way to replace the real entry (today it can only add extensions after it; loading both registers every handler twice). Costs: an `index.ts` refactor, a `fallow-ignore-next-line unused-export` marker (only `features/` would use the export), a new `PiTuiOptions` field, and terminal scenarios that run a different entry than users do.

The planner may pick B to honor the stated preference; A is simpler and has a direct precedent (D-PL8-14). See Questionable decision 1.

### Anti-Patterns to Avoid
- **Arming after the StopFailure hooks:** register the arm before the existing `agent_settled` subscription, or the delay grows by the hook time.
- **Consuming keys:** the key listener must return `undefined`; returning `{ consume: true }` would eat the user's first key.
- **Logging the key data:** never put the `data` string in a debug line.
- **Calling `showOutcomeNotices` or `failureNotices` for Notification:** every output is ignored.
- **A second `node:vm` run per event:** one plugin's patterns share one 500 ms run (D-RG3-02).
- **Defaulting the timer parameter to `setTimeout`:** wire the real timer in the composition root (unit-test rule).
- **Holding the clock on `isBackgroundRun`:** that list keeps ended runs for the HEVT-07 observer; use the new running set.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Matcher parsing for `notification_type` | A new parser | `parseNameMatcher` + `matcherFiresOnCommandName` (`domain/components/hooks/matcher.ts`) | Exact, `\|` list, case-sensitive regex, `""`/`*` match all: the probe's rule exactly |
| Regex mismatch verdict | A new vm sandbox | The generalized `patternVerdicts` / `SELECTS_NO_NAME` | Catastrophic backtracking bound already solved |
| Running the hook | Spawning a process | `collectBucketOutcomes` -> `routeHookHandler` -> `dispatchHookExec` | Rule pack forbids a new child_process site; env, timeouts, async lanes already handled |
| Generation guard | A new counter | `bind(...)` and `runtime.currentGeneration()` | Existing per-load guard |
| Reading pi-subagents' bus | Importing pi-subagents | String channel names + typebox validators in `platform/subagent-bus.ts` | Soft dependency is never imported |
| Unref timer | A custom scheduler | `setTimeout(...).unref()` in the composition-root adapter | Same as `background-update.ts` |

**Key insight:** the only genuinely new logic is the state machine (about 60 lines). Everything around it already exists in a sibling event lane.

## Runtime State Inventory

Not a rename or migration phase. One persisted shape is touched: `hookMatcherMismatches` in a resolved plugin record already stores `event` as `Type.TString` `[VERIFIED: domain/resolver-types.ts:122-125]`, so a `Notification` row needs no state migration and no `STATE_SCHEMA_VERSION` change. Installed plugins whose `Notification` groups were dropped by an earlier install (event drop, `--partial`) keep the staged copy without those groups until reinstall or `reset`, as `UserPromptExpansion` did (D-PG6-21) `[ASSUMED: the staged hooks.json is the router's source (HSRC-05), so an old staged copy has no Notification group]`. The planner should decide whether the docs say "run `/claude:plugin reset` or reinstall" for this case.

## Common Pitfalls

### Pitfall 1: The rewake loop
**What goes wrong:** an `asyncRewake` Notification hook that exits 2 wakes the model; the woken run's end arms the clock; 60 s later it runs again.
**Why it happens:** `EXIT_HANDLERS.rewake` wakes on exit 2 for every event.
**How to avoid:** guard `Notification` in the registry's exit path (Pattern 4).
**Warning signs:** a unit test of the registry with `claudeEvent: "Notification"` and code 2 sees a `sendMessage`.

### Pitfall 2: A captured `ctx` after a reload or switch
**What goes wrong:** the fire callback reads `ctx.ui` or `ctx.sessionManager` after Pi invalidated the runner; the read throws inside a timer callback, which nothing catches.
**How to avoid:** `session_shutdown` stops the clock; the fire callback still wraps every `ctx` read in `try`/`catch`.

### Pitfall 3: Focus and mouse reports cancel the notice
**What goes wrong:** in alt-screen mouse mode pi-tui enables focus reporting (`\x1b[?1004h`, `FOCUS_IN = "\x1b[I"` `[VERIFIED: pi-tui dist/tui-alt-screen.js:16-19]`), so switching windows would cancel.
**How to avoid:** a filter function for non-key sequences, unit-tested per sequence.

### Pitfall 4: Every closed table compiles but one switch does not
**What goes wrong:** a new `MatcherRule` member fails every `switch (MATCHER_RULES[...])` with TS7030 or an exhaustiveness error (project memory "Missing switch arm fails under noImplicitReturns").
**How to avoid:** add the rule and run `npm run typecheck` first; the switches are at `partition.ts:98`, `event-router.ts:683`, and `dispatch.ts` (only if Notification stays a composite event, which this plan avoids).

### Pitfall 5: Pinned tests use `Notification` as "the unsupported event"
**What goes wrong:** about 15 unit files and 2 feature rows use `Notification` as their example of an unsupported event (see "Pinned old state"). They fail as soon as the event is admitted.
**How to avoid:** swap each to another unsupported event (`PermissionRequest` is the closest: also "Pi has no event", and not planned). Keep the test's meaning.

### Pitfall 6: Two 500 ms vm runs per plugin
**How to avoid:** one run over both events' patterns (Pattern 1).

### Pitfall 7: Waiting on a quiet terminal in a scenario
**What goes wrong:** "did not run" needs time to pass; a short fixed sleep is flaky and a long one is slow.
**How to avoid:** a positive witness where possible (a later run's notice), a quiet wait bounded by the scenario's own delay (twice the delay) otherwise; unit tests carry the exact timing proofs.

### Pitfall 8: Register order of `input`
**What goes wrong:** the typed refusal (`edge/typed-refusal.ts`) is the first `input` handler and returns `handled`; Pi then may not call later `input` handlers `[ASSUMED]`. A refused typed line would then not cancel the clock through `input`.
**How to avoid:** the key listener cancels on the first key of that line anyway, so the clock is already cancelled. No extra work; note it in the unit test of the glue.

## Code Examples

### Payload unit case (form)
```typescript
// Source: pattern of test/bridges/hooks/payloads/post-model-switch.test.ts
test("D-RG9-02: an idle_prompt stdin has the common fields, the message, and the type", () => {
  assert.deepStrictEqual(
    translateNotification({ notification_type: "idle_prompt", message: "Claude is waiting for your input" },
      { sessionId: "s", transcriptPath: "/t.jsonl", cwd: "/w" }),
    { session_id: "s", transcript_path: "/t.jsonl", cwd: "/w", hook_event_name: "Notification",
      message: "Claude is waiting for your input", notification_type: "idle_prompt" },
  );
});
```

### Clock unit case (form)
```typescript
test("D-RG9-01: the first key after the run ends cancels the notice of that run", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const fired: string[] = [];
  const clock = createIdleClock({ delayMs: 60_000, timer: productionTimer, onFire: () => fired.push("fire") });
  clock.runEnded(false);
  clock.cancel();
  t.mock.timers.tick(60_000);
  assert.deepStrictEqual(fired, []);
});
```

### Scenario skeleton (terminal)
```gherkin
Scenario: A Notification hook on idle_prompt runs once after a run ends and the terminal stays idle
  Given the marketplace "fixtures" is published as a dir source
  Given the marketplace "fixtures" offers these plugins:
    | name | version |
    | demo | 1.0.0   |
  Given the published plugin "demo" of the marketplace "fixtures" has these hooks, each recording its runs:
    | name   | event        | matcher     |
    | notice | Notification | idle_prompt |
  Given the marketplace "fixtures" is added to the project scope
  Given the user has run "/claude:plugin install demo@fixtures --scope project"
  Given the tui session starts with the environment variable "PI_CLAUDE_MARKETPLACE_IDLE_NOTIFICATION_DELAY_MS" set to "500"
  Given the user has started pi in the terminal with the scripted model
  When the user types "hi" in pi's terminal and waits for 1 hook run
  Then the hooks record these runs:
    | event        | session | message                          | notification type | cwd           | arguments |
    | Notification | first   | Claude is waiting for your input | idle_prompt       | {project dir} | notice    |
```
The runs table maps every stdin key to a column by replacing `_` with a space (`STDIN_COLUMNS[key] ?? key.replaceAll("_", " ")` `[VERIFIED: features/step_definitions/hook/runs.steps.ts:131]`), so `message` and `notification type` need no harness change. `the user types {string} in pi's terminal and waits for {int} hook run(s)` exists `[VERIFIED: features/step_definitions/model.steps.ts:432-437]` and waits up to 20 s (`SWITCH_HOOK_RUNS_TIMEOUT_MS = 20_000`, line 308). The scripted model's reply steps must be set as the existing terminal scenarios do (`Given the scripted model plays these steps:`), and the exact column list of the runs table follows `features/hook/model-switch.feature:119-139`.

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `Notification` dropped as an unsupported event: "Pi has no subscriber bus for user notifications" `[VERIFIED: docs/hooks-compatibility.md:107,482]` | `idle_prompt` runs from an extension-side idle clock on Pi's own events; other types are a named Pi gap | This phase | Plugins with `Notification` hooks install without `--partial` |
| Claude Code docs list 14 notification types `[CITED: code.claude.com/docs/en/hooks, Notification matcher table]` | Pi can raise only `idle_prompt` (no permission dialog, no elicitation, no auth flow, no agent view, no usage-limit wait, no mods) | -- | Every other type is "never runs" in the note and docs |

**Deprecated/outdated text after this phase:**
- `docs/hooks-compatibility.md:107` row and `:482` bullet ("Blocked on upstream Pi support").
- `docs/competitive-analysis/README.md:64` ("`Setup`, `Notification`, and `InstructionsLoaded`: no item. We read these as Pi capability gaps.") and `:178` ("**`Notification`, `CwdChanged`, `Setup`:** Pi has no matching event or mode.").
- `docs/messaging-style-guide.md:538` uses `Notification` as the example of a non-bucket-A event.
- `docs/research/claude-hooks-vs-pi-events.md` (lines 71, 146, 175, 214, 265, 323-324, 398, 604) is a dated research record; leave it, or add one line that points to the new evidence page. Line 265 proposes a Pi change, which D-RG-02 rules out; do not act on it.

## Pinned old state (what must change)

| Where | Today | After |
|---|---|---|
| `test/domain/components/hook-events.test.ts:19-20,25-26` | `// @ts-expect-error Events outside bucket A are not admitted.` `void ("Notification" satisfies BucketAEvent);` and the same for `DispatchableEvent` | `void ("Notification" satisfies BucketAEvent);` without the directive, and the expect-error lines move to another event (e.g. `"PermissionRequest"`) |
| `test/shared/concerns/hooks.test.ts:35,38-39,57,60,131-133` | lenient entries and `// @ts-expect-error Notification is not a closed Claude hook event` | `"Notification" satisfies ClaudeHookEvent`; the expect-error and lenient examples use another event |
| `test/domain/components/hooks/partition.test.ts:180-189,536-565` | `dropped: [{ kind: "event", event: "Notification" }]` | another unsupported event; add `notification-type` cases (kept, no drop, mismatch verdicts) |
| `test/domain/components/hooks.test.ts:757,785` + fixtures `test/fixtures/hooks-notification-only.json`, `hooks-posttooluse-and-notification.json` | `Notification` as the dropped event | rename fixtures and their event |
| `test/domain/hooks-composition.test.ts:970-985,1097-1126` | `Notification` dropped, in `declaredEvents` | another event |
| `test/domain/hooks-resolution.test.ts:236-252,457-495,1068-1122` | `droppedHooks: [{ kind: "event", event: "Notification" }]` | another event |
| `test/domain/plugin-resolver.test.ts:650-664,1070,1155-1160` | Notification-only and mixed fixtures | another event |
| `test/orchestrators/plugin/info.test.ts:5419-5507,5792-5989,8308-8325,9764-9781` | `Notification (unsupported)` lines | another event |
| `test/orchestrators/plugin/install-flow-ledger.test.ts:8863-8913,8999-9050` | dropped `Notification` not staged | another event |
| `test/shared/notification-dispatch.test.ts:4797,4815` | lenient `Notification (unsupported)` render | another event (the render takes any string, but the example would mislead) |
| `features/hook/configuration.feature:248` | `Examples: \| Notification \|` row for "partially-available, unsupported hooks" | `PermissionRequest` (or drop the row, keeping `DirectoryAdded` and `PreModelSwitch`) |
| `features/hook/configuration.feature:511` | `\| notice \| Notification \| \|` as the unsupported hook beside a supported one | another unsupported event |
| `docs/hooks-compatibility.md:107,482` | ✗ "Pi has no subscriber bus" | ⚠ row; new `### Notification` section; other types listed as a Pi gap |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `BLOCKING_EVENT_DEFAULT_SECONDS.Notification` is `undefined` (Claude Code has no lowered budget) | Pattern 1 | A sync hook could run up to 600 s; harmless because nothing waits for it |
| A2 | Claude Code's mismatch-note wording for Notification; the recommended text is new | Pattern 1 | Text only; the planner can reword |
| A3 | Claude Code does not wake on an `asyncRewake` Notification hook | Pattern 4 | D-RG9-02 decides it for the bridge anyway; record "not verified" |
| A4 | A child that starts while the clock waits re-holds it | Pattern 2 | A notice could fire while a scheduled child runs; low |
| A5 | A child that never ends holds the clock for the load; no expiry | Pattern 5 | No notice for the rest of that load |
| A6 | A child started before a reload or switch is not seen by the new load | Pattern 5 | A notice can fire while that child runs |
| A7 | Earlier installs that dropped Notification groups need reinstall or reset to stage them | Runtime State | Users see no notice until they reinstall |
| A8 | A `handled` `input` result stops later `input` handlers | Pitfall 8 | None: the key listener already cancelled |
| A9 | Invalid-regex Notification matcher in Claude Code never fires | Pattern 1 | The note says "never runs"; matches the bridge regardless |

## Open Questions

1. **Delay seam: variable or factory options?**
   - What we know: Pi passes only `api`; the terminal harness cannot replace the entry; a variable has a precedent.
   - What's unclear: whether the maintainer's "prefer the factory's options" is strong enough to pay for Option B.
   - Recommendation: Option A, the variable, with a docs row and a mention in the D-RG9-01 row.
2. **Who reports "every other notification type" as unsupported?**
   - What we know: with D-RG9-03, only a matcher that cannot match `idle_prompt` gets a reason. A no-matcher group and a mixed list (`idle_prompt|permission_prompt`) install with no reason.
   - Recommendation: the compatibility page lists every other type as a Pi gap, and the info note covers the never-matching matcher. Do not add a reason for mixed lists (it would contradict upstream, where the hook does run for `idle_prompt`).
3. **The async lanes of a Notification hook.**
   - Recommendation: run them in the background as today, and drop their answer and their exit-2 wake (Pattern 4). Record "not verified upstream".
4. **`terminalSequence` output.**
   - What we know: Claude Code "still emits `terminalSequence`" for Notification hooks `[CITED: code.claude.com/docs/en/hooks]`; the probe did not test it; the bridge may not write to stdout (IL-2).
   - Recommendation: ignore it, as D-RG9-02 says, and record it as a difference in the compatibility page (output channel rule, not a Pi gap).
5. **A skill's own `Notification` hook (input for Phase 10).**
   - What we know: one probe run (n5) shows Claude Code registered a skill's session hook for `Notification` but did not run it on `idle_prompt`.
   - Recommendation: one records task adds a note to the Phase 10 entry of `ROADMAP.md` (or its CONTEXT input list): "Do not register a skill's `Notification` hooks for `idle_prompt`, or record the point as not verified (09-UPSTREAM-PROBE section 2, one run)."
6. **Scenario for "waits while a background child runs".**
   - What we know: the real pi-subagents harness (`features/lib/real-subagent-child.ts`) runs only on the RPC profile Pi; the terminal Pi does not load it.
   - Recommendation: a harness Pi extension `features/lib/background-run-events.ts`, loaded into the terminal Pi through `PiTuiOptions.extensions`, that registers a tool the scripted model calls. The tool emits `subagent:async-started` and, when a release marker appears under `$HOME` (the same pattern as the `waits` hooks), emits `subagent:async-complete` with `triggerTurn: false`. It is a stand-in for pi-subagents, the optional peer.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Pi | everything | ✓ | 1.9.1 (`node_modules/@earendil-works/pi-coding-agent`) | -- |
| pi-tui | key filter | ✓ | 1.9.1 | write the few sequence tests by hand |
| pi-subagents | evidence only; not needed by the scenarios if the stand-in is used | ✓ | 0.89.2 (optional-peers cache) | stand-in extension |
| Python 3 + pty (`pi-tui-pty.py`) | terminal scenarios | ✓ (used by existing terminal scenarios) | -- | -- |
| Node | tests | ✓ | engines range; CI Node 24 | -- |

**Missing dependencies with no fallback:** none.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | `node:test` (unit, direct coverage) + `@cucumber/cucumber` (behavior) |
| Config file | `package.json` scripts, `cucumber.json` (profiles `adapter`, `builtin`) |
| Quick run command | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/idle-clock.test.ts` (one owner test); `npm run test:coverage:direct -- <source or test>` (one pair) |
| Scenario command | `npm run test:cucumber:profile -- --profile adapter features/hook/idle-notification.feature` |
| Full suite command | `npm run check` |

### Phase Requirements -> Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| HEVT-09 | `idle_prompt` stdin shape | unit | `node --import ... --test test/bridges/hooks/payloads/notification.test.ts` | ❌ Wave 0 |
| HEVT-09 | admission rows, `notification-type` rule, no drop | unit | `... test/domain/components/hook-events.test.ts test/domain/components/hooks/partition.test.ts` | ✅ (update) |
| HEVT-09 | mismatch verdicts share one vm run | unit | `... test/domain/components/hooks/name-verdicts.test.ts` | ❌ Wave 0 |
| HEVT-09 | clock: arm, hold, fire once, each cancel, stop | unit (mock timers) | `... test/bridges/hooks/idle-clock.test.ts` | ❌ Wave 0 |
| HEVT-09 | glue: aborted, mode, child, empty bucket, stale ctx, key filter, unref adapter | unit | `... test/bridges/hooks/idle-notification.test.ts` | ❌ Wave 0 |
| HEVT-09 | bus running set, cap, complete by `runId`/`id`, onIdle | unit | `... test/platform/subagent-bus.test.ts` | ✅ (extend) |
| HEVT-09 | async answer and rewake dropped for Notification | unit | `... test/bridges/hooks/async-rewake/registry.test.ts` | ✅ (extend) |
| HEVT-09 | runs once after a run, idle | cucumber (terminal) | profile command above | ❌ Wave 0 |
| HEVT-09 | runs after a failed run; not after Esc | cucumber (terminal) | same | ❌ |
| HEVT-09 | first key cancels; submitted line cancels (the next run's notice is the witness) | cucumber (terminal) | same | ❌ |
| HEVT-09 | `/reload` and `/new` cancel | cucumber (terminal) | same | ❌ |
| HEVT-09 | waits for a background child; starts at its end | cucumber (terminal, stand-in) | same | ❌ (needs `background-run-events.ts`) |
| HEVT-09 | `permission_prompt` matcher installs with `{hook matcher mismatch}`; info note | cucumber (RPC) | `features/hook/configuration.feature` or new file | ❌ |
| HEVT-09 | print run exits on time with a Notification hook installed | cucumber (print) | `the user runs {string} in pi's print mode` `[VERIFIED: features/step_definitions/command.steps.ts:163]` | ❌ (regression guard; cannot fail without the change, see Questionable decision 4) |

"Exactly once" and "did not run": use a witness when one exists (a second prompt whose notice is the only other `Notification` row), and otherwise a quiet wait of twice the scenario's delay on the hook log. Terminal steps already use bounded quiet waits (`tui.waitForQuiet(TERMINAL_QUIET_MS, TERMINAL_COMMAND_MS)` `[VERIFIED: features/step_definitions/command.steps.ts:184-187]`; `NOTICE_QUIET_MS` in `features/lib/real-subagent-child.ts:127`). A new step such as `Then the hooks record no more runs while pi's terminal stays idle for twice the idle delay` reads the delay from the world's terminal variables.

### Sampling Rate
- **Per task commit:** the owner test of each changed pair plus `npm run check:commit` (the hook).
- **Per wave merge:** `npm run check`.
- **Phase gate:** `npm run check` green before `/gsd-verify-work`.

### Wave 0 Gaps
- [ ] `test/bridges/hooks/idle-clock.test.ts`, `test/bridges/hooks/idle-notification.test.ts`, `test/bridges/hooks/payloads/notification.test.ts`, `test/domain/components/hooks/name-verdicts.test.ts` (new pairs; pairing is enforced)
- [ ] `features/lib/background-run-events.ts` (harness Pi extension, `fallow-ignore-next-line unused-export` above its default export, per the cucumber rules)
- [ ] a quiet-wait `Then` step for "no more runs" bounded by the scenario's delay
- [ ] `features/hook/idle-notification.feature`

## Security Domain

`security_enforcement` is absent from `.planning/config.json`, so the section is required.

### Applicable ASVS Categories (L1)

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | -- |
| V3 Session Management | yes (Pi session lifecycle, not web sessions) | stop the clock at `session_shutdown`; generation check; stale-`ctx` guard |
| V4 Access Control | no | the hook runs with the same trust as every installed plugin hook |
| V5 Input Validation | yes | typebox validation of the bus payloads; bounded parse of the delay variable |
| V6 Cryptography | no | -- |
| V7 Error Handling and Logging | yes | `hookDebugLog` only; never log key data; never throw from a timer callback (NFR-2) |
| V8 Data Protection | yes | the key listener reads keystrokes: keep no copy, return `undefined`, remove at the first key |
| V11 Business Logic | yes | once per run; no loop through rewake |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| An unattended hook runs 60 s after a run (the user may be away) | Elevation (unattended code) | Only hooks of plugins the user installed; only `tui`; only once per run; same command executor and env as every hook; documented behavior |
| A timer outlives its session or load and runs a hook in the wrong session | Tampering | `session_shutdown` stops the clock for every reason; generation check in the fire callback; `ctx.isIdle()` in `try`/`catch` so a stale `ctx` runs nothing |
| A timer keeps Pi alive (print run hangs, quit delays) | Denial of service | `unref()` in the production adapter; unit test asserts `unref` is called |
| A hook runs in a pi-subagents child or in RPC/print mode | Elevation / spoofing of the main session | `ctx.mode === "tui"` and `CHILD_EVENT_POLICY.Notification = "suppress"` |
| A flood of `async-started` events grows the running set | Denial of service | Cap at 256 ids, oldest out; validation rejects malformed payloads; another extension can reach `pi.events` (as T-06-13 notes for `globalThis`), and the worst effect is a held clock |
| The key listener reads what the user types | Information disclosure | Listener added only while armed, removed at the first key, data never stored or logged, never consumed |
| `asyncRewake` Notification hook restarts the model every minute | Denial of service (cost) | Registry guard drops the wake and the answer for `Notification` |
| Delay variable set to a huge or odd value | Denial of service | Digits only, 1 to 2147483647, else 60000 |

## Recommended plan split

Each plan ends green under `npm run check`.

| Plan | Wave | Depends on | Scope |
|---|---|---|---|
| 09-01 Admission and mismatch | 1 | -- | `ClaudeHookEvent`, `ADMITTED_EVENT_NAMES`, `MatcherRule` `notification-type`, `MATCHER_RULES`, `EVENT_HANDLER_TYPES` (`NO_MODEL_TYPES`), `PLAIN_STDOUT_IS_CONTEXT`, `BLOCKING_EVENT_DEFAULT_SECONDS`, `MATCH_FIELDS`, `CHILD_EVENT_POLICY`, `routedMatcher`, partition arm, `CompositeDispatchEvent` exclusion, new `payloads/notification.ts` + `TRANSLATORS`/`REQUIRED_EVENT_FIELDS`, verdict leaf generalized to one vm run, `MatcherMismatchedHook` widened, `hookMatcherMismatchText` branch, registry guard for async answer/rewake, every pinned unit test and fixture swapped. Scenarios: a `permission_prompt` matcher installs without `--partial` and shows `{hook matcher mismatch}`; info shows the note; an `idle_prompt` plugin installs with no reason; the two `configuration.feature` rows swapped. (After this plan an `idle_prompt` hook installs but never runs; the next plan closes that inside the same branch.) |
| 09-02 Background running set | 1 (parallel to 09-01) | -- | `platform/subagent-bus.ts`: subscribe to `subagent:async-complete`, running set with cap, `running()`/`onIdle()`; unit tests. No behavior change on its own. |
| 09-03 Idle clock and wiring | 2 | 09-01, 09-02 | `bridges/hooks/idle-clock.ts`, `bridges/hooks/idle-notification.ts` (arm, cancels, key filter, fire), four `pi.on` sites in `registerHooksBridgeWith` (arm before the settle subscription), `RegisterHooksBridgeOptions` gains `idleNotification?: { delayMs; timer }` and `backgroundRuns?: BackgroundRuns`, `index.ts` reads the delay variable and builds the unref timer. Unit tests to 100%. |
| 09-04 Scenarios | 3 | 09-03 | `features/hook/idle-notification.feature`: fires once; after a failed run; not after Esc; first key cancels; submitted line cancels; reload and new session cancel; RPC profile runs none; print run exits on time; background child holds and its end starts the clock (with `features/lib/background-run-events.ts`); the quiet-wait step. |
| 09-05 Records and docs | 3 (parallel to 09-04) | 09-03 | PROJECT.md rows D-RG9-01 to D-RG9-03 (format of D-RG3-02: "settled autonomously, pending the maintainer's review"); `docs/research/claude-idle-notification.md` from `09-UPSTREAM-PROBE.md` (form of `docs/research/claude-user-invocable.md`); `docs/hooks-compatibility.md` (events row ⚠, a `### Notification` section, status classification, the `terminalSequence` difference, the other types as a Pi gap); `docs/research/claude-hook-handler-types.md` row; `docs/output-catalog.md` (success with mismatch, info note); `docs/env-vars.md` row; `docs/competitive-analysis/README.md:64,178`; `docs/messaging-style-guide.md:538`; `.planning/codebase/ARCHITECTURE.md` (17 -> 21 `pi.on`, 14 -> 15 admitted events, the new modules), STACK.md (env var); REQUIREMENTS.md HEVT-09 state; a Phase 10 note on a skill's own Notification hook. |

09-01 is the largest because of the pinned tests. If it is too big for one plan, split it into 09-01a (tables, payload, rule, pinned tests) and 09-01b (verdict leaf, mismatch, note, scenarios), run in sequence because both touch `partition.ts`.

## Questionable decisions

1. **Delay variable instead of factory options.** CONTEXT prefers factory options. Pi's loader passes only `api` (`loader.js:545`) and the terminal harness cannot replace the entry (`pi-tui.ts:53`), so options need a wrapper, an extra export, and a harness change, and the terminal scenarios would test a different entry than users run. The variable has an exact precedent (D-PL8-14). Recommend the variable; the maintainer may overrule.
2. **"The entry stays reported as unsupported" (D-RG9-03).** Read literally, the mismatched entry should still say "unsupported", but the same decision gives it `{hook matcher mismatch}` and installs it. This research reads "the entry" as the compatibility-page entry for the other notification types. A mixed matcher (`idle_prompt|permission_prompt`) and a no-matcher group show nothing about the other types in `list`/`info`. If the maintainer wants a per-plugin mark for those, it needs a new decision.
3. **No time expiry for a background child that never ends.** The clock stays held for the rest of the load. Claude Code also waits on its background agents, but its agents end with the session.
4. **"A print run exits on time" scenario cannot fail without the change.** Print mode never arms, so the scenario passes on HEAD too. The `unref` proof is a unit test. Keep the scenario as a regression guard, and say so in its title, or drop it; ROADMAP criterion 3 names it.
5. **Arming before the StopFailure hooks.** Upstream's clock appears to start at the turn end (probe n5). Arming first keeps that; it also means a long StopFailure hook counts toward the 60 s.
6. **A key typed during the run does not cancel.** The listener is added at the run's end. Claude Code's behavior for text typed during a turn is "Not verified" in the probe; no scenario pins it.

## Sources

### Primary (HIGH confidence)
- Repo at HEAD c86bbb84: `domain/components/hook-events.ts`, `domain/components/hooks/{partition,claude-model-names,matcher,handler-types}.ts`, `domain/resolver-types.ts`, `bridges/hooks/{event-router,dispatch,settle,runtime,model-switch,hook-payload,wire-protocol,timeout,handler-router,dispatch-exec,workflow-status,exec-timer,translation-context}.ts`, `bridges/hooks/async-rewake/{registry,async-answer,rewake-text}.ts`, `bridges/hooks/payloads/post-model-switch.ts`, `platform/subagent-bus.ts`, `orchestrators/plugin/shared.ts`, `orchestrators/marketplace/background-update.ts`, `index.ts`, `.fallowrc.json`, `features/lib/pi-tui.ts`, `features/step_definitions/{model,command}.steps.ts`, `features/step_definitions/hook/runs.steps.ts`, `features/hook/{configuration,model-switch}.feature`, `docs/hooks-compatibility.md`, `docs/env-vars.md`, the test files in "Pinned old state".
- Pi 1.9.1 `dist/`: `core/extensions/types.d.ts`, `core/extensions/runner.js`, `core/extensions/loader.js`, `core/agent-session.js`, `core/agent-session-runtime.js`, `modes/interactive/interactive-mode.js`; pi-tui `dist/tui.js`, `dist/tui-alt-screen.js`, `dist/keys.d.ts`.
- pi-subagents 0.89.2 (optional-peers cache): `src/shared/types.js`, `src/runs/background/{async-execution,result-watcher}.js`, `src/runs/foreground/{subagent-executor,workflow-detach-reconcile}.js`, `src/runs/shared/child-session.js`, `src/integrations/herdr-status.js`, `src/extension/index.js`.
- `.planning/phases/09-idle-notification-hook/09-UPSTREAM-PROBE.md` (Claude Code 2.1.348 probe).

### Secondary (MEDIUM confidence)
- code.claude.com/docs/en/hooks (read 2026-12-19): the Notification matcher table (14 types), the Notification input ("`message` ..., an optional `title`, and `notification_type`"), "Notification hooks can't block or modify notifications ... still emits `terminalSequence`", and the list of events that support only `command`, `http`, and `mcp_tool`.

### Tertiary (LOW confidence)
- None used for a recommendation.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH -- no new package; every API read in the installed versions.
- Architecture: HIGH for insertion points; MEDIUM for the exact module split, which the planner may merge.
- Pitfalls: HIGH for the rewake loop, stale ctx, and pinned tests (read in code); MEDIUM for scenario timing.

**Research date:** 2026-12-19
**Valid until:** 2027-01-18 (30 days), or earlier if the Pi or pi-subagents floor moves.
