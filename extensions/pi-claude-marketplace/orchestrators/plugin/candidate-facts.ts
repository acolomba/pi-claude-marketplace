// orchestrators/plugin/candidate-facts.ts
//
// SCACHE-01: the one place that turns a catalog entry's plugin files into a
// fact, and the one reader and writer of the facts in the status cache.
// Text from an installed snapshot belongs to its record and stays out of that cache.

import { catalogFate, catalogFateNote } from "../../domain/catalog-renames.ts";
import {
  loadMarketplaceManifestDocument,
  type MarketplaceManifest,
} from "../../domain/manifest.ts";
import { pluginDisplay, type PluginDisplay } from "../../domain/plugin-display.ts";
import { resolutionFor } from "../../domain/plugin-resolver.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { narrowProbeError, narrowResolverNotes } from "../../shared/probe-classifiers.ts";

import { REAL_DEPENDENCY_DECLARATION_READER } from "./dependency-declaration-read.ts";
import { resolveListCandidate } from "./list-candidate-version.ts";
import { readInstalledManifest, type InstalledManifestOptions } from "./own-manifest-read.ts";

import type { ManifestPluginEntry } from "../../domain/manifest-lookup.ts";
import type { ActiveMcpImplementation } from "../../domain/mcp-implementation.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { ExtensionState } from "../../persistence/state-io.ts";
import type { CompletionCache, PluginFact, PluginFacts } from "../../shared/completion-cache.ts";

export type RowTexts = Pick<PluginDisplay, "displayName" | "description">;

/** D-CPL5-05: keep only the two texts used in inventory rows. */
export function rowTextsOf(entry: ManifestPluginEntry, fact: PluginFact | undefined): RowTexts {
  return inventoryTexts(entry, fact?.kind === "resolved" ? fact : undefined);
}

function inventoryTexts(
  entry: ManifestPluginEntry,
  manifest?: Readonly<Record<string, unknown>>,
): RowTexts {
  const { displayName, description } = pluginDisplay(entry, manifest);
  return {
    ...(displayName !== undefined && { displayName }),
    ...(description !== undefined && { description }),
  };
}

/** Ranking and installed rows need no file read when both texts are in the catalog. */
export async function readRowTexts(
  entry: ManifestPluginEntry,
  factOf: CatalogFacts["factOf"],
  installed?: InstalledManifestOptions,
): Promise<RowTexts> {
  const texts = rowTextsOf(entry, undefined);
  if (texts.displayName !== undefined && texts.description !== undefined) {
    return texts;
  }

  if (installed !== undefined) {
    const read = await readInstalledManifest(REAL_DEPENDENCY_DECLARATION_READER, installed);
    return read.kind === "readable" ? inventoryTexts(entry, read.manifest) : texts;
  }

  return rowTextsOf(entry, await factOf(entry));
}

function missingTexts(entry: ManifestPluginEntry, manifest: PluginDisplay | undefined): RowTexts {
  const catalog = pluginDisplay(entry, undefined);
  return {
    ...(catalog.displayName === undefined &&
      manifest?.displayName !== undefined && { displayName: manifest.displayName }),
    ...(catalog.description === undefined &&
      manifest?.description !== undefined && { description: manifest.description }),
  };
}

/** Where the plugin files of one marketplace record are, and for whom they are read. */
export interface PluginFactSource {
  readonly locations: ScopedLocations;
  readonly marketplace: Pick<
    ExtensionState["marketplaces"][string],
    "name" | "marketplaceRoot" | "source"
  >;
  readonly mcpImplementation: ActiveMcpImplementation;
}

/**
 * Returns the function that reads the fact of one catalog entry of the source's
 * marketplace. It never rejects: a read that throws gives a `failed` fact. It
 * reads local files only, and a git source with no clone gives `cold` (NFR-5).
 */
export function pluginFactReader(
  source: PluginFactSource,
): (entry: ManifestPluginEntry) => Promise<PluginFact> {
  const { locations, marketplace, mcpImplementation } = source;
  const marketplaceContext = {
    marketplaceRoot: marketplace.marketplaceRoot,
    marketplaceName: marketplace.name,
    marketplaceSource: marketplace.source,
  };

  return async (entry) => {
    try {
      const candidate = await resolveListCandidate(entry, marketplaceContext, locations);
      if (candidate.kind === "cold") {
        return { kind: "cold" };
      }

      const resolved = resolutionFor(candidate.resolved, mcpImplementation);
      return {
        kind: "resolved",
        state: resolved.state,
        ...missingTexts(entry, resolved.manifestDisplay),
        unsupported: resolved.state === "unavailable" ? [] : resolved.unsupported,
        reasons: resolved.state === "unavailable" ? [...narrowResolverNotes(resolved.notes)] : [],
        ...(candidate.version !== undefined && { version: candidate.version }),
      };
    } catch (error: unknown) {
      hookDebugLog(`plugin files of ${entry.name} not read: ${errorMessage(error)}`, "cache");
      return { kind: "failed", reason: narrowProbeError(error) };
    }
  };
}

/** The marketplace record whose catalog is read, and the cache that may hold its facts. */
export interface CatalogFactsOptions extends PluginFactSource {
  /** With none, every fact comes from the plugin files and nothing is kept. */
  readonly completionCache: CompletionCache | undefined;
  readonly marketplace: ExtensionState["marketplaces"][string];
}

/** One read of a catalog, with the facts of its entries. */
export interface CatalogFacts {
  readonly noteOf: (plugin: string) => string | undefined;
  readonly manifest: MarketplaceManifest;
  /** Returns the fact of one entry of `manifest`, and never rejects. */
  readonly factOf: (entry: ManifestPluginEntry) => Promise<PluginFact>;
  /** Keeps the facts that were read from the plugin files for the next read. */
  readonly save: () => Promise<void>;
}

async function openStore(options: CatalogFactsOptions): Promise<PluginFacts | undefined> {
  const { completionCache, locations, marketplace, mcpImplementation } = options;
  if (completionCache === undefined) {
    return undefined;
  }

  try {
    return await completionCache.openPluginFacts({
      cachePath: await locations.pluginCacheFile(marketplace.name),
      catalogPath: marketplace.manifestPath,
      clonesDirectory: locations.pluginClonesDir,
      marketplaceRoot: marketplace.marketplaceRoot,
      source: marketplace.source,
      mcpImplementation,
    });
  } catch (error: unknown) {
    hookDebugLog(`plugin cache of ${marketplace.name} not used: ${errorMessage(error)}`, "cache");
    return undefined;
  }
}

/**
 * Saves the facts, unless the path of the cache file is refused now. A run can
 * take seconds, and a folder on the path can become a link in that time
 * (D-PS-14, NFR-10).
 */
async function saveStore(
  { locations, marketplace }: CatalogFactsOptions,
  store: PluginFacts,
): Promise<void> {
  try {
    await locations.pluginCacheFile(marketplace.name);
  } catch (error: unknown) {
    hookDebugLog(`plugin cache of ${marketplace.name} not saved: ${errorMessage(error)}`, "cache");
    return;
  }

  await store.save();
}

/**
 * Reads the catalog of one marketplace record. A fact comes from the cache
 * while its check values hold, and from the plugin files otherwise (SCACHE-02).
 * A cache that cannot be used gives the direct reads (SCACHE-05). A catalog
 * that does not load throws as `loadMarketplaceManifestDocument` does.
 */
export async function readCatalogFacts(options: CatalogFactsOptions): Promise<CatalogFacts> {
  const store = await openStore(options);
  const document = await loadMarketplaceManifestDocument(options.marketplace.manifestPath);
  const { manifest } = document;
  function noteOf(plugin: string): string | undefined {
    return catalogFateNote(catalogFate(document, plugin), options.marketplace.name);
  }

  const readFact = pluginFactReader(options);

  // D-PS-14: the store finds a fact by its position in the catalog. When the
  // catalog changed between the open and the load, the positions are those of
  // the new catalog and the facts are those of the old one.
  if (store === undefined || !(await store.isCurrent())) {
    return { manifest, noteOf, factOf: readFact, save: () => Promise.resolve() };
  }

  const positions = new Map(manifest.plugins.map((entry, position) => [entry, position]));
  return {
    manifest,
    noteOf,
    factOf: async (entry) => {
      const position = positions.get(entry);
      if (position === undefined) {
        return readFact(entry);
      }

      const kept = await store.get(position);
      if (kept !== undefined) {
        return kept;
      }

      const fact = await readFact(entry);
      store.add(position, fact);
      return fact;
    },
    save: () => saveStore(options, store),
  };
}
