/** @fileoverview What the forms of an update and a reinstall say about the offered version. */

import { shownVersion } from "./browser-text.ts";
import { omissions } from "./install-outcome.ts";

import type { PluginInfoRow } from "../../shared/notification-types.ts";

/**
 * Names the installed version and the offered one, as far as this machine knows them (PBL-07).
 * The command reads its marketplace again, so the line promises no version. A plugin that
 * declares no version gets no line.
 */
export function versionLine(installed: string | undefined, offer: string | undefined): string {
  const [before, after] = [shownVersion(installed), shownVersion(offer)];
  if (before === undefined) {
    return after === undefined ? "" : `Offered: ${after}. The installed plugin has no version.`;
  }

  if (after === undefined) {
    return `Installed: ${before}. The offered version is not known here.`;
  }

  return before === after
    ? `Installed and offered: ${before}`
    : `Update available: ${before} \u2192 ${after}`;
}

/**
 * D-RG17-17: a reinstall takes the offered version without a question about consent, so its
 * form names the kinds of parts that Pi leaves out. An option without a value is no such part.
 */
export function omissionLine(offer: PluginInfoRow | undefined): string {
  const reasons = offer?.status === "partially-available" ? (offer.reasons ?? []) : [];
  const parts = reasons.filter((name) => omissions.includes(name) && name !== "options not set");
  return parts.length > 0 ? `The offered version leaves parts out: ${parts.join(", ")}.` : "";
}
