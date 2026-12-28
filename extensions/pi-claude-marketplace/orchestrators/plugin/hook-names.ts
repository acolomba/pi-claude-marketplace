import assert from "node:assert/strict";

import { hookNameHolders } from "../../domain/components/hooks/name-holder.ts";
import { componentPrefix } from "../../domain/name.ts";
import { forMessage } from "../../domain/workflow-script.ts";
import { isRecordedButDisabled } from "../../persistence/state-io.ts";
import { ownValue } from "../../shared/own-key.ts";

import type { HookNameClaim } from "../../domain/components/hooks/name-holder.ts";
import type { ExtensionState, PluginInstallRecord } from "../../persistence/state-io.ts";
import type { Scope } from "../../shared/types.ts";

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

/** Matches the enabled records that the router hydrates from this scope. */
export function recordedHookNameClaims(
  scope: Scope,
  state: ExtensionState,
): readonly HookNameClaim[] {
  const claims: HookNameClaim[] = [];
  for (const [marketplace, market] of Object.entries(state.marketplaces)) {
    if (market.scope !== scope) {
      continue;
    }

    for (const [plugin, record] of Object.entries(market.plugins)) {
      if (!isRecordedButDisabled(record) && record.resources.hooks.length > 0) {
        claims.push({ scope, key: `${plugin}@${marketplace}`, ...hookNameFacts(plugin, record) });
      }
    }
  }

  return claims;
}

/** Returns the plugin whose hooks run in place of the requested plugin's. */
export function otherHolderOf(
  claims: readonly HookNameClaim[],
  scope: Scope,
  key: string,
): HookNameClaim | undefined {
  const claim = claims.find((item) => item.scope === scope && item.key === key);
  if (claim === undefined) {
    return undefined;
  }

  const holder = hookNameHolders(claims).get(claim.prefix);
  return holder === claim ? undefined : holder;
}

/** Explains why a plugin's hooks do not run. */
export function hooksDoNotRun(holder: HookNameClaim): string {
  return `the hooks do not run: "${forMessage(holder.prefix)}" is also the name of ${forMessage(holder.key)} [${holder.scope}], and one plugin per name runs its hooks`;
}
