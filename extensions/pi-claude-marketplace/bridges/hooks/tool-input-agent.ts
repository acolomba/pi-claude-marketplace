// D-RG4-03: the `tool_input` of Claude Code's `Agent` call, built from the
// input of a pi-subagents call that starts one child, and the decode of a
// hook's rewrite of it. Only an event that carries the `hookAgentCall` fact
// gets them, so a foreign tool registered as `Agent` keeps its own input.
// D-CPL4-09: a call can name a model of a plugin's agent, which exists only in
// Pi, so a hook reads the value that this model stands for.

import { isDeepStrictEqual } from "node:util";

import { outsideModelName } from "../../domain/agent-model.ts";

import { accepted, toHookToolInput, UNSAFE_KEYS } from "./tool-input.ts";

import type { HookToolFacts } from "./payloads/tool-event-facts.ts";
import type { DecodedToolInput } from "./tool-input.ts";

type Input = Readonly<Record<string, unknown>>;

type AgentCallKind = NonNullable<HookToolFacts["hookAgentCall"]>;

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
    ...(typeof input.model === "string" ? { model: outsideModelName(input.model) } : {}),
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

function optionalOf(value: unknown, type: "boolean" | "string"): boolean {
  return value === undefined || typeof value === type;
}

// A launch may name no agent, so its rewrite may leave `subagent_type` out.
function rewriteValuesValid(candidate: Input, kind: AgentCallKind): boolean {
  return (
    typeof candidate.prompt === "string" &&
    (kind === "launch"
      ? optionalOf(candidate.subagent_type, "string")
      : typeof candidate.subagent_type === "string") &&
    optionalOf(candidate.run_in_background, "boolean") &&
    optionalOf(candidate.model, "string")
  );
}

// The fields of a Claude-form input other than `prompt` and `description`.
function fieldsBesideTask(input: Input): Input {
  return Object.fromEntries(
    Object.entries(input).filter(([key]) => key !== "prompt" && key !== "description"),
  );
}

// HMAT-03, D-RG4-02: the workflow chose the child's agent, so a launch
// rewrite may change only `prompt`, and only when the launch does not resume
// a child, because pi-subagents reads nothing back from a resume.
// `description` is dropped.
function launchRewrite(originalInput: Record<string, unknown>, candidate: Input): DecodedToolInput {
  const others = fieldsBesideTask(toAgentToolInput(originalInput));
  if ("resume" in originalInput || !isDeepStrictEqual(fieldsBesideTask(candidate), others)) {
    return { kind: "ignored", category: "field" };
  }

  return accepted({ ...originalInput, task: candidate.prompt });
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
 * dropped. A `model` equal to the one hooks were given keeps the original one,
 * and a rewrite equal to the input hooks were given keeps the original
 * object (D-RG4-03).
 *
 * HMAT-03: for a `launch` call, the rewrite may change only `prompt`, which
 * replaces only `task`, and only when the launch holds no `resume`. Any
 * other change is ignored as `field`.
 */
export function decodeAgentToolInput(
  originalInput: Record<string, unknown>,
  candidate: unknown,
  kind: NonNullable<HookToolFacts["hookAgentCall"]>,
): DecodedToolInput {
  if (!record(candidate)) {
    return { kind: "ignored", category: "shape" };
  }

  if (Object.keys(candidate).some((key) => UNSAFE_KEYS.has(key) || !REWRITE_KEYS.has(key))) {
    return { kind: "ignored", category: "field" };
  }

  const shown = toAgentToolInput(originalInput);
  if (isDeepStrictEqual(candidate, shown)) {
    return accepted(originalInput);
  }

  if (!rewriteValuesValid(candidate, kind)) {
    return { kind: "ignored", category: "value" };
  }

  if (kind === "launch") {
    return launchRewrite(originalInput, candidate);
  }

  const native: Record<string, unknown> = {
    ...originalInput,
    task: candidate.prompt,
    agent: candidate.subagent_type,
  };
  withOptional(native, "async", candidate.run_in_background);
  if (candidate.model !== shown.model) {
    withOptional(native, "model", candidate.model);
  }

  return accepted(native);
}
