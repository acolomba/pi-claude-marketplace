// bridges/hooks/settle.ts
//
// Dispatcher for the turn-boundary hook events. Neither `agent_before_settle`
// nor `agent_settled` names the run's stop reason, so this runtime caches the
// last assistant message from the preceding `agent_end.messages` and gates
// dispatch on its `stopReason` (STOP-01). Pi maps both `stop` and `length` to
// the boundary outcome `completed`, so the outcome cannot gate it.
//
// A `stop` ending runs the Stop bucket on `agent_before_settle` with full
// decision control (D-PG5-01): a hook that blocks or adds context continues
// the same run, through one hidden `custom_message` entry that the handler
// appends to the boundary's entries, with `continue: true`. An `error` or
// `length` ending stays cached for `agent_settled`, which runs StopFailure
// (observation-only -- the bucket runs but its result is discarded,
// SFAIL-01, D-PG5-03); `agent_settled` never runs Stop, so one ending runs it
// at most once. External aborts dispatch Interrupt for the main session.
// Pending, tool use and deferred endings dispatch nothing.
//
// As Claude Code does, a Stop continuation sends every blocking
// reason and every `additionalContext` back in one message, one
// `Stop hook feedback:\n<text>` part per value in routing order (D-CF5-11 /
// D-CF5-13 / D-CF5-25), and each Stop `systemMessage` is shown to the user as
// `Stop says: <text>`, never to the model (D-CF5-14). A Stop hook that fails
// without blocking shows its failure notice, and the first `continue: false`
// shows its `stopReason` as `Stop hook stopped continuation: <reason>`
// (D-PG5-10, D-PG5-13). Pi decides only after every boundary handler whether
// the run goes on, so the reason waits for `agent_settled`, which Pi raises
// once the run stops. An `agent_end` before it means that the run went on,
// and the reason is dropped. A StopFailure hook shows neither.
//
// A pi-subagents child runs SubagentStop where a main session runs Stop
// (HEVT-06, D-RG4-04). The lane is a parameter of the one stop path: the
// SubagentStop lane reads its own bucket, runs the groups whose matcher fires
// on the child's agent type (HEVT-08), and sends the child's fields, while
// the block, the cap, the continuation, and the held stop reason stay shared.
// Its `additionalContext` goes back as `SubagentStop hook additional context:
// <text>`, and its notices carry the label `SubagentStop:<agent type>`. The
// main session shows the notices of a foreground child (D-FCH-02).
//
// Every handler carries the captured-generation guard so a stale closure from
// a prior `/reload` cannot fire against rebuilt routing tables;
// `resetSettleState` clears the cache cell in `registerHooksBridge` for the
// same reason.

import { matcherFiresOnCommandName } from "../../domain/components/hooks/matcher.ts";
import { convertToLlm } from "../../platform/pi-api.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { notifyHookNotice, notifyStopHookOverrideCap } from "../../shared/notification-dispatch.ts";
import { openNotificationRun, requireNotificationMode } from "../../shared/notification-run.ts";

import {
  collectBucketOutcomes,
  dispatchInterrupt,
  failureNotices,
  matcherFiresOnClosedSetValue,
  showHookNotice,
} from "./dispatch.ts";
import { routeHookHandler } from "./handler-router.ts";
import {
  blockMessage,
  hookDisplayName,
  hookMatchLabel,
  hookSaysText,
  hookStoppedText,
} from "./hook-labels.ts";
import { classifyStopFailure } from "./payloads/stop-failure.ts";
import { stopTasks } from "./stop-tasks.ts";

import type { StopFailureErrorType } from "../../domain/components/hook-events.ts";
import type {
  AgentBeforeSettleEvent,
  AgentBeforeSettleEventResult,
  AgentEndEvent,
  AgentMessage,
  AgentSettledEvent,
  AssistantMessage,
  ExtensionAPI,
  ExtensionContext,
  MessageEndEvent,
  PiTextContentBlock,
} from "../../platform/pi-api.ts";
import type { NotificationRun } from "../../shared/notification-run.ts";
import type { BucketOutcome, HookExecutor } from "./dispatch.ts";
import type { StopFailureEvent } from "./payloads/stop-failure.ts";
import type { StopEvent } from "./payloads/stop.ts";
import type { SubagentStopEvent } from "./payloads/subagent-stop.ts";
import type { RoutingEntry } from "./routing-state.ts";
import type { HooksRuntime } from "./runtime.ts";

/**
 * Custom-message type of the hidden entry that carries the Stop hooks'
 * feedback into the continued run (D-PG5-01). Distinct from the async-rewake
 * `claude-hook-rewake` value so a Stop continuation and a rewake stay
 * separable in the transcript and in `details`-based consumers.
 */
const STOP_BLOCK_CUSTOM_TYPE = "claude-hook-stop-block" as const;

/** One entry that a boundary handler may append to the boundary's entries. */
type BoundaryEntry = NonNullable<AgentBeforeSettleEventResult["entries"]>[number];

/**
 * The event a stop boundary runs: Stop in a main session, or SubagentStop in
 * a pi-subagents child, with the id of the child's Pi session, pi-subagents'
 * name of its agent, and its own session file when it has one (HEVT-06,
 * D-RG4-04, D-RG4-05).
 */
export type StopLane =
  | { readonly event: "Stop" }
  | {
      readonly event: "SubagentStop";
      readonly agentId: string;
      readonly agentType: string;
      readonly agentTranscriptPath?: string;
    };

/** The context and the run that show the notices of a boundary. */
interface NoticeTarget {
  readonly ctx: ExtensionContext;
  readonly run: NotificationRun;
}

/** The feedback a Stop run sends back, and the plugin it names. */
interface StopContinuation {
  readonly parts: PiTextContentBlock[];
  readonly pluginId: string;
}

// D-FCH-02: the main session shows the notices of a foreground child.
function noticeTarget(
  runtime: HooksRuntime,
  ctx: ExtensionContext,
  pi: ExtensionAPI,
): NoticeTarget {
  const host = runtime.host({ pi, ctx });
  return { ctx: host.ctx, run: openNotificationRun(host.pi, { kind: "hook" }) };
}

/**
 * Reset the runtime's settle state. Called from `registerHooksBridge` so a
 * `/reload` cannot leak a stale cached message or loop-protection state into
 * the new session.
 */
export function resetSettleState(runtime: HooksRuntime): void {
  runtime.prepareSettleForRegistration();
}

/**
 * `input`-event reset closure (STOP-07). A genuine user `input` event clears
 * the Stop continuation flag and resets the consecutive-block counter +
 * one-shot latch; a Stop continuation does NOT pass through `input`, so the
 * flag survives a continuation and clears only when the user actually
 * types. A run that an async rewake woke keeps `stop_hook_active` true until
 * that run settles (D-BG-210). Generation-
 * guarded like the other settle handlers so a stale closure from a prior
 * `/reload` cannot reset the live session's state. Registered as a dedicated
 * `pi.on("input", ...)` subscription in `registerHooksBridge` (Pi supports
 * multiple handlers per event).
 */
export function inputResetHandlerFor(
  runtime: HooksRuntime,
  capturedGeneration: number,
): () => void {
  return () => {
    if (capturedGeneration !== runtime.currentGeneration()) {
      return;
    }

    runtime.recordUserInput();
  };
}

/**
 * Walk `messages` from the end and return the last assistant message (the one
 * carrying the run's `stopReason`), or undefined when none is present.
 */
function findLastAssistant(messages: readonly AgentMessage[]): AssistantMessage | undefined {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i];
    if (message?.role === "assistant") {
      return message;
    }
  }

  return undefined;
}

/**
 * `agent_end` cache handler: records the run's last assistant message so the
 * subsequent `agent_settled` (which carries no payload) can read its
 * `stopReason`. Last-write-wins; no-ops on a stale generation (STOP-01). A
 * run end after the boundary held a stop reason means that the run went on,
 * so the reason is dropped (D-PG5-13). A run end also drops the mark of every
 * tool call that never reached its result (D-PG6-06).
 */
export function agentEndCacheHandler(
  runtime: HooksRuntime,
  capturedGeneration: number,
): (event: AgentEndEvent) => void {
  return (event) => {
    if (capturedGeneration !== runtime.currentGeneration()) {
      return;
    }

    runtime.clearToolCallMarks();
    if (runtime.takeHeldStopReason() !== undefined) {
      hookDebugLog("settle: the run went on after a Stop hook stopped it; stopReason not shown");
    }

    runtime.recordLastAssistant(findLastAssistant(event.messages));
  };
}

/**
 * `agent_before_settle` dispatcher (D-PG5-01): takes the cached last
 * assistant message when it ended with `stop` (STOP-01, D-PG5-03) and runs
 * the Stop bucket. When a hook blocks or adds context, it resolves to the
 * boundary's entries followed by one hidden `custom_message` draft, with
 * `continue: true`, so Pi calls the model again in the same run (STOP-03).
 * Otherwise it resolves to `undefined`: it never returns `continue: false`,
 * so it cancels no continuation another extension asked for (D-PG5-05).
 * No-ops on a stale epoch, an unavailable mode, or a message that did not
 * end with `stop`, which stays cached for `agent_settled`. An error is
 * debug-logged and resolves to `undefined` (NFR-2).
 *
 * The stop boundary is open while the bucket runs, so a wake that an async
 * rewake sends in that window sets the D-BG-210 mark (D-PG5-06).
 *
 * `executor` is optional and threaded down to `collectBucketOutcomes`, which
 * defaults it to `routeHookHandler`, the handler-type router. Production
 * omits it: the one call, in `registerHooksBridge`, forwards that factory's
 * own optional `executor`, which its sole production caller never sets. It is there so a test can
 * drive the Stop arm against a spy instead of a real child process (see
 * `HookExecutor` in `dispatch.ts`).
 */
export function beforeSettleHandlerFor(
  runtime: HooksRuntime,
  capturedGeneration: number,
  pi: ExtensionAPI,
  executor?: HookExecutor,
  takePrepared?: () => BucketOutcome[] | undefined,
): (
  event: AgentBeforeSettleEvent,
  ctx: ExtensionContext,
  lane: StopLane,
) => Promise<AgentBeforeSettleEventResult | undefined> {
  return async (event, ctx, lane) => {
    if (capturedGeneration !== runtime.currentGeneration()) {
      return undefined;
    }

    try {
      requireNotificationMode(ctx.mode);
    } catch (error: unknown) {
      hookDebugLog(`settle: context unavailable: ${errorMessage(error)}`);
      return undefined;
    }

    const last = runtime.takeStopEnding();
    if (last === undefined) {
      return undefined;
    }

    // D-FCH-04: pi-subagents gives a finished child only a short time for its
    // last handlers. The mark stands before the hooks run, so the main session
    // does not run the event again for a hook that was cut short.
    if (lane.event === "SubagentStop") {
      runtime.recordSubagentEnd(true);
    }

    try {
      const continuation = await runStopBoundary(
        runtime,
        { last, lane, history: () => event.context.llmMessages, outcomes: takePrepared?.() },
        capturedGeneration,
        ctx,
        pi,
        executor,
      );
      return continuation === undefined
        ? undefined
        : { entries: [...event.entries, stopBlockDraft(continuation)], continue: true };
    } catch (error: unknown) {
      hookDebugLog(`settle: Stop boundary failed: ${errorMessage(error)}`);
      return undefined;
    }
  };
}

// Runs the Stop bucket with the stop boundary open, and closes it again
// however the bucket ends (D-PG5-06).
async function runStopBoundary(
  runtime: HooksRuntime,
  ending: StopEnding,
  capturedGeneration: number,
  ctx: ExtensionContext,
  pi: ExtensionAPI,
  executor?: HookExecutor,
): Promise<StopContinuation | undefined> {
  const target = noticeTarget(runtime, ctx, pi);
  runtime.openStopBoundary();
  try {
    return await runStopBucket(runtime, ending, capturedGeneration, ctx, pi, target, executor);
  } finally {
    runtime.closeStopBoundary();
  }
}

// D-CF5-25 / D-PG5-01: the hidden entry that carries the Stop feedback into
// the continued run.
function stopBlockDraft({ parts, pluginId }: StopContinuation): BoundaryEntry {
  return {
    type: "custom_message",
    customType: STOP_BLOCK_CUSTOM_TYPE,
    content: parts,
    display: false,
    details: { pluginId },
  };
}

/**
 * `agent_settled` dispatcher: first shows the stop notice that the boundary
 * held, because the run stopped (D-PG5-13). Then it reads the cached last
 * assistant message and gates on `stopReason` (STOP-01). `error` / `length` route to the
 * StopFailure observation-only arm (SFAIL-01, D-PG5-03); `stop` runs nothing,
 * because the boundary handler runs the Stop hooks of that ending, or Pi
 * skipped the boundary after an abort; `pending` / `aborted` / `toolUse` /
 * `deferred` are a defensive no-op. No-ops on a stale epoch or an empty
 * cache.
 *
 * `executor` is optional and threaded down to `collectBucketOutcomes`, as for
 * `beforeSettleHandlerFor`, so a test can drive the StopFailure arm against a
 * spy instead of a real child process.
 */
export function settleHandlerFor(
  runtime: HooksRuntime,
  capturedGeneration: number,
  pi: ExtensionAPI,
  executor?: HookExecutor,
): (event: AgentSettledEvent, ctx: ExtensionContext) => Promise<void> {
  return async (event, ctx) => {
    if (capturedGeneration !== runtime.currentGeneration()) {
      return;
    }

    try {
      requireNotificationMode(ctx.mode);
    } catch (error: unknown) {
      hookDebugLog(`settle: context unavailable: ${errorMessage(error)}`);
      return;
    }

    const heldNotice = runtime.takeHeldStopReason();
    if (heldNotice !== undefined) {
      const target = noticeTarget(runtime, ctx, pi);
      showStopNotice(target.ctx, target.run, heldNotice);
    }

    // One-shot consumption: clear the cache so a spurious second `agent_settled`
    // without an intervening `agent_end` no-ops instead of reprocessing the same
    // (stale) message.
    const last = runtime.takeLastAssistant();
    if (event.aborted) {
      if (!runtime.hookStopped && !runtime.childSession()) {
        dispatchInterrupt(runtime, ctx, pi, executor, {
          source: "user",
          via: ctx.mode === "tui" ? "terminal" : "client",
        });
      }

      return;
    }

    if (last === undefined) {
      return;
    }

    switch (last.stopReason) {
      // D-PG5-03: the Stop hooks of a `stop` ending run at the boundary, so
      // one ending runs them at most once.
      case "stop":
        return;

      case "error":
      case "length": {
        // D-FCH-04: before the hooks, as at the SubagentStop boundary.
        runtime.recordSubagentEnd(true);
        const stopErrorMessage = last.errorMessage ?? "";
        const errorType = classifyStopFailure(stopErrorMessage, last.stopReason);
        if (errorType === "unknown") {
          hookDebugLog(
            `settle: unrecognized StopFailure errorMessage: ${JSON.stringify(stopErrorMessage)}`,
          );
        }

        await runStopFailure(last, errorType, runtime, capturedGeneration, ctx, pi, executor);
        return;
      }

      // Defensive no-op group (STOP-01): none of these is a turn ending the
      // Stop bucket may observe. `deferred` means the provider request was
      // handed to a batch or asynchronous lane and the message carries a
      // `DeferredHandle` to poll for the real response later, so it is an
      // in-flight state like `pending`; dispatching Stop on it would fire
      // turn-boundary hooks on a turn that has not ended.
      case "pending":
      case "aborted":
      case "toolUse":
      case "deferred":
        return;
    }

    // NFR-7: the switch lists every `StopReason` and has no default arm, so a
    // peer-dep bump that widens the union is a type and lint error above. A
    // stop reason outside the union at runtime falls out of the switch and is
    // dropped here -- the settle handler never throws.
  };
}

/**
 * Concatenate the assistant message's text blocks into the string passed to
 * the Stop hook as `last_assistant_message`.
 */
function renderAssistantText(message: AssistantMessage): string {
  const parts: string[] = [];
  for (const block of message.content) {
    if (block.type === "text") {
      parts.push(block.text);
    }
  }

  return parts.join("");
}

// A non-empty hook output, or `undefined`.
function nonEmpty(text: string | undefined): string | undefined {
  return text === undefined || text === "" ? undefined : text;
}

// The text of one `additionalContext` value: Stop sends it as feedback, and
// SubagentStop with its own label, as Claude Code does (HEVT-06).
function contextText(lane: StopLane, context: string): string {
  return lane.event === "Stop"
    ? `Stop hook feedback:\n${context}`
    : `SubagentStop hook additional context: ${context}`;
}

// What one hook sends back: its block message, then its own
// `additionalContext`, each when present. The block message is the one the
// other events show, so an exit 2 names the hook's command (HEVT-06).
function feedbackTexts(lane: StopLane, { entry, result }: BucketOutcome): string[] {
  const command = hookDisplayName(entry.handlerDecl);
  const texts =
    result.kind === "block"
      ? [`Stop hook feedback:\n${blockMessage(result.reason, command, result.fromStderr === true)}`]
      : [];
  const context = nonEmpty(result.additionalContext);
  return context === undefined ? texts : [...texts, contextText(lane, context)];
}

/**
 * D-CF5-11 / D-CF5-13 / D-CF5-25: the feedback the hooks send back to the
 * model, one part per value in routing order: `Stop hook feedback:\n<text>`
 * for a block, `<text>` being its message as `blockMessage` writes it, and a
 * context as `contextText` writes it. A hook that
 * neither blocks nor adds context adds no part. The plugin is the first hook
 * that adds one, or `undefined` when none does; it names the continuation
 * entry and the cap notice.
 */
function stopFeedback(
  lane: StopLane,
  outcomes: readonly BucketOutcome[],
): {
  readonly parts: PiTextContentBlock[];
  readonly pluginId: string | undefined;
} {
  return {
    parts: outcomes.flatMap((outcome) =>
      feedbackTexts(lane, outcome).map((text) => ({ type: "text" as const, text })),
    ),
    pluginId: outcomes.find((outcome) => feedbackTexts(lane, outcome).length > 0)?.entry.pluginId,
  };
}

// Shows one Stop notice through the run the settle handler opened; a notice
// that fails to show is debug-logged and never fails the settle.
function showStopNotice(ctx: ExtensionContext, run: NotificationRun, notice: string): void {
  showStopNoticeWith(() => {
    notifyHookNotice(ctx, run, notice, "info");
  });
}

// Runs `show`; a Stop notice that fails to show is debug-logged and never
// fails the boundary.
function showStopNoticeWith(show: () => void): void {
  try {
    show();
  } catch (error: unknown) {
    hookDebugLog(`settle: Stop notice failed: ${errorMessage(error)}`);
  }
}

// The label of a lane's notices: `Stop`, or `SubagentStop:<agent type>`.
function laneLabel(lane: StopLane): string {
  return lane.event === "Stop" ? "Stop" : hookMatchLabel(lane.event, lane.agentType);
}

/**
 * HOOK-05 / D-CF5-14 / D-PG5-10: show the user each hook's non-empty
 * `systemMessage` as `<label> says: <text>`, in routing order, then the
 * blocks and failures. A late block warns that the child already ended.
 * A notice never reaches the model.
 */
export function showStopNotices(
  runtime: HooksRuntime,
  ctx: ExtensionContext,
  run: NotificationRun,
  lane: StopLane,
  outcomes: readonly BucketOutcome[],
  phase: "settling" | "observed",
): void {
  const label = laneLabel(lane);
  for (const { result } of outcomes) {
    const message = nonEmpty(result.systemMessage);
    if (message !== undefined) {
      showStopNotice(ctx, run, hookSaysText(label, message));
    }
  }

  for (const { entry, result } of outcomes) {
    if (result.kind === "block") {
      const reason = blockMessage(
        result.reason,
        hookDisplayName(entry.handlerDecl),
        result.fromStderr === true,
      );
      showStopNoticeWith(() => {
        const heading =
          phase === "observed"
            ? `${label} hook could not block because the subagent had already finished`
            : `${label} hook reported a problem`;
        notifyHookNotice(ctx, run, `${heading}\n${reason}`, "warning");
      });
    }
  }

  for (const notice of failureNotices(lane.event, label, outcomes)) {
    showStopNoticeWith(() => {
      showHookNotice(runtime, notice, (text) => {
        notifyHookNotice(ctx, run, text, "error");
      });
    });
  }
}

// D-PG5-13: keeps the notice of the first stopping hook's `stopReason` for
// `agent_settled`, which shows it to the user and never to the model. Claude
// Code shows no line for a missing or empty reason.
function holdStopReason(
  runtime: HooksRuntime,
  lane: StopLane,
  stopReason: string | undefined,
): void {
  const reason = nonEmpty(stopReason);
  if (reason !== undefined) {
    runtime.holdStopReason(hookStoppedText(laneLabel(lane), reason));
  }
}

/** A `stop` ending and the lane its boundary runs. */
interface StopEnding {
  readonly last: AssistantMessage;
  readonly outcomes?: BucketOutcome[] | undefined;
  readonly lane: StopLane;
  readonly history: () => AgentBeforeSettleEvent["context"]["llmMessages"];
}

// The event the lane's hooks get. STOP-07: the next payload after a bridge
// continuation carries `stop_hook_active: true`, so the hook can see that it
// runs inside a bridge-driven continuation loop.
function laneEvent(
  runtime: HooksRuntime,
  { last, lane }: StopEnding,
): StopEvent | SubagentStopEvent {
  const shared = {
    last_assistant_message: renderAssistantText(last),
    stop_hook_active: runtime.isStopHookActive(),
  };
  if (lane.event === "Stop") {
    return shared;
  }

  return {
    agent_id: lane.agentId,
    agent_type: lane.agentType,
    ...shared,
    ...(lane.agentTranscriptPath === undefined
      ? {}
      : { agent_transcript_path: lane.agentTranscriptPath }),
  };
}

/**
 * Every Stop group runs; a SubagentStop group runs when its matcher fires on
 * the child's agent type (HEVT-08).
 */
export function laneFires(lane: StopLane): (entry: RoutingEntry) => boolean {
  return lane.event === "Stop"
    ? () => true
    : (entry) => matcherFiresOnCommandName(entry.matcher, lane.agentType);
}

async function collectStopOutcomes(
  runtime: HooksRuntime,
  ending: StopEnding,
  capturedGeneration: number,
  ctx: ExtensionContext,
  pi: ExtensionAPI,
  executor: HookExecutor = routeHookHandler,
): Promise<BucketOutcome[] | undefined> {
  const { lane } = ending;
  const bucket = runtime.getRoutingBucket(lane.event);
  if (bucket.length === 0) {
    return undefined;
  }

  const tasks = await stopTasks(runtime, pi, ctx);
  if (capturedGeneration !== runtime.currentGeneration()) {
    return undefined;
  }

  return collectBucketOutcomes(
    runtime,
    bucket,
    { ...laneEvent(runtime, ending), ...tasks },
    ctx,
    pi,
    laneFires(lane),
    (entry, event, context, api, owner) => {
      const invocation =
        entry.handlerDecl.type === "prompt" ? { ...entry, promptHistory: ending.history() } : entry;
      return executor(invocation, event, context, api, owner);
    },
  );
}

/**
 * Pi waits for message_end handlers before pi-subagents starts its one-second
 * timer. Run the child's checks now and apply their answers at the normal
 * boundary only if this message still ends the run. Pi saves the message
 * after these handlers, so include it in the history for prompt checks.
 */
export function prepareChildStops(
  runtime: HooksRuntime,
  generation: number,
  pi: ExtensionAPI,
  laneOf: (runtime: HooksRuntime, ctx: ExtensionContext) => StopLane | undefined,
  executor?: HookExecutor,
): {
  readonly prepare: (event: MessageEndEvent, ctx: ExtensionContext) => Promise<void>;
  readonly takePrepared: () => BucketOutcome[] | undefined;
} {
  // An earlier extension can replace the answer. Pi copies that replacement
  // into the original object after message_end, so object identity can change.
  let prepared: BucketOutcome[] | undefined;
  function takePrepared(): BucketOutcome[] | undefined {
    const outcomes = prepared;
    prepared = undefined;
    return outcomes;
  }

  async function prepare({ message }: MessageEndEvent, ctx: ExtensionContext): Promise<void> {
    prepared = undefined;
    if (
      message.role !== "assistant" ||
      message.stopReason !== "stop" ||
      message.content.some((part) => part.type === "toolCall") ||
      ctx.hasPendingMessages()
    ) {
      return;
    }

    const lane = laneOf(runtime, ctx);
    if (lane === undefined || runtime.getRoutingBucket("SubagentStop").length === 0) {
      return;
    }

    runtime.recordSubagentEnd(true);
    runtime.hookSession.recordChildAnswer(ctx, message);
    const history = () =>
      convertToLlm([...ctx.sessionManager.buildSessionProjection().messages, message]);
    prepared = await collectStopOutcomes(
      runtime,
      { last: message, lane, history },
      generation,
      ctx,
      pi,
      executor,
    );
  }

  return { takePrepared, prepare };
}

/**
 * Run the lane's bucket and adapt the collected outcomes over the full
 * `HookExecResult` union (STOP-03..06). Because D-88-05 makes Stop precedence
 * AGGREGATE (any `continue:false` suppresses continuation regardless of
 * another hook's block), the bucket is collected without a short-circuit,
 * its notices are shown (D-CF5-14), and then:
 *
 *   1. any `stop` (continue:false) among the group -> no continuation
 *      (STOP-06, D-PG5-05).
 *   2. else, when any hook blocks or adds context, continue once with every
 *      reason and context as `Stop hook feedback:` parts (STOP-03 / STOP-05 /
 *      D-CF5-25; exit-2 already maps to `{kind:"block",reason:stderr}` in
 *      `parseHookStdout`, so STOP-04 rides this arm with no Stop-specific exit
 *      handling).
 *   3. else nothing (`noop`).
 *
 * Returns the feedback and its plugin when the run continues, after the
 * STOP-07 cap admitted it, and `undefined` otherwise. A Stop hook declaring
 * `async` or `asyncRewake` runs in the background and returns `noop`; on
 * exit 2 an `asyncRewake` one wakes the model through the registry
 * (D-BG-206).
 *
 * The generation is re-checked AFTER the bucket's hooks finish: hook subprocesses
 * can outlive a `/reload`, and the entry-time guard in `beforeSettleHandlerFor`
 * only covers the pre-await window. Without the re-check, the stale
 * continuation would mutate the freshly reset loop state and continue a run
 * of the new session.
 */
async function runStopBucket(
  runtime: HooksRuntime,
  ending: StopEnding,
  capturedGeneration: number,
  ctx: ExtensionContext,
  pi: ExtensionAPI,
  target: NoticeTarget,
  executor: HookExecutor = routeHookHandler,
): Promise<StopContinuation | undefined> {
  const { lane } = ending;
  const outcomes =
    ending.outcomes ??
    (await collectStopOutcomes(runtime, ending, capturedGeneration, ctx, pi, executor));

  // A /reload while the bucket's hooks were running advanced the generation and reset
  // the settle state; bail before any loop-state mutation or continuation.
  if (outcomes === undefined || capturedGeneration !== runtime.currentGeneration()) {
    return undefined;
  }

  showStopNotices(runtime, target.ctx, target.run, lane, outcomes, "settling");

  // STOP-06 / D-88-05: any continue:false suppresses continuation. This is a
  // non-continuation outcome, so it resets the consecutive continuation
  // counter (D-88-08).
  const stop = outcomes.find((o) => o.result.kind === "stop");
  if (stop?.result.kind === "stop") {
    hookDebugLog(
      `settle: continue:false from ${stop.entry.pluginId} suppresses Stop continuation; ` +
        `stopReason=${stop.result.stopReason ?? "<none>"}`,
    );
    holdStopReason(runtime, lane, stop.result.stopReason);
    runtime.recordStopNonReentry();
    return undefined;
  }

  // STOP-03 / STOP-04 / STOP-05 / D-CF5-25: every reason and context goes back
  // in one continuation, which funnels through the shared bounded lane once,
  // so a block loop and a pure-additionalContext loop count toward the
  // STOP-07 cap alike (D-88-08).
  const { parts, pluginId } = stopFeedback(lane, outcomes);
  if (pluginId !== undefined) {
    return continuesBounded(runtime, target, pluginId) ? { parts, pluginId } : undefined;
  }

  // noop: the agent genuinely settled with no continuing hook -- a
  // non-continuation outcome that resets the counter (D-88-08).
  runtime.recordStopNonReentry();
  return undefined;
}

/**
 * Run the StopFailure bucket observation-only (SFAIL-01). Reached on `error` /
 * `length` settle endings. Builds the synthetic StopFailure event
 * (`error` = the classified error type; `last_assistant_message` = Pi's
 * rendered `errorMessage`, trimmed, and left out when empty, as Claude Code
 * builds it, D-BG-303) and runs every hook whose
 * error-type matcher admits the classified error (SFAIL-03; match-all `""` /
 * `"*"` admits every type, and a `|` list admits each type it names,
 * D-BG-302) with no short-circuit, then DISCARDS the collected
 * outcomes: StopFailure carries no decision control, so a blocking hook or an
 * exit-2 hook produces no continuation and no loop-state mutation, and it cannot
 * suppress its peer observers. `stopHookActive`, the consecutive-block counter,
 * and `sendMessage` are never touched on this path. A StopFailure hook's
 * `systemMessage` is dropped with a debug line, as Claude Code drops it
 * (D-CF5-14). An empty bucket is a no-op.
 */
async function runStopFailure(
  last: AssistantMessage,
  classifiedError: StopFailureErrorType,
  runtime: HooksRuntime,
  capturedGeneration: number,
  ctx: ExtensionContext,
  pi: ExtensionAPI,
  executor?: HookExecutor,
): Promise<void> {
  const errorText = (last.errorMessage ?? "").trim();
  const event: StopFailureEvent = {
    error: classifiedError,
    ...(errorText === "" ? {} : { error_details: errorText, last_assistant_message: errorText }),
  };
  await runStopFailureEvent(event, runtime, capturedGeneration, ctx, pi, executor);
}

/**
 * Runs the StopFailure bucket observation-only for `event` (SFAIL-01), the
 * failure of the main session or of a foreground child that the parent
 * observes (HEVT-07). An empty bucket is a no-op. A child's event names its
 * `agent_id`, and it runs none of the main session's skill hooks (D-RG10-01).
 */
export async function runStopFailureEvent(
  event: StopFailureEvent,
  runtime: HooksRuntime,
  capturedGeneration: number,
  ctx: ExtensionContext,
  pi: ExtensionAPI,
  executor?: HookExecutor,
): Promise<void> {
  const routed = runtime.getRoutingBucket("StopFailure");
  const bucket =
    event.agent_id === undefined ? routed : routed.filter(({ origin }) => origin.kind !== "skill");
  if (bucket.length === 0) {
    return;
  }

  // SFAIL-01: observation-only -- run every matching hook for its side effects
  // via the no-short-circuit walker, then discard the collected outcomes. A
  // reducing walk would `return` on a leading block/stop/exit-2 and starve the
  // later observers; StopFailure has no decision lane, so every matching hook
  // must get to observe the failure.
  //
  // SFAIL-03: the parse-time gate admits match-all (`""` / `"*"`), an exact
  // member of the closed error-type vocabulary, or a `|` list with at least
  // one member (D-BG-302), and the shared closed-set predicate reads that `|`
  // list, so a hook fires when the classified error is one of its types.
  const outcomes = await collectBucketOutcomes(
    runtime,
    bucket,
    event,
    ctx,
    pi,
    (entry) => matcherFiresOnClosedSetValue(entry, event.error),
    executor,
  );

  if (capturedGeneration !== runtime.currentGeneration()) {
    return;
  }

  const dropped = outcomes.filter(({ result }) => nonEmpty(result.systemMessage) !== undefined);
  if (dropped.length > 0) {
    hookDebugLog(`settle: ${dropped.length} systemMessage(s) dropped on StopFailure`);
  }
}

/**
 * Stop blocks and extra context count toward the same limit. The first
 * continuation over the limit warns the user once per session. A limit of
 * zero lets the hooks continue without a cap.
 */
function continuesBounded(
  runtime: HooksRuntime,
  { ctx, run }: NoticeTarget,
  pluginId: string,
): boolean {
  const transition = runtime.recordStopReentry();
  if (transition.notifyCap) {
    try {
      notifyStopHookOverrideCap(ctx, run, pluginId, runtime.stopBlockCap);
    } catch (err: unknown) {
      hookDebugLog(`settle: cap notification failed (${pluginId}): ${errorMessage(err)}`);
    }
  }

  return transition.reenter;
}
