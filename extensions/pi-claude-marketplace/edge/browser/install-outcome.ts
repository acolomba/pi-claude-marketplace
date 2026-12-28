/** @fileoverview How a typed install ended for one plugin, read from its row and never from its text. */

import type { PluginNotificationMessage, Reason } from "../../shared/notification-types.ts";

/** The reasons that name what a partial install left out. Any other names a need of the plugin. */
export const omissions: readonly Reason[] = [
  "lsp",
  "unsupported component",
  "unsupported hooks",
  "unsupported mcp",
  "options not set",
];

/** The omissions that take content away. An option without a value takes none. */
export const lostParts: readonly Reason[] = omissions.filter((name) => name !== "options not set");

/** What the browser says when nobody can install the plugin. Info has the reason. */
export const unavailableText = "This plugin is unavailable and cannot be installed.";

export type InstallOutcome =
  | {
      readonly kind: "installed" | "already installed" | "needs-partial" | "unavailable" | "failed";
    }
  | { readonly kind: "partial"; readonly omitted: readonly Reason[] };

/** Returns nothing for a row that says neither that the plugin was installed nor what prevented it. */
export function installOutcome(
  status: PluginNotificationMessage["status"],
  reasons: readonly Reason[],
): InstallOutcome | undefined {
  if (status === "partially-installed") {
    return { kind: "partial", omitted: omissions.filter((name) => reasons.includes(name)) };
  }

  if (status === "partially-available") {
    return { kind: "needs-partial" };
  }

  // Another Pi installed the plugin since the browser looked, or only its declaration was missing.
  if (status === "skipped" || (status === "failed" && reasons.includes("already installed"))) {
    return { kind: "already installed" };
  }

  // A plugin can ask to be disabled at first. Without that reason, the row is not about an install.
  if (status === "disabled" && reasons.includes("installs disabled")) {
    return { kind: "installed" };
  }

  return status === "installed" || status === "unavailable" || status === "failed"
    ? { kind: status }
    : undefined;
}

/** Says what a partial install left out. Info names each part. */
export function omissionNotes(omitted: readonly Reason[]): string[] {
  const parts = omitted.filter((reason) => lostParts.includes(reason));
  return [
    ...(parts.length > 0 ? ["Omitted: " + parts.join(", ") + "."] : []),
    ...(omitted.includes("options not set") ? ["Some options are not set."] : []),
  ];
}
