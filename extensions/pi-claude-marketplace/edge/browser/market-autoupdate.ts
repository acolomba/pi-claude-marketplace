/** @fileoverview The autoupdate value of a marketplace and which configuration sets it. */

import { effectiveMarketplaceAutoupdate } from "../../domain/official-marketplaces.ts";

import { caption } from "./browser-text.ts";

import type { Scope } from "../../shared/types.ts";
import type { MarketFlip } from "./market-command.ts";
import type { RecordSettings } from "./plugin-browser.ts";

/** Local inherits a missing value from Base, then from the marketplace default. */
export function autoupdateOf({ name, autoupdateIn }: RecordSettings, baseOnly = false): boolean {
  const value = baseOnly ? autoupdateIn?.base : (autoupdateIn?.local ?? autoupdateIn?.base);
  return effectiveMarketplaceAutoupdate(name, value);
}

/** The form starts on Base when neither declaration sets a value. */
export function decidedBy({ layer, autoupdateIn }: RecordSettings): "Base" | "Local" {
  return layer === "local" || autoupdateIn?.local !== undefined ? "Local" : "Base";
}

/** The page and Info name the deciding configuration when there are two. */
export function autoupdateText(market: RecordSettings): string {
  const value = autoupdateOf(market) ? "on" : "off";
  if (market.layer !== "both") {
    return value;
  }

  const { local, base } = market.autoupdateIn ?? {};
  const origin = (local ?? base) === undefined ? "default" : "set in " + decidedBy(market);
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
