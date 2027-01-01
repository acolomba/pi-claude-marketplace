// edge/register.ts
//
// D-04: two registration helpers `index.ts` calls to wire the
// `/claude:plugin` slash-command surface and the two read-only LLM tools
// onto the Pi extension API.
//
//   - registerClaudePluginCommand(pi, deps):
//       * pi.registerCommand("claude:plugin", { handler, getArgumentCompletions, description })
//         -- routes through routeClaudePlugin; arg completions go through
//         getArgumentCompletions + makeLocationsResolver(process.cwd(),
//         mcpImplementation).
//         The handler runs each command through the optional
//         `runForeground` gate, so a command waits for the background
//         autoupdate step in flight (D-PL8-04).
//       * RELOADCMD-D1: `reload` asks for Pi's reload through a request
//         set; the handler runs `ctx.reload()` after the command settled and
//         the foreground runner returned, because Pi makes the context stale
//         once it reloads.
//       * pi.on("session_start", ...) -- records whether the host takes later
//         commands, which completions read because Pi gives the completion
//         callback no context (RELOADCMD-D1), and installs the TC-7
//         autocomplete wrapper that scopes normalizeCompletionWhitespace to
//         lines matching isClaudePluginCommandLine, and the TC-10 rule that
//         keeps the menu closed on a command that can run as typed.
//
//   - registerClaudeMarketplaceTools(pi, completionCache):
//       * delegates to registerListMarketplacesTool + registerListPluginsTool.
//
// `process.cwd()` is acceptable here at the registration glue layer --
// this is the one site where it is sanctioned. The read happens inside
// the `getArgumentCompletions` callback, once per completion lookup, so
// completions resolve against the directory the process is in at the
// moment the user types, and no directory value is retained between
// lookups.
//
// BLOCK C: this file imports from edge/* (sibling), orchestrators/* (one
// allowed up-import), shared/* (leaf), and the Pi peer dep. The
// edge -> persistence/domain barrier is honored via the
// orchestrators/edge-deps.ts indirection -- `makeLocationsResolver`
// closes over persistence + domain surfaces inside orchestrators/, and
// this file consumes the returned shape only.
//
// IL-2: zero direct Pi-context notify calls. The slash-command
// handler path goes through `routeClaudePlugin` which uses
// notifyUsageError; the session_start wrapper installs an autocomplete
// provider but does NOT emit user-visible messages.

import { randomUUID } from "node:crypto";

import { makeLocationsResolver } from "../orchestrators/edge-deps.ts";
import { watchHookNames, type HookNameReader } from "../orchestrators/plugin/hook-names.ts";
import { createReinstallOperation } from "../orchestrators/plugin/operations.ts";
import { createNodeReinstallPlugins } from "../orchestrators/plugin/reinstall-flow.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { errorMessage } from "../shared/errors.ts";
import { notifyUsageInfo } from "../shared/notification-dispatch.ts";
import {
  openNotificationRun,
  openNotificationSnapshot,
  requireNotificationMode,
} from "../shared/notification-run.ts";

import { tokenizeArgs } from "./args.ts";
import { createBrowserSession } from "./browser/browser-session.ts";
import { runCommand } from "./command-run.ts";
import {
  isClaudePluginCommandLine,
  normalizeCompletionWhitespace,
} from "./completions/normalize.ts";
import { getArgumentCompletions } from "./completions/provider.ts";
import { createTabKey, pluginMenuSuggestions } from "./completions/terminal-menu.ts";
import { makeAddHandler } from "./handlers/marketplace/add.ts";
import { makeAutoupdateHandler } from "./handlers/marketplace/autoupdate.ts";
import { makeMarketplaceInfoHandler } from "./handlers/marketplace/info.ts";
import { makeMarketplaceListHandler } from "./handlers/marketplace/list.ts";
import { makeRemoveHandler } from "./handlers/marketplace/remove.ts";
import { makeMarketplaceUpdateHandler } from "./handlers/marketplace/update.ts";
import { makeApplyHandler } from "./handlers/plugin/apply.ts";
import { makeAutoapplyHandler } from "./handlers/plugin/autoapply.ts";
import { makeBootstrapHandler } from "./handlers/plugin/bootstrap.ts";
import { makeBrowseHandler, makeBrowseImport } from "./handlers/plugin/browse.ts";
import { makeConfigureHandler } from "./handlers/plugin/configure.ts";
import { makeEnableDisableHandler } from "./handlers/plugin/enable-disable.ts";
import { makeFetchHandler } from "./handlers/plugin/fetch.ts";
import { makeHelpHandler } from "./handlers/plugin/help.ts";
import { makeImportHandler } from "./handlers/plugin/import.ts";
import { makePluginInfoHandler } from "./handlers/plugin/info.ts";
import { makeInstallHandler } from "./handlers/plugin/install.ts";
import { makeListHandler } from "./handlers/plugin/list.ts";
import { runOptionSession } from "./handlers/plugin/option-session.ts";
import { makePendingHandler } from "./handlers/plugin/pending.ts";
import { makePruneHandler } from "./handlers/plugin/prune.ts";
import { makeReinstallHandler } from "./handlers/plugin/reinstall.ts";
import { makeReloadHandler } from "./handlers/plugin/reload.ts";
import { makeResetHandler } from "./handlers/plugin/reset.ts";
import { makeSearchHandler } from "./handlers/plugin/search.ts";
import { rejectArguments } from "./handlers/plugin/shared.ts";
import { makeUninstallHandler } from "./handlers/plugin/uninstall.ts";
import { makeUpdateHandler } from "./handlers/plugin/update.ts";
import { registerListMarketplacesTool, registerListPluginsTool } from "./handlers/tools.ts";
import { runJsonCommand } from "./json-command.ts";
import { routeClaudePlugin, selectClaudePluginRoute } from "./router.ts";
import { generationProbeFor, runThroughScopeRootsGate } from "./scope-roots-gate.ts";
import { runThroughStateGenerationGate } from "./state-generation-gate.ts";

import type { InstallHooksRouting } from "../orchestrators/plugin/install-disable-cascade.ts";
import type { UpdatePluginsFn } from "../orchestrators/plugin/update-flow.ts";
import type { ExtensionAPI, ExtensionCommandContext } from "../platform/pi-api.ts";
import type { CompletionCache } from "../shared/completion-cache.ts";
import type { NotificationRun } from "../shared/notification-run.ts";
import type { SelectedCommandRoute, SubcommandHandlers } from "./router.ts";
import type { EdgeDeps } from "./types.ts";
import type { AutocompleteItem } from "@earendil-works/pi-tui";

const COMMAND_DESCRIPTION =
  "Manage Claude plugin marketplaces and plugins. Bootstrap, install, " +
  "uninstall, prune, reset, list, import, update, and reinstall plugins from configured marketplaces.";

/**
 * NFR-2: Pi starts each argument completion lookup without awaiting it, so a
 * lookup that rejects is an uncaught error that ends the Pi process. A lookup
 * that fails offers no completion, and the debug log keeps its cause.
 */
async function completionsOrNone(
  lookup: () => Promise<AutocompleteItem[] | null>,
): Promise<AutocompleteItem[] | null> {
  try {
    return await lookup();
  } catch (err) {
    hookDebugLog(`argument completion skipped: ${errorMessage(err)}`, "completions");
    return null;
  }
}

/**
 * RELOADCMD-D1: runs Pi's reload for a command that asked for one, as the last
 * thing the command does. Pi makes the command's context stale once it
 * reloads (`docs/extensions.md`, ctx.reload()), so this runs after the command
 * settled and the foreground runner returned, and nothing reads the context
 * after it. A reload that fails reaches Pi, which reports it.
 */
async function reloadWhenRequested(
  requests: WeakSet<ExtensionCommandContext>,
  ctx: ExtensionCommandContext,
): Promise<void> {
  if (requests.delete(ctx)) {
    await ctx.reload();
  }
}

/**
 * ISO-01, ISO-03, GEN-03: runs `route` through the scope-roots gate, then the
 * state generation gate, so a shared store of another generation reports the
 * overlap first. The view the first gate gives a read-only command reaches
 * the generation probe and the handler.
 */
function routeThroughGates(
  route: SelectedCommandRoute,
  handlers: SubcommandHandlers,
  ctx: ExtensionCommandContext,
  run: NotificationRun,
): Promise<void> {
  return runThroughScopeRootsGate(route, ctx, run, (view) =>
    runThroughStateGenerationGate(
      route,
      ctx,
      run,
      () => routeClaudePlugin(route, handlers, ctx, run, view),
      generationProbeFor(view),
    ),
  );
}

/**
 * Wires the `/claude:plugin` slash command + the TC-7 autocomplete
 * normalization onto `pi`. Idempotency: Pi's extension API does NOT
 * dedupe; callers MUST invoke this exactly once per session lifecycle
 * (`index.ts` is the single call site).
 *
 * `deps.gitOps` and `deps.beginPluginUpdateRun` are threaded into the marketplace
 * add/update/remove handlers per D-04 EdgeDeps. `deps.mcpStatus`, the status
 * reader pair, is threaded into the plugin info handler (ASTAT-01, MSEL-01).
 */
export function registerClaudePluginCommand(
  pi: ExtensionAPI,
  deps: EdgeDeps,
  hooksRouting: InstallHooksRouting & HookNameReader,
  updatePlugins: UpdatePluginsFn,
  options: {
    readonly loadIssues?: readonly string[];
    readonly createInvocationId?: () => string;
    readonly createRecoveryId?: () => string;
    /** D-PL8-04: runs each command through the background gate. */
    readonly runForeground?: (command: () => Promise<void>) => Promise<void>;
  } = {},
): void {
  const createInvocationId = options.createInvocationId ?? randomUUID;
  const runForeground = options.runForeground ?? ((command) => command());
  const createRecoveryId = options.createRecoveryId ?? randomUUID;
  const reinstallPlugins = createNodeReinstallPlugins(
    createReinstallOperation(hooksRouting, deps.completionCache),
  );
  const uninstall = makeUninstallHandler(hooksRouting, deps.completionCache);
  const prune = makePruneHandler(hooksRouting, deps.completionCache);
  const pluginInfo = makePluginInfoHandler(deps.mcpStatus);
  const enable = makeEnableDisableHandler(true, hooksRouting, undefined, deps.completionCache);
  const disable = makeEnableDisableHandler(false, hooksRouting);
  const update = makeUpdateHandler(updatePlugins);
  const browserInstall = makeInstallHandler(hooksRouting, deps.completionCache);
  const browserUpdate = update;
  const reinstall = makeReinstallHandler(reinstallPlugins);
  const fetch = makeFetchHandler();
  const list = makeListHandler(deps.completionCache);
  const bootstrap = makeBootstrapHandler(deps);
  const marketplaceAdd = makeAddHandler(deps);
  const marketplaceRemove = makeRemoveHandler(deps, hooksRouting);
  const marketplaceUpdate = makeMarketplaceUpdateHandler({
    completionCache: deps.completionCache,
    gitOps: deps.gitOps,
    beginPluginUpdateRun: deps.beginPluginUpdateRun,
    installMissingDependencies: deps.installMissingDependencies,
  });
  const marketplaceAutoupdate = makeAutoupdateHandler(true);
  const marketplaceNoautoupdate = makeAutoupdateHandler(false);

  // RELOADCMD-D1: Pi makes a fresh command context for each invocation
  // (`core/agent-session.js:1791`), so a context names one invocation, and the
  // set holds the invocations that asked for a reload.
  const reloadRequests = new WeakSet<ExtensionCommandContext>();
  const requestReload = (ctx: ExtensionCommandContext) => {
    reloadRequests.add(ctx);
  };

  const reload = makeReloadHandler(requestReload);
  const autoapply = makeAutoapplyHandler();
  const pending = makePendingHandler();
  const pluginReset = makeResetHandler(deps, hooksRouting);
  const pluginImport = makeImportHandler(deps, hooksRouting);
  const pluginApply = makeApplyHandler(deps, hooksRouting);
  const browse = makeBrowseHandler(
    {
      install: browserInstall,
      uninstall,
      pluginInfo,
      enable,
      disable,
      update: browserUpdate,
      reinstall,
      fetch,
      prune,
      bootstrap,
      marketplaceAdd,
      marketplaceRemove,
      marketplaceUpdate,
      marketplaceAutoupdate,
      marketplaceNoautoupdate,
      autoapply,
      import: makeBrowseImport(pluginImport),
      pluginReset,
      pending,
      pluginApply,
      reload: makeReloadHandler(requestReload, "browser"),
    },
    createBrowserSession(),
    deps.completionCache,
  );

  const handlers: SubcommandHandlers = {
    bootstrap,
    install: makeInstallHandler(hooksRouting, deps.completionCache, runOptionSession),
    uninstall,
    prune,
    update,
    fetch,
    reinstall,
    list,
    pluginInfo,
    search: makeSearchHandler(deps.completionCache),
    pending,
    pluginApply,
    pluginReset,
    autoapply,
    enable: makeEnableDisableHandler(true, hooksRouting, runOptionSession, deps.completionCache),
    disable,
    configure: makeConfigureHandler(),
    import: pluginImport,
    marketplaceAdd,
    marketplaceRemove,
    marketplaceList: makeMarketplaceListHandler(),
    marketplaceInfo: makeMarketplaceInfoHandler(),
    marketplaceUpdate,
    marketplaceAutoupdate,
    marketplaceNoautoupdate,
    browse,
    errors(args, ctx, run) {
      if (
        !rejectArguments(args, {
          ctx,
          run,
          usage: "Usage: /claude:plugin errors",
          surplus: "errors takes no arguments.",
        })
      ) {
        notifyUsageInfo(
          ctx,
          run,
          options.loadIssues?.length ? options.loadIssues.join("\n\n") : "No plugin load errors.",
        );
      }

      return Promise.resolve();
    },
    reload,
    help: makeHelpHandler(),
  };

  pi.registerCommand("claude:plugin", {
    description: COMMAND_DESCRIPTION,
    // D-05 / D-07: one notification run per command invocation, opened
    // before routing, so every emission of the command reads one snapshot.
    // A usage error opens its run too. ISO-03, GEN-03: the route runs
    // through both gates inside that run, so a refusal is the command's
    // outcome.
    handler: (args, ctx) => {
      const mode = ctx.mode;
      requireNotificationMode(mode);
      const selected = selectClaudePluginRoute(args, handlers, ctx);
      // Pi can present the same UI in RPC. Keep the browser's handler separate.
      const confirm = (title: string, message: string): Promise<boolean> =>
        ctx.ui.confirm(title, message);
      let route = selected;
      if (mode === "tui" && ctx.hasUI) {
        if (selected.commandId === "plugin install") {
          route = {
            ...selected,
            handler: makeInstallHandler(
              hooksRouting,
              deps.completionCache,
              runOptionSession,
              confirm,
            ),
          };
        } else if (selected.commandId === "plugin update") {
          route = { ...selected, handler: makeUpdateHandler(updatePlugins, confirm) };
        }
      }

      return runForeground(() =>
        runCommand(
          pi,
          ctx,
          route.commandId,
          (run) =>
            runJsonCommand(
              route,
              ctx,
              run,
              (selectedRoute, output) => routeThroughGates(selectedRoute, handlers, ctx, output),
              // The router drops potentially secret text after an unsupported --config.
              tokenizeArgs(args).some(({ value }) => value === "--json"),
            ),
          {
            createInvocationId,
            createRecoveryId,
            openRun: (...args) => ({
              ...openNotificationRun(...args),
              noteRows: watchHookNames(hooksRouting),
            }),
          },
        ),
      ).then(() => reloadWhenRequested(reloadRequests, ctx));
    },
    // This `process.cwd()` is the single sanctioned site.
    // The arrow body runs per completion lookup and reads
    // `process.cwd()` there, so a fresh `makeLocationsResolver` is
    // built from the current directory on each lookup -- the read
    // happens per lookup, not once when the command is registered.
    // Pinned by `test/edge/register.test.ts`, test "resolves argument
    // completions against the working directory the callback runs in".
    // The active MCP implementation is read per lookup too, from one
    // inventory snapshot, so the rows follow a switch with no reload, and
    // registration reads no inventory (MSEL-01, D-P6-22).
    getArgumentCompletions: (prefix) =>
      completionsOrNone(() =>
        getArgumentCompletions(
          prefix,
          makeLocationsResolver(
            process.cwd(),
            openNotificationSnapshot(pi).softDeps.mcpImplementation,
          ),
          deps.completionCache,
        ),
      ),
  });

  // TC-7 autocomplete wrapper. Installed unconditionally on every
  // session_start; `normalizeCompletionWhitespace` is idempotent so
  // re-installation is harmless. Scoped to lines matching
  // isClaudePluginCommandLine to keep other extensions' completions
  // untouched.
  pi.on("session_start", (_event, ctx) => {
    try {
      requireNotificationMode(ctx.mode);
      const tabKey = createTabKey();
      ctx.ui.addAutocompleteProvider((current) => ({
        getSuggestions: pluginMenuSuggestions(current, tabKey.pressedLast),
        applyCompletion: (lines, line, col, item, prefix) => {
          const result = current.applyCompletion(lines, line, col, item, prefix);
          const original = lines[line] ?? "";
          if (!isClaudePluginCommandLine(original)) {
            return result;
          }

          return normalizeCompletionWhitespace(result);
        },
        shouldTriggerFileCompletion: (lines, line, col) =>
          current.shouldTriggerFileCompletion?.(lines, line, col) ?? true,
      }));
      ctx.ui.onTerminalInput(tabKey.observe);
    } catch (err) {
      hookDebugLog(`autocomplete setup skipped: ${errorMessage(err)}`, "completions");
    }
  });
}

/**
 * Wires the two read-only LLM tools (`pi_claude_marketplace_list` +
 * `pi_claude_marketplace_plugin_list`) onto `pi`. Same idempotency
 * contract as the slash command -- called exactly once. The plugin list tool
 * takes the cache of the extension load, as the commands do (SCACHE-01).
 */
export function registerClaudeMarketplaceTools(
  pi: ExtensionAPI,
  completionCache: CompletionCache,
): void {
  registerListMarketplacesTool(pi);
  registerListPluginsTool(pi, completionCache);
}
