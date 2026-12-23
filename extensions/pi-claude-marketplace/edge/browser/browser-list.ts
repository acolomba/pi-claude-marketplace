/** @fileoverview Keeps the ordered entries of each list until the browser reads the catalogs again. */
import { compareByNameThenScope, compareNames } from "../../shared/compare-name-scope.ts";
import { marketplaceDescription } from "../marketplace-counts.ts";

import { clean } from "./browser-text.ts";

import type { MarketplaceEntry, PluginEntry } from "./plugin-browser.ts";

/** One marketplace with the names of its installed plugins, or its catalog. */
export interface MarketPage {
  readonly kind: "market" | "catalog";
  readonly market: MarketplaceEntry;
  readonly installed: readonly string[];
}

/** The id names the scope and the marketplace too, because a name alone can repeat. */
export interface ListEntry<T> {
  readonly id: string;
  readonly record: T;
  /** Whether a description takes a second row. */
  readonly tall: boolean;
}

/** What the plugin list of the current tab shows. */
export interface ListView {
  readonly installed: boolean;
}

/** Each call with the same input returns the same array. */
export interface BrowserList {
  plugins(view: ListView): readonly ListEntry<PluginEntry>[];
  catalog(page: MarketPage): readonly ListEntry<PluginEntry>[];
  marketplaces(): readonly ListEntry<MarketPage>[];
}

function comparePlugins(a: PluginEntry, b: PluginEntry): number {
  return compareByNameThenScope(a, b) || compareNames(a.marketplace, b.marketplace);
}

function isOffer(plugin: PluginEntry): boolean {
  return ["available", "partially-available", "remote"].includes(plugin.status);
}

function pluginEntries(plugins: readonly PluginEntry[]): ListEntry<PluginEntry>[] {
  return [...plugins].sort(comparePlugins).map((record) => ({
    id: JSON.stringify([record.scope, record.marketplace, record.name]),
    record,
    tall: clean(record.description ?? "") !== "",
  }));
}

function installedEntries(markets: readonly MarketplaceEntry[]): ListEntry<PluginEntry>[] {
  return pluginEntries(markets.flatMap((m) => m.plugins).filter((p) => p.installed));
}

function offeredEntries(markets: readonly MarketplaceEntry[]): ListEntry<PluginEntry>[] {
  const plugins = markets.flatMap((m) => m.plugins);
  const key = (p: PluginEntry) => JSON.stringify([p.name, p.marketplace]);
  const taken = new Set(plugins.filter((p) => p.installed).map(key));
  return pluginEntries(plugins.filter((p) => isOffer(p) && !taken.has(key(p))));
}

function marketEntries(markets: readonly MarketplaceEntry[]): ListEntry<MarketPage>[] {
  return [...markets].sort(compareByNameThenScope).map((market) => ({
    id: JSON.stringify([market.scope, market.name]),
    record: {
      kind: "market",
      market,
      installed: market.plugins
        .filter((p) => p.installed)
        .map((p) => p.name)
        .sort(compareNames),
    },
    tall: clean(marketplaceDescription(market)) !== "",
  }));
}

/** Builds each list of these marketplaces at its first use. The records are the originals. */
export function createBrowserList(markets: readonly MarketplaceEntry[]): BrowserList {
  let offered: ListEntry<PluginEntry>[] | undefined;
  let installed: ListEntry<PluginEntry>[] | undefined;
  let marketplaces: ListEntry<MarketPage>[] | undefined;
  const catalogs = new Map<MarketplaceEntry, ListEntry<PluginEntry>[]>();
  return {
    plugins(view) {
      if (view.installed) {
        installed ??= installedEntries(markets);
        return installed;
      }

      offered ??= offeredEntries(markets);
      return offered;
    },
    catalog({ market }) {
      const entries = catalogs.get(market) ?? pluginEntries(market.plugins);
      catalogs.set(market, entries);
      return entries;
    },
    marketplaces() {
      marketplaces ??= marketEntries(markets);
      return marketplaces;
    },
  };
}
