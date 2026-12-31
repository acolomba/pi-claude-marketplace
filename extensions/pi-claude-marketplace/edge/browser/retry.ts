/** @fileoverview What a new attempt of a failed or stopped operation could still change (PBO-05). */

import { isDeepStrictEqual } from "node:util";

import { parsePluginSource } from "../../domain/source.ts";

import { caption } from "./browser-text.ts";
import { isInstallable } from "./install-form.ts";
import { autoupdateOf, flipPlace } from "./market-autoupdate.ts";
import {
  isMarketCommand,
  type MarketCommand,
  type MarketRemove,
  type MarketUpdate,
  sourceKey,
} from "./market-command.ts";
import { isTypable, shownText } from "./shown-command.ts";

import type { ResetReview } from "../../orchestrators/reset/reset.ts";
import type { PluginInfoRow, Reason } from "../../shared/notification-types.ts";
import type { Scope } from "../../shared/types.ts";
import type { ConfirmedOffer, Message, Selection } from "./browser-session.ts";
import type { ChangeOutcome } from "./change-outcome.ts";
import type {
  BulkChange,
  BulkFetch,
  BulkInstall,
  MarketplaceEntry,
  PluginChange,
  PluginEntry,
} from "./plugin-browser.ts";

/** Whether two rows of the browser are about the same plugin. Their scopes can differ. */
export function same(
  a: Pick<PluginEntry, "name" | "marketplace">,
  b: Pick<PluginEntry, "name" | "marketplace">,
): boolean {
  return a.name === b.name && a.marketplace === b.marketplace;
}

function marketIn(
  markets: readonly MarketplaceEntry[],
  name: string,
  scope: Scope,
): MarketplaceEntry | undefined {
  return markets.find((m) => m.name === name && m.scope === scope);
}

/** The marketplace that a scope installs from. Project takes the one of User when it has none. */
function sourceOf(
  markets: readonly MarketplaceEntry[],
  name: string,
  scope: Scope,
): MarketplaceEntry | undefined {
  return marketIn(markets, name, scope) ?? marketIn(markets, name, "user");
}

function entryOf(market: MarketplaceEntry | undefined, name: string): PluginEntry | undefined {
  return market?.plugins.find((p) => same({ name, marketplace: market.name }, p));
}

/** What a scope installs for a plugin. */
export function offerIn(
  markets: readonly MarketplaceEntry[],
  { name, marketplace }: Pick<PluginEntry, "name" | "marketplace">,
  scope: Scope,
): PluginEntry | undefined {
  return entryOf(sourceOf(markets, marketplace, scope), name);
}

/** The scopes that can install a plugin now, Project first. */
export function installScopes(
  markets: readonly MarketplaceEntry[],
  plugin: Pick<PluginEntry, "name" | "marketplace">,
): Scope[] {
  return (["project", "user"] as const).filter((scope) => {
    const offer = offerIn(markets, plugin, scope);
    // An entry of User that User installed can still go into Project.
    return (
      offer !== undefined && (offer.installed ? offer.scope !== scope : isInstallable(offer.status))
    );
  });
}

/** Whether a scope has a plugin only because another one needs it. */
export function isDependencyIn(
  markets: readonly MarketplaceEntry[],
  { name, marketplace }: Pick<PluginEntry, "name" | "marketplace">,
  scope: Scope,
): boolean {
  return entryOf(marketIn(markets, marketplace, scope), name)?.isDependency === true;
}

export function confirmedOffer(
  info: PluginInfoRow | undefined,
  { scope, sourceKey }: Pick<MarketplaceEntry, "scope" | "sourceKey">,
): ConfirmedOffer {
  return { info, scope, sourceKey };
}

/**
 * Whether a marketplace still has the source that the user saw. The first attempt
 * can have declared it in the target scope, or taken that of User along (D-MF-04).
 */
export function hasSameSource(
  seen: ConfirmedOffer,
  now: Pick<ConfirmedOffer, "scope" | "sourceKey">,
  target: Scope,
): boolean {
  return now.sourceKey === seen.sourceKey && (now.scope === seen.scope || now.scope === target);
}

/** What Info says of the plugin itself, without what it says of the scope that was read. */
function contentOf({ scope: _, reasons = [], ...content }: PluginInfoRow, isMoved: boolean) {
  // Each scope has a configuration, which can overrule that a plugin installs disabled.
  const isOwn = (reason: Reason) => !isMoved || reason !== "installs disabled";
  return { ...content, reasons: reasons.filter(isOwn) };
}

/**
 * Whether what a new attempt would install is still what the user agreed to for a
 * scope (PBO-05, PBL-03). Info answers, and never a list: it reads an offer without
 * regard to what is installed, so a disabled dependency is the same.
 * An offer that nobody could read is not. Who installs a remote plugin agrees to a
 * download that leaves nothing out, so such a download is no change either.
 */
export function isSameOffer(seen: ConfirmedOffer, now: ConfirmedOffer, target: Scope): boolean {
  const { info: before } = seen;
  const { info } = now;
  if (!before || !info || !hasSameSource(seen, now, target)) {
    return false;
  }

  if (before.status === "remote" && info.status === "available") {
    return before.version === undefined || before.version === info.version;
  }

  const isMoved = seen.scope !== now.scope;
  return isDeepStrictEqual(contentOf(before, isMoved), contentOf(info, isMoved));
}

/** Whether both configurations of the scope declare a plugin or a marketplace. */
export function isInBoth({ layer }: Pick<PluginEntry, "layer">): boolean {
  return layer === "both" || layer === "override";
}

/** Whether the chosen configuration of the scope declares a plugin or a marketplace. */
function isDeclared(entry: Pick<PluginEntry, "layer">, local: boolean | undefined): boolean {
  return isInBoth(entry) || entry.layer === (local ? "local" : "base");
}

/**
 * Whether an install can still put its plugin into its scope. A declaration alone
 * does not stop it, and neither does a dependency, which an install makes explicit.
 */
function canInstall(markets: readonly MarketplaceEntry[], selection: PluginChange): boolean {
  const { plugin: name, marketplace, scope, local } = selection;
  const own = marketIn(markets, marketplace, scope);
  const key = { name, marketplace };
  return (
    (isDependencyIn(markets, key, scope) || installScopes(markets, key).includes(scope)) &&
    // Base cannot use a marketplace that only Local declares.
    (local === true || own?.layer !== "local")
  );
}

/**
 * Whether the same operation can still end in another way. An end with words of its own
 * says what the user has to do first, unless another change can end it or its question
 * reads the facts again.
 */
const canEndOtherwise: Readonly<Record<ChangeOutcome["kind"], boolean>> = {
  needed: true,
  changed: true,
  overridden: false,
  updated: false,
  reinstalled: false,
  current: false,
  "needs-partial": false,
  "offer-changed": false,
  recorded: false,
  held: false,
  gone: false,
  disabled: false,
};

/** Whether a change that ended so can be tried again as it was (PBO-05). */
export function canRepeat(change: ChangeOutcome | undefined): boolean {
  return change === undefined || canEndOtherwise[change.kind];
}

/** Whether an action still has something to do for an installed plugin that its layer declares. */
const isOpenFor: Readonly<
  Record<Exclude<PluginChange["action"], "install" | "fetch">, (entry: PluginEntry) => boolean>
> = {
  uninstall: () => true,
  enable: ({ status }) => status === "disabled",
  disable: ({ status }) => status !== "disabled",
  // An update also moves the record of a disabled plugin. A reinstall leaves it alone.
  update: () => true,
  reinstall: ({ status }) => status !== "disabled",
};

/** Whether the operation would still change its plugin in the scope and configuration it names. */
export function isPending(markets: readonly MarketplaceEntry[], selection: PluginChange): boolean {
  const { action, plugin, marketplace, scope, local } = selection;
  if (action === "install") {
    return canInstall(markets, selection);
  }

  const entry = entryOf(marketIn(markets, marketplace, scope), plugin);
  if (action === "fetch") {
    return entry?.fetchable === true;
  }

  if (!entry?.installed) {
    return false;
  }

  // Nothing declares an installed dependency. Base takes a change of it, as on its page.
  const isMove = action === "update" || action === "reinstall";
  const isUndeclared =
    entry.layer === "none" && !local && action !== "enable" && (!isMove || entry.isDependency);
  return (isDeclared(entry, local) || isUndeclared) && isOpenFor[action](entry);
}

const isUnread = (market: MarketplaceEntry | undefined) => market?.pluginCount === undefined;

/**
 * The first marketplace that a new attempt needs and whose catalog cannot be
 * read. Until it can, nobody knows what is left to do.
 */
export function unreadMarket(
  { selection, unfinished = [] }: Message,
  markets: readonly MarketplaceEntry[],
): MarketplaceEntry | undefined {
  const targets = selection.plugin === undefined ? unfinished : [selection];
  const find = selection.action === "install" ? sourceOf : marketIn;
  const needed = targets.map(({ marketplace, scope }) => find(markets, marketplace, scope));
  return needed.find((market) => market !== undefined && isUnread(market));
}

export function isBatch(selection: Selection): selection is BulkInstall {
  return selection.plugin === undefined && selection.action === "install";
}

/** The install of the plugins of a batch that are left, or nothing when none is. */
function remainingInstalls(
  selection: BulkInstall,
  unfinished: Message["unfinished"],
  markets: readonly MarketplaceEntry[],
): BulkInstall | undefined {
  const installs = selection.installs.filter(({ command }) => {
    const { plugin, marketplace, scope } = command;
    const isLeft = unfinished?.some((p) => p.plugin === plugin && p.marketplace === marketplace);
    const source = sourceOf(markets, marketplace, scope);
    return isLeft && source && (isUnread(source) || canInstall(markets, command));
  });
  return installs.length ? { ...selection, installs } : undefined;
}

/**
 * The update or the reinstall of the plugins that are left, each with the options of the first
 * attempt, or nothing when none is. The configuration follows the plugin: the first attempt took
 * one that Local alone declares also without `--local`, and the command of one does not.
 */
function remainingChanges(
  selection: BulkChange & { readonly action: "update" | "reinstall" },
  unfinished: NonNullable<Message["unfinished"]>,
  markets: readonly MarketplaceEntry[],
): Selection | undefined {
  const { action, local, partial, keepData } = selection;
  const only = unfinished.filter(isTypable).flatMap(({ plugin, marketplace, scope }) => {
    const market = marketIn(markets, marketplace, scope);
    const entry = entryOf(market, plugin);
    const isLocal = entry?.layer === "local" || (local && entry && isInBoth(entry));
    const command: PluginChange = {
      action,
      plugin,
      marketplace,
      scope,
      ...(isLocal && { local: true }),
      ...(partial && { partial }),
      ...(keepData && { keepData }),
    };
    const isLeft = (!local || isLocal) && isPending(markets, command);
    return market && (isUnread(market) || isLeft) ? [command] : [];
  });
  return only.length > 1 ? { ...selection, only } : only[0];
}

/** The fetch of the sources that are left, or nothing when none is. */
function remainingFetch(
  selection: BulkFetch,
  unfinished: Message["unfinished"],
  markets: readonly MarketplaceEntry[],
): BulkFetch | undefined {
  if (!unfinished) {
    const { marketplace, scope } = selection;
    const isOpen = markets.some(
      (m) =>
        (marketplace === undefined || m.name === marketplace) &&
        (scope === undefined || m.scope === scope) &&
        (isUnread(m) || m.plugins.some((p) => p.fetchable)),
    );
    return isOpen ? selection : undefined;
  }

  const fetchable = new Map(
    markets.map((m) => [
      m.scope + m.name,
      isUnread(m) ? undefined : new Set(m.plugins.filter((p) => p.fetchable).map((p) => p.name)),
    ]),
  );
  const only = unfinished.filter(({ scope, marketplace, plugin }) => {
    const names = fetchable.get(scope + marketplace);
    return names ? names.has(plugin) : fetchable.has(scope + marketplace);
  });
  return only.length ? { ...selection, only } : undefined;
}

function addedMarket(
  markets: readonly MarketplaceEntry[],
  command: Extract<MarketCommand, { action: "bootstrap" | "marketplace add" }>,
): MarketplaceEntry | undefined {
  if (command.action === "bootstrap") {
    return markets.find(({ name }) => name === command.marketplace);
  }

  const { scope, local } = command;
  const key = sourceKey(parsePluginSource(command.source));
  return markets.find(
    (m) =>
      m.scope === scope &&
      (m.addPathKey ?? m.sourceKey) === key &&
      isDeclared(m, local) &&
      !m.missingDownload,
  );
}

/** What a fresh read found when another command finished the same work. */
export function retryNotice(
  selection: Message["selection"],
  markets: readonly MarketplaceEntry[],
): string {
  if (selection.action === "bootstrap" || selection.action === "marketplace add") {
    const record = addedMarket(markets, selection);
    if (record) {
      const where =
        selection.action === "bootstrap" ? "" : " in " + caption(record.scope) + " scope";
      return "Marketplace " + shownText(record.name) + " is already added" + where + ".";
    }
  }

  return "Nothing left to retry.";
}

/**
 * Whether nobody needs a command again that adds a marketplace. Any scope can have the one of
 * Bootstrap. An Add also needs the download that its declaration names.
 */
export function isAdded(
  markets: readonly MarketplaceEntry[],
  command: Extract<MarketCommand, { action: "bootstrap" | "marketplace add" }>,
): boolean {
  return addedMarket(markets, command) !== undefined;
}

/** A generation recovery ends when All no longer identifies the scope for recovery. */
export function resetRetryScopes(
  remaining: readonly Scope[],
  review: ResetReview,
  recovery?: ResetReview,
): Scope[] {
  if (review.targets.some(({ scope }) => !remaining.includes(scope))) {
    return [];
  }

  return review.targets.flatMap(({ scope, summary }) => {
    const repaired =
      recovery &&
      !recovery.targets.some((target) => target.scope === scope && target.generation !== undefined);
    return summary && !repaired ? [scope] : [];
  });
}

/** Explains when the command must check a whole scope or repeat a batch. */
export function retryExtent(
  selection: Message["selection"],
  unfinished: Message["unfinished"],
): string {
  const { action, marketplace, plugin } = selection;
  if (action === "import") {
    const [first, second] = selection.remaining;
    const where = first && !second ? caption(first) + " scope" : "both scopes";
    return "Retry checks all current Claude Code settings in " + where + ".";
  }

  if (
    !marketplace &&
    (action === "marketplace autoupdate" || action === "marketplace noautoupdate")
  ) {
    return "Retry checks all declarations in " + flipPlace(selection) + ".";
  }

  if (
    plugin === undefined &&
    !unfinished &&
    (action === "fetch" || action === "update" || action === "reinstall")
  ) {
    return "Retry repeats the entire batch.";
  }

  return "";
}

function retryMarket(
  selection: Exclude<MarketCommand, MarketUpdate | MarketRemove>,
  markets: readonly MarketplaceEntry[],
): MarketCommand | undefined {
  if (selection.action === "bootstrap" || selection.action === "marketplace add") {
    return isAdded(markets, selection) ? undefined : selection;
  }

  const { marketplace, scope, local, action } = selection;
  const on = action === "marketplace autoupdate";
  if (!marketplace) {
    const pending = markets.filter(
      (m) =>
        (!scope || m.scope === scope) &&
        ((!local && isDeclared(m, false) && autoupdateOf(m, true) !== on) ||
          (isDeclared(m, true) && autoupdateOf(m) !== on)),
    );
    const [first] = pending;
    if (!first) {
      return undefined;
    }

    return pending.some((m) => m.scope !== first.scope)
      ? selection
      : { ...selection, scope: first.scope };
  }

  const market = markets.find((m) => m.name === marketplace && m.scope === scope);
  const layer = local ? "local" : "base";
  return market &&
    market.sourceKey === selection.sourceKey &&
    market.declarationKeys?.[layer] === selection.declarationKey &&
    isDeclared(market, local) &&
    autoupdateOf(market, !local) !== on
    ? selection
    : undefined;
}

/**
 * What a new attempt would do now, or nothing when nothing is left. It has the
 * scope, the configuration and the options of the first attempt, and of several
 * plugins only those that are not done. A command that failed before it named a
 * plugin runs whole, and so does a prune, which selects its plugins again whenever
 * it runs. A target counts while its catalog cannot be read.
 */
export function retrySelection(
  message: Message,
  markets: readonly MarketplaceEntry[],
): Selection | undefined {
  const { selection, unfinished, mayRetry } = message;
  if (
    !mayRetry ||
    selection.action === "configure" ||
    selection.action === "autoapply" ||
    selection.action === "reset" ||
    selection.action === "import" ||
    selection.action === "apply"
  ) {
    return undefined;
  }

  if (selection.action === "marketplace remove") {
    return removeAgain(selection, markets);
  }

  if (selection.action === "marketplace update") {
    return updateAgain(selection, markets);
  }

  if (isMarketCommand(selection)) {
    return retryMarket(selection, markets);
  }

  if (isBatch(selection)) {
    return remainingInstalls(selection, unfinished, markets);
  }

  if (selection.plugin !== undefined) {
    const isOpen = unreadMarket(message, markets) ?? isPending(markets, selection);
    return isOpen ? selection : undefined;
  }

  const { action } = selection;
  if (action === "fetch") {
    return remainingFetch(selection, unfinished, markets);
  }

  return action === "prune" || !unfinished
    ? selection
    : remainingChanges({ ...selection, action }, unfinished, markets);
}

/** A new question needs its target, never the answer to the previous question. */
function removeAgain(
  { action, marketplace, scope, local, undeclared }: MarketRemove,
  markets: readonly MarketplaceEntry[],
): MarketRemove | undefined {
  const market = marketIn(markets, marketplace, scope);
  return market && (undeclared || isDeclared(market, local))
    ? { action, marketplace, scope, local }
    : undefined;
}

/** A replacement with the old name is a different target. */
function updateAgain(
  command: MarketUpdate,
  markets: readonly MarketplaceEntry[],
): MarketUpdate | undefined {
  if (command.marketplace && command.scope) {
    const market = marketIn(markets, command.marketplace, command.scope);
    return market && market.sourceKey === command.sourceKey ? command : undefined;
  }

  const only = command.only?.filter(
    ({ marketplace, scope, sourceKey: key }) =>
      marketIn(markets, marketplace, scope)?.sourceKey === key,
  );
  if (!only?.length) {
    return undefined;
  }

  const [first, ...rest] = only;
  return rest.length ? { action: command.action, only } : { action: command.action, ...first };
}
