// domain/components/plugin.ts
//
// TypeBox schema for marketplace entries and field rules for both entries
// and plugin.json files. Per MM-2, declarations for unsupported
// kinds remain opaque `Type.Unknown()` values. The resolver classifies each
// declaration into the partial arm. A normal install rejects that arm;
// `--partial` admits only its supported components. Per MM-3 the resolver also
// runs the source field through parsePluginSource; the schema layer accepts
// `source` as Unknown.
//
// TypeBox `Type.Optional` produces `T | undefined` in Static<>, not `T?`.
// Use `=== undefined` checks downstream, not `in`.

import Type from "typebox";
import { Compile } from "typebox/compile";

import { parseDeclaredDependencies } from "../dependencies.ts";
import { parseSnapshotSource } from "../source.ts";
import { parseUserConfig, type UserConfigSchema } from "../user-config.ts";

import { isClaudeHookEvent } from "./hooks/claude-hook-events.ts";
import { isMcpBundle, MCP_SERVERS_SCHEMA } from "./mcp.ts";

const PLUGIN_METADATA_FIELDS = {
  description: Type.Optional(Type.String()),
  version: Type.Optional(Type.String()),
  // DFEN-01: manifestFault checks this flag in both entries and plugin.json.
  // Optional here (absence is a legal declaration); the resolver turns absence
  // into the `true` default exactly once (DFEN-03).
  defaultEnabled: Type.Optional(Type.Boolean()),
};

const SUPPORTED_COMPONENT_PATH_FIELDS = {
  skills: Type.Optional(Type.Unknown()),
  commands: Type.Optional(Type.Unknown()),
  agents: Type.Optional(Type.Unknown()),
  workflows: Type.Optional(Type.Unknown()),
};

// D-CPL5-05: the catalog display name takes precedence over plugin.json.
// `entryFault` refuses an entry with one that is no text, so a reader sees text or nothing.
const CATALOG_DISPLAY_NAME_FIELD = {
  displayName: Type.Optional(Type.Unknown()),
};

// D-PG10-04: plugin options; `domain/user-config.ts` validates the value.
const USER_CONFIG_FIELD = {
  userConfig: Type.Optional(Type.Unknown()),
};

const UNSUPPORTED_COMPONENT_FIELDS = {
  hooks: Type.Optional(Type.Unknown()),
  lspServers: Type.Optional(Type.Unknown()),
  monitors: Type.Optional(Type.Unknown()),
  themes: Type.Optional(Type.Unknown()),
  outputStyles: Type.Optional(Type.Unknown()),
  channels: Type.Optional(Type.Unknown()),
  bin: Type.Optional(Type.Unknown()),
  settings: Type.Optional(Type.Unknown()),
};

// MCPR-01 / MCPR-02 / D-CF6-01: mcpServers may be a relative (to pluginRoot)
// path to an MCP file, an inline server map, or an array of both. The
// declared-value schema MCP_SERVERS_SCHEMA admits all three; the resolver
// checks each map with MCP_SERVER_MAP_VALIDATOR, and a referenced file may
// hold its map with or without the `mcpServers` wrapper.
const McpServersField = Type.Union([Type.String(), MCP_SERVERS_SCHEMA]);

/**
 * MM-2: plugin entry inside `marketplace.json` `plugins[]`. Required
 * fields are `name` (safe-name validation runs separately at the resolver
 * via assertSafeName from domain/name.ts) and `source` (the resolver runs
 * parsePluginSource on it). All component-path fields are optional. Opaque
 * declarations for resolver-unsupported kinds select the partial arm under
 * PR-3. A normal install rejects that arm; `--partial` admits its supported
 * components.
 */
export const PLUGIN_ENTRY_SCHEMA = Type.Object({
  // required
  name: Type.String(),
  source: Type.Unknown(), // MM-3 -- classified by parsePluginSource; not validated here

  strict: Type.Optional(Type.Boolean()),
  headers: Type.Optional(Type.Record(Type.String(), Type.String())),
  headersHelper: Type.Optional(Type.String()),

  // optional metadata (MM-2)
  ...PLUGIN_METADATA_FIELDS,
  ...CATALOG_DISPLAY_NAME_FIELD,

  // optional supported component-path fields (MM-2: string form preferred;
  // array form is rejected by the resolver per PR-2)
  ...SUPPORTED_COMPONENT_PATH_FIELDS,

  // optional opaque "unsupported component" declarations (MM-2 / PR-3)
  ...UNSUPPORTED_COMPONENT_FIELDS,
  ...USER_CONFIG_FIELD,

  // optional mcpServers: string reference OR inline map OR an array of both
  // (MM-2 / MC-1 / MCPR-01 / D-CF6-01)
  mcpServers: Type.Optional(McpServersField),

  // optional dependencies (MM-2 / PI-13: opaque, surfaces as warning)
  dependencies: Type.Optional(Type.Unknown()),
});

export type PluginEntry = Type.Static<typeof PLUGIN_ENTRY_SCHEMA>;

/** JIT-compiled validator (D-07). */
export const PLUGIN_ENTRY_VALIDATOR = Compile(PLUGIN_ENTRY_SCHEMA);

/** A rule of one field: what the value must be, or undefined when it is that. */
type FieldRule = (value: unknown) => string | undefined;

type Holds = (value: unknown) => boolean;

const INVALID_INPUT = "Invalid input";

function rule(holds: Holds, text: string): FieldRule {
  return (value) => (holds(value) ? undefined : text);
}

const isText: Holds = (value) => typeof value === "string";
const isFlag: Holds = (value) => typeof value === "boolean";

function isMap(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function listOf(holds: Holds): Holds {
  return (value) => Array.isArray(value) && value.every(holds);
}

function mapOf(holds: Holds): Holds {
  return (value) => isMap(value) && Object.values(value).every(holds);
}

function anyOf(...shapes: readonly Holds[]): Holds {
  return (value) => shapes.some((holds) => holds(value));
}

const TEXT = rule(isText, "must be string");
const FLAG = rule(isFlag, "must be boolean");
const OBJECT = rule(isMap, "must be object");
const TEXTS = rule(listOf(isText), "must be an array of strings");
const PATHS = rule(anyOf(isText, listOf(isText)), INVALID_INPUT);
const PATHS_OR_MAPS = rule(anyOf(isText, isMap, listOf(anyOf(isText, isMap))), INVALID_INPUT);

const isAuthor: Holds = (value) => isMap(value) && isText(value.name) && value.name !== "";

type FieldRules = readonly (readonly [field: string, rule: FieldRule])[];

const CHANNEL = Compile(
  Type.Object(
    {
      server: Type.String({ minLength: 1 }),
      displayName: Type.Optional(Type.String()),
      userConfig: Type.Optional(Type.Unknown()),
    },
    { additionalProperties: false },
  ),
);

export interface Channel {
  readonly server: string;
  readonly displayName: string;
  readonly options: UserConfigSchema;
}

/** Validates all channel declarations before the resolver or a session uses any of them. */
export function parseChannels(declared: unknown): readonly Channel[] | undefined {
  if (!Array.isArray(declared)) {
    return undefined;
  }

  const channels: Channel[] = [];
  for (const declaration of declared) {
    if (!CHANNEL.Check(declaration)) {
      return undefined;
    }

    const { server, displayName = server, userConfig = {} } = declaration;
    const parsed = parseUserConfig(userConfig);
    if (parsed.kind === "malformed") {
      return undefined;
    }

    channels.push({ server, displayName, options: parsed.schema });
  }

  return channels;
}

/** The fields that a plugin.json and a catalog entry share, with one shape at both places. */
const SHARED_RULES: FieldRules = [
  ["version", TEXT],
  ["defaultEnabled", FLAG],
  ["settings", OBJECT],
  ["userConfig", (value) => (parseUserConfig(value).kind === "ok" ? undefined : INVALID_INPUT)],
  ["types", TEXT],
  ["commands", rule(anyOf(isText, listOf(isText), mapOf(isMap)), INVALID_INPUT)],
  ["agents", PATHS],
  ["skills", PATHS],
  ["outputStyles", PATHS],
  ["workflows", PATHS],
  ["themes", PATHS],
  ["monitors", rule(anyOf(isText, listOf(anyOf(isText, isMap))), INVALID_INPUT)],
  ["hooks", PATHS_OR_MAPS],
  ["mcpServers", PATHS_OR_MAPS],
  ["lspServers", PATHS_OR_MAPS],
  ["channels", rule((value) => parseChannels(value) !== undefined, INVALID_INPUT)],
];

const EXPERIMENTAL_RULES: FieldRules = [
  ["themes", PATHS],
  ["outputStyles", PATHS],
  ["evals", PATHS],
  ["monitors", rule(anyOf(isText, listOf(anyOf(isText, isMap))), INVALID_INPUT)],
  ["syntaxHighlighting", OBJECT],
];

const ENTRY_RULES: FieldRules = [
  ["strict", FLAG],
  ["description", TEXT],
  ["displayName", TEXT],
  ["category", TEXT],
  ["license", TEXT],
  ["repository", TEXT],
  ["$schema", TEXT],
  ["headersHelper", TEXT],
  ["headers", rule(mapOf(isText), "must be an object of strings")],
  ["tags", TEXTS],
  ["keywords", TEXTS],
  ["homepage", rule((value) => typeof value === "string" && URL.canParse(value), "must be a URL")],
  ["author", rule(isAuthor, "must be an object with a name")],
];

/** The rule a path breaks, or undefined if it passes. */
type PathText = (text: string) => string | undefined;

const PATH_START = 'must start with "./"';

const pathStart: PathText = (text) => (text.startsWith("./") ? undefined : PATH_START);

function fileEndingIn(ending: string): PathText {
  return (text) =>
    pathStart(text) ?? (text.endsWith(ending) ? undefined : `must end with "${ending}"`);
}

const JSON_FILE = fileEndingIn(".json");

/** `.` names the plugin's own folder, and only `skills` takes it. */
const skillsFolder: PathText = (text) => (text === "." ? undefined : pathStart(text));

/** A bundle stands behind a `./` path or an address of any protocol. */
const mcpSource: PathText = (text) =>
  isMcpBundle(text) && (text.startsWith("./") || URL.canParse(text.trim()))
    ? undefined
    : JSON_FILE(text);

/** The rule of a field whose value is a path, a list of them, or something else. */
function paths(rule: PathText): FieldRule {
  return (value) => {
    for (const item of [value].flat()) {
      const broken = typeof item === "string" ? rule(item) : undefined;
      if (broken !== undefined) {
        return broken;
      }
    }

    return undefined;
  };
}

/** Only the source of each command names a path. */
function commandPaths(value: unknown): unknown {
  return isMap(value)
    ? Object.values(value)
        .filter(isMap)
        .map((command) => command.source)
    : value;
}

/** D-CPL5-08: the resolver still checks containment. Even `./../b` passes the prefix check. */
const PATH_RULES: FieldRules = [
  ["skills", paths(skillsFolder)],
  ["commands", (value) => paths(pathStart)(commandPaths(value))],
  ["agents", paths(fileEndingIn(".md"))],
  ["workflows", paths(pathStart)],
  ["outputStyles", paths(pathStart)],
  ["themes", paths(pathStart)],
  ["hooks", paths(JSON_FILE)],
  ["mcpServers", paths(mcpSource)],
  ["lspServers", paths(JSON_FILE)],
  ["monitors", paths(JSON_FILE)],
  ["types", paths(fileEndingIn(".d.ts"))],
];

const EXPERIMENTAL_PATH_RULES: FieldRules = [
  ["themes", paths(pathStart)],
  ["outputStyles", paths(pathStart)],
  ["monitors", paths(JSON_FILE)],
];

const AUTHOR_RULES: FieldRules = [
  ["email", TEXT],
  ["url", TEXT],
];

/** The first field of `fields` that breaks its rule. A value that is no object has no fields. */
function firstFault(fields: unknown, rules: FieldRules, prefix = ""): string | undefined {
  for (const [field, broken] of rules) {
    const value = isMap(fields) ? fields[field] : undefined;
    const text = value === undefined ? undefined : broken(value);
    if (text !== undefined) {
      return `${prefix}${field}: ${text}`;
    }
  }

  return undefined;
}

/**
 * D-CPL5-08: the first field of a plugin.json with a wrong type or path, as `<field>: <rule>`,
 * or undefined. It never holds a value of the author. A field that only describes the plugin
 * refuses nothing here, as in Claude Code.
 */
export function manifestFault(manifest: Readonly<Record<string, unknown>>): string | undefined {
  const dependencies = parseDeclaredDependencies(manifest.dependencies);
  return (
    firstFault(manifest, SHARED_RULES) ??
    (dependencies.ok ? undefined : dependencies.reason) ??
    firstFault(manifest.experimental, EXPERIMENTAL_RULES, "experimental.") ??
    firstFault(manifest, PATH_RULES) ??
    firstFault(manifest.experimental, EXPERIMENTAL_PATH_RULES, "experimental.")
  );
}

// D-CPL5-08: Claude Code refuses unknown events only in catalog entries.
// In plugin.json it accepts the manifest and drops the unknown hooks.
function hookEventFault(hooks: unknown): string | undefined {
  for (const map of [hooks].flat().filter(isMap)) {
    if (Object.hasOwn(map, "hooks")) {
      return 'hooks: must map event names to lists, with no "hooks" wrapper';
    }

    if (!Object.keys(map).every(isClaudeHookEvent)) {
      return "hooks: unknown event name";
    }
  }

  return undefined;
}

/** D-CPL5-08: the same for an entry of marketplace.json, whose display fields count too. */
export function entryFault(entry: Readonly<Record<string, unknown>>): string | undefined {
  const snapshot = parseSnapshotSource(entry);
  const fault = snapshot?.kind === "invalid" ? snapshot.reason : undefined;
  return isText(entry.source) || isMap(entry.source)
    ? (firstFault(entry, ENTRY_RULES) ??
        fault ??
        firstFault(entry.author, AUTHOR_RULES, "author.") ??
        manifestFault(entry) ??
        hookEventFault(entry.hooks))
    : `source: ${INVALID_INPUT}`;
}
