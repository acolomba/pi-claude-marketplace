import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  buildSearchIndex,
  loadSearchIndex,
} from "../../extensions/pi-claude-marketplace/domain/search-index.ts";

import type {
  SearchCandidate,
  SearchEntry,
  SearchOrigin,
} from "../../extensions/pi-claude-marketplace/domain/search-index.ts";

const origin: SearchOrigin = { scope: "project", marketplace: "market-a" };

function catalogEntries(): SearchEntry[] {
  return [
    { name: "code-review", description: "Reviews pull requests, then posts comments." },
    { name: "MixedCase", description: "Formats TypeScript files" },
    { name: "café-tools", description: "Brews Straße coffee" },
    { name: "bare" },
    { name: "x", description: "Single letter name" },
  ];
}

function scanNames(entries: readonly SearchEntry[], terms: readonly string[]): string[] {
  return entries
    .filter((entry) =>
      terms.every((term) => {
        const lowered = term.toLowerCase();
        return (
          entry.name.toLowerCase().includes(lowered) ||
          (entry.description ?? "").toLowerCase().includes(lowered)
        );
      }),
    )
    .map((entry) => entry.name);
}

function namesOf(candidates: readonly SearchCandidate[]): string[] {
  return candidates.map((candidate) => candidate.name);
}

function everyCandidate(): SearchCandidate[] {
  return [
    {
      scope: "project",
      marketplace: "market-a",
      name: "code-review",
      description: "Reviews pull requests, then posts comments.",
    },
    {
      scope: "project",
      marketplace: "market-a",
      name: "MixedCase",
      description: "Formats TypeScript files",
    },
    {
      scope: "project",
      marketplace: "market-a",
      name: "café-tools",
      description: "Brews Straße coffee",
    },
    { scope: "project", marketplace: "market-a", name: "bare" },
    { scope: "project", marketplace: "market-a", name: "x", description: "Single letter name" },
  ];
}

describe("buildSearchIndex", () => {
  for (const { kind, terms } of [
    { kind: "a plain word", terms: ["review"] },
    { kind: "a term inside a longer word", terms: ["view"] },
    { kind: "a mixed-case term", terms: ["MIXEDcase"] },
    { kind: "a hyphenated term", terms: ["code-review"] },
    { kind: "a phrase with a space", terms: ["pull requests"] },
    { kind: "a punctuation-only term", terms: ["-"] },
    { kind: "a one-letter term", terms: ["x"] },
    { kind: "a non-ASCII term", terms: ["STRAßE"] },
    { kind: "a non-ASCII term inside a word", terms: ["FÉ"] },
    { kind: "two terms across the two fields", terms: ["code", "posts"] },
    { kind: "an empty term list", terms: [] },
  ]) {
    test(`SIDX-01: candidates for ${kind} include every plugin a plain scan finds`, () => {
      // arrange
      const entries = catalogEntries();
      const index = buildSearchIndex(origin, entries);

      // act
      const candidateNames = namesOf(index.candidates(terms));

      // assert
      assert.deepStrictEqual(
        scanNames(entries, terms).filter((name) => !candidateNames.includes(name)),
        [],
      );
    });
  }

  test("SIDX-01: a plugin that holds only one of two words is not a candidate", () => {
    // arrange
    const index = buildSearchIndex(origin, catalogEntries());

    // act
    const bothWords = namesOf(index.candidates(["brews", "coffee"]));
    const oneWordEach = namesOf(index.candidates(["review", "coffee"]));

    // assert
    assert.deepStrictEqual(bothWords, ["café-tools"]);
    assert.deepStrictEqual(oneWordEach, []);
  });

  test("a term that no plugin holds gives no candidate", () => {
    // arrange
    const index = buildSearchIndex(origin, catalogEntries());

    // act
    const candidates = index.candidates(["absent"]);

    // assert
    assert.deepStrictEqual(candidates, []);
  });

  for (const { kind, terms } of [
    { kind: "a punctuation-only term", terms: ["-"] },
    { kind: "a one-letter term", terms: ["x"] },
    { kind: "an empty term list", terms: [] },
  ]) {
    test(`${kind} makes every plugin a candidate in catalog order`, () => {
      // arrange
      const index = buildSearchIndex(origin, catalogEntries());

      // act
      const candidates = index.candidates(terms);

      // assert
      assert.deepStrictEqual(candidates, everyCandidate());
    });
  }

  test("a candidate carries the scope, the marketplace, and the catalog's spelling", () => {
    // arrange
    const index = buildSearchIndex(origin, catalogEntries());

    // act
    const described = index.candidates(["REVIEWS"]);
    const bare = index.candidates(["bare"]);

    // assert
    assert.deepStrictEqual(described, [
      {
        scope: "project",
        marketplace: "market-a",
        name: "code-review",
        description: "Reviews pull requests, then posts comments.",
      },
    ]);
    assert.deepStrictEqual(bare, [{ scope: "project", marketplace: "market-a", name: "bare" }]);
  });

  test("two entries with the same name stay two candidates", () => {
    // arrange
    const index = buildSearchIndex(origin, [
      { name: "twin", description: "first copy" },
      { name: "twin", description: "second copy" },
    ]);

    // act
    const candidates = index.candidates(["twin"]);

    // assert
    assert.deepStrictEqual(candidates, [
      { scope: "project", marketplace: "market-a", name: "twin", description: "first copy" },
      { scope: "project", marketplace: "market-a", name: "twin", description: "second copy" },
    ]);
  });

  test("SIDX-01: the index keeps and searches only the name and the description", () => {
    // arrange
    const tagged = {
      name: "tagged",
      description: "plain text",
      tags: ["hiddenword"],
      keywords: ["hiddenword"],
      source: "./hiddenword",
      version: "1.0.0",
    };
    const index = buildSearchIndex(origin, [tagged]);

    // act
    const candidates = index.candidates(["hiddenword"]);

    // assert
    assert.deepStrictEqual(index.entries, [{ name: "tagged", description: "plain text" }]);
    assert.deepStrictEqual(candidates, []);
  });
});

describe("loadSearchIndex", () => {
  for (const { terms, expectedNames } of [
    { terms: ["review"], expectedNames: ["code-review"] },
    { terms: ["straße", "brews"], expectedNames: ["café-tools"] },
    { terms: ["-"], expectedNames: ["code-review", "MixedCase", "café-tools", "bare", "x"] },
  ]) {
    test(`a saved index reloads and answers ${JSON.stringify(terms)} as before`, () => {
      // arrange
      const built = buildSearchIndex(origin, catalogEntries());
      const saved: unknown = JSON.parse(JSON.stringify(built.savedIndex()));

      // act
      const loaded = loadSearchIndex(origin, built.entries, saved);

      // assert
      assert.deepStrictEqual(namesOf(loaded?.candidates(terms) ?? []), expectedNames);
    });
  }

  for (const { kind, savedIndex } of [
    { kind: "a number", savedIndex: 5 },
    { kind: "an empty object", savedIndex: {} },
    { kind: "another serialization version", savedIndex: { serializationVersion: 99 } },
  ]) {
    test(`a saved index that is ${kind} does not load`, () => {
      // arrange
      const entries = catalogEntries();

      // act
      const loaded = loadSearchIndex(origin, entries, savedIndex);

      // assert
      assert.strictEqual(loaded, undefined);
    });
  }
});
