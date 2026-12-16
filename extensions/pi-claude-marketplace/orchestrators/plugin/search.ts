// `/claude:plugin search`: one ranked list of the plugins whose name, display
// name, description, or marketplace name holds every term (SRCH-02 to
// SRCH-05, SMF-01, SMF-02, RANK-01), cut to a limit (SRCH-09).
//
// The search builds no row of its own. It asks `list`'s row source for the
// rows of the plugins it selects, so every row equals the row `list` shows for
// the same plugin and scope (SROW-02), and the failed catalogs are exactly
// `list`'s. It asks twice. The first pass ranks every candidate of each
// catalog itself (D-PS-10) and composes no row. The second composes the rows
// of the chosen hits: only the rows shown when the filters do not depend on
// plugin files, else every match (SRCH-09, SRCH-10). Each composed row is
// ranked again by its own name and description, the display names recorded
// under its key, and its marketplace name.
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

/** SMF-01: the display names of the candidates of each key (`displayNameKey`). */
type DisplayNames = Map<string, Set<string>>;

/** SMF-01: the key of a candidate's display names. */
function displayNameKey(
  scope: Scope,
  mpName: string,
  name: string,
  description: string | undefined,
): string {
  return JSON.stringify([scope, mpName, name, description]);
}

/**
 * SMF-01: records the display name of each candidate of one call that has
 * one. A composed row carries no display name, so the search finds a row's
 * display names by its scope, marketplace, name, and description. Two catalog
 * entries that share all four share their display names.
 */
function recordDisplayNames(displayNames: DisplayNames, input: SelectInput): void {
  for (const candidate of input.candidates) {
    if (candidate.displayName !== undefined) {
      const key = displayNameKey(
        input.pluginScope,
        input.mpName,
        candidate.name,
        candidate.description,
      );
      displayNames.set(key, (displayNames.get(key) ?? new Set()).add(candidate.displayName));
    }
  }
}

/** The hit of one plugin, or undefined when it does not match. */
type HitOf = (
  plugin: { readonly name: string; readonly description?: string | undefined },
  marketplace: string,
  scope: Scope,
) => SearchHit | undefined;

/**
 * SRCH-02 / SMF-01: ranks a plugin with each display name recorded under its
 * key and takes the best hit. Both passes rank this way, so two entries that
 * share a key match, and rank, alike. Each key is ranked once, so a catalog
 * that repeats one entry does not cost the square of its length.
 */
function hitOfEachKey(terms: readonly string[], displayNames: DisplayNames): HitOf {
  const hits = new Map<string, SearchHit | undefined>();
  return ({ name, description }, marketplace, scope) => {
    const key = displayNameKey(scope, marketplace, name, description);
    if (!hits.has(key)) {
      const [best] = [...(displayNames.get(key) ?? [undefined])]
        .flatMap((displayName) => {
          const rank = rankMatch(terms, { name, displayName, description, marketplace });
          return rank === undefined ? [] : [{ name, marketplace, scope, rank }];
        })
        .sort(compareSearchHits);
      hits.set(key, best);
    }

    return hits.get(key);
  };
}

/**
 * SRCH-02 / SRCH-05: the hits among one call's candidates, the installed ones
 * first. An installed candidate with no catalog entry matches by its name and
 * its marketplace name (D-PS-11).
 */
function candidateHits(
  opts: SearchPluginsOptions,
  mode: SearchMode,
  input: SelectInput,
  hitOf: HitOf,
): readonly SearchHit[] {
  if (opts.scope !== undefined && opts.scope !== input.pluginScope) {
    return [];
  }

  const ranked = [
    ...(mode.rankInstalled ? input.candidates.filter((candidate) => candidate.installed) : []),
    ...(mode.rankNotInstalled ? input.candidates.filter((candidate) => !candidate.installed) : []),
  ];
  return ranked.flatMap((candidate) => {
    const hit = hitOf(candidate, input.mpName, input.pluginScope);
    return hit === undefined ? [] : [hit];
  });
}

/**
 * The first pass: every hit of every call, and no row composed. It ranks once
 * the row source has named every candidate, so each hit sees every display
 * name recorded under its key.
 */
async function rankAllCandidates(
  loadRows: typeof loadPluginListPayload,
  opts: SearchPluginsOptions,
  mode: SearchMode,
  base: RowSourceOptions,
): Promise<{ readonly hits: readonly SearchHit[]; readonly failed: readonly SearchBlock[] }> {
  const calls: SelectInput[] = [];
  const displayNames: DisplayNames = new Map();
  const blocks = await loadRows({
    ...base,
    select: (input) => {
      recordDisplayNames(displayNames, input);
      calls.push(input);
      return Promise.resolve(new Set());
    },
  });
  const hitOf = hitOfEachKey(opts.terms, displayNames);
  const hits: SearchHit[] = [];
  for (const input of calls) {
    // One push per hit: spreading a catalog of 130,000 matches into one
    // call overflows the stack.
    for (const hit of candidateHits(opts, mode, input, hitOf)) {
      hits.push(hit);
    }
  }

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

/**
 * SRCH-02 / RANK-01: the composed rows that match, each ranked by its own name
 * and description, the display names recorded under its scope, marketplace,
 * name, and description (SMF-01), and its marketplace name (SMF-02). A row
 * carries the description of its catalog entry, so two entries with one name
 * and two descriptions are checked and ranked apart; a row with no catalog
 * entry matches by its name and its marketplace name (SRCH-05, D-PS-11).
 */
function rankedRows(
  block: SearchBlock,
  hitOf: HitOf,
): { readonly hit: SearchHit; readonly row: SearchRow }[] {
  return block.plugins.flatMap((row) => {
    const scope = pluginScopeOrFallback(row, block.scope);
    const hit = hitOf(row, block.name, scope);
    return hit === undefined ? [] : [{ hit, row }];
  });
}

/**
 * RANK-01: one block of one row per matching row, in rank order, then the
 * failed catalogs in the row source's order. A match whose row the source did
 * not compose is one `list` does not show either, so it has no row here.
 */
function searchBlocks(
  blocks: readonly SearchBlock[],
  hitOf: HitOf,
): { readonly matches: readonly SearchBlock[]; readonly failed: readonly SearchBlock[] } {
  const failed = blocks.filter((block) => block.status === "failed");
  const matches = blocks
    .filter((block) => block.status !== "failed")
    .flatMap((block) => rankedRows(block, hitOf))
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
 * SRCH-09: the matches left out, out of `total`. No row shown leaves nothing
 * to cut. A catalog that changes between the passes can compose fewer of the
 * chosen rows: the tally then counts the rows shown and the matches never
 * chosen, and the count left out is never negative.
 */
function omittedCount(total: number, shown: number, limit: number): number {
  return shown === 0 ? 0 : Math.max(0, total - limit);
}

/**
 * The search over `loadRows`, `list`'s row source. A
 * rejection of it, such as a `state.json` that does not parse, propagates to
 * the command's error report and is never shown as an empty search (SRCH-08).
 *
 * SRCH-09: when it can cut before it composes, the second pass composes the
 * rows of the first `limit` hits, and the hits it did not choose are the rows
 * left out. A catalog that changed between the passes can compose fewer; the
 * search shows the rows it has. Otherwise it composes every hit and counts the
 * rows that the row source's filters keep (SRCH-10).
 *
 * SMF-01: each pass records the display names of every candidate, and ranks
 * each candidate and each composed row with every display name recorded under
 * its scope, marketplace, name, and description. So the count and the cut
 * agree with the rows shown.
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
      ...(opts.filters ?? {}),
    };
    const first = await rankAllCandidates(loadRows, opts, mode, base);
    const chosen = mode.cutBeforeCompose ? firstHits(first.hits, opts.limit) : first.hits;
    if (chosen.length === 0) {
      notifySearch(opts, [], first.failed, 0);
      return;
    }

    const names = chosenNames(chosen);
    const displayNames: DisplayNames = new Map();
    const blocks = await loadRows({
      ...base,
      select: (input) => {
        recordDisplayNames(displayNames, input);
        return Promise.resolve(
          names.get(selectionKey(input.pluginScope, input.mpName)) ?? new Set(),
        );
      },
    });
    const { matches, failed } = searchBlocks(blocks, hitOfEachKey(opts.terms, displayNames));
    const shown = matches.slice(0, opts.limit);
    const total = mode.cutBeforeCompose ? first.hits.length : matches.length;
    notifySearch(opts, shown, failed, omittedCount(total, shown.length, opts.limit));
  };
}
