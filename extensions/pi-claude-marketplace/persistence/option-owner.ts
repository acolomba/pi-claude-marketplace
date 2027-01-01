// persistence/option-owner.ts
//
// D-PO-06: whose saved option values a plugin gets. They belong to the plugin
// name and the source of its marketplace, and the marketplace name is for the
// reader only.
//
// The owner is computed at each lookup from the marketplace record that stands
// beside the plugin's record, and it is stored nowhere. A stored key would keep
// the values of a source that the marketplace no longer has.
//
// A source that is a folder is asked for its real path, so a link to a folder and
// the folder give one key. The module is in `persistence/` because it reads the
// file system.

import { realpathSync } from "node:fs";
import path from "node:path";

import { sourceIdentityOf } from "../domain/source-identity.ts";
import { parsePluginSource } from "../domain/source.ts";

import type { OptionOwner } from "../domain/option-values.ts";

/** The members of a marketplace record that say where it comes from. */
export interface MarketplaceOrigin {
  readonly name: string;
  /** The recorded source, as text or as the stored object. */
  readonly source: unknown;
  readonly marketplaceRoot: string;
  readonly manifestPath: string;
}

/**
 * The real path of `place`. When it does not exist, the parts that are missing
 * follow the real path of the parent that does, so a folder below a link keeps
 * its key while it is gone.
 */
function realPathOf(place: string): string {
  try {
    return realpathSync.native(place);
  } catch {
    const parent = path.dirname(place);
    return parent === place ? place : path.join(realPathOf(parent), path.basename(place));
  }
}

/**
 * The real path that stands for a marketplace on disk: its folder, or its
 * catalog file when that is not the standard one of the folder. Two catalog
 * files of one folder have one `marketplaceRoot`, and they are two sources.
 */
function placeOf({ marketplaceRoot, manifestPath }: MarketplaceOrigin): string {
  const standard = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
  return realPathOf(manifestPath === standard ? marketplaceRoot : manifestPath);
}

/** Gives the owner of the saved option values of `plugin` in the marketplace of a record. */
export function optionOwnerOf(plugin: string, marketplace: MarketplaceOrigin): OptionOwner {
  return optionOwnersOf(marketplace)(plugin);
}

/** Snapshot the source once, even when a local path is a link that can change. */
export function optionOwnersOf(marketplace: MarketplaceOrigin): (plugin: string) => OptionOwner {
  const { name } = marketplace;
  const source = parsePluginSource(marketplace.source);
  const place = source.kind === "path" ? placeOf(marketplace) : "";
  const identity = sourceIdentityOf(source, place);
  return (plugin) => ({
    id: `${plugin}@${name}`,
    key: `${plugin}@${identity}`,
    marketplace: name,
  });
}
