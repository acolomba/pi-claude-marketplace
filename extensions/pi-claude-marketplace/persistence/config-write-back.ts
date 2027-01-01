// persistence/config-write-back.ts
//
// WB-01 / WB-02 / WB-03 / WB-04.
//
// Single sanctioned config-write-back module. All mutating-command
// write-backs route through these helpers; each helper wraps `saveConfig`
// (the SOLE sanctioned writer per SPLIT-02) with entry-level patch semantics
// that preserve unknown forward-compat keys (D-09 lenient schema) and
// delegate to the caller for `targetConfigPath` selection (--local
// discipline lives at the orchestrator boundary, not here).
//
// Structural guard: this file MUST NOT import `config-merge.ts`,
// `mergeScopeConfigs`, or `loadMergedScopeConfig`. The write-back patcher
// operates on a PHYSICAL `ScopeConfig` (the result of `loadConfig`), NEVER
// on a merged view -- serializing a merged view back to disk would copy
// `claude-plugins.local.json` entries into `claude-plugins.json` and
// silently clobber the per-machine override. The architecture test at
// `test/architecture/config-state-consistency.test.ts` is the round-trip
// integrity gate.
//
// Cascade-delete contract: `deleteMarketplaceConfigEntryWithCascade`
// removes the marketplace entry AND every plugin entry whose key ends in
// `@<marketplace>`. The state-side cascade (`cascadeUnstagePlugin`) is the
// runtime mirror; this helper keeps the config-side cascade in ONE place so
// `marketplace remove` callers cannot forget the plugin sweep -- which would
// otherwise surface as a perpetual `<marketplace not declared>` source
// mismatch on the next `/claude:plugin pending` listing.
//
// schemaVersion is pinned to `1` on every write (D-v1.12-51-11): the literal floor
// for the schemaVersion-1 config family. Future schema versions land in a
// successor file, not by bumping this literal.

import { changedStore, type EntryChange } from "../domain/option-stores.ts";
import { ownValue } from "../shared/own-key.ts";

import {
  saveConfig,
  type MarketplaceConfigEntry,
  type PluginConfigEntry,
  type ScopeConfig,
} from "./config-io.ts";

import type { OptionOwner, OptionValue } from "../domain/option-values.ts";

/**
 * Write a marketplace entry by entry-level patch. The `patch` is spread into
 * the existing entry, so unknown forward-compat keys are preserved (D-09 /
 * round-trip integrity per WB-01 SC#4).
 *
 * Source-field contract (reconcile planner / `samePlannedSource`):
 * the caller MUST pass `source` verbatim from the user-typed `rawSource` on
 * the add path; on autoupdate / passthrough paths the existing entry MUST
 * already carry `source`.
 */
export async function writeMarketplaceConfigEntry(
  current: ScopeConfig,
  targetConfigPath: string,
  scopeRoot: string,
  marketplace: string,
  patch: Partial<MarketplaceConfigEntry>,
): Promise<void> {
  const existing = ownValue(current.marketplaces, marketplace) ?? {};
  // S10 (PR #51): the cast is needed because `existing` may be `{}` (no prior
  // entry) and `patch` is a `Partial`, so the spread's inferred type does NOT
  // guarantee the required `source` field. The runtime backstop is
  // `saveConfig`'s `CONFIG_VALIDATOR.Check(config)` at the single sanctioned
  // writer (persistence/config-io.ts::saveConfig): a missing `source` is
  // caught and the write is refused loudly before any bytes hit disk. Callers
  // are responsible for shaping the patch so the merge has a `source`; this
  // cast trusts that contract with the saveConfig schema gate as the safety
  // net.
  const merged = patchedMarketplace(existing, patch);
  const patched: ScopeConfig = {
    ...current,
    schemaVersion: 1,
    marketplaces: { ...current.marketplaces, [marketplace]: merged },
  };
  await saveConfig(targetConfigPath, patched, scopeRoot);
}

/**
 * Delete a marketplace entry AND cascade-delete every plugin entry whose
 * key ends in `@<marketplace>`. Mirrors the state-side cascade so reconcile
 * remains a no-op after `marketplace remove`.
 */
export async function deleteMarketplaceConfigEntryWithCascade(
  current: ScopeConfig,
  targetConfigPath: string,
  scopeRoot: string,
  marketplace: string,
): Promise<void> {
  const marketplaceEntries = Object.entries(current.marketplaces ?? {}).filter(
    ([name]) => name !== marketplace,
  );
  const marketplaces = Object.fromEntries(marketplaceEntries);

  const suffix = `@${marketplace}`;
  const pluginEntries: Array<[string, PluginConfigEntry]> = [];
  for (const [key, entry] of Object.entries(current.plugins ?? {})) {
    if (!key.endsWith(suffix)) {
      pluginEntries.push([key, entry]);
    }
  }

  const plugins = Object.fromEntries(pluginEntries);

  const patched: ScopeConfig = {
    ...current,
    schemaVersion: 1,
    marketplaces,
    plugins,
  };
  await saveConfig(targetConfigPath, patched, scopeRoot);
}

/**
 * Write a plugin entry by entry-level patch. Key is the flat `${plugin}@${marketplace}`
 * form (D-01); unknown forward-compat keys on the existing entry are
 * preserved (D-09).
 */
export async function writePluginConfigEntry(
  current: ScopeConfig,
  targetConfigPath: string,
  scopeRoot: string,
  plugin: string,
  marketplace: string,
  patch: Partial<PluginConfigEntry>,
): Promise<void> {
  const key = `${plugin}@${marketplace}`;
  const existing = ownValue(current.plugins, key) ?? {};
  const merged: PluginConfigEntry = { ...existing, ...patch };
  const patched: ScopeConfig = {
    ...current,
    schemaVersion: 1,
    plugins: { ...current.plugins, [key]: merged },
  };
  await saveConfig(targetConfigPath, patched, scopeRoot);
}

/**
 * D-PO1-01 / D-PO4-02: sets the option values of `set` for one plugin and takes
 * the keys of `remove` out, in one write. Everything else in the config stays.
 * The entry goes by the plugin and the source of its marketplace (D-PO-06), and
 * `domain/option-stores.ts` changes it. A level that is no object throws, and
 * nothing is written.
 */
export async function writePluginOptions(
  current: ScopeConfig,
  targetConfigPath: string,
  scopeRoot: string,
  owner: OptionOwner,
  change: EntryChange<OptionValue>,
): Promise<void> {
  const patched = { ...current, schemaVersion: 1 };
  await saveConfig(
    targetConfigPath,
    changedStore(patched, "claude-plugins.json", owner, change),
    scopeRoot,
  );
}

/**
 * Sets or removes the top-level `autoapply` key. Inherit leaves the file
 * untouched if it has no setting.
 */
export async function writeAutoapplyConfig(
  current: ScopeConfig,
  targetConfigPath: string,
  scopeRoot: string,
  autoapply: boolean | "inherit",
): Promise<void> {
  if (autoapply === "inherit") {
    if (Object.hasOwn(current, "autoapply")) {
      const patched = { ...current };
      delete patched.autoapply;
      await saveConfig(targetConfigPath, patched, scopeRoot);
    }

    return;
  }

  await saveConfig(targetConfigPath, { ...current, schemaVersion: 1, autoapply }, scopeRoot);
}

/**
 * Delete one plugin entry. Preserves all other plugin entries and the
 * marketplaces map untouched.
 */
export async function deletePluginConfigEntry(
  current: ScopeConfig,
  targetConfigPath: string,
  scopeRoot: string,
  plugin: string,
  marketplace: string,
): Promise<void> {
  await deletePluginConfigEntries(current, targetConfigPath, scopeRoot, [
    `${plugin}@${marketplace}`,
  ]);
}

/**
 * Delete the listed `plugin@marketplace` keys in one write. Every other plugin
 * entry, the marketplaces map, and unknown forward-compat fields stay. Returns
 * the exact bytes written, so a caller can tell its own write from a later
 * edit (NFR-3).
 */
export async function deletePluginConfigEntries(
  current: ScopeConfig,
  targetConfigPath: string,
  scopeRoot: string,
  keys: readonly string[],
): Promise<Buffer> {
  const plugins = { ...current.plugins };
  for (const key of keys) {
    // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- plugins is a dynamic-key Record<string, ...>.
    delete plugins[key];
  }

  const patched: ScopeConfig = {
    ...current,
    schemaVersion: 1,
    plugins,
  };
  return saveConfig(targetConfigPath, patched, scopeRoot);
}

/**
 * Multi-entry batched patch shape consumed by `writeBatchedConfigEntries`.
 * Both fields are optional records; an entry's patch is spread over the
 * existing entry's value (preserving D-09 unknown keys).
 */
export interface BatchedConfigPatch {
  readonly marketplaces?: Record<string, Partial<MarketplaceConfigEntry>>;
  readonly plugins?: Record<string, Partial<PluginConfigEntry>>;
}

/**
 * WB-03 batched multi-entry patch: read once (caller's responsibility),
 * apply N marketplace + N plugin patches in memory, save ONCE. Used by
 * `import` to record many entries under a single scope lock + a single
 * atomic write -- never N separate saveConfig calls per entry.
 *
 * Structural single-write guarantee: this function contains exactly ONE
 * `await saveConfig(...)` call. Test coverage at
 * `test/persistence/config-write-back.test.ts` exercises both the unknown
 * forward-compat key preservation property AND the all-N-patches-applied
 * post-condition.
 */
export async function writeBatchedConfigEntries(
  current: ScopeConfig,
  targetConfigPath: string,
  scopeRoot: string,
  batch: BatchedConfigPatch,
): Promise<void> {
  const marketplaceEntries = new Map(Object.entries(current.marketplaces ?? {}));
  for (const [name, patch] of Object.entries(batch.marketplaces ?? {})) {
    const existing = marketplaceEntries.get(name) ?? {};
    marketplaceEntries.set(name, patchedMarketplace(existing, patch));
  }

  const marketplaces = Object.fromEntries(marketplaceEntries);

  const pluginEntries = new Map(Object.entries(current.plugins ?? {}));
  for (const [key, patch] of Object.entries(batch.plugins ?? {})) {
    pluginEntries.set(key, { ...pluginEntries.get(key), ...patch });
  }

  const plugins = Object.fromEntries(pluginEntries);

  const patched: ScopeConfig = {
    ...current,
    schemaVersion: 1,
    marketplaces,
    plugins,
  };
  await saveConfig(targetConfigPath, patched, scopeRoot);
}

/** D-CPL5-09: a missing destination removes only the old declaration. */
export interface PluginKeyChange {
  readonly from: string;
  readonly to?: string;
}

/** Preserve order, including the position and value of an existing destination. */
export function withPluginKeyChanges(
  config: ScopeConfig,
  changes: readonly PluginKeyChange[],
): ScopeConfig {
  const original = config.plugins ?? {};
  const bySource = new Map(changes.map((change) => [change.from, change]));
  const plugins = new Map<string, PluginConfigEntry>();
  for (const [key, entry] of Object.entries(original)) {
    const change = bySource.get(key);
    if (!change) {
      plugins.set(key, entry);
    } else if (
      change.to !== undefined &&
      !Object.hasOwn(original, change.to) &&
      !plugins.has(change.to)
    ) {
      plugins.set(change.to, entry);
    }
  }

  return { ...config, plugins: Object.fromEntries(plugins) };
}

/** Save every accepted catalog change in this layer together. */
export async function renamePluginConfigEntries(
  current: ScopeConfig,
  targetConfigPath: string,
  scopeRoot: string,
  changes: readonly PluginKeyChange[],
): Promise<void> {
  await saveConfig(
    targetConfigPath,
    { ...withPluginKeyChanges(current, changes), schemaVersion: 1 },
    scopeRoot,
  );
}

/** A replacement source never inherits the previous catalog's helper or checkout. */
function patchedMarketplace(
  existing: Partial<MarketplaceConfigEntry>,
  patch: Partial<MarketplaceConfigEntry>,
): MarketplaceConfigEntry {
  const merged = { ...existing, ...patch };
  if (patch.source !== undefined && patch.options === undefined) {
    delete merged.options;
  }

  // saveConfig validates the combined document before writing.
  return merged as MarketplaceConfigEntry;
}
