/** @fileoverview What the browser says about the operation that runs, and about how a fetch ended. */

import { visibleWidth } from "@earendil-works/pi-tui";

import { clean, cut } from "./browser-text.ts";

import type { FetchedSource, FetchProgress } from "../../orchestrators/plugin/fetch.ts";
import type { UpdateProgress, UpdateTarget } from "../../orchestrators/plugin/update-preflight.ts";
import type { Scope } from "../../shared/types.ts";

/** Each action as the browser says it while it runs and once it is done. */
export const words = {
  install: { now: "Installing", done: "Installed" },
  enable: { now: "Enabling", done: "Enabled" },
  disable: { now: "Disabling", done: "Disabled" },
  update: { now: "Updating", done: "Updated" },
  reinstall: { now: "Reinstalling", done: "Reinstalled" },
  uninstall: { now: "Uninstalling", done: "Uninstalled" },
  fetch: { now: "Fetching", done: "Fetched" },
  prune: { now: "Pruning", done: "Pruned" },
  bootstrap: { now: "Adding", done: "Added" },
  "marketplace remove": { now: "Removing", done: "Removed" },
  "marketplace update": { now: "Updating", done: "Updated" },
  "marketplace autoupdate": { now: "Enabling", done: "Enabled" },
  "marketplace noautoupdate": { now: "Disabling", done: "Disabled" },
  "marketplace add": { now: "Adding", done: "Added" },
} as const;

/**
 * How far an operation on several plugins is. Of a fetch only the sources that need
 * git count, of an install only the plugins that run, and of an update every target.
 */
export interface Progress {
  readonly current: string;
  readonly done: number;
  readonly total: number;
}

/** The operation that runs, as it was submitted. Its texts are safe to show. */
export interface Work {
  /** What its command does now. The install of a remote plugin fetches first. */
  verb:
    | (typeof words)[keyof typeof words]["now"]
    | "Configuring"
    | "Saving"
    | "Applying"
    | "Importing"
    | "Resetting";
  readonly target: string;
  /** The end of the text of a success, such as " in Local". */
  readonly place: string;
  /** The scope of the row that the user started from. An operation on several plugins has no row. */
  readonly from: Scope | undefined;
  /** The place in the browser that the user started from. */
  start: object;
  /** What the marker stood on there. */
  mark: string | number;
  progress?: Progress | undefined;
  /** Whether its command began and no browser shows its result yet. */
  isRunning?: boolean;
  /** The install is still reading offers and can stop before the first write. */
  preparingInstall?: boolean;
  /**
   * Stops a fetch while its command runs, also the one that an install starts
   * with, or an install of several plugins before its next one. PBO-03: nothing
   * stops another command, because it changes several files under a lock.
   */
  cancel?: AbortController | undefined;
  /** Whether the user asked for the stop, and the command has not reported yet. */
  isCanceling?: boolean;
}

/** How far a change of several plugins is, without how each one ended. */
export type ChangeProgress =
  | Extract<UpdateProgress, { readonly kind: "started" | "begun" }>
  | { readonly kind: "settled"; readonly target: UpdateTarget };

/** Takes an event of a fetch or of a change into its row. */
export function progressAfter(
  progress: Progress | undefined,
  event: FetchProgress | ChangeProgress,
): Progress | undefined {
  if (event.kind === "started") {
    const { length } = "targets" in event ? event.targets : event.sources;
    return { current: "", done: 0, total: length };
  }

  if (!progress) {
    return undefined;
  }

  return event.kind === "begun"
    ? { ...progress, current: clean(nameOf("target" in event ? event.target : event.source)) }
    : { ...progress, done: progress.done + 1 };
}

function isSame(a: FetchedSource, b: FetchedSource): boolean {
  return a.plugin === b.plugin && a.marketplace === b.marketplace && a.scope === b.scope;
}

/** Takes an event of a fetch into the sources that it did not get yet (PBO-05). */
export function unfinishedAfter(
  unfinished: readonly FetchedSource[] | undefined,
  event: FetchProgress,
): readonly FetchedSource[] | undefined {
  if (event.kind === "started") {
    return event.sources;
  }

  return event.kind === "settled" && event.outcome === "fetched"
    ? unfinished?.filter((source) => !isSame(source, event.source))
    : unfinished;
}

/** What happens to the current work if the user closes this browser now. */
export function closeHint(work: Work, owned: boolean): string {
  if (work.isCanceling) {
    return "Cancel requested. See Messages for the result.";
  }

  if (!owned) {
    return "Closing leaves the other browser's work running.";
  }

  if (!work.isRunning || work.preparingInstall) {
    return "Closing stops this change before it starts.";
  }

  if (work.cancel) {
    return work.verb === words.fetch.now
      ? "Closing cancels the fetch."
      : "Closing lets this plugin finish and skips the rest.";
  }

  return "Work continues after close. See Messages.";
}

/** PBO-02: the row that names the operation until its result shows. Only the name is cut. */
export function workRow({ verb, target, progress, isCanceling }: Work, width: number): string {
  if (isCanceling) {
    return "Canceling…";
  }

  if (!progress?.current) {
    return cut(verb + " " + target + "…", width);
  }

  const tail = ": " + String(progress.done) + " of " + String(progress.total) + " done";
  return verb + " " + cut(progress.current, width - visibleWidth(verb + " " + tail)) + tail;
}

/** PBO-02: what an action says that would start a second operation. Only the name is cut. */
export function stillRow(work: Work, width: number): string {
  const { verb, target, cancel } = work;
  const advice = ". Wait for it to finish.";
  if (work.isCanceling) {
    return workRow(work, width);
  }

  // Cancel stands behind this row and leaves no room for a name.
  if (cancel) {
    return "Still " + verb.toLowerCase() + advice;
  }

  const lead = "Still " + verb.toLowerCase() + " ";
  return lead + cut(target, width - visibleWidth(lead + advice)) + advice;
}

/** A marketplace whose catalog the command could not read. */
export interface UnreadCatalog {
  readonly marketplace: string;
  readonly scope: Scope;
  readonly reason: string;
}

/** How a fetch of several plugins ended, for each source that needed git (PBO-03). */
export interface FetchReport {
  readonly fetched: readonly FetchedSource[];
  readonly failed: readonly { readonly source: FetchedSource; readonly reason: string }[];
  /** The sources that a stop ended while they ran. */
  readonly canceled: readonly FetchedSource[];
  /** The sources that a stop kept from beginning. */
  readonly notStarted: readonly FetchedSource[];
  readonly unread: readonly UnreadCatalog[];
}

/**
 * Sorts the sources of a fetch by the events of its loop alone. A loop that an
 * error ended has a source without an end, or no start, and gets no report.
 */
export function fetchReport(
  events: readonly FetchProgress[],
  reasonOf: (source: FetchedSource) => string,
  unread: readonly UnreadCatalog[],
): FetchReport | undefined {
  const [first] = events;
  const begun = events.filter(({ kind }) => kind === "begun").length;
  const settled = events.filter((event) => event.kind === "settled");
  if (first?.kind !== "started" || begun !== settled.length) {
    return undefined;
  }

  const endedAs = (outcome: (typeof settled)[number]["outcome"]) =>
    settled.filter((event) => event.outcome === outcome).map(({ source }) => source);
  return {
    fetched: endedAs("fetched"),
    failed: endedAs("failed").map((source) => ({ source, reason: reasonOf(source) })),
    canceled: endedAs("canceled"),
    notStarted: first.sources.slice(begun),
    unread,
  };
}

/** The result of a fetch of several plugins, as a line and what its message adds. */
export interface FetchEnd {
  readonly text: string;
  readonly causes: readonly string[];
  readonly isError: boolean;
}

function nameOf({ plugin, marketplace }: FetchedSource): string {
  return plugin + "@" + marketplace;
}

function namesOf(label: string, sources: readonly FetchedSource[]): string[] {
  return sources.length ? [label + ": " + sources.map(nameOf).join(", ")] : [];
}

function plugins(count: number): string {
  return String(count) + (count === 1 ? " plugin" : " plugins");
}

/** A fetch that a stop ended. It claims no more than the loop reported (PBO-03). */
function canceledEnd({ fetched, failed, canceled, notStarted }: FetchReport): FetchEnd {
  const groups = [
    [fetched.length, "fetched"],
    [failed.length, "failed"],
    [canceled.length, "canceled"],
    [notStarted.length, "not started"],
  ] as const;
  const counts = groups
    .filter(([count]) => count)
    .map(([count, label]) => String(count) + " " + label);
  return {
    text: "Fetch canceled: " + counts.join(", ") + ".",
    causes: [
      ...namesOf("Fetched", fetched),
      ...failureLines(failed),
      ...namesOf("Canceled", canceled),
      ...namesOf("Not started", notStarted),
    ],
    isError: true,
  };
}

function failureLines(failed: FetchReport["failed"]): string[] {
  return failed.map(({ source, reason }) => nameOf(source) + ": " + reason + ".");
}

/** A fetch that ran to its end. `market` is empty for a fetch of every plugin. */
function completeEnd({ fetched, failed }: FetchReport, market: string): FetchEnd {
  const of = market && " of " + market;
  if (!failed.length && fetched.length) {
    return { text: "Fetched " + plugins(fetched.length) + of + ".", causes: [], isError: false };
  }

  if (!failed.length) {
    const subject = market ? market + " is" : "all plugins are";
    return { text: "Nothing to fetch: " + subject + " up to date.", causes: [], isError: false };
  }

  const reasons = [...new Set(failed.map(({ reason }) => reason))].join(", ");
  const total = plugins(fetched.length + failed.length);
  return {
    text: fetched.length
      ? "Fetched " + String(fetched.length) + " of " + total + of + "."
      : "Fetch failed" + (market && " for " + market) + ": " + reasons + ".",
    causes: failureLines(failed),
    isError: true,
  };
}

/**
 * The result of a fetch of a marketplace, with its scope where another one has
 * it too, or of every plugin. A catalog that could not be read has no number,
 * because nothing says how many plugins it holds, and it makes an error.
 */
export function fetchEnd(report: FetchReport, market: string): FetchEnd {
  const { unread } = report;
  const isStopped = report.canceled.length + report.notStarted.length > 0;
  const end = isStopped ? canceledEnd(report) : completeEnd(report, market);
  const [first] = unread;
  if (!first) {
    return end;
  }

  const isAlone = !isStopped && !report.fetched.length && !report.failed.length;
  if (isAlone && unread.length === 1) {
    const text = "Fetch failed for " + (market || first.marketplace) + ": " + first.reason + ".";
    return { text, causes: [], isError: true };
  }

  const placeOf = ({ marketplace, scope }: UnreadCatalog) => marketplace + " [" + scope + "]";
  return {
    text: [
      isAlone ? "Fetch failed." : end.text,
      ...unread.map((catalog) => "Cannot read " + placeOf(catalog) + "."),
    ].join(" "),
    causes: [...end.causes, ...unread.map((c) => placeOf(c) + ": " + c.reason + ".")],
    isError: true,
  };
}
