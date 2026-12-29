import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  catalogFate,
  catalogFateNote,
} from "../../extensions/pi-claude-marketplace/domain/catalog-renames.ts";

import type { MarketplaceManifestDocument } from "../../extensions/pi-claude-marketplace/domain/manifest.ts";

describe("catalogFateNote", () => {
  for (const [fate, expected] of [
    [{ kind: "renamed", to: "new" }, 'Renamed to "new" in the "mp" marketplace'],
    [{ kind: "removed" }, 'Removed from the "mp" marketplace'],
    [{ kind: "force-removed" }, 'Removed from the "mp" marketplace'],
    [{ kind: "listed" }, undefined],
    [{ kind: "unknown" }, undefined],
  ] as const) {
    test(`reports the catalog note for ${fate.kind}`, () => {
      // arrange
      const marketplace = "mp";

      // act
      const message = catalogFateNote(fate, marketplace);

      // assert
      assert.equal(message, expected);
    });
  }
});

describe("catalogFate", () => {
  const unknown = { kind: "unknown" };
  const renamed = { kind: "renamed", to: "new" };
  const removed = { kind: "removed" };
  const forced = { kind: "force-removed" };
  for (const [plugin, renames, expected, forceRemoveDeletedPlugins, leftOutEntries = 0] of [
    ["new", { new: null }, { kind: "listed" }],
    ["old", { old: "new" }, renamed],
    ["old", { old: "mid", mid: "new", new: "last" }, renamed],
    ["old", { old: "mid", mid: null }, removed],
    ["old", { old: null }, removed, true],
    ["old", { old: "old" }, unknown],
    ["old", { old: "mid", mid: "old" }, unknown, true],
    ["old", { old: "missing" }, unknown, true],
    ["old", { old: "a/b" }, unknown],
    ["Old", { old: "new" }, unknown],
    ["old", { old: 7 }, unknown, true],
    ["old", { old: true }, unknown],
    ["old", { old: [] }, unknown],
    ["old", { old: {} }, unknown],
    ["old", { old: "" }, unknown],
    ["old", undefined, unknown],
    ["old", null, unknown],
    ["old", "text", unknown],
    ["0", ["new"], unknown],
    ["old", {}, unknown, false],
    ["old", {}, forced, true],
    ["old", undefined, forced, true],
    ["old", {}, unknown, true, 1],
    ["constructor", {}, forced, true],
    ["__proto__", {}, forced, true],
    ["constructor", JSON.parse('{"constructor":"new"}'), renamed],
    ["__proto__", JSON.parse('{"__proto__":"new"}'), renamed],
    ["toString", {}, unknown],
  ] as const) {
    test(`reports ${expected.kind} for ${plugin} with ${JSON.stringify(renames)}, force ${forceRemoveDeletedPlugins}, omissions ${leftOutEntries}`, () => {
      // arrange
      const document: MarketplaceManifestDocument = {
        manifest: {
          name: "tools",
          owner: { name: "owner" },
          plugins: ["new", "last", "a/b"].map((name) => ({ name, source: "./plugin" })),
          renames,
          ...(forceRemoveDeletedPlugins === undefined ? {} : { forceRemoveDeletedPlugins }),
        },
        comparisonJson: "",
        leftOutEntries,
      };

      // act
      const fate = catalogFate(document, plugin);

      // assert
      assert.deepStrictEqual(fate, expected);
    });
  }
});
