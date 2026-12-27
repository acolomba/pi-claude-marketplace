// orchestrators/edge-deps.ts
//
// D-04: registration-glue helper that constructs a
// `LocationsResolver` (both the resolver surface and the state-record
// shape it returns are declared HERE; edge/completions/data.ts
// republishes the resolver under that spelling) from the
// persistence/state-io + persistence/locations +
// plugin/candidate-facts surfaces. This file lives in `orchestrators/` so that
// `edge/register.ts` (which legally imports from `orchestrators/`) can
// reach the underlying modules without violating BLOCK C's
// edge/ -> persistence/ restriction (edge/ -> domain/ has been allowed
// directly (D-21-02); the catalog read still routes
// through here because it's paired with the persistence/ read in the same
// resolver interface).
//
// Architectural seam:
//   - shared/completion-cache.ts: keeps the plugin facts
//     (shared/ MUST NOT import persistence/).
//   - edge/completions/data.ts: republishes `LocationsResolverLike` below
//     as `LocationsResolver` (edge/ MUST NOT import persistence/, and the
//     republish is type-only, so it does not).
//   - orchestrators/edge-deps.ts: IMPLEMENTS the resolver over loadState and
//     readCatalogFacts, the reader of the facts that `list` and `search` use
//     (SCACHE-01). It classifies no plugin files of its own.
//   - edge/register.ts: calls makeLocationsResolver and threads the
//     resolver into getArgumentCompletions; the slash-command surface
//     itself stays inside edge/.
//
// Error contracts:
//   - loadStateForScope and configurableOptions: throw state-load errors
//     verbatim. The completion data leaves a scope that throws out of the
//     completions (TC-9, amended by NFR-2: a completion lookup that rejects
//     ends the Pi process).
//   - pluginRows: never rejects. Any failure gives no rows for that one
//     marketplace and one debug-log line (TC-8, NFR-2), and nothing keeps the
//     failure, so the next lookup reads again (SCACHE-05).

import { lookupDeclaredPlugin } from "../domain/manifest-lookup.ts";
import { parseUserConfig, resolveOptions, unsavableOptionsOf } from "../domain/user-config.ts";
import { locationsFor } from "../persistence/locations.ts";
import { scopeRootsRelation } from "../persistence/scope-roots.ts";
import { loadState } from "../persistence/state-io.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { errorMessage } from "../shared/errors.ts";
import { ownValue, setOwn } from "../shared/own-key.ts";

import { readCatalogFacts } from "./plugin/candidate-facts.ts";
import { classifyInstalledForImplementation } from "./plugin/list-installed-row.ts";
import { classifyPluginFact } from "./plugin/plugin-state-classifier.ts";

import type { MarketplaceManifest } from "../domain/manifest.ts";
import type { ActiveMcpImplementation } from "../domain/mcp-implementation.ts";
import type { PluginInstallRecord } from "../persistence/state-io.ts";
import type { CompletionCache } from "../shared/completion-cache.ts";
import type { Scope } from "../shared/types.ts";
import type {
  ComposeInstalledListRowOptions,
  InstalledRecordView,
} from "./plugin/list-installed-row.ts";

// ---------------------------------------------------------------------------
// The completions-resolver seam. BLOCK C forbids orchestrators/ from
// importing edge/, so whatever the two sides share has to be declared
// here and named from the edge side, never the reverse.
//
// Both shapes are declared here exactly once.
// `MarketplaceStateRecordLike` is the state-record shape and
// `LocationsResolverLike` is the resolver surface;
// edge/completions/data.ts imports the resolver type-only and republishes
// it as `LocationsResolver`, and every other consumer -- production and
// test alike -- names these declarations. Neither shape can drift, because
// there is no second declaration of either to drift from.
//
// Do not add an edge-side mirror of either one. A mirror is compared
// structurally, so a single-field rename on one side still compiles (the
// same optional-field silent-omission class this repo has hit before).
// ---------------------------------------------------------------------------

/**
 * Minimal shape the completion reads need from a state record: the installed
 * plugin names, and nothing else. The full state record lives in
 * persistence; the completion consumers in edge/ and their tests name this
 * declaration directly.
 */
export interface MarketplaceStateRecordLike {
  readonly plugins?: Record<string, unknown>;
}

/** One plugin of a marketplace, with the state that completion filters by. */
export interface PluginIndexRow {
  readonly name: string;
  // LIST-02 / D-67-02: the finer states let completion offer the `--partial`
  // candidate sets without a second classifier.
  readonly status:
    | "installed"
    | "upgradable"
    | "partially-installed"
    | "partially-installed-upgradable"
    | "partially-upgradable"
    | "available"
    | "partially-available"
    | "unavailable"
    | "remote";
}

/**
 * Injection surface that lets edge/completions reach into persistence/state
 * and the catalogs WITHOUT importing them (D-v1.0-01-11 / ESLint BLOCK C keeps
 * edge/ from importing persistence/). Constructed by `makeLocationsResolver`
 * below and threaded through getArgumentCompletions by edge/register.ts,
 * which reaches it through the `LocationsResolver` republish in
 * edge/completions/data.ts.
 */
export interface LocationsResolverLike {
  /**
   * Loads state.json for a scope. Rejects when it does not load, and the
   * completion data then leaves that scope out (TC-9, amended by NFR-2).
   */
  loadStateForScope(scope: Scope): Promise<{
    marketplaces: Record<string, MarketplaceStateRecordLike>;
  }>;
  /**
   * Returns the plugins of one marketplace as `list` classifies them now: the
   * install records first, then the other catalog entries. Never rejects: a
   * marketplace that cannot be read has no rows (TC-8, NFR-2).
   */
  pluginRows(
    scope: Scope,
    marketplace: string,
    completionCache: CompletionCache,
  ): Promise<readonly PluginIndexRow[]>;
  /**
   * D-PO3-07: maps each installed plugin that declares options, as
   * `<plugin>@<marketplace>`, to its option keys. Rejects as
   * `loadStateForScope` does.
   */
  configurableOptions(scope: Scope): Promise<ReadonlyMap<string, ConfigurableKeys>>;
}

/**
 * The option keys of one install record in the order of the declaration, each
 * with whether `configure` can save it for this record. A key that it cannot
 * save stays in the map, because `configure` checks a pair against the records
 * of both scopes.
 */
export type ConfigurableKeys = ReadonlyMap<string, boolean>;

/**
 * The option keys of one record, or `undefined` when the record declares no
 * options or its options do not parse (D-PG10-25). The saved values play no
 * part, so completion never reads one (D-PO1-09).
 */
function configurableKeysOf(
  record: Pick<PluginInstallRecord, "userConfig">,
): ConfigurableKeys | undefined {
  const declared = parseUserConfig(record.userConfig ?? {});
  if (declared.kind === "malformed") {
    return undefined;
  }

  const keys = Object.keys(declared.schema);
  if (keys.length === 0) {
    return undefined;
  }

  const { sensitive } = unsavableOptionsOf(keys, resolveOptions(declared.schema));
  return new Map(keys.map((key) => [key, !sensitive.includes(key)]));
}

/**
 * ENBL-04: completion has no `disabled` token, so a disabled record,
 * which `list` shows as `(disabled)`, is offered as `installed`. It stays in
 * the no-`--partial` inventory set and is never an `update --partial`
 * candidate. Plain `update` completion does offer it
 * (`INSTALLED_INVENTORY_STATUSES` in `edge/completions/data.ts`). This
 * function is the one place where completion maps a disabled record, because
 * `classifyInstalledForImplementation` answers such a record before the
 * classifier runs.
 */
function completionStatus(view: InstalledRecordView): PluginIndexRow["status"] {
  return view.kind === "disabled" ? "installed" : view.status;
}

/**
 * LIST-02 / D-67-02 / D-P6-22: build the row for ONE installed plugin
 * through `classifyInstalledForImplementation`, the classification
 * `composeInstalledListRow` uses, for the resolver's implementation. The
 * manifest entry comes from `lookupDeclaredPlugin`, as `list` finds it, so
 * completion offers `update` for exactly the plugins `list` marks upgradable
 * (VER-01 / VER-02, D-PL7-09), and a disabled record reads no MCP verdict.
 */
async function classifyInstalledPluginRow(
  pluginName: string,
  manifest: MarketplaceManifest,
  marketplaceOptions: Omit<ComposeInstalledListRowOptions, "pluginName" | "lookup">,
): Promise<PluginIndexRow> {
  const view = await classifyInstalledForImplementation({
    ...marketplaceOptions,
    pluginName,
    lookup: lookupDeclaredPlugin(manifest, pluginName),
  });

  return { name: pluginName, status: completionStatus(view) };
}

/**
 * Construct a {@link LocationsResolver} closed over `cwd` and the active MCP
 * implementation. The resolver is the single seam through which
 * `edge/completions/provider.ts` reads persistence + domain surfaces without
 * crossing BLOCK C.
 *
 * Slash-command registration site: `edge/register.ts` calls
 * `makeLocationsResolver(process.cwd(), mcpImplementation)` once per
 * completion lookup, with the implementation that lookup's inventory snapshot
 * names (MSEL-01, D-P6-22), and threads the returned resolver into
 * `getArgumentCompletions`.
 *
 * ISO-01: while the scope roots are one folder, or may be, the project scope
 * is the user scope's own store, so the resolver reads it as empty. It asks
 * how the roots relate at most once, the first time it reads the project
 * scope, and a relation that throws counts as one folder.
 */
export function makeLocationsResolver(
  cwd: string,
  mcpImplementation: ActiveMcpImplementation,
  relate: typeof scopeRootsRelation = scopeRootsRelation,
): LocationsResolverLike {
  let sharedRoots: Promise<boolean> | undefined;
  const readsAsEmpty = async (scope: Scope): Promise<boolean> => {
    if (scope === "user") {
      return false;
    }

    sharedRoots ??= relate(cwd).then(
      ({ kind }) => kind !== "distinct",
      () => true,
    );
    return sharedRoots;
  };

  return {
    async loadStateForScope(scope: Scope) {
      if (await readsAsEmpty(scope)) {
        return { marketplaces: {} };
      }

      const locations = locationsFor(scope, cwd);
      const state = await loadState(locations.extensionRoot);
      // Project the persistence-level state shape into the structural
      // MarketplaceStateRecordLike the resolver contract declares. Both
      // shapes are structurally compatible -- the projection mostly
      // exists to document the contract surface explicitly.
      const projected: Record<string, MarketplaceStateRecordLike> = {};
      for (const [name, record] of Object.entries(state.marketplaces)) {
        setOwn(projected, name, { plugins: record.plugins });
      }

      return { marketplaces: projected };
    },

    async configurableOptions(scope) {
      const configurable = new Map<string, ConfigurableKeys>();
      if (await readsAsEmpty(scope)) {
        return configurable;
      }

      const state = await loadState(locationsFor(scope, cwd).extensionRoot);
      for (const [marketplace, { plugins }] of Object.entries(state.marketplaces)) {
        for (const [plugin, record] of Object.entries(plugins)) {
          const keys = configurableKeysOf(record);
          if (keys !== undefined) {
            configurable.set(`${plugin}@${marketplace}`, keys);
          }
        }
      }

      return configurable;
    },

    async pluginRows(scope, marketplace, completionCache) {
      if (await readsAsEmpty(scope)) {
        return [];
      }

      try {
        const locations = locationsFor(scope, cwd);
        const state = await loadState(locations.extensionRoot);
        const mp = ownValue(state.marketplaces, marketplace);
        if (mp === undefined) {
          return [];
        }

        // D-PS-15: a local folder goes through the cache here too, so a change
        // of a plugin's own files can stay unseen until its facts expire.
        const { manifest, factOf, save } = await readCatalogFacts({
          completionCache,
          locations,
          marketplace: mp,
          mcpImplementation,
        });
        const installedRowOptions = {
          pluginScope: scope,
          marketplaceScope: scope,
          marketplace: mp,
          cwd,
          mcpImplementation,
          factOf,
        };

        const installedNames = new Set(Object.keys(mp.plugins));
        const rows: PluginIndexRow[] = [];
        for (const pluginName of installedNames) {
          rows.push(
            // eslint-disable-next-line no-await-in-loop -- bounded by the marketplace's installed plugins, one row each
            await classifyInstalledPluginRow(pluginName, manifest, installedRowOptions),
          );
        }

        for (const entry of manifest.plugins) {
          if (installedNames.has(entry.name)) {
            continue;
          }

          // RSTA-01: `partially-available` stays apart from `unavailable`, so the
          // `--partial` candidate sets can offer it.
          // eslint-disable-next-line no-await-in-loop -- bounded by the manifest's uninstalled entries, one fact each
          rows.push({ name: entry.name, status: classifyPluginFact(await factOf(entry)) });
        }

        await save();
        return rows;
      } catch (err) {
        hookDebugLog(
          `${marketplace} in the ${scope} scope offers no plugin: ${errorMessage(err)}`,
          "completions",
        );
        return [];
      }
    },
  };
}
