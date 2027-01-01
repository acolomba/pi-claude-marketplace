// bridges/mcp/unstage.ts
//
// MC-7 unstage for the MCP bridge. Reads the scope's `mcp-adapter.json`
// with pi-mcp-adapter's grammar, drops every entry whose
// `_piClaudeMarketplace` marker matches the supplied `(plugin, marketplace)`
// tuple under either server key, atomic-writes the reduced doc, and returns
// the names that were removed (AFILE-01). A marker-less entry under one of
// the plugin's names stays: it is user-authored. An owned entry whose marker
// keeps a user override is replaced by that override, marker-less, in place.
// Each carried field the override holds takes the entry's value, so a later
// `/mcp-adapter enable` or `disable` wins. A carried field the override lacks
// is not added, so a value the plugin's entry declares stays out of it
// (AFILE-01, AFILE-06). The same write stores each removed entry's other user
// choices under the top-level `_piClaudeMarketplace.serverChoices` member, for
// the plugin's next stage of that key (D-08-02).
//
// The unstage neither reads nor writes the scope's `mcp.json`: entries that
// earlier releases left there are removed by `reset` alone (RMV-03). The
// writer drops JSONC comments, so a rewrite of bytes that held comments
// yields a `comments-dropped` notice (AFILE-04), followed by one
// `override-restored` notice per kept override the file gets back (AFILE-06),
// then one `ca-file-removed` notice per removed entry whose user `caFile`
// nothing keeps, because the stored choices hold none (D-PG9-14). The
// rewritten file is returned with the exact bytes written to it, so a prune
// rollback can tell its own rewrite from a later edit (NFR-3).
//
// MC-7 tolerances (no write):
//   - Missing file (ENOENT/ENOTDIR). Must NOT materialize the file just to
//     write an empty one back.
//   - No server key on an otherwise-valid doc.
//   - Nothing to remove (no entries match the tuple). We do NOT re-write
//     the file in that case (PRD §5.7 quiet-on-noop).
//   - A non-object top level: no server in it can be ours, and the user's
//     structure is none of the unstage path's business.
//
// `reset` removes the marked entries of every owner from the adapter file
// alone, one owner's write after another, once every owner's markers have
// passed the refusal check below (RST-02). It can also run that check alone,
// before it writes another file.
//
// Refusals (typed `McpConfigFileError`, no write): invalid JSONC, a present
// server key whose value is not an object, and an entry of the plugin whose
// marker holds a malformed member. When the user-visible file is broken,
// unstage surfaces the breakage rather than mask it (AFILE-02).

import { atomicWriteJson } from "../../shared/atomic-json.ts";
import { McpConfigFileError } from "../../shared/errors-bridges.ts";

import {
  ADAPTER_SERVER_KEYS,
  assertOwnedMarkersReadable,
  leavingCaFileServers,
  partitionServers,
  readMcpConfigDoc,
  restoredOverrideNames,
  withPluginServersKeepingChoices,
  type McpConfigDoc,
} from "./adapter-doc.ts";
import { markerOwnerOf, type McpMarkerOwner } from "./marker.ts";

import type { ScopedLocations } from "../../persistence/locations.ts";
import type {
  McpCaFileRemovedNotice,
  McpConfigFileNotice,
  McpConfigNotice,
  McpOverrideRestoredNotice,
} from "../../shared/notification-types.ts";
import type { Scope } from "../../shared/types.ts";
import type { UnstageMcpInput, UnstageMcpResult } from "./types.ts";

/** The file's document, or none for a non-object top level, which holds no entry of ours. */
async function readToleratedDoc(filePath: string): Promise<McpConfigDoc | undefined> {
  try {
    return await readMcpConfigDoc(filePath, ADAPTER_SERVER_KEYS);
  } catch (err) {
    if (err instanceof McpConfigFileError && err.defect === "top-level-not-object") {
      return undefined;
    }

    throw err;
  }
}

/** The adapter file and the plugin's entries in it. */
interface UnstageTarget {
  readonly filePath: string;
  readonly config: McpConfigDoc;
  readonly ownedNames: readonly string[];
}

async function readUnstageTarget(
  filePath: string,
  pluginName: string,
  marketplaceName: string,
): Promise<UnstageTarget | undefined> {
  const config = await readToleratedDoc(filePath);
  if (config === undefined) {
    return undefined;
  }

  assertOwnedMarkersReadable(config, filePath, pluginName, marketplaceName);
  // `ours` lists the selected key's entries first, each map in file order.
  const ownedNames = Object.keys(partitionServers(config, pluginName, marketplaceName).ours);
  return ownedNames.length === 0 ? undefined : { filePath, config, ownedNames };
}

/** The owner of the entries an unstage removes, and the scope it writes. */
interface UnstageOwner {
  readonly pluginName: string;
  readonly marketplaceName: string;
  readonly scope: Scope;
}

/**
 * The notices for the rewritten file: its `comments-dropped` notice when the
 * read bytes held comments (AFILE-04), then one `override-restored` notice per
 * kept override it gets back (AFILE-06), then one `ca-file-removed` notice per
 * removed entry whose user `caFile` nothing keeps (D-PG9-14).
 */
function targetNotices(target: UnstageTarget, owner: UnstageOwner): McpConfigNotice[] {
  const { scope } = owner;
  const commentsDropped: McpConfigFileNotice[] = target.config.hadComments
    ? [{ kind: "comments-dropped", scope, file: "mcp-adapter.json" }]
    : [];
  const restored = restoredOverrideNames(
    target.config,
    owner.pluginName,
    owner.marketplaceName,
  ).map((server): McpOverrideRestoredNotice => ({
    kind: "override-restored",
    scope,
    file: "mcp-adapter.json",
    server,
  }));
  const caFileRemoved = leavingCaFileServers(
    target.config,
    owner.pluginName,
    owner.marketplaceName,
    {},
  ).map((server): McpCaFileRemovedNotice => ({
    kind: "ca-file-removed",
    scope,
    file: "mcp-adapter.json",
    plugin: owner.pluginName,
    server,
    reason: "entry-removed",
  }));
  return [...commentsDropped, ...restored, ...caFileRemoved];
}

/**
 * Rewrites the adapter file without the owner's entries, keeping their user
 * choices (D-08-02), and returns the removed names, the notices, and the
 * bytes written. PRD §5.7 / D-04: with nothing to remove, the file is not
 * rewritten, so its mtime stays.
 */
async function unstageTarget(
  target: UnstageTarget | undefined,
  owner: UnstageOwner,
): Promise<Omit<UnstageMcpResult, "warnings">> {
  if (target === undefined) {
    return {
      removedNames: Object.freeze([]),
      notices: Object.freeze([]),
      written: Object.freeze([]),
    };
  }

  const bytes = await atomicWriteJson(
    target.filePath,
    withPluginServersKeepingChoices(target.config, owner.pluginName, owner.marketplaceName, {}),
  );
  return {
    removedNames: Object.freeze([...target.ownedNames]),
    notices: Object.freeze(targetNotices(target, owner)),
    written: Object.freeze([{ path: target.filePath, bytes }]),
  };
}

/**
 * Removes the plugin's entries from the scope's `mcp-adapter.json` and returns
 * the removed names with the notices and the bytes written.
 */
export async function unstageMcpServers(input: UnstageMcpInput): Promise<UnstageMcpResult> {
  const { locations, marketplaceName, pluginName } = input;
  const target = await readUnstageTarget(locations.mcpAdapterJsonPath, pluginName, marketplaceName);
  const owner: UnstageOwner = { pluginName, marketplaceName, scope: locations.scope };
  return { ...(await unstageTarget(target, owner)), warnings: Object.freeze<string[]>([]) };
}

/** The distinct owners the marked entries name, in file order. */
function markedOwnersOf(config: McpConfigDoc): readonly McpMarkerOwner[] {
  const owners = new Map<string, McpMarkerOwner>();
  for (const servers of config.serverMaps.values()) {
    for (const owner of Object.values(servers).map(markerOwnerOf)) {
      if (owner !== undefined) {
        owners.set(JSON.stringify([owner.plugin, owner.marketplace]), owner);
      }
    }
  }

  return [...owners.values()];
}

/**
 * The owners of the adapter file's marked entries, after every owner's markers
 * passed the AFILE-02 check. A malformed marker member still names its owner,
 * so one malformed marker refuses the whole file before any write.
 */
async function readCheckedOwners(
  filePath: string,
): Promise<{ owners: readonly McpMarkerOwner[]; count: number }> {
  const config = await readToleratedDoc(filePath);
  if (config === undefined) {
    return { owners: [], count: 0 };
  }

  const owners = markedOwnersOf(config);
  let count = 0;
  for (const owner of owners) {
    assertOwnedMarkersReadable(config, filePath, owner.plugin, owner.marketplace);
    count += Object.keys(partitionServers(config, owner.plugin, owner.marketplace).ours).length;
  }

  return { owners, count };
}

/**
 * RST-02 / AFILE-02: the refusal check `unstageAllOwnedMcpServers` runs
 * before its first write, with no write, so `reset` can refuse a malformed
 * file before it changes any other file (D-NBC-05).
 */
export async function checkOwnedMcpServers(locations: ScopedLocations): Promise<number> {
  return (await readCheckedOwners(locations.mcpAdapterJsonPath)).count;
}

/**
 * RST-02 / AFILE-02: removes every marked entry of the scope's
 * `mcp-adapter.json`, whatever plugin owns it, through the per-plugin write,
 * which restores each kept override marker-less and keeps the user's server
 * choices (D-08-02, AFILE-06). The legacy `mcp.json` is not read: its marked
 * entries are what earlier releases left.
 */
export async function unstageAllOwnedMcpServers(
  locations: ScopedLocations,
  onRemoved?: (server: string) => void,
): Promise<{
  readonly removedNames: readonly string[];
  readonly notices: readonly McpConfigNotice[];
}> {
  const filePath = locations.mcpAdapterJsonPath;
  const removedNames: string[] = [];
  const notices: McpConfigNotice[] = [];
  for (const { plugin, marketplace } of (await readCheckedOwners(filePath)).owners) {
    // eslint-disable-next-line no-await-in-loop -- each owner's write reads the file the previous write left
    const target = await readUnstageTarget(filePath, plugin, marketplace);
    const owner: UnstageOwner = {
      pluginName: plugin,
      marketplaceName: marketplace,
      scope: locations.scope,
    };
    // eslint-disable-next-line no-await-in-loop -- each owner's write reads the file the previous write left
    const result = await unstageTarget(target, owner);
    for (const server of result.removedNames) {
      onRemoved?.(server);
    }

    removedNames.push(...result.removedNames);
    notices.push(...result.notices);
  }

  return { removedNames: Object.freeze(removedNames), notices: Object.freeze(notices) };
}
