// edge/handlers/plugin/option-pairs.ts
//
// D-PO1-07 / D-PO3-03: how the edge reads a typed `KEY=VALUE` pair. `configure`
// and `install --config` share the quote rule and the split. A key ends at the
// first `=`, so a value can hold more of them. No text here repeats a part of
// the line, because a mistyped argument can be the rest of a secret (D-PO1-09).

import { tokenizeArgs } from "../../args.ts";

import type { TypedOption } from "../../../orchestrators/plugin/option-save.ts";

/** The usage error of a line that breaks the quote rule. */
export const QUOTE_REFUSED =
  "Quotes must enclose a whole value. " +
  `To type a value that holds a quote, enclose it in the other kind, such as KEY="it's".`;

// The quote rule of a typed argument: no quote, or one quoted text that is the
// whole argument or the whole value after its key.
const QUOTED_WHOLE = /^(?:[^'"]*|(?:[^'"=]+=)?(?:"[^"]*"|'[^']*'))$/;

/**
 * Whether every quote of the line encloses a whole argument or a whole value.
 * The tokenizer drops every quote, and a quote with no partner takes the pairs
 * after it, so any other quote would change what is saved.
 */
export function quotesEncloseWholeValues(args: string): boolean {
  return tokenizeArgs(args).every(({ start, end }) => QUOTED_WHOLE.test(args.slice(start, end)));
}

/** Splits an argument into a pair, or gives nothing when it has no `=` or no key before it. */
export function splitOptionPair(argument: string): TypedOption | undefined {
  const end = argument.indexOf("=");
  return end < 1 ? undefined : { key: argument.slice(0, end), text: argument.slice(end + 1) };
}
