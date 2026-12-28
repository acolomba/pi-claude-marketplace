/** @fileoverview An operation as a user types it, and text that is safe to keep and show. */

import { redactShownText } from "../../shared/redact-absolute-paths.ts";

import { clean } from "./browser-text.ts";
import { isMarketCommand, marketArgs, type MarketCommand } from "./market-command.ts";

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

/** What a user types for the same result. The browser only shows it and never runs it. */
function shownCommand(selection: PickerResult | MarketCommand): string {
  const args = isMarketCommand(selection) ? marketArgs(selection) : commandArgs(selection);
  return ("/claude:plugin " + selection.action + " " + args).trimEnd();
}

/** The commands of an operation. An install and a new attempt of several plugins have one for each. */
function commandsOf(
  selection: PickerResult | BulkInstall | MarketCommand,
): readonly (PickerResult | MarketCommand)[] {
  if (isMarketCommand(selection)) {
    return [selection];
  }

  if ("installs" in selection) {
    return selection.installs.map(({ command }) => command);
  }

  const isChange = selection.plugin === undefined && selection.action !== "fetch";
  return isChange ? (selection.only ?? [selection]) : [selection];
}

/** What a user types for an operation. */
export function shownCommands(selection: PickerResult | BulkInstall | MarketCommand): string[] {
  return commandsOf(selection).map(shownCommand);
}

/** Takes credentials, absolute paths and control characters out of one line. */
export function shownText(line: string): string {
  return clean(redactShownText(line));
}
