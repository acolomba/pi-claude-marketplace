// edge/handlers/plugin/search.ts
//
// Thin-shim handler factory for
// `/claude:plugin search <term>... [--scope user|project]`. It refuses an
// unknown flag, a missing term, and a blank term, in that order and before any
// file is read (SRCH-02, SRCH-03), then hands the terms, exactly as typed, to
// `searchPlugins`.

import { searchPlugins } from "../../../orchestrators/plugin/operations.ts";
import { notifyUsageError } from "../../../shared/notification-dispatch.ts";
import { parseArgs } from "../../args.ts";
import { DEFAULT_SEARCH_LIMIT } from "../../flag-catalog.ts";

import { rejectUnknownFlag, withParsedArgs } from "./shared.ts";

import type { SubcommandHandler } from "../../router.ts";

const USAGE = "Usage: /claude:plugin search <term>... [--scope user|project]";

/** Factory: returns the handler, which forwards the router's command run (D-05). */
export function makeSearchHandler(): SubcommandHandler {
  return withParsedArgs(parseArgs, USAGE, async (parsed, ctx, run): Promise<void> => {
    if (rejectUnknownFlag(parsed.positional, { ctx, run, usage: USAGE })) {
      return;
    }

    if (parsed.positional.length === 0) {
      notifyUsageError(ctx, run, {
        message: "search requires at least one <term>.",
        usage: USAGE,
      });
      return;
    }

    if (parsed.positional.some((term) => term.trim() === "")) {
      notifyUsageError(ctx, run, { message: "Search term must not be empty.", usage: USAGE });
      return;
    }

    await searchPlugins({
      ctx,
      run,
      cwd: ctx.cwd,
      terms: parsed.positional,
      limit: DEFAULT_SEARCH_LIMIT,
      ...(parsed.scope !== undefined && { scope: parsed.scope }),
    });
  });
}
