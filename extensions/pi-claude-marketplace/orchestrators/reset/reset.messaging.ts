// fallow-ignore-file unused-file -- consumed once index.ts composes the reset command (D-NBC-01)
import { RECONCILE_APPLIED_CONTEXT } from "../reconcile/reconcile.messaging.ts";

import type { CommandContext } from "../../shared/notify-context.ts";

/**
 * D-NBC-01: the applied cascade of a reset run. Reset rebuilds through
 * apply's step code, so it reports apply's rows under apply's row policies,
 * shared by reference so one owner keeps the row rules, and only the tally
 * label is its own.
 */
export const RESET_APPLIED_CONTEXT = {
  Messaging: { label: "Reset" },
  rowPolicies: RECONCILE_APPLIED_CONTEXT.rowPolicies,
} as const satisfies CommandContext<keyof (typeof RECONCILE_APPLIED_CONTEXT)["rowPolicies"]>;
