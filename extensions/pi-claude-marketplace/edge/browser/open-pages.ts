/** @fileoverview Gives the open pages the current records after the browser read its data again. */

import { marketPage, type MarketPage } from "./browser-list.ts";

import type { Scope } from "../../shared/types.ts";
import type { InspectedPlugin } from "./info-rows.ts";
import type { MarketplaceEntry, PluginEntry } from "./plugin-browser.ts";

/** The pages that hold a record of the lists. */
type RecordPage =
  | MarketPage
  | { readonly kind: "catalog"; readonly market: MarketplaceEntry }
  | (InspectedPlugin & { readonly kind: "detail" })
  | { readonly kind: "form" | "remove"; readonly detail: InspectedPlugin };

/** The pages that show no record, or look it up when they are drawn. */
interface OtherPage {
  readonly kind: "root" | "filters" | "message" | "clear" | "document" | "actions" | "scopes";
}

interface OpenPage {
  page: RecordPage | OtherPage;
}

/** Finds the records that the browser has now. */
interface Records {
  readonly market: (name: string, scope: Scope) => MarketplaceEntry | undefined;
  readonly plugin: (plugin: PluginEntry) => PluginEntry | undefined;
}

function renewDetail<T extends InspectedPlugin>(detail: T, records: Records): T {
  return { ...detail, plugin: records.plugin(detail.plugin) ?? detail.plugin };
}

/**
 * Finds the marketplace and the plugin of every open page again, by scope and
 * name. A page keeps the record that is gone, so its text stays.
 */
// fallow-ignore-next-line private-type-leak -- The page types name the fields that this module reads. The browser owns the pages.
export function renewPages(positions: readonly OpenPage[], records: Records): void {
  for (const position of positions) {
    const { page } = position;
    if (page.kind === "market" || page.kind === "catalog") {
      const market = records.market(page.market.name, page.market.scope) ?? page.market;
      position.page = page.kind === "market" ? marketPage(market) : { ...page, market };
    } else if (page.kind === "detail") {
      position.page = renewDetail(page, records);
    } else if (page.kind === "form" || page.kind === "remove") {
      position.page = { ...page, detail: renewDetail(page.detail, records) };
    }
  }
}
