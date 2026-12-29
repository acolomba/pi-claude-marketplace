// edge/handlers/plugin/reinstall.ts
//
// Thin-shim handler factory for `/claude:plugin reinstall`.
// Target forms mirror update:
//   - bare (no positional)       -> target = { kind: "all" }
//   - `@<marketplace>`           -> target = { kind: "marketplace", marketplace }
//   - `<plugin>@<marketplace>`   -> target = { kind: "plugin", plugin, marketplace }
//
// RINST-01 / D-67-03: reinstall is a pure repair primitive whose overwrite of
// collisions and foreign content is unconditional. There is no command-local
// overwrite flag; any option beyond `--scope`, `--local` and `--keep-data`
// (D-RG17-17) errors as an UNKNOWN flag.

import { errorMessage } from "../../../shared/errors.ts";
import { notifyUsageError } from "../../../shared/notification-dispatch.ts";
import { parseArgs } from "../../args.ts";
import { KEEP_DATA_FLAG, passThroughFlagNames } from "../../flag-catalog.ts";
import { extractLocalFlag } from "../shared.ts";

import { parsePluginTarget } from "./shared.ts";

import type { ShownOffer } from "../../../orchestrators/plugin/omitted-parts.ts";
import type { ReinstallPluginsFn } from "../../../orchestrators/plugin/reinstall-flow.ts";
import type { SubcommandHandler } from "../../router.ts";

const USAGE =
  "Usage: /claude:plugin reinstall [<plugin>@<marketplace> | @<marketplace>] [--scope user|project] [--keep-data] [--local]";

const CONSUMED_FLAGS = { consumeLongFlags: passThroughFlagNames("reinstall") };

/** A single Reinstall form limits omissions to the ones it showed. */
export type ReinstallHandler = (
  ...params: [...Parameters<SubcommandHandler>, { readonly shownOffer: ShownOffer }?]
) => Promise<void>;

/** Runs the typed command with any offer the browser showed. */
export function makeReinstallHandler(reinstallPlugins: ReinstallPluginsFn): ReinstallHandler {
  return async (args, ctx, run, _view, browser): Promise<void> => {
    // Shared scanner; see edge/handlers/shared.ts.
    const localFlag = extractLocalFlag(args, { ctx, run, usage: USAGE }, CONSUMED_FLAGS);
    if (localFlag === undefined) {
      return;
    }

    let parsed: ReturnType<typeof parseArgs>;
    try {
      parsed = parseArgs(localFlag.residualArgs);
    } catch (err) {
      notifyUsageError(ctx, run, { message: errorMessage(err), usage: USAGE });
      return;
    }

    const refs = parsed.positional;
    if (refs.length > 1) {
      notifyUsageError(ctx, run, { message: "Too many arguments.", usage: USAGE });
      return;
    }

    const target = parsePluginTarget(refs[0], ctx, run, USAGE);
    if (target === undefined) {
      return;
    }

    await reinstallPlugins({
      ctx,
      run,
      cwd: ctx.cwd,
      target,
      ...(browser !== undefined && { shownOffer: browser.shownOffer }),
      ...(parsed.scope !== undefined && { scope: parsed.scope }),
      // D-RG17-17: omission is the deletion default, as on uninstall.
      ...(localFlag.consumedFlags.has(KEEP_DATA_FLAG) && { keepData: true }),
      ...(localFlag.local && { local: true }),
    });
  };
}
