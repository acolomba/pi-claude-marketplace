/** @fileoverview What the browser says above its hints about the operation that runs. */

import { visibleWidth } from "@earendil-works/pi-tui";

import { cut } from "./browser-text.ts";

/** Each action as the browser says it while it runs and once it is done. */
export const words = {
  install: { now: "Installing", done: "Installed" },
  enable: { now: "Enabling", done: "Enabled" },
  disable: { now: "Disabling", done: "Disabled" },
  uninstall: { now: "Uninstalling", done: "Uninstalled" },
  fetch: { now: "Fetching", done: "Fetched" },
} as const;

/** The operation that runs, as it was submitted. Its texts are safe to show. */
export interface Work {
  readonly verb: (typeof words)[keyof typeof words]["now"];
  readonly target: string;
  /** The end of the text of a success, such as " in Local". */
  readonly place: string;
  /** The place in the browser that the user started from. */
  readonly start: object;
}

/** PBO-02: the row that names the operation until its result shows. */
export function workRow({ verb, target }: Work, width: number): string {
  return cut(verb + " " + target + "…", width);
}

/** PBO-02: what an action says that would start a second operation. Only the name is cut. */
export function stillRow({ verb, target }: Work, width: number): string {
  const lead = "Still " + verb.toLowerCase() + " ";
  const advice = ". Wait for it to finish.";
  return lead + cut(target, width - visibleWidth(lead + advice)) + advice;
}
