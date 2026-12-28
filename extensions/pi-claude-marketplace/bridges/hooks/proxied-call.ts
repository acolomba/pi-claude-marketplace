// bridges/hooks/proxied-call.ts
//
// The hooks of a call that asks a proxy tool of pi-mcp-adapter for a tool of a
// server in memory (D-PO5-04): the server's own proxy, or the gateway `mcp`. The
// input of both holds the tool's name as `tool` and its arguments as `args`. Where
// the adapter gave the real tool to Pi, it hands the call to Pi as a nested call of
// that tool. Where it did not, the adapter calls the server inside the proxy, and
// the proxy's call is the only one that Pi reports. That is so in a background
// child whose agent grants the whole server, and for the gateway under the
// adapter's setting `freezeDirectTools`. Nothing shows before the call which way
// it takes.
//
// So the `PreToolUse` hooks judge the proxy's call, as a call of the tool that it
// asks for, and a nested call of that tool runs none of them again. A gateway call
// that names no server is judged once for each server in memory that it can reach.
// The hooks after the call run once too: on the result of the nested call, which
// also holds the server's structured content, and else on the proxy's result. A
// nested call of another tool runs its own hooks, so no call reaches a server past
// them.

import {
  isProxiedTool,
  MCP_PROXY_TOOL,
  memoryProxyKey,
  proxiedToolOf,
  readProxiedTools,
} from "../../domain/components/hooks/builtin-mcp-tool-names.ts";
import { proxiedToolIs, spellsPiName } from "../../domain/components/hooks/proxied-tool-names.ts";

import type { ProxiedTool } from "../../domain/components/hooks/proxied-tool-names.ts";
import type { ToolCallEvent, ToolResultEvent } from "../../platform/pi-api.ts";
import type { HookToolView } from "./mcp-tool-view.ts";
import type { ReachedToolName } from "./open-calls.ts";
import type { HooksRuntime, ProxiedCall } from "./runtime.ts";

export type ToolCallOrResult = ToolCallEvent | ToolResultEvent;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// The arguments that the gateway reads from `args`, which can be a JSON text, or
// `undefined` for a value that it refuses.
function gatewayArguments(args: unknown): Record<string, unknown> | undefined {
  if (args === undefined || args === "") {
    return {};
  }

  if (typeof args !== "string") {
    return isRecord(args) ? args : undefined;
  }

  try {
    const parsed: unknown = JSON.parse(args);
    return isRecord(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

// The tools of the servers in memory that a call of the gateway can reach. The
// gateway calls a tool only for an input with a `tool` and with no `action` and no
// `cancelTask`, and it reads an empty `server` as none.
function gatewayTools(input: object, tools: HookToolView): readonly ProxiedTool[] {
  const { tool, server, action, cancelTask, args } = input as Readonly<Record<string, unknown>>;
  if (
    typeof tool !== "string" ||
    tool === "" ||
    action !== undefined ||
    cancelTask !== undefined ||
    gatewayArguments(args) === undefined
  ) {
    return [];
  }

  if (server !== undefined && server !== "") {
    return [...tools.memoryServers]
      .filter((key) => key === server)
      .map((serverKey) => ({ serverKey, spelling: tool }));
  }

  const { keys, certain } = tools.gatewayServers(tool);
  return keys.map((serverKey) => ({
    serverKey,
    spelling: tool,
    ...(!certain && { otherServers: true }),
  }));
}

// The tools that a call of a proxy can ask for, one for each server in memory that
// it can reach.
function proxiedTools(event: ToolCallEvent, tools: HookToolView): readonly ProxiedTool[] {
  if (event.toolName === MCP_PROXY_TOOL) {
    return gatewayTools(event.input, tools);
  }

  const proxied = proxiedToolOf(event, tools.memoryServers);
  return proxied === undefined ? [] : [proxied];
}

/**
 * Keeps the tools that `event` can ask a proxy for, so that its nested call can be
 * told, and notes a nested call for the call that issued it. `literals` gives the
 * MCP names of the hooks, by which a cut name of a tool is read back. It runs for
 * every tool call, also when no hook of the event exists, because the hooks after a
 * call are judged by the same rule.
 */
export function recordProxiedCall(
  runtime: HooksRuntime,
  event: ToolCallEvent,
  tools: HookToolView,
  literals: () => readonly string[],
): void {
  if (event.parentToolCallId !== undefined) {
    runtime.recordNestedCall(event.parentToolCallId);
  }

  const proxied = readProxiedTools(proxiedTools(event, tools), literals);
  if (proxied.length > 0) {
    runtime.recordProxiedCall(event.toolCallId, proxied);
  }
}

/**
 * The tool that the call around `event` asked a proxy for, when `event` is its
 * nested call of that tool: the `PreToolUse` hooks ran on the proxy's call.
 */
export function judgedNestedTool(
  runtime: HooksRuntime,
  event: ToolCallOrResult,
  tools: HookToolView,
): ProxiedTool | undefined {
  const { parentToolCallId } = event;
  const call = parentToolCallId === undefined ? undefined : runtime.proxiedCall(parentToolCallId);
  if (call === undefined) {
    return undefined;
  }

  const nested = tools.identify(event.toolName);
  return call.tools.find((proxied) => isProxiedTool(nested, proxied));
}

/**
 * Whether the call `call` of a proxy asks for the tool that Pi has as `toolName`, of
 * any server.
 */
export function asksForTool({ tools }: ProxiedCall, toolName: string): boolean {
  return tools.some(({ spelling }) => spellsPiName(spelling, toolName));
}

/**
 * `proxied` with the tool's own name when the details of the result `event` give it, or
 * else `reached`, the tool that the call reached before. The adapter puts the name
 * there, with each `-` and whole, for a call that reached the server. For a tool that
 * reads a resource it puts the resource's address there, which is no name of the tool.
 */
export function namedByResult(
  proxied: ProxiedTool,
  { details }: ToolResultEvent,
  reached?: ReachedToolName,
): ProxiedTool {
  const { serverKey } = proxied;
  if (
    isRecord(details) &&
    details.server === serverKey &&
    typeof details.tool === "string" &&
    proxiedToolIs(proxied, details.tool)
  ) {
    return { serverKey, spelling: details.tool };
  }

  return reached?.server === serverKey ? { serverKey, spelling: reached.tool } : proxied;
}

// The tool of a server in memory that the details of the gateway's result name. The
// adapter names there the server that the call reached, and the tool by its own name.
function reachedTool(
  { toolName, details }: ToolResultEvent,
  tools: HookToolView,
): ProxiedTool | undefined {
  return toolName === MCP_PROXY_TOOL &&
    isRecord(details) &&
    typeof details.server === "string" &&
    typeof details.tool === "string" &&
    tools.memoryServers.has(details.server)
    ? { serverKey: details.server, spelling: details.tool }
    : undefined;
}

/**
 * The tool whose hooks run on the result of the proxy's call `event`. There is none
 * when a nested call followed (`nested`), because the hooks run on its result. The
 * adapter names the server in each result of a call that reached one, so a call that
 * reached another server in memory than its input shows counts for that one. A call
 * that threw has no such name, so then the tool counts only when the call can reach
 * one server.
 */
export function proxiedResultTool(
  runtime: HooksRuntime,
  event: ToolResultEvent,
  tools: HookToolView,
  nested: boolean,
): ProxiedTool | undefined {
  const call = runtime.proxiedCall(event.toolCallId);
  if (call === undefined) {
    return (
      proxiedToolOf(event, tools.memoryServers) ?? (nested ? undefined : reachedTool(event, tools))
    );
  }

  if (call.nested) {
    return undefined;
  }

  const server = isRecord(event.details) ? event.details.server : undefined;
  if (server === undefined) {
    return call.tools.length === 1 ? call.tools[0] : undefined;
  }

  return call.tools.find(({ serverKey }) => serverKey === server) ?? reachedTool(event, tools);
}

/**
 * The arguments that pi-mcp-adapter gets from the call `event`: those that a proxy
 * reads from `args`, and the whole input of any other tool. It reads them and
 * changes nothing.
 */
export function sentArguments(event: ToolCallEvent, tools: HookToolView): unknown {
  const { args } = event.input as Readonly<Record<string, unknown>>;
  if (event.toolName === MCP_PROXY_TOOL) {
    return gatewayArguments(args);
  }

  return memoryProxyKey(event.toolName, tools.memoryServers) === undefined
    ? event.input
    : (args ?? {});
}

/**
 * The arguments that the call gives the tool, in the object that the proxy reads
 * them from, so a hook's `updatedInput` reaches the server. The object that a JSON
 * text of the gateway spells takes the place of the text. A call without arguments
 * gets an empty object there. So does a call whose arguments another extension
 * replaced with something that is no object: the hooks see what the server gets.
 */
export function proxiedArguments(event: ToolCallOrResult): Record<string, unknown> {
  const input = event.input as Record<string, unknown>;
  const args = event.toolName === MCP_PROXY_TOOL ? gatewayArguments(input.args) : input.args;
  const given = isRecord(args) ? args : {};
  input.args = given;
  return given;
}
