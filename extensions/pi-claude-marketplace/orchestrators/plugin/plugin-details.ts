import { lookupDeclaredPlugin } from "../../domain/manifest-lookup.ts";
import { loadMarketplaceManifest } from "../../domain/manifest.ts";
import { assertRecordedMarketplaceName } from "../../domain/name.ts";
import { pluginDisplay, type PluginDisplay } from "../../domain/plugin-display.ts";
import { parseEntrySource, type ParsedSource } from "../../domain/source.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { loadState } from "../../persistence/state-io.ts";
import { ownValue } from "../../shared/own-key.ts";

import {
  offeredManifestBoundary,
  readBoundedManifest,
  readShownManifest,
  type OwnManifestReader,
} from "./own-manifest-read.ts";

import type { Scope } from "../../shared/types.ts";

/** Reads the selected plugin's display fields without fetching a missing clone. */
export function createLoadPluginDetails(reader: OwnManifestReader) {
  return async (
    cwd: string,
    scope: Scope,
    marketplace: string,
    plugin: string,
  ): Promise<PluginDisplay> => {
    const locations = locationsFor(scope, cwd);
    const state = await loadState(locations.extensionRoot);
    const record = ownValue(state.marketplaces, marketplace);
    if (record === undefined) {
      return {};
    }

    const catalog = await loadMarketplaceManifest(record.manifestPath);
    assertRecordedMarketplaceName(record.name, record.source as ParsedSource, catalog.name);
    const lookup = lookupDeclaredPlugin(catalog, plugin);
    if (lookup.kind === "absent") {
      return {};
    }

    const { entry } = lookup;
    const boundary = await offeredManifestBoundary(reader, {
      marketplaceRoot: record.marketplaceRoot,
      source: parseEntrySource(entry.source),
      locations,
    });
    const offered =
      boundary === undefined ? undefined : await readBoundedManifest(reader, boundary);
    return pluginDisplay(entry, await readShownManifest(reader, offered, undefined));
  };
}
