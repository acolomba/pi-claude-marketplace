// persistence/search-index-io.ts
//
// SIDX-02 / SIDX-05: the file store of the plugin search index. Each catalog a
// scope records has one index file, `ScopedLocations.searchIndexFile`. `open`
// answers from that file only when it was built from the same catalog path at
// the catalog's current size and modification time; any other file is rebuilt
// from the catalog. The stamp is taken again after the catalog read, and a
// catalog that changed meanwhile gets no file (WR-01).
//
// `refresh` is the step a lifecycle command runs after its state save. It
// rebuilds whatever the file held, and it never rejects: a failure goes to the
// debug log, so the command's committed result stands (SIDX-03, NFR-3).
//
// The catalog's entries come through `loadMarketplaceManifest`, the one
// manifest seam, so an entry that the seam replaces with a stub keeps only its
// name.

import { readFile, stat } from "node:fs/promises";
import { isDeepStrictEqual } from "node:util";

import Type from "typebox";
import { Compile } from "typebox/compile";

import { loadMarketplaceManifest } from "../domain/manifest.ts";
import { buildSearchIndex, loadSearchIndex } from "../domain/search-index.ts";
import { atomicWriteText } from "../shared/atomic-json.ts";
import { hookDebugLog } from "../shared/debug-log.ts";
import { errorMessage } from "../shared/errors.ts";
import { ownValue } from "../shared/own-key.ts";

import { loadState } from "./state-io.ts";

import type { SearchEntry, SearchIndex, SearchOrigin } from "../domain/search-index.ts";
import type { ScopedLocations } from "./locations.ts";

// Raise schemaVersion whenever the indexed fields, the word rules, or this
// envelope change: a saved MiniSearch index records neither its fields nor its
// word rules, and it loads under other options without an error (SIDX-05,
// D-PS-01).
const SEARCH_INDEX_FILE_SCHEMA = Type.Object({
  schemaVersion: Type.Literal(1),
  manifestPath: Type.String(),
  stamp: Type.Object({ size: Type.Number(), mtimeMs: Type.Number() }),
  entries: Type.Array(
    Type.Object({ name: Type.String(), description: Type.Optional(Type.String()) }),
  ),
  index: Type.Unknown(),
});
const SEARCH_INDEX_FILE_VALIDATOR = Compile(SEARCH_INDEX_FILE_SCHEMA);

const LOG_TAG = "search-index";

interface CatalogStamp {
  readonly size: number;
  readonly mtimeMs: number;
}

type CatalogReader = (
  manifestPath: string,
) => Promise<{ readonly plugins: readonly SearchEntry[] }>;

/** The search index of each recorded catalog, kept in a file under the scope. */
export interface SearchIndexStore {
  /**
   * Returns the index of the catalog at `manifestPath`, from its file when the
   * file is current, else rebuilt. Rejects with the reader's own error when
   * the catalog cannot be read.
   */
  open(locations: ScopedLocations, marketplace: string, manifestPath: string): Promise<SearchIndex>;
  /** Rebuilds and saves the index of a recorded marketplace; never rejects (SIDX-03). */
  refresh(locations: ScopedLocations, marketplace: string): Promise<void>;
}

async function stampOf(manifestPath: string): Promise<CatalogStamp | undefined> {
  try {
    const { size, mtimeMs } = await stat(manifestPath);
    return { size, mtimeMs };
  } catch {
    // A catalog that cannot be stat'ed has no stamp, so no file can match it.
    return undefined;
  }
}

async function readSavedIndex(
  indexFile: string,
  origin: SearchOrigin,
  manifestPath: string,
  stamp: CatalogStamp | undefined,
): Promise<SearchIndex | undefined> {
  let envelope: unknown;
  try {
    envelope = JSON.parse(await readFile(indexFile, "utf8"));
  } catch {
    // A missing or unparsable file is rebuilt (SIDX-05).
    return undefined;
  }

  if (
    !SEARCH_INDEX_FILE_VALIDATOR.Check(envelope) ||
    envelope.manifestPath !== manifestPath ||
    !isDeepStrictEqual(envelope.stamp, stamp)
  ) {
    return undefined;
  }

  return loadSearchIndex(origin, envelope.entries, envelope.index);
}

// WR-01: the stamp must describe the bytes that were indexed, so a catalog
// that changed or vanished during the build gets no file.
async function saveWhenUnchanged(
  indexFile: string,
  manifestPath: string,
  before: CatalogStamp | undefined,
  index: SearchIndex,
): Promise<void> {
  const after = await stampOf(manifestPath);
  if (after === undefined || !isDeepStrictEqual(after, before)) {
    return;
  }

  // One line: indentation would make the file about three times larger.
  await atomicWriteText(
    indexFile,
    JSON.stringify({
      schemaVersion: 1,
      manifestPath,
      stamp: after,
      entries: index.entries,
      index: index.savedIndex(),
    }),
  );
}

async function rebuild(
  readCatalog: CatalogReader,
  indexFile: string,
  origin: SearchOrigin,
  manifestPath: string,
  before: CatalogStamp | undefined,
): Promise<SearchIndex> {
  const catalog = await readCatalog(manifestPath);
  const index = buildSearchIndex(origin, catalog.plugins);
  await saveWhenUnchanged(indexFile, manifestPath, before, index);
  return index;
}

// fallow-ignore-next-line unused-export -- searchIndexStore below composes it in production, and the store test composes it over temporary directories.
export function createSearchIndexStore(
  readCatalog: (manifestPath: string) => Promise<{ readonly plugins: readonly SearchEntry[] }>,
): SearchIndexStore {
  return {
    async open(
      locations: ScopedLocations,
      marketplace: string,
      manifestPath: string,
    ): Promise<SearchIndex> {
      const indexFile = await locations.searchIndexFile(marketplace);
      const origin: SearchOrigin = { scope: locations.scope, marketplace };
      const stamp = await stampOf(manifestPath);
      return (
        (await readSavedIndex(indexFile, origin, manifestPath, stamp)) ??
        rebuild(readCatalog, indexFile, origin, manifestPath, stamp)
      );
    },

    async refresh(locations: ScopedLocations, marketplace: string): Promise<void> {
      try {
        const state = await loadState(locations.extensionRoot);
        const record = ownValue(state.marketplaces, marketplace);
        if (record === undefined) {
          hookDebugLog(
            `search index refresh skipped: ${locations.scope} records no marketplace ${marketplace}`,
            LOG_TAG,
          );
          return;
        }

        const indexFile = await locations.searchIndexFile(marketplace);
        const origin: SearchOrigin = { scope: locations.scope, marketplace };
        await rebuild(
          readCatalog,
          indexFile,
          origin,
          record.manifestPath,
          await stampOf(record.manifestPath),
        );
      } catch (err) {
        hookDebugLog(
          `search index refresh failed for ${marketplace}: ${errorMessage(err)}`,
          LOG_TAG,
        );
      }
    },
  };
}

export const searchIndexStore: SearchIndexStore = createSearchIndexStore(loadMarketplaceManifest);
