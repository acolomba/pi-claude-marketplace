import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  compareSearchHits,
  rankMatch,
} from "../../extensions/pi-claude-marketplace/domain/search-match.ts";

import type {
  SearchFields,
  SearchHit,
  SearchRank,
} from "../../extensions/pi-claude-marketplace/domain/search-match.ts";

function fieldsOf(name: string, description: string | undefined): SearchFields {
  return { name, displayName: undefined, description, marketplace: "mp" };
}

describe("rankMatch", () => {
  for (const { terms, name, description, rank } of [
    {
      terms: ["review"],
      name: "code-review",
      description: undefined,
      rank: { nameMatches: 1, wholeWordMatches: 1, pluginFieldMatches: 1 },
    },
    {
      terms: ["review"],
      name: "reviewer",
      description: undefined,
      rank: { nameMatches: 1, wholeWordMatches: 0, pluginFieldMatches: 1 },
    },
    {
      terms: ["review"],
      name: "lint",
      description: "Review a pull request",
      rank: { nameMatches: 0, wholeWordMatches: 1, pluginFieldMatches: 1 },
    },
    {
      terms: ["review"],
      name: "lint",
      description: "Reviews pull requests",
      rank: { nameMatches: 0, wholeWordMatches: 0, pluginFieldMatches: 1 },
    },
  ] as const) {
    test(`RANK-02 / RANK-03: ranks ${JSON.stringify(terms)} in ${name} / ${String(description)} as ${JSON.stringify(rank)}`, () => {
      // arrange
      const expectedRank: SearchRank = rank;

      // act
      const searchRank = rankMatch(terms, fieldsOf(name, description));

      // assert
      assert.deepStrictEqual(searchRank, expectedRank);
    });
  }

  test("SRCH-02: a plugin matches only when every term matches", () => {
    // arrange
    const terms = ["code", "deploy"];

    // act
    const searchRank = rankMatch(terms, fieldsOf("code-review", "Reviews code"));

    // assert
    assert.equal(searchRank, undefined);
  });

  test("SRCH-02: a term is never matched against a field the match does not receive", () => {
    // arrange
    const terms = ["security"];

    // act
    const searchRank = rankMatch(terms, fieldsOf("lint", "Lints code"));

    // assert
    assert.equal(searchRank, undefined);
  });

  test("SRCH-02: a plugin with no description is matched on its name alone", () => {
    // arrange
    const terms = ["pull"];

    // act
    const searchRank = rankMatch(terms, fieldsOf("lint", undefined));

    // assert
    assert.equal(searchRank, undefined);
  });

  test("SRCH-02: an empty term list ranks with zero counts", () => {
    // arrange
    const expectedRank: SearchRank = { nameMatches: 0, wholeWordMatches: 0, pluginFieldMatches: 0 };

    // act
    const searchRank = rankMatch([], fieldsOf("x", undefined));

    // assert
    assert.deepStrictEqual(searchRank, expectedRank);
  });

  test("SRCH-02: an empty term ends its scan and matches the name as a substring", () => {
    // arrange
    const expectedRank: SearchRank = { nameMatches: 1, wholeWordMatches: 0, pluginFieldMatches: 1 };

    // act
    const searchRank = rankMatch([""], fieldsOf("x", undefined));

    // assert
    assert.deepStrictEqual(searchRank, expectedRank);
  });

  for (const { terms, name, rank } of [
    {
      terms: ["REVIEW"],
      name: "Code-Review",
      rank: { nameMatches: 1, wholeWordMatches: 1, pluginFieldMatches: 1 },
    },
    {
      terms: ["É"],
      name: "é-tool",
      rank: { nameMatches: 1, wholeWordMatches: 1, pluginFieldMatches: 1 },
    },
    {
      terms: [String.fromCodePoint(0xe9)],
      name: `e${String.fromCodePoint(0x301)}-tool`,
      rank: undefined,
    },
  ] as const) {
    test(`SRCH-02: folds case with toLowerCase and no normalization for ${JSON.stringify(terms)} in ${JSON.stringify(name)}`, () => {
      // arrange
      const expectedRank: SearchRank | undefined = rank;

      // act
      const searchRank = rankMatch(terms, fieldsOf(name, undefined));

      // assert
      assert.deepStrictEqual(searchRank, expectedRank);
    });
  }

  for (const name of ["review", "code_review", "code.review", "a/review@x", "c review"]) {
    test(`RANK-03: review is a whole word in ${name}`, () => {
      // arrange
      const expectedRank: SearchRank = {
        nameMatches: 1,
        wholeWordMatches: 1,
        pluginFieldMatches: 1,
      };

      // act
      const searchRank = rankMatch(["review"], fieldsOf(name, undefined));

      // assert
      assert.deepStrictEqual(searchRank, expectedRank);
    });
  }

  for (const name of ["reviewer", "reviewer2", "prereview", "préreview", "𝐀review", "review𝐀"]) {
    test(`RANK-03: review is only a substring in ${name}`, () => {
      // arrange
      const expectedRank: SearchRank = {
        nameMatches: 1,
        wholeWordMatches: 0,
        pluginFieldMatches: 1,
      };

      // act
      const searchRank = rankMatch(["review"], fieldsOf(name, undefined));

      // assert
      assert.deepStrictEqual(searchRank, expectedRank);
    });
  }

  for (const { occurrence, term, name } of [
    {
      occurrence: "a Devanagari prefix before a virama",
      term: String.fromCodePoint(0x930, 0x93f, 0x935),
      name: String.fromCodePoint(0x930, 0x93f, 0x935, 0x94d, 0x92f, 0x942),
    },
    {
      occurrence: "re before a combining acute accent",
      term: "re",
      name: `re${String.fromCodePoint(0x301)}view`,
    },
    {
      occurrence: "view after a combining acute accent",
      term: "view",
      name: `re${String.fromCodePoint(0x301)}view`,
    },
    {
      occurrence: "view after a precomposed e with acute",
      term: "view",
      name: `r${String.fromCodePoint(0xe9)}view`,
    },
    {
      occurrence: "review after a letter with an astral combining mark",
      term: "review",
      name: `a${String.fromCodePoint(0x1d167)}review`,
    },
  ]) {
    test(`RANK-03: ${occurrence} is only a substring`, () => {
      // arrange
      const expectedRank: SearchRank = {
        nameMatches: 1,
        wholeWordMatches: 0,
        pluginFieldMatches: 1,
      };

      // act
      const searchRank = rankMatch([term], fieldsOf(name, undefined));

      // assert
      assert.deepStrictEqual(searchRank, expectedRank);
    });
  }

  for (const { occurrence, name } of [
    {
      occurrence: "an emoji with a variation selector",
      name: `${String.fromCodePoint(0x26a1, 0xfe0f)}review`,
    },
    {
      occurrence: "a combining mark after a space",
      name: `c ${String.fromCodePoint(0x301)}review`,
    },
    {
      occurrence: "a combining mark at the start of the text",
      name: `${String.fromCodePoint(0x301)}review`,
    },
  ]) {
    test(`RANK-03: review after ${occurrence} is a whole word`, () => {
      // arrange
      const expectedRank: SearchRank = {
        nameMatches: 1,
        wholeWordMatches: 1,
        pluginFieldMatches: 1,
      };

      // act
      const searchRank = rankMatch(["review"], fieldsOf(name, undefined));

      // assert
      assert.deepStrictEqual(searchRank, expectedRank);
    });
  }

  test("RANK-03: a whole-word occurrence after an inner one gives the field the whole-word class", () => {
    // arrange
    const expectedRank: SearchRank = { nameMatches: 1, wholeWordMatches: 1, pluginFieldMatches: 1 };

    // act
    const searchRank = rankMatch(["review"], fieldsOf("reviewer review", undefined));

    // assert
    assert.deepStrictEqual(searchRank, expectedRank);
  });

  test("RANK-03: an occurrence that overlaps an earlier one is still tested as a whole word", () => {
    // arrange
    const expectedRank: SearchRank = { nameMatches: 1, wholeWordMatches: 1, pluginFieldMatches: 1 };

    // act
    const searchRank = rankMatch(["a-a"], fieldsOf("xa-a-a", undefined));

    // assert
    assert.deepStrictEqual(searchRank, expectedRank);
  });

  for (const { label, term, unit, rank } of [
    {
      label: "a letter and a combining mark",
      term: "a",
      unit: `a${String.fromCodePoint(0x301)}`,
      rank: { nameMatches: 0, wholeWordMatches: 0, pluginFieldMatches: 1 },
    },
    {
      label: "one letter",
      term: "a",
      unit: "a",
      rank: { nameMatches: 0, wholeWordMatches: 0, pluginFieldMatches: 1 },
    },
    {
      label: "a letter, a combining mark, the term, and a space",
      term: "a",
      unit: `b${String.fromCodePoint(0x301)}a `,
      rank: { nameMatches: 0, wholeWordMatches: 0, pluginFieldMatches: 1 },
    },
    {
      label: "a combining mark searched for as the term",
      term: String.fromCodePoint(0x301),
      unit: String.fromCodePoint(0x301),
      rank: { nameMatches: 0, wholeWordMatches: 1, pluginFieldMatches: 1 },
    },
  ]) {
    test(`RANK-03: a whole-word check costs the same at any position in 200,000 repeats of ${label}`, () => {
      // arrange
      const expectedRank: SearchRank = rank;
      const description = unit.repeat(200_000);
      const started = performance.now();

      // act
      const searchRank = rankMatch([term], fieldsOf("x", description));

      // assert
      const withinFiveSeconds = performance.now() - started < 5_000;
      assert.deepStrictEqual(
        { searchRank, withinFiveSeconds },
        { searchRank: expectedRank, withinFiveSeconds: true },
      );
    });
  }

  test("RANK-02: a substring in the name beats a whole word in the description", () => {
    // arrange
    const expectedRank: SearchRank = { nameMatches: 1, wholeWordMatches: 0, pluginFieldMatches: 1 };

    // act
    const searchRank = rankMatch(["review"], fieldsOf("reviewer", "Review tool"));

    // assert
    assert.deepStrictEqual(searchRank, expectedRank);
  });

  for (const { terms, name, description, rank } of [
    {
      terms: ["code review"],
      name: "x",
      description: "Code Review tool",
      rank: { nameMatches: 0, wholeWordMatches: 1, pluginFieldMatches: 1 },
    },
    { terms: ["code  review"], name: "x", description: "code review", rank: undefined },
    { terms: ["code review"], name: "code-review", description: undefined, rank: undefined },
  ] as const) {
    test(`SRCH-03: the phrase ${JSON.stringify(terms[0])} in ${name} / ${String(description)} ranks ${JSON.stringify(rank)}`, () => {
      // arrange
      const expectedRank: SearchRank | undefined = rank;

      // act
      const searchRank = rankMatch(terms, fieldsOf(name, description));

      // assert
      assert.deepStrictEqual(searchRank, expectedRank);
    });
  }

  for (const { terms, name, rank } of [
    { terms: ["a.b"], name: "axb", rank: undefined },
    {
      terms: ["c++"],
      name: "c++ tools",
      rank: { nameMatches: 1, wholeWordMatches: 1, pluginFieldMatches: 1 },
    },
  ] as const) {
    test(`SRCH-02: the term ${terms[0]} is plain text, not a pattern, in ${name}`, () => {
      // arrange
      const expectedRank: SearchRank | undefined = rank;

      // act
      const searchRank = rankMatch(terms, fieldsOf(name, undefined));

      // assert
      assert.deepStrictEqual(searchRank, expectedRank);
    });
  }

  for (const terms of [
    ["lint", "review"],
    ["review", "lint"],
  ]) {
    test(`SRCH-02: the key does not depend on term order for ${JSON.stringify(terms)}`, () => {
      // arrange
      const expectedRank: SearchRank = {
        nameMatches: 1,
        wholeWordMatches: 1,
        pluginFieldMatches: 2,
      };

      // act
      const searchRank = rankMatch(terms, fieldsOf("lint-tool", "Reviewer of code"));

      // assert
      assert.deepStrictEqual(searchRank, expectedRank);
    });
  }

  for (const terms of [
    ["missing", "lint"],
    ["lint", "missing"],
  ]) {
    test(`SRCH-02: a missing term fails the match in any order for ${JSON.stringify(terms)}`, () => {
      // arrange
      const name = "lint-tool";

      // act
      const searchRank = rankMatch(terms, fieldsOf(name, "Reviewer of code"));

      // assert
      assert.equal(searchRank, undefined);
    });
  }

  test("SRCH-02: a term listed twice counts twice", () => {
    // arrange
    const expectedRank: SearchRank = { nameMatches: 2, wholeWordMatches: 2, pluginFieldMatches: 2 };

    // act
    const searchRank = rankMatch(["review", "review"], fieldsOf("code-review", undefined));

    // assert
    assert.deepStrictEqual(searchRank, expectedRank);
  });

  for (const { fields, rank } of [
    {
      fields: {
        name: "deploy",
        displayName: "Review Deployer",
        description: undefined,
        marketplace: "mp",
      },
      rank: { nameMatches: 1, wholeWordMatches: 1, pluginFieldMatches: 1 },
    },
    {
      fields: {
        name: "deploy",
        displayName: "Reviewer Deployer",
        description: undefined,
        marketplace: "mp",
      },
      rank: { nameMatches: 1, wholeWordMatches: 0, pluginFieldMatches: 1 },
    },
    {
      fields: {
        name: "reviewer",
        displayName: "Code Review",
        description: undefined,
        marketplace: "mp",
      },
      rank: { nameMatches: 1, wholeWordMatches: 1, pluginFieldMatches: 1 },
    },
    {
      fields: {
        name: "code-review",
        displayName: "Code Review",
        description: undefined,
        marketplace: "mp",
      },
      rank: { nameMatches: 1, wholeWordMatches: 1, pluginFieldMatches: 1 },
    },
    {
      fields: {
        name: "deploy",
        displayName: "Reviewer",
        description: "Review helper",
        marketplace: "mp",
      },
      rank: { nameMatches: 1, wholeWordMatches: 0, pluginFieldMatches: 1 },
    },
    {
      fields: {
        name: "deploy",
        displayName: "Deployer",
        description: undefined,
        marketplace: "mp",
      },
      rank: undefined,
    },
  ] satisfies { fields: SearchFields; rank: SearchRank | undefined }[]) {
    test(`SMF-01 / D-PS-11: ranks review in ${fields.name} / ${fields.displayName} / ${String(fields.description)} as ${JSON.stringify(rank)}`, () => {
      // arrange
      const expectedRank = rank;

      // act
      const searchRank = rankMatch(["review"], fields);

      // assert
      assert.deepStrictEqual(searchRank, expectedRank);
    });
  }

  for (const { label, terms, fields, rank } of [
    {
      label: "a term only the marketplace name holds matches with no credit",
      terms: ["review"],
      fields: {
        name: "deploy",
        displayName: undefined,
        description: "Ships builds",
        marketplace: "reviewers",
      },
      rank: { nameMatches: 0, wholeWordMatches: 0, pluginFieldMatches: 0 },
    },
    {
      label: "a description term counts as a plugin-field match and a marketplace term does not",
      terms: ["ships", "review"],
      fields: {
        name: "deploy",
        displayName: undefined,
        description: "Ships builds",
        marketplace: "reviewers",
      },
      rank: { nameMatches: 0, wholeWordMatches: 1, pluginFieldMatches: 1 },
    },
    {
      label: "a whole word of the marketplace name earns no whole-word credit",
      terms: ["review"],
      fields: {
        name: "deploy",
        displayName: undefined,
        description: undefined,
        marketplace: "code-review",
      },
      rank: { nameMatches: 0, wholeWordMatches: 0, pluginFieldMatches: 0 },
    },
    {
      label:
        "a term inside a description word and the marketplace name ranks as a description match",
      terms: ["review"],
      fields: {
        name: "deploy",
        displayName: undefined,
        description: "Reviewer tool",
        marketplace: "reviewers",
      },
      rank: { nameMatches: 0, wholeWordMatches: 0, pluginFieldMatches: 1 },
    },
    {
      label:
        "a whole word of the description that the marketplace name also holds keeps its whole-word credit",
      terms: ["review"],
      fields: {
        name: "deploy",
        displayName: undefined,
        description: "Review tool",
        marketplace: "reviewers",
      },
      rank: { nameMatches: 0, wholeWordMatches: 1, pluginFieldMatches: 1 },
    },
  ] satisfies {
    label: string;
    terms: string[];
    fields: SearchFields;
    rank: SearchRank;
  }[]) {
    test(`SMF-02 / D-PS-11: ${label}`, () => {
      // arrange
      const expectedRank = rank;

      // act
      const searchRank = rankMatch(terms, fields);

      // assert
      assert.deepStrictEqual(searchRank, expectedRank);
    });
  }
});

function hit(
  name: string,
  marketplace: string,
  scope: SearchHit["scope"],
  rank: SearchRank = { nameMatches: 1, wholeWordMatches: 1, pluginFieldMatches: 1 },
): SearchHit {
  return { name, marketplace, scope, rank };
}

function permutations<T>(items: readonly T[]): T[][] {
  if (items.length <= 1) {
    return [[...items]];
  }

  return items.flatMap((item, index) =>
    permutations([...items.slice(0, index), ...items.slice(index + 1)]).map((rest) => [
      item,
      ...rest,
    ]),
  );
}

describe("compareSearchHits", () => {
  for (const { title, first, second } of [
    {
      title: "RANK-02: more name matches come first",
      first: hit("zeta", "mp", "user", {
        nameMatches: 1,
        wholeWordMatches: 0,
        pluginFieldMatches: 2,
      }),
      second: hit("alpha", "mp", "user", {
        nameMatches: 0,
        wholeWordMatches: 2,
        pluginFieldMatches: 2,
      }),
    },
    {
      title: "RANK-03: more whole-word matches come first on equal name matches",
      first: hit("zeta", "mp", "user", {
        nameMatches: 1,
        wholeWordMatches: 1,
        pluginFieldMatches: 1,
      }),
      second: hit("alpha", "mp", "user", {
        nameMatches: 1,
        wholeWordMatches: 0,
        pluginFieldMatches: 1,
      }),
    },
    {
      title:
        "SMF-02 / D-PS-11: more plugin-field matches come first on equal name and whole-word matches",
      first: hit("zeta", "mp", "user", {
        nameMatches: 0,
        wholeWordMatches: 0,
        pluginFieldMatches: 1,
      }),
      second: hit("alpha", "mp", "user", {
        nameMatches: 0,
        wholeWordMatches: 0,
        pluginFieldMatches: 0,
      }),
    },
    {
      title: "SMF-02 / D-PS-11: whole-word matches compare before plugin-field matches",
      first: hit("zeta", "mp", "user", {
        nameMatches: 0,
        wholeWordMatches: 1,
        pluginFieldMatches: 1,
      }),
      second: hit("alpha", "mp", "user", {
        nameMatches: 0,
        wholeWordMatches: 0,
        pluginFieldMatches: 2,
      }),
    },
    {
      title: "RANK-04: equal keys order plugin names without letter case",
      first: hit("alpha", "zeta", "user"),
      second: hit("Beta", "alpha", "project"),
    },
    {
      title: "RANK-04: equal plugin names order marketplace names without letter case",
      first: hit("alpha", "beta", "user"),
      second: hit("alpha", "Zeta", "project"),
    },
    {
      title: "RANK-04: equal plugin and marketplace names put project before user",
      first: hit("alpha", "mp", "project"),
      second: hit("Alpha", "mp", "user"),
    },
    {
      title: "RANK-04: names that differ only in letter case order by code unit",
      first: hit("Alpha", "mp", "user"),
      second: hit("alpha", "mp", "user"),
    },
    {
      title: "RANK-04: marketplace names that differ only in letter case order by code unit",
      first: hit("alpha", "Mp", "user"),
      second: hit("alpha", "mp", "user"),
    },
  ]) {
    test(title, () => {
      // arrange
      const expectedSigns = [-1, 1];

      // act
      const signs = [
        Math.sign(compareSearchHits(first, second)),
        Math.sign(compareSearchHits(second, first)),
      ];

      // assert
      assert.deepStrictEqual(signs, expectedSigns);
    });
  }

  test("RANK-04: a hit compares equal to itself", () => {
    // arrange
    const searchHit = hit("alpha", "mp", "user");

    // act
    const order = compareSearchHits(searchHit, searchHit);

    // assert
    assert.equal(order, 0);
  });

  test("RANK-04: lists of zero and one hit sort to themselves", () => {
    // arrange
    const one = [hit("alpha", "mp", "user")];

    // act
    const sorted = [[].sort(compareSearchHits), [...one].sort(compareSearchHits)];

    // assert
    assert.deepStrictEqual(sorted, [[], one]);
  });

  test("RANK-01 / RANK-04: every permutation of the same hits sorts to one list", () => {
    // arrange
    const expectedOrder = [
      hit("zeta", "mp", "user", { nameMatches: 2, wholeWordMatches: 0, pluginFieldMatches: 2 }),
      hit("Alpha", "mp", "project"),
      hit("Alpha", "mp", "user"),
      hit("alpha", "Mp", "user"),
      hit("alpha", "mp", "user"),
      hit("beta", "mp", "user"),
    ];

    // act
    const orders = new Set(
      permutations(expectedOrder).map((hits) => JSON.stringify([...hits].sort(compareSearchHits))),
    );

    // assert
    assert.deepStrictEqual([...orders], [JSON.stringify(expectedOrder)]);
  });
});
