// edge/completions/data.ts
//
// Cache-backed completion data accessors + pure helpers. Two
// responsibilities:
//
//   1. Pure helpers:
//      `buildItem`, `splitCompletionInput`, `extractPositionals`,
//      `getScopeCompletions`, `getMarketplaceCompletions`.
//
//   2. Cache-backed read-through helpers:
//      `getMarketplaceNamesAcrossScopes`, `getPluginToMarketplacesMap`,
//      `getPluginRefCompletions` (status-aware per D-03 corollary).
//
// Architecture seam: data.ts MUST NOT import from `persistence/` (ESLint
// BLOCK C: edge/ -> persistence/ forbidden). The `LocationsResolver`
// injection surface is the indirection, and it is declared once in
// `orchestrators/edge-deps.ts` and republished below under the spelling
// this module's consumers read (the import is type-only, so edge/ gains no
// runtime dependency). `register.ts` constructs the resolver from
// `persistence/locations.ts` + `persistence/state-io.ts` +
// `domain/manifest.ts` and threads it through `getArgumentCompletions`.
// Tests construct mock resolvers inline.
//
// Status filtering per (mode, --partial) -- LIST-02 / D-67-02:
//   - install,  no partial -> keep only `available` (exclude plugins already
//                             installed in the target scope).
//   - install,  partial    -> admit `available` + `partially-available` (the
//                             partially-available candidates; `unavailable`
//                             excluded -- FORCE-05).
//   - update,   no partial -> keep the full installed inventory
//                             (`installed` | `upgradable` | `partially-installed` |
//                             `partially-upgradable`).
//   - update,   partial    -> narrow to `upgradable` + `partially-upgradable` (the
//                             partial-upgrade candidates).
//   - uninstall/reinstall/enable/disable -> keep the full installed inventory
//                             (these never carry `--partial`).
//   - info      -> union of every plugin row across BOTH scopes, NO
//                  install-state exclusion. The info surface accepts any
//                  known plugin.

import { ManifestSoftFailError } from "../../shared/completion-cache.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { ownValue } from "../../shared/own-key.ts";
import { SCOPES } from "../../shared/types.ts";

import type {
  LocationsResolverLike,
  MarketplaceStateRecordLike,
} from "../../orchestrators/edge-deps.ts";
import type { CompletionCache, PluginIndexRow } from "../../shared/completion-cache.ts";
import type { Scope } from "../../shared/types.ts";
import type { AutocompleteItem } from "@earendil-works/pi-tui";

/**
 * D-67-02 / LIST-02: the installed-inventory cache statuses. A plugin present
 * in state derives one of these finer statuses; the no-`--partial`
 * installed-modes completion candidate set spans the whole group so it
 * covers every installed plugin, regardless of which finer status it holds.
 */
const INSTALLED_INVENTORY_STATUSES: ReadonlySet<PluginIndexRow["status"]> = new Set([
  "installed",
  "upgradable",
  "partially-installed",
  "partially-installed-upgradable",
  "partially-upgradable",
]);

/**
 * D-67-02 / LIST-02: without `--partial`, install offers `available` plugins.
 * RSTA-01 / D-80-05: it ALSO offers `remote` plugins -- install performs the
 * fetch, so a not-yet-fetched git-source plugin is a valid install target.
 */
const INSTALL_STATUSES: ReadonlySet<PluginIndexRow["status"]> = new Set(["available", "remote"]);

/**
 * D-67-02 / LIST-02: with `--partial`, install offers the partial-install
 * candidates -- plugins not yet installed that resolve `available` or
 * `partially-available`. `unavailable` stays excluded (FORCE-05).
 */
const PARTIAL_INSTALL_STATUSES: ReadonlySet<PluginIndexRow["status"]> = new Set([
  "available",
  "partially-available",
]);

/**
 * D-67-02 / LIST-02: with `--partial`, update offers the partial-upgrade
 * candidates -- installed plugins whose newest candidate would re-resolve to a
 * meaningful change. This spans `upgradable` (clean -> newer clean),
 * `partially-upgradable` (clean -> newer degrades), and -- WR-02 / FSTAT-03 --
 * `partially-installed-upgradable` (a partially-installed row with a newer,
 * NON-unavailable candidate, where `update --partial` either promotes it back to
 * `installed` or re-applies the partial install). Plain `installed` /
 * `partially-installed` are excluded (no newer candidate -- nothing to upgrade; a
 * same-version force re-apply is `reinstall`'s job, RINST-01).
 */
const PARTIAL_UPDATE_STATUSES: ReadonlySet<PluginIndexRow["status"]> = new Set([
  "upgradable",
  "partially-installed-upgradable",
  "partially-upgradable",
]);

/**
 * D-81-03: the fetchable git-source buckets. `fetch` warms a clone/mirror the
 * plugin does not yet have (or refreshes a mutable mirror), so it offers the
 * warm-or-warmable statuses: `remote` (unmaterialized), plus `available` /
 * `partially-available` / `unavailable` (already-warm rows that a re-fetch
 * refreshes). The completion cache cannot distinguish pinned-warm from
 * unpinned-warm, so pinned-warm is not excluded here -- it is accepted-if-typed
 * and simply no-ops at execution (D-81-03 option (a)). Installed-family rows
 * never appear (no fetchable status). Not-installed path-source rows DO appear
 * (they classify available / partially-available / unavailable, all in this
 * set); a path-source fetch no-ops as `skipped` at execution.
 */
const FETCH_STATUSES: ReadonlySet<PluginIndexRow["status"]> = new Set([
  "remote",
  "available",
  "partially-available",
  "unavailable",
]);

/** The modes `getPluginRefCompletions` accepts, one per plugin-targeting verb it serves. */
export type PluginRefCompletionMode =
  "install" | "uninstall" | "update" | "fetch" | "reinstall" | "info" | "enable" | "disable";

// ---------------------------------------------------------------------------
// LocationsResolver -- the edge/ -> persistence/ injection seam.
// ---------------------------------------------------------------------------

/**
 * Injection surface that lets edge/completions reach into persistence/state
 * + domain/manifest WITHOUT importing them (D-v1.0-01-11 / ESLint BLOCK C keeps
 * edge/ from importing persistence/). Constructed by edge/register.ts and
 * threaded through getArgumentCompletions.
 *
 * The two rebuild-callback resolvers (loadStateForScope,
 * loadManifestForMarketplace) MUST throw to signal failure -- the cache layer
 * uses ManifestSoftFailError as the soft-fail discriminator (TC-8). A
 * loadStateForScope failure leaves that scope out of the completions (TC-9 as
 * amended by NFR-2, see `scopeMarketplaces`).
 *
 * Declared once in `orchestrators/edge-deps.ts` as `LocationsResolverLike`,
 * which is what `makeLocationsResolver` returns. BLOCK C forbids
 * orchestrators/ from importing edge/, so the surviving declaration sits on
 * that side and this module republishes it under the spelling its consumers
 * read. There is no second declaration left to keep in sync.
 */
export type LocationsResolver = LocationsResolverLike;

// ---------------------------------------------------------------------------
// Pure helpers.
// ---------------------------------------------------------------------------

/**
 * Pi's autocomplete returns each suggestion's `value` as the complete
 * replacement for `argumentText` (everything after the slash command + space),
 * not just the chosen token. So a completion's value must reconstruct any
 * already-typed tokens that precede the cursor, append the chosen text, and
 * (for non-terminal completions) append a space so the next argument can be
 * typed without the user adding one.
 */
function buildItem(
  argumentTextPrefix: string,
  itemText: string,
  appendSpace: boolean,
): AutocompleteItem {
  const head = argumentTextPrefix === "" ? "" : argumentTextPrefix + " ";
  const tail = appendSpace ? " " : "";
  return { label: itemText, value: head + itemText + tail };
}

/**
 * Pi delivers everything after the slash command + space to
 * `getArgumentCompletions(prefix)`. Split that into already-finished tokens
 * and the partial token under the cursor. A trailing space means the cursor
 * sits at the start of a new (empty) token.
 */
export function splitCompletionInput(input: string): { tokens: string[]; current: string } {
  if (input === "") {
    return { tokens: [], current: "" };
  }

  const trailingSpace = /\s$/.test(input);
  const allTokens = input.split(/\s+/).filter((t) => t !== "");
  if (trailingSpace) {
    return { tokens: allTokens, current: "" };
  }

  // Non-empty input without trailing whitespace always yields at least one token.
  const [current] = allTokens.slice(-1) as [string];
  return { tokens: allTokens.slice(0, -1), current };
}

/**
 * Walk a token list and skip `--scope <value>` pairs to recover positional
 * arguments in order. Used by completion handlers to know which positional
 * the cursor is currently typing.
 */
export function extractPositionals(
  tokens: readonly string[],
  booleanFlags: readonly string[] = [],
): string[] {
  const positionals: string[] = [];
  let i = 0;
  while (i < tokens.length) {
    const t = tokens[i];
    if (t === "--scope") {
      i += 2;
      continue;
    }

    if (t !== undefined && booleanFlags.includes(t)) {
      i += 1;
      continue;
    }

    if (t !== undefined) {
      positionals.push(t);
    }

    i++;
  }

  return positionals;
}

/** Reads the `--scope` flag's value out of a token list, if present and valid. */
export function extractScope(tokens: readonly string[]): Scope | undefined {
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i] !== "--scope") {
      continue;
    }

    const value = tokens[i + 1];
    if (value === "user" || value === "project") {
      return value;
    }
  }

  return undefined;
}

/** Filters names by `currentPrefix` and emits trailing-space terminals. */
export function getMarketplaceCompletions(
  names: readonly string[],
  currentPrefix: string,
  argumentTextPrefix: string,
): AutocompleteItem[] {
  return names
    .filter((n) => n.startsWith(currentPrefix))
    .map((n) => buildItem(argumentTextPrefix, n, true));
}

// ---------------------------------------------------------------------------
// Rebuild closures (private). Wrap manifest failures in ManifestSoftFailError
// for TC-8; a state.json failure leaves its scope out (TC-9, amended).
// ---------------------------------------------------------------------------

/**
 * The marketplaces `scope` records, or none when its `state.json` does not
 * load (TC-9 as amended by NFR-2). Pi starts each completion lookup without
 * awaiting it, so a rejection is an uncaught error that ends the Pi process.
 * A scope whose state does not load, such as one of another generation
 * (GEN-02), therefore offers no completion, and the other scope still offers
 * its own. The command the user then runs reports the state.
 */
async function scopeMarketplaces(
  resolver: LocationsResolver,
  scope: Scope,
): Promise<Readonly<Record<string, MarketplaceStateRecordLike>>> {
  try {
    return (await resolver.loadStateForScope(scope)).marketplaces;
  } catch (err) {
    hookDebugLog(`${scope} scope offers no completion: ${errorMessage(err)}`, "completions");
    return {};
  }
}

async function rebuildNamesForScope(
  resolver: LocationsResolver,
  scope: Scope,
): Promise<readonly string[]> {
  return Object.keys(await scopeMarketplaces(resolver, scope));
}

async function rebuildPluginIndex(
  resolver: LocationsResolver,
  scope: Scope,
  marketplace: string,
): Promise<readonly PluginIndexRow[]> {
  try {
    return await resolver.loadManifestForMarketplace(scope, marketplace);
  } catch (err) {
    // TC-8: signal soft-fail to the cache; the resolver contract is
    // "loadManifestForMarketplace throws manifest-related errors only", so
    // any error reaching here is a manifest failure to poison-cache. Pass an
    // already-classified ManifestSoftFailError through instead of
    // re-wrapping it, so the cause chain stays one level deep.
    if (err instanceof ManifestSoftFailError) {
      throw err;
    }

    throw new ManifestSoftFailError(err);
  }
}

// ---------------------------------------------------------------------------
// Cache-backed accessors.
// ---------------------------------------------------------------------------

/**
 * Union of marketplace names visible from user + project scopes (deduped). A
 * scope whose state.json does not load adds no name (TC-9, amended).
 *
 * Marketplace-name completion reads state directly instead of trusting the
 * optimization cache. The cache has no TTL, and stale marketplace-name files
 * from an older process/version should not hide valid command targets.
 */
export async function getMarketplaceNamesAcrossScopes(
  resolver: LocationsResolver,
): Promise<readonly string[]> {
  const perScope = await Promise.all(SCOPES.map((scope) => rebuildNamesForScope(resolver, scope)));
  return Array.from(new Set(perScope.flat()));
}

interface PluginMapOptions {
  /** Install target scope, or explicit uninstall/update scope. */
  readonly targetScope?: Scope;
  /**
   * LIST-02 / D-67-02: `--partial` preceded the plugin positional. Narrows the
   * candidate set per (mode, partial). Only ever true for install/update.
   */
  readonly partial?: boolean;
}

function addMapping(result: Map<string, string[]>, plugin: string, marketplace: string): void {
  const existing = result.get(plugin) ?? [];
  if (!existing.includes(marketplace)) {
    existing.push(marketplace);
  }

  result.set(plugin, existing);
}

async function marketplaceNamesForScope(
  resolver: LocationsResolver,
  scope: Scope,
): Promise<readonly string[]> {
  return rebuildNamesForScope(resolver, scope);
}

async function sourceMarketplacesForInstall(
  resolver: LocationsResolver,
  targetScope: Scope,
): Promise<readonly { scope: Scope; marketplace: string }[]> {
  const userNames = await marketplaceNamesForScope(resolver, "user");
  if (targetScope === "user") {
    return userNames.map((marketplace) => ({ scope: "user" as const, marketplace }));
  }

  const projectNames = await marketplaceNamesForScope(resolver, "project");
  const projectSet = new Set(projectNames);
  return [
    ...projectNames.map((marketplace) => ({ scope: "project" as const, marketplace })),
    ...userNames
      .filter((marketplace) => !projectSet.has(marketplace))
      .map((marketplace) => ({ scope: "user" as const, marketplace })),
  ];
}

async function installedNamesInTarget(
  resolver: LocationsResolver,
  targetScope: Scope,
  marketplace: string,
): Promise<ReadonlySet<string>> {
  const marketplaces = await scopeMarketplaces(resolver, targetScope);
  const plugins = ownValue(marketplaces, marketplace)?.plugins ?? {};
  return new Set(Object.keys(plugins));
}

async function getInstallPluginToMarketplacesMap(
  resolver: LocationsResolver,
  completionCache: CompletionCache,
  targetScope: Scope,
  partial: boolean,
): Promise<Map<string, string[]>> {
  // LIST-02 / D-67-02: `--partial` widens the install candidate set to the
  // partially-available statuses (`available` + `partially-available`); the no-`--partial`
  // set stays `available`-only. `unavailable` is never admitted (FORCE-05).
  const allowed = partial ? PARTIAL_INSTALL_STATUSES : INSTALL_STATUSES;
  const result = new Map<string, string[]>();
  for (const source of await sourceMarketplacesForInstall(resolver, targetScope)) {
    // eslint-disable-next-line no-await-in-loop -- bounded by the source marketplaces, one state read each
    const targetInstalled = await installedNamesInTarget(resolver, targetScope, source.marketplace);
    // eslint-disable-next-line no-await-in-loop -- bounded by the source marketplaces, one path lookup each
    const cachePath = await resolver.pluginCachePath(source.scope, source.marketplace);
    // eslint-disable-next-line no-await-in-loop -- bounded by the source marketplaces, one cached index each
    const rows = await completionCache.getPluginIndex(
      cachePath,
      source.scope,
      source.marketplace,
      () => rebuildPluginIndex(resolver, source.scope, source.marketplace),
      { mcpImplementation: resolver.mcpImplementation },
    );

    for (const row of rows) {
      if (!allowed.has(row.status) || targetInstalled.has(row.name)) {
        continue;
      }

      addMapping(result, row.name, source.marketplace);
    }
  }

  return result;
}

async function getInstalledPluginToMarketplacesMap(
  _mode: Exclude<PluginRefCompletionMode, "install" | "info">,
  resolver: LocationsResolver,
  completionCache: CompletionCache,
  explicitScope: Scope | undefined,
  partial: boolean,
): Promise<Map<string, string[]>> {
  // D-67-02: the no-`--partial` installed-modes candidate set spans the full
  // installed inventory. The cache carries the finer derived states
  // (`upgradable` / `partially-installed` / `partially-upgradable`) where it once
  // flattened every state-present plugin to `installed`; admitting them all
  // keeps the no-`--partial` completion BYTE-IDENTICAL to today. With `--partial`
  // (only ever reached via `update`), narrow to the partial-upgrade candidates
  // (`upgradable` + `partially-upgradable` + `partially-installed-upgradable`) -- plain
  // `installed` / `partially-installed` have no newer candidate to upgrade to.
  const allowed = partial ? PARTIAL_UPDATE_STATUSES : INSTALLED_INVENTORY_STATUSES;
  return collectPluginToMarketplacesMap(resolver, completionCache, explicitScope, allowed);
}

/**
 * Shared scope sweep for the status-filtered candidate maps: walk every
 * marketplace in the requested scopes (both when no explicit `--scope`),
 * read each cached plugin index, and admit every row whose derived status is
 * in `allowed` into the plugin -> marketplaces map.
 */
async function collectPluginToMarketplacesMap(
  resolver: LocationsResolver,
  completionCache: CompletionCache,
  explicitScope: Scope | undefined,
  allowed: ReadonlySet<PluginIndexRow["status"]>,
): Promise<Map<string, string[]>> {
  const result = new Map<string, string[]>();
  const scopes: readonly Scope[] =
    explicitScope === undefined ? ["project", "user"] : [explicitScope];
  // fallow-ignore-next-line code-duplication -- reviewed: the two completion walks mirror the same two-scope loop on purpose; one filters rows by status and the other keeps every row
  for (const scope of scopes) {
    // eslint-disable-next-line no-await-in-loop -- at most two scopes, one marketplace list read each
    const names = await marketplaceNamesForScope(resolver, scope);
    for (const mp of names) {
      // eslint-disable-next-line no-await-in-loop -- bounded by each scope's marketplaces, one path lookup each
      const cachePath = await resolver.pluginCachePath(scope, mp);
      // eslint-disable-next-line no-await-in-loop -- bounded by each scope's marketplaces, one cached index each
      const rows = await completionCache.getPluginIndex(
        cachePath,
        scope,
        mp,
        () => rebuildPluginIndex(resolver, scope, mp),
        { mcpImplementation: resolver.mcpImplementation },
      );
      for (const row of rows) {
        if (!allowed.has(row.status)) {
          continue;
        }

        addMapping(result, row.name, mp);
      }
    }
  }

  return result;
}

/**
 * FTCH-07 / D-81-03: the fetchable candidate map. Manifest-driven (NOT the
 * installed inventory): every marketplace row whose derived status is in
 * `FETCH_STATUSES` is a fetch target, with no installed-name skip beyond that
 * status filter (installed-family statuses are already excluded by
 * `FETCH_STATUSES`, so completion never offers them; a typed installed ref
 * still executes because the orchestrator is manifest-driven). Explicit
 * `--scope` narrows the enumerated scopes; omitting it spans both.
 */
async function getFetchPluginToMarketplacesMap(
  resolver: LocationsResolver,
  completionCache: CompletionCache,
  explicitScope: Scope | undefined,
): Promise<Map<string, string[]>> {
  return collectPluginToMarketplacesMap(resolver, completionCache, explicitScope, FETCH_STATUSES);
}

/**
 * Union of every (plugin, marketplace) row across both scopes with NO
 * `row.status` filter -- `info` is a read-only detail surface that
 * accepts any known plugin. The orchestrator handles scope mismatches
 * at execution time via the `{marketplace not added}` row, so explicit scope does
 * NOT narrow the candidate set here.
 */
async function getInfoPluginToMarketplacesMap(
  resolver: LocationsResolver,
  completionCache: CompletionCache,
): Promise<Map<string, string[]>> {
  const result = new Map<string, string[]>();
  for (const scope of SCOPES) {
    // eslint-disable-next-line no-await-in-loop -- at most two scopes, one marketplace list read each
    const names = await marketplaceNamesForScope(resolver, scope);
    for (const mp of names) {
      // eslint-disable-next-line no-await-in-loop -- bounded by each scope's marketplaces, one path lookup each
      const cachePath = await resolver.pluginCachePath(scope, mp);
      // eslint-disable-next-line no-await-in-loop -- bounded by each scope's marketplaces, one cached index each
      const rows = await completionCache.getPluginIndex(
        cachePath,
        scope,
        mp,
        () => rebuildPluginIndex(resolver, scope, mp),
        { mcpImplementation: resolver.mcpImplementation },
      );
      for (const row of rows) {
        // NO status filter -- info surfaces every known plugin.
        addMapping(result, row.name, mp);
      }
    }
  }

  return result;
}

/**
 * Map plugin name -> [marketplaces] that carry the plugin under the
 * given mode's target-scope rules. Install completion is available-only;
 * reinstall flows through the installed-only path; info is the union
 * of every status across both scopes.
 */
async function getPluginToMarketplacesMap(
  mode: PluginRefCompletionMode,
  resolver: LocationsResolver,
  completionCache: CompletionCache,
  options: PluginMapOptions = {},
): Promise<Map<string, string[]>> {
  if (mode === "info") {
    return getInfoPluginToMarketplacesMap(resolver, completionCache);
  }

  if (mode === "fetch") {
    return getFetchPluginToMarketplacesMap(resolver, completionCache, options.targetScope);
  }

  if (mode === "install") {
    return getInstallPluginToMarketplacesMap(
      resolver,
      completionCache,
      options.targetScope ?? "user",
      options.partial ?? false,
    );
  }

  return getInstalledPluginToMarketplacesMap(
    mode,
    resolver,
    completionCache,
    options.targetScope,
    options.partial ?? false,
  );
}

async function getPluginHalfCompletions(
  mode: PluginRefCompletionMode,
  currentPrefix: string,
  argumentTextPrefix: string,
  resolver: LocationsResolver,
  completionCache: CompletionCache,
  options: PluginMapOptions,
): Promise<AutocompleteItem[]> {
  const map = await getPluginToMarketplacesMap(mode, resolver, completionCache, options);
  const items: AutocompleteItem[] = [];
  for (const [name, mps] of map) {
    if (!name.startsWith(currentPrefix)) {
      continue;
    }

    if (mps.length === 1 && mps[0] !== undefined) {
      items.push(buildItem(argumentTextPrefix, `${name}@${mps[0]}`, true));
      continue;
    }

    items.push(buildItem(argumentTextPrefix, `${name}@`, false));
  }

  return items;
}

async function getMarketplaceOnlyCompletions(
  mode: PluginRefCompletionMode,
  marketplacePart: string,
  argumentTextPrefix: string,
  resolver: LocationsResolver,
  completionCache: CompletionCache,
  allowMarketplaceOnly: boolean,
  options: PluginMapOptions,
): Promise<AutocompleteItem[]> {
  if (!allowMarketplaceOnly) {
    return [];
  }

  // Build the offered marketplace set from the SAME candidate map the plugin
  // half uses so `@<mp>` only lists marketplaces that carry a mode-relevant
  // plugin (update/reinstall -> installed inventory; fetch -> fetchable set).
  const map = await getPluginToMarketplacesMap(mode, resolver, completionCache, options);
  const all = Array.from(new Set(Array.from(map.values()).flat()));
  return all
    .filter((m) => m.startsWith(marketplacePart))
    .map((m) => buildItem(argumentTextPrefix, `@${m}`, true));
}

/**
 * `<plugin>@<marketplace>` token completion -- TC-6 + CMP-6..8.
 *
 *   - `currentPrefix` has no `@`: complete the plugin half. Plugins unique
 *     to one marketplace -> `name@mp` (trailing space). Plugins in multiple
 *     marketplaces -> `name@` (no trailing space, user picks marketplace).
 *
 *   - `currentPrefix` is `@…`: complete marketplace name only. Gated by
 *     `allowMarketplaceOnly` (true for `update` only -- accepts the bare
 *     `@<marketplace>` form).
 *
 *   - `currentPrefix` is `name@…`: complete only marketplaces carrying
 *     `name`.
 */
export async function getPluginRefCompletions(
  mode: PluginRefCompletionMode,
  currentPrefix: string,
  argumentTextPrefix: string,
  resolver: LocationsResolver,
  completionCache: CompletionCache,
  options: { allowMarketplaceOnly: boolean; targetScope?: Scope; partial?: boolean },
): Promise<AutocompleteItem[]> {
  const at = currentPrefix.indexOf("@");

  if (at === -1) {
    return getPluginHalfCompletions(
      mode,
      currentPrefix,
      argumentTextPrefix,
      resolver,
      completionCache,
      options,
    );
  }

  const pluginPart = currentPrefix.slice(0, at);
  const marketplacePart = currentPrefix.slice(at + 1);

  if (pluginPart === "") {
    return getMarketplaceOnlyCompletions(
      mode,
      marketplacePart,
      argumentTextPrefix,
      resolver,
      completionCache,
      options.allowMarketplaceOnly,
      options,
    );
  }

  const map = await getPluginToMarketplacesMap(mode, resolver, completionCache, options);
  const mps = map.get(pluginPart) ?? [];
  return mps
    .filter((m) => m.startsWith(marketplacePart))
    .map((m) => buildItem(argumentTextPrefix, `${pluginPart}@${m}`, true));
}
