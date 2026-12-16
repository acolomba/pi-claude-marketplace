// shared/file-identity.ts
//
// How a cache sees that a file or a folder changed. The manifest cache and the
// status cache use the one rule, so they never disagree about a catalog
// (D-PS-14).

/** The parts of a `stat` with `bigint: true` that show a change. */
export interface FileStats {
  readonly ino: bigint;
  readonly size: bigint;
  readonly mtimeNs: bigint;
  readonly ctimeNs: bigint;
}

/**
 * Returns a text that is another one after a change of the file or the folder.
 * The change time is part of it, because a tool can set the modification time
 * of a new file to that of the old one.
 */
export function fileIdentity({ ino, size, mtimeNs, ctimeNs }: FileStats): string {
  return `${ino}:${size}:${mtimeNs}:${ctimeNs}`;
}
