// D-RG4-03: the `tool_response` of Claude Code's `Agent` call, built from the
// result `details` of a pi-subagents call that starts one child. `details`
// may come from any version of pi-subagents, so each field is read on its
// own, and a field whose source is missing or of another type is left out.
// `prompt` is the call's own `task`: pi-subagents redacts the task of each
// result.

import type { ToolResultEvent } from "../../platform/pi-api.ts";
import type { HookToolFacts } from "./payloads/tool-event-facts.ts";

type Fields = Readonly<Record<string, unknown>>;

function record(value: unknown): value is Fields {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function stringField(fields: Fields, key: string): string | undefined {
  const value = fields[key];
  return typeof value === "string" ? value : undefined;
}

function promptField(event: ToolResultEvent): { readonly prompt?: string } {
  const prompt = record(event.input) ? stringField(event.input, "task") : undefined;
  return prompt === undefined ? {} : { prompt };
}

function firstResult(details: Fields): Fields {
  const results = details.results;
  const first: unknown = Array.isArray(results) ? results[0] : undefined;
  return record(first) ? first : {};
}

function completedResponse(event: ToolResultEvent, details: Fields): Record<string, unknown> {
  const result = firstResult(details);
  const agentType = stringField(result, "agent");
  const text = stringField(result, "finalOutput");
  const resolvedModel = stringField(result, "model");
  return {
    status: "completed",
    ...promptField(event),
    ...(agentType === undefined ? {} : { agentType }),
    ...(text === undefined ? {} : { content: [{ type: "text", text }] }),
    ...(resolvedModel === undefined ? {} : { resolvedModel }),
  };
}

/**
 * The `tool_response` of an event that carries the `hookAgentCall` fact:
 * a background launch when `details.asyncId` is a string, and a completed
 * child otherwise. Every other event gets `undefined`.
 */
export function agentToolResponse(
  event: ToolResultEvent & HookToolFacts,
): Record<string, unknown> | undefined {
  if (event.hookAgentCall === undefined) {
    return undefined;
  }

  const details: Fields = record(event.details) ? event.details : {};
  return typeof details.asyncId === "string"
    ? { isAsync: true, status: "async_launched", ...promptField(event) }
    : completedResponse(event, details);
}
