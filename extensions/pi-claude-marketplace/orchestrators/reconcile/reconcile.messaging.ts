import { renderDependentKeys } from "../../domain/dependencies.ts";
import {
  type ContentReason,
  type PluginDisabledMessage,
  type PluginFailedMessage,
  type PluginInstalledMessage,
  type PluginPartiallyInstalledMessage,
  type PluginPartiallyUpgradableMessage,
  type PluginUninstalledMessage,
  type PluginUpdatedMessage,
  type PluginUpdateSkippedMessage,
  type PluginWillDisableMessage,
  type PluginWillEnableMessage,
  type PluginWillInstallMessage,
  type PluginWillUninstallMessage,
  type PluginWillUpdateMessage,
} from "../../shared/notification-types.ts";

import type { LayerMarketplaceGap } from "../../persistence/config-merge.ts";
import type { CommandContext } from "../../shared/notify-context.ts";
import type { Scope } from "../../shared/types.ts";

// ---------------------------------------------------------------------------
// Pending diff: pending-tense rows.
// ---------------------------------------------------------------------------

/**
 * The plugin-row statuses the pending diff emits. A catalog removal gives
 * `will uninstall` a reason and a possible cause (D-CPL5-09). A change to
 * the config alone reads `skipped`. Only `will uninstall` carries the
 * recorded version (PRN-02), and `will update` carries the catalog move's
 * `from → to` (D-14). The `failed`
 * row (source-mismatch dangling reference) carries its `reasons` via the shared
 * row grammar. The two blocked moves (D-12) carry update's rows: `skipped` is
 * a move a dependent's range holds, with its cause line, and
 * `partially-upgradable` is a move that would drop components without consent.
 */
type PendingStatus =
  | "will install"
  | "will uninstall"
  | "will enable"
  | "will disable"
  | "will update"
  | "skipped"
  | "partially-upgradable"
  | "failed";

export type PendingMsg =
  | PluginWillInstallMessage
  | PluginWillUninstallMessage
  | PluginWillEnableMessage
  | PluginWillDisableMessage
  | PluginWillUpdateMessage
  | PluginUpdateSkippedMessage
  | PluginPartiallyUpgradableMessage
  | PluginFailedMessage;

/**
 * D-04 / D-05: the pending diff's `CommandContext`. `Messaging.label` is the
 * human operation name `"Reconcile pending"`. The `rowPolicies` map is total over
 * `PendingStatus` (D-10).
 */
export const PENDING_CONTEXT = {
  Messaging: { label: "Reconcile pending" },
  rowPolicies: {
    "will install": { markers: false, contentReasons: false },
    "will uninstall": { markers: false, contentReasons: true },
    "will enable": { markers: false, contentReasons: false },
    "will disable": { markers: false, contentReasons: false },
    "will update": { markers: false, contentReasons: true },
    skipped: { markers: false, contentReasons: true },
    "partially-upgradable": { markers: false, contentReasons: true },
    failed: { markers: false, contentReasons: true },
  },
} as const satisfies CommandContext<PendingStatus>;

// ---------------------------------------------------------------------------
// Applied cascade: realized transition rows.
// ---------------------------------------------------------------------------

/**
 * The plugin-row statuses `apply`'s applied cascade emits. A successful
 * enable re-materializes via install, so it surfaces as `installed`
 * (RECON-04); there is no separate `enabled` row status.
 *
 * BFILL-01 / D-68-04 / D-08: `partially-installed` widens this reconcile-local
 * closed set so a growth move that only PARTIALLY re-materializes a plugin (its
 * re-resolved unsupported set is still non-empty) surfaces as a
 * `(partially-installed)` row. A FULLY promoted plugin reuses the `installed`
 * row. The `partially-installed` literal already exists in the global
 * `PLUGIN_STATUSES` set; only this narrow applied set widens here.
 *
 * D-08 / D-12: `apply`'s catalog convergence adds update's rows. A realized
 * move is `updated` (or `partially-installed` when a record already installed
 * partial drops a kind), a move a dependent's range holds is `skipped` with
 * its cause line, and a move that would drop components without consent is
 * `partially-upgradable` -- the same two blocked rows `pending` lists.
 */
type ReconcileAppliedStatus =
  | "installed"
  | "uninstalled"
  | "disabled"
  | "failed"
  | "partially-installed"
  | "updated"
  | "skipped"
  | "partially-upgradable";

export type ReconcileAppliedMsg =
  | PluginInstalledMessage
  | PluginUninstalledMessage
  | PluginDisabledMessage
  | PluginFailedMessage
  | PluginPartiallyInstalledMessage
  | PluginUpdatedMessage
  | PluginUpdateSkippedMessage
  | PluginPartiallyUpgradableMessage;

/**
 * LOAD-01: the brace of the load-time dependency-disable row, owned here beside
 * the row it rides. The token names the condition; the remedy naming the
 * dependency and the dependent rides the row's cause line, which is the only
 * channel in this grammar that interpolates an identifier.
 */
export const DEPENDENCY_UNSATISFIED_ROW_REASONS = [
  "dependency unsatisfied",
] as const satisfies readonly ContentReason[];

/**
 * LOAD-01: the brace of the same row on its version arm. A separate constant
 * rather than a second member of the brace above: exactly one of the two tokens
 * rides any given row, and which one is decided by the unsatisfied kind.
 */
export const DEPENDENCY_VERSION_UNSATISFIED_ROW_REASONS = [
  "dependency version unsatisfied",
] as const satisfies readonly ContentReason[];

/**
 * D-04 / D-05: the applied cascade's `CommandContext`. `Messaging.label` is the
 * human operation name `"Reconcile"`. The `rowPolicies` map is total over
 * `ReconcileAppliedStatus` (D-10). Both reconcile contexts reuse the shared
 * closed reason set (`notify-reasons.ts`); the one reason reconcile owns is the
 * load-time `dependency unsatisfied` brace declared above. An `(uninstalled)`
 * row shows its reasons, because a removal that left a workflow file in place
 * says `{workflow kept}` (D-SI-02 / WISO-04).
 */
export const RECONCILE_APPLIED_CONTEXT = {
  Messaging: { label: "Reconcile" },
  rowPolicies: {
    installed: { markers: true, contentReasons: true },
    "partially-installed": { markers: true, contentReasons: true },
    uninstalled: { markers: false, contentReasons: true },
    disabled: { markers: false, contentReasons: true },
    failed: { markers: false, contentReasons: true },
    updated: { markers: true, contentReasons: true },
    skipped: { markers: false, contentReasons: true },
    "partially-upgradable": { markers: false, contentReasons: true },
  },
} as const satisfies CommandContext<ReconcileAppliedStatus>;

// ---------------------------------------------------------------------------
// Load-time layer check: the cause of a layer missing a marketplace.
// ---------------------------------------------------------------------------

const LAYER_CONFIGS = {
  base: "claude-plugins.json",
  local: "claude-plugins.local.json",
} as const;

/**
 * LAYER-06 / D-MF-03: the cause line of a layer that declares plugins whose
 * marketplace only the other layer declares. It names each config and its
 * file, the plugins, and the repair: declare the marketplace in that layer too,
 * or remove the plugins from its config. The repair names the scope, because
 * `marketplace add` writes the user scope when `--scope` is absent. The keys
 * come from a user file, so they render through `renderDependentKeys`, which
 * counts them when one could forge the sentence. No source and no path is
 * interpolated (T-53-02-02).
 */
export function composeLayerMarketplaceCause(gap: LayerMarketplaceGap, scope: Scope): string {
  const other = gap.layer === "local" ? "base" : "local";
  const one = gap.keys.length === 1;
  const flags = `${gap.layer === "local" ? " --local" : ""} --scope ${scope}`;
  return (
    `The ${gap.layer} config (${LAYER_CONFIGS[gap.layer]}) declares ${renderDependentKeys(gap.keys)}, ` +
    `but only the ${other} config (${LAYER_CONFIGS[other]}) declares ` +
    `${one ? "its marketplace" : "their marketplaces"}. ` +
    `Run /claude:plugin marketplace add <source>${flags} with the source the ${other} config declares, ` +
    `or remove ${one ? "the plugin" : "the plugins"} from the ${gap.layer} config.`
  );
}

/**
 * D-NBC-06: the cause line of a scope whose base config is absent while its
 * plan would remove a plugin or a marketplace. It says nothing changed and
 * gives the two repairs: restore the file, or let `reset --keep-data` write it
 * from the recorded state (RST-06). No path is interpolated (T-53-02-02).
 */
export function composeMissingBaseConfigCause(scope: Scope): string {
  return (
    `The base config (${LAYER_CONFIGS.base}) is missing, so applying the configs would remove ` +
    `plugins or marketplaces that state.json records. Nothing was changed. ` +
    `Restore ${LAYER_CONFIGS.base}, or run /claude:plugin reset --scope ${scope} --keep-data ` +
    `to write it from state.json.`
  );
}
