import { readdir } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { text } from "node:stream/consumers";
import { crc32 } from "node:zlib";

import { openPromise, type Entry, type ZipFile } from "yauzl";

import { isPathInside } from "../shared/path-containment.ts";

import { downloadArchive, type ArchiveRequest } from "./archive-download.ts";
import { createArchiveWriter } from "./archive-writer.ts";

const LIMITS = { entries: 100_000, fileBytes: 512 * 1024 * 1024, totalBytes: 1024 * 1024 * 1024 };
const ROOT_FILES = new Set([
  ".claude-plugin",
  "plugin.json",
  "skills",
  "commands",
  "agents",
  "hooks",
  ".mcp.json",
  "workflows",
  "settings.json",
]);
const UNSAFE_PATH = "The plugin archive contains an unsafe path.";
const INVALID_ZIP = "The plugin archive is invalid or exceeds the extraction limits.";
class ArchiveEntryError extends Error {}

async function pluginRoot(tree: string): Promise<string> {
  const entries = await readdir(tree, { withFileTypes: true });
  if (entries.some((entry) => ROOT_FILES.has(entry.name))) {
    return tree;
  }

  const [wrapper] = entries;
  if (entries.length === 1 && wrapper?.isDirectory()) {
    const root = join(tree, wrapper.name);
    if ((await readdir(root)).some((name) => ROOT_FILES.has(name))) {
      return root;
    }
  }

  throw new Error("Missing or ambiguous plugin root.");
}

async function* checkedStream(zip: ZipFile, entry: Entry, signal?: AbortSignal) {
  let checksum = 0;
  // Start decompression only when the writer is ready to consume errors.
  const stream: AsyncIterable<Uint8Array> = await zip.openReadStreamPromise(entry);
  for await (const chunk of stream) {
    signal?.throwIfAborted();
    checksum = crc32(chunk, checksum);
    yield chunk;
  }

  if (checksum !== entry.crc32) {
    throw new Error("Invalid ZIP member checksum.");
  }
}

async function writeMember(
  zip: ZipFile,
  entry: Entry,
  writer: ReturnType<typeof createArchiveWriter>,
  signal?: AbortSignal,
): Promise<string | undefined> {
  const mode = entry.externalFileAttributes >>> 16;
  const type = mode & 0o170000;
  const name = entry.fileName;
  if (!entry.canDecodeFileData()) {
    throw new Error("Unsupported ZIP encoding.");
  }

  if (name.endsWith("/")) {
    if (entry.uncompressedSize !== 0 || (type !== 0 && type !== 0o040000)) {
      throw new Error("Invalid ZIP directory.");
    }

    await writer.directory(name);
    return undefined;
  }

  const body = checkedStream(zip, entry, signal);
  if (type === 0o120000 && entry.uncompressedSize <= 4096) {
    const target = await text(body);
    await writer.link(name, target);
    return join(dirname(name), target);
  }

  if (type !== 0 && type !== 0o100000) {
    throw new Error("Invalid ZIP member type.");
  }

  await writer.file(name, body, entry.uncompressedSize, mode);
  return undefined;
}

async function extract(
  file: string,
  tree: string,
  limits: typeof LIMITS,
  signal?: AbortSignal,
  bundle = false,
) {
  const zip = await openPromise(file, {
    lazyEntries: true,
    strictFileNames: true,
    validateEntrySizes: true,
  });
  const writer = createArchiveWriter(tree, limits);
  const targets: string[] = [];
  let remaining = Math.min(limits.totalBytes, zip.fileSize * 50);
  // eachEntry closes the reader on exhaustion, errors and early return.
  for await (const entry of zip.eachEntry()) {
    signal?.throwIfAborted();
    remaining -= entry.uncompressedSize;
    if (remaining < 0 || entry.uncompressedSize > limits.fileBytes) {
      throw new Error("ZIP expansion limit exceeded.");
    }

    const target = await writeMember(zip, entry, writer, signal);
    if (target !== undefined) {
      targets.push(target);
    }
  }

  const root = bundle ? tree : await pluginRoot(tree);
  if (targets.some((target) => !isPathInside(root, resolve(tree, target)))) {
    throw new ArchiveEntryError(UNSAFE_PATH);
  }

  await writer.finish();
  return root;
}

/** Extracts a bundle at its own root with the same checks as plugin archives. */
export async function extractMcpBundle(file: string, tree: string): Promise<void> {
  await extract(file, tree, LIMITS, undefined, true);
}

/** Download and verify a plugin in private staging before the caller promotes it. */
export async function materializeArchive(
  request: ArchiveRequest,
  work: string,
  tree: string,
  signal?: AbortSignal,
  limits = LIMITS,
): Promise<string> {
  const file = await downloadArchive(request, work, signal);
  try {
    return await extract(file, tree, limits, signal);
  } catch (error: unknown) {
    // Reader and filesystem errors can contain names supplied by the archive.
    if (
      error instanceof Error &&
      /^(invalid relative path:|absolute path:|invalid characters in fileName:|Invalid archive (link|path)\.|The plugin archive contains an unsafe path\.)/.test(
        error.message,
      )
    ) {
      throw new ArchiveEntryError(UNSAFE_PATH);
    }

    throw new ArchiveEntryError(INVALID_ZIP);
  }
}
