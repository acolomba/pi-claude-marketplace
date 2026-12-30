import assert from "node:assert/strict";

import { hookNameHolders } from "../../domain/components/hooks/name-holder.ts";
import { componentPrefix } from "../../domain/name.ts";
import { forMessage } from "../../domain/workflow-script.ts";
import { isRecordedButDisabled } from "../../persistence/state-io.ts";
import { ownValue } from "../../shared/own-key.ts";

import { appendCause } from "./update-row.ts";

import type { HooksRouting } from "../../bridges/hooks/index.ts";
import type { HookNameClaim } from "../../domain/components/hooks/name-holder.ts";
import type { ExtensionState, PluginInstallRecord } from "../../persistence/state-io.ts";
import type { RowNotes } from "../../shared/notification-run.ts";
import type {
  MarketplaceNotificationMessage,
  PluginNotificationMessage,
} from "../../shared/notification-types.ts";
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

/** The cache view needed to compare the effects of consecutive command results. */
export type HookNameReader = Pick<HooksRouting, "hookNameClaims">;

function hookChange(
  claim: HookNameClaim,
  claims: readonly HookNameClaim[],
  holders: ReadonlyMap<string, HookNameClaim>,
  previous: ReadonlyMap<string, HookNameClaim>,
): string | undefined {
  const holder = holders.get(claim.prefix);
  if (holder !== undefined && holder !== claim) {
    return hooksDoNotRun(holder);
  }

  const former = previous.get(claim.prefix);
  if (former === undefined || (former.key === claim.key && former.scope === claim.scope)) {
    return undefined;
  }

  if (
    !claims.some(
      (item) =>
        item.key === former.key && item.scope === former.scope && item.prefix === former.prefix,
    )
  ) {
    return undefined;
  }

  return `the hooks of ${forMessage(former.key)} [${former.scope}] no longer run: "${forMessage(claim.prefix)}" is also the name of this plugin, and one plugin per name runs its hooks`;
}

/** Compares holders at command start and after each marketplace cascade. */
export function watchHookNames(routing: HookNameReader): RowNotes {
  let previous = hookNameHolders(routing.hookNameClaims());
  return (marketplaces) => {
    const claims = routing.hookNameClaims();
    const holders = hookNameHolders(claims);

    function annotate(
      block: MarketplaceNotificationMessage,
      row: PluginNotificationMessage,
    ): PluginNotificationMessage {
      if (
        !row.needsReload ||
        (row.status !== "installed" &&
          row.status !== "partially-installed" &&
          row.status !== "reinstalled" &&
          row.status !== "updated")
      ) {
        return row;
      }

      const key = row.name.includes("@") ? row.name : `${row.name}@${block.name}`;
      const scope = row.scope ?? block.scope;
      const claim = claims.find((item) => item.key === key && item.scope === scope);
      const note = claim && hookChange(claim, claims, holders, previous);
      if (note === undefined) {
        return row;
      }

      return {
        ...row,
        cause: appendCause(row.cause, note),
        severity: row.severity === "error" ? "error" : "warning",
      };
    }

    const noted = marketplaces.map((block) => ({
      ...block,
      plugins: block.plugins.map((row) => annotate(block, row)),
    }));
    previous = holders;
    return noted;
  };
}
