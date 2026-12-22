import { needsPiSubagents } from "../../domain/components/hooks/pi-subagents-need.ts";
import { parsePluginSource } from "../../domain/source.ts";
import {
  declaredVersionWithPin,
  holdsListedDirectoryPin,
  isSameVersion,
} from "../../domain/version.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { isRecordedButDisabled, unreadableUserConfigOf } from "../../persistence/state-io.ts";
import { narrowUnsupportedKinds } from "../../shared/probe-classifiers.ts";
import { recordedServersSourceFor } from "../mcp/recorded-servers.ts";

import { resolveListCandidate } from "./list-candidate-version.ts";
import { readRecordMcpVerdict } from "./mcp-verdict-read.ts";
import { recordMcpDependency } from "./mcp-verdict.ts";
import { candidateFor, classifyInstalledRecord } from "./plugin-state-classifier.ts";

import type { ManifestLookup, ManifestPluginEntry } from "../../domain/manifest-lookup.ts";
import type {
  ActiveMcpImplementation,
  EffectiveMcpCompatibility,
  RecordedMcpServers,
} from "../../domain/mcp-implementation.ts";
import type { PluginInstallRecord } from "../../persistence/state-io.ts";
import type { Dependency } from "../../shared/concerns/soft-dep.ts";
import type {
  ContentReason,
  PluginDisabledMessage,
  PluginInstalledMessage,
  PluginPartiallyInstalledMessage,
  PluginPartiallyUpgradableMessage,
  PluginUpgradableMessage,
} from "../../shared/notification-types.ts";
import type { Scope } from "../../shared/types.ts";
import type { RecordedServersSource } from "../mcp/recorded-servers.ts";
import type { InstalledClassification, UpgradeCandidate } from "./plugin-state-classifier.ts";

export type InstalledListRow =
  | PluginDisabledMessage
  | PluginInstalledMessage
  | PluginPartiallyInstalledMessage
  | PluginPartiallyUpgradableMessage
  | PluginUpgradableMessage;

/** Facts required to project one recorded plugin into its list inventory row. */
export interface ComposeInstalledListRowOptions {
  readonly pluginName: string;
  readonly pluginScope: Scope;
  readonly marketplaceScope: Scope;
  /** The marketplace record from the plugin scope's state file, which lists the plugin (UF-1). */
  readonly marketplace: Parameters<typeof recordedServersSourceFor>[1];
  readonly lookup: ManifestLookup;
  readonly cwd: string;
  /** D-P3-05: the run's active MCP implementation, whose view the row shows. */
  readonly mcpImplementation: ActiveMcpImplementation;
}

/**
 * D-P3-10: the row's MCP dependency comes from the record's recorded servers,
 * not from the staged count, so it names the implementations that run them.
 */
function dependenciesFromRecord(
  record: PluginInstallRecord,
  recorded: RecordedMcpServers,
): readonly Dependency[] {
  const dependencies: Dependency[] = [];
  if (
    needsPiSubagents(
      record.resources.agents.length,
      record.hookEntries,
      record.forkCount ?? 0,
      record,
    )
  ) {
    dependencies.push("agents");
  }

  const mcp = recordMcpDependency(recorded, record);
  if (mcp !== false) {
    dependencies.push(mcp);
  }

  // WDEP-02: `workflows` pushes LAST, so a row that declares agents and mcp
  // renders the same two-marker brace whether or not it also declares workflows.
  if (record.resources.workflows.length > 0) {
    dependencies.push("workflows");
  }

  return dependencies;
}

/**
 * D-P3-07 / D-MB-07: a partially-installed row carries only its MCP
 * dependency, so its marker can name the implementation that runs a server
 * the active one blocks; agents and workflows markers stay off on it.
 */
function mcpOnlyDependencies(
  record: PluginInstallRecord,
  recorded: RecordedMcpServers,
): Pick<PluginPartiallyInstalledMessage, "dependencies"> {
  const mcp = recordMcpDependency(recorded, record);
  return mcp === false ? {} : { dependencies: [mcp] };
}

function partiallyInstalledReasons(
  effectiveUnsupported: readonly string[],
  notInManifest: boolean,
): PluginPartiallyInstalledMessage["reasons"] {
  const unsupported = narrowUnsupportedKinds(effectiveUnsupported);
  return notInManifest ? ["not in manifest", ...unsupported] : unsupported;
}

function disabledReasonsField(notInManifest: boolean): Pick<PluginDisabledMessage, "reasons"> {
  return notInManifest ? { reasons: ["not in manifest"] } : {};
}

/** GV-01: the entry's version as an install would record it, pin included. */
function catalogVersion(entry: ManifestPluginEntry, marketplaceName: string): string | undefined {
  return entry.version === undefined
    ? undefined
    : declaredVersionWithPin(entry.version, parsePluginSource(entry.source), marketplaceName);
}

/**
 * PL-5 / VER-01 / VER-02: whether a newer candidate exists, decided by the one
 * version rule rather than the entry alone. The candidate version is the one
 * the offline derivation gives the tree, else the entry's, with GV-01's pin,
 * when no candidate resolves (a cold git source, a throw, or a tree with no
 * version). The resolved verdict travels only when the row is upgradable; a
 * cold candidate or a throw carries none (the CR-01 "could not assert" degrade).
 * The verdict is the resolver's neutral one (D-P3-01); the list row takes the
 * active implementation's view of it. A plugin directory plugin that the
 * catalog lists at the commit its record holds is up to date, as `update`
 * reads it (GV-01).
 */
async function upgradeCandidate(
  manifestEntry: ManifestPluginEntry,
  source: RecordedServersSource,
): Promise<UpgradeCandidate> {
  const { marketplace } = source;
  if (
    holdsListedDirectoryPin(
      parsePluginSource(manifestEntry.source),
      marketplace.name,
      source.record.resolvedSha,
    )
  ) {
    return { upgradable: false };
  }

  const candidate = await resolveListCandidate(
    manifestEntry,
    {
      marketplaceRoot: marketplace.marketplaceRoot,
      marketplaceName: marketplace.name,
      marketplaceSource: marketplace.source,
    },
    source.locations,
  ).catch((): undefined => undefined);
  const resolved = candidate?.kind === "resolved" ? candidate : undefined;
  const version = resolved?.version ?? catalogVersion(manifestEntry, marketplace.name);
  // GV-01: Claude Code compares the recorded string with the catalog's, so a
  // record at a release tag's commit (`<v>-<commit 12>`) is not `<v>`.
  if (version === undefined || isSameVersion(source.record.version, version)) {
    return { upgradable: false };
  }

  return { upgradable: true, resolved: resolved?.resolved };
}

/**
 * One installed record as the active MCP implementation sees it. A disabled
 * record carries nothing more, because nothing more is read for it. Any other
 * record carries its classification and the facts the classification read.
 */
export type InstalledRecordView =
  | { readonly kind: "disabled" }
  | {
      readonly kind: "enabled";
      readonly status: InstalledClassification;
      readonly effective: EffectiveMcpCompatibility;
      readonly recorded: RecordedMcpServers;
      readonly candidate: UpgradeCandidate;
    };

/** The servers source of the row's plugin, read with the plugin scope's locations (UF-1). */
function rowSource(options: ComposeInstalledListRowOptions): RecordedServersSource {
  return recordedServersSourceFor(
    locationsFor(options.pluginScope, options.cwd),
    options.marketplace,
    options.pluginName,
  );
}

/**
 * D-P6-22 / MREC-03: the one classification of an installed record that
 * `list` and completion share, so the two cannot drift. A recorded-but-disabled
 * record is version-frozen (ENBL-04), so it answers `disabled` before any MCP
 * verdict read or candidate probe. Any other record joins its MCP verdict for
 * the active implementation (D-P3-04 / D-P3-05), read offline, with that
 * implementation's view of its upgrade candidate (`candidateFor`). The record
 * and its marketplace record are in the plugin scope's state file (UF-1).
 */
export async function classifyInstalledForImplementation(
  options: ComposeInstalledListRowOptions,
): Promise<InstalledRecordView> {
  return classifySource(rowSource(options), options);
}

/** `classifyInstalledForImplementation` over the source the row already built. */
async function classifySource(
  source: RecordedServersSource,
  options: ComposeInstalledListRowOptions,
): Promise<InstalledRecordView> {
  const { record } = source;
  const { lookup } = options;
  if (isRecordedButDisabled(record)) {
    return { kind: "disabled" };
  }

  const { effective, recorded } = await readRecordMcpVerdict(source, options.mcpImplementation);
  const candidate = candidateFor(
    lookup.kind === "declared"
      ? await upgradeCandidate(lookup.entry, source)
      : { upgradable: false },
    options.mcpImplementation,
  );
  const status = classifyInstalledRecord(
    { enabled: record.enabled, compatibility: { unsupported: effective.unsupported } },
    candidate,
  );

  return { kind: "enabled", status, effective, recorded, candidate };
}

/**
 * D-PG10-25: `row` with `unreadable` last in its reasons when the record's
 * stored options do not parse, whatever the row's status, so the inventory
 * shows the fault until a reinstall writes the options again.
 */
function withUnreadableOptions<R extends { readonly reasons?: readonly ContentReason[] }>(
  row: R,
  record: PluginInstallRecord,
): R {
  if (unreadableUserConfigOf(record) === undefined) {
    return row;
  }

  return { ...row, reasons: [...(row.reasons ?? []), "unreadable"] };
}

/** Composes one exact installed-inventory row without network access. */
export async function composeInstalledListRow(
  options: ComposeInstalledListRowOptions,
): Promise<InstalledListRow> {
  return withUnreadableOptions(await composeRecordRow(options), rowSource(options).record);
}

async function composeRecordRow(
  options: ComposeInstalledListRowOptions,
): Promise<InstalledListRow> {
  const { pluginName, pluginScope, marketplaceScope, lookup } = options;
  const source = rowSource(options);
  const { record } = source;
  const manifestEntry = lookup.kind === "declared" ? lookup.entry : undefined;
  const notInManifest = lookup.kind === "absent";
  const scopeField: { readonly scope?: Scope } =
    pluginScope === marketplaceScope ? {} : { scope: pluginScope };
  const descriptionField: { readonly description?: string } =
    manifestEntry?.description === undefined ? {} : { description: manifestEntry.description };
  const view = await classifySource(source, options);

  if (view.kind === "disabled") {
    return {
      status: "disabled",
      name: pluginName,
      version: record.version,
      ...scopeField,
      ...descriptionField,
      ...disabledReasonsField(notInManifest),
      severity: "info",
      needsReload: false,
    };
  }

  // D-P3-04 / D-P3-05: the record's MCP verdict for the active
  // implementation decides the row, so a switch needs no reinstall.
  const { status, effective, recorded, candidate } = view;
  const candidateResolved = candidate.upgradable ? candidate.resolved : undefined;

  if (status === "partially-installed" || status === "partially-installed-upgradable") {
    return {
      status: "partially-installed",
      name: pluginName,
      reasons: partiallyInstalledReasons(effective.unsupported, notInManifest),
      ...mcpOnlyDependencies(record, recorded),
      version: record.version,
      ...scopeField,
      ...descriptionField,
    };
  }

  if (candidateResolved?.state === "partially-available") {
    return {
      status: "partially-upgradable",
      name: pluginName,
      reasons: narrowUnsupportedKinds(candidateResolved.unsupported),
      version: record.version,
      ...scopeField,
      ...descriptionField,
    };
  }

  if (status === "upgradable") {
    return {
      status: "upgradable",
      name: pluginName,
      reasons: [],
      version: record.version,
      ...scopeField,
      ...descriptionField,
    };
  }

  const notInManifestField: {
    readonly reasons?: NonNullable<PluginInstalledMessage["reasons"]>;
  } = notInManifest ? { reasons: ["not in manifest"] } : {};

  return {
    status: "installed",
    name: pluginName,
    dependencies: dependenciesFromRecord(record, recorded),
    version: record.version,
    ...scopeField,
    ...descriptionField,
    ...notInManifestField,
    severity: "info",
    needsReload: false,
  };
}
