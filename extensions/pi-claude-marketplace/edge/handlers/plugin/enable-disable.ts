// edge/handlers/plugin/enable-disable.ts
//
// D-54-01 / ENBL-01 / ENBL-02 / ENBL-03 / ENBL-04.
//
// Dual-form thin-shim handler factory for
// `/claude:plugin enable <plugin>@<marketplace> [--scope user|project] [--local]`
// and
// `/claude:plugin disable <plugin>@<marketplace> [--scope user|project] [--local]`.
//
// Mirrors the `makeAutoupdateHandler` shape: a single factory parameterized by
// `enable: boolean` returns the per-subcommand handler. Scans the argv for
// `--local` first, then parses the residue for `<plugin>@<marketplace>` +
// `--scope` via `parseRequiredPluginMarketplaceRef`. Rejects unknown long
// flags via `notifyUsageError`.

import { createEnableOperation } from "../../../orchestrators/plugin/operations.ts";
import { disableTargets } from "../../../orchestrators/plugin/removal-preview.ts";
import { errorMessage, rethrowInvalidGitHubBaseUrl } from "../../../shared/errors.ts";
import {
  notify,
  notifyUsageInfo,
  notifyUsageError,
} from "../../../shared/notification-dispatch.ts";
import { tokenizeArgs } from "../../args.ts";
// Shared scanner; see edge/handlers/shared.ts.
import { extractLocalFlag } from "../shared.ts";

import { parseRequiredPluginMarketplaceRef } from "./shared.ts";

import type { EnableDisableHooksRouting } from "../../../orchestrators/plugin/enable-disable.ts";
import type { CompletionCache } from "../../../shared/completion-cache.ts";
import type { SubcommandHandler } from "../../router.ts";
import type { OptionSession, runOptionSession } from "./option-session.ts";

function usageFor(enable: boolean): string {
  return enable
    ? "Usage: /claude:plugin enable <plugin>@<marketplace> [--scope user|project] [--local]"
    : "Usage: /claude:plugin disable <plugin>@<marketplace> [--scope user|project] [--local]";
}

/**
 * D-CPL5-07: `enable` gets the completion cache, because it installs the
 * missing optional dependencies of what it enables.
 */
export function makeEnableDisableHandler(
  enable: boolean,
  hooksRouting: EnableDisableHooksRouting,
  openOptions?: typeof runOptionSession,
  completionCache?: CompletionCache,
): SubcommandHandler {
  const usage = usageFor(enable);
  const setPluginEnabled = createEnableOperation(hooksRouting, completionCache);
  const disableAll: SubcommandHandler = async (_args, ctx, run) => {
    const cwd = ctx.cwd;
    let targets;
    try {
      targets = (
        await Promise.all([disableTargets(cwd, "project"), disableTargets(cwd, "user")])
      ).flat();
    } catch (error) {
      rethrowInvalidGitHubBaseUrl(error);
      notifyUsageError(ctx, run, {
        message: errorMessage(error),
        usage: "Usage: /claude:plugin disable --all",
      });
      return;
    }

    if (!targets.length) {
      notifyUsageInfo(ctx, run, "No enabled plugins.");
    }

    for (const target of targets) {
      // eslint-disable-next-line no-await-in-loop -- a holder must finish before its dependency
      await setPluginEnabled({ ctx, run, cwd, enable: false, ...target });
    }
  };

  return async (args, ctx, run): Promise<void> => {
    const tokens = tokenizeArgs(args);
    if (!enable && tokens.some(({ value }) => value === "--all" || value === "-a")) {
      if (tokens.length !== 1) {
        notifyUsageError(ctx, run, {
          message: "Use --all without a plugin, scope or layer.",
          usage: "Usage: /claude:plugin disable --all",
        });
        return;
      }

      return disableAll(args, ctx, run);
    }

    const localFlag = extractLocalFlag(args, { ctx, run, usage });
    if (localFlag === undefined) {
      return;
    }

    // WR-02: parse the RESIDUE (with `--local` removed) so the flag is
    // position-independent like `--scope`.
    const parsed = parseRequiredPluginMarketplaceRef(localFlag.residualArgs, ctx, run, usage);
    if (parsed === undefined) {
      return;
    }

    let session: OptionSession | undefined;
    try {
      const cwd = ctx.cwd;
      await setPluginEnabled({
        ctx,
        run,
        cwd,
        marketplace: parsed.marketplace,
        plugin: parsed.plugin,
        enable,
        onEnabled(scope, ownsOptions) {
          session = { ctx, run, origin: "enable", target: { ...parsed, scope }, ownsOptions };
        },
        ...(parsed.scope !== undefined && { scope: parsed.scope }),
        ...(localFlag.local && { local: true }),
      });
    } catch (err) {
      rethrowInvalidGitHubBaseUrl(err);
      // C1 defense-in-depth: the orchestrator's "never re-throws" contract
      // wraps every loadState + transaction call internally, but a defect or
      // injected throw escaping here must still surface through notify() per
      // IL-2 -- never as a raw process.stderr trace with no user-visible row.
      // GHB-03: an invalid GitHub base override is the one exception. The
      // operation rethrows it, and so does this catch, so it fails the command
      // instead of becoming an `{unreadable}` row.
      const scope = parsed.scope ?? "user";
      const cause = err instanceof Error ? err : new Error(errorMessage(err));
      notify(ctx, run, {
        marketplaces: [
          {
            name: parsed.marketplace,
            scope,
            plugins: [
              {
                status: "failed",
                severity: "error",
                name: parsed.plugin,
                reasons: ["unreadable"] as const,
                cause,
              },
            ],
          },
        ],
      });
      return;
    }

    if (session && openOptions && ctx.mode === "tui" && !run.jsonResult) {
      await openOptions(session);
    }
  };
}
