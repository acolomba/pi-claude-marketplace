import Type from "typebox";
import { Compile } from "typebox/compile";

export interface HookHandlerEntry {
  type: string;
  command?: string;
  readonly if?: string;
  shell?: unknown;
  args?: unknown;
  timeout?: unknown;
  asyncRewake?: unknown;
  rewakeMessage?: unknown;
  rewakeSummary?: unknown;
  // D-CF5-17: Claude Code honors `once` only for hooks in skill frontmatter,
  // so a plugin hook keeps the field and the bridge ignores it.
  once?: unknown;
  // D-CF5-18: dispatch reads `onFailure` to turn a failed command hook into
  // a block.
  onFailure?: unknown;
  [fieldName: string]: unknown;
}

function requiredStringFields(handlerType: string, fields: readonly string[]): object {
  return {
    if: {
      type: "object",
      properties: { type: { const: handlerType } },
      required: ["type"],
    },
    then: {
      type: "object",
      required: ["type", ...fields],
      properties: Object.fromEntries(fields.map((field) => [field, { type: "string" }])),
    },
  };
}

// HTYP-01: Claude Code rejects a hooks file whose entry of a known handler
// type lacks the type's required field. A type it does not know needs only
// `type`, so the partition can drop it.
const HOOK_HANDLER_SCHEMA = Type.Unsafe<HookHandlerEntry>({
  type: "object",
  required: ["type"],
  properties: {
    type: { type: "string" },
    command: { type: "string" },
    if: { type: "string" },
    timeout: {},
    asyncRewake: {},
    rewakeMessage: {},
    rewakeSummary: {},
    once: {},
    onFailure: {},
  },
  allOf: [
    requiredStringFields("command", ["command"]),
    requiredStringFields("http", ["url"]),
    requiredStringFields("mcp_tool", ["server", "tool"]),
    requiredStringFields("prompt", ["prompt"]),
    requiredStringFields("agent", ["prompt"]),
  ],
});

const HOOK_ENTRY_SCHEMA = Type.Object({
  matcher: Type.Optional(Type.String()),
  hooks: Type.Array(HOOK_HANDLER_SCHEMA),
  statusMessage: Type.Optional(Type.Unknown()),
  once: Type.Optional(Type.Unknown()),
  async: Type.Optional(Type.Unknown()),
  shell: Type.Optional(Type.Unknown()),
  args: Type.Optional(Type.Unknown()),
});

const HOOK_EVENT_ARRAY_SCHEMA = Type.Array(HOOK_ENTRY_SCHEMA);

/** Claude hook events mapped to their matcher groups. */
const HOOKS_CONFIG_SCHEMA = Type.Record(Type.String(), HOOK_EVENT_ARRAY_SCHEMA);

export type HooksConfig = Type.Static<typeof HOOKS_CONFIG_SCHEMA>;

export const HOOKS_VALIDATOR = Compile(HOOKS_CONFIG_SCHEMA);
