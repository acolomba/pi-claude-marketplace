// edge/handlers/plugin/configure.ts
//
// Thin-shim handler factory for
// `/claude:plugin configure [<plugin>@<marketplace> [KEY=VALUE ...]]`. With pairs
// it saves them (D-PO1-07). Otherwise it lists or edits options (D-PO7-01).
// It refuses a line with fixed sentences:
// the shared argument helpers repeat the typed text, and an argument with no
// `=` can be the rest of a secret that the user did not quote (D-PO1-09). A key
// ends at the first `=`, so a value can hold more of them.

import assert from "node:assert/strict";

import { configurePlugin } from "../../../orchestrators/plugin/configure.ts";
import { listPluginOptions } from "../../../orchestrators/plugin/option-list.ts";
import { notifyUsageError } from "../../../shared/notification-dispatch.ts";
import { tokenizeArgs } from "../../args.ts";
import { OptionForm, type FormOptions } from "../../browser/option-form.ts";
import { holdsConfigFlag, isConfigFlag } from "../../flag-catalog.ts";

import { runThroughGates } from "./browse-market.ts";
import { QUOTE_REFUSED, quotesEncloseWholeValues, splitOptionPair } from "./option-pairs.ts";
import { splitPluginMarketplaceRef, type PluginMarketplaceRef } from "./shared.ts";

import type { TypedOption } from "../../../orchestrators/plugin/option-save.ts";
import type { Scope } from "../../../shared/types.ts";
import type { SubcommandHandler } from "../../router.ts";

const USAGE = "Usage: /claude:plugin configure [<plugin>@<marketplace> [KEY=VALUE ...]]";

const FLAG_REFUSED =
  "configure takes no flags. Put the plugin reference first, then one or more KEY=VALUE pairs.";
const CONFIG_FLAG_REFUSED =
  "configure does not take --config. " +
  "Put the plugin reference first, then one or more KEY=VALUE pairs.";
const REF_REFUSED = "The first argument must be a <plugin>@<marketplace> reference.";
const PAIR_REFUSED =
  "Each argument after the plugin reference must be a KEY=VALUE pair. " +
  "Put quotes around a value with spaces.";

interface ConfigureLine extends PluginMarketplaceRef {
  readonly pairs: readonly TypedOption[];
}

type ParsedLine =
  | { readonly ok: true; readonly line?: ConfigureLine }
  | { readonly ok: false; readonly message: string };

function refused(message: string): ParsedLine {
  return { ok: false, message };
}

/** The parts of the line, or the sentence that refuses it. */
function parseConfigureLine(args: string): ParsedLine {
  const line = tokenizeArgs(args).map((token) => token.value);
  const [ref, ...rest] = line;
  if (ref === undefined) {
    return { ok: true };
  }

  if (!quotesEncloseWholeValues(args)) {
    return refused(QUOTE_REFUSED);
  }

  // D-PO3-03: the flag of install is a likely slip here, so it is named. One
  // quote around the reference and the flag hides it, and the row of an unknown
  // plugin would show the rest.
  if (holdsConfigFlag(ref) || rest.some(isConfigFlag)) {
    return refused(CONFIG_FLAG_REFUSED);
  }

  if (line.some((argument) => argument.startsWith("-"))) {
    return refused(FLAG_REFUSED);
  }

  // A pair in the place of the reference is refused here, because the row of
  // an unknown plugin would show its value.
  const target = ref.includes("=") ? undefined : splitPluginMarketplaceRef(ref);
  if (target === undefined) {
    return refused(REF_REFUSED);
  }

  const pairs = rest.map(splitOptionPair).filter((pair) => pair !== undefined);
  if (pairs.length < rest.length) {
    return refused(PAIR_REFUSED);
  }

  return { ok: true, line: { ...target, pairs } };
}

/** Factory: returns the handler, which forwards the router's command run (D-05). */
export function makeConfigureHandler(): SubcommandHandler {
  return async (args, ctx, run, view): Promise<void> => {
    const parsed = parseConfigureLine(args);
    if (!parsed.ok) {
      notifyUsageError(ctx, run, { message: parsed.message, usage: USAGE });
      return;
    }

    // The runtime context is read only once the arguments are valid.
    const { line } = parsed;
    if (line === undefined || line.pairs.length === 0) {
      // ISO-01: a shared store is read once, as the user scope.
      const scopes: readonly Scope[] = view === undefined ? ["project", "user"] : [view.scope];
      const request = { ctx, run, cwd: ctx.cwd, target: line, scopes };
      if (ctx.mode !== "tui" || !line || view) {
        await listPluginOptions(request);
        return;
      }

      await listPluginOptions({
        ...request,
        async interactive(entries, unread) {
          const [entry] = entries;
          assert.ok(entry);
          const scope = entry.scopes[0];
          assert.ok(scope);
          if (entries.length !== 1) {
            await listPluginOptions(request);
            return;
          }

          const selection = await entry.open(scope);
          if (!selection?.fields.length || unread.length) {
            await listPluginOptions(request);
            return;
          }

          const title = `${entry.plugin}@${entry.marketplace} [${scope}]`;
          const pairs = await ctx.ui.custom<readonly TypedOption[]>(
            (tui, theme, _kb, done) => {
              const options: FormOptions = { tui, theme, title, selection, finish: done };
              const form = new OptionForm(options);
              return {
                render: (width) => form.render(width),
                handleInput: (key) => {
                  form.handleInput(key);
                },
                invalidate: () => {
                  form.invalidate();
                },
                dispose: () => {
                  form.dispose();
                },
              };
            },
            {
              overlay: true,
              overlayOptions: { width: "100%", maxHeight: "100%", anchor: "top-left" },
            },
          );
          if (pairs.length) {
            await runThroughGates(
              {
                commandId: "plugin configure",
                args: "",
                writeIntent: true,
                async handler() {
                  await configurePlugin({
                    ...line,
                    ctx,
                    run,
                    cwd: request.cwd,
                    projectTrusted: ctx.isProjectTrusted(),
                    scope,
                    expected: selection.expected,
                    pairs,
                  });
                },
              },
              ctx,
              run,
            );
          }
        },
      });
      return;
    }

    const projectTrusted = ctx.isProjectTrusted();
    await configurePlugin({ ctx, run, cwd: ctx.cwd, projectTrusted, ...line });
  };
}
