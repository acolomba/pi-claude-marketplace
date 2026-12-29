/** @fileoverview The offline decisions shared by a marketplace removal and its preview. */
import { createHash } from "node:crypto";
import path from "node:path";

import {
  findDependents,
  pruneOrphans,
  pruneOrphansReachableFrom,
} from "../../domain/dependency-orphans.ts";
import { loadConfig } from "../../persistence/config-io.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { loadState } from "../../persistence/state-io.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { ownValue } from "../../shared/own-key.ts";
import { buildScopeDeclarationIndex, withoutDisabledHolders } from "../plugin/dependency-index.ts";
import { hasNewDependents } from "../plugin/removal-preview.ts";

import { marketplaceLayerVerdict, type MarketplaceLayerVerdict } from "./shared.ts";

import type { DeclarationIndex } from "../../domain/dependency-orphans.ts";
import type { ScopeConfig } from "../../persistence/config-io.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { ExtensionState, PluginInstallRecord } from "../../persistence/state-io.ts";
import type { Scope } from "../../shared/types.ts";
import type {
  MarketplaceStateRecord,
  ScopeDeclarationIndexResult,
} from "../plugin/dependency-index.ts";

/** A layer gate verdict that stops a standalone remove before any change. */
export type LayerGateStopVerdict = Extract<
  MarketplaceLayerVerdict,
  { kind: "refused" | "other-unreadable" }
>;

/**
 * Leaves the state lock without `tx.save()` when the layer gate stops a
 * remove, carrying the verdict to the row emitter outside the lock.
 */
export class LayerGateStop extends Error {
  readonly verdict: LayerGateStopVerdict;
  constructor(verdict: LayerGateStopVerdict) {
    super("layer-gate-stop");
    this.name = "LayerGateStop";
    this.verdict = verdict;
  }
}

/**
 * What a remove takes away. A layer remove (`layerOnly`) drops only the target
 * layer's declarations and keeps the state record; a full remove deletes the
 * record. `entries` are the plugin records to unstage.
 */
export interface ExplicitRemoval {
  readonly declarations: readonly {
    readonly layer: "Base" | "Local";
    readonly sourceKey: string | undefined;
    readonly plugins: readonly string[];
  }[];
  readonly otherPlugins?: ReadonlySet<string>;
  readonly layerOnly: boolean;
  readonly entries: readonly (readonly [string, PluginInstallRecord])[];
}

/**
 * The full remove unstages every explicit record; the dependency records under
 * the marketplace follow the retention rule in `planMarketplaceRemoval`.
 */
function fullRemovePlan(
  record: MarketplaceStateRecord,
  declarations: readonly DeclarationRemoval[] = [],
): ExplicitRemoval {
  return {
    declarations,
    layerOnly: false,
    entries: Object.entries(record.plugins).filter(([, plugin]) => !isDependencyRecord(plugin)),
  };
}

function isDependencyRecord(plugin: PluginInstallRecord): boolean {
  return plugin.provenance === "dependency";
}

type DeclarationRemoval = ExplicitRemoval["declarations"][number];

// Only a digest of the source reaches the confirmation and Messages.
function identity(source: string): string {
  return createHash("sha256").update(source).digest("hex");
}

/** Describes exactly what a fresh configuration sweep would delete. */
export function declarationsIn(
  config: ScopeConfig,
  marketplace: string,
  local: boolean,
): ExplicitRemoval["declarations"][number] {
  const entry = ownValue(config.marketplaces, marketplace);
  return {
    layer: local ? "Local" : "Base",
    sourceKey: entry && identity(entry.source),
    plugins: Object.keys(config.plugins ?? {}).filter((key) => key.endsWith("@" + marketplace)),
  };
}

/**
 * LAYER-02 / D-MF-03: a named remove changes only its target layer. It loads
 * the other layer and stops the remove, before anything is mutated, when the
 * target layer does not declare the marketplace while the other layer does, or
 * when the other layer cannot be read. An unreadable other layer may declare
 * the marketplace or any of its plugin keys, so the remove cannot tell which
 * plugins it would leave without a declaration; the `{invalid manifest}` row
 * names that file for the user to repair. Reconcile-driven removals never call
 * it (WR-09).
 *
 * LAYER-03: while the other layer declares the marketplace, the remove is a
 * layer remove. Otherwise, including a recorded marketplace no layer declares,
 * it is the full remove.
 */
async function planStandaloneRemove(args: {
  readonly target: ScopeConfig;
  readonly locations: ScopedLocations;
  readonly targetIsLocal: boolean;
  readonly record: MarketplaceStateRecord;
  readonly marketplace: string;
}): Promise<ExplicitRemoval> {
  const { locations, targetIsLocal } = args;
  const other = await loadConfig(
    targetIsLocal ? locations.baseConfigJsonPath : locations.localConfigJsonPath,
  );
  const verdict = marketplaceLayerVerdict({
    target: args.target,
    other,
    targetIsLocal,
    marketplace: args.marketplace,
  });
  if (verdict.kind === "refused") {
    throw new LayerGateStop(verdict);
  }

  if (other.status === "invalid") {
    throw new LayerGateStop({
      kind: "other-unreadable",
      otherBasename: path.basename(other.filePath),
    });
  }

  const target = declarationsIn(args.target, args.marketplace, targetIsLocal);
  if (verdict.kind !== "declared" || other.status !== "valid" || verdict.other === "silent") {
    const declarations = [target];
    if (other.status === "valid") {
      declarations.push(declarationsIn(other.config, args.marketplace, !targetIsLocal));
    }

    return fullRemovePlan(args.record, declarations);
  }

  return {
    declarations: [target],
    layerOnly: true,
    otherPlugins: new Set(Object.keys(other.config.plugins ?? {})),
    entries: layerRemovalEntries(args.record, args.target, other.config, args.marketplace),
  };
}

/**
 * LAYER-03: the explicit plugins whose `<plugin>@<marketplace>` key the target
 * layer declares and the other layer does not. A key both layers declare stays
 * installed. A dependency record follows the retention rule in
 * `cascadeDependencies`, as on the full remove, even when a file declares its
 * key.
 */
function layerRemovalEntries(
  record: MarketplaceStateRecord,
  target: ScopeConfig,
  other: ScopeConfig,
  marketplace: string,
): readonly (readonly [string, PluginInstallRecord])[] {
  return Object.entries(record.plugins).filter(([plugin, installed]) => {
    const key = `${plugin}@${marketplace}`;
    return (
      !isDependencyRecord(installed) &&
      ownValue(target.plugins, key) !== undefined &&
      ownValue(other.plugins, key) === undefined
    );
  });
}

/**
 * Leaves the state lock without `tx.save()` when the scope's declarations
 * cannot be read, carrying the index's cause line to the row emitter.
 */
export class DeclarationIndexStop extends Error {
  readonly unreadable: Error;
  readonly declarer: string;
  constructor(unreadable: Error, declarer: string) {
    super("declaration-index-stop");
    this.declarer = declarer;
    this.name = "DeclarationIndexStop";
    this.unreadable = unreadable;
  }
}

/**
 * The scope's declaration index, read offline (NFR-5) only when the remove has
 * something to decide with it: the record holds a dependency record, or a
 * layer remove uninstalls a plugin that a staying plugin may declare. A browser
 * removal also checks which surviving plugins depend on the ones that go.
 * A marketplace whose own manifest broke stays removable. D-05-05: one
 * state document, so every holder is a record of this scope, including a
 * plugin of a marketplace a project install brought in from the user scope.
 * D-05-07: an index that cannot be read refuses the remove before any cascade.
 */
async function readRetentionIndex(args: {
  readonly state: ExtensionState;
  readonly record: MarketplaceStateRecord;
  readonly plan: ExplicitRemoval;
  readonly locations: ScopedLocations;
  readonly read: typeof buildScopeDeclarationIndex;
  readonly checkDependents?: boolean;
}): Promise<Extract<ScopeDeclarationIndexResult, { readonly ok: true }> | undefined> {
  const layerUninstalls = args.plan.layerOnly && args.plan.entries.length > 0;
  let state = args.state;
  if (!layerUninstalls && !Object.values(args.record.plugins).some(isDependencyRecord)) {
    if (!args.checkDependents || !args.plan.entries.length) {
      return undefined;
    }

    // Every record here goes. Only other marketplaces can have surviving holders.
    const marketplaces = {
      ...state.marketplaces,
      [args.record.name]: { ...args.record, plugins: {} },
    };
    state = { ...state, marketplaces };
  }

  const result = await args.read({ state, locations: args.locations });
  if (!result.ok) {
    throw new DeclarationIndexStop(result.cause, result.declarer);
  }

  return result;
}

/** One plugin a layer remove would uninstall while staying plugins declare it. */
export interface HeldRemoval {
  readonly plugin: string;
  readonly dependents: readonly string[];
}

/**
 * LAYER-03: a layer remove never uninstalls a plugin that a plugin it leaves
 * installed still declares, whether that plugin is under the same marketplace
 * in the other file or under another marketplace. Such a remove is refused
 * before anything changes, as `disable` refuses (`{dependents remain}`): the
 * user uninstalls the dependents first, or removes the marketplace from the
 * other file too. The full remove applies no such rule, because it removes the
 * marketplace from the scope. MPR-01: the caller passes the index without its
 * disabled holders, so a disabled dependent does not refuse the remove, as it
 * does not refuse a named uninstall.
 */
function heldRemovals(
  plan: ExplicitRemoval,
  index: DeclarationIndex | undefined,
  marketplace: string,
): readonly HeldRemoval[] {
  if (!plan.layerOnly || index === undefined) {
    return [];
  }

  const keyOf = (plugin: string): string => `${plugin}@${marketplace}`;
  const removed = new Set(plan.entries.map(([plugin]) => keyOf(plugin)));
  return plan.entries.flatMap(([plugin]): HeldRemoval[] => {
    const dependents = findDependents(keyOf(plugin), index).filter((key) => !removed.has(key));
    return dependents.length === 0 ? [] : [{ plugin, dependents }];
  });
}

/** The ordered cascade and the declarations that can prevent it. */
export interface RemovalPlan extends ExplicitRemoval, MarketRemovalExpectation {
  readonly index: DeclarationIndex;
  readonly dependencies: ExplicitRemoval["entries"];
  readonly held: readonly HeldRemoval[];
}

function planMarketplaceRemoval(
  plan: ExplicitRemoval,
  record: MarketplaceStateRecord,
  marketplace: string,
  read: Extract<ScopeDeclarationIndexResult, { readonly ok: true }> | undefined,
): RemovalPlan {
  const index = read?.index ?? new Map<string, ReadonlySet<string>>();
  const keyOf = (plugin: string): string => `${plugin}@${marketplace}`;
  const dependencies = Object.entries(record.plugins).filter(([, plugin]) =>
    isDependencyRecord(plugin),
  );
  const candidates = dependencies.map(([plugin]) => ({
    key: keyOf(plugin),
    provenance: "dependency" as const,
  }));
  const removed = new Set(plan.entries.map(([plugin]) => keyOf(plugin)));
  const order = (plan.layerOnly ? pruneOrphansReachableFrom : pruneOrphans)(
    candidates,
    index,
    removed,
  );
  // Every key in `order` is a candidate's key, so each yields one entry.
  const members = order.flatMap((key) => dependencies.filter(([plugin]) => keyOf(plugin) === key));
  const enabled = read && withoutDisabledHolders(index, read.candidates);
  const gone = new Set([...removed, ...order]);
  const kept = Object.entries(record.plugins)
    .map(([name, plugin]) => ({ key: keyOf(name), plugin }))
    .filter(({ key }) => !gone.has(key))
    .map(({ key, plugin }) => ({
      key,
      ...(plan.otherPlugins?.has(key) && { declaredInOther: true as const }),
      ...(isDependencyRecord(plugin) && { dependency: true as const }),
      neededBy: findDependents(key, index).filter((holder) => !gone.has(holder)),
    }));
  const held = heldRemovals(plan, enabled, marketplace);
  const needers = enabled && !held.length ? affectedBy(gone, index, enabled) : [];
  return {
    ...plan,
    sourceKey: identity(JSON.stringify([record.source, record.marketplaceRoot])),
    removed: [...gone],
    kept,
    dependencies: members,
    index,
    held,
    ...(needers.length && { needers }),
  };
}

/** Reads only what the command needs. A broken catalog without dependencies stays removable. */
export async function readMarketplaceRemoval(
  args: Parameters<typeof planStandaloneRemove>[0] & {
    readonly state: ExtensionState;
    readonly orchestrated: boolean;
    readonly checkDependents?: boolean;
    readonly read?: typeof buildScopeDeclarationIndex | undefined;
  },
): Promise<RemovalPlan> {
  const plan = args.orchestrated ? fullRemovePlan(args.record) : await planStandaloneRemove(args);
  const read = await readRetentionIndex({
    ...args,
    plan,
    read: args.read ?? buildScopeDeclarationIndex,
  });
  return planMarketplaceRemoval(plan, args.record, args.marketplace, read);
}

/** The keys a successful command took and the records that kept their marketplace. */
export interface RemoveFact {
  readonly layerOnly: boolean;
  readonly removed: readonly string[];
  readonly kept: readonly {
    readonly key: string;
    readonly neededBy: readonly string[];
    readonly declaredInOther?: true;
    readonly dependency?: true;
  }[];
}

/** The record and physical declarations covered by the user's confirmation. */
export interface MarketRemovalExpectation extends RemoveFact {
  readonly needers?: readonly Needer[];
  readonly sourceKey: string;
  readonly declarations: ExplicitRemoval["declarations"];
}

/** A question can be answered only when the files that decide it were readable. */
export type MarketRemovalPreview =
  | { readonly kind: "blocked"; readonly declarer?: string }
  | (MarketRemovalExpectation & {
      readonly kind: "known";
      readonly undeclared?: true;
      readonly held: readonly HeldRemoval[];
      readonly unused: readonly string[];
      readonly unsure?: Extract<Needers, { kind: "unknown" }>;
    });

/** Reads the same plan without a lock. The command decides again with the lock held. */
export async function previewMarketplaceRemoval({
  name,
  scope,
  cwd,
  local,
}: {
  readonly name: string;
  readonly scope: Scope;
  readonly cwd: string;
  readonly local: boolean;
}): Promise<MarketRemovalPreview> {
  try {
    const locations = locationsFor(scope, cwd);
    const state = await loadState(locations.extensionRoot);
    const record = ownValue(state.marketplaces, name);
    const cfg = await loadConfig(
      local ? locations.localConfigJsonPath : locations.baseConfigJsonPath,
    );
    if (!record || cfg.status === "invalid") {
      return { kind: "blocked" };
    }

    const plan = await readMarketplaceRemoval({
      state,
      record,
      locations,
      marketplace: name,
      targetIsLocal: local,
      orchestrated: false,
      target: cfg.status === "valid" ? cfg.config : { schemaVersion: 1 },
    });
    const { layerOnly, removed, kept, held } = plan;
    const read = await readNeeders({ cwd, scope, names: held.length ? [] : removed });

    return {
      kind: "known",
      declarations: plan.declarations,
      sourceKey: plan.sourceKey,
      layerOnly,
      removed,
      kept,
      held,
      ...(cfg.status !== "valid" || ownValue(cfg.config.marketplaces, name) === undefined
        ? { undeclared: true as const }
        : {}),
      unused: removed.slice(plan.entries.length),
      ...(read.kind === "unknown"
        ? { unsure: read }
        : read.needers.length > 0 && { needers: read.needers }),
    };
  } catch (error: unknown) {
    hookDebugLog("marketplace removal preview: " + errorMessage(error), "browse");
    return error instanceof DeclarationIndexStop
      ? { kind: "blocked", declarer: error.declarer }
      : { kind: "blocked" };
  }
}

/** Stops the lock body if it would remove more than the user confirmed. */
export class RemovalChangedError extends Error {
  constructor() {
    super("Removal preview changed. Review it again.");
    this.name = "RemovalChangedError";
  }
}

/** Order, version changes and a smaller cascade cannot add a deletion. */
export function checkMarketplaceRemoval(
  plan: MarketRemovalExpectation,
  expected: MarketRemovalExpectation,
): void {
  const accepted = new Set(expected.removed);
  const deletesRecord = !plan.layerOnly && !plan.kept.length;
  if (
    plan.sourceKey !== expected.sourceKey ||
    (expected.layerOnly && !plan.layerOnly) ||
    (deletesRecord && expected.kept.length > 0) ||
    plan.removed.some((key) => !accepted.has(key)) ||
    hasNewDependents(plan.needers ?? [], expected.needers) ||
    plan.declarations.some((current) => widerSweep(current, expected))
  ) {
    throw new RemovalChangedError();
  }
}

function widerSweep(current: DeclarationRemoval, expected: MarketRemovalExpectation): boolean {
  const accepted = expected.declarations.find(({ layer }) => layer === current.layer);
  const plugins = new Set(accepted?.plugins);
  return (
    (current.sourceKey !== undefined && current.sourceKey !== accepted?.sourceKey) ||
    current.plugins.some((key) => !plugins.has(key))
  );
}

/** A plugin outside the removal that still declares one of its names. */
export interface Needer {
  readonly key: string;
  readonly enabled: boolean;
}

/** The readers distinguish an empty list from an unreadable declaration. */
export type Needers =
  | { readonly kind: "known"; readonly needers: readonly Needer[] }
  | { readonly kind: "unknown"; readonly declarer?: string };

function affectedBy(
  gone: ReadonlySet<string>,
  index: DeclarationIndex,
  enabled: DeclarationIndex,
): readonly Needer[] {
  const holders = new Set([...gone].flatMap((key) => findDependents(key, index)));
  return [...holders]
    .filter((key) => !gone.has(key))
    .sort((a, b) => a.localeCompare(b))
    .map((key) => ({ key, enabled: enabled.has(key) }));
}

/** Repeated after removal, since the set of holders can change after confirmation. */
export async function readNeeders({
  scope,
  cwd,
  names,
}: {
  scope: Scope;
  cwd: string;
  names: readonly string[];
}): Promise<Needers> {
  if (names.length === 0) {
    return { kind: "known", needers: [] };
  }

  try {
    const locations = locationsFor(scope, cwd);
    const state = await loadState(locations.extensionRoot);
    const gone = new Set(names);
    for (const [name, market] of Object.entries(state.marketplaces)) {
      market.plugins = Object.fromEntries(
        Object.entries(market.plugins).filter(([plugin]) => !gone.has(plugin + "@" + name)),
      );
    }

    const read = await buildScopeDeclarationIndex({ state, locations });
    if (!read.ok) {
      return { kind: "unknown", declarer: read.declarer };
    }

    const enabled = withoutDisabledHolders(read.index, read.candidates);
    return { kind: "known", needers: affectedBy(gone, read.index, enabled) };
  } catch (error: unknown) {
    hookDebugLog("marketplace dependents: " + errorMessage(error), "browse");
    return { kind: "unknown" };
  }
}
