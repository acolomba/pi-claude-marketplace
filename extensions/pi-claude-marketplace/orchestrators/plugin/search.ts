// `/claude:plugin search`: one ranked list of the plugins whose name or
// description holds every term (SRCH-02 to SRCH-05, RANK-01), cut to a limit
// (SRCH-09).
//
// The search builds no row of its own. It asks `list`'s row source for the
// rows of the plugins it selects, so every row equals the row `list` shows for
// the same plugin and scope (SROW-02), and the failed catalogs are exactly
// `list`'s. It asks twice. The first pass ranks every row candidate and
// composes no row. The second composes only the rows the search shows, so the
// count of the rows left out is exact (SRCH-09). The index only proposes
// candidates, and each composed row is ranked again by its own name and
// description.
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
  /** The most rows the search shows, a whole number of 1 or more, which the handler checks. */
  readonly limit: number;
  readonly run: NotificationRun;
}

type SearchRow = Exclude<ListMsg, { status: "failed" }>;
type SearchBlock = MarketplaceRows<SearchRow>;
type SelectInput = Parameters<NonNullable<PluginListPayloadOptions["select"]>>[0];
type RowCandidate = SelectInput["candidates"][number];
type RowSourceOptions = Omit<PluginListPayloadOptions, "select">;

/** One selection call of the row source: the source asks once per record. */
function selectionKey(scope: Scope, mpName: string): string {
  return JSON.stringify([scope, mpName]);
}

/**
 * SRCH-04: the candidates that the index proposes. When the index does not
 * open, every candidate is kept, so a catalog that `list` reads never fails
 * here.
 */
async function proposedCandidates(
  store: SearchIndexStore,
  opts: SearchPluginsOptions,
  input: SelectInput,
  candidates: readonly RowCandidate[],
): Promise<readonly RowCandidate[]> {
  try {
    const index = await store.open(
      locationsFor(input.pluginScope, opts.cwd),
      input.mpName,
      input.mpRecord.manifestPath,
    );
    const proposed = new Set(index.candidates(opts.terms).map((candidate) => candidate.name));
    return candidates.filter((candidate) => proposed.has(candidate.name));
  } catch (err) {
    hookDebugLog(
      `search index open failed for ${input.mpName}: ${errorMessage(err)}`,
      "search-index",
    );
    return candidates;
  }
}

/**
 * SRCH-02 / SRCH-05: the hits among one call's candidates. The index narrows
 * only the candidates that are not installed; an installed one is ranked
 * directly, and with no catalog entry it matches by name only.
 */
async function candidateHits(
  store: SearchIndexStore,
  opts: SearchPluginsOptions,
  input: SelectInput,
): Promise<readonly SearchHit[]> {
  if (opts.scope !== undefined && opts.scope !== input.pluginScope) {
    return [];
  }

  const notInstalled = input.candidates.filter((candidate) => !candidate.installed);
  const ranked = [
    ...input.candidates.filter((candidate) => candidate.installed),
    ...(notInstalled.length === 0
      ? []
      : await proposedCandidates(store, opts, input, notInstalled)),
  ];
  return ranked.flatMap((candidate) => {
    const rank = rankMatch(opts.terms, candidate.name, candidate.description);
    return rank === undefined
      ? []
      : [{ name: candidate.name, marketplace: input.mpName, scope: input.pluginScope, rank }];
  });
}

/** The first pass: every hit of every call, and no row composed. */
async function rankAllCandidates(
  store: SearchIndexStore,
  loadRows: typeof loadPluginListPayload,
  opts: SearchPluginsOptions,
  base: RowSourceOptions,
): Promise<{ readonly hits: readonly SearchHit[]; readonly failed: readonly SearchBlock[] }> {
  const hits: SearchHit[] = [];
  const blocks = await loadRows({
    ...base,
    select: async (input) => {
      hits.push(...(await candidateHits(store, opts, input)));
      return new Set();
    },
  });
  return { hits, failed: blocks.filter((block) => block.status === "failed") };
}

/** The chosen names of each selection call. */
function chosenNames(chosen: readonly SearchHit[]): ReadonlyMap<string, ReadonlySet<string>> {
  const names = new Map<string, Set<string>>();
  for (const hit of chosen) {
    const key = selectionKey(hit.scope, hit.marketplace);
    names.set(key, (names.get(key) ?? new Set()).add(hit.name));
  }

  return names;
}

/**
 * SRCH-02 / RANK-01: the composed rows that match, each ranked by its own name
 * and description. A row carries the description of its catalog entry, so two
 * entries with one name are checked and ranked apart; a row with no catalog
 * entry matches by name only (SRCH-05).
 */
function rankedRows(
  terms: readonly string[],
  block: SearchBlock,
): { readonly hit: SearchHit; readonly row: SearchRow }[] {
  return block.plugins.flatMap((row) => {
    const rank = rankMatch(terms, row.name, row.description);
    const scope = pluginScopeOrFallback(row, block.scope);
    return rank === undefined
      ? []
      : [{ hit: { name: row.name, marketplace: block.name, scope, rank }, row }];
  });
}

/**
 * RANK-01: one block of one row per matching row, in rank order, then the
 * failed catalogs in the row source's order. A match whose row the source did
 * not compose is one `list` does not show either, so it has no row here.
 */
function searchBlocks(
  terms: readonly string[],
  blocks: readonly SearchBlock[],
): { readonly matches: readonly SearchBlock[]; readonly failed: readonly SearchBlock[] } {
  const failed = blocks.filter((block) => block.status === "failed");
  const matches = blocks
    .filter((block) => block.status !== "failed")
    .flatMap((block) => rankedRows(terms, block))
    .sort((a, b) => compareSearchHits(a.hit, b.hit))
    .map(({ hit, row }) => ({ name: hit.marketplace, scope: hit.scope, plugins: [row] }));
  return { matches, failed };
}

/**
 * SRCH-09: the rows shown, then the failed catalogs, which are never cut. The
 * tally counts the rows shown and the `omitted` matches, and names `omitted`
 * only when it is above 0.
 */
function notifySearch(
  opts: SearchPluginsOptions,
  shown: readonly SearchBlock[],
  failed: readonly SearchBlock[],
  omitted: number,
): void {
  notifySearchWithContext(opts.ctx, opts.run, SEARCH_CONTEXT, {
    kind: "plugin-search",
    marketplaces: [...shown, ...failed],
    tally: { verb: "matched", count: shown.length + omitted, ...(omitted > 0 && { omitted }) },
  });
}

/**
 * Binds the search to an index store. `loadRows` is `list`'s row source; a
 * rejection of it, such as a `state.json` that does not parse, propagates to
 * the command's error report and is never shown as an empty search (SRCH-08).
 *
 * SRCH-09: the second pass composes the rows of the first `limit` hits. A
 * catalog that changed between the passes can compose fewer; the search shows
 * the rows it has, and the rows left out are the hits it did not choose.
 */
export function createSearchPlugins(
  store: SearchIndexStore,
  loadRows: typeof loadPluginListPayload = loadPluginListPayload,
): (opts: SearchPluginsOptions) => Promise<void> {
  return async (opts) => {
    const base: RowSourceOptions = {
      ctx: opts.ctx,
      cwd: opts.cwd,
      ...(opts.scope !== undefined && { scope: opts.scope }),
      mcpImplementation: opts.run.softDeps.mcpImplementation,
    };
    const first = await rankAllCandidates(store, loadRows, opts, base);
    const chosen = [...first.hits].sort(compareSearchHits).slice(0, opts.limit);
    if (chosen.length === 0) {
      notifySearch(opts, [], first.failed, 0);
      return;
    }

    const names = chosenNames(chosen);
    const blocks = await loadRows({
      ...base,
      select: (input) =>
        Promise.resolve(names.get(selectionKey(input.pluginScope, input.mpName)) ?? new Set()),
    });
    const { matches, failed } = searchBlocks(opts.terms, blocks);
    const shown = matches.slice(0, opts.limit);
    notifySearch(
      opts,
      shown,
      failed,
      shown.length === 0 ? 0 : Math.max(0, first.hits.length - opts.limit),
    );
  };
}
