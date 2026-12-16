// D-RG4-03: the `tool_input` of Claude Code's `Agent` call, built from the
// input of a pi-subagents call that starts one child, and the decode of a
// hook's rewrite of it. Only an event that carries the `hookAgentCall` fact
// gets them, so a foreign tool registered as `Agent` keeps its own input.

import { isDeepStrictEqual } from "node:util";

import { accepted, toHookToolInput, UNSAFE_KEYS } from "./tool-input.ts";

import type { HookToolFacts } from "./payloads/tool-event-facts.ts";
import type { DecodedToolInput } from "./tool-input.ts";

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

const REWRITE_KEYS = new Set([
  "prompt",
  "subagent_type",
  "run_in_background",
  "model",
  "description",
]);

function rewriteValuesValid(candidate: Input): boolean {
  return (
    typeof candidate.prompt === "string" &&
    typeof candidate.subagent_type === "string" &&
    (candidate.run_in_background === undefined ||
      typeof candidate.run_in_background === "boolean") &&
    (candidate.model === undefined || typeof candidate.model === "string")
  );
}

function withOptional(native: Record<string, unknown>, key: string, value: unknown): void {
  if (value === undefined) {
    Reflect.deleteProperty(native, key);
  } else {
    native[key] = value;
  }
}

/**
 * Validates a hook's rewrite of an Agent call in Claude Code's form and gives
 * pi-subagents' input: a copy of `originalInput` with `task`, `agent`,
 * `async`, and `model` replaced, an absent `run_in_background` or `model`
 * removing its key, and every other key kept. `description` is accepted and
 * dropped. A rewrite equal to the input hooks were given keeps the original
 * object (D-RG4-03).
 */
export function decodeAgentToolInput(
  originalInput: Record<string, unknown>,
  candidate: unknown,
): DecodedToolInput {
  if (!record(candidate)) {
    return { kind: "ignored", category: "shape" };
  }

  if (Object.keys(candidate).some((key) => UNSAFE_KEYS.has(key) || !REWRITE_KEYS.has(key))) {
    return { kind: "ignored", category: "field" };
  }

  if (isDeepStrictEqual(candidate, toAgentToolInput(originalInput))) {
    return accepted(originalInput);
  }

  if (!rewriteValuesValid(candidate)) {
    return { kind: "ignored", category: "value" };
  }

  const native: Record<string, unknown> = {
    ...originalInput,
    task: candidate.prompt,
    agent: candidate.subagent_type,
  };
  withOptional(native, "async", candidate.run_in_background);
  withOptional(native, "model", candidate.model);
  return accepted(native);
}
