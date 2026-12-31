import assert from "node:assert/strict";
import test from "node:test";

import { parsePluginSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import { tokenizeArgs } from "../../../extensions/pi-claude-marketplace/edge/args.ts";
import {
  bootstrap,
  declarationKey,
  isMarketCommand,
  marketArgs,
  sourceKey,
} from "../../../extensions/pi-claude-marketplace/edge/browser/market-command.ts";

test("PBM-03: Bootstrap adds the official marketplace to User and takes no argument", () => {
  // act
  const args = marketArgs(bootstrap);

  // assert
  assert.deepStrictEqual(bootstrap, {
    action: "bootstrap",
    marketplace: "claude-plugins-official",
    scope: "user",
  });
  assert.equal(args, "");
});

for (const { scope, local, expected } of [
  { scope: "user", local: false, expected: "--scope user" },
  { scope: "project", local: true, expected: "--scope project --local" },
] as const) {
  test("PBM-01: an Add gives its handler " + expected + " and no source", () => {
    // act
    const args = marketArgs({ action: "marketplace add", source: "./tools", scope, local });

    // assert
    assert.equal(args, expected);
  });
}

test("declaration keys distinguish a changed address without keeping a token", () => {
  // arrange
  const url = "https://example.test/catalog.json?token=private";

  // act
  const key = declarationKey(url);

  // assert
  assert.match(key ?? "", /^[\da-f]{64}$/u);
  assert.equal(key, declarationKey(url));
  assert.notEqual(key, declarationKey(url + "2"));
  assert.equal(declarationKey(undefined), undefined);
});

test("the same spelling in two directories cannot identify a replacement", () => {
  // arrange
  const path = parsePluginSource("./tools");

  // act
  const key = sourceKey(path, "/one/tools");

  // assert
  assert.notEqual(key, sourceKey(path, "/two/tools"));
  assert.notEqual(key, sourceKey(path));
  assert.equal(key, sourceKey(path, "/one/tools"));
});

test("a GitHub alias shares the repository and ref, and a hosted catalog has its own key", () => {
  // arrange
  const git = parsePluginSource("https://example.test/catalog.json.git");
  const catalog = parsePluginSource("https://example.test/catalog.json");
  const ssh = parsePluginSource("git@github.com:acme/tools.git#stable");

  // act & assert
  assert.notEqual(sourceKey(git), sourceKey(catalog));
  assert.equal(sourceKey(ssh), sourceKey(parsePluginSource("acme/tools#stable")));
  assert.notEqual(sourceKey(ssh), sourceKey(parsePluginSource("acme/tools")));
});

test("the key of a source tells sources apart and shows no credential", () => {
  // act
  const [first, again, other] = ["demo", "demo", "test"].map((password) =>
    sourceKey(parsePluginSource("https://alice:" + password + "@example.test/m.git")),
  );

  // assert
  assert.equal(first, again);
  assert.notEqual(first, other);
  assert.match(first ?? "", /^[\da-f]{64}$/u);
});

for (const { action, expected } of [
  { action: "bootstrap", expected: true },
  { action: "marketplace update", expected: true },
  { action: "marketplace remove", expected: true },
  { action: "marketplace autoupdate", expected: true },
  { action: "marketplace noautoupdate", expected: true },
  { action: "marketplace add", expected: true },
  { action: "fetch", expected: false },
  { action: "update", expected: false },
  { action: "install", expected: false },
]) {
  test("tells " + action + " apart from the commands about marketplaces", () => {
    // act
    const isMarket = isMarketCommand({ action });

    // assert
    assert.equal(isMarket, expected);
  });
}

test("PBM-05: a bulk retry in User keeps Local only and names no marketplace", () => {
  // act
  const args = marketArgs({ action: "marketplace noautoupdate", scope: "user", local: true });

  // assert
  assert.equal(args, "--scope user --local");
});

test("PBM-04: an update names the marketplace before its scope", () => {
  // act
  const args = marketArgs({ action: "marketplace update", marketplace: "tools", scope: "project" });

  // assert
  assert.equal(args, "tools --scope project");
});

test("an update of both scopes passes no arguments", () => {
  // act
  const args = marketArgs({ action: "marketplace update" });

  // assert
  assert.equal(args, "");
});
for (const marketplace of [
  "team tools",
  "my'tools",
  "tools@repo",
  'a"b',
  'a\'""b',
  "a --scope user",
]) {
  test("Update passes one argument for " + marketplace, () => {
    // act
    const args = marketArgs({ action: "marketplace update", marketplace, scope: "project" });

    // assert
    assert.deepStrictEqual(
      tokenizeArgs(args).map(({ value }) => value),
      [marketplace, "--scope", "project"],
    );
  });
}
