// bridges/mcp/legacy.ts
//
// The scope's legacy `mcp.json` holds the plugin servers that released builds
// wrote before the bridge moved to `mcp-adapter.json` (AMIG-01, AMIG-02). It is
// Pi's format, so it is read with `PI_MCP_SERVER_KEYS`. An entry belongs to a
// plugin only through its `_piClaudeMarketplace` marker.
//
// pi-mcp-adapter writes two shapes under a legacy entry's name, and both are
// leftovers once that entry is gone (AMIG-01). Its `/mcp-adapter disable`
// writes an override stub under the server's name into the project
// `mcp-adapter.json`, whatever the server's scope. Its direct-tools toggle
// writes the whole definition plus `directTools` under that name into the same
// scope's `mcp-adapter.json`. The `directTools` key tells the panel's copy from
// a user's own full server under the same name, which is never removed. A
// leftover whose name another config source still defines in full applies to
// that live server, so it is the user's setting and is never removed either.
//
// A stage removes the leftovers in its own scope's file only. It writes no file
// of the other scope, so nothing removes the project file's disable stubs of a
// user-scope plugin (RMV-03).

import { atomicWriteJson } from "../../shared/atomic-json.ts";
import { McpConfigFileError } from "../../shared/errors-bridges.ts";

import {
  isFullDefinition,
  PI_MCP_SERVER_KEYS,
  partitionServers,
  readMcpConfigDoc,
  withPluginServers,
  type McpConfigDoc,
  type McpServerKey,
} from "./adapter-doc.ts";
import { walkMcpSources, type McpSourceDeclaration } from "./collision-slots.ts";
import { CLAUDE_MARKETPLACE_MARKER_KEY, isOwnedBy, isPlainObject } from "./marker.ts";
import { safeSet } from "./safe-set.ts";

import type {
  McpLeftoverPlace,
  RawMcpDoc,
  RemoveLegacyMcpInput,
  RemoveLegacyMcpResult,
} from "./types.ts";

/**
 * Reads the legacy file. A non-object top level reads as no document: no
 * entry in it can be marked. Any other `McpConfigFileError` propagates.
 */
async function readLegacyDoc(filePath: string): Promise<McpConfigDoc | undefined> {
  try {
    return await readMcpConfigDoc(filePath, PI_MCP_SERVER_KEYS);
  } catch (err) {
    if (err instanceof McpConfigFileError && err.defect === "top-level-not-object") {
      return undefined;
    }

    throw err;
  }
}

function ownedNames(
  config: McpConfigDoc,
  pluginName: string,
  marketplaceName: string,
): readonly string[] {
  return Object.keys(partitionServers(config, pluginName, marketplaceName).ours);
}

/**
 * AMIG-01: the plugin's marked keys in the legacy file, in file order. A
 * missing, blank, non-object or unparseable file gives none;
 * `removeLegacyMcpEntries` reports the unparseable case.
 */
export async function readLegacyMcpNames(
  filePath: string,
  pluginName: string,
  marketplaceName: string,
): Promise<readonly string[]> {
  let config: McpConfigDoc | undefined;
  try {
    config = await readLegacyDoc(filePath);
  } catch (err) {
    if (err instanceof McpConfigFileError) {
      return [];
    }

    throw err;
  }

  return config === undefined ? [] : ownedNames(config, pluginName, marketplaceName);
}

function isLeftover(entry: unknown, panelCopies: boolean): boolean {
  if (!isPlainObject(entry) || Object.hasOwn(entry, CLAUDE_MARKETPLACE_MARKER_KEY)) {
    return false;
  }

  return !isFullDefinition(entry) || (panelCopies && Object.hasOwn(entry, "directTools"));
}

/**
 * AMIG-01: the old names, in their order, whose entry in the selected server
 * map is a leftover pi-mcp-adapter wrote: a marker-less override stub, or,
 * with `rule.panelCopies`, a marker-less full definition with an own
 * `directTools` key. An old name among `rule.newKeys` is the plugin's own
 * entry. A non-object entry and a marker-less full definition without
 * `directTools` are never leftovers.
 */
export function leftoverNames(
  config: McpConfigDoc,
  oldNames: readonly string[],
  rule: { readonly newKeys: readonly string[]; readonly panelCopies: boolean },
): readonly string[] {
  const servers = config.serverMaps.get(config.serverKey) ?? {};
  return oldNames.filter(
    (name) =>
      Object.hasOwn(servers, name) &&
      !rule.newKeys.includes(name) &&
      isLeftover(servers[name], rule.panelCopies),
  );
}

/**
 * AMIG-01: a copy of `doc` whose `serverKey` map lacks `names`. Every other
 * key keeps its value and its position, and every copy goes through `safeSet`
 * (WR-01).
 */
export function withoutServers(
  doc: RawMcpDoc,
  serverKey: McpServerKey,
  names: readonly string[],
): RawMcpDoc {
  const next: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(doc)) {
    safeSet(next, key, key === serverKey && isPlainObject(value) ? without(value, names) : value);
  }

  return next;
}

function without(
  servers: Readonly<Record<string, unknown>>,
  names: readonly string[],
): Record<string, unknown> {
  const kept: Record<string, unknown> = {};
  for (const [name, entry] of Object.entries(servers)) {
    if (!names.includes(name)) {
      safeSet(kept, name, entry);
    }
  }

  return kept;
}

/**
 * Whether a full definition still runs once the move is done: it sits outside
 * the leftover's own file, and it is not one of the plugin's marked entries
 * in the legacy file, which the move removes.
 */
function staysLive(declaration: McpSourceDeclaration, place: McpLeftoverPlace): boolean {
  if (declaration.sourcePath === place.leftoverPath) {
    return false;
  }

  return !(
    declaration.sourcePath === place.legacyPath &&
    isOwnedBy(declaration.entry, place.pluginName, place.marketplaceName)
  );
}

/**
 * AMIG-01: the names among `names` that no pi-mcp-adapter config source
 * still defines in full after the move (`staysLive`). A leftover under a
 * name another source defines applies to that live server, for example the
 * user's `/mcp-adapter disable` of it, so it is kept. With no name it reads
 * no source.
 */
export async function namesWithNoLiveServer(
  cwd: string,
  names: readonly string[],
  place: McpLeftoverPlace,
): Promise<readonly string[]> {
  if (names.length === 0) {
    return names;
  }

  const walk = await walkMcpSources(cwd);
  return names.filter(
    (name) =>
      !(walk.declarations.get(name) ?? []).some((declaration) => staysLive(declaration, place)),
  );
}

const NOTHING_REMOVED: RemoveLegacyMcpResult = Object.freeze({
  removedNames: Object.freeze([]),
  notices: Object.freeze([]),
  written: Object.freeze([]),
});

/**
 * AMIG-01: removes one plugin's marked entries from the scope's legacy
 * `mcp.json` and keeps every other entry, top-level key and key order. With
 * nothing to remove it writes nothing, so a missing file stays missing.
 * Otherwise the result lists the removed names, a `comments-dropped` notice
 * when the read bytes held comments (AFILE-04), and the bytes written
 * (NFR-3). An unparseable file is left unchanged and reported with a
 * `left-unchanged` notice, so no staging path refuses because of it
 * (AFILE-02).
 */
export async function removeLegacyMcpEntries(
  input: RemoveLegacyMcpInput,
): Promise<RemoveLegacyMcpResult> {
  const { locations, pluginName, marketplaceName } = input;
  let config: McpConfigDoc | undefined;
  try {
    config = await readLegacyDoc(locations.mcpJsonPath);
  } catch (err) {
    if (err instanceof McpConfigFileError) {
      return {
        removedNames: [],
        notices: [{ kind: "left-unchanged", scope: locations.scope, file: "mcp.json" }],
        written: [],
      };
    }

    throw err;
  }

  if (config === undefined) {
    return NOTHING_REMOVED;
  }

  const removedNames = ownedNames(config, pluginName, marketplaceName);
  if (removedNames.length === 0) {
    return NOTHING_REMOVED;
  }

  const bytes = await atomicWriteJson(
    locations.mcpJsonPath,
    withPluginServers(config, pluginName, marketplaceName, {}),
  );
  return {
    removedNames,
    notices: config.hadComments
      ? [{ kind: "comments-dropped", scope: locations.scope, file: "mcp.json" }]
      : [],
    written: [{ path: locations.mcpJsonPath, bytes }],
  };
}
