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

/**
 * MM-1: `marketplace.json` shape. Required: string `name`, array `plugins`.
 * Optional: boolean `strict` (default true per MM-5), `owner.name`. The loader
 * also refuses a plugin name that repeats (D-PS-16).
 *
 * The schema only validates the top-level `strict` field's presence and type,
 * and no consumer reads it. The resolver reads an entry's own `strict`: with
 * `strict: false` beside a `plugin.json`, an entry that declares a component
 * key makes the plugin unavailable (D-RG2-03). Otherwise the resolver takes
 * the MM-5 union. The type of each field of an entry is checked by
 * `entryFault`, which refuses the entry and not the catalog (D-CPL5-08).
 */
const MARKETPLACE_SCHEMA = Type.Object({
  name: Type.String(),
  plugins: Type.Array(PLUGIN_ENTRY_SCHEMA),
  strict: Type.Optional(Type.Boolean()),
  allowCrossMarketplaceDependenciesOn: Type.Optional(Type.Array(Type.String())),
  owner: Type.Optional(
    Type.Object({
      name: Type.String(),
    }),
  ),
});

export type MarketplaceManifest = Type.Static<typeof MARKETPLACE_SCHEMA>;

/** Two read-only views of one validated manifest load. */
export interface MarketplaceManifestDocument {
  readonly manifest: Readonly<MarketplaceManifest>;
  /** Complete parsed JSON, with each refused entry as its author wrote it. */
  readonly comparisonJson: string;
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
function declaredPluginRoot(document: object): string | undefined {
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
function entrySourceUnderRoot(source: unknown, pluginRoot: string | undefined): unknown {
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

function underRoot(item: unknown, pluginRoot: string | undefined): unknown {
  if (!isObject(item)) {
    return item;
  }

  const source = entrySourceUnderRoot(item.source, pluginRoot);
  return source === item.source ? item : { ...item, source };
}

/**
 * D-CPL5-08: puts a stub in the place of each entry that has a fault, so one bad
 * entry does not refuse the catalog. The stub's `source` is the shape that
 * `test/architecture/partial-vocabulary-guard.test.ts` counts. The stub keeps
 * the author's `dependencies`, because prune must not read a refused entry as
 * one that needs nothing.
 */
function refuseFaultyEntries(raw: unknown): unknown {
  if (!isObject(raw) || !Array.isArray(raw.plugins)) {
    return raw;
  }

  const pluginRoot = declaredPluginRoot(raw);
  const plugins: unknown[] = [];
  let refused = 0;
  for (const item of raw.plugins as readonly unknown[]) {
    const entry = underRoot(item, pluginRoot);
    const fault = isObject(entry) ? entryFault(entry) : undefined;
    if (!isObject(entry) || fault === undefined) {
      plugins.push(entry);
      continue;
    }

    refused += 1;
    if (typeof entry.name === "string" && entry.name.length > 0) {
      plugins.push({
        name: entry.name,
        source: { source: "unsupported" },
        ...("dependencies" in entry && { dependencies: entry.dependencies }),
        [ENTRY_FAULT]: fault,
      });
    }
  }

  if (refused > 0) {
    hookDebugLog(`Refused ${refused} invalid entries of a marketplace.json.`, "plugins");
  }

  return { ...raw, plugins };
}

/**
 * D-PS-16: the position of the first entry whose name an earlier entry has, or
 * -1. A name finds one plugin in every command, so a catalog that repeats one
 * is malformed.
 */
function repeatedNameIndex(plugins: MarketplaceManifest["plugins"]): number {
  const names = new Set<string>();
  return plugins.findIndex(({ name }) => {
    const repeated = names.has(name);
    names.add(name);
    return repeated;
  });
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
  parsed = refuseFaultyEntries(parsed);
  if (!MARKETPLACE_VALIDATOR.Check(parsed)) {
    const validationErrors = MARKETPLACE_VALIDATOR.Errors(parsed);
    const detail = validationErrors
      .slice(0, 1)
      .map((error) => `${error.instancePath || "<root>"}: ${error.message}`)
      .join("");
    throw new InvalidMarketplaceManifestError(`marketplace.json schema invalid: ${detail}`);
  }

  const repeated = repeatedNameIndex(parsed.plugins);
  if (repeated !== -1) {
    throw new InvalidMarketplaceManifestError(
      `marketplace.json schema invalid: /plugins/${repeated}/name: duplicate plugin name "${parsed.plugins[repeated]?.name}"`,
    );
  }

  return { manifest: parsed, comparisonJson };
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
 * (D-02). The result is the raw parse returned BY REFERENCE -- callers MUST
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
