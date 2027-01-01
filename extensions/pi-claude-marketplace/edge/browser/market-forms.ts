/** @fileoverview The choices of the forms about marketplaces, and the commands that they make. */

import { decidedBy, flipAction, flipCounts, flipLabel } from "./market-autoupdate.ts";

import type { Scope } from "../../shared/types.ts";
import type { AddCommand, MarketFlip, MarketRemove, MarketUpdate } from "./market-command.ts";
import type { MarketplaceEntry } from "./plugin-browser.ts";

/** The choices of the form that adds a marketplace. The editor of its field has the source. */
export interface AddForm {
  scope: Scope;
  local: boolean;
}

/** A form starts as the typed command does, with Base of User. */
export function newAddForm(): AddForm {
  return { scope: "user", local: false };
}

/** The form that makes a command again, with the choices of its first attempt. */
export function addFormOf({ scope, local }: AddCommand): AddForm {
  return { scope, local };
}

/** The command of a form. A blank source makes none, and the spaces around one mean nothing. */
export function addCommand({ scope, local }: AddForm, text: string): AddCommand | undefined {
  const source = text.trim();
  return source ? { action: "marketplace add", source, scope, local } : undefined;
}

/** Choices of a marketplace update, including a scope that currently has no records. */
export function scopeForm(choice: Scope | "all"): MarketUpdate {
  return choice === "all"
    ? { action: "marketplace update" }
    : { action: "marketplace update", scope: choice };
}

/** A marketplace action keeps its verb when the user changes the configuration. */
export interface MarketForm {
  readonly kind: "market-form";
  readonly market: MarketplaceEntry;
  readonly action: MarketFlip["action"] | MarketRemove["action"];
  local: boolean;
}

/** The first choice is the configuration that sets the value on the page. */
export function flipForm(market: MarketplaceEntry): MarketForm {
  return {
    kind: "market-form",
    market,
    action: flipAction(market),
    local: decidedBy(market) === "Local",
  };
}

/** Only the selected declaration changes. */
export function marketFormCommand({
  action,
  market,
  local,
}: MarketForm): MarketFlip | MarketRemove {
  return {
    action,
    marketplace: market.name,
    scope: market.scope,
    local,
    ...(action !== "marketplace remove" && {
      sourceKey: market.sourceKey,
      declarationKey: market.declarationKeys?.[local ? "local" : "base"],
    }),
  };
}

/** The two choices on the bulk autoupdate page. */
export interface FlipForm {
  readonly kind: "market-flips";
  scope: "all" | Scope;
  local: boolean;
}

function flipNote(enabled: boolean, count: number, extra: number): string {
  const current = enabled ? "on" : "off";
  if (extra) {
    return String(count) + " " + current + ". Also set Base for " + String(extra) + " more.";
  }

  const plural = count !== 1;
  return (
    String(count) +
    (plural ? " marketplaces" : " marketplace") +
    " currently " +
    current +
    "; set " +
    (plural ? "them" : "it") +
    (enabled ? " off." : " on.")
  );
}

/** Directions without a change have no button. */
export function flipButtons(
  markets: readonly MarketplaceEntry[],
  form: FlipForm,
): {
  buttons: readonly { command: MarketFlip; label: string; note: string }[];
  empty: string;
} {
  const { scope, local } = form;
  const { on, off, extraOn, extraOff, hasRecords } = flipCounts(markets, form);
  const buttons = [false, true].flatMap((enabled) => {
    const count = enabled ? on : off;
    if (!count) {
      return [];
    }

    const action = enabled ? "marketplace noautoupdate" : "marketplace autoupdate";
    const command: MarketFlip = {
      action,
      ...(scope !== "all" && { scope }),
      ...(local && { local }),
    };
    const note = flipNote(enabled, count, enabled ? extraOff : extraOn);
    return [{ command, label: flipLabel(action) + " (" + String(count) + ")", note }];
  });
  const where = local ? "Local configuration" : "this scope";
  const empty = hasRecords
    ? "No marketplace declarations in " + where
    : "No marketplaces in this scope";
  return { buttons, empty };
}
