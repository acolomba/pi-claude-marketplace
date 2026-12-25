/**
 * @fileoverview A Pi event bus with pi-subagents' three services on it, as
 * the fork client sees them (FMRUN-04, D-RG6-02).
 *
 * `emit` records each payload, answers a runtime agent registration on the
 * request object, and answers a delegation request with `started` or a
 * terminal response, each inside the emit, as pi-subagents does on Pi's bus.
 * It answers a background spawn with a launch or a refusal on the request's
 * reply channel, inside the emit after the listeners, or later through
 * `replySpawn`, or never. Then it calls the listeners of the channel, and
 * last it throws when the case configured a throw for that channel. A later
 * answer comes through `respond`, the start of a background run through
 * `started`, its end through `complete`, and a forged, late, or doubled one
 * through `emitRaw`.
 */

import type { PiEventBus } from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

const REGISTER_CHANNEL = "pi-subagents:runtime-agent-register:v1";
const REQUEST_CHANNEL = "prompt-template:subagent:request";
const STARTED_CHANNEL = "prompt-template:subagent:started";
const RESPONSE_CHANNEL = "prompt-template:subagent:response";
const SPAWN_CHANNEL = "subagents:rpc:v1:request";
const SPAWN_REPLY_PREFIX = "subagents:rpc:v1:reply:";
const STARTED_RUN_CHANNEL = "subagent:async-started";
const COMPLETE_CHANNEL = "subagent:async-complete";

/** How the fake bus answers. */
export interface SubagentBusFakeOptions {
  /** The registration owner: one that registers, one that refuses, or none. */
  readonly owner?: "registered" | "refused" | "none";
  /** The message of a refusal. */
  readonly refusal?: string;
  /** Whether `dispose` of a registration throws. */
  readonly disposeThrows?: boolean;
  /** The answer to a delegation during its emit. */
  readonly answer?: "started" | "terminal" | "none";
  /** The fields of the terminal response an `answer` of `terminal` sends. */
  readonly terminal?: Readonly<Record<string, unknown>>;
  /** A channel whose emit throws after the fake answered it. */
  readonly throwOn?: string;
  /** The answer to a background spawn: during its emit, through `replySpawn`, or never. */
  readonly spawn?: "launched" | "refused" | "later" | "never";
  /** The async id of a launch; `run-1` by default. */
  readonly asyncId?: string;
  /** The error message of a refused spawn. */
  readonly spawnRefusal?: string;
}

/** One payload emitted on the bus. */
export interface EmittedPayload {
  readonly channel: string;
  readonly data: unknown;
}

/** The fake bus, with what a case reads from it and sends through it. */
export interface SubagentBusFake extends PiEventBus {
  /** Every payload emitted, in order, through `emit` or `emitRaw`. */
  readonly emitted: readonly EmittedPayload[];
  /** How many times a registration's `dispose` ran. */
  readonly disposals: () => number;
  /** The listeners of `channel` now. */
  readonly listenerCount: (channel: string) => number;
  /** Sends a terminal response with the three ids of the request `requestId`. */
  readonly respond: (requestId: string, fields: Readonly<Record<string, unknown>>) => void;
  /** Calls the listeners of `channel` with `data`, as another extension's emit would. */
  readonly emitRaw: (channel: string, data: unknown) => void;
  /** Sends the launch reply of the spawn `requestId`, with the configured async id. */
  readonly replySpawn: (requestId: string) => void;
  /** Sends pi-subagents' announcement of the background run `id`. */
  readonly started: (id: string) => void;
  /** Sends pi-subagents' completion of the background run `runId` of `agent`. */
  readonly complete: (runId: string, agent: string) => void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function idsOf(request: Readonly<Record<string, unknown>>): Record<string, unknown> {
  return {
    requestId: request.requestId,
    ownerRunId: request.ownerRunId,
    nodeId: request.nodeId,
  };
}

/** Creates a fake bus that answers as `options` configure. */
export function createSubagentBusFake(options: SubagentBusFakeOptions = {}): SubagentBusFake {
  const listeners = new Map<string, Set<(data: unknown) => void>>();
  const emitted: EmittedPayload[] = [];
  const requests: Readonly<Record<string, unknown>>[] = [];
  let disposals = 0;

  const emitRaw = (channel: string, data: unknown): void => {
    emitted.push({ channel, data });
    for (const listener of [...(listeners.get(channel) ?? [])]) {
      listener(data);
    }
  };

  const register = (request: Record<string, unknown>): void => {
    if (options.owner === "registered") {
      request.result = {
        ok: true,
        registration: {
          dispose: () => {
            disposals += 1;
            if (options.disposeThrows === true) {
              throw new Error("dispose failed");
            }
          },
        },
      };
    } else if (options.owner === "refused") {
      request.result = { ok: false, error: new Error(options.refusal ?? "refused") };
    }
  };

  const spawns: Readonly<Record<string, unknown>>[] = [];

  const launchReply = (requestId: unknown): Record<string, unknown> => ({
    version: 1,
    requestId,
    method: "spawn",
    success: true,
    data: { text: "Async: started", details: { asyncId: options.asyncId ?? "run-1" } },
  });

  const spawn = (request: Readonly<Record<string, unknown>>): void => {
    spawns.push(request);
    const channel = `${SPAWN_REPLY_PREFIX}${String(request.requestId)}`;
    if (options.spawn === "launched") {
      emitRaw(channel, launchReply(request.requestId));
    } else if (options.spawn === "refused") {
      emitRaw(channel, {
        version: 1,
        requestId: request.requestId,
        method: "spawn",
        success: false,
        error: { code: "execution_failed", message: options.spawnRefusal ?? "refused" },
      });
    }
  };

  const answer = (request: Readonly<Record<string, unknown>>): void => {
    requests.push(request);
    if (options.answer === "started") {
      emitRaw(STARTED_CHANNEL, idsOf(request));
    } else if (options.answer === "terminal") {
      emitRaw(RESPONSE_CHANNEL, { ...idsOf(request), ...options.terminal });
    }
  };

  return {
    emitted,
    disposals: () => disposals,
    listenerCount: (channel) => listeners.get(channel)?.size ?? 0,
    on: (channel, handler) => {
      const set = listeners.get(channel) ?? new Set();
      listeners.set(channel, set);
      set.add(handler);
      return () => {
        set.delete(handler);
      };
    },
    emit: (channel, data) => {
      if (channel === REGISTER_CHANNEL && isRecord(data)) {
        register(data);
      }

      emitRaw(channel, data);
      if (channel === REQUEST_CHANNEL && isRecord(data)) {
        answer(data);
      }

      if (channel === SPAWN_CHANNEL && isRecord(data)) {
        spawn(data);
      }

      if (options.throwOn === channel) {
        throw new Error(`emit on ${channel} failed`);
      }
    },
    respond: (requestId, fields) => {
      const request = requests.find((candidate) => candidate.requestId === requestId);
      if (request === undefined) {
        throw new Error(`no request ${requestId} was emitted`);
      }

      emitRaw(RESPONSE_CHANNEL, { ...idsOf(request), ...fields });
    },
    emitRaw,
    replySpawn: (requestId) => {
      if (!spawns.some((candidate) => candidate.requestId === requestId)) {
        throw new Error(`no spawn ${requestId} was emitted`);
      }

      emitRaw(`${SPAWN_REPLY_PREFIX}${requestId}`, launchReply(requestId));
    },
    started(id) {
      emitRaw(STARTED_RUN_CHANNEL, { id });
    },
    complete: (runId, agent) => {
      emitRaw(COMPLETE_CHANNEL, { id: runId, runId, agent, state: "complete" });
    },
  };
}
