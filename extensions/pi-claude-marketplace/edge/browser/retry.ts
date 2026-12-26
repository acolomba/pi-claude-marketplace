/** @fileoverview What a new attempt of a failed or canceled operation could still change (PBO-05). */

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

/** The scopes that can install a plugin now, Project first. */
export function installScopes(
  markets: readonly MarketplaceEntry[],
  { name, marketplace }: Pick<PluginEntry, "name" | "marketplace">,
): Scope[] {
  return (["project", "user"] as const).filter((scope) => {
    const offer = entryOf(sourceOf(markets, marketplace, scope), name);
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

function canInstall(markets: readonly MarketplaceEntry[], selection: PluginChange): boolean {
  const { plugin: name, marketplace, scope, local } = selection;
  const own = marketIn(markets, marketplace, scope);
  const entry = entryOf(own, name);
  return (
    installScopes(markets, { name, marketplace }).includes(scope) &&
    // Base cannot use a marketplace that only Local declares.
    (local === true || own?.layer !== " (Local)") &&
    !(entry && isDeclared(entry, local))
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
  const { action, plugin, marketplace, scope } = selection;
  const needed =
    plugin === undefined
      ? unfinished.map((source) => marketIn(markets, source.marketplace, source.scope))
      : [(action === "install" ? sourceOf : marketIn)(markets, marketplace, scope)];
  return needed.find((market) => market !== undefined && isUnread(market));
}

function isBatch(selection: Selection): selection is BulkInstall {
  return selection.plugin === undefined && selection.action === "install";
}

/**
 * What a new attempt would do now, or nothing when nothing is left. It has the
 * scope, the configuration and the options of the first attempt, and of a fetch
 * of several plugins only the sources that are not done. Such a fetch runs whole
 * when it failed before it named a source. A target counts while its catalog
 * cannot be read. An install of several plugins has no new attempt.
 */
export function retrySelection(
  message: Message,
  markets: readonly MarketplaceEntry[],
): Exclude<Selection, BulkInstall> | undefined {
  const { selection, unfinished, mayRetry } = message;
  if (!mayRetry || isBatch(selection)) {
    return undefined;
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
