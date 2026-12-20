// bridges/workflows/publish.ts
//
// WorkflowsBridge: the one place that puts a staged envelope at its target name
// in the saved directory, and the one that takes such a placement back.
//
// D-SI-02: both scopes can save in one folder, and no lock covers two scopes.
// So another process can take a name after the commit found it free. rename(2)
// would replace that file without a word. link(2) fails with EEXIST instead.
//
// NFR-1: link(2) and rename(2) are both atomic, so the engine reads either no
// file or a complete envelope.

import { link as linkFile, lstat, rename, unlink } from "node:fs/promises";

import { isErrnoException } from "../../shared/errors.ts";
import { pathExists } from "../../shared/fs-utils.ts";

/**
 * How `publishWithoutReplace` placed a file. After `linked`, the file has both
 * names. After `renamed`, it has only the target name.
 */
export type PublishOutcome = "linked" | "renamed";

/**
 * Places the staged file `from` at `to`, subject to the rename fallback race below.
 * Throws an error with the code EEXIST when any entry is there, a dangling
 * symbolic link included (WR-06).
 *
 * When `link` fails in any other way, it looks for an entry at `to` and then
 * renames, because the code of the failure does not tell whether a rename works.
 * Android refuses a link with EACCES, and AFS refuses one between two folders
 * with EXDEV; both accept the rename. Only there can a file that appears between
 * the two steps still be replaced. A target that cannot be written fails the
 * rename too, and that error is thrown.
 */
export async function publishWithoutReplace(
  from: string,
  to: string,
  link: (from: string, to: string) => Promise<void> = linkFile,
): Promise<PublishOutcome> {
  try {
    await link(from, to);
    return "linked";
  } catch (error: unknown) {
    if (isErrnoException(error) && error.code === "EEXIST") {
      throw error;
    }
  }

  if (await pathExists(to)) {
    throw Object.assign(new Error(`EEXIST: file already exists, rename '${from}' -> '${to}'`), {
      code: "EEXIST",
    });
  }

  await rename(from, to);
  return "renamed";
}

/**
 * Takes back a placement that answered `linked`. Removes `to` and returns true
 * when it is still the same file as the staged `from`. Returns false and leaves
 * `to` alone when another file has the name now.
 *
 * Renaming `to` back onto `from` would not work: rename(2) does nothing, and
 * reports success, when both names are links to one file. The staged name keeps
 * the inode in use, so no other file can have its number.
 */
export async function unpublishLinked(from: string, to: string): Promise<boolean> {
  const staged = await lstat(from, { bigint: true });
  const placed = await lstat(to, { bigint: true });
  if (staged.dev !== placed.dev || staged.ino !== placed.ino) {
    return false;
  }

  await unlink(to);
  return true;
}
