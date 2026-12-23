import Type from "typebox";
import { Compile } from "typebox/compile";

export interface HookHandlerEntry {
  type: string;
  command?: string;
  // Only HTTP hooks require a URL. Other handlers can use these fields freely.
  url?: unknown;
  headers?: unknown;
  allowedEnvVars?: unknown;
  // Only an MCP tool hook requires an object here.
  input?: unknown;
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

// HTYP-01, D-RG1-02: Claude Code's documents name a required field for each
// known handler type, so an entry without it makes the hooks file malformed,
// as a `command` entry without `command` does. A type it does not know needs
// only `type`, so the partition can drop it.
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
    requiredStringFields("mcp_tool", ["server", "tool"]),
    requiredStringFields("prompt", ["prompt"]),
    requiredStringFields("agent", ["prompt"]),
  ],
});

const HOOK_ENTRY_SCHEMA = Type.Object({
  matcher: Type.Optional(Type.String()),
  hooks: Type.Array(
    Type.Refine(
      Type.Refine(
        HOOK_HANDLER_SCHEMA,
        (handler) =>
          handler.type !== "http" || (typeof handler.url === "string" && URL.canParse(handler.url)),
        () => "url must be a valid URL",
      ),
      // D-RG14-05: Claude Code refuses the hooks file when the `input` of an
      // MCP tool hook is not an object.
      (handler) =>
        handler.type !== "mcp_tool" ||
        handler.input === undefined ||
        (typeof handler.input === "object" &&
          handler.input !== null &&
          !Array.isArray(handler.input)),
      () => "input must be an object",
    ),
  ),
  statusMessage: Type.Optional(Type.Unknown()),
  once: Type.Optional(Type.Unknown()),
  async: Type.Optional(Type.Unknown()),
  shell: Type.Optional(Type.Unknown()),
  args: Type.Optional(Type.Unknown()),
});

const HOOK_EVENT_ARRAY_SCHEMA = Type.Array(HOOK_ENTRY_SCHEMA);

/**
 * Claude hook events mapped to their matcher groups. The key pattern matches
 * every string: the default `^.*$` stops at a line break or a line separator,
 * so a value under such a key would skip validation.
 */
const HOOKS_CONFIG_SCHEMA = Type.Record(
  Type.String({ pattern: String.raw`^[\s\S]*$` }),
  HOOK_EVENT_ARRAY_SCHEMA,
);

export type HooksConfig = Type.Static<typeof HOOKS_CONFIG_SCHEMA>;

export const HOOKS_VALIDATOR = Compile(HOOKS_CONFIG_SCHEMA);
