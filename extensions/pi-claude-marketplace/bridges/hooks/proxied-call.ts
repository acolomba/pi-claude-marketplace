// bridges/hooks/proxied-call.ts
//
// The hooks of a call that asks a server's own proxy tool for one of its tools
// (D-PO5-04). A server that this extension registered in memory with
// pi-mcp-adapter has such a proxy, whose input holds the tool's name as `tool`
// and its arguments as `args`. Where the adapter's registry of deferred tools is
// live, the adapter hands the call to Pi as a nested call of the real tool. Where
// it is not, as in a background child whose agent grants the whole server, the
// adapter calls the server inside the proxy, and the proxy's call is the only one
// that Pi reports. Nothing shows before the call which way it takes.
//
// So the hooks judge the proxy's call, as a call of the tool that it asks for, and
// a nested call of that tool runs no hook again. A nested call of another tool
// runs its hooks, so no call reaches a server past them.

import {
  isProxiedTool,
  proxiedToolOf,
} from "../../domain/components/hooks/builtin-mcp-tool-names.ts";

import type { ToolCallEvent, ToolResultEvent } from "../../platform/pi-api.ts";
import type { HookToolView } from "./mcp-tool-view.ts";
import type { HooksRuntime } from "./runtime.ts";

export type ToolCallOrResult = ToolCallEvent | ToolResultEvent;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Keeps the tool that `event` asks a server's own proxy for, so that its nested
 * call can be told. It runs for every tool call, also when no hook of the event
 * exists, because the hooks after a call are judged by the same rule.
 */
export function recordProxiedCall(
  runtime: HooksRuntime,
  event: ToolCallEvent,
  tools: HookToolView,
): void {
  const proxied = proxiedToolOf(event, tools.memoryServers);
  if (proxied !== undefined) {
    runtime.recordProxiedCall(event.toolCallId, proxied);
  }
}

/** Whether `event` is the nested call of a tool whose hooks ran on the proxy's call. */
export function isJudgedNestedCall(
  runtime: HooksRuntime,
  event: ToolCallOrResult,
  tools: HookToolView,
): boolean {
  const { parentToolCallId } = event;
  const proxied =
    parentToolCallId === undefined ? undefined : runtime.proxiedCall(parentToolCallId);
  return proxied !== undefined && isProxiedTool(tools.identify(event.toolName), proxied);
}

/**
 * The arguments that the call gives the tool, in the object that the proxy reads
 * them from, so a hook's `updatedInput` reaches the server. A call without
 * arguments gets an empty object there. So does a call whose arguments another
 * extension replaced with something that is no object: the hooks see what the
 * server gets.
 */
export function proxiedArguments(event: ToolCallOrResult): Record<string, unknown> {
  const input = event.input as Record<string, unknown>;
  if (isRecord(input.args)) {
    return input.args;
  }

  const empty = {};
  input.args = empty;
  return empty;
}
