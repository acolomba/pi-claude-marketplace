import { DEFAULT_SEARCH_LIMIT } from "../../../../extensions/pi-claude-marketplace/edge/flag-catalog.ts";
import { SEARCH_HELP } from "../../../../extensions/pi-claude-marketplace/edge/handlers/plugin/help.ts";
import { SEARCH_USAGE } from "../../../../extensions/pi-claude-marketplace/edge/handlers/plugin/search.ts";
import { SEARCH_CONTEXT } from "../../../../extensions/pi-claude-marketplace/orchestrators/plugin/search.messaging.ts";
import {
  notifyUsageError,
  notifyUsageInfo,
} from "../../../../extensions/pi-claude-marketplace/shared/notification-dispatch.ts";
import { presentPluginSearch } from "../../../../extensions/pi-claude-marketplace/shared/notification-present.ts";
import { resolveRawSurface } from "../../../../extensions/pi-claude-marketplace/shared/notification-resolve.ts";
import { notifySearchWithContext } from "../../../../extensions/pi-claude-marketplace/shared/notify-context.ts";
import { piWithBothLoaded } from "../mock-pi.ts";

import type {
  ContentReason,
  PluginNotificationMessage,
} from "../../../../extensions/pi-claude-marketplace/shared/notification-types.ts";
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

interface RowExtras {
  readonly displayName?: string;
  readonly reasons?: readonly ContentReason[];
  readonly description?: string;
}

/** One match: a block of one row, as the search names each row's marketplace and scope. */
function match(marketplace: string, scope: "user" | "project", row: SearchRow): SearchBlock {
  return { name: marketplace, scope, plugins: [row] };
}

function available(name: string, version: string, extras: RowExtras = {}): SearchRow {
  return { status: "available", name, version, severity: "info", needsReload: false, ...extras };
}

function installed(name: string, version: string, extras: RowExtras = {}): SearchRow {
  return {
    status: "installed",
    name,
    version,
    dependencies: [],
    severity: "info",
    needsReload: false,
    ...extras,
  };
}

const TOOLS_CODE_REVIEW_INSTALLED = match("tools", "user", installed("code-review", "1.0.0"));
const TOOLS_OLD_REVIEW = match(
  "tools",
  "user",
  installed("old-review", "0.9.0", { reasons: ["not in manifest"] }),
);
const BROKEN_CATALOG: SearchBlock = {
  name: "broken",
  scope: "user",
  status: "failed",
  severity: "error",
  needsReload: false,
  plugins: [],
};
// The cut blocks show the default limit's rows, so a change of the default
// changes their rows and tally and fails them against the catalog blocks. No
// test reads the notes under those blocks, which name the default too.
const LINT_MATCH_COUNT = 57;
const LINT_MATCHES = Array.from({ length: DEFAULT_SEARCH_LIMIT }, (_, index) =>
  match("tools", "user", available(`lint-${String(index + 1).padStart(2, "0")}`, "1.0.0")),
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

/** A usage error of the search handler, sent through the helper the handler calls. */
function usageFixture(message: string): CatalogFixture {
  return {
    pi: piWithBothLoaded(),
    expectedSeverity: "error",
    emit: (ctx, run): void => {
      notifyUsageError(ctx, run, { message, usage: SEARCH_USAGE });
    },
    present: () => resolveRawSurface({ kind: "usage-error", message, usage: SEARCH_USAGE }),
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
    "search-description": searchFixture({
      marketplaces: [
        match(
          "tools",
          "user",
          available("code-review", "1.0.0", {
            description:
              "Reviews each pull request for style, test coverage, and missing documentation.",
          }),
        ),
        match(
          "tools",
          "user",
          installed("review-helper", "1.2.0", {
            description: "Suggests review comments for a pull request.",
          }),
        ),
      ],
      count: 2,
    }),
    "search-display-name": searchFixture({
      marketplaces: [
        match("tools", "user", available("deploy", "1.0.0", { displayName: "Review Deployer" })),
      ],
      count: 1,
    }),
    "search-nothing-matched": searchFixture({ marketplaces: [], count: 0 }),
    "search-failed-catalog": searchFixture(
      {
        marketplaces: [
          match("tools", "user", available("code-review", "1.0.0")),
          match("tools", "user", available("reviewer", "1.0.0")),
          BROKEN_CATALOG,
        ],
        count: 2,
      },
      "error",
    ),
    "search-cut": searchFixture({
      marketplaces: LINT_MATCHES,
      count: LINT_MATCH_COUNT,
      omitted: LINT_MATCH_COUNT - DEFAULT_SEARCH_LIMIT,
    }),
    "search-cut-failed-catalog": searchFixture(
      {
        marketplaces: [...LINT_MATCHES, BROKEN_CATALOG],
        count: LINT_MATCH_COUNT,
        omitted: LINT_MATCH_COUNT - DEFAULT_SEARCH_LIMIT,
      },
      "error",
    ),
    "search-status-filter": searchFixture({
      marketplaces: [TOOLS_CODE_REVIEW_INSTALLED, TOOLS_OLD_REVIEW],
      count: 2,
    }),
    "search-no-term": usageFixture("search requires at least one <term>."),
    "search-blank-term": usageFixture("Search term must not be empty."),
    "search-term-too-long": usageFixture("Search term too long: at most 256 characters."),
    "search-unknown-flag": usageFixture('Unknown flag: "--bogus".'),
    "search-limit-no-value": usageFixture("--limit requires a value: a whole number, 1 or more."),
    "search-limit-invalid": usageFixture(
      'Invalid --limit value: "ten". Must be a whole number, 1 or more.',
    ),
    "search-scope-no-value": usageFixture('--scope requires a value: "user" or "project".'),
    "search-scope-invalid": usageFixture(
      'Invalid --scope value: "team". Must be "user" or "project".',
    ),
    "search-help": {
      pi: piWithBothLoaded(),
      expectedSeverity: "info",
      emit: (ctx, run): void => {
        notifyUsageInfo(ctx, run, SEARCH_HELP);
      },
      present: () => resolveRawSurface({ kind: "usage-info", usage: SEARCH_HELP }),
    },
  },
};
