import { randomUUID } from "node:crypto";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import writeFileAtomic from "write-file-atomic";

/**
 * Atomic JSON write (D-03 / NFR-1 / AS-1).
 *
 * Uses `write-file-atomic` which:
 *   - serializes concurrent writes to the same path through an internal queue
 *   - generates a unique tmp filename in the destination directory
 *   - fsyncs the tmp file AND the parent directory before returning (default)
 *   - cleans up tmp files on process crash via signal-exit hooks
 *
 * Used for the extension's own JSON files, such as those that participate in
 * `withStateGuard` (state.json, mcp-adapter.json, agents-index.json). Staging-tree
 * commits use the hand-rolled `mkdir`+`writeFile`+`rename` pattern (different
 * problem shape, EXDEV risk lives there).
 *
 * `chown` left at the library default (inherits from existing file). This is
 * the right per-user behavior; pass `chown: false` only if a future audit
 * surfaces a privilege concern.
 *
 * Returns the exact bytes written, so a caller can later tell its own write
 * from a later edit (NFR-3).
 */
export async function atomicWriteJson(filePath: string, value: unknown): Promise<Buffer> {
  await mkdir(path.dirname(filePath), { recursive: true });
  const bytes = Buffer.from(JSON.stringify(value, null, 2) + "\n", "utf8");
  // fsync defaults to true (NFR-1 durability) -- not specified to keep the
  // intent self-evident at the call site.
  await writeFileAtomic(filePath, bytes);
  return bytes;
}

/**
 * D-PO4-01: `atomicWriteJson` for a file that holds secrets. Only its owner can
 * read it, and the temporary file of the write has the mode from its creation.
 * The mode stands in every call, because `write-file-atomic` copies the mode of
 * the old file when it gets none, and the user can have made that file with a
 * wider one.
 */
export async function atomicWriteSecretJson(filePath: string, value: unknown): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFileAtomic(filePath, JSON.stringify(value, null, 2) + "\n", { mode: 0o600 });
}

/**
 * Atomic text write (NFR-1): creates the parent folder, then writes the UTF-8
 * bytes of `text` as they are, with no line break added, through
 * `write-file-atomic`, so a reader sees the old file or the new one whole. The
 * hooks bridge saves a context string over the model's limit with it
 * (D-PG5-15).
 */
export async function atomicWriteText(
  filePath: string,
  text: string,
  mode?: number,
): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFileAtomic(filePath, text, { encoding: "utf8", ...(mode !== undefined && { mode }) });
}

/**
 * Atomic JSON write (NFR-1) for a file that can be rebuilt, such as a cache.
 * The temporary file has a random name, and the `wx` flag refuses a name that
 * exists, a link included, so a link in the folder cannot send the write
 * elsewhere (NFR-10). The rename replaces a link at `filePath` and does not
 * follow it. Nothing is flushed to the disk: a lost cache file costs only one
 * slower run.
 */
export async function writeCacheJson(
  filePath: string,
  value: unknown,
  createName: () => string = randomUUID,
  mode = 0o666,
): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
  const temporaryPath = `${filePath}.${createName()}.tmp`;
  try {
    await writeFile(temporaryPath, JSON.stringify(value, null, 2) + "\n", { flag: "wx", mode });
    await rename(temporaryPath, filePath);
  } catch (err) {
    // The write's own error is the one to report, not a failed cleanup.
    await rm(temporaryPath, { force: true }).catch(() => undefined);
    throw err;
  }
}
