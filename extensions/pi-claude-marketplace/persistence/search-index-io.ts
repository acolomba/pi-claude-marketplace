// persistence/search-index-io.ts
//
// SIDX-02 / SIDX-04 / SIDX-05: the file and memory store of the plugin search
// index. Each catalog a scope records has one index file,
// `ScopedLocations.searchIndexFile`, and the store keeps one memory copy per
// index file path. `open` takes the catalog's size and modification time, then
// answers from the memory copy, else from the file, when either was built from
// the same catalog path at that stamp; otherwise it rebuilds from the catalog.
// The memory copy is used without a look at the file. The stamp is taken again
// after the catalog read, and a catalog that changed meanwhile gets no file and
// no memory copy (SIDX-04). A save that fails goes to the debug log, and the
// memory copy still answers.
//
// `refresh` is the step a lifecycle command runs after its state save. It
// rebuilds whatever the file held, and it never rejects: a failure goes to the
// debug log, so the command's committed result stands (SIDX-03, NFR-3).
// `drop`, which `marketplace remove` and `reset` run, deletes the memory copy
// and the file under the same rule.
//
// The catalog's entries come through `loadMarketplaceManifest`, the one
// manifest seam, so an entry that the seam replaces with a stub keeps only its
// name.

import { createHash } from "node:crypto";
import { readFile, rm, stat } from "node:fs/promises";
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

// The index file has two lines: this header, then the payload. The header
// comes first, so a file of another catalog or stamp is refused before its
// payload is parsed.
//
// Raise schemaVersion whenever the indexed fields, the word rules, or this
// file's format change: a saved MiniSearch index records neither its fields
// nor its word rules, and it loads under other options without an error
// (SIDX-05, D-PS-01).
const SEARCH_INDEX_HEADER_VALIDATOR = Compile(
  Type.Object({
    schemaVersion: Type.Literal(2),
    manifestPath: Type.String(),
    stamp: Type.Object({ size: Type.Number(), mtimeMs: Type.Number() }),
    digest: Type.String(),
  }),
);

const SEARCH_INDEX_PAYLOAD_VALIDATOR = Compile(
  Type.Object({
    entries: Type.Array(
      Type.Object({ name: Type.String(), description: Type.Optional(Type.String()) }),
    ),
    index: Type.Unknown(),
  }),
);

const LOG_TAG = "search-index";

interface CatalogStamp {
  readonly size: number;
  readonly mtimeMs: number;
}

interface MemoryCopy {
  readonly manifestPath: string;
  readonly stamp: CatalogStamp;
  readonly index: SearchIndex;
}

/** The index file, the catalog it is built from, and whose index it is. */
interface IndexTarget {
  readonly indexFile: string;
  readonly origin: SearchOrigin;
  readonly manifestPath: string;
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
  /**
   * Deletes the memory copy and the file of a marketplace's index. It never
   * rejects, because its callers run after their command has committed
   * (SIDX-03, SIDX-05).
   */
  drop(locations: ScopedLocations, marketplace: string): Promise<void>;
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

async function targetOf(
  locations: ScopedLocations,
  marketplace: string,
  manifestPath: string,
): Promise<IndexTarget> {
  return {
    indexFile: await locations.searchIndexFile(marketplace),
    origin: { scope: locations.scope, marketplace },
    manifestPath,
  };
}

// The digest is the SHA-256 of the payload line's text. It detects a damaged
// or hand-edited payload, which can load without an error and then make the
// search throw or miss plugins (SIDX-05). It is no defense against someone who
// can write the scope directory, because that writer can rewrite the digest too.
function digestOf(payloadText: string): string {
  return createHash("sha256").update(payloadText).digest("hex");
}

// A missing or unparsable file is rebuilt (SIDX-05), so each step answers
// undefined in place of throwing.
async function readIndexLines(
  indexFile: string,
): Promise<{ readonly headerText: string; readonly payloadText: string } | undefined> {
  let text: string;
  try {
    text = await readFile(indexFile, "utf8");
  } catch {
    return undefined;
  }

  const newline = text.indexOf("\n");
  return newline === -1
    ? undefined
    : { headerText: text.slice(0, newline), payloadText: text.slice(newline + 1) };
}

function parsedJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

async function readSavedIndex(
  target: IndexTarget,
  stamp: CatalogStamp | undefined,
): Promise<{ readonly stamp: CatalogStamp; readonly index: SearchIndex } | undefined> {
  const lines = await readIndexLines(target.indexFile);
  if (lines === undefined) {
    return undefined;
  }

  const header = parsedJson(lines.headerText);
  if (
    !SEARCH_INDEX_HEADER_VALIDATOR.Check(header) ||
    header.manifestPath !== target.manifestPath ||
    !isDeepStrictEqual(header.stamp, stamp) ||
    header.digest !== digestOf(lines.payloadText)
  ) {
    return undefined;
  }

  const payload = parsedJson(lines.payloadText);
  if (!SEARCH_INDEX_PAYLOAD_VALIDATOR.Check(payload)) {
    return undefined;
  }

  const index = loadSearchIndex(target.origin, payload.entries, payload.index);
  return index === undefined ? undefined : { stamp: header.stamp, index };
}

// A save that fails leaves the memory copy to answer, so the query still works.
async function save(target: IndexTarget, stamp: CatalogStamp, index: SearchIndex): Promise<void> {
  try {
    // No indentation: it would make the file about three times larger.
    const payloadText = JSON.stringify({ entries: index.entries, index: index.savedIndex() });
    const headerText = JSON.stringify({
      schemaVersion: 2,
      manifestPath: target.manifestPath,
      stamp,
      digest: digestOf(payloadText),
    });
    await atomicWriteText(target.indexFile, `${headerText}\n${payloadText}`);
  } catch (err) {
    hookDebugLog(
      `search index save failed for ${target.origin.scope}/${target.origin.marketplace}: ${errorMessage(err)}`,
      LOG_TAG,
    );
  }
}

// The stamp must describe the bytes that were indexed, so a catalog
// that changed or vanished during the build keeps no file and no memory copy.
async function rebuild(
  readCatalog: CatalogReader,
  memory: Map<string, MemoryCopy>,
  target: IndexTarget,
  before: CatalogStamp | undefined,
): Promise<SearchIndex> {
  memory.delete(target.indexFile);
  const catalog = await readCatalog(target.manifestPath);
  const index = buildSearchIndex(target.origin, catalog.plugins);
  const after = await stampOf(target.manifestPath);
  if (after !== undefined && isDeepStrictEqual(after, before)) {
    await save(target, after, index);
    memory.set(target.indexFile, { manifestPath: target.manifestPath, stamp: after, index });
  }

  return index;
}

// fallow-ignore-next-line unused-export -- searchIndexStore below composes it in production, and the store test composes it over temporary directories.
export function createSearchIndexStore(
  readCatalog: (manifestPath: string) => Promise<{ readonly plugins: readonly SearchEntry[] }>,
): SearchIndexStore {
  // Keyed by the absolute index file path, so scopes and temporary homes that
  // share a marketplace name never share a copy.
  const memory = new Map<string, MemoryCopy>();
  return {
    async open(
      locations: ScopedLocations,
      marketplace: string,
      manifestPath: string,
    ): Promise<SearchIndex> {
      const target = await targetOf(locations, marketplace, manifestPath);
      const stamp = await stampOf(manifestPath);
      const copy = memory.get(target.indexFile);
      if (copy?.manifestPath === manifestPath && isDeepStrictEqual(copy.stamp, stamp)) {
        return copy.index;
      }

      const saved = await readSavedIndex(target, stamp);
      if (saved !== undefined) {
        memory.set(target.indexFile, { manifestPath, ...saved });
        return saved.index;
      }

      return rebuild(readCatalog, memory, target, stamp);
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

        await rebuild(
          readCatalog,
          memory,
          await targetOf(locations, marketplace, record.manifestPath),
          await stampOf(record.manifestPath),
        );
      } catch (err) {
        hookDebugLog(
          `search index refresh failed for ${marketplace}: ${errorMessage(err)}`,
          LOG_TAG,
        );
      }
    },

    async drop(locations: ScopedLocations, marketplace: string): Promise<void> {
      try {
        const indexFile = await locations.searchIndexFile(marketplace);
        memory.delete(indexFile);
        // No `recursive`: the store never writes a directory at this path.
        await rm(indexFile, { force: true });
      } catch (err) {
        hookDebugLog(`search index drop failed for ${marketplace}: ${errorMessage(err)}`, LOG_TAG);
      }
    },
  };
}

export const searchIndexStore: SearchIndexStore = createSearchIndexStore(loadMarketplaceManifest);
