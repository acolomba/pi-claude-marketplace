// edge/handlers/plugin/browse.ts
//
// The command owns outstanding work even after Pi dismisses the view.

import { matchesKey, wrapTextWithAnsi } from "@earendil-works/pi-tui";

import { sourceLogical, type ParsedSource } from "../../../domain/source.ts";
import {
  loadVisibleMarketplaces,
  recordedManifestPath,
} from "../../../orchestrators/marketplace/shared.ts";
import { loadPluginListPayload } from "../../../orchestrators/plugin/list-flow.ts";
import {
  captureTuiPresentations,
  notify,
  notifyUsageError,
  type TuiPresentation,
} from "../../../shared/notification-dispatch.ts";
import {
  PluginBrowser,
  type BrowserTui,
  type MarketplaceEntry,
  type PluginBrowserOptions,
  type PickerResult,
} from "../../browser/plugin-browser.ts";
import { offeredPluginCount } from "../../marketplace-counts.ts";
import { runThroughStateGenerationGate } from "../../state-generation-gate.ts";

import { rejectArguments } from "./shared.ts";

import type {
  ActiveMcpImplementation,
  ExtensionCommandContext,
  Theme,
} from "../../../platform/pi-api.ts";
import type { CompletionCache } from "../../../shared/completion-cache.ts";
import type { NotificationRun } from "../../../shared/notification-run.ts";
import type {
  PluginFailedMessage,
  PluginNotificationMessage,
} from "../../../shared/notification-types.ts";
import type { SubcommandHandler } from "../../router.ts";

const USAGE = "Usage: /claude:plugin browse";

/**
 * The existing subcommand handlers the browser dispatches into. Passed in by
 * `register.ts` so the browse handler does not reconstruct the handler map
 * (no circular factory). Each handler receives the browse command's own
 * notification run.
 */
export interface BrowseActionHandlers {
  readonly install: SubcommandHandler;
  readonly uninstall: SubcommandHandler;
  readonly pluginInfo: SubcommandHandler;
  readonly enable: SubcommandHandler;
  readonly disable: SubcommandHandler;
}

/**
 * Eager marketplace-row projection. `loadVisibleMarketplaces` returns the
 * persistence-tier record verbatim, and each catalog is counted through the
 * shared `offeredPluginCount` (D-BG-1201, NFR-5, NFR-8); the browse handler
 * only needs the display fields to seed the picker's first screen.
 */
async function loadMarketplaceEntries(cwd: string): Promise<readonly MarketplaceEntry[]> {
  const visible = await loadVisibleMarketplaces({ cwd });
  return Promise.all(
    visible.map(async ({ scope, record }): Promise<MarketplaceEntry> => {
      const source = record.source as ParsedSource;
      return {
        name: record.name,
        scope,
        pluginCount: await offeredPluginCount(record.name, source, recordedManifestPath(record)),
        installedCount: Object.keys(record.plugins).length,
        source: sourceLogical(source),
      };
    }),
  );
}

/**
 * Build the per-marketplace plugin loader the browser injects. It asks
 * `loadPluginListPayload` for the chosen marketplace in that row's own scope
 * (SC-6 / LST-05), so the rows come from that scope's record and catalog
 * alone and agree with the row's counts (D-BG-1201). They never include the
 * project rows that the unfiltered list folds under a user header (D-13-17),
 * because marketplaces render per scope on every surface except the plugin
 * list (CMC-21). When no block matches, the loader returns no rows. The
 * browser projects the raw `PluginNotificationMessage` rows onto its display
 * entries. The loader changes no installation state and prints nothing, so it
 * takes no notification run, only the browse command's MCP implementation,
 * whose view the rows show (MREC-03). With a cache, the rows come from its
 * facts, and the loader can write its file (SCACHE-01).
 */
function makePluginLoader(
  ctx: ExtensionCommandContext,
  cwd: string,
  mcpImplementation: ActiveMcpImplementation,
  completionCache: CompletionCache | undefined,
): (marketplace: MarketplaceEntry) => Promise<readonly PluginNotificationMessage[]> {
  return async (mp): Promise<readonly PluginNotificationMessage[]> => {
    const payload = await loadPluginListPayload({
      ctx,
      cwd,
      scope: mp.scope,
      marketplace: mp.name,
      mcpImplementation,
      completionCache,
    });
    const block = payload.find((b) => b.name === mp.name && b.scope === mp.scope);
    return block?.plugins ?? [];
  };
}

/**
 * Build the arg string the typed subcommand handler expects. Every action
 * targets a single `<plugin>@<marketplace>` in the marketplace's scope,
 * with optional `--local` targeting `claude-plugins.local.json`.
 */
function actionArgs(result: PickerResult): string {
  const local = result.local === true ? " --local" : "";
  return `${result.plugin}@${result.marketplace} --scope ${result.scope}${local}`;
}

/** Runs the same handler and generation check as a typed command. */
async function runSelection(
  handlers: BrowseActionHandlers,
  selection: PickerResult,
  ctx: ExtensionCommandContext,
  run: NotificationRun,
): Promise<readonly TuiPresentation[]> {
  const { action, plugin, marketplace } = selection;
  const handler = action === "info" ? handlers.pluginInfo : handlers[action];
  const args = actionArgs(selection);
  return captureTuiPresentations(ctx, run, async (derived) => {
    // The parser splits on the first @ and treats quotes and spaces as syntax.
    if (
      plugin.includes("@") ||
      plugin.startsWith("-") ||
      /[\s"'\p{Cc}]/u.test(plugin + marketplace)
    ) {
      notifyUsageError(ctx, derived, { message: "Invalid plugin reference.", usage: USAGE });
      return;
    }

    await runThroughStateGenerationGate(
      { commandId: `plugin ${action}`, handler, args },
      ctx,
      derived,
      () => handler(args, ctx, derived),
    );
  });
}

interface Feedback {
  readonly selection: PickerResult;
  readonly items: readonly TuiPresentation[];
  readonly refreshFailed: boolean;
}

function safeLine(line: string): string {
  return line.replace(/[\p{Cc}\p{Bidi_Control}\p{Zl}\p{Zp}]/gu, " ");
}

function feedbackLines(feedback: Feedback, width: number, theme: Theme): string[] {
  const { selection, items, refreshFailed } = feedback;
  const { action, plugin, marketplace, scope } = selection;
  const config = selection.local ? "/local" : "/base";
  const layer = action === "install" ? config : "";
  const title = `${action.charAt(0).toUpperCase()}${action.slice(1)} ${plugin}@${marketplace} [${scope}${layer}]`;
  const border = theme.fg("accent", "─".repeat(width));
  const lines = [theme.bold(safeLine(title))];
  for (const item of items) {
    const { severity } = item;
    for (const line of item.text?.split("\n") ?? []) {
      const text = safeLine(line);
      lines.push(severity === "info" ? text : theme.fg(severity, text));
    }
  }

  if (!items.some((item) => item.isOutcome)) {
    lines.push("The command reported no outcome.");
  }

  if (refreshFailed) {
    lines.push("Could not refresh the browser. Close it and try again.", "esc close");
  } else if (action === "info") {
    lines.push("esc back");
  } else {
    lines.push("→ Info", "enter info • esc back");
  }

  return [border, ...lines.flatMap((line) => wrapTextWithAnsi(line, width)), border];
}

interface SessionOptions {
  readonly ctx: ExtensionCommandContext;
  readonly run: NotificationRun;
  readonly handlers: BrowseActionHandlers;
  readonly marketplaces: readonly MarketplaceEntry[];
  readonly pluginLoader: ReturnType<typeof makePluginLoader>;
  readonly tui: BrowserTui;
  readonly theme: Theme;
  readonly done: (response: null) => void;
}

function createSession(options: SessionOptions) {
  const { ctx, run, handlers, theme, tui, pluginLoader, done } = options;
  let closed = false;
  let generation = 0;
  let pending: Promise<void> | undefined;
  let feedback: Feedback | undefined;
  let browser = new PluginBrowser(pickerOptions(options.marketplaces));

  function dispose(): void {
    closed = true;
    generation++;
  }

  function exit(): void {
    if (closed) {
      return;
    }

    dispose();
    done(null);
  }

  function pickerOptions(marketplaces: readonly MarketplaceEntry[]): PluginBrowserOptions {
    const epoch = generation;
    return {
      theme,
      marketplaces,
      pluginLoader,
      tui: {
        requestRender() {
          if (epoch === generation) {
            tui.requestRender();
          }
        },
      },
      onSelect: select,
      onCancel: exit,
    };
  }

  async function perform(selection: PickerResult, epoch: number): Promise<void> {
    const items = await runSelection(handlers, selection, ctx, run);
    let refreshed: readonly MarketplaceEntry[];
    try {
      refreshed = closed ? [] : await loadMarketplaceEntries(ctx.cwd);
    } catch {
      // Keep the action's outcome, but never offer stale rows for a second action.
      refreshed = [];
    }

    if (epoch !== generation) {
      const failure = items.find((item) => item.presentation.kind === "internal-error");
      if (failure !== undefined) {
        throw new Error(failure.text);
      }

      return;
    }

    if (refreshed.length > 0) {
      browser = new PluginBrowser(pickerOptions(refreshed));
    }

    feedback = { selection, items, refreshFailed: refreshed.length === 0 };
    tui.requestRender();
    pending = undefined;
  }

  function select(selection: PickerResult): void {
    const epoch = ++generation;
    pending = Promise.resolve().then(() => perform(selection, epoch));
    // A host failure closes the view. The command still awaits the rejected promise.
    void pending.catch(exit);
  }

  function handleInput(key: string): void {
    if (closed) {
      return;
    }

    if (matchesKey(key, "ctrl+c")) {
      exit();
      return;
    }

    if (pending !== undefined) {
      return;
    }

    if (feedback === undefined) {
      browser.handleInput(key);
    } else if (matchesKey(key, "escape")) {
      if (feedback.refreshFailed) {
        exit();
        return;
      }

      feedback = undefined;
      tui.requestRender();
    } else if (
      !feedback.refreshFailed &&
      feedback.selection.action !== "info" &&
      matchesKey(key, "enter")
    ) {
      select({ ...feedback.selection, action: "info", local: false });
    }
  }

  return {
    handleInput,
    dispose,
    async settle() {
      dispose();
      await pending;
    },
    invalidate() {
      browser.invalidate();
    },
    render(width: number) {
      if (closed) {
        return [];
      }

      return feedback === undefined ? browser.render(width) : feedbackLines(feedback, width, theme);
    },
  };
}

/**
 * Factory: returns the async handler closed over the action handlers. The
 * browser's own notifications render from the router's command run (D-05),
 * and the handler forwards that run to every action handler it calls. With a
 * cache, the plugin rows come from the facts that it holds (SCACHE-01).
 */
export function makeBrowseHandler(
  handlers: BrowseActionHandlers,
  completionCache?: CompletionCache,
): SubcommandHandler {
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

    // Eager marketplace load. The plugins for a marketplace load lazily
    // inside the browser when the marketplace is opened.
    let marketplaces;
    try {
      marketplaces = await loadMarketplaceEntries(ctx.cwd);
    } catch (err) {
      const failedRow: PluginFailedMessage = {
        status: "failed",
        name: "(browse)",
        reasons: [],
        cause: err as Error,
        severity: "error",
        needsReload: false,
      };
      notify(ctx, run, {
        marketplaces: [
          {
            name: "(browse)",
            scope: "user",
            plugins: [failedRow],
          },
        ],
      });
      return;
    }

    if (marketplaces.length === 0) {
      notify(ctx, run, { marketplaces: [] });
      return;
    }

    const pluginLoader = makePluginLoader(
      ctx,
      ctx.cwd,
      run.softDeps.mcpImplementation,
      completionCache,
    );

    let session: ReturnType<typeof createSession> | undefined;
    try {
      await ctx.ui.custom<null>((tui, theme, _kb, done) => {
        session = createSession({
          ctx,
          run,
          handlers,
          marketplaces,
          pluginLoader,
          tui,
          theme,
          done,
        });
        return session;
      });
    } finally {
      await session?.settle();
    }
  };
}
