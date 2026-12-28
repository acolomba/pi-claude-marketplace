/** @fileoverview Everything a marketplace removal will change, before the user agrees. */
import { caption, clean } from "./browser-text.ts";

import type {
  MarketRemovalPreview,
  RemoveFact,
} from "../../orchestrators/marketplace/removal-plan.ts";
import type { DocumentLine } from "./browser-text.ts";
import type { MarketRemove } from "./market-command.ts";

function names(keys: readonly string[]): string {
  const first = keys.slice(0, 3).map(clean);
  if (keys.length > 3) {
    return first.join(", ") + " and " + String(keys.length - 3) + " more";
  }

  return first.length > 1
    ? first.slice(0, -1).join(", ") + " and " + first.slice(-1).join("")
    : first.join("");
}

/** The question and the saved result name the holders that keep a record listed. */
export function retentionReason(kept: RemoveFact["kept"], still: boolean): string {
  const holders = [...new Set(kept.flatMap((member) => member.neededBy))];
  const verb = holders.length === 1 ? "needs " : "need ";
  return (
    names(holders) +
    (still ? " still " : " ") +
    verb +
    names(kept.map((member) => member.key)) +
    "."
  );
}

/** A refusal leaves Cancel as the only choice. */
export function marketRemovalQuestion(
  preview: MarketRemovalPreview,
  { marketplace, scope, local }: MarketRemove,
): { readonly lines: readonly DocumentLine[]; readonly canRun: boolean } {
  const lines: DocumentLine[] = [
    caption(scope) + (local ? " / Local · " : " / Base · ") + clean(marketplace),
    scope === "project"
      ? "Applies to this repository. User installations are unchanged."
      : "Applies to all projects using this User installation. Project installations are unchanged.",
  ];
  if ("undeclared" in preview) {
    lines.push("No configuration declares this marketplace. This removes what is left of it.");
  }

  const refused = refusals(preview, marketplace);
  if (preview.kind === "blocked" || refused.length) {
    return { lines: [...lines, ...refused], canRun: false };
  }

  const { removed, kept, unused, layerOnly } = preview;
  const other = local ? "Base" : "Local";
  if (!removed.length && !kept.length) {
    lines.push("No plugin of this marketplace is installed in this scope.");
  } else if (!preview.undeclared) {
    lines.push(
      layerOnly
        ? "Remove this marketplace declaration and its plugin declarations from the selected configuration. The other configuration retains the marketplace."
        : "Remove the final marketplace declaration and its plugin declarations from both Base and Local.",
    );
  }

  if (removed.length) {
    lines.push(
      "Will uninstall:",
      ...removed.map(
        (key) => "  " + clean(key) + (unused.includes(key) ? " (unused dependency)" : ""),
      ),
    );
  }

  if (kept.length) {
    lines.push(
      "Will retain:",
      ...kept.map((item) => "  " + clean(item.key) + " (" + keptBecause(item, other) + ")"),
    );
  }

  lines.push(...otherDeclarations(preview));
  lines.push(...consequences(preview, marketplace));

  return { lines, canRun: true };
}

function keptBecause(
  { neededBy, declaredInOther, dependency }: RemoveFact["kept"][number],
  other: string,
): string {
  if (neededBy.length) {
    return "needed by " + neededBy.map(clean).join(", ");
  }

  if (declaredInOther) {
    return "declared in " + other;
  }

  return dependency ? "dependency outside this removal" : "not declared in either configuration";
}

function otherDeclarations({
  declarations,
  removed,
  kept,
}: Extract<MarketRemovalPreview, { kind: "known" }>): string[] {
  const installed = new Set([...removed, ...kept.map(({ key }) => key)]);
  return declarations.flatMap(({ layer, plugins }) =>
    plugins
      .filter((key) => !installed.has(key))
      .map((key) => "Remove plugin declaration from " + layer + ": " + clean(key) + "."),
  );
}

function consequences(
  {
    needers = [],
    unsure,
    layerOnly,
    kept,
    removed,
  }: Extract<MarketRemovalPreview, { kind: "known" }>,
  marketplace: string,
): DocumentLine[] {
  const lines: DocumentLine[] = [];
  if (!removed.length && (layerOnly || kept.length)) {
    return lines;
  }

  if (needers.length) {
    lines.push(
      "Still needed by:",
      ...needers.map(({ key, enabled }) => "  " + clean(key) + (enabled ? "" : " (disabled)")),
    );
  }

  if (unsure) {
    lines.push({
      inspection: "⚠ Cannot find out whether other plugins need them" + unreadable(unsure.declarer),
    });
  }

  lines.push(
    layerOnly || kept.length
      ? "Delete saved data for uninstalled plugins. Marketplace removal has no Keep data option."
      : "Delete all marketplace data, including plugin data kept with --keep-data. No Keep data option.",
  );
  if (needers.some((holder) => holder.enabled)) {
    lines.push(
      "Plugins that still need them keep loading. The next /claude:plugin apply disables them while " +
        clean(marketplace) +
        " is missing.",
    );
  }

  if (removed.length) {
    lines.push("Reload after removal to update the active session.");
  }

  return lines;
}

function refusals(preview: MarketRemovalPreview, marketplace: string): DocumentLine[] {
  const lines: DocumentLine[] = [];
  if (preview.kind === "blocked") {
    lines.push({
      inspection: "⊘ Cannot find out which plugins need them" + unreadable(preview.declarer),
    });
    return lines;
  }

  if (preview.undeclared && !preview.removed.length && preview.kept.length) {
    return [{ inspection: "⊘ Nothing to remove: " + retentionReason(preview.kept, true) }];
  }

  const { held } = preview;

  for (const { plugin, dependents } of held) {
    const names = dependents.map(clean);
    const key = clean(plugin + "@" + marketplace);
    const reason =
      names.length === 1
        ? names.join("") + " needs " + key + ". Uninstall " + names.join("") + " first."
        : names.slice(0, -1).join(", ") +
          " and " +
          names.slice(-1).join("") +
          " need " +
          key +
          ". Uninstall them first.";
    lines.push({ inspection: "⊘ " + reason });
  }

  return lines;
}

function unreadable(declarer: string | undefined): string {
  return declarer ? ": the dependencies of " + clean(declarer) + " cannot be read." : ".";
}
