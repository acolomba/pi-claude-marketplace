/** @fileoverview The commands about marketplaces, as the browser holds them and as a user types them. */

import { createHash } from "node:crypto";

import { gitHubIdentityOf, sourceLogical, type ParsedSource } from "../../domain/source.ts";
import { BOOTSTRAP_MARKETPLACE_NAME } from "../../orchestrators/plugin/bootstrap.ts";

import type { MarketRemovalExpectation } from "../../orchestrators/marketplace/removal-plan.ts";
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
  readonly sourceKey?: string;
  readonly only?: readonly MarketTarget[];
}

/** Changes one declaration, or all declarations within the chosen scopes. */
export interface MarketFlip extends Omit<MarketUpdate, "action" | "only" | "local"> {
  readonly action: "marketplace autoupdate" | "marketplace noautoupdate";
  readonly declarationKey?: string | undefined;
  readonly local?: boolean;
}

/** The chosen record and configuration for a marketplace removal. */
export interface MarketRemove extends Omit<AddCommand, "action" | "source" | "marketplace"> {
  readonly action: "marketplace remove";
  /** The question was for a record that no configuration declared. */
  readonly undeclared?: true;
  readonly expected?: MarketRemovalExpectation;
  readonly marketplace: string;
}

/** A command about a marketplace. Its action is what a user types. */
export type MarketCommand =
  AddCommand | BootstrapCommand | MarketUpdate | MarketFlip | MarketRemove;

export const bootstrap: BootstrapCommand = {
  action: "bootstrap",
  marketplace: BOOTSTRAP_MARKETPLACE_NAME,
  scope: "user",
};

export function isMarketCommand(command: { readonly action: string }): command is MarketCommand {
  return (
    command.action === "bootstrap" ||
    command.action === "marketplace add" ||
    command.action === "marketplace remove" ||
    command.action === "marketplace update" ||
    command.action === "marketplace autoupdate" ||
    command.action === "marketplace noautoupdate"
  );
}

/** A text as one word of a command line. The parser has no escapes, so a quote needs the other one. */
export function quoted(text: string): string {
  if (text !== "" && !/[\s"']/u.test(text)) {
    return text;
  }

  if (!text.includes('"')) {
    return '"' + text + '"';
  }

  const pieces = text.includes("'") ? text.split(/("+)/u).filter(Boolean) : [text];
  return pieces
    .map((piece) => (piece.includes('"') ? "'" + piece + "'" : '"' + piece + '"'))
    .join("");
}

/**
 * The options of the typed command, for its handler and for the shown command. Bootstrap
 * takes none: its marketplace, its scope and its configuration are fixed.
 */
export function marketArgs(command: MarketCommand): string {
  if (command.action === "bootstrap") {
    return "";
  }

  return [
    command.action === "marketplace add" || command.marketplace === undefined
      ? undefined
      : quoted(command.marketplace),
    command.scope && "--scope " + command.scope,
    command.local && "--local",
  ]
    .filter(Boolean)
    .join(" ");
}

/** A physical declaration can change before anyone applies it to the state record. */
export function declarationKey(source: string | undefined): string | undefined {
  return source === undefined ? undefined : createHash("sha256").update(source).digest("hex");
}

/** A hash, because a source can hold a credential and the browser keeps this for Retry. */
export function sourceKey(source: ParsedSource, root?: string): string {
  const github = gitHubIdentityOf(source);
  const key = github
    ? ["github", github.repository, github.ref]
    : [source.kind, sourceLogical(source), source.kind === "path" ? root : undefined];
  return createHash("sha256").update(JSON.stringify(key)).digest("hex");
}
