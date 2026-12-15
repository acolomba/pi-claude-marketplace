// orchestrators/plugin/candidate-facts.ts
//
// SCACHE-01: the one place that turns a catalog entry's plugin files into a
// fact. A row is composed from the fact and reads no file of its own.

import { resolutionFor } from "../../domain/plugin-resolver.ts";
import { narrowProbeError } from "../../shared/probe-classifiers.ts";

import { resolveListCandidate } from "./list-candidate-version.ts";

import type { ManifestPluginEntry } from "../../domain/manifest-lookup.ts";
import type { ActiveMcpImplementation } from "../../domain/mcp-implementation.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { ExtensionState } from "../../persistence/state-io.ts";
import type { PluginFact } from "../../shared/completion-cache.ts";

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
        unsupported: resolved.state === "unavailable" ? [] : resolved.unsupported,
        notes: resolved.notes,
        ...(candidate.version !== undefined && { version: candidate.version }),
      };
    } catch (error: unknown) {
      return { kind: "failed", reason: narrowProbeError(error) };
    }
  };
}
