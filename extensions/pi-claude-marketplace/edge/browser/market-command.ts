/** @fileoverview The commands about marketplaces, as the browser holds them and as a user types them. */

import { BOOTSTRAP_MARKETPLACE_NAME } from "../../orchestrators/plugin/bootstrap.ts";

/**
 * A command about a marketplace. Its action is what a user types. Bootstrap adds the official
 * marketplace, always to Base of User.
 */
export interface MarketCommand {
  readonly action: "bootstrap";
  readonly marketplace: typeof BOOTSTRAP_MARKETPLACE_NAME;
  readonly scope: "user";
  /** What only a command on plugins has. */
  readonly plugin?: undefined;
  readonly local?: undefined;
  readonly partial?: undefined;
  readonly mapModel?: undefined;
  readonly keepData?: undefined;
  readonly prune?: undefined;
  readonly dryRun?: undefined;
}

export const bootstrap: MarketCommand = {
  action: "bootstrap",
  marketplace: BOOTSTRAP_MARKETPLACE_NAME,
  scope: "user",
};

export function isMarketCommand(command: { readonly action: string }): command is MarketCommand {
  return command.action === "bootstrap";
}

/**
 * The arguments of the typed command, for its handler and for the shown command. Bootstrap
 * takes none: its marketplace, its scope and its configuration are fixed.
 */
export function marketArgs(_command: MarketCommand): string {
  return "";
}
