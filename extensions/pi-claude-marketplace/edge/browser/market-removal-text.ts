/** @fileoverview Everything a marketplace removal will change, before the user agrees. */
import { caption, clean } from "./browser-text.ts";

import type { MarketRemovalPreview, Needer } from "../../orchestrators/marketplace/removal-plan.ts";
import type { DocumentLine } from "./browser-text.ts";
import type { MarketRemove } from "./market-command.ts";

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
  const refused = refusals(preview, marketplace);
  if (preview.kind === "unknown" || refused.length) {
    return { lines: [...lines, ...refused], canRun: false };
  }

  const { removed, kept, unused, layerOnly } = preview;
  const other = local ? "Base" : "Local";

  if (!removed.length && !kept.length) {
    lines.push("No plugin of this marketplace is installed in this scope.");
  } else {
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
      ...kept.map(({ key, neededBy }) => {
        const reason = neededBy.length
          ? "needed by " + neededBy.map(clean).join(", ")
          : "declared in " + other;
        return "  " + clean(key) + " (" + reason + ")";
      }),
    );
  }

  if (removed.length) {
    lines.push(...consequences(preview.needers ?? [], marketplace));
  }

  return { lines, canRun: true };
}

function consequences(needers: readonly Needer[], marketplace: string): string[] {
  const lines: string[] = [];
  if (needers.length) {
    lines.push(
      "Still needed by:",
      ...needers.map(({ key, enabled }) => "  " + clean(key) + (enabled ? "" : " (disabled)")),
    );
  }

  lines.push(
    "Delete saved data for uninstalled plugins. Marketplace removal has no Keep data option.",
  );
  if (needers.some((holder) => holder.enabled)) {
    lines.push(
      "Plugins that still need them keep loading. The next /claude:plugin apply disables them while " +
        clean(marketplace) +
        " is missing.",
    );
  }

  lines.push("Reload after removal to update the active session.");
  return lines;
}

function refusals(preview: MarketRemovalPreview, marketplace: string): DocumentLine[] {
  const lines: DocumentLine[] = [];
  if (preview.kind === "unknown") {
    const why = preview.declarer
      ? ": the dependencies of " + clean(preview.declarer) + " cannot be read."
      : ".";
    lines.push({ inspection: "⊘ Cannot find out which plugins need them" + why });
    return lines;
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
