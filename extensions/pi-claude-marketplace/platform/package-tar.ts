/** @fileoverview Reads npm's gzip-compressed package wrapper into an empty tree. */

import { createReadStream } from "node:fs";
import { pipeline } from "node:stream/promises";
import { createGunzip } from "node:zlib";

import { extract, type Extract } from "tar-stream";

import { createArchiveWriter, type ArchiveWriter } from "./archive-writer.ts";

// tar-stream limits each long header. Count all padding and metadata as well as the payload.
const MAX_INFLATED = 1024 * 1024 * 1024 + 128 * 1024 * 1024;

async function readMembers(entries: Extract, writer: ArchiveWriter) {
  for await (const entry of entries) {
    const { name, type, size, mode, linkname } = entry.header;
    if (!name.startsWith("package/")) {
      throw new Error("Expected an npm package wrapper.");
    }

    const path = name.slice("package/".length);
    if (type === "file") {
      // tar-stream emits byte chunks, though streamx types each chunk as unknown.
      await writer.file(path, entry as AsyncIterable<Uint8Array>, size, mode);
    } else if (type === "directory" && size === 0) {
      if (path) {
        await writer.directory(path);
      }
    } else if (type === "symlink" && size === 0) {
      await writer.link(path, linkname);
    } else {
      throw new Error("Unsupported npm package entry.");
    }
  }

  await writer.finish();
}

/** Extracts one npm tarball. Only the caller may promote the completed staging tree. */
export async function extractPackage(
  file: string,
  root: string,
  signal?: AbortSignal,
  limit = MAX_INFLATED,
): Promise<void> {
  const entries = extract();
  async function* bounded(input: AsyncIterable<Buffer>) {
    let bytes = 0;
    for await (const chunk of input) {
      bytes += chunk.length;
      if (bytes > limit) {
        throw new Error("Inflated npm package exceeds its limit.");
      }

      yield chunk;
    }
  }

  const readers = await Promise.allSettled([
    readMembers(entries, createArchiveWriter(root)),
    // The streamx writable implements the Node pipeline protocol at runtime.
    pipeline(
      createReadStream(file),
      createGunzip(),
      bounded,
      entries as unknown as NodeJS.WritableStream,
      { signal },
    ),
  ]);
  for (const reader of readers) {
    if (reader.status === "rejected") {
      throw reader.reason;
    }
  }
}
