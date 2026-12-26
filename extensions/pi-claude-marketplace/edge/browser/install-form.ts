/** @fileoverview What the form of an installation asks beside its scope and its configuration. */

import type { PluginStatus } from "../../shared/notification-types.ts";

/** The options of an installation. The user turns them on for one plugin and one offer. */
export interface InstallOptions {
  /** Consent to install a plugin without what Pi leaves out (PBL-03). */
  partial: boolean;
  /** Whether the agents get the Pi models that stand for their Claude models. */
  mapModel: boolean;
}

export const noOptions: Readonly<InstallOptions> = { partial: false, mapModel: false };

/** The rows of the options, in the order of the form. */
export const optionLabels = {
  partial: "Partial (omit unsupported components)",
  mapModel: "Map model (Claude to Pi)",
} as const;

/** Whether an install works only with Partial. The status alone decides it, never a reason. */
export function needsPartial(status: PluginStatus): status is "partially-available" {
  return status === "partially-available";
}

/** The options that are on, as a command names them. */
export function chosenOptions({ partial, mapModel }: InstallOptions): {
  readonly partial?: true;
  readonly mapModel?: true;
} {
  return { ...(partial && { partial }), ...(mapModel && { mapModel }) };
}

/** The item on which a form opens: its action, or its first choice while the user has to decide. */
export function openingItem(status: PluginStatus, count: number): number {
  return needsPartial(status) ? 0 : count - 1;
}
