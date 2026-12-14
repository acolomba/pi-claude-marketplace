// domain/search-index.ts
//
// SIDX-01 / D-PS-01: the candidate filter of a plugin search over one
// marketplace catalog. For any list of terms it returns every plugin whose
// lowercased name or lowercased description contains each lowercased term, and
// it may return others. It never ranks: the search command checks each
// candidate against its text and ranks it, because MiniSearch scores cannot
// carry fixed rank classes.
//
// Each word is stored with all of its endings of two or more code points, so a
// word-prefix query finds a term that sits inside a longer word. A query word
// shorter than two code points cannot reach the index, so a term list with no
// such word makes every plugin a candidate.

import MiniSearch from "minisearch";

import type { Scope } from "../shared/types.ts";
import type { AsPlainObject, Options } from "minisearch";

/** The two catalog fields of a plugin that the index holds (SIDX-01). */
export interface SearchEntry {
  readonly name: string;
  readonly description?: string;
}

/** The scope and the marketplace whose catalog an index covers. */
export interface SearchOrigin {
  readonly scope: Scope;
  readonly marketplace: string;
}

/** A plugin that can match the terms, as its catalog spells it. */
export interface SearchCandidate {
  readonly scope: Scope;
  readonly marketplace: string;
  readonly name: string;
  readonly description?: string;
}

/** The index of one catalog: its entries in catalog order and their candidate filter. */
export interface SearchIndex {
  readonly entries: readonly SearchEntry[];
  /** The saved form of the index; `loadSearchIndex` reads it back. */
  savedIndex(): unknown;
  candidates(terms: readonly string[]): readonly SearchCandidate[];
}

interface IndexedEntry {
  id: number;
  name: string;
  description?: string;
}

// MiniSearch's default splitter, kept here so that the index and the query split alike.
const WORD_SPLITTER = /[\n\r\p{Z}\p{P}]+/u;
const MIN_WORD_POINTS = 2;

// The whole text is lowercased before the split, as the contract lowercases whole strings.
function wordsOf(text: string): string[] {
  return text
    .toLowerCase()
    .split(WORD_SPLITTER)
    .filter((word) => word.length > 0);
}

function endingsOf(word: string): string[] {
  const points = Array.from(word);
  const endings: string[] = [];
  for (let start = 0; points.length - start >= MIN_WORD_POINTS; start += 1) {
    endings.push(points.slice(start).join(""));
  }

  return endings;
}

function queryWordsOf(term: string): string[] {
  return wordsOf(term).filter((word) => Array.from(word).length >= MIN_WORD_POINTS);
}

const INDEX_OPTIONS: Options<IndexedEntry> = {
  fields: ["name", "description"],
  tokenize: wordsOf,
  processTerm: endingsOf,
};

function normalized(entry: SearchEntry): SearchEntry {
  return entry.description === undefined
    ? { name: entry.name }
    : { name: entry.name, description: entry.description };
}

function indexOver(
  origin: SearchOrigin,
  entries: readonly SearchEntry[],
  miniSearch: MiniSearch<IndexedEntry>,
): SearchIndex {
  return {
    entries,
    savedIndex: () => miniSearch.toJSON(),
    candidates(terms: readonly string[]): readonly SearchCandidate[] {
      const words = terms.flatMap(queryWordsOf);
      if (words.length === 0) {
        return entries.map((entry) => ({ ...origin, ...entry }));
      }

      const hits = new Set<number>(
        miniSearch
          .search({
            queries: words,
            combineWith: "AND",
            prefix: true,
            tokenize: (word: string) => [word],
            processTerm: (word: string) => word,
          })
          // MiniSearch types ids as any; the ids are the entry positions.
          .map((hit) => hit.id as number),
      );
      return entries.flatMap((entry, position) =>
        hits.has(position) ? [{ ...origin, ...entry }] : [],
      );
    },
  };
}

/** Indexes the name and description of each entry, with its position as its id. */
export function buildSearchIndex(
  origin: SearchOrigin,
  entries: readonly SearchEntry[],
): SearchIndex {
  const kept = entries.map(normalized);
  const miniSearch = new MiniSearch<IndexedEntry>(INDEX_OPTIONS);
  miniSearch.addAll(kept.map((entry, id) => ({ id, ...entry })));
  return indexOver(origin, kept, miniSearch);
}

/** Reads back a saved index, or returns undefined when it does not load. */
export function loadSearchIndex(
  origin: SearchOrigin,
  entries: readonly SearchEntry[],
  savedIndex: unknown,
): SearchIndex | undefined {
  try {
    // The envelope schema leaves the saved index unknown, and loadJS validates it.
    const miniSearch = MiniSearch.loadJS<IndexedEntry>(savedIndex as AsPlainObject, INDEX_OPTIONS);
    return indexOver(origin, entries.map(normalized), miniSearch);
  } catch {
    return undefined;
  }
}
