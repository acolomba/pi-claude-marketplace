// edge/handlers/marketplace/autoupdate.ts
//
// Dual-form thin-shim handler factory for `marketplace autoupdate` and
// `marketplace noautoupdate`; each usage line comes from
// `marketplaceUsage(...)`.
//
// D-01 ships a SINGLE `setMarketplaceAutoupdate` orchestrator
// parameterized by `enable: boolean`. The edge layer maps the two slash
// subcommands onto this single factory via `makeAutoupdateHandler(true)` and
// `makeAutoupdateHandler(false)`.
//
// D-05: the orchestrator renders from the router's notification run, which
// the handler forwards.

import {
  type AutoupdateOptions,
  setMarketplaceAutoupdate,
} from "../../../orchestrators/marketplace/autoupdate.ts";
import { notifyUsageError } from "../../../shared/notification-dispatch.ts";
import { parseCommandArgs } from "../../args-schema.ts";
import { marketplaceUsage } from "../../router.ts";
import { extractLocalFlag } from "../shared.ts";

import type { SubcommandHandler } from "../../router.ts";

export type AutoupdateHandler = (
  ...params: [...Parameters<SubcommandHandler>, Pick<AutoupdateOptions, "accepts" | "onPartial">?]
) => Promise<void>;

export function makeAutoupdateHandler(enable: boolean): AutoupdateHandler {
  const usage = marketplaceUsage(enable ? "autoupdate" : "noautoupdate");
  return async (args, ctx, run, _view, requested): Promise<void> => {
    const localFlag = extractLocalFlag(args, { ctx, run, usage });
    if (localFlag === undefined) {
      return;
    }

    const parsed = parseCommandArgs(
      localFlag.residualArgs,
      {
        positional: [{ name: "name", label: "Marketplace name", required: false }] as const,
        usage,
      },
      (message) => {
        notifyUsageError(ctx, run, { message, usage });
      },
    );
    if (parsed === undefined) {
      return;
    }

    await setMarketplaceAutoupdate({
      ...requested,
      ctx,
      run,
      cwd: ctx.cwd,
      enable,
      ...(parsed.name !== undefined && { name: parsed.name }),
      ...(parsed.scope !== undefined && { scope: parsed.scope }),
      ...(localFlag.local && { local: true }),
    });
  };
}
