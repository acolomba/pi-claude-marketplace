import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test } from "node:test";

import {
  ENTRY_FAULT,
  entryFaultOf,
  loadMarketplaceManifest,
  loadMarketplaceManifestDocument,
  type MarketplaceManifest,
} from "../../extensions/pi-claude-marketplace/domain/manifest.ts";
import { InvalidMarketplaceManifestError } from "../../extensions/pi-claude-marketplace/shared/errors.ts";

import type { TestContext } from "node:test";

const owner = { name: "Owner" };

void ({ name: "marketplace", owner, plugins: [] } satisfies MarketplaceManifest);
void ({
  name: "marketplace",
  owner,
  plugins: [],
  allowCrossMarketplaceDependenciesOn: ["tools"],
} satisfies MarketplaceManifest);
void ({
  name: "marketplace",
  plugins: [{ name: "plugin", source: "./plugin" }],
  owner: { name: "Owner" },
} satisfies MarketplaceManifest);
// @ts-expect-error A marketplace manifest requires its plugin array.
void ({ name: "marketplace", owner } satisfies MarketplaceManifest);
// @ts-expect-error A marketplace manifest requires an owner.
void ({ name: "marketplace", plugins: [] } satisfies MarketplaceManifest);
// @ts-expect-error Top-level strict has no declared meaning.
void ({ name: "marketplace", owner, plugins: [], strict: false } satisfies MarketplaceManifest);
void ({
  name: "marketplace",
  owner,
  plugins: [],
  // @ts-expect-error The dependency allowlist contains strings only.
  allowCrossMarketplaceDependenciesOn: [42],
} satisfies MarketplaceManifest);

/** The stub that the reader puts in the place of a refused entry. */
function refusedEntry(name: string, fault: string): Readonly<Record<string | symbol, unknown>> {
  return { name, source: { source: "unsupported" }, [ENTRY_FAULT]: fault };
}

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
    {
      name: "marketplace",
      owner: { name: "  ", email: "x", url: "x", extra: 42 },
      plugins: [],
      strict: "false",
      renames: "old",
    },
    {
      name: "marketplace",
      owner,
      plugins: [],
      renames: [],
      forceRemoveDeletedPlugins: false,
      metadata: { version: "1", description: "tools" },
      $schema: "x",
      version: "1",
      description: "text",
    },
    { name: "marketplace", owner, plugins: [], renames: 7 },
    {
      name: "marketplace",
      owner,
      plugins: [{ name: "new", source: "./new" }],
      renames: { old: "new" },
    },
    { name: "marketplace", owner, plugins: [] },
    { name: "marketplace", owner, plugins: [], allowCrossMarketplaceDependenciesOn: ["tools"] },
    { name: "marketplace", owner, plugins: [], allowCrossMarketplaceDependenciesOn: [] },
    {
      name: "marketplace",
      owner,
      plugins: [],
      allowCrossMarketplaceDependenciesOn: ["tools", "tools", "", "not a dependency name"],
    },
    {
      name: "marketplace",
      owner,
      plugins: [],
      allowCrossMarketplaceDependenciesOn: ["猫", "line\nfeed", "tab\t", "\u0000", "\u202e"],
    },
    {
      name: "marketplace",
      owner,
      plugins: [
        {
          name: "plugin",
          source: "./plugin",
          defaultEnabled: false,
          mcpServers: "./plugin.mcp.json",
        },
      ],
      strict: true,
      vendorField: { enabled: true },
    },
    { name: "marketplace", owner, plugins: [], strict: false },
    {
      name: "marketplace",
      owner,
      plugins: [
        { name: "plugin", source: "./plugin" },
        { name: "Plugin", source: "./plugin" },
      ],
    },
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
    [{ name: "tools", plugins: [] }, "<root>: must have required properties owner"],
    [{ name: "tools", plugins: [], owner: "x" }, "/owner: must be object"],
    [
      { name: "tools", plugins: [], owner: { name: "" } },
      "/owner/name: must not have fewer than 1 characters",
    ],
    [{ name: "tools", plugins: [], owner: { name: null } }, "/owner/name: must be string"],
    ...["email", "url"].map(
      (key) =>
        [
          { name: "tools", plugins: [], owner: { ...owner, [key]: 42 } },
          `/owner/${key}: must be string`,
        ] as const,
    ),
    ...["$schema", "description", "version"].flatMap((key) =>
      [null, 42].map(
        (value) =>
          [{ name: "tools", owner, plugins: [], [key]: value }, `/${key}: must be string`] as const,
      ),
    ),
    ...["x", []].map(
      (metadata) =>
        [{ name: "tools", owner, plugins: [], metadata }, "/metadata: must be object"] as const,
    ),
    ...["description", "version", "pluginRoot"].map(
      (key) =>
        [
          { name: "tools", owner, plugins: [], metadata: { [key]: 42 } },
          `/metadata/${key}: must be string`,
        ] as const,
    ),
    [
      { name: "tools", owner, plugins: [], forceRemoveDeletedPlugins: "true" },
      "/forceRemoveDeletedPlugins: must be boolean",
    ],
    [
      {
        name: "tools",
        owner,
        plugins: [
          { name: "lint", source: "./x" },
          null,
          { name: "lint", strict: 42, source: "./y" },
        ],
      },
      '/plugins/2/name: duplicate plugin name "lint"',
    ],
    [null, "<root>: must be object"],
    [[], "<root>: must be object"],
    [{ owner, plugins: [] }, "<root>: must have required properties name"],
    [{ name: "marketplace", owner }, "<root>: must have required properties plugins"],
    [{ name: 42, owner, plugins: [] }, "/name: must be string"],
    [{ name: "marketplace", owner, plugins: null }, "/plugins: must be array"],
    [{ name: "marketplace", owner, plugins: {} }, "/plugins: must be array"],
    [
      {
        name: "marketplace",
        owner,
        plugins: [
          { name: "lint", source: "./lint" },
          { name: "review", source: "./review" },
          { name: "lint", source: "./other", description: "Another linter" },
          { name: "review", source: "./review" },
        ],
      },
      '/plugins/2/name: duplicate plugin name "lint"',
    ],
    [
      {
        name: "marketplace",
        owner,
        plugins: [
          { name: "lint", source: "./lint" },
          { name: "lint", source: "./lint", dependencies: 42 },
        ],
      },
      '/plugins/1/name: duplicate plugin name "lint"',
    ],
    [{ name: "marketplace", plugins: [], owner: null }, "/owner: must be object"],
    [{ name: "marketplace", plugins: [], owner: {} }, "/owner: must have required properties name"],
    [{ name: "marketplace", plugins: [], owner: { name: 42 } }, "/owner/name: must be string"],
    [
      { name: "marketplace", owner, plugins: [], allowCrossMarketplaceDependenciesOn: "tools" },
      "/allowCrossMarketplaceDependenciesOn: must be array",
    ],
    [
      { name: "marketplace", owner, plugins: [], allowCrossMarketplaceDependenciesOn: null },
      "/allowCrossMarketplaceDependenciesOn: must be array",
    ],
    [
      { name: "marketplace", owner, plugins: [], allowCrossMarketplaceDependenciesOn: false },
      "/allowCrossMarketplaceDependenciesOn: must be array",
    ],
    [
      { name: "marketplace", owner, plugins: [], allowCrossMarketplaceDependenciesOn: 42 },
      "/allowCrossMarketplaceDependenciesOn: must be array",
    ],
    [
      { name: "marketplace", owner, plugins: [], allowCrossMarketplaceDependenciesOn: {} },
      "/allowCrossMarketplaceDependenciesOn: must be array",
    ],
    [
      {
        name: "marketplace",
        owner,
        plugins: [],
        allowCrossMarketplaceDependenciesOn: ["tools", 42],
      },
      "/allowCrossMarketplaceDependenciesOn/1: must be string",
    ],
    [
      {
        name: "marketplace",
        owner,
        plugins: [],
        allowCrossMarketplaceDependenciesOn: ["tools", null],
      },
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

describe("catalog entries", () => {
  for (const item of [
    "text",
    null,
    [],
    {},
    ...["", 42, " two", "two ", "two words", "a\tb", "a\nb", "a\u001b", "a\u202e"].map((name) => ({
      name,
      source: "./x",
    })),
  ]) {
    test("leaves out " + JSON.stringify(item) + " and keeps its neighbors in order", async (t) => {
      // arrange
      const first = { name: "first", source: "./one" };
      const last = { name: "last", source: "./two" };
      const manifestPath = await manifestFileWith(
        t,
        JSON.stringify({ name: "tools", owner, plugins: [first, item, last] }),
      );

      // act
      const document = await loadMarketplaceManifestDocument(manifestPath);

      // assert
      assert.strictEqual(document.leftOutEntries, 1);
      assert.deepStrictEqual(document.manifest.plugins, [first, last]);
    });
  }

  test("retains names that the catalog accepts even when an install can refuse them", async (t) => {
    // arrange
    const plugins = ["a/b", "..", ".hid", "a@b", "a\u00a0b", "a\u200bb", "__proto__"].map(
      (name) => ({ name, source: "./x" }),
    );
    const manifestPath = await manifestFileWith(
      t,
      JSON.stringify({ name: "tools", owner, plugins }),
    );

    // act
    const document = await loadMarketplaceManifestDocument(manifestPath);

    // assert
    assert.strictEqual(document.leftOutEntries, 0);
    assert.deepStrictEqual(document.manifest.plugins, plugins);
  });

  test("logs one count for ten thousand entries with the same unusable name", async (t) => {
    // arrange
    const previousDebug = process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
    t.after(() => {
      if (previousDebug === undefined) {
        delete process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
      } else {
        process.env.PI_CLAUDE_MARKETPLACE_DEBUG = previousDebug;
      }
    });
    process.env.PI_CLAUDE_MARKETPLACE_DEBUG = "1";
    const lines: string[] = [];
    t.mock.method(console, "error", (line: unknown) => {
      lines.push(String(line));
    });
    const plugins = Array.from({ length: 10000 }, () => ({ name: "two words", source: "./x" }));
    const manifestPath = await manifestFileWith(
      t,
      JSON.stringify({ name: "tools", owner, plugins }),
    );

    // act
    const document = await loadMarketplaceManifestDocument(manifestPath);

    // assert
    assert.strictEqual(document.leftOutEntries, 10000);
    assert.deepStrictEqual(document.manifest.plugins, []);
    assert.deepStrictEqual(lines, [
      "[plugins] Left out 10000 entries of a marketplace.json with no usable name.",
    ]);
  });
});

describe("metadata.pluginRoot", () => {
  for (const [pluginRoot, expected] of [
    ...["plugins", "./plugins", "./plugins/", "plugins//"].map((root) => [
      root,
      "./plugins/formatter",
    ]),
    ...[".", "./", "./."].map((root) => [root, "./formatter"]),
    ...["a/b", ".hid", "a..b", " plugins"].map((root) => [root, `./${root}/formatter`]),
    ["./a/b/", "./a/b/formatter"],
    ...[
      "",
      "/abs",
      "..",
      "../out",
      "a/..",
      "./../a",
      "a/./b",
      "a//b",
      "././a",
      "C:/x",
      "a:b",
      "a\\b",
    ].map((root) => [root, "formatter"]),
  ]) {
    test(`reads formatter under ${JSON.stringify(pluginRoot)} as ${expected}`, async (t) => {
      // arrange
      const raw = JSON.stringify({
        name: "tools",
        owner: { name: "Owner" },
        metadata: { pluginRoot },
        plugins: [{ name: "demo", source: "formatter" }],
      });
      const manifestPath = await manifestFileWith(t, raw);

      // act
      const manifest = await loadMarketplaceManifest(manifestPath);
      const document = await loadMarketplaceManifestDocument(manifestPath);

      // assert
      assert.deepStrictEqual(manifest.plugins, [{ name: "demo", source: expected }]);
      assert.strictEqual(document.comparisonJson, raw);
    });
  }

  test("leaves a bare source alone without metadata", async (t) => {
    // arrange
    const plugins = [{ name: "demo", source: "formatter" }];
    const manifestPath = await manifestFileWith(
      t,
      JSON.stringify({ name: "tools", owner, plugins }),
    );

    // act
    const manifest = await loadMarketplaceManifest(manifestPath);

    // assert
    assert.deepStrictEqual(manifest.plugins, plugins);
  });

  test("places only bare words under the root and keeps the same entries on a second read", async (t) => {
    // arrange
    const words = ["a.b", "1a", "node_modules"];
    const others = [
      "_a",
      ".hid",
      "a..b",
      "a/b",
      "a b",
      "é",
      "",
      "./x",
      ".",
      { source: "github", repo: "org/repo" },
    ];
    const plugins = [...words, ...others].map((source, index) => ({ name: `p${index}`, source }));
    const manifestPath = await manifestFileWith(
      t,
      JSON.stringify({
        name: "tools",
        owner: { name: "Owner" },
        metadata: { pluginRoot: "plugins" },
        plugins: [...plugins, { name: "missing" }],
      }),
    );

    // act
    const manifest = await loadMarketplaceManifest(manifestPath);
    const cached = await loadMarketplaceManifest(manifestPath);

    // assert
    assert.deepStrictEqual(
      manifest.plugins.slice(0, -1).map((entry) => entry.source),
      ["./plugins/a.b", "./plugins/1a", "./plugins/node_modules", ...others],
    );
    assert.deepStrictEqual(
      manifest.plugins.at(-1),
      refusedEntry("missing", "source: Invalid input"),
    );
    assert.strictEqual(cached.plugins[3], manifest.plugins[3]);
  });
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
    const manifestPath = await manifestFileWith(
      t,
      '{"name":"marketplace","owner":{"name":"Owner"},"plugins":[]}',
    );

    // act
    const marketplaceManifest = await loadMarketplaceManifest(manifestPath);

    // assert
    assert.deepStrictEqual(marketplaceManifest, { name: "marketplace", owner, plugins: [] });
  });

  test("isolates invalid dependency entries and preserves healthy marketplace siblings", async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(tmpdir(), "dependency-marketplace-"));
    t.after(() => rm(directory, { force: true, recursive: true }));
    const manifestPath = path.join(directory, "marketplace.json");
    const raw =
      '{"name":"marketplace","owner":{"name":"Owner"},"plugins":[{"name":"broken","source":"./broken","dependencies":["foo@~1.0.0"],"vendor":{"revision":1}},{"dependencies":[42],"vendor":"unnamed"},{"name":"healthy","source":"./healthy","dependencies":[{"name":"foo","version":"~1.0.0"}]}]}';
    await writeFile(manifestPath, raw);

    // act
    const manifest = await loadMarketplaceManifest(manifestPath);
    const document = await loadMarketplaceManifestDocument(manifestPath);
    const cachedDocument = await loadMarketplaceManifestDocument(manifestPath);
    const persisted = await readFile(manifestPath, "utf8");

    // assert
    assert.deepStrictEqual(manifest, {
      name: "marketplace",
      owner,
      plugins: [
        {
          ...refusedEntry("broken", "dependencies.0: Invalid input"),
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
    assert.strictEqual(document.leftOutEntries, 1);
    assert.strictEqual(document.manifest, manifest);
    assert.strictEqual(cachedDocument, document);
  });

  test("D-CPL5-08: puts a stub in the place of each entry with a wrong field and keeps its siblings", async (t) => {
    // arrange
    const raw =
      '{"name":"marketplace","owner":{"name":"Owner"},"plugins":[{"name":"flag","source":"./flag","strict":"yes","description":"kept out"},{"name":"no-source","version":"1.0.0"},{"source":"./unnamed","strict":"yes"},{"name":"healthy","source":"./healthy","vendor":5}]}';
    const manifestPath = await manifestFileWith(t, raw);

    // act
    const document = await loadMarketplaceManifestDocument(manifestPath);

    // assert
    assert.deepStrictEqual(document, {
      manifest: {
        name: "marketplace",
        owner,
        plugins: [
          refusedEntry("flag", "strict: must be boolean"),
          refusedEntry("no-source", "source: Invalid input"),
          { name: "healthy", source: "./healthy", vendor: 5 },
        ],
      },
      comparisonJson: raw,
      leftOutEntries: 1,
    });
  });

  test("D-CPL5-08: gives the fault of a refused entry, and none for a healthy one", async (t) => {
    // arrange
    const manifestPath = await manifestFileWith(
      t,
      '{"name":"marketplace","owner":{"name":"Owner"},"plugins":[{"name":"flag","source":"./flag","strict":"yes"},{"name":"healthy","source":"./healthy","entry fault":"strict: must be boolean"}]}',
    );

    // act
    const manifest = await loadMarketplaceManifest(manifestPath);

    // assert
    assert.deepStrictEqual(manifest.plugins.map(entryFaultOf), [
      "strict: must be boolean",
      undefined,
    ]);
  });

  test("retains changed comparison fields from an isolated dependency entry", async (t) => {
    // arrange
    const manifestPath = await manifestFileWith(
      t,
      '{"name":"marketplace","owner":{"name":"Owner"},"plugins":[{"name":"broken","source":"./broken","dependencies":["foo@~1.0.0"],"vendor":{"revision":1}}]}',
    );

    // act
    const initial = await loadMarketplaceManifestDocument(manifestPath);
    const refreshedText =
      '{ "name":"marketplace", "owner":{"name":"Owner"}, "plugins":[{"name":"broken","source":"./broken","dependencies":["foo@~1.0.0"],"vendor":{"revision":2}}] }\n';
    await writeFile(manifestPath, refreshedText, "utf8");
    const refreshed = await loadMarketplaceManifestDocument(manifestPath);
    const persisted = await readFile(manifestPath, "utf8");

    // assert
    assert.deepStrictEqual(refreshed.manifest, initial.manifest);
    assert.notStrictEqual(refreshed.comparisonJson, initial.comparisonJson);
    assert.strictEqual(
      refreshed.comparisonJson,
      '{"name":"marketplace","owner":{"name":"Owner"},"plugins":[{"name":"broken","source":"./broken","dependencies":["foo@~1.0.0"],"vendor":{"revision":2}}]}',
    );
    assert.strictEqual(persisted, refreshedText);
  });

  test("shares cached validation errors between both document views", async (t) => {
    // arrange
    const manifestPath = await manifestFileWith(
      t,
      '{"name":"marketplace","owner":{"name":"Owner"}}',
    );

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
    const manifestPath = await manifestFileWith(
      t,
      '{"name":"marketplace","owner":{"name":"Owner"}}',
    );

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

  test("reports a nested owner schema defect", async (t) => {
    // arrange
    const manifestPath = await manifestFileWith(
      t,
      '{"name":"marketplace","owner":{"name":5},"plugins":[]}',
    );

    // act & assert
    await assert.rejects(
      () => loadMarketplaceManifest(manifestPath),
      (error: unknown) => {
        assert.ok(error instanceof InvalidMarketplaceManifestError);
        assert.strictEqual(error.name, "InvalidMarketplaceManifestError");
        assert.strictEqual(
          error.message,
          "marketplace.json schema invalid: /owner/name: must be string",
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
