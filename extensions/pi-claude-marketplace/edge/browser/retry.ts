/** @fileoverview What a new attempt of a failed or stopped operation could still change (PBO-05). */

import { isInstallable } from "./install-form.ts";

import type { Scope } from "../../shared/types.ts";
import type { Message, Selection } from "./browser-session.ts";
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

/** Whether the chosen configuration of the scope declares the plugin of an entry. */
function isDeclared({ layer }: PluginEntry, local: boolean | undefined): boolean {
  return layer === "both" || layer === (local ? "local" : "base");
}

/**
 * Whether an install can still put its plugin into its scope. A declaration alone
 * does not stop it. An installed plugin that nothing declares came in as a
 * dependency, and an install makes it explicit.
 */
function canInstall(markets: readonly MarketplaceEntry[], selection: PluginChange): boolean {
  const { plugin: name, marketplace, scope, local } = selection;
  const own = marketIn(markets, marketplace, scope);
  const entry = entryOf(own, name);
  const isDependency = entry?.installed === true && entry.layer === "none";
  return (
    (isDependency || installScopes(markets, { name, marketplace }).includes(scope)) &&
    // Base cannot use a marketplace that only Local declares.
    (local === true || own?.layer !== " (Local)")
  );
}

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

  // Nothing declares an installed dependency. Base takes a change of it, as on its page.
  const isUndeclared = entry?.layer === "none" && !local && action !== "enable";
  if (!entry?.installed || !(isDeclared(entry, local) || isUndeclared)) {
    return false;
  }

  return action === "uninstall" || (action === "enable") === (entry.status === "disabled");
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
