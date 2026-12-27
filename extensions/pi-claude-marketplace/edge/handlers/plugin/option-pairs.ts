// edge/handlers/plugin/option-pairs.ts
//
// D-PO1-07 / D-PO3-03: how the edge reads a typed `KEY=VALUE` pair. `configure`
// and `install --config` share the quote rule and the split. A key ends at the
// first `=`, so a value can hold more of them. No text here repeats a part of
// the line, because a mistyped argument can be the rest of a secret (D-PO1-09).

import { tokenizeArgs } from "../../args.ts";
import { CONFIG_FLAG, isConfigFlag } from "../../flag-catalog.ts";

import type { TypedOption } from "../../../orchestrators/plugin/option-save.ts";

/** The usage error of a line that breaks the quote rule. */
export const QUOTE_REFUSED =
  "Quotes must enclose a whole value. " +
  `To type a value that holds a quote, enclose it in the other kind, such as KEY="it's".`;

const PAIR_MISSING = "--config needs a KEY=VALUE pair after it.";

const PAIR_JOINED =
  "Write --config and its KEY=VALUE pair as two words, with a space between them.";

/** The fault of a pair with no `=` or no key. It does not stop an install. */
const PAIR_UNREADABLE =
  "Each --config value must be a KEY=VALUE pair. Put quotes around a value with spaces.";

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

/**
 * What an install line says about option values. `none` is a line with no pair.
 * `refused` holds the usage error of a line whose pairs cannot be told apart
 * from the rest. `read` holds the line without its pairs, the pairs in the order
 * typed, and one sentence for the arguments of `--config` that are no pair.
 */
export type InstallPairs =
  | { readonly kind: "none" }
  | { readonly kind: "refused"; readonly message: string }
  | {
      readonly kind: "read";
      readonly residualArgs: string;
      readonly pairs: readonly TypedOption[];
      readonly faults: readonly string[];
    };

/**
 * Takes each `--config` and its pair out of the line of an install (D-PO3-03).
 * The other arguments keep their source text, quotes included. An argument that
 * is no pair is a fault and not a refusal, because a wrong pair never stops the
 * install.
 */
export function takeConfigPairs(args: string): InstallPairs {
  if (!args.includes(CONFIG_FLAG) && !args.includes("=")) {
    return { kind: "none" };
  }

  if (!quotesEncloseWholeValues(args)) {
    return { kind: "refused", message: QUOTE_REFUSED };
  }

  const typed: string[] = [];
  const rest: string[] = [];
  let expectsPair = false;
  for (const { value, start, end } of tokenizeArgs(args)) {
    if (expectsPair && value.startsWith("--")) {
      break;
    }

    if (expectsPair) {
      typed.push(value);
      expectsPair = false;
    } else if (value === CONFIG_FLAG) {
      expectsPair = true;
    } else if (isConfigFlag(value)) {
      return { kind: "refused", message: PAIR_JOINED };
    } else {
      rest.push(args.slice(start, end));
    }
  }

  if (expectsPair) {
    return { kind: "refused", message: PAIR_MISSING };
  }

  const pairs = typed.map(splitOptionPair).filter((pair) => pair !== undefined);
  return {
    kind: "read",
    residualArgs: rest.join(" "),
    pairs,
    faults: pairs.length < typed.length ? [PAIR_UNREADABLE] : [],
  };
}
