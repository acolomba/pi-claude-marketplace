import assert from "node:assert/strict";
import test from "node:test";

import { parsePluginSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import {
  findEarlierRelease,
  MAX_RELEASE_TRIES,
  offersEarlierReleases,
  searchesReleases,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/engine-release-search.ts";
import {
  EngineRangeError,
  PluginShapeError,
} from "../../../extensions/pi-claude-marketplace/shared/errors.ts";

const misfit = { range: ">=99", needsNewer: true };
const newest = new EngineRangeError("engines mismatch", {
  plugin: "tool",
  version: "2.0.0",
  misfit,
});

test("only the background load skips the search", () => {
  // arrange
  const origins = [{ kind: "load", background: true }, { kind: "load" }, { kind: "hook" }] as const;

  // act
  const allowed = origins.map((origin) => searchesReleases({ origin }));

  // assert
  assert.deepStrictEqual(allowed, [false, true, true]);
});

test("only unpinned git repositories outside the plugin directory offer earlier releases", () => {
  // arrange
  const source = parsePluginSource("./tool");
  const url = "https://example.com/tool.git";
  const repositories = [
    "org/tool",
    url,
    { source: "git-subdir", url, path: "tool" },
    "./local",
    "https://example.com/marketplace.json",
    { source: "url", url, ref: "main" },
    { source: "url", url, sha: "a".repeat(40) },
  ];

  // act
  const paths = repositories.map((marketplaceSource) =>
    offersEarlierReleases("tools", { source, marketplaceSource }),
  );
  const direct = repositories.map((raw) =>
    offersEarlierReleases("tools", { source: parsePluginSource(raw) }),
  );

  // assert
  assert.deepStrictEqual(paths, [true, true, true, false, false, false, false]);
  assert.deepStrictEqual(direct, paths);
  assert.equal(
    offersEarlierReleases("anthropic-plugin-directory", { source: parsePluginSource(url) }),
    false,
  );
});

test("the fifth stable tag can win even when the picker admits a prerelease", async () => {
  // arrange
  const versions = ["1.6.0-alpha", "1.5.0", "1.4.0", "1.3.0", "1.2.0", "1.1.0"];
  const bounds: (string | undefined)[] = [];
  const tried: string[] = [];
  const shape = new PluginShapeError({
    kind: "not-in-manifest",
    plugin: "tool",
    marketplace: "tools",
  });

  // act
  const result = await findEarlierRelease({
    newest,
    tries: MAX_RELEASE_TRIES,
    pick: (below) => {
      bounds.push(below);
      const version = versions.shift();
      assert.ok(version);
      return Promise.resolve({ oid: version, version });
    },
    take: ({ version }) => {
      tried.push(version);
      if (version === "1.5.0") {
        return Promise.reject(newest);
      }

      if (version === "1.4.0") {
        return Promise.reject(shape);
      }

      return Promise.resolve(version === "1.1.0" ? "copy" : undefined);
    },
  });

  // assert
  assert.deepStrictEqual(bounds, [
    "<2.0.0-0",
    "<1.6.0-0",
    "<1.5.0-0",
    "<1.4.0-0",
    "<1.3.0-0",
    "<1.2.0-0",
  ]);
  assert.deepStrictEqual(tried, ["1.5.0", "1.4.0", "1.3.0", "1.2.0", "1.1.0"]);
  assert.deepStrictEqual(result, {
    found: {
      pin: { oid: "1.1.0", version: "1.1.0" },
      value: "copy",
      passedOver: { version: "2.0.0", misfit },
    },
    triesLeft: 0,
  });
});

test("an unversioned offer allows the first tag without an upper bound", async () => {
  // arrange
  const offer = new EngineRangeError("engines mismatch", {
    plugin: "tool",
    version: undefined,
    misfit,
  });
  const pin = { oid: "first", version: "3.0.0" };

  // act
  const result = await findEarlierRelease({
    newest: offer,
    tries: 5,
    pick: (below) => Promise.resolve(below === undefined ? pin : undefined),
    take: () => Promise.resolve(true),
  });

  // assert
  assert.deepStrictEqual(result, {
    found: { pin, value: true, passedOver: { version: undefined, misfit } },
    triesLeft: 4,
  });
});

test("a repeated prerelease ends the search without a download", async () => {
  // arrange
  const bounds: (string | undefined)[] = [];

  // act
  const result = await findEarlierRelease({
    newest,
    tries: 5,
    pick: (below) => {
      bounds.push(below);
      assert.ok(bounds.length <= 2);
      return Promise.resolve({ oid: "same", version: "1.0.0-beta" });
    },
    take: () => assert.fail(),
  });

  // assert
  assert.deepStrictEqual(bounds, ["<2.0.0-0", "<1.0.0-0"]);
  assert.deepStrictEqual(result, { triesLeft: 5 });
});

test("an unavailable tag or a failed listing or download ends the search", async () => {
  // arrange
  const pin = { oid: "first", version: "1.0.0" };
  const failure = new Error("offline");
  const take = () => Promise.reject(failure);

  // act
  const results = await Promise.all([
    findEarlierRelease({ newest, tries: 5, pick: () => Promise.resolve(undefined), take }),
    findEarlierRelease({ newest, tries: 5, pick: () => Promise.reject(failure), take }),
    findEarlierRelease({ newest, tries: 5, pick: () => Promise.resolve(pin), take }),
    findEarlierRelease({
      newest,
      tries: 5,
      pick: () => Promise.resolve({ ...pin, version: "invalid" }),
      take,
    }),
    findEarlierRelease({
      newest,
      tries: 1,
      pick: () => Promise.resolve(pin),
      take: () => Promise.resolve(undefined),
    }),
  ]);

  // assert
  assert.deepStrictEqual(results, [
    { triesLeft: 5 },
    { triesLeft: 5 },
    { triesLeft: 4 },
    { triesLeft: 5 },
    { triesLeft: 0 },
  ]);
});
