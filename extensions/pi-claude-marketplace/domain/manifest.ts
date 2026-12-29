// domain/manifest.ts
//
// Top-level `marketplace.json` schema (PRD §6.3 MM-1). The `plugins` array
// contains entries shaped per `domain/components/plugin.ts` PLUGIN_ENTRY_SCHEMA.
//
// D-05 + D-07: TypeBox JIT compilation runs at module load. The import path
// is `typebox/compile` (the package is `typebox` with no scope).

import { readFile } from "node:fs/promises";

import Type from "typebox";
import { Compile } from "typebox/compile";

import { hookDebugLog } from "../shared/debug-log.ts";
import { InvalidMarketplaceManifestError } from "../shared/errors.ts";

import { entryFault, PLUGIN_ENTRY_SCHEMA, type PluginEntry } from "./components/plugin.ts";
import { createManifestCache } from "./manifest-cache.ts";
import { refusedNameCharacter } from "./name.ts";

/**
 * MM-1 / D-CPL5-08: the shape of `marketplace.json`. Claude Code refuses the same catalogs: one with
 * no `owner` or no `plugins` list, and one whose own field has another type. A field that this
 * schema does not name, `renames` included, never refuses a catalog. The loader also refuses a
 * plugin name that repeats (D-PS-16).
 */
const MARKETPLACE_SCHEMA = Type.Object({
  name: Type.String(),
  plugins: Type.Array(PLUGIN_ENTRY_SCHEMA),
  owner: Type.Object({
    name: Type.String({ minLength: 1 }),
    email: Type.Optional(Type.String()),
    url: Type.Optional(Type.String()),
  }),
  $schema: Type.Optional(Type.String()),
  description: Type.Optional(Type.String()),
  version: Type.Optional(Type.String()),
  metadata: Type.Optional(
    Type.Object({
      description: Type.Optional(Type.String()),
      version: Type.Optional(Type.String()),
      pluginRoot: Type.Optional(Type.String()),
    }),
  ),
  // Any value passes so a bad map cannot refuse the catalog. See catalog-renames.ts (D-CPL5-08, D-CPL5-09).
  renames: Type.Optional(Type.Unknown()),
  forceRemoveDeletedPlugins: Type.Optional(Type.Boolean()),
  allowCrossMarketplaceDependenciesOn: Type.Optional(Type.Array(Type.String())),
});

export type MarketplaceManifest = Type.Static<typeof MARKETPLACE_SCHEMA>;

/** Two read-only views of one validated manifest load. */
export interface MarketplaceManifestDocument {
  readonly manifest: Readonly<MarketplaceManifest>;
  /** Complete parsed JSON, with each refused entry as its author wrote it. */
  readonly comparisonJson: string;
  /** Items with no usable name. No command shows these entries. */
  readonly leftOutEntries: number;
}

/** JIT-compiled validator (D-07). Call its `Check` (or coercing `Parse`) method. */
const MARKETPLACE_VALIDATOR = Compile(MARKETPLACE_SCHEMA);

/** The key that holds the fault of a refused entry. No JSON text can hold it. */
// fallow-ignore-next-line unused-export -- only the tests of the readers build a refused entry by hand
export const ENTRY_FAULT: unique symbol = Symbol("entry fault");

/** The fault that made the reader refuse this entry, or undefined. */
export function entryFaultOf(entry: PluginEntry): string | undefined {
  return (entry as PluginEntry & { readonly [ENTRY_FAULT]?: string })[ENTRY_FAULT];
}

function isObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const BARE_SOURCE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/u;

function withoutTrailingSlashes(text: string): string {
  let end = text.length;
  while (text[end - 1] === "/") {
    end -= 1;
  }

  return text.slice(0, end);
}

/** D-CPL5-08: Like Claude Code, treat an invalid root path as absent and accept the catalog. */
export function declaredPluginRoot(document: object): string | undefined {
  const metadata: unknown = "metadata" in document ? document.metadata : undefined;
  const root = isObject(metadata) ? metadata.pluginRoot : undefined;
  if (typeof root !== "string" || root.startsWith("/") || /[\\:]/u.test(root)) {
    return undefined;
  }

  const folder = withoutTrailingSlashes(root).replace(/^\.\//u, "");
  const parts = folder.split("/");
  return folder === "." || !parts.some((part) => part === "" || part === "." || part === "..")
    ? folder
    : undefined;
}

/** D-CPL5-08: `source` as a path, when it is one bare word and the catalog names a plugin root. */
export function entrySourceUnderRoot(source: unknown, pluginRoot: string | undefined): unknown {
  if (
    pluginRoot === undefined ||
    typeof source !== "string" ||
    source.includes("..") ||
    !BARE_SOURCE.test(source)
  ) {
    return source;
  }

  return pluginRoot === "." ? `./${source}` : `./${pluginRoot}/${source}`;
}

function underRoot(item: NamedEntry, pluginRoot: string | undefined): NamedEntry {
  const source = entrySourceUnderRoot(item.source, pluginRoot);
  return source === item.source ? item : { ...item, source };
}

type NamedEntry = Readonly<Record<string, unknown>> & { readonly name: string };

/** Whether an item of `plugins` is an entry that a command can name (D-CPL5-08). */
function hasUsableName(entry: unknown): entry is NamedEntry {
  return (
    isObject(entry) &&
    typeof entry.name === "string" &&
    entry.name !== "" &&
    refusedNameCharacter(entry.name) === undefined
  );
}

function checkEntries(raw: unknown): {
  readonly catalog: unknown;
  readonly items: readonly unknown[];
  readonly leftOutEntries: number;
} {
  if (!isObject(raw) || !Array.isArray(raw.plugins)) {
    return { catalog: raw, items: [], leftOutEntries: 0 };
  }

  const items = raw.plugins as readonly unknown[];
  const pluginRoot = declaredPluginRoot(raw);
  const plugins: unknown[] = [];
  let refused = 0;
  for (const item of items) {
    if (!hasUsableName(item)) {
      continue;
    }

    const entry = underRoot(item, pluginRoot);
    const fault = entryFault(entry);
    if (fault === undefined) {
      plugins.push(entry);
      continue;
    }

    // Prune still needs the dependencies of a refused entry.
    refused += 1;
    plugins.push({
      name: entry.name,
      source: { source: "unsupported" },
      ...("dependencies" in entry && { dependencies: entry.dependencies }),
      [ENTRY_FAULT]: fault,
    });
  }

  const leftOutEntries = items.length - plugins.length;
  if (leftOutEntries > 0) {
    hookDebugLog(
      `Left out ${leftOutEntries} entries of a marketplace.json with no usable name.`,
      "plugins",
    );
  }

  if (refused > 0) {
    hookDebugLog(`Refused ${refused} invalid entries of a marketplace.json.`, "plugins");
  }

  return { catalog: { ...raw, plugins }, items, leftOutEntries };
}

/**
 * D-PS-16: the first entry whose name an earlier entry has, by its position in the file. A name
 * finds one plugin in every command, so a catalog that repeats one is malformed, also when a
 * field of one of the two entries is refused.
 */
function repeatedNameFault(items: readonly unknown[]): string | undefined {
  const names = new Set<string>();
  for (const [index, item] of items.entries()) {
    if (!hasUsableName(item)) {
      continue;
    }

    if (names.has(item.name)) {
      return `/plugins/${index}/name: duplicate plugin name "${item.name}"`;
    }

    names.add(item.name);
  }

  return undefined;
}

/**
 * NFR-8 / D-14: the sole marketplace.json read+parse+validate. This is the ONLY
 * marketplace.json file read in the repo (CACHE-06) and the injected loader
 * behind the cache. Unchanged entries retain the RAW JSON.parse value (WR-01),
 * including key order and extra fields (`info.ts` reads `parsed.description`).
 * The comparison text preserves every parsed field. An entry with a field of a
 * wrong type becomes a stub that holds only its name, its `dependencies`, and
 * its fault, or is dropped when it has no name (D-CPL5-08).
 * Keep this focused on path-based reads only: no cache state, invalidation, or
 * caller-specific error wrapping belongs here.
 */
async function loadMarketplaceManifestUncached(
  manifestPath: string,
): Promise<MarketplaceManifestDocument> {
  const raw = await readFile(manifestPath, "utf8");

  // D-48-B: malformed JSON throws SyntaxError from JSON.parse; re-throw it as a
  // typed InvalidMarketplaceManifestError (carrying the original as cause) so
  // consumers narrow on instanceof instead of sniffing for SyntaxError.
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err: unknown) {
    throw new InvalidMarketplaceManifestError(
      `marketplace.json is not valid JSON: ${String(err)}`,
      {
        cause: err,
      },
    );
  }

  const comparisonJson = JSON.stringify(parsed);
  const { catalog, items, leftOutEntries } = checkEntries(parsed);
  parsed = catalog;
  if (!MARKETPLACE_VALIDATOR.Check(parsed)) {
    const validationErrors = MARKETPLACE_VALIDATOR.Errors(parsed);
    const detail = validationErrors
      .slice(0, 1)
      .map((error) => `${error.instancePath || "<root>"}: ${error.message}`)
      .join("");
    throw new InvalidMarketplaceManifestError(`marketplace.json schema invalid: ${detail}`);
  }

  const repeated = repeatedNameFault(items);
  if (repeated !== undefined) {
    throw new InvalidMarketplaceManifestError(`marketplace.json schema invalid: ${repeated}`);
  }

  return { manifest: parsed, comparisonJson, leftOutEntries };
}

/**
 * Process-lifetime singleton memoizing the seam (D-01: one module-level cache,
 * no reset hook). Keyed per-path by the file identity; cold again after /reload.
 */
const manifestCache = createManifestCache(loadMarketplaceManifestUncached);

/**
 * NFR-8 / D-14: single domain seam for reading marketplace manifests.
 *
 * Memoized (D-01..D-04): a second read of an unchanged manifest performs only a
 * `stat` and serves the prior parse; a changed file reloads; parse/
 * validate failures are negative-cached and re-thrown as the same Error until
 * the file changes; a stat failure falls through to the loader on every read
 * (D-02). The cached result is returned BY REFERENCE -- callers MUST
 * treat it as READ-ONLY (D-03; mutation would corrupt every later cache hit).
 */
export async function loadMarketplaceManifest(manifestPath: string): Promise<MarketplaceManifest> {
  return (await loadMarketplaceManifestDocument(manifestPath)).manifest;
}

/** Returns the cached resolver view and complete comparison text from the same read. */
export function loadMarketplaceManifestDocument(
  manifestPath: string,
): Promise<MarketplaceManifestDocument> {
  // The cache retains the document returned by its sole loader without changing it.
  return manifestCache.load(manifestPath) as Promise<MarketplaceManifestDocument>;
}
