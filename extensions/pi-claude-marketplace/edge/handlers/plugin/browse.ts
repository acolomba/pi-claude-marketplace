// edge/handlers/plugin/browse.ts
//
// The command owns outstanding work even after Pi dismisses the view.

import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";

import { parsePluginSource, type ParsedSource } from "../../../domain/source.ts";
import { pendingImportScopes } from "../../../orchestrators/import/index.ts";
import {
  missingMarketplaceDownload,
  resolvesToRecord,
} from "../../../orchestrators/marketplace/add.ts";
import {
  previewMarketplaceRemoval,
  removalSourceKey,
} from "../../../orchestrators/marketplace/removal-plan.ts";
import {
  invalidStoredRecord,
  loadVisibleMarketplaces,
  recordedManifestPath,
  runWithGitAbortSignal,
} from "../../../orchestrators/marketplace/shared.ts";
import { resolveInstallDeclaredEnabled } from "../../../orchestrators/plugin/install-declared-enabled.ts";
import { loadPluginListPayload } from "../../../orchestrators/plugin/list-flow.ts";
import { hasEditableOptions } from "../../../orchestrators/plugin/option-edit.ts";
import { optionSourceCheck } from "../../../orchestrators/plugin/option-list.ts";
import { readDependents } from "../../../orchestrators/plugin/removal-preview.ts";
import { loadTargetLayers, type TargetLayers } from "../../../orchestrators/plugin/shared.ts";
import { otherGenerationScopes } from "../../../orchestrators/state-generation.ts";
import {
  captureTuiPresentations,
  notify,
  notifyUsageError,
  type TuiPresentation,
} from "../../../shared/notification-dispatch.ts";
import { mcpConfigNoticeSurfaces, type ResolvedRow } from "../../../shared/notification-resolve.ts";
import { composeRetainedWorkflowsAdvisories } from "../../../shared/notification-summary.ts";
import { ownValue } from "../../../shared/own-key.ts";
import { redactShownText } from "../../../shared/redact-absolute-paths.ts";
import { parseArgs } from "../../args.ts";
import { listOf } from "../../browser/batch.ts";
import { caption } from "../../browser/browser-text.ts";
import {
  bulkReport,
  pruneReport,
  reinstallReport,
  restReport,
} from "../../browser/bulk-outcome.ts";
import {
  changeOutcome,
  changeText,
  failureOf,
  lacksVersion,
  reinstallOutcome,
  updateOutcome,
  updateText,
} from "../../browser/change-outcome.ts";
import {
  installOutcome,
  lostParts,
  omissionNotes,
  unavailableText,
} from "../../browser/install-outcome.ts";
import {
  declarationKey,
  isMarketCommand,
  type MarketCommand,
  sourceKey,
} from "../../browser/market-command.ts";
import {
  addEnd,
  bootstrapEnd,
  flipEnd,
  updateEnd,
  removeEnd,
} from "../../browser/market-outcome.ts";
import { marketplaceSource } from "../../browser/marketplace-source.ts";
import { fetchReport, type UnreadCatalog } from "../../browser/operation.ts";
import {
  PluginBrowser,
  type ApplyConflict,
  type AutoapplySettings,
  type ScopedResult,
  type PendingScope,
  bulkConsent,
  type BulkChange,
  type BulkCheck,
  type OfferCheck,
  type MarketplaceEntry,
  type BrowserResult,
  type PluginChange,
  type PluginSelection,
  type PickerResult,
} from "../../browser/plugin-browser.ts";
import { commandArgs, isTypable, selectionFlags, shownText } from "../../browser/shown-command.ts";
import { offeredPlugins } from "../../marketplace-counts.ts";

import { runMarketCommand, runThroughGates, type MarketActionHandlers } from "./browse-market.ts";
import { runOptionSession } from "./option-session.ts";
import { parsePluginTarget, rejectArguments, type PluginCommandTarget } from "./shared.ts";

import type { ImportClaudeSettingsOptions } from "../../../orchestrators/import/index.ts";
import type {
  FetchControl,
  FetchedSource,
  FetchProgress,
} from "../../../orchestrators/plugin/fetch.ts";
import type { UpdateProgress } from "../../../orchestrators/plugin/update-preflight.ts";
import type { PendingReview } from "../../../orchestrators/reconcile/types.ts";
import type {
  ResetOutcome,
  ResetProgress,
  ResetRequest,
  ResetReview,
} from "../../../orchestrators/reset/reset.ts";
import type { ExtensionCommandContext } from "../../../platform/pi-api.ts";
import type { CompletionCache } from "../../../shared/completion-cache.ts";
import type { NotificationRun } from "../../../shared/notification-run.ts";
import type { PluginFailedMessage } from "../../../shared/notification-types.ts";
import type { Scope } from "../../../shared/types.ts";
import type { BrowserSession, UpdateConsent } from "../../browser/browser-session.ts";
import type { CommandRow, RestEnd } from "../../browser/bulk-outcome.ts";
import type { SubcommandHandler } from "../../router.ts";
import type { makeApplyHandler } from "./apply.ts";
import type { FetchHandler } from "./fetch.ts";
import type { makeImportHandler } from "./import.ts";
import type { InstallHandler } from "./install.ts";
import type { makePendingHandler } from "./pending.ts";
import type { PruneHandler } from "./prune.ts";
import type { ReinstallHandler } from "./reinstall.ts";
import type { makeResetHandler } from "./reset.ts";
import type { UninstallHandler } from "./uninstall.ts";
import type { UpdateHandler } from "./update.ts";
import type { OverlayHandle, TuiMouseEvent } from "@earendil-works/pi-tui";

const USAGE = "Usage: /claude:plugin browse";

/**
 * The existing subcommand handlers the browser dispatches into. Passed in by
 * `register.ts` so the browse handler does not reconstruct the handler map
 * (no circular factory). Each handler receives the browse command's own
 * notification run.
 */
export interface BrowseActionHandlers extends MarketActionHandlers {
  readonly install: InstallHandler;
  readonly uninstall: UninstallHandler;
  readonly pluginInfo: (...params: [...Parameters<SubcommandHandler>, boolean?]) => Promise<void>;
  readonly enable: SubcommandHandler;
  readonly disable: SubcommandHandler;
  readonly update: UpdateHandler;
  readonly reinstall: ReinstallHandler;
  readonly fetch: FetchHandler;
  readonly prune: PruneHandler;
  readonly reload: SubcommandHandler;
  readonly autoapply: SubcommandHandler;
  readonly import: ReturnType<typeof makeBrowseImport>;
  readonly pending: ReturnType<typeof makePendingHandler>;
  readonly pluginReset: ReturnType<typeof makeResetHandler>;
  readonly pluginApply: ReturnType<typeof makeApplyHandler>;
}

/** Runs one scoped Import with the browser's snapshot and captures all its presentations. */
export function makeBrowseImport(command: ReturnType<typeof makeImportHandler>) {
  return (
    scope: Scope | "all",
    ctx: ExtensionCommandContext,
    run: NotificationRun,
    onScope: NonNullable<Parameters<typeof command>[4]>,
  ): Promise<readonly TuiPresentation[]> => {
    const args = scope === "all" ? "" : "--scope " + scope;
    const handler: SubcommandHandler = (raw, context, derived, view) =>
      command(raw, context, derived, view, onScope);
    return captureTuiPresentations(ctx, run, (derived) =>
      runThroughGates({ commandId: "plugin import", handler, args }, ctx, derived),
    );
  };
}

type ImportObservation = Parameters<NonNullable<ImportClaudeSettingsOptions["onScope"]>>[0];
type ImportResult = Exclude<ImportObservation, { stage: "planned" }>;

function importDeclarationRows(
  { declarations, enableCorrections, repairedLayers }: ImportResult,
  suffix: string,
): string[] {
  const lines: string[] = [];
  const layers = repairedLayers ?? (declarations === "repaired" ? ["base"] : []);
  for (const layer of layers) {
    const file = layer === "base" ? "claude-plugins.json" : "claude-plugins.local.json";
    lines.push("Repaired declarations in " + file + suffix + ".");
  }

  if (enableCorrections) {
    for (const { name, layer } of enableCorrections) {
      const file = layer === "base" ? "claude-plugins.json" : "claude-plugins.local.json";
      lines.push(
        "Check " + file + suffix + ". Review enabled: true for " + name + " before retrying.",
      );
    }
  } else if (declarations === "failed") {
    lines.push("Failed to save declarations in claude-plugins.json" + suffix + ".");
  }

  return lines;
}

// The cascade omits some skips. Use its owner's scoped facts, never raw settings or causes.
function importRows(result: ImportResult, discovered: number) {
  const { scope, outcomes, dependencies, declarations } = result;
  const suffix = " [" + scope + "]";
  const failed = outcomes.filter((row) => row.status === "failed").length;
  const skipped = outcomes.filter(
    (row) => row.status === "skipped" || row.status === "unavailable",
  ).length;
  const updated = outcomes.filter((row) => row.status === "updated").length;
  const enabled = outcomes.filter((row) => row.status === "enabled").length;
  const added = outcomes.length - failed - skipped - updated - enabled;
  const counts = [
    `${discovered} discovered`,
    `${added} added`,
    ...(updated ? [`${updated} updated`] : []),
    ...(enabled ? [`${enabled} enabled`] : []),
    `${skipped} skipped`,
    `${failed} failed`,
  ];
  const lines = [
    caption(scope) + ": " + counts.join(", ") + ".",
    ...outcomes.map(({ kind, name, status, reason, reasons }) => {
      const detail = reasons?.join(", ") ?? reason?.replaceAll("-", " ");
      const why = detail ? " (" + detail + ")" : "";
      return caption(status) + " " + kind + " " + name + suffix + why;
    }),
    ...(dependencies ?? []).map(
      ({ name, marketplace, status }) =>
        caption(status) +
        " dependency " +
        (name.includes("@") ? name : name + "@" + marketplace) +
        suffix,
    ),
  ];
  lines.push(...importDeclarationRows(result, suffix));

  return {
    lines,
    hasChanges:
      outcomes.length > skipped + failed ||
      Boolean(result.repairedLayers?.length) ||
      declarations === "repaired" ||
      Boolean(dependencies?.some((row) => row.status !== "failed")),
    failed: failed > 0 || declarations === "failed",
  };
}

function importReport(
  events: readonly ImportObservation[],
  items: readonly TuiPresentation[],
): ScopedResult {
  const counts = new Map<Scope, number>();
  const unfinished = new Set<Scope>();
  let hasChanges = false;
  let hasEntries = false;
  const lines: string[] = [];
  const diagnostics: string[] = [];
  const notices: string[] = [];
  let changed = false;
  for (const event of events) {
    if (event.stage === "planned") {
      counts.set(event.scope, event.entries.length);
      unfinished.add(event.scope);
      hasEntries ||= event.entries.length > 0;
      continue;
    }

    const { scope } = event;
    const discovered = counts.get(scope);
    assert.ok(discovered !== undefined);
    const rows = importRows(event, discovered);
    lines.push(...rows.lines);
    counts.delete(scope);
    hasChanges ||= rows.hasChanges;
    changed ||= event.needsReload;
    if (event.stage === "finished" && !rows.failed) {
      unfinished.delete(scope);
    }

    diagnostics.push(
      ...(event.diagnostics ?? []).map(
        (code) => "Diagnostic [" + scope + "]: " + code.replaceAll("-", " "),
      ),
    );
    notices.push(
      ...(event.notices ?? []).map(
        (notice) => "MCP [" + scope + "]: " + notice.replaceAll("-", " "),
      ),
    );
  }

  for (const [scope, discovered] of counts) {
    lines.push(`${caption(scope)}: ${discovered} discovered, not attempted.`);
  }

  const remaining = [...unfinished];
  const isError = remaining.length > 0 || items.some((item) => item.severity === "error");
  const errorHeadline = hasChanges ? "Import partially completed." : "Import failed.";
  return {
    lines: [...lines, ...diagnostics, ...notices, ...items.flatMap(importFailure)],
    remaining,
    isError,
    ...(!hasChanges && { success: hasEntries ? "No changes to import." : "No items to import." }),
    failure: isError ? errorHeadline : "Import finished with warnings.",
    warning: items.some((item) => item.severity === "warning"),
    reload: needsReload(items) || changed,
  };
}

/** Gate refusals carry recovery advice. An unexpected error may quote private settings. */
function importFailure({ presentation, text }: TuiPresentation): string[] {
  if (
    presentation.kind === "state-generation-refused" ||
    presentation.kind === "scope-roots-refused"
  ) {
    assert.ok(text);
    return [shownText(text)];
  }

  return presentation.kind === "internal-error" ? ["Import stopped unexpectedly."] : [];
}

function resetProgressLines(
  { scope, effects, swept, reviewNeeded }: Readonly<ResetProgress>,
  keepData: boolean,
  unfinished: boolean,
): string[] {
  const parts = [caption(scope) + (swept ? ": sweep complete." : ": sweep incomplete.")];
  if (keepData) {
    parts.push("Data kept.");
  } else if (effects.has("data")) {
    parts.push(swept ? "Data removed." : "Some data removed.");
  }

  if (effects.has("base")) {
    parts.push("Restored claude-plugins.json.");
  }

  if (unfinished) {
    parts.push("Rebuild incomplete.");
  }

  const lines = [parts.join(" ")];
  const removed = [
    ...(effects.has("server") ? ["MCP servers"] : []),
    ...(effects.has("workflow") ? ["workflows"] : []),
    ...(effects.has("agent") ? ["agents"] : []),
    ...(effects.has("generated") ? ["generated files"] : []),
  ];
  if (removed.length) {
    lines.push("Removed " + removed.join(", ") + " [" + scope + "].");
  }

  if (reviewNeeded) {
    lines.push("Reset targets changed. Review pending changes before applying them.");
  } else if (swept && unfinished) {
    lines.push(
      "After fixing the error, run /claude:plugin apply --scope " +
        scope +
        " to finish rebuilding.",
    );
  }

  return lines;
}

function resetRebuild(items: readonly TuiPresentation[], outcome: ResetOutcome) {
  const failed = new Set<Scope>();
  const notices = mcpConfigNoticeSurfaces(outcome.notices).flatMap((surface) => surface.notices);
  const lines: string[] = [];
  for (const item of items) {
    const { presentation } = item;
    if (presentation.kind === "reconcile-applied-cascade") {
      for (const block of presentation.marketplaces) {
        if (block.severity === "error" || block.plugins.some((row) => row.severity === "error")) {
          failed.add(block.scope);
        }
      }
    } else if (presentation.kind === "mcp-config-notices") {
      notices.push(...presentation.notices);
      continue;
    } else if (presentation.kind !== "reconcile-pending-empty") {
      continue;
    }

    lines.push(...reconcileLines(item).map(shownText));
  }

  const warnings = new Set(
    notices.map(({ scope, kind }) => "MCP [" + scope + "]: " + kind.replaceAll("-", " ")),
  );
  return { failed, lines: [...warnings, ...lines], warning: warnings.size > 0 };
}

// Refusals and failed rebuilds also produce outcomes, even if nothing changed.
const resetChanges = new Set<ResetOutcome["outcomes"][number]["kind"]>([
  "mp-added",
  "mp-removed",
  "mp-remove-partial",
  "plugin-installed",
  "plugin-backfilled",
  "plugin-uninstalled",
  "plugin-enabled",
  "plugin-disabled",
  "plugin-dependency-disabled",
  "config-written",
]);

function resetFailure(isError: boolean, changed: boolean): string {
  if (!isError) {
    return "Reset finished with warnings.";
  }

  return changed ? "Reset partially completed." : "Reset failed.";
}

function resetReport(
  review: ResetReview,
  outcome: ResetOutcome | undefined,
  items: readonly TuiPresentation[],
): ScopedResult {
  if (!outcome || outcome.stale) {
    const gate = items.find((item) => item.presentation.kind === "scope-roots-refused");
    const failure = outcome
      ? "Reset targets changed. Review Reset again."
      : "Reset could not start.";
    return {
      lines: [gate?.text ? shownText(gate.text) : failure],
      failure,
      isError: true,
      remaining: [],
      reload: false,
    };
  }

  const rebuild = resetRebuild(items, outcome);
  const remaining = outcome.scopes
    .filter(
      (progress) =>
        !progress.swept &&
        review.targets.some((target) => target.scope === progress.scope && target.summary),
    )
    .map(({ scope }) => scope);
  const lines: string[] = [];
  let failed = false;
  let changed = outcome.outcomes.some(({ kind }) => resetChanges.has(kind));
  let removedData = false;
  for (const progress of outcome.scopes) {
    const { scope, effects, rebuildFinished } = progress;
    const unfinished = !rebuildFinished || rebuild.failed.has(scope);
    failed ||= unfinished;
    removedData ||= effects.has("data");
    changed ||= [...effects].some((effect) => effect !== "data");
    lines.push(...resetProgressLines(progress, review.keepData, unfinished));
  }

  lines.push(...rebuild.lines);

  const isError = failed || items.some((item) => item.severity === "error");
  const where = outcome.scopes.map(({ scope }) => caption(scope)).join(" and ");
  const suffix = outcome.scopes.length === 1 ? " scope." : " scopes.";
  const idle = removedData
    ? "Reset " + where + suffix + " Data removed."
    : "Reset: nothing to change.";
  return {
    ...(!changed && { success: idle }),
    failure: resetFailure(isError, changed || removedData),
    warning: rebuild.warning || items.some((item) => item.severity === "warning"),
    lines,
    isError,
    remaining,
    reload: needsReload(items),
  };
}

function reconcileRow(row: ResolvedRow, market: string, review?: PendingReview): string {
  const id = row.name + "@" + market;
  const action = caption(row.status.replace(/^will /u, ""));
  const layer = review?.layers.get(id);
  const reason = row.reasons.length ? " (" + row.reasons.join(", ") + ")" : "";
  let note = "";
  if (row.status === "will update") {
    note = " " + row.from + " → " + row.to;
  } else if (layer) {
    note = " (" + caption(layer) + ")";
  } else if (row.status === "will install" && row.partial) {
    note = " (Partial)";
  }

  return action + " " + id + note + reason;
}

// Configuration diagnostics can quote option values. Show the resolved names,
// statuses and reasons without the raw cause or any private review identity.
function reconcileLines({ presentation, text }: TuiPresentation, review?: PendingReview): string[] {
  if (presentation.kind === "reconcile-pending-empty") {
    return advisories(presentation.message);
  }

  if (presentation.kind !== "cascade" && presentation.kind !== "reconcile-applied-cascade") {
    return [text].filter((line) => line !== undefined);
  }

  const rows = presentation.marketplaces.flatMap((block) => {
    const lines = block.plugins.flatMap((row) => [
      reconcileRow(row, block.name, review),
      ...(row.failure?.rollbackPartial ?? []).map(
        ({ phase }) => "Rollback failed for " + phase + ".",
      ),
    ]);
    if (block.status) {
      const reason = "reasons" in block ? " (" + block.reasons.join(", ") + ")" : "";
      lines.unshift(
        caption(block.status.replace(/^will /u, "")) + " marketplace " + block.name + reason,
      );
    }

    return presentation.kind === "reconcile-applied-cascade"
      ? lines.map((line) => line + " [" + block.scope + "]")
      : lines;
  });
  return [...rows, ...(presentation.kind === "cascade" ? advisories(presentation) : [])];
}

/** An earlier successful change can precede the refusal in the same command. */
function applyFailure(item: TuiPresentation): string | undefined {
  const { presentation } = item;
  if (presentation.kind !== "reconcile-applied-cascade") {
    return item.text && shownText(item.text);
  }

  const failures = presentation.marketplaces.flatMap((block) => {
    const row = block.plugins.find((plugin) => plugin.severity === "error");
    const suffix = " [" + block.scope + "]";
    if (row) {
      return [shownText(reconcileRow(row, block.name)) + suffix];
    }

    return block.status === "failed"
      ? [shownText("Failed marketplace " + block.name) + suffix]
      : [];
  });
  return failures[0];
}

/** A later refusal or throw cannot put an already completed scope back into Retry. */
function unfinishedApply(
  scopes: Iterable<Scope>,
  items: readonly TuiPresentation[],
  stopped: Scope | undefined,
): Scope[] {
  const reported = items.flatMap(({ presentation }) =>
    presentation.kind === "reconcile-applied-cascade" ? presentation.marketplaces : [],
  );
  return [...scopes].filter((scope) => {
    const blocks = reported.filter((block) => block.scope === scope);
    return (
      scope === stopped ||
      !blocks.length ||
      blocks.some(
        (block) =>
          block.severity === "error" || block.plugins.some((row) => row.severity === "error"),
      )
    );
  });
}

function advisories(report: {
  readonly advisories?: readonly string[];
  readonly retainedWorkflows?: Parameters<typeof composeRetainedWorkflowsAdvisories>[0];
}): string[] {
  return [
    ...(report.advisories ?? []),
    ...composeRetainedWorkflowsAdvisories(report.retainedWorkflows ?? []),
  ];
}

type Layers = Extract<TargetLayers, { kind: "loaded" }>;

function layer(base: object | undefined, local: object | undefined, key: string) {
  const isInBase = Object.hasOwn(base ?? {}, key);
  if (!Object.hasOwn(local ?? {}, key)) {
    return isInBase ? "base" : "none";
  }

  return isInBase ? "both" : "local";
}

/** The layer while Local takes part. An offer stays the same when only Base starts to declare it. */
function localLayer(layer: MarketplaceEntry["layer"]): "local" | "both" | undefined {
  return layer === "local" || layer === "both" ? layer : undefined;
}

async function readScope(
  ctx: ExtensionCommandContext,
  cwd: string,
  scope: Scope,
  run: NotificationRun,
  completionCache: CompletionCache | undefined,
): Promise<MarketplaceEntry[]> {
  const gitOffers = new Map<string, boolean>();
  const [visible, blocks, layers] = await Promise.all([
    loadVisibleMarketplaces({ cwd, scope }),
    loadPluginListPayload({
      ctx,
      cwd,
      scope,
      mcpImplementation: run.softDeps.mcpImplementation,
      completionCache,
      // A source can hold a credential. Keep only git offer keys and whether the revision can change.
      select: ({ pluginScope, mpName, candidates }) => {
        for (const { name, source } of candidates) {
          const parsed = parsePluginSource(source);
          if (parsed.kind === "github" || parsed.kind === "url" || parsed.kind === "git-subdir") {
            gitOffers.set(JSON.stringify([pluginScope, mpName, name]), parsed.sha === undefined);
          }
        }

        return Promise.resolve(new Set(candidates.map(({ name }) => name)));
      },
    }),
    loadTargetLayers({ cwd, scope, local: false }),
  ]);
  if (layers.kind === "unreadable") {
    throw new Error("Cannot read " + scope + " configuration.");
  }

  return Promise.all(
    visible.map(async ({ record }) => {
      const { name } = record;
      const source = record.source as ParsedSource;
      const catalog = await offeredPlugins(name, source, recordedManifestPath(record));
      const scoped = blocks.filter((b) => b.name === name && b.scope === scope);
      const rows = scoped.flatMap((b) => b.plugins);
      const installedNames = Object.keys(record.plugins);
      const configurable = new Set(
        (
          await Promise.all(
            Object.entries(record.plugins).map(async ([plugin, installed]) =>
              (await hasEditableOptions(cwd, scope, plugin, installed)) ? plugin : undefined,
            ),
          )
        ).filter((plugin) => plugin !== undefined),
      );
      const base = ownValue(layers.current.marketplaces, name);
      const local = ownValue(layers.other.marketplaces, name);
      const undeclared = !base && !local;
      const entry: MarketplaceEntry = {
        name,
        scope,
        ...catalog,
        autoupdateIn: { base: base?.autoupdate, local: local?.autoupdate },
        declarationKeys: {
          base: declarationKey(base?.source),
          local: declarationKey(local?.source),
        },
        source: marketplaceSource(source),
        sourceKey: sourceKey(source, record.marketplaceRoot),
        ownsOptions: optionSourceCheck(record),
        ...(undeclared &&
          Object.values(record.plugins).some((p) => p.provenance === "dependency") && {
            retentionKey: removalSourceKey(record),
          }),
        ...(source.kind === "path" &&
          resolvesToRecord(record, source.logical, cwd) && { addPathKey: sourceKey(source) }),
        installedCount: installedNames.length,
        ...(catalog.pluginCount === undefined && {
          installedNames,
          missingDownload: !!(await missingMarketplaceDownload(record)),
        }),
        layer: layer(layers.current.marketplaces, layers.other.marketplaces, name),
        plugins: rows.map((row) => {
          const movable = gitOffers.get(JSON.stringify([scope, name, row.name]));
          return {
            name: row.name,
            displayName: "displayName" in row ? row.displayName : undefined,
            marketplace: name,
            scope,
            status: row.status,
            reasons: row.reasons,
            version: row.version,
            description: row.description,
            installed: Object.hasOwn(record.plugins, row.name),
            configurable: configurable.has(row.name),
            isDependency: ownValue(record.plugins, row.name)?.provenance === "dependency",
            fetchable: movable === true || (movable === false && row.status === "remote"),
            ...pluginLayer(layers, row.name + "@" + name),
          };
        }),
      };
      return entry;
    }),
  );
}

function pluginLayer({ current, other }: Layers, key: string) {
  const base = ownValue(current.plugins, key);
  const local = ownValue(other.plugins, key);
  if (local === undefined) {
    return { layer: base ? "base" : "none", toggleLocal: false } as const;
  }

  if (!base) {
    return { layer: "local", toggleLocal: true } as const;
  }

  // Base without a value counts as on.
  const toggleLocal = local.enabled !== undefined;
  const overrides = toggleLocal && local.enabled !== (base.enabled ?? true);
  return { layer: overrides ? "override" : "both", toggleLocal } as const;
}

interface RunOptions {
  readonly offerOnly?: boolean;
  /** Follows and stops a fetch. Every fetch of the browser has one. */
  readonly control?: FetchControl | undefined;
  /** PBL-07: what an update may leave out. Without it, an omission declines. */
  readonly shownOffer?: UpdateConsent | undefined;
  /** Follows an update of several plugins. */
  readonly onProgress?: (event: UpdateProgress) => void;
}

function selectedHandler(
  handlers: BrowseActionHandlers,
  selection: PickerResult,
  { offerOnly, control, shownOffer = {}, onProgress }: RunOptions,
): SubcommandHandler {
  if (selection.action === "fetch") {
    // PBO-03: the abort scope holds this one call. The reads after it are outside.
    return (input, context, capture, view) => {
      assert(control);
      return runWithGitAbortSignal(control.signal, () =>
        handlers.fetch(input, context, capture, view, control),
      );
    };
  }

  if (selection.action === "info") {
    return (input, context, capture, view) =>
      handlers.pluginInfo(input, context, capture, view, offerOnly);
  }

  if (selection.action === "prune") {
    return (input, context, capture, view) =>
      handlers.prune(input, context, capture, view, selection.expectedOrphans);
  }

  if (selection.action === "uninstall") {
    return (input, context, capture) => {
      assert(selection.expectedRemoval);
      return handlers.uninstall(input, context, capture, undefined, selection.expectedRemoval);
    };
  }

  if (selection.action === "update") {
    // The typed command has no shown offer, and its Partial covers every omission.
    const browser = {
      ...(onProgress && { onProgress }),
      ...(shownOffer !== "any" && { shownOffer }),
    };
    return (input, context, capture, view) =>
      handlers.update(input, context, capture, view, browser);
  }

  if (selection.action === "reinstall" && shownOffer !== "any") {
    return (input, context, capture, view) =>
      handlers.reinstall(input, context, capture, view, { shownOffer });
  }

  return handlers[selection.action];
}

/** What the parser must make of a selection, or nothing when a name cannot be typed. */
function targetOf(selection: PickerResult): PluginCommandTarget | undefined {
  if (!isTypable(selection)) {
    return undefined;
  }

  const { plugin, marketplace } = selection;
  if (marketplace === undefined) {
    return { kind: "all" };
  }

  return plugin === undefined
    ? { kind: "marketplace", marketplace }
    : { kind: "plugin", plugin, marketplace };
}

/** Check that the typed command addresses exactly the selected target, scope and flags. */
function matchesSelection(
  selection: PickerResult,
  args: string,
  ctx: ExtensionCommandContext,
  run: NotificationRun,
): boolean {
  const target = targetOf(selection);
  if (!target) {
    return false;
  }

  const parsed = parseArgs(args);
  // Without a target the first positional word is already a flag.
  const count = selection.marketplace === undefined ? 0 : 1;
  const [token] = parsed.positional.slice(0, count);
  return (
    isDeepStrictEqual(parsePluginTarget(token, ctx, run, USAGE), target) &&
    parsed.scope === selection.scope &&
    isDeepStrictEqual(parsed.positional.slice(count), selectionFlags(selection))
  );
}

/** Runs the same handler behind the same gates as a typed command (ISO-01, GEN-03). */
async function runSelection(
  handlers: BrowseActionHandlers,
  selection: PickerResult,
  ctx: ExtensionCommandContext,
  run: NotificationRun,
  options: RunOptions = {},
): Promise<readonly TuiPresentation[]> {
  const { action } = selection;
  const handler = selectedHandler(handlers, selection, options);
  const args = commandArgs(selection);
  return captureTuiPresentations(ctx, run, async (derived) => {
    if (!matchesSelection(selection, args, ctx, derived)) {
      notifyUsageError(ctx, derived, { message: "Invalid plugin reference.", usage: USAGE });
      return;
    }

    await runThroughGates({ commandId: `plugin ${action}`, handler, args }, ctx, derived);
  });
}

function declarationNotice({ row, scope }: CommandRow, selection: PluginSelection) {
  if (selection.action === "uninstall") {
    const reason = selection.local
      ? "still installed in base layer"
      : "still installed in local layer";
    if (!row.reasons.includes(reason)) {
      return undefined;
    }

    const layer = selection.local ? "Base" : "Local";
    return {
      declaration: "removed",
      text: `${row.name} stays installed: uninstall it from ${layer} too.`,
    } as const;
  }

  if (selection.action !== "install") {
    return undefined;
  }

  const base = row.reasons.includes("already installed in base layer");
  if (!base && !row.reasons.includes("already installed in local layer")) {
    return undefined;
  }

  const added = base ? "Local" : "Base";
  const existing = base ? "Base" : "Local";
  return {
    declaration: "added",
    text: `Added the ${added} declaration for ${row.name} [${scope}], already installed in ${existing}.`,
  } as const;
}

function memberName({ row, marketplace }: CommandRow): string {
  return row.name.includes("@") ? row.name : row.name + "@" + marketplace;
}

function describeMember(member: CommandRow): string {
  const { row } = member;
  const name = memberName(member);
  const outcome = installOutcome(row.status, row.reasons);
  const omitted = outcome?.kind === "partial" ? outcome.omitted : [];
  if (omitted.length) {
    const reasons = row.reasons.filter((reason) => !omitted.includes(reason));
    return name + ": " + [...omissionNotes(omitted), ...targetNotes({ ...row, reasons })].join(" ");
  }

  const reason = row.reasons.length ? " (" + row.reasons.join(", ") + ")" : "";
  return row.status === "skipped" ? "Skipped " + name + reason : name + " " + row.status + reason;
}

function targetNotes(row: ResolvedRow): string[] {
  if (row.status === "skipped") {
    // The declaration headline already names the surviving layer.
    return [];
  }

  // A dependency that the user named keeps its files, and the headline says all of it (D-04-07).
  const reasons = row.reasons.includes("dependency promoted") ? [] : row.reasons;
  const notes: string[] = reasons.map((reason) => {
    if (reason === "requires pi-subagents") {
      return "Running agents requires pi-subagents. Install pi-subagents to use them.";
    }

    return reason === "installs disabled" ? "This plugin installs disabled." : reason;
  });

  if (row.hint === "enable") {
    notes.push("Choose Enable plugin to use its components.");
  }

  return notes;
}

function cascadeRows({ presentation }: TuiPresentation): CommandRow[] {
  return presentation.kind === "cascade"
    ? presentation.marketplaces.flatMap((block) =>
        block.plugins.map((row) => ({ marketplace: block.name, scope: block.scope, row })),
      )
    : [];
}

function actionFacts(items: readonly TuiPresentation[]): (CommandRow | string)[] {
  return items.flatMap<CommandRow | string>((item) => {
    const { presentation, text, severity } = item;
    if (presentation.kind === "cascade") {
      const members = presentation.envelope.noOp ? [] : cascadeRows(item);
      return [...members, ...(presentation.advisories ?? [])];
    }

    if (!text) {
      return [];
    }

    return [severity === "warning" ? "⚠ " + text : text];
  });
}

function actionNotes(facts: readonly (CommandRow | string)[], target: CommandRow): string[] {
  return facts.flatMap((fact) => {
    if (typeof fact === "string") {
      return [fact];
    }

    return fact === target ? targetNotes(fact.row) : [describeMember(fact)];
  });
}

/** The statuses of a row whose change took place. Enable brings a plugin back without its omissions. */
const appliedStatus: Readonly<Record<"disable" | "enable" | "uninstall", readonly string[]>> = {
  disable: ["disabled"],
  enable: ["installed", "partially-installed"],
  uninstall: ["uninstalled"],
};

/** The statuses of a plugin that a fetch just read, whatever it contains. */
const fetchedStatuses = new Set(["available", "partially-available", "unavailable"]);

/** Reads the one row of a fetch. Its page says what the plugin contains, so the result does not. */
function fetchResult(
  row: ResolvedRow,
  facts: readonly (CommandRow | string)[],
  fallback: BrowserResult,
): BrowserResult {
  const notes = facts.filter((fact) => typeof fact === "string");
  if (fetchedStatuses.has(row.status)) {
    return { ...fallback, notes, success: true };
  }

  if (row.status === "skipped") {
    const text = `Nothing to fetch: ${row.name} is up to date.`;
    return { ...fallback, notes, text, unchanged: true };
  }

  return row.status === "failed" ? { ...fallback, notes, failure: failureOf(row) } : fallback;
}

/** The catalogs that a fetch could not read. Such a block has a reason and no plugins. */
function unreadCatalogs(items: readonly TuiPresentation[]): UnreadCatalog[] {
  return items.flatMap(({ presentation }) =>
    presentation.kind === "cascade"
      ? presentation.marketplaces
          .filter((block) => block.status === "failed")
          .map(({ name, scope, reasons = ["unreadable"] }) => ({
            marketplace: name,
            scope,
            reason: reasons.join(", "),
          }))
      : [],
  );
}

/** Reads a fetch of several plugins. The events say what ended how, and the rows say why. */
function bulkResult(
  items: readonly TuiPresentation[],
  events: readonly FetchProgress[],
): BrowserResult {
  const facts = actionFacts(items);
  const reasonOf = ({ scope, marketplace, plugin }: FetchedSource) => {
    const fact = facts.find(
      (f): f is CommandRow =>
        typeof f !== "string" &&
        f.scope === scope &&
        f.marketplace === marketplace &&
        f.row.name === plugin,
    );
    const reasons = fact?.row.reasons ?? [];
    return reasons.length ? reasons.join(", ") : "no outcome";
  };

  const report = fetchReport(events, reasonOf, unreadCatalogs(items));
  // Without a report the text has the notes too.
  const notes = report ? facts.filter((fact) => typeof fact === "string") : [];
  return { text: textOf(items), info: undefined, success: false, reload: false, notes, report };
}

function textOf(items: readonly TuiPresentation[]): string {
  return items.map((item) => item.text).join(" ") || "The command reported no outcome.";
}

/** What the command said beside the row of its plugin. */
function otherNotes(target: CommandRow, facts: readonly (CommandRow | string)[]): string[] {
  return facts.flatMap((fact) => {
    if (typeof fact === "string") {
      return [fact];
    }

    return fact === target ? [] : [describeMember(fact)];
  });
}

/** Why another plugin of the command failed, whose row has a cause and no reason. */
function memberCauses(member: CommandRow): string[] {
  const [first = "failed.", ...rest] = failureOf(member.row).causes;
  return [memberName(member) + ": " + first, ...rest];
}

/**
 * The failure of an install, an enable, a disable or a removal, whose row says why. The first
 * cause stands in for a missing reason, as when the catalog lost a plugin that the user enables.
 */
function changeFailure(
  target: CommandRow,
  facts: readonly (CommandRow | string)[],
  fallback: BrowserResult,
): BrowserResult {
  const { row } = target;
  const failure = failureOf(row);
  // The failure already has the causes of its own row. A dependency can add its own.
  const isFailed = (fact: CommandRow | string): fact is CommandRow =>
    typeof fact !== "string" &&
    fact !== target &&
    fact.row.status === "failed" &&
    !fact.row.reasons.length;
  const causes = [...failure.causes, ...facts.filter(isFailed).flatMap(memberCauses)];
  const others = facts.filter((fact) => !isFailed(fact));
  const [first = "", ...rest] = causes;
  const named = failure.reason
    ? { ...failure, causes }
    : { reason: first.replace(/\.$/u, ""), causes: rest };
  return { ...fallback, notes: otherNotes(target, others), failure: named };
}

/** Only content lost in a completed operation counts, including a dependency's. */
function hasOmissions(facts: readonly (CommandRow | string)[]): boolean {
  return facts.some(
    (fact) =>
      typeof fact !== "string" &&
      ["installed", "partially-installed", "updated", "reinstalled"].includes(fact.row.status) &&
      fact.row.reasons.some((reason) => lostParts.includes(reason)),
  );
}

/** The notes of a plugin that is there now. What Pi left out comes first. */
function partialNotes(target: CommandRow, facts: readonly (CommandRow | string)[]): string[] {
  const { row } = target;
  const omitted = lostParts.filter((reason) => row.reasons.includes(reason));
  const reasons = row.reasons.filter(
    (reason) => reason !== "data kept" && !omitted.includes(reason),
  );
  const kept = { ...target, row: { ...row, reasons } };
  const others = facts.map((fact) => (fact === target ? kept : fact));
  return [
    ...omissionNotes(omitted),
    ...(row.reasons.includes("data kept") ? ["Data kept."] : []),
    ...actionNotes(others, kept),
  ];
}

/** Reads the row of an install. Only this function says how an install ended (PBL-01). */
function installResult(
  target: CommandRow,
  facts: readonly (CommandRow | string)[],
  fallback: BrowserResult,
): BrowserResult {
  const { row, scope } = target;
  const outcome = installOutcome(row.status, row.reasons);
  const ended = { ...fallback, outcome };
  switch (outcome?.kind) {
    case "installed":
    case "partial":
      return {
        ...ended,
        success: true,
        hasOmissions: hasOmissions(facts),
        notes: partialNotes(target, facts),
      };

    case "unavailable":
      return {
        ...ended,
        text: unavailableText,
        notes: otherNotes(target, facts),
        failure: { reason: row.reasons.join(", "), causes: row.reasons },
      };
    case "already installed":
    case "failed":
      return row.reasons.length > 0
        ? changeFailure(target, facts, ended)
        : { ...ended, text: `Install failed for ${row.name} [${scope}]. ${fallback.text}` };
    case "needs-partial":
      return { ...ended, failure: { reason: row.reasons.join(", "), causes: [] } };
    case undefined:
      return ended;
  }
}

/**
 * What a removal took, who still needs the plugin, and what stays on the disk, from its
 * own rows. A dependency that ended in another way keeps its own note.
 */
function removalNotes(facts: readonly (CommandRow | string)[], target: CommandRow): string[] {
  const isPruned = (fact: CommandRow | string): fact is CommandRow =>
    typeof fact !== "string" &&
    fact.row.status === "uninstalled" &&
    fact.row.reasons.includes("dependency pruned") &&
    fact.row.reasons.every((reason) => reason === "dependency pruned" || reason === "data kept");
  const pruned = facts
    .filter(isPruned)
    .map((member) => ({ name: memberName(member) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const { row } = target;
  const [holders] = row.failure?.cause?.causeChain ?? [];
  const told = new Set(["dependents unsatisfied", "data kept"]);
  const reasons = row.reasons.filter((reason) => !told.has(reason));
  const rest = facts.filter((fact) => fact !== target && !isPruned(fact));
  return [
    ...(pruned.length ? ["Pruned: " + listOf(pruned) + "."] : []),
    // The command says `required by top@tools`, or how many when it cannot name them.
    ...(holders
      ? [redactShownText(holders).replace(/^required by /u, "Still needed by ") + "."]
      : []),
    ...(row.reasons.includes("data kept") ? ["Data kept."] : []),
    ...targetNotes({ ...row, reasons }),
    ...actionNotes(rest, target),
  ];
}

/**
 * What an Enable left out, and the dependencies that it brought back. A dependency with
 * another reason keeps its own note.
 */
function appliedNotes(facts: readonly (CommandRow | string)[], target: CommandRow): string[] {
  const isBack = (fact: CommandRow | string): fact is CommandRow =>
    typeof fact !== "string" && isDeepStrictEqual(fact.row.reasons, ["dependency enabled"]);
  const back = facts.filter(isBack).map((member) => ({ name: memberName(member) }));
  const others = facts.filter((fact) => !isBack(fact));
  const also = back.length ? ["Also enabled: " + listOf(back) + "."] : [];
  return partialNotes(target, [...also, ...others]);
}

/** Reads the row of an Enable, a Disable or an Uninstall that says why nothing changed. */
function refusedResult(
  action: PluginSelection["action"],
  target: CommandRow,
  facts: readonly (CommandRow | string)[],
  fallback: BrowserResult,
): BrowserResult | undefined {
  const { row } = target;
  const isChange = action === "enable" || action === "disable" || action === "uninstall";
  const change = isChange && changeOutcome(action, row.status, row.reasons);
  if (change) {
    const text = changeText(change, row.name, failureOf(row).causes);
    return { ...fallback, change, text, notes: otherNotes(target, facts) };
  }

  // Another Pi can have removed the plugin. An uninstall then has a failed row of its own.
  const isGone = row.status === "skipped" && row.reasons.includes("not installed");
  if (isGone && (action === "enable" || action === "disable")) {
    const failure = { reason: row.reasons.join(", "), causes: [] };
    return { ...fallback, failure, notes: otherNotes(target, facts) };
  }

  const saysWhy =
    row.reasons.length > 0 || (action === "enable" && row.failure?.cause !== undefined);
  return isChange && row.status === "failed" && saysWhy
    ? changeFailure(target, facts, fallback)
    : undefined;
}

/**
 * Reads the row of an Update or a Reinstall. Another row of the command never decides.
 * `recorded` is the version of the record after the command, once somebody read it.
 */
function moveResult(
  action: "update" | "reinstall",
  target: CommandRow,
  facts: readonly (CommandRow | string)[],
  fallback: BrowserResult,
  recorded?: string,
): BrowserResult {
  const { row, marketplace } = target;
  const isUpdate = action === "update";
  const change = isUpdate ? updateOutcome(row, recorded) : reinstallOutcome(row, recorded);
  // UPDT-02: names the plugin whose range held the move back, or chose an older version.
  const causes = row.failure?.cause?.causeChain ?? [];
  if (change?.kind === "updated" || change?.kind === "reinstalled") {
    const done = partialNotes(target, facts);
    const notes = [...done, ...causes.map((cause) => cause + ".")];
    return { ...fallback, change, success: true, hasOmissions: hasOmissions(facts), notes };
  }

  if (change) {
    const text = updateText(change, row.name, marketplace, causes);
    const unchanged = ["current", "recorded", "disabled"].includes(change.kind);
    return { ...fallback, change, text, unchanged, notes: otherNotes(target, facts) };
  }

  const isFailed = row.status === "failed" || row.status === "manual recovery";
  if (isFailed && row.reasons.length > 0) {
    return changeFailure(target, facts, fallback);
  }

  return row.status === "skipped" ? { ...fallback, text: "No change. " + fallback.text } : fallback;
}

/**
 * The row that says how a command ended for the plugin of `selection`. An update that
 * fails before it comes to the plugin names the failed row after the marketplace, or after
 * itself, and a reinstall names it after itself. A row of another plugin never counts.
 */
function targetRow(
  facts: readonly (CommandRow | string)[],
  { action, plugin, marketplace, scope }: PluginSelection,
): CommandRow | undefined {
  const rows = facts.filter((fact) => typeof fact !== "string");
  const own = rows.find(
    (fact) => fact.marketplace === marketplace && fact.scope === scope && fact.row.name === plugin,
  );
  const names = new Set([marketplace, "(update)"]);
  const isOfCommand = ({ row, marketplace: block }: CommandRow) =>
    (action === "reinstall" && row.name === "(reinstall)") ||
    (action === "update" && row.name === block && names.has(row.name));
  return own ?? rows.find((fact) => fact.row.status === "failed" && isOfCommand(fact));
}

/** Whether a command has no row, because it found nothing that it could change. */
function isEmptyCascade({ presentation }: TuiPresentation): boolean {
  return presentation.kind === "cascade" && presentation.marketplaces.length === 0;
}

/**
 * The result of a command that has no row for the plugin of `selection`. A failure of its
 * marketplace, such as one that another Pi removed, is the failure of the plugin. A fetch
 * is empty when the marketplace is gone and also when its catalog lost the plugin.
 */
function rowlessResult(
  items: readonly TuiPresentation[],
  { action, marketplace, scope }: PluginSelection,
  fallback: BrowserResult,
): BrowserResult {
  const reason =
    items.flatMap(({ presentation }) =>
      presentation.kind === "marketplace-not-added" && presentation.message.name === marketplace
        ? [presentation.reason]
        : [],
    )[0] ??
    unreadCatalogs(items).find((c) => c.marketplace === marketplace && c.scope === scope)?.reason ??
    (action === "fetch" && items.some(isEmptyCascade)
      ? "its marketplace does not offer it now"
      : undefined);
  return reason === undefined ? fallback : { ...fallback, failure: { reason, causes: [] } };
}

/** What the command shows about the plugin, when it answered for the asked marketplace. */
function shownInfo(
  items: readonly TuiPresentation[],
  { marketplace, scope }: PluginSelection,
): BrowserResult["info"] {
  const outcome = items.find((item) => item.isOutcome)?.presentation;
  return outcome?.kind === "plugin-info" &&
    outcome.message.marketplaceScope === scope &&
    outcome.message.marketplaceName === marketplace
    ? outcome.message.plugin
    : undefined;
}

/** Whether a command changed something that Pi reads again only at a reload. */
function needsReload(items: readonly TuiPresentation[]): boolean {
  return items.some(({ presentation }) =>
    "envelope" in presentation
      ? presentation.envelope.needsReload
      : presentation.kind === "internal-error" && presentation.needsReload,
  );
}

/** Reads how a command about marketplaces ended, with the records after the command. */
function marketResult(
  command: MarketCommand,
  { items, fact, removed, needers, partial }: Awaited<ReturnType<typeof runMarketCommand>>,
  before: readonly MarketplaceEntry[],
  refreshed: readonly MarketplaceEntry[] | undefined,
): BrowserResult {
  const markets = refreshed ?? before;
  const isAdd = command.action === "marketplace add";
  let market;
  if (command.action === "marketplace update") {
    market = updateEnd(items, command, before, markets);
  } else if (command.action === "marketplace remove") {
    market = removeEnd(items, command, before, removed, needers);
  } else if (
    command.action === "marketplace autoupdate" ||
    command.action === "marketplace noautoupdate"
  ) {
    market = flipEnd(items, command, markets, refreshed !== undefined, partial);
  } else {
    market = isAdd ? addEnd(items, command, markets, fact) : bootstrapEnd(items, fact);
  }

  const { text, isError, added } = market;
  // The name of a new marketplace is known only now. The message and the list need it.
  const ran = isAdd && added !== undefined ? { ...command, marketplace: added } : undefined;
  const reload = needsReload(items);
  return { text, info: undefined, success: !isError, reload, market, ...(ran && { ran }) };
}

/** The plugins that an update moved, by its events. Its rows can be missing after an error. */
function movedBy(events: readonly UpdateProgress[]): string[] {
  return events.flatMap((event) =>
    event.kind === "settled" && event.outcome === "updated"
      ? [event.target.plugin + "@" + event.target.marketplace]
      : [],
  );
}

/** What a command did that its own text leaves out. */
function movedNote(moved: readonly string[]): string {
  const names = [...new Set(moved)].join(", ");
  return names && " Already updated: " + names + ". Reload Pi to use what changed.";
}

/** Reads an update of several plugins. Without a report its result is the text of the command. */
function updateResult(
  items: readonly TuiPresentation[],
  events: readonly UpdateProgress[],
): BrowserResult {
  // A command that updated nothing can still have rows, such as those that need Partial.
  const rows = items.flatMap(cascadeRows);
  const notes = actionFacts(items).filter((fact) => typeof fact === "string");
  const bulk = hasThrown(items) ? undefined : bulkReport(rows, events, notes);
  const moved = movedBy(events);
  const reload = needsReload(items) || moved.length > 0;
  return { text: textOf(items) + movedNote(moved), info: undefined, success: false, reload, bulk };
}

const reinstallDoubt = " Some plugins may be reinstalled already. Reload Pi to use them.";

/** Whether an error ended a command, so that its rows can lack what it did or did not do. */
function hasThrown(items: readonly TuiPresentation[]): boolean {
  return items.some(({ presentation }) => presentation.kind === "internal-error");
}

/**
 * Reads a reinstall of several plugins. It shows its rows at its end, so an error that ended it
 * leaves out what it did until then, and the result says so. Nobody knows whether Pi needs a
 * reload, so the result asks for one.
 */
function reinstallResult(items: readonly TuiPresentation[]): BrowserResult {
  if (hasThrown(items)) {
    const text = textOf(items) + reinstallDoubt;
    return { text, info: undefined, success: false, reload: true };
  }

  const isEmpty = items.some(isEmptyCascade);
  const notes = actionFacts(items).filter((fact) => typeof fact === "string");
  const bulk = reinstallReport(items.flatMap(cascadeRows), isEmpty, notes);
  const reload = needsReload(items);
  return { text: textOf(items), info: undefined, success: false, reload, bulk };
}

/** Reads a prune. Only its own word about nothing to prune, and never a missing row, is that end. */
function pruneResult(items: readonly TuiPresentation[], isDry: boolean): BrowserResult {
  const isEmpty = items.some(({ presentation }) => presentation.kind === "prune-empty");
  const others = items.filter(({ presentation }) => presentation.kind !== "prune-empty");
  const notes = actionFacts(others).filter((fact) => typeof fact === "string");
  const rows = items.flatMap(cascadeRows);
  const bulk = hasThrown(items) ? undefined : pruneReport(rows, { isDry, isEmpty }, notes);
  const reload = needsReload(items);
  return { text: textOf(items), info: undefined, success: false, reload, bulk };
}

/** What one command of several said, and `beside` what else is known. One that threw said nothing. */
function saidBy(items: readonly TuiPresentation[], beside: string): NonNullable<RestEnd["said"]> {
  const notes = actionFacts(items).filter((fact) => typeof fact === "string");
  const text = items.length ? textOf(items) : "Command failed unexpectedly.";
  return { rows: items.flatMap(cascadeRows), notes, text: text + beside };
}

/** Reads how a command ended. `recorded` is the version of its plugin after it, when known. */
function resultFor(
  selection: PluginSelection,
  items: readonly TuiPresentation[],
  recorded?: string,
): BrowserResult {
  const text = textOf(items);
  const info = shownInfo(items, selection);
  const fallback = { text, info, success: false, reload: needsReload(items) };
  if (selection.action === "info") {
    return rowlessResult(items, selection, fallback);
  }

  const facts = actionFacts(items);
  const target = targetRow(facts, selection);
  if (!target) {
    return rowlessResult(items, selection, fallback);
  }

  const { row } = target;
  if (selection.action === "fetch") {
    return fetchResult(row, facts, fallback);
  }

  if (selection.action === "update" || selection.action === "reinstall") {
    return moveResult(selection.action, target, facts, fallback, recorded);
  }

  const refused = refusedResult(selection.action, target, facts, fallback);
  if (refused) {
    return refused;
  }

  if (row.status === "skipped") {
    const declaration = declarationNotice(target, selection);
    const outcome =
      selection.action === "install" ? installOutcome(row.status, row.reasons) : undefined;
    if (declaration) {
      return { ...fallback, ...declaration, outcome, notes: actionNotes(facts, target) };
    }

    return { ...fallback, outcome, text: "No change. " + text };
  }

  if (selection.action === "install") {
    return installResult(target, facts, fallback);
  }

  if (!appliedStatus[selection.action].includes(row.status)) {
    return fallback;
  }

  const notes = selection.action === "uninstall" ? removalNotes : appliedNotes;
  return { ...fallback, success: true, notes: notes(facts, target) };
}

/** Why the target scope cannot take the plugin that the user saw. */
interface TargetProblem {
  readonly kind: NonNullable<BrowserResult["problem"]>;
  readonly text: string;
}

function disablingLayer(
  layers: Layers,
  key: string,
  local: boolean | undefined,
  promotion: { readonly enabled: boolean } | undefined,
): ApplyConflict["layer"] | undefined {
  // Both browser reads load Base as current, even when the user chose Local.
  const declared = resolveInstallDeclaredEnabled({
    current: local ? layers.other : layers.current,
    other: local ? layers.current : layers.other,
    targetIsLocal: !!local,
    key,
    promotion,
  });
  if (declared !== false) {
    return undefined;
  }

  return ownValue(layers.other.plugins, key)?.enabled === undefined ? "Base" : "Local";
}

async function previewInstall(
  cwd: string,
  scope: Scope,
  commands: readonly PluginChange[],
): Promise<ApplyConflict[]> {
  const [layers, records] = await Promise.all([
    loadTargetLayers({ cwd, scope, local: false }),
    // The command gate explains an incompatible generation and how to reset it.
    loadVisibleMarketplaces({ cwd, scope }).catch(() => undefined),
  ]);
  if (layers.kind === "unreadable") {
    throw new Error("Cannot read " + scope + " configuration.");
  }

  if (!records) {
    return [];
  }

  const conflicts: ApplyConflict[] = [];
  for (const { plugin, marketplace, local } of commands) {
    const own = records.find(({ record }) => record.name === marketplace);
    const record = ownValue(own?.record.plugins, plugin);
    if (record && record.provenance !== "dependency") {
      continue;
    }

    const key = plugin + "@" + marketplace;
    const layer = disablingLayer(layers, key, local, record);
    if (layer) {
      conflicts.push({ key, layer });
    }
  }

  return conflicts;
}

/** What the check before an installation found. */
interface TargetCheck {
  readonly disablingLayer?: ApplyConflict["layer"] | undefined;
  readonly problem?: TargetProblem;
  /** The version of the dependency that the target scope has, which an install makes explicit. */
  readonly dependency?: string | undefined;
}

async function checkTarget(
  cwd: string,
  selection: PluginSelection,
  check: OfferCheck,
): Promise<TargetCheck> {
  const { marketplace, plugin } = selection;
  const { source, target, promoted, isAdded } = check;
  const [records, layers] = await Promise.all([
    loadVisibleMarketplaces({ cwd }),
    loadTargetLayers({ cwd, scope: target, local: false }),
  ]);
  if (layers.kind === "unreadable") {
    const text = "Cannot read " + target + " configuration.";
    return { problem: { kind: "unreadable", text } };
  }

  const own = records.find((m) => m.scope === target && m.record.name === marketplace);
  const resolved = own ?? records.find((m) => m.scope === "user" && m.record.name === marketplace);
  const record = ownValue(own?.record.plugins, plugin);
  if (record && record.provenance !== "dependency") {
    const text = "Already installed in " + target + " scope: " + plugin + ".";
    return { problem: { kind: "installed", text } };
  }

  if (promoted && !record?.enabled) {
    return { problem: { kind: "changed", text: "The installation changed. Check it again." } };
  }

  const current = layer(layers.current.marketplaces, layers.other.marketplaces, marketplace);
  const before = own ? localLayer(source.layer) : undefined;
  // A marketplace that the batch added or declared has the source that the user saw. Base cannot
  // use it while only Local declares it.
  const isExpected =
    own && isAdded
      ? selection.local === true || current !== "local"
      : resolved?.scope === source.scope && localLayer(current) === before;
  if (
    !resolved ||
    !isExpected ||
    sourceKey(resolved.record.source as ParsedSource, resolved.record.marketplaceRoot) !==
      source.sourceKey
  ) {
    const text = "The marketplace changed. Check the offer again.";
    return { problem: { kind: "changed", text } };
  }

  return {
    dependency: record?.version,
    disablingLayer: disablingLayer(layers, plugin + "@" + marketplace, selection.local, record),
  };
}

/** Runs a fetch and keeps its events, because the rows leave out what a stop ended. */
async function runFetch(
  selection: PickerResult,
  control: FetchControl,
  runWith: (control: FetchControl) => Promise<readonly TuiPresentation[]>,
): Promise<BrowserResult> {
  const events: FetchProgress[] = [];
  const items = await runWith({
    ...control,
    onProgress(event) {
      events.push(event);
      control.onProgress(event);
    },
  });
  const result = bulkResult(items, events);
  if (selection.plugin === undefined) {
    return result;
  }

  // The stop can also come before the one source began.
  const { report } = result;
  const canceled = !!report && report.canceled.length + report.notStarted.length > 0;
  return { ...resultFor(selection, items), canceled };
}

/**
 * Factory: returns the async handler closed over the action handlers. The
 * browser's own notifications render from the router's command run (D-05),
 * and the handler forwards that run to every action handler it calls. With a
 * cache, the plugin rows come from the facts that it holds (SCACHE-01). All
 * browsers of `session` share the reload that a change made due (PBO-06).
 */
export function makeBrowseHandler(
  handlers: BrowseActionHandlers,
  session: BrowserSession,
  completionCache?: CompletionCache,
): SubcommandHandler {
  const enableRepairs: NonNullable<ImportClaudeSettingsOptions["onScope"]>["enableRepairs"] =
    new Map();
  return async (args, ctx, run): Promise<void> => {
    if (rejectArguments(args, { ctx, run, usage: USAGE, surplus: "browse takes no arguments." })) {
      return;
    }

    // Non-TUI modes have no terminal for the picker.
    const mode = ctx.mode;
    if (mode !== "tui") {
      notifyUsageError(ctx, run, {
        message: `Browse is unavailable in ${mode} mode. Use /claude:plugin list instead.`,
        usage: mode === "print" ? "" : USAGE,
      });
      return;
    }

    const cwd = ctx.cwd;
    let overlay: OverlayHandle | undefined;
    let open = true;
    const confirm = async (title: string, message: string): Promise<boolean> => {
      overlay?.setHidden(true);
      try {
        return await ctx.ui.confirm(title, message);
      } finally {
        if (open) {
          overlay?.setHidden(false);
        }
      }
    };

    const browserHandlers: BrowseActionHandlers = {
      ...handlers,
      install: (args, context, capture, view) =>
        overlay
          ? handlers.install(args, context, capture, view, { confirm })
          : handlers.install(args, context, capture, view),
      update: (args, context, capture, view, browser) =>
        handlers.update(args, context, capture, view, overlay ? { ...browser, confirm } : browser),
    };
    async function refresh() {
      const [project, user] = await Promise.all([
        readScope(ctx, cwd, "project", run, completionCache),
        readScope(ctx, cwd, "user", run, completionCache),
      ]);
      return [...project, ...user];
    }

    let marketplaces: readonly MarketplaceEntry[];
    try {
      marketplaces = await refresh();
    } catch (error: unknown) {
      const record = invalidStoredRecord(cwd, error);
      const scope = record?.scope ?? "user";
      const diagnosis = record?.invalidJson
        ? `Invalid JSON in state.json. Move it aside, then run /claude:plugin reset --scope ${scope} --keep-data.`
        : "Invalid marketplace source in state.json.";
      const failedRow: PluginFailedMessage = {
        status: "failed",
        name: "(browse)",
        reasons: [],
        cause: record ? new Error(diagnosis) : (error as Error),
        severity: "error",
        needsReload: false,
      };
      notify(ctx, run, {
        marketplaces: [{ name: "(browse)", scope, plugins: [failedRow] }],
      });
      return;
    }

    /** Reads the offer. A result means that the command must not run. */
    async function checkOffer(
      selection: PluginSelection,
      check: OfferCheck,
    ): Promise<Pick<TargetCheck, "dependency"> & { readonly result?: BrowserResult }> {
      const { source, confirmed } = check;
      const isRead = selection.action === "info";
      const { plugin, marketplace } = selection;
      const lookup = { action: "info", scope: source.scope, plugin, marketplace } as const;
      // The user saw no offer of a member of a batch, so nothing compares it.
      const read =
        isRead || confirmed
          ? resultFor(
              lookup,
              await runSelection(browserHandlers, lookup, ctx, run, { offerOnly: true }),
            )
          : undefined;
      if (read && (!read.info || read.info.status === "failed")) {
        const reason = read.info?.reasons?.join(", ");
        return { result: reason ? { ...read, failure: { reason, causes: [] } } : read };
      }

      const { problem, dependency, disablingLayer } = await checkTarget(cwd, selection, check);
      if (problem) {
        const { kind, text } = problem;
        const ended = { success: false, reload: false, ...read, info: undefined };
        return { result: { ...ended, text, problem: kind } };
      }

      if (read && isRead) {
        return { result: read };
      }

      if (disablingLayer && disablingLayer !== check.disablingLayer) {
        const text = "The configuration changed. Check it again.";
        return {
          result: { success: false, reload: false, info: undefined, text, problem: "changed" },
        };
      }

      return !read || isDeepStrictEqual(confirmed, read.info)
        ? { dependency }
        : { result: { ...read, info: undefined, text: "The offer changed. Check it again." } };
    }

    /**
     * An enabled dependency that becomes explicit keeps its files, so the result says that
     * a copy still lacks parts, and names the version when its source can have a newer one.
     * A hash stands for a plugin without a version, and nobody read it.
     *
     * An install without Partial makes a dependency explicit, unless the dependency itself
     * lacks some parts. Its row says only that the plugin is installed. The row is the same
     * when another Pi made the dependency explicit after the check, and then Partial would
     * not help. Only the record tells the two apart.
     */
    async function dependencyResult(
      selection: PluginSelection,
      check: OfferCheck,
      result: BrowserResult,
      version: string,
    ): Promise<BrowserResult> {
      const { notes = [] } = result;
      const status = check.promoted?.status ?? "installed";
      const inPart = status === "partially-installed" ? " partially installed" : "";
      const at =
        status === "installed" || version.startsWith("hash-") ? "" : " at version " + version;
      if (result.success && (inPart || at)) {
        return { ...result, notes: [...notes, "It stays" + inPart + at + "."] };
      }

      if (selection.partial || result.outcome?.kind !== "already installed") {
        return result;
      }

      const { dependency } = await checkTarget(cwd, selection, check).catch(
        (): TargetCheck => ({}),
      );
      return dependency !== undefined
        ? { ...result, outcome: { kind: "needs-partial" }, failure: { reason: "", causes: [] } }
        : result;
    }

    /**
     * Reads a plugin with the plugins that need it. PBL-07: `withOffer` also reads what its
     * marketplace offers now. That read uses no network and leaves the record alone.
     */
    async function inspectPlugin(
      selection: PluginSelection,
      withOffer: boolean,
    ): Promise<BrowserResult> {
      const { plugin, marketplace, scope } = selection;
      const [items, dependents, offered] = await Promise.all([
        runSelection(browserHandlers, selection, ctx, run),
        readDependents({ cwd, scope, plugin, marketplace }),
        withOffer && runSelection(browserHandlers, selection, ctx, run, { offerOnly: true }),
      ]);
      const { info: offer } = offered ? resultFor(selection, offered) : {};
      const isKnown = offer !== undefined && offer.status !== "failed";
      return { ...resultFor(selection, items), dependents, ...(isKnown && { offer }) };
    }

    /**
     * Checks an update or reinstall against the offer its form showed. A row that says
     * why the plugin stayed can leave out the version, so the record tells it. That read uses
     * no network.
     */
    async function movePlugin(
      selection: PluginSelection,
      shownOffer?: UpdateConsent,
    ): Promise<BrowserResult> {
      const items = await runSelection(browserHandlers, selection, ctx, run, { shownOffer });
      const result = resultFor(selection, items);
      if (!lacksVersion(result.change)) {
        return result;
      }

      const { plugin, marketplace, scope } = selection;
      const lookup = { action: "info", plugin, marketplace, scope } as const;
      const read = await runSelection(browserHandlers, lookup, ctx, run);
      return resultFor(selection, items, resultFor(lookup, read).info?.version);
    }

    /**
     * PBO-05: runs one typed command for each plugin that is left, one after the other. It has
     * no signal, so closing the browser stops none of them. A command that ends before its
     * plugin could not sync the marketplace, so no other plugin of that one starts.
     */
    async function changeRest(
      selection: BulkChange,
      only: readonly PluginChange[],
      follow: BulkCheck["onProgress"],
    ): Promise<BrowserResult> {
      const steps = only.map((command) => {
        const { scope, marketplace, plugin } = command;
        return { command, target: { scope, marketplace, plugin } };
      });
      follow({ kind: "started", targets: steps.map(({ target }) => target) });
      const ends: RestEnd[] = [];
      const stopped = new Set<string>();
      let reload = false;
      for (const { command, target } of steps) {
        const market = target.scope + " " + target.marketplace;
        if (stopped.has(market)) {
          ends.push({ target });
          continue;
        }

        follow({ kind: "begun", target });
        const events: UpdateProgress[] = [];
        const options: RunOptions = {
          shownOffer: bulkConsent(selection),
          onProgress(event) {
            events.push(event);
          },
        };
        // eslint-disable-next-line no-await-in-loop -- The commands share the state lock of a scope.
        const items = await runSelection(browserHandlers, command, ctx, run, options).catch(
          () => [],
        );
        follow({ kind: "settled", target });
        if (events.at(-1)?.kind === "begun") {
          stopped.add(market);
        }

        const beside =
          selection.action === "reinstall" && hasThrown(items)
            ? reinstallDoubt
            : movedNote(movedBy(events));
        ends.push({ target, said: saidBy(items, beside) });
        reload ||= needsReload(items) || beside !== "";
      }

      const bulk = restReport(selection.action, ends);
      return { text: "", info: undefined, success: false, reload, bulk };
    }

    /** Runs a change of several plugins. An update has events, which name what never began. */
    async function changeSeveral(
      selection: BulkChange,
      follow: BulkCheck["onProgress"],
    ): Promise<BrowserResult> {
      if (selection.only) {
        return changeRest(selection, selection.only, follow);
      }

      if (selection.action !== "update") {
        const items = await runSelection(browserHandlers, selection, ctx, run, {
          shownOffer: bulkConsent(selection),
        });
        return selection.action === "prune"
          ? pruneResult(items, selection.dryRun === true)
          : reinstallResult(items);
      }

      const events: UpdateProgress[] = [];
      const items = await runSelection(browserHandlers, selection, ctx, run, {
        shownOffer: bulkConsent(selection),
        onProgress(event) {
          events.push(event);
          follow(event);
        },
      });
      return updateResult(items, events);
    }

    async function readPendingScope(requested: Scope): Promise<PendingScope> {
      let scope = requested;
      let review: PendingReview | undefined;
      const handler: SubcommandHandler = (args, context, derived, view) => {
        scope = view?.scope ?? requested;
        return handlers.pending(args, context, derived, view, (_scope, plan) => {
          review = plan;
        });
      };

      const items = await captureTuiPresentations(ctx, run, (derived) =>
        runThroughGates(
          { commandId: "plugin pending", handler, args: "--scope " + requested },
          ctx,
          derived,
        ),
      );
      const affected = new Set(
        review?.affected.map(
          ({ holder, dependency, enabled }) =>
            holder + (enabled ? "" : " (disabled)") + " needs " + dependency,
        ),
      );
      const rows = [...items.flatMap((item) => reconcileLines(item, review)), ...affected].map(
        shownText,
      );
      const actionable = items.some(
        ({ presentation }) => presentation.kind === "cascade" && presentation.envelope.needsApply,
      );
      return { scope, rows, review: actionable ? review : undefined };
    }

    async function readPending(): Promise<PendingScope[]> {
      const first = await readPendingScope("project");
      return first.scope === "user" ? [first] : [first, await readPendingScope("user")];
    }

    async function applyPending(scopes: ReadonlyMap<Scope, PendingReview>, args: string) {
      const changed = "The plan changed. Review it before applying.";
      for (const [requested, previous] of scopes) {
        // eslint-disable-next-line no-await-in-loop -- Stop at the first changed scope before reading the next.
        const { scope, review } = await readPendingScope(requested);
        if (
          !review ||
          scope !== requested ||
          [...review.targets].some((target) => !previous.targets.has(target))
        ) {
          return { lines: [changed], reload: false, isError: true };
        }
      }

      let stopped: Scope | undefined;
      const handler: SubcommandHandler = (input, context, derived, view) =>
        handlers.pluginApply(input, context, derived, view, {
          scopes,
          onReviewNeeded: (scope) => {
            stopped = scope;
          },
        });
      const items = await captureTuiPresentations(ctx, run, (derived) =>
        runThroughGates({ commandId: "plugin apply", handler, args }, ctx, derived),
      );
      const lines = items.flatMap((item) => reconcileLines(item)).map(shownText);
      const error = items.find((item) => item.severity === "error");
      const isError = !!stopped || !items.some((item) => item.isOutcome) || !!error;
      if (stopped && !error) {
        lines.unshift(changed);
      }

      return {
        lines,
        reload: needsReload(items),
        isError,
        warning: items.some((item) => item.severity === "warning"),
        failure: error && applyFailure(error),
        remaining: isError ? unfinishedApply(scopes.keys(), items, stopped) : [],
      };
    }

    async function reset(args: string, request: ResetRequest) {
      const handler: SubcommandHandler = (raw, context, derived, view) =>
        handlers.pluginReset(raw, context, derived, view, request);
      return captureTuiPresentations(ctx, run, (derived) =>
        runThroughGates({ commandId: "plugin reset", handler, args }, ctx, derived),
      );
    }

    async function autoapply(args: string) {
      const items = await captureTuiPresentations(ctx, run, (derived) =>
        runThroughGates(
          { commandId: "plugin autoapply", handler: handlers.autoapply, args },
          ctx,
          derived,
        ),
      );
      const outcome = items.find((item) => item.isOutcome);
      if (outcome?.presentation.kind === "autoapply-status") {
        return outcome.presentation;
      }

      // A configuration diagnostic can quote a saved option. Keep just the file and reasons.
      const failures = items
        .flatMap(cascadeRows)
        .map(
          ({ row, scope }) =>
            "Autoapply failed for " +
            row.name +
            " [" +
            scope +
            "]: " +
            row.reasons.join(", ") +
            ".",
        );
      return shownText(failures.length ? failures.join(" ") : textOf(items));
    }

    let opened: PluginBrowser | undefined;
    let next: "reload" | undefined;
    try {
      await ctx.ui.custom<null>(
        (tui, theme, _kb, done) => {
          const browser = new PluginBrowser({
            ...(run.origin.kind === "command" &&
              run.origin.commandId === "plugin manage" && { initialTab: "Installed" }),
            tui,
            theme,
            marketplaces,
            previewInstall: (scope, commands) => previewInstall(cwd, scope, commands),
            previewRemoval: ({ marketplace: name, scope, local }) =>
              previewMarketplaceRemoval({ name, scope, local, cwd: ctx.cwd }),
            async refresh() {
              marketplaces = await refresh();
              return marketplaces;
            },
            readPending,
            applyPending,
            async resetHint() {
              const [first, second] = await otherGenerationScopes(cwd);
              return first && !second ? "Only " + caption(first.scope) + " needs recovery" : "";
            },
            async reviewReset(args) {
              let review: ResetReview | undefined;
              const items = await reset(args, {
                kind: "review",
                onReview(value) {
                  review = value;
                },
              });
              const gate = items.find((item) => item.presentation.kind === "scope-roots-refused");
              return (
                review ??
                (gate?.text
                  ? shownText(gate.text)
                  : "Cannot preview Reset. Check the scope and try again.")
              );
            },
            async confirmReset(args, review) {
              let outcome: ResetOutcome | undefined;
              const items = await reset(args, {
                kind: "confirm",
                review,
                onOutcome(value) {
                  outcome = value;
                },
              });
              return resetReport(review, outcome, items);
            },
            async reviewImport(scopes) {
              let pending: readonly Scope[] | undefined;
              const args = scopes.length === 1 ? "--scope " + scopes.join("") : "";
              const handler: SubcommandHandler = async () => {
                pending = await pendingImportScopes(ctx.cwd, scopes, enableRepairs);
              };

              await captureTuiPresentations(ctx, run, (derived) =>
                runThroughGates({ commandId: "plugin import", handler, args }, ctx, derived),
              );
              return pending;
            },
            async importSettings(scope, retry) {
              if (!retry) {
                for (const chosen of scope === "all" ? (["project", "user"] as const) : [scope]) {
                  enableRepairs.delete(chosen);
                }
              }

              const events: ImportObservation[] = [];
              const observe = Object.assign(
                (event: ImportObservation) => {
                  events.push(event);
                },
                { enableRepairs },
              );
              const items = await handlers.import(scope, ctx, run, observe);
              return importReport(events, items);
            },
            async readAutoapply(): Promise<AutoapplySettings | string> {
              const result = await autoapply("");
              if (typeof result === "string") {
                return result;
              }

              const files = new Set(result.files.map(({ scope, file }) => scope + ":" + file));
              if (files.size !== 4) {
                return "Cannot read all four Autoapply settings.";
              }

              return { ...result, trusted: ctx.isProjectTrusted() };
            },
            async changeAutoapply(args) {
              const result = await autoapply(args);
              return typeof result === "string" ? result : undefined;
            },
            async configure(target, origin, mount, { ownsOptions }) {
              assert.ok(ownsOptions);
              const result = { saved: false };
              const items = await captureTuiPresentations(ctx, run, async (derived) => {
                result.saved =
                  (await runOptionSession({
                    ctx,
                    run: derived,
                    target,
                    origin,
                    mount,
                    ownsOptions,
                  })) === "saved";
              });
              if (!items.length) {
                return undefined;
              }

              const text =
                result.saved && items.every((item) => item.severity === "info")
                  ? "Configured " + target.plugin + "."
                  : textOf(items);
              return { text, success: result.saved, reload: needsReload(items) };
            },
            async perform(selection, check, control) {
              if (isMarketCommand(selection)) {
                const before = marketplaces;
                const result = await runMarketCommand(handlers, selection, ctx, run);
                const refreshed = await refresh().catch(() => undefined);
                marketplaces = refreshed ?? marketplaces;
                return { ...marketResult(selection, result, before, refreshed), refreshed };
              }

              if (control) {
                return runFetch(selection, control, (followed) =>
                  runSelection(browserHandlers, selection, ctx, run, { control: followed }),
                );
              }

              if (check?.kind === "bulk") {
                assert(selection.plugin === undefined && selection.action !== "fetch");
                return changeSeveral(selection, check.onProgress);
              }

              assert(selection.plugin !== undefined);

              if (selection.action === "info" && (!check || check.kind === "update")) {
                return inspectPlugin(selection, check !== undefined);
              }

              if (selection.action === "update" || selection.action === "reinstall") {
                assert(check?.kind === "update");
                return movePlugin(selection, check.shownOffer);
              }

              assert(check?.kind === undefined);
              const checked = check && (await checkOffer(selection, check));
              if (checked?.result) {
                return checked.result;
              }

              const items = await runSelection(browserHandlers, selection, ctx, run);
              const result = resultFor(selection, items);
              return check && checked?.dependency !== undefined
                ? dependencyResult(selection, check, result, checked.dependency)
                : result;
            },
            session,
            exit: (wish) => {
              next = wish;
              done(null);
            },
          });
          opened = browser;
          return {
            capturesViewportInput: browser.capturesViewportInput,
            render: (width: number) => browser.render(width),
            handleInput: (key: string) => {
              browser.handleInput(key);
            },
            handleMouse: (event: TuiMouseEvent) => browser.handleMouse(event),
            invalidate: () => {
              browser.invalidate();
            },
            dispose: () => {
              browser.dispose();
            },
          };
        },
        {
          overlay: true,
          overlayOptions: { width: "100%", maxHeight: "100%", anchor: "top-left" },
          onHandle: (handle) => {
            overlay = handle;
          },
        },
      );
    } finally {
      open = false;
      await opened?.settle();
    }

    if (next === "reload") {
      await handlers.reload("", ctx, run);
    }
  };
}
