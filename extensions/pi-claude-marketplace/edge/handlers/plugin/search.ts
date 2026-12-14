// edge/handlers/plugin/search.ts
//
// Thin-shim handler factory for
// `/claude:plugin search <term>... [--installed] [--available] [--unavailable]
// [--partial] [--remote] [--scope user|project]`. It reads the flags it accepts
// from the flag catalog (SCMD-02) and refuses an unknown flag, a missing term,
// and a blank term, in that order and before any file is read (SRCH-02,
// SRCH-03). It then hands the terms, exactly as typed, and `list`'s status
// filters (SRCH-10) to `searchPlugins`.

import { searchPlugins } from "../../../orchestrators/plugin/operations.ts";
import { notifyUsageError } from "../../../shared/notification-dispatch.ts";
import { parseArgs } from "../../args.ts";
import { DEFAULT_SEARCH_LIMIT, parseFlagNames } from "../../flag-catalog.ts";

import { rejectUnknownFlag, statusFilterOptions, withParsedArgs } from "./shared.ts";

import type { SubcommandHandler } from "../../router.ts";

const USAGE =
  "Usage: /claude:plugin search <term>... [--installed] [--available] [--unavailable] [--partial] [--remote] [--scope user|project]";

const ACCEPTED_FLAGS = parseFlagNames("search");

/** Factory: returns the handler, which forwards the router's command run (D-05). */
export function makeSearchHandler(): SubcommandHandler {
  return withParsedArgs(parseArgs, USAGE, async (parsed, ctx, run): Promise<void> => {
    const terms = parsed.positional.filter((token) => !ACCEPTED_FLAGS.has(token));
    if (rejectUnknownFlag(terms, { ctx, run, usage: USAGE })) {
      return;
    }

    if (terms.length === 0) {
      notifyUsageError(ctx, run, {
        message: "search requires at least one <term>.",
        usage: USAGE,
      });
      return;
    }

    if (terms.some((term) => term.trim() === "")) {
      notifyUsageError(ctx, run, { message: "Search term must not be empty.", usage: USAGE });
      return;
    }

    const filterFlags = new Set(parsed.positional.filter((token) => ACCEPTED_FLAGS.has(token)));
    await searchPlugins({
      ctx,
      run,
      cwd: ctx.cwd,
      terms,
      limit: DEFAULT_SEARCH_LIMIT,
      filters: statusFilterOptions(filterFlags),
      ...(parsed.scope !== undefined && { scope: parsed.scope }),
    });
  });
}
