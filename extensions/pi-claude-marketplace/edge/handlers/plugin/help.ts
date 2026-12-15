// edge/handlers/plugin/help.ts
//
// Thin-shim handler factory for `/claude:plugin help [marketplace|search]`.
// Displays the canonical usage block at info severity without requiring
// an invalid subcommand to read the documentation. The top-level usage is the
// host's: it lists `reload` only where the host takes later commands
// (RELOADCMD-D1).

import { notifyUsageError, notifyUsageInfo } from "../../../shared/notification-dispatch.ts";
import { tokenizeArgs } from "../../args.ts";
import { DEFAULT_SEARCH_LIMIT } from "../../flag-catalog.ts";
import { MARKETPLACE_USAGE, topLevelUsage } from "../../router.ts";

import { SEARCH_USAGE } from "./search.ts";
import { rejectUnknownFlag } from "./shared.ts";

import type { SubcommandHandler } from "../../router.ts";

const USAGE = "Usage: /claude:plugin help [marketplace|search]";

// fallow-ignore-next-line unused-export -- makeHelpHandler below prints it in production, and the output catalog fixture renders the real `help search` text.
export const SEARCH_HELP = [
  SEARCH_USAGE,
  "  A plugin matches when each term is in its name, display name, description, or marketplace name. Case does not matter.",
  '  Quotes make a phrase one term: search "code review".',
  "  A status flag keeps only the matches with that status, as list shows them.",
  "  With two or more status flags, a match with any of those statuses stays.",
  `  --limit <n> shows at most <n> matches, the best first. The default is ${DEFAULT_SEARCH_LIMIT}.`,
].join("\n");

export function makeHelpHandler(): SubcommandHandler {
  return (args, ctx, run): Promise<void> => {
    const tokens = tokenizeArgs(args).map((token) => token.value);
    if (rejectUnknownFlag(tokens, { ctx, run, usage: USAGE })) {
      return Promise.resolve();
    }

    if (tokens.length > 1) {
      notifyUsageError(ctx, run, { message: "Too many arguments.", usage: USAGE });
      return Promise.resolve();
    }

    const [topic] = tokens;
    if (topic === undefined || topic === "help") {
      notifyUsageInfo(ctx, run, topLevelUsage(ctx));
      return Promise.resolve();
    }

    if (topic === "marketplace" || topic === "market") {
      notifyUsageInfo(ctx, run, MARKETPLACE_USAGE);
      return Promise.resolve();
    }

    if (topic === "search") {
      notifyUsageInfo(ctx, run, SEARCH_HELP);
      return Promise.resolve();
    }

    notifyUsageError(ctx, run, {
      message: `Unknown help topic: "${topic}".`,
      usage: USAGE,
    });
    return Promise.resolve();
  };
}
