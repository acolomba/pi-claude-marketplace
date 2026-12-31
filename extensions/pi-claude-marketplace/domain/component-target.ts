import { lstat } from "node:fs/promises";
import path from "node:path";

import { isErrnoException } from "../shared/errors.ts";
import { showHiddenCharacters } from "../shared/hidden-characters.ts";

import { isAbsenceError, locateManifestCandidate } from "./manifest-containment.ts";

import type { ManifestBoundary } from "./manifest-containment.ts";
import type { Stats } from "node:fs";

/**
 * Resolves a component under the same roots as its manifest. The author names
 * the component at the link, but the bridge reads the checked target.
 */
export async function componentTarget(
  boundary: ManifestBoundary,
  file: string,
  warnings: string[],
  ancestors: readonly string[] = [],
): Promise<{ path: string; stats: Stats } | undefined> {
  const location = await locateManifestCandidate(boundary, file);
  const name = showHiddenCharacters(path.relative(boundary.pluginRoot, file));
  if (location.kind === "absent") {
    return undefined;
  }

  if (location.kind === "escapes") {
    warnings.push(`Skipping "${name}" because its link points outside the ${boundary.label}.`);
    return undefined;
  }

  if (location.kind === "unresolvable") {
    if (!isErrnoException(location.error) || location.error.code !== "ELOOP") {
      throw location.error;
    }

    warnings.push(`Skipping "${name}" because its link forms a loop.`);
    return undefined;
  }

  if (ancestors.includes(location.path)) {
    warnings.push(`Skipping "${name}" because its link points to a parent folder.`);
    return undefined;
  }

  try {
    return { path: location.path, stats: await lstat(location.path) };
  } catch (error: unknown) {
    if (isAbsenceError(error)) {
      return undefined;
    }

    throw error;
  }
}
