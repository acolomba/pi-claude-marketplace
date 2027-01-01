/**
 * @fileoverview How a typed Enable, Disable, Uninstall, Update or Reinstall ended, read from
 * its row and never from its text.
 */

import assert from "node:assert/strict";

import { shownVersion } from "./browser-text.ts";
import { lostParts } from "./install-outcome.ts";

import type { ResolvedRow } from "../../shared/notification-resolve.ts";
import type { PluginNotificationMessage, Reason } from "../../shared/notification-types.ts";

/** Why the command changed nothing, when the browser has words of its own for it. */
export type Refusal =
  | {
      /** Local decides the state against the change of Base (TUI-S68). */
      readonly kind: "overridden";
      /** What Local says. */
      readonly isEnabled: boolean;
    }
  /** Another plugin needs the one that Disable or Uninstall names. */
  | { readonly kind: "needed"; readonly action: "disable" | "uninstall" }
  /** More would go than the question of a removal named (PBL-08). */
  | { readonly kind: "changed" };

/** How an update ended, as far as its row says it. */
export type UpdateOutcome =
  | {
      readonly kind: "updated";
      readonly from?: string | undefined;
      readonly to?: string | undefined;
    }
  /** The marketplace offers nothing newer. */
  | { readonly kind: "current" }
  /** The offer has parts that Pi leaves out, and the user did not consent to that. */
  | { readonly kind: "needs-partial" }
  /** The command found a version that leaves out a part which the form did not show (PBL-07). */
  | { readonly kind: "offer-changed" }
  /** The plugin is disabled. Its record has the offered version, and nothing was installed. */
  | { readonly kind: "recorded"; readonly version?: string | undefined }
  /** Another plugin needs a version that the marketplace does not offer now. */
  | { readonly kind: "held"; readonly version?: string | undefined }
  /** The marketplace does not offer the plugin any more. */
  | { readonly kind: "gone"; readonly version?: string | undefined };

/** How a reinstall ended. It takes what the marketplace offers, as an update does. */
export type ReinstallOutcome =
  | {
      readonly kind: "reinstalled";
      readonly from?: string | undefined;
      readonly to?: string | undefined;
    }
  /** A reinstall leaves a disabled plugin as it is (ENBL-05). */
  | { readonly kind: "disabled" }
  | Extract<UpdateOutcome, { readonly kind: "held" | "gone" | "offer-changed" }>;

export type ChangeOutcome = Refusal | UpdateOutcome | ReinstallOutcome;

/** Why a row failed: its reasons, its causes, and what the command could not undo. */
export function failureOf({ reasons, failure }: ResolvedRow): {
  readonly reason: string;
  readonly causes: readonly string[];
} {
  // Each failed row gets one, also without a cause.
  assert(failure);
  const causes = [
    ...(failure.cause?.causeChain ?? []),
    ...failure.leaks.map((leak) => "leaked: " + leak),
    ...failure.rollbackPartial.flatMap((entry) => [
      `[${entry.phase}] (rollback failed)`,
      ...(entry.cause?.causeChain ?? []),
    ]),
  ];
  return { reason: reasons.join(", "), causes };
}

/** Returns nothing for a row whose reasons are all that there is to say. */
export function changeOutcome(
  action: "enable" | "disable" | "uninstall",
  status: PluginNotificationMessage["status"],
  reasons: readonly Reason[],
): Refusal | undefined {
  if (action !== "enable" && reasons.includes("dependents remain")) {
    return { kind: "needed", action };
  }

  if (status !== "failed") {
    return undefined;
  }

  const isEnabled = reasons.includes("enabled in local layer");
  if (isEnabled || reasons.includes("disabled in local layer")) {
    return { kind: "overridden", isEnabled };
  }

  return action === "uninstall" && reasons.includes("concurrently updated")
    ? { kind: "changed" }
    : undefined;
}

/** Says what is still true of the plugin, and what the user can do. */
export function changeText(outcome: Refusal, name: string, causes: readonly string[]): string {
  if (outcome.kind === "changed") {
    return causes.join(" ");
  }

  if (outcome.kind === "needed") {
    const state = outcome.action === "disable" ? "enabled" : "installed";
    // The command names the plugins, and the order in which to change them.
    return [`${name} stays ${state}.`, ...causes.slice(0, 1)].join(" ");
  }

  const [state, does, wish] = outcome.isEnabled
    ? ["enabled", "enables", "disable"]
    : ["disabled", "disables", "enable"];
  return `${name} stays ${state}: Local ${does} it. Choose Local to ${wish} it.`;
}

/**
 * Returns nothing for a row whose reasons are all that there is to say. `recorded` is the
 * version of the record after the command, for a row that does not name it.
 */
export function updateOutcome(row: ResolvedRow, recorded?: string): UpdateOutcome | undefined {
  if (row.status === "updated") {
    return { kind: "updated", from: row.from, to: row.to };
  }

  if (row.status === "partially-installed") {
    return { kind: "updated", from: row.from, to: row.version };
  }

  if (row.status === "partially-upgradable") {
    return { kind: "needs-partial" };
  }

  if (row.status !== "skipped") {
    return undefined;
  }

  if (row.reasons.includes("up-to-date")) {
    return { kind: "current" };
  }

  if (row.reasons.includes("already disabled")) {
    return { kind: "recorded", version: recorded };
  }

  if (row.reasons.includes("dependents constrain")) {
    return { kind: "held", version: row.version ?? recorded };
  }

  if (row.reasons.includes("not in manifest")) {
    return { kind: "gone", version: row.version ?? recorded };
  }

  return row.reasons.some((reason) => lostParts.includes(reason))
    ? { kind: "offer-changed" }
    : undefined;
}

/** Returns nothing for a row whose reasons are all that there is to say. */
export function reinstallOutcome(
  row: ResolvedRow,
  recorded?: string,
): ReinstallOutcome | undefined {
  if (row.status === "reinstalled") {
    return { kind: "reinstalled", from: row.from, to: row.version };
  }

  if (row.status === "skipped" && row.reasons.includes("already disabled")) {
    return { kind: "disabled" };
  }

  const stayed = updateOutcome(row, recorded);
  return stayed?.kind === "held" || stayed?.kind === "gone" || stayed?.kind === "offer-changed"
    ? stayed
    : undefined;
}

/** Whether a plugin stayed as it was and its row does not say at which version. */
export function lacksVersion(change: ChangeOutcome | undefined): boolean {
  return (
    (change?.kind === "recorded" || change?.kind === "held" || change?.kind === "gone") &&
    change.version === undefined
  );
}

/** Names the version that stays, when it is one that a person can read. */
function stays(name: string, version: string | undefined): string {
  const installed = shownVersion(version);
  return `${name} stays ${installed === undefined ? "installed" : "at " + installed}`;
}

/** Says what is still true of a plugin that its command left as it was, and the first cause. */
export function updateText(
  outcome: Exclude<UpdateOutcome | ReinstallOutcome, { readonly kind: "updated" | "reinstalled" }>,
  name: string,
  marketplace: string,
  causes: readonly string[] = [],
): string {
  switch (outcome.kind) {
    case "current":
      return `${name} is already up to date.`;
    case "disabled":
      return `${name} is disabled: nothing reinstalled.`;
    case "needs-partial":
      return `${name} needs Force update. Info lists what it omits.`;
    case "offer-changed":
      return "The offer changed. Check it again.";
    case "recorded": {
      const recorded = shownVersion(outcome.version);
      const what = recorded === undefined ? "the offered version is" : `version ${recorded}`;
      return `${name} is disabled: ${what} recorded, nothing installed.`;
    }

    case "held": {
      const [cause] = causes;
      return stays(name, outcome.version) + (cause === undefined ? "." : `: ${cause}.`);
    }

    case "gone":
      return `${stays(name, outcome.version)}. ${marketplace} does not offer it any more.`;
  }
}

/** The versions behind the name of an updated or reinstalled plugin. Two equal ones would tell nothing. */
export function versionStep({
  from,
  to,
}: {
  readonly from?: string | undefined;
  readonly to?: string | undefined;
}): string {
  const [before, after] = [shownVersion(from), shownVersion(to)];
  return before && after && before !== after ? `: ${before} → ${after}` : "";
}
