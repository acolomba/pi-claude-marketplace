/** @fileoverview What the form of an update says about the versions. */

import { shownVersion } from "./browser-text.ts";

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
