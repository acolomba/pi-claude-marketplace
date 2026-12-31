// domain/mcp-implementation.ts
//
// The MCP implementation profiles (MSEL-01). A plugin's MCP servers run under
// pi-mcp-adapter or under Pi's own built-in MCP, and each implementation has
// a profile: the verdict it gives a declared server, and the names it gives
// the server, its tools, and an agent's grant. Both verdicts share one
// Claude-shape check, so a server is malformed for both or for neither.
//
// `effectiveMcpCompatibility` reads a plugin record's stored compatibility for
// the active implementation, recomputing the MCP part from the recorded
// servers when the stored verdict was not computed for it.

import { createHash } from "node:crypto";

import { classifyBuiltinMcpServer } from "./mcp-builtin-features.ts";
import { checkClaudeShape, classifyMcpServer } from "./mcp-server-features.ts";
import { builtinMcpServerName, foldedMcpServerKey, generatedMcpServerKey } from "./name.ts";

import type { ActiveMcpImplementation, McpImplementationId } from "../platform/pi-api.ts";
import type {
  DroppedMcpServer,
  McpServerVerdict,
  McpUnsupportedFeature,
} from "./mcp-server-features.ts";

export type { ActiveMcpImplementation, McpImplementationId } from "../platform/pi-api.ts";

/** One MCP implementation's verdict table and naming (MSEL-01). */
export interface McpImplementationProfile {
  readonly id: McpImplementationId;
  /** The implementation's verdict for one declared server config. */
  readonly classify: (config: unknown) => McpServerVerdict;
  /** The name the implementation runs a plugin's server under. */
  readonly serverName: (plugin: string, server: string) => string;
  /**
   * The text every tool name of the server starts with, or `undefined` when
   * the implementation cuts a long tool name inside the server namespace
   * (D-MB-13, D-PG1-07). Without a prefix, a caller matches the full names
   * from `toolName` instead.
   */
  readonly toolNamePrefix: (plugin: string, server: string) => string | undefined;
  /** The full name the model sees for one tool of the server. */
  readonly toolName: (plugin: string, server: string, tool: string) => string;
  /** The `mcp:` entry that grants an agent the whole server. */
  readonly grantSelector: (plugin: string, server: string) => string;
}

// Pi and pi-mcp-adapter limit a tool name to 64 characters
// and keep 55 before the underscore and hash.
const MAX_TOOL_NAME_LENGTH = 64;
const TOOL_NAME_HASH_LENGTH = 8;
const KEPT_TOOL_NAME_LENGTH = MAX_TOOL_NAME_LENGTH - TOOL_NAME_HASH_LENGTH - 1;

// pi-mcp-adapter keeps the tool name limit for `mcp__` and a server's
// namespace too, and cuts a longer namespace to a marker, a part of the
// server's key, and a hash.
const MAX_NAMESPACE_LENGTH = MAX_TOOL_NAME_LENGTH - "mcp__".length;
const ENCODED_NAMESPACE_MARKER = "_mcpns_";
const HASHED_NAMESPACE_MARKER = `${ENCODED_NAMESPACE_MARKER}_h_`;
const NAMESPACE_HASH_LENGTH = 16;
const KEPT_NAMESPACE_LENGTH =
  MAX_NAMESPACE_LENGTH - HASHED_NAMESPACE_MARKER.length - NAMESPACE_HASH_LENGTH - 1;

/**
 * The adapter's tool prefix is Claude Code's own tool-name form,
 * `mcp__plugin_<plugin>_<server>__` (ANAME-01), which is what D-MB-08 says a
 * hook matcher sees.
 */
function adapterJoinedToolNamePrefix(plugin: string, server: string): string {
  return joinedAdapterToolName(generatedMcpServerKey(plugin, server), "");
}

function adapterToolNamePrefix(plugin: string, server: string): string | undefined {
  const prefix = adapterJoinedToolNamePrefix(plugin, server);
  return prefix.length <= KEPT_TOOL_NAME_LENGTH ? prefix : undefined;
}

/** D-PG1-07: follows pi-mcp-adapter's `formatToolName` after its join. */
export function fittedAdapterToolName(name: string): string {
  if (name.length <= MAX_TOOL_NAME_LENGTH) {
    return name;
  }

  const hash = createHash("sha256").update(name).digest("hex").slice(0, TOOL_NAME_HASH_LENGTH);
  return `${name.slice(0, KEPT_TOOL_NAME_LENGTH)}_${hash}`;
}

/**
 * pi-mcp-adapter's `joinToolName` with `toolPrefix: "mcp"`: it turns
 * each `.` in the tool name into `_`, and it does not add the prefix again to
 * a tool name that already starts with it.
 */
export function joinedAdapterToolName(serverKey: string, tool: string): string {
  const prefix = `mcp__${serverKey}_`;
  const sanitized = tool.replaceAll(".", "_");
  if (sanitized.startsWith(prefix) && sanitized.length > prefix.length) {
    return sanitized;
  }

  return `${prefix}${sanitized}`;
}

// The adapter's encoding of a server's key that holds a character other than a letter,
// a digit, `_`, and `-`, or that starts with the adapter's marker. Only a server that the
// user configures can have such a key.
function encodedNamespaceBody(folded: string): string {
  return Array.from(folded, (character) => {
    if (character === "_") {
      return "__";
    }

    return /^\w$/.test(character) ? character : `_${character.codePointAt(0)?.toString(16)}_`;
  }).join("");
}

/**
 * D-PO5-04: the name of the own proxy tool that pi-mcp-adapter gives the server
 * with the key `key`: `mcp__` and the adapter's `formatServerNamespace`. The
 * adapter lists each other tool of a server that an extension registered in
 * memory with this text as its namespace, and starts the tool's name with it. It
 * does the same for a tool of a server from its file that it does not register
 * directly.
 *
 * A key that `generatedMcpServerKey` gives holds only letters, digits, `_`, and `-`,
 * and the adapter encodes no character of it. A namespace over its limit is a
 * marker, the start of the key, and a hash.
 */
export function adapterProxyName(key: string): string {
  const folded = foldedMcpServerKey(key);
  const isPlain = /^\w*$/.test(folded) && !folded.startsWith(ENCODED_NAMESPACE_MARKER);
  const body = isPlain ? folded : encodedNamespaceBody(folded);
  const namespace = isPlain ? body : `${ENCODED_NAMESPACE_MARKER}${body}`;
  if (namespace.length <= MAX_NAMESPACE_LENGTH) {
    return `mcp__${namespace}`;
  }

  const hash = createHash("sha256").update(namespace).digest("hex").slice(0, NAMESPACE_HASH_LENGTH);
  return `mcp__${HASHED_NAMESPACE_MARKER}${body.slice(0, KEPT_NAMESPACE_LENGTH)}_${hash}`;
}

function adapterToolName(plugin: string, server: string, tool: string): string {
  return fittedAdapterToolName(joinedAdapterToolName(generatedMcpServerKey(plugin, server), tool));
}

const ADAPTER_PROFILE: McpImplementationProfile = Object.freeze({
  id: "adapter",
  classify: classifyMcpServer,
  serverName: generatedMcpServerKey,
  toolNamePrefix: adapterToolNamePrefix,
  toolName: adapterToolName,
  grantSelector: (plugin: string, server: string) => `mcp:${generatedMcpServerKey(plugin, server)}`,
});

/**
 * D-MB-13: Pi's built-in namespace for a registered server name, `mcp__`
 * plus the name with `-` folded to `_`, then the `__` before the tool. Pi
 * keeps the first 55 characters of a cut tool name, so the profile promises
 * the namespace as a prefix only when it fits in those characters.
 */
function builtinToolNamePrefix(plugin: string, server: string): string | undefined {
  const prefix = `mcp__${foldedMcpServerKey(builtinMcpServerName(plugin, server))}__`;
  return prefix.length <= KEPT_TOOL_NAME_LENGTH ? prefix : undefined;
}

/**
 * D-MB-13: Pi's `createMcpToolName`. Every character outside
 * `[A-Za-z0-9_]` in `mcp__<server>__<tool>` becomes `_`. A name over 64
 * characters keeps its first 55, then `_` and the first 8 hex of the sha256 of
 * the registered server name (with `-` kept), NUL, and the original tool
 * name. Pi also hashes a short name when another tool already sanitizes to
 * it. The records do not hold the tools that a server offers, so this function
 * returns the unhashed name in that case.
 */
export function registeredBuiltinToolName(serverName: string, tool: string): string {
  // Without the `u` flag, `\W` is exactly Pi's `[^A-Za-z0-9_]`, applied to
  // each UTF-16 code unit.
  const name = `mcp__${serverName}__${tool}`.replaceAll(/\W/g, "_");
  if (name.length <= MAX_TOOL_NAME_LENGTH) {
    return name;
  }

  const hash = createHash("sha256")
    .update(`${serverName}\0${tool}`)
    .digest("hex")
    .slice(0, TOOL_NAME_HASH_LENGTH);
  return `${name.slice(0, KEPT_TOOL_NAME_LENGTH)}_${hash}`;
}

const BUILTIN_PROFILE: McpImplementationProfile = Object.freeze({
  id: "builtin",
  classify: classifyBuiltinMcpServer,
  serverName: builtinMcpServerName,
  toolNamePrefix: builtinToolNamePrefix,
  toolName: (plugin: string, server: string, tool: string) =>
    registeredBuiltinToolName(builtinMcpServerName(plugin, server), tool),
  grantSelector: (plugin: string, server: string) => `mcp:${builtinMcpServerName(plugin, server)}`,
});

const PROFILES = {
  adapter: ADAPTER_PROFILE,
  builtin: BUILTIN_PROFILE,
} as const satisfies Record<McpImplementationId, McpImplementationProfile>;

/** The frozen profile of one MCP implementation; every call returns the same object. */
export function profileFor(id: McpImplementationId): McpImplementationProfile {
  return PROFILES[id];
}

/** One recorded MCP server: its declared name and its Claude config. */
export interface RecordedMcpServer {
  readonly name: string;
  readonly config: unknown;
}

/**
 * The recorded MCP servers of one plugin record, or `unreadable`.
 *
 * The answer is `unreadable` only when the record's plugin root lies outside
 * its owning clone root (UF-1, NFR-10). Every reader then keeps the stored
 * verdict, shows the servers install staged, or keeps the stored adapter
 * reading of the dependency (P3-DC-24).
 */
export type RecordedMcpServers =
  | {
      readonly kind: "recorded";
      readonly servers: readonly RecordedMcpServer[];
      readonly bundle: boolean;
    }
  | { readonly kind: "unreadable" };

/**
 * D-RG14-04: where a plugin has an MCP tool hook. The plugin's own hooks and
 * the hooks of its skills commit apart, so each has its own fact.
 */
export interface McpToolHookFlags {
  readonly mcpToolHook?: true;
  readonly skillMcpToolHook?: true;
}

/**
 * The structural view of a plugin record that the effective read takes, so a
 * caller passes the record itself. The stored compatibility is the neutral
 * verdict: its `mcpServers` kind stands only for an implementation-independent
 * block, and it never holds `hooks` because of an implementation (D-RG14-04).
 */
export interface StoredMcpCompatibility extends McpToolHookFlags {
  readonly compatibility: {
    readonly installable: boolean;
    readonly notes: readonly string[];
    readonly unsupported: readonly string[];
  };
}

/** A record's compatibility for the active MCP implementation. */
export interface EffectiveMcpCompatibility {
  readonly installable: boolean;
  readonly unsupported: readonly string[];
  readonly blocked: readonly DroppedMcpServer[];
}

/**
 * TR-04: the note `markUpdateInProgress` in orchestrators/plugin/update-swap.ts
 * writes into `compatibility.notes` while an update is in flight.
 */
export const UPDATE_IN_PROGRESS_NOTE = "update-in-progress";

// The typed unsupported kind of a blocked MCP server or a bundle (ANAME-07).
const MCP_SERVERS_KIND = "mcpServers";

// The typed unsupported kind of a hook that cannot run.
const HOOKS_KIND = "hooks";

type ReadableMcpServers = Extract<RecordedMcpServers, { readonly servers: unknown }>;

function blockedFeature(verdict: McpServerVerdict): McpUnsupportedFeature | undefined {
  return verdict.kind === "blocked" ? verdict.feature : undefined;
}

/**
 * The feature that blocks one recorded config under the active
 * implementation. With no active implementation a server is blocked only when
 * both profiles block it, and it reports the adapter profile's feature.
 */
function blockingFeature(
  config: unknown,
  active: ActiveMcpImplementation,
): McpUnsupportedFeature | undefined {
  if (active !== "none") {
    return blockedFeature(PROFILES[active].classify(config));
  }

  const adapterFeature = blockedFeature(ADAPTER_PROFILE.classify(config));
  return blockedFeature(BUILTIN_PROFILE.classify(config)) === undefined
    ? undefined
    : adapterFeature;
}

function blockedServers(
  servers: readonly RecordedMcpServer[],
  active: ActiveMcpImplementation,
): DroppedMcpServer[] {
  const blocked: DroppedMcpServer[] = [];
  for (const { name, config } of servers) {
    const feature = blockingFeature(config, active);
    if (feature !== undefined) {
      blocked.push({ server: name, feature });
    }
  }

  return blocked;
}

function storedEffective(
  stored: StoredMcpCompatibility,
  blocked: readonly DroppedMcpServer[],
): EffectiveMcpCompatibility {
  return {
    installable: stored.compatibility.installable,
    unsupported: [...stored.compatibility.unsupported],
    blocked,
  };
}

/** The stored kinds in their order, with `mcpServers` appended when MCP blocks. */
function withMcpServersKind(unsupported: readonly string[], mcpBlocked: boolean): string[] {
  return mcpBlocked && !unsupported.includes(MCP_SERVERS_KIND)
    ? [...unsupported, MCP_SERVERS_KIND]
    : [...unsupported];
}

function recomputedEffective(
  stored: StoredMcpCompatibility,
  recorded: ReadableMcpServers,
  active: ActiveMcpImplementation,
): EffectiveMcpCompatibility {
  const { compatibility } = stored;
  const blocked = blockedServers(recorded.servers, active);
  // A `.mcpb`/`.dxt` bundle blocks under every implementation, and no recorded
  // server represents it. Every stored verdict is neutral, so a stored
  // `mcpServers` kind is such a block.
  const independentBlock = recorded.bundle || compatibility.unsupported.includes(MCP_SERVERS_KIND);
  const mcpBlocked = independentBlock || blocked.length > 0;
  return {
    installable: !mcpBlocked && compatibility.installable,
    unsupported: withMcpServersKind(compatibility.unsupported, mcpBlocked),
    blocked,
  };
}

/** D-RG14-04: whether a plugin has an MCP tool hook, its own or one of a skill. */
export function hasMcpToolHook(flags: McpToolHookFlags): boolean {
  return flags.mcpToolHook === true || flags.skillMcpToolHook === true;
}

/** D-RG14-04: the verdict with the MCP tool hooks that Pi's built-in MCP cannot run. */
function withMcpToolHooks(
  effective: EffectiveMcpCompatibility,
  stored: StoredMcpCompatibility,
  active: ActiveMcpImplementation,
): EffectiveMcpCompatibility {
  if (active !== "builtin" || !hasMcpToolHook(stored)) {
    return effective;
  }

  const { unsupported, blocked } = effective;
  return {
    installable: false,
    unsupported: unsupported.includes(HOOKS_KIND) ? unsupported : [...unsupported, HOOKS_KIND],
    blocked,
  };
}

/**
 * MSEL-01 / MREC-01: a plugin record's compatibility for the active MCP
 * implementation. One of the first two rules gives the verdict of the servers,
 * and the third applies to the result of both:
 *
 * 1. When the recorded servers cannot be read, or a recorded config fails the
 *    shared Claude-shape check, the servers leave the stored verdict as it is
 *    under every implementation, and nothing is reported blocked.
 * 2. Otherwise the MCP part is recomputed. `blocked` lists the recorded
 *    servers the active profile blocks (with no active implementation, the
 *    servers both profiles block, with the adapter's feature). A bundle, or a
 *    stored `mcpServers`, blocks under every implementation and is never
 *    lost. The `unsupported` kind list keeps the stored order, with
 *    `mcpServers` appended when MCP blocks and the stored list lacks it.
 *    `installable` is false when MCP blocks; otherwise it is the stored
 *    value.
 * 3. D-RG14-04: under the built-in MCP, an MCP tool hook makes `installable`
 *    false and appends `hooks` when the list lacks it. An extension has no call
 *    that reaches a tool of Pi's built-in MCP, and the servers of the record
 *    say nothing about that. Under the adapter and with no active
 *    implementation, the hook changes nothing.
 */
export function effectiveMcpCompatibility(
  stored: StoredMcpCompatibility,
  recorded: RecordedMcpServers,
  active: ActiveMcpImplementation,
): EffectiveMcpCompatibility {
  const effective =
    recorded.kind === "unreadable" ||
    recorded.servers.some(({ config }) => checkClaudeShape(config).kind === "malformed")
      ? storedEffective(stored, [])
      : recomputedEffective(stored, recorded, active);
  return withMcpToolHooks(effective, stored, active);
}
