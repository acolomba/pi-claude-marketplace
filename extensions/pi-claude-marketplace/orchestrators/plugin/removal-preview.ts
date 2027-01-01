/** @fileoverview What a change of an installed plugin affects, read offline and without a lock. */

import { findDependents, pruneOrphans } from "../../domain/dependency-orphans.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { loadState } from "../../persistence/state-io.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { ownValue } from "../../shared/own-key.ts";

import {
  buildScopeDeclarationIndex,
  declaredNeeders,
  withoutDisabledHolders,
} from "./dependency-index.ts";
import { loadTargetLayers, localOnlyMarketplaceRefusal } from "./shared.ts";

import type { Scope } from "../../shared/types.ts";

/** A plugin that still needs a plugin the user wants to remove. */
export interface Dependent {
  readonly key: string;
  readonly enabled: boolean;
}

/** A new dependent or one that is enabled again needs fresh consent. */
export function hasNewDependents(
  current: readonly Dependent[],
  confirmed: readonly Dependent[] = [],
): boolean {
  const shown = new Map(confirmed.map(({ key, enabled }) => [key, enabled]));
  return current.some(({ key, enabled }) => !shown.has(key) || (enabled && !shown.get(key)));
}

/** The plugins of one scope that need a plugin, or why nobody can tell. */
export type InstalledDependents =
  | {
      readonly kind: "known";
      /** By `name@marketplace` key. `enabled` counts as Disable does (`withoutDisabledHolders`). */
      readonly plugins: readonly Dependent[];
      /** What goes with the plugin when Prune is on, as the sweep of the command finds it. */
      readonly pruned: readonly string[];
      /** The declared plugins for which this one stays, because nothing declares it (D-MF-03). */
      readonly needers: readonly string[];
    }
  | {
      readonly kind: "unknown";
      /** The plugin whose dependencies cannot be read. */
      readonly declarer?: string;
    };

export interface DependentsQuery {
  readonly cwd: string;
  readonly scope: Scope;
  readonly plugin: string;
  readonly marketplace: string;
}

/**
 * Reads who needs a plugin of one scope. Nothing comes back for a plugin that the
 * scope does not have. A failed read is an answer of its own and never throws, so
 * that whatever else is known of the plugin still shows.
 */
export async function readDependents(
  query: DependentsQuery,
): Promise<InstalledDependents | undefined> {
  const { cwd, scope, plugin, marketplace } = query;
  const target = `${plugin}@${marketplace}`;
  try {
    const locations = locationsFor(scope, cwd);
    const state = await loadState(locations.extensionRoot);
    const plugins = ownValue(state.marketplaces, marketplace)?.plugins;
    if (plugins === undefined || !Object.hasOwn(plugins, plugin)) {
      return undefined;
    }

    const read = await buildScopeDeclarationIndex({ state, locations, exclude: target });
    if (!read.ok) {
      return { kind: "unknown", declarer: read.declarer };
    }

    const layers = await loadTargetLayers({ locations, local: false });
    if (layers.kind === "unreadable") {
      hookDebugLog(`dependents of ${target} not read: a configuration is invalid`, "browse");
      return { kind: "unknown" };
    }

    const { index, candidates } = read;
    const enabled = withoutDisabledHolders(index, candidates);
    const needers = declaredNeeders(target, enabled, {
      target: layers.current,
      other: layers.other,
    });
    return {
      kind: "known",
      plugins: findDependents(target, index).map((key) => ({ key, enabled: enabled.has(key) })),
      pruned: pruneOrphans(candidates, index, new Set([target])),
      needers: [...needers.target, ...needers.other].sort((a, b) => a.localeCompare(b)),
    };
  } catch (error: unknown) {
    hookDebugLog(`dependents of ${target} not read: ${errorMessage(error)}`, "browse");
    return { kind: "unknown" };
  }
}

/** Orders enabled holders before their dependencies. Each disable rechecks its target under lock. */
export async function disableTargets(
  cwd: string,
  scope: Scope,
): Promise<readonly (Omit<DependentsQuery, "cwd"> & { local: boolean })[]> {
  const locations = locationsFor(scope, cwd);
  const state = await loadState(locations.extensionRoot).catch(() => {
    throw new Error(`Cannot read the ${scope} plugin records.`);
  });
  const graph = await buildScopeDeclarationIndex({ state, locations });
  if (!graph.ok) {
    throw graph.cause;
  }

  const layers = await loadTargetLayers({ locations, local: false });
  if (layers.kind === "unreadable") {
    throw new Error(
      `Cannot disable all plugins with an invalid configuration in the ${scope} scope.`,
    );
  }

  const { current, other, targetIsLocal } = layers;
  const { index } = graph;
  const pending = new Map(
    graph.candidates
      .filter(({ record }) => record.enabled)
      .map((candidate) => [candidate.key, candidate]),
  );
  const targets: { plugin: string; marketplace: string; scope: Scope; local: boolean }[] = [];
  function visit(key: string): void {
    const candidate = pending.get(key);
    if (!candidate) {
      return;
    }

    pending.delete(key);
    for (const dependent of findDependents(key, index)) {
      visit(dependent);
    }

    const local = ownValue(other.plugins, key);
    targets.push({
      plugin: candidate.plugin,
      marketplace: candidate.marketplace.name,
      scope,
      local:
        localOnlyMarketplaceRefusal(
          { current, other, targetIsLocal },
          candidate.marketplace.name,
        ) !== undefined ||
        (local !== undefined && (local.enabled === true || !ownValue(current.plugins, key))),
    });
  }

  for (const key of pending.keys()) {
    visit(key);
  }

  return targets;
}
