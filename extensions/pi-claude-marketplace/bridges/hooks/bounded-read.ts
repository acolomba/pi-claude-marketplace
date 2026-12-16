// bridges/hooks/bounded-read.ts
//
// The start of a file that another program owns, read with a bound: a session
// file's header line (D-PG6-02) or a package's `package.json` (D-RG4-01). Only
// an absolute path is read. `O_NONBLOCK` keeps the open of a FIFO from waiting
// for a writer, and the regular-file check on the open handle then refuses it.

import { constants } from "node:fs";
import { open } from "node:fs/promises";
import path from "node:path";

/**
 * What a bounded read found: the text of at most the bound, and whether the
 * file holds more; no file; or a path or a file that is not read.
 */
export type FileHead =
  | { readonly kind: "read"; readonly text: string; readonly truncated: boolean }
  | { readonly kind: "absent" }
  | { readonly kind: "refused" };

// A file that holds exactly the bound is not truncated, so one more byte is
// read to tell.
async function readOpened(file: string, maxBytes: number): Promise<FileHead> {
  const handle = await open(file, constants.O_RDONLY | constants.O_NONBLOCK);
  try {
    if (!(await handle.stat()).isFile()) {
      return { kind: "refused" };
    }

    const buffer = Buffer.alloc(maxBytes + 1);
    const { bytesRead } = await handle.read(buffer, 0, maxBytes + 1, 0);
    const kept = Math.min(bytesRead, maxBytes);
    return {
      kind: "read",
      text: buffer.toString("utf8", 0, kept),
      truncated: bytesRead > maxBytes,
    };
  } finally {
    await handle.close();
  }
}

function isMissingPath(error: unknown): boolean {
  return (
    error instanceof Error &&
    "code" in error &&
    (error.code === "ENOENT" || error.code === "ENOTDIR")
  );
}

/**
 * Reads at most `maxBytes` bytes from the start of `file`. A missing file, or
 * a path through a file that is not a directory, is `absent`. A relative path,
 * a file that is not regular, and an open or a read that fails are `refused`.
 */
export async function readFileHead(file: string, maxBytes: number): Promise<FileHead> {
  if (!path.isAbsolute(file)) {
    return { kind: "refused" };
  }

  try {
    return await readOpened(file, maxBytes);
  } catch (error: unknown) {
    return isMissingPath(error) ? { kind: "absent" } : { kind: "refused" };
  }
}
