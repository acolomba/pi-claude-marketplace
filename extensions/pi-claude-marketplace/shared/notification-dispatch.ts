/**
 * shared/notification-dispatch.ts -- the sole site that calls the Pi notify
 * API (IL-2) and appendEntry API (JOUT-01). Text reaches `deliver`, which makes
 * exactly one notify call from the argument tuple the text strategy returns
 * (D-02). The text strategy in notification-grammar.ts supplies both the text
 * and the argument count (D-15).
 *
 * Two paths reach the sink:
 *
 *  - The structured path. Every structured emission (`notify` and the context
 *    emitters) is first presented once (notification-present.ts, JOUT-02). The
 *    text strategy composes the body from that presentation and hands it with
 *    the envelope to `formatEnvelopeArguments`; the JSON strategy
 *    (notification-json.ts) reads the same value. Severity is a caller-stamped
 *    per-row field, reduced to the envelope's severity at resolve time
 *    (SEV-02). The command's run supplies the soft-dep snapshot (D-05).
 *  - The raw-surface path. Each helper builds one `RawSurface` kind, which
 *    `resolveRawSurface` serializes before transport selection (D-13). The MCP
 *    config notice helper builds one per non-empty notice section.
 *    Usage helpers receive the command run for the entry sink (D-05-05).
 *
 * The fallow rule `architecture/notify-chokepoint` excludes this file, so it
 * needs no inline suppression.
 *
 * Callers import vocabulary from `notification-types.ts` and rendering or
 * dispatch behavior directly from this file. No barrel re-exports.
 */

import { hookDebugLog } from "./debug-log.ts";
import { resolveCommandError } from "./notification-command-error.ts";
import {
  composeMarketplaceCloneLines,
  composePluginLines,
  composePluginSearchBody,
  composeReconcileAppliedBody,
  formatCommandJson,
  formatEnvelopeArguments,
  formatRawSurface,
  renderMarketplaceInfo,
  renderMarketplaceInfoCascade,
  renderMarketplaceNotAdded,
  renderMpHeader,
  renderPluginInfo,
  renderPluginInfoCascade,
  renderPruneCommittedWarning,
  renderPruneEmpty,
  renderReconcilePendingEmpty,
} from "./notification-grammar.ts";
import { toWirePayload } from "./notification-json.ts";
import {
  presentCascade,
  presentNotification,
  presentPluginSearch,
  presentReconcileApplied,
  presentUpdateNoOp,
} from "./notification-present.ts";
import {
  RAW_SURFACE_SEVERITY,
  IS_RAW_OUTCOME,
  mcpConfigNoticeSurfaces,
  resolveRawSurface,
  terminalSafeHookNotice,
} from "./notification-resolve.ts";
import { COMMAND_DELIVERY, requireNotificationMode } from "./notification-run.ts";
import { composeRetainedWorkflowsAdvisories } from "./notification-summary.ts";
import { reloadCommandFor } from "./session-host.ts";

import type { NotificationContext } from "../platform/pi-api.ts";
import type { CommandErrorPresentation } from "./notification-command-error.ts";
import type { NotifyArguments } from "./notification-grammar.ts";
import type { CascadePresentation, NotificationPresentation } from "./notification-present.ts";
import type {
  RowPolicyMap,
  ResolvedEnvelope,
  ResolvedMarketplace,
  ResolvedRawSurface,
} from "./notification-resolve.ts";
import type {
  NotificationEntrySink,
  NotificationOrigin,
  NotificationRun,
  CommandRunState,
} from "./notification-run.ts";
import type {
  AutoapplyStatusSurface,
  BackgroundUpdatePlugin,
  CascadeNotificationMessage,
  HookSurface,
  Severity,
  LoadSurface,
  McpConfigNotice,
  NotificationMessage,
  PluginOptionsSurface,
  PluginSearchMessage,
  ReconcileAppliedCascadeMessage,
  RetainedWorkflowStaging,
  ScopeRootsOverlap,
  StateGenerationFinding,
  UsageErrorMessage,
} from "./notification-types.ts";
import type { ReloadCommand } from "./session-host.ts";
import type { Scope } from "./types.ts";

/** One browser action emission, with the same wording as the typed command. */
export interface TuiPresentation {
  readonly presentation: NotificationPresentation | ResolvedRawSurface | CommandErrorPresentation;
  readonly isOutcome: boolean;
  readonly severity: Severity;
  readonly text: string | undefined;
}

const CAPTURE = Symbol();

interface ActionRun extends NotificationRun {
  readonly [CAPTURE]?: (item: TuiPresentation) => void;
}

/** Collects only the TUI command emissions of this call, including any failure after partial work. */
export async function captureTuiPresentations(
  ctx: NotificationContext,
  run: NotificationRun,
  action: (run: NotificationRun) => Promise<void>,
): Promise<readonly TuiPresentation[]> {
  switch (run.origin.kind) {
    case "load":
    case "hook":
      await action(run);
      return [];
    case "command":
      break;
  }

  const items: TuiPresentation[] = [];
  let open = true;
  const derived: ActionRun = {
    ...run,
    [CAPTURE]: (item) => {
      if (open) {
        items.push(item);
      }
    },
  };
  try {
    await action(derived);
  } catch (cause: unknown) {
    switch (requireNotificationMode(ctx.mode)) {
      case "tui": {
        const presentation = resolveCommandError(cause, run.commandState?.needsReload ?? false);
        items.push({
          presentation,
          isOutcome: true,
          text: presentation.summary,
          severity: presentation.severity,
        });
        break;
      }

      case "print":
      case "json":
      case "rpc":
        throw cause;
    }
  } finally {
    open = false;
  }

  return items;
}

function isCommandOutcome(
  presentation: NotificationPresentation | ResolvedRawSurface | CommandErrorPresentation,
): boolean {
  return "envelope" in presentation
    ? isStructuredOutcome(presentation)
    : IS_RAW_OUTCOME[presentation.kind];
}

function isStructuredOutcome(presentation: NotificationPresentation): boolean {
  switch (presentation.kind) {
    case "cascade":
    case "marketplace-info":
    case "plugin-info":
    case "marketplace-info-cascade":
    case "plugin-info-cascade":
    case "marketplace-not-added":
    case "reconcile-pending-empty":
    case "prune-empty":
    case "prune-committed-warning":
    case "reconcile-applied-cascade":
    case "plugin-search":
      return true;
  }
}

function commandStateFor(run: NotificationRun): CommandRunState | undefined {
  switch (run.origin.kind) {
    case "command":
      return run.commandState;
    case "load":
    case "hook":
      return undefined;
  }
}

/**
 * D-02 / D-15: makes exactly one notify call with the text strategy's arity.
 */
function deliver(ctx: NotificationContext, args: NotifyArguments): void {
  if (args.length === 1) {
    ctx.ui.notify(args[0]);
  } else {
    ctx.ui.notify(args[0], args[1]);
  }
}

/** Delivers a command failure without requiring an inventory snapshot. */
export function notifyCommandError(
  ctx: NotificationContext,
  entrySink: NotificationEntrySink,
  origin: Extract<NotificationOrigin, { kind: "command" }>,
  state: CommandRunState,
  cause: unknown,
): void {
  if (state.settled || state.delivery !== COMMAND_DELIVERY.open) {
    return;
  }

  switch (requireNotificationMode(ctx.mode)) {
    case "tui":
    case "print":
      // Command handlers can throw any value; text preserves its identity.
      throw cause;
    case "json":
    case "rpc": {
      const presentation = resolveCommandError(cause, state.needsReload);
      const isOutcome = isCommandOutcome(presentation);
      appendCommand(entrySink, origin, state, toWirePayload(presentation, origin), isOutcome);
      return;
    }
  }
}

function appendEntry(sink: NotificationEntrySink, payload: ReturnType<typeof toWirePayload>): void {
  sink.appendEntry("claude-plugin", payload);
}

function appendCommand(
  sink: NotificationEntrySink,
  origin: Extract<NotificationOrigin, { kind: "command" }>,
  state: CommandRunState,
  payload: ReturnType<typeof toWirePayload>,
  isOutcome: boolean,
): void {
  try {
    appendEntry(sink, payload);
  } catch (cause: unknown) {
    // D-08: transport failures must not enter business recovery or rollback.
    state.delivery = COMMAND_DELIVERY.recovering;
    const recovery = resolveCommandError(cause, state.needsReload);
    try {
      appendEntry(sink, toWirePayload(recovery, origin));
      state.hasOutcome = true;
      state.delivery = COMMAND_DELIVERY.open;
    } catch {
      state.delivery = COMMAND_DELIVERY.closed;
      try {
        hookDebugLog(recovery.summary);
      } catch {
        // Debug output cannot restart delivery or reject the command.
      }
    }

    return;
  }

  state.hasOutcome ||= isOutcome;
}

function emitWithSummary(
  ctx: NotificationContext,
  envelope: ResolvedEnvelope,
  body: string,
  reload: ReloadCommand | undefined,
): void {
  deliver(ctx, formatEnvelopeArguments(envelope, body, reload));
}

/** D-14: the entry point for the hook-origin group of raw surfaces. */
function emitHookSurface(
  ctx: NotificationContext,
  run: NotificationRun,
  surface: HookSurface,
): void {
  emitPresentation(ctx, run, resolveRawSurface(surface));
}

/** D-14: the entry point for the load-origin group of raw surfaces. */
function emitLoadSurface(
  ctx: NotificationContext,
  run: NotificationRun,
  surface: LoadSurface,
): void {
  emitPresentation(ctx, run, resolveRawSurface(surface));
}

/**
 * RAWS-04 / D-13: reports that the load-time reconcile aborted. `cause` is the
 * live thrown value; resolve serializes it.
 */
export function notifyReconcileAborted(
  ctx: NotificationContext,
  run: NotificationRun,
  cause: unknown,
): void {
  emitLoadSurface(ctx, run, { kind: "reconcile-aborted", cause });
}

/**
 * RAWS-04 / D-13: reports that the load pass could not refresh `scope`'s
 * plugin PATH because its install state is unreadable.
 */
export function notifyPluginPathSkipped(
  ctx: NotificationContext,
  run: NotificationRun,
  scope: Scope,
  reason: string,
): void {
  emitLoadSurface(ctx, run, { kind: "plugin-path-skipped", scope, reason });
}

/**
 * GEN-02: reports that the load skipped the finding's scope, because its
 * `state.json` holds a generation this build does not read, and names the reset.
 */
export function notifyStateGenerationSkipped(
  ctx: NotificationContext,
  run: NotificationRun,
  finding: StateGenerationFinding,
): void {
  emitLoadSurface(ctx, run, { ...finding, kind: "state-generation-skipped" });
}

/**
 * AUP-03 / D-PL8-10: reports the plugins a background update moved. An empty
 * list emits nothing, so no payload breaks the schema's one-row minimum.
 */
export function notifyBackgroundUpdate(
  ctx: NotificationContext,
  run: NotificationRun,
  plugins: readonly BackgroundUpdatePlugin[],
): void {
  if (plugins.length === 0) {
    return;
  }

  emitLoadSurface(ctx, run, { kind: "background-update", plugins });
}

/**
 * Usage error notify (ES-3 primitive). Builds the `usage-error` kind from the
 * caller's message and usage block (RAWS-01, D-06). The text strategy joins
 * them with one blank line when usage is nonempty, at `error` severity
 * (SNM-13). That blank line is part of the user contract, and
 * `test/shared/notification-dispatch.test.ts` asserts it byte-for-byte (the
 * SNM-13 case).
 */
export function notifyUsageError(
  ctx: NotificationContext,
  run: NotificationRun,
  message: UsageErrorMessage,
): void {
  emitPresentation(
    ctx,
    run,
    resolveRawSurface({
      kind: "usage-error",
      message: message.message,
      usage: message.usage,
    }),
  );
}

/**
 * Builds the `usage-info` kind for an explicit help request (RAWS-01, D-06).
 * The text strategy renders the usage verbatim at explicit `info` severity.
 */
export function notifyUsageInfo(
  ctx: NotificationContext,
  run: NotificationRun,
  usage: string,
): void {
  emitPresentation(ctx, run, resolveRawSurface({ kind: "usage-info", usage }));
}

/** AAP-04: sends what `/claude:plugin autoapply` shows, or what its set form wrote. */
export function notifyAutoapplyStatus(
  ctx: NotificationContext,
  run: NotificationRun,
  surface: AutoapplyStatusSurface,
): void {
  emitPresentation(ctx, run, resolveRawSurface(surface));
}

/** D-PO3-05: sends the options of a plugin and their states, as `configure` lists them. */
export function notifyPluginOptions(
  ctx: NotificationContext,
  run: NotificationRun,
  surface: PluginOptionsSurface,
): void {
  emitPresentation(ctx, run, resolveRawSurface(surface));
}

/**
 * RELOADCMD-D1: sends the outcome of `/claude:plugin reload` right before Pi
 * reloads. Pi's terminal shows its own reload, so the text strategy emits
 * nothing; json and rpc append the payload.
 */
export function notifyReloadStarted(ctx: NotificationContext, run: NotificationRun): void {
  emitPresentation(ctx, run, resolveRawSurface({ kind: "reload-started" }));
}

/**
 * GEN-03: sends the outcome of a command that refused, and changed nothing,
 * because the finding's `state.json` holds a generation this build does not
 * read.
 */
export function notifyStateGenerationRefused(
  ctx: NotificationContext,
  run: NotificationRun,
  finding: StateGenerationFinding,
): void {
  emitPresentation(ctx, run, resolveRawSurface({ ...finding, kind: "state-generation-refused" }));
}

/**
 * ISO-03 / D-SI-01: sends the outcome of a command that refused, and changed
 * nothing, because this project's `.pi` folder is, or may be, the Pi agent
 * folder.
 */
export function notifyScopeRootsRefused(
  ctx: NotificationContext,
  run: NotificationRun,
  relation: ScopeRootsOverlap,
): void {
  emitPresentation(ctx, run, resolveRawSurface({ kind: "scope-roots-refused", relation }));
}

/**
 * ISO-01: warns that the project scope is read as the user scope, or skipped,
 * because this project's `.pi` folder is, or may be, the Pi agent folder. A
 * read-only command sends it before its own outcome, which it never counts as,
 * and the load sends it as a load entry.
 */
export function notifyScopeRootsShared(
  ctx: NotificationContext,
  run: NotificationRun,
  relation: ScopeRootsOverlap,
): void {
  emitPresentation(ctx, run, resolveRawSurface({ kind: "scope-roots-shared", relation }));
}

/**
 * WISO-05 / D-SI-02: warns that the listed project plugins keep workflows in
 * this project's `.pi/workflows` folder, which is, or may be, the user workflow
 * folder, so those workflows show in every project. The load sends it; it is
 * never a command's outcome.
 */
export function notifyWorkflowFolderShared(
  ctx: NotificationContext,
  run: NotificationRun,
  relation: ScopeRootsOverlap,
  plugins: readonly string[],
): void {
  emitPresentation(
    ctx,
    run,
    resolveRawSurface({ kind: "workflow-folder-shared", relation, plugins }),
  );
}

/**
 * S2 / PR #51: the out-of-band seam for post-cascade hygiene warnings
 * (RAWS-02).
 *
 * Surfaces post-state-commit warnings (data-dir mkdir deferred,
 * agent foreign-content preserved, bridge-side soft warnings) that have no
 * representation in the `MarketplaceNotificationMessage` cascade body. The
 * reconcile apply pass collects these from
 * `InstallPluginOutcome.postCommitWarnings` across the install bucket and calls
 * this helper once -- a sanctioned exception to the per-cascade single-notify
 * discipline (RECON-04 / IL-2) that mirrors `import/execute.ts`'s
 * `pushDiagnostic` channel.
 *
 * The producers compose the header, which counts the lines, and redact the
 * lines (D-05). This helper builds the `diagnostic` kind, and the text strategy
 * joins the header and the lines at `"warning"` severity. A zero-length line
 * list emits nothing. Standalone-mode commands swallow these per D-19-01;
 * orchestrated-mode (cascade) callers use this seam.
 */
export function notifyDiagnostic(
  ctx: NotificationContext,
  run: NotificationRun,
  header: string,
  lines: readonly string[],
): void {
  if (lines.length === 0) {
    return;
  }

  emitPresentation(ctx, run, resolveRawSurface({ kind: "diagnostic", header, lines }));
}

/**
 * AFILE-04 / AFILE-02 / AFILE-06 / AVAR-04 / ANAME-07 / D-PG9-14 / D-PG10-21 /
 * D-PO5-03 / D-PO5-04: the one surface for MCP config notices. Bridges report the facts and
 * orchestrators call this after their own row. It emits one
 * `mcp-config-notices` kind per non-empty section, in section order
 * (comments-dropped, left-unchanged, override-kept, variables-missing,
 * credentials-blanked, tool-rules-unenforced, ca-file-removed,
 * entry-fields-dropped, server-name-taken, agent-grant-left-out,
 * agent-not-updated, option-blocked), at `"warning"` severity. An empty list
 * emits nothing. The origin is the caller's run: a command, or the load pass.
 */
export function notifyMcpConfigNotices(
  ctx: NotificationContext,
  run: NotificationRun,
  notices: readonly McpConfigNotice[],
): void {
  for (const surface of mcpConfigNoticeSurfaces(notices)) {
    emitPresentation(ctx, run, resolveRawSurface(surface));
  }
}

/**
 * T-62-09 IL-2 EXEMPTION: surfaces the `rewakeSummary` UI message from the
 * asyncRewake exit handler as the `async-rewake-summary` hook kind (RAWS-05,
 * D-08). This is the single sanctioned runtime notify originating from
 * `bridges/hooks/async-rewake/registry.ts`. The exemption exists because
 * `rewakeSummary` is the upstream Claude-Code-mandated UI status surface
 * declared in the plugin author's hook handler, and the hooks bridge has no
 * structured `NotificationMessage` arm for it (HOOK-06).
 *
 * The text strategy renders the summary verbatim at `"info"` severity. A
 * zero-length summary emits nothing, so the caller can pass an
 * `entry.rewakeSummary` field without a guard.
 */
export function notifyAsyncRewakeSummary(
  ctx: NotificationContext,
  run: NotificationRun,
  summary: string,
): void {
  if (summary.length === 0) {
    return;
  }

  emitHookSurface(ctx, run, { kind: "async-rewake-summary", summary });
}

/**
 * STOP-07 / D-88-01 IL-2 bridge seam: the one-shot Stop-hook override-cap
 * warning, built as the `stop-override-cap` hook kind (RAWS-05). The settle
 * dispatcher (`bridges/hooks/settle.ts`) calls this exactly once when Stop
 * hooks drive `cap` consecutive bridge re-entries -- block decisions and
 * additionalContext continuations share one consecutive re-entry counter
 * (D-88-08). The loop protection suppresses that re-entry, and this warning
 * makes a livelocking hook visible to the user rather than silently overridden
 * (the transparency prohibition behind D-88-01). Warning severity per the
 * tri-state model: the turn DID end (the protection worked) but the plugin's
 * block desire was deliberately suppressed, so the user should notice.
 *
 * `cap` is the settle bridge's own re-entry cap, so the warning states the
 * number that tripped it (D-07). The text strategy composes a non-empty summary
 * first line ("Stop hook override cap reached.") and, after a `\n\n`
 * separator, a detail block naming the plugin and the cap. The host UI prepends
 * the `Warning:` label to the summary line. The byte form is locked by
 * `test/architecture/hooks-cap-notify.test.ts` against the
 * `stop-override-cap` block in `docs/output-catalog.md`.
 */
export function notifyStopHookOverrideCap(
  ctx: NotificationContext,
  run: NotificationRun,
  pluginId: string,
  cap: number,
): void {
  emitHookSurface(ctx, run, { kind: "stop-override-cap", pluginId, cap });
}

/**
 * HOOK-05 / D-CF5-14 / D-CF5-24 IL-2 bridge seam: shows the user one notice a
 * plugin's hook gave, built as the `hook-notice` hook kind. The hooks bridge
 * (`bridges/hooks/dispatch.ts`) composes `text`, such as `<Event>[:<Tool>]
 * says: <text>` for a `systemMessage`, and calls this once per notice, in
 * routing order. The seam strips terminal escapes and control characters and
 * bounds the length (`terminalSafeHookNotice`); the text strategy renders the
 * result at the supplied severity, and the JSON strategy appends it as `text`; it
 * never reaches the model. A text that is empty, or that holds nothing but
 * escapes, emits nothing. The byte form is locked by
 * `test/architecture/hooks-notice-notify.test.ts` against the `hook-notice`
 * block in `docs/output-catalog.md`.
 */
export function notifyHookNotice(
  ctx: NotificationContext,
  run: NotificationRun,
  text: string,
  severity: Severity,
): void {
  const notice = terminalSafeHookNotice(text);
  if (notice.length === 0) {
    return;
  }

  emitHookSurface(ctx, run, { kind: "hook-notice", text: notice, severity });
}

/**
 * FMRUN-04 / D-RG6-02 / IL-2: shows a typed fork's result on the notify path,
 * built as the `fork-result` raw kind. Print mode is its one caller: there Pi
 * shows no message and gives an extension no way to print. The result is text
 * a model wrote, so it passes through `terminalSafeHookNotice` first, and the
 * text strategy renders it at `"info"` severity.
 */
export function notifyForkResult(
  ctx: NotificationContext,
  run: NotificationRun,
  result: { readonly name: string; readonly text: string },
): void {
  emitPresentation(
    ctx,
    run,
    resolveRawSurface({
      kind: "fork-result",
      name: result.name,
      text: terminalSafeHookNotice(result.text),
    }),
  );
}

/**
 * Structured-notification entry point. Sole public surface for state-change
 * notifications (SNM-12). The presentation step resolves severity, the summary
 * line, and the reload decision once (SNM-14, SNM-15, GRAM-04); the soft-dep
 * snapshot is the command run's (SNM-16, D-05). The text strategy then formats
 * that presentation.
 */
export function notify(
  ctx: NotificationContext,
  run: NotificationRun,
  message: NotificationMessage,
): void {
  emitPresentation(ctx, run, presentNotification(run, message));
}

/**
 * WR-06: append the message's advisory body lines as their own block, after the
 * composed body and BEFORE the tally and the reload-hint fold.
 *
 * The single render site for both carriers. A message shape that declares the
 * member gets the identical byte form whichever arm of a command produced it,
 * because the arms differ only in what they hand this function as `body`.
 */
function foldAdvisories(
  body: string,
  advisories: readonly string[] | undefined,
  retainedWorkflows: readonly RetainedWorkflowStaging[] | undefined,
): string {
  const lines = [
    ...(advisories ?? []),
    ...composeRetainedWorkflowsAdvisories(retainedWorkflows ?? []),
  ];
  return lines.length === 0 ? body : `${body}\n\n${lines.join("\n")}`;
}

/**
 * One text block per marketplace: its header, its clone note (D-SG-22), then
 * its plugin lines. It writes the same lines as grammar's
 * `composeMarketplaceBlock`; the dispatch and notify-context owner suites pin
 * the bytes.
 */
function composeContextBlocks(marketplaces: readonly ResolvedMarketplace[]): string[] {
  return marketplaces.map((mp) => {
    const lines = [renderMpHeader(mp), ...composeMarketplaceCloneLines(mp)];
    for (const row of mp.plugins) {
      lines.push(...composePluginLines(row, mp.scope));
    }

    return lines.join("\n");
  });
}

/**
 * JOUT-02: the text strategy's format of a cascade presentation. Caller-supplied
 * order is honored end-to-end (no internal sort), with one blank line between
 * marketplace blocks. An empty cascade renders the `(no marketplaces)`
 * sentinel; an empty no-op body is the empty string, so the no-op headline
 * prints alone (UGRM-01). WR-06: advisory body lines sit between the body and
 * the tally, so a command that can emit either cascade arm renders the
 * identical trailer from either one.
 */
function formatCascadePresentation(presentation: CascadePresentation): string {
  const blocks = composeContextBlocks(presentation.marketplaces);
  const composed =
    blocks.length === 0 && !presentation.envelope.noOp ? "(no marketplaces)" : blocks.join("\n\n");
  return foldAdvisories(composed, presentation.advisories, presentation.retainedWorkflows);
}

/**
 * JOUT-02: the text strategy's body of one presentation. Each body is composed
 * by the grammar renderers; the committed prune warning's renderer formats its
 * serialized cause.
 */
function formatPresentationBody(presentation: NotificationPresentation): string {
  switch (presentation.kind) {
    case "cascade":
      return formatCascadePresentation(presentation);
    case "reconcile-applied-cascade":
      return composeReconcileAppliedBody(presentation.marketplaces);
    case "plugin-search":
      return composePluginSearchBody(presentation.marketplaces);
    case "marketplace-info":
      return renderMarketplaceInfo(presentation.message);
    case "plugin-info":
      return renderPluginInfo(presentation.message);
    case "marketplace-info-cascade":
      return renderMarketplaceInfoCascade(presentation.message);
    case "plugin-info-cascade":
      return renderPluginInfoCascade(presentation.message);
    case "marketplace-not-added":
      return renderMarketplaceNotAdded(presentation.message, presentation.reason);
    case "reconcile-pending-empty":
      return foldAdvisories(
        renderReconcilePendingEmpty(presentation.message.command),
        presentation.message.advisories,
        presentation.message.retainedWorkflows,
      );
    case "prune-empty":
      return renderPruneEmpty(presentation.message);
    case "prune-committed-warning":
      return renderPruneCommittedWarning(presentation.scope, presentation.cause);
  }
}

/**
 * The text strategy for one presentation (MODE-01). `reload` is the command
 * its reload instructions name, none in a one-shot run (RELOADCMD-D1).
 */
function emitText(
  ctx: NotificationContext,
  presentation: NotificationPresentation | ResolvedRawSurface,
  reload: ReloadCommand | undefined,
): void {
  if ("envelope" in presentation) {
    emitWithSummary(ctx, presentation.envelope, formatPresentationBody(presentation), reload);
    return;
  }

  // RELOADCMD-D1: reload-started renders no text; the other kinds that can render
  // none return before transport selection.
  const args = formatRawSurface(presentation, reload);
  if (args !== undefined) {
    deliver(ctx, args);
  }
}

function capturePresentation(
  presentation: NotificationPresentation | ResolvedRawSurface,
  reload: ReloadCommand | undefined,
): TuiPresentation {
  const isOutcome = isCommandOutcome(presentation);
  if ("envelope" in presentation) {
    const [text] = formatEnvelopeArguments(
      presentation.envelope,
      formatPresentationBody(presentation),
      reload,
    );
    return { presentation, isOutcome, text, severity: presentation.envelope.severity };
  }

  return {
    presentation,
    isOutcome,
    text: formatRawSurface(presentation, reload)?.[0],
    severity: RAW_SURFACE_SEVERITY[presentation.kind],
  };
}

function collectLoadIssue(
  ctx: NotificationContext,
  run: NotificationRun,
  presentation: NotificationPresentation | ResolvedRawSurface,
  mode: string,
): void {
  if (run.origin.kind === "load" && run.loadIssues) {
    const item = capturePresentation(presentation, reloadCommandFor(mode, ctx));
    if (item.severity !== "info" && item.text) {
      run.loadIssues.push(item.text);
    }
  }
}

/**
 * MODE-01: selects transport from the live context for each presentation.
 */
function emitPresentation(
  ctx: NotificationContext,
  run: ActionRun,
  presentation: NotificationPresentation | ResolvedRawSurface,
): void {
  const state = commandStateFor(run);
  if (state?.settled || (state !== undefined && state.delivery !== COMMAND_DELIVERY.open)) {
    return;
  }

  if (state !== undefined && "envelope" in presentation) {
    state.needsReload ||= presentation.envelope.needsReload;
  }

  const mode = requireNotificationMode(ctx.mode);
  if (run.jsonResult !== undefined) {
    run.jsonResult.items.push(capturePresentation(presentation, reloadCommandFor(mode, ctx)));
    return;
  }

  collectLoadIssue(ctx, run, presentation, mode);

  switch (mode) {
    case "tui": {
      const reload = reloadCommandFor(mode, ctx);
      if (run[CAPTURE] !== undefined) {
        run[CAPTURE](capturePresentation(presentation, reload));
      } else {
        emitText(ctx, presentation, reload);
      }

      return;
    }

    case "print": {
      emitText(ctx, presentation, reloadCommandFor(mode, ctx));
      return;
    }

    case "json":
    case "rpc": {
      const isOutcome = isCommandOutcome(presentation);
      const payload = toWirePayload(presentation, run.origin);
      switch (run.origin.kind) {
        case "command":
          if (state !== undefined) {
            appendCommand(run.entrySink, run.origin, state, payload, isOutcome);
            return;
          }

          break;
        case "load":
        case "hook":
          break;
      }

      appendEntry(run.entrySink, payload);
      return;
    }
  }
}

/** Emits resolved command rows, advisories, and the stamped envelope. */
export function emitContextCascade(
  ctx: NotificationContext,
  run: NotificationRun,
  message: CascadeNotificationMessage,
  rowPolicies: RowPolicyMap,
): void {
  emitPresentation(ctx, run, presentCascade(run, message, rowPolicies));
}

/** Emits surviving rows followed by the fixed zero-update headline. */
export function emitUpdateNoOpCascade(
  ctx: NotificationContext,
  run: NotificationRun,
  message: CascadeNotificationMessage,
  rowPolicies: RowPolicyMap,
): void {
  emitPresentation(ctx, run, presentUpdateNoOp(run, message, rowPolicies));
}

/** Emits an applied reconcile cascade without a reload trailer. */
export function emitReconcileAppliedContextCascade(
  ctx: NotificationContext,
  run: NotificationRun,
  message: ReconcileAppliedCascadeMessage,
  rowPolicies: RowPolicyMap,
): void {
  emitPresentation(ctx, run, presentReconcileApplied(run, message, rowPolicies));
}

/** SROW-02: emits a plugin search under the command's own row policies. */
export function emitPluginSearchContext(
  ctx: NotificationContext,
  run: NotificationRun,
  message: PluginSearchMessage,
  rowPolicies: RowPolicyMap,
): void {
  emitPresentation(ctx, run, presentPluginSearch(run, message, rowPolicies));
}

/** Sends one result for an explicit --json request, including all command notices. */
export function notifyCommandJson(
  ctx: NotificationContext,
  run: NotificationRun,
  result: object,
): void {
  switch (requireNotificationMode(ctx.mode)) {
    case "print":
    case "tui":
      deliver(ctx, formatCommandJson(result));
      return;
    case "json":
    case "rpc":
      run.entrySink.appendEntry("claude-plugin-result", result);
      if (run.commandState !== undefined) {
        run.commandState.hasOutcome = true;
      }
  }
}
