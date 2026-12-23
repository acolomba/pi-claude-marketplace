/** @fileoverview Searches, orders and keeps the entries of each list until the browser reads the catalogs again. */
import { compareSearchHits, rankMatch } from "../../domain/search-match.ts";
import { compareByNameThenScope, compareNames } from "../../shared/compare-name-scope.ts";
import { tokenizeArgs } from "../args.ts";
import { marketplaceDescription } from "../marketplace-counts.ts";

import { clean, plain } from "./browser-text.ts";

import type { MarketplaceEntry, PluginEntry } from "./plugin-browser.ts";

/** One marketplace with the names of its installed plugins. */
export interface MarketPage {
  readonly kind: "market";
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
  readonly query: string;
}

/** Each call with the same input as the last one for its list returns the same array. */
export interface BrowserList {
  plugins(view: ListView): readonly ListEntry<PluginEntry>[];
  catalog(page: Pick<MarketPage, "market">, query: string): readonly ListEntry<PluginEntry>[];
  marketplaces(query: string): readonly ListEntry<MarketPage>[];
}

function comparePlugins(a: PluginEntry, b: PluginEntry): number {
  return compareByNameThenScope(a, b) || compareNames(a.marketplace, b.marketplace);
}

function isOffer(plugin: PluginEntry): boolean {
  return ["available", "partially-available", "remote"].includes(plugin.status);
}

// The typed search command splits its terms the same way.
function searchTerms(query: string): string[] {
  return tokenizeArgs(query).map(({ value }) => value);
}

function bestMatches(plugins: readonly PluginEntry[], terms: readonly string[]): PluginEntry[] {
  return plugins
    .flatMap((plugin) => {
      const rank = rankMatch(terms, plugin);
      const { name, marketplace, scope } = plugin;
      return rank === undefined ? [] : [{ name, marketplace, scope, rank, plugin }];
    })
    .sort(compareSearchHits)
    .map(({ plugin }) => plugin);
}

// The source of an entry is the redacted one, so a search cannot confirm a hidden credential.
function isMarketMatch({ name, source }: MarketplaceEntry, terms: readonly string[]): boolean {
  const texts = [name.toLowerCase(), source.toLowerCase()];
  return terms.every((term) => texts.some((text) => text.includes(term.toLowerCase())));
}

function pluginEntries(plugins: readonly PluginEntry[], query: string): ListEntry<PluginEntry>[] {
  const terms = searchTerms(query);
  const records = terms.length ? bestMatches(plugins, terms) : [...plugins].sort(comparePlugins);
  return records.map((record) => ({
    id: JSON.stringify([record.scope, record.marketplace, record.name]),
    record,
    tall: clean(record.description ?? "") !== "",
  }));
}

function installedPlugins(markets: readonly MarketplaceEntry[]): PluginEntry[] {
  return markets.flatMap((m) => m.plugins).filter((p) => p.installed);
}

function offeredPlugins(markets: readonly MarketplaceEntry[]): PluginEntry[] {
  const plugins = markets.flatMap((m) => m.plugins);
  const key = (p: PluginEntry) => JSON.stringify([p.name, p.marketplace]);
  const taken = new Set(plugins.filter((p) => p.installed).map(key));
  return plugins.filter((p) => isOffer(p) && !taken.has(key(p)));
}

function marketEntries(
  markets: readonly MarketplaceEntry[],
  query: string,
): ListEntry<MarketPage>[] {
  const terms = searchTerms(query);
  return markets
    .filter((market) => isMarketMatch(market, terms))
    .sort(compareByNameThenScope)
    .map((market) => ({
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

type Search<T> = (query: string) => readonly ListEntry<T>[];

function keepLast<T>(build: Search<T>): Search<T> {
  let last: { readonly query: string; readonly entries: readonly ListEntry<T>[] } | undefined;
  return (query) => {
    if (last?.query !== query) {
      last = { query, entries: build(query) };
    }

    return last.entries;
  };
}

/** Builds each list of these marketplaces at its first use. The records are the originals. */
export function createBrowserList(markets: readonly MarketplaceEntry[]): BrowserList {
  const offered = keepLast((query) => pluginEntries(offeredPlugins(markets), query));
  const installed = keepLast((query) => pluginEntries(installedPlugins(markets), query));
  const marketplaces = keepLast((query) => marketEntries(markets, query));
  const catalogs = new Map<MarketplaceEntry, Search<PluginEntry>>();
  return {
    plugins: (view) => (view.installed ? installed : offered)(view.query),
    catalog({ market }, query) {
      const search =
        catalogs.get(market) ?? keepLast((text) => pluginEntries(market.plugins, text));
      catalogs.set(market, search);
      return search(query);
    },
    marketplaces,
  };
}

const emptyLists = {
  browse: { noun: "plugins", sentence: "No plugins to install. See Installed." },
  installed: {
    noun: "installed plugins",
    sentence: "No plugins installed. Install one from Browse.",
  },
  marketplaces: {
    noun: "marketplaces",
    sentence: "No marketplaces. After closing, run\n/claude:plugin marketplace add <source>",
  },
  catalog: { noun: "plugins", sentence: "No plugins in this marketplace." },
};

/** Says what is empty and what helps. A search that found nothing is quoted. */
export function emptyText(place: keyof typeof emptyLists, query: string): string {
  const { noun, sentence } = emptyLists[place];
  return query
    ? "No " + noun + " match \u201c" + plain(query) + "\u201d. Esc clears the search."
    : sentence;
}
