// edge/handlers/plugin/install.ts
//
// Thin-shim handler factory for `/claude:plugin install <plugin>@<marketplace>`.
//
// The shim reads its boolean flags through `parseInstallOrUpdateArgs`, then
// splits the remaining single non-flag positional via `parsePluginRef`.
//
// Argument-parsing failures
// route through `notifyUsageError` per MSG-NC-2 / MSG-SR-7 (sentence form
// preserved; Usage block appended after a blank line). Entity-shape errors
// (PI-3 / PI-4 / PI-5) are emitted by the orchestrator (installPlugin) as
// `EntityErrorRow` compact lines per CMC-34 / MSG-NC-1 -- the split between
// "argument-parsing failure" (edge layer) and "entity-shape failure"
// (orchestrator layer) is part of the user-contract surface.
//
// IL-2: zero direct ctx.ui.notify calls -- all user-visible messages route
// through shared/notification-dispatch.ts wrappers (notifyUsageError).
// BLOCK C: no imports from persistence/, domain/, bridges/, transaction/,
// platform/. Only orchestrators/, shared/, edge/ (sibling) imports.

import assert from "node:assert/strict";

import { createInstallOperation } from "../../../orchestrators/plugin/operations.ts";
import { PluginShapeError } from "../../../shared/errors.ts";
import { notifyUsageError } from "../../../shared/notification-dispatch.ts";
import { passThroughFlagNames } from "../../flag-catalog.ts";
import { extractLocalFlag } from "../shared.ts";

import { takeConfigPairs, type InstallPairs } from "./option-pairs.ts";
import { parseInstallOrUpdateArgs, parsePluginRef, type PluginMarketplaceRef } from "./shared.ts";

import type { InstallHooksRouting } from "../../../orchestrators/plugin/install-disable-cascade.ts";
import type { CompletionCache } from "../../../shared/completion-cache.ts";
import type { SubcommandHandler } from "../../router.ts";
import type { OptionSession, runOptionSession } from "./option-session.ts";

const USAGE =
  "Usage: /claude:plugin install <plugin>@<marketplace> [--scope user|project] [--map-model] [--partial] [--local] [--config KEY=VALUE ...]";

// The pass-through flags (D-65-05) derive from the catalog's install parse-set,
// and `parseInstallOrUpdateArgs` consumes them; `--local` is consumed by
// extractLocalFlag itself.
const PASS_THROUGH_FLAGS = passThroughFlagNames("install");

/**
 * The member of the install that saves its option values (D-PO3-03), or no
 * member for a line that gives none. Pi's trust answer is read for a save only.
 */
function optionValuesMember(
  taken: InstallPairs,
  ctx: Pick<Parameters<SubcommandHandler>[1], "isProjectTrusted">,
): Pick<Parameters<ReturnType<typeof createInstallOperation>>[0], "optionValues"> {
  return taken.kind === "read" && taken.pairs.length + taken.faults.length > 0
    ? {
        optionValues: {
          pairs: taken.pairs,
          faults: taken.faults,
          projectTrusted: ctx.isProjectTrusted(),
        },
      }
    : {};
}

function alreadyInstalled(error: unknown, ref: PluginMarketplaceRef): boolean {
  return (
    error instanceof PluginShapeError &&
    error.shape.kind === "already-installed" &&
    error.shape.plugin === ref.plugin &&
    error.shape.marketplace === ref.marketplace
  );
}

function installReference(
  positionals: readonly string[],
  ctx: Parameters<SubcommandHandler>[1],
  run: Parameters<SubcommandHandler>[2],
): PluginMarketplaceRef | undefined {
  if (positionals.length > 1) {
    notifyUsageError(ctx, run, { message: "Too many arguments.", usage: USAGE });
    return undefined;
  }

  const positional = positionals[0];
  if (positional === undefined) {
    notifyUsageError(ctx, run, {
      message: "install requires exactly one <plugin>@<marketplace> argument.",
      usage: USAGE,
    });
    return undefined;
  }

  return parsePluginRef(positional, ctx, run, USAGE);
}

/**
 * Factory: returns the async handler. The install renders from the router's
 * run (D-05). `register.ts` wires this factory into the `SubcommandHandlers`
 * map.
 */
export type InstallHandler = (
  ...params: [
    ...Parameters<SubcommandHandler>,
    { readonly confirm: (title: string, message: string) => Promise<boolean> }?,
  ]
) => Promise<void>;

export function makeInstallHandler(
  hooksRouting: InstallHooksRouting,
  completionCache: CompletionCache,
  openOptions?: typeof runOptionSession,
  confirm?: (title: string, message: string) => Promise<boolean>,
): InstallHandler {
  const installPlugin = createInstallOperation(hooksRouting, completionCache);
  return async (args, ctx, run, _view, browser): Promise<void> => {
    // The pairs leave the line first, so no later step reads a typed value.
    const taken = takeConfigPairs(args);
    if (taken.kind === "refused") {
      notifyUsageError(ctx, run, { message: taken.message, usage: USAGE });
      return;
    }

    // Shared scanner; see edge/handlers/shared.ts. The catalog-derived
    // pass-through flags are downstream-consumed; pass through verbatim.
    const localFlag = extractLocalFlag(
      // fallow-ignore-next-line code-duplication -- reviewed: install and update share the same --local and --partial argument prologue on purpose, so each handler reads top to bottom
      taken.kind === "read" ? taken.residualArgs : args,
      { ctx, run, usage: USAGE },
      PASS_THROUGH_FLAGS,
    );
    if (localFlag === undefined) {
      return;
    }

    const flagged = parseInstallOrUpdateArgs(localFlag.residualArgs, ctx, run, USAGE);
    if (flagged === undefined) {
      return;
    }

    const { nonFlagPositionals, partial } = flagged;

    const ref = installReference(nonFlagPositionals, ctx, run);
    if (ref === undefined) {
      return;
    }

    const scope = flagged.scope ?? "user";
    const confirmSource = browser?.confirm ?? confirm;
    const interactive = openOptions && ctx.mode === "tui";
    let ownsOptions: OptionSession["ownsOptions"];
    const outcome = await installPlugin({
      ctx,
      run,
      scope,
      ...(confirmSource !== undefined && {
        confirmSource: { ...ref, scope, confirm: confirmSource },
      }),
      cwd: ctx.cwd,
      marketplace: ref.marketplace,
      plugin: ref.plugin,
      ...(interactive && {
        onOptionSource(check) {
          ownsOptions = check;
        },
      }),
      // DFEN-04 / D-102-03: the standalone user path honors the plugin's
      // declared `defaultEnabled`. Unconditional -- there is no flag to parse,
      // and `import` reaches `installPlugin` through its own cascade, which
      // leaves this off.
      applyDefaultEnabled: true,
      ...(partial && { partial: true }),
      ...(localFlag.local && { local: true }),
      ...optionValuesMember(taken, ctx),
    });

    if (!interactive) {
      return;
    }

    // An already-installed root can also have just received --config values.
    if (outcome.status === "installed" || alreadyInstalled(outcome.error, ref)) {
      assert.ok(ownsOptions);
      await openOptions({ ctx, run, origin: "install", target: { ...ref, scope }, ownsOptions });
    }
  };
}
