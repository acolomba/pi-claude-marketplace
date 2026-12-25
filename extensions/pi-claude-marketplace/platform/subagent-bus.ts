// platform/subagent-bus.ts
//
// HEVT-07: the extension's reader of pi-subagents' `subagent:async-started`
// channel on Pi's shared event bus. pi-subagents announces there each run it
// starts in a background runner, a workflow child's run included. A child in
// a runner runs its own SubagentStart and SubagentStop, so the parent's
// observer stands aside for a run id that this reader recorded.
//
// pi-subagents is a soft dependency and is never imported: the channel name
// is a string literal here, and only the run id of a payload is kept. At most
// `MAX_RUN_IDS` ids are kept, oldest first out (D-RG4-04). One reader lives
// for one extension load, as `mcp-status.ts` describes for its tracker.
// The handler never throws: Pi's bus prints a handler throw to stderr (IL-2).
//
// D-RG9-01: the bus also keeps the runs that have not ended yet, which
// pi-subagents reports on `subagent:async-complete`, so the idle clock waits
// while one runs and starts when the last one ends. That list also keeps at
// most `MAX_RUN_IDS` ids, oldest first out. A dropped run may still be
// running, so after the first drop the bus reads as running for the rest of
// the load and wakes no idle listener: the limit fails closed, and no idle
// hook runs early.
//
// A run announced with `parentWorkflowRunId` is a workflow's child, and the
// running list keeps it as any other run. A child that its workflow does not
// await outlives the workflow's tool call, and pi-subagents reports the end
// of every child on `subagent:async-complete` under the id of its start. A
// child whose end never arrives holds the list for the rest of the load.
//
// FMRUN-04: the same module is the client of two services pi-subagents offers
// on the bus. A runtime agent registration answers inside the emit, on the
// request object itself. A structured delegation answers with `started`, or
// with a terminal response, inside the handler's synchronous part, which Pi's
// bus runs during the emit; a request that got neither then was not received.
// Every answer is checked against its schema and the request's three ids,
// and an emit that throws ends its call as if nothing had answered (NFR-2).
// pi-subagents reports the child's progress as updates of the delegation,
// also inside its own emit, so a caller can cancel the child before its next
// step (D-RG6-04).
//
// D-RG6-02: a background fork is an RPC `spawn`, which pi-subagents answers
// after its emit returns, on a reply channel named by the request's own id.
// The async id comes from that reply alone, never from the broadcast
// `subagent:async-started`. pi-subagents reports the run's end on
// `subagent:async-complete`, whose `runId` is that async id and whose `agent`
// is the agent of a run of one step (T-06-28).

import Type from "typebox";
import { Compile } from "typebox/compile";

import { hookDebugLog } from "../shared/debug-log.ts";
import { errorMessage } from "../shared/errors.ts";

import type { PiEventBus, PiEventSource } from "./pi-api.ts";

const ASYNC_STARTED_CHANNEL = "subagent:async-started";

const RUNTIME_AGENT_REGISTER_CHANNEL = "pi-subagents:runtime-agent-register:v1";

const DELEGATION_REQUEST_CHANNEL = "prompt-template:subagent:request";

const DELEGATION_STARTED_CHANNEL = "prompt-template:subagent:started";

const DELEGATION_RESPONSE_CHANNEL = "prompt-template:subagent:response";

const DELEGATION_CANCEL_CHANNEL = "prompt-template:subagent:cancel";

const DELEGATION_UPDATE_CHANNEL = "prompt-template:subagent:update";

const RPC_REQUEST_CHANNEL = "subagents:rpc:v1:request";

const RPC_REPLY_CHANNEL_PREFIX = "subagents:rpc:v1:reply:";

const ASYNC_COMPLETE_CHANNEL = "subagent:async-complete";

const NO_BACKGROUND_RUN = "pi-subagents started no background run.";

const MAX_RUN_IDS = 256;

const ASYNC_STARTED_VALIDATOR = Compile(
  Type.Object({
    id: Type.String(),
    toolCallId: Type.Optional(Type.String()),
    workflowKey: Type.Optional(Type.String()),
    parentWorkflowRunId: Type.Optional(Type.String()),
  }),
);

const RUN_END_VALIDATOR = Compile(
  Type.Object({ runId: Type.Optional(Type.Unknown()), id: Type.Optional(Type.Unknown()) }),
);

/** What the parent knows of pi-subagents' background runs. */
export interface SubagentBus {
  /** Whether pi-subagents announced `runId` as a run in a background runner. */
  readonly isBackgroundRun: (runId: string) => boolean;
  /**
   * D-RG9-01: whether a run that pi-subagents announced, a workflow's child
   * included, has not ended yet.
   */
  readonly backgroundRunning: () => boolean;
  /**
   * D-RG9-01: adds a listener that runs each time the last such run ends. The
   * function it returns removes the listener.
   */
  readonly onBackgroundIdle: (listener: () => void) => () => void;
}

// The run id of a payload, or undefined; a throwing getter reads as none.
function runIdOf(payload: unknown): string | undefined {
  try {
    return ASYNC_STARTED_VALIDATOR.Check(payload) ? payload.id : undefined;
  } catch {
    return undefined;
  }
}

// The run id of an end: its `runId` when that is a string, else its `id` when
// that is a string, as pi-subagents reads it; none for any other payload or
// one whose getter throws.
function endedRunIdOf(payload: unknown): string | undefined {
  try {
    if (!RUN_END_VALIDATOR.Check(payload)) {
      return undefined;
    }

    if (typeof payload.runId === "string") {
      return payload.runId;
    }

    return typeof payload.id === "string" ? payload.id : undefined;
  } catch {
    return undefined;
  }
}

// Adds `runId` to `ids` once, keeping at most `MAX_RUN_IDS`, oldest first out.
// Returns whether it dropped an id.
function remember(ids: string[], runId: string | undefined): boolean {
  if (runId === undefined || ids.includes(runId)) {
    return false;
  }

  ids.push(runId);
  return ids.splice(0, ids.length - MAX_RUN_IDS).length > 0;
}

/**
 * Subscribes once to `subagent:async-started`, which records each run id, and
 * once to `subagent:async-complete`, which ends a running one (D-RG9-01).
 */
export function createSubagentBus(events: PiEventSource): SubagentBus {
  const runIds: string[] = [];
  const running: string[] = [];
  const idleListeners = new Set<() => void>();
  let lostRunningRun = false;
  events.on(ASYNC_STARTED_CHANNEL, (payload) => {
    const runId = runIdOf(payload);
    remember(runIds, runId);
    lostRunningRun = remember(running, runId) || lostRunningRun;
  });
  events.on(ASYNC_COMPLETE_CHANNEL, (payload) => {
    const runId = endedRunIdOf(payload);
    const index = runId === undefined ? -1 : running.indexOf(runId);
    if (index === -1) {
      return;
    }

    running.splice(index, 1);
    if (running.length === 0 && !lostRunningRun) {
      for (const listener of idleListeners) {
        try {
          listener();
        } catch (error) {
          hookDebugLog(`background idle listener failed: ${errorMessage(error)}`);
        }
      }
    }
  });
  return {
    isBackgroundRun: (runId) => runIds.includes(runId),
    backgroundRunning: () => lostRunningRun || running.length > 0,
    onBackgroundIdle: (listener) => {
      idleListeners.add(listener);
      return () => {
        idleListeners.delete(listener);
      };
    },
  };
}

/** The answer to a runtime agent registration. */
export type RuntimeAgentRegistration =
  | { readonly kind: "registered"; readonly dispose: () => void }
  | { readonly kind: "refused"; readonly reason: string }
  | { readonly kind: "no-owner" };

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Hook errors can contain the task or a provider reply. Only forks report their details.
function logFailure(subject: string, cause: string, error: unknown, forkId?: string): void {
  if (forkId === undefined) {
    hookDebugLog(`${subject} ${cause}`);
    return;
  }

  hookDebugLog(`${subject} ${forkId} ${cause}: ${errorMessage(error)}`, "fork");
}

// One dispose of pi-subagents' registration, however often it is called.
function onceDispose(dispose: () => void, forkName?: string): () => void {
  let disposed = false;
  return () => {
    if (disposed) {
      return;
    }

    disposed = true;
    try {
      dispose();
    } catch (error) {
      logFailure("runtime agent", "dispose failed", error, forkName);
    }
  };
}

// The registration that pi-subagents left on the request, or no owner when
// it left none or one of another shape; a throwing getter reads as none.
function registrationOf(
  request: { readonly result?: unknown },
  forkName?: string,
): RuntimeAgentRegistration {
  try {
    const { result } = request;
    if (!isRecord(result)) {
      return { kind: "no-owner" };
    }

    const { registration } = result;
    const dispose = isRecord(registration) ? registration.dispose : undefined;
    if (result.ok === true && isRecord(registration) && typeof dispose === "function") {
      const disposeOnce = onceDispose(() => {
        Reflect.apply(dispose, registration, []);
      }, forkName);
      return { kind: "registered", dispose: disposeOnce };
    }

    return result.ok === false && result.error instanceof Error
      ? {
          kind: "refused",
          reason:
            forkName === undefined ? "Runtime agent registration refused." : result.error.message,
        }
      : { kind: "no-owner" };
  } catch {
    return { kind: "no-owner" };
  }
}

/**
 * FMRUN-04: registers `definition` under `name` with the pi-subagents of this
 * Pi process. Its listener writes the answer on the request during the emit.
 */
export function registerRuntimeAgent(
  events: PiEventBus,
  name: string,
  definition: object,
  kind: "text" | "structured" = "text",
): RuntimeAgentRegistration {
  const forkName = kind === "text" ? name : undefined;
  const request: { version: 1; name: string; definition: object; result?: unknown } = {
    version: 1,
    name,
    definition,
  };
  try {
    events.emit(RUNTIME_AGENT_REGISTER_CHANNEL, request);
  } catch (error) {
    const held = registrationOf(request, forkName);
    if (held.kind === "registered") {
      held.dispose();
    }

    logFailure("runtime agent", "not registered", error, forkName);
    return { kind: "no-owner" };
  }

  return registrationOf(request, forkName);
}

// Removes each listener of `unsubscribes` once, however often it runs.
function closerOf(unsubscribes: (() => void)[]): () => void {
  return () => {
    for (const unsubscribe of unsubscribes.splice(0)) {
      try {
        unsubscribe();
      } catch {
        hookDebugLog("delegation unsubscribe failed");
      }
    }
  };
}

/** A text fork or a structured foreground check by a pi-subagents child. */
export type DelegationRequest = {
  readonly requestId: string;
  readonly ownerRunId: string;
  readonly nodeId: string;
  readonly agent: string;
  readonly task: string;
  readonly cwd: string;
} & (
  | { readonly kind?: "text"; readonly thinking?: string }
  | {
      readonly kind: "structured";
      readonly model: string;
      readonly timeoutMs: number;
      readonly schema: object;
    }
);

const DELEGATION_STATUSES = [
  "completed",
  "failed",
  "timed_out",
  "cancelled",
  "interrupted",
  "tool_budget_exhausted",
  "structured_output_failed",
  "acceptance_failed",
  "invalid_request",
  "unavailable_context",
  "duplicate_node",
] as const;

/** The end of a delegation that pi-subagents reported. */
export interface DelegationResponse {
  readonly status: (typeof DELEGATION_STATUSES)[number];
  /** The child's text result, or `""` when the response holds none. */
  readonly text: string;
  readonly error: string | undefined;
  /** The run that pi-subagents gave the child, when the response names one. */
  readonly runId: string | undefined;
  /** Only structured checks expose the inner result, effective model and terminal report. */
  readonly value?: unknown;
  readonly model?: string | undefined;
  readonly usage?:
    | {
        readonly input: number;
        readonly output: number;
        readonly cacheRead: number;
        readonly cacheWrite: number;
        readonly cost: number;
        readonly turns: number;
        readonly toolCalls: number;
        readonly durationMs: number;
      }
    | undefined;
}

/** A delegation pi-subagents did not receive, or one it answered. */
export type Delegation =
  | { readonly kind: "unanswered" }
  | {
      readonly kind: "answered";
      readonly response: Promise<DelegationResponse>;
      readonly cancel: () => void;
      readonly close: () => void;
    };

const DELEGATION_IDS = {
  requestId: Type.String(),
  ownerRunId: Type.String(),
  nodeId: Type.String(),
};

const STARTED_VALIDATOR = Compile(Type.Object(DELEGATION_IDS));

const TERMINAL_FIELDS = {
  ...DELEGATION_IDS,
  status: Type.Union(DELEGATION_STATUSES.map((status) => Type.Literal(status))),
};

const TERMINAL_VALIDATOR = Compile(Type.Object(TERMINAL_FIELDS));
const COUNT = Type.Integer({ minimum: 0, maximum: Number.MAX_SAFE_INTEGER });
const USAGE_VALIDATOR = Compile(
  Type.Object({
    input: COUNT,
    output: COUNT,
    cacheRead: COUNT,
    cacheWrite: COUNT,
    cost: Type.Number({ minimum: 0, maximum: Number.MAX_VALUE }),
    turns: COUNT,
    toolCalls: COUNT,
    durationMs: COUNT,
  }),
);

const RESPONSE_VALIDATOR = Compile(
  Type.Object({
    ...TERMINAL_FIELDS,
    error: Type.Optional(Type.String()),
    result: Type.Optional(
      Type.Union([
        Type.Object({ kind: Type.Literal("text"), text: Type.String() }),
        Type.Object({ kind: Type.Literal("structured") }),
      ]),
    ),
  }),
);

const UPDATE_VALIDATOR = Compile(
  Type.Object({
    ...DELEGATION_IDS,
    toolCount: Type.Optional(Type.Number()),
    currentTool: Type.Optional(Type.String()),
    recentOutput: Type.Optional(Type.String()),
    tokens: Type.Optional(Type.Number()),
  }),
);

/** The progress of a delegated child that pi-subagents reported. */
export interface DelegationUpdate {
  /** For structured checks an activity marker replaces tool names and output. */
  readonly hasOutput?: boolean;
  readonly toolCount: number | undefined;
  readonly currentTool: string | undefined;
  readonly recentOutput: string | undefined;
  readonly tokens: number | undefined;
}

/** Called inside pi-subagents' emit of each update; `cancel` cancels the child. */
export type DelegationUpdateListener = (update: DelegationUpdate, cancel: () => void) => void;

type DelegationIds = Pick<DelegationRequest, "requestId" | "ownerRunId" | "nodeId">;

function sameIds(payload: DelegationIds, request: DelegationIds): boolean {
  return (
    payload.requestId === request.requestId &&
    payload.ownerRunId === request.ownerRunId &&
    payload.nodeId === request.nodeId
  );
}

// Whether `payload` is a `started` event of the request; a throwing getter reads as no.
function isStartedOf(payload: unknown, ids: DelegationIds): boolean {
  try {
    return STARTED_VALIDATOR.Check(payload) && sameIds(payload, ids);
  } catch {
    return false;
  }
}

// The response's `runId`, which the schema leaves out, so a value of another
// type leaves the response as it is.
function runIdField(payload: object): string | undefined {
  const { runId } = payload as { readonly runId?: unknown };
  return typeof runId === "string" ? runId : undefined;
}

// Check a snapshot so that a getter cannot change a count after validation.
function terminalUsage(payload: Record<string, unknown>): DelegationResponse["usage"] {
  try {
    const { usage } = payload;
    if (!isRecord(usage)) {
      return undefined;
    }

    const { input, output, cacheRead, cacheWrite, cost, turns, toolCalls, durationMs } = usage;
    const report = { input, output, cacheRead, cacheWrite, cost, turns, toolCalls, durationMs };
    return USAGE_VALIDATOR.Check(report) ? report : undefined;
  } catch {
    return undefined;
  }
}

// A malformed answer cannot erase usage for a check that already ran.
function structuredValue(payload: Record<string, unknown>): unknown {
  try {
    const { result } = payload;
    return isRecord(result) && result.kind === "structured" ? result.value : undefined;
  } catch {
    return undefined;
  }
}

function structuredResponse(payload: unknown, ids: DelegationIds): DelegationResponse | undefined {
  if (!TERMINAL_VALIDATOR.Check(payload) || !sameIds(payload, ids)) {
    return undefined;
  }

  const { model } = payload as { readonly model?: unknown };
  return {
    status: payload.status,
    text: "",
    error: undefined,
    runId: runIdField(payload),
    model: typeof model === "string" ? model : undefined,
    usage: terminalUsage(payload),
    value: structuredValue(payload),
  };
}

// The response that `payload` gives the request, or undefined for another
// request's, a malformed one, or one whose getter throws.
function responseOf(
  payload: unknown,
  ids: DelegationIds,
  structured: boolean,
): DelegationResponse | undefined {
  try {
    if (structured) {
      return structuredResponse(payload, ids);
    }

    if (!RESPONSE_VALIDATOR.Check(payload) || !sameIds(payload, ids)) {
      return undefined;
    }

    return {
      status: payload.status,
      text: payload.result?.kind === "text" ? payload.result.text : "",
      error: payload.error,
      runId: runIdField(payload),
    };
  } catch {
    return undefined;
  }
}

const MALFORMED_RESPONSE = "pi-subagents sent a response that cannot be read.";

// A text response with the ids of the request and another shape ends it as
// failed, because a waiting fork has no time limit of its own. The peer's text
// is not kept. A structured check has a deadline, and it waits for a response
// that can carry its usage.
function malformedResponseOf(payload: unknown, ids: DelegationIds): DelegationResponse | undefined {
  if (!isStartedOf(payload, ids)) {
    return undefined;
  }

  hookDebugLog(`delegation ${ids.requestId} response malformed`, "fork");
  return { status: "failed", text: "", error: MALFORMED_RESPONSE, runId: undefined };
}

// Read progress fields independently. A malicious output getter cannot mask an overrun.
function progressField(payload: Record<string, unknown>, key: string): unknown {
  try {
    return payload[key];
  } catch {
    return undefined;
  }
}

const COUNT_VALIDATOR = Compile(COUNT);

function structuredUpdate(payload: Record<string, unknown>): DelegationUpdate {
  const toolCount = progressField(payload, "toolCount");
  const tokens = progressField(payload, "tokens");
  const hasOutput = ["currentTool", "recentOutput"].some((key) => {
    const value = progressField(payload, key);
    return typeof value === "string" && value !== "";
  });
  return {
    toolCount: COUNT_VALIDATOR.Check(toolCount) ? toolCount : undefined,
    tokens: COUNT_VALIDATOR.Check(tokens) ? tokens : undefined,
    currentTool: undefined,
    recentOutput: undefined,
    hasOutput,
  };
}

// The update that `payload` gives the request, or undefined for another
// request's, a malformed one, or one whose getter throws.
function updateOf(
  payload: unknown,
  ids: DelegationIds,
  structured: boolean,
): DelegationUpdate | undefined {
  try {
    if (structured) {
      return STARTED_VALIDATOR.Check(payload) && sameIds(payload, ids)
        ? structuredUpdate(payload)
        : undefined;
    }

    if (!UPDATE_VALIDATOR.Check(payload) || !sameIds(payload, ids)) {
      return undefined;
    }

    const { toolCount, currentTool, recentOutput, tokens } = payload;
    return { toolCount, currentTool, recentOutput, tokens };
  } catch {
    return undefined;
  }
}

/**
 * FMRUN-04 / T-06-01: asks pi-subagents to run `request.task` in a fresh
 * child and wait for its result. Only an answer that passes its schema and
 * names the request's three ids counts, and the response settles once. A text
 * response with those ids that fails its schema settles as failed.
 * `onUpdate` gets each update of the request until the response settles.
 * Cancelling or closing a structured check stops listening immediately.
 * The caller ends its own wait if no terminal arrives.
 */
export function delegate(
  events: PiEventBus,
  request: DelegationRequest,
  onUpdate?: DelegationUpdateListener,
): Delegation {
  const ids: DelegationIds = {
    requestId: request.requestId,
    ownerRunId: request.ownerRunId,
    nodeId: request.nodeId,
  };
  const structured = request.kind === "structured";
  const forkId = structured ? undefined : ids.requestId;
  const state = { started: false, settled: false, closed: false, cancelled: false };
  const unsubscribes: (() => void)[] = [];
  const unsubscribe = closerOf(unsubscribes);

  const close = (): void => {
    state.closed = true;
    unsubscribe();
  };

  const cancel = (): void => {
    if (state.cancelled || state.closed) {
      return;
    }

    state.cancelled = true;
    if (structured) {
      close();
    }

    try {
      events.emit(DELEGATION_CANCEL_CHANNEL, { ...ids });
    } catch (error) {
      logFailure("delegation", "cancel failed", error, forkId);
    }
  };

  const response = new Promise<DelegationResponse>((resolve) => {
    try {
      // One at a time, so a failed subscription still removes the earlier ones.
      for (const [channel, listener] of [
        [
          DELEGATION_UPDATE_CHANNEL,
          (payload: unknown): void => {
            const update = updateOf(payload, ids, structured);
            if (update === undefined || state.closed) {
              return;
            }

            try {
              onUpdate?.(update, cancel);
            } catch (error) {
              logFailure("delegation", "update failed", error, forkId);
            }
          },
        ],
        [
          DELEGATION_STARTED_CHANNEL,
          (payload: unknown): void => {
            state.started ||= isStartedOf(payload, ids);
          },
        ],
        [
          DELEGATION_RESPONSE_CHANNEL,
          (payload: unknown): void => {
            const answer =
              responseOf(payload, ids, structured) ??
              (structured ? undefined : malformedResponseOf(payload, ids));
            if (answer === undefined || state.closed) {
              return;
            }

            state.settled = true;
            close();
            resolve(answer);
          },
        ],
      ] as const) {
        unsubscribes.push(events.on(channel, listener));
      }
    } catch (error) {
      logFailure("delegation", "subscription failed", error, forkId);
      close();
    }
  });
  if (state.closed) {
    return { kind: "unanswered" };
  }

  try {
    events.emit(DELEGATION_REQUEST_CHANNEL, {
      ...ids,
      agent: request.agent,
      task: request.task,
      context: "fresh",
      cwd: request.cwd,
      ...(request.kind === "structured"
        ? {
            model: request.model,
            timeoutMs: request.timeoutMs,
            toolBudget: { hard: 50, block: "*" },
            intercomBridge: { mode: "off" },
            result: { kind: "structured", schema: request.schema },
          }
        : {
            ...(request.thinking === undefined ? {} : { thinking: request.thinking }),
            intercomBridge: { mode: "off" },
            result: { kind: "text" },
          }),
    });
  } catch (error) {
    logFailure("delegation", "not sent", error, forkId);
    cancel();
    close();
    return { kind: "unanswered" };
  }

  if (!state.started && !state.settled) {
    cancel();
    close();
    return { kind: "unanswered" };
  }

  return { kind: "answered", response, cancel, close: structured ? cancel : close };
}

/** One background launch of a pi-subagents run of `agent`, with the bindings its child reads. */
export interface SpawnRequest {
  readonly requestId: string;
  readonly agent: string;
  readonly task: string;
  readonly extensionBindings: Readonly<Record<string, unknown>>;
}

/** pi-subagents' answer to a background launch: the run's async id, or the refusal. */
export type SpawnReply =
  | { readonly kind: "launched"; readonly asyncId: string }
  | { readonly kind: "refused"; readonly error: string };

const SPAWN_REPLY_VALIDATOR = Compile(
  Type.Union([
    Type.Object({
      version: Type.Literal(1),
      requestId: Type.String(),
      success: Type.Literal(true),
      data: Type.Object({
        details: Type.Optional(Type.Object({ asyncId: Type.Optional(Type.String()) })),
      }),
    }),
    Type.Object({
      version: Type.Literal(1),
      requestId: Type.String(),
      success: Type.Literal(false),
      error: Type.Object({ message: Type.String() }),
    }),
  ]),
);

// The reply that `payload` gives the request `requestId`, or undefined for
// another request's, a malformed one, or one whose getter throws.
function spawnReplyOf(payload: unknown, requestId: string): SpawnReply | undefined {
  try {
    if (!SPAWN_REPLY_VALIDATOR.Check(payload) || payload.requestId !== requestId) {
      return undefined;
    }

    if (!payload.success) {
      return { kind: "refused", error: payload.error.message };
    }

    const asyncId = payload.data.details?.asyncId ?? "";
    return asyncId === ""
      ? { kind: "refused", error: NO_BACKGROUND_RUN }
      : { kind: "launched", asyncId };
  } catch {
    return undefined;
  }
}

/** A background launch that was asked for: pi-subagents' reply, and the end of the wait for it. */
export interface Spawn {
  readonly reply: Promise<SpawnReply>;
  /**
   * Removes the reply listener, so a reply that never comes holds nothing;
   * `reply` then settles on no later reply. pi-subagents has no cancel of a
   * spawn request, so a run that it launches after the close still runs.
   */
  readonly close: () => void;
}

/**
 * D-RG6-02 / T-06-28: asks pi-subagents for a background run of
 * `request.agent` in a fresh child, with `request.extensionBindings` for that
 * child alone. The first reply that passes its schema and repeats the request
 * id settles it, and an emit that throws settles it as refused with the
 * thrown message (NFR-2). Either end removes the reply listener.
 */
export function spawnBackground(events: PiEventBus, request: SpawnRequest): Spawn {
  const unsubscribes: (() => void)[] = [];
  const close = closerOf(unsubscribes);

  const reply = new Promise<SpawnReply>((resolve) => {
    unsubscribes.push(
      events.on(`${RPC_REPLY_CHANNEL_PREFIX}${request.requestId}`, (payload) => {
        const answer = spawnReplyOf(payload, request.requestId);
        if (answer !== undefined) {
          close();
          resolve(answer);
        }
      }),
    );
    try {
      events.emit(RPC_REQUEST_CHANNEL, {
        version: 1,
        requestId: request.requestId,
        method: "spawn",
        params: {
          agent: request.agent,
          task: request.task,
          async: true,
          context: "fresh",
          extensionBindings: request.extensionBindings,
        },
      });
    } catch (error) {
      hookDebugLog(`spawn ${request.requestId} not sent: ${errorMessage(error)}`, "fork");
      close();
      resolve({ kind: "refused", error: errorMessage(error) });
    }
  });
  return { reply, close };
}

const ASYNC_COMPLETE_VALIDATOR = Compile(
  Type.Object({ runId: Type.String(), agent: Type.String() }),
);

// The run id of a completion of `agent`, or undefined for another agent's, a
// malformed one, or one whose getter throws.
function completedRunOf(payload: unknown, agent: string): string | undefined {
  try {
    return ASYNC_COMPLETE_VALIDATOR.Check(payload) && payload.agent === agent
      ? payload.runId
      : undefined;
  } catch {
    return undefined;
  }
}

/** The end of the background runs of one agent. */
export interface AsyncRunWatch {
  /** Calls `onComplete` once, at the end of the run `asyncId`, also when it came before. */
  readonly follow: (asyncId: string, onComplete: () => void) => void;
  readonly close: () => void;
}

/**
 * D-RG6-02 / T-06-28: subscribes at once to `subagent:async-complete` for the
 * runs of `agent`, so the end of a run that comes before its reply is kept.
 */
export function watchAsyncRun(events: PiEventSource, agent: string): AsyncRunWatch {
  const ended = new Set<string>();
  let followed: { readonly asyncId: string; readonly onComplete: () => void } | undefined;
  const unsubscribe = events.on(ASYNC_COMPLETE_CHANNEL, (payload) => {
    const runId = completedRunOf(payload, agent);
    if (runId !== undefined) {
      ended.add(runId);
      settle();
    }
  });
  // Calls the followed run's end once that run has ended.
  function settle(): void {
    if (followed !== undefined && ended.has(followed.asyncId)) {
      const { onComplete } = followed;
      followed = undefined;
      unsubscribe();
      onComplete();
    }
  }

  return {
    follow: (asyncId, onComplete) => {
      followed = { asyncId, onComplete };
      settle();
    },
    close: () => {
      followed = undefined;
      unsubscribe();
    },
  };
}
