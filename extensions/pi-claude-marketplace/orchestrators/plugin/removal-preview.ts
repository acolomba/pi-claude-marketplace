/** @fileoverview What a change of an installed plugin affects, read offline and without a lock. */

import { findDependents } from "../../domain/dependency-orphans.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { loadState } from "../../persistence/state-io.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { ownValue } from "../../shared/own-key.ts";

import { buildScopeDeclarationIndex, withoutDisabledHolders } from "./dependency-index.ts";

import type { Scope } from "../../shared/types.ts";

/** The plugins of one scope that need a plugin, or why nobody can tell. */
export type InstalledDependents =
  | {
      readonly kind: "known";
      /** By `name@marketplace` key. `enabled` counts as Disable does (`withoutDisabledHolders`). */
      readonly plugins: readonly { readonly key: string; readonly enabled: boolean }[];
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

    const enabled = withoutDisabledHolders(read.index, read.candidates);
    const dependents = findDependents(target, read.index);
    return {
      kind: "known",
      plugins: dependents.map((key) => ({ key, enabled: enabled.has(key) })),
    };
  } catch (error: unknown) {
    hookDebugLog(`dependents of ${target} not read: ${errorMessage(error)}`, "browse");
    return { kind: "unknown" };
  }
}
