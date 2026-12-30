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

import { addMarketplace } from "../../../orchestrators/marketplace/add.ts";
import { notifyUsageError } from "../../../shared/notification-dispatch.ts";
import { tokenizeArgs } from "../../args.ts";
import { marketplaceUsage } from "../../router.ts";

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

export function makeAddHandler(
  deps: Pick<EdgeDeps, "completionCache" | "gitOps" | "installMissingDependencies">,
): SubcommandHandler {
  return async (args, ctx, run): Promise<void> => {
    const sparse = extractSparsePaths(args);
    if (sparse.sparsePaths?.length === 0) {
      notifyUsageError(ctx, run, {
        message: "--sparse requires at least one directory.",
        usage: USAGE,
      });
      return;
    }

    const opened = openMarketplaceCommand(sparse.args, ctx, run, {
      usage: USAGE,
      positionalName: "source",
      positionalLabel: "Source",
    });
    if (opened === undefined) {
      return;
    }

    await addMarketplace({
      ctx,
      run,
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
