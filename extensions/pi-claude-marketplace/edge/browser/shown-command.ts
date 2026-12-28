/** @fileoverview An operation as a user types it, and text that is safe to keep and show. */

import { redactShownText } from "../../shared/redact-absolute-paths.ts";
import { redactCredentials } from "../../shared/redact-credentials.ts";

import { clean } from "./browser-text.ts";
import { isMarketCommand, marketArgs, type MarketCommand } from "./market-command.ts";
import { maskFields } from "./marketplace-source.ts";

import type { BulkInstall, PickerResult } from "./plugin-browser.ts";

/** Whether the parser takes a name. It splits on the first @ and reads quotes and spaces as syntax. */
function isTypableName(name: string): boolean {
  return name !== "" && !/[\s"'\p{Cc}\p{Bidi_Control}]/u.test(name);
}

/** Whether a command can name the target of a selection. */
export function isTypable({
  plugin,
  marketplace,
}: Pick<PickerResult, "plugin" | "marketplace">): boolean {
  const isMarketplace =
    marketplace === undefined || (!marketplace.includes("@") && isTypableName(marketplace));
  return (
    isMarketplace && (plugin === undefined || (!plugin.startsWith("-") && isTypableName(plugin)))
  );
}

/** The options of a selection as flags, in the order in which its command has them. */
export function selectionFlags({
  local,
  partial,
  mapModel,
  keepData,
  prune,
  dryRun,
}: Pick<
  PickerResult,
  "local" | "partial" | "mapModel" | "keepData" | "prune" | "dryRun"
>): string[] {
  return [
    ...(local === true ? ["--local"] : []),
    ...(partial === true ? ["--partial"] : []),
    ...(mapModel === true ? ["--map-model"] : []),
    ...(keepData === true ? ["--keep-data"] : []),
    ...(prune === true ? ["--prune"] : []),
    ...(dryRun === true ? ["--dry-run"] : []),
  ];
}

/** The arguments of the typed command, for its handler and for the shown command. */
export function commandArgs(selection: PickerResult): string {
  const { plugin = "", marketplace, scope } = selection;
  return [
    ...(marketplace === undefined ? [] : [plugin + "@" + marketplace]),
    ...(scope === undefined ? [] : ["--scope " + scope]),
    ...selectionFlags(selection),
  ].join(" ");
}

/** A text as one word of a command line. The parser has no escapes, so a quote needs the other one. */
function quoted(text: string): string {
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
 * A typed source without its credentials and control characters. A path stays whole. The
 * pattern takes all from a user name to the last `@`, so a password that breaks its
 * address, such as one with a slash, does not show either.
 */
export function shownSource(source: string): string {
  const password = /^(?:([a-z][a-z\d+.-]*:\/\/)[^\s/?#@:]*:|[^\s/?#@:]*:(?![/\\])).*@/iu;
  const address = source.replace(password, "$1***@");
  // Scan fields before the free-text redactor can split a URL at a quote.
  const fields = /^[a-z][a-z\d+.-]*:\/\//iu.test(address) ? address.search(/[?#]/u) : -1;
  const safe = fields < 0 ? address : address.slice(0, fields) + maskFields(address.slice(fields));
  return clean(redactCredentials(safe));
}

/** What a user types for the same result. The browser only shows it and never runs it. */
function shownCommand(selection: PickerResult | MarketCommand): string {
  const start = "/claude:plugin " + selection.action + " ";
  if (!isMarketCommand(selection)) {
    return shownText(start + commandArgs(selection));
  }

  // The whole path of a source shows, so that the line does the same when somebody types it.
  const isAdd = selection.action === "marketplace add";
  const source = isAdd ? quoted(shownSource(selection.source)) + " " : "";
  return (start + source + marketArgs(selection)).trimEnd();
}

/** The commands of an operation. An install and a new attempt of several plugins have one for each. */
function commandsOf(
  selection: PickerResult | BulkInstall | MarketCommand,
): readonly (PickerResult | MarketCommand)[] {
  if (isMarketCommand(selection)) {
    if (selection.action === "marketplace update" && selection.only) {
      return selection.only.map((target) => ({ action: selection.action, ...target }));
    }

    return [selection];
  }

  if ("installs" in selection) {
    return selection.installs.map(({ command }) => command);
  }

  const isChange = selection.plugin === undefined && selection.action !== "fetch";
  return isChange ? (selection.only ?? [selection]) : [selection];
}

/** What a user types for an operation, safe to keep and show. */
export function shownCommands(selection: PickerResult | BulkInstall | MarketCommand): string[] {
  return commandsOf(selection).map(shownCommand);
}

/** Takes credentials, absolute paths and control characters out of one line. */
export function shownText(line: string): string {
  return clean(redactShownText(line));
}
