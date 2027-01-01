// edge/handlers/plugin/install.ts
//
// Handler factory for `/claude:plugin install`.
//
// The shim reads its boolean flags through `parseInstallOrUpdateArgs`, then
// resolves a bare name, a source address or a qualified reference.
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

import { addMarketplace } from "../../../orchestrators/marketplace/add.ts";
import {
  type CatalogSelection,
  isBarePlugin,
  isInstallAddress,
  selectInstallPlugin,
} from "../../../orchestrators/plugin/install-catalog.ts";
import { createInstallOperation } from "../../../orchestrators/plugin/operations.ts";
import { PluginShapeError } from "../../../shared/errors.ts";
import { notifyUsageError } from "../../../shared/notification-dispatch.ts";
import { tokenizeArgs } from "../../args.ts";
import { passThroughFlagNames } from "../../flag-catalog.ts";
import { extractLocalFlag } from "../shared.ts";

import { takeConfigPairs, type InstallPairs } from "./option-pairs.ts";
import { parseInstallOrUpdateArgs, parsePluginRef, type PluginMarketplaceRef } from "./shared.ts";

import type { InstallHooksRouting } from "../../../orchestrators/plugin/install-disable-cascade.ts";
import type { CompletionCache } from "../../../shared/completion-cache.ts";
import type { Scope } from "../../../shared/types.ts";
import type { SubcommandHandler } from "../../router.ts";
import type { OptionSession, runOptionSession } from "./option-session.ts";

const USAGE =
  "Usage: /claude:plugin install <plugin>[@<marketplace>] [--marketplace <source>] | <git-address> [--scope user|project] [--map-model] [--partial] [--local] [--config KEY=VALUE ...]";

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

function extractMarketplace(args: string): { args: string; source?: string } | undefined {
  const tokens = tokenizeArgs(args);
  const [flag, duplicate] = tokens.filter(
    ({ value }) => value === "--marketplace" || value.startsWith("--marketplace="),
  );
  if (!flag || tokens[tokens.indexOf(flag) - 1]?.value === "--config") {
    return { args };
  }

  const value = flag.value === "--marketplace" ? tokens[tokens.indexOf(flag) + 1] : flag;
  if (!value) {
    return undefined;
  }

  const source = value === flag ? flag.value.slice("--marketplace=".length) : value.value;
  if (duplicate || !source.trim() || source.startsWith("--")) {
    return undefined;
  }

  return { args: args.slice(0, flag.start) + args.slice(value.end), source };
}

function installArguments(
  args: string,
  ctx: Parameters<SubcommandHandler>[1],
  run: Parameters<SubcommandHandler>[2],
) {
  const marketplace = extractMarketplace(args);
  if (!marketplace) {
    notifyUsageError(ctx, run, { message: "--marketplace needs one source.", usage: USAGE });
    return undefined;
  }

  const taken = takeConfigPairs(marketplace.args);
  if (taken.kind === "refused") {
    notifyUsageError(ctx, run, { message: taken.message, usage: USAGE });
    return undefined;
  }

  // Shared scanner; see edge/handlers/shared.ts. The catalog-derived
  // pass-through flags are downstream-consumed; pass through verbatim.
  const localFlag = extractLocalFlag(
    taken.kind === "read" ? taken.residualArgs : marketplace.args,
    { ctx, run, usage: USAGE },
    PASS_THROUGH_FLAGS,
  );
  if (localFlag === undefined) {
    return undefined;
  }

  return { marketplace, taken, localFlag };
}

async function installReference(
  positionals: readonly string[],
  ctx: Parameters<SubcommandHandler>[1],
  run: Parameters<SubcommandHandler>[2],
  scope: Scope,
  completionCache: CompletionCache,
  source?: string,
): Promise<CatalogSelection | undefined> {
  if (positionals.length > 1) {
    notifyUsageError(ctx, run, { message: "Too many arguments.", usage: USAGE });
    return undefined;
  }

  const positional = positionals[0];
  if (positional === undefined) {
    notifyUsageError(ctx, run, {
      message: "install requires exactly one plugin name or git address.",
      usage: USAGE,
    });
    return undefined;
  }

  if (source !== undefined && !isBarePlugin(positional)) {
    notifyUsageError(ctx, run, {
      message: "--marketplace needs a bare plugin name.",
      usage: USAGE,
    });
    return undefined;
  }

  const address = source ?? (isInstallAddress(positional) ? positional : undefined);
  if (address === undefined && !isBarePlugin(positional)) {
    return parsePluginRef(positional, ctx, run, USAGE);
  }

  const cwd = ctx.cwd;
  let added: { name: string; source: string } | undefined;
  if (address !== undefined) {
    await addMarketplace({
      scope: "user",
      cwd,
      ctx,
      run,
      completionCache,
      rawSource: address,
      commandLine: true,
      onOutcome({ name }) {
        added = { name, source: address };
      },
    });
    if (!added) {
      return undefined;
    }
  }

  const selected = await selectInstallPlugin(cwd, scope, positional, added);
  if ("message" in selected) {
    notifyUsageError(ctx, run, { message: selected.message, usage: USAGE });
    return undefined;
  }

  return selected;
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
    const parsed = installArguments(args, ctx, run);
    if (!parsed) {
      return;
    }

    const { marketplace, taken, localFlag } = parsed;
    const flagged = parseInstallOrUpdateArgs(localFlag.residualArgs, ctx, run, USAGE);
    if (flagged === undefined) {
      return;
    }

    const { nonFlagPositionals, partial } = flagged;

    const scope = flagged.scope ?? "user";
    const ref = await installReference(
      nonFlagPositionals,
      ctx,
      run,
      scope,
      completionCache,
      marketplace.source,
    );
    if (ref === undefined) {
      return;
    }

    const confirmSource = browser?.confirm ?? confirm;
    const interactive = openOptions && ctx.mode === "tui" && run.jsonResult === undefined;
    let ownsOptions: OptionSession["ownsOptions"];
    const outcome = await installPlugin({
      ctx,
      run,
      scope,
      ...(confirmSource !== undefined && {
        confirmSource: { ...ref, scope, confirm: confirmSource },
      }),
      cwd: ctx.cwd,
      ...ref,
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
