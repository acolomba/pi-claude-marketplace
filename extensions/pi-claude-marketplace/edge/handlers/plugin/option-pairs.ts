// edge/handlers/plugin/option-pairs.ts
//
// D-PO1-07 / D-PO3-03: how the edge reads a typed `KEY=VALUE` pair. `configure`
// and `install --config` share the quote rule and the split. A key ends at the
// first `=`, so a value can hold more of them. No text here repeats a part of
// the line, because a mistyped argument can be the rest of a secret (D-PO1-09).

import { isBarePlugin, isInstallAddress } from "../../../orchestrators/plugin/install-catalog.ts";
import { parseArgs, tokenizeArgs } from "../../args.ts";
import { CONFIG_FLAG, holdsConfigFlag, isConfigFlag, parseFlagNames } from "../../flag-catalog.ts";

import { splitPluginMarketplaceRef } from "./shared.ts";

import type { TypedOption } from "../../../orchestrators/plugin/option-save.ts";
import type { ArgumentToken } from "../../args.ts";

/** The usage error of a line that breaks the quote rule. */
export const QUOTE_REFUSED =
  "Quotes must enclose a whole value. " +
  `To type a value that holds a quote, enclose it in the other kind, such as KEY="it's".`;

const PAIR_MISSING = "--config needs a KEY=VALUE pair after it.";

const PAIR_JOINED =
  "Write --config and its KEY=VALUE pair as two words, with a space between them.";

const REST_REFUSED =
  "install takes one <plugin>@<marketplace> reference and its flags. " +
  "Put quotes around a --config value with spaces.";

const INSTALL_FLAGS = parseFlagNames("install");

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
 * The words of an install line, with each `--config` and its argument apart from
 * the rest. `refused` holds the usage error of a line that breaks the quote rule
 * or joins a pair to its flag. `awaitsPair` says that the reading ended at a
 * `--config` with no argument.
 */
export type InstallWords =
  | { readonly kind: "refused"; readonly message: string }
  | {
      readonly kind: "read";
      readonly typed: readonly string[];
      readonly rest: readonly ArgumentToken[];
      readonly awaitsPair: boolean;
    };

/**
 * Reads the words of an install line (D-PO3-03). The install and its completion
 * share this reading, so completion offers only what the install then takes.
 */
export function readInstallWords(args: string): InstallWords {
  if (!quotesEncloseWholeValues(args)) {
    return { kind: "refused", message: QUOTE_REFUSED };
  }

  const typed: string[] = [];
  const rest: ArgumentToken[] = [];
  let awaitsPair = false;
  for (const token of tokenizeArgs(args)) {
    if (awaitsPair && token.value.startsWith("--")) {
      break;
    }

    if (awaitsPair) {
      typed.push(token.value);
      awaitsPair = false;
    } else if (token.value === CONFIG_FLAG) {
      awaitsPair = true;
    } else if (isConfigFlag(token.value)) {
      return { kind: "refused", message: PAIR_JOINED };
    } else {
      rest.push(token);
    }
  }

  return { kind: "read", typed, rest, awaitsPair };
}

/**
 * Whether an argument joins a value to a flag that install knows, such as
 * `--scope=user`. The error of such a flag repeats it, so it may hold no pair.
 */
function isFlagWithValue(argument: string): boolean {
  const [name = "", ...values] = argument.split("=");
  return values.length === 1 && (name === "--scope" || INSTALL_FLAGS.has(name));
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
 * Whether the line without its pairs is one plugin reference and flags of
 * install, with a scope that exists. No reference and no such flag holds an
 * equals sign, so an argument with one is a pair whose flag is missing or
 * mistyped. A reference that holds `--config` after a blank is a line in quotes.
 */
function isPlainInstallLine(residualArgs: string): boolean {
  let positional: readonly string[];
  try {
    ({ positional } = parseArgs(residualArgs));
  } catch {
    return false;
  }

  const [ref, ...others] = positional.filter((argument) => !INSTALL_FLAGS.has(argument));
  return (
    ref !== undefined &&
    others.length === 0 &&
    !ref.startsWith("--") &&
    !ref.includes("=") &&
    !holdsConfigFlag(ref) &&
    (splitPluginMarketplaceRef(ref) !== undefined || isBarePlugin(ref) || isInstallAddress(ref))
  );
}

/**
 * Takes each `--config` and its pair out of the line of an install (D-PO3-03).
 * The other arguments keep their source text, quotes included. An argument that
 * is no pair is a fault and not a refusal, because a wrong pair never stops the
 * install.
 *
 * The rest of the line is checked here too, and any wrong rest gets one fixed
 * sentence. The helpers that install shares with the other commands name the
 * argument that they refuse, and beside a pair that argument can be a part of
 * a value (D-PO1-09). After this check they refuse no line that holds a pair.
 */
export function takeConfigPairs(args: string): InstallPairs {
  // Without `--config`, only an argument that can be a pair keeps the line from
  // the shared helpers, whose messages name the fault.
  const mayHoldPair =
    args.includes(CONFIG_FLAG) ||
    tokenizeArgs(args).some(({ value }) => value.includes("=") && !isFlagWithValue(value));
  if (!mayHoldPair) {
    return { kind: "none" };
  }

  const words = readInstallWords(args);
  if (words.kind === "refused") {
    return words;
  }

  if (words.awaitsPair) {
    return { kind: "refused", message: PAIR_MISSING };
  }

  const { typed, rest } = words;
  const residualArgs = rest.map(({ start, end }) => args.slice(start, end)).join(" ");
  if (!isPlainInstallLine(residualArgs)) {
    return { kind: "refused", message: REST_REFUSED };
  }

  const pairs = typed.map(splitOptionPair).filter((pair) => pair !== undefined);
  return {
    kind: "read",
    residualArgs,
    pairs,
    faults: pairs.length < typed.length ? [PAIR_UNREADABLE] : [],
  };
}
