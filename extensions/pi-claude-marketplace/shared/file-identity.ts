// shared/file-identity.ts
//
// How a cache sees that a file or a folder changed. The manifest cache and the
// status cache use the one rule, so they never disagree about a catalog
// (D-PS-14).
//
// Some file systems store whole seconds only, in steps of two seconds at most,
// and give a folder one size. There, a second change in the same step leaves
// the identity as it was.

/** The parts of a `stat` with `bigint: true` that show a change. */
export interface FileStats {
  readonly ino: bigint;
  readonly size: bigint;
  readonly mtimeNs: bigint;
  readonly ctimeNs: bigint;
}

const SECOND_NS = 1_000_000_000n;
const LONGEST_CLOCK_STEP_NS = 2n * SECOND_NS;

/**
 * Returns a text that is another one after a change of the file or the folder.
 * The change time is part of it, because a tool can set the modification time
 * of a new file to that of the old one.
 */
export function fileIdentity({ ino, size, mtimeNs, ctimeNs }: FileStats): string {
  return `${ino}:${size}:${mtimeNs}:${ctimeNs}`;
}

/**
 * Answers whether a change after `checkedAtMs` can leave the identity as it was,
 * so that what was read at that time must not be kept (D-PS-14). This is so
 * while the newest time of the file or the folder is a whole second, which a
 * coarse clock gives, and its step can still run. A newest time after the check
 * counts too: the clock of the file system can be ahead.
 */
export function canHideNextChange(
  { mtimeNs, ctimeNs }: Pick<FileStats, "mtimeNs" | "ctimeNs">,
  checkedAtMs: number,
): boolean {
  const newestNs = mtimeNs > ctimeNs ? mtimeNs : ctimeNs;
  const ageNs = BigInt(checkedAtMs) * 1_000_000n - newestNs;
  return newestNs % SECOND_NS === 0n && ageNs < LONGEST_CLOCK_STEP_NS;
}
