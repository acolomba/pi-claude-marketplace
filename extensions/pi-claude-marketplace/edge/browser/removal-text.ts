/** @fileoverview What the form of a removal asks, and what its question says (PBL-08). */

import { caption, clean } from "./browser-text.ts";

import type { RemovalExpectation } from "../../orchestrators/plugin/uninstall.ts";

/** The choices of a removal. They count only where the installation really goes. */
export interface RemovalOptions {
  keepData: boolean;
  prune: boolean;
}

export const removalDefaults: Readonly<RemovalOptions> = { keepData: false, prune: true };

/** The rows of the choices, in the order of the form. */
export const removalLabels = {
  keepData: "Keep data",
  prune: "Prune unused dependencies",
} as const;

/** The choices that are on, as a command names them. The removal of one declaration has none. */
export function chosenRemoval({
  retainedBy,
  keepData,
  prune,
}: Pick<RemovalExpectation, "retainedBy" | "keepData" | "prune">): {
  readonly keepData?: true;
  readonly prune?: true;
} {
  return retainedBy === null ? { ...(keepData && { keepData }), ...(prune && { prune }) } : {};
}

/** The lines of the question before a removal. */
export function removalLines({
  plugin,
  marketplace,
  scope,
  local,
  retainedBy,
  keepData,
  prune,
}: RemovalExpectation): string[] {
  const name = clean(plugin);
  const key = "  " + name + "@" + clean(marketplace);
  const target = [
    caption(scope) + (local ? " / Local \u00b7 " : " / Base \u00b7 ") + name,
    scope === "project"
      ? "Applies to this repository. User installations are unchanged."
      : "Applies to all projects using this User installation. Project installations are unchanged.",
  ];
  if (retainedBy !== null) {
    return [
      ...target,
      "Remove only this declaration. The other configuration still declares this plugin\u003b its installation and saved data remain. Pruning is skipped.",
      "Will retain:",
      key,
    ];
  }

  return [
    ...target,
    keepData ? "Keep saved plugin data." : "Delete saved plugin data.",
    "Will uninstall:",
    key,
    "Any plugins that require this plugin will be disabled on the next load.",
    prune
      ? "Prune unused dependency installations throughout this scope. Their disabled declarations may be removed from both Base and Local."
      : "Leave unused dependency installations in place.",
    "Reload after removal to update the active session.",
  ];
}
