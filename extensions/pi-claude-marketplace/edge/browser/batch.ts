/** @fileoverview Installs several plugins, each with its own typed install (PBL-05). */

import assert from "node:assert/strict";

import { caption, clean } from "./browser-text.ts";
import { chosenOptions, type InstallOptions, needsPartial } from "./install-form.ts";
import {
  confirmedOffer,
  hasSameSource,
  installScopes,
  isDependencyIn,
  isSameOffer,
  same,
} from "./retry.ts";
import { isTypable } from "./shown-command.ts";

import type { FetchedSource } from "../../orchestrators/plugin/fetch.ts";
import type { PluginInfoRow } from "../../shared/notification-types.ts";
import type { Scope } from "../../shared/types.ts";
import type { ConfirmedOffer } from "./browser-session.ts";
import type { FetchEnd, Progress } from "./operation.ts";
import type {
  ApplyConflict,
  BrowserResult,
  BulkInstall,
  MarketplaceEntry,
  MemberInstall,
  OfferCheck,
  PluginChange,
  PluginEntry,
} from "./plugin-browser.ts";
import type { PluginName } from "./selection.ts";

function marketIn(
  markets: readonly MarketplaceEntry[],
  name: string,
  scope: Scope,
): MarketplaceEntry | undefined {
  return markets.find((m) => m.name === name && m.scope === scope);
}

function entryIn(
  markets: readonly MarketplaceEntry[],
  plugin: PluginName,
  scope: Scope,
): PluginEntry | undefined {
  return marketIn(markets, plugin.marketplace, scope)?.plugins.find((p) => same(p, plugin));
}

/**
 * The scopes that every member permits. When none does, the form still offers what
 * the marketplaces allow, and the run says which members their scope could not install.
 */
export function batchScopes(
  markets: readonly MarketplaceEntry[],
  members: readonly PluginName[],
): readonly Scope[] {
  const permitted = members.map((p) => installScopes(markets, p));
  const common = (["project", "user"] as const).filter((scope) =>
    permitted.every((scopes) => scopes.includes(scope)),
  );
  if (common.length || members.length === 1) {
    return common;
  }

  // Project takes a marketplace of User when it has none.
  const isInUser = members.every((p) => marketIn(markets, p.marketplace, "user"));
  return isInUser ? ["project", "user"] : ["project"];
}

/** TUI-S78: `shown` is the scope of the marketplace whose page opened the form. */
export function startScope(
  markets: readonly MarketplaceEntry[],
  members: readonly PluginName[],
  shown: Scope | undefined,
): Scope {
  const holds = (scope: Scope) => members.every((p) => entryIn(markets, p, scope)?.installed);
  const start = shown ?? (holds("user") && !holds("project") ? "project" : "user");
  const [first = start, ...others] = batchScopes(markets, members);
  return others.includes(start) ? start : first;
}

/** Whether a scope declares a marketplace of the members in Local alone. Base cannot use it. */
export function isLocalOnly(
  markets: readonly MarketplaceEntry[],
  members: readonly PluginName[],
  scope: Scope,
): boolean {
  return members.some((p) => marketIn(markets, p.marketplace, scope)?.layer === "local");
}

/**
 * TUI-S82: names the scope of an installation when the user saw a member in the
 * other one. `shown` is the scope of the marketplace whose page opened the form.
 */
export function batchPlace(
  markets: readonly MarketplaceEntry[],
  members: readonly PluginName[],
  scope: Scope,
  shown: Scope | undefined,
): string {
  const other = scope === "project" ? "user" : "project";
  const isApart =
    shown === other ||
    members.some((p) => {
      const entry = entryIn(markets, p, other);
      return entry && (entry.installed || shown === undefined);
    });
  return isApart ? " in " + caption(scope) + " scope" : "";
}

/** One plugin of a batch, as the user saw it at the press of the last row. */
export interface BatchStep extends MemberInstall {
  readonly check: OfferCheck;
  /** Whether the plugin needs a Partial that is off, so that no command runs. */
  readonly lacksPartial: boolean;
  /** Whether its marketplace has another source now, so that no command runs. */
  readonly isMoved?: boolean;
}

function sourceFor(
  markets: readonly MarketplaceEntry[],
  marketplace: string,
  scope: Scope,
): MarketplaceEntry {
  const source = marketIn(markets, marketplace, scope) ?? marketIn(markets, marketplace, "user");
  assert.ok(source, "a permitted scope has a source for each member");
  return source;
}

/**
 * Fixes what runs for each member. `--partial` goes only to a plugin whose
 * omissions the user could read. A remote one runs without it, and so does one
 * that its source does not show (PBL-03).
 */
export function planBatch(
  markets: readonly MarketplaceEntry[],
  members: readonly PluginName[],
  { scope, local, partial }: InstallOptions & Pick<PluginChange, "scope" | "local">,
): readonly BatchStep[] {
  const isLocal = local === true || isLocalOnly(markets, members, scope);
  return members.map(({ name, marketplace }) => {
    const source = sourceFor(markets, marketplace, scope);
    const entry = source.plugins.find((p) => same(p, { name, marketplace }));
    const isKnown = entry !== undefined && entry.status !== "remote";
    const options = chosenOptions({ partial: partial && isKnown });
    return {
      command: { action: "install", plugin: name, marketplace, scope, local: isLocal, ...options },
      seen: confirmedOffer(undefined, source),
      check: { target: scope, source },
      lacksPartial: !partial && entry !== undefined && needsPartial(entry.status),
    };
  });
}

/** Keeps the warning that the user accepted with the member that it named. */
export function approvedSteps(
  steps: readonly BatchStep[],
  conflicts: readonly ApplyConflict[],
): readonly BatchStep[] {
  return steps.map((step) => {
    const { plugin, marketplace } = step.command;
    const conflict = conflicts.find(({ key }) => key === plugin + "@" + marketplace);
    return conflict ? { ...step, check: { ...step.check, disablingLayer: conflict.layer } } : step;
  });
}

/** Notes for a new attempt what each plugin offered before the first command. */
export function noteOffers(
  steps: readonly BatchStep[],
  offers: readonly (PluginInfoRow | undefined)[],
): readonly BatchStep[] {
  return steps.map((step, index) => ({ ...step, seen: { ...step.seen, info: offers[index] } }));
}

/**
 * What a new attempt runs for an enabled dependency of the target scope, or nothing for
 * any other plugin. Its install changes the record and the configuration and no file
 * (D-04-07). So its offer has no say for itself, and Partial follows the installed copy.
 * What the user saw and chose stays, for the consent of the others and a later attempt.
 */
export function promotionOf(
  markets: readonly MarketplaceEntry[],
  { partial: wantsPartial = false, ...command }: PluginChange,
  seen: ConfirmedOffer | undefined,
): BatchStep | undefined {
  const { plugin: name, marketplace, scope } = command;
  const promoted = entryIn(markets, { name, marketplace }, scope);
  if (!promoted?.isDependency || promoted.status === "disabled") {
    return undefined;
  }

  const source = sourceFor(markets, marketplace, scope);
  const partial = promoted.status === "partially-installed";
  return {
    command: { ...command, ...(partial && { partial }) },
    seen: { wantsPartial, ...(seen ?? confirmedOffer(undefined, source)) },
    check: { target: scope, source, promoted },
    lacksPartial: false,
  };
}

/**
 * The install of a plugin that a new attempt cannot make explicit. If an earlier attempt
 * was to do that, its Partial came from a copy that is gone. Then only the choice of the
 * user counts, and no offer is confirmed, because this install copies files.
 */
export function ownInstall({
  command: { partial, ...command },
  seen: { wantsPartial, ...offer },
}: MemberInstall): MemberInstall {
  return {
    command: { ...command, ...((wantsPartial ?? partial) && { partial: true }) },
    seen: wantsPartial === undefined ? offer : { ...offer, info: undefined },
  };
}

/** Fixes what a new attempt runs for the members that are left, before anybody reads them again. */
export function repeatBatch(
  markets: readonly MarketplaceEntry[],
  { installs }: BulkInstall,
): readonly BatchStep[] {
  return installs.map((kept) => {
    const install = ownInstall(kept);
    const { marketplace, scope } = install.command;
    const source = sourceFor(markets, marketplace, scope);
    const isMoved = !hasSameSource(install.seen, source, scope);
    const step = { ...install, check: { target: scope, source }, lacksPartial: false, isMoved };
    return promotionOf(markets, kept.command, kept.seen) ?? step;
  });
}

/** A step that lost its consent to Partial. It runs only when its plugin needs none. */
function withoutPartial(
  { command: { partial: _, ...command }, ...step }: BatchStep,
  info: PluginInfoRow | undefined,
): BatchStep {
  const key = { name: command.plugin, marketplace: command.marketplace };
  const status = info?.status ?? step.check.source.plugins.find((p) => same(p, key))?.status;
  return { ...step, command, lacksPartial: status !== undefined && needsPartial(status) };
}

/**
 * Takes Partial from every member of a new attempt, unless each one still has the offer
 * that the user agreed to (PBL-03). One box gave the consent for all of them, and
 * `--partial` covers the dependencies of a plugin too. So one member could bring in or
 * update another one that has no consent. `isBarred` says that a plugin of the first
 * attempt still waits for one. A member that only becomes explicit keeps its own Partial,
 * but its offer counts for the others.
 */
export function checkConsent(
  steps: readonly BatchStep[],
  offers: readonly (PluginInfoRow | undefined)[],
  isBarred: boolean,
): readonly BatchStep[] {
  const isCovered =
    !isBarred &&
    steps.every(({ seen, check: { source, target } }, index) =>
      isSameOffer(seen, confirmedOffer(offers[index], source), target),
    );
  return steps.map((step, index) =>
    step.check.promoted || (step.command.partial && isCovered)
      ? step
      : withoutPartial(step, offers[index]),
  );
}

/** How the install of one member ended. */
export interface BatchEnd {
  readonly plugin: PluginName;
  readonly kind:
    | "installed"
    | "already installed"
    | "failed"
    | "needs-partial"
    | "unavailable"
    /** The user stopped the batch before it. */
    | "not-started"
    /** It ran no install of its own, but the target scope has it for another plugin. */
    | "dependency";
  /** Why its row says that it was not installed. Empty without such a row. */
  readonly reason: string;
  /** What its message says about it. */
  readonly lines: readonly string[];
  readonly reload: boolean;
  readonly hasOmissions?: boolean;
}

/**
 * What the message of a batch says about one member. One that was simply installed
 * has no line, and only a failure without a reason shows the text of its command.
 */
function memberLines(
  { name, marketplace }: PluginName,
  kind: BatchEnd["kind"],
  result: Pick<BrowserResult, "text" | "failure" | "problem" | "notes">,
): readonly string[] {
  const { text, failure, problem, notes = [] } = result;
  const lead = name + "@" + marketplace + ": ";
  const why = failure?.reason ? " (" + failure.reason + ")." : ".";
  const own = {
    installed: [],
    "already installed": [(failure ?? problem) ? "already installed." : text],
    failed: [failure?.reason ? failure.reason + "." : text],
    "needs-partial": ["needs Partial" + why],
    unavailable: ["unavailable" + why],
    "not-started": ["not started" + why],
    dependency: ["installed as a dependency of another plugin."],
  }[kind];
  return [
    ...own.map((line) => lead + line),
    ...(kind === "failed" ? (failure?.causes ?? []) : []),
    ...notes.flatMap((note) => (lead + note).split("\n")),
  ];
}

function endOf(plugin: PluginName, result: BrowserResult): BatchEnd {
  const { problem, outcome, failure, reload } = result;
  // A result without a row, or with one that says nothing about the install, is a failure.
  const known = outcome?.kind === "partial" ? "installed" : (outcome?.kind ?? "failed");
  const kind = problem === "installed" ? "already installed" : known;
  const lines = memberLines(plugin, kind, result);
  return {
    plugin,
    kind,
    reason: failure?.reason ?? "",
    lines,
    reload,
    ...(result.hasOmissions && { hasOmissions: true }),
  };
}

/** Said of an offer whose marketplace is gone, or has another source than the user saw. */
export const marketChangedText = "The marketplace changed. Check the offer again.";

/** The end of a member that runs no command. */
function idleEnd(
  plugin: PluginName,
  kind: Exclude<BatchEnd["kind"], "installed" | "unavailable">,
  text = "",
): BatchEnd {
  return { plugin, kind, reason: "", lines: memberLines(plugin, kind, { text }), reload: false };
}

/** Whether a member runs its command. */
export function runs({ lacksPartial, isMoved }: BatchStep): boolean {
  return !lacksPartial && isMoved !== true;
}

/**
 * Whether the user could read that an install brings no other plugin in. Only an offer
 * that Info read whole names its dependencies, so any other one can have some.
 */
function bringsNothingIn(info: PluginInfoRow | undefined): boolean {
  return (
    (info?.status === "available" || info?.status === "partially-available") &&
    info.componentsResolved &&
    !info.dependencies?.length
  );
}

/** What the run of a batch works with. */
export interface BatchRun {
  readonly perform: (command: PluginChange, check: OfferCheck) => Promise<BrowserResult>;
  /**
   * Stops the batch before its next member. It never reaches the running one, which
   * changes several files under a lock (PBO-03).
   */
  readonly signal: AbortSignal;
  /** Says how far the batch is when a member starts. */
  readonly onStart: (progress: Progress) => void;
}

function progressAt({ plugin, marketplace }: PluginChange, done: number, total: number): Progress {
  return { current: clean(plugin + "@" + marketplace), done, total };
}

/** What a batch shows while it reads its plugins, before the first command. */
export function firstProgress(steps: readonly BatchStep[]): Progress | undefined {
  const pending = steps.filter(runs);
  return pending[0] && progressAt(pending[0].command, 0, pending.length);
}

/**
 * Runs the installs one after the other, because two would compete for the lock
 * of one state file. One that fails stops no other and undoes none. Returns the
 * steps as they ran, too.
 */
export async function runBatch(
  steps: readonly BatchStep[],
  { perform, signal, onStart }: BatchRun,
): Promise<{ readonly ends: readonly BatchEnd[]; readonly steps: readonly BatchStep[] }> {
  const ends: BatchEnd[] = [];
  const taken: BatchStep[] = [];
  const total = steps.filter(runs).length;
  let done = 0;
  // An install declares its marketplace in its own configuration, and one into Project
  // takes the marketplaces of User along, also those of its dependencies (D-MF-04).
  // One that failed can have done so too. The check still compares each source.
  let hasRun = false;
  for (const planned of steps) {
    // A plugin that turned out to need Partial has no consent, and `--partial` of a later
    // one could bring it in all the same.
    const { info } = planned.seen;
    const isBarred =
      planned.command.partial === true &&
      !planned.check.promoted &&
      !bringsNothingIn(info) &&
      ends.some(({ kind }) => kind === "needs-partial");
    const step = isBarred ? withoutPartial(planned, info) : planned;
    taken.push(step);
    const { command, check, lacksPartial } = step;
    const plugin = { name: command.plugin, marketplace: command.marketplace };
    if (step.isMoved) {
      ends.push(idleEnd(plugin, "failed", marketChangedText));
      continue;
    }

    if (lacksPartial || signal.aborted) {
      ends.push(idleEnd(plugin, lacksPartial ? "needs-partial" : "not-started"));
      continue;
    }

    onStart(progressAt(command, done, total));
    const unexpected = { text: "Command failed unexpectedly.", info: undefined };
    // eslint-disable-next-line no-await-in-loop -- The installs share the state lock of a scope.
    const result: BrowserResult = await perform(
      command,
      hasRun ? { ...check, isAdded: true } : check,
    ).catch(() => ({
      ...unexpected,
      success: false,
      reload: false,
    }));
    ends.push(endOf(plugin, result));
    done += 1;
    // A problem stopped the member before its command.
    hasRun ||= result.problem === undefined;
  }

  return { ends, steps: taken };
}

/** Whether a member has no install of its own, so that only the lists say whether its scope has it. */
function isOpen({ kind }: BatchEnd): boolean {
  return kind === "failed" || kind === "not-started" || kind === "needs-partial";
}

/**
 * Says of the members that are open whether the target scope has them now.
 * Another member can have brought one along, and another Pi can have installed one.
 */
export async function afterRun(
  ends: readonly BatchEnd[],
  readLists: () => Promise<readonly MarketplaceEntry[]>,
  scope: Scope,
): Promise<readonly BatchEnd[]> {
  if (!ends.some(isOpen)) {
    return ends;
  }

  const markets = await readLists();
  return ends.map((end) => {
    const { kind, plugin, lines } = end;
    if (!isOpen(end) || !entryIn(markets, plugin, scope)?.installed) {
      return end;
    }

    if (!isDependencyIn(markets, plugin, scope)) {
      return { ...idleEnd(plugin, "already installed", "already installed."), reload: end.reload };
    }

    const found = idleEnd(plugin, "dependency");
    // Why it has no install of its own stays true.
    const why = kind === "not-started" ? [] : lines;
    return { ...found, lines: [...found.lines, ...why], reload: end.reload };
  });
}

function pluginsOf(ends: readonly BatchEnd[], wanted: BatchEnd["kind"]): readonly PluginName[] {
  return ends.filter(({ kind }) => kind === wanted).map(({ plugin }) => plugin);
}

/** The plugins that need Partial and that the target scope did not have after the batch. */
export function needingBy(ends: readonly BatchEnd[]): readonly PluginName[] {
  return pluginsOf(ends, "needs-partial");
}

/** The plugins that a batch installed. */
export function installedBy(ends: readonly BatchEnd[]): readonly PluginName[] {
  return pluginsOf(ends, "installed");
}

/**
 * The plugins whose checks end: the unavailable ones, those that came in as a
 * dependency, and after an installation all others that the target scope has now.
 */
export function uncheckedBy(ends: readonly BatchEnd[]): readonly PluginName[] {
  const installed = pluginsOf(ends, "installed");
  return [
    ...installed,
    ...(installed.length ? pluginsOf(ends, "already installed") : []),
    ...pluginsOf(ends, "dependency"),
    ...pluginsOf(ends, "unavailable"),
  ];
}

/**
 * The plugins that a new attempt can try again. It makes a dependency an installation
 * of its own. Its command has to be able to name them.
 */
export function unfinishedBy(ends: readonly BatchEnd[], scope: Scope): readonly FetchedSource[] {
  return ends
    .filter(({ kind }) => kind === "failed" || kind === "not-started" || kind === "dependency")
    .map(({ plugin: { name, marketplace } }) => ({ scope, marketplace, plugin: name }))
    .filter(isTypable);
}

/** Names at most three plugins. */
export function listOf(plugins: readonly Pick<PluginName, "name">[]): string {
  const names = plugins.slice(0, 3).map(({ name }) => clean(name));
  const rest = plugins.length - names.length;
  return names.join(", ") + (rest > 0 ? " and " + String(rest) + " more" : "");
}

/** The shorter result of a batch that installed nothing, where one reason holds for all. */
function shortText(
  ends: readonly BatchEnd[],
  scope: Scope,
  isSelected: (plugin: PluginName) => boolean,
): string | undefined {
  const has = (...kinds: BatchEnd["kind"][]) => ends.every(({ kind }) => kinds.includes(kind));
  if (has("failed") && ends.every(({ reason }) => reason)) {
    const reasons = new Set(ends.flatMap(({ reason }) => reason.split(", ")));
    return "Install failed: " + [...reasons].join(", ") + ".";
  }

  if (has("already installed")) {
    const names = listOf(pluginsOf(ends, "already installed"));
    return "Already installed in " + caption(scope) + " scope: " + names + ".";
  }

  const needing = pluginsOf(ends, "needs-partial");
  const barred = pluginsOf(ends, "unavailable");
  if (needing.length && has("needs-partial", "unavailable")) {
    return [
      "Needs Partial: " + listOf(needing) + ".",
      ...(barred.length ? ["Unavailable: " + listOf(barred) + "."] : []),
      ...(needing.length > 1 && needing.every(isSelected) ? ["See Selected plugins."] : []),
    ].join(" ");
  }

  return undefined;
}

/**
 * The result of a batch. `place` names the scope where it is not clear, or is empty
 * (TUI-S82). `isSelected` says whether `Selected plugins` still has a plugin.
 */
export function batchText(
  ends: readonly BatchEnd[],
  scope: Scope,
  place: string,
  isSelected: (plugin: PluginName) => boolean,
): FetchEnd {
  const installed = pluginsOf(ends, "installed");
  const failed = pluginsOf(ends, "failed");
  const notStarted = pluginsOf(ends, "not-started");
  const brought = pluginsOf(ends, "dependency");
  // An installation of its own is still open for each of these.
  const left = notStarted.length + brought.length;
  // A dependency is installed, so nothing says the opposite beside it.
  const none = brought.length ? "" : "Nothing installed.";
  const nothing = notStarted.length ? "Canceled." : none;
  const what = installed.length === 1 ? listOf(installed) : String(installed.length) + " plugins";
  const groups = [
    ["Installed as a dependency", brought],
    ["Already installed", pluginsOf(ends, "already installed")],
    ["Failed", failed],
    ["Needs Partial", pluginsOf(ends, "needs-partial")],
    ["Unavailable", pluginsOf(ends, "unavailable")],
    ["Not started", notStarted],
  ] as const;
  const text = [
    ...(ends.some((member) => member.hasOmissions) ? ["⚠ Content left out."] : []),
    installed.length ? "Installed " + what + place + "." : nothing,
    ...groups
      .filter(([, plugins]) => plugins.length)
      .map(([label, plugins]) => label + ": " + listOf(plugins) + "."),
  ]
    .filter(Boolean)
    .join(" ");
  return {
    text: shortText(ends, scope, isSelected) ?? text,
    causes: ends.flatMap(({ lines }) => lines),
    isError: !installed.length || failed.length + left > 0,
  };
}
