// bridges/hooks/bounded-read.ts
//
// The start or the end of a file that another program owns, read with a
// bound: a session file's header line (D-PG6-02), a package's `package.json`
// (D-RG4-01), or the last message of a child's session file (HEVT-07). Only
// an absolute path is read. `O_NONBLOCK` keeps the open of a FIFO from waiting
// for a writer, and the regular-file check on the open handle then refuses it.

import { constants } from "node:fs";
import { open } from "node:fs/promises";
import path from "node:path";

/**
 * What a bounded read found: the text of at most the bound, and whether the
 * file holds more; no file; or a path or a file that is not read. A read of
 * the end gives the same shape, with the text of the file's last bytes.
 */
export type FileHead =
  | { readonly kind: "read"; readonly text: string; readonly truncated: boolean }
  | { readonly kind: "absent" }
  | { readonly kind: "refused" };

// A file that holds exactly the bound is not truncated, so a read of the start
// reads one more byte to tell; a read of the end tells from the file's size.
async function readOpened(file: string, maxBytes: number, end: "head" | "tail"): Promise<FileHead> {
  const handle = await open(file, constants.O_RDONLY | constants.O_NONBLOCK);
  try {
    const stats = await handle.stat();
    if (!stats.isFile()) {
      return { kind: "refused" };
    }

    if (end === "tail") {
      const start = Math.max(0, stats.size - maxBytes);
      const buffer = Buffer.alloc(stats.size - start);
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, start);
      return { kind: "read", text: buffer.toString("utf8", 0, bytesRead), truncated: start > 0 };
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
export function readFileHead(file: string, maxBytes: number): Promise<FileHead> {
  return readBounded(file, maxBytes, "head");
}

/**
 * Reads at most `maxBytes` bytes from the end of `file`, with the refusals of
 * `readFileHead`. `truncated` tells that the file holds more before the text.
 */
export function readFileTail(file: string, maxBytes: number): Promise<FileHead> {
  return readBounded(file, maxBytes, "tail");
}

async function readBounded(
  file: string,
  maxBytes: number,
  end: "head" | "tail",
): Promise<FileHead> {
  if (!path.isAbsolute(file)) {
    return { kind: "refused" };
  }

  try {
    return await readOpened(file, maxBytes, end);
  } catch (error: unknown) {
    return isMissingPath(error) ? { kind: "absent" } : { kind: "refused" };
  }
}
