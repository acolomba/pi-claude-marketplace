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

interface OpenCall {
  // Read late: a handler of another extension can change the input after this one.
  readonly sentArguments: () => unknown;
  readonly judged: { readonly tool: McpToolIdentity; readonly ran: Set<string> }[];
  nested: boolean;
}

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
  /**
   * Keeps `event`, when it is a call of an MCP tool. `sentArguments` reads the
   * arguments that the adapter gets from it.
   */
  readonly begin: (event: ToolCallEvent, sentArguments: () => unknown) => void;
  /**
   * The keys of the hooks that ran for the call `toolCallId` as a call of
   * `tool`. The dispatch adds them. There are none for a call that is not kept.
   */
  readonly judgedAs: (toolCallId: string, tool: McpToolIdentity) => Set<string> | undefined;
  /** Drops the call `toolCallId`, and says whether it issued a nested call. */
  readonly end: (toolCallId: string) => boolean;
  readonly clear: () => void;
  /**
   * The keys of the hooks that ran for the open calls that can be the one that
   * reaches `reached`, and the id of the last open call with its arguments.
   */
  readonly reaching: (reached: ReachedTool) => {
    readonly toolCallId?: string;
    readonly ran: ReadonlySet<string>;
  };
}

// Whether a call that the hooks judged as `judged` can reach `tool` of `server`.
function canReach(judged: McpToolIdentity, { server, tool }: ReachedTool): boolean {
  return judged.proxied === undefined
    ? isProxiedTool(judged, { serverKey: server, spelling: tool })
    : judged.proxied.serverKey === server && proxiedToolIs(judged.proxied, tool);
}

/** Creates the record of the open calls of one hooks runtime. */
export function createOpenCalls(): OpenCalls {
  const calls = new Map<string, OpenCall>();
  return {
    begin({ toolName, toolCallId, parentToolCallId }, sentArguments) {
      const parent = parentToolCallId === undefined ? undefined : calls.get(parentToolCallId);
      if (parent !== undefined) {
        parent.nested = true;
      }

      if (toolName === MCP_PROXY_TOOL || toolName.startsWith(MCP_TOOL_PREFIX)) {
        calls.set(toolCallId, { sentArguments, judged: [], nested: false });
      }
    },
    judgedAs(toolCallId, tool) {
      const ran = new Set<string>();
      const call = calls.get(toolCallId);
      call?.judged.push({ tool, ran });
      return call === undefined ? undefined : ran;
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
      const sent = [...calls].filter(([, { sentArguments }]) =>
        isDeepStrictEqual(sentArguments(), reached.args),
      );
      const last = sent.at(-1);
      return {
        ...(last !== undefined && { toolCallId: last[0] }),
        ran: new Set(
          sent.flatMap(([, { judged }]) =>
            judged.filter(({ tool }) => canReach(tool, reached)).flatMap(({ ran }) => [...ran]),
          ),
        ),
      };
    },
  };
}
