import { basename } from "node:path";

import { catalogFate } from "../../domain/catalog-renames.ts";
import { findDependents } from "../../domain/dependency-orphans.ts";
import { loadMarketplaceManifestDocument } from "../../domain/manifest.ts";
import { recordedMarketplaceNameRefusal } from "../../domain/name.ts";
import { loadConfig } from "../../persistence/config-io.ts";
import { mergeScopeConfigs } from "../../persistence/config-merge.ts";
import { deletePluginConfigEntries } from "../../persistence/config-write-back.ts";
import { ownValue } from "../../shared/own-key.ts";
import { withExistingScopeLock } from "../../transaction/with-state-guard.ts";
import { buildScopeDeclarationIndex, withoutDisabledHolders } from "../plugin/dependency-index.ts";

import { marketplaceSourceClaims, parsePluginKey } from "./plan.ts";
import { plannedSourceMismatchSubject } from "./types.ts";

import type { ParsedSource } from "../../domain/source.ts";
import type { ConfigLoadResult, ScopeConfig } from "../../persistence/config-io.ts";
import type { MergedConfig, ScopeLoadOutcome } from "../../persistence/config-merge.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { ExtensionState } from "../../persistence/state-io.ts";
import type { ContentReason } from "../../shared/notification-types.ts";
import type { ReconcilePlan } from "./types.ts";

/** D-CPL5-09: only a change with a key edits the configuration. */
export interface CatalogChange {
  readonly marketplace: string;
  readonly from: string;
  readonly installed: boolean;
  readonly key?: string;
  readonly neededBy?: string;
  readonly reasons: readonly ContentReason[];
  readonly cause?: Error;
}

interface Candidate {
  readonly marketplace: string;
  readonly from: string;
  readonly key?: string;
}

function candidates(merged: MergedConfig, state: ExtensionState, plan: ReconcilePlan): Candidate[] {
  const claims = marketplaceSourceClaims(merged.marketplaces, state.marketplaces);
  const excluded = new Set([
    ...plan.marketplacesToAdd.map((op) => op.marketplace),
    ...plan.sourceMismatches.map(plannedSourceMismatchSubject),
  ]);
  const entries: Candidate[] = [];
  for (const key of Object.keys(merged.plugins)) {
    const parsed = parsePluginKey(key);
    if (parsed === undefined || excluded.has(parsed.marketplace)) {
      continue;
    }

    const marketplace = claims.get(parsed.marketplace);
    if (marketplace !== undefined) {
      entries.push({ marketplace, from: parsed.plugin, key });
    }
  }

  for (const { marketplace, plugin } of plan.pluginsToUninstall) {
    if (!excluded.has(marketplace)) {
      entries.push({ marketplace, from: plugin });
    }
  }

  return entries;
}

async function readCatalog(record: ExtensionState["marketplaces"][string]) {
  try {
    const document = await loadMarketplaceManifestDocument(record.manifestPath);
    // The state reader validates the stored source before reconciliation.
    return recordedMarketplaceNameRefusal(
      record.name,
      record.source as ParsedSource,
      document.manifest.name,
    ) === undefined
      ? document
      : undefined;
  } catch {
    // An unreadable catalog cannot authorize a removal.
    return undefined;
  }
}

/** Only an enabled holder can keep a declared plugin. An incomplete index protects all of them. */
async function protectDependencies(
  changes: readonly CatalogChange[],
  state: ExtensionState,
  locations: ScopedLocations,
): Promise<readonly CatalogChange[]> {
  const needsIndex = (change: CatalogChange): boolean =>
    change.installed && change.key !== undefined;
  if (!changes.some(needsIndex)) {
    return changes;
  }

  const index = await buildScopeDeclarationIndex({ state, locations });
  if (!index.ok) {
    return changes.filter((change) => !needsIndex(change));
  }

  const enabled = withoutDisabledHolders(index.index, index.candidates);
  return changes.map((change) => {
    if (!needsIndex(change)) {
      return change;
    }

    const { marketplace, from, installed, reasons } = change;
    const [neededBy] = findDependents(`${from}@${marketplace}`, enabled);
    return neededBy === undefined ? change : { marketplace, from, installed, reasons, neededBy };
  });
}

/** Reads each candidate marketplace once, from its recorded path. */
export async function planCatalogChanges(args: {
  readonly merged: MergedConfig;
  readonly state: ExtensionState;
  readonly locations: ScopedLocations;
  readonly plan: ReconcilePlan;
}): Promise<readonly CatalogChange[]> {
  const { merged, state, locations, plan } = args;
  const entries = candidates(merged, state, plan);
  const catalogs = new Map<string, ReturnType<typeof readCatalog>>();
  for (const { marketplace } of entries) {
    const record = ownValue(state.marketplaces, marketplace);
    if (record && !catalogs.has(marketplace)) {
      catalogs.set(marketplace, readCatalog(record));
    }
  }

  const changes: CatalogChange[] = [];
  for (const entry of entries) {
    // eslint-disable-next-line no-await-in-loop -- reads already started together, preserve config order
    const document = await catalogs.get(entry.marketplace);
    if (document === undefined) {
      continue;
    }

    const installed =
      ownValue(state.marketplaces[entry.marketplace]?.plugins, entry.from) !== undefined;
    const fate = catalogFate(document, entry.from);
    const change = { ...entry, installed, reasons: ["removed from marketplace"] } as const;
    if (fate.kind === "removed") {
      changes.push(change);
    } else if (fate.kind === "force-removed" && installed) {
      changes.push({
        ...change,
        cause: new Error(
          `the marketplace "${entry.marketplace}" sets "forceRemoveDeletedPlugins" and no longer lists the plugin`,
        ),
      });
    }
  }

  return protectDependencies(changes, state, locations);
}

function changedKeys(changes: readonly CatalogChange[]): string[] {
  return changes.flatMap((change) => (change.key === undefined ? [] : [change.key]));
}

/** Preview both layers so a local override cannot expose the old base key. */
export function applyCatalogChanges(
  config: ScopeLoadOutcome,
  changes: readonly CatalogChange[],
): MergedConfig {
  const keys = new Set(changedKeys(changes));
  function withoutKeys(layer: ConfigLoadResult): ScopeConfig {
    if (layer.status !== "valid") {
      return {};
    }

    return {
      ...layer.config,
      plugins: Object.fromEntries(
        Object.entries(layer.config.plugins ?? {}).filter(([key]) => !keys.has(key)),
      ),
    };
  }

  return mergeScopeConfigs(withoutKeys(config.base), withoutKeys(config.local));
}

/** Take only the affected keys out of a fresh read under the scope lock. */
export async function writeCatalogChanges(
  locations: ScopedLocations,
  changes: readonly CatalogChange[],
): Promise<{ readonly basename: string; readonly error: unknown } | undefined> {
  const keys = changedKeys(changes);
  if (keys.length === 0) {
    return undefined;
  }

  let file = "state.json";
  try {
    await withExistingScopeLock(locations, async (assertLockHeld) => {
      for (const path of [locations.baseConfigJsonPath, locations.localConfigJsonPath]) {
        file = basename(path);
        // eslint-disable-next-line no-await-in-loop -- finish the base layer before the local layer
        const layer = await loadConfig(path);
        if (layer.status === "invalid") {
          throw new Error(layer.error);
        }

        if (
          layer.status === "valid" &&
          keys.some((key) => Object.hasOwn(layer.config.plugins ?? {}, key))
        ) {
          assertLockHeld();
          // eslint-disable-next-line no-await-in-loop -- stop on the first failed write
          await deletePluginConfigEntries(layer.config, path, locations.scopeRoot, keys);
        }
      }
    });
    return undefined;
  } catch (error) {
    return { basename: file, error };
  }
}

/** Include configured dependencies, which the ordinary orphan pass leaves installed. */
export function withCatalogChanges(
  plan: ReconcilePlan,
  changes: readonly CatalogChange[],
): ReconcilePlan {
  if (changes.length === 0) {
    return plan;
  }

  const keysToChange = changes.filter((change) => !change.installed);
  const uninstalls = new Map(
    plan.pluginsToUninstall.map((op) => [`${op.plugin}@${op.marketplace}`, op]),
  );
  for (const { marketplace, from, installed, neededBy, reasons, cause } of changes) {
    if (installed && neededBy === undefined) {
      uninstalls.set(`${from}@${marketplace}`, {
        scope: plan.scope,
        marketplace,
        plugin: from,
        keepData: true,
        reasons,
        ...(cause && { cause }),
      });
    }
  }

  return {
    ...plan,
    pluginsToUninstall: [...uninstalls.values()],
    ...(keysToChange.length > 0 && { keysToChange }),
  };
}
