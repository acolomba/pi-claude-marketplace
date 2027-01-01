// `/claude:plugin search`: one ranked list of the plugins whose name, display
// name, description, or marketplace name holds every term (SRCH-02 to
// SRCH-05, SMF-01, SMF-02, RANK-01), cut to a limit (SRCH-09).
//
// The search builds no row of its own. It asks `list`'s row source for the
// rows of the plugins it selects, so every row equals the row `list` shows for
// the same plugin and scope (SROW-02), and the failed catalogs are exactly
// `list`'s. It asks twice. The first pass ranks every candidate of each
// catalog (D-PS-10). For each entry missing either text it reads the local
// fact. A current cache keeps these facts in memory for the next pass.
// The second composes the rows
// of the chosen hits: only the rows shown when the filters do not depend on
// plugin files, else every match (SRCH-09, SRCH-10). A catalog names each
// plugin once (D-PS-16), so a composed row takes the rank of the hit with its
// scope, marketplace, and name.
//
// NFR-5 / D-PS-03: read-only and network-free. The only file that a search can
// write is the status cache of a marketplace, through the row source
// (SCACHE-01). This module names no git surface, so BLOCK F in
// `eslint.config.js` lints it like `list-flow.ts`.

import { compareSearchHits, rankMatch } from "../../domain/search-match.ts";
import { pluginScopeOrFallback } from "../../shared/notification-types.ts";
import { notifySearchWithContext, type MarketplaceRows } from "../../shared/notify-context.ts";

import { loadPluginListPayload, type PluginListPayloadOptions } from "./list-flow.ts";
import { SEARCH_CONTEXT } from "./search.messaging.ts";

import type { SearchHit } from "../../domain/search-match.ts";
import type { ExtensionContext } from "../../platform/pi-api.ts";
import type { CompletionCache } from "../../shared/completion-cache.ts";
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
  /** SRCH-10: `list`'s status filters, passed to the row source as they are. */
  readonly filters?: Pick<
    PluginListPayloadOptions,
    "installed" | "available" | "unavailable" | "partial" | "remote"
  >;
  readonly run: NotificationRun;
  /** Holds the facts of the rows (SCACHE-01); with none, the search reads the plugin files. */
  readonly completionCache?: CompletionCache | undefined;
}

type SearchRow = Exclude<ListMsg, { status: "failed" }>;
type SearchBlock = MarketplaceRows<SearchRow>;
type SelectInput = Parameters<NonNullable<PluginListPayloadOptions["select"]>>[0];
type RowSourceOptions = Omit<PluginListPayloadOptions, "select">;

/**
 * SRCH-10: which candidates the filters can keep, and whether the search can
 * cut before it composes. The status of a row that is not installed comes from
 * its files, so under `--available`, `--unavailable`, `--partial`, or
 * `--remote` every match is composed, and the row source's filters decide what
 * is counted.
 */
interface SearchMode {
  readonly rankInstalled: boolean;
  readonly rankNotInstalled: boolean;
  readonly cutBeforeCompose: boolean;
}

function searchModeOf(filters: SearchPluginsOptions["filters"] = {}): SearchMode {
  const byFiles =
    filters.available === true ||
    filters.unavailable === true ||
    filters.partial === true ||
    filters.remote === true;
  const passive = !byFiles && filters.installed !== true;
  return {
    rankInstalled: passive || filters.installed === true,
    rankNotInstalled: passive || byFiles,
    cutBeforeCompose: !byFiles,
  };
}

/** The key of one selection call: the row source asks once per scope and record. */
function selectionKey(scope: Scope, mpName: string): string {
  return JSON.stringify([scope, mpName]);
}

/**
 * SRCH-02 / SRCH-05 / SMF-01: the hits among one call's candidates. An
 * installed candidate with no catalog entry matches by its name and its
 * marketplace name (D-PS-11).
 */
async function candidateHits(
  opts: SearchPluginsOptions,
  mode: SearchMode,
  { pluginScope: scope, mpName: marketplace, candidates }: SelectInput,
): Promise<readonly SearchHit[]> {
  if (opts.scope !== undefined && opts.scope !== scope) {
    return [];
  }

  const hits: SearchHit[] = [];
  for (const { name, installed, display } of candidates) {
    if (installed ? !mode.rankInstalled : !mode.rankNotInstalled) {
      continue;
    }

    // eslint-disable-next-line no-await-in-loop -- bound concurrent file reads even for large catalogs
    const { displayName, description } = await display();
    const rank = rankMatch(opts.terms, { name, displayName, description, marketplace });
    if (rank !== undefined) {
      hits.push({ name, marketplace, scope, rank });
    }
  }

  return hits;
}

/** The first pass: every hit of every call, and no row composed. */
async function rankAllCandidates(
  loadRows: typeof loadPluginListPayload,
  opts: SearchPluginsOptions,
  mode: SearchMode,
  base: RowSourceOptions,
): Promise<{ readonly hits: readonly SearchHit[]; readonly failed: readonly SearchBlock[] }> {
  const hits: SearchHit[] = [];
  const blocks = await loadRows({
    ...base,
    select: async (input) => {
      // One push per hit: spreading a catalog of 130,000 matches into one
      // call overflows the stack.
      for (const hit of await candidateHits(opts, mode, input)) {
        hits.push(hit);
      }

      return new Set<string>();
    },
  });
  return { hits, failed: blocks.filter((block) => block.status === "failed") };
}

/**
 * The place of `hit` in `kept`, which is in order: before the first hit that
 * sorts after it, so it follows the hits it ties with. A binary search finds
 * it.
 */
function placeOf(kept: readonly SearchHit[], hit: SearchHit): number {
  let low = 0;
  let high = kept.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    const probe = kept.at(middle);
    if (probe !== undefined && compareSearchHits(probe, hit) <= 0) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }

  return low;
}

/**
 * SRCH-09 / SPD-02: the first `limit` hits, as a stable sort of every hit and
 * a cut would give them. The name step of the comparison is costly, and a
 * broad term matches thousands of plugins. A limit that cuts nothing sorts
 * every hit. Otherwise the search keeps only the best `limit` in order: a hit
 * that does not sort before the last one kept costs one comparison, and any
 * other hit finds its place by binary search, so the cost never grows with
 * the square of the limit.
 */
function firstHits(hits: readonly SearchHit[], limit: number): readonly SearchHit[] {
  if (limit >= hits.length) {
    return [...hits].sort(compareSearchHits);
  }

  const kept: SearchHit[] = [];
  for (const hit of hits) {
    const last = kept.at(-1);
    if (kept.length < limit || (last !== undefined && compareSearchHits(hit, last) < 0)) {
      kept.splice(placeOf(kept, hit), 0, hit);
      kept.splice(limit);
    }
  }

  return kept;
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

/** The key of one plugin's row, which a catalog names once (D-PS-16). */
function rowKey(scope: Scope, marketplace: string, name: string): string {
  return JSON.stringify([scope, marketplace, name]);
}

/**
 * RANK-01: one block of one row per chosen hit, in rank order, then the
 * failed catalogs in the row source's order. A hit whose row the source did
 * not compose is one `list` does not show either, so it has no row here.
 */
function searchBlocks(
  blocks: readonly SearchBlock[],
  chosen: readonly SearchHit[],
): { readonly matches: readonly SearchBlock[]; readonly failed: readonly SearchBlock[] } {
  const rows = new Map<string, SearchRow>();
  for (const block of blocks) {
    for (const row of block.plugins) {
      rows.set(rowKey(pluginScopeOrFallback(row, block.scope), block.name, row.name), row);
    }
  }

  const matches = [...chosen].sort(compareSearchHits).flatMap((hit) => {
    const row = rows.get(rowKey(hit.scope, hit.marketplace, hit.name));
    return row === undefined ? [] : [{ name: hit.marketplace, scope: hit.scope, plugins: [row] }];
  });
  return { matches, failed: blocks.filter((block) => block.status === "failed") };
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
 * SRCH-09: the matches left out, out of `total`. No row shown leaves nothing
 * to cut. A catalog that changes between the passes can compose fewer of the
 * chosen rows: the tally then counts the rows shown and the matches never
 * chosen, and the count left out is never negative.
 */
function omittedCount(total: number, shown: number, limit: number): number {
  return shown === 0 ? 0 : Math.max(0, total - limit);
}

/**
 * The search over `loadRows`, `list`'s row source. A rejection of it, such as a
 * `state.json` that does not parse, propagates to the command's error report and
 * is never shown as an empty search (SRCH-08).
 *
 * SRCH-09: when it can cut before it composes, the second pass composes the
 * rows of the first `limit` hits, and the hits it did not choose are the rows
 * left out. A catalog that changed between the passes can compose fewer; the
 * search shows the rows it has. Otherwise it composes every hit and counts the
 * rows that the row source's filters keep (SRCH-10).
 */
export function createSearchPlugins(
  loadRows: typeof loadPluginListPayload = loadPluginListPayload,
): (opts: SearchPluginsOptions) => Promise<void> {
  return async (opts) => {
    const mode = searchModeOf(opts.filters);
    const base: RowSourceOptions = {
      ctx: opts.ctx,
      cwd: opts.cwd,
      ...(opts.scope !== undefined && { scope: opts.scope }),
      mcpImplementation: opts.run.softDeps.mcpImplementation,
      completionCache: opts.completionCache,
      ...opts.filters,
    };
    const first = await rankAllCandidates(loadRows, opts, mode, base);
    const chosen = mode.cutBeforeCompose ? firstHits(first.hits, opts.limit) : first.hits;
    if (chosen.length === 0) {
      notifySearch(opts, [], first.failed, 0);
      return;
    }

    const names = chosenNames(chosen);
    const blocks = await loadRows({
      ...base,
      select: ({ pluginScope, mpName }) =>
        Promise.resolve(names.get(selectionKey(pluginScope, mpName)) ?? new Set()),
    });
    const { matches, failed } = searchBlocks(blocks, chosen);
    const shown = matches.slice(0, opts.limit);
    const total = mode.cutBeforeCompose ? first.hits.length : matches.length;
    notifySearch(opts, shown, failed, omittedCount(total, shown.length, opts.limit));
  };
}
