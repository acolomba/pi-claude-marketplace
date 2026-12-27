/** @fileoverview What a new attempt of a failed or stopped operation could still change (PBO-05). */

import { isDeepStrictEqual } from "node:util";

import { isInstallable } from "./install-form.ts";

import type { PluginInfoRow, Reason } from "../../shared/notification-types.ts";
import type { Scope } from "../../shared/types.ts";
import type { ConfirmedOffer, Message, Selection } from "./browser-session.ts";
import type { ChangeOutcome } from "./change-outcome.ts";
import type { BulkInstall, MarketplaceEntry, PluginEntry } from "./plugin-browser.ts";

type PluginChange = Extract<Selection, { readonly plugin: string }>;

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

/** Whether both configurations of the scope declare the plugin of an entry. */
export function isInBoth({ layer }: PluginEntry): boolean {
  return layer === "both" || layer === "override";
}

/** Whether the chosen configuration of the scope declares the plugin of an entry. */
function isDeclared(entry: PluginEntry, local: boolean | undefined): boolean {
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
    (local === true || own?.layer !== " (Local)")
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
function isPending(markets: readonly MarketplaceEntry[], selection: PluginChange): boolean {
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
 * What a new attempt would do now, or nothing when nothing is left. It has the
 * scope, the configuration and the options of the first attempt, and of several
 * plugins only those that are not done. A fetch of several runs whole when it
 * failed before it named a source. A target counts while its catalog cannot be read.
 */
export function retrySelection(
  message: Message,
  markets: readonly MarketplaceEntry[],
): Selection | undefined {
  const { selection, unfinished, mayRetry } = message;
  if (!mayRetry) {
    return undefined;
  }

  if (isBatch(selection)) {
    return remainingInstalls(selection, unfinished, markets);
  }

  if (selection.plugin !== undefined) {
    const isOpen = unreadMarket(message, markets) ?? isPending(markets, selection);
    return isOpen ? selection : undefined;
  }

  // Of the commands on several plugins, only a fetch can start again here. A prune selects
  // its plugins again whenever it runs.
  if (selection.action !== "fetch") {
    return undefined;
  }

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
