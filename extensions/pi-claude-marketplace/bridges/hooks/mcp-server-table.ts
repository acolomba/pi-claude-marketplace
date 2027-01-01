// bridges/hooks/mcp-server-table.ts
//
// The plugin MCP servers of a scope's installation state, the server of a tool
// (D-PG6-07), and the server that a hook names (D-RG14-05).

import {
  MCP_TOOL_PREFIX,
  serverPrefixNames,
  type McpToolIdentity,
} from "../../domain/components/hooks/builtin-mcp-tool-names.ts";
import {
  builtinMcpServerName,
  componentPrefix,
  generatedMcpServerKey,
  mcpServerDisplayName,
} from "../../domain/name.ts";
import { isRecordedButDisabled, type ExtensionState } from "../../persistence/state-io.ts";

import type { ScopedLocations } from "../../persistence/locations.ts";
import type { HookMcpServer } from "./payloads/tool-event-facts.ts";

/** One server of an enabled plugin record, under the key of each MCP implementation. */
export interface McpServerEntry {
  /** The name the server registers under in Pi's built-in MCP. */
  readonly builtinServer: string;
  /** The server's key in pi-mcp-adapter's config. */
  readonly adapterKey: string;
  readonly server: HookMcpServer;
}

function serverEntry(plugin: string, server: string): McpServerEntry | undefined {
  try {
    return {
      builtinServer: builtinMcpServerName(plugin, server),
      adapterKey: generatedMcpServerKey(plugin, server),
      server: { name: mcpServerDisplayName(plugin, server), source: "plugin" },
    };
  } catch {
    // A plugin name the key builders refuse names no registered server.
    return undefined;
  }
}

/**
 * MREC-01: the names of the stored MCP servers of the plugin that
 * `marketplace` lists under `plugin`, read with `locations`, the locations of
 * the scope whose state holds `marketplace`. The composition root passes the
 * one reader of a record's servers. A record whose servers cannot be read
 * names none. It never throws.
 */
export type McpServerNamesReader = (
  locations: ScopedLocations,
  marketplace: ExtensionState["marketplaces"][string],
  plugin: string,
) => Promise<readonly string[]>;

/**
 * The servers of every enabled record of `marketplaces`, as `readNames` names
 * them. The caller passes the marketplace records that belong to the store at
 * `locations`.
 */
export async function mcpServerEntries(
  marketplaces: readonly ExtensionState["marketplaces"][string][],
  locations: ScopedLocations,
  readNames: McpServerNamesReader,
): Promise<McpServerEntry[]> {
  const records = marketplaces.flatMap((marketplace) =>
    Object.entries(marketplace.plugins)
      .filter(([, record]) => !isRecordedButDisabled(record))
      .map(([plugin, record]) => ({
        marketplace,
        plugin,
        prefix: componentPrefix(plugin, record),
      })),
  );
  const entries = await Promise.all(
    records.map(async ({ marketplace, plugin, prefix }) =>
      (await readNames(locations, marketplace, plugin)).flatMap(
        (name) => serverEntry(prefix, name) ?? [],
      ),
    ),
  );
  return entries.flat();
}

// pi-mcp-adapter names a tool `mcp__<key>_<tool>`. A recovered full name is
// compared in place of a cut one, and a cut inside the prefix names no server.
// When the key of the tool's server is known, only the entry with exactly that key
// serves the tool: a server of the user can have a name like that of a plugin's
// server (D-PO5-04).
function adapterServes(entry: McpServerEntry, tool: McpToolIdentity): boolean {
  const key = tool.memoryServer ?? tool.reachedServer;
  if (key !== undefined) {
    return entry.adapterKey === key;
  }

  return serverPrefixNames(`${MCP_TOOL_PREFIX}${entry.adapterKey}_`, tool);
}

/**
 * The server of `tool`: by its registered name under Pi's built-in MCP, else
 * by its key in pi-mcp-adapter. Nothing when no entry names it, or when two
 * entries that name it are different servers.
 */
export function findMcpServer(
  entries: readonly McpServerEntry[],
  tool: McpToolIdentity,
): HookMcpServer | undefined {
  const found = entries.filter((entry) =>
    tool.builtinServer === undefined
      ? adapterServes(entry, tool)
      : entry.builtinServer === tool.builtinServer,
  );
  const [first, ...others] = found;
  if (first === undefined || others.some(({ server }) => server.name !== first.server.name)) {
    return undefined;
  }

  return first.server;
}

/**
 * D-RG14-05: the name that pi-mcp-adapter knows `server` under, where `server`
 * is the name that an MCP tool hook gives. The declared name of an entry gives
 * the entry's key. A user's own server keeps its name as written.
 *
 * Nothing for a name that Claude Code finds no server under and that could
 * still reach one here. The adapter accepts its own key of a plugin's server.
 * It reads an empty name as no name, and then looks for the tool on every
 * server. Every other `plugin:` name belongs to no enabled plugin.
 */
export function hookMcpServerKey(
  entries: readonly McpServerEntry[],
  server: string,
): string | undefined {
  const declared = entries.find((entry) => entry.server.name === server);
  if (declared !== undefined) {
    return declared.adapterKey;
  }

  const refused =
    server === "" ||
    server.startsWith("plugin:") ||
    entries.some((entry) => entry.adapterKey === server);
  return refused ? undefined : server;
}
