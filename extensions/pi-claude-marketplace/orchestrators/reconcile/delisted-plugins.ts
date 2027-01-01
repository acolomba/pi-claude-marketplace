// orchestrators/reconcile/delisted-plugins.ts
//
// REC-05 / DLS-01: the load-time warning for an installed plugin its
// marketplace no longer lists. Claude Code raises a `plugin-not-found`
// load error ("Plugin "x" not found in marketplace "m"") for such a plugin on
// every load; this row is Pi's counterpart. Pi keeps the plugin running and
// the walk reads its declarations from its installed copy (DLS-D1), so this
// row is derived from the records and their loaded manifests, not from a walk
// failure.
//
// Only enabled records are reported: upstream raises the error while loading
// the plugins that are enabled. A marketplace whose manifest fails to load says
// nothing here; that fault is the walk's own row. The manifest read is the
// memoized offline load (NFR-5), and nothing is persisted, so the row returns
// every session until the plugin is uninstalled or listed again.
//
// MKT-01 / D-PL5-28: Claude Code refuses to load a marketplace recorded under a
// name it refuses, and raises one load error for each enabled plugin of it.
// The refused-marketplace row is Pi's counterpart. The plugin keeps working,
// because a load changes no installation state (APL-D1) and Pi has no way to
// unload what its companion extensions already read; only enabled plugins are
// reported, as upstream skips the disabled ones.
//
// D-PG10-25: an enabled record whose stored `userConfig` does not parse gets
// an `{unreadable}` warning on every load, until an enable, a reinstall, or an
// update writes the options again. The row names disable and enable, because a
// reinstall without `--keep-data` deletes the plugin's data. Its option-dependent parts are refused
// meanwhile.
//
// D-PO1-08: an enabled record with a saved option value that does not fit gets
// an `{invalid options}` warning on every load, and one that declares an option
// while the saved values cannot be read gets an `{unreadable}` warning. The
// cause names each refused option and the way out, and never a saved value
// (D-PO1-09). `list` and `info` take the reason and the sentences from here, so
// all three say the same about one plugin.
//
// D-PO4-02: the user has two files with option values, and each can have a fault
// of its own. A cause names each file that cannot be read with the options that
// wait for it, then each saved value that does not fit, and then the ways out
// in the same order. A fault of the secrets file concerns only the
// sensitive options, so a plugin without one gets no row for it.

import { catalogFate, catalogFateNote } from "../../domain/catalog-renames.ts";
import { lookupDeclaredPlugin } from "../../domain/manifest-lookup.ts";
import { loadMarketplaceManifestDocument } from "../../domain/manifest.ts";
import { recordedMarketplaceNameRefusal } from "../../domain/name.ts";
import { refusalsOf, undeclaredKeysOf } from "../../domain/user-config.ts";
import { optionOwnerOf } from "../../persistence/option-owner.ts";
import { recordedOptionsOf, unreadableUserConfigOf } from "../../persistence/state-io.ts";
import { CauseListError } from "../../shared/errors.ts";
import {
  correctSavedOptions,
  OPTION_STORE_FILES,
  optionRemedies,
} from "../../shared/option-remedies.ts";

import type { MarketplaceManifestDocument } from "../../domain/manifest.ts";
import type { RefusedOption, SavedPluginOptions } from "../../domain/option-values.ts";
import type { ParsedSource } from "../../domain/source.ts";
import type { ResolvedOptions } from "../../domain/user-config.ts";
import type { SavedOptions } from "../../persistence/saved-options.ts";
import type { ExtensionState, PluginInstallRecord } from "../../persistence/state-io.ts";
import type { ContentReason } from "../../shared/notification-types.ts";
import type { OptionStoreFile } from "../../shared/option-remedies.ts";
import type { Scope } from "../../shared/types.ts";
import type { DeclarerReadFailure } from "../plugin/dependency-index.ts";
import type { PerEntryOutcome } from "./apply-outcomes.ts";
import type { ScopeReadResult } from "./types.ts";

/**
 * RECON-04 single-emit: the outcomes after which a load-time warning about the
 * same plugin would be redundant or false. A failed row already reports the
 * plugin, an uninstalled one is gone, and the walk's own unreadable-declarer
 * row already names the fault with a fuller cause.
 */
const SUPPRESSING_KINDS: ReadonlySet<PerEntryOutcome["kind"]> = new Set([
  "plugin-install-failed",
  "plugin-uninstall-failed",
  "plugin-enable-failed",
  "plugin-disable-failed",
  "plugin-uninstalled",
  "plugin-declarer-unreadable",
]);

/**
 * D-08: a plugin this pass disabled -- by its config or because the load-time
 * check held it down -- is no longer an enabled plugin, so it gets no delisted
 * row either. These kinds suppress only that row: a disable does not say the
 * dependency check was lost, so the walk's own row still follows it.
 */
const DELISTED_SUPPRESSING_KINDS: ReadonlySet<PerEntryOutcome["kind"]> = new Set([
  ...SUPPRESSING_KINDS,
  "plugin-disabled",
  "plugin-dependency-disabled",
]);

function hasRowOfKinds(
  kinds: ReadonlySet<PerEntryOutcome["kind"]>,
  outcomes: readonly PerEntryOutcome[],
  scope: Scope,
  marketplace: string,
  plugin: string,
): boolean {
  return outcomes.some(
    (outcome) =>
      kinds.has(outcome.kind) &&
      outcome.scope === scope &&
      "plugin" in outcome &&
      outcome.plugin === plugin &&
      outcome.marketplace === marketplace,
  );
}

/** Whether this pass already reported `plugin@marketplace` in `scope`. */
function hasSuppressingRow(
  outcomes: readonly PerEntryOutcome[],
  scope: Scope,
  marketplace: string,
  plugin: string,
): boolean {
  return hasRowOfKinds(SUPPRESSING_KINDS, outcomes, scope, marketplace, plugin);
}

/**
 * D-05-07 / LOAD-01: report the one declarer whose declarations could not be
 * established, which is why no plugin in this scope was held down on this pass.
 *
 * REC-05: the row is a warning naming the fault (`not in manifest`, `invalid
 * manifest`, `unreadable manifest`) with the walk's cause line. The plugin
 * keeps loading; only the check is lost. The verdict is re-derived on every
 * pass, so the row returns every session until the fault is fixed.
 *
 * The walk fails closed, so an unreadable declarer never reads as a plugin that
 * declares nothing -- but it must not be silent either: a silent pass is
 * indistinguishable from a scope whose declarations are all satisfied, and the
 * dependent that should have been held down keeps loading. The row names the
 * DECLARER rather than `state.json`, because the read that failed was of that
 * plugin's own or marketplace manifest and the read-pass catch's file row would
 * make a false claim about the state document.
 *
 * The key is built by the walk as `${name}@${marketplace}`, so splitting on the
 * last `@` is total and needs no fallback arm.
 *
 * RECON-04 single-emit: a declarer this pass already reported as failed -- its
 * clone is gone, its install failed -- gets no second row. The same tree that
 * stops a manifest being read is usually the one that already failed something
 * else about that plugin, and two rows for one plugin state the same fact
 * twice. A declarer this pass uninstalled is gone, so it gets none either. A
 * success row (installed, enabled, disabled, backfilled) does not say the check
 * was lost, so the warning still follows it (REC-05).
 */
export function reportUnreadableDeclarer(
  scope: Scope,
  readResult: ScopeReadResult,
  outcomes: PerEntryOutcome[],
): void {
  const verdict = readResult.verdict;
  if (verdict === undefined || verdict.ok) {
    return;
  }

  reportDeclarerFailure(scope, verdict, outcomes);
}

/** The failure arm of a declaration walk: the declarer it names and why. */
export interface DeclarerFailure {
  readonly declarer: string;
  readonly reason: DeclarerReadFailure;
  readonly cause: Error;
}

/**
 * REC-05: pushes the `plugin-declarer-unreadable` row for `failure`, with the
 * suppression `reportUnreadableDeclarer` describes. A declarer that already
 * has that row gets no second one, so `apply` can report an installed copy it
 * could not use (D-PL2-25) before the read pass reports the same declarer.
 */
export function reportDeclarerFailure(
  scope: Scope,
  failure: DeclarerFailure,
  outcomes: PerEntryOutcome[],
): void {
  const at = failure.declarer.lastIndexOf("@");
  const marketplace = failure.declarer.slice(at + 1);
  const plugin = failure.declarer.slice(0, at);
  if (hasSuppressingRow(outcomes, scope, marketplace, plugin)) {
    return;
  }

  outcomes.push({
    kind: "plugin-declarer-unreadable",
    scope,
    marketplace,
    plugin,
    reason: failure.reason,
    cause: failure.cause,
  });
}

/** A manifest that loaded, or `undefined` for one that did not. */
async function loadOrUndefined(
  loadManifest: typeof loadMarketplaceManifestDocument,
  manifestPath: string,
): Promise<MarketplaceManifestDocument | undefined> {
  try {
    return await loadManifest(manifestPath);
  } catch {
    return undefined;
  }
}

/** Every marketplace `state` records, with its loaded manifest or `undefined`. */
async function loadedMarketplaces(
  state: ExtensionState | undefined,
  loadManifest: typeof loadMarketplaceManifestDocument,
): Promise<
  {
    marketplace: ExtensionState["marketplaces"][string];
    document: MarketplaceManifestDocument | undefined;
  }[]
> {
  const marketplaces = Object.values(state?.marketplaces ?? {});
  const manifests = await Promise.all(
    marketplaces.map((marketplace) => loadOrUndefined(loadManifest, marketplace.manifestPath)),
  );
  return marketplaces.map((marketplace, index) => ({ marketplace, document: manifests[index] }));
}

/**
 * D-PL5-28: pushes one `{invalid manifest}` warning, carrying Claude Code's
 * refusal as its cause, for every enabled record in `state` (the read-pass
 * snapshot) whose marketplace Claude Code refuses, unless this pass already
 * reported, uninstalled, or disabled that plugin. A manifest that cannot be
 * read still has its record's own name checked.
 */
export async function reportRefusedMarketplaces(
  scope: Scope,
  state: ExtensionState | undefined,
  outcomes: PerEntryOutcome[],
  loadManifest: typeof loadMarketplaceManifestDocument = loadMarketplaceManifestDocument,
): Promise<void> {
  for (const { marketplace, document } of await loadedMarketplaces(state, loadManifest)) {
    const refusal = recordedMarketplaceNameRefusal(
      marketplace.name,
      marketplace.source as ParsedSource,
      document?.manifest.name,
    );
    if (refusal === undefined) {
      continue;
    }

    for (const [plugin, record] of Object.entries(marketplace.plugins)) {
      if (
        record.enabled &&
        !hasRowOfKinds(DELISTED_SUPPRESSING_KINDS, outcomes, scope, marketplace.name, plugin)
      ) {
        outcomes.push({
          kind: "plugin-declarer-unreadable",
          scope,
          marketplace: marketplace.name,
          plugin,
          reason: "invalid manifest",
          cause: new Error(refusal),
        });
      }
    }
  }
}

function delistedCause(note: string, plugin: string, holder: string | undefined): Error {
  return new Error(holder ? `${note}. "${holder}" still needs "${plugin}", so it stays` : note);
}

/**
 * Pushes one `{not in manifest}` warning for every enabled record in `state`
 * (the read-pass snapshot) whose loaded manifest does not list it, unless this
 * pass lists its removal or already reported, uninstalled, or disabled it. The row reuses
 * the walk's `plugin-declarer-unreadable` shape (REC-05: `(failed)` at
 * `warning`, with a cause), carrying upstream's words as its cause.
 */
export async function reportDelistedPlugins(
  scope: Scope,
  { state, catalogChanges }: Pick<ScopeReadResult, "state" | "catalogChanges">,
  outcomes: PerEntryOutcome[],
  loadManifest: typeof loadMarketplaceManifestDocument = loadMarketplaceManifestDocument,
): Promise<void> {
  for (const { marketplace, document } of await loadedMarketplaces(state, loadManifest)) {
    if (document === undefined) {
      continue;
    }

    for (const [plugin, record] of Object.entries(marketplace.plugins)) {
      const change = catalogChanges?.find(
        (item) => item.marketplace === marketplace.name && item.from === plugin,
      );
      if (
        record.enabled &&
        (!change || change.neededBy !== undefined) &&
        lookupDeclaredPlugin(document.manifest, plugin).kind === "absent" &&
        !hasRowOfKinds(DELISTED_SUPPRESSING_KINDS, outcomes, scope, marketplace.name, plugin)
      ) {
        const note =
          catalogFateNote(catalogFate(document, plugin), marketplace.name) ??
          `Plugin "${plugin}" not found in marketplace "${marketplace.name}"`;
        outcomes.push({
          kind: "plugin-declarer-unreadable",
          scope,
          marketplace: marketplace.name,
          plugin,
          reason: "not in manifest",
          cause: delistedCause(note, plugin, change?.neededBy),
        });
      }
    }
  }
}

/**
 * D-PG10-25: the cause of a record whose stored `userConfig` does not parse.
 * It holds the parse failure and the remedy, as `configure` shows it too.
 */
export function unreadableOptionsCause(id: string, scope: Scope, detail: string): Error {
  return new Error(
    `The plugin options in the install record of ${id} do not parse (${detail}). ` +
      `Run /claude:plugin disable ${id} --scope ${scope} and then ` +
      `/claude:plugin enable ${id} --scope ${scope} to restore them.`,
  );
}

/** The reasons that a plugin's row gives for its options (D-PG10-25, D-PO1-08). */
export type OptionFaultReason = Extract<ContentReason, "unreadable" | "invalid options">;

/** One option that has no value for a reason, under its key. */
type OptionRefusal = RefusedOption & { readonly key: string };

/** One of the user's files that cannot be read, with the options that wait for it. */
interface UnreadStore {
  readonly file: OptionStoreFile;
  readonly reason: string;
  readonly keys: readonly string[];
}

/** The refused options of a record: the declared ones in the order of its manifest, then the others. */
function orderedRefusals(
  record: Pick<PluginInstallRecord, "userConfig">,
  options: ResolvedOptions,
): readonly OptionRefusal[] {
  const refusals = refusalsOf(options);
  const keys = new Set([...Object.keys(record.userConfig ?? {}), ...refusals.keys()]);
  return [...keys].flatMap((key) => {
    const refused = refusals.get(key);
    return refused === undefined ? [] : [{ key, ...refused }];
  });
}

/** The files that cannot be read, `claude-plugins.json` first (D-PO4-02). */
function unreadStoresOf(refusals: readonly OptionRefusal[]): readonly UnreadStore[] {
  const waiting = refusals.filter((refusal) => refusal.cause === "store");
  return OPTION_STORE_FILES.flatMap((file) => {
    const [first, ...others] = waiting.filter((refusal) => refusal.file === file);
    return first === undefined
      ? []
      : [{ file, reason: first.reason, keys: [first, ...others].map(({ key }) => key) }];
  });
}

/** D-PO1-08: the reason that a row shows for the refused options, or nothing for none. */
function refusalReasonOf(refused: readonly RefusedOption[]): OptionFaultReason | undefined {
  if (refused.length === 0) {
    return undefined;
  }

  return refused.some(({ cause }) => cause === "store") ? "unreadable" : "invalid options";
}

/**
 * D-PO1-08 / D-PO4-02: what is wrong with the saved values of a plugin: one
 * sentence for each file that cannot be read, with the options that wait for
 * it, and then one for each value that does not fit. No sentence holds a saved
 * value (D-PO1-09).
 */
function refusalSentences(refusals: readonly OptionRefusal[]): readonly string[] {
  return [
    ...unreadStoresOf(refusals).map(
      ({ keys, reason }) =>
        `The saved values of ${keys.join(", ")} cannot be read, because ${reason}.`,
    ),
    ...refusals.flatMap(({ cause, reason }) => (cause === "store" ? [] : [reason])),
  ];
}

/**
 * Installed rows report invalid values before missing required options.
 * An unreadable record or store makes the saved values uncertain.
 */
export function optionFaultReasonsOf(
  options: ResolvedOptions,
): readonly (OptionFaultReason | "requires config")[] {
  const refusal = refusalReasonOf([...refusalsOf(options).values()]);
  if (options.unreadable === true || refusal === "unreadable") {
    return ["unreadable"];
  }

  const reasons: (OptionFaultReason | "requires config")[] = [];
  if (refusal !== undefined) {
    reasons.push(refusal);
  }

  if (options.unsetRequired.length > 0) {
    reasons.push("requires config");
  }

  return reasons;
}

/** D-PO1-08: the sentences about the refused options of a record, none for no refusal. */
export function refusedOptionSentences(
  record: Pick<PluginInstallRecord, "userConfig">,
  options: ResolvedOptions,
): readonly string[] {
  return refusalSentences(orderedRefusals(record, options));
}

/** Why the options of one record need the user, with the cause of its row. */
function optionFaultOf(
  id: string,
  scope: Scope,
  record: PluginInstallRecord,
  saved: SavedPluginOptions,
): { readonly reason: OptionFaultReason; readonly cause: Error } | undefined {
  const detail = unreadableUserConfigOf(record);
  if (detail !== undefined) {
    return { reason: "unreadable", cause: unreadableOptionsCause(id, scope, detail) };
  }

  const options = recordedOptionsOf(record, saved);
  const refusals = orderedRefusals(record, options);
  const reason = refusalReasonOf(refusals);
  if (reason === undefined) {
    return undefined;
  }

  const unfit = refusals.filter(({ cause }) => cause !== "store");
  const keys = unfit.map(({ key }) => key);
  const undeclared = undeclaredKeysOf(keys, options);
  const savedRefused = unfit
    .filter(({ key, cause }) => cause === "value" || undeclared.includes(key))
    .map(({ key }) => key);
  const awaited = unreadStoresOf(refusals).map(({ file }) => file);
  const unread = options.unread?.filter((file) => !awaited.includes(file));
  const cause = new CauseListError([
    ...refusalSentences(refusals),
    ...awaited.map((file) => correctSavedOptions(file)),
    ...optionRemedies({ id, keys, savedRefused, undeclared, unread }),
  ]);
  return { reason, cause };
}

/**
 * D-PG10-25 / D-PO1-08: pushes one warning for every enabled record in `state`
 * (the read-pass snapshot) whose stored `userConfig` does not parse, or that
 * has an option which `saved` leaves without a usable value, unless this pass
 * already reported, uninstalled, or disabled that plugin. The row reuses the
 * walk's `plugin-declarer-unreadable` shape, with the failure and the remedy as
 * its cause.
 */
export function reportRefusedOptions(
  scope: Scope,
  state: ExtensionState | undefined,
  saved: SavedOptions,
  outcomes: PerEntryOutcome[],
): void {
  for (const marketplace of Object.values(state?.marketplaces ?? {})) {
    for (const [plugin, record] of Object.entries(marketplace.plugins)) {
      const id = `${plugin}@${marketplace.name}`;
      const fault = record.enabled
        ? optionFaultOf(id, scope, record, saved.of(optionOwnerOf(plugin, marketplace)))
        : undefined;
      if (
        fault !== undefined &&
        !hasRowOfKinds(DELISTED_SUPPRESSING_KINDS, outcomes, scope, marketplace.name, plugin)
      ) {
        outcomes.push({
          kind: "plugin-declarer-unreadable",
          scope,
          marketplace: marketplace.name,
          plugin,
          ...fault,
        });
      }
    }
  }
}
