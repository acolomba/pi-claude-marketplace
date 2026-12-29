import { basename } from "node:path";

import { catalogFate } from "../../domain/catalog-renames.ts";
import { findDependents } from "../../domain/dependency-orphans.ts";
import { loadMarketplaceManifestDocument } from "../../domain/manifest.ts";
import { recordedMarketplaceNameRefusal } from "../../domain/name.ts";
import { isDeclaredEnabled, loadConfig } from "../../persistence/config-io.ts";
import { mergeScopeConfigs } from "../../persistence/config-merge.ts";
import {
  renamePluginConfigEntries,
  withPluginKeyChanges,
  type PluginKeyChange,
} from "../../persistence/config-write-back.ts";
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
  readonly to?: string;
  readonly newKey?: string;
  readonly refused?: true;
  readonly marketplace: string;
  readonly from: string;
  readonly installed: boolean;
  readonly key?: string;
  readonly neededBy?: string;
  readonly reasons: readonly ContentReason[];
  readonly cause?: Error;
}

interface Candidate {
  readonly declaredMarketplace: string;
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
      entries.push({
        marketplace,
        from: parsed.plugin,
        key,
        declaredMarketplace: parsed.marketplace,
      });
    }
  }

  const declaredByRecorded = new Map([...claims].map(([name, recorded]) => [recorded, name]));
  for (const { marketplace, plugin } of plan.pluginsToUninstall) {
    if (!excluded.has(marketplace)) {
      entries.push({
        marketplace,
        from: plugin,
        declaredMarketplace: declaredByRecorded.get(marketplace) ?? marketplace,
      });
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

export interface CatalogChangeRules {
  readonly refused?: ReadonlySet<string>;
  readonly swept?: ReadonlySet<string>;
}

function renameOf(
  entry: Candidate,
  installed: boolean,
  to: string,
  merged: MergedConfig,
  rules: CatalogChangeRules,
): CatalogChange | undefined {
  const { declaredMarketplace, ...candidate } = entry;
  const { key, marketplace, from } = candidate;
  const newKey = to + "@" + declaredMarketplace;
  // After a completed key write, a retry can still owe the old uninstall.
  const declaration = ownValue(merged.plugins, key ?? newKey);
  if (!declaration) {
    return undefined;
  }

  return {
    ...candidate,
    installed,
    to,
    newKey,
    reasons: ["renamed"],
    cause: new Error(`renamed to "${to}" in the marketplace "${marketplace}"`),
    ...(rules.refused?.has(from + "@" + marketplace) && { refused: true }),
  };
}

function whyOf(
  entry: Candidate,
  document: NonNullable<Awaited<ReturnType<typeof readCatalog>>>,
  installed: boolean,
  merged: MergedConfig,
  rules: CatalogChangeRules,
): CatalogChange | undefined {
  const fate = catalogFate(document, entry.from);
  if (fate.kind === "renamed") {
    return renameOf(entry, installed, fate.to, merged, rules);
  }

  const { marketplace, from, key } = entry;
  const change = {
    marketplace,
    from,
    ...(key && { key }),
    installed,
    reasons: ["removed from marketplace"],
  } as const;
  if (fate.kind === "removed") {
    return change;
  }

  if (
    fate.kind === "force-removed" &&
    (installed || rules.swept?.has(entry.from + "@" + entry.marketplace))
  ) {
    return {
      ...change,
      cause: new Error(
        `the marketplace "${entry.marketplace}" sets "forceRemoveDeletedPlugins" and no longer lists the plugin`,
      ),
    };
  }

  return undefined;
}

/** A move cannot switch an existing destination on or off. */
function destinationFor(
  change: CatalogChange,
  merged: MergedConfig,
  state: ExtensionState,
): CatalogChange {
  const { newKey, ...rest } = change;
  const { key, to, marketplace } = rest;
  if (!newKey || !key || !to) {
    return change;
  }

  const destination = ownValue(state.marketplaces[marketplace]?.plugins, to);
  const previous = ownValue(merged.plugins, key);
  if (destination && previous && destination.enabled !== isDeclaredEnabled(previous.entry)) {
    return rest;
  }

  return change;
}

/** Reads each candidate marketplace once, from its recorded path. */
export async function planCatalogChanges(
  args: {
    readonly merged: MergedConfig;
    readonly state: ExtensionState;
    readonly locations: ScopedLocations;
    readonly plan: ReconcilePlan;
  },
  rules: CatalogChangeRules = {},
): Promise<readonly CatalogChange[]> {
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
    const change = whyOf(entry, document, installed, merged, rules);
    if (change) {
      changes.push(destinationFor(change, merged, state));
    }
  }

  return protectDependencies(changes, state, locations);
}

function changedKeys(changes: readonly CatalogChange[]): PluginKeyChange[] {
  return changes.flatMap(({ key, newKey, refused }) =>
    key === undefined || refused ? [] : [{ from: key, ...(newKey && { to: newKey }) }],
  );
}

/** Preview both layers so a local override cannot expose the old base key. */
export function applyCatalogChanges(
  config: ScopeLoadOutcome,
  changes: readonly CatalogChange[],
): MergedConfig {
  const keys = changedKeys(changes);
  function changedLayer(layer: ConfigLoadResult): ScopeConfig {
    if (layer.status !== "valid") {
      return {};
    }

    return withPluginKeyChanges(layer.config, keys);
  }

  return mergeScopeConfigs(changedLayer(config.base), changedLayer(config.local));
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
      const paths = [locations.baseConfigJsonPath, locations.localConfigJsonPath];
      const layers = await Promise.all(
        paths.map(async (path) => ({ path, layer: await loadConfig(path) })),
      );
      for (const { path, layer } of layers) {
        file = basename(path);
        if (layer.status === "invalid") {
          throw new Error(layer.error);
        }
      }

      for (const { path, layer } of layers) {
        file = basename(path);
        if (
          layer.status === "valid" &&
          keys.some(({ from: key }) => Object.hasOwn(layer.config.plugins ?? {}, key))
        ) {
          assertLockHeld();
          // eslint-disable-next-line no-await-in-loop -- stop on the first failed write
          await renamePluginConfigEntries(layer.config, path, locations.scopeRoot, keys);
        }
      }
    });
    return undefined;
  } catch (error) {
    return { basename: file, error };
  }
}

function disabledReplacements(
  plan: ReconcilePlan,
  { merged, state }: { readonly merged: MergedConfig; readonly state: ExtensionState },
  replacements: ReadonlyMap<string, string>,
): ReconcilePlan["pluginsToInstall"] {
  const installs = [];
  for (const { key, marketplace, from: plugin } of candidates(merged, state, plan)) {
    if (!key || !replacements.has(plugin + "@" + marketplace)) {
      continue;
    }

    const declared = merged.plugins[key];
    if (
      declared &&
      !isDeclaredEnabled(declared.entry) &&
      !ownValue(state.marketplaces[marketplace]?.plugins, plugin)
    ) {
      installs.push({
        scope: plan.scope,
        marketplace,
        plugin,
        configSource: declared.source,
        disabledKey: key,
      } as const);
    }
  }

  return installs;
}

/** Include configured dependencies, which the ordinary orphan pass leaves installed. */
export function withCatalogChanges(
  plan: ReconcilePlan,
  changes: readonly CatalogChange[],
  scoped: { readonly merged: MergedConfig; readonly state: ExtensionState },
): ReconcilePlan {
  if (changes.length === 0) {
    return plan;
  }

  const keysToChange = changes.filter((change) => !change.installed && !change.refused);
  const uninstalls = new Map(
    plan.pluginsToUninstall.map((op) => [`${op.plugin}@${op.marketplace}`, op]),
  );
  const replacements = new Map<string, string>();
  const blocked = new Set<string>();
  for (const { marketplace, from, installed, neededBy, reasons, cause, to, refused } of changes) {
    if (refused) {
      uninstalls.delete(from + "@" + marketplace);
      blocked.add(`${to}@${marketplace}`);
      continue;
    }

    if (installed && neededBy === undefined) {
      if (to !== undefined) {
        const target = to + "@" + marketplace;
        replacements.set(target, replacements.get(target) ?? from);
      }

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

  // The ordinary planner skips disabled declarations without a record.
  // D-CPL5-09 keeps an installed plugin installed under its new name.
  const disabled = disabledReplacements(plan, scoped, replacements);
  return {
    ...plan,
    pluginsToUninstall: [...uninstalls.values()],
    pluginsToInstall: [...plan.pluginsToInstall, ...disabled].flatMap((op) => {
      const key = op.plugin + "@" + op.marketplace;
      const replaces = replacements.get(key);
      if (blocked.has(key)) {
        return [];
      }

      return [replaces ? { ...op, replaces } : op];
    }),
    ...(keysToChange.length > 0 && { keysToChange }),
  };
}
