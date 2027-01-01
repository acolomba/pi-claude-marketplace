import assert from "node:assert/strict";
import test from "node:test";

import { pluginDisplay } from "../../extensions/pi-claude-marketplace/domain/plugin-display.ts";

test("D-CPL5-05: each field prefers the catalog and preserves the raw text", () => {
  // arrange
  const entry = {
    displayName: " Label ",
    license: "MIT",
    homepage: "home",
    author: { name: "Lee", url: " ", email: "lee@example.com" },
    keywords: ["term", " "],
    tags: ["tag", ""],
    category: "tools",
  };
  const manifest = {
    displayName: "Other",
    description: "Body",
    license: "Other",
    repository: "repo",
    author: { name: "Kim", url: "site" },
    keywords: ["other"],
  };

  // act
  const result = pluginDisplay(entry, manifest);

  // assert
  assert.deepStrictEqual(result, {
    displayName: " Label ",
    description: "Body",
    license: "MIT",
    homepage: "home",
    repository: "repo",
    author: { name: "Lee", email: "lee@example.com" },
    keywords: ["term"],
    tags: ["tag"],
    category: "tools",
  });
});

for (const [title, value] of [
  ["null", null],
  ["empty", ""],
  ["blank", " "],
  ["number", 7],
  ["empty list", []],
  ["blank list", [" "]],
  ["mixed list", ["word", 7]],
  ["missing name", {}],
  ["blank name", { name: " " }],
  ["invalid email", { name: "Lee", email: 7 }],
  ["invalid url", { name: "Lee", url: 7 }],
] as const) {
  test(`D-CPL5-05: a field with ${title} falls back or disappears`, () => {
    // arrange
    const entry = { displayName: value, keywords: value, author: value };
    const fallback = {
      displayName: "Tools",
      keywords: ["one"],
      author: { name: "Lee", email: " ", url: "site" },
      category: "ignored",
      tags: ["ignored"],
    };

    // act
    const result = pluginDisplay(entry, fallback);
    const absent = pluginDisplay(entry, entry);

    // assert
    assert.deepStrictEqual(result, {
      displayName: "Tools",
      keywords: ["one"],
      author: { name: "Lee", url: "site" },
    });
    assert.deepStrictEqual(absent, {});
  });
}

test("D-CPL5-05: the manifest alone cannot supply tags or category", () => {
  // act
  const result = pluginDisplay(undefined, {
    category: "tools",
    tags: ["tag"],
    author: { name: "Author" },
  });

  // assert
  assert.deepStrictEqual(result, { author: { name: "Author" } });
});
