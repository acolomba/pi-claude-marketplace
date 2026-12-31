import { activeOutputStyle, readOutputStyles } from "../../../orchestrators/output-styles.ts";
import { saveStyleChoice } from "../../../orchestrators/reconcile/style-setting.ts";
import { notifyUsageError, notifyUsageInfo } from "../../../shared/notification-dispatch.ts";
import { tokenizeArgs } from "../../args.ts";

import { rejectUnknownFlag } from "./shared.ts";

import type { SubcommandHandler } from "../../router.ts";

const USAGE = "Usage: /claude:plugin style [<name>|off]";

export function makeStyleHandler(): SubcommandHandler {
  return async (args, ctx, run, view): Promise<void> => {
    const tokens = tokenizeArgs(args).map((token) => token.value);
    if (rejectUnknownFlag(tokens, { ctx, run, usage: USAGE })) {
      return;
    }

    if (tokens.length > 1) {
      notifyUsageError(ctx, run, { message: "Too many arguments.", usage: USAGE });
      return;
    }

    const cwd = ctx.cwd;
    const trusted = view === undefined && ctx.isProjectTrusted();
    const [choice] = tokens;
    let catalog = await readOutputStyles(cwd, trusted);
    if (choice !== undefined) {
      if (choice !== "off" && !catalog.styles.some((style) => style.name === choice)) {
        notifyUsageError(ctx, run, {
          message: "Unknown output style. Run /claude:plugin style to list the available styles.",
          usage: USAGE,
        });
        return;
      }

      if (!(await saveStyleChoice({ ctx, run }, cwd, choice))) {
        return;
      }

      catalog = await readOutputStyles(cwd, trusted);
    }

    const active = activeOutputStyle(catalog.styles, catalog.selected);
    const heading = `Output style: ${active?.name ?? "off"}${active?.forceForPlugin === true ? " (forced)" : ""}`;
    const lines = catalog.styles.map(({ name, description }) =>
      description ? `  ${name} -- ${description}` : `  ${name}`,
    );
    notifyUsageInfo(ctx, run, [heading, ...lines].join("\n"));
  };
}
