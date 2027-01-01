// extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts
//
// PL-1..7 top-level plugin list. D-06 orchestrator half -- READ-ONLY.
//
// The orchestrator reads BOTH scopes' state (user + project) regardless of
// which scope the caller requested, computes the orphan-fold per
// D-13-17..D-13-19, and constructs a `NotificationMessage` of
// `MarketplaceNotificationMessage`s for the command-context renderer in
// `orchestrators/plugin/list.messaging.ts`. The fold rule:
//   - For each marketplace `<mp>` that exists in PROJECT scope: emit a
//     `<mp>[project]` header block with the plugins installed under that
//     project-scope marketplace.
//   - For each marketplace `<mp>` that exists in USER scope: emit a
//     `<mp>[user]` header block; ALSO fold any project-scope plugin records
//     whose marketplace name equals `<mp>` AND for which NO project-scope
//     `<mp>` marketplace record exists (the orphan rule). Each folded
//     plugin row carries `scope: "project"` (D-13-18: actual install scope
//     on every surface).
//
// Each arm emits one notify() call with the full NotificationMessage payload.
// Probe failures manifest as per-row (unavailable) variants rather than a
// separate warning -- the per-row shape already carries the signal.
//
// CMC-13 / MSG-SD-1..3 per-row soft-dep markers: each installed-variant
// `PluginInstalledMessage` carries `dependencies: readonly Dependency[]`
// derived from the plugin's installed resources (state-recorded).
// The command run carries the one soft-dependency snapshot (D-05), and resolve
// composes the `{requires pi-subagents}` / `{requires pi-mcp-adapter}` markers from it
// when (declares AND companion unloaded). RLD-04: the list orchestrator
// stamps the steady-state inventory row `installed` with `needsReload: false`,
// so the OR-reduce reload-hint (RLD-02) does NOT fire the `/reload to pick up
// changes` trailer on plain list invocations.
//
// Contract (from PRD §5.3.1):
//   - PL-1 filter union semantics: when NO filter flags (--installed /
//     --available / --unavailable) are set, every bucket is shown. When any
//     one flag is set, show UNION of selected buckets.
//   - PL-3 marketplace narrowing: optional opts.marketplace filters which
//     marketplace records are walked.
//   - PL-5 upgradable: STRING comparison of the record's version against
//     the candidate version the one version rule derives offline
//     (plugin.json, then the entry, then the tree's commit version for an
//     undeclared git plugin), falling back to the entry version when no
//     candidate resolves (VER-01, VER-02). NOT semver. Claude Code's `list`
//     shows no upgrade state for any source, so this state is a recorded
//     divergence, kept for git sources too because `fetch` exists to feed it
//     (D-PL3-07).
//   - PL-6 manifest soft-fail: per-marketplace manifest load failure
//     surfaces as a `(failed)` MarketplaceNotificationMessage with
//     `status: "failed"` and `plugins: []`. No marketplace-level cause
//     trailer (catalog `unparseable-mp` at docs/output-catalog.md:
//     215-226). Installed plugins still render under their normal header
//     when the manifest parses.
//
// Architectural constraints (NFR-5 / PI-2 / PL-3):
//   - No withStateGuard (no mutation, no state file write). The only file the
//     loader writes is the status cache of a marketplace (SCACHE-01).
//   - No `platform/git` import, no `DEFAULT_GIT_OPS`, no `gitOps` reference.
//   - BLOCK F in `eslint.config.js` lints this source and rejects any
//     gitOps surface.

import { lookupDeclaredPlugin, type ManifestLookup } from "../../domain/manifest-lookup.ts";
import { assertRecordedMarketplaceName } from "../../domain/name.ts";
import { effectiveMarketplaceAutoupdate } from "../../domain/official-marketplaces.ts";
import {
  hasInvalidConfigLayer,
  loadMergedScopeConfig,
  type MergedConfig,
} from "../../persistence/config-merge.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { optionOwnerOf } from "../../persistence/option-owner.ts";
import { projectDisables, withProjectDisables } from "../../persistence/project-disables.ts";
import { readSavedOptions, type SavedOptions } from "../../persistence/saved-options.ts";
import { loadState, type ExtensionState } from "../../persistence/state-io.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { notify } from "../../shared/notification-dispatch.ts";
import {
  type MarketplaceDetails,
  type PluginFailedMessage,
} from "../../shared/notification-types.ts";
import {
  notifyWithContext,
  type MarketplaceRows,
  type Plural,
} from "../../shared/notify-context.ts";
import { ownValue } from "../../shared/own-key.ts";
import { narrowProbeError as sharedNarrowProbeError } from "../../shared/probe-classifiers.ts";
import { crossScopeFlag, marketplaceNotAddedMessage } from "../marketplace/shared.ts";
import { collectMarketplaceRecordsByScope } from "../scope-fanout.ts";

import {
  pluginFactReader,
  readCatalogFacts,
  readRowTexts,
  type CatalogFacts,
} from "./candidate-facts.ts";
import { availableRowMessage, type FilterBucket } from "./list-candidate-row.ts";
import { composeInstalledListRow } from "./list-installed-row.ts";
import { pluginInventory } from "./list-json.ts";
import {
  foldOrphanListRows,
  isOrphanMarketplaceClone,
  orderPluginListBlocks,
  type OrphanFold,
} from "./list-orphan-fold.ts";
import { LIST_CONTEXT, type ListMsg } from "./list.messaging.ts";

import type { ActiveMcpImplementation } from "../../domain/mcp-implementation.ts";
import type { ParsedSource } from "../../domain/source.ts";
import type { ExtensionContext } from "../../platform/pi-api.ts";
import type { CompletionCache } from "../../shared/completion-cache.ts";
import type { NotificationRun } from "../../shared/notification-run.ts";
import type { Scope } from "../../shared/types.ts";

/** Rows actually returned by the loader; listPlugins constructs failure notifications separately. */
type PayloadListMsg = Exclude<ListMsg, { status: "failed" }>;

/**
 * PluginRenderStatus retained as an internal alias to keep the orchestrator's
 * bucketing logic (installed / upgradable / available / unavailable) typed.
 * Maps 1:1 onto the PluginNotificationMessage list-surface discriminator
 * subset in shared/notification-types.ts. RLD-04: the installed bucket emits the
 * `installed` token with `needsReload: false` (the stamped flag suppresses the
 * OR-reduce reload-hint on steady-state list invocations); the PL-1
 * `--installed` filter treats `installed`, `upgradable`, and `disabled` as the
 * installed bucket (a disabled plugin IS recorded -- the catalog's
 * `disabled-inventory` state sits under the installed inventory; D-54-01 /
 * ENBL-04).
 */
type PluginRenderStatus =
  | "installed"
  | "upgradable"
  | "available"
  // RSTA-01 / D-80-03: the not-installed git-source row whose clone/mirror is not
  // yet materialized locally. Replaces the manifest-only `(available)` over-claim.
  | "remote"
  | "partially-available"
  | "unavailable"
  | "disabled"
  // FSTAT-02 / FSTAT-04 / D-66-01 / D-66-02: the derived partial-state inventory
  // rows. LIST-01 / D-67-01: the `--installed` filter now spans them --
  // both are installed-inventory rows, so `shouldShow` admits them under an
  // active `--installed` filter (precedent: the fold-carryover filter below).
  | "partially-installed"
  | "partially-upgradable";

/**
 * LIST-01 / D-67-01: the internal resolver-state bucket the filter predicate
 * keys on. It is retained as a concept DISTINCT from {@link PluginRenderStatus}
 * even though USTAT-01 / D-64-01 now de-collapses the render tokens (resolver
 * `partially-available` renders `(partially-available)` / `⊖`, every `unavailable`
 * resolution renders `(unavailable)` / `⊘`): the filter keys on this pre-collapse bucket so
 * `--partial` (not-installed plugins resolving `partially-available` -- the
 * partially-available candidates) partitions cleanly from `--unavailable`
 * (the `unavailable` bucket only: a structural defect, or no supported
 * component, D-NSC-01) regardless of the render token.
 * Installed-inventory rows
 * (installed / upgradable / disabled / partially-installed / partially-upgradable) are
 * not resolver-classified here -- they carry the `installed-inventory` bucket
 * and the filter keys on their render status instead.
 */
/**
 * Options bag for {@link loadPluginListPayload}. It carries no run, because
 * building the payload emits nothing: the LLM list tool and the browser's
 * plugin loader build payloads without a notification run.
 */
export interface PluginListPayloadOptions {
  readonly ctx: ExtensionContext;
  readonly cwd: string;
  /** SC-6 / LST-05 enumeration narrowing: when undefined the cross-scope walk
   *  + fold rule applies. When set, only that scope's marketplace records are
   *  emitted, each enumerated from that scope alone, with no fold. */
  readonly scope?: Scope;
  /** PL-3 marketplace narrowing: when undefined, every marketplace is walked. */
  readonly marketplace?: string;
  /** PL-1 union filter: include installed plugins. */
  readonly installed?: boolean;
  readonly enabled?: boolean;
  readonly disabled?: boolean;
  /** PL-1 union filter: include available (not-yet-installed installable) plugins. */
  readonly available?: boolean;
  /** PL-1 union filter: include STRUCTURALLY-uninstallable (⊘) plugins.
   *  The resolver `unavailable` bucket only -- it excludes the not-installed
   *  `partially-available` rows (those are reached by `partially-available`). */
  readonly unavailable?: boolean;
  /** LIST-01 / D-67-01 union filter: include NOT-installed plugins that resolve
   *  `partially-available` (the partially-available candidates). Keys on the internal
   *  resolver bucket, not the `(unavailable)` render token. */
  readonly partial?: boolean;
  /** RSTA-07 / D-80-07 / PL-1 union filter: include the `(remote)` bucket -- a
   *  not-installed git source with no materialized clone. Joins the PL-1 filter
   *  family (`--installed` / `--available` / `--unavailable` / `--partial`). */
  readonly remote?: boolean;
  /** MREC-03 / D-P3-05: the active MCP implementation, whose view each row
   *  shows. A caller with a run passes `run.softDeps.mcpImplementation`. */
  readonly mcpImplementation: ActiveMcpImplementation;
  /** SCACHE-01: holds what the plugin files say. A caller that passes none gets direct reads. */
  readonly completionCache?: CompletionCache | undefined;
  /**
   * SRCH-04 / SRCH-05: names the plugins whose rows the source composes. The
   * source asks it once per enumerated marketplace record, before it composes
   * any row of that record. A caller that passes none gets every row, which is
   * what `list`, `browse`, and the LLM list tool do.
   *
   * SRCH-09: the call also names its row candidates, the rows the source
   * composes for this record when they are selected, in compose order: the
   * installed records first, then the catalog entries the block offers. A
   * caller can rank them before it selects. After a catalog change, ranking
   * can cost as much as listing every plugin (D-CPL5-05).
   */
  readonly select?: (input: {
    readonly pluginScope: Scope;
    readonly mpName: string;
    readonly candidates: readonly {
      readonly name: string;
      readonly display: () => ReturnType<typeof readRowTexts>;
      readonly source?: unknown;
      readonly installed: boolean;
    }[];
  }) => Promise<ReadonlySet<string>>;
}

/**
 * Options bag for {@link listPlugins}. The edge layer constructs this
 * from `/claude:plugin list` argv parsing; the MCP implementation comes from
 * the run. The list command shows every row, so it takes no selection.
 */
export interface ListPluginsOptions extends Omit<
  PluginListPayloadOptions,
  "mcpImplementation" | "select"
> {
  /**
   * D-05: the command run. Resolve composes each row's soft-dependency
   * markers from `PluginInstalledMessage.dependencies` and the run's snapshot.
   */
  readonly run: NotificationRun;
  readonly dataSize?: string | true;
}

/**
 * PL-1 / LIST-01: when ALL filter flags are absent or false, show every bucket.
 * When any one is true, show UNION of the selected buckets.
 */
function filtersPassive(opts: PluginListPayloadOptions): boolean {
  return ![
    opts.enabled,
    opts.disabled,
    opts.installed,
    opts.available,
    opts.unavailable,
    opts.partial,
    opts.remote,
  ].includes(true);
}

/**
 * PL-1 / LIST-01 / D-67-01 filter predicate. `status` is the render status;
 * `bucket` is the internal resolver-state bucket (only meaningful for
 * not-installed rows, where the render `(unavailable)` token is ambiguous
 * between `partially-available` and `unavailable`). Installed-inventory rows
 * pass `installed-inventory` and are matched on `status`.
 */
function shouldShow(
  opts: PluginListPayloadOptions,
  status: PluginRenderStatus,
  bucket: FilterBucket,
): boolean {
  if (bucket === "installed-inventory" && (status === "disabled" ? opts.disabled : opts.enabled)) {
    return true;
  }

  if (filtersPassive(opts)) {
    return true;
  }

  // `--installed` spans the full installed inventory -- the steady-state
  // `installed`/`upgradable`/`disabled` rows PLUS the derived partial states
  // (partially-installed reached here, NOT via `--partial`, per D-67-01). This
  // mirrors the fold-carryover filter's installed-inventory set.
  if (
    opts.installed === true &&
    (status === "installed" ||
      status === "upgradable" ||
      status === "disabled" ||
      status === "partially-installed" ||
      status === "partially-upgradable")
  ) {
    return true;
  }

  if (opts.available === true && status === "available") {
    return true;
  }

  // RSTA-07: `--remote` selects the `(remote)` bucket -- a not-installed git
  // source with no materialized clone. A cold git source carries render
  // status `"remote"` and bucket `"remote"`, so it does not pass the
  // `--available` arm above.
  if (opts.remote === true && bucket === "remote") {
    return true;
  }

  // D-67-01: `--partial` selects not-installed plugins that resolve
  // `partially-available`, keyed on the pre-collapse resolver bucket (the row renders
  // the de-collapsed `(partially-available)` / `⊖` token per USTAT-01).
  if (opts.partial === true && bucket === "partially-available") {
    return true;
  }

  // `--unavailable` narrows to the `unavailable` bucket only, for either
  // cause (D-NSC-01) --
  // the not-installed `partially-available` rows (now a distinct `(partially-available)` token)
  // are excluded.
  if (opts.unavailable === true && bucket === "unavailable") {
    return true;
  }

  return false;
}

/**
 * Reasons emitted by the list orchestrator. The resolver-narrowing path
 * produces `unsupported hooks` / `lsp` / `unsupported source`; the
 * probe-error path produces `invalid manifest` / `permission denied` /
 * `source missing` / `unreadable` / `unparseable`. All values are members
 * of the closed `Reason` set so the renderer accepts them unchanged
 * (D-48-B IN-02: `invalid manifest` joined the probe-error path for the
 * schema-invalid manifest case).
 */
type ListReason =
  | "unsupported hooks"
  | "lsp"
  | "unsupported source"
  | "invalid manifest"
  | "permission denied"
  | "source missing"
  | "unreadable"
  | "unparseable";

type RowCandidate = Parameters<
  NonNullable<PluginListPayloadOptions["select"]>
>[0]["candidates"][number];

/**
 * The catalog entries a block offers as rows: none for the fold's clone,
 * whose folded rows are installed ones only (WR-02), or every entry that is
 * neither installed nor excluded.
 */
type CatalogOffer =
  | { readonly kind: "none" }
  | { readonly kind: "uninstalled"; readonly excluding: ReadonlySet<string> };

interface SelectionRecord {
  readonly pluginScope: Scope;
  readonly mpName: string;
  readonly mpRecord: ExtensionState["marketplaces"][string];
  readonly scopedManifest: ScopedManifest;
  readonly catalogOffer: CatalogOffer;
}

/** SRCH-09: the rows `enumerateMarketplacePlugins` composes when every name is selected. */
function rowCandidatesOf(record: SelectionRecord): RowCandidate[] {
  const { mpRecord, scopedManifest, catalogOffer } = record;
  const installedNames = Object.keys(mpRecord.plugins);
  const candidates: RowCandidate[] = installedNames.map((name) => {
    const lookup = manifestLookupFor(scopedManifest, name);
    return {
      name,
      ...(lookup.kind === "declared" && { source: lookup.entry.source }),
      display: () =>
        lookup.kind === "declared"
          ? readRowTexts(lookup.entry, scopedManifest.factOf)
          : Promise.resolve({}),
      installed: true,
    };
  });
  if (!scopedManifest.ok || catalogOffer.kind === "none") {
    return candidates;
  }

  const installed = new Set(installedNames);
  for (const entry of scopedManifest.manifest.plugins) {
    if (!installed.has(entry.name) && !catalogOffer.excluding.has(entry.name)) {
      candidates.push({
        name: entry.name,
        source: entry.source,
        display: () => readRowTexts(entry, scopedManifest.factOf),
        installed: false,
      });
    }
  }

  return candidates;
}

/** SPD-01: the caller's selection for one marketplace record, as a name predicate. */
async function selectionOf(
  opts: PluginListPayloadOptions,
  record: SelectionRecord,
): Promise<(name: string) => boolean> {
  if (opts.select === undefined) {
    return () => true;
  }

  const { pluginScope, mpName } = record;
  const picked = await opts.select({ pluginScope, mpName, candidates: rowCandidatesOf(record) });
  return (name) => picked.has(name);
}

/**
 * Enumerate plugin notification messages for a single (marketplace-record,
 * plugin-scope) pair. Walks the marketplace's installed plugin records
 * first, then the manifest entries that are NOT installed (available /
 * unavailable buckets).
 *
 * `mpRecord` is the marketplace record from `<pluginScope>`'s state;
 * `pluginScope` is the scope under which the plugins are installed (the
 * `[<scope>]` bracket on each plugin row reflects this -- D-13-18 -- via
 * the renderer's orphan-fold rule).
 *
 * `marketplaceScope` is the scope of the OWNING marketplace block. When
 * `pluginScope === marketplaceScope` the plugin row OMITS its `scope`
 * field so the renderer suppresses the bracket; otherwise the row carries
 * the actual install scope.
 *
 * `excludeFromAvailable` is the set of plugin names that should NOT be
 * emitted as `(available)` rows because they are already installed in
 * the OTHER scope under the CLONED marketplace record (orphan-fold rule).
 *
 * `scopedManifest` is the WHOLE manifest-load result rather than the manifest
 * alone (D-95-04): the installed rows must tell "the manifest omits this
 * record" apart from "the manifest could not be read". A caller that could
 * pass a manifest and a separate consistency flag is the drift shape that
 * produced the BOUND-03 defect, so there is one discriminated value, not two.
 *
 * `selected` is the caller's selection for this record (`selectionOf`).
 *
 * Returns the rows in stable (state-iteration + manifest-order) order;
 * the orchestrator applies the final MSG-GR-3 sort at the block boundary.
 */
async function enumerateMarketplacePlugins(args: {
  opts: PluginListPayloadOptions;
  mpName: string;
  mpRecord: ExtensionState["marketplaces"][string];
  pluginScope: Scope;
  marketplaceScope: Scope;
  scopedManifest: ScopedManifest;
  selected: (name: string) => boolean;
  /**
   * DFEN-04: the PLUGIN scope's merged base+local config view. Candidate rows
   * read the user's `enabled` opinion out of it -- see `availableRowMessage`.
   */
  pluginScopeConfig: MergedConfig;
  /** D-PO1-08: the option values that the user saved, which decide the reason of a row's options. */
  saved: SavedOptions;
  excludeFromAvailable?: ReadonlySet<string> | undefined;
}): Promise<PayloadListMsg[]> {
  const {
    opts,
    mpName,
    mpRecord,
    pluginScope,
    marketplaceScope,
    scopedManifest,
    selected,
    pluginScopeConfig,
    saved,
    excludeFromAvailable = new Set<string>(),
  } = args;
  const rows: PayloadListMsg[] = [];
  const installedRecords = mpRecord.plugins;
  // Every installed name, selected or not: an unselected installed plugin
  // must not come back as an `(available)` row either.
  const installedNames = new Set(Object.keys(installedRecords));

  // Installed bucket.
  for (const pluginName of Object.keys(installedRecords).filter(selected)) {
    const lookup = manifestLookupFor(scopedManifest, pluginName);
    const catalogNote =
      scopedManifest.ok && lookup.kind === "absent" ? scopedManifest.noteOf(pluginName) : undefined;
    // eslint-disable-next-line no-await-in-loop -- bounded by the marketplace's installed records, one row each
    const row = await composeInstalledListRow({
      pluginName,
      pluginScope,
      marketplaceScope,
      marketplace: mpRecord,
      lookup,
      ...(catalogNote !== undefined && { catalogNote }),
      cwd: opts.cwd,
      mcpImplementation: opts.mcpImplementation,
      factOf: scopedManifest.factOf,
      saved: saved.of(optionOwnerOf(pluginName, mpRecord)),
    });
    // Installed-inventory rows are matched on render status; the resolver
    // bucket is not consulted for them (D-67-01).
    if (shouldShow(opts, row.status, "installed-inventory")) {
      rows.push(row);
    }
  }

  // Available / unavailable buckets (manifest entries not in state).
  if (!scopedManifest.ok) {
    return rows;
  }

  for (const manifestEntry of scopedManifest.manifest.plugins.filter((entry) =>
    selected(entry.name),
  )) {
    if (installedNames.has(manifestEntry.name)) {
      continue;
    }

    if (excludeFromAvailable.has(manifestEntry.name)) {
      // Already installed in the OTHER scope under a CLONED marketplace
      // record (orphan-fold rule). The folded `(installed)` row carries
      // the plugin's actual install scope (D-13-18); we suppress the
      // duplicate `(available)` enumeration so the block matches the
      // catalog `project-orphan-folded` form.
      continue;
    }

    // eslint-disable-next-line no-await-in-loop -- bounded by the manifest's uninstalled entries, one fact read each
    const fact = await scopedManifest.factOf(manifestEntry);
    // DFEN-04 / D-01: the config key is the flat `<plugin>@<marketplace>` form,
    // and the merged view reads `enabled` field by field, as the install's
    // precedence read does (LAYER-09 / DFEN-05): a local entry's explicit
    // `enabled` wins, and a local entry without one keeps the base value.
    const { message: row, bucket } = availableRowMessage(
      manifestEntry,
      fact,
      ownValue(pluginScopeConfig.plugins, `${manifestEntry.name}@${mpName}`)?.entry.enabled,
    );
    if (shouldShow(opts, row.status, bucket)) {
      rows.push(row);
    }
  }

  await scopedManifest.save();
  return rows;
}

/**
 * The outcome of one marketplace-manifest read, DISCRIMINATED on `ok` so
 * "loaded" and "could not be read" are a single state rather than a manifest
 * plus a separate flag that can drift out of agreement (BOUND-03 / D-95-04).
 * `ok: false` is the ONLY state in which an absence claim is unsupported, so
 * the enumerator tests it once. The failure arm carries no message: BOUND-03 /
 * D-95-05 keeps the bare `(installed)` row and suppresses only the unverified
 * claim, so nothing on this surface renders a read failure's text. Its
 * `factOf` reads the plugin files directly. A catalog that could not be read
 * gives no entry, so no row asks for a fact.
 */
type ScopedManifest =
  ({ readonly ok: true } & CatalogFacts) | ({ readonly ok: false } & Pick<CatalogFacts, "factOf">);

/**
 * Resolve one installed record against its marketplace's manifest read.
 *
 * BOUND-03 / D-95-05: a failed read is `unverified`, so the row keeps its bare
 * `(installed)` form -- the row is preserved and only the unverified claim is
 * suppressed. That arm is decided HERE and stays here: list is the only surface
 * that continues rendering past a failed read, so it is an I/O fact about this
 * surface, not a membership fact the domain rule could hold.
 *
 * INV-01: a successful read that omits the record IS an absence, on the fold
 * path as much as on a same-scope block. That half is `lookupDeclaredPlugin`
 * (D-99-02a) -- the one writing of exact string identity, shared with `info`
 * and `update` so no surface can judge absence by a different rule.
 */
function manifestLookupFor(scopedManifest: ScopedManifest, pluginName: string): ManifestLookup {
  if (!scopedManifest.ok) {
    return { kind: "unverified" };
  }

  return lookupDeclaredPlugin(scopedManifest.manifest, pluginName);
}

/**
 * Read the manifest THIS marketplace record names. The record's own manifest
 * is the authority for every claim the record's rows make about manifest
 * membership (INV-01), including on the cross-scope orphan fold: a folded row
 * describes the project-scope record, so its absence is judged against the
 * manifest that record points at, not against the user block's header path.
 *
 * D-96-02 settles the scope of that authority: a folded row describes its own
 * record's manifest for ALL of its facts -- the absence claim, the upgradable
 * derivation and the description -- because all three read the single
 * {@link ManifestLookup} value produced for that manifest, which makes
 * disagreement between them unrepresentable. BOUND-01 is the other half: a
 * marketplace whose OWN manifest cannot be read renders the bare `(failed)`
 * header with no child rows, folded rows included.
 */
async function loadMarketplaceManifestSoftly(
  opts: PluginListPayloadOptions,
  scope: Scope,
  mpRecord: ExtensionState["marketplaces"][string],
): Promise<ScopedManifest> {
  const source = mpRecord.source as ParsedSource;
  const factSource = {
    // RSTA-01 / NFR-5: with the record's own scope, the git-source presence
    // probe reads that scope's clones from disk (no network).
    locations: locationsFor(scope, opts.cwd),
    marketplace: mpRecord,
    // MREC-03: the `--partial` bucket keys on the same view as the row.
    mcpImplementation: opts.mcpImplementation,
  };
  try {
    const catalog = await readCatalogFacts({
      ...factSource,
      // D-PS-15: no check value shows an edit in the user's own folder.
      completionCache: source.kind === "path" ? undefined : opts.completionCache,
    });
    // D-PL5-28: a marketplace Claude Code refuses reads as a failed one.
    assertRecordedMarketplaceName(mpRecord.name, source, catalog.manifest.name);
    return { ok: true, ...catalog };
  } catch (err) {
    // BOUND-03 / D-95-05: the failure stays off every rendered row (the
    // marketplace header's bare `(failed)` form and the per-plugin
    // `unverified` arm both suppress the reason deliberately), so this is
    // debug-only -- otherwise a corrupt/unreadable manifest.json left no
    // trace anywhere.
    hookDebugLog(`list: manifest load failed for ${mpRecord.manifestPath}: ${errorMessage(err)}`);
    return { ok: false, factOf: pluginFactReader(factSource) };
  }
}

/**
 * D-13-17 / D-13-19 fold rule. For a USER-scope marketplace `<mp>` that
 * has no matching PROJECT-scope marketplace record, the orphan rule folds
 * project-scope plugin records keyed by `<mp>` under the user-scope header.
 *
 * State-shape observation: a project-scope plugin installed from a
 * user-scope marketplace causes the install orchestrator to clone the
 * marketplace record into the project scope. The orphan condition is:
 *   - A PROJECT-scope marketplace `<mp>` EXISTS in project state (cloned
 *     from user scope at install time) AND
 *   - A USER-scope marketplace `<mp>` ALSO exists in user state AND
 *   - The two records reference the SAME marketplace source (same
 *     `marketplaceRoot`).
 *
 * This treatment matches the catalog `project-orphan-folded` state
 * (docs/output-catalog.md:184-196) and the `same-plugin-both-scopes`
 * state (lines 168-182).
 */
interface BuiltMarketplace {
  readonly mp: MarketplaceRows<PayloadListMsg>;
  readonly emitScope: Scope;
}

const EMPTY_ORPHAN_FOLD: OrphanFold = { folded: [], foldedNames: new Set() };

/**
 * D-13-17 / D-13-18 orphan fold: carry the project-scope installed rows under
 * the user-scope marketplace header when the project record is a CLONE of the
 * user record. Each folded row keeps `scope: "project"` -- its ACTUAL install
 * scope -- which the renderer's orphan-fold rule surfaces as the `[project]`
 * bracket when `p.scope !== mp.scope`.
 *
 * BOUND-03 / D-95-04: the WHOLE manifest load result is bound, not just
 * `manifest`. Taking `manifest` alone dropped the load-failure state and let a
 * folded row claim an absence about a project-side manifest that never parsed.
 * INV-01: the project record's OWN manifest is the authority for its rows'
 * absence claims, because the folded row is a statement about that record.
 *
 * WR-02: the carry-over is filtered to installed-inventory rows only. The
 * project-side enumeration also returns `available` and `unavailable` bucket
 * rows from the same shared manifest (cloned `marketplaceRoot`), and folding
 * those into the user-scope block would duplicate every manifest-listed plugin
 * not installed in either scope -- one row from each side's enumeration. The
 * documented fold semantic is "fold installed records from the other scope".
 *
 * RLD-04 / CR-01: the filter discriminates on `installed` (which
 * `composeInstalledListRow` emits with `needsReload: false` for steady-state
 * inventory) plus `upgradable` and the ENBL-04 `disabled` arm, so orphan-folded
 * rows survive. A disabled record IS an installed record -- dropping it would
 * both hide the row and let the user-side enumeration re-emit the plugin as a
 * duplicate `(available)`. FSTAT-02 / FSTAT-04 / D-66-01 / D-66-02: the derived
 * `partially-installed` / `partially-upgradable` rows are recorded-installed
 * inventory and join for the same reason. Regressions: the CMC-21 / D-13-17
 * fold scenarios of features/plugin/list.feature and the "CR-01 / G-21-01
 * fold-carryover" case in test/orchestrators/plugin/list-flow.test.ts.
 */
async function computeOrphanFold(
  opts: PluginListPayloadOptions,
  mpName: string,
  projectMp: ExtensionState["marketplaces"][string],
  /**
   * DFEN-04: the PROJECT scope's merged config view. The folded rows are
   * project-scope rows, so the `enabled` opinion they read must come from the
   * project scope's config, not the user scope's.
   */
  projectConfig: MergedConfig,
  userScopedManifest: ScopedManifest,
  saved: SavedOptions,
): Promise<OrphanFold> {
  // BOUND-01: the user block's failed header discards every folded row, so
  // the clone's rows and its selection call are never needed.
  if (!userScopedManifest.ok) {
    return EMPTY_ORPHAN_FOLD;
  }

  const projectScopedManifest = await loadMarketplaceManifestSoftly(opts, "project", projectMp);
  const selected = await selectionOf(opts, {
    pluginScope: "project",
    mpName,
    mpRecord: projectMp,
    scopedManifest: projectScopedManifest,
    catalogOffer: { kind: "none" },
  });
  const projectSideRows = await enumerateMarketplacePlugins({
    opts,
    mpName,
    mpRecord: projectMp,
    pluginScope: "project",
    marketplaceScope: "user",
    scopedManifest: projectScopedManifest,
    selected,
    pluginScopeConfig: projectConfig,
    saved,
  });
  const fold = foldOrphanListRows(projectSideRows);
  // SRCH-04 / SRCH-10: every installed row passes a filter that shows
  // installed rows and no other, so with no selection `list` folds either
  // every installed record of the clone or none. An unselected one counts as
  // folded under the same flags, so the user block offers it as `(available)`
  // exactly when `list` does.
  const unselected =
    filtersPassive(opts) || opts.installed === true
      ? Object.keys(projectMp.plugins).filter((name) => !selected(name))
      : [];
  return { folded: fold.folded, foldedNames: new Set([...fold.foldedNames, ...unselected]) };
}

async function buildMarketplaceMessage(args: {
  opts: PluginListPayloadOptions;
  mpName: string;
  mpScope: Scope;
  mpRecord: ExtensionState["marketplaces"][string];
  /**
   * The WHOLE load result of `mpRecord`'s catalog: the same value feeds the
   * failed-header guard below and the enumeration's absence gate (D-95-04).
   */
  scopedManifest: ScopedManifest;
  /** SPLIT-01 rewire: autoupdate read from MergedConfig at the caller. */
  autoupdate: boolean;
  /** DFEN-04: `mpScope`'s merged config view -- the enumeration's plugin scope. */
  scopeConfig: MergedConfig;
  saved: SavedOptions;
  extraPlugins: readonly PayloadListMsg[];
  excludeFromAvailable?: ReadonlySet<string>;
}): Promise<BuiltMarketplace> {
  const {
    opts,
    mpName,
    mpScope,
    mpRecord,
    scopedManifest,
    autoupdate,
    scopeConfig,
    saved,
    extraPlugins,
    excludeFromAvailable = new Set<string>(),
  } = args;

  // Unparseable manifest: catalog `unparseable-mp` form (lines 215-226)
  // -- bare `(failed)` marketplace header with `plugins: []`. No
  // `causeTrailer` per the catalog "notify() does not emit a
  // marketplace-level cause: trailer for failed marketplaces with empty
  // plugins: []" contract. The autoupdate detail also drops on failure --
  // `notification-grammar.ts::renderMpHeader`'s failed-status arm emits a
  // bare header with no `<autoupdate>` marker.
  if (!scopedManifest.ok) {
    return {
      mp: {
        name: mpName,
        scope: mpScope,
        status: "failed",
        // D-03: a failed marketplace header on the list surface -> error.
        severity: "error",
        plugins: [],
      },
      emitScope: mpScope,
    };
  }

  // Normal header + enumerated plugins (own scope) + folded extras.
  const ownPlugins = await enumerateMarketplacePlugins({
    opts,
    mpName,
    mpRecord,
    pluginScope: mpScope,
    marketplaceScope: mpScope,
    scopedManifest,
    selected: await selectionOf(opts, {
      pluginScope: mpScope,
      mpName,
      mpRecord,
      scopedManifest,
      catalogOffer: { kind: "uninstalled", excluding: excludeFromAvailable },
    }),
    pluginScopeConfig: scopeConfig,
    saved,
    excludeFromAvailable,
  });
  const merged: readonly PayloadListMsg[] = [...ownPlugins, ...extraPlugins];

  // `details` is OPTIONAL and INDEPENDENT of status per D-15-06. The
  // plugin-list surface carries only the `autoupdate` marker;
  // `lastUpdatedAt` is NOT surfaced on the plugin-list rendering (it lives
  // on the marketplace-list surface only). Include `details` ONLY when
  // `autoupdate === true`, and inside `details` carry ONLY `autoupdate`.
  // `lastUpdatedAt` is intentionally omitted so the renderer's
  // `<last-updated <iso>>` token never emits on this surface. Catalog
  // reference: every `/claude:plugin list` fixture at
  // docs/output-catalog.md:139-263 has `details: { autoupdate: true }` --
  // no `lastUpdatedAt` field.
  const detailsField: { readonly details?: Pick<MarketplaceDetails, "autoupdate"> } = autoupdate
    ? { details: { autoupdate: true } }
    : {};

  return {
    mp: {
      name: mpName,
      scope: mpScope,
      ...detailsField,
      plugins: merged,
    },
    emitScope: mpScope,
  };
}

/**
 * D-13-17 / LST-05: the orphan fold serves the both-scopes view only. Under
 * `--scope`, a project clone of a user marketplace is that scope's own block.
 */
function foldsInBothScopeView(
  opts: PluginListPayloadOptions,
  projectMp: ExtensionState["marketplaces"][string] | undefined,
  userMp: ExtensionState["marketplaces"][string] | undefined,
): projectMp is ExtensionState["marketplaces"][string] {
  return opts.scope === undefined && isOrphanMarketplaceClone(projectMp, userMp);
}

function userListState(
  opts: PluginListPayloadOptions,
  userStore: ExtensionState,
  projectMerged: MergedConfig,
): ExtensionState {
  const hidden = projectDisables(projectMerged);
  return opts.scope === undefined && hidden.size > 0 && opts.ctx.isProjectTrusted()
    ? withProjectDisables(userStore, hidden)
    : userStore;
}

/**
 * D-02: pure payload builder for the cross-scope
 * plugin list. Reads BOTH scopes' state regardless of `opts.scope` -- the
 * fold rule needs visibility into both; final scope-filtering applies AFTER
 * the blocks are constructed. `readSaved` reads the option values that the user
 * saved, once for every row of the run (D-PO1-08).
 */
export async function loadPluginListPayload(
  opts: PluginListPayloadOptions,
  readSaved: typeof readSavedOptions = readSavedOptions,
): Promise<readonly MarketplaceRows<Exclude<ListMsg, { status: "failed" }>>[]> {
  // D-13-19: read both scopes' state.
  const userLocations = locationsFor("user", opts.cwd);
  const projectLocations = locationsFor("project", opts.cwd);
  const [userStore, projectState, userOutcome, projectOutcome, saved] = await Promise.all([
    loadState(userLocations.extensionRoot),
    loadState(projectLocations.extensionRoot),
    // SPLIT-01 rewire: autoupdate lives in claude-plugins.json (config).
    // Pre-compute the merged view per scope ONCE before the fold loops below.
    loadMergedScopeConfig(userLocations),
    loadMergedScopeConfig(projectLocations),
    readSaved(userLocations),
  ]);
  const userMerged = userOutcome.merged;
  const projectMerged = projectOutcome.merged;
  const userState = userListState(opts, userStore, projectMerged);

  const blocks: BuiltMarketplace[] = [];

  // 1. Project-scope marketplace records.
  for (const [mpName, mpRecord] of Object.entries(projectState.marketplaces)) {
    if (opts.marketplace !== undefined && opts.marketplace !== mpName) {
      continue;
    }

    const userMp = ownValue(userState.marketplaces, mpName);
    // Orphan-fold rule: if the project-scope record is a CLONE of the
    // user-scope record (same marketplaceRoot), DO NOT emit a separate
    // project-scope block. The project-scope plugins fold under the
    // user-scope header below. The fold serves the both-scopes view only.
    if (foldsInBothScopeView(opts, mpRecord, userMp)) {
      continue;
    }

    // eslint-disable-next-line no-await-in-loop -- bounded by the project marketplaces, one catalog read each
    const scopedManifest = await loadMarketplaceManifestSoftly(opts, "project", mpRecord);
    // eslint-disable-next-line no-await-in-loop -- bounded by the project marketplaces, one block build each
    const built = await buildMarketplaceMessage({
      opts,
      mpName,
      mpScope: "project",
      mpRecord,
      scopedManifest,
      autoupdate:
        !hasInvalidConfigLayer(projectOutcome) &&
        effectiveMarketplaceAutoupdate(
          mpName,
          ownValue(projectMerged.marketplaces, mpName)?.entry.autoupdate,
        ),
      scopeConfig: projectMerged,
      saved,
      extraPlugins: [],
    });
    blocks.push(built);
  }

  // 2. User-scope marketplace records (with optional orphan fold).
  for (const [mpName, mpRecord] of Object.entries(userState.marketplaces)) {
    if (opts.marketplace !== undefined && opts.marketplace !== mpName) {
      continue;
    }

    // Fold orphan project plugins iff the matching project-scope record
    // is a clone (per D-13-17 semantics) and exists, in the both-scopes view.
    const projectMp = ownValue(projectState.marketplaces, mpName);
    // eslint-disable-next-line no-await-in-loop -- bounded by the user marketplaces, one catalog read each
    const scopedManifest = await loadMarketplaceManifestSoftly(opts, "user", mpRecord);
    const { folded, foldedNames } = foldsInBothScopeView(opts, projectMp, mpRecord)
      ? // eslint-disable-next-line no-await-in-loop -- bounded by the user marketplaces, one orphan fold each
        await computeOrphanFold(opts, mpName, projectMp, projectMerged, scopedManifest, saved)
      : EMPTY_ORPHAN_FOLD;

    // eslint-disable-next-line no-await-in-loop -- bounded by the user marketplaces, one block build each
    const built = await buildMarketplaceMessage({
      opts,
      mpName,
      mpScope: "user",
      mpRecord,
      scopedManifest,
      autoupdate:
        !hasInvalidConfigLayer(userOutcome) &&
        effectiveMarketplaceAutoupdate(
          mpName,
          ownValue(userMerged.marketplaces, mpName)?.entry.autoupdate,
        ),
      scopeConfig: userMerged,
      saved,
      extraPlugins: folded,
      excludeFromAvailable: foldedNames,
    });
    blocks.push(built);
  }

  // SC-6 / LST-05 scope narrowing: with the fold off, each block lists one
  // scope's own records and candidates, so `--scope` keeps that scope's
  // installations by keeping that scope's blocks. A project record cloned
  // from a user marketplace (D-MF-04) shows under its own project header.
  const filtered =
    opts.scope === undefined ? blocks : blocks.filter((b) => b.emitScope === opts.scope);

  // MSG-GR-3 / CMC-03 sort: pre-sort the marketplace blocks AND the plugin
  // rows within each block at the orchestrator boundary per D-13-19
  // (CMC-03). : notify does NOT sort -- the caller owns iteration
  // order. Name primary case-insensitive, scope secondary
  // project-before-user.
  return orderPluginListBlocks(filtered.map(({ mp }) => mp));
}

/**
 * WR-03: dedicated closed-set Reason narrower for orchestrator-level list
 * failures. Mirrors the `update.ts::narrowDirectFailReason` precedent:
 * errno-bearing FS errors map to the closed Reason that names the cause
 * class (`permission denied` / `source missing`); `SyntaxError` maps to
 * `unparseable` (state.json schema validation throws or JSON.parse
 * failures); the permissive fallback is `unreadable`.
 *
 * Distinct from `narrowProbeError`: that helper classifies per-row
 * resolver probe failures (NOT orchestrator-level list failures). Using
 * `narrowProbeError` for the catch path conflated two failure surfaces --
 * a `loadState` permission error here would surface as `{unreadable}`
 * which semantically describes a resolver probe failure, not a list
 * orchestration failure. The narrower here returns closed-set Reasons
 * accurate to the list-orchestration failure modes (loadState /
 * loadManifest / cross-scope walk throws).
 */
function narrowListFailReason(err: unknown): ListReason {
  return sharedNarrowProbeError(err);
}

/**
 * WR-03: synthetic identities used by the list-orchestration catch path.
 * Held as module-level constants so tests can assert against them and
 * future changes are gated behind a single edit point. Both render under
 * the cascade grammar as parens-wrapped tokens -- the renderer does
 * not special-case parens, so the visual marker reads as "synthetic
 * placeholder" to an operator scanning output.
 */
const SYNTHETIC_LIST_FAILURE_MARKETPLACE_NAME = "(list)";
const SYNTHETIC_LIST_FAILURE_PLUGIN_NAME = "(list)";

/**
 * PL-3: a named marketplace must be recorded in a consulted scope, the same
 * presence test `plugin info` and `marketplace info` apply before they fail
 * with `{marketplace not added}`.
 */
async function marketplaceAdded(opts: ListPluginsOptions, marketplace: string): Promise<boolean> {
  const found = await collectMarketplaceRecordsByScope({
    cwd: opts.cwd,
    scope: opts.scope,
    marketplace,
  });
  return found.length > 0;
}

/**
 * D-06 orchestrator entrypoint. Read-only listing of plugins. Constructs
 * the `NotificationMessage` payload inline and forwards it to a single
 * `notifyWithContext(ctx, run, ...)` call per orchestration arm (success or
 * failure). A named marketplace that no consulted scope records instead
 * emits one `marketplace-not-added` result through `notify()` (PL-3). The
 * command run carries the soft-dependency snapshot (D-05), and
 * resolve composes the per-row `{requires pi-subagents}` /
 * `{requires pi-mcp-adapter}` markers from it when (declares AND companion unloaded).
 */
export async function listPlugins(opts: ListPluginsOptions): Promise<void> {
  const { ctx, run } = opts;
  try {
    if (opts.marketplace !== undefined && !(await marketplaceAdded(opts, opts.marketplace))) {
      notify(
        ctx,
        run,
        marketplaceNotAddedMessage({
          name: opts.marketplace,
          scope: opts.scope,
          ...(await crossScopeFlag({
            cwd: opts.cwd,
            marketplace: opts.marketplace,
            scope: opts.scope,
          })),
        }),
      );
      return;
    }

    // OUT-07 / D-12: the list surface is a bulk op, so its row slot is typed
    // `Plural<Row>` (a readonly array). Additive typing only.
    // WR-01: loadPluginListPayload is typed to `MarketplaceRows<ListMsg>`, so the
    // annotation holds without a cast -- every plugin row it emits is a ListMsg
    // member by construction.
    const marketplaces = await loadPluginListPayload({
      ...opts,
      mcpImplementation: run.softDeps.mcpImplementation,
    });
    if (run.jsonResult) {
      run.jsonResult.inventory = await pluginInventory(marketplaces, opts);
      return;
    }

    // notify call mirrors the recipe at
    // orchestrators/plugin/uninstall.ts; list-flow.ts substitutes the
    // list-surface plugin variants (available / unavailable / upgradable
    // / installed) per D-19-02. Severity (info; omitted 2nd arg) and
    // the `/reload to pick up changes` trailer are computed by the cascade
    // seam (the trailer fires when at least one
    // installed/updated/reinstalled/uninstalled plugin row is present;
    // pure available/unavailable/upgradable lists emit no trailer).
    notifyWithContext(ctx, run, LIST_CONTEXT, marketplaces, undefined, "plural");
  } catch (err) {
    // Aggregate list-failure path. The list surface has no dedicated
    // catalog state for orchestrator-level failure (D-19-03 Option B):
    // construct a synthetic
    // `MarketplaceNotificationMessage` carrying a single
    // `PluginFailedMessage` so the renderer's 4-space-indent cause
    // chain surfaces the diagnostic verbatim. Severity is
    // computed as "error" by notify (any failed plugin row
    // -> error); no reload-hint (failed is not in the
    // state-changing variant set).
    //
    // WR-03: use the dedicated `narrowListFailReason` instead of
    // `narrowProbeError`. The two failure surfaces have different
    // semantics -- `narrowProbeError` classifies per-row resolver probe
    // failures (where `unreadable` means "we could not read the plugin
    // source"); `narrowListFailReason` classifies list-orchestration
    // failures (where `unreadable` means "we could not load state.json
    // or walk the marketplace records"). Both share the closed-set
    // `ListReason` codomain so the renderer accepts the result unchanged.
    const cause = err instanceof Error ? err : new Error(errorMessage(err));
    const failedRow: PluginFailedMessage = {
      status: "failed",
      name: SYNTHETIC_LIST_FAILURE_PLUGIN_NAME,
      reasons: [narrowListFailReason(err)],
      cause,
      // D-03/D-06: a synthetic list-failure row -> error, no reload.
      severity: "error",
      needsReload: false,
    };
    const mp: MarketplaceRows<ListMsg> = {
      // WR-03: the `MarketplaceNotificationMessage` shape does not support
      // a failure-trailer channel separate from the marketplace-row form,
      // so use a conspicuously-synthetic placeholder name (mirrors the
      // `(reinstall)` / `(update)` precedent in reinstall.ts / update.ts).
      // The cause-chain trailer carries the actual diagnostic text via the
      // failedRow's `cause` field.
      name: SYNTHETIC_LIST_FAILURE_MARKETPLACE_NAME,
      scope: opts.scope ?? "user",
      plugins: [failedRow],
    };
    // OUT-07 / D-12: cardinality follows the list invocation, not the number
    // of rows produced by this failure arm. It remains a plural operation even
    // though the synthetic failure occupies one marketplace block.
    const failureRows: Plural<MarketplaceRows<ListMsg>> = [mp];
    notifyWithContext(ctx, run, LIST_CONTEXT, failureRows, undefined, "plural");
  }
}
