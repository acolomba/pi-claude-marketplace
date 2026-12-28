import assert from "node:assert/strict";

import { componentPrefix } from "../../domain/name.ts";
import { ownValue } from "../../shared/own-key.ts";

import type { HookNameClaim } from "../../domain/components/hooks/name-holder.ts";
import type { ExtensionState, PluginInstallRecord } from "../../persistence/state-io.ts";

/** Uses the original install time even after an update or re-enable. */
export function hookNameFacts(
  plugin: string,
  record: PluginInstallRecord,
): Pick<HookNameClaim, "prefix" | "installedAt"> {
  return { prefix: componentPrefix(plugin, record), installedAt: record.installedAt };
}

/** Reads the record just saved by the command that fills the hooks cache. */
export function savedHookNameFacts(
  state: ExtensionState,
  marketplace: string,
  plugin: string,
): Pick<HookNameClaim, "prefix" | "installedAt"> {
  const market = ownValue(state.marketplaces, marketplace);
  assert.ok(market);
  const record = ownValue(market.plugins, plugin);
  assert.ok(record);
  return hookNameFacts(plugin, record);
}
