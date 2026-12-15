import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test } from "node:test";

import {
  loadMarketplaceManifest,
  loadMarketplaceManifestDocument,
  type MarketplaceManifest,
} from "../../extensions/pi-claude-marketplace/domain/manifest.ts";
import { InvalidMarketplaceManifestError } from "../../extensions/pi-claude-marketplace/shared/errors.ts";

import type { TestContext } from "node:test";

void ({ name: "marketplace", plugins: [] } satisfies MarketplaceManifest);
void ({
  name: "marketplace",
  plugins: [],
  allowCrossMarketplaceDependenciesOn: ["tools"],
} satisfies MarketplaceManifest);
void ({
  name: "marketplace",
  plugins: [{ name: "plugin", source: "./plugin" }],
  strict: false,
  owner: { name: "Owner" },
} satisfies MarketplaceManifest);
// @ts-expect-error A marketplace manifest requires its plugin array.
void ({ name: "marketplace" } satisfies MarketplaceManifest);
// @ts-expect-error The strict declaration is boolean when present.
void ({ name: "marketplace", plugins: [], strict: "false" } satisfies MarketplaceManifest);
void ({
  name: "marketplace",
  plugins: [],
  // @ts-expect-error The dependency allowlist contains strings only.
  allowCrossMarketplaceDependenciesOn: [42],
} satisfies MarketplaceManifest);

/**
 * MM-1: the compiled validator is module-private, so a schema case reaches it
 * the way production does -- by reading a manifest off disk. Each case owns the
 * directory it writes into and removes it, and a fresh directory per case also
 * keeps the D-01 per-path memo from serving one case's parse to another.
 */
async function manifestFileWith(t: TestContext, manifestBody: string): Promise<string> {
  const directory = await mkdtemp(path.join(tmpdir(), "marketplace-manifest-"));
  t.after(async () => {
    await rm(directory, { force: true, recursive: true });
  });
  const manifestPath = path.join(directory, "marketplace.json");
  await writeFile(manifestPath, manifestBody, "utf8");
  return manifestPath;
}

describe("marketplace manifest schema", () => {
  for (const marketplaceManifest of [
    { name: "marketplace", plugins: [] },
    { name: "marketplace", plugins: [], allowCrossMarketplaceDependenciesOn: ["tools"] },
    { name: "marketplace", plugins: [], allowCrossMarketplaceDependenciesOn: [] },
    {
      name: "marketplace",
      plugins: [],
      allowCrossMarketplaceDependenciesOn: ["tools", "tools", "", "not a dependency name"],
    },
    {
      name: "marketplace",
      plugins: [],
      allowCrossMarketplaceDependenciesOn: ["猫", "line\nfeed", "tab\t", "\u0000", "\u202e"],
    },
    {
      name: "marketplace",
      plugins: [
        {
          name: "plugin",
          source: "./plugin",
          defaultEnabled: false,
          mcpServers: "./plugin.mcp.json",
        },
      ],
      strict: true,
      owner: { name: "Owner" },
      vendorField: { enabled: true },
    },
    { name: "marketplace", plugins: [], strict: false },
  ]) {
    test(`accepts ${JSON.stringify(marketplaceManifest)}`, async (t) => {
      // arrange
      const manifestPath = await manifestFileWith(t, JSON.stringify(marketplaceManifest));

      // act
      const loadedMarketplaceManifest = await loadMarketplaceManifest(manifestPath);

      // assert
      assert.deepStrictEqual(loadedMarketplaceManifest, marketplaceManifest);
    });
  }

  // Each row pairs a rejected manifest with the exact defect the loader reports
  // for it, so a schema arm that stops firing is named rather than merely
  // counted.
  for (const [marketplaceManifest, schemaDefect] of [
    [null, "<root>: must be object"],
    [[], "<root>: must be object"],
    [{ plugins: [] }, "<root>: must have required properties name"],
    [{ name: "marketplace" }, "<root>: must have required properties plugins"],
    [{ name: 42, plugins: [] }, "/name: must be string"],
    [{ name: "marketplace", plugins: null }, "/plugins: must be array"],
    [{ name: "marketplace", plugins: {} }, "/plugins: must be array"],
    [{ name: "marketplace", plugins: [42] }, "/plugins/0: must be object"],
    [{ name: "marketplace", plugins: [null] }, "/plugins/0: must be object"],
    [
      { name: "marketplace", plugins: [{ name: "plugin" }] },
      "/plugins/0: must have required properties source",
    ],
    [{ name: "marketplace", plugins: [], strict: "false" }, "/strict: must be boolean"],
    [{ name: "marketplace", plugins: [], owner: null }, "/owner: must be object"],
    [{ name: "marketplace", plugins: [], owner: {} }, "/owner: must have required properties name"],
    [{ name: "marketplace", plugins: [], owner: { name: 42 } }, "/owner/name: must be string"],
    [
      { name: "marketplace", plugins: [], allowCrossMarketplaceDependenciesOn: "tools" },
      "/allowCrossMarketplaceDependenciesOn: must be array",
    ],
    [
      { name: "marketplace", plugins: [], allowCrossMarketplaceDependenciesOn: null },
      "/allowCrossMarketplaceDependenciesOn: must be array",
    ],
    [
      { name: "marketplace", plugins: [], allowCrossMarketplaceDependenciesOn: false },
      "/allowCrossMarketplaceDependenciesOn: must be array",
    ],
    [
      { name: "marketplace", plugins: [], allowCrossMarketplaceDependenciesOn: 42 },
      "/allowCrossMarketplaceDependenciesOn: must be array",
    ],
    [
      { name: "marketplace", plugins: [], allowCrossMarketplaceDependenciesOn: {} },
      "/allowCrossMarketplaceDependenciesOn: must be array",
    ],
    [
      { name: "marketplace", plugins: [], allowCrossMarketplaceDependenciesOn: ["tools", 42] },
      "/allowCrossMarketplaceDependenciesOn/1: must be string",
    ],
    [
      { name: "marketplace", plugins: [], allowCrossMarketplaceDependenciesOn: ["tools", null] },
      "/allowCrossMarketplaceDependenciesOn/1: must be string",
    ],
  ] as const) {
    test(`rejects ${JSON.stringify(marketplaceManifest)}`, async (t) => {
      // arrange
      const manifestPath = await manifestFileWith(t, JSON.stringify(marketplaceManifest));

      // act & assert
      await assert.rejects(
        () => loadMarketplaceManifest(manifestPath),
        (error: unknown) => {
          assert.ok(error instanceof InvalidMarketplaceManifestError);
          assert.strictEqual(error.message, `marketplace.json schema invalid: ${schemaDefect}`);
          return true;
        },
      );
    });
  }
});

describe("loadMarketplaceManifest", () => {
  test("preserves a complete raw manifest by reference with key order and unknown fields", async (t) => {
    // arrange
    const manifestPath = await manifestFileWith(
      t,
      '{"vendorRoot":{"enabled":true},"plugins":[{"vendorEntry":1,"source":"./broken","name":"broken","mcpServers":"./missing.mcp.json"},{"source":"./sibling","name":"sibling"}],"name":"marketplace","owner":{"name":"Owner"},"strict":false}',
    );

    // act
    const marketplaceManifest = await loadMarketplaceManifest(manifestPath);
    const cachedMarketplaceManifest = await loadMarketplaceManifest(manifestPath);

    // assert
    assert.deepStrictEqual(marketplaceManifest, {
      vendorRoot: { enabled: true },
      plugins: [
        {
          vendorEntry: 1,
          source: "./broken",
          name: "broken",
          mcpServers: "./missing.mcp.json",
        },
        { source: "./sibling", name: "sibling" },
      ],
      name: "marketplace",
      owner: { name: "Owner" },
      strict: false,
    });
    assert.deepStrictEqual(Object.keys(marketplaceManifest), [
      "vendorRoot",
      "plugins",
      "name",
      "owner",
      "strict",
    ]);
    assert.strictEqual(cachedMarketplaceManifest, marketplaceManifest);
  });

  test("returns the smallest valid manifest", async (t) => {
    // arrange
    const manifestPath = await manifestFileWith(t, '{"name":"marketplace","plugins":[]}');

    // act
    const marketplaceManifest = await loadMarketplaceManifest(manifestPath);

    // assert
    assert.deepStrictEqual(marketplaceManifest, { name: "marketplace", plugins: [] });
  });

  test("isolates invalid dependency entries and preserves healthy marketplace siblings", async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(tmpdir(), "dependency-marketplace-"));
    t.after(() => rm(directory, { force: true, recursive: true }));
    const manifestPath = path.join(directory, "marketplace.json");
    const raw =
      '{"name":"marketplace","plugins":[{"name":"broken","source":"./broken","dependencies":["foo@~1.0.0"],"vendor":{"revision":1}},{"dependencies":[42],"vendor":"unnamed"},{"name":"healthy","source":"./healthy","dependencies":[{"name":"foo","version":"~1.0.0"}]}]}';
    await writeFile(manifestPath, raw);

    // act
    const manifest = await loadMarketplaceManifest(manifestPath);
    const document = await loadMarketplaceManifestDocument(manifestPath);
    const cachedDocument = await loadMarketplaceManifestDocument(manifestPath);
    const persisted = await readFile(manifestPath, "utf8");

    // assert
    assert.deepStrictEqual(manifest, {
      name: "marketplace",
      plugins: [
        {
          name: "broken",
          source: { source: "unsupported" },
          dependencies: ["foo@~1.0.0"],
        },
        {
          name: "healthy",
          source: "./healthy",
          dependencies: [{ name: "foo", version: "~1.0.0" }],
        },
      ],
    });
    assert.strictEqual(persisted, raw);
    assert.strictEqual(document.comparisonJson, raw);
    assert.strictEqual(document.manifest, manifest);
    assert.strictEqual(cachedDocument, document);
  });

  for (const displayName of [42, null]) {
    test(`SMF-01: isolates an entry whose display name is ${JSON.stringify(displayName)} as an unsupported stub`, async (t) => {
      // arrange
      const manifestPath = await manifestFileWith(
        t,
        JSON.stringify({
          name: "marketplace",
          plugins: [{ name: "bad", source: "./bad", version: "1.0.0", displayName }],
        }),
      );

      // act
      const marketplaceManifest = await loadMarketplaceManifest(manifestPath);

      // assert
      assert.deepStrictEqual(marketplaceManifest, {
        name: "marketplace",
        plugins: [{ name: "bad", source: { source: "unsupported" } }],
      });
    });
  }

  test("SMF-01: drops an entry with no name whose display name is not text", async (t) => {
    // arrange
    const manifestPath = await manifestFileWith(
      t,
      '{"name":"marketplace","plugins":[{"source":"./bad","displayName":42}]}',
    );

    // act
    const marketplaceManifest = await loadMarketplaceManifest(manifestPath);

    // assert
    assert.deepStrictEqual(marketplaceManifest, { name: "marketplace", plugins: [] });
  });

  test("SMF-01: keeps a good entry beside one whose display name is not text, whose stub drops its valid dependencies", async (t) => {
    // arrange
    const manifestPath = await manifestFileWith(
      t,
      '{"name":"marketplace","plugins":[{"name":"good","source":"./good","displayName":"Good"},{"name":"bad","source":"./bad","displayName":42,"dependencies":["foo"]}]}',
    );

    // act
    const marketplaceManifest = await loadMarketplaceManifest(manifestPath);

    // assert
    assert.deepStrictEqual(marketplaceManifest, {
      name: "marketplace",
      plugins: [
        { name: "good", source: "./good", displayName: "Good" },
        { name: "bad", source: { source: "unsupported" } },
      ],
    });
  });

  test("keeps the invalid dependencies on the stub of an entry whose display name is not text either", async (t) => {
    // arrange
    const manifestPath = await manifestFileWith(
      t,
      '{"name":"marketplace","plugins":[{"name":"bad","source":"./bad","displayName":42,"dependencies":["foo@~1.0.0"]}]}',
    );

    // act
    const marketplaceManifest = await loadMarketplaceManifest(manifestPath);

    // assert
    assert.deepStrictEqual(marketplaceManifest, {
      name: "marketplace",
      plugins: [{ name: "bad", source: { source: "unsupported" }, dependencies: ["foo@~1.0.0"] }],
    });
  });

  test("retains changed comparison fields from an isolated dependency entry", async (t) => {
    // arrange
    const manifestPath = await manifestFileWith(
      t,
      '{"name":"marketplace","plugins":[{"name":"broken","source":"./broken","dependencies":["foo@~1.0.0"],"vendor":{"revision":1}}]}',
    );

    // act
    const initial = await loadMarketplaceManifestDocument(manifestPath);
    const refreshedText =
      '{ "name":"marketplace", "plugins":[{"name":"broken","source":"./broken","dependencies":["foo@~1.0.0"],"vendor":{"revision":2}}] }\n';
    await writeFile(manifestPath, refreshedText, "utf8");
    const refreshed = await loadMarketplaceManifestDocument(manifestPath);
    const persisted = await readFile(manifestPath, "utf8");

    // assert
    assert.deepStrictEqual(refreshed.manifest, initial.manifest);
    assert.notStrictEqual(refreshed.comparisonJson, initial.comparisonJson);
    assert.strictEqual(
      refreshed.comparisonJson,
      '{"name":"marketplace","plugins":[{"name":"broken","source":"./broken","dependencies":["foo@~1.0.0"],"vendor":{"revision":2}}]}',
    );
    assert.strictEqual(persisted, refreshedText);
  });

  test("shares cached validation errors between both document views", async (t) => {
    // arrange
    const manifestPath = await manifestFileWith(t, '{"name":"marketplace"}');

    // act
    const resolverError = await loadMarketplaceManifest(manifestPath).catch(
      (error: unknown) => error,
    );
    const documentError = await loadMarketplaceManifestDocument(manifestPath).catch(
      (error: unknown) => error,
    );

    // assert
    assert.ok(resolverError instanceof InvalidMarketplaceManifestError);
    assert.strictEqual(
      resolverError.message,
      "marketplace.json schema invalid: <root>: must have required properties plugins",
    );
    assert.strictEqual(documentError, resolverError);
  });

  test("preserves a SyntaxError cause for malformed JSON", async (t) => {
    // arrange
    const manifestPath = await manifestFileWith(t, "{");
    const syntaxErrorMessage =
      "Expected property name or '}' in JSON at position 1 (line 1 column 2)";

    // act & assert
    await assert.rejects(
      () => loadMarketplaceManifest(manifestPath),
      (error: unknown) => {
        assert.ok(error instanceof InvalidMarketplaceManifestError);
        assert.strictEqual(error.name, "InvalidMarketplaceManifestError");
        assert.strictEqual(
          error.message,
          `marketplace.json is not valid JSON: SyntaxError: ${syntaxErrorMessage}`,
        );
        assert.ok(error.cause instanceof SyntaxError);
        assert.strictEqual(error.cause.name, "SyntaxError");
        assert.strictEqual(error.cause.message, syntaxErrorMessage);
        return true;
      },
    );
  });

  test("reports a root marketplace schema defect", async (t) => {
    // arrange
    const manifestPath = await manifestFileWith(t, '{"name":"marketplace"}');

    // act & assert
    await assert.rejects(
      () => loadMarketplaceManifest(manifestPath),
      (error: unknown) => {
        assert.ok(error instanceof InvalidMarketplaceManifestError);
        assert.strictEqual(error.name, "InvalidMarketplaceManifestError");
        assert.strictEqual(
          error.message,
          "marketplace.json schema invalid: <root>: must have required properties plugins",
        );
        assert.strictEqual(error.cause, undefined);
        return true;
      },
    );
  });

  test("reports a nested plugin schema defect", async (t) => {
    // arrange
    const manifestPath = await manifestFileWith(
      t,
      '{"name":"marketplace","plugins":[{"name":"plugin","source":"./plugin","defaultEnabled":"false"}]}',
    );

    // act & assert
    await assert.rejects(
      () => loadMarketplaceManifest(manifestPath),
      (error: unknown) => {
        assert.ok(error instanceof InvalidMarketplaceManifestError);
        assert.strictEqual(error.name, "InvalidMarketplaceManifestError");
        assert.strictEqual(
          error.message,
          "marketplace.json schema invalid: /plugins/0/defaultEnabled: must be boolean",
        );
        assert.strictEqual(error.cause, undefined);
        return true;
      },
    );
  });

  test("preserves filesystem error fields for a missing file", async (t) => {
    // arrange
    const manifestPath = path.join(path.dirname(await manifestFileWith(t, "{}")), "missing.json");

    // act & assert
    await assert.rejects(
      () => loadMarketplaceManifest(manifestPath),
      (error: unknown) => {
        assert.ok(error instanceof Error);
        const fileError = error as NodeJS.ErrnoException;
        assert.strictEqual(fileError.code, "ENOENT");
        assert.strictEqual(fileError.syscall, "open");
        assert.strictEqual(fileError.path, manifestPath);
        return true;
      },
    );
  });
});
