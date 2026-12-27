/** @fileoverview How a typed update of several plugins ended, read from its rows and never from its text. */

import { listOf } from "./batch.ts";
import { updateOutcome, versionStep } from "./change-outcome.ts";

import type { ResolvedRow } from "../../shared/notification-resolve.ts";
import type { Scope } from "../../shared/types.ts";
import type { FetchEnd } from "./operation.ts";

/** A row of a command, with the marketplace and the scope of its block. */
export interface CommandRow {
  readonly marketplace: string;
  readonly scope: Scope;
  readonly row: ResolvedRow;
}

/** How the command ended for one plugin. */
export interface BulkMember {
  readonly name: string;
  readonly kind: "updated" | "needs-partial" | "recorded";
  /** What the message says about it. */
  readonly lines: readonly string[];
}

/** How a command on several plugins ended, for each plugin that was not up to date. */
export interface BulkReport {
  readonly members: readonly BulkMember[];
}

function idOf({ row, marketplace, scope }: CommandRow): string {
  return row.name + "@" + marketplace + " [" + scope + "]";
}

function memberOf(member: CommandRow): BulkMember | undefined {
  const { row } = member;
  const lead = idOf(member);
  const outcome = updateOutcome(row);
  const why = row.reasons.length ? " (" + row.reasons.join(", ") + ")." : ".";
  if (outcome?.kind === "updated") {
    const line = lead + (versionStep(outcome) || ": updated") + ".";
    return { name: row.name, kind: outcome.kind, lines: [line] };
  }

  if (outcome?.kind === "needs-partial") {
    return { name: row.name, kind: outcome.kind, lines: [lead + ": needs Partial" + why] };
  }

  if (outcome?.kind === "recorded") {
    const line = lead + ": disabled. The offered version is recorded, nothing installed.";
    return { name: row.name, kind: outcome.kind, lines: [line] };
  }

  return undefined;
}

/** Returns nothing when a row has no place in the result. */
export function bulkReport(rows: readonly CommandRow[]): BulkReport | undefined {
  const members = rows.map(memberOf).filter((member) => member !== undefined);
  return members.length === rows.length ? { members } : undefined;
}

function idleText(members: readonly BulkMember[], market: string): string {
  if (members.length) {
    return "Nothing updated" + (market && " for " + market) + ".";
  }

  return market ? "The plugins of " + market + " are already up to date." : "Already up to date.";
}

/**
 * The result of a command on several plugins, as a line and what its message adds.
 * `market` is the marketplace that the command names, with its scope where another one
 * has it too, or empty.
 */
export function bulkText({ members }: BulkReport, market: string): FetchEnd {
  const of = (kind: BulkMember["kind"]) => members.filter((member) => member.kind === kind);
  const { length } = of("updated");
  const groups = [
    ["Needs Partial", of("needs-partial")],
    ["Disabled, not installed", of("recorded")],
  ] as const;
  const updated = String(length) + (length === 1 ? " plugin" : " plugins");
  return {
    text: [
      length ? "Updated " + updated + (market && " of " + market) + "." : idleText(members, market),
      ...groups
        .filter(([, plugins]) => plugins.length)
        .map(([label, plugins]) => label + ": " + listOf(plugins) + "."),
    ].join(" "),
    causes: members.flatMap(({ lines }) => lines),
    isError: false,
  };
}
