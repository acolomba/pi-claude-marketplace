/** @fileoverview How a typed Enable or Disable ended, read from its row and never from its text. */

import type { PluginNotificationMessage, Reason } from "../../shared/notification-types.ts";

/** Why the command changed nothing, when the browser has words of its own for it. */
export type ChangeOutcome =
  | {
      /** Local decides the state against the change of Base (TUI-S68). */
      readonly kind: "overridden";
      /** What Local says. */
      readonly isEnabled: boolean;
    }
  /** An enabled plugin needs the one that Disable names. */
  | { readonly kind: "needed" };

/** Returns nothing for a row whose reasons are all that there is to say. */
export function changeOutcome(
  action: "enable" | "disable" | "uninstall",
  status: PluginNotificationMessage["status"],
  reasons: readonly Reason[],
): ChangeOutcome | undefined {
  if (status !== "failed") {
    return undefined;
  }

  const isEnabled = reasons.includes("enabled in local layer");
  if (isEnabled || reasons.includes("disabled in local layer")) {
    return { kind: "overridden", isEnabled };
  }

  return action === "disable" && reasons.includes("dependents remain")
    ? { kind: "needed" }
    : undefined;
}

/** Says what is still true of the plugin, and what the user can do. */
export function changeText(
  outcome: ChangeOutcome,
  name: string,
  causes: readonly string[],
): string {
  if (outcome.kind === "needed") {
    // The command names the plugins, and the order in which to disable them.
    return [`${name} stays enabled.`, ...causes.slice(0, 1)].join(" ");
  }

  const [state, does, wish] = outcome.isEnabled
    ? ["enabled", "enables", "disable"]
    : ["disabled", "disables", "enable"];
  return `${name} stays ${state}: Local ${does} it. Choose Local to ${wish} it.`;
}
