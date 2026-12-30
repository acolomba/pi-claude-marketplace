import { constants } from "node:fs";
import { mkdir, open, opendir, realpath, stat } from "node:fs/promises";
import path from "node:path";

import { isPathInside } from "../shared/path-containment.ts";

interface CopyBudget {
  entries: number;
  bytes: number;
  files: number;
  readonly signal?: AbortSignal | undefined;
}

const DEFAULT_COPY_LIMITS = Object.freeze({ entries: 20000, bytes: 256 * 1024 * 1024 });

async function copyFile(
  source: string,
  target: string,
  mode: number,
  budget: CopyBudget,
): Promise<void> {
  const input = await open(source, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const output = await open(target, "wx", mode & 0o700);
    try {
      for await (const chunk of input.createReadStream({
        autoClose: false,
        signal: budget.signal,
      }) as AsyncIterable<Buffer>) {
        budget.bytes -= Buffer.byteLength(chunk);
        if (budget.bytes < 0) {
          throw new Error("The plugin exceeds the copy limit.");
        }

        await output.writeFile(chunk);
      }

      budget.files++;
    } finally {
      await output.close();
    }
  } finally {
    await input.close();
  }
}

async function copyTree(
  root: string,
  source: string,
  target: string,
  ancestors: Set<string>,
  budget: CopyBudget,
): Promise<void> {
  ancestors.add(source);
  for await (const entry of await opendir(source)) {
    budget.signal?.throwIfAborted();
    budget.entries--;
    if (budget.entries < 0 || (await realpath(target)) !== target) {
      throw new Error("Invalid plugin staging directory or entry count.");
    }

    const file = await realpath(path.join(source, entry.name));
    if (!isPathInside(root, file) || ancestors.has(file)) {
      throw new Error("Invalid link in the plugin directory.");
    }

    const info = await stat(file);
    const destination = path.join(target, entry.name);
    if (info.isDirectory()) {
      await mkdir(destination, { mode: 0o700 });
      await copyTree(root, file, destination, ancestors, budget);
    } else if (info.isFile()) {
      await copyFile(file, destination, info.mode, budget);
    } else {
      throw new Error("The plugin contains a special file.");
    }
  }

  ancestors.delete(source);
}

/** Copies files into a private, empty staging tree. The owner promotes or discards it. */
export async function copySourceDirectory(
  directory: string,
  tree: string,
  cwd: string,
  signal?: AbortSignal,
  limits: { entries: number; bytes: number } = DEFAULT_COPY_LIMITS,
): Promise<string> {
  try {
    const source = await realpath(directory);
    if (
      (await realpath(tree)) !== tree ||
      isPathInside(source, await realpath(cwd)) ||
      isPathInside(source, tree) ||
      isPathInside(tree, source)
    ) {
      throw new Error("Invalid plugin directory.");
    }

    const budget = { ...limits, files: 0, signal };
    await copyTree(source, source, tree, new Set(), budget);
    if (budget.files === 0) {
      throw new Error("The plugin directory is empty.");
    }

    return tree;
  } catch {
    // Neither the producer's path nor the contents of its tree belong in the report.
    throw new Error("Could not copy the plugin source directory.");
  }
}
