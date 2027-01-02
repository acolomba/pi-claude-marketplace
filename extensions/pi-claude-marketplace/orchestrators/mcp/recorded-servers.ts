// orchestrators/mcp/recorded-servers.ts
//
// MREC-01 / D-MB-04: the one reader of a plugin record's stored MCP
// servers, `mcpServerConfigs` and `mcpBundle`. Every reader of a record's MCP
// servers goes through here: the built-in registration, the effective
// compatibility read, info, and the hooks bridge's server table.
//
// UF-1 / NFR-10: a record's plugin root must lie inside its own clone root
// before its stored servers are trusted: a git record's own
// `plugin-clones/<key>/` entry, any other record's marketplace root, which
// for a cloned marketplace must itself lie inside the scope's
// `sources/<marketplace>/` checkout. One check here guards a record's stored
// servers and, through them, the built-in registration. Every read takes a
// source that only `recordedServersSourceFor` builds, so the record and the
// marketplace name come from the marketplace record the check trusts. The
// check trusts a source only with the locations of the scope its marketplace
// record names. D-SI-01: a store that both scopes share is read as the user
// scope, and there a record that names the project scope is checked with the
// project's locations.
//
// The read changes nothing: it writes no file and no state, and it reaches no
// network (NFR-5). This module is outside BLOCK F's NETWORK_SEAMS, so it can
// import no git surface.

import { lstat } from "node:fs/promises";
import path from "node:path";

import { isPluginCloneKey, snapshotKeyOf } from "../../domain/clone-key.ts";
import {
  copyManifestBoundary,
  inPlaceManifestBoundary,
  type ManifestBoundary,
} from "../../domain/manifest-containment.ts";
import { recordLocations } from "../../persistence/scope-roots.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { ownValue } from "../../shared/own-key.ts";
import { assertPathInside } from "../../shared/path-safety.ts";

import type { RecordedMcpServers } from "../../domain/mcp-implementation.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { ExtensionState, PluginInstallRecord } from "../../persistence/state-io.ts";

/**
 * MREC-01: the MCP servers of `source`'s record, as stored. The values are
 * the record's own, so a caller must not change them. When the record's
 * plugin root is outside its owning clone root, the stored servers are
 * refused (UF-1, NFR-10): the answer is `unreadable`, so the stored
 * compatibility verdict stands, and the refusal goes to the `mcp` debug
 * channel.
 */
export async function recordedMcpServers(
  source: RecordedServersSource,
): Promise<RecordedMcpServers> {
  // UF-1 / NFR-10: stored servers name commands and arguments from the
  // plugin's own files, so they are trusted only for a contained root.
  if ((await recordedManifestBoundary(source)) === undefined) {
    hookDebugLog(
      `recorded MCP servers unreadable: cannot read the MCP servers of ${source.pluginName}@${source.marketplace.name}: uncontained`,
      "mcp",
    );
    return { kind: "unreadable" };
  }

  return {
    kind: "recorded",
    servers: source.record.mcpServerConfigs,
    bundle: source.record.mcpBundle,
  };
}

/**
 * D-PG6-07: the names of the MCP servers of the plugin that `marketplace`
 * lists under `pluginName`, read with `locations` through
 * `recordedMcpServers`, for the hooks bridge's server table. A record whose
 * servers are unreadable names none.
 */
export async function recordedMcpServerNames(
  locations: ScopedLocations,
  marketplace: Parameters<typeof recordedServersSourceFor>[1],
  pluginName: string,
): Promise<readonly string[]> {
  const recorded = await recordedMcpServers(
    recordedServersSourceFor(locations, marketplace, pluginName),
  );
  return recorded.kind === "unreadable" ? [] : recorded.servers.map(({ name }) => name);
}

/** Unique brand symbol; only `recordedServersSourceFor` builds a source. */
const RECORDED_SERVERS_SOURCE_BRAND: unique symbol = Symbol("RecordedServersSource");

/**
 * UF-1 / NFR-10: the plugin whose record's MCP servers are read. Only
 * `recordedServersSourceFor` builds one, so its marketplace name, plugin name,
 * and record come from one marketplace record, and its locations are those of
 * the scope whose state file the caller read.
 */
export interface RecordedServersSource {
  readonly [RECORDED_SERVERS_SOURCE_BRAND]: true;
  /**
   * The marketplace record that lists the plugin. Its `name` is the
   * `<marketplace>` of `<plugin>@<marketplace>`.
   */
  readonly marketplace: Pick<
    ExtensionState["marketplaces"][string],
    "name" | "scope" | "manifestPath" | "marketplaceRoot" | "source"
  >;
  readonly pluginName: string;
  /** The plugin record that `marketplace` lists under `pluginName`. */
  readonly record: PluginInstallRecord;
  /**
   * The locations of the scope whose state file holds the record and its
   * marketplace record. They name the clone root the record's plugin root
   * must lie in.
   */
  readonly locations: ScopedLocations;
}

/**
 * UF-1 / NFR-10: the servers source of `pluginName`, read with the record
 * that `marketplace` lists under that name and with `locations`, the
 * locations of the scope whose state file holds `marketplace`. Every caller
 * passes a plugin its marketplace record lists, so the throw for an unlisted
 * plugin marks a programming mistake.
 */
export function recordedServersSourceFor(
  locations: ScopedLocations,
  marketplace: RecordedServersSource["marketplace"] &
    Pick<ExtensionState["marketplaces"][string], "plugins">,
  pluginName: string,
): RecordedServersSource {
  const record = ownValue(marketplace.plugins, pluginName);
  if (record === undefined) {
    throw new Error(`the marketplace record ${marketplace.name} lists no plugin ${pluginName}`);
  }

  return {
    [RECORDED_SERVERS_SOURCE_BRAND]: true as const,
    marketplace,
    pluginName,
    record,
    locations,
  };
}

/**
 * D-PL2-23: the `plugin-clones/` entry that owns a record, or `undefined` when
 * the record runs in place in its marketplace. Records carry no source kind,
 * so `plugin-clones/` owns one only when it has `resolvedSha` and its root
 * lies under `plugin-clones/`.
 */
function cloneKeyOf(record: PluginInstallRecord, pluginClonesDir: string): string | undefined {
  const relative = path.relative(pluginClonesDir, record.resolvedSource);
  if (
    record.resolvedSha === undefined ||
    relative === "" ||
    relative.startsWith("..") ||
    path.isAbsolute(relative)
  ) {
    return undefined;
  }

  return relative.split(path.sep)[0];
}

/** A `dir` or `file` marketplace, whose root is the user's own directory. */
function isPathMarketplace(source: unknown): boolean {
  return (
    typeof source === "object" && source !== null && "kind" in source && source.kind === "path"
  );
}

/**
 * UF-1 / NFR-10: the one clone root a record's plugin root must lie in. It
 * comes from the locations of the scope its marketplace record names, and only
 * when the record belongs to the store that the source was read from
 * (D-SI-01). A cloned marketplace's root is taken from the
 * same state file as the record, so it must itself lie inside the scope's
 * checkout of that marketplace. Throws when the record names no such root.
 */
async function owningRoot(source: RecordedServersSource): Promise<string> {
  const { marketplace, record } = source;
  const locations = await recordLocations(source.locations, marketplace.scope);
  if (locations === undefined) {
    throw new Error(
      `the marketplace record ${marketplace.name} names the ${marketplace.scope} scope, not the ${source.locations.scope} scope`,
    );
  }

  if (record.snapshot !== undefined) {
    const key = snapshotKeyOf(record, locations.pluginClonesDir);
    if (key === undefined) {
      throw new Error("Invalid plugin snapshot owner.");
    }

    await assertPathInside(locations.scopeRoot, record.resolvedSource, "plugin snapshot");
    if (!(await lstat(record.resolvedSource)).isDirectory()) {
      throw new Error("Invalid plugin snapshot directory.");
    }

    return record.resolvedSource;
  }

  const cloneKey = cloneKeyOf(record, locations.pluginClonesDir);
  if (cloneKey !== undefined) {
    if (!isPluginCloneKey(cloneKey)) {
      throw new Error(`plugin root is not inside a plugin clone: ${cloneKey}`);
    }

    return locations.pluginCloneDir(cloneKey);
  }

  if (!isPathMarketplace(marketplace.source)) {
    const checkout = await locations.sourceCloneDir(marketplace.name);
    await assertPathInside(checkout, marketplace.marketplaceRoot, "marketplace root");
  }

  return marketplace.marketplaceRoot;
}

/**
 * UF-1 / NFR-10: the manifest boundary when the plugin root lies inside its
 * owning clone root, the record's `plugin-clones/<key>/` entry or its
 * marketplace root. A source whose store does not hold records of the scope
 * its marketplace record names is never contained. Reads no file but the path
 * segments it walks and, for a record of the other scope, those of the two
 * scope roots.
 */
export async function recordedManifestBoundary(
  source: RecordedServersSource,
): Promise<ManifestBoundary | undefined> {
  try {
    const root = await owningRoot(source);
    await assertPathInside(root, source.record.resolvedSource, "plugin root");
    return root === source.marketplace.marketplaceRoot
      ? inPlaceManifestBoundary(source.record.resolvedSource, root)
      : copyManifestBoundary(source.record.resolvedSource);
  } catch {
    // Any refusal, a traversal, a path outside, a symlinked segment, or a
    // root the record cannot own, leaves the plugin root uncontained.
    return undefined;
  }
}
