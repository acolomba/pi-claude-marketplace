// `/claude:plugin prune` accepts one scope and no plugin target.

import { createPruneOperation } from "../../../orchestrators/plugin/operations.ts";
import { notifyUsageError } from "../../../shared/notification-dispatch.ts";
import { parseArgs } from "../../args.ts";
import { DRY_RUN_FLAG, passThroughFlagNames, SCOPE_TARGET_FLAG } from "../../flag-catalog.ts";
import { extractLocalFlag } from "../shared.ts";

import { withParsedArgs } from "./shared.ts";

import type { UninstallHooksRouting } from "../../../orchestrators/plugin/uninstall.ts";
import type { CompletionCache } from "../../../shared/completion-cache.ts";
import type { SubcommandHandler } from "../../router.ts";

const USAGE = "Usage: /claude:plugin prune [--scope user|project] [--dry-run]";
const CONSUMED_FLAGS = { consumeLongFlags: passThroughFlagNames("prune") };

/** A browser can restrict pruning to the keys in its last dry run. */
export type PruneHandler = (
  ...params: [...Parameters<SubcommandHandler>, ReadonlySet<string>?]
) => Promise<void>;

/** Registers the no-target command against the standalone prune operation. */
export function makePruneHandler(
  hooksRouting: UninstallHooksRouting,
  completionCache: CompletionCache,
): PruneHandler {
  const prune = createPruneOperation(hooksRouting, completionCache);
  // fallow-ignore-next-line code-duplication -- reviewed: prune and reset share the same --scope and verb-flag argument prologue on purpose, so each handler reads top to bottom
  return async (args, ctx, run, _view, expectedOrphans): Promise<void> => {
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

      await prune({
        ctx: parsedCtx,
        run: parsedRun,
        cwd: parsedCtx.cwd,
        ...(expectedOrphans && { expectedOrphans }),
        ...(parsed.scope !== undefined && { scope: parsed.scope }),
        ...(scanned.consumedFlags.has(DRY_RUN_FLAG) && { dryRun: true }),
      });
    })(scanned.residualArgs, ctx, run);
  };
}
