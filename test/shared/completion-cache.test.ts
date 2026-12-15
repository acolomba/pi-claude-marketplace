import assert from "node:assert/strict";
import {
  chmod,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  symlink,
  unlink,
  utimes,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";

import {
  createCompletionCache,
  ManifestSoftFailError,
} from "../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";

import type {
  CompletionCache,
  GetPluginIndexOptions,
  PluginFact,
  PluginFactsRequest,
  PluginIndexRow,
} from "../../extensions/pi-claude-marketplace/shared/completion-cache.ts";

type IsExact<Actual, Expected> = [Actual] extends [Expected]
  ? [Expected] extends [Actual]
    ? true
    : false
  : false;

// Public rows remain closed even if a future change widens status to string.
void (true satisfies IsExact<
  PluginIndexRow["status"],
  | "installed"
  | "upgradable"
  | "partially-installed"
  | "partially-installed-upgradable"
  | "partially-upgradable"
  | "available"
  | "partially-available"
  | "unavailable"
  | "remote"
>);

test("hydrates every supported plugin status and retains exact cache bytes", async (t) => {
  // arrange
  const directory = await mkdtemp(path.join(os.tmpdir(), "completion-all-statuses-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const cachePath = path.join(directory, "plugin-index.json");
  const bytes =
    '{"schemaVersion": 8, "lastRefreshedAt": "2026-08-29T12:00:00.000Z", "manifestRef": "main", "plugins": [{"name": "row-1", "status": "installed", "version": "1.0"}, {"name": "row-2", "status": "upgradable", "version": "1.0"}, {"name": "row-3", "status": "partially-installed", "version": "1.0"}, {"name": "row-4", "status": "partially-installed-upgradable", "version": "1.0"}, {"name": "row-5", "status": "partially-upgradable", "version": "1.0"}, {"name": "row-6", "status": "available", "version": "1.0"}, {"name": "row-7", "status": "partially-available", "version": "1.0"}, {"name": "row-8", "status": "unavailable", "version": "1.0"}, {"name": "row-9", "status": "remote", "version": "1.0"}]}';
  await writeFile(cachePath, bytes);
  const cache = createCompletionCache();

  // act
  const rows = await cache.getPluginIndex(
    cachePath,
    "user",
    "catalog",
    () => Promise.reject(new Error("valid status rebuilt")),
    { now: () => Date.parse("2026-08-29T12:00:00.000Z") },
  );

  // assert
  assert.deepStrictEqual(rows, [
    { name: "row-1", status: "installed", version: "1.0" },
    { name: "row-2", status: "upgradable", version: "1.0" },
    { name: "row-3", status: "partially-installed", version: "1.0" },
    { name: "row-4", status: "partially-installed-upgradable", version: "1.0" },
    { name: "row-5", status: "partially-upgradable", version: "1.0" },
    { name: "row-6", status: "available", version: "1.0" },
    { name: "row-7", status: "partially-available", version: "1.0" },
    { name: "row-8", status: "unavailable", version: "1.0" },
    { name: "row-9", status: "remote", version: "1.0" },
  ]);
  assert.strictEqual(await readFile(cachePath, "utf8"), bytes);
});

for (const { name, bytes } of [
  {
    name: "missing schemaVersion",
    bytes:
      '{"lastRefreshedAt": "2026-08-29T12:00:00.000Z", "manifestRef": "main", "plugins": [{"name": "valid", "status": "installed", "version": "1"}], "_loadError": "error"}',
  },
  {
    name: "missing lastRefreshedAt",
    bytes:
      '{"schemaVersion": 8, "manifestRef": "main", "plugins": [{"name": "valid", "status": "installed", "version": "1"}], "_loadError": "error"}',
  },
  {
    name: "missing plugins",
    bytes:
      '{"schemaVersion": 8, "lastRefreshedAt": "2026-08-29T12:00:00.000Z", "manifestRef": "main", "_loadError": "error"}',
  },
  {
    name: "invalid lastRefreshedAt",
    bytes:
      '{"schemaVersion": 8, "lastRefreshedAt": 5, "manifestRef": "main", "plugins": [{"name": "valid", "status": "installed", "version": "1"}], "_loadError": "error"}',
  },
  {
    name: "invalid manifestRef",
    bytes:
      '{"schemaVersion": 8, "lastRefreshedAt": "2026-08-29T12:00:00.000Z", "manifestRef": 5, "plugins": [{"name": "valid", "status": "installed", "version": "1"}], "_loadError": "error"}',
  },
  {
    name: "invalid _loadError",
    bytes:
      '{"schemaVersion": 8, "lastRefreshedAt": "2026-08-29T12:00:00.000Z", "manifestRef": "main", "plugins": [{"name": "valid", "status": "installed", "version": "1"}], "_loadError": 5}',
  },
  {
    name: "invalid plugins",
    bytes:
      '{"schemaVersion": 8, "lastRefreshedAt": "2026-08-29T12:00:00.000Z", "manifestRef": "main", "plugins": {}, "_loadError": "error"}',
  },
  {
    name: "missing row name",
    bytes:
      '{"schemaVersion": 8, "lastRefreshedAt": "2026-08-29T12:00:00.000Z", "manifestRef": "main", "plugins": [{"status": "installed", "version": "1"}], "_loadError": "error"}',
  },
  {
    name: "missing row status",
    bytes:
      '{"schemaVersion": 8, "lastRefreshedAt": "2026-08-29T12:00:00.000Z", "manifestRef": "main", "plugins": [{"name": "valid", "version": "1"}], "_loadError": "error"}',
  },
  {
    name: "invalid row name",
    bytes:
      '{"schemaVersion": 8, "lastRefreshedAt": "2026-08-29T12:00:00.000Z", "manifestRef": "main", "plugins": [{"name": 7, "status": "installed", "version": "1"}], "_loadError": "error"}',
  },
  {
    name: "invalid row version",
    bytes:
      '{"schemaVersion": 8, "lastRefreshedAt": "2026-08-29T12:00:00.000Z", "manifestRef": "main", "plugins": [{"name": "valid", "status": "installed", "version": 7}], "_loadError": "error"}',
  },
]) {
  test(`rebuilds a cache with ${name} into complete current bytes`, async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(os.tmpdir(), "completion-invalid-fields-"));
    t.after(() => rm(directory, { recursive: true, force: true }));
    const cachePath = path.join(directory, "plugin-index.json");
    await writeFile(cachePath, bytes);
    const cache = createCompletionCache();
    const clock = Date.parse("2026-08-29T12:00:00.000Z");
    t.mock.timers.enable({ apis: ["Date"], now: clock });

    // act
    const rows = await cache.getPluginIndex(
      cachePath,
      "user",
      "catalog",
      () => Promise.resolve([{ name: "rebuilt", status: "available" }]),
      { now: () => clock },
    );

    // assert
    assert.deepStrictEqual(rows, [{ name: "rebuilt", status: "available" }]);
    assert.strictEqual(
      await readFile(cachePath, "utf8"),
      `{
  "schemaVersion": 8,
  "lastRefreshedAt": "2026-08-29T12:00:00.000Z",
  "plugins": [
    {
      "name": "rebuilt",
      "status": "available"
    }
  ]
}
`,
    );
  });
}

test("omits the unused marketplace-name reader from the public module", async () => {
  // arrange
  const readerExportName = "getMarketplaceNames";

  // act
  const completionCache =
    await import("../../extensions/pi-claude-marketplace/shared/completion-cache.ts");

  // assert
  assert.strictEqual(readerExportName in completionCache, false);
});

describe("ManifestSoftFailError", () => {
  test("retains the manifest failure as a structured cause", () => {
    // arrange
    const cause = new Error("manifest unavailable");

    // act
    const error = new ManifestSoftFailError(cause);

    // assert
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(
      { name: error.name, message: error.message, cause: error.cause },
      {
        name: "ManifestSoftFailError",
        message: "Manifest load failure: manifest unavailable",
        cause,
      },
    );
  });
});

describe("getPluginIndex", () => {
  test("reuses fresh plugin-index memory inside one cache instance", async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(os.tmpdir(), "completion-plugin-instance-reuse-"));
    const cachePath = path.join(directory, "plugin-index.json");
    const expectedRows = [{ name: "memory-row", status: "installed" }] satisfies PluginIndexRow[];
    const rebuild = t.mock.fn(() => Promise.resolve(expectedRows));
    const cache = createCompletionCache();
    t.after(() => rm(directory, { recursive: true, force: true }));
    await cache.getPluginIndex(cachePath, "user", "instance-reuse", rebuild);
    await rm(cachePath);

    // act
    const rows = await cache.getPluginIndex(cachePath, "user", "instance-reuse", rebuild);

    // assert
    assert.deepStrictEqual(rows, expectedRows);
    assert.strictEqual(rebuild.mock.callCount(), 1);
  });

  test("keeps plugin-index memory private to each cache instance", async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(os.tmpdir(), "completion-plugin-instance-private-"));
    const cachePath = path.join(directory, "plugin-index.json");
    const firstRows = [{ name: "first-row", status: "installed" }] satisfies PluginIndexRow[];
    const secondRows = [{ name: "second-row", status: "available" }] satisfies PluginIndexRow[];
    const firstCache = createCompletionCache();
    const secondCache = createCompletionCache();
    t.after(() => rm(directory, { recursive: true, force: true }));
    await firstCache.getPluginIndex(cachePath, "project", "instance-private", () =>
      Promise.resolve(firstRows),
    );
    await rm(cachePath);

    // act
    const rows = await secondCache.getPluginIndex(cachePath, "project", "instance-private", () =>
      Promise.resolve(secondRows),
    );

    // assert
    assert.deepStrictEqual(rows, secondRows);
  });

  test("rebuilds a cold plugin index and preserves returned row order", async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(os.tmpdir(), "completion-plugin-cold-"));
    const cachePath = path.join(directory, "nested", "plugin-index.json");
    const scope = "user";
    const marketplace = "cold-index";
    const cache = createCompletionCache();
    const expectedRows = [
      { name: "alpha", status: "installed", version: "1.0.0" },
      { name: "beta", status: "available" },
    ] satisfies PluginIndexRow[];
    t.after(async () => {
      cache.invalidateMarketplaceCache(scope, marketplace);
      await rm(directory, { recursive: true, force: true });
    });

    // act
    const rows = await cache.getPluginIndex(cachePath, scope, marketplace, () =>
      Promise.resolve(expectedRows),
    );
    const persisted = JSON.parse(await readFile(cachePath, "utf8")) as Record<string, unknown>;

    // assert
    assert.deepStrictEqual(rows, expectedRows);
    assert.deepStrictEqual(
      {
        schemaVersion: persisted.schemaVersion,
        plugins: persisted.plugins,
      },
      {
        schemaVersion: 8,
        plugins: [
          { name: "alpha", status: "installed", version: "1.0.0" },
          { name: "beta", status: "available" },
        ],
      },
    );
    assert.match(
      String(persisted.lastRefreshedAt),
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/,
    );
  });

  test("logs a non-ENOENT plugin-index read failure and falls through to rebuild", async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(os.tmpdir(), "completion-plugin-read-error-"));
    const cachePath = path.join(directory, "plugin-index.json");
    const scope = "user";
    const marketplace = "unreadable-index";
    const cache = createCompletionCache();
    const previousDebug = process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
    t.after(() => {
      if (previousDebug === undefined) {
        delete process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
      } else {
        process.env.PI_CLAUDE_MARKETPLACE_DEBUG = previousDebug;
      }
    });
    process.env.PI_CLAUDE_MARKETPLACE_DEBUG = "1";
    const diagnostics: string[] = [];
    t.mock.method(console, "error", (...parts: unknown[]) => {
      diagnostics.push(parts.map(String).join(" "));
    });
    const expectedRows = [{ name: "rebuilt-row", status: "installed" }] satisfies PluginIndexRow[];
    await writeFile(cachePath, "unreadable");
    await chmod(cachePath, 0o000);
    t.after(async () => {
      await chmod(cachePath, 0o600).catch(() => undefined);
      cache.invalidateMarketplaceCache(scope, marketplace);
      await rm(directory, { recursive: true, force: true });
    });

    // act
    const rows = await cache.getPluginIndex(cachePath, scope, marketplace, () =>
      Promise.resolve(expectedRows),
    );

    // assert
    assert.deepStrictEqual(rows, expectedRows);
    assert.strictEqual(diagnostics.length, 1);
    assert.match(diagnostics[0] ?? "", /plugin-index cache read failed for/);
    assert.match(diagnostics[0] ?? "", /EACCES/);
  });

  test("serves a warm plugin index within the injected TTL", async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(os.tmpdir(), "completion-plugin-warm-"));
    const cachePath = path.join(directory, "plugin-index.json");
    const scope = "project";
    const marketplace = "warm-index";
    const cache = createCompletionCache();
    let clock = 1_000_000;
    const options = { now: () => clock } satisfies GetPluginIndexOptions;
    const expectedRows = [{ name: "memory-row", status: "remote" }] satisfies PluginIndexRow[];
    t.after(async () => {
      cache.invalidateMarketplaceCache(scope, marketplace);
      await rm(directory, { recursive: true, force: true });
    });
    await cache.getPluginIndex(
      cachePath,
      scope,
      marketplace,
      () => Promise.resolve(expectedRows),
      options,
    );
    await rm(cachePath);
    clock += 599_999;

    // act
    const rows = await cache.getPluginIndex(
      cachePath,
      scope,
      marketplace,
      () => Promise.reject(new Error("warm plugin cache rebuilt")),
      options,
    );

    // assert
    assert.deepStrictEqual(rows, expectedRows);
  });

  test("hydrates a valid plugin index from disk without rebuilding", async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(os.tmpdir(), "completion-plugin-disk-"));
    const cachePath = path.join(directory, "plugin-index.json");
    const scope = "user";
    const marketplace = "disk-index";
    const cache = createCompletionCache();
    const clock = Date.parse("2026-08-29T12:00:00.000Z");
    const expectedRows = [
      { name: "disk-row", status: "upgradable", version: "2.0.0" },
    ] satisfies PluginIndexRow[];
    t.after(async () => {
      cache.invalidateMarketplaceCache(scope, marketplace);
      await rm(directory, { recursive: true, force: true });
    });
    await writeFile(
      cachePath,
      '{"schemaVersion":8,"lastRefreshedAt":"2026-08-29T12:00:00.000Z","manifestRef":"main","plugins":[{"name":"disk-row","status":"upgradable","version":"2.0.0"}]}',
      "utf8",
    );

    // act
    const rows = await cache.getPluginIndex(
      cachePath,
      scope,
      marketplace,
      () => Promise.reject(new Error("valid plugin disk cache rebuilt")),
      { now: () => clock },
    );

    // assert
    assert.deepStrictEqual(rows, expectedRows);
  });

  test("persists a soft manifest failure and rehydrates the poison", async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(os.tmpdir(), "completion-plugin-poison-"));
    const cachePath = path.join(directory, "plugin-index.json");
    const scope = "project";
    const marketplace = "poison-index";
    const cache = createCompletionCache();
    t.after(async () => {
      cache.invalidateMarketplaceCache(scope, marketplace);
      await rm(directory, { recursive: true, force: true });
    });

    // act
    const firstRows = await cache.getPluginIndex(cachePath, scope, marketplace, () =>
      Promise.reject(new ManifestSoftFailError(new Error("manifest missing"))),
    );
    const persisted = JSON.parse(await readFile(cachePath, "utf8")) as Record<string, unknown>;
    cache.invalidateMarketplaceCache(scope, marketplace);
    const secondRows = await cache.getPluginIndex(cachePath, scope, marketplace, () =>
      Promise.reject(new Error("persisted poison rebuilt")),
    );

    // assert
    assert.deepStrictEqual(firstRows, []);
    assert.deepStrictEqual(secondRows, []);
    assert.deepStrictEqual(
      {
        schemaVersion: persisted.schemaVersion,
        plugins: persisted.plugins,
        loadError: persisted._loadError,
      },
      {
        schemaVersion: 8,
        plugins: [],
        loadError: "manifest missing",
      },
    );
  });

  test("propagates an unexpected plugin rebuild error by identity", async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(os.tmpdir(), "completion-plugin-error-"));
    const cachePath = path.join(directory, "plugin-index.json");
    const scope = "user";
    const marketplace = "unexpected-error-index";
    const cache = createCompletionCache();
    const rebuildError = new Error("state document corrupt");
    t.after(async () => {
      cache.invalidateMarketplaceCache(scope, marketplace);
      await rm(directory, { recursive: true, force: true });
    });

    // act & assert
    await assert.rejects(
      () => cache.getPluginIndex(cachePath, scope, marketplace, () => Promise.reject(rebuildError)),
      (error: unknown) => error === rebuildError,
    );
  });

  for (const { schemaVersion } of [{ schemaVersion: 7 }, { schemaVersion: 9 }]) {
    test(`D-PG10-24: rejects adjacent plugin schema version ${schemaVersion}`, async (t) => {
      // arrange
      const directory = await mkdtemp(path.join(os.tmpdir(), "completion-plugin-schema-"));
      const cachePath = path.join(directory, "plugin-index.json");
      const scope = "project";
      const marketplace = `schema-${schemaVersion}-index`;
      const cache = createCompletionCache();
      const clock = Date.parse("2026-08-29T12:00:00.000Z");
      const expectedRows = [
        { name: "rebuilt-row", status: "partially-installed" },
      ] satisfies PluginIndexRow[];
      t.after(async () => {
        cache.invalidateMarketplaceCache(scope, marketplace);
        await rm(directory, { recursive: true, force: true });
      });
      await writeFile(
        cachePath,
        `{"schemaVersion":${schemaVersion},"lastRefreshedAt":"2026-08-29T12:00:00.000Z","plugins":[{"name":"stale-row","status":"installed"}]}`,
        "utf8",
      );

      // act
      const rows = await cache.getPluginIndex(
        cachePath,
        scope,
        marketplace,
        () => Promise.resolve(expectedRows),
        { now: () => clock },
      );
      const persisted = JSON.parse(await readFile(cachePath, "utf8")) as {
        schemaVersion: number;
        plugins: unknown[];
      };

      // assert
      assert.deepStrictEqual(rows, expectedRows);
      assert.deepStrictEqual(
        { schemaVersion: persisted.schemaVersion, plugins: persisted.plugins },
        {
          schemaVersion: 8,
          plugins: [{ name: "rebuilt-row", status: "partially-installed" }],
        },
      );
    });
  }

  for (const { name, bytes } of [
    { name: "JSON-invalid plugin cache", bytes: "{invalid" },
    {
      name: "malformed plugin cache",
      bytes:
        '{"schemaVersion":8,"lastRefreshedAt":"2026-08-29T12:00:00.000Z","plugins":[{"name":"bad-row","status":"unknown"}]}',
    },
  ]) {
    test(`rebuilds a ${name}`, async (t) => {
      // arrange
      const directory = await mkdtemp(path.join(os.tmpdir(), "completion-plugin-malformed-"));
      const cachePath = path.join(directory, "plugin-index.json");
      const scope = "user";
      const marketplace = `${name.replaceAll(" ", "-")}-index`;
      const cache = createCompletionCache();
      const clock = Date.parse("2026-08-29T12:00:00.000Z");
      const expectedRows = [{ name: "valid-row", status: "available" }] satisfies PluginIndexRow[];
      t.after(async () => {
        cache.invalidateMarketplaceCache(scope, marketplace);
        await rm(directory, { recursive: true, force: true });
      });
      await writeFile(cachePath, bytes, "utf8");

      // act
      const rows = await cache.getPluginIndex(
        cachePath,
        scope,
        marketplace,
        () => Promise.resolve(expectedRows),
        { now: () => clock },
      );

      // assert
      assert.deepStrictEqual(rows, expectedRows);
      assert.deepStrictEqual(
        (JSON.parse(await readFile(cachePath, "utf8")) as { plugins: unknown[] }).plugins,
        [{ name: "valid-row", status: "available" }],
      );
    });
  }

  for (const { name, bytes, expectedRows } of [
    {
      name: "empty plugin cache",
      bytes: '{"schemaVersion":8,"lastRefreshedAt":"2026-08-29T12:00:00.000Z","plugins":[]}',
      expectedRows: [] satisfies PluginIndexRow[],
    },
    {
      name: "single-row plugin cache",
      bytes:
        '{"schemaVersion":8,"lastRefreshedAt":"2026-08-29T12:00:00.000Z","plugins":[{"name":"only-row","status":"partially-available"}]}',
      expectedRows: [
        { name: "only-row", status: "partially-available" },
      ] satisfies PluginIndexRow[],
    },
  ]) {
    test(`accepts a ${name}`, async (t) => {
      // arrange
      const directory = await mkdtemp(path.join(os.tmpdir(), "completion-plugin-cardinality-"));
      const cachePath = path.join(directory, "plugin-index.json");
      const scope = "project";
      const marketplace = `${name.replaceAll(" ", "-")}-index`;
      const cache = createCompletionCache();
      const clock = Date.parse("2026-08-29T12:00:00.000Z");
      t.after(async () => {
        cache.invalidateMarketplaceCache(scope, marketplace);
        await rm(directory, { recursive: true, force: true });
      });
      await writeFile(cachePath, bytes, "utf8");

      // act
      const rows = await cache.getPluginIndex(
        cachePath,
        scope,
        marketplace,
        () => Promise.reject(new Error("valid cardinality rebuilt")),
        { now: () => clock },
      );

      // assert
      assert.deepStrictEqual(rows, expectedRows);
    });
  }

  for (const { name, elapsed, expectedRows } of [
    {
      name: "one millisecond before the TTL",
      elapsed: 599_999,
      expectedRows: [{ name: "cached-row", status: "installed" }] satisfies PluginIndexRow[],
    },
    {
      name: "exactly at the TTL",
      elapsed: 600_000,
      expectedRows: [{ name: "cached-row", status: "installed" }] satisfies PluginIndexRow[],
    },
    {
      name: "one millisecond beyond the TTL",
      elapsed: 600_001,
      expectedRows: [{ name: "rebuilt-row", status: "available" }] satisfies PluginIndexRow[],
    },
  ]) {
    test(`uses the memory cache ${name}`, async (t) => {
      // arrange
      const directory = await mkdtemp(path.join(os.tmpdir(), "completion-plugin-memory-ttl-"));
      const cachePath = path.join(directory, "plugin-index.json");
      const scope = "user";
      const marketplace = `${elapsed}-memory-ttl-index`;
      const cache = createCompletionCache();
      let clock = 10_000_000;
      const options = { now: () => clock } satisfies GetPluginIndexOptions;
      const cachedRows = [{ name: "cached-row", status: "installed" }] satisfies PluginIndexRow[];
      const rebuiltRows = [{ name: "rebuilt-row", status: "available" }] satisfies PluginIndexRow[];
      t.after(async () => {
        cache.invalidateMarketplaceCache(scope, marketplace);
        await rm(directory, { recursive: true, force: true });
      });
      await cache.getPluginIndex(
        cachePath,
        scope,
        marketplace,
        () => Promise.resolve(cachedRows),
        options,
      );
      await rm(cachePath);
      clock += elapsed;

      // act
      const rows = await cache.getPluginIndex(
        cachePath,
        scope,
        marketplace,
        () => Promise.resolve(rebuiltRows),
        options,
      );

      // assert
      assert.deepStrictEqual(rows, expectedRows);
    });
  }

  test("uses integer millisecond precision at the file TTL boundary", async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(os.tmpdir(), "completion-plugin-file-precision-"));
    const cachePath = path.join(directory, "plugin-index.json");
    const scope = "project";
    const marketplace = "file-precision-index";
    const cache = createCompletionCache();
    const timestamp = Date.parse("2026-08-29T12:00:00.123Z");
    const clock = timestamp + 600_000;
    const expectedRows = [{ name: "precise-row", status: "remote" }] satisfies PluginIndexRow[];
    t.after(async () => {
      cache.invalidateMarketplaceCache(scope, marketplace);
      await rm(directory, { recursive: true, force: true });
    });
    await writeFile(
      cachePath,
      '{"schemaVersion":8,"lastRefreshedAt":"2026-08-29T12:00:00.123Z","plugins":[{"name":"precise-row","status":"remote"}]}',
      "utf8",
    );

    // act
    const rows = await cache.getPluginIndex(
      cachePath,
      scope,
      marketplace,
      () => Promise.reject(new Error("exact file boundary rebuilt")),
      { now: () => clock },
    );

    // assert
    assert.deepStrictEqual(rows, expectedRows);
  });

  test("rebuilds a file cache one millisecond beyond the TTL", async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(os.tmpdir(), "completion-plugin-file-stale-"));
    const cachePath = path.join(directory, "plugin-index.json");
    const scope = "user";
    const marketplace = "file-stale-index";
    const cache = createCompletionCache();
    const timestamp = Date.parse("2026-08-29T12:00:00.123Z");
    const clock = timestamp + 600_001;
    const expectedRows = [{ name: "rebuilt-row", status: "upgradable" }] satisfies PluginIndexRow[];
    t.after(async () => {
      cache.invalidateMarketplaceCache(scope, marketplace);
      await rm(directory, { recursive: true, force: true });
    });
    await writeFile(
      cachePath,
      '{"schemaVersion":8,"lastRefreshedAt":"2026-08-29T12:00:00.123Z","plugins":[{"name":"stale-row","status":"installed"}]}',
      "utf8",
    );

    // act
    const rows = await cache.getPluginIndex(
      cachePath,
      scope,
      marketplace,
      () => Promise.resolve(expectedRows),
      { now: () => clock },
    );

    // assert
    assert.deepStrictEqual(rows, expectedRows);
  });

  test("preserves input order for rows with equal status", async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(os.tmpdir(), "completion-plugin-order-"));
    const cachePath = path.join(directory, "plugin-index.json");
    const scope = "project";
    const marketplace = "equal-row-order-index";
    const cache = createCompletionCache();
    const expectedRows = [
      { name: "zeta", status: "available" },
      { name: "alpha", status: "available" },
      { name: "middle", status: "available" },
    ] satisfies PluginIndexRow[];
    t.after(async () => {
      cache.invalidateMarketplaceCache(scope, marketplace);
      await rm(directory, { recursive: true, force: true });
    });

    // act
    const rows = await cache.getPluginIndex(cachePath, scope, marketplace, () =>
      Promise.resolve(expectedRows),
    );
    const persistedRows = (JSON.parse(await readFile(cachePath, "utf8")) as { plugins: unknown[] })
      .plugins;

    // assert
    assert.deepStrictEqual(rows, expectedRows);
    assert.deepStrictEqual(persistedRows, [
      { name: "zeta", status: "available" },
      { name: "alpha", status: "available" },
      { name: "middle", status: "available" },
    ]);
  });
});

describe("getPluginIndex MCP implementation stamp (D-P6-22)", () => {
  test("rebuilds a memory entry read under another implementation", async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(os.tmpdir(), "completion-stamp-memory-"));
    const cachePath = path.join(directory, "plugin-index.json");
    const scope = "project";
    const marketplace = "stamp-memory";
    const cache = createCompletionCache();
    const rebuild = t.mock.fn(() =>
      Promise.resolve([{ name: "row", status: "available" }] satisfies PluginIndexRow[]),
    );
    t.after(() => rm(directory, { recursive: true, force: true }));
    await cache.getPluginIndex(cachePath, scope, marketplace, rebuild, {
      mcpImplementation: "adapter",
    });
    await rm(cachePath, { force: true });

    // act
    await cache.getPluginIndex(cachePath, scope, marketplace, rebuild, {
      mcpImplementation: "builtin",
    });
    await rm(cachePath, { force: true });
    await cache.getPluginIndex(cachePath, scope, marketplace, rebuild, {
      mcpImplementation: "adapter",
    });

    // assert
    assert.strictEqual(rebuild.mock.callCount(), 3);
  });

  test("rebuilds a fresh file stamped for another implementation and restamps it", async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(os.tmpdir(), "completion-stamp-file-"));
    const cachePath = path.join(directory, "plugin-index.json");
    const scope = "user";
    const marketplace = "stamp-file";
    const cache = createCompletionCache();
    const clock = Date.parse("2026-08-29T12:00:00.000Z");
    const expectedRows = [
      { name: "builtin-row", status: "partially-available" },
    ] satisfies PluginIndexRow[];
    t.after(() => rm(directory, { recursive: true, force: true }));
    await writeFile(
      cachePath,
      '{"schemaVersion":8,"lastRefreshedAt":"2026-08-29T12:00:00.000Z","mcpImplementation":"adapter","plugins":[{"name":"adapter-row","status":"available"}]}',
      "utf8",
    );

    // act
    const rows = await cache.getPluginIndex(
      cachePath,
      scope,
      marketplace,
      () => Promise.resolve(expectedRows),
      { now: () => clock, mcpImplementation: "builtin" },
    );
    const persisted = JSON.parse(await readFile(cachePath, "utf8")) as Record<string, unknown>;

    // assert
    assert.deepStrictEqual(rows, expectedRows);
    assert.deepStrictEqual(
      { mcpImplementation: persisted.mcpImplementation, plugins: persisted.plugins },
      {
        mcpImplementation: "builtin",
        plugins: [{ name: "builtin-row", status: "partially-available" }],
      },
    );
  });

  test("serves a fresh file stamped for the same implementation", async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(os.tmpdir(), "completion-stamp-same-"));
    const cachePath = path.join(directory, "plugin-index.json");
    const cache = createCompletionCache();
    const clock = Date.parse("2026-08-29T12:00:00.000Z");
    const expectedRows = [{ name: "none-row", status: "available" }] satisfies PluginIndexRow[];
    t.after(() => rm(directory, { recursive: true, force: true }));
    await writeFile(
      cachePath,
      '{"schemaVersion":8,"lastRefreshedAt":"2026-08-29T12:00:00.000Z","mcpImplementation":"none","plugins":[{"name":"none-row","status":"available"}]}',
      "utf8",
    );

    // act
    const rows = await cache.getPluginIndex(
      cachePath,
      "project",
      "stamp-same",
      () => Promise.reject(new Error("a same-stamp file rebuilt")),
      { now: () => clock, mcpImplementation: "none" },
    );

    // assert
    assert.deepStrictEqual(rows, expectedRows);
  });

  test("stamps the poison row, and rebuilds it under another implementation", async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(os.tmpdir(), "completion-stamp-poison-"));
    const cachePath = path.join(directory, "plugin-index.json");
    const scope = "project";
    const marketplace = "stamp-poison";
    const expectedRows = [{ name: "recovered", status: "available" }] satisfies PluginIndexRow[];
    t.after(() => rm(directory, { recursive: true, force: true }));
    await createCompletionCache().getPluginIndex(
      cachePath,
      scope,
      marketplace,
      () => Promise.reject(new ManifestSoftFailError(new Error("manifest missing"))),
      { mcpImplementation: "adapter" },
    );
    const poison = JSON.parse(await readFile(cachePath, "utf8")) as Record<string, unknown>;

    // act
    const rows = await createCompletionCache().getPluginIndex(
      cachePath,
      scope,
      marketplace,
      () => Promise.resolve(expectedRows),
      { mcpImplementation: "builtin" },
    );

    // assert
    assert.deepStrictEqual(
      { mcpImplementation: poison.mcpImplementation, loadError: poison._loadError },
      { mcpImplementation: "adapter", loadError: "manifest missing" },
    );
    assert.deepStrictEqual(rows, expectedRows);
  });

  test("keeps a read with no implementation option on its own stamp", async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(os.tmpdir(), "completion-stamp-absent-"));
    const cachePath = path.join(directory, "plugin-index.json");
    const scope = "user";
    const marketplace = "stamp-absent";
    const cache = createCompletionCache();
    const seededRows = [{ name: "seeded", status: "installed" }] satisfies PluginIndexRow[];
    const rebuiltRows = [{ name: "rebuilt", status: "installed" }] satisfies PluginIndexRow[];
    t.after(() => rm(directory, { recursive: true, force: true }));
    await cache.getPluginIndex(cachePath, scope, marketplace, () => Promise.resolve(seededRows));

    // act
    const absentRows = await cache.getPluginIndex(cachePath, scope, marketplace, () =>
      Promise.reject(new Error("an absent-stamp read rebuilt")),
    );
    const noneRows = await cache.getPluginIndex(
      cachePath,
      scope,
      marketplace,
      () => Promise.resolve(rebuiltRows),
      { mcpImplementation: "none" },
    );

    // assert
    assert.deepStrictEqual(absentRows, seededRows);
    assert.deepStrictEqual(noneRows, rebuiltRows);
  });

  test("invalidation drops a stamped entry, and dropping removes its stamped file", async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(os.tmpdir(), "completion-stamp-invalidate-"));
    const cachePath = path.join(directory, "plugin-index.json");
    const scope = "project";
    const marketplace = "stamp-invalidate";
    const cache = createCompletionCache();
    const options = { mcpImplementation: "builtin" } satisfies GetPluginIndexOptions;
    t.after(() => rm(directory, { recursive: true, force: true }));
    await cache.getPluginIndex(
      cachePath,
      scope,
      marketplace,
      () => Promise.resolve([{ name: "before", status: "installed" }]),
      options,
    );
    await writeFile(
      cachePath,
      `{"schemaVersion":8,"lastRefreshedAt":"${new Date().toISOString()}","mcpImplementation":"builtin","plugins":[{"name":"on-disk","status":"installed"}]}`,
      "utf8",
    );

    // act
    cache.invalidateMarketplaceCache(scope, marketplace);
    const invalidatedRows = await cache.getPluginIndex(
      cachePath,
      scope,
      marketplace,
      () => Promise.reject(new Error("memory-only invalidation rebuilt")),
      options,
    );
    await cache.dropMarketplaceCache(cachePath, scope, marketplace);
    const droppedRows = await cache.getPluginIndex(
      cachePath,
      scope,
      marketplace,
      () => Promise.resolve([{ name: "after", status: "available" }]),
      options,
    );

    // assert
    assert.deepStrictEqual(invalidatedRows, [{ name: "on-disk", status: "installed" }]);
    assert.deepStrictEqual(droppedRows, [{ name: "after", status: "available" }]);
  });
});

describe("cache invalidation", () => {
  test("invalidating one plugin index keeps its disk cache", async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(os.tmpdir(), "completion-invalidate-plugin-"));
    const cachePath = path.join(directory, "plugin-index.json");
    const scope = "project";
    const marketplace = "invalidate-memory-index";
    const cache = createCompletionCache();
    const expectedRows = [
      { name: "persisted-row", status: "installed" },
    ] satisfies PluginIndexRow[];
    t.after(async () => {
      cache.invalidateMarketplaceCache(scope, marketplace);
      await rm(directory, { recursive: true, force: true });
    });
    await cache.getPluginIndex(cachePath, scope, marketplace, () => Promise.resolve(expectedRows));

    // act
    cache.invalidateMarketplaceCache(scope, marketplace);
    const rows = await cache.getPluginIndex(cachePath, scope, marketplace, () =>
      Promise.reject(new Error("memory-only invalidation rebuilt")),
    );

    // assert
    assert.deepStrictEqual(rows, expectedRows);
    assert.deepStrictEqual(
      (JSON.parse(await readFile(cachePath, "utf8")) as { plugins: unknown }).plugins,
      [{ name: "persisted-row", status: "installed" }],
    );
  });

  test("dropping one plugin index removes disk and memory state", async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(os.tmpdir(), "completion-drop-plugin-"));
    const cachePath = path.join(directory, "plugin-index.json");
    const scope = "user";
    const marketplace = "drop-index";
    const cache = createCompletionCache();
    t.after(async () => {
      cache.invalidateMarketplaceCache(scope, marketplace);
      await rm(directory, { recursive: true, force: true });
    });
    await cache.getPluginIndex(cachePath, scope, marketplace, () =>
      Promise.resolve([{ name: "before", status: "installed" }]),
    );

    // act
    await cache.dropMarketplaceCache(cachePath, scope, marketplace);
    const rows = await cache.getPluginIndex(cachePath, scope, marketplace, () =>
      Promise.resolve([{ name: "after", status: "available" }]),
    );

    // assert
    assert.deepStrictEqual(rows, [{ name: "after", status: "available" }]);
  });

  test("ignores a missing plugin cache during destructive invalidation", async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(os.tmpdir(), "completion-drop-plugin-missing-"));
    const cachePath = path.join(directory, "missing.json");
    const scope = "project";
    const marketplace = "missing-drop-index";
    const cache = createCompletionCache();
    t.after(async () => {
      cache.invalidateMarketplaceCache(scope, marketplace);
      await rm(directory, { recursive: true, force: true });
    });

    // act
    await cache.dropMarketplaceCache(cachePath, scope, marketplace);

    // assert
    await assert.rejects(() => readFile(cachePath, "utf8"), { code: "ENOENT" });
  });

  test("propagates a non-ENOENT plugin cache unlink error", async (t) => {
    // arrange
    const directory = await mkdtemp(path.join(os.tmpdir(), "completion-drop-plugin-error-"));
    const scope = "user";
    const marketplace = "unlink-error-index";
    const cache = createCompletionCache();
    t.after(async () => {
      cache.invalidateMarketplaceCache(scope, marketplace);
      await rm(directory, { recursive: true, force: true });
    });
    // A directory cannot be unlinked; the platform-specific errno this raises
    // (independent of the module under test) is the exact code expected to propagate.
    const expectedCode = await unlink(directory).then(
      () => undefined,
      (error: unknown) => (error as NodeJS.ErrnoException).code,
    );

    // act & assert
    await assert.rejects(
      () => cache.dropMarketplaceCache(directory, scope, marketplace),
      (error: unknown) => {
        assert.ok(error instanceof Error);
        assert.strictEqual((error as NodeJS.ErrnoException).code, expectedCode);
        return true;
      },
    );
  });
});

const COLD: PluginFact = { kind: "cold" };
const FAILED: PluginFact = { kind: "failed", reason: "permission denied" };
const RESOLVED: PluginFact = {
  kind: "resolved",
  state: "partially-available",
  unsupported: ["lspServers"],
  notes: ["contains lspServers"],
  version: "1.0.0",
};
const CHECKED_AT = Date.parse("2026-08-29T12:00:00.000Z");
const TEN_MINUTES_MS = 600_000;

/** The request for a marketplace with a catalog file and an empty clones folder. */
async function seedFactsRequest(t: TestContext): Promise<PluginFactsRequest> {
  const directory = await mkdtemp(path.join(os.tmpdir(), "completion-plugin-facts-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const catalogPath = path.join(directory, "marketplace.json");
  const clonesDirectory = path.join(directory, "plugin-clones");
  await writeFile(catalogPath, '{"name":"tools"}');
  await mkdir(clonesDirectory);
  // An old time, so a change in the same clock tick still shows.
  await utimes(clonesDirectory, 1, 1);
  return {
    cachePath: path.join(directory, "cache", "plugins", "tools.json"),
    catalogPath,
    clonesDirectory,
    marketplaceRoot: "/sources/tools",
    source: { kind: "url", url: "https://example.test/tools.git" },
    mcpImplementation: "adapter",
  };
}

async function saveFact(
  cache: CompletionCache,
  request: PluginFactsRequest,
  position: number,
  fact: PluginFact,
): Promise<void> {
  const facts = await cache.openPluginFacts(request);
  facts.add(position, fact);
  await facts.save();
}

async function readFact(
  cache: CompletionCache,
  request: PluginFactsRequest,
  position: number,
): Promise<PluginFact | undefined> {
  const facts = await cache.openPluginFacts(request);
  return facts.get(position);
}

/** Replaces the catalog as the commands do: a new file renamed over the old one. */
async function replaceCatalog(request: PluginFactsRequest): Promise<void> {
  const stagedPath = `${request.catalogPath}.staged`;
  await writeFile(stagedPath, await readFile(request.catalogPath));
  await rename(stagedPath, request.catalogPath);
}

async function identityOf(target: string): Promise<string> {
  const { ino, size, mtimeNs, ctimeNs } = await stat(target, { bigint: true });
  return [ino, size, mtimeNs, ctimeNs].join(":");
}

describe("openPluginFacts", () => {
  test("writes one file of format 9 that holds the time, the check values, and the facts", async (t) => {
    // arrange
    t.mock.timers.enable({ apis: ["Date"], now: CHECKED_AT });
    const request = await seedFactsRequest(t);
    const cache = createCompletionCache();
    const checkValues = JSON.stringify([
      await identityOf(request.catalogPath),
      await identityOf(request.clonesDirectory),
      request.catalogPath,
      "/sources/tools",
      { kind: "url", url: "https://example.test/tools.git" },
      "adapter",
    ]);
    const facts = await cache.openPluginFacts(request);
    facts.add(0, COLD);
    facts.add(1, FAILED);
    facts.add(12, RESOLVED);

    // act
    await facts.save();

    // assert
    const expected = {
      schemaVersion: 9,
      checkedAt: 1_788_004_800_000,
      stamp: checkValues,
      facts: {
        0: { kind: "cold" },
        1: { kind: "failed", reason: "permission denied" },
        12: {
          kind: "resolved",
          state: "partially-available",
          unsupported: ["lspServers"],
          notes: ["contains lspServers"],
          version: "1.0.0",
        },
      },
    };
    assert.strictEqual(
      await readFile(request.cachePath, "utf8"),
      `${JSON.stringify(expected, null, 2)}\n`,
    );
  });

  test("serves a saved fact from memory when the file is gone", async (t) => {
    // arrange
    const request = await seedFactsRequest(t);
    const cache = createCompletionCache();
    await saveFact(cache, request, 0, RESOLVED);
    await rm(request.cachePath);

    // act
    const fact = await readFact(cache, request, 0);

    // assert
    assert.deepStrictEqual(fact, RESOLVED);
  });

  test("serves every kind of fact to another cache from the file", async (t) => {
    // arrange
    const request = await seedFactsRequest(t);
    const writer = await createCompletionCache().openPluginFacts(request);
    writer.add(0, COLD);
    writer.add(1, FAILED);
    writer.add(12, RESOLVED);
    await writer.save();
    const reader = await createCompletionCache().openPluginFacts(request);

    // act
    const served = [
      await reader.get(0),
      await reader.get(1),
      await reader.get(2),
      await reader.get(12),
    ];

    // assert
    assert.deepStrictEqual(served, [COLD, FAILED, undefined, RESOLVED]);
  });

  test("keeps the facts it read from the file in memory", async (t) => {
    // arrange
    const request = await seedFactsRequest(t);
    await saveFact(createCompletionCache(), request, 0, RESOLVED);
    const cache = createCompletionCache();
    await readFact(cache, request, 0);
    await rm(request.cachePath);

    // act
    const fact = await readFact(cache, request, 0);

    // assert
    assert.deepStrictEqual(fact, RESOLVED);
  });

  test("reads the file once for each open", async (t) => {
    // arrange
    const request = await seedFactsRequest(t);
    const facts = await createCompletionCache().openPluginFacts(request);
    await facts.get(0);
    await saveFact(createCompletionCache(), request, 0, RESOLVED);

    // act
    const fact = await facts.get(0);

    // assert
    assert.strictEqual(fact, undefined);
  });

  test("writes no file when nothing was added", async (t) => {
    // arrange
    const request = await seedFactsRequest(t);
    const facts = await createCompletionCache().openPluginFacts(request);
    await facts.get(0);

    // act
    await facts.save();

    // assert
    await assert.rejects(() => readFile(request.cachePath), { code: "ENOENT" });
  });

  test("a later save keeps the facts that two caches saved before it, and the oldest time", async (t) => {
    // arrange
    t.mock.timers.enable({ apis: ["Date"], now: CHECKED_AT });
    const request = await seedFactsRequest(t);
    const cache = createCompletionCache();
    await saveFact(cache, request, 0, COLD);
    t.mock.timers.setTime(CHECKED_AT + 60_000);
    await saveFact(createCompletionCache(), request, 1, FAILED);
    t.mock.timers.setTime(CHECKED_AT + 120_000);

    // act
    await saveFact(cache, request, 2, RESOLVED);

    // assert
    const { checkedAt, facts } = JSON.parse(await readFile(request.cachePath, "utf8")) as Record<
      string,
      unknown
    >;
    assert.deepStrictEqual(
      { checkedAt, facts },
      { checkedAt: CHECKED_AT, facts: { 0: COLD, 1: FAILED, 2: RESOLVED } },
    );
  });

  test("a later save keeps the facts in memory when the file is gone", async (t) => {
    // arrange
    const request = await seedFactsRequest(t);
    const cache = createCompletionCache();
    await saveFact(cache, request, 0, COLD);
    await rm(request.cachePath);

    // act
    await saveFact(cache, request, 1, RESOLVED);

    // assert
    const { facts } = JSON.parse(await readFile(request.cachePath, "utf8")) as Record<
      string,
      unknown
    >;
    assert.deepStrictEqual(facts, { 0: COLD, 1: RESOLVED });
  });

  test("a save replaces the facts that were saved for another catalog", async (t) => {
    // arrange
    t.mock.timers.enable({ apis: ["Date"], now: CHECKED_AT });
    const request = await seedFactsRequest(t);
    const cache = createCompletionCache();
    await saveFact(cache, request, 0, COLD);
    await replaceCatalog(request);
    t.mock.timers.setTime(CHECKED_AT + 60_000);

    // act
    await saveFact(cache, request, 1, RESOLVED);

    // assert
    const { checkedAt, facts } = JSON.parse(await readFile(request.cachePath, "utf8")) as Record<
      string,
      unknown
    >;
    assert.deepStrictEqual(
      { checkedAt, facts },
      { checkedAt: CHECKED_AT + 60_000, facts: { 1: RESOLVED } },
    );
  });

  for (const { tier, readerOf } of [
    {
      tier: "memory",
      readerOf: async (writer: CompletionCache, request: PluginFactsRequest) => {
        await rm(request.cachePath);
        return writer;
      },
    },
    { tier: "file", readerOf: () => Promise.resolve(createCompletionCache()) },
  ]) {
    for (const { change, apply } of [
      {
        change: "the catalog was replaced by a file of the same size",
        apply: async (request: PluginFactsRequest) => {
          await replaceCatalog(request);
          return request;
        },
      },
      {
        change: "the catalog grew in place",
        apply: async (request: PluginFactsRequest) => {
          await writeFile(request.catalogPath, '{"name":"tools","plugins":[]}');
          return request;
        },
      },
      {
        change: "the catalog got another modification time",
        apply: async (request: PluginFactsRequest) => {
          await utimes(request.catalogPath, 1, 1);
          return request;
        },
      },
      {
        change: "a clone was added",
        apply: async (request: PluginFactsRequest) => {
          await mkdir(path.join(request.clonesDirectory, "added"));
          return request;
        },
      },
      {
        change: "the clones folder was removed",
        apply: async (request: PluginFactsRequest) => {
          await rm(request.clonesDirectory, { recursive: true });
          return request;
        },
      },
      {
        change: "the record names another path to the catalog",
        apply: async (request: PluginFactsRequest) => {
          const catalogPath = `${request.catalogPath}.link`;
          await symlink(request.catalogPath, catalogPath);
          return { ...request, catalogPath };
        },
      },
      {
        change: "the record names another root",
        apply: (request: PluginFactsRequest) =>
          Promise.resolve({ ...request, marketplaceRoot: "/sources/other" }),
      },
      {
        change: "the record names another source",
        apply: (request: PluginFactsRequest) =>
          Promise.resolve({
            ...request,
            source: { kind: "url", url: "https://example.test/other.git" },
          }),
      },
      {
        change: "another MCP implementation is active",
        apply: (request: PluginFactsRequest) =>
          Promise.resolve({ ...request, mcpImplementation: "builtin" as const }),
      },
    ]) {
      test(`D-PS-14: serves no fact from ${tier} after ${change}`, async (t) => {
        // arrange
        const request = await seedFactsRequest(t);
        const writer = createCompletionCache();
        await saveFact(writer, request, 0, RESOLVED);
        const reader = await readerOf(writer, request);
        const servedBefore = await readFact(reader, request, 0);

        // act
        const fact = await readFact(reader, await apply(request), 0);

        // assert
        assert.deepStrictEqual(servedBefore, RESOLVED);
        assert.strictEqual(fact, undefined);
      });
    }

    test(`D-PS-14: serves no fact from ${tier} after a clone was removed`, async (t) => {
      // arrange
      const request = await seedFactsRequest(t);
      const cloneDirectory = path.join(request.clonesDirectory, "clone");
      await mkdir(cloneDirectory);
      await utimes(request.clonesDirectory, 1, 1);
      const writer = createCompletionCache();
      await saveFact(writer, request, 0, RESOLVED);
      const reader = await readerOf(writer, request);
      const servedBefore = await readFact(reader, request, 0);
      await rm(cloneDirectory, { recursive: true });

      // act
      const fact = await readFact(reader, request, 0);

      // assert
      assert.deepStrictEqual(servedBefore, RESOLVED);
      assert.strictEqual(fact, undefined);
    });

    test(`D-PS-14: serves a fact from ${tier} only until the clones folder appears`, async (t) => {
      // arrange
      const request = await seedFactsRequest(t);
      await rm(request.clonesDirectory, { recursive: true });
      const writer = createCompletionCache();
      await saveFact(writer, request, 0, RESOLVED);
      const reader = await readerOf(writer, request);
      const servedBefore = await readFact(reader, request, 0);
      await mkdir(request.clonesDirectory);

      // act
      const fact = await readFact(reader, request, 0);

      // assert
      assert.deepStrictEqual(servedBefore, RESOLVED);
      assert.strictEqual(fact, undefined);
    });

    for (const { age, ageMs, expectedFact } of [
      { age: "ten minutes old", ageMs: TEN_MINUTES_MS, expectedFact: RESOLVED },
      {
        age: "one millisecond over ten minutes old",
        ageMs: TEN_MINUTES_MS + 1,
        expectedFact: undefined,
      },
      { age: "from a later time", ageMs: -1, expectedFact: undefined },
    ]) {
      const verb = expectedFact === undefined ? "refuses" : "serves";
      test(`SCACHE-04: ${verb} an entry from ${tier} that is ${age}`, async (t) => {
        // arrange
        t.mock.timers.enable({ apis: ["Date"], now: CHECKED_AT });
        const request = await seedFactsRequest(t);
        const writer = createCompletionCache();
        await saveFact(writer, request, 0, RESOLVED);
        const reader = await readerOf(writer, request);
        t.mock.timers.setTime(CHECKED_AT + ageMs);

        // act
        const fact = await readFact(reader, request, 0);

        // assert
        assert.deepStrictEqual(fact, expectedFact);
      });
    }
  }

  test("facts that are saved after the catalog changed do not serve the new catalog", async (t) => {
    // arrange
    const request = await seedFactsRequest(t);
    const cache = createCompletionCache();
    const facts = await cache.openPluginFacts(request);
    await replaceCatalog(request);
    facts.add(0, RESOLVED);
    await facts.save();

    // act
    const served = [
      await readFact(cache, request, 0),
      await readFact(createCompletionCache(), request, 0),
    ];

    // assert
    assert.deepStrictEqual(served, [undefined, undefined]);
  });

  for (const { change, apply, expectedCurrent } of [
    { change: "nothing changed", apply: () => Promise.resolve(), expectedCurrent: true },
    { change: "the catalog was replaced", apply: replaceCatalog, expectedCurrent: false },
    {
      change: "a clone was added",
      apply: async (request: PluginFactsRequest) => {
        await mkdir(path.join(request.clonesDirectory, "added"));
      },
      expectedCurrent: false,
    },
    {
      change: "the catalog was removed",
      apply: (request: PluginFactsRequest) => rm(request.catalogPath),
      expectedCurrent: false,
    },
  ]) {
    test(`answers ${String(expectedCurrent)} for its check values after ${change}`, async (t) => {
      // arrange
      const request = await seedFactsRequest(t);
      const facts = await createCompletionCache().openPluginFacts(request);
      await apply(request);

      // act
      const current = await facts.isCurrent();

      // assert
      assert.strictEqual(current, expectedCurrent);
    });
  }

  test("rejects when the catalog does not exist", async (t) => {
    // arrange
    const request = await seedFactsRequest(t);
    await rm(request.catalogPath);
    const cache = createCompletionCache();

    // act & assert
    await assert.rejects(() => cache.openPluginFacts(request), { code: "ENOENT" });
  });

  test("rejects when the clones folder cannot be looked at", async (t) => {
    // arrange
    const request = await seedFactsRequest(t);
    const cache = createCompletionCache();

    // act & assert
    await assert.rejects(
      () =>
        cache.openPluginFacts({
          ...request,
          clonesDirectory: path.join(request.catalogPath, "plugin-clones"),
        }),
      { code: "ENOTDIR" },
    );
  });

  for (const { name, edit } of [
    { name: "of format 8", edit: { schemaVersion: 8 } },
    { name: "with a position that has a leading zero", edit: { facts: { "00": RESOLVED } } },
    {
      name: "with a reason that no read gives",
      edit: { facts: { 0: { kind: "failed", reason: "up to date" } } },
    },
    {
      name: "with a state that no read gives",
      edit: { facts: { 0: { ...RESOLVED, state: "installed" } } },
    },
    {
      name: "with a fact that holds another field",
      edit: { facts: { 0: { ...RESOLVED, enabled: true } } },
    },
  ]) {
    test(`SCACHE-05: ignores a file ${name} and the next save replaces it`, async (t) => {
      // arrange
      const logged = captureDebugLog(t);
      const request = await seedFactsRequest(t);
      await saveFact(createCompletionCache(), request, 0, RESOLVED);
      const savedText = await readFile(request.cachePath, "utf8");
      await writeFile(request.cachePath, JSON.stringify({ ...JSON.parse(savedText), ...edit }));
      const cache = createCompletionCache();

      // act
      const fact = await readFact(cache, request, 0);
      await saveFact(cache, request, 1, COLD);

      // assert
      assert.strictEqual(fact, undefined);
      assert.deepStrictEqual(await readFact(createCompletionCache(), request, 1), COLD);
      assert.deepStrictEqual(logged, []);
    });
  }

  test("SCACHE-05: a file that is not JSON is one log line, and the next save replaces it", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const request = await seedFactsRequest(t);
    await mkdir(path.dirname(request.cachePath), { recursive: true });
    await writeFile(request.cachePath, "{");
    const cache = createCompletionCache();

    // act
    const fact = await readFact(cache, request, 0);

    // assert
    assert.strictEqual(fact, undefined);
    assert.strictEqual(logged.length, 1);
    assert.match(logged[0] ?? "", /^\[cache\] plugin cache read failed for tools\.json: /);
    await saveFact(cache, request, 0, RESOLVED);
    assert.deepStrictEqual(await readFact(createCompletionCache(), request, 0), RESOLVED);
  });

  test("SCACHE-05: a folder at the path of the file fails no read and no save", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const request = await seedFactsRequest(t);
    await mkdir(request.cachePath, { recursive: true });
    const cache = createCompletionCache();

    // act
    const fact = await readFact(cache, request, 0);
    await saveFact(cache, request, 0, RESOLVED);

    // assert
    assert.strictEqual(fact, undefined);
    assert.deepStrictEqual(await readFact(cache, request, 0), RESOLVED);
    assert.deepStrictEqual(
      logged.map((line) => line.split(": ")[0]),
      [
        "[cache] plugin cache read failed for tools.json",
        "[cache] plugin cache read failed for tools.json",
        "[cache] plugin cache write failed for tools.json",
      ],
    );
  });

  test("SCACHE-05: a file where the folder of the caches belongs fails no save", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const request = await seedFactsRequest(t);
    const cachesPath = path.dirname(request.cachePath);
    await mkdir(path.dirname(cachesPath));
    await writeFile(cachesPath, "not a folder");
    const cache = createCompletionCache();

    // act
    await saveFact(cache, request, 0, RESOLVED);

    // assert
    assert.deepStrictEqual(await readFact(cache, request, 0), RESOLVED);
    assert.strictEqual(await readFile(cachesPath, "utf8"), "not a folder");
    assert.deepStrictEqual(
      logged.map((line) => line.split(": ")[0]),
      [
        "[cache] plugin cache read failed for tools.json",
        "[cache] plugin cache write failed for tools.json",
      ],
    );
  });

  test("a drop removes the facts of one marketplace from memory and disk", async (t) => {
    // arrange
    const request = await seedFactsRequest(t);
    const otherRequest = {
      ...request,
      cachePath: path.join(path.dirname(request.cachePath), "other.json"),
    };
    const cache = createCompletionCache();
    await saveFact(cache, request, 0, RESOLVED);
    await saveFact(cache, otherRequest, 0, COLD);

    // act
    await cache.dropMarketplaceCache(request.cachePath, "project", "tools");

    // assert
    assert.strictEqual(await readFact(cache, request, 0), undefined);
    assert.deepStrictEqual(await readFact(cache, otherRequest, 0), COLD);
    assert.deepStrictEqual(await readdir(path.dirname(request.cachePath)), ["other.json"]);
  });
});
