// One operation owns both the dependency preview and the install. Its copies
// stay live until the scope's deferred collection can see the saved record.
import { AsyncLocalStorage } from "node:async_hooks";
import { createHash, randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { lstat, mkdir, readdir, readlink, rename, rm } from "node:fs/promises";
import path from "node:path";

import { lookupDeclaredPlugin } from "../../domain/manifest-lookup.ts";
import { loadMarketplaceManifest } from "../../domain/manifest.ts";
import { parsePluginSource } from "../../domain/source.ts";
import { optionOwnerOf } from "../../persistence/option-owner.ts";
import { checkArchiveUrl } from "../../platform/archive-download.ts";
import { materializeArchive } from "../../platform/archive-zip.ts";
import { materializeNpm } from "../../platform/npm-source.ts";
import { assertPathInside } from "../../shared/path-safety.ts";
import { reserveSnapshot } from "../../transaction/with-state-guard.ts";
import { requestHeaders, type MarketplaceContext } from "../marketplace/hosted-catalog.ts";

import { withDeferredCloneCollection } from "./clone-gc.ts";
import { hasRecordedSnapshot } from "./recorded-snapshot.ts";
import { materializeCommand, sourceHelperHeaders, type ConfirmSource } from "./source-consent.ts";

import type { PluginEntry } from "../../domain/components/plugin.ts";
import type { SnapshotSource } from "../../domain/source.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { MarketplaceOrigin } from "../../persistence/option-owner.ts";

export interface Request {
  readonly locations: ScopedLocations;
  readonly marketplace: MarketplaceOrigin;
  readonly entry: PluginEntry;
  readonly source: SnapshotSource;
  readonly installed?:
    | {
        readonly snapshot?: Prepared["snapshot"] | undefined;
        readonly resolvedSource: string;
        readonly resolvedSha?: string | undefined;
      }
    | undefined;
}

export interface Prepared {
  readonly pluginRoot: string;
  readonly snapshot: { readonly key: string; readonly revision: string; readonly identity: string };
}

const providers = {
  npm: materializeNpm,
  archive: materializeArchive,
  command: materializeCommand,
  helper: sourceHelperHeaders,
};

interface Operation {
  readonly root: string;
  readonly confirm: ConfirmSource | undefined;
  readonly releases: Array<() => Promise<void>>;
  readonly candidates: Set<string>;
  readonly copies: Map<string, Promise<Prepared>>;
  readonly adapters: typeof providers;
  readonly ctx: MarketplaceContext | undefined;
}

const operations = new AsyncLocalStorage<Operation>();

/** Give previews and the corresponding ledger one set of verified copies. */
export function withSourceSnapshots<T>(
  locations: ScopedLocations,
  confirm: ConfirmSource | undefined,
  run: () => Promise<T>,
  {
    ctx,
    ...adapters
  }: Partial<typeof providers> & { readonly ctx?: MarketplaceContext | undefined } = {},
): Promise<T> {
  return withDeferredCloneCollection(locations, async (candidates) => {
    const releases: Operation["releases"] = [];
    try {
      return await operations.run(
        {
          root: locations.extensionRoot,
          confirm,
          ctx,
          candidates,
          releases,
          copies: new Map(),
          adapters: { ...providers, ...adapters },
        },
        run,
      );
    } finally {
      await Promise.allSettled(releases.map((release) => release()));
    }
  });
}

function shellRequest(
  { locations, marketplace, entry }: Request,
  confirm: ConfirmSource | undefined,
) {
  return {
    scope: locations.scope,
    scopeRoot: locations.scopeRoot,
    cwd: locations.cwd,
    marketplace: marketplace.name,
    marketplaceIdentity: optionOwnerOf(entry.name, marketplace).key,
    plugin: entry.name,
    ...(confirm !== undefined && { confirmSource: confirm }),
    isCurrent: async () => {
      const catalog = await loadMarketplaceManifest(marketplace.manifestPath);
      const current = lookupDeclaredPlugin(catalog, entry.name);
      return (
        catalog.name === marketplace.name &&
        current.kind === "declared" &&
        JSON.stringify(current.entry) === JSON.stringify(entry)
      );
    },
  };
}

async function archiveCredentials(
  { marketplace, locations }: Request,
  ctx: MarketplaceContext | undefined,
  target: URL,
) {
  const source = parsePluginSource(marketplace.source);
  if (source.kind !== "hosted" || URL.parse(source.url)?.origin !== target.origin) {
    return {};
  }

  const headers = await requestHeaders({ source, locations, ctx, name: marketplace.name });
  return { marketplaceHeaders: Object.fromEntries(headers) };
}

async function populate(
  request: Request,
  operation: Operation,
  work: string,
  tree: string,
): Promise<string> {
  const { source, entry } = request;
  const { adapters, confirm } = operation;
  switch (source.kind) {
    case "npm":
      return adapters.npm(source, work, tree);
    case "command":
      return adapters.command(
        { ...shellRequest(request, confirm), command: source.command, timeout: source.timeout },
        tree,
      );
    case "archive": {
      const target = checkArchiveUrl(source.url);
      const helperHeaders =
        entry.headersHelper === undefined
          ? undefined
          : await adapters.helper({
              ...shellRequest(request, confirm),
              command: entry.headersHelper,
              url: source.url,
              ...(entry.strict !== undefined && { strict: entry.strict }),
            });
      return adapters.archive(
        {
          ...source,
          ...(await archiveCredentials(request, operation.ctx, target)),
          ...(entry.headers !== undefined && { headers: entry.headers }),
          ...(helperHeaders !== undefined && { helperHeaders }),
        },
        work,
        tree,
      );
    }
  }
}

// Public plugin versions normalize text. Update equality must also distinguish
// exact bytes, executable bits, directories and the targets of links.
async function snapshotRevision(root: string): Promise<string> {
  const hash = createHash("sha256");
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  const paths = entries
    .map((entry) => path.relative(root, path.join(entry.parentPath, entry.name)))
    .sort((left, right) => left.localeCompare(right));
  for (const name of paths) {
    // eslint-disable-next-line no-await-in-loop -- digest entries in stable path order
    await hashEntry(hash, root, name);
  }

  return "hash-" + hash.digest("hex").slice(0, 12);
}

async function hashEntry(
  hash: ReturnType<typeof createHash>,
  root: string,
  name: string,
): Promise<void> {
  const file = path.join(root, name);
  const info = await lstat(file);
  if (info.isSymbolicLink()) {
    hash.update(JSON.stringify([name, "link", await readlink(file)]));
  } else if (info.isDirectory()) {
    hash.update(JSON.stringify([name, "dir"]));
  } else {
    hash.update(JSON.stringify([name, "file", info.mode & 0o111, info.size]));
    for await (const chunk of createReadStream(file)) {
      hash.update(chunk as Buffer);
    }
  }
}

async function acquire(
  request: Request,
  operation: Operation,
  identity: string,
): Promise<Prepared> {
  const { locations } = request;
  const work = await locations.sourcesStagingDir(randomUUID());
  const tree = path.join(work, "tree");
  await assertPathInside(locations.scopeRoot, work, "plugin source staging");
  await mkdir(path.dirname(work), { recursive: true });
  await mkdir(work, { mode: 0o700 });
  try {
    await mkdir(tree, { mode: 0o700 });
    const root = await populate(request, operation, work, tree);
    await assertPathInside(tree, root, "prepared plugin");
    await assertPathInside(locations.scopeRoot, root, "prepared plugin");
    const revision = await snapshotRevision(root);
    // Keep equal payloads in distinct directories and bind each key to its saved revision.
    const key =
      "snapshot-" + randomUUID().replaceAll("-", "").slice(0, 20) + revision.slice("hash-".length);
    const pluginRoot = await locations.pluginCloneDir(key);
    await assertPathInside(locations.scopeRoot, pluginRoot, "plugin source copy");
    await mkdir(locations.pluginClonesDir, { recursive: true });
    operation.releases.push(await reserveSnapshot(pluginRoot));
    await rename(root, pluginRoot);
    operation.candidates.add(key);
    return { pluginRoot, snapshot: { key, revision, identity } };
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

/** A digest keeps shell text, header values and signed URLs out of the record. */
export async function prepareSnapshot(request: Request): Promise<Prepared> {
  const { locations, entry, marketplace, source } = request;

  const identity = createHash("sha256")
    .update(
      JSON.stringify([
        marketplace.name,
        optionOwnerOf(entry.name, marketplace).key,
        source,
        entry.headers,
        entry.headersHelper,
        entry.strict,
      ]),
    )
    .digest("hex");
  const installed = request.installed;
  if (installed?.snapshot !== undefined) {
    if (
      installed.snapshot.identity !== identity ||
      !(await hasRecordedSnapshot(locations, installed))
    ) {
      throw new Error("The installed plugin source has changed. Update the plugin first.");
    }

    return { pluginRoot: installed.resolvedSource, snapshot: installed.snapshot };
  }

  const operation = operations.getStore();
  if (operation?.root !== locations.extensionRoot) {
    throw new Error("This plugin source requires an individual install or update.");
  }

  const previous = operation.copies.get(identity);
  if (previous !== undefined) {
    return previous;
  }

  const candidate = acquire(request, operation, identity);
  operation.copies.set(identity, candidate);
  return candidate;
}
