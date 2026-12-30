/** @fileoverview Gives the open pages the current records after the browser read its data again. */

import { isDeepStrictEqual } from "node:util";

import { marketPage, type MarketPage } from "./browser-list.ts";
import { same } from "./retry.ts";

import type { Scope } from "../../shared/types.ts";
import type { InspectedPlugin } from "./info-rows.ts";
import type { MarketplaceEntry, PluginEntry } from "./plugin-browser.ts";

type DetailPage = InspectedPlugin & { readonly kind: "detail" };

/** The pages that hold a record of the lists. */
type RecordPage =
  | MarketPage
  | {
      readonly kind: "market-remove";
      readonly command: { readonly marketplace: string; readonly scope: Scope };
    }
  | { readonly kind: "catalog" | "market-form"; readonly market: MarketplaceEntry }
  | { readonly kind: "change"; readonly market: MarketplaceEntry | undefined }
  | DetailPage
  | { readonly kind: "info"; readonly of: MarketPage | DetailPage }
  | {
      readonly kind: "form" | "remove";
      readonly operation: string;
      readonly detail: InspectedPlugin;
      readonly partial?: boolean;
    }
  | (BatchPage & { readonly kind: "batch"; readonly offer?: InspectedPlugin | undefined })
  | (BatchPage & { readonly kind: "members" });

/** The form of the checked plugins, or the list of them. */
interface BatchPage {
  /** The marketplace whose page opened the form, or nothing for all of them. */
  readonly market: MarketplaceEntry | undefined;
}

/** The pages that show no record, or look it up when they are drawn. */
interface OtherPage {
  readonly inspecting?: PluginEntry;
  readonly kind:
    | "root"
    | "filters"
    | "message"
    | "clear"
    | "apply-warning"
    | "autoapply"
    | "import"
    | "reset"
    | "reset-review"
    | "help"
    | "command-help"
    | "document"
    | "market-actions"
    | "market-scopes"
    | "market-flips"
    | "actions"
    | "scopes"
    | "prune"
    | "bootstrap"
    | "add";
}

interface OpenPage {
  page: RecordPage | OtherPage;
}

/** Finds the records that the browser has now. */
interface Records {
  readonly market: (name: string, scope: Scope) => MarketplaceEntry | undefined;
  readonly plugin: (plugin: PluginEntry) => PluginEntry | undefined;
}

/** Leaves out the pages of a batch without plugins. `count` takes the marketplace of its form. */
// fallow-ignore-next-line private-type-leak -- The same page types as those of `renewPages`.
export function withMembers<T extends OpenPage>(
  positions: readonly T[],
  count: (market: MarketplaceEntry | undefined) => number,
): readonly T[] {
  return positions.filter(
    ({ page }) => (page.kind !== "batch" && page.kind !== "members") || count(page.market) > 0,
  );
}

function holdsRecord(page: OpenPage["page"]): page is RecordPage {
  return (
    "market" in page || "command" in page || "plugin" in page || "of" in page || "detail" in page
  );
}

/** A twin needs its own inspection. No offer or confirmation belongs to both scopes. */
function followTwin(position: OpenPage, plugin: PluginEntry, records: Records): boolean {
  const scope = plugin.scope === "project" ? "user" : "project";
  const twin = records.plugin({ ...plugin, scope });
  if (!twin) {
    return false;
  }

  let status = twin.status;
  if (status === "upgradable") {
    status = "installed";
  } else if (status === "partially-upgradable") {
    status = "partially-installed";
  }

  const detail: DetailPage = {
    kind: "detail",
    plugin: twin,
    info: { name: twin.name, status, componentsResolved: false },
  };
  position.page = position.page.kind === "info" ? { kind: "info", of: detail } : detail;
  return true;
}

/** Apply can remove several records. A direct removal closes only its own pages. */
// fallow-ignore-next-line private-type-leak -- The browser owns the page union used by renewPages.
export function withoutMarket<T extends OpenPage>(
  positions: readonly T[],
  removed: { readonly marketplace: string; readonly scope: Scope } | "apply",
  records: Parameters<typeof renewPages>[1],
): readonly T[] {
  const gone = (name: string, scope: Scope) =>
    removed === "apply"
      ? !records.market(name, scope)
      : name === removed.marketplace && scope === removed.scope;
  const keep = (p: PluginEntry) =>
    (removed !== "apply" && !gone(p.marketplace, p.scope)) || records.plugin(p) !== undefined;
  return positions.filter((position) => {
    const { page } = position;
    if (!holdsRecord(page)) {
      return !page.inspecting || keep(page.inspecting);
    }

    switch (page.kind) {
      case "market-remove":
        return !gone(page.command.marketplace, page.command.scope);
      case "market":
      case "catalog":
      case "market-form":
      case "change":
      case "members":
      case "batch":
        return !page.market || !gone(page.market.name, page.market.scope);
      case "detail":
        return keep(page.plugin) || followTwin(position, page.plugin, records);
      case "info":
        return page.of.kind === "detail"
          ? keep(page.of.plugin) || followTwin(position, page.of.plugin, records)
          : !gone(page.of.market.name, page.of.market.scope);
      case "form":
      case "remove":
        return keep(page.detail.plugin);
    }
  });
}

function renewMarket({ market }: MarketPage, records: Records): MarketPage {
  return marketPage(records.market(market.name, market.scope) ?? market);
}

function renewDetail<T extends InspectedPlugin>(detail: T, records: Records): T {
  return { ...detail, plugin: records.plugin(detail.plugin) ?? detail.plugin };
}

/**
 * Finds the marketplace and the plugin of every open page again, by scope and
 * name. A page keeps the record that is gone, so its text stays. The Info of a
 * plugin waits for `renewInspection`, so that all of its text is from one time.
 */
// fallow-ignore-next-line private-type-leak -- The page types name the fields that this module reads. The browser owns the pages.
export function renewPages(positions: readonly OpenPage[], records: Records): void {
  for (const position of positions) {
    const { page } = position;
    if (page.kind === "market") {
      position.page = renewMarket(page, records);
    } else if (
      (page.kind === "catalog" || page.kind === "market-form" || page.kind === "change") &&
      page.market
    ) {
      const market = records.market(page.market.name, page.market.scope) ?? page.market;
      position.page = { ...page, market };
    } else if (page.kind === "info" && page.of.kind === "market") {
      position.page = { ...page, of: renewMarket(page.of, records) };
    } else if (page.kind === "detail") {
      position.page = renewDetail(page, records);
    } else if (page.kind === "form" || page.kind === "remove") {
      position.page = { ...page, detail: renewDetail(page.detail, records) };
    } else if (page.kind === "batch" && page.offer) {
      position.page = { ...page, offer: renewDetail(page.offer, records) };
    }
  }
}

/**
 * Gives the open pages of a plugin what was just read about it, also the form of its
 * update or its reinstall. The form of an installation has an offer of its own. PBL-07: the consent to
 * leave parts out belongs to one offer, so another offer ends it. A page that already has a
 * later read keeps it.
 */
// fallow-ignore-next-line private-type-leak -- The same page types as those of `renewPages`.
export function renewInspection(positions: readonly OpenPage[], current: InspectedPlugin): void {
  const isMove = (operation: string) => operation === "update" || operation === "reinstall";
  const isOf = ({ plugin, order = 0 }: InspectedPlugin) =>
    same(plugin, current.plugin) &&
    plugin.scope === current.plugin.scope &&
    order <= (current.order ?? 0);
  for (const position of positions) {
    const { page } = position;
    if (page.kind === "detail" && isOf(page)) {
      position.page = { ...page, ...current };
    } else if (page.kind === "info" && page.of.kind === "detail" && isOf(page.of)) {
      position.page = { ...page, of: { ...page.of, ...current } };
    } else if (page.kind === "form" && isMove(page.operation) && isOf(page.detail)) {
      const isSame = isDeepStrictEqual(page.detail.offer, current.offer);
      const detail = { ...page.detail, ...current };
      position.page = { ...page, detail, ...(!isSame && { partial: false }) };
    }
  }
}
