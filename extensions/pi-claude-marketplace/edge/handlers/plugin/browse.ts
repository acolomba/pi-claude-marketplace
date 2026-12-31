// edge/handlers/plugin/browse.ts
//
// Thin-shim handler factory for `/claude:plugin browse` -- the interactive
// SelectList browser over configured marketplaces and their plugins.
//
// TUI-only: `ctx.mode === "tui"` guards `ctx.ui.custom` (a terminal
// component). Non-TUI modes receive a refusal naming the `list` command.
//
// No load changes installation state (`loadMarketplaceEntries` ->
// `loadVisibleMarketplaces` and each catalog counted through the shared
// `edge/marketplace-counts.ts`, NFR-5 / NFR-8, and the per-marketplace
// `pluginLoader` -> `loadPluginListPayload`, which can write the status cache,
// SCACHE-01). The action screen uses loadPluginDetails. No loader uses the network.
// The option editor takes the selected installation directly. Other actions
// use the same arguments and handlers as the typed subcommands.
//
// IL-2: no direct `ctx.ui.notify` -- the action handlers route through
// shared/notify.ts themselves. BLOCK C: imports from picker/ (sibling),
// orchestrators/, domain/, shared/ (types), platform/ (types).

import { sourceLogical, type ParsedSource } from "../../../domain/source.ts";
import {
  loadVisibleMarketplaces,
  recordedManifestPath,
} from "../../../orchestrators/marketplace/shared.ts";
import { loadPluginListPayload } from "../../../orchestrators/plugin/list-flow.ts";
import { loadPluginDetails } from "../../../orchestrators/plugin/operations.ts";
import { hasEditableOptions } from "../../../orchestrators/plugin/option-edit.ts";
import { notify, notifyUsageError } from "../../../shared/notification-dispatch.ts";
import {
  PluginBrowser,
  type MarketplaceEntry,
  type PickerResult,
} from "../../browser/plugin-browser.ts";
import { offeredPluginCount } from "../../marketplace-counts.ts";

import { rejectArguments } from "./shared.ts";

import type { ActiveMcpImplementation, ExtensionCommandContext } from "../../../platform/pi-api.ts";
import type { CompletionCache } from "../../../shared/completion-cache.ts";
import type { NotificationRun } from "../../../shared/notification-run.ts";
import type {
  PluginFailedMessage,
  PluginNotificationMessage,
} from "../../../shared/notification-types.ts";
import type { SubcommandHandler } from "../../router.ts";
import type { editPluginOptions } from "./edit-options.ts";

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
  readonly editPluginOptions: typeof editPluginOptions;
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
      const installed = Object.entries(record.plugins);
      const configurable = await Promise.all(
        installed.map(([name, plugin]) => hasEditableOptions(cwd, scope, name, plugin)),
      );

      return {
        name: record.name,
        scope,
        pluginCount: await offeredPluginCount(record.name, source, recordedManifestPath(record)),
        installedCount: installed.length,
        configurablePlugins: new Set(
          installed.filter((_, index) => configurable[index]).map(([name]) => name),
        ),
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

/**
 * Dispatch the picker result to the matching typed subcommand handler.
 */
async function dispatch(
  handlers: BrowseActionHandlers,
  result: PickerResult,
  ctx: ExtensionCommandContext,
  run: NotificationRun,
): Promise<void> {
  if (result.action === "configure") {
    const { plugin, marketplace, scope } = result;
    return handlers.editPluginOptions(ctx, run, { plugin, marketplace, scope }, "configure");
  }

  const args = actionArgs(result);
  switch (result.action) {
    case "install":
      return handlers.install(args, ctx, run);
    case "uninstall":
      return handlers.uninstall(args, ctx, run);
    case "info":
      return handlers.pluginInfo(args, ctx, run);
    case "enable":
      return handlers.enable(args, ctx, run);
    case "disable":
      return handlers.disable(args, ctx, run);
  }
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

    const cwd = ctx.cwd;
    const pluginLoader = makePluginLoader(
      ctx,
      cwd,
      run.softDeps.mcpImplementation,
      completionCache,
    );

    const result = await ctx.ui.custom<PickerResult | null>((tui, theme, _kb, done) => {
      const browser = new PluginBrowser({
        tui,
        theme,
        marketplaces,
        pluginLoader,
        detailsLoader: (mp, plugin) => loadPluginDetails(cwd, mp.scope, mp.name, plugin),
        onSelect: (r) => {
          done(r);
        },
        onCancel: () => {
          done(null);
        },
      });
      return {
        render: (w: number) => browser.render(w),
        invalidate: () => {
          browser.invalidate();
        },
        handleInput: (data: string) => {
          browser.handleInput(data);
        },
      };
    });

    if (result === null) {
      return;
    }

    await dispatch(handlers, result, ctx, run);
  };
}
