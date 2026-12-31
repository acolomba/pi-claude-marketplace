import { configurePlugin } from "../../../orchestrators/plugin/configure.ts";
import { readOptionEditor, type EditTrigger } from "../../../orchestrators/plugin/option-edit.ts";
import { listPluginOptions } from "../../../orchestrators/plugin/option-list.ts";
import { optionForm } from "../../browser/option-form.ts";

import type { TypedOption } from "../../../orchestrators/plugin/option-save.ts";
import type { ExtensionCommandContext } from "../../../platform/pi-api.ts";
import type { NotificationRun } from "../../../shared/notification-run.ts";
import type { ParsedPluginMarketplaceRef } from "./shared.ts";

/** Offers a form in the terminal. Named configure lists options when it cannot open one. */
export async function editPluginOptions(
  ctx: ExtensionCommandContext,
  run: NotificationRun,
  target: ParsedPluginMarketplaceRef,
  trigger: EditTrigger,
  cwd = ctx.cwd,
): Promise<void> {
  const { mode } = ctx;
  const editor = mode === "tui" ? await readOptionEditor(cwd, target, trigger) : undefined;
  if (editor === undefined) {
    if (trigger === "configure") {
      const scopes = target.scope === undefined ? (["project", "user"] as const) : [target.scope];
      await listPluginOptions({ ctx, run, cwd, target, scopes });
    }

    return;
  }

  const pairs = await ctx.ui.custom<readonly TypedOption[] | undefined>(
    (tui, _theme, _keys, done) => {
      const form = optionForm(target.plugin, editor.fields, done);
      return {
        render: (width: number) => form.render(width, tui.terminal.rows),
        invalidate: () => {
          form.invalidate();
        },
        handleInput: (input: string) => {
          form.handleInput(input);
          tui.requestRender();
        },
      };
    },
    // Footer widgets can shrink Pi's editor below the selected field.
    { overlay: true, overlayOptions: { width: "100%", anchor: "bottom-center" } },
  );
  if (pairs !== undefined && pairs.length > 0) {
    await configurePlugin({
      ctx,
      run,
      cwd,
      ...target,
      projectTrusted: ctx.isProjectTrusted(),
      expected: editor.expected,
      pairs,
    });
  }
}
