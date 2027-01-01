import { isDeepStrictEqual } from "node:util";

import { accepted, UNSAFE_KEYS } from "./tool-input.ts";

import type { HookToolFacts } from "./payloads/tool-event-facts.ts";
import type { DecodedToolInput } from "./tool-input.ts";

type Input = Record<string, unknown>;

interface Field {
  readonly key: string;
  readonly piKey?: string;
  readonly valid: (value: unknown) => boolean;
  readonly show?: (value: unknown) => unknown;
  readonly restore?: (value: unknown) => unknown;
}

function text(value: unknown): boolean {
  return typeof value === "string" && value.trim() !== "";
}

function record(value: unknown): value is Input {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function optionalLimit(value: unknown): boolean {
  return (
    value === undefined || (typeof value === "number" && Number.isSafeInteger(value) && value > 0)
  );
}

function stopFields(ids: unknown): readonly Field[] {
  if (Array.isArray(ids) && ids.length === 1) {
    return [
      {
        key: "task_id",
        piKey: "ids",
        valid: text,
        show: (): unknown => ids[0],
        restore: (id) => [id],
      },
    ];
  }

  return [
    {
      key: "ids",
      valid: (targets) => Array.isArray(targets) && targets.length > 0 && targets.every(text),
    },
  ];
}

function fields(
  input: Input,
  call: NonNullable<HookToolFacts["hookEquivalentCall"]>,
): readonly Field[] {
  switch (call.piName) {
    case "run_plugin_command":
      return [
        {
          key: "skill",
          piKey: "command",
          valid: text,
          show: (command) =>
            typeof command === "string" ? command.trim().replace(/^\//, "") : command,
        },
        { key: "args", valid: (args) => args === undefined || typeof args === "string" },
      ];
    case "read":
      // Only the dispatcher can prove which skill owns this file.
      return [
        {
          key: "skill",
          piKey: "path",
          valid: (skill) => skill === call.skillName,
          show: () => call.skillName,
          restore: () => input.path,
        },
        { key: "limit", valid: optionalLimit },
        { key: "offset", valid: optionalLimit },
      ];
    case "subagent_stop":
      return stopFields(input.ids);
    case "subagent_resume":
    case "subagent_steer":
      return [
        { key: "to", piKey: "id", valid: text },
        { key: "message", valid: text },
      ];
    case "tool_search":
      return [
        { key: "query", valid: text },
        { key: "max_results", piKey: "limit", valid: optionalLimit },
      ];
    case "list_mcp_resources":
      // A cursor belongs to the server that issued it.
      return [
        {
          key: "server",
          valid: (server) =>
            input.cursor === undefined
              ? server === undefined || text(server)
              : server === input.server,
        },
      ];
    case "read_mcp_resource":
      return [
        { key: "server", valid: text },
        { key: "uri", valid: text },
      ];
    case "workflow":
      return [
        { key: "name", valid: (name) => name === undefined || text(name) },
        { key: "script", valid: (script) => script === undefined || text(script) },
        { key: "args", valid: (args) => args === undefined || record(args) },
        { key: "resumeFromRunId", valid: (id) => id === undefined || text(id) },
      ];
    default:
      return [];
  }
}

/** Gives hooks Claude's field names for a verified call and keeps Pi's extra fields. */
export function toEquivalentToolInput(
  input: Record<string, unknown>,
  call: NonNullable<HookToolFacts["hookEquivalentCall"]>,
): Record<string, unknown> {
  const shown = { ...input };
  for (const { key, piKey, show } of fields(input, call)) {
    if (piKey !== undefined && Object.hasOwn(input, piKey)) {
      Reflect.deleteProperty(shown, piKey);
      shown[key] = show === undefined ? input[piKey] : show(input[piKey]);
    }
  }

  return shown;
}

function validWorkflow(input: Input): boolean {
  if (input.name !== undefined) {
    return (
      input.script === undefined &&
      input.resumeFromRunId === undefined &&
      input.resumeMode === undefined
    );
  }

  return (
    input.script !== undefined &&
    (input.resumeMode === undefined || input.resumeFromRunId !== undefined)
  );
}

function allowedFields(candidate: Input, shown: Input, supported: readonly Field[]): boolean {
  return Object.keys(candidate).every(
    (key) =>
      !UNSAFE_KEYS.has(key) &&
      (supported.some((field) => field.key === key) ||
        (Object.hasOwn(shown, key) && isDeepStrictEqual(shown[key], candidate[key]))),
  );
}

/** Applies a complete rewrite of the shared fields. Pi-only fields survive omissions. */
export function decodeEquivalentToolInput(
  original: Record<string, unknown>,
  candidate: unknown,
  call: NonNullable<HookToolFacts["hookEquivalentCall"]>,
): DecodedToolInput {
  if (!record(candidate)) {
    return { kind: "ignored", category: "shape" };
  }

  const shown = toEquivalentToolInput(original, call);
  const supported = fields(original, call);
  if (!allowedFields(candidate, shown, supported)) {
    return { kind: "ignored", category: "field" };
  }

  if (isDeepStrictEqual(candidate, shown)) {
    return accepted(original);
  }

  const native = { ...original };
  for (const { key, piKey = key, valid, restore } of supported) {
    const value = candidate[key];
    if (!valid(value)) {
      return { kind: "ignored", category: "value" };
    }

    if (value === undefined) {
      Reflect.deleteProperty(native, piKey);
    } else {
      native[piKey] = restore === undefined ? value : restore(value);
    }
  }

  if (call.piName === "workflow" && !validWorkflow(native)) {
    return { kind: "ignored", category: "value" };
  }

  return accepted(native);
}
