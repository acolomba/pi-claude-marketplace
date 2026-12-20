// platform/directory-identity.ts
//
// Whether two folder paths name one folder (D-SI-01, ISO-02). The two scope
// roots can be one folder through a link, through a linked parent of a folder
// that does not exist yet, or because the agent folder is spelled as this
// project's `.pi` folder. Two spellings name one folder when their device and
// inode numbers match. A folder that does not exist yet has none, so there the
// numbers of the nearest existing parent and the missing part of the path must
// match. One folder can have two real paths, as with a bind mount. No string
// prefix decides anything, so a folder and a folder inside it stay two folders.
//
// One case is not seen: where the file system ignores letter case, two missing
// parts that differ only in case read as two folders until the folder exists.
//
// What cannot be told is `uncertain`: a dangling link, a link loop, a file
// where a folder should be, a folder that cannot be read, or a path that is
// not absolute. The caller treats it as possibly one folder (fail closed).

import { lstat, realpath, stat } from "node:fs/promises";
import path from "node:path";

import { errorMessage, isErrnoException } from "../shared/errors.ts";

/**
 * What a folder path names: a folder, a folder still to be made, or nothing that
 * can be told. For a folder still to be made, `dev` and `ino` are of its nearest
 * existing parent, and `tail` is the path from there.
 */
export type DirectoryIdentity =
  | { readonly kind: "exists"; readonly real: string; readonly dev: bigint; readonly ino: bigint }
  | {
      readonly kind: "missing";
      readonly canonical: string;
      readonly dev: bigint;
      readonly ino: bigint;
      readonly tail: string;
    }
  | { readonly kind: "uncertain"; readonly reason: string };

const DANGLING_LINK = "dangling link";
const CHANGED_DURING_CHECK = "changed during the check";

// Every call here fails with an errno error, whose code names the failure.
function failureCode(error: unknown): string | false {
  return isErrnoException(error) && error.code;
}

function uncertain(error: unknown): DirectoryIdentity {
  return { kind: "uncertain", reason: String(failureCode(error)) };
}

// A path that does not resolve because nothing is there walks on to its
// parent. A root has no parent, so its failure is `uncertain`.
function canWalkUp(error: unknown, current: string): boolean {
  return failureCode(error) === "ENOENT" && path.dirname(current) !== current;
}

// `current` did not resolve. A link that `lstat` still sees there has a missing
// target. Any other entry there is a folder that another process made in the
// meantime, so it is resolved again (D-SI-02), but only once: a folder that
// still does not resolve cannot be told. With no entry there, the walk goes on
// to the parent, which carries the missing tail.
async function resolveMissing(
  current: string,
  tail: readonly string[],
  isRetry: boolean,
): Promise<DirectoryIdentity> {
  try {
    const entry = await lstat(current);
    if (entry.isSymbolicLink()) {
      return { kind: "uncertain", reason: DANGLING_LINK };
    }
  } catch (error: unknown) {
    return canWalkUp(error, current)
      ? resolveFrom(path.dirname(current), [path.basename(current), ...tail])
      : uncertain(error);
  }

  return isRetry
    ? { kind: "uncertain", reason: CHANGED_DURING_CHECK }
    : resolveFrom(current, tail, true);
}

// Resolves `current`, the folder itself while `tail` is empty, else the
// nearest parent tried so far. The walk is recursive, since each step waits
// on the one before it.
async function resolveFrom(
  current: string,
  tail: readonly string[],
  isRetry = false,
): Promise<DirectoryIdentity> {
  try {
    const real = await realpath(current);
    const entry = await stat(real, { bigint: true });
    if (!entry.isDirectory()) {
      return { kind: "uncertain", reason: "not a directory" };
    }

    const { dev, ino } = entry;
    return tail.length > 0
      ? {
          kind: "missing",
          canonical: path.join(real, ...tail),
          dev,
          ino,
          tail: path.join(...tail),
        }
      : { kind: "exists", real, dev, ino };
  } catch (error: unknown) {
    return canWalkUp(error, current) ? resolveMissing(current, tail, isRetry) : uncertain(error);
  }
}

/**
 * Resolves the absolute folder path `dir`: an existing folder to its real path
 * and its device and inode numbers, and a missing one to the real path of its
 * nearest existing parent joined with the missing part, with that parent's
 * numbers. Reads only; never throws.
 */
export async function directoryIdentity(dir: string): Promise<DirectoryIdentity> {
  if (!path.isAbsolute(dir)) {
    return { kind: "uncertain", reason: "not an absolute path" };
  }

  return resolveFrom(dir, []);
}

type ToldIdentity = Exclude<DirectoryIdentity, { kind: "uncertain" }>;

function pathOf(identity: ToldIdentity): string {
  return identity.kind === "exists" ? identity.real : identity.canonical;
}

// Two existing folders are one when their device and inode numbers are equal.
// Two missing ones are when the numbers of their nearest existing parents and
// the missing parts are equal. While one of the folders is missing, equal paths
// name one folder too. Another process can make the folder, or a parent of it,
// after the first check and before the second (D-SI-02).
function sameDirectory(a: ToldIdentity, b: ToldIdentity): boolean {
  const oneInode = a.dev === b.dev && a.ino === b.ino;
  if (a.kind === "exists" && b.kind === "exists") {
    return oneInode;
  }

  const oneMissingPart = a.kind === "missing" && b.kind === "missing" && a.tail === b.tail;
  return (oneInode && oneMissingPart) || pathOf(a) === pathOf(b);
}

/**
 * How a user folder and a project folder relate: two folders, one folder, or
 * a relation that cannot be told, with the reason why.
 */
export type DirectoryRelation =
  | { readonly kind: "distinct" }
  | { readonly kind: "shared" }
  | { readonly kind: "uncertain"; readonly reason: string };

/**
 * Compares the two folders that `dirs` names. A side that cannot be told makes
 * the relation `uncertain`, with that side's label before its reason. Never
 * throws: `dirs` is a function, so a folder path that cannot be worked out is
 * `uncertain` too.
 */
export async function directoryRelation(
  dirs: () => { readonly user: string; readonly project: string },
  labels: { readonly user: string; readonly project: string },
  identify: (dir: string) => Promise<DirectoryIdentity> = directoryIdentity,
): Promise<DirectoryRelation> {
  try {
    const paths = dirs();
    const [user, project] = await Promise.all([identify(paths.user), identify(paths.project)]);
    if (user.kind === "uncertain") {
      return { kind: "uncertain", reason: `${labels.user}: ${user.reason}` };
    }

    if (project.kind === "uncertain") {
      return { kind: "uncertain", reason: `${labels.project}: ${project.reason}` };
    }

    return { kind: sameDirectory(user, project) ? "shared" : "distinct" };
  } catch (error: unknown) {
    return { kind: "uncertain", reason: errorMessage(error) };
  }
}
