import { RECONCILE_APPLIED_CONTEXT } from "../reconcile/reconcile.messaging.ts";

import type { CommandContext } from "../../shared/notify-context.ts";

/**
 * D-NBC-01: the applied cascade of a reset run. Reset rebuilds through
 * apply's step code, so it reports apply's rows under apply's row policies,
 * sharing each policy object so one owner keeps the row rules, and the tally
 * label is its own. The one exception is `(uninstalled)`: under `--keep-data`
 * that row says `{data kept}`, as uninstall's row does (D-NBC-02, DATA-01).
 * Without the flag the row has no reason, so its output does not change.
 * Markers stay off, as they are in apply and in uninstall.
 */
export const RESET_APPLIED_CONTEXT = {
  Messaging: { label: "Reset" },
  rowPolicies: {
    ...RECONCILE_APPLIED_CONTEXT.rowPolicies,
    uninstalled: { markers: false, contentReasons: true },
  },
} as const satisfies CommandContext<keyof (typeof RECONCILE_APPLIED_CONTEXT)["rowPolicies"]>;
