/**
 * @fileoverview How a typed Enable, Disable, Uninstall or Update ended, read from its row and
 * never from its text.
 */

import { shownVersion } from "./browser-text.ts";

import type { ResolvedRow } from "../../shared/notification-resolve.ts";
import type { PluginNotificationMessage, Reason } from "../../shared/notification-types.ts";

/** Why the command changed nothing, when the browser has words of its own for it. */
export type Refusal =
  | {
      /** Local decides the state against the change of Base (TUI-S68). */
      readonly kind: "overridden";
      /** What Local says. */
      readonly isEnabled: boolean;
    }
  /** Another plugin needs the one that Disable or Uninstall names. */
  | { readonly kind: "needed"; readonly action: "disable" | "uninstall" }
  /** More would go than the question of a removal named (PBL-08). */
  | { readonly kind: "changed" };

/** How an update ended, as far as its row says it. */
export type UpdateOutcome =
  | { readonly kind: "updated"; readonly from?: string; readonly to?: string }
  /** The marketplace offers nothing newer. */
  | { readonly kind: "current" };

export type ChangeOutcome = Refusal | UpdateOutcome;

/** Returns nothing for a row whose reasons are all that there is to say. */
export function changeOutcome(
  action: "enable" | "disable" | "uninstall",
  status: PluginNotificationMessage["status"],
  reasons: readonly Reason[],
): Refusal | undefined {
  if (action !== "enable" && reasons.includes("dependents remain")) {
    return { kind: "needed", action };
  }

  if (status !== "failed") {
    return undefined;
  }

  const isEnabled = reasons.includes("enabled in local layer");
  if (isEnabled || reasons.includes("disabled in local layer")) {
    return { kind: "overridden", isEnabled };
  }

  return action === "uninstall" && reasons.includes("concurrently updated")
    ? { kind: "changed" }
    : undefined;
}

/** Says what is still true of the plugin, and what the user can do. */
export function changeText(outcome: Refusal, name: string, causes: readonly string[]): string {
  if (outcome.kind === "changed") {
    return causes.join(" ");
  }

  if (outcome.kind === "needed") {
    const state = outcome.action === "disable" ? "enabled" : "installed";
    // The command names the plugins, and the order in which to change them.
    return [`${name} stays ${state}.`, ...causes.slice(0, 1)].join(" ");
  }

  const [state, does, wish] = outcome.isEnabled
    ? ["enabled", "enables", "disable"]
    : ["disabled", "disables", "enable"];
  return `${name} stays ${state}: Local ${does} it. Choose Local to ${wish} it.`;
}

/** Returns nothing for a row whose reasons are all that there is to say. */
export function updateOutcome(row: ResolvedRow): UpdateOutcome | undefined {
  if (row.status === "updated") {
    return { kind: "updated", from: row.from, to: row.to };
  }

  return row.status === "skipped" && row.reasons.includes("up-to-date")
    ? { kind: "current" }
    : undefined;
}

/** The versions behind the name of an updated plugin. Two equal ones would tell nothing. */
export function versionStep({
  from,
  to,
}: {
  readonly from?: string;
  readonly to?: string;
}): string {
  const [before, after] = [shownVersion(from), shownVersion(to)];
  return before && after && before !== after ? `: ${before} → ${after}` : "";
}
