import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  appendFile,
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  stat,
  utimes,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";

import { loadMarketplaceManifest } from "../../extensions/pi-claude-marketplace/domain/manifest.ts";
import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  createSearchIndexStore,
  searchIndexStore,
} from "../../extensions/pi-claude-marketplace/persistence/search-index-io.ts";
import {
  saveState,
  STATE_SCHEMA_VERSION,
} from "../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { InvalidMarketplaceManifestError } from "../../extensions/pi-claude-marketplace/shared/errors.ts";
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

async function writeCatalog(manifestPath: string, plugins: readonly SearchEntry[]): Promise<void> {
  await writeFile(
    manifestPath,
    JSON.stringify({
      name: "market-a",
      owner: { name: "owner-a" },
      plugins: plugins.map((plugin) => ({ ...plugin, source: `./plugins/${plugin.name}` })),
    }),
    "utf8",
  );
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
  await writeCatalog(record.manifestPath, plugins);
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

interface SavedIndexFile {
  readonly header: Record<string, unknown>;
  readonly payloadText: string;
}

interface SavedPayload {
  readonly entries: readonly SearchEntry[];
  readonly index: Record<string, unknown>;
}

async function readIndexFile(indexFile: string): Promise<SavedIndexFile> {
  const [headerLine = "", payloadText = ""] = (await readFile(indexFile, "utf8")).split("\n");
  return { header: JSON.parse(headerLine) as Record<string, unknown>, payloadText };
}

/** The header without its digest, beside the payload's entries. */
async function readSavedSummary(indexFile: string): Promise<Record<string, unknown>> {
  const { header, payloadText } = await readIndexFile(indexFile);
  const { digest: _digest, ...rest } = header;
  return { ...rest, entries: (JSON.parse(payloadText) as SavedPayload).entries };
}

function sha256(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

function twoLines(header: Record<string, unknown>, payloadText: string): string {
  return `${JSON.stringify(header)}\n${payloadText}`;
}

/** Edits the payload and keeps the header, digest included, as it was written. */
function editedPayload(
  { header, payloadText }: SavedIndexFile,
  edit: (payload: SavedPayload) => SavedPayload,
): string {
  return twoLines(header, JSON.stringify(edit(JSON.parse(payloadText) as SavedPayload)));
}

/** Replaces the payload and writes the digest of the new text into the header. */
function redigestedPayload({ header }: SavedIndexFile, payloadText: string): string {
  return twoLines({ ...header, digest: sha256(payloadText) }, payloadText);
}

function rejectingReader(t: TestContext) {
  return t.mock.fn<CatalogReader>(() => Promise.reject(new Error("catalog read refused")));
}

describe("refresh", () => {
  test("SIDX-02: refresh writes a header line that holds the SHA-256 of the payload line", async (t) => {
    // arrange
    const { locations, manifestPath, indexFile } = await createSearchScope(t);
    const searchIndexes = createSearchIndexStore(loadMarketplaceManifest);

    // act
    await searchIndexes.refresh(locations, "market-a");

    // assert
    const lines = (await readFile(indexFile, "utf8")).split("\n");
    assert.strictEqual(lines.length, 2);
    const [headerLine = "", payloadLine = ""] = lines;
    assert.deepStrictEqual(JSON.parse(headerLine), {
      schemaVersion: 2,
      manifestPath,
      stamp: await catalogStamp(manifestPath),
      digest: sha256(payloadLine),
    });
    const payload = JSON.parse(payloadLine) as SavedPayload;
    assert.deepStrictEqual(Object.keys(payload), ["entries", "index"]);
    assert.deepStrictEqual(payload.entries, [
      { name: "alpha-tool", description: "Formats alpha files" },
      { name: "beta" },
    ]);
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

  test("SIDX-02: open answers from the memory copy that refresh left", async (t) => {
    // arrange
    const { locations, manifestPath, indexFile } = await createSearchScope(t);
    const readCatalog = t.mock.fn<CatalogReader>(loadMarketplaceManifest);
    const searchIndexes = createSearchIndexStore(readCatalog);
    await searchIndexes.refresh(locations, "market-a");
    await rm(indexFile);

    // act
    const index = await searchIndexes.open(locations, "market-a", manifestPath);

    // assert
    assert.deepStrictEqual(index.candidates(["beta"]), [
      { scope: "project", marketplace: "market-a", name: "beta" },
    ]);
    assert.strictEqual(readCatalog.mock.callCount(), 1);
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
    assert.deepStrictEqual(await readSavedSummary(indexFile), {
      schemaVersion: 2,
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
    const saved = await readIndexFile(indexFile);
    const staleEntries = [{ name: "stale-a" }, { name: "stale-b" }];
    await writeFile(
      indexFile,
      redigestedPayload(
        saved,
        JSON.stringify({
          ...(JSON.parse(saved.payloadText) as SavedPayload),
          entries: staleEntries,
        }),
      ),
      "utf8",
    );
    const staleIndex = await createSearchIndexStore(rejectingReader(t)).open(
      locations,
      "market-a",
      manifestPath,
    );

    // act
    await searchIndexes.refresh(locations, "market-a");

    // assert
    assert.deepStrictEqual(staleIndex.entries, staleEntries);
    assert.deepStrictEqual(await readSavedSummary(indexFile), {
      schemaVersion: 2,
      manifestPath,
      stamp: await catalogStamp(manifestPath),
      entries: [{ name: "alpha-tool", description: "Formats alpha files" }, { name: "beta" }],
    });
  });

  test("SIDX-03: two refreshes over an unchanged catalog leave byte-identical files", async (t) => {
    // arrange
    const { locations, indexFile } = await createSearchScope(t);
    const searchIndexes = createSearchIndexStore(loadMarketplaceManifest);
    await searchIndexes.refresh(locations, "market-a");
    const firstBytes = await readFile(indexFile);

    // act
    await searchIndexes.refresh(locations, "market-a");

    // assert
    assert.deepStrictEqual(await readFile(indexFile), firstBytes);
  });
});

describe("drop", () => {
  test("SIDX-03: drop deletes the file and the memory copy, so the next open rebuilds", async (t) => {
    // arrange
    const { locations, manifestPath, indexFile } = await createSearchScope(t);
    const readCatalog = t.mock.fn<CatalogReader>(loadMarketplaceManifest);
    const searchIndexes = createSearchIndexStore(readCatalog);
    await searchIndexes.open(locations, "market-a", manifestPath);

    // act
    await searchIndexes.drop(locations, "market-a");
    const savedAfterDrop = await fileExists(indexFile);
    const index = await searchIndexes.open(locations, "market-a", manifestPath);

    // assert
    assert.strictEqual(savedAfterDrop, false);
    assert.deepStrictEqual(index.candidates(["beta"]), [
      { scope: "project", marketplace: "market-a", name: "beta" },
    ]);
    assert.strictEqual(readCatalog.mock.callCount(), 2);
    assert.deepStrictEqual(await readSavedSummary(indexFile), {
      schemaVersion: 2,
      manifestPath,
      stamp: await catalogStamp(manifestPath),
      entries: [{ name: "alpha-tool", description: "Formats alpha files" }, { name: "beta" }],
    });
  });

  test("SIDX-03: drop of a marketplace with no index file resolves and logs nothing", async (t) => {
    // arrange
    const { locations } = await createSearchScope(t);
    const logged = captureDebugLog(t);
    const searchIndexes = createSearchIndexStore(rejectingReader(t));

    // act
    await searchIndexes.drop(locations, "market-b");

    // assert
    assert.deepStrictEqual(logged, []);
  });

  test("SIDX-03: a second drop leaves no file and logs nothing", async (t) => {
    // arrange
    const { locations, indexFile } = await createSearchScope(t);
    const searchIndexes = createSearchIndexStore(loadMarketplaceManifest);
    await searchIndexes.refresh(locations, "market-a");
    await searchIndexes.drop(locations, "market-a");
    const logged = captureDebugLog(t);

    // act
    await searchIndexes.drop(locations, "market-a");

    // assert
    assert.strictEqual(await fileExists(indexFile), false);
    assert.deepStrictEqual(logged, []);
  });

  test("NFR-10: drop of a name the index path refuses resolves and logs", async (t) => {
    // arrange
    const { locations } = await createSearchScope(t);
    const logged = captureDebugLog(t);
    const searchIndexes = createSearchIndexStore(rejectingReader(t));

    // act
    await searchIndexes.drop(locations, "../escape");

    // assert
    assert.strictEqual(logged.length, 1);
    assert.match(logged[0] ?? "", /^\[search-index\] search index drop failed for \.\.\/escape: /);
  });

  test("SIDX-03: drop leaves a directory at the index path in place and logs", async (t) => {
    // arrange
    const { locations, indexFile } = await createSearchScope(t);
    await mkdir(indexFile, { recursive: true });
    const logged = captureDebugLog(t);
    const searchIndexes = createSearchIndexStore(rejectingReader(t));

    // act
    await searchIndexes.drop(locations, "market-a");

    // assert
    assert.strictEqual((await stat(indexFile)).isDirectory(), true);
    assert.strictEqual(logged.length, 1);
    assert.match(logged[0] ?? "", /^\[search-index\] search index drop failed for market-a: /);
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
    assert.deepStrictEqual(await readSavedSummary(indexFile), {
      schemaVersion: 2,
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
    {
      kind: "holds a payload that is not JSON under its own digest",
      rewrite: (saved: SavedIndexFile) => redigestedPayload(saved, "{not json"),
    },
    { kind: "has no second line", rewrite: ({ header }: SavedIndexFile) => JSON.stringify(header) },
    {
      kind: "has a header that is not JSON",
      rewrite: ({ payloadText }: SavedIndexFile) => `{not json\n${payloadText}`,
    },
    {
      kind: "has another schemaVersion",
      rewrite: ({ header, payloadText }: SavedIndexFile) =>
        twoLines({ ...header, schemaVersion: 1 }, payloadText),
    },
    {
      kind: "is a one-line envelope of schemaVersion 1",
      rewrite: ({ header, payloadText }: SavedIndexFile) =>
        JSON.stringify({
          schemaVersion: 1,
          manifestPath: header["manifestPath"],
          stamp: header["stamp"],
          ...(JSON.parse(payloadText) as SavedPayload),
        }),
    },
    {
      kind: "names another catalog path",
      rewrite: ({ header, payloadText }: SavedIndexFile) =>
        twoLines({ ...header, manifestPath: "/elsewhere/marketplace.json" }, payloadText),
    },
    {
      kind: "carries another stamp",
      rewrite: ({ header, payloadText }: SavedIndexFile) =>
        twoLines({ ...header, stamp: { size: 1, mtimeMs: 1 } }, payloadText),
    },
    {
      kind: "carries another digest",
      rewrite: ({ header, payloadText }: SavedIndexFile) =>
        twoLines({ ...header, digest: "0".repeat(64) }, payloadText),
    },
    {
      kind: "holds a payload of another shape under its own digest",
      rewrite: (saved: SavedIndexFile) => redigestedPayload(saved, '{"entries":5,"index":{}}'),
    },
    {
      kind: "holds a saved index that does not load under its own digest",
      rewrite: (saved: SavedIndexFile) =>
        redigestedPayload(
          saved,
          JSON.stringify({ ...(JSON.parse(saved.payloadText) as SavedPayload), index: 5 }),
        ),
    },
    {
      kind: "holds a saved index whose field lengths were emptied",
      rewrite: (saved: SavedIndexFile) =>
        editedPayload(saved, (payload) => ({
          ...payload,
          index: { ...payload.index, fieldLength: {} },
        })),
    },
    {
      kind: "holds entries renamed with the same count",
      rewrite: (saved: SavedIndexFile) =>
        editedPayload(saved, (payload) => ({
          ...payload,
          entries: [{ name: "zzz" }, { name: "yyy" }],
        })),
    },
    {
      kind: "holds shifted document ids",
      rewrite: (saved: SavedIndexFile) =>
        editedPayload(saved, (payload) => ({
          ...payload,
          index: { ...payload.index, documentIds: { "0": 5, "1": 6 } },
        })),
    },
  ]) {
    test(`SIDX-05: open rebuilds a file that ${kind}`, async (t) => {
      // arrange
      const { locations, manifestPath, indexFile } = await createSearchScope(t);
      await createSearchIndexStore(loadMarketplaceManifest).refresh(locations, "market-a");
      await writeFile(indexFile, rewrite(await readIndexFile(indexFile)), "utf8");
      const readCatalog = t.mock.fn<CatalogReader>(loadMarketplaceManifest);
      const searchIndexes = createSearchIndexStore(readCatalog);

      // act
      const index = await searchIndexes.open(locations, "market-a", manifestPath);

      // assert
      assert.deepStrictEqual(index.candidates(["beta"]), [
        { scope: "project", marketplace: "market-a", name: "beta" },
      ]);
      assert.strictEqual(readCatalog.mock.callCount(), 1);
      assert.deepStrictEqual(await readSavedSummary(indexFile), {
        schemaVersion: 2,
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
    test(`SIDX-04: open answers from the build and saves nothing when the catalog ${kind} during the read`, async (t) => {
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

  test("SIDX-02: open answers from memory without the file or the catalog while the catalog is unchanged", async (t) => {
    // arrange
    const { locations, manifestPath, indexFile } = await createSearchScope(t);
    const readCatalog = t.mock.fn<CatalogReader>(loadMarketplaceManifest);
    const searchIndexes = createSearchIndexStore(readCatalog);
    await searchIndexes.open(locations, "market-a", manifestPath);
    await rm(indexFile);

    // act
    const index = await searchIndexes.open(locations, "market-a", manifestPath);

    // assert
    assert.deepStrictEqual(index.candidates(["beta"]), [
      { scope: "project", marketplace: "market-a", name: "beta" },
    ]);
    assert.strictEqual(readCatalog.mock.callCount(), 1);
    assert.strictEqual(await fileExists(indexFile), false);
  });

  test("SIDX-04: a memory copy of an older catalog gives way to the file another store wrote", async (t) => {
    // arrange
    const { locations, manifestPath } = await createSearchScope(t);
    const firstReader = t.mock.fn<CatalogReader>(loadMarketplaceManifest);
    const firstStore = createSearchIndexStore(firstReader);
    await firstStore.open(locations, "market-a", manifestPath);
    await writeCatalog(manifestPath, [
      ...catalogPlugins(),
      { name: "gamma", description: "Newly listed" },
    ]);
    await createSearchIndexStore(loadMarketplaceManifest).open(locations, "market-a", manifestPath);

    // act
    const index = await firstStore.open(locations, "market-a", manifestPath);

    // assert
    assert.deepStrictEqual(index.candidates(["gamma"]), [
      { scope: "project", marketplace: "market-a", name: "gamma", description: "Newly listed" },
    ]);
    assert.strictEqual(firstReader.mock.callCount(), 1);
  });

  test("SIDX-04: a catalog that changes during the read leaves no memory copy and no file", async (t) => {
    // arrange
    const { locations, manifestPath, indexFile } = await createSearchScope(t);
    let growOnRead = true;
    const readCatalog = t.mock.fn<CatalogReader>(async (catalogPath) => {
      const catalog = await loadMarketplaceManifest(catalogPath);
      if (growOnRead) {
        growOnRead = false;
        await appendFile(catalogPath, " ", "utf8");
      }

      return catalog;
    });
    const searchIndexes = createSearchIndexStore(readCatalog);

    // act
    const firstIndex = await searchIndexes.open(locations, "market-a", manifestPath);
    const savedAfterChange = await fileExists(indexFile);
    await searchIndexes.open(locations, "market-a", manifestPath);

    // assert
    assert.deepStrictEqual(firstIndex.candidates(["beta"]), [
      { scope: "project", marketplace: "market-a", name: "beta" },
    ]);
    assert.strictEqual(savedAfterChange, false);
    assert.strictEqual(readCatalog.mock.callCount(), 2);
  });

  test("open does not use a memory copy built from another catalog path with an equal stamp", async (t) => {
    // arrange
    const { locations, manifestPath } = await createSearchScope(t);
    const otherPath = path.join(path.dirname(manifestPath), "other-marketplace.json");
    await copyFile(manifestPath, otherPath);
    const sameTime = new Date("2026-12-01T00:00:00Z");
    await utimes(manifestPath, sameTime, sameTime);
    await utimes(otherPath, sameTime, sameTime);
    const readCatalog = t.mock.fn<CatalogReader>(loadMarketplaceManifest);
    const searchIndexes = createSearchIndexStore(readCatalog);
    await searchIndexes.open(locations, "market-a", manifestPath);

    // act
    await searchIndexes.open(locations, "market-a", otherPath);

    // assert
    assert.deepStrictEqual(await catalogStamp(otherPath), await catalogStamp(manifestPath));
    assert.deepStrictEqual(
      readCatalog.mock.calls.map((call) => call.arguments[0]),
      [manifestPath, otherPath],
    );
  });

  test("open answers from memory and logs when the index cannot be saved", async (t) => {
    // arrange
    const { locations, manifestPath } = await createSearchScope(t);
    await mkdir(await locations.searchIndexFile("market-a"), { recursive: true });
    const logged = captureDebugLog(t);
    const readCatalog = t.mock.fn<CatalogReader>(loadMarketplaceManifest);
    const searchIndexes = createSearchIndexStore(readCatalog);

    // act
    const firstIndex = await searchIndexes.open(locations, "market-a", manifestPath);
    const secondIndex = await searchIndexes.open(locations, "market-a", manifestPath);

    // assert
    const expectedCandidates = [{ scope: "project", marketplace: "market-a", name: "beta" }];
    assert.deepStrictEqual(firstIndex.candidates(["beta"]), expectedCandidates);
    assert.deepStrictEqual(secondIndex.candidates(["beta"]), expectedCandidates);
    assert.strictEqual(readCatalog.mock.callCount(), 1);
    assert.strictEqual(logged.length, 1);
    assert.match(
      logged[0] ?? "",
      /^\[search-index\] search index save failed for project\/market-a: /,
    );
  });

  test("SIDX-05: open rejects with the reader's own error and keeps nothing", async (t) => {
    // arrange
    const { locations, manifestPath, indexFile } = await createSearchScope(t);
    const readError = new Error("catalog read refused");
    const readCatalog = t.mock.fn<CatalogReader>(loadMarketplaceManifest);
    readCatalog.mock.mockImplementationOnce(() => Promise.reject(readError));
    const searchIndexes = createSearchIndexStore(readCatalog);

    // act
    const openError = await searchIndexes.open(locations, "market-a", manifestPath).then(
      () => undefined,
      (error: unknown) => error,
    );
    const savedAfterFailure = await fileExists(indexFile);
    const index = await searchIndexes.open(locations, "market-a", manifestPath);

    // assert
    assert.strictEqual(openError, readError);
    assert.strictEqual(savedAfterFailure, false);
    assert.deepStrictEqual(index.candidates(["beta"]), [
      { scope: "project", marketplace: "market-a", name: "beta" },
    ]);
    assert.strictEqual(readCatalog.mock.callCount(), 2);
  });

  test("SIDX-05: open over a catalog that is not JSON rejects with InvalidMarketplaceManifestError", async (t) => {
    // arrange
    const { locations, manifestPath, indexFile } = await createSearchScope(t);
    await writeFile(manifestPath, "{not json", "utf8");
    const searchIndexes = createSearchIndexStore(loadMarketplaceManifest);

    // act & assert
    await assert.rejects(
      () => searchIndexes.open(locations, "market-a", manifestPath),
      InvalidMarketplaceManifestError,
    );
    assert.strictEqual(await fileExists(indexFile), false);
  });

  test("SIDX-05: a catalog deleted after an open makes open reject and drops the memory copy", async (t) => {
    // arrange
    const { locations, manifestPath, indexFile } = await createSearchScope(t);
    const catalogTime = new Date("2026-12-01T00:00:00Z");
    await utimes(manifestPath, catalogTime, catalogTime);
    const catalogBytes = await readFile(manifestPath, "utf8");
    const readCatalog = t.mock.fn<CatalogReader>(loadMarketplaceManifest);
    const searchIndexes = createSearchIndexStore(readCatalog);
    await searchIndexes.open(locations, "market-a", manifestPath);
    await rm(manifestPath);

    // act
    const openError = await searchIndexes.open(locations, "market-a", manifestPath).then(
      () => undefined,
      (error: unknown) => error,
    );
    await rm(indexFile);
    await writeFile(manifestPath, catalogBytes, "utf8");
    await utimes(manifestPath, catalogTime, catalogTime);
    await searchIndexes.open(locations, "market-a", manifestPath);

    // assert
    assert.ok(openError instanceof Error);
    assert.strictEqual((openError as NodeJS.ErrnoException).code, "ENOENT");
    assert.strictEqual(readCatalog.mock.callCount(), 3);
  });

  test("SPD-01: open answers from the catalog alone and never reads a plugin directory", async (t) => {
    // arrange
    const { locations, manifestPath } = await createSearchScope(t, [
      { name: "missing", description: "Catalog missing tool" },
      { name: "present", description: "Catalog present tool" },
    ]);
    const pluginManifest = path.join(
      path.dirname(path.dirname(manifestPath)),
      "plugins",
      "present",
      ".claude-plugin",
      "plugin.json",
    );
    await mkdir(path.dirname(pluginManifest), { recursive: true });
    await writeFile(
      pluginManifest,
      JSON.stringify({ name: "present", description: "From plugin.json" }),
      "utf8",
    );
    const searchIndexes = createSearchIndexStore(loadMarketplaceManifest);

    // act
    const index = await searchIndexes.open(locations, "market-a", manifestPath);

    // assert
    assert.deepStrictEqual(index.candidates(["catalog"]), [
      {
        scope: "project",
        marketplace: "market-a",
        name: "missing",
        description: "Catalog missing tool",
      },
      {
        scope: "project",
        marketplace: "market-a",
        name: "present",
        description: "Catalog present tool",
      },
    ]);
    assert.deepStrictEqual(index.candidates(["json"]), []);
  });

  test("SIDX-01: the process-wide store searches no tag or keyword of a catalog entry", async (t) => {
    // arrange
    const taggedEntry = {
      name: "alpha-tool",
      description: "Formats alpha files",
      tags: ["needle"],
      keywords: ["needle"],
    };
    const { locations, manifestPath } = await createSearchScope(t, [taggedEntry]);

    // act
    const index = await searchIndexStore.open(locations, "market-a", manifestPath);

    // assert
    assert.deepStrictEqual(index.candidates(["needle"]), []);
    assert.deepStrictEqual(index.candidates(["alpha"]), [
      {
        scope: "project",
        marketplace: "market-a",
        name: "alpha-tool",
        description: "Formats alpha files",
      },
    ]);
  });
});
