/** @fileoverview Sequential extraction into a private tree owned by the installer. */

import { lstat, mkdir, open, readlink, realpath, symlink, unlink } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";

import { createPathSafetyGuard, isPathInside } from "../shared/path-containment.ts";

/** A sequential sink for checked files, directories and delayed links. */
export interface ArchiveWriter {
  readonly directory: (name: string) => Promise<void>;
  readonly file: (
    name: string,
    body: AsyncIterable<Uint8Array>,
    size: number,
    mode?: number,
  ) => Promise<void>;
  readonly link: (name: string, target: string) => Promise<void>;
  readonly finish: () => Promise<void>;
}

const LIMITS = {
  entries: 100_000,
  fileBytes: 512 * 1024 * 1024,
  totalBytes: 1024 * 1024 * 1024,
};
const PATHS = createPathSafetyGuard({ lstat, readlink });

function unsafeName(name: string): boolean {
  return name.includes("\0") || name.includes("\\") || name.includes(":") || name.startsWith("/");
}

async function writeContents(
  file: string,
  body: AsyncIterable<Uint8Array>,
  size: number,
  mode: number,
) {
  const handle = await open(file, "wx", (mode & 0o111) === 0 ? 0o600 : 0o700);
  try {
    let bytes = 0;
    for await (const chunk of body) {
      bytes += chunk.byteLength;
      if (bytes > size) {
        throw new Error("Archive file exceeds declared size.");
      }

      await handle.writeFile(chunk);
    }

    if (bytes !== size) {
      throw new Error("Archive file is truncated.");
    }
  } catch (error: unknown) {
    await unlink(file);
    throw error;
  } finally {
    await handle.close();
  }
}

/**
 * Accepts a directory, file stream or relative symbolic link per entry.
 * Await each write and finish the tree before publishing it.
 */
export function createArchiveWriter(root: string, limits = LIMITS): ArchiveWriter {
  const names = new Set<string>();
  const links = new Map<string, string>();
  let total = 0;
  async function reserve(name: string) {
    const parts = name.split("/");
    if (unsafeName(name) || parts.some((part) => part === "" || part === "." || part === "..")) {
      throw new Error("Invalid archive path.");
    }

    if (names.has(name) || names.size >= limits.entries) {
      throw new Error("Duplicate or excess archive entry.");
    }

    names.add(name);
    if (!(await lstat(root)).isDirectory()) {
      throw new Error("Invalid archive root.");
    }

    const file = join(root, name);
    await PATHS.assertPathInside(root, file, "archive entry");
    await mkdir(dirname(file), { recursive: true });
    return file;
  }

  return {
    async directory(name: string) {
      const folder = await reserve(name.replace(/\/$/, ""));
      await mkdir(folder, { recursive: true });
    },
    async file(name: string, body: AsyncIterable<Uint8Array>, size: number, mode = 0) {
      total += size;
      if (
        !Number.isSafeInteger(size) ||
        size < 0 ||
        size > limits.fileBytes ||
        total > limits.totalBytes
      ) {
        throw new Error("Archive exceeds the size limit.");
      }

      await writeContents(await reserve(name), body, size, mode);
    },
    async link(name: string, target: string) {
      const file = await reserve(name);
      const destination = resolve(dirname(file), target);
      if (!target || unsafeName(target) || !isPathInside(root, destination)) {
        throw new Error("Invalid archive link.");
      }

      links.set(file, destination);
    },
    async finish() {
      // No member can write through an archive-created link. Use relative links so the tree can move.
      for (const [file, target] of links) {
        // eslint-disable-next-line no-await-in-loop -- each link depends on the preceding tree
        await symlink(relative(dirname(file), target) || ".", file);
      }

      const boundary = await realpath(root);
      for (const file of links.keys()) {
        // eslint-disable-next-line no-await-in-loop -- bound the number of open filesystem requests
        if (!isPathInside(boundary, await realpath(file))) {
          throw new Error("Archive link leaves its root.");
        }
      }
    },
  };
}
