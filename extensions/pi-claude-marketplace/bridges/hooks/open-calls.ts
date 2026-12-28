// bridges/hooks/open-calls.ts
//
// The MCP tool calls of Pi that have not ended, and the hooks that ran before
// each of them (D-PO5-04). Before a call, its hooks judge the tool that the
// call's name or input shows. pi-mcp-adapter says which tool of which server a
// call reaches only just before it asks the server. Its request holds no id of
// Pi's call, so the server, the tool, and the arguments tell which call it is
// for. With that, a hook that already ran for the call does not run for it
// again.

import { isDeepStrictEqual } from "node:util";

import {
  isProxiedTool,
  MCP_PROXY_TOOL,
  MCP_TOOL_PREFIX,
} from "../../domain/components/hooks/builtin-mcp-tool-names.ts";
import { proxiedToolIs } from "../../domain/components/hooks/proxied-tool-names.ts";

import type { McpToolIdentity } from "../../domain/components/hooks/builtin-mcp-tool-names.ts";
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
  // The arguments that the hooks let pass. There are none while the hooks run.
  passed?: unknown;
}

type OpenCallEntry = readonly [string, OpenCall];

/** A tool of a server in memory that a call reaches. */
export interface ReachedTool {
  /** The key of the server. */
  readonly server: string;
  /** The tool's own name, as the server gives it. */
  readonly tool: string;
  readonly args: Readonly<Record<string, unknown>>;
}

/** The MCP tool calls that have not ended (D-PO5-04). */
export interface OpenCalls {
  /** Keeps `event`, when it is a call of an MCP tool. */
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

// Whether a call that the hooks judged as `judged` can reach `tool` of `server`.
function canReach(judged: McpToolIdentity, { server, tool }: ReachedTool): boolean {
  return judged.proxied === undefined
    ? isProxiedTool(judged, { serverKey: server, spelling: tool })
    : judged.proxied.serverKey === server && proxiedToolIs(judged.proxied, tool);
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
  const named = sent.filter(([, { judged }]) => judged.some(({ tool }) => canReach(tool, reached)));
  const [id] =
    named.at(-1) ?? sent.filter(([, call]) => asksProxyOf(reached.server, call)).at(-1) ?? [];
  return id;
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
  return {
    begin({ toolName, toolCallId, parentToolCallId }) {
      const parent = parentToolCallId === undefined ? undefined : calls.get(parentToolCallId);
      if (parent !== undefined) {
        parent.nested = true;
      }

      if (toolName === MCP_PROXY_TOOL || toolName.startsWith(MCP_TOOL_PREFIX)) {
        calls.set(toolCallId, { toolName, parentToolCallId, judged: [], nested: false });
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
            judged.filter(({ tool }) => canReach(tool, reached)).flatMap(({ ran }) => [...ran]),
          ),
        ),
      };
    },
  };
}
