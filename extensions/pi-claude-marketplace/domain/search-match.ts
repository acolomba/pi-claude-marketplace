// The match and the rank of plugin search: pure functions of the search terms
// and of one plugin's name and description (SRCH-02, SRCH-03, RANK-01 to
// RANK-04).

import { compareNames } from "../shared/compare-name-scope.ts";

import type { Scope } from "../shared/types.ts";

// RANK-03: a word character is a Unicode letter or number. A combining mark
// belongs to the character it follows: the text before an occurrence ends in
// a word when it ends in a letter or number and any marks after it, so a mark
// after a space or an emoji joins no word. A mark right after an occurrence
// sits on the occurrence's last character, so it continues the word. The two
// patterns read the whole code point next to an occurrence, so an astral
// letter is never split into surrogates. No pattern is ever built from a term.
// The alternation is deliberate: V8 misses an astral letter at the end of the
// text for the class form `[\p{L}\p{N}]$`.
const ENDS_WITH_WORD_CHARACTER = /(?:\p{L}|\p{N})\p{M}*$/u;
const STARTS_WITH_WORD_CHARACTER = /^(?:\p{L}|\p{N}|\p{M})/u;

/** RANK-02 / RANK-03: how many terms match best in the name, and as a whole word. */
export interface SearchRank {
  readonly nameMatches: number;
  readonly wholeWordMatches: number;
}

export interface SearchHit {
  readonly name: string;
  readonly marketplace: string;
  readonly scope: Scope;
  readonly rank: SearchRank;
}

type FieldMatch = "none" | "substring" | "whole word";

// Any whole-word occurrence makes the field a whole-word match, so the scan
// tests every occurrence, overlapping ones included. `indexOf` finds an empty
// term again at the end of the text, so the scan stops when a find does not
// move forward.
function fieldMatch(text: string, term: string): FieldMatch {
  let found: FieldMatch = "none";
  for (
    let from = 0, at = text.indexOf(term);
    at >= from;
    from = at + 1, at = text.indexOf(term, from)
  ) {
    if (
      !ENDS_WITH_WORD_CHARACTER.test(text.slice(0, at)) &&
      !STARTS_WITH_WORD_CHARACTER.test(text.slice(at + term.length))
    ) {
      return "whole word";
    }

    found = "substring";
  }

  return found;
}

/**
 * SRCH-02 / SRCH-03: the rank key of a plugin that every term matches, or
 * undefined. A term matches when its `toLowerCase()` form is a substring of
 * the lowercased name or description; a quoted phrase is one term. Each term
 * counts its best class: whole word in the name, substring in the name, whole
 * word in the description, substring in the description.
 */
export function rankMatch(
  terms: readonly string[],
  name: string,
  description: string | undefined,
): SearchRank | undefined {
  const foldedName = name.toLowerCase();
  const foldedDescription = (description ?? "").toLowerCase();
  let nameMatches = 0;
  let wholeWordMatches = 0;
  for (const term of terms) {
    const folded = term.toLowerCase();
    const inName = fieldMatch(foldedName, folded);
    const best = inName === "none" ? fieldMatch(foldedDescription, folded) : inName;
    if (best === "none") {
      return undefined;
    }

    if (inName !== "none") {
      nameMatches += 1;
    }

    if (best === "whole word") {
      wholeWordMatches += 1;
    }
  }

  return { nameMatches, wholeWordMatches };
}

function scopeOrder(scope: Scope): number {
  return scope === "project" ? 0 : 1;
}

function compareCodeUnits(a: string, b: string): number {
  if (a < b) {
    return -1;
  }

  return a > b ? 1 : 0;
}

/**
 * RANK-01 / RANK-04: best rank first, then plugin name, marketplace name,
 * project before user, and last the code units of the two names. Two rows
 * with the same rank, name, marketplace, and scope (two catalog entries with
 * one name) compare equal. The sort is stable, so they keep the catalog order,
 * as in `list`.
 */
export function compareSearchHits(a: SearchHit, b: SearchHit): number {
  return (
    b.rank.nameMatches - a.rank.nameMatches ||
    b.rank.wholeWordMatches - a.rank.wholeWordMatches ||
    compareNames(a.name, b.name) ||
    compareNames(a.marketplace, b.marketplace) ||
    scopeOrder(a.scope) - scopeOrder(b.scope) ||
    compareCodeUnits(a.name, b.name) ||
    compareCodeUnits(a.marketplace, b.marketplace)
  );
}
