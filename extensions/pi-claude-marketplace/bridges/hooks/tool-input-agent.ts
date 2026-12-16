// D-RG4-03: the `tool_input` of Claude Code's `Agent` call, built from the
// input of a pi-subagents call that starts one child. Only an event that
// carries the `hookAgentCall` fact gets it, so a foreign tool registered as
// `Agent` keeps its own input.

import { toHookToolInput } from "./tool-input.ts";

import type { HookToolFacts } from "./payloads/tool-event-facts.ts";

type Input = Readonly<Record<string, unknown>>;

function record(input: unknown): input is Input {
  return input !== null && typeof input === "object" && !Array.isArray(input);
}

function toAgentToolInput(input: unknown): Record<string, unknown> {
  if (!record(input)) {
    return {};
  }

  return {
    ...(typeof input.task === "string" ? { prompt: input.task } : {}),
    ...(typeof input.agent === "string" ? { subagent_type: input.agent } : {}),
    ...(typeof input.async === "boolean" ? { run_in_background: input.async } : {}),
    ...(typeof input.model === "string" ? { model: input.model } : {}),
  };
}

/**
 * The `tool_input` a tool hook receives: Claude Code's `Agent` input for an
 * event that carries the `hookAgentCall` fact (D-RG4-03), and the input
 * `toHookToolInput` gives for every other event.
 */
export function hookToolInputOf(
  event: { readonly toolName: string; readonly input: unknown } & HookToolFacts,
  cwd: string,
  home: string,
): unknown {
  return event.hookAgentCall === undefined
    ? toHookToolInput(event.toolName, event.input, cwd, home)
    : toAgentToolInput(event.input);
}
