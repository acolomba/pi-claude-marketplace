// Every value in the rename map comes from the catalog author (D-CPL5-09).
import { ownValue } from "../shared/own-key.ts";

import { lookupDeclaredPlugin } from "./manifest-lookup.ts";
import { assertSafeName } from "./name.ts";

import type { MarketplaceManifestDocument } from "./manifest.ts";

/** What the marketplace says about a plugin name. */
export type CatalogFate =
  | { readonly kind: "listed" }
  | { readonly kind: "renamed"; readonly to: string }
  | { readonly kind: "removed" }
  | { readonly kind: "force-removed" }
  | { readonly kind: "unknown" };

function followRenames(
  map: Readonly<Record<string, unknown>>,
  plugin: string,
  listed: ReadonlySet<string>,
): CatalogFate {
  const visited = new Set<string>();
  let name = plugin;
  while (!visited.has(name)) {
    visited.add(name);
    const next = ownValue(map, name);
    if (next === null) {
      return { kind: "removed" };
    }

    if (typeof next !== "string" || next === "") {
      break;
    }

    if (listed.has(next)) {
      try {
        assertSafeName(next);
      } catch {
        return { kind: "unknown" };
      }

      return { kind: "renamed", to: next };
    }

    name = next;
  }

  return { kind: "unknown" };
}

/** Follows explicit renames before considering the catalog's removal policy. */
export function catalogFate(document: MarketplaceManifestDocument, plugin: string): CatalogFate {
  const { manifest, leftOutEntries } = document;
  if (lookupDeclaredPlugin(manifest, plugin).kind === "declared") {
    return { kind: "listed" };
  }

  const map = manifest.renames;
  if (
    typeof map === "object" &&
    map !== null &&
    !Array.isArray(map) &&
    Object.hasOwn(map, plugin)
  ) {
    // JSON objects have string keys. Each value is checked when following the chain.
    return followRenames(
      map as Record<string, unknown>,
      plugin,
      new Set(manifest.plugins.map((entry) => entry.name)),
    );
  }

  // An omitted entry could have been the plugin in question.
  return manifest.forceRemoveDeletedPlugins === true && leftOutEntries === 0
    ? { kind: "force-removed" }
    : { kind: "unknown" };
}

/** Describes an explicit rename or removal in the recorded marketplace. */
export function catalogFateNote(fate: CatalogFate, marketplace: string): string | undefined {
  switch (fate.kind) {
    case "renamed":
      return `Renamed to "${fate.to}" in the "${marketplace}" marketplace`;
    case "removed":
    case "force-removed":
      return `Removed from the "${marketplace}" marketplace`;
    case "listed":
    case "unknown":
      return undefined;
  }
}
