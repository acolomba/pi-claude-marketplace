import { SEARCH_CONTEXT } from "../../../../extensions/pi-claude-marketplace/orchestrators/plugin/search.messaging.ts";
import { presentPluginSearch } from "../../../../extensions/pi-claude-marketplace/shared/notification-present.ts";
import { notifySearchWithContext } from "../../../../extensions/pi-claude-marketplace/shared/notify-context.ts";
import { piWithBothLoaded } from "../mock-pi.ts";

import type { PluginNotificationMessage } from "../../../../extensions/pi-claude-marketplace/shared/notification-types.ts";
import type { MarketplaceRows } from "../../../../extensions/pi-claude-marketplace/shared/notify-context.ts";
import type { CatalogFixture, FixtureMap } from "../fixture-types.ts";

type SearchRow = PluginNotificationMessage & {
  status: keyof typeof SEARCH_CONTEXT.rowPolicies;
};

type SearchBlock = MarketplaceRows<SearchRow>;

interface SearchResult {
  readonly marketplaces: readonly SearchBlock[];
  readonly count: number;
  readonly omitted?: number;
}

/** One match: a block of one row, as the search names each row's marketplace and scope. */
function match(marketplace: string, scope: "user" | "project", row: SearchRow): SearchBlock {
  return { name: marketplace, scope, plugins: [row] };
}

function available(name: string, version: string): SearchRow {
  return { status: "available", name, version, severity: "info", needsReload: false };
}

function installed(
  name: string,
  version: string,
  reasons?: readonly ["not in manifest"],
): SearchRow {
  return {
    status: "installed",
    name,
    version,
    dependencies: [],
    severity: "info",
    needsReload: false,
    ...(reasons !== undefined && { reasons }),
  };
}

const TOOLS_CODE_REVIEW_INSTALLED = match("tools", "user", installed("code-review", "1.0.0"));
const TOOLS_OLD_REVIEW = match(
  "tools",
  "user",
  installed("old-review", "0.9.0", ["not in manifest"]),
);

/**
 * A search result as a seam fixture. `emit` calls `notifySearchWithContext`
 * with `SEARCH_CONTEXT`, as `searchPlugins` does, and `present` presents the
 * message that call labels, so the JSON strategy converts the value the text
 * came from.
 */
function searchFixture(result: SearchResult, expectedSeverity?: "error"): CatalogFixture {
  const message = {
    kind: "plugin-search",
    marketplaces: result.marketplaces,
    tally: {
      verb: "matched",
      count: result.count,
      ...(result.omitted !== undefined && { omitted: result.omitted }),
    },
  } as const;
  return {
    pi: piWithBothLoaded(),
    ...(expectedSeverity !== undefined && { expectedSeverity }),
    message,
    emit: (ctx, run): void => {
      notifySearchWithContext(ctx, run, SEARCH_CONTEXT, message);
    },
    present: (run) =>
      presentPluginSearch(
        run,
        { ...message, label: SEARCH_CONTEXT.Messaging.label, cardinality: "plural" },
        SEARCH_CONTEXT.rowPolicies,
      ),
  };
}

/** Catalog fixtures for the plugin search command surface (SROW-05). */
export const PLUGIN_SEARCH_FIXTURES: FixtureMap = {
  "/claude:plugin search <term>...": {
    "search-ranked": searchFixture({
      marketplaces: [
        match("extras", "project", available("code-review", "2.0.0")),
        TOOLS_CODE_REVIEW_INSTALLED,
        TOOLS_OLD_REVIEW,
        match("extras", "project", available("review-bot", "1.0.0")),
      ],
      count: 4,
    }),
  },
};
