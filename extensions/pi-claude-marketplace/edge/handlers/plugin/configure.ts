// edge/handlers/plugin/configure.ts
//
// Thin-shim handler factory for
// `/claude:plugin configure <plugin>@<marketplace> KEY=VALUE [KEY=VALUE ...]`
// (D-PO1-07). It reads the line itself and refuses it with fixed sentences:
// the shared argument helpers repeat the typed text, and an argument with no
// `=` can be the rest of a secret that the user did not quote (D-PO1-09). A key
// ends at the first `=`, so a value can hold more of them.

import { configurePlugin, type TypedOption } from "../../../orchestrators/plugin/configure.ts";
import { notifyUsageError } from "../../../shared/notification-dispatch.ts";
import { tokenizeArgs } from "../../args.ts";

import { splitPluginMarketplaceRef, type PluginMarketplaceRef } from "./shared.ts";

import type { SubcommandHandler } from "../../router.ts";

const USAGE = "Usage: /claude:plugin configure <plugin>@<marketplace> KEY=VALUE [KEY=VALUE ...]";

const FLAG_REFUSED =
  "configure takes no flags. Put the plugin reference first, then one or more KEY=VALUE pairs.";
const REF_MISSING = "A <plugin>@<marketplace> reference is required.";
const REF_REFUSED = "The first argument must be a <plugin>@<marketplace> reference.";
const PAIR_MISSING = "At least one KEY=VALUE pair is required.";
const PAIR_REFUSED =
  "Each argument after the plugin reference must be a KEY=VALUE pair. " +
  "Put quotes around a value with spaces.";
const QUOTE_REFUSED =
  "Quotes must enclose a whole value. " +
  `To type a value that holds a quote, enclose it in the other kind, such as KEY="it's".`;

// The quote rule of a typed argument: no quote, or one quoted text that is the
// whole argument or the whole value after its key.
const QUOTED_WHOLE = /^(?:[^'"]*|(?:[^'"=]+=)?(?:"[^"]*"|'[^']*'))$/;

interface ConfigureLine extends PluginMarketplaceRef {
  readonly pairs: readonly TypedOption[];
}

/** A pair, or nothing for an argument with no `=` or with no key before it. */
function splitPair(argument: string): TypedOption | undefined {
  const end = argument.indexOf("=");
  return end < 1 ? undefined : { key: argument.slice(0, end), text: argument.slice(end + 1) };
}

type ParsedLine =
  | { readonly ok: true; readonly line: ConfigureLine }
  | { readonly ok: false; readonly message: string };

function refused(message: string): ParsedLine {
  return { ok: false, message };
}

/** The parts of the line, or the sentence that refuses it. */
function parseConfigureLine(args: string): ParsedLine {
  const tokens = tokenizeArgs(args);
  const [ref, ...rest] = tokens.map((token) => token.value);
  if (ref === undefined) {
    return refused(REF_MISSING);
  }

  // The tokenizer drops every quote, and a quote with no partner takes the
  // pairs after it, so any other quote would change what is saved.
  if (!tokens.every(({ start, end }) => QUOTED_WHOLE.test(args.slice(start, end)))) {
    return refused(QUOTE_REFUSED);
  }

  if (ref.startsWith("-") || rest.some((argument) => argument.startsWith("-"))) {
    return refused(FLAG_REFUSED);
  }

  // A pair in the place of the reference is refused here, because the row of
  // an unknown plugin would show its value.
  const target = ref.includes("=") ? undefined : splitPluginMarketplaceRef(ref);
  if (target === undefined) {
    return refused(REF_REFUSED);
  }

  const pairs = rest.map(splitPair).filter((pair) => pair !== undefined);
  if (pairs.length < rest.length) {
    return refused(PAIR_REFUSED);
  }

  return pairs.length === 0 ? refused(PAIR_MISSING) : { ok: true, line: { ...target, pairs } };
}

/** Factory: returns the handler, which forwards the router's command run (D-05). */
export function makeConfigureHandler(): SubcommandHandler {
  return async (args, ctx, run): Promise<void> => {
    const parsed = parseConfigureLine(args);
    if (!parsed.ok) {
      notifyUsageError(ctx, run, { message: parsed.message, usage: USAGE });
      return;
    }

    // The runtime context is read only once the arguments are valid.
    const projectTrusted = ctx.isProjectTrusted();
    await configurePlugin({ ctx, run, cwd: ctx.cwd, projectTrusted, ...parsed.line });
  };
}
