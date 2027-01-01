/** @fileoverview What the form of a removal asks, and what its question says (PBL-08). */

import { caption, clean } from "./browser-text.ts";

import type { InstalledDependents } from "../../orchestrators/plugin/removal-preview.ts";
import type { RemovalExpectation } from "../../orchestrators/plugin/uninstall.ts";
import type { DocumentLine } from "./browser-text.ts";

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

/** What stands below `Keep data` in the form of a reinstall, which has no question (D-RG17-17). */
export const dataWarning = "Without it, the plugin's saved data is deleted.";

/** The same for the form of several plugins. */
export const allDataWarning = "Without it, the plugins' saved data is deleted.";

/** What stands in the form of a prune, whose command has no such choice (PBL-09). */
export const pruneWarning = "The saved data of what it removes is deleted.";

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

const byName = (a: string, b: string): number => a.localeCompare(b);

/** Why the command would remove nothing, or nothing where it can run. */
function refusal(
  { plugin, marketplace }: RemovalExpectation,
  dependents: InstalledDependents | undefined,
): string | undefined {
  if (dependents?.kind === "unknown") {
    const { declarer } = dependents;
    const why =
      declarer === undefined
        ? "."
        : ": the dependencies of " + clean(declarer) + " cannot be read.";
    return "\u2298 Cannot find out which plugins need " + clean(plugin + "@" + marketplace) + why;
  }

  const needers = (dependents?.needers ?? []).map(clean);
  if (needers.length > 1) {
    const names = needers.slice(0, -1).join(", ") + " and " + needers.slice(-1).join("");
    return "\u2298 " + names + " need this plugin. Uninstall them first.";
  }

  const [only] = needers;
  return only && "\u2298 " + only + " needs this plugin. Uninstall " + only + " first.";
}

/** The plugins that stay and still need the one that goes, and what becomes of them (APL-D1). */
function holderLines(
  { plugin, pruned }: RemovalExpectation,
  dependents: InstalledDependents | undefined,
): { readonly names: readonly string[]; readonly effects: readonly string[] } {
  const known = dependents?.kind === "known" ? dependents.plugins : [];
  const holders = known.filter(({ key }) => !pruned.includes(key));
  if (holders.length === 0) {
    return { names: [], effects: [] };
  }

  const name = clean(plugin);
  const hasEnabled = holders.some(({ enabled }) => enabled);
  const hasDisabled = !holders.every(({ enabled }) => enabled);
  const whom = hasDisabled ? "for the enabled ones" : "for them";
  return {
    names: [
      "Still needed by:",
      ...holders.map(({ key, enabled }) => "  " + clean(key) + (enabled ? "" : " (disabled)")),
    ],
    effects: [
      ...(hasEnabled
        ? [
            `The next /claude:plugin apply installs ${name} again ${whom}. If it cannot, it disables them.`,
          ]
        : []),
      ...(hasDisabled ? [`Enabling a disabled one fails until ${name} is installed again.`] : []),
    ],
  };
}

/**
 * The lines of the question before a removal, and whether the command can remove
 * anything. `dependents` is what was read last. It is absent for a plugin that its scope
 * does not have any more, about which the command has the last word.
 */
export function removalQuestion(
  expectation: RemovalExpectation,
  dependents: InstalledDependents | undefined,
): { readonly lines: readonly DocumentLine[]; readonly canRun: boolean } {
  const { plugin, marketplace, scope, local, retainedBy, keepData, prune, pruned } = expectation;
  const name = clean(plugin);
  const key = "  " + name + "@" + clean(marketplace);
  const target = [
    caption(scope) + (local ? " / Local \u00b7 " : " / Base \u00b7 ") + name,
    scope === "project"
      ? "Applies to this repository. User installations are unchanged."
      : "Applies to all projects using this User installation. Project installations are unchanged.",
  ];
  if (retainedBy !== null) {
    const lines = [
      ...target,
      "Remove only this declaration. The other configuration still declares this plugin\u003b its installation and saved data remain. Pruning is skipped.",
      "Will retain:",
      key,
    ];
    return { lines, canRun: true };
  }

  const reason = refusal(expectation, dependents);
  if (reason) {
    return { lines: [...target, { inspection: reason }], canRun: false };
  }

  const { names, effects } = holderLines(expectation, dependents);
  const lines = [
    ...target,
    (keepData ? "Keep" : "Delete") +
      " saved plugin data" +
      (pruned.length ? ", also of the unused dependencies." : "."),
    "Will uninstall:",
    key,
    ...[...pruned].sort(byName).map((member) => "  " + clean(member) + " (unused dependency)"),
    ...names,
    ...effects,
    prune
      ? "Prune unused dependency installations throughout this scope. Their disabled declarations may be removed from both Base and Local."
      : "Leave unused dependency installations in place.",
    "Reload after removal to update the active session.",
  ];
  return { lines, canRun: true };
}
