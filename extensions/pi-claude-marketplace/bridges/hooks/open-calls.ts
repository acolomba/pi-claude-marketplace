// bridges/hooks/open-calls.ts
//
// The MCP tool calls of Pi that have not ended, and the hooks that ran before
// each of them (D-PO5-04). Before a call, its hooks judge the tool that the
// call's name or input shows. pi-mcp-adapter says which tool of which server a
// call reaches only just before it asks the server. Its request holds no id of
// Pi's call, so the origin, the server, the tool, and the arguments tell which call it
// is for. With that, a hook that already ran for the call does not run for it
// again. An open call also keeps the tool that it reached, because the result of
// a failed call does not name its tool. The tool of a direct call stays known for the
// later calls of the same Pi tool, whose hooks can then judge it before the call.

import { createHash } from "node:crypto";
import { isDeepStrictEqual } from "node:util";

import { mapPiToClaudeToolName } from "../../domain/components/hook-tool-names.ts";
import {
  asksForReachedTool,
  mayReachTool,
  MCP_PROXY_TOOL,
} from "../../domain/components/hooks/builtin-mcp-tool-names.ts";
import { adapterProxyName } from "../../domain/mcp-implementation.ts";

import type {
  AdapterTool,
  McpToolIdentity,
} from "../../domain/components/hooks/builtin-mcp-tool-names.ts";
import type { ToolCallEvent } from "../../platform/pi-api.ts";

interface OpenCall {
  readonly toolName: string;
  readonly parentToolCallId: string | undefined;
  readonly judged: { readonly tool: McpToolIdentity; readonly ran: Set<string> }[];
  // The tool of this Pi tool that was known when the call began, so its hooks judged it.
  readonly known: ReachedToolName | undefined;
  nested: boolean;
  // Whether the adapter asked about a call that can be this one.
  asked: boolean;
  // The different tools that the adapter named for the call.
  readonly reached: ReachedToolName[];
  // The arguments that the hooks let pass. There is none while the hooks run.
  passed?: { readonly digest: string | undefined };
}

/** The key of a server of pi-mcp-adapter, and the own name of a tool of it. */
export type ReachedToolName = Pick<AdapterTool, "server" | "tool">;

/** A tool that a call reaches. */
export interface ReachedTool extends AdapterTool {
  readonly args: Readonly<Record<string, unknown>>;
  /** Claude Code's name of the tool. */
  readonly claudeName: string;
  /**
   * What the adapter says about who makes the call: `direct` for a direct tool, `proxy`
   * for a proxy tool and for the nested call that it hands its call over to, and
   * `resource` for a tool that reads a resource, whoever calls it.
   */
  readonly origin: string;
}

/** What the open calls show about a call that is about to reach a tool. */
export interface ReachingCall {
  /**
   * The id of the call, and then the ids of the calls that it issued for it. There is
   * none when that is not known.
   */
  readonly toolCallIds: readonly string[];
  /** The keys of the hooks that ran for the call with the arguments that it has now. */
  readonly ran: ReadonlySet<string>;
  /**
   * The keys of the hooks that ran for the call before another extension changed its
   * arguments.
   */
  readonly ranBefore: ReadonlySet<string>;
  /**
   * `new-direct` for a direct call under a Pi name that is not Claude Code's name of the
   * tool, when nothing told its tool before the call. The hooks can judge the next one
   * before it starts. `inside-proxy` for a call that a
   * proxy makes itself.
   */
  readonly caller: "new-direct" | "inside-proxy" | "other";
}

/** The MCP tool calls that have not ended (D-PO5-04). */
export interface OpenCalls {
  /**
   * Keeps `event`, when it can be a call of an MCP tool. pi-mcp-adapter can give a tool
   * a name without `mcp__`, so that is each call but one of Pi's own tools.
   */
  readonly begin: (event: ToolCallEvent) => void;
  /**
   * The keys of the hooks that ran for the call `toolCallId` as a call of
   * `tool`. The dispatch adds them. There are none for a call that is not kept.
   */
  readonly judgedAs: (toolCallId: string, tool: McpToolIdentity) => Set<string> | undefined;
  /**
   * Keeps a digest of the arguments that `sentArguments` gives for the call `toolCallId`,
   * when its hooks let it go on. Only then can the call reach a server, and only then
   * do its hooks count: a hook that still runs can stop it. A handler of another
   * extension can change the arguments later, and no hook has judged the changed ones.
   */
  readonly pass: (toolCallId: string, sentArguments: () => unknown) => void;
  /**
   * What the open calls show about the call that reaches `reached`. `toolsOf` gives the
   * tools that an open call asks for.
   *
   * A call that has the arguments of `reached` and can reach the tool is the one. When
   * there is none, another extension changed the arguments after the hooks, and any call
   * that can reach the tool can be the one.
   *
   * An open call also keeps `reached` when that is certain: its name or its input asks
   * for the tool, and no call that asks for another tool can be the one.
   */
  readonly reach: (
    reached: ReachedTool,
    toolsOf: (toolCallId: string, toolName: string) => readonly McpToolIdentity[],
  ) => ReachingCall;
  /**
   * The tool that the open call `toolCallId` reached. There is none when that is not
   * known for certain.
   */
  readonly reachedBy: (toolCallId: string) => ReachedToolName | undefined;
  /** Whether the adapter asked about a call that can be the open call `toolCallId`. */
  readonly wasAsked: (toolCallId: string) => boolean;
  /**
   * The tool that an earlier call of Pi's tool `toolName` reached for certain. It stays
   * known after the call, also after `clear`.
   */
  readonly knownTool: (toolName: string) => ReachedToolName | undefined;
  /** Drops the call `toolCallId`, and says whether it issued a nested call. */
  readonly end: (toolCallId: string) => boolean;
  readonly clear: () => void;
}

interface AskingCall {
  readonly id: string;
  readonly call: OpenCall;
  readonly tools: readonly McpToolIdentity[];
}

// Whether `call` asks a proxy that reaches tools of `server`, under any name. The
// gateway can reach another server than the one that the text of its call shows.
function asksProxyOf(server: string, { toolName, judged }: OpenCall): boolean {
  return (
    toolName === MCP_PROXY_TOOL ||
    toolName === adapterProxyName(server) ||
    judged.some(({ tool }) => tool.proxied?.serverKey === server)
  );
}

// Whether a call of its origin can be `call`. A nested call of a direct tool has the
// origin of the proxy that handed its call over.
function hasOrigin({ call }: AskingCall, { origin, server }: ReachedTool): boolean {
  switch (origin) {
    case "direct":
      return !asksProxyOf(server, call);
    case "proxy":
      return call.parentToolCallId !== undefined || asksProxyOf(server, call);
    default:
      return true;
  }
}

function isJudgedAs({ call }: AskingCall, reached: AdapterTool): boolean {
  return call.judged.some(({ tool }) => mayReachTool(tool, reached));
}

// The calls among `calls` that can be the one that reaches `reached`: the calls of the
// tool itself, or else the calls that a proxy can have passed on under another name.
function ableCalls(calls: readonly AskingCall[], reached: ReachedTool): readonly AskingCall[] {
  const named = calls.filter((asking) => isJudgedAs(asking, reached));
  return named.length > 0 ? named : calls.filter(({ call }) => asksProxyOf(reached.server, call));
}

// The keys of the hooks that ran for `call` as a call of `reached`.
function hooksOf({ call }: AskingCall, reached: AdapterTool): ReadonlySet<string> {
  return new Set(
    call.judged.filter(({ tool }) => mayReachTool(tool, reached)).flatMap(({ ran }) => [...ran]),
  );
}

// Whether the name or the input of a call asks for the tool `reached`.
function asksFor({ tools }: AskingCall, reached: AdapterTool): boolean {
  return tools.some((tool) => asksForReachedTool(tool, reached));
}

function isDirect({ tools }: AskingCall): boolean {
  return tools.some(({ proxied }) => proxied === undefined);
}

// The calls among `calls` that ask for `reached`. A proxy hands its call over to a
// nested call, and then only the nested one counts.
function lastAsking(calls: readonly AskingCall[], reached: AdapterTool): readonly AskingCall[] {
  const asking = calls.filter((call) => asksFor(call, reached));
  return asking.filter(({ id }) => !asking.some(({ call }) => call.parentToolCallId === id));
}

/**
 * The calls among `calls` that reach `reached` for certain. All of them ask for the same
 * tool, so it does not matter which one the request is for. Pi's name of a tool belongs
 * to one tool, so a direct call decides. The gateway can pass a call on under another
 * name, so one that asks for another tool leaves the call of a proxy uncertain.
 */
function certainlyReaching(
  calls: readonly AskingCall[],
  reached: AdapterTool,
): readonly AskingCall[] {
  const last = lastAsking(calls, reached);
  const direct = last.filter(isDirect);
  const able = direct.length > 0 ? direct : last;
  const isUncertain =
    able.some(({ tools }) => !isDeepStrictEqual(tools, able[0]?.tools)) ||
    (direct.length === 0 &&
      calls.some(
        (other) =>
          !asksFor(other, reached) &&
          other.call.toolName === MCP_PROXY_TOOL &&
          other.tools.some(({ proxied }) => proxied !== undefined),
      ));
  return isUncertain ? [] : able;
}

// A digest of the JSON text of `sent`. It tells equal arguments of any size without a copy
// of them, which another extension could not change. There is none for a value without
// such a text, and then no call counts as one with the same arguments.
function digestOf(sent: unknown): string | undefined {
  try {
    const text = JSON.stringify(sent) as string | undefined;
    return text === undefined ? undefined : createHash("sha256").update(text).digest("base64");
  } catch {
    return undefined;
  }
}

function isSameTool(one: ReachedToolName | undefined, { server, tool }: ReachedToolName): boolean {
  return one?.server === server && one.tool === tool;
}

// The calls among `calls` that reach `reached` for certain. When none of them has its
// arguments (`isExact`), two calls can be the one only when they are direct calls of the
// same Pi tool.
function boundAmong(
  calls: readonly AskingCall[],
  reached: ReachedTool,
  isExact: boolean,
): readonly AskingCall[] {
  const [first, ...others] = lastAsking(calls, reached);
  const isAmbiguous =
    first !== undefined &&
    others.some((other) => !isDirect(other) || other.call.toolName !== first.call.toolName);
  return !isExact && isAmbiguous ? [] : certainlyReaching(calls, reached);
}

// The calls among `passed` that reach `reached` for certain. The ones with its arguments
// (`sent`) decide, when one of them can be the one.
function boundCalls(
  passed: readonly AskingCall[],
  sent: readonly AskingCall[],
  reached: ReachedTool,
): readonly AskingCall[] {
  const isExact = sent.some(
    (asking) => asksFor(asking, reached) || asksProxyOf(reached.server, asking.call),
  );
  return boundAmong(isExact ? sent : passed, reached, isExact);
}

function callerOf(
  able: readonly AskingCall[],
  bound: readonly AskingCall[],
  reached: ReachedTool,
): ReachingCall["caller"] {
  const isNewDirect = (asking: AskingCall): boolean =>
    isDirect(asking) &&
    asking.call.toolName !== reached.claudeName &&
    !isSameTool(asking.call.known, reached);
  if (bound.some(isNewDirect)) {
    return "new-direct";
  }

  const isInside = ({ call }: AskingCall): boolean =>
    asksProxyOf(reached.server, call) && !call.nested;
  return able.length > 0 && able.every(isInside) ? "inside-proxy" : "other";
}

// The hooks that ran for the calls `able`, which can be the one that reaches `reached`. With
// changed arguments, only a hook that ran for each of them ran for the call for certain.
function hooksThatRan(
  able: readonly AskingCall[],
  isExact: boolean,
  reached: AdapterTool,
): Pick<ReachingCall, "ran" | "ranBefore"> {
  const [first = new Set<string>(), ...others] = able.map((asking) => hooksOf(asking, reached));
  return isExact
    ? { ran: new Set([first, ...others].flatMap((keys) => [...keys])), ranBefore: new Set() }
    : {
        ran: new Set(),
        ranBefore: new Set([...first].filter((key) => others.every((keys) => keys.has(key)))),
      };
}

/** Creates the record of the open calls of one hooks runtime. */
export function createOpenCalls(): OpenCalls {
  const calls = new Map<string, OpenCall>();
  const knownTools = new Map<string, ReachedToolName>();
  const keepTool = (bound: readonly AskingCall[], { server, tool }: ReachedTool): void => {
    const reached = { server, tool };
    for (const asking of bound) {
      const { call } = asking;
      if (isDirect(asking)) {
        knownTools.set(call.toolName, reached);
      }

      if (!call.reached.some((known) => isSameTool(known, reached))) {
        call.reached.push(reached);
      }
    }
  };

  return {
    begin({ toolName, toolCallId, parentToolCallId }) {
      const parent = parentToolCallId === undefined ? undefined : calls.get(parentToolCallId);
      if (parent !== undefined) {
        parent.nested = true;
      }

      if (mapPiToClaudeToolName(toolName) === toolName) {
        calls.set(toolCallId, {
          toolName,
          parentToolCallId,
          judged: [],
          known: knownTools.get(toolName),
          nested: false,
          asked: false,
          reached: [],
        });
      }
    },
    judgedAs(toolCallId, tool) {
      const ran = new Set<string>();
      const call = calls.get(toolCallId);
      call?.judged.push({ tool, ran });
      return call === undefined ? undefined : ran;
    },
    pass(toolCallId, sentArguments) {
      const call = calls.get(toolCallId);
      if (call !== undefined) {
        call.passed = { digest: digestOf(sentArguments()) };
      }
    },
    reach(reached, toolsOf) {
      const digest = digestOf(reached.args);
      const passed = [...calls]
        .filter(([, call]) => call.passed !== undefined)
        .map(([id, call]) => ({ id, call, tools: toolsOf(id, call.toolName) }))
        .filter((asking) => hasOrigin(asking, reached));
      const sent = passed.filter(
        ({ call }) => digest !== undefined && call.passed?.digest === digest,
      );
      const bound = boundCalls(passed, sent, reached);
      const exact = ableCalls(sent, reached);
      const able = exact.length > 0 ? exact : ableCalls(passed, reached);
      const shown = {
        ...hooksThatRan(able, exact.length > 0, reached),
        caller: callerOf(able, bound, reached),
      };
      keepTool(bound, reached);
      for (const { call } of able) {
        call.asked = true;
      }

      const last = exact.at(-1) ?? (able.length === 1 ? able[0] : undefined);
      const isOfLast = ({ id, call }: AskingCall): boolean =>
        last !== undefined && (id === last.id || call.parentToolCallId === last.id);
      return { ...shown, toolCallIds: passed.filter(isOfLast).map(({ id }) => id) };
    },
    reachedBy(toolCallId) {
      const [only, second] = calls.get(toolCallId)?.reached ?? [];
      return second === undefined ? only : undefined;
    },
    knownTool(toolName) {
      return knownTools.get(toolName);
    },
    wasAsked(toolCallId) {
      return calls.get(toolCallId)?.asked === true;
    },
    end(toolCallId) {
      const nested = calls.get(toolCallId)?.nested === true;
      calls.delete(toolCallId);
      return nested;
    },
    clear() {
      calls.clear();
    },
  };
}
