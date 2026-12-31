/** @fileoverview How a typed command on several plugins ended, read from its rows and events and never from its text. */

import { listOf } from "./batch.ts";
import { caption, shownVersion } from "./browser-text.ts";
import { failureOf, reinstallOutcome, updateOutcome, versionStep } from "./change-outcome.ts";
import { lostParts } from "./install-outcome.ts";
import { words } from "./operation.ts";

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
  /** The change to show beside a name when a marketplace moves its plugins. */
  readonly versions?: string;
  /** The plugin that it is about. Nothing for a row of the marketplace, or of the command itself. */
  readonly target?: UpdateTarget;
  readonly kind:
    /** The command did for it what it does. */
    | "done"
    | "current"
    | "needs-partial"
    | "recorded"
    /** It is disabled, so the reinstall left it alone. */
    | "disabled"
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
  const omitted = lostParts.filter((reason) => row.reasons.includes(reason));
  const others = row.reasons.filter((reason) => !omitted.includes(reason));
  return said(what, others) + (omitted.length ? said(" Content left out", omitted) : "");
}

/** How a command ended for a plugin, and the words for it. */
type End = readonly [BulkMember["kind"], string];

function updateEnd(row: ResolvedRow): End {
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

function reinstallEnd(row: ResolvedRow): End {
  const outcome = reinstallOutcome(row);
  if (outcome?.kind === "disabled") {
    return ["disabled", "disabled. Nothing reinstalled."];
  }

  if (outcome?.kind !== "reinstalled") {
    return updateEnd(row);
  }

  // The result says it once for all of them.
  const reasons = row.reasons.filter((reason) => reason !== "data kept");
  return ["done", movedText({ ...row, reasons }, versionStep(outcome).slice(2) || "reinstalled")];
}

/** `id` names the plugin or the marketplace of the row in the message. */
function memberOf({ row, scope }: CommandRow, id: string, endOf = updateEnd): BulkMember {
  const [kind, text] = endOf(row);
  const causes = row.failure ? failureOf(row).causes : [];
  return {
    name: row.name,
    kind,
    reasons: row.reasons,
    isPartial:
      (kind === "done" || row.status === "installed") &&
      lostParts.some((reason) => row.reasons.includes(reason)),
    lines: kind === "current" ? [] : [id + " [" + scope + "]: " + text, ...causes],
  };
}

function isOf({ scope, marketplace, plugin }: UpdateTarget, member: CommandRow): boolean {
  return member.scope === scope && member.marketplace === marketplace && member.row.name === plugin;
}

function idOf({ plugin, marketplace }: UpdateTarget): string {
  return plugin + "@" + marketplace;
}

/** What the row of a target says about it. */
function targetMember(member: CommandRow, endOf = updateEnd): BulkMember {
  const { row, marketplace, scope } = member;
  const target = { plugin: row.name, marketplace, scope };
  return { ...memberOf(member, idOf(target), endOf), target };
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

/** The plugins an autoupdate touched, apart from any row about the marketplace itself. */
export function marketMembers(rows: readonly CommandRow[]): BulkMember[] {
  return rows
    .filter(({ row }) => !("marketplaceSubject" in row))
    .map((member) => {
      const { row, scope, marketplace } = member;
      if (row.status === "installed") {
        return dependencyOf(member);
      }

      if (row.name.includes("@")) {
        return memberOf(member, row.name);
      }

      const plugin = targetMember(member);
      const outcome = updateOutcome(row);
      if (outcome?.kind === "current") {
        return {
          ...plugin,
          lines: [row.name + "@" + marketplace + " [" + scope + "]: already up to date."],
        };
      }

      if (outcome?.kind === "updated") {
        return { ...plugin, versions: versionStep(outcome).slice(2) };
      }

      return plugin;
    });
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

/** The statuses of a row about a target of a reinstall. */
const reinstallStatuses: ReadonlySet<string> = new Set([
  "reinstalled",
  "skipped",
  "failed",
  "manual recovery",
]);

/**
 * Sorts the rows of a reinstall, which names every target. `isEmpty` is its own word that it
 * had none. Returns nothing without a row and without that word, for a row that is not about
 * a target, and for two rows of one target.
 */
export function reinstallReport(
  rows: readonly CommandRow[],
  isEmpty: boolean,
  notes: readonly string[],
): BulkReport | undefined {
  const members = rows.map((member) => {
    if (member.row.name !== "(reinstall)") {
      return targetMember(member, reinstallEnd);
    }

    // The row stands for the command, and its result already says that it failed.
    const own = memberOf(member, "");
    return { ...own, lines: own.lines.slice(1) };
  });
  const targets = new Set(
    rows.map(({ row, marketplace, scope }) => [scope, marketplace, row.name].join(" ")),
  );
  const isWhole =
    targets.size === rows.length && rows.every(({ row }) => reinstallStatuses.has(row.status));
  return isWhole && isEmpty === (rows.length === 0) ? { members, notes } : undefined;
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
    if (member.row.name.includes("@")) {
      return dependencyOf(member);
    }

    if (settled.some(({ target }) => isOf(target, member))) {
      return targetMember(member);
    }

    return isStop(member, waiting[0]) ? memberOf(member, member.marketplace) : undefined;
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
function silentMember(target: UpdateTarget, kind: "current" | "not-started"): BulkMember {
  const lines = kind === "current" ? [] : [`${idOf(target)} [${target.scope}]: not started.`];
  return { name: target.plugin, target, kind, reasons: [], isPartial: false, lines };
}

/** What one command of a new attempt said (PBO-05). */
export interface RestEnd {
  readonly target: UpdateTarget;
  /** Nothing when the command did not start. */
  readonly said?: {
    readonly rows: readonly CommandRow[];
    readonly notes: readonly string[];
    /** All of it, for a command without a row about its plugin. */
    readonly text: string;
  };
}

/** The member of a command that has one plugin, and what else that command said. */
function restMember(
  action: BulkChange["action"],
  { target, said: words }: RestEnd,
): { readonly members: readonly BulkMember[]; readonly notes: readonly string[] } {
  if (!words) {
    return { members: [silentMember(target, "not-started")], notes: [] };
  }

  const { rows, notes, text } = words;
  // A command that fails before it comes to the plugin names its row after something else.
  const row =
    rows.find((member) => isOf(target, member)) ?? rows.find((m) => m.row.status === "failed");
  const others = rows.filter((member) => member !== row).map(dependencyOf);
  const base = { name: target.plugin, target };
  if (row) {
    const own = memberOf(row, idOf(target), action === "update" ? updateEnd : reinstallEnd);
    return { members: [{ ...own, ...base }, ...others], notes };
  }

  const lines = [`${idOf(target)} [${target.scope}]: ${text}`];
  const failed = { ...base, kind: "failed", reasons: [], isPartial: false, lines } as const;
  return { members: [failed, ...others], notes: [] };
}

/** The report of the commands of a new attempt together, each with one plugin (PBO-05). */
export function restReport(action: BulkChange["action"], ends: readonly RestEnd[]): BulkReport {
  const parts = ends.map((end) => restMember(action, end));
  return {
    members: parts.flatMap(({ members }) => members),
    notes: parts.flatMap(({ notes }) => notes),
  };
}

/**
 * PBO-05: the plugins that failed or did not start. Nothing when the command named no plugin,
 * so that nobody knows which ones are left.
 */
export function unfinishedOf({ members }: BulkReport): readonly UpdateTarget[] | undefined {
  const isLeft = ({ kind }: BulkMember) => kind === "failed" || kind === "not-started";
  return members.some(({ target }) => target)
    ? members.filter(isLeft).flatMap(({ target }) => target ?? [])
    : undefined;
}

/** Whether nothing moved, and another run could still change that. */
export function isStuck({ members }: BulkReport): boolean {
  const has = (...kinds: BulkMember["kind"][]) => members.some(({ kind }) => kinds.includes(kind));
  return !has("done") && has("failed", "not-started");
}

function isAllDisabled({ members }: BulkReport): boolean {
  return members.length > 0 && members.every(({ kind }) => kind === "disabled");
}

/** The result of a command that had nothing to do. */
function idleText({ members }: BulkReport, command: BulkChange, market: string): string {
  if (members.length) {
    return market ? "The plugins of " + market + " are already up to date." : "Already up to date.";
  }

  const { action, marketplace, scope, local } = command;
  return [
    "Nothing to " + action + ": no plugins",
    ...(marketplace === undefined ? [] : ["of", marketplace]),
    local ? "are declared in Local of" : "are installed in",
    (scope ? caption(scope) : "either") + " scope.",
  ].join(" ");
}

/** The result of a reinstall that found only disabled plugins, which it leaves as they are. */
function disabledText({ scope, local }: BulkChange, market: string): string {
  const end = " disabled: nothing reinstalled.";
  if (market) {
    const plugins = local
      ? `plugins of ${market} declared in Local`
      : `installed plugins of ${market}`;
    return "The " + plugins + " are" + end;
  }

  const plugin = local ? "plugin declared in Local" : "installed plugin";
  return "Every " + plugin + (scope ? " of " + caption(scope) + " scope" : "") + " is" + end;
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
    return words[command.action].done + " " + plugins + (market && " of " + market) + ".";
  }

  if (failed.length) {
    const reasons = [...new Set(failed.flatMap((member) => member.reasons))].join(", ");
    const subject = caption(command.action) + " failed" + (market && " for " + market);
    return subject + (reasons && ": " + reasons) + ".";
  }

  if (isAllDisabled(report)) {
    return disabledText(command, market);
  }

  const stayed = ["needs-partial", "recorded", "disabled", "gone", "held"] as const;
  return stayed.some((kind) => of(kind).length)
    ? "Nothing " + words[command.action].done.toLowerCase() + (market && " for " + market) + "."
    : idleText(report, command, market);
}

/** Puts the warning before names and versions can fill both rows of the notice. */
export function omissionWarning(members: readonly BulkMember[]): string[] {
  const partial = members.filter(({ isPartial }) => isPartial);
  return partial.length ? ["⚠ Content left out: " + listOf(partial) + "."] : [];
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
    ["Disabled, not reinstalled", isAllDisabled(report) ? [] : of("disabled")],
    ["No longer offered", of("gone")],
    ["Held", of("held")],
    ["Failed", failed],
    ["Not started", isWhole ? [] : of("not-started")],
  ] as const;
  return {
    text: [
      ...omissionWarning(members),
      leadText(report, command, market),
      ...groups
        .filter(([, plugins]) => plugins.length)
        .map(([label, plugins]) => label + ": " + listOf(plugins) + "."),
      ...(members.some(({ reasons }) => reasons.includes("data kept")) ? ["Data kept."] : []),
    ].join(" "),
    causes: [...members.flatMap(({ lines }) => lines), ...notes],
    isError: members.some(({ kind }) => ["held", "failed", "not-started"].includes(kind)),
  };
}
