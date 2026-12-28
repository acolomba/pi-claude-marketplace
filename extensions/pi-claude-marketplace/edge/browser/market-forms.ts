/** @fileoverview The choices of the forms about marketplaces, and the commands that they make. */

import { decidedBy, flipAction } from "./market-autoupdate.ts";

import type { Scope } from "../../shared/types.ts";
import type { AddCommand, MarketFlip, MarketUpdate } from "./market-command.ts";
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
  readonly action: MarketFlip["action"];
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
export function flipCommand({ action, market, local }: MarketForm): MarketFlip {
  return { action, marketplace: market.name, scope: market.scope, local };
}
