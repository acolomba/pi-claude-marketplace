/** @fileoverview What the form of an installation asks beside its scope and its configuration. */

import { isDeepStrictEqual } from "node:util";

import { visibleWidth } from "@earendil-works/pi-tui";

import { caption, clean, cut, proseRows } from "./browser-text.ts";

import type { PluginStatus } from "../../shared/notification-types.ts";
import type { Scope } from "../../shared/types.ts";
import type { ApplyConflict } from "./plugin-browser.ts";

/** Lists the declarations that Apply will enforce unless this install already disclosed them. */
export function applyWarning(
  scope: Scope,
  conflicts: readonly ApplyConflict[],
  approved: readonly ApplyConflict[],
): string[] {
  if (!conflicts.length || isDeepStrictEqual(conflicts, approved)) {
    return [];
  }

  return [
    "Apply will disable these plugins in " + caption(scope) + " scope.",
    ...conflicts.map(({ key, layer }) => clean(key) + " (" + layer + ")"),
  ];
}

/** The options of an installation. The user turns them on for one plugin and one offer. */
export interface InstallOptions {
  /** Consent to install a plugin without what Pi leaves out (PBL-03). */
  partial: boolean;
}

export const noOptions: Readonly<InstallOptions> = { partial: false };

/** The rows of the options, in the order of the form. */
export const optionLabels = {
  partial: "Partial (omit unsupported components)",
} as const;

/** The row of a form that opens the list of its plugins (PBL-05). */
export function selectedLabel(count: number): string {
  return "Selected plugins (" + String(count) + ")";
}

/**
 * The rows of a plugin on that list. The first one stands under the other names,
 * and `more` stands deeper, so that no text of a catalog looks like a plugin. The
 * name is never cut. The description has two rows at most, and a cut shows.
 */
export function selectedRows(
  name: string,
  description: string,
  width: number,
): { readonly first: string; readonly more: readonly string[] } {
  const room = width - 11;
  const [first = "", ...names] = visibleWidth(name) > width - 9 ? proseRows(name, room) : [name];
  const [start, ...rest] = description ? proseRows(description, room) : [];
  return {
    first,
    more: [
      ...names,
      ...(start === undefined ? [] : [start]),
      ...(rest.length ? [cut(rest.join(" "), room)] : []),
    ],
  };
}

/** Whether an install can work, also after a download or with Partial. The status alone decides it. */
export function isInstallable(status: PluginStatus): boolean {
  return status !== "unavailable";
}

/** Whether an install works only with Partial. The status alone decides it, never a reason. */
export function needsPartial(status: PluginStatus): status is "partially-available" {
  return status === "partially-available";
}

/** The options that are on, as a command names them. */
export function chosenOptions({ partial }: InstallOptions): {
  readonly partial?: true;
} {
  return partial ? { partial } : {};
}

/** The item on which a form opens: its action, or its first choice while the user has to decide. */
export function openingItem(status: PluginStatus, count: number): number {
  return needsPartial(status) ? 0 : count - 1;
}

/** Asks for the consent that an install lacks. One from before a download names nothing (PBL-03). */
export function partialRequest(target: string, partial: boolean): string {
  return partial ? "Check what Partial omits, then install again." : target + " needs Partial.";
}

/**
 * What a download found that stops the install, or nothing. The options do not
 * count: the user chose them before the content was on screen (PBL-03).
 */
export function afterDownload(status: PluginStatus): "needs-partial" | "unavailable" | undefined {
  if (needsPartial(status)) {
    return "needs-partial";
  }

  return isInstallable(status) ? undefined : "unavailable";
}
