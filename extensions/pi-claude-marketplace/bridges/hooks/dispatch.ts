// bridges/hooks/dispatch.ts
//
// Composite-handler bodies for the hooks bridge (D-59-01 / D-59-04 /
// D-60-03 / D-CF5-09 / D-CF5-10 / D-CF5-12 / DISP-01 / DISP-03 / OBS-01).
//
// Two exported factories:
//
//   - compositeHandlerFor(claudeEvent, capturedEpoch) returns the closure
//     registered on six of the seven Pi events (session_start,
//     session_shutdown, session_before_compact, session_compact, input,
//     tool_call). Each closure: epoch-checks, looks up the bucket for
//     `claudeEvent`, runs the matching hooks and folds their outcomes, then
//     hands the folded `HookExecResult` to the per-Pi-event adapter
//     (D-60-03) which converts it to the Pi-side handler return shape.
//
//   - toolResultCompositeHandler(capturedEpoch) returns the closure
//     registered on `tool_result`. ONE handler, TWO buckets: the body
//     reads `event.isError` once and routes to PostToolUseFailure or
//     PostToolUse (D-59-01 / DISP-01) before any hook runs. A failed
//     result under the turn's aborted signal is a call the user cancelled,
//     and it runs no PostToolUseFailure hook, sync or async (D-BG-402).
//     While pi-mcp-adapter is the active implementation, a result it marks
//     with its MCP call failure codes counts as failed too (D-BG-404).
//
// Running a bucket, as Claude Code runs an event's hooks:
//   - filter: the per-event matcher, then the entry's `if` (MATCH-03).
//   - dedupe (D-CF5-10): one hook per upstream key, rooted at the plugin's
//     `resolvedSource`; a copy keeps the first copy's position and takes the
//     last copy's handler fields. The same hook in two plugins runs twice.
//   - parallel run (D-CF5-09, superseding DISP-04's sequential fan-out):
//     every hook sees the same event. Prompt and agent checks share twelve
//     slots across all edit pairs (D-RG12-01, D-RG13-01).
//   - fold in routing order, whatever order the hooks finish in: any `stop`
//     wins (the first supplies the reason); else the first `block`; else the
//     first `ask`; else an allow or a plain mutation, with the last input
//     rewrite in routing order. Every hook's `additionalContext` is joined in
//     routing order, and every hook's outcome is kept, with its
//     `systemMessage`, for the output carriers.
//   - after the fold, the notices go to the user (D-CF5-14), and on a tool
//     event the joined context goes to the model after the tool result, also
//     when the call was denied (D-CF5-13).
//   - while pi-mcp-adapter is the active MCP implementation, a call that its
//     `mcp` proxy makes in call mode runs no hook: its nested call fires them
//     under the real tool name (D-CF5-12). Under Pi's built-in MCP, or with
//     none, no call is a proxy call (MHK-02, D-P5-06).
//   - a tool of Pi's built-in MCP is compared and seen under its server's
//     registered name, with `-` kept, as Claude Code names it (MHK-01,
//     D-P5-03).
//   - a call of pi-subagents' own `subagent` tool that starts one child is
//     seen as Claude Code's `Agent` call (HMAT-01, D-RG4-01, D-RG4-02).
//
// All handlers short-circuit when capturedEpoch != currentEpoch() so a
// stale closure from a prior load cannot fire against the live routing
// tables (DISP-03 zombie-defense belt-and-suspenders), and a run whose
// generation changed while its hooks ran folds to noop.

import { homedir } from "node:os";
import { isDeepStrictEqual } from "node:util";

import {
  closedSetMatcherValues,
  MATCHER_RULES,
  PERMISSION_NOTIFICATION_TYPE,
} from "../../domain/components/hook-events.ts";
import {
  EQUIVALENT_TOOL_NAMES,
  mapPiToClaudeToolName,
} from "../../domain/components/hook-tool-names.ts";
import { AGENT_TOOL_NAME } from "../../domain/components/hooks/agent-call.ts";
import {
  asksForReachedTool,
  claudeFormToolName,
  claudeToolName,
  cutNameFitsPattern,
  hookPatternNames,
  isMcpProxyCall,
  MCP_TOOL_PREFIX,
  proxiedIdentity,
  reachedToolIdentity,
  recoverAdapterToolName,
  toolLiteralNames,
} from "../../domain/components/hooks/builtin-mcp-tool-names.ts";
import {
  AGENT_MATCHER_NAMES,
  matcherFiresOnCommandName,
} from "../../domain/components/hooks/matcher.ts";
import { joinedAdapterToolName } from "../../domain/mcp-implementation.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { notifyHookNotice } from "../../shared/notification-dispatch.ts";
import { openNotificationRun } from "../../shared/notification-run.ts";
import { redactShownText } from "../../shared/redact-absolute-paths.ts";

import { beginBashChanges, endBashChanges } from "./bash-changes.ts";
import { promptFailure } from "./dispatch-prompt.ts";
import { type EquivalentTool, equivalentTool } from "./equivalent-tool.ts";
import {
  adaptInputResult,
  adaptPreCompactResult,
  adaptObservationResultForEvent,
  adaptToolCallResult,
  adaptToolResultResult,
  notifyIgnoredToolInputRewrite,
  replaceToolCallInput,
} from "./event-adapters.ts";
import { hookDedupeKey, routeHookHandler } from "./handler-router.ts";
import { compactWithHooks, type HookCompaction } from "./hook-compaction.ts";
import {
  compactionBlockedText,
  hookDisplayName,
  hookErrorText,
  hookEventLabel,
  hookFailureText,
  hookMatchLabel,
  hookSaysText,
  postCompactLineText,
  promptBlockedText,
} from "./hook-labels.ts";
import { type HookInvocation, readHttpPolicy } from "./http-exec.ts";
import { ifFires } from "./if-field/index.ts";
import { sessionStartRunsPlugin } from "./late-session-start.ts";
import { createHookToolView, SUBAGENT_LAUNCH_TOOL_NAME } from "./mcp-tool-view.ts";
import { compactTrigger } from "./payloads/compact-trigger.ts";
import { withToolFacts } from "./payloads/tool-event-facts.ts";
import { expansionPrompt } from "./payloads/user-prompt-expansion.ts";
import {
  asksForTool,
  judgedNestedTool,
  namedByResult,
  proxiedArguments,
  proxiedResultTool,
  recordProxiedCall,
  sentArguments,
} from "./proxied-call.ts";
import { onceCopiesOf, spendOnceHooks } from "./skill-hook-overlay.ts";
import {
  decodePairProposal,
  decideEditBatch,
  editPairToolUseId,
  editPairViews,
} from "./tool-batch.ts";
import { uncheckedCallNotice } from "./unchecked-calls.ts";

import type { BucketAEvent, DispatchableEvent } from "../../domain/components/hook-events.ts";
import type { McpToolIdentity } from "../../domain/components/hooks/builtin-mcp-tool-names.ts";
import type { ProxiedTool } from "../../domain/components/hooks/proxied-tool-names.ts";
import type { ParsedMatcher } from "../../domain/components/hooks.ts";
import type {
  McpCallCheck,
  McpCallRefusal,
  McpReachedCall,
  McpUncheckedCall,
} from "../../platform/mcp-approval.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
  InputEvent,
  InputEventResult,
  SessionBeforeCompactEvent,
  SessionCompactEvent,
  ToolCallEvent,
  ToolCallEventResult,
  ToolResultEvent,
  ToolResultEventResult,
} from "../../platform/pi-api.ts";
import type { CallRuns } from "./call-runs.ts";
import type { HookAdapterContext } from "./event-adapters.ts";
import type { HookExecResult, HookFailure } from "./exec-result.ts";
import type { HookBlock } from "./hook-labels.ts";
import type { HookToolView } from "./mcp-tool-view.ts";
import type { ReachedToolName, ReachingCall } from "./open-calls.ts";
import type { InterruptEvent } from "./payloads/interrupt.ts";
import type { ClaudeSessionEndEvent } from "./payloads/session-end.ts";
import type { ClaudeSessionStartEvent } from "./payloads/session-start.ts";
import type { HookToolFacts } from "./payloads/tool-event-facts.ts";
import type { UserPromptExpansionEvent } from "./payloads/user-prompt-expansion.ts";
import type { RoutingEntry } from "./routing-state.ts";
import type { HooksRuntime, ProxiedCall } from "./runtime.ts";
import type { DedupedRoutingEntry } from "./skill-hook-overlay.ts";

/**
 * The per-entry executor the bucket runners below take as a parameter. Every
 * runner defaults it to `routeHookHandler`, the handler-type router, which
 * runs each hook with the executor of its type (HTYP-01), so production never
 * passes one; a test passes a spy and observes exactly which entries ran, in
 * what order, and with what event.
 *
 * Injected rather than swapped in module scope: ESM imports are read-only
 * bindings, so a test cannot replace the router in place. CONVENTIONS.md
 * names injection as the sanctioned form (it makes the dependency part of the
 * public interface instead of reaching inside). The type is bridge-internal
 * and not re-exported via index.ts. `handler-router.ts` declares the same
 * signature itself, because importing it from here would form a cycle.
 *
 * D-59-04 signature evolution: the executor returns `Promise<HookExecResult>`
 * so the fold below can combine outcomes across a bucket.
 */
export type HookExecutor = (
  entry: HookInvocation,
  event: unknown,
  ctx: ExtensionContext,
  pi: ExtensionAPI | undefined,
  runtime: HooksRuntime,
) => Promise<HookExecResult>;

// ──────────────────────────────────────────────────────────────────────────
// Matcher-fires predicates
// ──────────────────────────────────────────────────────────────────────────

// Whether a regex matcher fires on a name of `tool` that is known.
function patternNamesTool(pattern: RegExp, tool: McpToolIdentity): boolean {
  if (tool.equivalent !== undefined) {
    return pattern.test(tool.equivalent);
  }

  if (EQUIVALENT_TOOL_NAMES.has(tool.piName)) {
    return false;
  }

  if (tool.piName === "edit" && pattern.test("MultiEdit")) {
    return true;
  }

  return hookPatternNames(tool, pattern.source).some((name) =>
    pattern.test(mapPiToClaudeToolName(name)),
  );
}

/**
 * Exact members retain the native mapping and MCP recovery rules. Regexes
 * test the recovered Claude-form name, including mapped native tool names, and
 * for a call of a proxy tool each name of the tool that it asks for (D-PO5-04). When
 * such a call gives only a cut name that no hook literal explains, a regex fires
 * unless it names another tool, so a guard is not passed.
 *
 * HMAT-02 / D-RG4-01: the `Agent` literal fires only for a call that the
 * source proof made an Agent call, so a foreign tool named `Agent` never fires
 * it. For such a call, a regex is tested against `Agent` and `Task`.
 */
function matcherFiresOnToolEvent(matcher: ParsedMatcher, tool: McpToolIdentity): boolean {
  switch (matcher.kind) {
    case "match-all":
      return true;
    case "tool-set":
      return [...matcher.toolNames].some((literal) => {
        if (literal === AGENT_TOOL_NAME) {
          return tool.agentCall === true;
        }

        return tool.equivalent !== undefined || EQUIVALENT_TOOL_NAMES.has(literal)
          ? tool.equivalent === literal
          : toolLiteralNames(literal, tool);
      });
    case "regex":
      return tool.agentCall === true
        ? AGENT_MATCHER_NAMES.some((name) => matcher.pattern.test(name))
        : patternNamesTool(matcher.pattern, tool) ||
            cutNameFitsPattern(matcher.pattern.source, tool);
    case "name-set":
    case "invalid-pattern":
    case "unmapped":
      return false;
  }
}

/**
 * Closed-set matcher-fires predicate shared by the session and compaction
 * composite paths and the settle-time StopFailure path. The parser keeps only
 * match-all (`""` / `"*"`) and lists or patterns that select a value
 * (D-BG-302, CLOSEDLIST-01), so a hook fires when the event's Claude-side
 * value is one of its listed values, exactly and case-sensitively (the mapped
 * SessionStart `source` and SessionEnd `reason`, D-CF5-01 / D-CF5-02; the
 * PreCompact and PostCompact `trigger`, D-CF5-04; the classified StopFailure
 * error type).
 */
export function matcherFiresOnClosedSetValue(entry: RoutingEntry, value: string): boolean {
  const raw = entry.rawMatcher;
  return (
    raw === "" || raw === "*" || closedSetMatcherValues(entry.claudeEvent, raw).includes(value)
  );
}

// ──────────────────────────────────────────────────────────────────────────
// Running a bucket: filter, dedupe, parallel run (D-CF5-09 / D-CF5-10)
// ──────────────────────────────────────────────────────────────────────────

/**
 * One hook's outcome: the entry that ran and the `HookExecResult` it
 * produced.
 */
export interface BucketOutcome {
  readonly entry: RoutingEntry;
  readonly result: HookExecResult;
  /** Spends the skill's once hooks when the event accepts this answer. */
  readonly spendOnAcceptance?: () => void;
}

/**
 * D-CF5-10: one entry per hook key. A Map keeps a key at the position it was
 * first set, so a copy stays at the first copy's position, with the handler
 * fields, the origin, and the options of the last copy. The rebuild flattens a
 * skill's hooks after its plugin's, so a command that both declare runs once,
 * as the skill's hook, with the skill's environment (D-RG10-03), which holds
 * no plugin option (D-PO1-04). A merge records the skill copies that set
 * `once`, which a success spends (D-RG10-03).
 */
function dedupeHooks(entries: readonly RoutingEntry[]): DedupedRoutingEntry[] {
  const hooks = new Map<string, DedupedRoutingEntry>();
  for (const entry of entries) {
    const key = hookDedupeKey(entry);
    const first = hooks.get(key);
    hooks.set(key, first === undefined ? entry : mergedHook(first, entry));
  }

  return [...hooks.values()];
}

function mergedHook(first: DedupedRoutingEntry, entry: RoutingEntry): DedupedRoutingEntry {
  // A model check's registration and trust belong to the winning copy.
  const merged =
    entry.handlerDecl.type === "prompt" || entry.handlerDecl.type === "agent"
      ? entry
      : {
          ...first,
          handlerDecl: entry.handlerDecl,
          origin: entry.origin,
          options: entry.options,
        };
  const onceCopies = [...onceCopiesOf(first), ...onceCopiesOf(entry)];
  return onceCopies.length === 0 ? merged : { ...merged, onceCopies };
}

// The entries of `bucket` that run for `event`: the matcher and the `if`
// both fire (MATCH-03 / D-61-02: an `if` that does not match skips the entry,
// it does not block), then one entry per hook. A tool event's `if` compares
// `tool`, the event's tool as the dispatch named it (D-P5-04).
function matchingHooks(
  bucket: readonly RoutingEntry[],
  event: unknown,
  ctx: ExtensionContext,
  matcherFires: (entry: RoutingEntry) => boolean,
  tool?: McpToolIdentity,
): RoutingEntry[] {
  return dedupeHooks(
    bucket.filter(
      (entry) =>
        matcherFires(entry) && ifFires(entry.ifPredicate, event, ctx, entry.claudeEvent, tool),
    ),
  );
}

/** A successful once hook may have spent its slot while the skill remains active. */
export function watchOwnerActive(
  runtime: HooksRuntime,
  ctx: ExtensionContext,
  entry: RoutingEntry,
): boolean {
  if (entry.scope === "project" && !ctx.isProjectTrusted()) {
    return false;
  }

  return entry.origin.kind === "skill"
    ? modelRegistered(runtime, entry)
    : runtime
        .getRoutingBucket(entry.claudeEvent)
        .some((candidate) => candidate.handlerDecl === entry.handlerDecl);
}

const MAX_CONCURRENT_MODEL_CHECKS = 12;

function modelCaller(runtime: HooksRuntime, entry: RoutingEntry, ctx: ExtensionContext) {
  if (!modelRegistered(runtime, entry)) {
    return undefined;
  }

  try {
    if (
      entry.scope === "project" &&
      (!runtime.isProjectTrusted(ctx.cwd) || !ctx.isProjectTrusted())
    ) {
      return undefined;
    }

    return { signal: ctx.signal, session: ctx.sessionManager.getSessionId() };
  } catch {
    // Pi invalidates context getters on reload.
    return undefined;
  }
}

// A captured bucket can outlive its owner. Rebuilds preserve the declaration
// object of each installed plugin and the start number of each active skill.
// A skill's share, not the bucket, decides for its hooks: one check's success
// takes a `once` hook out of the bucket while another check of it still runs
// and can refuse (D-RG10-03).
function modelRegistered(runtime: HooksRuntime, entry: RoutingEntry): boolean {
  const { origin } = entry;
  if (origin.kind === "skill") {
    return Array.from(runtime.skillHookShares.values()).some(
      (share) => share.start === origin.start,
    );
  }

  if (
    entry.handlerDecl.type === "agent" &&
    !runtime
      .getRoutingBucket(entry.claudeEvent)
      .some((live) => live.handlerDecl === entry.handlerDecl)
  ) {
    return false;
  }

  return Array.from(runtime.parsedConfigEntries().values()).some(
    (plugin) =>
      plugin.scope === entry.scope &&
      plugin.marketplace === entry.marketplace &&
      plugin.pluginId === entry.pluginId &&
      plugin.config[entry.claudeEvent]?.some((group) => group.hooks.includes(entry.handlerDecl)),
  );
}

// A deadline ends the wait for a verdict, but a provider or child can ignore
// abort. A prompt check holds its slot until its request settles. An agent check
// that is cancelled here closes its response listener, so it holds its slot for
// the rest of the event. Once every slot is overdue there
// is no deadline left to wake the queue, so finish the waiters without a call.
function modelSlots() {
  const waiting: ((slot: ReturnType<typeof admitted> | undefined) => void)[] = [];
  let running = 0;
  let overdue = 0;

  function release() {
    const next = waiting.shift();
    if (next === undefined) {
      running--;
    } else {
      next(admitted());
    }
  }

  function admitted() {
    let pending = false;
    let finished = false;
    function settled() {
      pending = false;
      if (finished) {
        overdue--;
        release();
      }
    }

    return {
      trackPrompt: (request: Promise<unknown>) => {
        pending = true;
        void request.then(settled, settled);
      },
      finish() {
        finished = true;
        if (!pending) {
          release();
          return;
        }

        overdue++;
        if (overdue === MAX_CONCURRENT_MODEL_CHECKS) {
          for (const wake of waiting.splice(0)) {
            wake(undefined);
          }
        }
      },
    };
  }

  return function reserve() {
    if (running < MAX_CONCURRENT_MODEL_CHECKS) {
      running++;
      return admitted();
    }

    return new Promise<ReturnType<typeof admitted> | undefined>((resolve) => {
      waiting.push(resolve);
    });
  };
}

// Every pair of a native edit shares the dispatch's HTTP policy and model slots.
function eventExecutor(
  executor: HookExecutor,
  runtime: HooksRuntime,
  ctx: ExtensionContext,
  pi: ExtensionAPI | undefined,
) {
  const generation = runtime.currentGeneration();
  const reserve = modelSlots();
  let reportedSkip = false;
  let pending: ReturnType<typeof readHttpPolicy> | undefined;
  function readHttpLists() {
    pending ??= readHttpPolicy(runtime, ctx.cwd);
    return pending;
  }

  async function runModel(entry: RoutingEntry, event: unknown): Promise<HookExecResult> {
    const agent = entry.handlerDecl.type === "agent";
    const lifetime = agent ? runtime.agentCheckSignal : undefined;
    const caller = modelCaller(runtime, entry, ctx);
    if (
      !caller ||
      caller.signal?.aborted ||
      lifetime?.aborted ||
      generation !== runtime.currentGeneration()
    ) {
      return { kind: "noop" };
    }

    const isCurrentRegistration = () =>
      !caller.signal?.aborted &&
      !lifetime?.aborted &&
      generation === runtime.currentGeneration() &&
      modelCaller(runtime, entry, ctx)?.session === caller.session;

    const reservation = reserve();
    const queued = reservation instanceof Promise;
    const slot = queued ? await reservation : reservation;
    try {
      if (queued && !isCurrentRegistration()) {
        hookDebugLog(`${entry.handlerDecl.type}: dropped a queued check of an ended registration`);
        return { kind: "noop" };
      }

      if (!slot) {
        if (agent) {
          hookDebugLog("agent: capacity");
          return { kind: "noop", failure: { kind: "agent", cause: "capacity" } };
        }

        return promptFailure(entry, "capacity");
      }

      const invocation = { ...entry, trackPrompt: slot.trackPrompt };
      if (!agent) {
        return await executor(invocation, event, ctx, pi, runtime);
      }

      const decision = await executor(
        { ...invocation, isCurrentRegistration },
        event,
        ctx,
        pi,
        runtime,
      );
      if (isCurrentRegistration()) {
        return decision;
      }

      hookDebugLog("agent: dropped the answer of a check of an ended registration");
      return { kind: "noop" };
    } finally {
      slot?.finish();
    }
  }

  return (entry: RoutingEntry, event: unknown) => {
    if (
      entry.claudeEvent === "PreSkillShellCommand" &&
      (entry.handlerDecl.type === "prompt" || entry.handlerDecl.type === "agent")
    ) {
      return Promise.resolve<HookExecResult>({
        kind: "block",
        reason: "prompt and agent hooks don't run on PreSkillShellCommand",
      });
    }

    // A background runner has no structured delegation bridge for itself or its children.
    if (
      entry.handlerDecl.type === "agent" &&
      (runtime.backgroundChild || (runtime.foregroundChild && !runtime.acquireAgentGuard))
    ) {
      if (!reportedSkip) {
        const lane = runtime.backgroundChild ? "background" : "foreground";
        hookDebugLog(`agent: skipped check in a ${lane} child`);
        reportedSkip = true;
      }

      return Promise.resolve<HookExecResult>({ kind: "noop" });
    }

    if (entry.handlerDecl.type === "prompt" || entry.handlerDecl.type === "agent") {
      return runModel(entry, event);
    }

    const invocation = entry.handlerDecl.type === "http" ? { ...entry, readHttpLists } : entry;
    return executor(invocation, event, ctx, pi, runtime);
  };
}

/** Returns whether the event waits for the hook's answer. */
export function waitsForAnswer({ entry, result }: BucketOutcome): boolean {
  const { handlerDecl } = entry;
  return (
    handlerDecl.type !== "command" ||
    !(
      handlerDecl.async === true ||
      handlerDecl.asyncRewake === true ||
      (result.kind === "noop" && result.asyncOnStdout === true)
    )
  );
}

// D-RG10-03: a successful run can still need the user's approval or a valid directory.
function needsAcceptance(entry: RoutingEntry, result: HookExecResult): boolean {
  if (entry.claudeEvent === "WorktreeCreate") {
    return waitsForAnswer({ entry, result });
  }

  return (
    entry.claudeEvent === "PreModelSwitch" &&
    result.kind === "mutate" &&
    result.permissionDecision === "ask"
  );
}

/**
 * D-CF5-09: schedule every hook and keep the outcomes in routing order,
 * or `undefined` when the generation changed while they ran.
 */
async function runHooks(
  runtime: HooksRuntime,
  hooks: readonly RoutingEntry[],
  run: (entry: RoutingEntry) => Promise<HookExecResult>,
): Promise<BucketOutcome[] | undefined> {
  const capturedGeneration = runtime.currentGeneration();
  const outcomes = await Promise.all(
    hooks.map(async (entry) => {
      const result = await run(entry);
      // D-RG10-03: the spend reads no generation. It compares the share's start
      // with the entry's, so a rebuild that keeps the share still spends the
      // hook that ran, and a run of an earlier start never spends a later one.
      if ("succeeded" in result) {
        if (needsAcceptance(entry, result)) {
          return {
            entry,
            result,
            spendOnAcceptance() {
              spendOnceHooks(runtime, entry);
            },
          };
        }

        spendOnceHooks(runtime, entry);
      }

      return { entry, result };
    }),
  );
  return capturedGeneration === runtime.currentGeneration() ? outcomes : undefined;
}

/**
 * Run every matching hook of the bucket in parallel and return each one's
 * outcome in routing order, with no fold. The settle Stop path needs every
 * hook's outcome to honor D-88-05 aggregate precedence: any `continue:false`
 * (stop) among the group suppresses re-entry regardless of another hook's
 * block. A generation change during the run returns no outcome.
 *
 * A hook declaring `async` or `asyncRewake` reaches the executor too, whose
 * background branch spawns it and returns `noop`, so it never decides the
 * settle; an `asyncRewake` one that exits 2 wakes the model through the
 * registry, as Claude Code runs it (D-BG-206).
 *
 * Takes the same injected executor as the composite handlers, so one spy
 * drives both paths.
 */
export async function collectBucketOutcomes(
  runtime: HooksRuntime,
  bucket: readonly RoutingEntry[],
  event: unknown,
  ctx: ExtensionContext,
  pi: ExtensionAPI | undefined,
  matcherFires: (entry: RoutingEntry) => boolean,
  executor: HookExecutor = routeHookHandler,
): Promise<BucketOutcome[]> {
  const hooks = matchingHooks(bucket, event, ctx, matcherFires);
  const execute = eventExecutor(executor, runtime, ctx, pi);
  const outcomes = await runHooks(runtime, hooks, (entry) => execute(entry, event));
  return outcomes ?? [];
}

// ──────────────────────────────────────────────────────────────────────────
// Routing-order fold (D-CF5-09 / D-CF5-25)
// ──────────────────────────────────────────────────────────────────────────

/**
 * The fold of a bucket's outcomes: the decision the adapters apply, the
 * entry it is attributed to (the deciding hook, or the last mutating one;
 * `undefined` for a fold of noops), and every hook's outcome in routing
 * order, which the output carriers read.
 */
interface FoldedBucket {
  readonly result: HookExecResult;
  readonly attributedTo: RoutingEntry | undefined;
  readonly outcomes: readonly BucketOutcome[];
}

const NOOP_FOLD: FoldedBucket = { result: { kind: "noop" }, attributedTo: undefined, outcomes: [] };

type MutateResult = Extract<HookExecResult, { kind: "mutate" }>;

interface MutateOutcome {
  readonly entry: RoutingEntry;
  readonly result: MutateResult;
}

/** Every hook's non-empty `additionalContext`, in routing order. */
export function contextValues(outcomes: readonly BucketOutcome[]): readonly string[] {
  return outcomes.flatMap(({ result }) =>
    result.additionalContext === undefined || result.additionalContext === ""
      ? []
      : [result.additionalContext],
  );
}

// Every hook's non-empty `additionalContext`, joined in routing order, or
// `undefined` when no hook gave one.
function joinedContext(outcomes: readonly BucketOutcome[]): string | undefined {
  const contexts = contextValues(outcomes);
  return contexts.length === 0 ? undefined : contexts.join("\n");
}

function withContext(result: HookExecResult, context: string | undefined): HookExecResult {
  return context === undefined ? result : { ...result, additionalContext: context };
}

// The last value a mutation in routing order sets for `field`, or `undefined`.
function lastSet(
  mutations: readonly MutateOutcome[],
  field: "updatedInput" | "updatedToolOutput" | "updatedMCPToolOutput",
): unknown {
  return mutations.reduce<unknown>(
    (last, { result }) => (result[field] === undefined ? last : result[field]),
    undefined,
  );
}

// A denial already won as a block. Of the remaining decisions, defer beats
// ask, and the first ask beats allow.
function foldedPermission(
  mutations: readonly MutateOutcome[],
): Pick<MutateResult, "permissionDecision" | "permissionDecisionReason"> {
  if (mutations.some(({ result }) => result.permissionDecision === "defer")) {
    return { permissionDecision: "defer" };
  }

  const ask = mutations.find(({ result }) => result.permissionDecision === "ask")?.result;
  if (ask !== undefined) {
    return ask.permissionDecisionReason === undefined
      ? { permissionDecision: "ask" }
      : { permissionDecision: "ask", permissionDecisionReason: ask.permissionDecisionReason };
  }

  return mutations.some(({ result }) => result.permissionDecision === "allow")
    ? { permissionDecision: "allow" }
    : {};
}

// The fold of outcomes that neither stop nor block.
function foldMutations(
  outcomes: readonly BucketOutcome[],
  context: string | undefined,
): FoldedBucket {
  const mutations = outcomes.flatMap(({ entry, result }) =>
    result.kind === "mutate" ? [{ entry, result }] : [],
  );
  const lastMutation = mutations.at(-1);
  if (lastMutation === undefined) {
    return { result: withContext({ kind: "noop" }, context), attributedTo: undefined, outcomes };
  }

  const result: MutateResult = { kind: "mutate", ...foldedPermission(mutations) };
  const updatedInput = lastSet(mutations, "updatedInput");
  if (updatedInput !== undefined) {
    result.updatedInput = updatedInput;
  }

  const updatedToolOutput = lastSet(mutations, "updatedToolOutput");
  if (updatedToolOutput !== undefined) {
    result.updatedToolOutput = updatedToolOutput;
  }

  const updatedMCPToolOutput = lastSet(mutations, "updatedMCPToolOutput");
  if (updatedMCPToolOutput !== undefined) {
    result.updatedMCPToolOutput = updatedMCPToolOutput;
  }

  const asking = mutations.find((mutation) => mutation.result.permissionDecision === "ask");
  return {
    result: withContext(result, context),
    attributedTo: (asking ?? lastMutation).entry,
    outcomes,
  };
}

// Local rule for mixed hooks (D-RG12-04). The first block supplies the reason.
// Any block on the same Pi call can end the turn, even on another edit pair.
function withTurnTermination(
  decision: HookExecResult,
  outcomes: readonly BucketOutcome[],
): HookExecResult {
  if (
    decision.kind === "block" &&
    outcomes.some(({ result }) => result.kind === "block" && result.endsTurn === true)
  ) {
    return { ...decision, endsTurn: true };
  }

  return decision;
}

/**
 * D-CF5-09 / D-CF5-25: fold outcomes in routing order. Any `stop` wins and
 * the first one supplies its reason; else the first `block` blocks with its
 * reason; else the mutations fold. The joined context rides the folded
 * result whichever arm it is.
 */
function foldOutcomes(outcomes: readonly BucketOutcome[]): FoldedBucket {
  const context = joinedContext(outcomes);
  const decisive =
    outcomes.find(({ result }) => result.kind === "stop") ??
    outcomes.find(({ result }) => result.kind === "block");
  if (decisive !== undefined) {
    return {
      result: withContext(withTurnTermination(decisive.result, outcomes), context),
      attributedTo: decisive.entry,
      outcomes,
    };
  }

  return foldMutations(outcomes, context);
}

// Choose from the original result so an invalid or unchanged later candidate
// cannot erase a replacement accepted from an earlier hook.
function acceptedToolOutput(
  outcomes: readonly BucketOutcome[],
  event: ToolResultEvent,
  tool: McpToolIdentity,
  context: HookAdapterContext,
): ToolResultEventResult | undefined {
  const mcpTool =
    tool.builtinServer !== undefined ||
    tool.proxied !== undefined ||
    tool.piName.startsWith(MCP_TOOL_PREFIX);
  let accepted: ToolResultEventResult | undefined;
  for (const { result } of outcomes) {
    if (result.kind !== "mutate") {
      continue;
    }

    let candidate = result.updatedToolOutput;
    if (candidate === undefined && mcpTool) {
      candidate = result.updatedMCPToolOutput;
    }

    if (candidate === undefined) {
      continue;
    }

    const patch = adaptToolResultResult(
      { kind: "mutate", updatedToolOutput: candidate },
      event,
      context,
    );
    if (patch !== undefined) {
      accepted = patch;
    }
  }

  return accepted;
}

// D-PO5-04: why the input that the hook `entry` changes may not reach the call that
// `tool` stands for: nothing shows that the hook is for the tool, or that the call
// reaches the tool's server. A hook for every tool of every server is always sure.
function unsureInputReason(
  { matcher, ifPredicate }: RoutingEntry,
  tool: McpToolIdentity,
): string | undefined {
  if (matcher.kind === "regex" && !patternNamesTool(matcher.pattern, tool)) {
    return "it changes the input of a tool that this call names only by a shortened name. Call the tool by its own name.";
  }

  return tool.proxied?.otherServers === true &&
    (matcher.kind !== "match-all" || ifPredicate.kind !== "match-all")
    ? "it changes the input of a tool of one server, and this call names no server. Call the tool again with `server`."
    : undefined;
}

// D-PO5-04: the result of a hook, or a block in its place when the hook changes the
// input of a call that may be for another tool. The changed input would reach that
// tool, and the call without the change would pass the hook.
function withoutUnsureInput(
  result: HookExecResult,
  entry: RoutingEntry,
  { event, tool }: HookEventView,
): HookExecResult {
  if (
    tool?.proxied === undefined ||
    result.kind !== "mutate" ||
    result.updatedInput === undefined ||
    isDeepStrictEqual(result.updatedInput, (event as ToolCallEvent).input)
  ) {
    return result;
  }

  const reason = unsureInputReason(entry, tool);
  return reason === undefined ? result : { kind: "block", reason };
}

// D-PO5-04: what `result` gives in this run of the hook `entry` for the view's call.
// A run of a call that no other run can follow gives all of it.
function givenByRun(
  result: HookExecResult,
  entry: DedupedRoutingEntry,
  view: HookEventView,
): HookExecResult {
  const given = withoutUnsureInput(result, entry, view);
  if (view.runs === undefined) {
    return given;
  }

  if ("succeeded" in given && onceCopiesOf(entry).length > 0) {
    view.runs.keepUsedUp(entry);
  }

  return view.runs.firstGiven(hookDedupeKey(entry), given, (view.event as ToolCallEvent).input);
}

// D-PO5-04: the view's event as the hook `entry` reads it. A hook that only Claude Code's
// name of the tool selects reads that name, and every other hook reads the name that Pi has.
function eventFor(
  entry: RoutingEntry,
  { event, tool }: HookEventView,
  ctx: ExtensionContext,
): unknown {
  if (tool?.ownName === undefined) {
    return event;
  }

  const { ownName: toolName, ...shown } = tool;
  const isShown =
    matcherFiresOnToolEvent(entry.matcher, shown) &&
    ifFires(entry.ifPredicate, event, ctx, entry.claudeEvent, shown);
  return isShown ? event : { ...(event as ToolCallEvent | ToolResultEvent), toolName };
}

// Run the matching hooks of `bucket` for the view's event and fold their
// outcomes.
async function runAndFold(
  runtime: HooksRuntime,
  bucket: readonly RoutingEntry[],
  view: HookEventView,
  ctx: ExtensionContext,
  pi: ExtensionAPI | undefined,
  executor: HookExecutor,
  matcherFires: (entry: RoutingEntry) => boolean,
): Promise<FoldedBucket> {
  const hooks = matchingHooks(bucket, view.matchEvent ?? view.event, ctx, matcherFires, view.tool);
  for (const entry of hooks) {
    view.ran?.add(hookDedupeKey(entry));
  }

  const execute = eventExecutor(executor, runtime, ctx, pi);
  const outcomes = await runHooks(runtime, hooks, async (entry) =>
    givenByRun(await execute(entry, eventFor(entry, view, ctx)), entry, view),
  );
  return outcomes === undefined ? NOOP_FOLD : foldOutcomes(outcomes);
}

// ──────────────────────────────────────────────────────────────────────────
// Hook notices (HOOK-05 / D-CF5-14 / D-CF5-24)
// ──────────────────────────────────────────────────────────────────────────

/**
 * The events whose notices a composite handler or `showOutcomeNotices` shows:
 * PostModelSwitch's too (HEVT-03).
 */
type NoticeEvent =
  | CompositeDispatchEvent
  | "PermissionRequest"
  | "PostToolBatch"
  | "PostToolUse"
  | "PostToolUseFailure"
  | "PreModelSwitch"
  | "PostModelSwitch";

/**
 * The events whose failure notices `failureNotices` builds: Stop's too, and
 * the two subagent events (HEVT-05, HEVT-06), whose `systemMessage` stays out
 * of `NoticeEvent`.
 */
export type FailureNoticeEvent =
  | CompositeDispatchEvent
  | "PermissionRequest"
  | "PostToolBatch"
  | "PostToolUse"
  | "PostToolUseFailure"
  | "PreModelSwitch"
  | "PostModelSwitch"
  | "Stop"
  | "SubagentStart"
  | "SubagentStop";

// D-CF5-14: every hook's non-empty `systemMessage`, in routing order.
function systemMessages(outcomes: readonly BucketOutcome[]): string[] {
  return outcomes.flatMap(({ result }) =>
    result.systemMessage === undefined || result.systemMessage === "" ? [] : [result.systemMessage],
  );
}

// D-CF5-14: Claude Code shows a hook's `systemMessage` on these events and
// drops it on the others.
function showsSystemMessages(claudeEvent: NoticeEvent): boolean {
  switch (claudeEvent) {
    case "PreToolUse":
    case "PostToolUse":
    case "PermissionRequest":
    case "PostToolBatch":
    case "PostToolUseFailure":
    case "UserPromptSubmit":
    case "UserPromptExpansion":
    case "SessionStart":
    case "PreModelSwitch":
    case "PostModelSwitch":
      return true;
    case "SessionEnd":
    case "PreCompact":
    case "PostCompact":
      return false;
  }
}

// D-CF5-14: the `<label> says: <text>` notices of the bucket's system
// messages, or none, with a debug line, on an event that drops them.
function systemMessageNotices(
  claudeEvent: NoticeEvent,
  label: string,
  outcomes: readonly BucketOutcome[],
): string[] {
  const messages = systemMessages(outcomes);
  if (showsSystemMessages(claudeEvent)) {
    return messages.map((message) => hookSaysText(label, message));
  }

  if (messages.length > 0) {
    hookDebugLog(`dispatch: ${messages.length} systemMessage(s) dropped on ${claudeEvent}`);
  }

  return [];
}

/**
 * D-CF5-11 / D-CF5-18 / D-CF5-24: the notices a block shows the user. A
 * blocked prompt or expansion shows why once, with the first block in routing
 * order, and `originalPrompt` after it unless that hook suppressed it
 * (D-PG6-20). A
 * SessionStart or SessionEnd block changes nothing, so each one shows as the
 * event's hook error, as Claude Code shows exit-2 stderr there. A PostCompact
 * block shows in its hook's line after a manual compaction (D-BG-501).
 * A PreCompact block cancels the compaction and shows one notice that names
 * every blocking hook, as Claude Code reports a blocked compaction. A tool
 * block goes to the model instead. A PostModelSwitch block changes nothing
 * (D-RG3-05).
 */
function blockNotices(
  claudeEvent: NoticeEvent,
  label: string,
  folded: FoldedBucket,
  originalPrompt: string | undefined,
): string[] {
  switch (claudeEvent) {
    case "UserPromptSubmit":
    case "UserPromptExpansion":
      return folded.result.kind === "block"
        ? blocks(folded.outcomes)
            .slice(0, 1)
            .map(({ reason, command, fromStderr, suppressOriginalPrompt }) =>
              promptBlockedText(
                claudeEvent,
                reason,
                command,
                fromStderr,
                suppressOriginalPrompt === true ? undefined : originalPrompt,
              ),
            )
        : [];
    case "SessionStart":
    case "SessionEnd":
      return blocks(folded.outcomes).map(({ reason, command, fromStderr }) =>
        hookErrorText(label, reason, command, fromStderr),
      );
    case "PreCompact": {
      // Every block counts, as on upstream: a stop in the fold does not hide one.
      const blocked = blocks(folded.outcomes);
      return blocked.length > 0 ? [compactionBlockedText(blocked)] : [];
    }

    // D-BG-501: the PostCompact notice lists every hook's end instead.
    case "PostCompact":
      return [];

    case "PostModelSwitch":
      return modelSwitchBlockNotices(label, folded.outcomes);

    case "PreModelSwitch":
    case "PreToolUse":
    case "PostToolUse":
    case "PermissionRequest":
    case "PostToolBatch":
    case "PostToolUseFailure":
      return [];
  }
}

/**
 * HEVT-03 / D-RG3-05: an exit 2 of a PostModelSwitch hook shows its stderr as
 * the event's hook error, as SessionStart shows it. A JSON block decision
 * gives no notice and one debug line.
 */
function modelSwitchBlockNotices(label: string, outcomes: readonly BucketOutcome[]): string[] {
  const blocked = blocks(outcomes);
  const decided = blocked.filter(({ fromStderr }) => !fromStderr).length;
  if (decided > 0) {
    hookDebugLog(`dispatch: ${decided} PostModelSwitch block decision(s) ignored`);
  }

  return blocked
    .filter(({ fromStderr }) => fromStderr)
    .map(({ reason, command }) => hookErrorText(label, reason, command, true));
}

/**
 * D-BG-504: the command a PostCompact line names, as Claude Code shows a
 * command hook: the declared `command` with its placeholders, then an
 * exec-form hook's `args` joined by single spaces, each one as `planSpawn`
 * passes it.
 */
function displayCommand(entry: RoutingEntry): string {
  const { type, args } = entry.handlerDecl;
  const words =
    type === "command" && Array.isArray(args)
      ? args.map((arg: unknown) => (typeof arg === "string" ? arg : JSON.stringify(arg)))
      : [];
  return [hookDisplayName(entry.handlerDecl), ...words].join(" ");
}

/**
 * D-BG-501 / D-BG-502: the notice that lists how each PostCompact hook ended,
 * one line per hook that carries its run, in routing order. Claude Code shows
 * the lines after `/compact` only; after an automatic compaction they are
 * dropped with a debug line.
 */
function postCompactNotices(
  trigger: "manual" | "auto",
  outcomes: readonly BucketOutcome[],
): string[] {
  const lines = outcomes.flatMap(({ entry, result }) =>
    result.postCompactRun === undefined
      ? []
      : [
          postCompactLineText(
            displayCommand(entry),
            result.postCompactRun.succeeded,
            result.postCompactRun.output,
          ),
        ],
  );
  if (lines.length === 0) {
    return [];
  }

  if (trigger === "auto") {
    hookDebugLog(
      `dispatch: ${lines.length} PostCompact line(s) not shown after an automatic compaction`,
    );
    return [];
  }

  return [lines.join("\n")];
}

// Each blocking outcome in routing order, with its command or safe URL.
function blocks(outcomes: readonly BucketOutcome[]): HookBlock[] {
  return outcomes.flatMap(({ entry, result }) =>
    result.kind === "block"
      ? [
          {
            reason: result.reason,
            command: hookDisplayName(entry.handlerDecl),
            fromStderr: result.fromStderr === true,
            ...(result.suppressOriginalPrompt === true ? { suppressOriginalPrompt: true } : {}),
          },
        ]
      : [],
  );
}

// D-PG5-10: Claude Code shows a hook's non-blocking failure on these events.
// The line after
// `/compact` already reports a PostCompact failure (D-BG-501). SubagentStart
// shows its stderr to the user, and SubagentStop answers as Stop does.
function showsFailures(claudeEvent: FailureNoticeEvent): boolean {
  switch (claudeEvent) {
    case "Stop":
    case "SubagentStart":
    case "SubagentStop":
    case "PreToolUse":
    case "PostToolUse":
    case "PermissionRequest":
    case "PostToolBatch":
    case "PostToolUseFailure":
    case "UserPromptSubmit":
    case "UserPromptExpansion":
    case "SessionStart":
    case "PreCompact":
    case "PreModelSwitch":
    case "PostModelSwitch":
    case "SessionEnd":
      return true;
    case "PostCompact":
      return false;
  }
}

// D-PG5-12: the key of a start failure's once-only notice, as Claude Code
// keys it: the event, a colon, and the declared command with the
// plugin root filled in.
function startFailureKey(claudeEvent: FailureNoticeEvent, entry: RoutingEntry): string {
  const command = hookDisplayName(entry.handlerDecl).replaceAll(
    /\$\{CLAUDE_PLUGIN_ROOT\}|\$CLAUDE_PLUGIN_ROOT\b/g,
    () => entry.resolvedSource,
  );
  return `${claudeEvent}:${command}`;
}

/**
 * A notice text, and for a hook that cannot start the key that shows it once
 * in a bridge load (D-PG5-12). `unchecked` is the line that a failed MCP tool
 * guard did not check the action, and the key that shows it once in a bridge
 * load (D-RG14-05). It is a member of its own because a failure text is cut at
 * 200 characters, and this line must stay whole.
 */
export interface HookNotice {
  readonly text: string;
  readonly severity?: "warning" | "error";
  readonly startFailureKey?: string;
  readonly unchecked?: { readonly text: string; readonly key: string };
}

// D-RG14-05: Claude Code's line for a failed guard. It names the plugin of a
// plugin's hook and no owner for a skill's hook, and shows once for each owner
// and `<server>/<tool>`.
function uncheckedAction(entry: RoutingEntry): NonNullable<HookNotice["unchecked"]> {
  const owner =
    entry.origin.kind === "plugin" ? ` of the "${redactShownText(entry.pluginId)}" plugin` : "";
  const text = `A hook${owner} gave no usable answer, so it didn't check this action.`;
  return { text, key: `unchecked:${text}:${hookDisplayName(entry.handlerDecl)}` };
}

// D-PG5-12: only command start failures show once per event and resolved
// command in a bridge load. HTTP failures show each time (D-RG11-04).
function failureNotice(
  claudeEvent: FailureNoticeEvent,
  entry: RoutingEntry,
  failure: HookFailure,
  text: string,
): HookNotice {
  if (failure.kind === "mcp" && claudeEvent === "PreToolUse") {
    return { text, unchecked: uncheckedAction(entry) };
  }

  return failure.kind === "spawn" || failure.kind === "run"
    ? { text, startFailureKey: startFailureKey(claudeEvent, entry) }
    : { text };
}

/**
 * D-PG5-10 / D-PG5-12: one `<label> hook error: ...` notice for each hook that
 * failed without blocking, in routing order. The failures are read from each
 * hook's own result, because the fold keeps none of them. A hook that runs
 * once for each pair of an edit shows an equal notice once. The Stop
 * dispatcher in `./settle.ts` builds its failure notices here too, and shows
 * each through `showHookNotice`.
 */
export function failureNotices(
  claudeEvent: FailureNoticeEvent,
  label: string,
  outcomes: readonly BucketOutcome[],
): HookNotice[] {
  if (!showsFailures(claudeEvent)) {
    return [];
  }

  const built: { readonly entry: RoutingEntry; readonly notice: HookNotice }[] = [];
  for (const { entry, result } of outcomes) {
    if (result.kind !== "noop" || result.failure === undefined) {
      continue;
    }

    const text = hookFailureText(label, result.failure, {
      command: hookDisplayName(entry.handlerDecl),
      url: entry.handlerDecl.url,
      plugin: entry.pluginId,
      marketplace: entry.marketplace,
      scope: entry.scope,
    });
    const repeated = built.some((prior) => prior.entry === entry && prior.notice.text === text);
    if (!repeated) {
      built.push({
        entry,
        notice: { ...failureNotice(claudeEvent, entry, result.failure, text), severity: "error" },
      });
    }
  }

  return built.map(({ notice }) => notice);
}

/**
 * D-PG5-12: shows `notice` through `show` unless this bridge load already
 * showed its start failure. The start failure is recorded only after `show`
 * returns, so a notice that fails to show can show at the next failure. The
 * line about an unchecked action follows the text under the same rule.
 */
export function showHookNotice(
  runtime: HooksRuntime,
  notice: HookNotice,
  show: (text: string) => void,
): void {
  const key = notice.startFailureKey;
  if (key !== undefined && runtime.startFailureNoticeShown(key)) {
    return;
  }

  const { unchecked } = notice;
  if (unchecked !== undefined && !runtime.startFailureNoticeShown(unchecked.key)) {
    show(`${notice.text}\n${unchecked.text}`);
    runtime.recordStartFailureNotice(unchecked.key);
    return;
  }

  show(notice.text);
  if (key !== undefined) {
    runtime.recordStartFailureNotice(key);
  }
}

/**
 * HOOK-05: the notices of a folded bucket's decisions, labeled `label`: the
 * system messages in routing order (D-CF5-09), then the block notices, which
 * end with `originalPrompt` when there is one (D-PG6-20).
 */
function decisionNotices(
  claudeEvent: NoticeEvent,
  label: string,
  folded: FoldedBucket,
  originalPrompt?: string,
): (string | HookNotice)[] {
  const severity =
    claudeEvent === "UserPromptSubmit" ||
    claudeEvent === "UserPromptExpansion" ||
    claudeEvent === "PreCompact"
      ? "warning"
      : "error";
  return [
    ...systemMessageNotices(claudeEvent, label, folded.outcomes),
    ...blockNotices(claudeEvent, label, folded, originalPrompt).map((text): HookNotice => ({
      text,
      severity,
    })),
  ];
}

/**
 * HOOK-05: every notice a folded bucket shows the user, labeled `label`: the
 * decision notices, then the failure notices (D-PG5-12).
 */
function hookNotices(
  claudeEvent: NoticeEvent,
  label: string,
  folded: FoldedBucket,
  originalPrompt?: string,
): (string | HookNotice)[] {
  return [
    ...decisionNotices(claudeEvent, label, folded, originalPrompt),
    ...failureNotices(claudeEvent, label, folded.outcomes),
  ];
}

/**
 * HOOK-05 / D-CF5-14: show the user each notice, in order, through one
 * hook-origin notification run. A notice goes only to the notify chokepoint,
 * never to the model. With no Pi API there is no run to open, so the notices
 * are dropped with a debug line; a notice that fails to show is debug-logged
 * and never fails the event. The same holds for a function in the place of the
 * notices, when it fails to give them. A start failure is recorded only once shown
 * (D-PG5-12). The main session shows the notices of a foreground child
 * (D-FCH-02).
 */
export function showHookNotices(
  runtime: HooksRuntime,
  ctx: ExtensionContext,
  pi: ExtensionAPI | undefined,
  source: readonly (string | HookNotice)[] | (() => readonly (string | HookNotice)[]),
): void {
  try {
    const notices = typeof source === "function" ? source() : source;
    if (notices.length === 0) {
      return;
    }

    if (pi === undefined) {
      hookDebugLog(`dispatch: no Pi API to show ${notices.length} hook notice(s)`);
      return;
    }

    const host = runtime.host({ pi, ctx });
    const run = openNotificationRun(host.pi, { kind: "hook" });
    for (const notice of notices) {
      const item = typeof notice === "string" ? { text: notice } : notice;
      showHookNotice(runtime, item, (text) => {
        notifyHookNotice(host.ctx, run, text, item.severity ?? "info");
      });
    }
  } catch (error: unknown) {
    hookDebugLog(`dispatch: hook notice failed: ${errorMessage(error)}`);
  }
}

/**
 * HEVT-03: shows the user every notice of `outcomes`, labeled `label`, for a
 * dispatcher that collects its own outcomes (D-CF5-14, D-PG5-10).
 */
export function showOutcomeNotices(
  runtime: HooksRuntime,
  ctx: ExtensionContext,
  pi: ExtensionAPI,
  claudeEvent: Exclude<FailureNoticeEvent, "Stop" | "SubagentStart" | "SubagentStop">,
  label: string,
  outcomes: readonly BucketOutcome[],
): void {
  showHookNotices(runtime, ctx, pi, hookNotices(claudeEvent, label, foldOutcomes(outcomes)));
}

// ──────────────────────────────────────────────────────────────────────────
// Tool hook context (HOOK-04 / D-CF5-13)
// ──────────────────────────────────────────────────────────────────────────

/**
 * Custom-message type of a tool hook's additional context. Distinct from the
 * prompt and session context type and from the Stop and async-rewake
 * re-entry types, so each carrier stays separable in the transcript.
 */
export const TOOL_CONTEXT_CUSTOM_TYPE = "claude-hook-tool-context" as const;

/**
 * D-CF5-13: send the folded `additionalContext` of a PreToolUse,
 * PostToolUse, or PostToolUseFailure bucket to the model as one hidden
 * message, `<label> hook additional context: <values>`, also when a hook
 * denied the call. While the agent streams, `triggerTurn: false` queues the
 * message until the turn ends, so the next model call reads it after the
 * tool result, as a user message. No context, an empty one, or no Pi API
 * sends nothing; a send that throws is debug-logged and never fails the
 * event.
 */
function sendToolContext(
  pi: ExtensionAPI | undefined,
  label: string,
  result: HookExecResult,
): void {
  const context = result.additionalContext;
  if (pi === undefined || context === undefined || context === "") {
    return;
  }

  try {
    pi.sendMessage(
      {
        customType: TOOL_CONTEXT_CUSTOM_TYPE,
        content: `${label} hook additional context: ${context}`,
        display: false,
      },
      { triggerTurn: false },
    );
  } catch (error: unknown) {
    hookDebugLog(`dispatch: tool hook context failed: ${errorMessage(error)}`);
  }
}

// ──────────────────────────────────────────────────────────────────────────
// Composite-handler factories
// ──────────────────────────────────────────────────────────────────────────

/**
 * The event domain served by `compositeHandlerFor`: every dispatchable
 * event except the two `tool_result`-routed events (handled by
 * `toolResultCompositeHandler`), the two settle-routed events (handled
 * in `settle.ts`), and the events whose own lanes run them through
 * `collectBucketOutcomes` (PostModelSwitch, the two subagent events of
 * HEVT-05 and HEVT-06, and Notification, D-RG9-01). Declared once so the exclusion set cannot drift
 * between the factory constraint and its private helpers.
 */
export type CompositeDispatchEvent = Exclude<
  DispatchableEvent,
  | "PostToolUse"
  | "PostToolUseFailure"
  | "Stop"
  | "StopFailure"
  | "WorktreeCreate"
  | "PreModelSwitch"
  | "PostModelSwitch"
  | "SubagentStart"
  | "SubagentStop"
  | "PostToolBatch"
  | "Interrupt"
  | "PermissionRequest"
  | "Notification"
  | "FileChanged"
  | "InstructionsLoaded"
  | "PreSkillShellCommand"
>;

/**
 * The composite dispatch events whose matcher rule is `name`: a new name-rule
 * event of this dispatch joins it. The subagent events compare their agent
 * type in their own dispatch (HEVT-08).
 */
type NameRuleEvent = Extract<
  {
    [E in BucketAEvent]: (typeof MATCHER_RULES)[E] extends "name" ? E : never;
  }[BucketAEvent],
  CompositeDispatchEvent
>;

type MatchedNameField = "command_name";

// The stdin field that the matcher of each name-rule event compares: the
// typed command of an expansion (D-PG6-19).
const MATCHED_NAME_FIELDS: Readonly<Record<NameRuleEvent, MatchedNameField>> = {
  UserPromptExpansion: "command_name",
};

function isNameRuleEvent(claudeEvent: CompositeDispatchEvent): claudeEvent is NameRuleEvent {
  return MATCHER_RULES[claudeEvent] === "name";
}

// The name that a name-rule event's matcher compares, read from its event.
function matchedName(claudeEvent: NameRuleEvent, event: unknown): string {
  return (event as Readonly<Record<MatchedNameField, string>>)[MATCHED_NAME_FIELDS[claudeEvent]];
}

/**
 * D-CF5-13: a prompt's context belongs to that prompt's own turn. Context an
 * earlier `input` buffered for a turn that never started (a prompt another
 * extension handled, or one whose run failed to start) is dropped when the
 * next prompt arrives, before its hooks run, so it never reaches a later
 * prompt's turn. A prompt that Pi does not queue arrives while no agent
 * runs, so a follow-up context still waiting belongs to a follow-up that Pi
 * did not read, and is dropped too.
 */
function dropStalePromptContext(runtime: HooksRuntime, event: InputEvent): void {
  const stale = runtime.drainPendingPromptContext();
  if (stale.length > 0) {
    hookDebugLog(`dispatch: dropped ${stale.length} stale UserPromptSubmit context(s)`);
  }

  if (event.streamingBehavior !== undefined) {
    return;
  }

  const unread = runtime.drainFollowUpContext();
  if (unread.length > 0) {
    hookDebugLog(`dispatch: dropped ${unread.length} unread follow-up context(s)`);
  }
}

// D-PG6-06: the default clock of the two tool handlers, in milliseconds. It
// is monotonic, so a change of the wall clock cannot change a duration.
function monotonicNow(): number {
  return performance.now();
}

async function permissionView(
  event: ToolCallEvent,
  result: MutateResult,
  context: HookAdapterContext,
): Promise<HookEventView> {
  const { ctx, tool } = context;
  const request = { ...event, input: { ...event.input } };
  if (event.toolName === "edit" && result.updatedInput !== undefined) {
    const edit = decodePairProposal(result.updatedInput, ctx.cwd, homedir());
    if (edit.kind === "accepted") {
      request.input = {
        file_path: edit.target,
        old_string: edit.oldText,
        new_string: edit.newText,
      };
    }
  } else if (result.updatedInput !== undefined) {
    await adaptToolCallResult(
      { kind: "mutate", updatedInput: result.updatedInput },
      request,
      context,
    );
  }

  // Each Edit hook reads one Claude pair. Its path condition uses Pi's path key.
  const matchEvent =
    event.toolName === "edit"
      ? { ...request, input: { path: (request.input as Record<string, unknown>).file_path } }
      : request;
  return { event: request, tool, matchEvent };
}

// The extension owns this question. The MCP broker also reports calls for which
// no approval dialog opens, so it cannot supply a PermissionRequest event.
async function resolvePermission(
  pre: FoldedBucket,
  event: ToolCallEvent,
  context: HookAdapterContext,
  executor: HookExecutor,
): Promise<FoldedBucket> {
  const { runtime, ctx, pi } = context;
  const { result } = pre;
  if (result.kind !== "mutate" || result.permissionDecision !== "ask") {
    return pre;
  }

  if (ctx.signal?.aborted) {
    return { ...pre, result: { kind: "block" } };
  }

  const hooks = runtime.getRoutingBucket("PermissionRequest");
  if (hooks.length === 0) {
    return pre;
  }

  const view = await permissionView(event, result, context);
  const answer = await runAndFold(runtime, hooks, view, ctx, pi, executor, (entry) =>
    entryFires("PreToolUse", entry, view),
  );
  if (ctx.signal?.aborted) {
    return { ...answer, result: { kind: "block" } };
  }

  const label = hookEventLabel("PermissionRequest", event.toolName);
  showHookNotices(runtime, ctx, pi, hookNotices("PermissionRequest", label, answer));
  if (answer.result.kind === "stop" || answer.result.kind === "block") {
    recordPermissionStop(answer.result, context, executor);
    return answer;
  }

  if (answer.result.kind !== "mutate" || answer.result.permissionDecision !== "allow") {
    return pre;
  }

  return {
    ...answer,
    result: { ...result, ...answer.result },
    outcomes: [...pre.outcomes, ...answer.outcomes],
  };
}

function recordPermissionStop(
  decision: Extract<HookExecResult, { kind: "stop" | "block" }>,
  context: HookAdapterContext,
  executor: HookExecutor,
): void {
  const { runtime, ctx, pi } = context;
  if (decision.kind === "stop") {
    runtime.hookStopped = true;
  } else if (decision.endsTurn === true && !runtime.hookStopped) {
    // Several calls or edit pairs can refuse permission in the same turn.
    runtime.hookStopped = true;
    if (!runtime.childSession()) {
      dispatchInterrupt(runtime, ctx, pi, executor, { source: "system" });
    }
  }
}

function permissionWatcher(
  runtime: HooksRuntime,
  ctx: ExtensionContext,
  pi: ExtensionAPI | undefined,
  executor: HookExecutor,
): () => void {
  const generation = runtime.currentGeneration();
  return () => {
    if (generation !== runtime.currentGeneration() || ctx.signal?.aborted) {
      return;
    }

    const event = {
      message: "Claude needs your permission",
      notification_type: PERMISSION_NOTIFICATION_TYPE,
    };
    collectBucketOutcomes(
      runtime,
      runtime.getRoutingBucket("Notification"),
      event,
      ctx,
      pi,
      (entry) => matcherFiresOnCommandName(entry.matcher, PERMISSION_NOTIFICATION_TYPE),
      executor,
    ).catch((error: unknown) => {
      hookDebugLog(`Notification: permission hook run failed: ${errorMessage(error)}`);
    });
  };
}

/**
 * D-59-01 / D-60-03: six-uniform composite handler factory.
 *
 * `claudeEvent` constrains which bucket the closure reads and which
 * per-Pi-event adapter narrows the fold's final result. The runtime
 * `event` is typed via `CompositeEventFor<E>` so each closure exposes
 * the Pi-shape its registration point expects; the per-event filter
 * narrows the matcher-fires path at access time.
 *
 * Return type: `CompositeReturnFor<E>` -- the Pi-side handler return
 * shape selected by the adapter table (tool_call returns
 * `ToolCallEventResult | undefined`; input returns `InputEventResult |
 * undefined`; observation events return `undefined`).
 *
 * `executor` defaults to `routeHookHandler` and runs each matching hook.
 * `registerHooksBridge` threads its own optional `executor`
 * into every call here, so a test can register the real bridge against a spy
 * and assert on dispatch without spawning a child (see `HookExecutor`).
 *
 * `tools` identifies a PreToolUse event's tool (D-P5-01) and says whether pi-mcp-adapter's proxy rule applies (D-P5-06); it defaults to
 * a view over `pi`, which reads nothing until a tool event's bucket has hooks.
 * The router passes one view to both tool handlers of a generation (D-P5-07).
 *
 * `now` is the clock of the PreToolUse mark (D-PG6-06); production passes none.
 */
export function compositeHandlerFor<E extends CompositeDispatchEvent>(
  runtime: HooksRuntime,
  claudeEvent: E,
  capturedGeneration: number,
  pi?: ExtensionAPI,
  executor: HookExecutor = routeHookHandler,
  tools: HookToolView = createHookToolView(pi),
  now: () => number = monotonicNow,
): (event: CompositeEventFor<E>, ctx: ExtensionContext) => Promise<CompositeReturnFor<E>> {
  // Runs the hooks of one view of the event and gives Pi's answer.
  const judge = async (
    view: HookEventView,
    bucket: readonly RoutingEntry[],
    event: CompositeEventFor<E>,
    ctx: ExtensionContext,
  ): Promise<CompositeReturnFor<E>> => {
    if (
      claudeEvent === "PreToolUse" &&
      (event as ToolCallEvent).toolName === "edit" &&
      Array.isArray(((event as ToolCallEvent).input as Record<string, unknown> | null)?.edits)
    ) {
      return (await runEditPreflight(
        { runtime, ctx, pi, tools },
        bucket,
        view,
        executor,
        capturedGeneration,
      )) as CompositeReturnFor<E>;
    }

    const files = runtime.fileEvents;
    const folded = await runAndFold(runtime, bucket, view, ctx, pi, executor, (entry) =>
      entryFires(claudeEvent, entry, view),
    );
    if (claudeEvent === "SessionStart") {
      await files?.update(
        folded.outcomes
          .filter(({ entry }) => watchOwnerActive(runtime, ctx, entry))
          .flatMap(({ result }) => result.watchPaths ?? []),
      );
    }

    const label = noticeLabel(claudeEvent, view.event);
    showHookNotices(
      runtime,
      ctx,
      pi,
      hookNotices(claudeEvent, label, folded, originalPromptOf(claudeEvent, view.event)),
    );
    if (claudeEvent === "PreToolUse") {
      sendToolContext(pi, label, folded.result);
    }

    if (claudeEvent === "PostCompact") {
      const trigger = compactTrigger((view.event as SessionCompactEvent).reason);
      showHookNotices(runtime, ctx, pi, postCompactNotices(trigger, folded.outcomes));
    }

    const context = {
      runtime,
      ctx,
      pi,
      attributedTo: folded.attributedTo,
      tools,
      tool: view.tool,
      otherServers: view.tool?.proxied?.otherServers === true,
    };
    const resolved =
      claudeEvent === "PreToolUse"
        ? await resolvePermission(folded, view.event as ToolCallEvent, context, executor)
        : folded;
    return (await adaptForEvent(claudeEvent, resolved, view.event, {
      ...context,
      attributedTo: resolved.attributedTo,
      onPermissionWait: permissionWatcher(runtime, ctx, pi, executor),
    })) as CompositeReturnFor<E>;
  };

  const handler = async (
    event: CompositeEventFor<E>,
    ctx: ExtensionContext,
  ): Promise<CompositeReturnFor<E>> => {
    if (capturedGeneration !== runtime.currentGeneration()) {
      return undefined as CompositeReturnFor<E>;
    }

    if (claudeEvent === "PreToolUse") {
      runtime.recordToolCall();
      runtime.openCalls.begin(event as ToolCallEvent);
      recordProxiedCall(runtime, event as ToolCallEvent, tools, () =>
        toolEventMcpLiterals(runtime),
      );
    }

    if (claudeEvent === "UserPromptSubmit") {
      dropStalePromptContext(runtime, event as InputEvent);
    }

    const bucket = [
      ...runtime.getRoutingBucket(claudeEvent),
      ...(claudeEvent === "PreToolUse" ? usedUpAround(runtime, event as ToolCallEvent) : []),
    ];
    if (bucket.length === 0) {
      return undefined as CompositeReturnFor<E>;
    }

    const check =
      claudeEvent === "PreToolUse"
        ? equivalentTool(event as ToolCallEvent, tools, pi, ctx.cwd)
        : undefined;
    const views = hookEventViews(
      runtime,
      claudeEvent,
      event,
      tools,
      check === undefined ? undefined : await check,
    );
    for (const view of views) {
      // eslint-disable-next-line no-await-in-loop -- D-PO5-04: a view gives only what the views before it did not give, and no hook starts after a block
      const answer: unknown = await judge(view, bucket, event, ctx);
      if (answer !== undefined) {
        return answer as CompositeReturnFor<E>;
      }

      passChangedArguments(view, event);
    }

    return undefined as CompositeReturnFor<E>;
  };

  return claudeEvent === "PreToolUse"
    ? markedOnExit(runtime, capturedGeneration, passedOnExit(runtime, handler, tools), now)
    : handler;
}

// D-PO5-04: says at the end of a PreToolUse handler how its call goes on. A call that a
// hook stopped never reaches a server, and any other one reaches it with the arguments
// that the call has now.
function passedOnExit<V, R>(
  runtime: HooksRuntime,
  handler: (event: V, ctx: ExtensionContext) => Promise<R>,
  tools: HookToolView,
): (event: V, ctx: ExtensionContext) => Promise<R> {
  return async (event, ctx) => {
    const answer: unknown = await handler(event, ctx);
    const call = event as ToolCallEvent;
    if (answer === undefined) {
      // A foreground child inherits trust for the launching project only.
      if (
        call.toolName === "bash" &&
        runtime.projectFolder(ctx.cwd) === ctx.cwd &&
        runtime.getRoutingBucket("PostToolUse").length > 0
      ) {
        await beginBashChanges(runtime.bashCaptures, call, ctx);
      }

      runtime.openCalls.pass(call.toolCallId, () => sentArguments(call, tools));
    } else {
      runtime.openCalls.end(call.toolCallId);
      // Pi forwards a nested termination only to the enclosing tool.
      if ((answer as ToolCallEventResult).terminate && !ctx.signal?.aborted) {
        runtime.hookStopped = true;
        if (call.parentToolCallId !== undefined) {
          runtime.nestedHookStopped = true;
        }
      }
    }

    return answer as R;
  };
}

// D-PO5-04: why a call that a hook would change is stopped. pi-mcp-adapter sends the
// arguments that it has, so nothing can change them so late. For a server in memory, the
// hooks judge a call through the gateway `mcp` before it starts. For any other server, they
// judge the next direct call in time when this one was the first direct one.
function lateInputReason(
  { memoryServers }: HookToolView,
  { server, tool, isToolCall }: McpReachedCall,
  caller: ReachingCall["caller"],
): string {
  if (!isToolCall) {
    return "it changes the input of a call from another extension or from the page of an MCP app, and nothing can change that input.";
  }

  if (memoryServers.has(server)) {
    return `it changes the input of this call, and the call did not show that it reaches this tool. Call the tool again through \`mcp\` with \`server\` set to ${JSON.stringify(server)} and \`tool\` set to ${JSON.stringify(tool)}.`;
  }

  switch (caller) {
    case "new-direct":
      return "it changes the input of this call, and the call did not show that it reaches this tool. Call the tool again in the same way.";
    case "inside-proxy":
      return "it changes the input of this call, and nothing can change the input of a call that pi-mcp-adapter makes inside a proxy tool.";
    case "other":
      return "it changes the input of this call, and nothing can change the input once pi-mcp-adapter has it.";
  }
}

// D-PO5-04: the tools that the open call `toolCallId` of `toolName` asks for: each tool
// that a call of a proxy can reach, and the called tool itself for any other call.
function askedTools(
  runtime: HooksRuntime,
  tools: HookToolView,
  toolCallId: string,
  toolName: string,
): readonly McpToolIdentity[] {
  const call = runtime.proxiedCall(toolCallId);
  return call === undefined
    ? [tools.identify(toolName)]
    : call.tools.map((proxied) => proxiedIdentity(toolName, proxied));
}

// D-PO5-04: the MCP server that a plugin declares under the key `key` of pi-mcp-adapter.
function pluginServerOf(runtime: HooksRuntime, key: string): HookToolFacts["hookMcpServer"] {
  return runtime.mcpServerFor({ piName: key, builtinServer: undefined, reachedServer: key });
}

// D-PO5-04: Claude Code's name of the server with the key `key` in pi-mcp-adapter. The key
// of a plugin's server is that name and one more `_`. The key of a server that the user
// configures is its name.
function claudeServerName(
  runtime: HooksRuntime,
  { memoryServers }: HookToolView,
  key: string,
): string {
  return memoryServers.has(key) || pluginServerOf(runtime, key) !== undefined
    ? key.slice(0, -1)
    : key;
}

// D-PO5-04: the tool that a call reaches on the server with the key `key`.
function reachedIdentity(
  runtime: HooksRuntime,
  tools: HookToolView,
  { server, tool }: ReachedToolName,
): McpToolIdentity {
  return reachedToolIdentity(
    claudeToolName(claudeServerName(runtime, tools, server), tool),
    server,
  );
}

// D-PO5-04: what the check knows of a call that no tool call of Pi makes.
const NO_OPEN_CALL: ReachingCall = {
  toolCallIds: [],
  ran: new Set(),
  ranBefore: new Set(),
  caller: "other",
};

// D-PO5-04: the outcomes `outcomes` without the input that a hook gives again. Such a hook
// ran for the call before another extension changed its arguments (`ranBefore`), and nothing
// can change them now. Its other answers count.
function withoutRepeatedInput(
  outcomes: readonly BucketOutcome[],
  ranBefore: ReadonlySet<string>,
): readonly BucketOutcome[] {
  return outcomes.map((outcome) => {
    const { entry, result } = outcome;
    if (
      result.kind !== "mutate" ||
      result.updatedInput === undefined ||
      !ranBefore.has(hookDedupeKey(entry))
    ) {
      return outcome;
    }

    hookDebugLog(
      `dispatch: the input that a hook of ${entry.pluginId} gives for a second time does not count`,
    );
    return { entry, result: { ...result, updatedInput: undefined } };
  });
}

/**
 * D-PO5-04: the last check of a call of an MCP server, just before the server
 * gets it. pi-mcp-adapter then gives the server and the tool's own name, so the
 * `PreToolUse` hooks judge the tool that the call reaches, whatever name the call
 * used and whoever made it. A hook that ran for the same call as a call of that tool
 * does not run again, so the check has nothing to do for most calls, and then it
 * gives nothing. The open call keeps the tool in each case, for the hooks after the
 * call.
 *
 * A block stops the call, and so does a stop, which cannot end the turn here. A hook
 * that changes the input stops the call too, and the model reads how to call the
 * tool so that the hook runs before the call, when a call can do that. When another
 * extension changed the arguments after the hooks, the hooks judge the changed ones, but
 * the input that a hook gives again does not stop the call. The user reads the reason of a refused
 * call that the model did not make, because its caller gets none.
 *
 * `now` is the clock that measures the check, which is no part of the call's duration
 * (D-PG6-06).
 */
export function reachedToolCheckFor(
  runtime: HooksRuntime,
  capturedGeneration: number,
  pi: ExtensionAPI,
  executor: HookExecutor = routeHookHandler,
  tools: HookToolView = createHookToolView(pi),
  now: () => number = monotonicNow,
): (call: McpReachedCall, ctx: ExtensionContext) => McpCallCheck | undefined {
  return (call, ctx) => {
    if (capturedGeneration !== runtime.currentGeneration()) {
      return undefined;
    }

    const tool = reachedIdentity(runtime, tools, call);
    const { toolCallIds, ran, ranBefore, caller } = call.isToolCall
      ? runtime.openCalls.reach({ ...call, claudeName: tool.piName }, (toolCallId, toolName) =>
          askedTools(runtime, tools, toolCallId, toolName),
        )
      : NO_OPEN_CALL;
    const [toolCallId = call.requestId] = toolCallIds;
    const event: ToolCallEvent = withToolFacts(
      { type: "tool_call", toolCallId, toolName: tool.piName, input: { ...call.args } },
      mcpServerFacts(runtime, tool),
    );
    const matcherFires = (entry: RoutingEntry): boolean =>
      matcherFiresOnToolEvent(entry.matcher, tool);
    const hooks = matchingHooks(
      runtime.getRoutingBucket("PreToolUse"),
      event,
      ctx,
      matcherFires,
      tool,
    ).filter((entry) => !ran.has(hookDedupeKey(entry)));
    if (hooks.length === 0) {
      return undefined;
    }

    // A stop shows its own notice.
    const refusalFor = (reason: string | undefined, isShown = false): McpCallRefusal => {
      if (reason === undefined) {
        return {};
      }

      if (!call.isToolCall && !isShown) {
        showHookNotices(runtime, ctx, pi, [{ text: reason, severity: "error" }]);
      }

      return { reason };
    };

    const judge = async (): Promise<McpCallRefusal | undefined> => {
      const execute = eventExecutor(executor, runtime, ctx, pi);
      const outcomes = await runHooks(runtime, hooks, (entry) => execute(entry, event));
      const folded =
        outcomes === undefined
          ? NOOP_FOLD
          : foldOutcomes(withoutRepeatedInput(outcomes, ranBefore));
      const label = hookEventLabel("PreToolUse", event.toolName);
      showHookNotices(runtime, ctx, pi, hookNotices("PreToolUse", label, folded));
      sendToolContext(pi, label, folded.result);
      const context = { runtime, ctx, pi, attributedTo: folded.attributedTo, tools };
      const answer = await adaptToolCallResult(folded.result, event, context);
      if (answer !== undefined) {
        return refusalFor(answer.reason, folded.result.kind === "stop");
      }

      return isDeepStrictEqual(event.input, call.args)
        ? undefined
        : refusalFor(`${label} hook error: ${lateInputReason(tools, call, caller)}`);
    };

    return async () => {
      const start = now();
      const refusal = await judge();
      runtime.leaveOutOfDurations(toolCallIds, now() - start);
      return refusal;
    };
  };
}

/**
 * D-PO5-04: shows the user the notice about a call that `reachedToolCheckFor` could not
 * check, because pi-mcp-adapter's request could not be used.
 */
export function uncheckedCallReporterFor(
  runtime: HooksRuntime,
  capturedGeneration: number,
  pi: ExtensionAPI,
  tools: HookToolView,
): (call: McpUncheckedCall, ctx: ExtensionContext) => void {
  return (call, ctx) => {
    if (capturedGeneration !== runtime.currentGeneration()) {
      return;
    }

    showHookNotices(runtime, ctx, pi, () => {
      const notice = uncheckedCallNotice(call, {
        hooks: runtime.getRoutingBucket("PreToolUse"),
        claudeServerName: (server) => claudeServerName(runtime, tools, server),
        nameOf: (server) => pluginServerOf(runtime, server)?.name ?? server,
      });
      return notice === undefined ? [] : [notice];
    });
  };
}

/**
 * D-PG6-06: the mark of a call is the time its PreToolUse handler ends, on
 * every exit path, also with no PreToolUse hook and for a blocked call. A
 * handler of a stale generation keeps no mark.
 */
function markedOnExit<V, R>(
  runtime: HooksRuntime,
  capturedGeneration: number,
  handler: (event: V, ctx: ExtensionContext) => Promise<R>,
  now: () => number,
): (event: V, ctx: ExtensionContext) => Promise<R> {
  return async (event, ctx) => {
    try {
      return await handler(event, ctx);
    } finally {
      if (capturedGeneration === runtime.currentGeneration()) {
        const call = event as ToolCallEvent;
        runtime.recordToolCallPrepared(call.toolCallId, call.parentToolCallId, now());
      }
    }
  };
}

async function authorizeEditPairs(
  pairRuns: readonly { readonly event: ToolCallEvent; readonly folded: FoldedBucket }[],
  contextFor: (folded: FoldedBucket) => HookAdapterContext,
  runtime: HooksRuntime,
  capturedGeneration: number,
  ctx: ExtensionContext,
): Promise<ToolCallEventResult | undefined> {
  // A known refusal decides the entire native call. Never prompt for a sibling.
  const blocked = pairRuns.some(
    ({ folded: { result } }) => result.kind === "stop" || result.kind === "block",
  );
  const decisions = await Promise.all(
    pairRuns
      .filter(
        ({ folded: { result } }) =>
          !blocked || result.kind !== "mutate" || result.permissionDecision !== "ask",
      )
      .map(({ event, folded }) =>
        adaptToolCallResult(
          folded.result.kind === "mutate"
            ? { ...folded.result, updatedInput: undefined }
            : folded.result,
          event,
          contextFor(folded),
        ),
      ),
  );
  if (capturedGeneration !== runtime.currentGeneration() || ctx.signal?.aborted) {
    return undefined;
  }

  const first = decisions.find((decision) => decision?.block);
  return first && decisions.some((decision) => decision?.terminate)
    ? { ...first, terminate: true }
    : first;
}

// Each pair carries its own tool use id, while hook stdin sees one Claude Edit
// input (D-PG6-05). Pi still receives just the original native tool call.
async function runEditPreflight(
  adapterBase: Omit<HookAdapterContext, "attributedTo">,
  bucket: readonly RoutingEntry[],
  view: HookEventView,
  executor: HookExecutor,
  capturedGeneration: number,
): Promise<ToolCallEventResult | undefined> {
  const { runtime, ctx, pi } = adapterBase;
  const nativeEvent = view.event as ToolCallEvent;
  const batch = editPairViews(nativeEvent.input, ctx.cwd, homedir());
  if (batch === undefined) {
    return undefined;
  }

  const hooks = matchingHooks(
    bucket,
    view.event,
    ctx,
    (entry) => entryFires("PreToolUse", entry, view),
    view.tool,
  );
  const execute = eventExecutor(executor, runtime, ctx, pi);
  const runs = await Promise.all(
    batch.pairs.map(async (pair) => {
      const pairEvent: ToolCallEvent = {
        ...nativeEvent,
        toolCallId: editPairToolUseId(nativeEvent.toolCallId, pair.index, batch.pairs.length),
        input: pair.input,
      };
      const outcomes = await runHooks(runtime, hooks, (entry) => execute(entry, pairEvent));
      return outcomes === undefined
        ? undefined
        : { event: pairEvent, folded: foldOutcomes(outcomes) };
    }),
  );
  const pairRuns = runs.filter((run): run is NonNullable<typeof run> => run !== undefined);
  if (pairRuns.length !== batch.pairs.length) {
    return undefined;
  }

  if (capturedGeneration !== runtime.currentGeneration() || ctx.signal?.aborted) {
    return undefined;
  }

  const label = noticeLabel("PreToolUse", nativeEvent);
  for (const { folded } of pairRuns) {
    showHookNotices(runtime, ctx, pi, decisionNotices("PreToolUse", label, folded));
    sendToolContext(pi, label, folded.result);
  }

  // D-PG5-12: an equal failure of one hook across the pairs shows once.
  const outcomes = pairRuns.flatMap(({ folded }) => folded.outcomes);
  showHookNotices(runtime, ctx, pi, failureNotices("PreToolUse", label, outcomes));

  const contextFor = (folded: FoldedBucket): HookAdapterContext => ({
    ...adapterBase,
    tool: view.tool,
    attributedTo: folded.attributedTo,
    onPermissionWait: permissionWatcher(runtime, ctx, pi, executor),
  });
  const decisive =
    pairRuns.find(({ folded }) => folded.result.kind === "stop") ??
    pairRuns.find(({ folded }) => folded.result.kind === "block");
  if (decisive !== undefined) {
    const decision = withTurnTermination(decisive.folded.result, outcomes);
    return adaptToolCallResult(decision, decisive.event, contextFor(decisive.folded));
  }

  const authorizedPairs = await Promise.all(
    pairRuns.map(async ({ event, folded }) => ({
      event,
      folded: await resolvePermission(folded, event, contextFor(folded), executor),
    })),
  );
  const authorization = await authorizeEditPairs(
    authorizedPairs,
    contextFor,
    runtime,
    capturedGeneration,
    ctx,
  );
  if (capturedGeneration !== runtime.currentGeneration() || ctx.signal?.aborted) {
    return undefined;
  }

  if (authorization?.block) {
    return authorization;
  }

  const decision = decideEditBatch(
    batch,
    authorizedPairs.map(({ folded }) =>
      folded.result.kind === "mutate" && folded.result.permissionDecision === "defer"
        ? []
        : folded.outcomes.map(({ result }) =>
            result.kind === "mutate" ? result.updatedInput : undefined,
          ),
    ),
    ctx.cwd,
    homedir(),
  );
  switch (decision.kind) {
    case "block":
      return { block: true, reason: "PreToolUse:Edit hook error: conflicting edit targets" };
    case "original":
      if (
        authorizedPairs.some(
          ({ folded }) => folded.attributedTo?.claudeEvent === "PermissionRequest",
        )
      ) {
        return {
          block: true,
          reason: "The permission hook allowed only a replacement edit that Pi cannot use.",
        };
      }

      notifyIgnoredToolInputRewrite(nativeEvent, contextFor(NOOP_FOLD), decision.category);
      return undefined;
    case "accepted":
      replaceToolCallInput(nativeEvent, decision.input);
      return undefined;
    case "unchanged":
      return undefined;
  }
}

// D-BG-402: Claude Code fires no PostToolUseFailure hook on a running tool
// that the user cancels, and Pi still reports such a call as a failed result,
// under the turn's aborted signal.
function isCancelledFailure(failed: boolean, ctx: ExtensionContext): boolean {
  return failed && ctx.signal?.aborted === true;
}

// D-BG-404: pi-mcp-adapter returns a failed MCP tool call with no result-level
// `isError` and sets the flag in its own `tool_result` handler, which Pi runs
// after this extension's. Only its two MCP call failure codes count, and only
// while it is the active implementation.
const CALL_FAILED_CODE = "call_failed";
const ADAPTER_FAILURE_CODES: ReadonlySet<string> = new Set(["tool_error", CALL_FAILED_CODE]);

function resultErrorCode({ details }: { readonly details?: unknown }): unknown {
  return typeof details === "object" && details !== null && "error" in details
    ? details.error
    : undefined;
}

// D-PO5-04: the error codes of a proxy's call that reached the server: the two of
// a failed call, and the two of a server that asked for an input it did not get.
const REACHED_SERVER_CODES: ReadonlySet<unknown> = new Set([
  ...ADAPTER_FAILURE_CODES,
  "input_required_needs_ui",
  "url_elicitation_required",
]);

// D-PO5-04: whether a call of a tool of a server in memory ended before the tool ran:
// the adapter gives any other error code. The tool is unknown, the server is not
// connected, or an extension or the user refused the call. No hook runs after such a
// call, as Pi reports no result of a nested call that never started.
function memoryToolNeverRan(event: ToolResultEvent, tool: McpToolIdentity): boolean {
  const code = resultErrorCode(event);
  return tool.memoryServer !== undefined && code !== undefined && !REACHED_SERVER_CODES.has(code);
}

// D-PO5-04: the codes of a call that pi-mcp-adapter refused, because an extension, a hook
// just before the call, or the user denied it.
const REFUSED_CODES: ReadonlySet<unknown> = new Set(["approval_denied", "approval_required"]);

// D-PO5-04: whether no hook runs on the result `event` of the tool `tool`, because the tool
// never ran. For a server with an entry, only a refusal shows that.
function neverRan(event: ToolResultEvent, tool: McpToolIdentity, tools: HookToolView): boolean {
  return (
    memoryToolNeverRan(event, tool) ||
    (REFUSED_CODES.has(resultErrorCode(event)) && tools.proxyRuleApplies())
  );
}

// D-BG-404: reads the result's details first, so the proxy rule is read only
// for a result that carries one of the adapter's failure codes.
function adapterReportsFailure(event: ToolResultEvent, tools: HookToolView): boolean {
  const code = resultErrorCode(event);
  return typeof code === "string" && ADAPTER_FAILURE_CODES.has(code) && tools.proxyRuleApplies();
}

// D-BG-404: the result as the hooks see it, marked failed when the adapter
// reported a failure; Pi's own fields are shared, not copied.
function routedToolResult(event: ToolResultEvent, tools: HookToolView): ToolResultEvent {
  if (event.isError || !adapterReportsFailure(event, tools)) {
    return event;
  }

  return { ...event, isError: true };
}

/**
 * D-59-01 / D-60-03: `tool_result` composite handler. Reads
 * `event.isError` once, picks the PostToolUseFailure bucket on truthy or
 * PostToolUse on falsy/undefined, then runs and folds the bucket's matching
 * hooks. DISP-01 (event.isError split) happens before any hook runs; DISP-03
 * epoch check at entry; while pi-mcp-adapter is the active implementation,
 * the call-mode `mcp` proxy runs no hook (D-CF5-12, MHK-02). When the
 * PostToolUseFailure bucket has hooks and the turn's signal is aborted, the
 * call was cancelled and no hook of the bucket starts (D-BG-402); the signal
 * is read only then. While pi-mcp-adapter is the active implementation, a
 * result it marks with an MCP call failure code takes the PostToolUseFailure
 * bucket, and every later step sees it failed (D-BG-404); the handler's
 * return value never sets `isError` itself. The result of pi-subagents' own
 * `subagent_launch` call records an approval, not a child's result, so it
 * runs no hook (D-RG4-02).
 *
 * Returns `ToolResultEventResult | undefined` via
 * `adaptToolResultResult` (D-60-03).
 *
 * `executor` is the same injected seam `compositeHandlerFor` takes, defaulted
 * and forwarded identically, and so is `tools`, which identifies the event's
 * tool (D-P5-01). `now` is the clock that reads the call's duration as the
 * handler starts, and the hooks read it as `hookDurationMs` on the event
 * (D-PG6-06).
 */
export function toolResultCompositeHandler(
  runtime: HooksRuntime,
  capturedGeneration: number,
  pi?: ExtensionAPI,
  executor: HookExecutor = routeHookHandler,
  tools: HookToolView = createHookToolView(pi),
  now: () => number = monotonicNow,
): (event: ToolResultEvent, ctx: ExtensionContext) => Promise<ToolResultEventResult | undefined> {
  return async (piEvent, ctx) => {
    if (capturedGeneration !== runtime.currentGeneration()) {
      return undefined;
    }

    const facts = {
      ...takeToolFacts(runtime, piEvent, now),
      ...(runtime.bashCaptures.has(piEvent.toolCallId)
        ? await endBashChanges(runtime.bashCaptures, piEvent, ctx)
        : {}),
    };
    const reached = runtime.openCalls.reachedBy(piEvent.toolCallId);
    const asked = runtime.openCalls.wasAsked(piEvent.toolCallId);
    const nested = runtime.openCalls.end(piEvent.toolCallId);
    const event = routedToolResult(piEvent, tools);
    const claudeEvent = event.isError ? "PostToolUseFailure" : "PostToolUse";
    const bucket = runtime.getRoutingBucket(claudeEvent);
    const batchHooks = runtime.getRoutingBucket("PostToolBatch");
    if (bucket.length + batchHooks.length === 0) {
      return undefined;
    }

    if (isCancelledFailure(event.isError, ctx)) {
      hookDebugLog("dispatch: no PostToolUseFailure hook on a cancelled tool call");
      return undefined;
    }

    const verified = event.isError ? undefined : adapterResultTool(event.details);
    const check = equivalentTool(event, tools, pi, ctx.cwd);
    const equivalent = check === undefined ? undefined : await check;
    const seen = resultForHooks(runtime, event, tools, {
      verified,
      equivalent,
      nested,
      asked,
      reached,
    });
    if (!seen || bucket.length === 0) {
      return undefined;
    }

    const view = {
      event: withToolFacts(seen.event, { ...facts, ...mcpServerFacts(runtime, seen.tool) }),
      tool: seen.tool,
    };
    const batch =
      event.toolName === "edit" ? editPairViews(event.input, ctx.cwd, homedir()) : undefined;
    const folded =
      batch === undefined
        ? await runAndFold(runtime, bucket, view, ctx, pi, executor, (entry) =>
            matcherFiresOnToolEvent(entry.matcher, view.tool),
          )
        : await runEditResultPairs(runtime, bucket, view, batch.pairs, ctx, pi, executor);
    const label = hookEventLabel(claudeEvent, view.event.toolName);
    showHookNotices(runtime, ctx, pi, hookNotices(claudeEvent, label, folded));
    sendToolContext(pi, label, folded.result);

    const adapterContext = {
      runtime,
      ctx,
      pi,
      attributedTo: folded.attributedTo,
      tools,
    };
    if (folded.result.kind !== "mutate" || view.event.isError) {
      return adaptToolResultResult(folded.result, view.event, adapterContext);
    }

    return acceptedToolOutput(folded.outcomes, view.event, view.tool, adapterContext);
  };
}

// Individual hooks and the batch use the same translated tool identity and input.
function resultForHooks(
  runtime: HooksRuntime,
  event: ToolResultEvent,
  tools: HookToolView,
  facts: ToolResultFacts,
): ToolEventView<ToolResultEvent> | undefined {
  const { equivalent } = facts;
  if (equivalent?.name === AGENT_TOOL_NAME && event.toolName === SUBAGENT_LAUNCH_TOOL_NAME) {
    return undefined;
  }

  const seen = toolResultView(runtime, event, tools, facts);
  if (seen === undefined || neverRan(event, seen.tool, tools)) {
    return undefined;
  }

  if (runtime.getRoutingBucket("PostToolBatch").length > 0) {
    runtime.batchInputs.set(seen.event.toolCallId, seen.event);
  }

  return seen;
}

// D-PG6-06: the call's duration, taken on entry, so its mark is removed
// whatever the handler does next.
function takeToolFacts(
  runtime: HooksRuntime,
  event: ToolResultEvent,
  now: () => number,
): HookToolFacts {
  const measured = runtime.takeToolDuration(event.toolCallId, now());
  const output = event.toolName === "bash" ? event.structuredContent : undefined;
  const seconds =
    typeof output === "object" && output !== null && "wall_time_seconds" in output
      ? output.wall_time_seconds
      : undefined;
  const hookDurationMs =
    typeof seconds === "number" && Number.isFinite(seconds) && seconds >= 0
      ? Math.round(seconds * 1000)
      : measured;
  return hookDurationMs === undefined ? {} : { hookDurationMs };
}

// Keep input metadata separate from plugin naming and authorization.
function mcpServerFacts(runtime: HooksRuntime, tool: McpToolIdentity): HookToolFacts {
  const hookMcpServer = runtime.configuredMcpServer?.(tool) ?? runtime.mcpServerFor(tool);
  return hookMcpServer === undefined || hookMcpServer === "omit" ? {} : { hookMcpServer };
}

// Each hook receives a pair input and the same native result carriers. Pair
// outcomes are folded in pair order, then routing order, after every run ends.
async function runEditResultPairs(
  runtime: HooksRuntime,
  bucket: readonly RoutingEntry[],
  view: { readonly event: ToolResultEvent; readonly tool: McpToolIdentity },
  pairs: readonly { readonly input: ToolResultEvent["input"] }[],
  ctx: ExtensionContext,
  pi: ExtensionAPI | undefined,
  executor: HookExecutor,
): Promise<FoldedBucket> {
  const event = view.event;
  const hooks = matchingHooks(
    bucket,
    event,
    ctx,
    (entry) => matcherFiresOnToolEvent(entry.matcher, view.tool),
    view.tool,
  );
  const capturedGeneration = runtime.currentGeneration();
  const execute = eventExecutor(executor, runtime, ctx, pi);
  const runs = await Promise.all(
    pairs.map(({ input }, index) => {
      if (capturedGeneration !== runtime.currentGeneration()) {
        return Promise.resolve(undefined);
      }

      const pairEvent: ToolResultEvent = {
        ...event,
        toolCallId: editPairToolUseId(event.toolCallId, index, pairs.length),
        input,
      };
      return runHooks(runtime, hooks, (entry) => execute(entry, pairEvent));
    }),
  );
  if (!runs.every((outcomes): outcomes is BucketOutcome[] => outcomes !== undefined)) {
    return NOOP_FOLD;
  }

  return foldOutcomes(runs.flat());
}

// ──────────────────────────────────────────────────────────────────────────
// Per-Pi-event adapter dispatch (D-60-03)
// ──────────────────────────────────────────────────────────────────────────

/**
 * D-60-03: dispatch the folded HookExecResult to the matching per-Pi-event
 * adapter. The PreCompact adapter reads every hook's own result instead
 * (D-CF5-18), because the fold lets a stop hide a block. Observation events
 * have no Pi-side return slot -- their adapter
 * is invoked for the SessionStart context message and the block/stop
 * debug-log side effect and always returns undefined.
 */
async function adaptForEvent(
  claudeEvent: CompositeDispatchEvent,
  folded: FoldedBucket,
  event: unknown,
  context: HookAdapterContext,
): Promise<ToolCallEventResult | InputEventResult | HookCompaction | undefined> {
  const { result } = folded;
  switch (claudeEvent) {
    case "PreToolUse":
      // D-CF5-11: an ask may wait on the user's answer in the terminal.
      return await adaptToolCallResult(result, event as ToolCallEvent, context);
    case "UserPromptSubmit":
      return adaptInputResult(result, event as InputEvent, context, claudeEvent);
    case "UserPromptExpansion":
      // D-PG6-20: the expansion's context joins the buffer of its line's prompt.
      return adaptInputResult(
        result,
        (event as UserPromptExpansionEvent).input,
        context,
        claudeEvent,
      );
    case "PreCompact": {
      const results = folded.outcomes.map((outcome) => outcome.result);
      return (
        adaptPreCompactResult(results) ??
        compactWithHooks(results, event as SessionBeforeCompactEvent, context)
      );
    }

    case "SessionStart":
      // HKRL-02: the adapter compares each hook's value with what a resumed
      // or forked session holds, so it gets the values and the `source`.
      adaptObservationResultForEvent(result, claudeEvent, context, {
        event: event as ClaudeSessionStartEvent,
        values: contextValues(folded.outcomes),
      });
      context.runtime.sessionOutput.record(
        event as ClaudeSessionStartEvent,
        folded.outcomes.map((outcome) => outcome.result),
        context.pi,
      );
      return undefined;
    case "SessionEnd":
    case "PostCompact":
      adaptObservationResultForEvent(result, claudeEvent, context);
      return undefined;
  }
}

// ──────────────────────────────────────────────────────────────────────────
// Internal: per-event filter dispatch
// ──────────────────────────────────────────────────────────────────────────

/**
 * Type bridge: each non-tool-result Claude event maps to the event shape its
 * composite handler receives, so the factory's closure signature narrows
 * appropriately. SessionStart and SessionEnd receive the Claude-side event
 * the router maps from Pi's reason once (D-CF5-01 / D-CF5-02), so the filter
 * and the translator read one value; UserPromptExpansion receives the
 * synthetic event of its translator (D-PG6-19); the other events receive
 * their Pi event.
 */
export type CompositeEventFor<E extends BucketAEvent> = E extends "SessionStart"
  ? ClaudeSessionStartEvent
  : E extends "SessionEnd"
    ? ClaudeSessionEndEvent
    : E extends "PreCompact"
      ? SessionBeforeCompactEvent
      : E extends "PostCompact"
        ? SessionCompactEvent
        : E extends "UserPromptSubmit"
          ? InputEvent
          : E extends "UserPromptExpansion"
            ? UserPromptExpansionEvent
            : E extends "PreToolUse"
              ? ToolCallEvent
              : never;

/**
 * D-60-03: per-event return type bridge mapping each composite-handler
 * `claudeEvent` to the Pi-side handler return shape its registered
 * closure must produce. PreToolUse -> ToolCallEventResult;
 * UserPromptSubmit and UserPromptExpansion -> InputEventResult; PreCompact ->
 * a cancellation or summary; the other observation events -> undefined (Pi
 * handler return slot is void for those).
 */
export type CompositeReturnFor<E extends BucketAEvent> = E extends "PreToolUse"
  ? ToolCallEventResult | undefined
  : E extends "UserPromptSubmit" | "UserPromptExpansion"
    ? InputEventResult | undefined
    : E extends "PreCompact"
      ? HookCompaction | undefined
      : undefined;

/**
 * The value of `claudeEvent` that its notice label names and a closed-set
 * matcher selects on: the mapped SessionStart `source` and SessionEnd
 * `reason` (D-CF5-01 / D-CF5-02), the PreToolUse tool name as the hooks see
 * it (D-P5-03), and the Claude compaction `trigger` the translators also send
 * (D-CF5-04). UserPromptSubmit has none, because the parser rejects a
 * non-empty matcher on it. UserPromptExpansion has none: its matcher selects
 * on the command name (`matcherFiresOnCommandName`), and Claude Code
 * names its hooks by the event alone.
 */
function matchValue(claudeEvent: CompositeDispatchEvent, event: unknown): string | undefined {
  switch (claudeEvent) {
    case "SessionStart":
      return (event as ClaudeSessionStartEvent).source;
    case "SessionEnd":
      return (event as ClaudeSessionEndEvent).reason;
    case "PreToolUse":
      return (event as ToolCallEvent).toolName;
    case "PreCompact":
      return compactTrigger((event as SessionBeforeCompactEvent).reason);
    case "PostCompact":
      return compactTrigger((event as SessionCompactEvent).reason);
    case "UserPromptSubmit":
    case "UserPromptExpansion":
      return undefined;
  }
}

/**
 * The event the hooks of one dispatch read, and the tool their matchers
 * compare (D-P5-01, D-P5-03): Pi's event and no tool for an event that names
 * none; for a tool event, the event as the hooks see it and its tool.
 */
interface HookEventView {
  readonly matchEvent?: unknown;
  readonly event: unknown;
  readonly tool: McpToolIdentity | undefined;
  /** D-PO5-04: the runs of the hooks for the call, when it can run a hook again. */
  readonly runs?: CallRuns;
  /**
   * D-PO5-04: the arguments that a proxy's call gives the tool. The event holds a
   * copy of them, which the hooks can change.
   */
  readonly given?: Record<string, unknown>;
  /** D-PO5-04: takes the key of each hook that runs for the view of an open call. */
  readonly ran?: Set<string> | undefined;
}

function toolEventMcpLiterals(runtime: HooksRuntime): string[] {
  const events = ["PreToolUse", "PostToolUse", "PostToolUseFailure"] as const;
  return events.flatMap((event) =>
    runtime
      .getRoutingBucket(event)
      .flatMap((entry) => [
        ...(entry.matcher.kind === "tool-set" ? entry.matcher.toolNames : []),
        ...(entry.ifPredicate.kind === "mcp-literal" ? [entry.ifPredicate.toolName] : []),
      ]),
  );
}

/** The key of the server and the tool's own name, as a result of the adapter gives them. */
interface AdapterResultTool {
  readonly server: string;
  readonly tool: string;
}

/**
 * D-PG1-08: successful pi-mcp-adapter results name the server key and tool;
 * failed results name only the server. A successful PostToolUse event can
 * recover the full name; PostToolUseFailure needs a hook literal to do so, or the tool
 * that the call reached (D-PO5-04).
 */
function adapterResultTool(details: unknown): AdapterResultTool | undefined {
  if (
    typeof details !== "object" ||
    details === null ||
    !("server" in details) ||
    !("tool" in details) ||
    typeof details.server !== "string" ||
    typeof details.tool !== "string"
  ) {
    return undefined;
  }

  return { server: details.server, tool: details.tool };
}

/** A tool event as the hooks see it, and its tool. */
interface ToolEventView<T extends ToolCallEvent | ToolResultEvent> extends HookEventView {
  readonly event: T;
  readonly tool: McpToolIdentity;
}

// D-PO5-04: the request before a call, now or for an earlier call of the same Pi tool
// (`reached`), or the call's result (`verified`), gives the tool's own name. Pi's name of
// the tool can fold it, so Claude Code's name stands beside it. A result can come from any
// extension, so its tool counts only when Pi's name can be a name of that tool. A cut name
// of a direct tool gets its full name back (D-PG1-08).
function directToolIdentity(
  runtime: HooksRuntime,
  piName: string,
  tools: HookToolView,
  { reached, verified }: Partial<Pick<ToolResultFacts, "reached" | "verified">>,
): McpToolIdentity {
  const tool = tools.identify(piName);
  const literals = (): readonly string[] => toolEventMcpLiterals(runtime);
  const named = verified ?? reached;
  if (named === undefined || tool.builtinServer !== undefined) {
    return recoverAdapterToolName(tool, literals);
  }

  const { server, tool: ownTool } = named;
  const seen = recoverAdapterToolName(tool, literals, joinedAdapterToolName(server, ownTool));
  const ownName = claudeToolName(claudeServerName(runtime, tools, server), ownTool);
  const isProven = reached !== undefined || tool.memoryServer === server;
  if (!isProven && !asksForReachedTool(tool, named)) {
    return seen;
  }

  const told = { ...seen, reachedServer: server };
  return claudeFormToolName(seen) === ownName ? told : { ...told, ownName };
}

/**
 * D-P5-03 / D-PG1-08: a tool event recovers an adapter name once from
 * verified result details or tool-event hook literals, then derives the name every hook sees.
 * Pi's event itself when the names agree, else a shallow copy that
 * shares Pi's `input` and `content`, so an input rewrite still reaches Pi.
 * Only an `mcp__` name changes, and Pi types such an event as its open-ended
 * custom tool event, whose `toolName` is any string, so the copy keeps the
 * event's type.
 *
 * D-PO5-04: a tool of a server in memory can have a name in Pi that ends with a
 * hash. Its hooks see that end as Pi has it, before and after the call. A hook
 * whose literal has the whole name still runs, because the hash of the
 * literal's tool is compared.
 *
 * HMAT-01: a proven Agent call is seen as `Agent`, in a copy
 * that shares Pi's `input` and `content` and carries the `hookAgentCall` fact:
 * `launch` for a `subagent_launch` call, `single` for a `subagent` call
 * (D-RG4-02).
 */
function directToolView<T extends ToolCallEvent | ToolResultEvent>(
  runtime: HooksRuntime,
  event: T,
  tools: HookToolView,
  equivalent: EquivalentTool | undefined,
  told: Partial<Pick<ToolResultFacts, "reached" | "verified">>,
): ToolEventView<T> {
  const tool = directToolIdentity(runtime, event.toolName, tools, told);
  if (equivalent?.name === AGENT_TOOL_NAME) {
    return {
      event: withToolFacts(
        { ...event, toolName: AGENT_TOOL_NAME },
        { hookAgentCall: event.toolName === SUBAGENT_LAUNCH_TOOL_NAME ? "launch" : "single" },
      ),
      tool: { ...tool, agentCall: true },
    };
  }

  if (equivalent !== undefined) {
    const { name: toolName, ...facts } = equivalent;
    const hookEquivalentCall = { piName: event.toolName, ...facts };
    return {
      event: withToolFacts({ ...event, toolName }, { hookEquivalentCall }),
      tool: { ...tool, equivalent: toolName },
    };
  }

  const toolName = event.toolName.startsWith("mcp__") ? claudeFormToolName(tool) : event.toolName;
  return { event: toolName === event.toolName ? event : { ...event, toolName }, tool };
}

// D-PO5-04: a call that asks a proxy for `proxied`, as a call of that tool with
// the arguments `input`.
function proxiedToolView<T extends ToolCallEvent | ToolResultEvent>(
  event: T,
  proxied: ProxiedTool,
  input: Record<string, unknown>,
): ToolEventView<T> {
  const tool = proxiedIdentity(event.toolName, proxied);
  return { event: { ...event, toolName: claudeFormToolName(tool), input }, tool };
}

// D-CF5-12, MHK-02: whether the event is a call pi-mcp-adapter's proxy makes while
// the adapter is the active implementation. The shape check comes first, so only a
// proxy-shaped call asks for the implementation (D-P5-07).
function isSkippedProxyCall(event: ToolCallEvent | ToolResultEvent, tools: HookToolView): boolean {
  return isMcpProxyCall(event, tools.memoryServers) && tools.proxyRuleApplies();
}

/**
 * The views of a call before it runs, one for each tool that its hooks judge it
 * as. A call that asks a proxy for a tool of a server in memory is a call of that
 * tool, once for each server that it can reach when it names none, and each view has
 * the arguments as the call gives them. The nested call that the adapter can make for
 * it has no view, and so no hook. A nested call of another tool has one, and it gets
 * back the arguments that the hooks changed for a server in memory (D-PO5-04). Any
 * other call of a proxy has no view (D-CF5-12), and it reads no tool.
 */
function toolCallViews(
  runtime: HooksRuntime,
  event: ToolCallEvent,
  tools: HookToolView,
  equivalent: EquivalentTool | undefined,
): readonly ToolEventView<ToolCallEvent>[] {
  const call = runtime.proxiedCall(event.toolCallId);
  if (call !== undefined) {
    const { runs } = call;
    const given = proxiedArguments(event);
    runs?.keepChange(given, given);
    return call.tools.map((proxied) => ({
      ...proxiedToolView(event, proxied, { ...given }),
      ...(runs !== undefined && { runs }),
      given,
    }));
  }

  if (judgedNestedTool(runtime, event, tools) !== undefined || isSkippedProxyCall(event, tools)) {
    return [];
  }

  const around = proxiedCallAround(runtime, event);
  const given = around?.runs?.takeGiven(event.input);
  if (given !== undefined) {
    replaceToolCallInput(event, given);
  }

  // Another tool can be nested here: a script that the proxy runs. Its call is no
  // repetition, so all that its hooks give counts.
  const isSameCall = given !== undefined || (around && asksForTool(around, event.toolName));
  const reached = runtime.openCalls.knownTool(event.toolName);
  const view = directToolView(runtime, event, tools, equivalent, { reached });
  return [isSameCall && around?.runs !== undefined ? { ...view, runs: around.runs } : view];
}

// D-PO5-04: the proxy's call that issued the nested call `event`.
function proxiedCallAround(
  runtime: HooksRuntime,
  { parentToolCallId }: ToolCallEvent,
): ProxiedCall | undefined {
  return parentToolCallId === undefined ? undefined : runtime.proxiedCall(parentToolCallId);
}

// D-PO5-04: the `once` hooks that the runs for the proxy's call around `event` used up.
// They judged that call as one of a server in memory, so they still judge this one.
function usedUpAround(runtime: HooksRuntime, event: ToolCallEvent): readonly RoutingEntry[] {
  return proxiedCallAround(runtime, event)?.runs?.usedUp ?? [];
}

// D-PO5-04: gives the proxy the arguments that the hooks of `view` changed.
function passChangedArguments({ event: seen, runs, given }: HookEventView, event: unknown): void {
  if (runs === undefined || given === undefined) {
    return;
  }

  const { input } = seen as ToolCallEvent;
  if (!isDeepStrictEqual(input, given)) {
    (event as { readonly input: Record<string, unknown> }).input.args = input;
    runs.keepChange(given, input);
  }
}

/** What the dispatch knows of a call when its result comes. */
interface ToolResultFacts {
  /** Whether the call issued a nested call. */
  readonly nested: boolean;
  /** D-PO5-04: whether pi-mcp-adapter asked about the call just before the server got it. */
  readonly asked: boolean;
  readonly equivalent: EquivalentTool | undefined;
  /** D-PO5-04: the tool that the call reached. */
  readonly reached: ReachedToolName | undefined;
  /** The tool that the adapter's result names. */
  readonly verified: AdapterResultTool | undefined;
}

/**
 * The view of a call's result, or `undefined` when no hook runs on it. The hooks of
 * a call that asked a proxy for a tool of a server in memory see the id of that
 * call before and after it, also on the result of its nested call (D-PO5-04).
 */
function toolResultView(
  runtime: HooksRuntime,
  event: ToolResultEvent,
  tools: HookToolView,
  facts: ToolResultFacts,
): ToolEventView<ToolResultEvent> | undefined {
  const { nested, equivalent, reached, verified } = facts;
  const judged = judgedNestedTool(runtime, event, tools);
  if (judged !== undefined) {
    const { parentToolCallId: toolCallId = event.toolCallId } = event;
    const named = namedByResult(judged, event, reached);
    return proxiedToolView({ ...event, toolCallId }, named, event.input);
  }

  const proxied = proxiedResultTool(runtime, event, tools, nested);
  if (proxied !== undefined) {
    const named = namedByResult(proxied, event, reached);
    return proxiedToolView(event, named, proxiedArguments(event));
  }

  return isSkippedProxyCall(event, tools)
    ? insideProxyView(runtime, event, tools, facts)
    : directToolView(runtime, event, tools, equivalent, { reached, verified });
}

// D-PO5-04: the view of the result of a proxy's call that reached a server with an entry
// inside the proxy, as a result of the tool that the adapter names. There is none when a
// nested call followed, whose result has its own view, or when no tool ran. The adapter
// gives `call_failed` also for arguments that it refused itself. It asks nobody about such
// a call, and Claude Code runs no hook for one.
function insideProxyView(
  runtime: HooksRuntime,
  event: ToolResultEvent,
  tools: HookToolView,
  { nested, asked }: Pick<ToolResultFacts, "nested" | "asked">,
): ToolEventView<ToolResultEvent> | undefined {
  const reached = adapterResultTool(event.details);
  const code = resultErrorCode(event);
  const isReached =
    code === undefined || (REACHED_SERVER_CODES.has(code) && (asked || code !== CALL_FAILED_CODE));
  if (nested || reached === undefined || !isReached) {
    return undefined;
  }

  const tool = reachedIdentity(runtime, tools, reached);
  return { event: { ...event, toolName: tool.piName, input: proxiedArguments(event) }, tool };
}

function hookEventViews(
  runtime: HooksRuntime,
  claudeEvent: CompositeDispatchEvent,
  event: unknown,
  tools: HookToolView,
  equivalent: EquivalentTool | undefined,
): readonly HookEventView[] {
  return claudeEvent === "PreToolUse"
    ? toolCallViews(runtime, event as ToolCallEvent, tools, equivalent).map((seen) => ({
        ...seen,
        ran: runtime.openCalls.judgedAs(seen.event.toolCallId, seen.tool),
        event: withToolFacts(seen.event, mcpServerFacts(runtime, seen.tool)),
      }))
    : [{ event, tool: undefined }];
}

/**
 * Per-event filter dispatch: a PreToolUse matcher compares the event's tool,
 * a UserPromptExpansion matcher the command name, every other matcher the
 * closed-set match value. UserPromptSubmit fires unconditionally.
 */
function entryFires(
  claudeEvent: CompositeDispatchEvent,
  entry: RoutingEntry,
  view: HookEventView,
): boolean {
  if (view.tool !== undefined) {
    return matcherFiresOnToolEvent(entry.matcher, view.tool);
  }

  if (isNameRuleEvent(claudeEvent)) {
    return matcherFiresOnCommandName(entry.matcher, matchedName(claudeEvent, view.event));
  }

  switch (MATCHER_RULES[claudeEvent]) {
    case "none":
      return true;
    case "closed-set":
    case "tool":
      return matchValueFires(claudeEvent, entry, view.event);
  }
}

function matchValueFires(
  claudeEvent: CompositeDispatchEvent,
  entry: RoutingEntry,
  event: unknown,
): boolean {
  // A late SessionStart runs only the hooks of the plugins that it names (HOOKLATESS-D1).
  if (
    claudeEvent === "SessionStart" &&
    !sessionStartRunsPlugin(event as ClaudeSessionStartEvent, entry)
  ) {
    return false;
  }

  const value = matchValue(claudeEvent, event);
  return value === undefined || matcherFiresOnClosedSetValue(entry, value);
}

// D-PG6-20: the prompt a block notice ends with, as the hook's stdin `prompt`
// holds it: the typed command of an expansion, the submitted text of a prompt.
function originalPromptOf(claudeEvent: CompositeDispatchEvent, event: unknown): string | undefined {
  if (claudeEvent === "UserPromptExpansion") {
    return expansionPrompt(event as UserPromptExpansionEvent);
  }

  return claudeEvent === "UserPromptSubmit" ? (event as InputEvent).text : undefined;
}

/**
 * D-CF5-14: the label of an event's notices, as Claude Code names its hooks:
 * `PreToolUse:<Claude tool>`, `<Event>:<value>` for a closed-set matcher
 * (`SessionStart:startup`), and `UserPromptSubmit` alone.
 */
function noticeLabel(claudeEvent: CompositeDispatchEvent, event: unknown): string {
  const value = matchValue(claudeEvent, event);
  if (value === undefined) {
    return claudeEvent;
  }

  return claudeEvent === "PreToolUse"
    ? hookEventLabel(claudeEvent, value)
    : hookMatchLabel(claudeEvent, value);
}

/** Interrupt observes a stopped turn. The next prompt need not wait for it. */
export function dispatchInterrupt(
  runtime: HooksRuntime,
  ctx: ExtensionContext,
  pi: ExtensionAPI | undefined,
  executor: HookExecutor | undefined,
  event: InterruptEvent,
): void {
  collectBucketOutcomes(
    runtime,
    runtime.getRoutingBucket("Interrupt"),
    event,
    ctx,
    pi,
    (entry) => matcherFiresOnCommandName(entry.matcher, event.source),
    executor,
  ).catch((error: unknown) => {
    hookDebugLog(`Interrupt hook failed: ${errorMessage(error)}`);
  });
}
