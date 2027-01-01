/** @fileoverview The autoupdate value of a marketplace and which configuration sets it. */

import { effectiveMarketplaceAutoupdate } from "../../domain/official-marketplaces.ts";

import { caption } from "./browser-text.ts";

import type { Scope } from "../../shared/types.ts";
import type { MarketFlip } from "./market-command.ts";
import type { RecordSettings } from "./plugin-browser.ts";

/** A Local declaration replaces Base even when it omits autoupdate (D-CPL18-05). */
export function decidedBy({ layer }: RecordSettings): "Base" | "Local" {
  return layer === "local" || layer === "both" ? "Local" : "Base";
}

/** Each declaration uses the marketplace default for an omitted setting. */
export function autoupdateOf(market: RecordSettings, baseOnly = false): boolean {
  const value =
    baseOnly || decidedBy(market) === "Base"
      ? market.autoupdateIn?.base
      : market.autoupdateIn?.local;
  return effectiveMarketplaceAutoupdate(market.name, value);
}

/** The page and Info name the deciding configuration when there are two. */
export function autoupdateText(market: RecordSettings): string {
  const value = autoupdateOf(market) ? "on" : "off";
  if (market.layer !== "both") {
    return value;
  }

  const origin = market.autoupdateIn?.local === undefined ? "default" : "set in Local";
  return value + " (" + origin + ")";
}

/** The page offers the opposite of the value in use, including the name's default. */
export function flipAction(market: RecordSettings): MarketFlip["action"] {
  return autoupdateOf(market) ? "marketplace noautoupdate" : "marketplace autoupdate";
}

/** The operation has the same verb on its page, form and failures. */
export function flipLabel(action: MarketFlip["action"]): string {
  return action === "marketplace autoupdate" ? "Enable autoupdate" : "Disable autoupdate";
}

/** One count per record, by the value in use, even when both files declare it. */
export function flipCounts(
  markets: readonly (RecordSettings & { scope: Scope })[],
  { scope, local }: { scope: Scope | "all"; local: boolean },
): { on: number; off: number; extraOn: number; extraOff: number; hasRecords: boolean } {
  const scoped = markets.filter((m) => scope === "all" || m.scope === scope);
  const declared = scoped.filter((m) => m.layer !== "none" && (!local || m.layer !== "base"));
  const on = declared.filter((m) => autoupdateOf(m)).length;
  // Choosing All writes Base even where a Local override already gives the desired value.
  const extra = declared.filter(
    (m) => !local && m.layer === "both" && autoupdateOf(m, true) !== autoupdateOf(m),
  );
  const extraOn = extra.filter((m) => autoupdateOf(m)).length;
  return {
    on,
    off: declared.length - on,
    extraOn,
    extraOff: extra.length - extraOn,
    hasRecords: scoped.length > 0,
  };
}

/** The work row and the result name the scopes and configurations in the same way. */
export function flipPlace({ scope, local }: MarketFlip): string {
  const where = scope ? caption(scope) + " scope" : "both scopes";
  return where + (local ? " (Local)" : "");
}
