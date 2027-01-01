// edge/handlers/marketplace/add.ts
//
// Thin-shim handler factory for `marketplace add`; its usage line comes from
// `marketplaceUsage("add")`.
// Delegates to `addMarketplace` orchestrator, threading deps.gitOps and the
// missing-dependency step (D-PL2-09) through.
//
// D-05: the orchestrator renders from the router's notification run, which
// the handler forwards.
//
// Argument-parsing failures route through `notifyUsageError` so the
// rendered surface is `${message}\n\n${USAGE}` (sentence form +
// blank-line + Usage block). Entity-shape errors
// (MarketplaceDuplicateNameError / StaleSourceCloneError / unknown
// source kind) surface from the orchestrator as standard
// `notifyError`-routed messages -- the orchestrator layer keeps that
// emission today; future revisions could promote them to
// `EntityErrorRow` compact lines per CMC-34.

import { type AddFact, addMarketplace } from "../../../orchestrators/marketplace/add.ts";
import { notifyUsageError } from "../../../shared/notification-dispatch.ts";
import { parseCommandArgs } from "../../args-schema.ts";
import { tokenizeArgs } from "../../args.ts";
import { marketplaceUsage } from "../../router.ts";
import { extractLocalFlag } from "../shared.ts";

import { openMarketplaceCommand } from "./shared.ts";

import type { SubcommandHandler } from "../../router.ts";
import type { EdgeDeps } from "../../types.ts";

const USAGE = marketplaceUsage("add");

// Keep the original quotes around the source when removing the directory list.
function extractSparsePaths(args: string): { args: string; sparsePaths?: string[] } {
  const tokens = tokenizeArgs(args);
  const flag = tokens.find((token) => token.value === "--sparse");
  if (flag === undefined) {
    return { args };
  }

  const sparsePaths: string[] = [];
  let end = flag.end;
  for (const token of tokens.slice(tokens.indexOf(flag) + 1)) {
    if (token.value.startsWith("--")) {
      break;
    }

    sparsePaths.push(token.value);
    end = token.end;
  }

  return { args: args.slice(0, flag.start) + args.slice(end), sparsePaths };
}

/**
 * The handler of `marketplace add`. The browser gives the source as a value beside the
 * options, because a text can neither hold every source nor one that starts with `--`.
 */
export type AddHandler = (
  ...params: [
    ...Parameters<SubcommandHandler>,
    source?: string,
    onOutcome?: (fact: AddFact) => void,
  ]
) => Promise<void>;

/** Reads the options of a command whose source is a value. */
function openWithSource(
  source: string,
  [args, ctx, run]: Parameters<SubcommandHandler>,
): ReturnType<typeof openMarketplaceCommand<"source">> {
  const flag = extractLocalFlag(args, { ctx, run, usage: USAGE });
  const parsed =
    flag &&
    parseCommandArgs(flag.residualArgs, { positional: [], usage: USAGE }, (message) => {
      notifyUsageError(ctx, run, { message, usage: USAGE });
    });
  return parsed && { ...parsed, source, local: flag.local };
}

export function makeAddHandler(
  deps: Pick<EdgeDeps, "completionCache" | "gitOps" | "installMissingDependencies">,
): AddHandler {
  return async (args, ctx, run, view, source, onOutcome): Promise<void> => {
    const sparse = extractSparsePaths(args);
    if (sparse.sparsePaths?.length === 0) {
      notifyUsageError(ctx, run, {
        message: "--sparse requires at least one directory.",
        usage: USAGE,
      });
      return;
    }

    const opened =
      source === undefined
        ? openMarketplaceCommand(sparse.args, ctx, run, {
            usage: USAGE,
            positionalName: "source",
            positionalLabel: "Source",
          })
        : openWithSource(source, [sparse.args, ctx, run, view]);
    if (opened === undefined) {
      return;
    }

    await addMarketplace({
      ctx,
      run,
      ...(onOutcome && { onOutcome }),
      scope: opened.scope ?? "user",
      cwd: ctx.cwd,
      rawSource: opened.source,
      ...(sparse.sparsePaths !== undefined && { options: { sparsePaths: sparse.sparsePaths } }),
      completionCache: deps.completionCache,
      gitOps: deps.gitOps,
      installMissingDependencies: deps.installMissingDependencies,
      ...(opened.local && { local: true }),
      // D-SG-17: the typed source reads in the command-line form, which
      // refuses the URL-scheme ssh forms as Claude Code's add does.
      commandLine: true,
    });
  };
}
