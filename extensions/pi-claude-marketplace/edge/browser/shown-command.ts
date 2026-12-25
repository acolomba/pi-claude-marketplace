/** @fileoverview An operation as a user types it, and text that is safe to keep and show. */

import { redactShownText } from "../../shared/redact-absolute-paths.ts";

import { clean } from "./browser-text.ts";

import type { PickerResult } from "./plugin-browser.ts";

/** The arguments of the typed command, for its handler and for the shown command. */
export function commandArgs(selection: PickerResult): string {
  const { plugin = "", marketplace, scope, local } = selection;
  return [
    ...(marketplace === undefined ? [] : [plugin + "@" + marketplace]),
    ...(scope === undefined ? [] : ["--scope " + scope]),
    ...(local === true ? ["--local"] : []),
  ].join(" ");
}

/** What a user types for the same result. The browser only shows it and never runs it. */
export function shownCommand(selection: PickerResult): string {
  return ("/claude:plugin " + selection.action + " " + commandArgs(selection)).trimEnd();
}

/** Takes credentials, absolute paths and control characters out of one line. */
export function shownText(line: string): string {
  return clean(redactShownText(line));
}
