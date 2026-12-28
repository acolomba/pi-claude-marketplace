// edge/handlers/plugin/bootstrap.ts
//
// Thin-shim handler factory for `/claude:plugin bootstrap`.
//
// Delegates to `bootstrapClaudePlugin`, threading `deps.gitOps` and the
// missing-dependency step (D-PL2-09) through.
// Idempotent end-to-end, as the composed `marketplace add` is.
//
// The bootstrap subcommand takes NO positional arguments and rejects
// `--scope` explicitly: bootstrap always targets user scope. Its direct
// parser retains the command-specific diagnostics for forbidden arguments.
//
// IL-2: all user-visible output flows through `shared/notification-dispatch.ts`. The
// composed add emits the success row and a failed add's row (with
// its reason and cause, as `marketplace add` renders it). An error that is not
// an add precondition still THROWS, so the handler wraps
// `bootstrapClaudePlugin` in a catch that routes it through the `notify` path
// as a failed marketplace row -- a raw stack trace must never reach the user
// channel. A throw of the missing-dependency step after the add committed is
// the exception: it reaches the command, as it does for `marketplace add`.
//
// D-05: the router's run renders the add and the handler's own failed row
// from one soft-dependency snapshot.

import {
  bootstrapClaudePlugin,
  BOOTSTRAP_MARKETPLACE_NAME,
  BootstrapStepError,
} from "../../../orchestrators/plugin/bootstrap.ts";
import { errorMessage, rethrowInvalidGitHubBaseUrl } from "../../../shared/errors.ts";
import { notify, notifyUsageError } from "../../../shared/notification-dispatch.ts";
import { parseArgs } from "../../args.ts";

import { rejectUnknownFlag } from "./shared.ts";

import type { AddFact } from "../../../orchestrators/marketplace/add.ts";
import type { SubcommandHandler } from "../../router.ts";
import type { EdgeDeps } from "../../types.ts";

const USAGE = "Usage: /claude:plugin bootstrap";

/** Bootstrap also reports what its nested marketplace add saved. */
export type BootstrapHandler = (
  ...params: [...Parameters<SubcommandHandler>, onOutcome?: (fact: AddFact) => void]
) => Promise<void>;

export function makeBootstrapHandler(
  deps: Pick<EdgeDeps, "completionCache" | "gitOps" | "installMissingDependencies">,
): BootstrapHandler {
  return async (args, ctx, run, _view, onOutcome): Promise<void> => {
    let parsed;
    // fallow-ignore-next-line code-duplication -- reviewed: bootstrap and import share the same parse-then-reject-positionals prologue on purpose, so each handler reads top to bottom
    try {
      parsed = parseArgs(args);
    } catch (err) {
      notifyUsageError(ctx, run, { message: errorMessage(err), usage: USAGE });
      return;
    }

    if (rejectUnknownFlag(parsed.positional, { ctx, run, usage: USAGE })) {
      return;
    }

    if (parsed.positional.length > 0) {
      notifyUsageError(ctx, run, { message: "bootstrap takes no arguments.", usage: USAGE });
      return;
    }

    // Reject --scope flag explicitly: bootstrap is user-scope only.
    if (parsed.scope !== undefined) {
      notifyUsageError(ctx, run, {
        message: "bootstrap does not accept --scope; it always targets user scope.",
        usage: USAGE,
      });
      return;
    }

    try {
      await bootstrapClaudePlugin({
        ctx,
        run,
        cwd: ctx.cwd,
        ...(onOutcome && { onOutcome }),
        completionCache: deps.completionCache,
        gitOps: deps.gitOps,
        installMissingDependencies: deps.installMissingDependencies,
      });
    } catch (err) {
      // GHB-03: an invalid GitHub base override fails the command instead of
      // becoming the causeless failed row below, so the user sees the variable.
      rethrowInvalidGitHubBaseUrl(err);
      // WR-02: the add committed and reported `(added)` before its
      // missing-dependency step threw, so the add did not fail. The error
      // reaches the command with its cause, as `marketplace add` lets it.
      if (err instanceof BootstrapStepError) {
        throw err.cause;
      }

      // `bootstrapClaudePlugin` renders every add precondition failure itself
      // (ATTR-07), so only an error outside that closed set reaches here, and
      // it still needs routing through the notify path as a failed marketplace row
      // (IL-2). The row stamps caller `severity: "error"` (SEV-02). The
      // marketplace-level row carries no cause chain -- SNM-10 confines
      // `cause` to plugin-level variants.
      notify(ctx, run, {
        marketplaces: [
          {
            name: BOOTSTRAP_MARKETPLACE_NAME,
            scope: "user",
            status: "failed",
            severity: "error",
            plugins: [],
          },
        ],
      });
    }
  };
}
