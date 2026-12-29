import { isRenderablePluginKey, renderDependentKeys } from "../../domain/dependencies.ts";
import {
  type ContentReason,
  type PluginFailedMessage,
  type PluginUninstalledMessage,
  type PluginUninstallSkippedMessage,
} from "../../shared/notification-types.ts";

import { noteCause } from "./update-row.ts";

import type { CommandContext, MarketplaceRows } from "../../shared/notify-context.ts";
import type { Scope } from "../../shared/types.ts";

// D-05-11 / D-06-06: the command-private reasons owned by `uninstall` are
// `dependents unsatisfied` (a removal that went through while other installed
// plugins in the scope still declared the target) and `dependency pruned` (a
// dependency record `--prune` swept out after the named plugin). Each row
// constant below pins its literals to the closed `Reason` set with
// `satisfies readonly ContentReason[]`, so a typo is a compile error.

/**
 * uninstall's private status set: a success `uninstalled` row, a `failed` row,
 * or the LAYER-05 `skipped` row for a plugin the other layer still declares.
 * NO soft-dep marker ever appears on any of them (MSG-SD-3) -- no row declares
 * `dependencies`, and the marker policy is off for all three.
 */
type UninstallStatus = "uninstalled" | "failed" | "skipped";

/** The command label and complete per-status reason policy. */
export const UNINSTALL_CONTEXT = {
  Messaging: { label: "Plugin uninstall" },
  rowPolicies: {
    uninstalled: { markers: false, contentReasons: true },
    failed: { markers: false, contentReasons: true },
    skipped: { markers: false, contentReasons: true },
  },
} as const satisfies CommandContext<UninstallStatus>;

/** D-05-11: the pruned row's brace under the deleting disposition. */
const PRUNED_ROW_REASONS = ["dependency pruned"] as const satisfies readonly ContentReason[];

/**
 * D-05-11 / D-05-09: the pruned row's brace under `--keep-data`. The order is
 * contractual: why the plugin went, then what was kept.
 */
const PRUNED_ROW_REASONS_DATA_KEPT = [
  "dependency pruned",
  "data kept",
] as const satisfies readonly ContentReason[];

/**
 * D-05-11 / PRUNE-04: the row for one dependency record `--prune` removed. It
 * is an ordinary `uninstalled` row -- same status, glyph, `info` severity and
 * reload hint as the named plugin's row -- because the operation IS an
 * uninstall; only the brace differs, and it says why a plugin the user did not
 * name went. `keepData` is the whole command's disposition (D-05-09), so the
 * pruned row carries `data kept` exactly when the primary row does. The kept
 * workflow comes last, as on the primary row.
 */
export function composePrunedRow(args: {
  readonly plugin: string;
  readonly version: string;
  readonly keepData: boolean;
  /**
   * D-SI-02 / WISO-04: the removal left a workflow file in place, because
   * another scope claims it too.
   */
  readonly workflowKept: boolean;
}): PluginUninstalledMessage {
  const reasons = args.keepData ? PRUNED_ROW_REASONS_DATA_KEPT : PRUNED_ROW_REASONS;
  return {
    status: "uninstalled",
    name: args.plugin,
    version: args.version,
    reasons: [...reasons, ...workflowReasons(false, args.workflowKept)],
    severity: "info",
    needsReload: true,
  };
}

/** WR-06 / DATA-01: the named plugin's row under `--keep-data` alone. */
const UNINSTALLED_ROW_REASONS_DATA_KEPT = ["data kept"] as const satisfies readonly ContentReason[];

/**
 * LOAD-03 / D-06-06: the named plugin's row when other installed plugins in
 * the scope still declared it. The removal went through, so the token rides
 * the success row and states the consequence; the dependents themselves ride
 * the row's cause line.
 */
const UNINSTALLED_ROW_REASONS_DEPENDENTS = [
  "dependents unsatisfied",
] as const satisfies readonly ContentReason[];

/**
 * LOAD-03 / D-05-09: both axes on one row. The order is contractual, and it is
 * the pruned row's rule applied to this row's pair: the brace says what the
 * removal means for the rest of the scope before it says what was left on
 * disk, because the disposition is a footnote about the plugin that went while
 * the dependents are the fact the operator has to act on.
 */
const UNINSTALLED_ROW_REASONS_DEPENDENTS_DATA_KEPT = [
  "dependents unsatisfied",
  "data kept",
] as const satisfies readonly ContentReason[];

/** The two axes that were the brace's whole content before WLIF-06. */
function scopeAndDiskReasons(
  keepData: boolean,
  hasDependents: boolean,
): readonly ContentReason[] | undefined {
  if (hasDependents) {
    return keepData
      ? UNINSTALLED_ROW_REASONS_DEPENDENTS_DATA_KEPT
      : UNINSTALLED_ROW_REASONS_DEPENDENTS;
  }

  return keepData ? UNINSTALLED_ROW_REASONS_DATA_KEPT : undefined;
}

/**
 * The workflow tokens at the end of a removal's brace: first the command that
 * stays registered until a reload (WLIF-06), then the workflow file that the
 * removal left in place (D-SI-02 / WISO-04). One removal can do both.
 */
function workflowReasons(
  staleWorkflowCommand: boolean,
  workflowKept: boolean,
): readonly ContentReason[] {
  return [
    ...(staleWorkflowCommand ? (["stale workflow command"] as const) : []),
    ...(workflowKept ? (["workflow kept"] as const) : []),
  ];
}

/**
 * The named plugin's brace, composed from the INDEPENDENT axes the row can
 * carry: what the removal means for the rest of the scope, what it left on
 * disk, whether it retired a workflow command that stays registered until a
 * reload, and whether it left a workflow file in place. None replaces another,
 * and with none present the row keeps its byte-frozen brace-less form
 * (D-02-01).
 */
function uninstalledRowReasons(
  keepData: boolean,
  hasDependents: boolean,
  workflows: readonly ContentReason[],
): readonly ContentReason[] | undefined {
  const reasons = [...(scopeAndDiskReasons(keepData, hasDependents) ?? []), ...workflows];
  return reasons.length > 0 ? reasons : undefined;
}

/**
 * The dependents as the cause line names them: the keys themselves when every
 * one of them is renderable, and their count when any is not.
 *
 * T-06-02: the keys are the holder keys `findDependents` derived from STATE
 * records, so their halves are bounded only by `domain/name.ts::assertSafeName`
 * -- which admits `"`, `,`, spaces and bidi controls. Interpolated unchecked,
 * one hostile name could forge the rest of the sentence, and the cause-chain
 * renderer neither redacts nor escapes what it prints. The count form drops no
 * information the operator cannot recover: the next load gives each dependent
 * its own row.
 */
function renderDependents(dependents: readonly string[]): string {
  if (dependents.every(isRenderablePluginKey)) {
    return dependents.join(", ");
  }

  return dependents.length === 1 ? "1 other plugin" : `${dependents.length} other plugins`;
}

/**
 * D-CPL5-07: the sentence for a plugin that can come back, because the config
 * could not record that the user removed it, or nothing. `listers` are the
 * plugins that list it as optional, and `configFile` is the base name of the
 * file.
 */
export function forgottenNote(listers: readonly string[], configFile: string): string | undefined {
  if (listers.length === 0) {
    return undefined;
  }

  const verb = listers.length === 1 ? "lists" : "list";
  return `${renderDependents(listers)} ${verb} it as optional and can bring it back, because ${configFile} cannot declare its marketplace`;
}

/**
 * The named plugin's success row. It stays an `info` row with its reload stamp
 * whatever the brace says: the uninstall was carried out in full, which is the
 * info arm of the severity model. The consequence for the dependents is not
 * this row's subject -- it is reported at the next load, at warning, by the
 * load-time check, which gives each dependent its own row and the full remedy.
 *
 * T-06-01: the cause line names the dependents through `renderDependents` and
 * chains no nested cause behind it, so no absolute path and no unchecked name
 * reaches the rendered sentence.
 */
export function composeUninstalledRow(args: {
  readonly plugin: string;
  readonly version?: string;
  readonly keepData: boolean;
  /** Sorted `name@marketplace` keys of the records that still declare the plugin. */
  readonly dependents: readonly string[];
  /** D-CPL5-07: the sentence of `forgottenNote`, behind the dependents. */
  readonly note?: string | undefined;
  /**
   * WLIF-06: the cascade took at least one workflow envelope off disk. The host
   * exposes no unregister call, so the command that envelope registered stays
   * runnable until a reload, and the row names that rather than reporting a
   * clean removal.
   */
  readonly staleWorkflowCommand: boolean;
  /**
   * D-SI-02 / WISO-04: the removal left a workflow file in place, because
   * another scope claims it too.
   */
  readonly workflowKept: boolean;
}): PluginUninstalledMessage {
  const hasDependents = args.dependents.length > 0;
  const reasons = uninstalledRowReasons(
    args.keepData,
    hasDependents,
    workflowReasons(args.staleWorkflowCommand, args.workflowKept),
  );
  return {
    status: "uninstalled",
    name: args.plugin,
    ...(args.version !== undefined && { version: args.version }),
    ...(reasons !== undefined && { reasons }),
    ...noteCause(
      hasDependents ? `required by ${renderDependents(args.dependents)}` : undefined,
      args.note,
    ),
    // D-03/D-06: a realized uninstall transition reloads Pi resources. WLIF-06:
    // it is `info` when the removal reached the desired state and `warning`
    // when it was carried out but a retired command lingers. The data
    // disposition, the dependents consequence, and a kept workflow do NOT move
    // the channel -- the uninstall was carried out in full on each, and the
    // kept file belongs to the other scope's record.
    severity: args.staleWorkflowCommand ? "warning" : "info",
    needsReload: true,
  };
}

/**
 * LAYER-05 / D-MF-03: the row of an uninstall that dropped only its target
 * layer's declaration, because the other layer still declares the plugin and
 * the plugin stays installed. It is a `warning`: the plugin the user asked to
 * uninstall is still there. Nothing left disk, so there is no reload. The
 * cause line is fixed text that names the flag to type to uninstall it from
 * the other layer.
 */
export function composeKeptInstalledRow(args: {
  readonly plugin: string;
  readonly version?: string | undefined;
  readonly otherLayer: "base" | "local";
}): PluginUninstallSkippedMessage {
  const base = args.otherLayer === "base";
  return {
    status: "skipped",
    name: args.plugin,
    ...(args.version !== undefined && { version: args.version }),
    reasons: [base ? "still installed in base layer" : "still installed in local layer"],
    cause: new Error(
      base
        ? "Run the command again without --local to uninstall it."
        : "Run the command again with --local to uninstall it.",
    ),
    severity: "warning",
    needsReload: false,
  };
}

/**
 * LAYER-08 / D-MF-03: the cause line of an uninstall refused because plugins
 * the target layer declares still need the plugin. It names them and the order
 * that unblocks the uninstall. T-06-02: `renderDependentKeys` counts the
 * needers when a key could forge the sentence.
 */
export function composeDependencyRefusalCause(args: {
  readonly plugin: string;
  readonly marketplace: string;
  readonly needers: readonly string[];
}): string {
  return `Uninstall ${renderDependentKeys(args.needers)} first, then ${args.plugin}@${args.marketplace}.`;
}

/**
 * LAYER-08 / D-MF-03: the row of an uninstall that removed nothing, because
 * only plugins the other layer declares still need the plugin. It is a
 * `warning`: the plugin the user asked to uninstall is still there, and
 * nothing left disk, so there is no reload. The cause line names the needers
 * and the config that declares them (T-06-02: through
 * `renderDependentKeys`).
 */
export function composeNeededElsewhereRow(args: {
  readonly plugin: string;
  readonly marketplace: string;
  readonly version?: string | undefined;
  readonly needers: readonly string[];
  readonly otherLayer: "base" | "local";
}): PluginUninstallSkippedMessage {
  const layer =
    args.otherLayer === "base"
      ? "The base config (claude-plugins.json)"
      : "The local config (claude-plugins.local.json)";
  const verb = args.needers.length === 1 ? "needs" : "need";
  return {
    status: "skipped",
    name: args.plugin,
    ...(args.version !== undefined && { version: args.version }),
    reasons: ["dependents remain"],
    cause: new Error(
      `${layer} declares ${renderDependentKeys(args.needers)}, which ${verb} ${args.plugin}@${args.marketplace}.`,
    ),
    severity: "warning",
    needsReload: false,
  };
}

/**
 * PRUNE-04: the standalone report's blocks. The named plugin's marketplace
 * comes first with its row first; every pruned member joins the block of its
 * own marketplace, and a marketplace that only lost members gets a block of
 * its own in the order the sweep reached it. Rows inside a block keep removal
 * order. With no members the result is the single block the plain uninstall
 * renders (D-05-12).
 */
export function composeRemovalBlocks(args: {
  readonly primary: { readonly marketplace: string; readonly row: PluginUninstalledMessage };
  readonly members: readonly {
    readonly marketplace: string;
    readonly row: PluginUninstalledMessage | PluginFailedMessage;
  }[];
  readonly scope: Scope;
}): readonly MarketplaceRows<PluginUninstalledMessage | PluginFailedMessage>[] {
  const blocks = new Map<string, (PluginUninstalledMessage | PluginFailedMessage)[]>([
    [args.primary.marketplace, [args.primary.row]],
  ]);
  for (const member of args.members) {
    const rows = blocks.get(member.marketplace);
    if (rows === undefined) {
      blocks.set(member.marketplace, [member.row]);
    } else {
      rows.push(member.row);
    }
  }

  return [...blocks].map(([name, plugins]) => ({ name, scope: args.scope, plugins }));
}
