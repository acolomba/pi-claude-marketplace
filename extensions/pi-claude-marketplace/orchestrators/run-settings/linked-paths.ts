import { promises as fs } from "node:fs";
import { dirname, join, relative } from "node:path";

import { isErrnoException } from "../../shared/errors.ts";
import { isPathInside } from "../../shared/path-containment.ts";

import type { CompiledPathGlob } from "../../bridges/hooks/if-field/glob.ts";

// A dangling link and a new file both give realpath ENOENT. Only the
// new file is missing when lstat examines the entry itself.
async function absent(file: string): Promise<boolean> {
  try {
    await fs.lstat(file);
    return false;
  } catch (error: unknown) {
    return isErrnoException(error) && error.code === "ENOENT";
  }
}

async function resolveTarget(file: string, ancestor = file): Promise<string | undefined> {
  try {
    const resolved = await fs.realpath(ancestor);
    return join(resolved, relative(ancestor, file));
  } catch (error: unknown) {
    const parent = dirname(ancestor);
    if (
      !isErrnoException(error) ||
      error.code !== "ENOENT" ||
      parent === ancestor ||
      !(await absent(ancestor))
    ) {
      return undefined;
    }

    return resolveTarget(file, parent);
  }
}

// The tokens distinguish literal names from patterns. Only the original
// text keeps the case that the filesystem needs to find a link.
function literalPrefix(glob: CompiledPathGlob): string {
  const names = glob.raw
    .replace(/^[.~]?\//u, "")
    .split("/")
    .filter(Boolean);
  const prefix: string[] = [];
  for (const name of names) {
    const index = prefix.length * 2;
    const token = glob.tokens[index];
    const next = glob.tokens[index + 1];
    if (token?.kind !== "literal" || (next !== undefined && next.kind !== "slash")) {
      break;
    }

    prefix.push(name.replace(/\\(.)/gu, "$1"));
  }

  return join(glob.absoluteBase || "/", ...prefix);
}

async function matchesThroughRule(
  glob: CompiledPathGlob,
  targets: readonly string[],
  platform: NodeJS.Platform,
): Promise<boolean> {
  if (
    (platform !== "linux" && platform !== "darwin") ||
    glob.anchor.kind === "cwd" ||
    glob.anchor.kind === "gitignore-bare"
  ) {
    return false;
  }

  const prefix = literalPrefix(glob);
  const resolved = await resolveTarget(prefix);
  return (
    resolved !== undefined &&
    resolved !== prefix &&
    targets.some(
      (target) =>
        isPathInside(resolved, target) &&
        glob.testAbsolute(join(prefix, relative(resolved, target))),
    )
  );
}

/** Checks each deny rule against Pi's spellings and their targets for one judgment. */
export function createPathMatcher(
  files: readonly string[],
  platform: NodeJS.Platform,
): (glob: CompiledPathGlob) => Promise<boolean> {
  let targets: readonly (string | undefined)[] | undefined;
  return async (glob) => {
    if (files.some((file) => glob.testAbsolute(file))) {
      return true;
    }

    targets ??= await Promise.all(files.map((file) => resolveTarget(file)));
    if (!targets.every((target) => target !== undefined)) {
      return true;
    }

    return (
      targets.some((target) => glob.testAbsolute(target)) ||
      matchesThroughRule(glob, targets, platform)
    );
  };
}
