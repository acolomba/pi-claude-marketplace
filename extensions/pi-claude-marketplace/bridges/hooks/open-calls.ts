// bridges/hooks/open-calls.ts
//
// The MCP tool calls of Pi that have not ended, and the hooks that ran before
// each of them (D-PO5-04). Before a call, its hooks judge the tool that the
// call's name or input shows. pi-mcp-adapter says which tool of which server a
// call reaches only just before it asks the server. Its request holds no id of
// Pi's call, so the server, the tool, and the arguments tell which call it is
// for. With that, a hook that already ran for the call does not run for it
// again. An open call also keeps the tool that it reached, because the result of
// a failed call does not name its tool. The tool of a direct call stays known for the
// later calls of the same Pi tool, whose hooks can then judge it before the call.

import { isDeepStrictEqual } from "node:util";

import { mapPiToClaudeToolName } from "../../domain/components/hook-tool-names.ts";
import {
  asksForReachedTool,
  mayReachTool,
  MCP_PROXY_TOOL,
} from "../../domain/components/hooks/builtin-mcp-tool-names.ts";

import type {
  AdapterTool,
  McpToolIdentity,
} from "../../domain/components/hooks/builtin-mcp-tool-names.ts";
import type { ToolCallEvent } from "../../platform/pi-api.ts";

// A copy of the arguments of a call takes time for each value in them. A call over one
// of these limits has no copy.
const MAX_COPIED_VALUES = 10_000;
const MAX_COPIED_LEVELS = 256;

interface OpenCall {
  readonly toolName: string;
  readonly parentToolCallId: string | undefined;
  readonly judged: { readonly tool: McpToolIdentity; readonly ran: Set<string> }[];
  nested: boolean;
  // The different tools that the adapter named for the call.
  readonly reached: ReachedToolName[];
  // The arguments that the hooks let pass. There are none while the hooks run.
  passed?: unknown;
}

type OpenCallEntry = readonly [string, OpenCall];

/** The key of a server of pi-mcp-adapter, and the own name of a tool of it. */
export type ReachedToolName = Pick<AdapterTool, "server" | "tool">;

/** A tool that a call reaches. */
export interface ReachedTool extends AdapterTool {
  readonly args: Readonly<Record<string, unknown>>;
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
   * Keeps a copy of the arguments that `sentArguments` gives for the call `toolCallId`,
   * when its hooks let it go on. Only then can the call reach a server, and only then
   * do its hooks count: a hook that still runs can stop it. A handler of another
   * extension can change the arguments later, and no hook has judged the changed ones.
   */
  readonly pass: (toolCallId: string, sentArguments: () => unknown) => void;
  /**
   * Keeps `reached` with the open call that reaches it. `toolsOf` gives the tools that
   * an open call asks for. A call keeps the tool only when its name or its input asks
   * for that tool and no call that asks for another tool can be the one that reaches it.
   * When no open call has the arguments of `reached`, another extension changed them
   * after the hooks, or they have no copy. Then only the one open call that asks for the
   * tool can keep it.
   */
  readonly keepReached: (
    reached: ReachedTool,
    toolsOf: (toolCallId: string, toolName: string) => readonly McpToolIdentity[],
  ) => void;
  /**
   * The tool that the open call `toolCallId` reached. There is none when that is not
   * known for certain.
   */
  readonly reachedBy: (toolCallId: string) => ReachedToolName | undefined;
  /**
   * The tool that an earlier call of Pi's tool `toolName` reached for certain. It stays
   * known after the call, also after `clear`.
   */
  readonly knownTool: (toolName: string) => ReachedToolName | undefined;
  /** Whether a direct call reached the tool `reached` for certain. */
  readonly knows: (reached: ReachedToolName) => boolean;
  /** Drops the call `toolCallId`, and says whether it issued a nested call. */
  readonly end: (toolCallId: string) => boolean;
  readonly clear: () => void;
  /**
   * The keys of the hooks that ran for the open calls that can be the one that
   * reaches `reached`. `toolCallIds` holds the id of the last such call, and then
   * the ids of the calls that it issued for it.
   */
  readonly reaching: (reached: ReachedTool) => {
    readonly toolCallIds: readonly string[];
    readonly ran: ReadonlySet<string>;
  };
}

// Whether `call` asks a proxy that reaches tools of `server`, under any name. The
// gateway can reach another server than the one that the text of its call shows.
function asksProxyOf(server: string, { toolName, judged }: OpenCall): boolean {
  return (
    toolName === MCP_PROXY_TOOL || judged.some(({ tool }) => tool.proxied?.serverKey === server)
  );
}

// The last of the calls `sent` that can be the one that reaches `reached`: a call of the
// tool itself, or else a call that a proxy can have passed on under another name.
function lastReaching(sent: readonly OpenCallEntry[], reached: ReachedTool): string | undefined {
  const named = sent.filter(([, { judged }]) =>
    judged.some(({ tool }) => mayReachTool(tool, reached)),
  );
  const [id] =
    named.at(-1) ?? sent.filter(([, call]) => asksProxyOf(reached.server, call)).at(-1) ?? [];
  return id;
}

interface AskingCall {
  readonly id: string;
  readonly call: OpenCall;
  readonly tools: readonly McpToolIdentity[];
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

// A copy of the JSON value `value`, which shares its texts. A copy that goes over a
// limit leaves `room.values` below 0.
function copyWithin(value: unknown, room: { values: number }, levels: number): unknown {
  if (typeof value !== "object" || value === null || room.values < 0) {
    return value;
  }

  const entries = Object.entries(value);
  room.values = levels === 0 ? -1 : room.values - entries.length;
  if (room.values < 0) {
    return undefined;
  }

  const copies = entries.map(
    ([key, member]) => [key, copyWithin(member, room, levels - 1)] as const,
  );
  return Array.isArray(value) ? copies.map(([, copy]) => copy) : Object.fromEntries(copies);
}

function copiedArguments(sent: unknown): unknown {
  const room = { values: MAX_COPIED_VALUES };
  const copy = copyWithin(sent, room, MAX_COPIED_LEVELS);
  return room.values < 0 ? undefined : copy;
}

/** Creates the record of the open calls of one hooks runtime. */
export function createOpenCalls(): OpenCalls {
  const calls = new Map<string, OpenCall>();
  const knownTools = new Map<string, ReachedToolName>();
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
          nested: false,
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
        call.passed = copiedArguments(sentArguments());
      }
    },
    keepReached(target, toolsOf) {
      const { server, tool, args } = target;
      const sent = [...calls].filter(([, { passed }]) => isDeepStrictEqual(passed, args));
      const asked = (sent.length > 0 ? sent : [...calls]).map(([id, call]) => ({
        id,
        call,
        tools: toolsOf(id, call.toolName),
      }));
      if (sent.length === 0 && lastAsking(asked, target).length > 1) {
        return;
      }

      for (const asking of certainlyReaching(asked, target)) {
        const { call } = asking;
        if (isDirect(asking)) {
          knownTools.set(call.toolName, { server, tool });
        }

        if (!call.reached.some((known) => known.server === server && known.tool === tool)) {
          call.reached.push({ server, tool });
        }
      }
    },
    reachedBy(toolCallId) {
      const [only, second] = calls.get(toolCallId)?.reached ?? [];
      return second === undefined ? only : undefined;
    },
    knownTool(toolName) {
      return knownTools.get(toolName);
    },
    knows({ server, tool }) {
      return [...knownTools.values()].some(
        (known) => known.server === server && known.tool === tool,
      );
    },
    end(toolCallId) {
      const nested = calls.get(toolCallId)?.nested === true;
      calls.delete(toolCallId);
      return nested;
    },
    clear() {
      calls.clear();
    },
    reaching(reached) {
      const sent = [...calls].filter(([, { passed }]) => isDeepStrictEqual(passed, reached.args));
      const last = lastReaching(sent, reached);
      const ofCall = ([id, { parentToolCallId }]: OpenCallEntry): boolean =>
        last !== undefined && (id === last || parentToolCallId === last);
      return {
        toolCallIds: sent.filter(ofCall).map(([id]) => id),
        ran: new Set(
          sent.flatMap(([, { judged }]) =>
            judged.filter(({ tool }) => mayReachTool(tool, reached)).flatMap(({ ran }) => [...ran]),
          ),
        ),
      };
    },
  };
}
