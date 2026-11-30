import assert from "node:assert/strict";
import { test } from "node:test";

import { selectMarketplaceSubmodules } from "../../extensions/pi-claude-marketplace/domain/submodule-selection.ts";

import type { SubmoduleSelection } from "../../extensions/pi-claude-marketplace/domain/submodule-selection.ts";

/** A manifest whose plugin entries have these sources. */
function manifestOf(...sources: readonly unknown[]): string {
  return JSON.stringify({
    name: "tools",
    plugins: sources.map((source, index) => ({ name: `p${index}`, source })),
  });
}

const CANDIDATES = ["plugins/a", "vendor/big"] as const;

for (const { label, source, selection } of [
  {
    label: "a source normalized from backslashes, case, and outer slashes",
    source: "./Plugins\\A/",
    selection: ["plugins/a"],
  },
  { label: "a source inside the submodule", source: "./plugins/a/sub", selection: ["plugins/a"] },
  { label: "a source that contains the submodule", source: "./plugins", selection: ["plugins/a"] },
  { label: "a source with a dot segment", source: "./plugins/./a", selection: ["plugins/a"] },
  { label: "a source that climbs back in", source: "./x/../vendor/big", selection: ["vendor/big"] },
  { label: "a source beside every submodule", source: "./other", selection: [] },
  { label: "a source that only shares a prefix", source: "./plugins/ab", selection: [] },
  { label: "a source that climbs out", source: "../plugins/a", selection: [] },
  { label: "a ./ source that climbs out", source: "./../plugins/a", selection: [] },
  { label: "a source with no leading ./", source: "plugins/a", selection: [] },
  { label: "an empty source", source: "", selection: [] },
  { label: "an object source", source: { source: "github", repo: "acme/a" }, selection: [] },
  { label: "a number source", source: 7, selection: [] },
  { label: "the root source .", source: ".", selection: "all" },
  { label: "the root source ./", source: "./", selection: "all" },
  { label: "a ./ source that normalizes to the root", source: "./a/..", selection: "all" },
] satisfies readonly {
  label: string;
  source: unknown;
  selection: SubmoduleSelection;
}[]) {
  test(`D-SG-39: selects ${JSON.stringify(selection)} for ${label}`, () => {
    // arrange
    const manifest = manifestOf(source);

    // act
    const selected = selectMarketplaceSubmodules({ submodules: CANDIDATES, manifest });

    // assert
    assert.deepStrictEqual(selected, selection);
  });
}

test("D-SG-39: selects the submodules every plugin path touches, in their recorded order", () => {
  // arrange
  const manifest = manifestOf("./vendor/big/tools", "./plugins/a/sub", "./other");

  // act
  const selected = selectMarketplaceSubmodules({ submodules: CANDIDATES, manifest });

  // assert
  assert.deepStrictEqual(selected, ["plugins/a", "vendor/big"]);
});

test("D-SG-39: compares a submodule path without case and answers it as recorded", () => {
  // arrange
  const manifest = manifestOf("./plugins/a");

  // act
  const selected = selectMarketplaceSubmodules({
    submodules: ["Plugins/A", "vendor/big"],
    manifest,
  });

  // assert
  assert.deepStrictEqual(selected, ["Plugins/A"]);
});

test("D-SG-39: a root plugin beside other plugins selects every submodule", () => {
  // arrange
  const manifest = manifestOf("./plugins/a", ".");

  // act
  const selected = selectMarketplaceSubmodules({ submodules: CANDIDATES, manifest });

  // assert
  assert.strictEqual(selected, "all");
});

test("D-SG-39: no candidate submodule selects none, even with an unreadable manifest", () => {
  // arrange
  const submodules: readonly string[] = [];

  // act
  const selected = selectMarketplaceSubmodules({ submodules, manifest: undefined });

  // assert
  assert.deepStrictEqual(selected, []);
});

for (const { label, manifest } of [
  { label: "a manifest that could not be read", manifest: undefined },
  { label: "a manifest that does not parse", manifest: '{"plugins": [' },
  { label: "a manifest that is an array", manifest: "[]" },
  { label: "a manifest that is null", manifest: "null" },
  { label: "a manifest with no plugins", manifest: '{"name": "tools"}' },
  { label: "a manifest whose plugins is an object", manifest: '{"plugins": {"a": "./plugins/a"}}' },
]) {
  test(`D-SG-39: selects every submodule for ${label}`, () => {
    // arrange
    const submodules = CANDIDATES;

    // act
    const selected = selectMarketplaceSubmodules({ submodules, manifest });

    // assert
    assert.strictEqual(selected, "all");
  });
}

test("D-SG-39: skips a plugin entry that is not an object and reads the others", () => {
  // arrange
  const manifest = JSON.stringify({ plugins: ["./vendor/big", null, { source: "./plugins/a" }] });

  // act
  const selected = selectMarketplaceSubmodules({ submodules: CANDIDATES, manifest });

  // assert
  assert.deepStrictEqual(selected, ["plugins/a"]);
});

for (const { count, selection } of [
  { count: 10_000, selection: ["plugins/a"] },
  { count: 10_001, selection: "all" },
] satisfies readonly { count: number; selection: SubmoduleSelection }[]) {
  test(`D-SG-39: a manifest naming ${count} distinct plugin paths selects ${JSON.stringify(selection)}`, () => {
    // arrange
    const sources = Array.from({ length: count }, (_unused, index) =>
      index === 0 ? "./plugins/a" : `./other/p${index}`,
    );
    const manifest = manifestOf(...sources, "./plugins/a");

    // act
    const selected = selectMarketplaceSubmodules({ submodules: CANDIDATES, manifest });

    // assert
    assert.deepStrictEqual(selected, selection);
  });
}

/** Two submodules that `./plugins` holds, whose paths join to `length` characters. */
function submodulesJoiningTo(length: number): readonly string[] {
  const second = "plugins/b";
  const first = `plugins/${"a".repeat(length - "plugins/".length - " ".length - second.length)}`;
  return [first, second];
}

test("D-SG-39: keeps a selection whose paths join to 24,000 characters", () => {
  // arrange
  const submodules = submodulesJoiningTo(24_000);

  // act
  const selected = selectMarketplaceSubmodules({ submodules, manifest: manifestOf("./plugins") });

  // assert
  assert.deepStrictEqual(selected, submodules);
});

test("D-SG-39: selects every submodule when the selected paths join to 24,001 characters", () => {
  // arrange
  const submodules = submodulesJoiningTo(24_001);

  // act
  const selected = selectMarketplaceSubmodules({ submodules, manifest: manifestOf("./plugins") });

  // assert
  assert.strictEqual(selected, "all");
});
