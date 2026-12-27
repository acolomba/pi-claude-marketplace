/** @fileoverview How a typed Enable or Disable ended, read from its row and never from its text. */

import type { PluginNotificationMessage, Reason } from "../../shared/notification-types.ts";

/** Local decides the state against the change of Base, so the command changed nothing (TUI-S68). */
export interface ChangeOutcome {
  readonly kind: "overridden";
  /** What Local says. */
  readonly isEnabled: boolean;
}

/** Returns nothing for a row whose reasons are all that there is to say. */
export function changeOutcome(
  status: PluginNotificationMessage["status"],
  reasons: readonly Reason[],
): ChangeOutcome | undefined {
  if (status !== "failed") {
    return undefined;
  }

  const isEnabled = reasons.includes("enabled in local layer");
  return isEnabled || reasons.includes("disabled in local layer")
    ? { kind: "overridden", isEnabled }
    : undefined;
}

/** Says what is still true of the plugin, and what the user can do. */
export function changeText({ isEnabled }: ChangeOutcome, name: string): string {
  const [state, does, wish] = isEnabled
    ? ["enabled", "enables", "disable"]
    : ["disabled", "disables", "enable"];
  return `${name} stays ${state}: Local ${does} it. Choose Local to ${wish} it.`;
}
