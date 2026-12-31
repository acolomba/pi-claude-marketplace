/** @fileoverview Searches, filters, orders and keeps the entries of each list until the browser reads the catalogs again. */
import { compareSearchHits, rankMatch } from "../../domain/search-match.ts";
import { compareByNameThenScope, compareNames } from "../../shared/compare-name-scope.ts";
import { tokenizeArgs } from "../args.ts";
import { marketplaceDescription } from "../marketplace-counts.ts";

import { caption, clean, plain } from "./browser-text.ts";
import { optionStatus } from "./info-rows.ts";

import type { Scope } from "../../shared/types.ts";
import type { MarketplaceEntry, PluginEntry } from "./plugin-browser.ts";

/** The scopes that a tab can show. */
export type ScopeChoice = "all" | Scope;

/** The statuses that Filters can show or hide, in the order of their boxes. */
const statusFilters = ["installed", "available", "unavailable", "partial", "remote"] as const;
export type StatusFilter = (typeof statusFilters)[number];

/** What Browse shows. A change makes a new value. */
export interface Filters {
  readonly shown: ReadonlySet<StatusFilter>;
  /** The marketplaces without a check, so one that appears later starts checked. */
  readonly off: ReadonlySet<string>;
}

/** The filters of a browser that was just opened (TUI-S25). */
export const firstFilters: Filters = {
  shown: new Set(["available", "partial", "remote"]),
  off: new Set(),
};

/** An added name starts checked once the last record of it has gone. */
export function keptNames(
  off: ReadonlySet<string>,
  markets: readonly MarketplaceEntry[],
): ReadonlySet<string> {
  return new Set(markets.map(({ name }) => name).filter((name) => off.has(name)));
}

/** One row of the Filters page. */
export interface FilterRow {
  readonly kind: "filter";
  readonly label: string;
  readonly heading: boolean;
  readonly checked?: boolean;
  /** The scopes that record the marketplace of this box. */
  readonly scopes?: readonly Scope[];
  /** Returns the filters after this row was used. The cursor skips a row without it. */
  readonly use?: () => Filters;
}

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
  /** Whether a description or an option warning takes a second row. */
  readonly tall: boolean;
}

/** What the plugin list of the current tab shows. */
export interface ListView {
  readonly installed: boolean;
  readonly query: string;
  readonly scope: ScopeChoice;
  /** Only the offers of Browse depend on them. */
  readonly filters: Filters;
}

/** Each call with the same input as the last one for its list returns the same array. */
export interface BrowserList {
  plugins(view: ListView): readonly ListEntry<PluginEntry>[];
  catalog(page: Pick<MarketPage, "market">, query: string): readonly ListEntry<PluginEntry>[];
  marketplaces(query: string, scope: ScopeChoice): readonly ListEntry<MarketPage>[];
  /** The rows of Filters. The query searches the marketplaces and leaves the statuses alone. */
  checklist(query: string, filters: Filters): readonly ListEntry<FilterRow>[];
  /** Counts what differs from the first view: each status, and one for the marketplaces. */
  activeFilters(filters: Filters): number;
  /** Says whether changed filters leave no plugin in a scope, with any search. */
  filtersHideAll(view: Pick<ListView, "scope" | "filters">): boolean;
}

/** The order of a list without a search. */
export function comparePlugins(a: PluginEntry, b: PluginEntry): number {
  return compareByNameThenScope(a, b) || compareNames(a.marketplace, b.marketplace);
}

function filterOf(plugin: PluginEntry): StatusFilter | undefined {
  const status = plugin.status === "partially-available" ? "partial" : plugin.status;
  return plugin.installed ? "installed" : statusFilters.find((name) => name === status);
}

function inScope(
  markets: readonly MarketplaceEntry[],
  scope: ScopeChoice,
): readonly MarketplaceEntry[] {
  return scope === "all" ? markets : markets.filter((market) => market.scope === scope);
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
    tall: clean(record.description ?? "") !== "" || optionStatus(record) !== "",
  }));
}

function installedPlugins(markets: readonly MarketplaceEntry[]): PluginEntry[] {
  return markets.flatMap((m) => m.plugins).filter((p) => p.installed);
}

// Every installation in the shown scopes has its own row, and it hides the offers of its plugin.
function browsedPlugins(
  markets: readonly MarketplaceEntry[],
  { shown, off }: Filters,
): PluginEntry[] {
  const plugins = markets.flatMap((m) => m.plugins);
  const key = (p: PluginEntry) => JSON.stringify([p.name, p.marketplace]);
  const taken = new Set(plugins.filter((p) => p.installed).map(key));
  return plugins.filter((p) => {
    const filter = filterOf(p);
    return (
      filter !== undefined &&
      shown.has(filter) &&
      !off.has(p.marketplace) &&
      (p.installed || !taken.has(key(p)))
    );
  });
}

/** Adds the value to a copy of the set, or removes it when the set has it. */
export function toggled<T>(set: ReadonlySet<T>, value: T): Set<T> {
  const next = new Set(set);
  if (!next.delete(value)) {
    next.add(value);
  }

  return next;
}

function filterRow(id: string, row: Omit<FilterRow, "kind" | "heading">): ListEntry<FilterRow> {
  return { id, record: { kind: "filter", heading: false, ...row }, tall: false };
}

function heading(label: string): ListEntry<FilterRow> {
  return { id: label, record: { kind: "filter", label, heading: true }, tall: false };
}

function statusRows(filters: Filters): ListEntry<FilterRow>[] {
  return statusFilters.map((status) =>
    filterRow(status, {
      label: caption(status),
      checked: filters.shown.has(status),
      use: () => ({ ...filters, shown: toggled(filters.shown, status) }),
    }),
  );
}

// Browse filters by name, so a name in both scopes has one box (TUI-S101).
function marketRows(
  markets: readonly MarketplaceEntry[],
  query: string,
  filters: Filters,
): ListEntry<FilterRow>[] {
  const terms = searchTerms(query);
  const matches = new Set<string>();
  const scopes = new Map<string, Scope[]>();
  for (const market of [...markets].sort(compareByNameThenScope)) {
    scopes.set(market.name, [...(scopes.get(market.name) ?? []), market.scope]);
    if (isMarketMatch(market, terms)) {
      matches.add(market.name);
    }
  }

  if (!matches.size) {
    return [filterRow("no match", { label: emptyText({ place: "marketplaces", query }) })];
  }

  const { off } = filters;
  const names = [...scopes.keys()];
  const bulk = (label: string, changes: boolean, next: ReadonlySet<string>) =>
    filterRow(label, { label, ...(changes && { use: () => ({ ...filters, off: next }) }) });
  return [
    bulk(
      "Select all marketplaces",
      names.some((name) => off.has(name)),
      new Set(),
    ),
    bulk("Clear marketplace selection", !names.every((name) => off.has(name)), new Set(names)),
    ...[...scopes]
      .filter(([name]) => matches.has(name))
      .map(([name, held]) =>
        filterRow(JSON.stringify([name]), {
          label: name,
          checked: !off.has(name),
          scopes: held,
          use: () => ({ ...filters, off: toggled(off, name) }),
        }),
      ),
  ];
}

/**
 * Finds the row nearest to `index` that does something (TUI-S40). A move with
 * `delta` never leaves `from` in the other direction.
 */
export function nearestAction(
  rows: readonly ListEntry<FilterRow>[],
  index: number,
  from: number,
  delta: number,
): number {
  let nearest = from;
  let distance = Infinity;
  for (const [i, { record }] of rows.entries()) {
    const ahead = delta === 0 || Math.sign(i - from) === Math.sign(delta);
    if (record.use && ahead && Math.abs(i - index) < distance) {
      nearest = i;
      distance = Math.abs(i - index);
    }
  }

  return nearest;
}

/** The page of a marketplace. */
export function marketPage(market: MarketplaceEntry): MarketPage {
  const names =
    market.installedNames ?? market.plugins.filter((p) => p.installed).map((p) => p.name);
  return { kind: "market", market, installed: [...names].sort(compareNames) };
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
      record: marketPage(market),
      tall: clean(marketplaceDescription(market)) !== "",
    }));
}

/** Builds again only for another input. */
export function keepLast<A extends readonly unknown[], T>(
  build: (...input: A) => T,
): (...input: A) => T {
  let last: { readonly input: A; readonly built: T } | undefined;
  return (...input) => {
    if (!last?.input.every((value, index) => value === input[index])) {
      last = { input, built: build(...input) };
    }

    return last.built;
  };
}

/** Builds each list of these marketplaces at its first use. The records are the originals. */
export function createBrowserList(markets: readonly MarketplaceEntry[]): BrowserList {
  const browsed = keepLast((scope: ScopeChoice, filters: Filters) =>
    browsedPlugins(inScope(markets, scope), filters),
  );
  const offered = keepLast((query: string, scope: ScopeChoice, filters: Filters) =>
    pluginEntries(browsed(scope, filters), query),
  );
  const installed = keepLast((query: string, scope: ScopeChoice) =>
    pluginEntries(installedPlugins(inScope(markets, scope)), query),
  );
  const catalogs = new Map<
    MarketplaceEntry,
    (query: string) => readonly ListEntry<PluginEntry>[]
  >();
  const activeFilters = ({ shown, off }: Filters) =>
    statusFilters.filter((status) => shown.has(status) !== firstFilters.shown.has(status)).length +
    Number(markets.some(({ name }) => off.has(name)));
  return {
    plugins: ({ query, scope, filters, ...view }) =>
      view.installed ? installed(query, scope) : offered(query, scope, filters),
    catalog({ market }, query) {
      const search =
        catalogs.get(market) ?? keepLast((text: string) => pluginEntries(market.plugins, text));
      catalogs.set(market, search);
      return search(query);
    },
    marketplaces: keepLast((query, scope) => marketEntries(inScope(markets, scope), query)),
    checklist: keepLast((query, filters) => [
      heading("Status"),
      ...statusRows(filters),
      heading("Marketplaces"),
      ...marketRows(markets, query, filters),
    ]),
    activeFilters,
    filtersHideAll: ({ scope, filters }) =>
      activeFilters(filters) > 0 && !browsed(scope, filters).length,
  };
}

/** An empty list and what can have emptied it. */
export interface EmptyList {
  readonly place: "browse" | "installed" | "marketplaces" | "messages" | "catalog";
  readonly query: string;
  /** The chosen scope, where the page has a Scope control. */
  readonly scope?: ScopeChoice;
  /** Whether the filters hide every plugin, also without the search. */
  readonly filtered?: boolean;
  /** Whether no marketplace is in the chosen scope. */
  readonly unrecorded?: boolean;
  /** Whether no scope has a marketplace. Then nothing else can have emptied the list. */
  readonly blank?: boolean;
}

const nouns = {
  browse: "plugins",
  installed: "installed plugins",
  marketplaces: "marketplaces",
  catalog: "plugins",
};

/** Says what is empty, what emptied it and what helps. A search that found nothing is quoted. */
export function emptyText(list: EmptyList): string {
  const { place, query, scope = "all" } = list;
  const where = scope === "all" ? "" : " in " + caption(scope) + " scope";
  if (place === "messages") {
    return "No messages" + where + ". Operation results appear here.";
  }

  if (list.blank) {
    return place === "browse"
      ? "No marketplaces. Run Bootstrap, or add one in Marketplaces."
      : "No marketplaces. Add one or run Bootstrap.";
  }

  if (list.filtered) {
    return "No plugins match the filters" + where + ". Ctrl+F changes them.";
  }

  if (query) {
    const quoted = "\u201c" + plain(query) + "\u201d";
    return "No " + nouns[place] + " match " + quoted + where + ". Esc clears the search.";
  }

  if (place === "catalog") {
    return "No plugins in this marketplace. Update marketplace refreshes its catalog.";
  }

  if (place === "installed") {
    return "No plugins installed" + where + ". Install one from Browse.";
  }

  if (list.unrecorded) {
    return "No marketplaces" + where + ". Ctrl+S shows the other scope.";
  }

  return "No plugins to install" + where + ". Ctrl+F shows installed and unavailable plugins.";
}
