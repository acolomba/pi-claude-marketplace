// edge/handlers/plugin/update.ts
//
// Thin-shim handler factory for
// `/claude:plugin update [<plugin>@<marketplace> | @<marketplace>] [--scope user|project] [--map-model]`.
//
// Three positional forms:
//   - bare (no positional) -> target = { kind: "all" }
//   - `@<marketplace>`     -> target = { kind: "marketplace", marketplace }
//   - `<plugin>@<marketplace>` -> target = { kind: "plugin", plugin, marketplace }
//
// The boolean flags require the raw `parseArgs` + manual positional scan
// pattern from `list.ts`.

import { notifyUsageError } from "../../../shared/notification-dispatch.ts";
import { passThroughFlagNames } from "../../flag-catalog.ts";
import { extractLocalFlag } from "../shared.ts";

import { parseInstallOrUpdateArgs, parsePluginTarget } from "./shared.ts";

import type { ShownOffer } from "../../../orchestrators/plugin/omitted-parts.ts";
import type { UpdatePluginsFn } from "../../../orchestrators/plugin/update-flow.ts";
import type { UpdateProgress } from "../../../orchestrators/plugin/update-preflight.ts";
import type { SubcommandHandler } from "../../router.ts";

const USAGE =
  "Usage: /claude:plugin update [<plugin>@<marketplace> | @<marketplace>] [--scope user|project] [--map-model] [--partial] [--local]";

// The pass-through flags derive from the catalog's update parse-set, and
// `parseInstallOrUpdateArgs` consumes them; `--local` is consumed by
// extractLocalFlag itself.
const PASS_THROUGH_FLAGS = passThroughFlagNames("update");

/** PBL-07: what the browser adds to the typed command. */
export interface BrowserUpdate {
  readonly confirm?: (title: string, message: string) => Promise<boolean>;
  readonly shownOffer?: ShownOffer;
  /** Follows an update of several plugins. */
  readonly onProgress?: (event: UpdateProgress) => void;
}

export type UpdateHandler = (
  ...params: [...Parameters<SubcommandHandler>, BrowserUpdate?]
) => Promise<void>;

export function makeUpdateHandler(
  updatePlugins: UpdatePluginsFn,
  confirm?: (title: string, message: string) => Promise<boolean>,
): UpdateHandler {
  return async (args, ctx, run, _view, browser): Promise<void> => {
    // Shared scanner; see edge/handlers/shared.ts. The catalog-derived
    // pass-through flags are consumed below; pass through verbatim.
    const localFlag = extractLocalFlag(args, { ctx, run, usage: USAGE }, PASS_THROUGH_FLAGS);
    if (localFlag === undefined) {
      return;
    }

    const flagged = parseInstallOrUpdateArgs(localFlag.residualArgs, ctx, run, USAGE);
    if (flagged === undefined) {
      return;
    }

    const { nonFlagPositionals, partial } = flagged;

    if (nonFlagPositionals.length > 1) {
      notifyUsageError(ctx, run, { message: "Too many arguments.", usage: USAGE });
      return;
    }

    const target = parsePluginTarget(nonFlagPositionals[0], ctx, run, USAGE);
    if (target === undefined) {
      return;
    }

    const confirmSource = browser?.confirm ?? confirm;
    await updatePlugins({
      ctx,
      run,
      cwd: ctx.cwd,
      target,
      ...(target.kind === "plugin" &&
        confirmSource !== undefined && {
          confirmSource: {
            plugin: target.plugin,
            marketplace: target.marketplace,
            confirm: confirmSource,
          },
        }),
      ...(flagged.scope !== undefined && { scope: flagged.scope }),
      // FORCE-02 (D-65-05): thread `--partial` so a partially-available candidate
      // degrades instead of blocking.
      ...(partial && { partial: true }),
      ...(localFlag.local && { local: true }),
      ...(browser?.shownOffer !== undefined && { shownOffer: browser.shownOffer }),
      ...(browser?.onProgress !== undefined && { onProgress: browser.onProgress }),
    });
  };
}
