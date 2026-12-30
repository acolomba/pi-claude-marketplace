// edge/handlers/plugin/reset.ts
//
// D-NBC-01 / RST-01 handler factory for
// `/claude:plugin reset [--scope user|project] [--keep-data]`.
//
// The shim reads `--keep-data` through the catalog (WR-01), parses `--scope`,
// rejects `--local`, any other flag, and any positional argument, then hands
// the reset operation the router's notification run. With no scope flag the
// reset runs on the scopes whose `state.json` is of another generation, or on
// both scopes when neither is. Whenever it runs on both, it sweeps the project
// scope first and rebuilds the user scope first (D-NBC-01, GEN-02).
//
// CR-01: proper-lockfile is not re-entrant, and the reset operation takes its
// own per-scope locks, so this handler takes none.

import { notifyUsageError } from "../../../shared/notification-dispatch.ts";
import { parseArgs } from "../../args.ts";
import {
  passThroughFlagNames,
  RESET_KEEP_DATA_FLAG,
  SCOPE_TARGET_FLAG,
} from "../../flag-catalog.ts";
import { extractLocalFlag } from "../shared.ts";

import { withParsedArgs } from "./shared.ts";

import type { InstallHooksRouting } from "../../../orchestrators/plugin/install-disable-cascade.ts";
import type { ResetRequest } from "../../../orchestrators/reset/reset.ts";
import type { CompletionCache } from "../../../shared/completion-cache.ts";
import type { SubcommandHandler } from "../../router.ts";
import type { EdgeDeps } from "../../types.ts";

const USAGE = "Usage: /claude:plugin reset [--scope user|project] [--keep-data]";
const CONSUMED_FLAGS = { consumeLongFlags: passThroughFlagNames("reset") };

export interface ResetHandlerDeps {
  readonly completionCache: CompletionCache;
  readonly resetScopes: EdgeDeps["resetScopes"];
}

/** Builds the `reset` handler over the injected reset operation. */
export function makeResetHandler(
  deps: ResetHandlerDeps,
  hooksRouting: InstallHooksRouting,
): (...params: [...Parameters<SubcommandHandler>, ResetRequest?]) => Promise<void> {
  // fallow-ignore-next-line code-duplication -- reviewed: prune and reset share the same --scope and verb-flag argument prologue on purpose, so each handler reads top to bottom
  return async (args, ctx, run, _view, request): Promise<void> => {
    const scanned = extractLocalFlag(args, { ctx, run, usage: USAGE }, CONSUMED_FLAGS);
    if (scanned === undefined) {
      return;
    }

    if (scanned.local) {
      notifyUsageError(ctx, run, {
        message: `Unknown flag: "${SCOPE_TARGET_FLAG}".`,
        usage: USAGE,
      });
      return;
    }

    await withParsedArgs(parseArgs, USAGE, async (parsed, parsedCtx, parsedRun): Promise<void> => {
      if (parsed.positional.length > 0) {
        notifyUsageError(parsedCtx, parsedRun, { message: "Too many arguments.", usage: USAGE });
        return;
      }

      await deps.resetScopes({
        ctx: parsedCtx,
        run: parsedRun,
        cwd: parsedCtx.cwd,
        hooksRouting,
        completionCache: deps.completionCache,
        keepData: scanned.consumedFlags.has(RESET_KEEP_DATA_FLAG),
        ...(request !== undefined && { request }),
        ...(parsed.scope !== undefined && { scope: parsed.scope }),
      });
    })(scanned.residualArgs, ctx, run);
  };
}
