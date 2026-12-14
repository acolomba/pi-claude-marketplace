// `/claude:plugin search`: one ranked list of the plugins whose name or
// description holds every term (SRCH-02 to SRCH-05, RANK-01).
//
// The search builds no row of its own. It asks `list`'s row source for the
// rows of the plugins it selects, so every row equals the row `list` shows for
// the same plugin and scope (SROW-02), and the failed catalogs are exactly
// `list`'s. The index only proposes candidates: each one is checked again
// against the catalog entry that `list`'s loader read.
//
// NFR-5 / D-PS-03: read-only and network-free. This module names no git
// surface, so BLOCK F in `eslint.config.js` lints it like `list-flow.ts`. Its
// only write is the index file that `store.open` keeps under the scope's
// extension root (NFR-10).

import { compareSearchHits, rankMatch } from "../../domain/search-match.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { pluginScopeOrFallback } from "../../shared/notification-types.ts";
import { notifySearchWithContext, type MarketplaceRows } from "../../shared/notify-context.ts";

import { loadPluginListPayload, type PluginListPayloadOptions } from "./list-flow.ts";
import { SEARCH_CONTEXT } from "./search.messaging.ts";

import type { MarketplaceManifest } from "../../domain/manifest.ts";
import type { SearchHit } from "../../domain/search-match.ts";
import type { SearchIndexStore } from "../../persistence/search-index-io.ts";
import type { ExtensionContext } from "../../platform/pi-api.ts";
import type { NotificationRun } from "../../shared/notification-run.ts";
import type { Scope } from "../../shared/types.ts";
import type { ListMsg } from "./list.messaging.ts";

/** The options of one search, as the edge handler builds them. */
export interface SearchPluginsOptions {
  readonly ctx: ExtensionContext;
  readonly cwd: string;
  /** Only the rows of this scope; when undefined, both scopes as `list` shows them. */
  readonly scope?: Scope;
  /** The terms as the user typed them; the handler refuses an empty list. */
  readonly terms: readonly string[];
  readonly run: NotificationRun;
}

type SearchRow = Exclude<ListMsg, { status: "failed" }>;
type SearchBlock = MarketplaceRows<SearchRow>;
type SelectInput = Parameters<NonNullable<PluginListPayloadOptions["select"]>>[0];
type CatalogEntry = MarketplaceManifest["plugins"][number];
type MatchSource = Pick<CatalogEntry, "name" | "description">;

function hitKey(scope: Scope, marketplace: string, name: string): string {
  return JSON.stringify([scope, marketplace, name]);
}

/**
 * SRCH-04: the loaded catalog's entries that the index proposes. When the
 * index does not open, every entry is a candidate, so a catalog that `list`
 * reads never fails here.
 */
async function candidateEntries(
  store: SearchIndexStore,
  opts: SearchPluginsOptions,
  input: SelectInput,
  manifest: MarketplaceManifest,
): Promise<readonly CatalogEntry[]> {
  try {
    const index = await store.open(
      locationsFor(input.pluginScope, opts.cwd),
      input.mpName,
      input.mpRecord.manifestPath,
    );
    const proposed = new Set(index.candidates(opts.terms).map((candidate) => candidate.name));
    return manifest.plugins.filter((entry) => proposed.has(entry.name));
  } catch (err) {
    hookDebugLog(
      `search index open failed for ${input.mpName}: ${errorMessage(err)}`,
      "search-index",
    );
    return manifest.plugins;
  }
}

/**
 * SRCH-05: the installed plugins that the loaded catalog does not declare, or
 * all of them when it did not load. Only the name is left to match.
 */
function undeclaredInstalled(input: SelectInput): readonly MatchSource[] {
  const declared = new Set(input.manifest?.plugins.map((entry) => entry.name));
  return Object.keys(input.mpRecord.plugins)
    .filter((name) => !declared.has(name))
    .map((name) => ({ name }));
}

/** Records each hit and answers the names whose rows the row source composes. */
async function selectHits(
  store: SearchIndexStore,
  opts: SearchPluginsOptions,
  input: SelectInput,
  hits: Map<string, SearchHit>,
): Promise<ReadonlySet<string>> {
  const selected = new Set<string>();
  if (opts.scope !== undefined && opts.scope !== input.pluginScope) {
    return selected;
  }

  const declared =
    input.manifest === undefined ? [] : await candidateEntries(store, opts, input, input.manifest);
  for (const entry of [...declared, ...undeclaredInstalled(input)]) {
    const rank = rankMatch(opts.terms, entry.name, entry.description);
    if (rank !== undefined) {
      const hit = { name: entry.name, marketplace: input.mpName, scope: input.pluginScope, rank };
      hits.set(hitKey(hit.scope, hit.marketplace, hit.name), hit);
      selected.add(entry.name);
    }
  }

  return selected;
}

/**
 * RANK-01: one block of one row per hit, in rank order, then the failed
 * catalogs in the row source's order. A hit whose row the source did not
 * compose is one `list` does not show either, so it is dropped.
 */
function searchBlocks(
  blocks: readonly SearchBlock[],
  hits: ReadonlyMap<string, SearchHit>,
): { readonly matches: readonly SearchBlock[]; readonly failed: readonly SearchBlock[] } {
  const rows = new Map<string, SearchRow>();
  const failed: SearchBlock[] = [];
  for (const block of blocks) {
    if (block.status === "failed") {
      failed.push(block);
      continue;
    }

    for (const row of block.plugins) {
      rows.set(hitKey(pluginScopeOrFallback(row, block.scope), block.name, row.name), row);
    }
  }

  const matches = [...hits.values()].sort(compareSearchHits).flatMap((hit): SearchBlock[] => {
    const row = rows.get(hitKey(hit.scope, hit.marketplace, hit.name));
    return row === undefined ? [] : [{ name: hit.marketplace, scope: hit.scope, plugins: [row] }];
  });
  return { matches, failed };
}

/**
 * Binds the search to an index store. `loadRows` is `list`'s row source; a
 * rejection of it, such as a `state.json` that does not parse, propagates to
 * the command's error report and is never shown as an empty search (SRCH-08).
 */
export function createSearchPlugins(
  store: SearchIndexStore,
  loadRows: typeof loadPluginListPayload = loadPluginListPayload,
): (opts: SearchPluginsOptions) => Promise<void> {
  return async (opts) => {
    const hits = new Map<string, SearchHit>();
    const blocks = await loadRows({
      ctx: opts.ctx,
      cwd: opts.cwd,
      ...(opts.scope !== undefined && { scope: opts.scope }),
      mcpImplementation: opts.run.softDeps.mcpImplementation,
      select: (input) => selectHits(store, opts, input, hits),
    });
    const { matches, failed } = searchBlocks(blocks, hits);
    notifySearchWithContext(opts.ctx, opts.run, SEARCH_CONTEXT, {
      kind: "plugin-search",
      marketplaces: [...matches, ...failed],
      tally: { verb: "matched", count: matches.length },
    });
  };
}
