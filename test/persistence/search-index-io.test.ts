import assert from "node:assert/strict";
import { appendFile, mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";

import { loadMarketplaceManifest } from "../../extensions/pi-claude-marketplace/domain/manifest.ts";
import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { createSearchIndexStore } from "../../extensions/pi-claude-marketplace/persistence/search-index-io.ts";
import {
  saveState,
  STATE_SCHEMA_VERSION,
} from "../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { marketplaceRecord } from "../orchestrators/scope-state-seeds.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";

import type { SearchEntry } from "../../extensions/pi-claude-marketplace/domain/search-index.ts";
import type { ScopedLocations } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";

type CatalogReader = Parameters<typeof createSearchIndexStore>[0];

interface SearchScope {
  readonly locations: ScopedLocations;
  readonly manifestPath: string;
  readonly indexFile: string;
}

function catalogPlugins(): SearchEntry[] {
  return [{ name: "alpha-tool", description: "Formats alpha files" }, { name: "beta" }];
}

async function createSearchScope(
  t: TestContext,
  plugins: readonly SearchEntry[] = catalogPlugins(),
): Promise<SearchScope> {
  const cwd = await mkdtemp(path.join(tmpdir(), "search-index-io-"));
  t.after(async () => {
    await rm(cwd, { force: true, recursive: true });
  });
  const record = marketplaceRecord("market-a", "project", path.join(cwd, "market-src"), {});
  await mkdir(path.dirname(record.manifestPath), { recursive: true });
  await writeFile(
    record.manifestPath,
    JSON.stringify({
      name: "market-a",
      owner: { name: "owner-a" },
      plugins: plugins.map((plugin) => ({ ...plugin, source: `./plugins/${plugin.name}` })),
    }),
    "utf8",
  );
  const locations = locationsFor("project", cwd);
  await saveState(locations.extensionRoot, {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: { "market-a": record },
  });
  return {
    locations,
    manifestPath: record.manifestPath,
    indexFile: path.join(locations.extensionRoot, "cache", "search", "market-a.json"),
  };
}

async function catalogStamp(manifestPath: string): Promise<{ size: number; mtimeMs: number }> {
  const { size, mtimeMs } = await stat(manifestPath);
  return { size, mtimeMs };
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await stat(filePath);
    return true;
  } catch {
    return false;
  }
}

async function readEnvelope(indexFile: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(indexFile, "utf8")) as Record<string, unknown>;
}

function withoutIndex(envelope: Record<string, unknown>): Record<string, unknown> {
  const { index: _index, ...rest } = envelope;
  return rest;
}

function rejectingReader(t: TestContext) {
  return t.mock.fn<CatalogReader>(() => Promise.reject(new Error("catalog read refused")));
}

describe("refresh", () => {
  test("SIDX-02: refresh writes the index envelope as one line", async (t) => {
    // arrange
    const { locations, manifestPath, indexFile } = await createSearchScope(t);
    const searchIndexes = createSearchIndexStore(loadMarketplaceManifest);

    // act
    await searchIndexes.refresh(locations, "market-a");

    // assert
    const raw = await readFile(indexFile, "utf8");
    assert.strictEqual(raw.includes("\n"), false);
    assert.deepStrictEqual(withoutIndex(JSON.parse(raw) as Record<string, unknown>), {
      schemaVersion: 1,
      manifestPath,
      stamp: await catalogStamp(manifestPath),
      entries: [{ name: "alpha-tool", description: "Formats alpha files" }, { name: "beta" }],
    });
  });

  test("SIDX-02: a second store answers from the file without reading the catalog", async (t) => {
    // arrange
    const { locations, manifestPath } = await createSearchScope(t);
    await createSearchIndexStore(loadMarketplaceManifest).refresh(locations, "market-a");
    const readCatalog = rejectingReader(t);
    const searchIndexes = createSearchIndexStore(readCatalog);

    // act
    const index = await searchIndexes.open(locations, "market-a", manifestPath);

    // assert
    assert.deepStrictEqual(index.candidates(["ALPHA"]), [
      {
        scope: "project",
        marketplace: "market-a",
        name: "alpha-tool",
        description: "Formats alpha files",
      },
    ]);
    assert.strictEqual(readCatalog.mock.callCount(), 0);
  });

  test("SIDX-03: refresh of a marketplace the scope does not record writes nothing and logs", async (t) => {
    // arrange
    const { locations, indexFile } = await createSearchScope(t);
    const logged = captureDebugLog(t);
    const readCatalog = rejectingReader(t);
    const searchIndexes = createSearchIndexStore(readCatalog);

    // act
    await searchIndexes.refresh(locations, "market-b");

    // assert
    assert.deepStrictEqual(logged, [
      "[search-index] search index refresh skipped: project records no marketplace market-b",
    ]);
    assert.strictEqual(await fileExists(indexFile), false);
    assert.strictEqual(readCatalog.mock.callCount(), 0);
  });

  test("SIDX-03: refresh over a state.json that does not parse resolves and logs", async (t) => {
    // arrange
    const { locations, indexFile } = await createSearchScope(t);
    await writeFile(path.join(locations.extensionRoot, "state.json"), "{not json", "utf8");
    const logged = captureDebugLog(t);
    const searchIndexes = createSearchIndexStore(loadMarketplaceManifest);

    // act
    await searchIndexes.refresh(locations, "market-a");

    // assert
    assert.strictEqual(logged.length, 1);
    assert.match(
      logged[0] ?? "",
      /^\[search-index\] search index refresh failed for market-a: state\.json at .* is not valid JSON/,
    );
    assert.strictEqual(await fileExists(indexFile), false);
  });

  test("SIDX-03: a catalog with no plugins gets an envelope with no entries", async (t) => {
    // arrange
    const { locations, manifestPath, indexFile } = await createSearchScope(t, []);
    const searchIndexes = createSearchIndexStore(loadMarketplaceManifest);

    // act
    await searchIndexes.refresh(locations, "market-a");

    // assert
    assert.deepStrictEqual(withoutIndex(await readEnvelope(indexFile)), {
      schemaVersion: 1,
      manifestPath,
      stamp: await catalogStamp(manifestPath),
      entries: [],
    });
  });

  test("SIDX-03: refresh replaces a current file whose entries are stale", async (t) => {
    // arrange
    const { locations, manifestPath, indexFile } = await createSearchScope(t);
    const searchIndexes = createSearchIndexStore(loadMarketplaceManifest);
    await searchIndexes.refresh(locations, "market-a");
    await writeFile(
      indexFile,
      JSON.stringify({ ...(await readEnvelope(indexFile)), entries: [{ name: "stale" }] }),
      "utf8",
    );

    // act
    await searchIndexes.refresh(locations, "market-a");

    // assert
    assert.deepStrictEqual(withoutIndex(await readEnvelope(indexFile)), {
      schemaVersion: 1,
      manifestPath,
      stamp: await catalogStamp(manifestPath),
      entries: [{ name: "alpha-tool", description: "Formats alpha files" }, { name: "beta" }],
    });
  });
});

describe("open", () => {
  test("SIDX-05: open builds and saves the index when the file is missing", async (t) => {
    // arrange
    const { locations, manifestPath, indexFile } = await createSearchScope(t);
    const readCatalog = t.mock.fn<CatalogReader>(loadMarketplaceManifest);
    const searchIndexes = createSearchIndexStore(readCatalog);

    // act
    const index = await searchIndexes.open(locations, "market-a", manifestPath);

    // assert
    assert.deepStrictEqual(index.candidates(["beta"]), [
      { scope: "project", marketplace: "market-a", name: "beta" },
    ]);
    assert.strictEqual(readCatalog.mock.callCount(), 1);
    assert.deepStrictEqual(withoutIndex(await readEnvelope(indexFile)), {
      schemaVersion: 1,
      manifestPath,
      stamp: await catalogStamp(manifestPath),
      entries: [{ name: "alpha-tool", description: "Formats alpha files" }, { name: "beta" }],
    });
  });

  test("open rejects with the reader's error for a missing catalog and saves nothing", async (t) => {
    // arrange
    const { locations, manifestPath, indexFile } = await createSearchScope(t);
    const catalogBytes = await readFile(manifestPath, "utf8");
    await rm(manifestPath);
    const searchIndexes = createSearchIndexStore(loadMarketplaceManifest);

    // act
    const openError = await searchIndexes.open(locations, "market-a", manifestPath).then(
      () => undefined,
      (error: unknown) => error,
    );
    const savedAfterFailure = await fileExists(indexFile);
    await writeFile(manifestPath, catalogBytes, "utf8");
    const index = await searchIndexes.open(locations, "market-a", manifestPath);

    // assert
    assert.ok(openError instanceof Error);
    assert.strictEqual((openError as NodeJS.ErrnoException).code, "ENOENT");
    assert.strictEqual(savedAfterFailure, false);
    assert.deepStrictEqual(index.candidates(["beta"]), [
      { scope: "project", marketplace: "market-a", name: "beta" },
    ]);
  });

  for (const { kind, rewrite } of [
    { kind: "is not JSON", rewrite: () => "{not json" },
    {
      kind: "has another schemaVersion",
      rewrite: (envelope: Record<string, unknown>) =>
        JSON.stringify({ ...envelope, schemaVersion: 2 }),
    },
    {
      kind: "names another catalog path",
      rewrite: (envelope: Record<string, unknown>) =>
        JSON.stringify({ ...envelope, manifestPath: "/elsewhere/marketplace.json" }),
    },
    {
      kind: "carries another stamp",
      rewrite: (envelope: Record<string, unknown>) =>
        JSON.stringify({ ...envelope, stamp: { size: 1, mtimeMs: 1 } }),
    },
    {
      kind: "holds a saved index that does not load",
      rewrite: (envelope: Record<string, unknown>) => JSON.stringify({ ...envelope, index: 5 }),
    },
  ]) {
    test(`SIDX-05: open rebuilds a file that ${kind}`, async (t) => {
      // arrange
      const { locations, manifestPath, indexFile } = await createSearchScope(t);
      await createSearchIndexStore(loadMarketplaceManifest).refresh(locations, "market-a");
      await writeFile(indexFile, rewrite(await readEnvelope(indexFile)), "utf8");
      const readCatalog = t.mock.fn<CatalogReader>(loadMarketplaceManifest);
      const searchIndexes = createSearchIndexStore(readCatalog);

      // act
      const index = await searchIndexes.open(locations, "market-a", manifestPath);

      // assert
      assert.deepStrictEqual(index.candidates(["beta"]), [
        { scope: "project", marketplace: "market-a", name: "beta" },
      ]);
      assert.strictEqual(readCatalog.mock.callCount(), 1);
      assert.deepStrictEqual(withoutIndex(await readEnvelope(indexFile)), {
        schemaVersion: 1,
        manifestPath,
        stamp: await catalogStamp(manifestPath),
        entries: [{ name: "alpha-tool", description: "Formats alpha files" }, { name: "beta" }],
      });
    });
  }

  for (const { kind, change } of [
    {
      kind: "grows",
      change: (manifestPath: string) => appendFile(manifestPath, " ", "utf8"),
    },
    { kind: "disappears", change: (manifestPath: string) => rm(manifestPath) },
  ]) {
    test(`WR-01: open answers from the build and saves nothing when the catalog ${kind} during the read`, async (t) => {
      // arrange
      const { locations, manifestPath, indexFile } = await createSearchScope(t);
      const searchIndexes = createSearchIndexStore(async (catalogPath) => {
        const catalog = await loadMarketplaceManifest(catalogPath);
        await change(catalogPath);
        return catalog;
      });

      // act
      const index = await searchIndexes.open(locations, "market-a", manifestPath);

      // assert
      assert.deepStrictEqual(index.candidates(["beta"]), [
        { scope: "project", marketplace: "market-a", name: "beta" },
      ]);
      assert.strictEqual(await fileExists(indexFile), false);
    });
  }
});
