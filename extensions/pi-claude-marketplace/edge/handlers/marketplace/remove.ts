// edge/handlers/marketplace/remove.ts
//
// Thin-shim handler factory for `marketplace remove`; its usage line comes
// from `marketplaceUsage("remove")`.
// (Also reached via the `rm` alias -- routed through this same handler by
// `routeMarketplace` in edge/router.ts.)
//
// D-05: the orchestrator renders from the router's notification run, which
// the handler forwards.
//
// Argument-parsing failures route through `notifyUsageError`. The
// CMC-31 / CMC-15 conditional remove form is emitted by the
// orchestrator -- this shim only delegates after validating the
// positional/scope shape.

import { removeMarketplace } from "../../../orchestrators/marketplace/remove.ts";
import { marketplaceUsage } from "../../router.ts";

import { openMarketplaceCommand } from "./shared.ts";

import type { RemoveMarketplaceOptions } from "../../../orchestrators/marketplace/remove.ts";
import type { SubcommandHandler } from "../../router.ts";
import type { EdgeDeps } from "../../types.ts";

const USAGE = marketplaceUsage("remove");

/** A browser also gets the facts the saved rows omit. */
export type RemoveHandler = (
  ...params: [
    ...Parameters<SubcommandHandler>,
    Pick<RemoveMarketplaceOptions, "onOutcome" | "expected">?,
  ]
) => Promise<void>;

export function makeRemoveHandler(
  deps: Pick<EdgeDeps, "completionCache">,
  hooksRouting: RemoveMarketplaceOptions["hooksRouting"],
): RemoveHandler {
  return async (args, ctx, run, _view, requested): Promise<void> => {
    const opened = openMarketplaceCommand(args, ctx, run, {
      usage: USAGE,
      positionalName: "name",
      positionalLabel: "Marketplace name",
    });
    if (opened === undefined) {
      return;
    }

    await removeMarketplace({
      ctx,
      run,
      ...requested,
      name: opened.name,
      completionCache: deps.completionCache,
      hooksRouting,
      cwd: ctx.cwd,
      ...(opened.scope !== undefined && { scope: opened.scope }),
      ...(opened.local && { local: true }),
    });
  };
}
