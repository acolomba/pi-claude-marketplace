// edge/handlers/plugin/search.ts
//
// Thin-shim handler factory for
// `/claude:plugin search <term>... [--installed] [--available] [--unavailable]
// [--partial] [--remote] [--limit <n>] [--scope user|project]`. It reads the
// flags it accepts from the flag catalog (SCMD-02) and refuses an unknown flag,
// a `--limit` value that is missing or not a whole number of 1 or more, a
// missing term, a blank term, and a term of more than 256 code points, in that
// order and before any file is read (SRCH-02, SRCH-03, SRCH-09, SCAN-03,
// D-PS-12). It then hands the terms exactly as typed, `list`'s status filters
// (SRCH-10), and the limit to `searchPlugins`.

import { searchPlugins } from "../../../orchestrators/plugin/operations.ts";
import { notifyUsageError } from "../../../shared/notification-dispatch.ts";
import { parseArgs } from "../../args.ts";
import { DEFAULT_SEARCH_LIMIT, LIMIT_FLAG, parseFlagNames } from "../../flag-catalog.ts";

import { rejectUnknownFlag, statusFilterOptions, withParsedArgs } from "./shared.ts";

import type { CompletionCache } from "../../../shared/completion-cache.ts";
import type { SubcommandHandler } from "../../router.ts";

/** The usage line of search, which `help search` also prints. */
export const SEARCH_USAGE =
  "Usage: /claude:plugin search <term>... [--installed] [--available] [--unavailable] [--partial] [--remote] [--limit <n>] [--scope user|project]";

const ACCEPTED_FLAGS = parseFlagNames("search");

const MAX_TERM_CODE_POINTS = 256;

interface SearchTokens {
  readonly terms: readonly string[];
  readonly filterFlags: ReadonlySet<string>;
  readonly unknownFlags: readonly string[];
  /** The token after each `--limit`, in order; `undefined` when the line ends there. */
  readonly limitValues: readonly (string | undefined)[];
}

/**
 * Sorts the tokens of a search line. The token after `--limit` is its value
 * whatever it looks like, as `parseArgs` treats the `--scope` value (ER-F05),
 * so it is never a flag or a term.
 */
function scanSearchTokens(tokens: readonly string[]): SearchTokens {
  const terms: string[] = [];
  const filterFlags = new Set<string>();
  const unknownFlags: string[] = [];
  const limitValues: (string | undefined)[] = [];
  let skipValue = false;
  for (const [index, token] of tokens.entries()) {
    if (skipValue) {
      skipValue = false;
      continue;
    }

    if (token === LIMIT_FLAG) {
      limitValues.push(tokens[index + 1]);
      skipValue = true;
    } else if (ACCEPTED_FLAGS.has(token)) {
      filterFlags.add(token);
    } else if (token.startsWith("--")) {
      unknownFlags.push(token);
    } else {
      terms.push(token);
    }
  }

  return { terms, filterFlags, unknownFlags, limitValues };
}

function limitValueError(value: string | undefined): string | undefined {
  if (value === undefined) {
    return `${LIMIT_FLAG} requires a value: a whole number, 1 or more.`;
  }

  return /^\d+$/.test(value) && Number(value) >= 1
    ? undefined
    : `Invalid ${LIMIT_FLAG} value: "${value}". Must be a whole number, 1 or more.`;
}

function termError(terms: readonly string[]): string | undefined {
  if (terms.length === 0) {
    return "search requires at least one <term>.";
  }

  if (terms.some((term) => term.trim() === "")) {
    return "Search term must not be empty.";
  }

  return terms.some((term) => Array.from(term).length > MAX_TERM_CODE_POINTS)
    ? `Search term too long: at most ${MAX_TERM_CODE_POINTS} characters.`
    : undefined;
}

/** The last `--limit` value counts, as the last `--scope` does. */
function limitOf(limitValues: readonly (string | undefined)[]): number {
  const last = limitValues.at(-1);
  return last === undefined ? DEFAULT_SEARCH_LIMIT : Number(last);
}

/**
 * Factory: returns the handler, which forwards the router's command run (D-05).
 * With a cache, the rows come from the facts that it holds (SCACHE-01). Under
 * the router's read view, the search reads the user scope only (ISO-01).
 */
export function makeSearchHandler(completionCache?: CompletionCache): SubcommandHandler {
  return withParsedArgs(parseArgs, SEARCH_USAGE, async (parsed, ctx, run, view): Promise<void> => {
    const { terms, filterFlags, unknownFlags, limitValues } = scanSearchTokens(parsed.positional);
    if (rejectUnknownFlag(unknownFlags, { ctx, run, usage: SEARCH_USAGE })) {
      return;
    }

    const limitError = limitValues.map(limitValueError).find((error) => error !== undefined);
    if (limitError !== undefined) {
      notifyUsageError(ctx, run, { message: limitError, usage: SEARCH_USAGE });
      return;
    }

    const termRefusal = termError(terms);
    if (termRefusal !== undefined) {
      notifyUsageError(ctx, run, { message: termRefusal, usage: SEARCH_USAGE });
      return;
    }

    const scope = view?.scope ?? parsed.scope;
    await searchPlugins({
      ctx,
      run,
      cwd: ctx.cwd,
      completionCache,
      terms,
      limit: limitOf(limitValues),
      filters: statusFilterOptions(filterFlags),
      ...(scope !== undefined && { scope }),
    });
  });
}
