import { loadMarketplaceManifest } from "../../domain/manifest.ts";
import { manifestNameRefusal } from "../../domain/name.ts";
import { parsePluginSource, samePlannedSource } from "../../domain/source.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { loadState } from "../../persistence/state-io.ts";
import { ownValue } from "../../shared/own-key.ts";
import { resolvesToRecord } from "../marketplace/add.ts";

import type { Scope } from "../../shared/types.ts";

/** A plugin qualified by its selected marketplace. */
export interface CatalogSelection {
  readonly plugin: string;
  readonly marketplace: string;
  readonly expectedSource?: string;
}

/** Accepts only the git address forms of a direct install. */
export function isInstallAddress(text: string): boolean {
  const source = parsePluginSource(text);
  return (
    (source.kind === "github" || source.kind === "url") &&
    (/^https:\/\/[^/@]+\//.test(text) || text.startsWith("git@") || !text.includes(":"))
  );
}

/** Refuses an invalid plugin name before a marketplace add can run. */
export function isBarePlugin(text: string): boolean {
  return !text.includes("@") && manifestNameRefusal(text) === undefined;
}

function choose(matches: CatalogSelection[]): CatalogSelection | { readonly message: string } {
  const [only, ...others] = matches;
  if (!only) {
    return { message: "No plugin matches in the added marketplaces." };
  }

  if (others.length === 0) {
    return only;
  }

  const ids = matches
    .map(({ plugin, marketplace }) => `${plugin}@${marketplace}`)
    .sort((left, right) => left.localeCompare(right));
  return { message: `Choose one plugin: ${ids.join(", ")}.` };
}

/** Tests both the typed source and the location of a relative path. */
export function matchesInstallSource(
  record: Parameters<typeof resolvesToRecord>[0] | undefined,
  source: string,
  cwd: string,
): record is Parameters<typeof resolvesToRecord>[0] {
  return (
    record !== undefined &&
    samePlannedSource(record.source, source) === "same" &&
    resolvesToRecord(record, source, cwd)
  );
}

/** Reads the catalogs visible to an install, giving a project record priority by name. */
export async function selectInstallPlugin(
  cwd: string,
  scope: Scope,
  plugin: string,
  added?: { name: string; source: string },
): Promise<CatalogSelection | { readonly message: string }> {
  const user = await loadState(locationsFor("user", cwd).extensionRoot);
  const project =
    scope === "project" ? await loadState(locationsFor("project", cwd).extensionRoot) : undefined;
  const records = project ? { ...user.marketplaces, ...project.marketplaces } : user.marketplaces;

  if (added) {
    const record = ownValue(records, added.name);
    if (!matchesInstallSource(record, added.source, cwd)) {
      return {
        message: `The marketplace "${added.name}" in this scope does not match that source.`,
      };
    }

    if (isBarePlugin(plugin)) {
      return { plugin, marketplace: added.name, expectedSource: added.source };
    }

    const { plugins } = await loadMarketplaceManifest(record.manifestPath);
    return choose(
      plugins.map(({ name }) => ({
        plugin: name,
        marketplace: added.name,
        expectedSource: added.source,
      })),
    );
  }

  const matches: CatalogSelection[] = [];
  for (const [marketplace, record] of Object.entries(records)) {
    // eslint-disable-next-line no-await-in-loop -- read one catalog at a time to bound memory
    const manifest = await loadMarketplaceManifest(record.manifestPath).catch(() => undefined);
    if (!manifest) {
      return { message: `Cannot search "${marketplace}". Give the full plugin@marketplace name.` };
    }

    if (manifest.plugins.some((entry) => entry.name === plugin)) {
      matches.push({ plugin, marketplace });
    }
  }

  return choose(matches);
}
