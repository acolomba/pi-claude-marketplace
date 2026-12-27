/** @fileoverview How a typed command on several plugins ended, read from its rows and events and never from its text. */

import { listOf } from "./batch.ts";
import { caption, shownVersion } from "./browser-text.ts";
import { failureOf, updateOutcome, versionStep } from "./change-outcome.ts";
import { omissions } from "./install-outcome.ts";

import type { UpdateProgress, UpdateTarget } from "../../orchestrators/plugin/update-preflight.ts";
import type { ResolvedRow } from "../../shared/notification-resolve.ts";
import type { Scope } from "../../shared/types.ts";
import type { FetchEnd } from "./operation.ts";
import type { BulkChange } from "./plugin-browser.ts";

/** A row of a command, with the marketplace and the scope of its block. */
export interface CommandRow {
  readonly marketplace: string;
  readonly scope: Scope;
  readonly row: ResolvedRow;
}

/** What the command says about one plugin, or about the marketplace that stopped it. */
export interface BulkMember {
  readonly name: string;
  readonly kind:
    /** The command did for it what it does. */
    | "done"
    | "current"
    | "needs-partial"
    | "recorded"
    | "gone"
    | "held"
    | "failed"
    | "not-started"
    /** It came in with a plugin that needs it, so the result does not count it. */
    | "dependency";
  /** Why it failed. */
  readonly reasons: readonly string[];
  /** Whether Pi left out a part of the new version. */
  readonly isPartial: boolean;
  /** What the message says about it. */
  readonly lines: readonly string[];
}

/** How a command on several plugins ended. */
export interface BulkReport {
  readonly members: readonly BulkMember[];
  /** What else the command said. */
  readonly notes: readonly string[];
}

/** Words of a line, with the reasons that they do not say themselves. */
function said(what: string, reasons: readonly string[]): string {
  return what + (reasons.length ? " (" + reasons.join(", ") + ")." : ".");
}

function movedText(row: ResolvedRow, what: string): string {
  const omitted = omissions.filter((reason) => row.reasons.includes(reason));
  const others = row.reasons.filter((reason) => !omitted.includes(reason));
  return said(what, others) + (omitted.length ? said(" Content left out", omitted) : "");
}

/** How the command ended for the plugin of a row, and the words for it. */
function endOf(row: ResolvedRow): readonly [BulkMember["kind"], string] {
  const outcome = updateOutcome(row);
  switch (outcome?.kind) {
    case "updated":
      return ["done", movedText(row, versionStep(outcome).slice(2) || "updated")];
    case "needs-partial":
      return ["needs-partial", said("needs Partial", row.reasons)];
    case "recorded":
      return ["recorded", "disabled. The offered version is recorded, nothing installed."];
    case "gone":
      return ["gone", "not offered any more."];
    case "held": {
      const version = shownVersion(outcome.version);
      return ["held", version === undefined ? "stays installed." : `stays at ${version}.`];
    }

    case "current":
      return ["current", ""];
    case "offer-changed":
    case undefined:
      return ["failed", (row.reasons.join(", ") || row.status) + "."];
  }
}

/** `id` names the plugin or the marketplace of the row in the message. */
function memberOf({ row, scope }: CommandRow, id: string): BulkMember {
  const [kind, text] = endOf(row);
  const causes = row.failure ? failureOf(row).causes : [];
  return {
    name: row.name,
    kind,
    reasons: row.reasons,
    isPartial: row.status === "partially-installed",
    lines: kind === "current" ? [] : [id + " [" + scope + "]: " + text, ...causes],
  };
}

function isOf({ scope, marketplace, plugin }: UpdateTarget, member: CommandRow): boolean {
  return member.scope === scope && member.marketplace === marketplace && member.row.name === plugin;
}

/** A dependency that came in with a plugin, whose name holds its marketplace. */
function dependencyOf(member: CommandRow): BulkMember {
  const { row } = member;
  const own = memberOf(member, row.name);
  const [, ...causes] = own.lines;
  const line = row.name + " [" + member.scope + "]: " + movedText(row, "installed");
  const lines = row.status === "installed" ? [line, ...causes] : own.lines;
  return { ...own, kind: "dependency", lines };
}

/** The row of the marketplace that could not be synced, which ended the command. */
function isStop({ row, marketplace, scope }: CommandRow, next: UpdateTarget | undefined): boolean {
  return (
    row.status === "failed" &&
    row.name === marketplace &&
    next?.marketplace === marketplace &&
    next.scope === scope
  );
}

/** The report of a command that could not read its targets, with one row that says why. */
function unreadReport(
  rows: readonly CommandRow[],
  notes: readonly string[],
): BulkReport | undefined {
  const [only] = rows;
  if (rows.length !== 1 || only?.row.status !== "failed") {
    return undefined;
  }

  const member = memberOf(only, "");
  return { members: [{ ...member, lines: member.lines.slice(1) }], notes };
}

/** What a prune says about a dependency that is gone, or that a dry run would take (PBL-09). */
function prunedMember({ row, marketplace, scope }: CommandRow, isDry: boolean): BulkMember {
  const name = row.name + "@" + marketplace;
  const lead = name + " [" + scope + "]: ";
  const reasons = row.reasons.filter((reason) => reason !== "dependency pruned");
  const causes = row.failure ? failureOf(row).causes : [];
  const lines = [lead + said(isDry ? "would go" : "removed", reasons), ...causes];
  return { name, kind: "done", reasons: row.reasons, isPartial: false, lines };
}

/**
 * Sorts the rows of a prune, which names only what it took and what stopped it. `isEmpty` is
 * its own word that nothing was unused. Returns nothing without a row and without that word,
 * and for a row of a removal in a dry run or the other way round.
 */
export function pruneReport(
  rows: readonly CommandRow[],
  { isDry, isEmpty }: { readonly isDry: boolean; readonly isEmpty: boolean },
  notes: readonly string[],
): BulkReport | undefined {
  const pruned = isDry ? "will uninstall" : "uninstalled";
  const members = rows.map((member) => {
    const { row, marketplace } = member;
    if (row.status === pruned && row.reasons.includes("dependency pruned")) {
      return prunedMember(member, isDry);
    }

    if (row.status !== "failed") {
      return undefined;
    }

    const name = row.name + "@" + marketplace;
    const own = memberOf(member, name);
    // The row `(prune)` stands for the command, and its result already says that it failed.
    return row.name === "(prune)" ? { ...own, lines: own.lines.slice(1) } : { ...own, name };
  });
  const known = members.filter((member) => member !== undefined);
  known.sort((a, b) => a.name.localeCompare(b.name));
  return known.length === rows.length && isEmpty === (rows.length === 0)
    ? { members: known, notes }
    : undefined;
}

/**
 * Sorts every target of a command into one end. The command takes its targets one after
 * the other, so those without an end are the last ones. Returns nothing when rows and
 * events do not fit together. Then nobody can say what happened to each plugin.
 */
export function bulkReport(
  rows: readonly CommandRow[],
  events: readonly UpdateProgress[],
  notes: readonly string[],
): BulkReport | undefined {
  const [first] = events;
  if (first?.kind !== "started") {
    return unreadReport(rows, notes);
  }

  const settled = events.filter((event) => event.kind === "settled");
  const waiting = first.targets.slice(settled.length);
  const named = rows.map((member) => {
    const { row, marketplace } = member;
    if (row.name.includes("@")) {
      return dependencyOf(member);
    }

    if (settled.some(({ target }) => isOf(target, member))) {
      return memberOf(member, row.name + "@" + marketplace);
    }

    return isStop(member, waiting[0]) ? memberOf(member, marketplace) : undefined;
  });
  const members = named.filter((member) => member !== undefined);
  // A plugin that is up to date can have no row.
  const silent = settled.filter(({ target }) => !rows.some((member) => isOf(target, member)));
  const isWhole =
    members.length === rows.length &&
    silent.every(({ outcome }) => outcome === "unchanged") &&
    settled.every(({ target }) => rows.filter((member) => isOf(target, member)).length < 2) &&
    // Only a failure ends the command before its last target.
    (waiting.length === 0 || members.some(({ kind }) => kind === "failed"));
  return isWhole
    ? {
        members: [
          ...members,
          ...silent.map(({ target }) => silentMember(target, "current")),
          ...waiting.map((target) => silentMember(target, "not-started")),
        ],
        notes,
      }
    : undefined;
}

/** A target that the command says nothing about. */
function silentMember(
  { plugin, marketplace, scope }: UpdateTarget,
  kind: "current" | "not-started",
): BulkMember {
  const lines = kind === "current" ? [] : [`${plugin}@${marketplace} [${scope}]: not started.`];
  return { name: plugin, kind, reasons: [], isPartial: false, lines };
}

/** Whether nothing moved, and another run could still change that. */
export function isStuck({ members }: BulkReport): boolean {
  const has = (...kinds: BulkMember["kind"][]) => members.some(({ kind }) => kinds.includes(kind));
  return !has("done") && has("failed", "not-started");
}

/** The result of a command that had nothing to do. */
function idleText({ members }: BulkReport, command: BulkChange, market: string): string {
  if (members.length) {
    return market ? "The plugins of " + market + " are already up to date." : "Already up to date.";
  }

  const { marketplace, scope, local } = command;
  return [
    "Nothing to update: no plugins",
    ...(marketplace === undefined ? [] : ["of", marketplace]),
    local ? "are declared in Local of" : "are installed in",
    (scope ? caption(scope) : "either") + " scope.",
  ].join(" ");
}

/** The first sentence of a prune. It names every plugin, and its list ends without a period. */
function pruneText(done: readonly BulkMember[], isDry: boolean, isLast: boolean): string {
  if (!done.length) {
    return "No unused dependencies to prune.";
  }

  const count = String(done.length) + " unused dependenc" + (done.length === 1 ? "y" : "ies");
  const names = done.map(({ name }) => name).join(", ");
  return (isDry ? "Would prune " : "Pruned ") + count + ": " + names + (isLast ? "" : ".");
}

/** The first sentence of a result. */
function leadText(report: BulkReport, command: BulkChange, market: string): string {
  const of = (kind: BulkMember["kind"]) => report.members.filter((member) => member.kind === kind);
  const done = of("done");
  const { length } = done;
  const failed = of("failed");
  if (command.action === "prune" && (length || !failed.length)) {
    return pruneText(done, command.dryRun === true, !failed.length);
  }

  if (length) {
    const plugins = String(length) + (length === 1 ? " plugin" : " plugins");
    return "Updated " + plugins + (market && " of " + market) + ".";
  }

  if (failed.length) {
    const reasons = [...new Set(failed.flatMap((member) => member.reasons))].join(", ");
    const subject = caption(command.action) + " failed" + (market && " for " + market);
    return subject + (reasons && ": " + reasons) + ".";
  }

  const stayed = ["needs-partial", "recorded", "gone", "held"] as const;
  return stayed.some((kind) => of(kind).length)
    ? "Nothing updated" + (market && " for " + market) + "."
    : idleText(report, command, market);
}

/**
 * The result of a command on several plugins, as a line and what its message adds.
 * `market` is the marketplace that the command names, with its scope where another one
 * has it too, or empty.
 */
export function bulkText(report: BulkReport, command: BulkChange, market: string): FetchEnd {
  const { members, notes } = report;
  const of = (kind: BulkMember["kind"]) => members.filter((member) => member.kind === kind);
  const isWhole = members.every(({ kind }) =>
    ["failed", "not-started", "dependency"].includes(kind),
  );
  // The first sentence already says why when nothing moved.
  const failed = of("done").length ? of("failed") : [];
  const groups = [
    ["Needs Partial", of("needs-partial")],
    ["Disabled, not installed", of("recorded")],
    ["Content left out", of("done").filter(({ isPartial }) => isPartial)],
    ["No longer offered", of("gone")],
    ["Held", of("held")],
    ["Failed", failed],
    ["Not started", isWhole ? [] : of("not-started")],
  ] as const;
  return {
    text: [
      leadText(report, command, market),
      ...groups
        .filter(([, plugins]) => plugins.length)
        .map(([label, plugins]) => label + ": " + listOf(plugins) + "."),
    ].join(" "),
    causes: [...members.flatMap(({ lines }) => lines), ...notes],
    isError: members.some(({ kind }) => ["held", "failed", "not-started"].includes(kind)),
  };
}
