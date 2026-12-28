/** @fileoverview The commands about marketplaces, as the browser holds them and as a user types them. */

import { createHash } from "node:crypto";

import { sourceLogical, type ParsedSource } from "../../domain/source.ts";
import { BOOTSTRAP_MARKETPLACE_NAME } from "../../orchestrators/plugin/bootstrap.ts";

import type { Scope } from "../../shared/types.ts";

/** Adds the marketplace of a source that the user typed. */
export interface AddCommand {
  readonly action: "marketplace add";
  /** As typed, so it can hold a credential. Only its handler and Retry read it. */
  readonly source: string;
  /** The name of the marketplace, which only its catalog has. Known once it is added. */
  readonly marketplace?: string;
  readonly scope: Scope;
  readonly local: boolean;
  /** What only a command on plugins has. */
  readonly plugin?: undefined;
  readonly partial?: undefined;
  readonly mapModel?: undefined;
  readonly keepData?: undefined;
  readonly prune?: undefined;
  readonly dryRun?: undefined;
}

/** Adds the official marketplace, always to Base of User. */
export interface BootstrapCommand extends Omit<
  AddCommand,
  "action" | "source" | "marketplace" | "scope" | "local"
> {
  readonly action: "bootstrap";
  readonly marketplace: typeof BOOTSTRAP_MARKETPLACE_NAME;
  readonly scope: "user";
  readonly local?: undefined;
}

/** A Retry names the source as well as the record that failed. */
export interface MarketTarget {
  readonly marketplace: string;
  readonly scope: Scope;
  readonly sourceKey: string;
}

/** Refreshes the named marketplace or all those in the chosen scopes. */
export interface MarketUpdate extends Omit<BootstrapCommand, "action" | "marketplace" | "scope"> {
  readonly action: "marketplace update";
  readonly marketplace?: string;
  readonly scope?: Scope;
  readonly only?: readonly MarketTarget[];
}

/** A command about a marketplace. Its action is what a user types. */
export type MarketCommand = AddCommand | BootstrapCommand | MarketUpdate;

export const bootstrap: BootstrapCommand = {
  action: "bootstrap",
  marketplace: BOOTSTRAP_MARKETPLACE_NAME,
  scope: "user",
};

export function isMarketCommand(command: { readonly action: string }): command is MarketCommand {
  return (
    command.action === "bootstrap" ||
    command.action === "marketplace add" ||
    command.action === "marketplace update"
  );
}

/**
 * The options of the typed command, for its handler and for the shown command. Bootstrap
 * takes none: its marketplace, its scope and its configuration are fixed.
 */
export function marketArgs(command: MarketCommand): string {
  if (command.action === "bootstrap") {
    return "";
  }

  if (!command.scope) {
    return "";
  }

  const target =
    command.action === "marketplace update" && command.marketplace ? command.marketplace + " " : "";
  return target + "--scope " + command.scope + (command.local ? " --local" : "");
}

/** A hash, because a source can hold a credential and the browser keeps this for Retry. */
export function sourceKey(source: ParsedSource): string {
  return createHash("sha256").update(sourceLogical(source)).digest("hex");
}
