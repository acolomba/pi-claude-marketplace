// The match and the rank of plugin search: pure functions of the search terms
// and of one plugin's name, display name, description, and marketplace name
// (SRCH-02, SRCH-03, SMF-01, SMF-02, RANK-01 to RANK-04).

import { compareNames } from "../shared/compare-name-scope.ts";

import type { Scope } from "../shared/types.ts";

// RANK-03: a word character is a Unicode letter or number, and a combining
// mark belongs to the character it follows. The text before an occurrence
// ends in a word when it ends in a letter or number and any marks after it,
// so a mark after a space or an emoji joins no word. The text after an
// occurrence starts a word when it starts with a letter, number, or mark, so
// a mark right after an occurrence makes it a substring, even after an emoji
// term (an emoji before U+FE0F).
// Each check reads only the code points next to the occurrence, never the
// whole text on either side, so a scan costs time in proportion to the length
// of the text, not its square. A surrogate pair is one code point only when
// both halves lie on one side of the occurrence. No pattern is ever built
// from a term. The alternation is deliberate: V8 misses an astral letter at
// the end of the text for the class form `[\p{L}\p{N}]$`.
const LETTER_OR_NUMBER = /^(?:\p{L}|\p{N})$/u;
const MARK = /^\p{M}$/u;
const LAST_CODE_POINT = /.$/su;
const STARTS_WITH_WORD_CHARACTER = /^(?:\p{L}|\p{N}|\p{M})/u;

// The last code point of `text.slice(0, end)`, or "" at the start of the
// text. The two code units before `end` always hold all of it.
function codePointBefore(text: string, end: number): string {
  return LAST_CODE_POINT.exec(text.slice(Math.max(0, end - 2), end))?.[0] ?? "";
}

// The walk reads only the run of marks right before the occurrence and the
// one code point before that run.
function endsInWord(text: string, at: number): boolean {
  let end = at;
  let character = codePointBefore(text, end);
  while (MARK.test(character)) {
    end -= character.length;
    character = codePointBefore(text, end);
  }

  return LETTER_OR_NUMBER.test(character);
}

// The two code units at `at` always hold the whole first code point after it.
function startsWord(text: string, at: number): boolean {
  return STARTS_WITH_WORD_CHARACTER.test(text.slice(at, at + 2));
}

/** RANK-02 / RANK-03: how many terms match best in the name, and as a whole word. */
export interface SearchRank {
  readonly nameMatches: number;
  readonly wholeWordMatches: number;
  /** D-PS-11: how many terms match in the name, the display name, or the description. */
  readonly pluginFieldMatches: number;
}

/** SRCH-02 / SMF-01 / SMF-02: the text of one plugin that a term can match. */
export interface SearchFields {
  readonly name: string;
  readonly displayName: string | undefined;
  readonly description: string | undefined;
  /** SMF-02: the recorded marketplace name, the one after `@` in the row. */
  readonly marketplace: string;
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
// move forward. The check after an occurrence runs first: inside a run of
// marks only the last occurrence of a term made of marks reaches the walk
// back, so the scan of such a run stays linear.
function fieldMatch(text: string, term: string): FieldMatch {
  let found: FieldMatch = "none";
  for (
    let from = 0, at = text.indexOf(term);
    at >= from;
    from = at + 1, at = text.indexOf(term, from)
  ) {
    if (!startsWord(text, at + term.length) && !endsInWord(text, at)) {
      return "whole word";
    }

    found = "substring";
  }

  return found;
}

// D-PS-11: the better class of the name and the display name.
function nameFieldMatch(name: string, displayName: string | undefined, term: string): FieldMatch {
  const inName = fieldMatch(name, term);
  if (inName === "whole word" || displayName === undefined) {
    return inName;
  }

  const inDisplayName = fieldMatch(displayName, term);
  return inDisplayName === "none" ? inName : inDisplayName;
}

interface FoldedFields {
  readonly name: string;
  readonly displayName: string | undefined;
  readonly description: string;
  readonly marketplace: string;
}

const NO_CREDIT: SearchRank = { nameMatches: 0, wholeWordMatches: 0, pluginFieldMatches: 0 };

// What one folded term adds to the rank, or undefined when no field holds it.
// SMF-02: a term that only the marketplace name holds adds nothing.
function termRank(fields: FoldedFields, term: string): SearchRank | undefined {
  const inName = nameFieldMatch(fields.name, fields.displayName, term);
  const best = inName === "none" ? fieldMatch(fields.description, term) : inName;
  if (best === "none") {
    return fields.marketplace.includes(term) ? NO_CREDIT : undefined;
  }

  return {
    nameMatches: inName === "none" ? 0 : 1,
    wholeWordMatches: best === "whole word" ? 1 : 0,
    pluginFieldMatches: 1,
  };
}

/**
 * SRCH-02 / SRCH-03: the rank key of a plugin that every term matches, or
 * undefined. A term matches when its `toLowerCase()` form is a substring of
 * the lowercased name, display name, description, or marketplace name; a
 * quoted phrase is one term. Each term counts its best class: whole word in
 * the name, substring in the name, whole word in the description, substring
 * in the description, the marketplace name. The name class is the better of
 * the name and the display name, and a match in the marketplace name earns no
 * credit (D-PS-11).
 */
export function rankMatch(terms: readonly string[], fields: SearchFields): SearchRank | undefined {
  const folded: FoldedFields = {
    name: fields.name.toLowerCase(),
    displayName: fields.displayName?.toLowerCase(),
    description: (fields.description ?? "").toLowerCase(),
    marketplace: fields.marketplace.toLowerCase(),
  };
  let nameMatches = 0;
  let wholeWordMatches = 0;
  let pluginFieldMatches = 0;
  for (const term of terms) {
    const added = termRank(folded, term.toLowerCase());
    if (added === undefined) {
      return undefined;
    }

    nameMatches += added.nameMatches;
    wholeWordMatches += added.wholeWordMatches;
    pluginFieldMatches += added.pluginFieldMatches;
  }

  return { nameMatches, wholeWordMatches, pluginFieldMatches };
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
 * RANK-01 / RANK-04: best rank first (more name matches, then more whole-word
 * matches, then more plugin-field matches, D-PS-11), then plugin name,
 * marketplace name, project before user, and last the code units of the two
 * names. Two rows with the same rank, name, marketplace, and scope (two
 * catalog entries with one name) compare equal. The sort is stable, so they
 * keep the catalog order, as in `list`.
 */
export function compareSearchHits(a: SearchHit, b: SearchHit): number {
  return (
    b.rank.nameMatches - a.rank.nameMatches ||
    b.rank.wholeWordMatches - a.rank.wholeWordMatches ||
    b.rank.pluginFieldMatches - a.rank.pluginFieldMatches ||
    compareNames(a.name, b.name) ||
    compareNames(a.marketplace, b.marketplace) ||
    scopeOrder(a.scope) - scopeOrder(b.scope) ||
    compareCodeUnits(a.name, b.name) ||
    compareCodeUnits(a.marketplace, b.marketplace)
  );
}
