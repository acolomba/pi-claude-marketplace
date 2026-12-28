// shared/completion-cache.ts
//
// The one status cache of the extension (SCACHE-01), in memory and in one file
// for each scope and marketplace. `list`, `search`, the plugin browser, the
// plugin list tool, and the completions read it.
//
// It holds facts and never a finished row: for each catalog position, what the
// plugin files of that entry say (D-PS-13). Each reader composes its rows from
// the facts, the install records, and the config, which it reads on every run.
//
// `orchestrators/plugin/candidate-facts.ts` is the one reader and writer. It
// adds the facts that a run needed and the cache did not have.
//
//   - Check: each open takes the check values: the catalog file, the root
//     folder of the marketplace, the folder of the plugin clones, the source in
//     the marketplace record, and the MCP implementation. An entry in memory or in
//     the file serves only while they are equal, and for ten minutes at most
//     (D-PS-14). So no command's correctness depends on a drop. The root folder
//     shows a refresh that moved the checkout away and put it back: a plugin
//     that was read in between looked as if its files were missing.
//   - Coarse clocks: facts that were read in the same clock step as a change
//     are not kept, because the next change could move no check value
//     (D-PS-14, `shared/file-identity.ts`).
//   - Failures: no failed read or write of the cache file reaches the caller,
//     and a catalog that cannot be read stores nothing (SCACHE-05).
//   - Format: a change of what a fact means must raise the format number of the
//     file. A file of another format is ignored, and the next save replaces it.
//
// The module lives in shared/ because edge/ hands the cache on and
// orchestrators/ fill and drop it, and edge/ must not import persistence/
// (D-v1.0-01-11). shared/ MUST NOT import from any other extension folder
// (eslint BLOCK C) except platform/ for Pi API types, and this module takes
// only one type from it (`ActiveMcpImplementation`).

import { createHash } from "node:crypto";
import { readFile, stat, unlink } from "node:fs/promises";
import path from "node:path";

import Type from "typebox";
import { Compile } from "typebox/compile";

import { writeCacheJson } from "./atomic-json.ts";
import { hookDebugLog } from "./debug-log.ts";
import { errorMessage } from "./errors.ts";
import { canHideNextChange, fileIdentity } from "./file-identity.ts";

import type { ActiveMcpImplementation } from "../platform/pi-api.ts";
import type { FileStats } from "./file-identity.ts";

// ---------------------------------------------------------------------------
// Plugin facts file (D-PS-13).
// ---------------------------------------------------------------------------

const PLUGIN_FACT_SCHEMA = Type.Union([
  Type.Object({ kind: Type.Literal("cold") }, { additionalProperties: false }),
  Type.Object(
    {
      kind: Type.Literal("failed"),
      reason: Type.Union([
        Type.Literal("invalid manifest"),
        Type.Literal("permission denied"),
        Type.Literal("source missing"),
        Type.Literal("unparseable"),
        Type.Literal("unreadable"),
      ]),
    },
    { additionalProperties: false },
  ),
  Type.Object(
    {
      kind: Type.Literal("resolved"),
      state: Type.Union([
        Type.Literal("installable"),
        Type.Literal("partially-available"),
        Type.Literal("unavailable"),
      ]),
      unsupported: Type.Array(Type.String()),
      reasons: Type.Array(
        Type.Union([
          Type.Literal("invalid manifest"),
          Type.Literal("lsp"),
          Type.Literal("malformed mcp"),
          Type.Literal("options not set"),
          Type.Literal("source missing"),
          Type.Literal("unparseable"),
          Type.Literal("unreadable manifest"),
          Type.Literal("unsupported component"),
          Type.Literal("unsupported hooks"),
          Type.Literal("unsupported mcp"),
          Type.Literal("unsupported source"),
        ]),
      ),
      displayName: Type.Optional(Type.String()),
      description: Type.Optional(Type.String()),
      version: Type.Optional(Type.String()),
    },
    { additionalProperties: false },
  ),
]);

/**
 * What the plugin files of one catalog entry say, as a row needs it: not
 * downloaded, failed with its reason, or resolved. The reasons of a resolved
 * plugin say why it is unavailable. No install record and no config goes into a
 * fact, which can hold the version, display name and description (D-CPL5-05).
 */
export type PluginFact = Type.Static<typeof PLUGIN_FACT_SCHEMA>;

const PLUGIN_FACTS_FILE_SCHEMA = Type.Object({
  schemaVersion: Type.Literal(10),
  checkedAt: Type.Number(),
  stamp: Type.String(),
  // The record must be closed: an open one accepts a key that its pattern refuses.
  facts: Type.Record(Type.String({ pattern: "^(0|[1-9][0-9]*)$" }), PLUGIN_FACT_SCHEMA, {
    additionalProperties: false,
  }),
});
const PLUGIN_FACTS_VALIDATOR = Compile(PLUGIN_FACTS_FILE_SCHEMA);

/** How long a fact serves, for a change that no check value shows (D-PS-14). */
const PLUGIN_FACTS_TTL_MS = 10 * 60 * 1000;

/** The longest version that is kept, so that the cache grows only with the catalog (D-PS-14). */
const LONGEST_KEPT_VERSION = 256;
const LONGEST_KEPT_DISPLAY_NAME = 256;
const LONGEST_KEPT_DESCRIPTION = 1024;

// ---------------------------------------------------------------------------
// Plugin facts API.
// ---------------------------------------------------------------------------

/** The cache file of one scope and marketplace, and the values its facts depend on. */
export interface PluginFactsRequest {
  /** The scope's checked `pluginCacheFile` path for the marketplace. */
  readonly cachePath: string;
  /** The `manifestPath` of the marketplace record. */
  readonly catalogPath: string;
  /** The scope's `pluginClonesDir`. */
  readonly clonesDirectory: string;
  readonly marketplaceRoot: string;
  readonly source: unknown;
  readonly mcpImplementation: ActiveMcpImplementation;
}

/** The facts of one scope and marketplace for the check values taken at the open (D-PS-14). */
export interface PluginFacts {
  /** Returns the fact that was kept for a catalog position under the same check values. */
  get(position: number): Promise<PluginFact | undefined>;
  /** Collects a fact for `save`, unless its version, display name or description is too long (D-CPL5-05). */
  add(position: number, fact: PluginFact): void;
  /** Takes the check values again and answers whether they are those of the open. */
  isCurrent(): Promise<boolean>;
  /**
   * Keeps the added facts in memory and in the file. A failed write is logged
   * only. It keeps nothing when a change just after the open could leave the
   * check values as they were; a later run keeps its facts (D-PS-14).
   */
  save(): Promise<void>;
}

interface PluginFactsEntry {
  readonly stamp: string;
  readonly checkedAt: number;
  readonly facts: ReadonlyMap<number, PluginFact>;
}

async function folderStats(folder: string): Promise<FileStats | undefined> {
  try {
    return await stat(folder, { bigint: true });
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") {
      return undefined;
    }

    throw err;
  }
}

/** The catalog file, the marketplace root, and the clones folder, as they are now. */
async function checkedStats(
  request: PluginFactsRequest,
): Promise<readonly (FileStats | undefined)[]> {
  return [
    await stat(request.catalogPath, { bigint: true }),
    await folderStats(request.marketplaceRoot),
    await folderStats(request.clonesDirectory),
  ];
}

/**
 * Returns a hash of the check values. The values hold paths and the source
 * address, which can hold a token, and the file must not copy them (D-PS-14).
 */
function stampOf(request: PluginFactsRequest, checked: readonly (FileStats | undefined)[]): string {
  const values = JSON.stringify([
    ...checked.map((stats) => (stats === undefined ? "absent" : fileIdentity(stats))),
    request.catalogPath,
    request.marketplaceRoot,
    request.source,
    request.mcpImplementation,
  ]);
  return createHash("sha256").update(values).digest("hex");
}

async function readPluginFactsFile(filePath: string): Promise<PluginFactsEntry | undefined> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await readFile(filePath, "utf8"));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") {
      hookDebugLog(
        `plugin cache read failed for ${path.basename(filePath)}: ${errorMessage(err)}`,
        "cache",
      );
    }

    return undefined;
  }

  if (!PLUGIN_FACTS_VALIDATOR.Check(parsed)) {
    return undefined;
  }

  return {
    stamp: parsed.stamp,
    checkedAt: parsed.checkedAt,
    facts: new Map(
      Object.entries(parsed.facts).map(([position, fact]) => [Number(position), fact]),
    ),
  };
}

async function writePluginFactsFile(filePath: string, entry: PluginFactsEntry): Promise<void> {
  try {
    await writeCacheJson(filePath, {
      schemaVersion: 10 as const,
      checkedAt: entry.checkedAt,
      stamp: entry.stamp,
      facts: Object.fromEntries(entry.facts),
    });
  } catch (err) {
    hookDebugLog(
      `plugin cache write failed for ${path.basename(filePath)}: ${errorMessage(err)}`,
      "cache",
    );
  }
}

async function openPluginFactsWithMemory(
  memPluginFacts: Map<string, PluginFactsEntry>,
  request: PluginFactsRequest,
): Promise<PluginFacts> {
  const { cachePath } = request;
  const checkedAt = Date.now();
  const checked = await checkedStats(request);
  const stamp = stampOf(request, checked);
  const keepsNothing = checked.some(
    (stats) => stats !== undefined && canHideNextChange(stats, checkedAt),
  );
  const added = new Map<number, PluginFact>();
  let loading: Promise<PluginFactsEntry | undefined> | undefined;

  function serves(entry: PluginFactsEntry | undefined): entry is PluginFactsEntry {
    return (
      entry?.stamp === stamp &&
      entry.checkedAt <= checkedAt &&
      checkedAt - entry.checkedAt <= PLUGIN_FACTS_TTL_MS
    );
  }

  async function loadServingEntry(): Promise<PluginFactsEntry | undefined> {
    const held = memPluginFacts.get(cachePath);
    if (serves(held)) {
      return held;
    }

    const stored = await readPluginFactsFile(cachePath);
    if (!serves(stored)) {
      return undefined;
    }

    memPluginFacts.set(cachePath, stored);
    return stored;
  }

  return {
    async get(position) {
      loading ??= loadServingEntry();
      return (await loading)?.facts.get(position);
    },
    add(position, fact) {
      if (
        fact.kind === "resolved" &&
        ((fact.version?.length ?? 0) > LONGEST_KEPT_VERSION ||
          (fact.displayName?.length ?? 0) > LONGEST_KEPT_DISPLAY_NAME ||
          (fact.description?.length ?? 0) > LONGEST_KEPT_DESCRIPTION)
      ) {
        return;
      }

      added.set(position, fact);
    },
    async isCurrent() {
      const now = await checkedStats(request).catch(() => undefined);
      return now !== undefined && stampOf(request, now) === stamp;
    },
    async save() {
      if (added.size === 0 || keepsNothing) {
        return;
      }

      // Both tiers: another process may have added facts to the file since.
      const kept = [memPluginFacts.get(cachePath), await readPluginFactsFile(cachePath)].filter(
        serves,
      );
      const entry: PluginFactsEntry = {
        stamp,
        checkedAt: Math.min(checkedAt, ...kept.map((held) => held.checkedAt)),
        facts: new Map([...kept.flatMap((held) => [...held.facts]), ...added]),
      };
      memPluginFacts.set(cachePath, entry);
      await writePluginFactsFile(cachePath, entry);
    },
  };
}

// ---------------------------------------------------------------------------
// Cache drop and owner.
// ---------------------------------------------------------------------------

/** Plugin cache operations shared by readers and targeted invalidators. */
export interface CompletionCache {
  /**
   * Opens the plugin facts of one scope and marketplace. Rejects when the
   * catalog, the marketplace root, or the clones folder cannot be looked at. A
   * folder that does not exist does not reject.
   */
  openPluginFacts(request: PluginFactsRequest): Promise<PluginFacts>;
  /**
   * Removes the facts at `pluginCachePath` from memory and disk. Rejects
   * when the file exists and cannot be removed.
   */
  dropMarketplaceCache(pluginCachePath: string): Promise<void>;
}

/** Creates one CompletionCache with private memory. */
export function createCompletionCache(): CompletionCache {
  const memPluginFacts = new Map<string, PluginFactsEntry>();
  return {
    openPluginFacts: (request) => openPluginFactsWithMemory(memPluginFacts, request),
    async dropMarketplaceCache(pluginCachePath) {
      memPluginFacts.delete(pluginCachePath);
      try {
        await unlink(pluginCachePath);
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code !== "ENOENT") {
          throw err;
        }
      }
    },
  };
}
