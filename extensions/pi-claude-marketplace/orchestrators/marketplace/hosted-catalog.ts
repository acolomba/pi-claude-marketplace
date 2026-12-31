// orchestrators/marketplace/hosted-catalog.ts
//
// D-PL5-06 / D-PL5-07: the files of a hosted marketplace, one catalog
// downloaded from an https URL. It is stored like a clone, so every reader of
// `sources/<name>/.claude-plugin/marketplace.json` works on it unchanged. A
// hosted tree has no `.git/`, so its ownership marker sits at the tree root
// and records the URL the catalog came from.

import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

import { loadMarketplaceManifestDocument } from "../../domain/manifest.ts";
import {
  catalogMarketplaceNameRefusal,
  reservedMarketplaceNameRefusal,
} from "../../domain/name.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { marketplaceHeaders } from "../../persistence/secrets-io.ts";
import { fetchHostedManifest } from "../../platform/hosted-manifest-fetch.ts";
import { NODE_PROCESS_HOST, type ProcessSpawn } from "../../platform/process-run.ts";
import { NODE_PROMPT_SHELL_SPAWN } from "../../platform/prompt-shell.ts";
import { helperHeaders } from "../../platform/source-command.ts";
import { atomicWriteJson } from "../../shared/atomic-json.ts";
import {
  HostedManifestFetchError,
  InvalidMarketplaceManifestError,
  ReservedMarketplaceNameError,
  StaleSourceCloneError,
  UnreadableSourceCloneError,
  appendLeakToError,
} from "../../shared/errors.ts";
import { cleanupStaging, pathExists, type RemovalOps } from "../../shared/fs-utils.ts";
import { assertPathInside } from "../../shared/path-safety.ts";

import type { HostedManifestSource } from "../../domain/source.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { NotificationContext } from "../../platform/pi-api.ts";

/** Background jobs without a trust decision cannot run project commands. */
export interface MarketplaceContext extends NotificationContext {
  readonly isProjectTrusted?: () => boolean;
}

/** D-PL5-07: downloads the catalog at a URL and returns its bytes. */
export type HostedManifestFetch = (url: string, headers?: Headers) => Promise<Uint8Array>;

/** D-PL5-07: the production download, `platform/hosted-manifest-fetch.ts`. */
export const DEFAULT_HOSTED_MANIFEST_FETCH: HostedManifestFetch = fetchHostedManifest;

// D-PL5-06: the hosted ownership marker. Its name and its place at the tree
// root are a user contract: renaming either makes every leftover written
// before the rename refuse as `{stale clone}`.
const HOSTED_MARKER_FILE = ".pi-claude-marketplace-hosted.json";
const GENERATED_BY = "pi-claude-marketplace";
const CATALOG_DIR = ".claude-plugin";
const CATALOG_FILE = "marketplace.json";

function hostedMarkerPath(dir: string): string {
  return path.join(dir, HOSTED_MARKER_FILE);
}

/** The source and fetch context shared by an add and a refresh. */
export interface HeaderRequest {
  readonly name?: string | undefined;
  readonly source: HostedManifestSource;
  readonly locations: ScopedLocations;
  readonly ctx?: MarketplaceContext | undefined;
}

export interface CatalogRequest extends HeaderRequest {
  readonly fetchCatalog: HostedManifestFetch;
}

// Keep one short-lived answer in memory. Never share it across roots or URLs.
let cachedHelper: { key: string; expires: number; headers: Record<string, string> } | undefined;

async function runHelper(request: HeaderRequest, command: string): Promise<Record<string, string>> {
  const { source, locations } = request;
  const url = new URL(source.url);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    !/^[ -~]{1,500}$/u.test(command) ||
    command.includes("    ") ||
    (locations.scope === "project" && !request.ctx?.isProjectTrusted?.())
  ) {
    throw new Error("Marketplace header command refused.");
  }

  const agentDir = locationsFor("user", locations.cwd).scopeRoot;
  const key = JSON.stringify([locations.scope, locations.scopeRoot, agentDir, source.url, command]);
  if (cachedHelper?.key === key && cachedHelper.expires > Date.now()) {
    return cachedHelper.headers;
  }

  const headers = await helperHeaders({
    agentDir,
    command,
    marketplaceScope: locations.scope,
    marketplaceName: request.name,
    marketplaceUrl: source.url,
    env: process.env,
    launcher: { spawn: NODE_PROMPT_SHELL_SPAWN as ProcessSpawn, host: NODE_PROCESS_HOST },
  });
  cachedHelper = { key, expires: Date.now() + 60000, headers };
  return headers;
}

export async function requestHeaders(request: HeaderRequest): Promise<Headers> {
  const { source, locations } = request;
  try {
    const headers = new Headers(await marketplaceHeaders(source, locations));
    if (source.headersHelper !== undefined) {
      const minted = await runHelper(request, source.headersHelper);
      for (const [name, content] of Object.entries(minted)) {
        headers.set(name, content);
      }
    }

    return headers;
  } catch {
    // Header validation and subprocess errors can include the secret.
    throw new HostedManifestFetchError(
      "unreadable",
      "Could not prepare the marketplace request headers.",
    );
  }
}

function usesHeaders(source: HostedManifestSource): boolean {
  return source.useStoredHeaders === true || source.headersHelper !== undefined;
}

// A server can echo credentials into an error page. Keep the error class
// for the caller and discard the parser's excerpt and the original cause.
async function readStagedCatalog(file: string, source: HostedManifestSource) {
  try {
    return await loadMarketplaceManifestDocument(file);
  } catch (error: unknown) {
    if (!usesHeaders(source) || !(error instanceof InvalidMarketplaceManifestError)) {
      throw error;
    }

    if (error.cause instanceof SyntaxError) {
      throw new InvalidMarketplaceManifestError("marketplace.json is not valid JSON.", {
        cause: new SyntaxError("Invalid JSON."),
      });
    }

    throw new InvalidMarketplaceManifestError("marketplace.json schema invalid.");
  }
}

function catalogBytes(request: CatalogRequest): Promise<Uint8Array> {
  const { source, fetchCatalog } = request;
  if (source.settings !== undefined) {
    const { name, owner = { name }, plugins } = source.settings;
    return Promise.resolve(Buffer.from(JSON.stringify({ name, owner, plugins })));
  }

  return usesHeaders(source)
    ? requestHeaders(request).then((headers) => fetchCatalog(source.url, headers))
    : fetchCatalog(source.url);
}

/** Writes the catalog and marker to staging before the caller renames the tree. */
export async function downloadHostedCatalog(
  args: CatalogRequest & {
    readonly stagingDir: string;
  },
): Promise<void> {
  const {
    source: { url },
    stagingDir,
  } = args;
  const bytes = await catalogBytes(args);
  const catalogDir = path.join(stagingDir, CATALOG_DIR);
  const catalogPath = path.join(catalogDir, CATALOG_FILE);
  await assertPathInside(stagingDir, catalogPath, "hosted marketplace catalog");
  await mkdir(catalogDir, { recursive: true });
  await writeFile(catalogPath, bytes);
  // The add reads this document from the manifest cache after staging.
  if (usesHeaders(args.source)) {
    await readStagedCatalog(catalogPath, args.source);
  }

  const markerPath = hostedMarkerPath(stagingDir);
  await assertPathInside(stagingDir, markerPath, "hosted marketplace ownership marker");
  await atomicWriteJson(markerPath, { generatedBy: GENERATED_BY, url });
}

/**
 * D-PL5-09: downloads the catalog at the source's URL again and puts it in
 * place of the stored one at `manifestPath`. The bytes go to a fresh directory
 * under `sources-staging/`, on the filesystem of `sources/` (D-09), and are
 * read through the one manifest reader (NFR-8) before a rename replaces the
 * stored file. A catalog that now declares a reserved name is refused before
 * the rename (D-PL5-27), and so is one that declares a look-alike or one of
 * Claude Code's own names, judged against the record's `name` (D-PL5-28). A
 * failed download, an invalid or refused catalog, or a failed rename leaves
 * the stored file as it was, and a staging cleanup that leaks is appended to
 * the thrown error (MA-9).
 */
export async function refreshHostedCatalog(
  args: CatalogRequest & {
    readonly name: string;
    readonly manifestPath: string;
    readonly removalOps: RemovalOps;
  },
): Promise<void> {
  const { name, source, manifestPath, locations, removalOps } = args;
  await assertPathInside(locations.sourcesDir, manifestPath, "hosted marketplace catalog");
  const bytes = await catalogBytes(args);
  const stagingDir = await locations.sourcesStagingDir(randomUUID());
  const stagedPath = path.join(stagingDir, CATALOG_FILE);
  try {
    await mkdir(stagingDir, { recursive: true });
    await writeFile(stagedPath, bytes);
    const document = await readStagedCatalog(stagedPath, source);
    const refusal =
      catalogMarketplaceNameRefusal(document.manifest.name, name) ??
      reservedMarketplaceNameRefusal(document.manifest.name, source);
    if (refusal !== undefined) {
      throw new ReservedMarketplaceNameError(refusal);
    }

    await rename(stagedPath, manifestPath);
  } catch (err) {
    throw appendLeakToError(
      err,
      await cleanupStaging(removalOps, stagingDir, "marketplace catalog staging"),
    );
  }

  // The catalog is in place, so a staging directory left behind holds nothing
  // and does not fail the refresh.
  await cleanupStaging(removalOps, stagingDir, "marketplace catalog staging");
}

/** Whether `text` is the hosted ownership marker of a download of `url`. */
function marksDownloadOf(text: string, url: string): boolean {
  try {
    const marker: unknown = JSON.parse(text);
    return (
      typeof marker === "object" &&
      marker !== null &&
      Reflect.get(marker, "generatedBy") === GENERATED_BY &&
      Reflect.get(marker, "url") === url
    );
  } catch {
    // Text that is not JSON is not our marker.
    return false;
  }
}

/**
 * MA-12 / MA-13 for a hosted marketplace: removes `finalDir` when its hosted
 * ownership marker records a download of `url`, so the caller's rename can
 * proceed. Any other tree throws `StaleSourceCloneError`, and a marker that
 * cannot be read throws `UnreadableSourceCloneError`. Recognition is the only
 * authority for removal (D-3-02).
 *
 * The marker sits at the tree root, where a git repository can ship a file of
 * the same name. A download writes no `.git`, so a tree that has one is a
 * clone and stays.
 *
 * @returns the leak message from removing the leftover, or `undefined` when
 *   the removal left nothing behind or the destination no longer exists
 *   (IN-06).
 */
export async function recognizeHostedLeftover(args: {
  readonly finalDir: string;
  readonly derivedName: string;
  readonly url: string;
  readonly removalOps: RemovalOps;
}): Promise<string | undefined> {
  const { finalDir, derivedName, url, removalOps } = args;
  let text: string;
  try {
    text = await readFile(hostedMarkerPath(finalDir), "utf8");
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ENOENT" && !(await pathExists(finalDir))) {
      return undefined;
    }

    if (code === "ENOENT" || code === "ENOTDIR") {
      throw new StaleSourceCloneError(finalDir, derivedName);
    }

    const failure = code === "EACCES" || code === "EPERM" ? "permission-denied" : "unreadable";
    throw new UnreadableSourceCloneError(finalDir, derivedName, failure, { cause: err });
  }

  if (!marksDownloadOf(text, url) || (await pathExists(path.join(finalDir, ".git")))) {
    throw new StaleSourceCloneError(finalDir, derivedName);
  }

  return cleanupStaging(removalOps, finalDir, "marketplace leftover download");
}
